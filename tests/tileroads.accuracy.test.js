// Streets from the vector tiles (surround.js roadsFromTiles) when Overpass is too slow, and loadPlace using
// them so a first visit still gets sidewalks, lamps, crosswalks and parked cars.
import test from 'node:test';
import assert from 'node:assert/strict';
import { roadsFromTiles, tilesFor } from '../src/surround.js';
import '../src/tracings.js';
import { loadPlace } from '../src/place.js';
import { junctions } from '../src/streetscape.js';
import { makeFrame, lonToPx, latToPx } from '../src/geo.js';

const LAT = 52.3731, LON = 4.8922;
const frame = makeFrame(LAT, LON, 0);
const Z = 14, E = 4096;
// tile coordinates of the frame origin
const px = lonToPx(LON, Z), py = latToPx(LAT, Z);
const TX = Math.floor(px / 256), TY = Math.floor(py / 256);
const ox = Math.round((px / 256 - TX) * E), oy = Math.round((py / 256 - TY) * E);
const line = (cls, pts, props = {}) => ({ type: 2, props: { class: cls, ...props }, rings: [pts] });
const tileOf = (x, y, features) => ({ z: Z, x, y, layers: { transportation: { extent: E, features } } });

test('tile streets: class -> highway, clipped to their tile, one-way and bridges kept, alleys known as such, paths and ramps dropped', () => {
  const t = tileOf(TX, TY, [
    line('minor', [[-300, oy], [E + 300, oy]]),
    line('secondary', [[ox, -50], [ox, E + 50]], { oneway: -1 }),
    line('tertiary', [[ox + 200, 0], [ox + 200, E]], { brunnel: 'bridge' }),
    line('path', [[0, oy + 100], [E, oy + 100]]),
    line('service', [[0, oy + 200], [E, oy + 200]], { service: 'alley' }),
    line('primary', [[0, oy + 300], [E, oy + 300]], { ramp: 1 }),
  ]);
  const ways = roadsFromTiles([t], frame, 5000);
  assert.deepEqual(ways.map((w) => w.tags.highway), ['residential', 'secondary', 'tertiary', 'service']); assert.equal(ways[3].tags.service, 'alley');
  assert.equal(ways[1].tags.oneway, '-1');
  assert.equal(ways[2].tags.bridge, 'yes');
  // the minor road runs east-west through the origin and stops at the tile edges (no buffer overhang)
  const pts = ways[0].geometry.map((g) => frame.toLocal(g.lat, g.lon));
  assert.equal(pts.length, 2);
  for (const p of pts) assert.ok(Math.abs(p.z) < 2, `on the origin's row (${p.z})`);
  const tileW = (40075016.7 * Math.cos((LAT * Math.PI) / 180)) / 2 ** Z;     // metres across one z14 tile here
  assert.ok(Math.abs(Math.abs(pts[1].x - pts[0].x) - tileW) < 1, `clipped length ${Math.abs(pts[1].x - pts[0].x)} vs tile ${tileW}`);
  // far away from the level: dropped
  assert.equal(roadsFromTiles([t], frame, 1).length >= 1, true);
  assert.equal(roadsFromTiles([tileOf(TX + 40, TY, [line('minor', [[0, 10], [E, 10]])])], frame, 1000).length, 0);
});

test('tile streets: a street crossing a tile edge becomes two ways that meet end to end (no overlap, no fake junction)', () => {
  const a = tileOf(TX, TY, [line('minor', [[E - 600, oy], [E + 80, oy]])]);
  const b = tileOf(TX + 1, TY, [line('minor', [[-80, oy], [600, oy]])]);
  const ways = roadsFromTiles([a, b], frame, 5000);
  assert.equal(ways.length, 2);
  const L = ways.map((w) => w.geometry.map((g) => frame.toLocal(g.lat, g.lon)));
  const end = L[0][L[0].length - 1], start = L[1][0];
  assert.ok(Math.hypot(end.x - start.x, end.z - start.z) < 0.05, 'meet at the tile edge');
  const roads = L.map((pts, i) => ({ id: i, hw: 3.5, tags: { highway: 'residential' }, pts }));
  assert.equal(junctions(roads).length, 0);
});

