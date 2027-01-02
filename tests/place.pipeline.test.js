// place.js end to end, offline: loadPlace() with OpenStreetMap and Terrarium answers from fixtures (fetch stubbed),
// the way a map click builds a level. Also pins how tall real buildings become (height, levels, small-building
// types, the 200 m cap) and the terrain blend around the park. Assertions stay on the data pipeline, not on the
// generated layout, so layout work in parkgen.js does not trip them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/tracings.js';
import { assembleLevel, loadPlace, RADIUS } from '../src/place.js';
import { makeFrame, makeGrid, pointInPoly } from '../src/geo.js';
import { encodeRGB, terrariumRGB } from './pngenc.js';

const LAT = 52.3731, LON = 4.8922;                     // outside the US: no LiDAR request
const f0 = makeFrame(LAT, LON, 0);
const geo = (x, z) => { const g = f0.toGeo(x, z); return { lat: g.lat, lon: g.lon }; };
// closed like an OSM way (first node repeated at the end)
const box = (x0, z0, x1, z1) => [geo(x0, z0), geo(x1, z0), geo(x1, z1), geo(x0, z1), geo(x0, z0)];
const openBox = (x0, z0, x1, z1) => box(x0, z0, x1, z1).slice(0, 4);

test('building heights: height tag (capped at 200 m), levels x 3.2 + 1, otherwise a fair guess for its kind and place', () => {
  const ring = box(-25, -15, 25, 15);
  const b = (id, tags, x) => ({ type: 'way', id, tags: { building: 'yes', ...tags }, geometry: box(x, 60, x + 12, 72) });
  const around = [
    b(1, { height: '12.5' }, -150), b(2, { 'building:levels': '4' }, -120), b(3, { building: 'garage' }, -90),
    b(4, { building: 'apartments' }, -60), b(5, { height: '450' }, -30), b(6, { height: 'tall', 'building:levels': '2' }, 0),
    b(7, { building: 'house', 'building:levels': '3' }, 30),
  ];
  const lv = assembleLevel({ id: 'way/99', name: 'Heights', lat: LAT, lon: LON, ring, parkTags: {}, around, terrain: null, lidar: null });
  const h = Object.fromEntries(lv.buildings.map((x) => [x.id, Math.round(x.h * 1e9) / 1e9]));
  assert.ok(h[3] >= 2.8 && h[3] <= 3.8, `a garage is one low storey (${h[3]})`); assert.ok(h[4] > 9 && h[4] < 21, `apartments are three storeys or more (${h[4]})`);
  delete h[3]; delete h[4]; assert.deepEqual(h, { 1: 12.5, 2: 13.8, 5: 200, 6: 7.4, 7: 10.6 });
});

test('terrain: flat inside the park, real ground (relative to the park) past a 12 m smoothstep', () => {
  const ring = openBox(-20, -12, 20, 12);
  // ground rises 0.1 m per metre east, park centre at 30 m
  const n = 201, vals = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) vals[j * n + i] = 30 + 0.1 * (-500 + i * 5);
  const terrain = makeGrid(vals, n, n, -500, -500, 1000, 1000);
  const lv = assembleLevel({ id: 'way/2', name: 'Slope', lat: LAT, lon: LON, ring, parkTags: {}, around: [], terrain, lidar: null });
  assert.equal(lv.level, 30);
  const ground = lv.world.base;                              // bare ground under the park's features
  assert.equal(typeof ground, 'function');
  // a point well outside the blend: full relative terrain
  const far = { x: 200, z: 0 };
  assert.ok(Math.abs(ground(far.x, far.z) - 0.1 * far.x) < 0.3, `far ground ${ground(far.x, far.z)}`);
  // 6 m outside the east edge (x = 26): half way along the smoothstep, k = 0.5
  assert.ok(Math.abs(ground(26, 0) - (0.1 * 26) * 0.5) < 0.2, `blend ${ground(26, 0)}`);
  // inside the park: flat at the park level (features are built on top of this)
  for (const [x, z] of [[0, 0], [-18, 10], [18, -10]]) assert.ok(Math.abs(ground(x, z)) < 0.05, `park floor at ${x},${z}: ${ground(x, z)}`);
});

test('a closed OSM ring (first node repeated) still centres the level on the park (fixed Dec 18: centroid skips the closing node)', () => {
  const lv = assembleLevel({ id: 'way/3', name: 'Closed', lat: LAT, lon: LON, ring: box(-20, -12, 20, 12), parkTags: {}, around: [], terrain: null, lidar: null });
  const xs = lv.poly.map((p) => p.x), zs = lv.poly.map((p) => p.z);
  assert.ok(Math.abs(Math.min(...xs) + Math.max(...xs)) < 0.5, `x span ${Math.min(...xs)}..${Math.max(...xs)}`);
  assert.ok(Math.abs(Math.min(...zs) + Math.max(...zs)) < 0.5, `z span ${Math.min(...zs)}..${Math.max(...zs)}`);
});

