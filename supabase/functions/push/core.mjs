// Takes what the database says is due and hands it to each browser's push service. Decides nothing itself.
// Chat waits a few seconds first: a burst becomes one alert, and someone looking at the chat has marked it read by then.
export const WAIT = 4000;
export async function run({ rpc, webpush, send = fetch, secret, group, wait = WAIT, subject }) {
  if (group && wait) await new Promise(r => setTimeout(r, wait));
  const c = await rpc('push_claim', { p_secret: secret, p_group: group });
  const out = { due: c.jobs.length, sent: 0, gone: 0, failed: 0 };
  await Promise.all(c.jobs.map(async j => {
    const q = webpush.generateRequestDetails({ endpoint: j.endpoint, keys: { p256dh: j.p256dh, auth: j.auth } }, JSON.stringify(j.payload), {
      vapidDetails: { subject, publicKey: c.public, privateKey: c.private }, TTL: group ? 86400 : 43200, urgency: group ? 'high' : 'normal',
      topic: j.payload.tag.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32), contentEncoding: 'aes128gcm' });
    for (let i = 0; i < 3; i++) {
      let s = 0; try { const r = await send(q.endpoint, { method: 'POST', headers: q.headers, body: q.body }); s = r.status; await r.body?.cancel(); } catch { /* try again */ }
      if (s >= 200 && s < 300) { out.sent++; return; }
      if (s === 404 || s === 410) { out.gone++; await rpc('push_gone', { p_endpoint: j.endpoint }); return; } // this browser said no, or was cleared
      if (s && s !== 429 && s < 500) break;
      await new Promise(r => setTimeout(r, 1000 * (i + 1)));
    }
    out.failed++;
  }));
  return out;
}
