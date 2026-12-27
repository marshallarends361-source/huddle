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

The Supabase anon key is designed for browser use; row-level security protects the database. Never add a Supabase service-role key or LiveKit API secret to a `VITE_`/`NEXT_PUBLIC_` variable or client-side file. The LiveKit secret is used only by `api/livekit-token.js`.

## Supabase setup

Run [`huddle-setup.sql`](./huddle-setup.sql) once in the Supabase SQL Editor. It creates Huddle-prefixed tables, row-level security policies, profile/server triggers, invite and DM RPCs, and Realtime publication entries. The script does not replace the earlier `channels` and `messages` tables.

Enable email/password authentication in Supabase. If using Google sign-in, enable the Google provider and configure its OAuth credentials. Set the Supabase Site URL to the deployed Huddle origin and add that origin to the allowed redirect URLs. Email confirmation and password recovery use the same origin.

## Voice and video

Create a LiveKit Cloud project and set the three `LIVEKIT_*` variables in Vercel. The server function verifies the Supabase access token and database membership before signing a short-lived room token. API secrets never reach the browser. Calls support microphone, camera, screen sharing, and multiple participants.

After changing environment variables or applying the SQL, redeploy the Vercel project. Use HTTPS for microphone, camera, and screen-sharing permissions.
