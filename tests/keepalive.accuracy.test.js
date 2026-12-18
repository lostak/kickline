// scripts/keepalive.mjs: the twice-daily read that stops the free Supabase project pausing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pingRequest, keepAlive } from '../scripts/keepalive.mjs';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../src/net/config.js';
import { readFileSync } from 'node:fs';

test('it reads one row of the public levels view on the configured project, with the anon key', () => {
  const r = pingRequest();
  assert.equal(r.url, `${SUPABASE_URL}/rest/v1/levels?select=user_id&limit=1`);
  assert.equal(r.headers.apikey, SUPABASE_ANON_KEY);
  assert.equal(r.headers.Authorization, `Bearer ${SUPABASE_ANON_KEY}`);
  // the anon key, never the service key
  const role = JSON.parse(Buffer.from(SUPABASE_ANON_KEY.split('.')[1], 'base64url').toString()).role;
  assert.equal(role, 'anon');
  assert.equal(pingRequest('https://x.supabase.co/', 'k').url, 'https://x.supabase.co/rest/v1/levels?select=user_id&limit=1');
  assert.equal(pingRequest('', ''), null);
});

test('awake on a JSON answer; retries, then fails loudly when the project does not answer', async () => {
  const calls = [];
  const ok = await keepAlive({ fetch: async (u, o) => { calls.push([u, o.headers.apikey]); return { ok: true, status: 200, text: async () => '[]' }; }, wait: 0, log() {} });
  assert.deepEqual(ok, { ok: true, status: 200, tries: 1 });
  assert.equal(calls.length, 1);
  let n = 0;
  const flaky = await keepAlive({ fetch: async () => { n++; if (n < 3) throw new Error('ECONNRESET'); return { ok: true, status: 200, text: async () => '[{"user_id":"x"}]' }; }, wait: 0, log() {} });
  assert.equal(flaky.ok, true); assert.equal(flaky.tries, 3);
  // a paused project answers with an error page, not rows
  const paused = await keepAlive({ fetch: async () => ({ ok: false, status: 540, text: async () => 'Project paused' }), wait: 0, log() {} });
  assert.equal(paused.ok, false);
  assert.match(paused.error, /540 Project paused/);
  // a 200 that isn't the rows (a captive page, a proxy) doesn't count as awake
  const odd = await keepAlive({ fetch: async () => ({ ok: true, status: 200, text: async () => '<html>' }), wait: 0, tries: 1, log() {} });
  assert.equal(odd.ok, false);
});

test('the workflow runs it twice a day, well inside the 7-day pause window, and can be run by hand', () => {
  const y = readFileSync(new URL('../.github/workflows/keepalive.yml', import.meta.url), 'utf8');
  const cron = /cron: '(\d+) ([\d,]+) \* \* \*'/.exec(y);
  assert.ok(cron, 'a daily schedule');
  assert.equal(cron[2].split(',').length, 2, 'twice a day');
  assert.match(y, /workflow_dispatch/);
  assert.match(y, /node scripts\/keepalive\.mjs/);
});
