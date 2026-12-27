const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const BADGES = new Set(["founder", "verified", "supporter", "moderator"]);
const SUSPENSION_DURATIONS = new Set(["1h", "24h", "168h", "720h"]);
const PAGE_SIZE = 100;

function supabaseSettings() {
  return {
    url: process.env.SUPABASE_URL
      || process.env.NEXT_PUBLIC_SUPABASE_URL
      || process.env.VITE_SUPABASE_URL
      || process.env.PUBLIC_SUPABASE_URL,
    anonKey: process.env.SUPABASE_ANON_KEY
      || process.env.SUPABASE_PUBLISHABLE_KEY
      || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
      || process.env.VITE_SUPABASE_ANON_KEY
      || process.env.VITE_SUPABASE_PUBLISHABLE_KEY
      || process.env.PUBLIC_SUPABASE_ANON_KEY,
  };
}

function endpoint(base, path) {
  return new URL(path, `${base.replace(/\/+$/, "")}/`);
}

function parseBody(body) {
  if (typeof body !== "string") return body || {};
  try {
    return JSON.parse(body);
  } catch {
    throw Object.assign(new Error("The request body must be valid JSON."), { statusCode: 400 });
  }
}

async function readResponse(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { message: "The Supabase service returned an invalid response." };
  }
}

