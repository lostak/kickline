// Load speed (Dec 18 2026): the park starts on a quick photo from tiles two zooms up (1/16 of the
// downloads); the sharp photo replaces it in the same texture when it lands, and the trees read from
// the photo are added then. These pin the geometry (same extent, same uv), the choice of photo, and
// the hand-over in loadPlace.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { imageryTiles, quickTiles } from '../src/geodata.js';
import '../src/tracings.js';
import { loadPlace, pickImagery, QUICK_GRACE } from '../src/place.js';
import { makeFrame, lonToPx, latToPx } from '../src/geo.js';

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }
const sleep = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));

test('quick tiles cover exactly the sharp photo\'s extent, and a point lands on the same spot in both pictures', () => {
  const r = rng(11), ratios = [];
  for (let i = 0; i < 200; i++) {
    const lat = -60 + r() * 120, lon = -180 + r() * 360;
    const frame = makeFrame(lat, lon, r() * Math.PI), R = [270, 410][i % 2], maxPx = [2048, 4096][i % 2];
    const { z, tx0, tx1, ty0, ty1 } = imageryTiles(frame, R, 19, maxPx);
    const k = 4, zl = z - 2, W = (tx1 - tx0 + 1) * 256, H = (ty1 - ty0 + 1) * 256;
    const tiles = quickTiles(tx0, tx1, ty0, ty1, k);
    const nFull = (tx1 - tx0 + 1) * (ty1 - ty0 + 1);
    const nx = tx1 - tx0 + 1, ny = ty1 - ty0 + 1;
    assert.ok(tiles.length <= (Math.ceil(nx / k) + 1) * (Math.ceil(ny / k) + 1), `${tiles.length} quick tiles for ${nx}x${ny}`);
    ratios.push(tiles.length / nFull);
    // every sharp tile's area is inside some quick tile
    for (let x = tx0; x <= tx1; x++) for (let y = ty0; y <= ty1; y++) assert.ok(tiles.some(([a, b]) => a === Math.floor(x / k) && b === Math.floor(y / k)));
    // a ground point: its uv (shared) times each canvas size is its pixel at that canvas's zoom
    for (let j = 0; j < 5; j++) {
      const x = (r() * 2 - 1) * R, zz = (r() * 2 - 1) * R, g = frame.toGeo(x, zz);
      const u = (lonToPx(g.lon, z) - tx0 * 256) / W, v = 1 - (latToPx(g.lat, z) - ty0 * 256) / H;
      const qx = u * (W / k), qy = (1 - v) * (H / k);
      assert.ok(Math.abs(qx - (lonToPx(g.lon, zl) - (tx0 * 256) / k)) < 1e-6, 'x');
      assert.ok(Math.abs(qy - (latToPx(g.lat, zl) - (ty0 * 256) / k)) < 1e-6, 'y');
      // and that pixel is drawn by a quick tile: drawn at (lx*256 - X0, ly*256 - Y0)
      const lx = Math.floor(lonToPx(g.lon, zl) / 256), ly = Math.floor(latToPx(g.lat, zl) / 256);
      assert.ok(tiles.some(([a, b]) => a === lx && b === ly), 'covered');
    }
  }
  const mean = ratios.reduce((a, b) => a + b, 0) / ratios.length;
  assert.ok(mean < 0.15, `on average ${(mean * 100).toFixed(0)}% of the sharp photo's downloads`);
});

test('which photo to start on', async () => {
  const S = { sharp: true }, Q = { quick: true };
  assert.equal(await pickImagery(sleep(10, S), null), S, 'no quick photo asked for');
  assert.equal(await pickImagery(sleep(5, S), sleep(50, Q)), S, 'sharp first');
  assert.equal(await pickImagery(sleep(300 + QUICK_GRACE, S), sleep(5, Q)), Q, 'sharp still far off: start on the quick one');
  assert.equal(await pickImagery(sleep(60, S), sleep(5, Q), 200), S, 'sharp lands within the grace: worth the wait');
  assert.equal(await pickImagery(sleep(5, null), sleep(40, Q)), Q, 'sharp failed: quick it is');
  assert.equal(await pickImagery(sleep(60, S), sleep(5, null)), S, 'quick failed: wait for sharp');
  const t0 = performance.now();
  await pickImagery(sleep(5000, S), sleep(5, Q), 100);
  assert.ok(performance.now() - t0 < 400, 'never waits for the sharp photo past the grace');
});

