import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { makeFrame, makeGrid, minAreaRect, inscribedRect, pointInPoly } from '../src/geo.js';
import { buildPark, classifyTags, equipmentFromTags } from '../src/parkgen.js';

const LAT = 39.75, LON = -105.0;
const f = makeFrame(LAT, LON, 0);
// a 60 × 34 m park rotated 30°
const rot = Math.PI / 6;
const local = [[-30, -17], [30, -17], [30, 17], [-30, 17]].map(([x, z]) => ({ x: x * Math.cos(rot) - z * Math.sin(rot), z: x * Math.sin(rot) + z * Math.cos(rot) }));
const ring = local.map((p) => f.toGeo(p.x, p.z));
const geo = (x, z) => { const g = f.toGeo(x, z); return { lat: g.lat, lon: g.lon }; };

test('frame round-trips and rect fitting finds the long axis', () => {
  const g = f.toGeo(12.5, -40); const b = f.toLocal(g.lat, g.lon);
  assert.ok(Math.abs(b.x - 12.5) < 1e-6 && Math.abs(b.z + 40) < 1e-6);
  const r = minAreaRect(local);
  assert.ok(Math.abs(r.w - 60) < 0.5 && Math.abs(r.d - 34) < 0.5);
  const fr = makeFrame(LAT, LON, r.ang);
  const loc2 = ring.map((p) => fr.toLocal(p.lat, p.lon));
  const ir = inscribedRect(loc2);
  assert.ok(ir.w > 50 && ir.d > 28, `inscribed ${ir.w} × ${ir.d}`);
});

test('tag classification', () => {
  assert.equal(classifyTags({ highway: 'steps' }), 'steps');
  assert.equal(classifyTags({ barrier: 'wall' }), 'ledge');
  assert.equal(classifyTags({ skatepark: 'bowl' }), 'bowl');
  assert.equal(classifyTags({ 'skatepark:half_pipe': 'yes' }), 'halfpipe');
  assert.equal(classifyTags({ leisure: 'pitch', sport: 'basketball' }), null);
  assert.deepEqual(equipmentFromTags({ 'skatepark:flatbar': 'yes', 'skatepark:quarter_pipe': '2', 'skatepark:pool': 'no' }), ['rail', 'quarter', 'quarter']);
});

test('improvised park is deterministic and stays inside its rectangle', () => {
  const opt = { seed: 1234, rect: { cx: 0, cz: 0, w: 50, d: 30 }, mapped: [], equipment: [] };
  const a = buildPark(opt), b = buildPark(opt);
  assert.deepEqual(JSON.stringify(a.features), JSON.stringify(b.features));
  assert.equal(a.quality, 'generated');
  assert.ok(a.features.length >= 6);
  assert.ok(a.rails.length >= 2, 'has something to grind');
  for (const p of a.placed) assert.ok(Math.abs(p.x) <= 25 && Math.abs(p.z) <= 15);
  const c = buildPark({ ...opt, seed: 99 });
  assert.notEqual(JSON.stringify(a.features), JSON.stringify(c.features));
});

test('mapped OSM features take priority and set the quality badge', () => {
  const around = [
    { type: 'way', id: 1, tags: { highway: 'steps' }, geometry: [geo(5, 4), geo(9, 4)] },
    { type: 'way', id: 2, tags: { barrier: 'wall', height: '0.5' }, geometry: [geo(-15, -6), geo(-5, -6)] },
    { type: 'way', id: 3, tags: { building: 'yes', 'building:levels': '3' }, geometry: [geo(60, 60), geo(80, 60), geo(80, 75), geo(60, 75), geo(60, 60)] },
    { type: 'node', id: 4, lat: geo(70, -60).lat, lon: geo(70, -60).lon, tags: { natural: 'tree' } },
    // a building the park sits under (like an undercroft): must not become a solid block over the park
    { type: 'way', id: 5, tags: { building: 'yes', 'building:levels': '4' }, geometry: [geo(-50, -40), geo(50, -40), geo(50, 40), geo(-50, 40), geo(-50, -40)] },
  ];
  const lv = assembleLevel({ id: 'way/77', name: 'Test Park', lat: LAT, lon: LON, ring, parkTags: { 'skatepark:bowl': 'yes' }, around, terrain: null, lidar: null });
  assert.equal(lv.quality, 'mapped');
  assert.ok(lv.notes[0].includes('OpenStreetMap'));
  assert.equal(lv.buildings.length, 1);
  assert.equal(lv.trees.length, 1);
  // the building is solid in the physics world
  const b = lv.buildings[0].pts, cx = b.reduce((s, p) => s + p.x, 0) / b.length, cz = b.reduce((s, p) => s + p.z, 0) / b.length;
  assert.ok(lv.world.height(cx, cz) > 9);
  // start point is inside the footprint and on flat ground
  const st = lv.spot.start;
  assert.ok(pointInPoly(st.x, st.z, lv.poly));
  assert.ok(lv.world.normal(st.x, st.z).y > 0.95);
});

test('LiDAR relief inside the footprint becomes the skate surface', () => {
  // a 3 m deep bowl in the measured ground
  const n = 161, vals = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -40 + i * 0.5, z = -40 + j * 0.5, r = Math.hypot(x - 8, z);
    vals[j * n + i] = 1600 + (r < 4 ? -3 : r < 7 ? -3 + 3 * ((r - 4) / 3) ** 2 : 0);
  }
  const grid = makeGrid(vals, n, n, -40, -40, 80, 80);
  // use an unrotated square park so the test frame matches
  const sq = [[-25, -25], [25, -25], [25, 25], [-25, 25]].map(([x, z]) => f.toGeo(x, z));
  const lv = assembleLevel({ id: 'way/88', name: 'Bowl Park', lat: LAT, lon: LON, ring: sq, parkTags: {}, around: [], terrain: null, lidar: grid });
  assert.equal(lv.quality, 'lidar');
  const p = lv.frame.toLocal(f.toGeo(8, 0).lat, f.toGeo(8, 0).lon);
  assert.ok(lv.world.height(p.x, p.z) < -2.5, `bowl floor ${lv.world.height(p.x, p.z)}`);
});
