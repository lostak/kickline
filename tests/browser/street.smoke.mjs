// One street for a party, in the real game: two phone-size tabs in a real park linked by real WebRTC. Both
// see the same cars and people in the same places; when the one running them closes, the other carries on
// from where everything was. Run: npm run test:browser
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
const srv = createServer(async (q, r) => {
  let p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0])));
  if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${srv.address().port}`;

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const k = (page, fn, arg) => page.evaluate(fn, arg);
async function open(ctx, hash, name) {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.stack || e.message}`));
  // 'commit', not 'load': the load event waits on the park's start-up downloads and shader compiles,
  // which take 25-40 s in a third software-GL tab on a 2-core runner. The waits below check the real state.
  await page.goto(`${origin}/${hash}`, { waitUntil: 'commit', timeout: 180000 });
  return page;
}
async function setup(ctx, name) {
  // offline, and the online backend switched off so tabs meet over BroadcastChannel
  await ctx.route('**/*', (rt) => {
    const u = rt.request().url();
    if (u.endsWith('/src/net/config.js')) return rt.fulfill({ contentType: 'text/javascript', body: "export const SUPABASE_URL = ''; export const SUPABASE_ANON_KEY = ''; export const GOOGLE_AUTH = false; export const online = () => false;" });
    return u.startsWith(origin) ? rt.continue() : rt.abort();
  });
  await ctx.addInitScript((n) => {
    localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'low', autoRes: false }));
    // two pages of software WebGL starve a 2-core CI runner (clicks timed out): 8 frames a second is plenty here
    globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 125);
    localStorage.setItem('kickline.seen2', JSON.stringify({ v: true }));
    localStorage.setItem('kickline.tutorial', JSON.stringify({ v: true }));
    if (!localStorage.getItem('kl-profile')) localStorage.setItem('kl-profile', JSON.stringify({ id: 'id-' + n, skater_name: n, board_color: '#58c4ff', guest: true }));
  }, name);
}
const T = 60000;
// Nobody looks at the pictures here: once a page is up it draws one a second (fewer if one takes that long), and the street runs at its full pace. With every
// frame drawn, the news of a tab on a crowded runner came too far apart to compare for a whole minute (seen Dec 25 2026).
const SLOW = () => { const S = window.__kickline.scene, draw = S.render.bind(S); let next = 0; S.render = (...a) => { const t = performance.now(); if (t > next && !window.__blind) { draw(...a); const e = performance.now(); next = e + Math.max(1000, 4 * (e - t)); } }; };
try {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 823 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  await setup(ctx, 'Ana');
  const A = await open(ctx, '#coleman', 'Ana');
  await A.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play' && window.__kickline.folk && window.__kickline.crew.b, null, { timeout: 300000 });
  await k(A, SLOW);
  await k(A, () => document.getElementById('tCrew').click());
  await A.waitForFunction(() => document.getElementById('ptyNew'), null, { timeout: 20000 });
  await k(A, () => document.getElementById('ptyNew').click());
  await A.waitForFunction(() => window.__kickline.crew.party && window.__kickline.crew.party.place && window.__kickline.crew.session, null, { timeout: 20000 });
  const code = await k(A, () => window.__kickline.crew.party.code);
  await k(A, () => document.getElementById('crew').classList.add('hide'));       // (the game waits while a panel is open)
  const B = await open(ctx, `#party/${code}`, 'Bo');
  await B.waitForFunction(() => window.__kickline && window.__kickline.g.view === 'play' && window.__kickline.folk && window.__kickline.crew.session, null, { timeout: 300000 });

  await k(B, SLOW);
  // Ana was here first: her game runs the street, Bo's follows it
  // (or, on a crowded machine that let her tab hang while his came up, his runs it on purpose: one of the two leads, the other follows that one)
  const lead = (p) => k(p, () => { const K = window.__kickline; return { me: K.crew.party.me.id, from: K.street ? K.street.from : undefined }; });
  let who; for (let t = Date.now(); ; ) { who = await Promise.all([A, B].map(lead)); if ((who[0].from === null && who[1].from === who[0].me) || (who[1].from === null && who[0].from === who[1].me)) break; assert.ok(Date.now() - t < T, 'one game runs the street: ' + JSON.stringify(who)); await A.waitForTimeout(250); }
  // where the cars and people have been in the game that runs them, and what the other one sees a moment later. It is
  // Ana's game, unless her tab hung for over 2.6 s (a busy runner, seen Dec 24 2026): then Bo's took over, on purpose, and keeps it.
  for (const p of [A, B]) await k(p, () => { window.__h = []; const K = window.__kickline, f = (a) => a.map((q) => [q.x, q.z]); setInterval(() => { window.__h.push({ t: Date.now(), c: f(K.cars.cars), p: f(K.folk.folk) }); if (window.__h.length > 120) window.__h.shift(); }, 60); });
  await B.waitForTimeout(3500);
  // Looked at while the news comes on time, right after a step drawn between two pieces of it. When the running tab stalls (a
  // busy runner, seen Dec 23 2026) the other's cars roll on up to 0.4 s by themselves, on purpose, and are metres off till it is back.
  // Neither tab draws meanwhile: on a runner where one picture took most of a second, no two pieces came close enough for a minute (Dec 26 2026).
  for (const p of [A, B]) await k(p, () => { window.__blind = true; const s = window.__kickline.crew.session.street, step = s.step, f = (a) => a.map((q) => [q.x, q.z, q.colour || q.look.top]);
    s.step = function (...a) { step.apply(this, a); const n = this.snaps.findIndex((q) => q.t > this.play); if (!window.__see && n > 0 && this.snaps[n].t - this.snaps[n - 1].t < 700) window.__see = { c: f(this.cars), p: f(this.folk) }; }; });
  const F = await Promise.any([A, B].map((p) => p.waitForFunction(() => window.__see, null, { timeout: T, polling: 50 }).then(() => p))), H = F === A ? B : A;   // who follows, who runs it
  const see = await k(F, () => { const S = window.__kickline.scene; S.people.lay(); return { ...window.__see, drawn: [S.traffic.body.count, S.people.mesh.count], ride: S.riding.length, bikes: window.__kickline.crew.session.street.cars.filter((c) => c.bike).length }; });
  for (const p of [A, B]) await k(p, () => { window.__blind = false; });
  const host = await k(H, () => ({ h: window.__h, c: window.__kickline.cars.cars.map((q) => q.colour), p: window.__kickline.folk.folk.map((q) => q.look.top) }));
  assert.ok(see.c.length >= 8 && see.c.length === host.c.length && see.p.length === host.p.length && see.p.length >= 6, `${see.c.length}/${host.c.length} cars, ${see.p.length}/${host.p.length} people`);
  assert.deepEqual(see.drawn, [see.c.length - see.bikes, see.p.length + see.ride]); assert.ok(see.bikes > 0 && (see.ride === see.bikes || see.ride === 0), `${see.ride} riders on ${see.bikes} bikes`); assert.deepEqual(see.c.map((q) => q[2]), host.c, 'the same cars'); assert.deepEqual(see.p.map((q) => q[2]), host.p, 'the same people');
  const off = (q, i, key) => { let m = 1e9; for (let j = 1; j < host.h.length; j++) { const a = host.h[j - 1][key][i], b = host.h[j][key][i], ex = b[0] - a[0], ez = b[1] - a[1], l = ex * ex + ez * ez; if (l > 100) continue; const u = l ? Math.max(0, Math.min(1, ((q[0] - a[0]) * ex + (q[1] - a[1]) * ez) / l)) : 0; m = Math.min(m, Math.hypot(a[0] + ex * u - q[0], a[1] + ez * u - q[1])); } return m; };
  const co = see.c.map((q, i) => off(q, i, 'c')).sort((x, y) => x - y), po = see.p.map((q, i) => off(q, i, 'p')).sort((x, y) => x - y);
  assert.ok(co[Math.floor(co.length * 0.8)] < 1 && po[Math.floor(po.length * 0.8)] < 0.6, `cars off ${co.map((v) => v.toFixed(1))}, people off ${po.map((v) => v.toFixed(1))}`);

  // that phone goes away: the other game drives on from there
  // (a game that stands still for a while on a slow runner is taken over for that long and then followed again: only the last time counts)
  await k(F, () => { const s = window.__kickline.crew.session.street; window.__last = null; const f = () => { if (window.__kickline.street.from) { window.__last = s.cars.map((q) => [q.x, q.z, q.id]); window.__first = null; } else if (!window.__first) window.__first = window.__kickline.cars.cars.map((q) => [q.x, q.z, q.id]); }; setInterval(f, 30); });
  await H.close();
  await F.waitForFunction(() => window.__first && !window.__kickline.street.from, null, { timeout: T });
  const kept = await k(F, () => { const m = new Map(window.__first.map((q) => [q[2], q])); return window.__last.filter((q) => m.has(q[2]) && Math.hypot(m.get(q[2])[0] - q[0], m.get(q[2])[1] - q[1]) < 9).length / window.__last.length; });
  assert.ok(kept >= 0.7, `${Math.round(kept * 100)}% of the cars where they were`);
  const w = await k(F, () => window.__kickline.cars.cars.map((q) => [q.x, q.z]));
  await F.waitForFunction((was) => window.__kickline.cars.cars.filter((q, i) => Math.hypot(q.x - was[i][0], q.z - was[i][1]) > 3).length >= 3, w, { timeout: T });
  assert.deepEqual(errors, []);
  console.log('street smoke ok', JSON.stringify({ cars: see.c.length, people: see.p.length, off: +co[Math.floor(co.length * 0.8)].toFixed(2), kept: +kept.toFixed(2) }));
} finally { await browser.close(); srv.close(); }
