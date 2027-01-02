// Facade smoke: lit windows must not shimmer far away. A night wall of the real facade material is drawn
// close (windows ~9 px: each window on or off, so neighbouring pixels differ a lot) and far (windows
// ~1-2 px: they fade into the street average, so the wall reads as an even glow, not a random
// black-and-white checkerboard). The far wall must keep about the same total light as the near one.
// Run: npm run test:browser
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };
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
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 240 } });
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 600)); });
  await page.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
  await page.goto(`${origin}/vendor/`, { timeout: 180000 }).catch(() => {});
  await page.setContent('<canvas id="c" width="256" height="256"></canvas>');
  if (process.env.FACADE_DBG) await page.evaluate((n) => { window.__dbg = n; }, +process.env.FACADE_DBG);
  const out = await page.evaluate(async (origin) => {
    const THREE = await import(origin + '/vendor/three.module.min.js');
    const R = await import(origin + '/src/render.js');
    const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: false });
    renderer.setPixelRatio(1); renderer.setSize(256, 256, false);
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0, 0, 0);
    scene.add(new THREE.AmbientLight(0xffffff, 0.02));
    // a wall 6 km long and 255 floors tall (it fills the middle of the view even far away)
    const F = await import(origin + '/src/facade.js');
    const W = F.newWalls(), half = 3000, bay = 3.2;
    F.pushPlan(W, [{ a: { x: -half, z: 0 }, c: { x: half, z: 0 }, y0: -408, y1: 408, u0: 0, u1: 2 * half / bay, v0: 0, v1: 255, nx: 0, nz: 1, row: F.ROW.pair, bay, floor: bay, bays: 254, floors: 255, flags: 0, door: 255 }], { col: new THREE.Color(0.6, 0.6, 0.6), mat: F.MAT.stucco }, 7);
    const geo = F.wallGeometry(W);
    const mat = R.facadeMaterial();
    scene.add(new THREE.Mesh(geo, mat));
    R.WINDOW_GLOW.value = 1.8;
    const cam = new THREE.PerspectiveCamera(30, 1, 0.5, 20000);
    const gl = renderer.getContext(), px = new Uint8Array(256 * 256 * 4);
    const measure = (dist) => {
      cam.position.set(0, 0, dist); cam.lookAt(0, 0, 0); renderer.render(scene, cam);
      gl.readPixels(0, 0, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, px);
      // the centre 128 x 128 (all wall): mean brightness and mean jump between neighbouring pixels
      let sum = 0, jump = 0, n = 0;
      // linear light (0-255 scale): a far pixel shows the linear average of its windows, so compare in linear
      const lin = (v) => { v /= 255; return 255 * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); };
      const L = (x, y) => { const i = (y * 256 + x) * 4; return lin(px[i]) * 0.3 + lin(px[i + 1]) * 0.59 + lin(px[i + 2]) * 0.11; };
      for (let y = 64; y < 192; y++) for (let x = 64; x < 192; x++) { sum += L(x, y); jump += Math.abs(L(x + 1, y) - L(x, y)) + Math.abs(L(x, y + 1) - L(x, y)); n++; }
      const wallW = 2 * dist * Math.tan(Math.PI / 12);          // metres across the 256 px
      return { mean: sum / n, jump: jump / n / 2, winPx: 256 / wallW * 3.2 * 0.5 };
    };
    // a street of one kind of shop after another: each window shows its own things, from close up only; Low has clothes, tables and fruit, and boxes for the rest
    const shops = (lite) => {
      F.FACADE_LITE.value = lite; scene.clear(); scene.add(new THREE.AmbientLight(0xffffff, 3)); const S = F.newWalls(), sb = 5.2;
      F.pushPlan(S, [{ a: { x: -sb / 2, z: 0 }, c: { x: sb / 2, z: 0 }, y0: 0, y1: F.SHOP_H, u0: 0, u1: 1, v0: 0, v1: 1, nx: 0, nz: 1, row: F.ROW.shop, bay: sb, floor: F.SHOP_H, bays: 1, floors: 1, flags: 0, door: 3 }], { col: new THREE.Color(0.6, 0.6, 0.6), mat: 0 }, 12);
      scene.add(new THREE.Mesh(F.wallGeometry(S), R.facadeMaterial())); F.WINDOW_GLOW.value = 1;
      const look = (stock, dist) => { renderer.render(scene, cam); const t = F.SIGN_STOCK.value; t.image.data.fill(stock); t.needsUpdate = true; cam.position.set(0, 1.7, dist); cam.lookAt(0, 1.7, 0); renderer.render(scene, cam); gl.readPixels(0, 0, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, px); return px.slice(); };
      const apart = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++; return n / (a.length / 4); };
      const near = (lite ? [0, 1, 3, 6] : Array.from({ length: 10 }, (_, k) => k)).map((k) => look(k, 7)), least = Math.min(...near.flatMap((a, i) => near.slice(i + 1).map((b) => apart(a, b)))); return { least, far: apart(look(5, 260), look(6, 260)) };
    };
    // glass: the sky in the windows up high, the street's other side in the ones low down, brightest when that side has the sun
    const glass = () => {
      F.FACADE_LITE.value = false; F.WINDOW_GLOW.value = 0; scene.clear(); scene.fog = new THREE.Fog(0xb0c4de, 500, 5000);
      const env = new THREE.Scene(), dome = new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.25, 0.9), side: THREE.BackSide })); env.add(dome); scene.environment = new THREE.PMREMGenerator(renderer).fromScene(env).texture; scene.environmentIntensity = 0.2;
      const G = F.newWalls(), b = 3.2, n = 12; F.pushPlan(G, [{ a: { x: -b * n / 2, z: 0 }, c: { x: b * n / 2, z: 0 }, y0: 0, y1: b * 14, u0: 0, u1: n, v0: 0, v1: 14, nx: 0, nz: 1, row: F.ROW.pair, bay: b, floor: b, bays: n, floors: 14, flags: 0, door: 255 }], { col: new THREE.Color(0.001, 0.001, 0.001), mat: F.MAT.stucco }, 7);
      scene.add(new THREE.Mesh(F.wallGeometry(G), R.facadeMaterial())); const sun = new THREE.DirectionalLight(0xffffff, 3), fill = new THREE.DirectionalLight(0x7f8cff, 3); scene.add(sun, fill);
      const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      const see = (y, from, to) => { sun.position.set(...from); fill.position.set(...to); cam.position.set(0, 1.7, 14); cam.lookAt(0, y, 0); renderer.render(scene, cam); gl.readPixels(0, 0, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, px); let r = 0, bl = 0; const each = []; for (let i = 0; i < px.length; i += 4) { r += lin(px[i]); bl += lin(px[i + 2]); each.push(lin(px[i])); } return { red: r / 65536, blue: bl / 65536, each }; };
      const over = [0, 60, -40], away = [0, -50, -1], mirror = [0, 4.3, 14], beside = [9, 4.3, 11], brief = ({ red, blue }) => ({ red, blue });          // (mirror: where a light would have to be to flash in a window 6 m up)
      const most = (a, b) => a.each.reduce((m, v, i) => Math.max(m, v - b.each[i]), 0);
      return { high: brief(see(36, over, away)), low: brief(see(3, over, away)), dull: brief(see(3, away, away)), flash: most(see(6, mirror, away), see(6, beside, away)), fill: most(see(6, away, mirror), see(6, away, beside)) };
    };
    // a tower lost in the haze has the color of the sky behind it, higher up as well as lower down, and its lit windows come through
    const air = async () => {
      const { AIR } = await import(origin + '/src/skyfog.js'); F.WINDOW_GLOW.value = 0; scene.clear(); scene.environment = null; const D = { hor: [0.1, 0.1, 0.2], mid: [0.02, 0.02, 0.1], top: [0, 0, 0.03], haze: [0.3, 0.2, 0.15], glow: [0.08, 0.05, 0.03] }; for (const k in D) AIR[k].value.setRGB(...D[k]); scene.fog = new THREE.Fog(new THREE.Color(...D.haze), 10, 500);
      const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
      const sky = (h) => { let c = mix(D.hor, D.mid, step(0, 0.18, h)); c = mix(c, D.top, step(0.18, 0.7, h)); return mix(D.haze, c.map((v, i) => v + D.glow[i] * Math.exp(-h * 7)), step(0, 0.11, h)); };
      const G = F.newWalls(), put = (row, y0, y1) => F.pushPlan(G, [{ a: { x: -400, z: 0 }, c: { x: 400, z: 0 }, y0, y1, u0: 0, u1: 250, v0: 0, v1: 200, nx: 0, nz: 1, row, bay: 3.2, floor: 3.2, bays: 250, floors: 200, flags: 0, door: 255 }], { col: new THREE.Color(0.9, 0.9, 0.9), mat: F.MAT.stucco }, 7); put(F.ROW.pair, -100, 540);
      scene.add(new THREE.AmbientLight(0xffffff, 3), new THREE.Mesh(F.wallGeometry(G), R.facadeMaterial())); const see = (h) => { const e = Math.asin(h); cam.position.set(0, 0, 800); cam.fov = 2; cam.updateProjectionMatrix(); cam.lookAt(0, 800 * Math.tan(e), 0); renderer.render(scene, cam); gl.readPixels(128, 128, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [0, 1, 2].map((i) => lin(px[i])); };
      const at = [-0.05, 0.02, 0.06, 0.15, 0.4].map((h) => ({ h, wall: see(h), sky: sky(h) })); const all = () => { gl.readPixels(0, 0, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, px); let r = 0; for (let i = 0; i < px.length; i += 4) r += lin(px[i]); return r / 65536; }; see(0.4); const dark = all(); F.WINDOW_GLOW.value = 1.8; see(0.4); const lit = all(); cam.fov = 30; cam.updateProjectionMatrix(); return { at, dark, lit };
    };
    if (window.__dbg === 2) return glass();
    if (!window.__dbg) { const near = measure(85), far = measure(600); return { near, far, shops: shops(false), lite: shops(true), glass: glass(), air: await air() }; }
    if (window.__dbg) return [40,85,150,300,600,1000,1900].map((d) => [d, measure(d)]);
  }, origin);
  if (process.env.FACADE_DBG) { console.log(JSON.stringify(out)); process.exit(0); }
  assert.deepEqual(errors, [], 'no shader or page errors');
  const ratio = (m) => m.jump / Math.max(1, m.mean);
  // close: windows ~9 px, lit ones next to dark ones, so the picture has edges
  assert.ok(out.near.winPx > 8 && ratio(out.near) > 0.02, `near windows are each on or off (${JSON.stringify(out.near)})`);
  // far: windows ~1 px; without the fade this is a random checkerboard (jump ~ mean)
  assert.ok(out.far.winPx < 2, `far windows are tiny (${out.far.winPx})`);
  assert.ok(ratio(out.far) < 0.12, `far facade is an even glow, not a checkerboard (${JSON.stringify(out.far)})`);
  assert.ok(out.far.mean > 2, `far facade still glows (${out.far.mean})`);
  assert.ok(out.far.mean > out.near.mean * 0.6 && out.far.mean < out.near.mean * 1.7, `far glow keeps about the near total (${out.near.mean} vs ${out.far.mean})`);
  assert.ok(out.shops.least > 0.02, `no two kinds of shop look alike (${out.shops.least})`); assert.equal(out.shops.far, 0, 'nothing of it far away'); assert.ok(out.lite.least > 0.02, `nor on Low, close by (${out.lite.least})`); assert.equal(out.lite.far, 0, 'far away none there either');
  const g = out.glass; assert.ok(g.high.blue > g.high.red * 5 && g.high.blue > g.low.blue * 1.2, `the top windows show the sky ${JSON.stringify(g)}`); assert.ok(g.low.red > g.high.red * 2.2, `the low ones the walls across the street ${JSON.stringify(g)}`); assert.ok(g.low.red > g.dull.red * 1.5, `brighter with the sun on them ${JSON.stringify(g)}`);
  assert.ok(g.flash > 0.35 && g.fill < 0.1, `the sun flashes in a window, the light that stands in for the sky's does not ${JSON.stringify(g)}`);
  for (const { h, wall, sky } of out.air.at) wall.forEach((v, i) => assert.ok(Math.abs(v - sky[i]) < 0.012, `in the haze ${h} up: ${wall} for a sky of ${sky}`)); assert.ok(out.air.lit > out.air.dark * 1.8, `lit windows come through: ${out.air.dark} -> ${out.air.lit}`);
  console.log('facade smoke ok', JSON.stringify(out));
} finally { await browser.close(); srv.close(); }
