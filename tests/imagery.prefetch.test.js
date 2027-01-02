// Load time (perf, Dec 18 2026). On a park that isn't baked, the photo tiles used to start only after
// the park lookup (Overpass, 2-12 s on a busy day) said where the park is and how it's turned. The
// tiles near the index point are needed whatever the lookup says, so they start at once. These pin
// that every early tile is one the real load asks for (no wasted downloads), and that they go first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { imageryTiles, imageryTilesNear, prefetchZoom, PREFETCH_TURNS } from '../src/geodata.js';
import { packPlace } from '../src/baked.js';
import '../src/tracings.js';
import { loadPlace } from '../src/place.js';
import { makeFrame } from '../src/geo.js';

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function withFetch(handler, fn) {
  const real = globalThis.fetch, calls = [];
  globalThis.fetch = async (url, opts = {}) => { const c = { url: String(url), t: performance.now(), opts }; calls.push(c); return handler(String(url), opts, calls.length - 1); };
  try { return await fn(calls); } finally { globalThis.fetch = real; }
}
const queryOf = (opts) => decodeURIComponent(String(opts.body).slice(5));
const inRange = (t, r) => t.z === r.z && t.x >= r.tx0 && t.x <= r.tx1 && t.y >= r.ty0 && t.y <= r.ty1;
// deterministic pseudo-random numbers
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }

for (const slack of [150, 80]) test(`slack ${slack} m: every early tile is in the real load's range when the park's turn picks the same zoom, and the turns that don't are a small minority`, () => {
  const r = rng(slack);
  let places = 0, sameZoom = 0, turns = 0;
  const fracs = [];
  for (let i = 0; i < 300; i++) {
    const lat = -60 + r() * 120, lon = -180 + r() * 360;
    const [R, z, px] = [[410, 19, 4096], [410, 18, 4096], [270, 19, 2048], [270, 18, 2048]][i % 4];
    const early = imageryTilesNear(lat, lon, R, z, px, slack);
    if (!early.length) continue;
    places++;
    for (let k = 0; k < 4; k++) {
      // the park's centre is up to `slack` m from the pin, its long axis any angle
      const f0 = makeFrame(lat, lon, 0), d = r() * slack, a = r() * Math.PI * 2;
      const c = f0.toGeo(Math.cos(a) * d, Math.sin(a) * d);
      const real = imageryTiles(makeFrame(c.lat, c.lon, r() * Math.PI * 2 - Math.PI), R, z, px);
      turns++;
      if (real.z !== early[0].z) continue;
      sameZoom++;
      for (const t of early) assert.ok(inRange(t, real), `tile ${t.z}/${t.x}/${t.y} outside the real range at ${lat.toFixed(3)},${lon.toFixed(3)}`);
      fracs.push(early.length / ((real.tx1 - real.tx0 + 1) * (real.ty1 - real.ty0 + 1)));
    }
  }
  assert.ok(places > 200, `most places get early tiles (${places}/300)`);
  assert.ok(sameZoom / turns >= 0.85, `the early zoom is the real one ${(100 * sameZoom / turns).toFixed(0)}% of the time`);
  const mean = fracs.reduce((s, f) => s + f, 0) / fracs.length;
  assert.ok(mean > (slack < 100 ? 0.15 : 0.08), `a useful share of the tiles starts early (mean ${(mean * 100).toFixed(0)}%)`);
});

test('the early zoom is the one at least 3 in 4 turns pick, else none', () => {
  let split = 0;
  for (let lat = -60; lat <= 60; lat += 1) for (const R of [270, 410]) {
    const n = {};
    for (let k = 0; k < PREFETCH_TURNS; k++) { const z = imageryTiles(makeFrame(lat, 3, (k * Math.PI) / 2 / PREFETCH_TURNS), R, 19, 4096).z; n[z] = (n[z] || 0) + 1; }
    const best = Math.max(...Object.values(n)), z = prefetchZoom(lat, 3, R, 19, 4096);
    if (best / PREFETCH_TURNS >= 0.75) assert.equal(n[z], best);
    else { split++; assert.equal(z, null); assert.deepEqual(imageryTilesNear(lat, 3, R, 19, 4096), []); }
  }
  assert.ok(split > 0, 'some places really are split, and get nothing');
});

test('the early tiles are the real ones: same server, zoom and address format', () => {
  const t = imageryTilesNear(40.7, -73.99, 220, 19, 4096);
  assert.ok(t.length > 0);
  for (const x of t) assert.equal(x.url, `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${x.z}/${x.y}/${x.x}`);
  assert.ok(t.every((x) => x.z === t[0].z));
});

test('no early tiles when the area is too small to be sure of', () => {
  assert.deepEqual(imageryTilesNear(45, 7, 190, 19, 4096, 150), [], 'only 40 m of certainty: skip');
  assert.ok(imageryTilesNear(45, 7, 190, 19, 4096, 80).length > 0);
});

