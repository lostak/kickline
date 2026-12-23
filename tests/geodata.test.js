// geodata.js: the network layer that turns a map click into real park data. Every test runs offline
// against a stubbed fetch, so the mirror failover, caching, park choice and terrain/LiDAR resampling
// are pinned with hand-worked numbers instead of live servers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  timeoutSignal, ringOf, overpass, parksInBBox, loadPlaceData, loadTerrain, loadLidar, searchPlace,
  TERRAIN_URL, LIDAR_URL,
} from '../src/geodata.js';
import { makeFrame, lonToPx, latToPx, mercX, mercY } from '../src/geo.js';
import { encodeRGB, terrariumRGB } from './pngenc.js';

const MIRRORS = ['overpass-api.de', 'overpass.kumi.systems', 'maps.mail.ru'];
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });

// Swap global fetch for the duration of fn; every call is recorded.
async function withFetch(handler, fn) {
  const real = globalThis.fetch, calls = [];
  globalThis.fetch = async (url, opts = {}) => { calls.push({ url: String(url), opts }); return handler(String(url), opts, calls.length); };
  try { return await fn(calls); } finally { globalThis.fetch = real; }
}
const queryOf = (opts) => decodeURIComponent(String(opts.body).replace(/^data=/, ''));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b} (±${tol})`);

// ---------- timeoutSignal ----------

test('timeoutSignal aborts after ms with a timeout reason', async () => {
  const t = timeoutSignal(null, 20);
  assert.equal(t.signal.aborted, false);
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(t.signal.aborted, true);
  assert.equal(t.signal.reason.message, 'timeout');
});

test('timeoutSignal follows the caller: an abort (or an already-aborted signal) passes its reason through', async () => {
  const c = new AbortController(), t = timeoutSignal(c.signal, 10000);
  c.abort(new Error('user left'));
  assert.equal(t.signal.aborted, true);
  assert.equal(t.signal.reason.message, 'user left');
  const dead = new AbortController(); dead.abort(new Error('already'));
  const t2 = timeoutSignal(dead.signal, 10000);
  assert.equal(t2.signal.aborted, true);
  assert.equal(t2.signal.reason.message, 'already');
});

test('timeoutSignal.done() disarms the timer', async () => {
  const t = timeoutSignal(null, 20);
  t.done();
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(t.signal.aborted, false);
});

// ---------- ringOf ----------

test('ringOf: way geometry, outer members of a relation (inner holes skipped), a node, nothing', () => {
  const g = (a, b) => ({ lat: a, lon: b });
  assert.deepEqual(ringOf({ geometry: [g(1, 2), g(3, 4), g(1, 2)] }), [g(1, 2), g(3, 4), g(1, 2)]);
  const rel = { members: [
    { role: 'outer', geometry: [g(0, 0), g(0, 1)] },
    { role: 'inner', geometry: [g(9, 9)] },
    { role: 'outer', geometry: [g(1, 1), g(1, 0)] },
    { role: 'outer' },                                      // member without geometry: ignored
  ] };
  assert.deepEqual(ringOf(rel), [g(0, 0), g(0, 1), g(1, 1), g(1, 0)]);
  assert.deepEqual(ringOf({ type: 'node', lat: 5, lon: 6 }), [g(5, 6)]);
  assert.deepEqual(ringOf({ type: 'way' }), []);
  // extra fields on geometry points are not carried along
  assert.deepEqual(ringOf({ geometry: [{ lat: 1, lon: 2, ele: 99 }] }), [g(1, 2)]);
});

// ---------- overpass ----------

test('overpass: POSTs the form-encoded query and answers repeats from memory', async () => {
  const q = '[out:json];node(1);out;';
  await withFetch(() => json({ elements: [{ type: 'node', id: 1 }] }), async (calls) => {
    const a = await overpass(q);
    assert.deepEqual(a.elements, [{ type: 'node', id: 1 }]);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].opts.method, 'POST');
    assert.equal(calls[0].opts.headers['Content-Type'], 'application/x-www-form-urlencoded');
    assert.equal(queryOf(calls[0].opts), q);
    assert.ok(calls[0].opts.signal instanceof AbortSignal, 'every request carries a timeout signal');
    const b = await overpass(q);
    assert.equal(b, a, 'same object from the in-memory cache');
    assert.equal(calls.length, 1, 'no second request');
  });
});

test('overpass: a failing mirror falls through to the next, and the next query starts at the one that worked', async () => {
  const host = (u) => MIRRORS.find((m) => u.includes(m));
  await withFetch((url) => (host(url) === 'overpass-api.de' || host(url) === 'maps.mail.ru' ? json({}, 504) : json({ elements: [] })), async (calls) => {
    // whichever mirror the module currently prefers, a 504 moves on until kumi answers
    const r = await overpass('[out:json];node(2);out;');
    assert.deepEqual(r.elements, []);
    assert.equal(host(calls.at(-1).url), 'overpass.kumi.systems');
    for (const c of calls.slice(0, -1)) assert.notEqual(host(c.url), 'overpass.kumi.systems');
    calls.length = 0;
    await overpass('[out:json];node(3);out;');
    assert.equal(calls.length, 1, 'remembered the working mirror');
    assert.equal(host(calls[0].url), 'overpass.kumi.systems');
  });
});

test('overpass: every mirror down -> throws the last error after trying all three', async () => {
  await withFetch(() => json({}, 503), async (calls) => {
    await assert.rejects(overpass('[out:json];node(4);out;'), /Overpass 503/);
    assert.equal(calls.length, 3);
    assert.deepEqual(new Set(calls.map((c) => MIRRORS.find((m) => c.url.includes(m)))), new Set(MIRRORS));
  });
});

test('overpass: a caller abort stops at once instead of trying other mirrors', async () => {
  const ctrl = new AbortController();
  await withFetch(async () => { ctrl.abort(new Error('closed')); throw new Error('aborted fetch'); }, async (calls) => {
    await assert.rejects(overpass('[out:json];node(5);out;', ctrl.signal), /aborted fetch/);
    assert.equal(calls.length, 1);
  });
});

test('overpass: the overall budget (1.6 x ms) stops a slow failover', async () => {
  await withFetch(async () => { await new Promise((r) => setTimeout(r, 60)); throw new Error('slow mirror'); }, async (calls) => {
    await assert.rejects(overpass('[out:json];node(6);out;', null, 20), /slow mirror/);
    assert.equal(calls.length, 1, '60 ms > 1.6 x 20 ms: no second mirror');
  });
});

// ---------- parksInBBox ----------

test('parksInBBox: bbox to 4 decimals, names with fallbacks, centers for ways, unplaceable elements dropped', async () => {
  const els = [
    { type: 'node', id: 11, lat: 39.75, lon: -105.01, tags: { name: 'Corner Park' } },
    { type: 'way', id: 22, center: { lat: 39.76, lon: -105.02 }, tags: { 'name:en': 'English Bowl' } },
    { type: 'relation', id: 33, center: { lat: 39.77, lon: -105.03 } },
    { type: 'way', id: 44, tags: { name: 'No geometry' } },
  ];
  await withFetch(() => json({ elements: els }), async (calls) => {
    const parks = await parksInBBox(39.123456, -105.5, 39.9, -104.987654);
    const q = queryOf(calls[0].opts);
    assert.ok(q.includes('(39.1235,-105.5000,39.9000,-104.9877)'), q);
    assert.ok(q.includes('"leisure"="skatepark"') && q.includes('out center tags 400'));
    assert.deepEqual(parks, [
      { id: 'node/11', name: 'Corner Park', lat: 39.75, lon: -105.01, tags: { name: 'Corner Park' } },
      { id: 'way/22', name: 'English Bowl', lat: 39.76, lon: -105.02, tags: { 'name:en': 'English Bowl' } },
      { id: 'relation/33', name: 'Skatepark', lat: 39.77, lon: -105.03, tags: {} },
    ]);
  });
});

// ---------- loadPlaceData ----------

// A park query (q1) answer and an "around" (q2/q3) answer, told apart by the query text.
function placeServer({ parks, around = [], aroundFails = false, smallAround = [] }) {
  return (url, opts) => {
    const q = queryOf(opts);
    if (q.includes('out geom tags;')) return parks === null ? json({}, 500) : json({ elements: parks });
    if (q.includes('out geom tags 9000')) return aroundFails ? json({}, 504) : json({ elements: around });
    if (q.includes('out geom tags 3000')) return json({ elements: smallAround });
    return json({}, 400);
  };
}
const sq = (lat, lon, s) => [{ lat, lon }, { lat, lon: lon + s }, { lat: lat + s, lon: lon + s }, { lat: lat + s, lon }];

test('loadPlaceData: picks the nearest park outline (ways beat a closer node) and centers the neighbourhood on it', async () => {
  const lat = 45.5, lon = -122.6;
  const parks = [
    { type: 'node', id: 1, lat, lon, tags: { name: 'Pin' } },                                   // right on the click, but just a pin
    { type: 'way', id: 2, geometry: sq(lat + 0.002, lon, 0.0004), tags: { name: 'Far bowl' } },
    { type: 'way', id: 3, geometry: sq(lat + 0.0005, lon, 0.0004), tags: { name: 'Near plaza' } },
  ];
  const around = [{ type: 'way', id: 99, tags: { building: 'yes' }, geometry: sq(lat, lon + 0.001, 0.0001) }];
  const steps = [];
  await withFetch(placeServer({ parks, around }), async (calls) => {
    const d = await loadPlaceData(lat, lon, null, 460, null, (s) => steps.push(s));
    assert.equal(d.park.id, 3);
    assert.equal(d.ring.length, 4);
    // centre = mean of the four corners
    near(d.center.lat, lat + 0.0007, 1e-12, 'center lat');
    near(d.center.lon, lon + 0.0002, 1e-12, 'center lon');
    assert.deepEqual(d.around, around);
    assert.deepEqual(steps, ['Finding the park in OpenStreetMap', 'Loading buildings and mapped features']);
    const q2 = queryOf(calls[1].opts);
    assert.ok(q2.includes(`(around:460,${d.center.lat},${d.center.lon})`), 'neighbourhood radius around the park centre');
  });
});

test('loadPlaceData: an explicit park id wins over distance, even a node', async () => {
  const lat = 45.51, lon = -122.61;
  const parks = [
    { type: 'way', id: 7, geometry: sq(lat, lon, 0.0004) },
    { type: 'node', id: 8, lat: lat + 0.01, lon, tags: {} },
  ];
  await withFetch(placeServer({ parks }), async () => {
    const d = await loadPlaceData(lat, lon, 'node/8', 300);
    assert.equal(d.park.id, 8);
    assert.deepEqual(d.ring, [{ lat: lat + 0.01, lon }]);
    assert.deepEqual(d.center, { lat: lat + 0.01, lon }, 'a single-point ring centres on the point');
  });
});

test('loadPlaceData: only nodes nearby -> nearest node; no park at all -> the clicked point', async () => {
  const lat = 45.52, lon = -122.62;
  await withFetch(placeServer({ parks: [
    { type: 'node', id: 21, lat: lat + 0.003, lon },
    { type: 'node', id: 22, lat: lat + 0.001, lon },
  ] }), async () => {
    const d = await loadPlaceData(lat, lon, null, 300);
    assert.equal(d.park.id, 22);
  });
  await withFetch(placeServer({ parks: null }), async () => {
    const d = await loadPlaceData(lat + 1, lon, null, 300);
    assert.equal(d.park, null);
    assert.deepEqual(d.ring, []);
    assert.deepEqual(d.center, { lat: lat + 1, lon });
  });
});

test('loadPlaceData: a busy server falls back to a 220 m neighbourhood and says so', async () => {
  const lat = 45.53, lon = -122.63;
  const small = [{ type: 'way', id: 5, tags: { highway: 'residential' }, geometry: sq(lat, lon, 0.001) }];
  const steps = [];
  await withFetch(placeServer({ parks: [{ type: 'way', id: 4, geometry: sq(lat, lon, 0.0004) }], aroundFails: true, smallAround: small }), async (calls) => {
    const d = await loadPlaceData(lat, lon, null, 460, null, (s) => steps.push(s));
    assert.deepEqual(d.around, small);
    assert.equal(steps.at(-1), 'Busy map server, loading a smaller area');
    const q3 = queryOf(calls.at(-1).opts);
    assert.ok(q3.includes('around:220,'), 'radius capped at 220 m');
    assert.ok(!q3.includes('around:460,'));
  });
});

test('loadPlaceData: a caller abort during the park search propagates', async () => {
  const ctrl = new AbortController();
  await withFetch(async () => { ctrl.abort(); throw new Error('aborted'); }, async () => {
    await assert.rejects(loadPlaceData(45.54, -122.64, null, 300, ctrl.signal), /aborted/);
  });
});

// ---------- loadTerrain ----------

test('loadTerrain: decodes Terrarium PNG tiles into a 4 m grid, east and south the right way round', async () => {
  const lat = 39.7593, lon = -105.0028, R = 60, z = 15;
  const frame = makeFrame(lat, lon, 0);
  const corners = [frame.toGeo(-R, -R), frame.toGeo(R, -R), frame.toGeo(-R, R), frame.toGeo(R, R)];
  const TX0 = Math.floor(Math.min(...corners.map((p) => lonToPx(p.lon, z))) / 256);
  const TY0 = Math.floor(Math.min(...corners.map((p) => latToPx(p.lat, z))) / 256);
  // a gentle ramp in tile pixels: +0.5 m per pixel east, +0.25 m per pixel south (continuous across tiles)
  const h = (gx, gy) => 1000 + 0.5 * (gx - TX0 * 256) + 0.25 * (gy - TY0 * 256);
  await withFetch((url) => {
    const m = url.match(/terrarium\/(\d+)\/(\d+)\/(\d+)\.png$/);
    assert.ok(m, url);
    const [tz, tx, ty] = m.slice(1).map(Number);
    assert.equal(tz, z);
    return new Response(encodeRGB(256, 256, (x, y) => terrariumRGB(h(tx * 256 + x, ty * 256 + y))));
  }, async (calls) => {
    const grid = await loadTerrain(frame, R, null);
    assert.equal(grid.cols, 31); assert.equal(grid.rows, 31);           // 2R / 4 m + 1
    assert.equal(grid.x0, -R); assert.equal(grid.w, 2 * R);
    for (const c of calls) assert.equal(c.url, TERRAIN_URL.replace('{z}', z).replace(/\{x\}\/\{y\}/, c.url.match(/(\d+\/\d+)\.png$/)[1]));
    for (const [x, zz] of [[0, 0], [-40, 20], [36, -28], [20, 40]]) {
      const g = frame.toGeo(x, zz);
      near(grid.sample(x, zz), h(lonToPx(g.lon, z), latToPx(g.lat, z)), 0.6, `height at ${x},${zz}`);
    }
    assert.ok(grid.sample(40, 0) > grid.sample(-40, 0) + 10, 'higher to the east');
    assert.ok(grid.sample(0, 40) > grid.sample(0, -40) + 5, 'higher to the south (z = south)');
  });
});

test('loadTerrain: tiles with no data in them are filled from the level above, so no park gets a cliff that is not there', async () => {
  // 45.0 N in France: a strip of the world's tiles there reads -32768 m at every pixel
  const lat = 45.01, lon = 4.9, R = 900, frame = makeFrame(lat, lon, 0), Z = 15;
  const land = (gx, gy, z) => { const k = 2 ** (Z - z), g = [gx * k, gy * k]; return 160 + 12 * Math.sin(g[0] / 90) + 9 * Math.cos(g[1] / 70); };   // smooth hills, the same at every zoom
  const serve = (odd) => (url) => {
    const [z, tx, ty] = url.match(/terrarium\/(\d+)\/(\d+)\/(\d+)\.png$/).slice(1).map(Number);
    return new Response(encodeRGB(256, 256, (x, y) => terrariumRGB(odd(z, tx, ty, x, y) ?? land(tx * 256 + x + 0.5, ty * 256 + y + 0.5, z))));
  };
  const C = [Math.floor(lonToPx(lon, Z) / 256), Math.floor(latToPx(lat, Z) / 256)];
  const spots = []; for (let x = -840; x <= 840; x += 60) for (let zz = -840; zz <= 840; zz += 60) spots.push([x, zz]);
  const good = await withFetch(serve(() => null), async (calls) => { const g = await loadTerrain(frame, R, null); assert.ok(calls.every((c) => c.url.includes('/15/')), 'good land: nothing extra is fetched'); return g; });
  const off = (g) => Math.max(...spots.map(([x, z]) => Math.abs(g.sample(x, z) - good.sample(x, z))));
  // the whole middle row empty, at two zooms; the tiles above and below it 9 m off (a poor stand-in)
  await withFetch(serve((z, tx, ty) => (z >= 14 && ty >> (z - 14) === C[1] >> 1 ? -32768 : null)), async (calls) => {
    const g = await loadTerrain(frame, R, null); assert.ok(off(g) < 2.5, `worst ${off(g).toFixed(2)} m`);
    const urls = calls.filter((c) => /\/1[34]\//.test(c.url)).map((c) => c.url); assert.equal(new Set(urls).size, urls.length, 'each tile above is asked for once');
  });
  await withFetch(serve((z, tx, ty, x, y) => (z !== 15 ? null : ty === C[1] ? -32768 : ty === C[1] + 1 ? land(tx * 256 + x, ty * 256 + y, 15) + 9 : null)), async () => {
    const g = await loadTerrain(frame, R, null); assert.ok(off(g) < 1.5, `next to the hole too: ${off(g).toFixed(2)} m`);
  });
  // a pit of bad pixels: patched
  await withFetch(serve((z, tx, ty, x, y) => (z === 15 && ty === C[1] && tx === C[0] && x > 100 && x < 107 && y > 90 && y < 96 ? -1110 : null)), async () => { assert.ok(off(await loadTerrain(frame, R, null)) < 1.5); });
});

test('holes: sea is not one, and a good tile is left exactly alone', async () => {
  const { holed, mend, above } = await import('../src/heights.js');
  const shelf = new Float32Array(65536); for (let i = 0; i < 65536; i++) shelf[i] = 30 - (i % 256) * 9;
  assert.equal(holed(shelf), false); assert.equal(holed(new Float32Array(65536).fill(-430)), false); assert.equal(holed(new Float32Array(65536).fill(-32768)), true);
  const h = Float32Array.from({ length: 65536 }, (_, i) => 200 + (i % 256) * 0.4), was = h.slice();
  assert.equal(mend(h, was.map((v) => v + 1), 15), ''); assert.deepEqual(h, was);
  assert.equal(above(TERRAIN_URL.replace('{z}', 15).replace('{x}', 16941).replace('{y}', 11785)), TERRAIN_URL.replace('{z}', 14).replace('{x}', 8470).replace('{y}', 5892));
});

// ---------- loadLidar ----------

// Answers the 3DEP exportImage request with a float32 BSQ raster built from pixel coords.
function lidarServer(value, { bsq = 200, tiff = 500 } = {}) {
  return (url) => {
    const [W, H] = url.match(/size=(\d+),(\d+)/).slice(1).map(Number);
    if (url.endsWith('format=bsq')) {
      if (bsq !== 200) return new Response('', { status: bsq });
      const f = new Float32Array(W * H + 7);                     // the server pads the end
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) f[j * W + i] = value(i, j, W, H);
      return new Response(f.buffer);
    }
    return new Response('', { status: tiff });
  };
}

test('loadLidar: outside the US there is no 3DEP coverage and no request', async () => {
  await withFetch(() => { throw new Error('should not fetch'); }, async (calls) => {
    assert.equal(await loadLidar(makeFrame(51.5, -0.12, 0), { x0: -10, x1: 10, z0: -10, z1: 10 }, null), null);
    assert.equal(await loadLidar(makeFrame(-33.9, 151.2, 0), { x0: -10, x1: 10, z0: -10, z1: 10 }, null), null);
    assert.equal(calls.length, 0);
  });
});

test('loadLidar: resamples the north-up mercator raster onto a rotated local frame at 0.5 m', async () => {
  const frame = makeFrame(39.7593, -105.0028, 0.5);
  const box = { x0: -12, x1: 12, z0: -8, z1: 8 };
  const corners = [frame.toGeo(box.x0, box.z0), frame.toGeo(box.x1, box.z0), frame.toGeo(box.x0, box.z1), frame.toGeo(box.x1, box.z1)];
  const lats = corners.map((c) => c.lat), lons = corners.map((c) => c.lon);
  const xmin = mercX(Math.min(...lons)), xmax = mercX(Math.max(...lons)), ymin = mercY(Math.min(...lats)), ymax = mercY(Math.max(...lats));
  let size;
  // linear in pixel coords: +0.1 m per column east, +0.05 m per row south
  const val = (i, j, W, H) => { size = [W, H]; return 1600 + 0.1 * i + 0.05 * j; };
  await withFetch(lidarServer(val), async (calls) => {
    const g = await loadLidar(frame, box, null);
    assert.equal(calls.length, 1);
    const u = calls[0].url;
    assert.ok(u.startsWith(LIDAR_URL + '?'), u);
    assert.ok(u.includes(`bbox=${xmin},${ymin},${xmax},${ymax}`) && u.includes('bboxSR=3857') && u.includes('pixelType=F32'));
    assert.equal(g.cols, 49); assert.equal(g.rows, 33);                    // 24 m and 16 m at 0.5 m
    assert.equal(g.x0, -12); assert.equal(g.z0, -8);
    const [W, H] = size;
    for (const [x, z] of [[0, 0], [-6, 3], [7, -4.5], [10, 6]]) {
      const p = frame.toGeo(x, z);
      const pi = ((mercX(p.lon) - xmin) / (xmax - xmin)) * (W - 1), pj = ((ymax - mercY(p.lat)) / (ymax - ymin)) * (H - 1);
      near(g.sample(x, z), 1600 + 0.1 * pi + 0.05 * pj, 0.01, `lidar at ${x},${z}`);
    }
  });
});

test('loadLidar: patchy nodata is filled with the median; mostly nodata means no LiDAR', async () => {
  const frame = makeFrame(39.76, -105.0, 0), box = { x0: -10, x1: 10, z0: -10, z1: 10 };
  // left 20% of columns are nodata (-3.4e38), the rest flat at 1500.5 m
  await withFetch(lidarServer((i, j, W) => (i < W * 0.2 ? -3.4e38 : 1500.5)), async () => {
    const g = await loadLidar(frame, box, null);
    assert.ok(g, 'enough good cells');
    for (const v of g.values) near(v, 1500.5, 1e-3, 'filled');
  });
  // 50% nodata: below the 60% threshold
  await withFetch(lidarServer((i, j, W) => (i < W * 0.5 ? NaN : 1500.5)), async () => {
    assert.equal(await loadLidar(frame, box, null), null);
  });
  // heights outside -500..9000 m count as nodata too
  await withFetch(lidarServer(() => 12000), async () => {
    assert.equal(await loadLidar(frame, box, null), null);
  });
});

test('loadLidar: BSQ refused -> tries TIFF -> both refused gives null', async () => {
  await withFetch(lidarServer(() => 1, { bsq: 500, tiff: 502 }), async (calls) => {
    assert.equal(await loadLidar(makeFrame(39.76, -105.0, 0), { x0: -5, x1: 5, z0: -5, z1: 5 }, null), null);
    assert.deepEqual(calls.map((c) => c.url.match(/format=(\w+)$/)[1]), ['bsq', 'tiff']);
  });
});

// ---------- searchPlace ----------

test('searchPlace: Nominatim results become numbers, the query is encoded, one request a second at most', async () => {
  const rows = [{ display_name: 'Denver, Colorado, United States', lat: '39.7392', lon: '-104.9849', boundingbox: ['39.61', '39.91', '-105.10', '-104.60'] }, { display_name: 'Nowhere', lat: '1', lon: '2' }];
  await withFetch(() => json(rows), async (calls) => {
    const r = await searchPlace('Denver & co');
    assert.ok(calls[0].url.includes('q=Denver%20%26%20co'), calls[0].url);
    assert.ok(calls[0].url.startsWith('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6'));
    assert.equal(calls[0].opts.headers['Accept-Language'], 'en');
    assert.deepEqual(r, [
      { name: 'Denver, Colorado, United States', lat: 39.7392, lon: -104.9849, bbox: [39.61, 39.91, -105.1, -104.6] },
      { name: 'Nowhere', lat: 1, lon: 2, bbox: undefined },
    ]);
    const t0 = Date.now();
    await searchPlace('again');
    assert.ok(Date.now() - t0 >= 1000, 'second search waits out the 1.1 s politeness gap');
  });
  await withFetch(() => json({}, 503), async () => {
    await new Promise((r) => setTimeout(r, 1100));
    await assert.rejects(searchPlace('x'), /Search failed/);
  });
});