async function supabaseRequest(url, { apiKey, accessToken = apiKey, ...options }) {
  const response = await fetch(url, {
    ...options,
    headers: {
      apikey: apiKey,
      Authorization: `Bearer ${accessToken}`,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const data = await readResponse(response);
  if (!response.ok) {
    const message = data?.message || data?.msg || data?.error_description || "The Supabase admin request failed.";
    throw Object.assign(new Error(message), { statusCode: 502 });
  }
  return data;
}

async function authorizeOwner(request, response, settings) {
  const ownerEmail = process.env.HUDDLE_OWNER_EMAIL?.trim().toLowerCase();
  if (!ownerEmail) {
    response.status(200).json({ isOwner: false, configured: false });
    return null;
  }
  const accessToken = request.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) {
    response.status(401).json({ error: "Sign in to open the owner console." });
    return null;
  }

  const user = await supabaseRequest(endpoint(settings.url, "/auth/v1/user"), {
    apiKey: settings.anonKey,
    accessToken,
  }).catch((error) => {
    if (error.statusCode === 502) {
      throw Object.assign(new Error("Could not verify your Huddle session."), { statusCode: 401 });
    }
    throw error;
  });
  if (user.email?.trim().toLowerCase() !== ownerEmail) {
    response.status(403).json({ error: "This account does not have owner access." });
    return null;
  }
  return { user, ownerEmail };
}

async function adminRequest(base, serviceKey, path, options = {}) {
  return supabaseRequest(endpoint(base, path), { apiKey: serviceKey, ...options });
}

async function restRows(base, serviceKey, table, filters = {}) {
  const url = endpoint(base, `/rest/v1/${table}`);
  for (const [key, value] of Object.entries(filters)) url.searchParams.set(key, value);
  const rows = await adminRequest(base, serviceKey, `${url.pathname}${url.search}`, { method: "GET" });
  if (!Array.isArray(rows)) throw Object.assign(new Error("Supabase returned an unexpected data response."), { statusCode: 502 });
  return rows;
}

async function audit(base, serviceKey, actorId, action, targetUserId, details) {
  await adminRequest(base, serviceKey, "/rest/v1/huddle_admin_audit", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify([{
      actor_id: actorId,
      action,
      target_user_id: targetUserId || null,
      details,
    }]),
  });
}

async function getTargetUser(base, serviceKey, actor, ownerEmail, targetId) {
  if (!UUID_PATTERN.test(targetId || "")) {
    throw Object.assign(new Error("Choose a valid account."), { statusCode: 400 });
  }
  const target = await adminRequest(base, serviceKey, `/auth/v1/admin/users/${encodeURIComponent(targetId)}`);
  if (
    target.id === actor.id
    || target.email?.trim().toLowerCase() === ownerEmail
  ) {
    throw Object.assign(new Error("The owner account cannot be moderated from this panel."), { statusCode: 400 });
  }
  return target;
}

async function listUsers(base, serviceKey, page) {
  const url = endpoint(base, "/auth/v1/admin/users");
  url.searchParams.set("page", String(page));
  url.searchParams.set("per_page", String(PAGE_SIZE));
  const result = await adminRequest(base, serviceKey, `${url.pathname}${url.search}`);
  const authUsers = result?.users;
  if (!Array.isArray(authUsers)) throw Object.assign(new Error("Supabase returned an unexpected user list."), { statusCode: 502 });
  const ids = authUsers.map((user) => user.id).filter((id) => UUID_PATTERN.test(id));
  if (!ids.length) return { users: [], hasMore: false, page };
  const filter = `in.(${ids.join(",")})`;
  const [profiles, badges] = await Promise.all([
    restRows(base, serviceKey, "huddle_profiles", { select: "id,username,display_name", id: filter }),
    restRows(base, serviceKey, "huddle_user_badges", { select: "user_id,badge", user_id: filter }),
  ]);
  const profileMap = new Map(profiles.map((profile) => [profile.id, profile]));
  const badgeMap = new Map();
  for (const row of badges) {
    const list = badgeMap.get(row.user_id) || [];
    list.push(row.badge);
    badgeMap.set(row.user_id, list);
  }
  return {
    users: authUsers.map((user) => ({
      id: user.id,
      email: user.email || "",
      createdAt: user.created_at,
      lastSignInAt: user.last_sign_in_at,
      bannedUntil: user.banned_until,
      profile: profileMap.get(user.id) || null,
      badges: badgeMap.get(user.id) || [],
    })),
    hasMore: authUsers.length === PAGE_SIZE,
    page,
  };
}

async function listServers(base, serviceKey, ownerId) {
  const [servers, memberships] = await Promise.all([
    restRows(base, serviceKey, "huddle_servers", { select: "id,name,created_at", order: "name.asc" }),
    restRows(base, serviceKey, "huddle_server_members", {
      select: "server_id,role",
      user_id: `eq.${ownerId}`,
    }),
  ]);
  const membershipMap = new Map(memberships.map((membership) => [membership.server_id, membership.role]));
  return servers.map((server) => ({
    ...server,
    joined: membershipMap.has(server.id),
    membershipRole: membershipMap.get(server.id) || null,
  }));
}

async function handleAction(request, response, owner, settings, serviceKey) {
  const base = settings.url;
  const body = parseBody(request.body);
  const { action } = body;

  if (action === "grant-badge" || action === "remove-badge") {
    const target = await getTargetUser(base, serviceKey, owner.user, owner.ownerEmail, body.targetUserId);
    if (!BADGES.has(body.badge)) {
      throw Object.assign(new Error("Choose one of the available badges."), { statusCode: 400 });
    }
    if (action === "grant-badge") {
      await adminRequest(base, serviceKey, "/rest/v1/huddle_user_badges?on_conflict=user_id%2Cbadge", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify([{
          user_id: target.id,
          badge: body.badge,
          granted_by: owner.user.id,
        }]),
      });
    } else {
      const url = endpoint(base, "/rest/v1/huddle_user_badges");
      url.searchParams.set("user_id", `eq.${target.id}`);
      url.searchParams.set("badge", `eq.${body.badge}`);
      await adminRequest(base, serviceKey, `${url.pathname}${url.search}`, { method: "DELETE" });
    }
    const auditAction = action === "grant-badge" ? "badge_granted" : "badge_removed";
    await audit(base, serviceKey, owner.user.id, auditAction, target.id, { badge: body.badge });
    response.status(200).json({ ok: true });
    return;
  }

  if (action === "suspend" || action === "ban" || action === "unban") {
    const target = await getTargetUser(base, serviceKey, owner.user, owner.ownerEmail, body.targetUserId);
    if (action === "suspend" && !SUSPENSION_DURATIONS.has(body.duration)) {
      throw Object.assign(new Error("Choose a valid suspension duration."), { statusCode: 400 });
    }
    const banDuration = action === "unban"
      ? "none"
      : action === "ban"
        ? "876000h"
        : body.duration;
    await adminRequest(
      base,
      serviceKey,
      `/auth/v1/admin/users/${encodeURIComponent(target.id)}`,
      { method: "PUT", body: JSON.stringify({ ban_duration: banDuration }) },
    );
    const auditAction = action === "unban"
      ? "user_unbanned"
      : action === "ban"
        ? "user_banned"
        : "user_suspended";
    await audit(base, serviceKey, owner.user.id, auditAction, target.id, { duration: banDuration });
    response.status(200).json({ ok: true });
    return;
  }

  if (action === "join-server") {
    if (!UUID_PATTERN.test(body.serverId || "")) {
      throw Object.assign(new Error("Choose a valid server."), { statusCode: 400 });
    }
    const serverRows = await restRows(base, serviceKey, "huddle_servers", {
      select: "id,name",
      id: `eq.${body.serverId}`,
      limit: "1",
    });
    const server = serverRows[0];
    if (!server) throw Object.assign(new Error("That server no longer exists."), { statusCode: 404 });
    await adminRequest(base, serviceKey, "/rest/v1/huddle_server_members?on_conflict=server_id%2Cuser_id", {
      method: "POST",
      headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify([{
        server_id: server.id,
        user_id: owner.user.id,
        role: "member",
      }]),
    });
    await audit(base, serviceKey, owner.user.id, "server_joined", null, {
      server_id: server.id,
      server_name: server.name,
    });
    response.status(200).json({ ok: true, serverId: server.id });
    return;
  }

  if (action === "leave-server") {
    if (!UUID_PATTERN.test(body.serverId || "")) {
      throw Object.assign(new Error("Choose a valid server."), { statusCode: 400 });
    }
    const memberships = await restRows(base, serviceKey, "huddle_server_members", {
      select: "role",
      server_id: `eq.${body.serverId}`,
      user_id: `eq.${owner.user.id}`,
      limit: "1",
    });
    if (!memberships.length) {
      throw Object.assign(new Error("You have not joined that server."), { statusCode: 400 });
    }
    if (memberships[0].role === "owner") {
      throw Object.assign(new Error("You cannot leave a server you own."), { statusCode: 400 });
    }
    const url = endpoint(base, "/rest/v1/huddle_server_members");
    url.searchParams.set("server_id", `eq.${body.serverId}`);
    url.searchParams.set("user_id", `eq.${owner.user.id}`);
    await adminRequest(base, serviceKey, `${url.pathname}${url.search}`, { method: "DELETE" });
    await audit(base, serviceKey, owner.user.id, "server_left", null, { server_id: body.serverId });
    response.status(200).json({ ok: true, serverId: body.serverId });
    return;
  }

  throw Object.assign(new Error("That owner action is not supported."), { statusCode: 400 });
}

