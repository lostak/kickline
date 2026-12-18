// Keeps the free Supabase project awake. Free projects pause after 7 days with too little database
// activity (supabase.com/docs/guides/platform/free-project-pausing), and a paused project means no
// online play until someone restores it by hand. Run twice a day by .github/workflows/keepalive.yml
// (this repo is public, so Actions minutes are free). One small read of a public view: it touches
// the database, costs nothing, and the anon key in src/net/config.js is public by design.
// Exit code 1 (the run shows red) if the project doesn't answer, so a pause is noticed.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../src/net/config.js';

export function pingRequest(url = SUPABASE_URL, key = SUPABASE_ANON_KEY) {
  if (!url || !key) return null;
  return { url: `${url.replace(/\/$/, '')}/rest/v1/levels?select=user_id&limit=1`, headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: 'application/json' } };
}

export async function keepAlive({ fetch = globalThis.fetch, url, key, tries = 3, wait = 20000, log = console.log } = {}) {
  const req = pingRequest(url, key);
  if (!req) { log('online play not configured: nothing to keep awake'); return { ok: true, skipped: true }; }
  let last = '';
  for (let i = 1; i <= tries; i++) {
    try {
      const r = await fetch(req.url, { headers: req.headers });
      const body = await r.text();
      if (r.ok && body.trim().startsWith('[')) { log(`awake: HTTP ${r.status} on try ${i}`); return { ok: true, status: r.status, tries: i }; }
      last = `HTTP ${r.status} ${body.slice(0, 200)}`;
    } catch (e) { last = String(e && e.message || e); }
    log(`try ${i} failed: ${last}`);
    if (i < tries) await new Promise((res) => setTimeout(res, wait));
  }
  return { ok: false, error: last };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = await keepAlive();
  if (!r.ok) { console.error(`Supabase did not answer (${r.error}). If it says paused, restore it at https://supabase.com/dashboard/project/${(SUPABASE_URL.match(/https:\/\/([a-z0-9]+)\./) || [])[1]}`); process.exit(1); }
}