test('loadPlace starts the photo tiles before the park lookup answers, and each one is a tile the real load uses', async () => {
  const LAT = 41.836, LON = -87.73, f0 = makeFrame(LAT, LON, 0);
  // the park's outline is 60 m from the index point and turned 30°
  const rot = makeFrame(f0.toGeo(60, -40).lat, f0.toGeo(60, -40).lon, Math.PI / 6);
  const g = (x, z) => rot.toGeo(x, z);
  const park = { type: 'way', id: 6161, tags: { leisure: 'skatepark' }, geometry: [g(-25, -10), g(25, -10), g(25, 10), g(-25, 10), g(-25, -10)] };
  let q1Done = null;
  await withFetch(async (url, opts) => {
    if (url.includes('/api/interpreter')) {
      const q = queryOf(opts);
      if (q.includes('out geom tags;')) { await sleep(200); q1Done = performance.now(); return json({ elements: [park] }); }
      return json({ elements: [] });
    }
    return new Response('', { status: 404 });
  }, async (calls) => {
    const lv = await loadPlace({ id: null, name: 'Early', lat: LAT, lon: LON }, { radius: 200 });
    assert.equal(lv.osmId, 'way/6161');
    // the sharp tiles (the quick photo's coarse ones go first, high priority: tests/imagery.quick.test.js)
    const tiles = calls.filter((c) => c.url.includes('arcgisonline') && c.opts.priority === 'low');
    assert.ok(tiles.length >= 4, `photo tiles prefetched (${tiles.length})`);
    assert.ok(tiles.every((c) => c.t < q1Done), 'all of them before the park lookup answered');
    assert.equal(tiles[0].opts.mode, 'cors', 'same request mode as the game\'s <img crossOrigin> so the cache entry is reused');
    const real = imageryTiles(lv.frame, 210, 19, 4096);
    for (const c of tiles) {
      const [z, y, x] = c.url.split('/tile/')[1].split('/').map(Number);
      assert.ok(inRange({ z, x, y }, real), `prefetched ${z}/${x}/${y} is one the real load needs`);
    }
    // a park picked from the index (id known) sits near its pin, so a wider circle starts early
    const before = calls.length;
    await loadPlace({ id: 'way/6161', name: 'Early', lat: LAT, lon: LON }, { radius: 200 });
    const run = calls.slice(before), more = run.slice(0, run.findIndex((c) => !c.url.includes('arcgisonline'))).filter((c) => c.opts.priority === 'low');   // the burst before the lookup
    assert.ok(more.length > tiles.length, `indexed park: ${more.length} early tiles vs ${tiles.length} for a clicked point`);
    for (const c of more) {
      const [z, y, x] = c.url.split('/tile/')[1].split('/').map(Number);
      assert.ok(inRange({ z, x, y }, real), `prefetched ${z}/${x}/${y} is one the real load needs`);
    }
  });
});

test('baked featured parks warm their tiles alongside the bake download: every warmed photo tile is one the real load needs, one bake request', async () => {
  const f0 = makeFrame(40.75, -73.99, 0), g = (x, z) => f0.toGeo(x, z);
  // the park's outline is centred 30 m off the pin and turned: the real load's range differs a little
  const park = { type: 'way', id: 7171, tags: { leisure: 'skatepark' }, geometry: [g(10, -2), g(50, 8), g(46, 30), g(6, 20), g(10, -2)] };
  const bakedDoc = packPlace({ key: 'early-baked', lat: 40.75, lon: -73.99, radius: 1300, park, around: [], date: '2026-12-18' });
  // (the bake does not arrive before a photo tile has been asked for: told by the order, not by the clock, which a busy machine stretches)
  let warmed, waited = false; const asked = new Promise((ok) => { warmed = () => ok(true); });
  await withFetch(async (url) => {
    if (url.includes('arcgisonline')) warmed();
    if (url.includes('data/places/')) { waited = await Promise.race([asked, sleep(3000).then(() => false)]); return json(bakedDoc); }
    if (url.includes('/api/interpreter')) return json({ elements: [] });
    return new Response('', { status: 404 });
  }, async (calls) => {
    const lv = await loadPlace({ id: null, name: 'Baked', lat: 40.75, lon: -73.99 }, { radius: 200, bake: 'early-baked', quick: false });
    assert.equal(lv.osmId, 'way/7171', 'the baked park was used');
    assert.equal(calls.filter((c) => c.url.includes('data/places/')).length, 1, 'one bake download');
    const early = calls.filter((c) => c.url.includes('arcgisonline') && c.opts.priority === 'low');
    assert.ok(early.length > 0, 'photo tiles warmed');
    assert.ok(waited, 'warmed while the bake was still downloading');
    const real = imageryTiles(lv.frame, 210, 19, 4096);
    for (const c of early) {
      const [z, y, x] = c.url.split('/tile/')[1].split('/').map(Number);
      assert.ok(inRange({ z, x, y }, real), `warmed ${z}/${x}/${y} is one the real load needs`);
    }
    const terr = calls.filter((c) => c.url.includes('elevation-tiles-prod'));
    assert.ok(terr.length >= 1 && terr[0].opts.priority === 'high', 'terrain tiles warmed at high priority');
  });
});