// --- loadPlace: Overpass too slow for the neighbourhood, streets come from the tiles ---
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
const varint = (n) => { const o = []; while (n > 127) { o.push((n & 127) | 128); n = Math.floor(n / 128); } o.push(n); return o; };
const key = (f, w) => varint(f * 8 + w);
const ld = (f, bytes) => [...key(f, 2), ...varint(bytes.length), ...bytes];
const str = (s) => [...new TextEncoder().encode(s)];
const zig = (n) => (n < 0 ? -2 * n - 1 : 2 * n);
function mvtLines(lines) {
  // one 'transportation' layer, every feature class=<cls>, LineString geometry
  const classes = [...new Set(lines.map((l) => l.cls))];
  let layer = [...ld(1, str('transportation'))];
  for (const l of lines) {
    const g = []; let x = 0, y = 0;
    g.push(1 | (1 << 3), zig(l.pts[0][0] - x), zig(l.pts[0][1] - y)); x = l.pts[0][0]; y = l.pts[0][1];
    g.push(2 | ((l.pts.length - 1) << 3));
    for (const p of l.pts.slice(1)) { g.push(zig(p[0] - x), zig(p[1] - y)); x = p[0]; y = p[1]; }
    layer.push(...ld(2, [...key(3, 0), 2, ...ld(2, [0, classes.indexOf(l.cls)].flatMap(varint)), ...ld(4, g.flatMap(varint))]));
  }
  layer.push(...ld(3, str('class')));
  for (const c of classes) layer.push(...ld(4, ld(1, str(c))));
  layer.push(...key(5, 0), ...varint(E));
  return new Uint8Array(ld(3, layer));
}

async function slowServerPlace({ fast = false } = {}) {
  const geo = (x, z) => frame.toGeo(x, z);
  const box = (x0, z0, x1, z1) => [geo(x0, z0), geo(x1, z0), geo(x1, z1), geo(x0, z1), geo(x0, z0)];
  const park = { type: 'way', id: 77, tags: { leisure: 'skatepark', name: 'Slow Server Plaza' }, geometry: box(-30, -18, 30, 18) };
  const real = globalThis.fetch;
  const wanted = new Set(tilesFor(frame, 400).map((t) => `${t.x}/${t.y}`));
  globalThis.fetch = async (url, opts = {}) => {
    url = String(url);
    if (url.includes('/api/interpreter')) {
      const q = decodeURIComponent(String(opts.body).slice(5));
      if (q.includes('way["building"]')) { if (!fast) await new Promise((r) => setTimeout(r, 400)); return new Response('', { status: 504 }); }
      if (q.includes('out geom tags 500;')) return json({ elements: [] });
      return json({ elements: [park] });
    }
    if (url === 'https://tiles.openfreemap.org/planet') return json({ tiles: ['https://t.test/{z}/{x}/{y}.pbf'] });
    const m = url.match(/t\.test\/14\/(\d+)\/(\d+)\.pbf/);
    if (m) {
      const [x, y] = [+m[1], +m[2]];
      if (!wanted.has(`${x}/${y}`)) return new Response(new Uint8Array(0));
      const lines = [];
      // a residential street 60 m south of the park and a tertiary crossing it, in whichever tile holds them
      const lp = (lx, lz) => { const g = geo(lx, lz); return [((lonToPx(g.lon, Z) / 256) - x) * E, ((latToPx(g.lat, Z) / 256) - y) * E].map(Math.round); };
      lines.push({ cls: 'minor', pts: [lp(-300, 60), lp(300, 60)] });
      lines.push({ cls: 'tertiary', pts: [lp(80, -300), lp(80, 300)] });
      return new Response(mvtLines(lines));
    }
    return new Response('', { status: 404 });
  };
  try {
    // fast: every server says no straight away (an outage, not a slow day); the deadline never fires
    const lv = await loadPlace({ id: null, name: 'x', lat: LAT, lon: LON }, { radius: 200, surroundR: 400, deadline: fast ? 60000 : 150 });
    assert.equal(lv.partial, true);
    const hw = lv.roads.map((r) => r.tags.highway).sort();
    assert.ok(hw.includes('residential') && hw.includes('tertiary'), `roads ${hw}`);
    assert.ok(lv.roads.every((r) => r.tags.source === 'tiles'));
    assert.ok(lv.junctions.some((j) => j.major), 'the crossing is a junction');
    assert.ok(lv.lamps.length > 0 && lv.cars.length > 0, `${lv.lamps.length} lamps, ${lv.cars.length} cars`);
    assert.ok(lv.streetCount.sidewalk > 0, 'sidewalks');
  } finally { globalThis.fetch = real; }
}

test('loadPlace: when the neighbourhood query misses its deadline, streets (and lamps, cars) come from the tiles', () => slowServerPlace());
// Seen live Dec 18: Overpass refused outright (502 / blocked), the slow query "succeeded" with nothing,
// so the level wasn't marked partial and a first visit had no streets at all.
test('loadPlace: when every map server refuses the neighbourhood at once, streets still come from the tiles', () => slowServerPlace({ fast: true }));
