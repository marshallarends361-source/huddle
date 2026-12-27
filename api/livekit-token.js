const { createHmac } = require("node:crypto");

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function makeToken(apiKey, apiSecret, user, roomName) {
  const now = Math.floor(Date.now() / 1000);
  const header = encode({ alg: "HS256", typ: "JWT" });
  const payload = encode({
    iss: apiKey,
    sub: user.id,
    name: user.user_metadata?.name || user.email?.split("@")[0] || "Huddle member",
    nbf: now - 5,
    exp: now + 3600,
    video: {
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    },
  });
  const unsigned = `${header}.${payload}`;
  const signature = createHmac("sha256", apiSecret).update(unsigned).digest("base64url");
  return `${unsigned}.${signature}`;
}

module.exports = async function livekitTokenHandler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    response.status(405).json({ error: "Use POST to join a call." });
    return;
  }

  const supabaseUrl = process.env.SUPABASE_URL
    || process.env.NEXT_PUBLIC_SUPABASE_URL
    || process.env.VITE_SUPABASE_URL
    || process.env.PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY
    || process.env.SUPABASE_PUBLISHABLE_KEY
    || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    || process.env.VITE_SUPABASE_ANON_KEY
    || process.env.VITE_SUPABASE_PUBLISHABLE_KEY
    || process.env.PUBLIC_SUPABASE_ANON_KEY;
  const livekitUrl = process.env.LIVEKIT_URL;
  const livekitApiKey = process.env.LIVEKIT_API_KEY;
  const livekitApiSecret = process.env.LIVEKIT_API_SECRET;

  if (!supabaseUrl || !supabaseAnonKey) {
    response.status(503).json({ error: "The Huddle database connection is not configured." });
    return;
  }
  if (!livekitUrl || !livekitApiKey || !livekitApiSecret) {
    response.status(503).json({
      error: "Voice and video calls are not configured yet. Add LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET in Vercel.",
    });
    return;
  }

  const authorization = request.headers.authorization || "";
  const accessToken = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) {
    response.status(401).json({ error: "Sign in before joining a call." });
    return;
  }

  let body;
  try {
    body = typeof request.body === "string" ? JSON.parse(request.body) : request.body || {};
  } catch {
    response.status(400).json({ error: "The call request was not valid JSON." });
    return;
  }
  const { roomType, id } = body;
  if (!["channel", "conversation"].includes(roomType) || !UUID_PATTERN.test(id || "")) {
    response.status(400).json({ error: "Choose a valid voice channel or conversation." });
    return;
  }

  try {
    const authResponse = await fetch(`${supabaseUrl.replace(/\/+$/, "")}/auth/v1/user`, {
      headers: { apikey: supabaseAnonKey, Authorization: `Bearer ${accessToken}` },
    });
    if (!authResponse.ok) {
      response.status(401).json({ error: "Your session expired. Sign in again to join the call." });
      return;
    }
    const user = await authResponse.json();
    const table = roomType === "channel" ? "huddle_channels" : "huddle_conversations";
    const resource = new URL(`/rest/v1/${table}`, supabaseUrl);
    resource.searchParams.set("select", "id,kind");
    resource.searchParams.set("id", `eq.${id}`);
    const membershipResponse = await fetch(resource, {
      headers: { apikey: supabaseAnonKey, Authorization: `Bearer ${accessToken}` },
    });
    if (!membershipResponse.ok) {
      response.status(502).json({ error: "Could not verify your call permissions." });
      return;
    }
    const allowedRooms = await membershipResponse.json();
    if (!allowedRooms.length || (roomType === "channel" && allowedRooms[0].kind !== "voice")) {
      response.status(403).json({ error: "You don't have access to this call." });
      return;
    }

    const roomName = `huddle-${roomType}-${id}`;
    response.status(200).json({
      serverUrl: livekitUrl,
      token: makeToken(livekitApiKey, livekitApiSecret, user, roomName),
    });
  } catch (error) {
    console.error("LiveKit token request failed:", error.message);
    response.status(502).json({ error: "The call service could not be reached. Try again in a moment." });
  }
};
