// Locals (src/locals.js) in the real page: they turn up, stand on the ground with their boards and no name over their heads, one
// rides, a good line is cheered, and with Street life off, or in a game against somebody, they are gone.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = createServer(async (q, r) => {
  let p = normalize(join(ROOT, decodeURIComponent(q.url.split('?')[0]))); if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(p); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${srv.address().port}`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
async function open(query, hash, stored, size) {
  const ctx = await browser.newContext({ viewport: size, hasTouch: size.width < 600, isMobile: size.width < 600 }), page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.stack || e.message)); page.on('console', (m) => { if (m.type() === 'error' && /Kickline: could not|WebGLProgram|shader/i.test(m.text())) errors.push(m.text().slice(0, 600)); });
  await page.route('**/*', (rt) => { const u = rt.request().url(); if (u.startsWith(origin) || u.startsWith('blob:') || u.startsWith('data:')) return rt.continue(); return rt.abort(); });
  await page.addInitScript((stored) => { localStorage.setItem('kickline.seen2', '{"v":true}'); for (const [k, v] of Object.entries(stored)) localStorage.setItem('kickline.' + k, JSON.stringify(v)); }, stored);
  await page.goto(`${origin}/${query}${hash}`, { timeout: 180000 }); await page.waitForFunction(() => window.__kickline, null, { timeout: 300000 }); return { ctx, page };
}
try {
  const { ctx, page } = await open('', '#harbor-plaza', { settings: { quality: 'low', autoRes: false, traffic: true } }, { width: 640, height: 360 });
  await page.waitForFunction(() => window.__kickline.g.view === 'play', null, { timeout: 300000 });
  await page.evaluate(() => { window.__kickline.g.sessionT = 5; }); await page.waitForFunction(() => window.__kickline.locals, null, { timeout: 300000 });
  const made = await page.evaluate(() => { const L = __kickline.locals; L.work(8000); L.since = -99; return { n: L.n, runs: L.runs.length, ready: L.ready }; });
  assert.equal(made.n, 2, 'two of them on Low'); assert.ok(made.runs >= 3, JSON.stringify(made));
  const ghosts = () => [...(__kickline.scene.ghosts || new Map())].filter(([id]) => id.startsWith('~local'));
  await page.waitForFunction(`(${ghosts})().length === 2`, null, { timeout: 300000 });
  // hold the clock where one of them is off the ground or on a ledge
  const a = await page.evaluate(async (fn) => {
    const K = __kickline, L = K.locals, S = K.scene, ghosts = eval(`(${fn})`), frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); let t = Math.floor(Date.now() / 1000), T; for (let i = 0; i < 2000; i++, t += 0.1) { T = L.turn(t); if (T) { const p = L.pose(T.k, t, T); if (p.rides && !p.grounded) break; } }
    S.trainClock.at = t; await frame(); const want = L.pose(T.k, t).pos, G = ghosts(), g = Object.fromEntries(G), rider = g[`~local${T.k}`].sk.root, other = g[`~local${1 - T.k}`].sk.root, w = L.who[1 - T.k];
    return { off: Math.hypot(rider.position.x - want.x, rider.position.z - want.z), up: rider.position.y - K.level.world.height(want.x, want.z), stands: Math.hypot(other.position.x - w.x, other.position.z - w.z), feet: other.position.y - K.level.world.height(w.x, w.z), tags: G.filter(([, q]) => q.tag).length, taps: S.ghostSpots().length, seen: rider.visible && other.visible };
  }, String(ghosts));
  assert.ok(a.off < 0.05 && a.up > 0.02, `the one riding is where the clock says ${JSON.stringify(a)}`); assert.ok(a.stands < 0.05 && Math.abs(a.feet) < 0.15, `the other stands on the ground ${JSON.stringify(a)}`); assert.equal(a.tags, 0); assert.equal(a.taps, 0, 'not somebody you can watch or send a message'); assert.ok(a.seen);
  // a good line: cheered
  await page.evaluate(() => { const K = __kickline, h = K.locals.hang, s = K.s; window.__tails = 0; const t = K.sound.tails.bind(K.sound); K.sound.tails = (n) => { window.__tails += n; t(n); }; s.pos.x = h.x + Math.sin(h.yaw) * 5; s.pos.z = h.z + Math.cos(h.yaw) * 5; s.pos.y = K.level.world.height(s.pos.x, s.pos.z); s.vel = { x: 0, y: 0, z: 0 }; K.scene.trainClock.at = null; K.combo.add({ name: 'Tre Flip', label: 'Tre Flip', points: 9000 }); });
  await page.waitForFunction(() => window.__tails > 0 && [...__kickline.scene.ghosts].some(([id, q]) => id.startsWith('~local') && q.bubble), null, { timeout: 300000 });
  // Street life off: nobody; on again: back. Against a rival there is nobody but them
  await page.evaluate(() => { __kickline.settings.traffic = false; }); await page.waitForFunction(`(${ghosts})().length === 0`, null, { timeout: 300000 });
  await page.evaluate(() => { __kickline.settings.traffic = true; __kickline.locals.since = -99; }); await page.waitForFunction(`(${ghosts})().length > 0`, null, { timeout: 300000 });
  await page.evaluate(() => { __kickline.g.mode = 'daily'; }); await page.waitForFunction(`(${ghosts})().length === 0`, null, { timeout: 300000 });
  await ctx.close(); assert.deepEqual(errors, [], 'no page errors'); console.log('locals smoke ok', JSON.stringify({ ...made, ...a }));
} finally { await browser.close(); srv.close(); }
