// The boats of a real place (src/boats.js, boatview.js) in the real page: once the water round the park is known they come
// along it by the clock, under a bridge that stands on fewer piers then, and can be seen; none with the traffic switched off.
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
// the Seine beside Bercy, 124 m wide: the map's tiles do not come without a network, so this is its water (moved over to where only the viaduct of the Metro crosses it: without the heights of the land the streets' own bridges lie flat)
const SEINE = [[-724, -944], [-519, -692], [-298, -455], [-190, -335], [-86, -211], [11, -81], [108, 49], [209, 176], [304, 306], [511, 556], [718, 805]];
try {
  const { ctx, page } = await open('', '#bercy', { settings: { quality: 'low', autoRes: false, traffic: true } }, { width: 640, height: 360 });
  await page.waitForFunction(() => { const k = window.__kickline; return k.g.view === 'play' && k.level && k.level.geo && k.level.geo.settled && !k.scene.opening; }, null, { timeout: 300000 });
  const piers = await page.evaluate(async (mid) => {
    const K = __kickline, W = await import('./src/water.js'), B = await import('./src/bridges.js'), side = (s) => mid.map(([x, z], i) => { const a = mid[Math.max(0, i - 1)], b = mid[Math.min(mid.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x: x - ((b[1] - a[1]) / l) * 62 * s, z: z + ((b[0] - a[0]) / l) * 62 * s }; }), pts = [...side(1), ...side(-1).reverse()];
    const was = K.level.geo.bridges.piers.length, water = W.waterField({ polys: [{ rings: [{ pts, cut: pts.map(() => false) }], kind: 0.6 }] }, { half: 1300, N: 1024, base: K.level.world.base || (() => 0), roam: 400 }), S = { R: 1300, buildings: [], trees: [], imagery: null, water, paths: [], land: null };
    K.level.geo.surround = S; W.floodWorld(K.level.world, water); B.thinPiers(K.level, water); K.scene.addSurround(S); return [was, K.level.geo.bridges.piers.length];
  }, SEINE);
  assert.ok(piers[1] < piers[0] && piers[1] > 0, `${piers}: fewer in the water`);
  await page.waitForFunction(() => window.__kickline.scene.boats, null, { timeout: 300000 });
  const a = await page.evaluate(async () => {
    const K = __kickline, S = K.scene, B = S.boats, M = await import('./src/boats.js'), T = await import('./src/trains.js'), frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), now = 1.9e9, L = B.line; let t = now, b = null, seen = 0, px = 0, on = null; const find = () => { b = null; for (; t < now + 1800 && !b; t += 2) b = M.boatsAt(L, t).find((q) => Math.hypot(q.x, q.z) < L.close + 90 && M.BOATS[q.kind].len > 12); S.trainClock.at = t - 2; };
    // only those in the picture: a look at one of them, and a look away from the river
    const cam = S.camera, look = (x, z) => { cam.position.set(b.x - Math.sin(b.yaw + 0.4) * 34, b.y + 8, b.z - Math.cos(b.yaw + 0.4) * 34); cam.lookAt(x, b.y + 1, z); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); }, shot = (on) => { B.root.visible = on; S.renderer.render(S.scene, cam); const g = S.renderer.getContext(), w = g.drawingBufferWidth, h = g.drawingBufferHeight, px = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, px); return px; };
    // (this river runs through houses that stand there: on until one is in the open)
    for (let n = 0; n < 25 && px < 500; n++) { find(); if (!b) break; look(b.x, b.z); B.tick(t - 2, 0, cam); seen = B.seen; on = shot(true); const off = shot(false); px = 0; for (let i = 0; i < on.length; i += 4) if (Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]) > 24) px++; B.root.visible = true; if (px < 500) t += 6; }
    const all = M.boatsAt(L, t - 2).length; B.tick(t - 2, 0); const drawn = B.root.children.filter((o) => /^boat-/.test(o.name) && o.visible).reduce((n, o) => n + o.count, 0), lamps = B.root.children.filter((o) => /^boatLamps/.test(o.name) && o.visible).reduce((n, o) => n + o.count, 0);
    cam.position.set(b.x + 120, b.y + 8, b.z); cam.lookAt(b.x + 300, b.y + 8, b.z); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); B.tick(t - 2, 0, cam); const away = B.seen, x = () => M.boatsAt(L, S.trainClock.at).find((q) => q.n === b.n && q.way === b.way); const p = x(); S.trainClock.at += 2; const q = x(), went = Math.hypot(p.x - q.x, p.z - q.z);
    K.settings.traffic = false; await frame(); const hid = !B.root.visible; K.settings.traffic = true; await frame(); S.trainClock.at = null; return { kind: b.kind, over: L.over, kinds: L.kinds, all, drawn, lamps, seen, away, share: px / (on.length / 4), went, hid, back: B.root.visible, wet: K.level.world.water(b.x, b.z), y: L.y - K.level.world.base(b.x, b.z) };
  });
  assert.ok(a.all >= 1 && a.drawn === a.all && a.lamps === a.all, JSON.stringify(a)); assert.ok(a.seen >= 1 && a.away < a.all, `${a.seen} in the picture, ${a.away} the other way`); assert.ok(a.share > 0.002, `${a.share} of the picture`); assert.ok(Math.abs(a.went - 8.8) < 1, `4.4 m a second: ${a.went / 2}`); assert.ok(a.hid && a.back); assert.ok(a.wet > 10 && Math.abs(a.y) < 0.02, `afloat: ${a.y}`); assert.ok(a.over < 20, 'there is a bridge over it');
  await ctx.close(); assert.deepEqual(errors, [], 'no page errors'); console.log('boats smoke ok', JSON.stringify(a));
} finally { await browser.close(); srv.close(); }