// --- loadPlace with a stubbed network ---
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
async function withFetch(handler, fn) {
  const real = globalThis.fetch, calls = [];
  globalThis.fetch = async (url, opts = {}) => { calls.push(String(url)); return handler(String(url), opts); };
  try { return await fn(calls); } finally { globalThis.fetch = real; }
}

test('loadPlace: an OSM park, its neighbourhood and Terrarium ground become a playable level, no browser needed', async () => {
  const park = { type: 'way', id: 4242, tags: { leisure: 'skatepark', name: 'Fixture Plaza', 'skatepark:type': 'street' }, geometry: box(-30, -18, 30, 18) };
  const around = [
    { type: 'way', id: 10, tags: { building: 'yes', height: '9' }, geometry: box(60, -10, 80, 10) },
    { type: 'way', id: 11, tags: { building: 'yes', 'building:levels': '5' }, geometry: box(-90, 40, -70, 60) },
    { type: 'node', id: 12, lat: geo(-60, -60).lat, lon: geo(-60, -60).lon, tags: { natural: 'tree' } },
    { type: 'way', id: 13, tags: { highway: 'residential', name: 'Fixture Street' }, geometry: [geo(-200, 60), geo(200, 60)] },
  ];
  const tile = encodeRGB(256, 256, () => terrariumRGB(3));
  const steps = [];
  await withFetch((url, opts) => {
    if (url.includes('/api/interpreter')) {
      const q = decodeURIComponent(String(opts.body).slice(5));
      return json({ elements: q.includes('out geom tags;') ? [park] : around });
    }
    if (url.includes('elevation-tiles-prod/terrarium/15/')) return new Response(tile);
    return new Response('', { status: 404 });
  }, async (calls) => {
    const lv = await loadPlace({ id: null, name: 'Clicked', lat: LAT, lon: LON }, { progress: (s) => steps.push(s), radius: 200 });
    assert.equal(lv.osmId, 'way/4242');
    assert.equal(lv.name, 'Fixture Plaza', 'the OSM name beats the clicked label');
    assert.equal(lv.source, 'osm');
    assert.equal(lv.footprintReal, true);
    assert.equal(lv.level, 3, 'park ground level from Terrarium');
    assert.equal(lv.imagery, null, 'no canvas in Node: imagery skipped, level still built');
    assert.equal(lv.surround, null);
    assert.equal(lv.lidar, false);
    assert.ok(!calls.some((u) => u.includes('3DEPElevation')), 'no LiDAR request outside the US');
    assert.deepEqual(lv.buildings.map((b) => [b.id, b.h]).sort(), [[10, 9], [11, 17]]);
    assert.equal(lv.trees.length, 1);
    // the park footprint (60 x 36 m) is the poly, centred on the frame origin
    const xs = lv.poly.map((p) => p.x), zs = lv.poly.map((p) => p.z);
    assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) - 60) < 0.5 || Math.abs(Math.max(...zs) - Math.min(...zs) - 60) < 0.5, 'long side 60 m');
    assert.ok(pointInPoly(0, 0, lv.poly));
    assert.ok(Math.abs(lv.lat - LAT) < 1e-4 && Math.abs(lv.lon - LON) < 1e-4);
    // the skater starts inside the park on flat ground, and the building is solid
    const st = lv.spot.start;
    assert.ok(pointInPoly(st.x, st.z, lv.poly));
    assert.ok(lv.world.normal(st.x, st.z).y > 0.95);
    const b = lv.buildings.find((x) => x.id === 10).pts, cx = b.reduce((s, p) => s + p.x, 0) / b.length, cz = b.reduce((s, p) => s + p.z, 0) / b.length;
    assert.ok(lv.world.height(cx, cz) > 8);
    // terrain, LiDAR and imagery download alongside the neighbourhood now (perf, Dec 18 2026)
    assert.deepEqual(steps.slice(0, 3), ['Finding the park in OpenStreetMap', 'Loading buildings and mapped features', 'Shaping the ground']);
    assert.equal(steps.at(-1), 'Satellite imagery');
    assert.ok(RADIUS > 200);
  });
});

test('loadPlace: with the map servers down it still builds an improvised plaza at the clicked point', async () => {
  await withFetch(() => new Response('', { status: 503 }), async () => {
    const lv = await loadPlace({ id: null, name: 'Street spot here', lat: LAT + 0.01, lon: LON }, { radius: 150 });
    assert.equal(lv.source, 'point');
    assert.equal(lv.osmId, null);
    assert.equal(lv.name, 'Street spot here');
    assert.equal(lv.footprintReal, false);
    assert.equal(lv.quality, 'generated');
    assert.deepEqual(lv.poly, [{ x: -20, z: -14 }, { x: 20, z: -14 }, { x: 20, z: 14 }, { x: -20, z: 14 }]);
    assert.equal(lv.level, 0);
    assert.deepEqual(lv.buildings, []);
  });
});