module.exports = async function ownerHandler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  if (!["GET", "POST"].includes(request.method)) {
    response.setHeader("Allow", "GET, POST");
    response.status(405).json({ error: "Use GET or POST for owner tools." });
    return;
  }
  const settings = supabaseSettings();
  if (!settings.url || !settings.anonKey) {
    response.status(503).json({ error: "Supabase is not configured." });
    return;
  }

  try {
    const owner = await authorizeOwner(request, response, settings);
    if (!owner) return;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (request.method === "GET") {
      const url = new URL(request.url || "/", "http://localhost");
      const action = url.searchParams.get("action");
      if (action === "identity") {
        response.status(200).json({ isOwner: true, ready: Boolean(serviceKey) });
        return;
      }
      if (!serviceKey) {
        response.status(503).json({ error: "Owner tools need SUPABASE_SERVICE_ROLE_KEY configured in Vercel." });
        return;
      }
      if (action === "users") {
        const pageValue = Number(url.searchParams.get("page") || "1");
        const page = Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1;
        response.status(200).json(await listUsers(settings.url, serviceKey, page));
        return;
      }
      if (action === "servers") {
        response.status(200).json({ servers: await listServers(settings.url, serviceKey, owner.user.id) });
        return;
      }
      response.status(400).json({ error: "Choose a valid owner console view." });
      return;
    }
    if (!serviceKey) {
      response.status(503).json({ error: "Owner tools need SUPABASE_SERVICE_ROLE_KEY configured in Vercel." });
      return;
    }
    await handleAction(request, response, owner, settings, serviceKey);
  } catch (error) {
    const status = error.statusCode || 502;
    if (status >= 500) console.error("Owner console request failed:", error.message);
    response.status(status).json({ error: error.message || "The owner console request failed." });
  }
};
