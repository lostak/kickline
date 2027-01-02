// Life on the beach (src/beach.js, beachview.js) in the real page: in July Venice's sand is full of parasols, towels and chairs, with people on the
// chairs; you can't roll through a lifeguard's tower; in the rain and in January only the towers are left.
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
  await page.addInitScript((stored) => { const R = Date; window.__day = Date.UTC(2027, 6, 20, 20); const t0 = R.now(), now = () => window.__day + R.now() - t0; window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } }; localStorage.setItem('kickline.seen2', '{"v":true}'); for (const [k, v] of Object.entries(stored)) localStorage.setItem('kickline.' + k, JSON.stringify(v)); }, stored);
  await page.goto(`${origin}/${query}${hash}`, { timeout: 180000 }); await page.waitForFunction(() => window.__kickline, null, { timeout: 300000 }); return { ctx, page };
}
try {
  const { ctx, page } = await open('', '#venice', { settings: { quality: 'medium', autoRes: false, traffic: true, weather: 'clear', realSun: false } }, { width: 640, height: 360 });
  await page.waitForFunction(() => { const k = window.__kickline; return k.g.view === 'play' && k.level && k.level.geo && k.level.geo.settled && !k.scene.opening; }, null, { timeout: 300000 });
  // (the map's tiles do not come without a network: a straight shore of our own, and the sand before it)
  await page.evaluate(() => { const K = __kickline, S = { water: { depth: (x) => -x - 150 }, paths: [], beaches: [[{ x: -150, z: -170 }, { x: -30, z: -170 }, { x: -30, z: 170 }, { x: -150, z: 170 }]] }; return K.layBeach(K.level, S); });
  await page.waitForFunction(() => { const S = window.__kickline.scene; return S.beach && S.beach.length; }, null, { timeout: 300000 });
  const a = await page.evaluate(() => {
    const K = __kickline, geo = K.level.geo, b = geo.beach, D = geo.dressing.slice(b.own.length), n = (t) => D.filter((q) => q.t === t).length, W = K.level.world, tower = D.find((q) => q.t === 'guardtower'), road = Math.min(...D.map((q) => Math.min(...geo.roads.map((r) => Math.min(...r.pts.map((p) => Math.hypot(p.x - q.x, p.z - q.z))) ))));
    return { full: b.full, parasols: n('parasol'), towels: n('towel'), chairs: n('beachchair'), towers: n('guardtower'), stands: tower && W.height(tower.x, tower.z) - W.height(tower.x, tower.z, true), road, wet: D.filter((q) => q.x < -148).length, tris: K.scene.beach.reduce((m, q) => m + q.geometry.index.count / 3, 0) };
  });
  assert.ok(a.full === 1 && a.parasols >= 25 && a.towels >= 10 && a.chairs >= 10 && a.towers >= 1 && a.wet === 0 && a.road > 2, JSON.stringify(a)); assert.ok(a.stands > 1.3 && a.stands < 1.8, `the tower is solid: ${a.stands}`); assert.ok(a.tris < 60000, `${a.tris} triangles`);
  // go and stand among them: some of the chairs are taken, and whoever sits there sits on the chair
  await page.evaluate(() => { const K = __kickline, C = K.level.geo.dressing.filter((q) => q.t === 'beachchair'), c = C.map((q) => [q, C.filter((o) => Math.hypot(o.x - q.x, o.z - q.z) < 25).length]).sort((p, q) => q[1] - p[1])[0][0], s = K.s, x = c.x - 4, z = c.z + 3; s.pos = { x, y: K.level.world.height(x, z), z }; s.vel = { x: 0, y: 0, z: 0 }; s.grounded = true; s.air = null; });
  await page.waitForFunction(() => (window.__kickline.scene.stirFolk || []).some((f) => f.sit && f.x < -30), null, { timeout: 300000 });
  const sit = await page.evaluate(() => { const K = __kickline, C = K.level.geo.dressing.filter((q) => q.t === 'beachchair'); return K.scene.stirFolk.filter((f) => f.sit && f.x < -30).map((f) => { const c = C.map((q) => [q, Math.hypot(q.x - f.x, q.z - f.z)]).sort((p, q) => p[1] - q[1])[0]; return { off: c[1], up: f.y - f.foot, sea: -f.dx }; }); });
  assert.ok(sit.length >= 1 && sit.every((f) => f.off < 0.2 && Math.abs(f.up - 0.44) < 0.02 && f.sea > 0.5), JSON.stringify(sit));
  // it can be seen
  const px = await page.evaluate(() => { const K = __kickline, S = K.scene, cam = S.camera, P = K.level.geo.dressing.filter((q) => q.t === 'parasol'), p = P.map((q) => [q, P.filter((o) => Math.hypot(o.x - q.x, o.z - q.z) < 20).length]).sort((a, b) => b[1] - a[1])[0][0], y = K.level.world.height(p.x, p.z); cam.position.set(p.x + 9, y + 2.2, p.z + 2); cam.lookAt(p.x, y + 1, p.z); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); const shot = (on) => { for (const m of S.beach) m.visible = on; S.renderer.render(S.scene, cam); const g = S.renderer.getContext(), w = g.drawingBufferWidth, h = g.drawingBufferHeight, q = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, q); return q; }, A = shot(true), B = shot(false); let n = 0; for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 40) n++; for (const m of S.beach) m.visible = true; return n / (A.length / 4); });
  assert.ok(px > 0.02, `in the picture: ${px}`);
  // January: nobody, and the towers stay
  await page.evaluate(() => { window.__day = Date.UTC(2027, 0, 10, 20); }); await page.waitForFunction(() => window.__kickline.level.geo.beach.full < 0.3, null, { timeout: 300000 });
  const w = await page.evaluate(() => { const K = __kickline, geo = K.level.geo, D = geo.dressing.slice(geo.beach.own.length); return { parasols: D.filter((q) => q.t === 'parasol').length, towers: D.filter((q) => q.t === 'guardtower').length }; }); assert.ok(w.towers === a.towers && w.parasols < a.parasols * 0.35, JSON.stringify(w));
  assert.deepEqual(errors, []); await ctx.close(); console.log(`beach: ${a.parasols} parasols, ${sit.length} sitting near you, ${(px * 100).toFixed(1)}% of the picture, ${Math.round(a.tris)} triangles`);
} finally { await browser.close(); srv.close(); }