// a tiny DOM: images "download" after a delay per zoom, canvases record what's drawn
function fakeDom(delayOf) {
  const drawn = [];
  globalThis.Image = class { set src(u) { this._u = u; if (!u) return; setTimeout(() => this.onload && this.onload(), delayOf(u)); } get src() { return this._u; } };
  globalThis.document = { createElement: () => { const c = { width: 0, height: 0, getContext: () => ({ fillRect() {}, drawImage: (img, x, y) => drawn.push({ c, u: img.src, x, y }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }) }; return c; } };
  return { drawn, done() { delete globalThis.Image; delete globalThis.document; } };
}
const json = (o) => new Response(JSON.stringify(o), { status: 200, headers: { 'Content-Type': 'application/json' } });

test('loadPlace starts on the quick photo while the sharp tiles are still coming, then hands over the sharp one with the same uv', async () => {
  const LAT = 45.52, LON = -122.68, f0 = makeFrame(LAT, LON, 0), g = (x, z) => f0.toGeo(x, z);
  const park = { type: 'way', id: 9191, tags: { leisure: 'skatepark' }, geometry: [g(-20, -12), g(20, -12), g(20, 12), g(-20, 12), g(-20, -12)] };
  const zoomOf = (u) => Number(u.split('/tile/')[1].split('/')[0]);
  const dom = fakeDom((u) => (zoomOf(u) >= 19 ? 900 : 20));
  const real = globalThis.fetch;
  globalThis.fetch = async (url, opts = {}) => (String(url).includes('/api/interpreter') ? json({ elements: decodeURIComponent(String(opts.body)).includes('out geom tags;') ? [park] : [] }) : new Response('', { status: 404 }));
  try {
    const t0 = performance.now();
    const lv = await loadPlace({ id: 'way/9191', name: 'x', lat: LAT, lon: LON }, { radius: 200, imageryZoom: 19 });
    const took = performance.now() - t0;
    assert.equal(lv.imagery.quick, true, 'started on the quick photo');
    assert.equal(lv.imagery.zoom, 17);
    assert.ok(took < 20 + QUICK_GRACE + 250, `without waiting for the sharp tiles (${took.toFixed(0)} ms, sharp at 900)`);
    const quickDraws = dom.drawn.filter((d) => d.c === lv.imagery.canvas);
    assert.ok(quickDraws.length > 0 && quickDraws.every((d) => zoomOf(d.u) === 17));
    const L = await lv.later;
    assert.ok(L && !L.imagery.quick && L.imagery.zoom === 19, 'the sharp photo follows');
    assert.equal(L.imagery.canvas.width, lv.imagery.canvas.width * 4, 'same extent, 4x the pixels');
    for (const [x, z] of [[0, 0], [150, -90], [-200, 200]]) assert.deepEqual(L.imagery.uv(x, z), lv.imagery.uv(x, z), 'same uv: the texture can swap pictures');
    assert.ok(Array.isArray(L.trees));
    // and with treesAfter, a sharp photo that lands while the park is still being built waits for the first frame too
    let go; const gate = new Promise((r) => { go = r; }), pending = Symbol('pending');
    const lv3 = await loadPlace({ id: 'way/9191', name: 'x', lat: LAT, lon: LON }, { radius: 200, imageryZoom: 19, treesAfter: gate }); assert.equal(lv3.imagery.quick, true);
    assert.equal(await Promise.race([lv3.later, sleep(1200).then(() => pending)]), pending, 'nothing from the sharp photo before the first frame'); go();
    const P3 = await lv3.sharpP; assert.ok(P3 && P3.zoom === 19 && !P3.quick, 'the sharp photo comes by itself'); const L3 = await lv3.later; assert.equal(L3.imagery, P3); assert.ok(L3 && L3.imagery.zoom === 19 && Array.isArray(L3.trees));
    // quick: false keeps the old behaviour (wait for the sharp photo)
    const lv2 = await loadPlace({ id: 'way/9191', name: 'x', lat: LAT, lon: LON }, { radius: 200, imageryZoom: 19, quick: false });
    assert.equal(lv2.imagery.quick, undefined); assert.equal(lv2.later, null); assert.equal(lv2.sharpP, null, 'nothing to swap');
  } finally { globalThis.fetch = real; dom.done(); }
});

test('treesAfter: with the sharp photo in time, the photo-read trees wait for the given moment (the first frame) and come in `later` with the same photo', async () => {
  const LAT = 45.53, LON = -122.67, f0 = makeFrame(LAT, LON, 0), g = (x, z) => f0.toGeo(x, z);
  const park = { type: 'way', id: 9292, tags: { leisure: 'skatepark' }, geometry: [g(-20, -12), g(20, -12), g(20, 12), g(-20, 12), g(-20, -12)] };
  const tree = { type: 'node', id: 77, lat: g(30, 30).lat, lon: g(30, 30).lon, tags: { natural: 'tree' } };
  const dom = fakeDom(() => 5);
  const real = globalThis.fetch;
  globalThis.fetch = async (url, opts = {}) => (String(url).includes('/api/interpreter') ? json({ elements: decodeURIComponent(String(opts.body)).includes('out geom tags;') ? [park] : [tree] }) : new Response('', { status: 404 }));
  try {
    let go; const gate = new Promise((r) => { go = r; });
    const lv = await loadPlace({ id: 'way/9292', name: 'x', lat: LAT, lon: LON }, { radius: 200, imageryZoom: 19, treesAfter: gate });
    assert.ok(!lv.imagery.quick, 'the sharp photo made it in time');
    assert.equal(lv.trees.length, 1, 'only mapped trees before the first frame'); assert.ok(lv.trees[0].r > 1.9 && lv.trees[0].r < 2.9);
    const pending = Symbol('pending');
    assert.equal(await Promise.race([lv.later, sleep(30).then(() => pending)]), pending, 'photo trees wait for the gate');
    go();
    const L = await lv.later;
    assert.equal(L.imagery, lv.imagery, 'same photo: nothing to swap');
    assert.ok(Array.isArray(L.trees));
    // without treesAfter they're read before the level is handed over, as before
    const lv2 = await loadPlace({ id: 'way/9292', name: 'x', lat: LAT, lon: LON }, { radius: 200, imageryZoom: 19 });
    assert.equal(lv2.later, null);
  } finally { globalThis.fetch = real; dom.done(); }
});

test('the scene swaps the sharp picture into the very texture the ground and roofs use', async () => {
  const { Scene3D } = await import('../src/render.js');
  const oldC = { id: 'quick' }, newC = { id: 'sharp' }, tex = { image: oldC, needsUpdate: false };
  const fake = { texCache: new Map([[oldC, tex]]) };
  assert.equal(Scene3D.prototype.sharpen.call(fake, oldC, newC), true);
  assert.equal(tex.image, newC); assert.equal(tex.needsUpdate, true);
  assert.equal(fake.texCache.get(newC), tex); assert.equal(fake.texCache.has(oldC), false);
  assert.equal(Scene3D.prototype.sharpen.call(fake, { id: 'other' }, newC), false, 'a level that never used it: nothing to do');
  let built = null, inval = 0;
  const host = { L: {}, buildTrees: (g) => { built = g.trees; }, shadowCache: { invalidate: () => inval++ } };
  Scene3D.prototype.addTrees.call(host, [{ x: 1, z: 2, r: 3 }]);
  assert.deepEqual(built, [{ x: 1, z: 2, r: 3 }]); assert.equal(inval, 1, 'shadows redrawn with the new trees');
  Scene3D.prototype.addTrees.call(host, []); assert.equal(inval, 1);
});

test('the quick photo\'s coarse tiles are fetched first (high priority) before the lookup, and are the ones it then draws', async () => {
  const { quickTilesNear, imageryTiles: IT } = await import('../src/geodata.js');
  const r = rng(5);
  for (let i = 0; i < 150; i++) {
    const lat = -55 + r() * 110, lon = -180 + r() * 360, R = [270, 410][i % 2], maxPx = [2048, 4096][i % 2], slack = [80, 150][i % 2];
    const early = quickTilesNear(lat, lon, R, 19, maxPx, slack);
    if (!early.length) continue;
    const f0 = makeFrame(lat, lon, 0), d = r() * slack, a = r() * 6.283;
    const c = f0.toGeo(Math.cos(a) * d, Math.sin(a) * d);
    const { z, tx0, tx1, ty0, ty1 } = IT(makeFrame(c.lat, c.lon, r() * 6.283), R, 19, maxPx);
    if (z - 2 !== early[0].z) continue;                 // the park's turn picked the other zoom
    const need = quickTiles(tx0, tx1, ty0, ty1, 4);
    for (const [x, y] of need) assert.ok(early.some((t) => t.x === x && t.y === y), `quick tile ${x},${y} was fetched early`);
    assert.ok(early.length <= 25, `a handful (${early.length})`);
  }
  const calls = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (url, opts = {}) => { calls.push({ url: String(url), priority: opts.priority }); return new Response('', { status: 404 }); };
  try { await loadPlace({ id: 'way/1', name: 'x', lat: 45.5, lon: -122.6 }, { radius: 200 }).catch(() => {}); } finally { globalThis.fetch = real; }
  const tiles = calls.filter((c) => c.url.includes('arcgisonline'));
  const firstLow = tiles.findIndex((c) => c.priority === 'low');
  assert.ok(firstLow > 0 && tiles.slice(0, firstLow).every((c) => c.priority === 'high' && c.url.includes('/tile/17/')), 'coarse tiles first, high priority');
  assert.ok(tiles.slice(firstLow).every((c) => c.priority === 'low' && c.url.includes('/tile/19/')), 'then the sharp ones, low priority');
});
