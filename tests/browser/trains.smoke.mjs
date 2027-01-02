// The trains of a real place (src/trainlines.js, trainview.js, gateview.js) in the real page: on their track beside the park,
// by the clock, the barriers down and the cars waiting while one goes by, none of it with the traffic switched off, and what
// happens to whoever stands on the track.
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
  const { ctx, page } = await open('', '#vanshb', { settings: { quality: 'low', autoRes: false, traffic: true } }, { width: 640, height: 360 });
  await page.waitForFunction(() => { const k = window.__kickline; return k.g.view === 'play' && k.level && k.level.geo && k.scene.trains; }, null, { timeout: 300000 });
  const a = await page.evaluate(async () => {
    const S = __kickline.scene, G = __kickline.level.geo.trains, M = await import('./src/trains.js'), N = await import('./src/trainlines.js'), L = G.lines[0], now = M.trainClock(), count = (n) => { const o = S.trains.root.getObjectByName(n); return o && o.visible ? o.count : 0; }, gate = (n) => S.trains.gates.root.getObjectByName(n), frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const c = G.crossings[0]; let t = now; while (t < now + 900 && !(N.gateAt(c, G.lines, t).down === 1 && N.gateAt(c, G.lines, t).in === 0)) t += 0.5; S.trainClock.at = t + 2; await frame();
    const shut = { cars: count('trainCars-loco') + count('trainCars-box') + count('trainCars-hopper') + count('trainCars-tank'), says: M.waysOf(L).reduce((n, w) => n + M.carsAt(L, t + 2, w).length, 0), lamps: gate('gateLampsA').visible || gate('gateLampsB').visible, arms: gate('gateArms').count };
    __kickline.settings.traffic = false; await frame(); const off = S.trains.root.visible; __kickline.settings.traffic = true;
    // stand on the track, where its second car comes by in a moment
    const way = M.waysOf(L).find((w) => M.carsAt(L, t + 2, w).length), q = M.carsAt(L, t + 2, way)[1]; return { kind: L.kind, x: G.crossings.length, shut, off, q, at: t + 2 };
  });
  assert.equal(a.kind, 'freight'); assert.equal(a.x, 3); assert.ok(a.shut.cars > 2 && a.shut.cars === a.shut.says, JSON.stringify(a.shut)); assert.ok(a.shut.lamps && a.shut.arms >= 4); assert.equal(a.off, false);
  await page.evaluate((q) => { const k = __kickline, s = k.s; window.__said = []; const h = k.handle; s.bail = 0; window.__pin = setInterval(() => { if (s.bail > 0) return clearInterval(window.__pin); s.walk = null; s.pos.x = q.x; s.pos.z = q.z; s.pos.y = k.level.world.height(q.x, q.z); s.vel.x = s.vel.z = 0; }, 8); }, a.q);
  await page.waitForFunction(() => __kickline.s.bail > 0, null, { timeout: 300000 }); const why = await page.evaluate(() => document.body.innerText.match(/Hit by a \w+|Ran into a \w+/)); assert.ok(!why || /train/.test(why[0]), String(why));
  // and with the clock running again, it drives on
  // (every whole car; the first and the last may stand half in the edge of the town, where what you see of them moves at half the speed)
  const went = await page.evaluate(async () => { const S = __kickline.scene, t = S.trainClock.at, at = async (v) => { S.trainClock.at = v; for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r)); return S.trains.root.children.filter((q) => q.name.startsWith('trainCars') && q.visible).flatMap((o) => Array.from({ length: o.count }, (_, i) => [o.instanceMatrix.array[i * 16 + 12], o.instanceMatrix.array[i * 16 + 14]])); }, a = await at(t), b = await at(t + 1); S.trainClock.at = null; return { n: a.length, on: a.filter((p) => b.some((q) => Math.abs(Math.hypot(p[0] - q[0], p[1] - q[1]) - 10) < 0.3)).length }; }); assert.ok(went.n > 3 && went.on >= went.n - 2, `10 m a second: ${JSON.stringify(went)}`);
  // trams in Berlin: yellow, two ends and three parts between, cars wait where a street crosses, and nothing stands on their track
  {
    const { ctx, page } = await open('', '#mellow', { settings: { quality: 'low', autoRes: false, traffic: true } }, { width: 640, height: 360 }); await page.waitForFunction(() => { const k = window.__kickline; return k.g.view === 'play' && k.level && k.level.geo && k.scene.trains; }, null, { timeout: 300000 });
    const b = await page.evaluate(async () => {
      const K = __kickline, S = K.scene, G = K.level.geo.trains, M = await import('./src/trains.js'), N = await import('./src/trainlines.js'), L = G.lines.filter((l) => l.kind === 'tram'), frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), now = 1.9e9, count = (n) => { const o = S.trains.root.getObjectByName(n); return o && o.visible ? o.count : 0; };
      let t = now; while (t < now + 900 && M.carsAt(L[0], t, L[0].ways[0]).length < 5) t += 0.5; S.trainClock.at = t; await frame(); const says = L.reduce((n, l) => n + M.waysOf(l).reduce((m, w) => m + M.carsAt(l, t, w).length, 0), 0), ends = count('trainCars-tram-end'), mid = count('trainCars-tram-mid'), o = S.trains.root.getObjectByName('trainCars-tram-mid'), C = o.geometry.attributes.color.array; let yellow = 0; for (let i = 0; i < C.length; i += 3) if (C[i] > 0.6 && C[i + 1] > 0.3 && C[i + 2] < 0.1) yellow++;
      const off = (q) => { let d = 99; for (const l of L) for (let i = 1; i < l.pts.length; i++) { const a = l.pts[i - 1], e = l.pts[i], vx = e.x - a.x, vz = e.z - a.z, k = Math.max(0, Math.min(1, ((q.x - a.x) * vx + (q.z - a.z) * vz) / (vx * vx + vz * vz || 1))); d = Math.min(d, Math.hypot(a.x + vx * k - q.x, a.z + vz * k - q.z)); } return d; }, geo = K.level.geo, at = Object.fromEntries(['trees', 'lamps', 'cars'].map((k) => [k, Math.min(99, ...geo[k].map(off))]));
      S.trainClock.at = null; return { lines: L.length, says, ends, mid, yellow: yellow / (C.length / 3), at, crossings: G.trams.length, gates: G.gates.length, gated: !!S.trains.gates };
    });
    assert.equal(b.lines, 2); assert.ok(b.ends >= 2 && b.ends + b.mid === b.says, JSON.stringify(b)); assert.ok(b.yellow > 0.05, `${b.yellow} yellow`); assert.ok(b.at.trees > 1.6 && b.at.lamps > 1.6 && b.at.cars > 2.3, JSON.stringify(b.at)); assert.ok(b.crossings >= 1 && !b.gates && !b.gated, `no barriers for a tram: ${JSON.stringify(b)}`); await ctx.close(); console.log('trams', JSON.stringify(b));
  }
  await ctx.close(); assert.deepEqual(errors, [], 'no page errors'); console.log('trains smoke ok', JSON.stringify({ ...a.shut, why: why && why[0], went }));
} finally { await browser.close(); srv.close(); }
