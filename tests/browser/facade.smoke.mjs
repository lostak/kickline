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
  await page.goto(`${origin}/vendor/`).catch(() => {});
  await page.setContent('<canvas id="c" width="256" height="256"></canvas>');
  if (process.env.FACADE_DBG) await page.evaluate(() => { window.__dbg = 1; });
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
    // a street of one kind of shop after another: each window shows its own things, from close up only, and Low shows none of them
    const shops = (lite) => {
      F.FACADE_LITE.value = lite; scene.clear(); scene.add(new THREE.AmbientLight(0xffffff, 3)); const S = F.newWalls(), sb = 5.2;
      F.pushPlan(S, [{ a: { x: -sb / 2, z: 0 }, c: { x: sb / 2, z: 0 }, y0: 0, y1: F.SHOP_H, u0: 0, u1: 1, v0: 0, v1: 1, nx: 0, nz: 1, row: F.ROW.shop, bay: sb, floor: F.SHOP_H, bays: 1, floors: 1, flags: 0, door: 3 }], { col: new THREE.Color(0.6, 0.6, 0.6), mat: 0 }, 12);
      scene.add(new THREE.Mesh(F.wallGeometry(S), R.facadeMaterial())); F.WINDOW_GLOW.value = 1;
      const look = (stock, dist) => { renderer.render(scene, cam); const t = F.SIGN_STOCK.value; t.image.data.fill(stock); t.needsUpdate = true; cam.position.set(0, 1.7, dist); cam.lookAt(0, 1.7, 0); renderer.render(scene, cam); gl.readPixels(0, 0, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, px); return px.slice(); };
      const apart = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++; return n / (a.length / 4); };
      const near = Array.from({ length: 10 }, (_, k) => look(k, 7)), least = Math.min(...near.flatMap((a, i) => near.slice(i + 1).map((b) => apart(a, b)))); return { least, far: apart(look(5, 260), look(6, 260)) };
    };
    if (!window.__dbg) { const near = measure(85), far = measure(600); return { near, far, shops: shops(false), lite: shops(true) }; }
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
  assert.ok(out.shops.least > 0.02, `no two kinds of shop look alike (${out.shops.least})`); assert.equal(out.shops.far, 0, 'nothing of it far away'); assert.equal(out.lite.least, 0, 'Low draws none of it');
  console.log('facade smoke ok', JSON.stringify(out));
} finally { await browser.close(); srv.close(); }
