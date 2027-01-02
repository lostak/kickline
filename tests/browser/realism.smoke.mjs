// Realism smoke: builds a real-world level in the browser from offline OpenStreetMap-shaped data and a
// painted "satellite photo" (place.js assembleLevel + canopyTrees), draws it with the real renderer
// and checks that every shader compiles, the photo's trees stand up, and asphalt, paint and sidewalks
// show where they should (read back from the frame). Run: npm run test:browser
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
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 360 } });
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|WebSocket connection/.test(m.text())) errors.push(m.text().slice(0, 600)); });
  await page.route('**/*', (rt) => (rt.request().url().startsWith(origin) ? rt.continue() : rt.abort()));
  await page.addInitScript(() => {
    localStorage.setItem('kickline.settings', JSON.stringify({ quality: 'high', autoRes: false }));
    globalThis.requestAnimationFrame = () => 0;      // the game loop stays still: this test draws frames itself
  });
  // REALISM_SHOTS=<dir>: also save noon / golden hour / night pictures there
  if (process.env.REALISM_SHOTS) await page.addInitScript(() => { window.__shots = true; });
  await page.goto(`${origin}/`, { timeout: 180000 });
  await page.waitForFunction(() => window.__kickline && window.__kickline.scene, null, { timeout: 300000 });
  const out = await page.evaluate(async () => {
    const { assembleLevel, canopyTrees, regionOf } = await import('./src/place.js');
    const { makeFrame } = await import('./src/geo.js');
    const lat = 34.0, lon = -118.45, f = makeFrame(lat, lon, 0);
    const g = (pts) => pts.map(([x, z]) => f.toGeo(x, z));
    const ring = g([[-20, -15], [20, -15], [20, 15], [-20, 15], [-20, -15]]);
    const around = [
      { type: 'way', id: 1, tags: { leisure: 'skatepark' }, geometry: ring },
      { type: 'way', id: 2, tags: { highway: 'tertiary' }, geometry: g([[-200, 40], [200, 40]]) },
      { type: 'way', id: 3, tags: { building: 'yes', 'building:levels': '3' }, geometry: g([[30, 60], [60, 60], [60, 80], [30, 80], [30, 60]]) },
    ];
    const lvl = assembleLevel({ id: 'way/1', name: 'Test', lat, lon, ring, parkTags: {}, around, terrain: null, lidar: null, radius: 120 });
    // the "photo": grey city, a row of dark-green crowns along the far side of the street, a lawn
    const W = 512, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c2 = cv.getContext('2d'); c2.fillStyle = '#7f7d79'; c2.fillRect(0, 0, W, H);
    const px = (x, z) => [((x + 128) / 256) * W, ((z + 128) / 256) * H];
    c2.fillStyle = '#78a056'; const l0 = px(-100, -100); c2.fillRect(l0[0], l0[1], 60, 60);
    c2.fillStyle = '#304a28';
    for (let x = -90; x <= 90; x += 9) { const [u, v] = px(x, 54); c2.beginPath(); c2.arc(u, v, 3.2 * W / 256, 0, Math.PI * 2); c2.fill(); }
    const imagery = { canvas: cv, uv: (x, z) => [(x + 128) / 256, 1 - (z + 128) / 256], zoom: 19, mpp: 0.5 };
    const trees = canopyTrees(lvl, imagery, 120);
    const k = window.__kickline, sc = k.scene;
    const level = { world: lvl.world, spot: lvl.spot, geo: { imagery, surround: null, buildings: lvl.buildings, trees, poly: lvl.poly, streets: lvl.streets, roads: lvl.roads, region: regionOf(lat, lon) } };
    sc.setLevel(level);
    // (the leaves come a little a frame after a park opens: have them all now)
    while (sc.townMust > 0 && sc.townSteps && sc.townSteps.length) sc.raiseTown(); while (sc.leafSteps) sc.growLeaves(); sc.leaves.show(-1e9);
    sc.setRung(null);
    const gl = sc.renderer.getContext();
    // look straight down on the street: asphalt dark, centre line yellow, sidewalks light
    const shot = (pos, look) => {
      sc.camera.position.set(...pos); sc.camera.lookAt(...look); sc.camera.updateMatrixWorld();
      sc.render();
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, buf = new Uint8Array(4);
      return (x, z) => {
        const p = new (sc.camera.position.constructor)(x, 0.1, z).project(sc.camera);
        gl.readPixels(Math.round((p.x * 0.5 + 0.5) * w), Math.round((p.y * 0.5 + 0.5) * h), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        return [...buf.slice(0, 3)];
      };
    };
    const at = shot([0.01, 30, 40], [0, 0, 40]);
    // (along the street, not one pixel: asphalt has darker repair patches 20 m apart, 88 against 104 outside them)
    const along = (z) => { const s = [0, 0, 0]; let n = 0; for (let x = -14; x <= 14; x += 0.5) { at(x, z).forEach((v, i) => { s[i] += v; }); n++; } return s.map((v) => Math.round(v / n)); };
    const street = { asphalt: along(41.8), line: along(40), sidewalk: along(40 + 4.5 + 1.1) };
    // up close on the flat-painted lawn: the ground shader adds grass detail, so pixels vary
    const lawn = shot([-85, 2.5, -78], [-85, 0, -86]);
    // neighbouring samples 4 cm apart: the photo alone barely changes over that, grass blades do
    const ls = []; for (let i = 0; i < 60; i++) { const [r, g, b] = lawn(-86.2 + i * 0.04, -85.6); ls.push(0.299 * r + 0.587 * g + 0.114 * b); }
    let jag = 0; for (let i = 1; i < ls.length; i++) jag += Math.abs(ls[i] - ls[i - 1]);
    jag /= ls.length - 1;
    // a crown up close (foliage shader): leaf clumps break the light up and the outline is ragged, not
    // one smooth blob. Look across the crown at its middle height from 9 m and read a strip through it.
    const t0 = trees.reduce((a, t) => (Math.abs(t.x) < Math.abs(a.x) ? t : a));
    const cy = 2 + t0.r * 1.2;
    sc.camera.position.set(t0.x, cy, t0.z - 9); sc.camera.lookAt(t0.x, cy, t0.z); sc.camera.updateMatrixWorld();
    sc.render();
    const measure = () => {
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, n = Math.floor(w * 0.4), px = new Uint8Array(n * n * 4);
      gl.readPixels(Math.floor((w - n) / 2), Math.floor((h - n) / 2), n, n, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const leaf = (i) => px[i + 1] > px[i + 2] + 6 && px[i + 1] >= px[i];
      const L = (i) => 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
      // fine grain: share of side-by-side crown pixels that differ (flat facets are mostly identical
      // neighbours); edges: leaf/sky changes per row (a smooth blob crosses its outline twice)
      let pairs = 0, grain = 0, cover = 0, flips = 0;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const i = (y * n + x) * 4; if (leaf(i)) cover++;
        if (x === 0) continue;
        const a = leaf(i - 4), b = leaf(i);
        if (a !== b) flips++;
        else if (a) { pairs++; if (Math.abs(L(i) - L(i - 4)) >= 2) grain++; }
      }
      return { leafy: cover / (n * n), grain: grain / pairs, edges: flips / n };
    };
    const crown = measure();
    // and the same one from 70 m through a long lens, the plain crown of the distance: puffs of leaves with gaps between them, not a smooth bag
    const fov0 = sc.camera.fov, leaves0 = sc.leaves, far = sc.L.children.filter((o) => o.isMesh && o.visible && /^(cars|parkedCars|lamps?|traffic|furniture|wires)/.test(o.name)); far.forEach((o) => { o.visible = false; }); sc.camera.fov = (2 * Math.atan((Math.tan((fov0 * Math.PI) / 360) * 9) / 70) * 180) / Math.PI; sc.camera.position.set(t0.x, cy, t0.z - 70); sc.camera.lookAt(t0.x, cy, t0.z); sc.camera.updateProjectionMatrix(); sc.camera.updateMatrixWorld(); sc.render(); const crownFar = measure();
    if (location.hash === '#shot') globalThis.farShot = gl.canvas.toDataURL('image/jpeg'); far.forEach((o) => { o.visible = true; }); sc.leaves = leaves0; sc.camera.fov = fov0; sc.camera.updateProjectionMatrix();
    // what that crown takes of the sun: most of it, with flecks of light in between and a lacy edge (leafShadow), not a solid disc
    const crownShade = await (async () => {
      sc.laceTrees();
      const THREE = await import('./vendor/three.module.min.js'), own = sc.L.children.filter((o) => o.name === 'crowns' && o.castShadow && o.customDepthMaterial && o.material.userData.foliage.kind === 'broad'), R = sc.renderer, S = Object.assign(new THREE.Scene(), { background: new THREE.Color(0, 0, 0) }), cam = new THREE.OrthographicCamera(-2.2, 2.2, 2.2, -2.2, 0.1, 60); cam.position.set(t0.x, cy + 30, t0.z); cam.up.set(0, 0, 1); cam.lookAt(t0.x, cy, t0.z); cam.updateMatrixWorld(); const masks = own.map((o) => o.layers.mask); own.forEach((o) => { o.layers.mask = 1; });
      const white = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, toneMapped: false }), see = (mat) => { S.overrideMaterial = mat; S.children = own; const was = [R.autoClear, R.getRenderTarget()]; R.autoClear = true; R.setRenderTarget(null); R.clear(); R.render(S, cam); S.children = []; R.autoClear = was[0]; R.setRenderTarget(was[1]); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); const on = new Uint8Array(w * h); for (let i = 0; i < on.length; i++) on[i] = px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2] + 0 > 12 ? 1 : 0; return { on, w, h }; };
      const all = see(white), m = own[0].customDepthMaterial, leaf = see(m); own.forEach((o, i) => { o.layers.mask = masks[i]; }); let hull = 0, dark = 0, flips = 0; for (let i = 1; i < all.on.length; i++) { hull += all.on[i]; dark += leaf.on[i]; if (i % all.w && leaf.on[i] !== leaf.on[i - 1]) flips++; } return { meshes: own.length, trunks: sc.L.children.some((o) => o.name === 'trunks' && o.customDepthMaterial), hull: +(hull / all.on.length).toFixed(3), dark: +(dark / hull).toFixed(3), flips: +(flips / all.h).toFixed(1) };
    })();
    // the real sun (sun.js): the same street at noon and at night in Los Angeles, with the lamps lit
    sc.settings.realSun = true;
    sc.setLevel({ ...level, lat, lon, geo: { ...level.geo, lamps: lvl.lamps, rot: 0 } });
    const shots = {};
    const snap = (name) => { if (window.__shots) { sc.render(); shots[name] = sc.renderer.domElement.toDataURL('image/jpeg', 0.85); } };
    const meanLum = () => {
      sc.render();
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let t = 0; for (let i = 0; i < px.length; i += 16) t += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
      return t / (px.length / 16);
    };
    sc.camera.position.set(0, 6, 70); sc.camera.lookAt(0, 3, 30); sc.camera.updateMatrixWorld();
    let clock = Date.parse('2026-06-21T19:55:00Z'); sc.skyNow = () => clock;
    const noon = sc.updateSky(true, clock), noonLum = meanLum(); snap('noon');
    clock = Date.parse('2026-06-22T03:15:00Z'); sc.updateSky(true, clock); snap('golden');
    clock = Date.parse('2026-06-22T07:00:00Z');
    const night = sc.updateSky(true, clock), nightLum = meanLum(), nightLamp = sc.lampGlass ? sc.lampGlass.emissiveIntensity : null; snap('night');
    // facade glass: some windows of the 3-storey block across the street light up warm at night, none by day
    // (without the trees in front: a leaf or a trunk in the sun is as warm as a lamp)
    const warm = () => {
      sc.leaves = null; for (const o of sc.L.children) if (/^(crowns|trunks|leaves)$/.test(o.name)) o.visible = false;
      sc.camera.position.set(45, 5, 38); sc.camera.lookAt(45, 5, 60); sc.camera.updateMatrixWorld(); sc.render();
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 150 && px[i] > px[i + 2] + 50) n++;
      return n / (w * h);
    };
    const windowsNight = warm();
    // the lamps light the street: straight down on the road under one, and with the lamp light turned off
    const { LAMPS } = await import('./src/nightlight.js');
    const lamp = lvl.lamps[0], patchUnder = () => {
      const x = lamp.x + lamp.ax * 3.5, z = lamp.z + lamp.az * 3.5;
      sc.camera.position.set(x + 0.01, 5, z); sc.camera.lookAt(x, 0, z); sc.camera.updateMatrixWorld(); sc.render();
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, n = 60, px = new Uint8Array(n * n * 4), t = [0, 0, 0];
      gl.readPixels((w - n) >> 1, (h - n) >> 1, n, n, gl.RGBA, gl.UNSIGNED_BYTE, px);
      for (let i = 0; i < px.length; i += 4) for (let c = 0; c < 3; c++) t[c] += px[i + c] / (n * n);
      return t.map((v) => +v.toFixed(1));
    };
    const lampK = LAMPS.k.value, lit = patchUnder(); LAMPS.k.value = 0; const unlit = patchUnder(); LAMPS.k.value = lampK;
    clock = Date.parse('2026-06-21T19:55:00Z'); sc.updateSky(true, clock);
    const windowsDay = warm(), lampDay = LAMPS.k.value;
    // a lake put in after the ground was drawn: the ground there levels, turns to water that moves, and the
    // street next to it keeps its colour
    const W2 = await import('./src/water.js');
    const lake = W2.waterField({ polys: [{ kind: 0.35, rings: [{ pts: [[-80, -100], [-30, -100], [-30, -50], [-80, -50]].map(([x, z]) => ({ x, z })), cut: [] }] }] }, { half: 300, N: 512, dry: {} });
    const look = () => shot([-55, 14, -40], [-55, 0, -75]), rd = (at) => [[-55, -75], [-50, -80], [-62, -78], [-45, -70]].flatMap(([x, z]) => at(x, z));
    const before = rd(look());
    W2.floodWorld(sc.world, lake); sc.addSurround({ R: 300, buildings: [], trees: [], imagery: null, water: lake });
    const wet = rd(look()); const now = performance.now; performance.now = () => now.call(performance) + 5000; const later5 = rd(look()); performance.now = now;
    const diff = (a, b) => a.reduce((t, v, i) => t + Math.abs(v - b[i]), 0) / a.length;
    const waterOut = { changed: +diff(before, wet).toFixed(1), moved: +diff(wet, later5).toFixed(1), blue: wet[2] - wet[0], y: +sc.world.height(-55, -75).toFixed(2) };
    sc.skyNow = null;
    const sky = { noon: [noon.mood, +noonLum.toFixed(1)], night: [night.mood, +nightLum.toFixed(1), nightLamp], lamps: lvl.lamps.length };
    return {
      ...street, water: waterOut, lampLight: { lit, unlit, day: lampDay }, lawnJag: +jag.toFixed(2), sky, shots, windows: { night: +windowsNight.toFixed(3), day: +windowsDay.toFixed(3) }, crown: { leafy: +crown.leafy.toFixed(2), grain: +crown.grain.toFixed(2), edges: +crown.edges.toFixed(1) }, crownFar: { leafy: +crownFar.leafy.toFixed(2), grain: +crownFar.grain.toFixed(2), edges: +crownFar.edges.toFixed(1) },
      crownShade, trees: trees.map((t) => [Math.round(t.x), Math.round(t.z), +t.r.toFixed(1)]),
      roads: lvl.roads.length, sidewalks: lvl.streetCount.sidewalk,
    };
  });
  // trees: the crowns along z = 54 became trees there; nothing on the street, the lawn or the park
  assert.ok(out.trees.length >= 12 && out.trees.length <= 24, `trees ${out.trees.length}`);
  for (const [x, z] of out.trees) assert.ok(Math.abs(z - 54) <= 3 && Math.abs(x) <= 95, `tree at ${x},${z}`);
  const lum = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;
  assert.ok(lum(out.asphalt) < 108, `asphalt ${out.asphalt}`);
  assert.ok(out.line[0] > 120 && out.line[1] > 80 && out.line[2] < out.line[0] * 0.6, `yellow centre line ${out.line}`);
  assert.ok(lum(out.sidewalk) > lum(out.asphalt) + 30, `sidewalk ${out.sidewalk} brighter than asphalt ${out.asphalt}`);
  assert.ok(out.sidewalks >= 2);
  assert.ok(out.lawnJag > 2, `grass detail up close (pixel-to-pixel change ${out.lawnJag})`);
  assert.equal(out.sky.noon[0], 'day'); assert.equal(out.sky.night[0], 'dusk');
  assert.ok(out.sky.night[1] < out.sky.noon[1] * 0.6, `night darker than noon ${JSON.stringify(out.sky)}`);
  // foliage shader: the old flat-shaded blob measured grain 0.09 / edges 1.4 here, the leafy crown 0.56 / 2.3
  assert.ok(out.crown.leafy > 0.4, `the crown fills the view (${out.crown.leafy})`);
  assert.ok(out.crown.grain > 0.3, `leaf clumps break up the light (grain ${out.crown.grain})`);
  assert.ok(out.crown.edges > 1.8, `ragged outline (${out.crown.edges} leaf/sky changes per row)`);
  assert.ok(out.crownFar.leafy > 0.4 && out.crownFar.edges > 4, `leafy from 70 m too (the smooth skin had 2 changes a row): ${JSON.stringify(out.crownFar)}`);
  assert.ok(out.crownShade.hull > 0.25 && out.crownShade.dark > 0.45 && out.crownShade.dark < 0.88 && out.crownShade.flips > 5 && !out.crownShade.trunks, `a tree's shadow has flecks of sun in it: ${JSON.stringify(out.crownShade)}`); console.log('shade', JSON.stringify(out.crownShade));
  console.log('crown', JSON.stringify(out.crown), 'from 70 m', JSON.stringify(out.crownFar));
  // lit windows: 0.002 of the frame at night here (0 with the window glow off), none by day
  assert.ok(out.windows.night > 0.0008, `windows lit at night (${out.windows.night})`);
  assert.equal(out.windows.day, 0, 'no lit windows by day');
  if (out.sky.lamps) assert.ok(out.sky.night[2] > 2, 'street lamps lit at night');
  assert.ok(out.lampLight.lit[0] > out.lampLight.unlit[0] * 1.6 && out.lampLight.lit[0] > out.lampLight.lit[2], `warm light under a street lamp ${JSON.stringify(out.lampLight)}`);
  assert.equal(out.lampLight.day, 0, 'lamps off by day');
  assert.ok(out.water.changed > 12 && out.water.moved > 0.5 && out.water.blue > 5 && out.water.y < -0.2, `a lake that looks and lies like one ${JSON.stringify(out.water)}`);
  if (process.env.REALISM_SHOTS) {
    const fs = await import('node:fs');
    for (const [k, v] of Object.entries(out.shots)) fs.writeFileSync(`${process.env.REALISM_SHOTS}/${k}.jpg`, Buffer.from(v.split(',')[1], 'base64'));
  }
  assert.deepEqual(errors, []);
  console.log('realism smoke ok', JSON.stringify({ water: out.water, lampLight: out.lampLight, windows: out.windows, crown: out.crown, trees: out.trees.length, asphalt: out.asphalt, line: out.line, sidewalk: out.sidewalk, lawnJag: out.lawnJag, sky: out.sky }));
} finally {
  await browser.close();
  srv.close();
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
