const assert = require("node:assert/strict");
const { test } = require("node:test");
const ownerHandler = require("../api/owner.js");

const OWNER_ID = "123e4567-e89b-42d3-a456-426614174000";
const MEMBER_ID = "123e4567-e89b-42d3-a456-426614174001";

function mockResponse() {
  return {
    headers: {},
    statusCode: 200,
    body: undefined,
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

function setOwnerEnvironment(context, overrides = {}) {
  const names = [
    "SUPABASE_URL",
    "SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "HUDDLE_OWNER_EMAIL",
  ];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  process.env.SUPABASE_URL = "https://project.supabase.co";
  process.env.SUPABASE_ANON_KEY = "public-anon-key";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "private-service-key";
  process.env.HUDDLE_OWNER_EMAIL = "owner@example.com";
  for (const [name, value] of Object.entries(overrides)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  context.after(() => {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
}

function ownerUser(email = "owner@example.com", id = OWNER_ID) {
  return { id, email };
}

function authResponse(user) {
  return new Response(JSON.stringify(user), { status: 200 });
}

test("owner identity is granted only to the configured signed-in email", async (context) => {
  setOwnerEnvironment(context);
  const originalFetch = global.fetch;
  context.after(() => {
    global.fetch = originalFetch;
  });
  global.fetch = async () => authResponse(ownerUser());
  const response = mockResponse();

  await ownerHandler({
    method: "GET",
    url: "/api/owner?action=identity",
    headers: { authorization: "Bearer owner-session" },
  }, response);

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, { isOwner: true, ready: true });
  assert.equal(response.headers["Cache-Control"], "no-store");
});

test("non-owner accounts cannot use the owner API", async (context) => {
  setOwnerEnvironment(context);
  const originalFetch = global.fetch;
  context.after(() => {
    global.fetch = originalFetch;
  });
  let adminRequestMade = false;
  global.fetch = async (url) => {
    if (String(url).includes("/auth/v1/user")) return authResponse(ownerUser("member@example.com", MEMBER_ID));
    adminRequestMade = true;
    return new Response(null, { status: 200 });
  };
  const response = mockResponse();

  await ownerHandler({
    method: "GET",
    url: "/api/owner?action=users",
    headers: { authorization: "Bearer member-session" },
  }, response);

  assert.equal(response.statusCode, 403);
  assert.equal(adminRequestMade, false);
});

test("badge grants use the server-only service key and write an audit event", async (context) => {
  setOwnerEnvironment(context);
  const originalFetch = global.fetch;
  context.after(() => {
    global.fetch = originalFetch;
  });
  const requests = [];
  global.fetch = async (url, options = {}) => {
    requests.push({ url: String(url), options });
    if (String(url).includes("/auth/v1/user")) return authResponse(ownerUser());
    if (String(url).includes(`/auth/v1/admin/users/${MEMBER_ID}`)) {
      return authResponse(ownerUser("member@example.com", MEMBER_ID));
    }
    return new Response(null, { status: 201 });
  };
  const response = mockResponse();

  await ownerHandler({
    method: "POST",
    url: "/api/owner",
    headers: { authorization: "Bearer owner-session" },
    body: { action: "grant-badge", targetUserId: MEMBER_ID, badge: "verified" },
  }, response);

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, { ok: true });
  const badgeRequest = requests.find((request) => request.url.includes("/rest/v1/huddle_user_badges"));
  assert.equal(badgeRequest.options.headers.apikey, "private-service-key");
  assert.equal(badgeRequest.options.headers.Authorization, "Bearer private-service-key");
  assert.deepEqual(JSON.parse(badgeRequest.options.body), [{
    user_id: MEMBER_ID,
    badge: "verified",
    granted_by: OWNER_ID,
  }]);
  assert.ok(requests.some((request) => request.url.includes("/rest/v1/huddle_admin_audit")));
  assert.equal(JSON.stringify(response.body).includes("private-service-key"), false);
});

test("temporary suspensions use the selected duration", async (context) => {
  setOwnerEnvironment(context);
  const originalFetch = global.fetch;
  context.after(() => {
    global.fetch = originalFetch;
  });
  const requests = [];
  global.fetch = async (url, options = {}) => {
    requests.push({ url: String(url), options });
    if (String(url).includes("/auth/v1/user")) return authResponse(ownerUser());
    if (String(url).includes(`/auth/v1/admin/users/${MEMBER_ID}`) && options.method !== "PUT") {
      return authResponse(ownerUser("member@example.com", MEMBER_ID));
    }
    return new Response(null, { status: 201 });
  };
  const response = mockResponse();

  await ownerHandler({
    method: "POST",
    url: "/api/owner",
    headers: { authorization: "Bearer owner-session" },
    body: { action: "suspend", targetUserId: MEMBER_ID, duration: "168h" },
  }, response);

  assert.equal(response.statusCode, 200);
  const banRequest = requests.find(({ url, options }) =>
    url.endsWith(`/auth/v1/admin/users/${MEMBER_ID}`) && options.method === "PUT");
  assert.deepEqual(JSON.parse(banRequest.options.body), { ban_duration: "168h" });
  assert.ok(requests.some(({ url }) => url.includes("/rest/v1/huddle_admin_audit")));
});

test("the owner cannot ban their own account", async (context) => {
  setOwnerEnvironment(context);
  const originalFetch = global.fetch;
  context.after(() => {
    global.fetch = originalFetch;
  });
  const requests = [];
  global.fetch = async (url, options = {}) => {
    requests.push({ url: String(url), options });
    if (String(url).includes("/auth/v1/user")) return authResponse(ownerUser());
    if (String(url).includes(`/auth/v1/admin/users/${OWNER_ID}`)) return authResponse(ownerUser());
    return new Response(null, { status: 200 });
  };
  const response = mockResponse();

  await ownerHandler({
    method: "POST",
    url: "/api/owner",
    headers: { authorization: "Bearer owner-session" },
    body: { action: "ban", targetUserId: OWNER_ID },
  }, response);

  assert.equal(response.statusCode, 400);
  assert.match(response.body.error, /owner account cannot be moderated/);
  assert.equal(requests.some(({ url, options }) => url.endsWith(`/auth/v1/admin/users/${OWNER_ID}`) && options.method === "PUT"), false);
  assert.equal(requests.some(({ url }) => url.includes("/rest/v1/huddle_admin_audit")), false);
});
