# Push sender
1. Run `supabase/migrations/20261231_notifications.sql`.
2. Put three secrets in the database vault (never in this repo): `atlas_push_secret` (random), `atlas_push_public` and `atlas_push_private` (a VAPID pair). The public key also goes in `assets/push.js`.
3. Deploy this folder as the Edge Function `push` with JWT verification off (it checks the shared secret itself). Needs a Supabase token with Edge Functions write access.
4. Switch it on: `update private.push_config set url = 'https://<project>.supabase.co/functions/v1/push'`. Set it to null to stop all sending.
Live needs its own keys, its own url here, and its own public key in the app.
