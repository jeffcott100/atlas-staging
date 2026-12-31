// Supabase Edge Function. Called only by the database (private.push_wake), which proves itself with the shared secret; push_claim checks it.
import webpush from 'npm:web-push@3.6.7';
import { run } from './core.mjs';
const URL_ = Deno.env.get('SUPABASE_URL')!, KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const rpc = async (fn: string, args: unknown) => {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  if (!r.ok) throw new Error(`${fn} ${r.status}`); const t = await r.text(); return t ? JSON.parse(t) : null; };
Deno.serve(async req => {
  const secret = req.headers.get('x-push-secret'); if (req.method !== 'POST' || !secret) return new Response('no', { status: 401 });
  let group = null; try { group = (await req.json()).group ?? null; } catch { return new Response('no', { status: 400 }); }
  if (group !== null && !/^[0-9a-f-]{36}$/.test(group)) return new Response('no', { status: 400 });
  try { return Response.json(await run({ rpc, webpush, secret, group, subject: 'https://jeffcott100.github.io/atlas-staging/' })); }
  catch (e) { console.error(String(e)); return new Response('failed', { status: 500 }); }
});
