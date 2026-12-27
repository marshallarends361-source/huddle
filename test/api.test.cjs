const assert = require("node:assert/strict");
const { test } = require("node:test");
const configHandler = require("../api/config.js");
const livekitTokenHandler = require("../api/livekit-token.js");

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

function setLivekitEnvironment() {
  process.env.SUPABASE_URL = "https://project.supabase.co";
  process.env.SUPABASE_ANON_KEY = "public-anon-key";
  process.env.LIVEKIT_URL = "wss://example.livekit.cloud";
  process.env.LIVEKIT_API_KEY = "server-key";
  process.env.LIVEKIT_API_SECRET = "server-secret";
}

test("configuration endpoint reports missing Supabase settings", () => {
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_ANON_KEY;
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_ANON_KEY;
  const response = mockResponse();

  configHandler({}, response);

  assert.equal(response.statusCode, 503);
  assert.match(response.body.error, /SUPABASE_URL and SUPABASE_ANON_KEY/);
  if (previousUrl) process.env.SUPABASE_URL = previousUrl;
  if (previousKey) process.env.SUPABASE_ANON_KEY = previousKey;
});

test("LiveKit token endpoint rejects methods other than POST", async () => {
  const response = mockResponse();

  await livekitTokenHandler({ method: "GET", headers: {} }, response);

  assert.equal(response.statusCode, 405);
  assert.equal(response.headers.Allow, "POST");
});

test("LiveKit token endpoint requires a signed-in user", async () => {
  setLivekitEnvironment();
  const response = mockResponse();

  await livekitTokenHandler({
    method: "POST",
    headers: {},
    body: { roomType: "conversation", id: "123e4567-e89b-42d3-a456-426614174000" },
  }, response);

  assert.equal(response.statusCode, 401);
});

test("LiveKit token endpoint checks Supabase membership before signing a room token", async (context) => {
  setLivekitEnvironment();
  const originalFetch = global.fetch;
  context.after(() => {
    global.fetch = originalFetch;
  });
  global.fetch = async (url) => {
    if (String(url).includes("/auth/v1/user")) {
      return new Response(JSON.stringify({
        id: "123e4567-e89b-42d3-a456-426614174000",
        email: "member@example.com",
        user_metadata: { name: "Huddle Member" },
      }), { status: 200 });
    }
    return new Response("[]", { status: 200 });
  };
  const response = mockResponse();

  await livekitTokenHandler({
    method: "POST",
    headers: { authorization: "Bearer valid-supabase-token" },
    body: { roomType: "conversation", id: "123e4567-e89b-42d3-a456-426614174001" },
  }, response);

  assert.equal(response.statusCode, 403);
  assert.match(response.body.error, /don't have access/);
});

test("LiveKit room token grants access only to the verified room", async (context) => {
  setLivekitEnvironment();
  const originalFetch = global.fetch;
  context.after(() => {
    global.fetch = originalFetch;
  });
  global.fetch = async (url) => {
    if (String(url).includes("/auth/v1/user")) {
      return new Response(JSON.stringify({
        id: "123e4567-e89b-42d3-a456-426614174000",
        email: "member@example.com",
        user_metadata: { name: "Huddle Member" },
      }), { status: 200 });
    }
    return new Response(JSON.stringify([{ kind: "voice" }]), { status: 200 });
  };
  const response = mockResponse();
  const channelId = "123e4567-e89b-42d3-a456-426614174001";

  await livekitTokenHandler({
    method: "POST",
    headers: { authorization: "Bearer valid-supabase-token" },
    body: { roomType: "channel", id: channelId },
  }, response);

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.serverUrl, "wss://example.livekit.cloud");
  const [header, payload] = response.body.token.split(".");
  assert.equal(JSON.parse(Buffer.from(header, "base64url").toString()).alg, "HS256");
  const claims = JSON.parse(Buffer.from(payload, "base64url").toString());
  assert.equal(claims.sub, "123e4567-e89b-42d3-a456-426614174000");
  assert.equal(claims.video.room, `huddle-channel-${channelId}`);
  assert.equal(claims.video.roomJoin, true);
  assert.equal(claims.video.canPublish, true);
  assert.equal(Object.hasOwn(response.body, "secret"), false);
});
