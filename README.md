# Huddle

Huddle is a real-time community chat app with servers, text and voice channels, friend requests, direct/group messages, and LiveKit voice/video calls.

## Deploying on Vercel

The repository builds with `npm run build` and Vite outputs the static app to `dist/`. Vercel also serves the functions in `api/`.

Add these environment variables to the Vercel project:

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_ANON_KEY` | Supabase publishable/anon key |
| `LIVEKIT_URL` | LiveKit Cloud WebSocket URL (`wss://…`) |
| `LIVEKIT_API_KEY` | LiveKit server API key |
| `LIVEKIT_API_SECRET` | LiveKit server API secret |
| `HUDDLE_OWNER_EMAIL` | Email address allowed to use the platform owner console |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role/secret key used only by the owner API |

The Supabase anon key is designed for browser use; row-level security protects the database. Never add a Supabase service-role key or LiveKit API secret to a `VITE_`/`NEXT_PUBLIC_` variable or client-side file. The LiveKit secret is used only by `api/livekit-token.js`; the service-role key is used only by `api/owner.js`. Set both as server-only Vercel variables.

The owner API checks the signed-in Supabase account against `HUDDLE_OWNER_EMAIL` on every request. Set it to the owner's Huddle sign-in email. It supports account suspensions and bans, badge grants, and joining servers for inspection. The owner panel stays hidden for other accounts. Never expose the service-role/secret key through a `VITE_`/`NEXT_PUBLIC_` variable.

## Supabase setup

Run [`huddle-setup.sql`](./huddle-setup.sql) in the Supabase SQL Editor. It creates Huddle-prefixed tables, row-level security policies, profile/server triggers, invite and DM RPCs, badge storage, an owner-action audit log, and Realtime publication entries. Re-run it after deploying new schema additions; it is designed to be repeatable. The script does not replace the earlier `channels` and `messages` tables.

Enable email/password authentication in Supabase. If using Google sign-in, enable the Google provider and configure its OAuth credentials. Set the Supabase Site URL to the deployed Huddle origin and add that origin to the allowed redirect URLs. Email confirmation and password recovery use the same origin.

## Voice and video

Create a LiveKit Cloud project and set the three `LIVEKIT_*` variables in Vercel. The server function verifies the Supabase access token and database membership before signing a short-lived room token. API secrets never reach the browser. Calls support microphone, camera, screen sharing, and multiple participants.

After changing environment variables or applying the SQL, redeploy the Vercel project. Use HTTPS for microphone, camera, and screen-sharing permissions.

## Importing a Base44 archive

Sign in to Huddle, choose **Import archive**, and select the Base44 ZIP export. The importer adds each exported network as a server owned by the signed-in account and imports its channels; it does not replace existing Huddle data. Re-importing the same archive resumes safely without duplicating its servers or channels.

Base44 user IDs cannot be matched reliably to Supabase accounts, so member lists, friend links, and messages are not imported. Channels are mapped to Huddle text or voice types, and categories and other unsupported Base44 fields are not retained.
