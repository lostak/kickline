// Parking lots and service ways (carparks.js): the bays lie in the lot and not over each other, a lane or a house, the cars in the bays, the asphalt covers the lot once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LOT, asphalt, baysOf, boxRound, carsIn, cornersOf, lanesOf, linesOf, lotsOf } from '../src/carparks.js';
import { pointInPoly, makeFrame } from '../src/geo.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { carHere, carsMeet, carFootprint } from '../src/streetscape.js';
import { aroundQuery } from '../src/geodata.js';

const box = (x0, z0, x1, z1) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }], turned = (P, a, x = 0, z = 0) => P.map((p) => ({ x: x + p.x * Math.cos(a) - p.z * Math.sin(a), z: z + p.x * Math.sin(a) + p.z * Math.cos(a) })), size = (r) => Math.abs(r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p.x * q.z - q.x * p.z; }, 0)) / 2;
const el = (tags, pts, id = 1) => ({ type: 'way', id, tags, pts }), local = (e) => e.pts, far = (p, s) => { const dx = s.b.x - s.a.x, dz = s.b.z - s.a.z, t = Math.max(0, Math.min(1, ((p.x - s.a.x) * dx + (p.z - s.a.z) * dz) / (dx * dx + dz * dz))); return Math.hypot(s.a.x + dx * t - p.x, s.a.z + dz * t - p.z); };
test('which lots: out in the open, none under the ground, on a roof or inside a house', () => {
  const P = box(0, 0, 40, 30), L = (t) => lotsOf([el({ amenity: 'parking', ...t }, P)], local).length; for (const t of [{}, { parking: 'surface' }, { parking: 'street_side' }, { access: 'private' }]) assert.equal(L(t), 1);
  for (const t of [{ parking: 'underground' }, { parking: 'multi-storey' }, { parking: 'rooftop' }, { building: 'yes' }, { layer: '-1' }, { tunnel: 'yes' }, { covered: 'yes' }]) assert.equal(L(t), 0, JSON.stringify(t)); assert.equal(lotsOf([el({ amenity: 'parking' }, box(0, 0, 5, 5))], local).length, 0, 'too small'); assert.equal(lotsOf([el({ amenity: 'parking' }, box(500, 0, 540, 30))], local, 260).length, 0);
  assert.ok(lotsOf([el({ amenity: 'parking', surface: 'gravel' }, P)], local)[0].loose);
  const q = aroundQuery({ lat: 1, lon: 2 }, 300); assert.match(q, /"amenity"="parking"/); assert.match(q, /"highway"="service"/);
});
test('a lane goes from curb to curb: cut where a street, a park or a house begins, and it knows which end is at a street', () => {
  const roads = [{ pts: [{ x: -50, z: 0 }, { x: 50, z: 0 }], hw: 4 }], alley = el({ highway: 'service', service: 'alley' }, [{ x: 0, z: 0 }, { x: 0, z: 30 }, { x: 20, z: 30 }]), L = lanesOf([alley], local, roads); assert.equal(L.length, 1); assert.deepEqual(L[0].ends, [true, false]); assert.ok(Math.abs(L[0].pts[0].z - 4) <= LOT.step + 1e-9 && L[0].pts[0].z >= 4); assert.deepEqual(L[0].pts.at(-1), { x: 20, z: 30 }); assert.equal(L[0].pts.length, 3, 'only its corners'); assert.equal(L[0].hw, LOT.hw.alley);
  const two = lanesOf([el({ highway: 'service' }, [{ x: -30, z: 20 }, { x: 30, z: 20 }])], local, roads, { stop: (x) => Math.abs(x) < 5 }); assert.equal(two.length, 2); assert.ok(two.every((w) => w.pts.every((p) => Math.abs(p.x) >= 5)));
  for (const t of [{ tunnel: 'building_passage' }, { layer: '-1' }, { surface: 'gravel' }, { bridge: 'yes' }]) assert.equal(lanesOf([el({ highway: 'service', ...t }, alley.pts)], local, roads).length, 0, JSON.stringify(t)); assert.equal(lanesOf([el({ highway: 'service', width: '5' }, alley.pts)], local, roads)[0].hw, 2.5); assert.equal(lanesOf([el({ highway: 'residential' }, alley.pts)], local, roads).length, 0);
});
const good = (lot, B, lanes = [], stop = () => false) => {
  for (const b of B) { for (const c of cornersOf(b)) assert.ok(pointInPoly(b.x + (c.x - b.x) * 0.9, b.z + (c.z - b.z) * 0.9, lot), `a bay out of the lot at ${b.x},${b.z}`); assert.ok(!stop(b.x, b.z)); for (const w of lanes) for (let i = 1; i < w.pts.length; i++) assert.ok(far(b, { a: w.pts[i - 1], b: w.pts[i] }) > w.hw, 'a bay on the lane'); }
  const C = B.map((b) => carHere(b.x, b.z, b.dx, b.dz, 7, 'na')); for (let i = 0; i < C.length; i++) for (let j = 0; j < i; j++) assert.ok(!carsMeet(C[i], C[j]), 'two cars in one place');
};
test('a lot without lanes on the map: rows with a lane between, as many as it has room for, however it is turned', () => {
  for (const a of [0, 0.4, 1.3, 2.9]) {
    const one = turned(box(-20, -2.6, 20, 2.6), a), P = baysOf({ pts: one }); good(one, P); assert.equal(P.length, 15, `one row at ${a}`); assert.ok(P.every((b) => Math.abs(b.dx * Math.cos(a) + b.dz * Math.sin(a)) < 1e-6), 'nose to the curb');
    const two = turned(box(-26, -8.2, 26, 8.2), a, 30, -10), Q = baysOf({ pts: two }); good(two, Q); assert.equal(Q.length, 40, `two rows at ${a}`); assert.equal(new Set(Q.map((b) => b.row)).size, 2);
    const strip = turned(box(-30, -1.2, 30, 1.2), a), S = baysOf({ pts: strip, side: true }); good(strip, S); assert.equal(S.length, 10); assert.ok(S.every((b) => Math.abs(b.dx * Math.cos(a) + b.dz * Math.sin(a)) > 0.999), 'one behind the other');
  }
  const big = baysOf({ pts: box(-30, -30, 30, 30) }); good(box(-30, -30, 30, 30), big); assert.ok(big.length > 120 && big.length * 13 < 3600, `${big.length}`);
});
test('with its lanes on the map: bays on both sides of them, none across, and none where a house or a tree is', () => {
  const lot = box(-30, -9, 30, 9), lanes = [{ pts: [{ x: -30, z: 0 }, { x: 30, z: 0 }], hw: 2.9, kind: 'parking_aisle' }, { pts: [{ x: 0, z: 0 }, { x: 0, z: 40 }], hw: 2.6, kind: '' }], stop = (x, z) => x > 20 && z < 0, B = baysOf({ pts: lot }, lanes, stop); good(lot, B, lanes, stop);
  assert.ok(B.length > 30 && B.length < 42, `${B.length}`); assert.ok(B.some((b) => b.z < 0) && B.some((b) => b.z > 0)); assert.ok(!B.some((b) => b.z > 0 && Math.abs(b.x) < 2.6), 'the way in is free');
});
test('cars stand in the bays, about two of three, the same ones every time, the nearest first; lines lie between bays, one each', () => {
  const B = baysOf({ pts: box(-60, -40, 60, 40) }), C = carsIn(B); assert.deepEqual(C, carsIn(B)); assert.ok(Math.abs(carsIn(B, 1e4).length / B.length - LOT.full) < 0.08, `${C.length} of ${B.length}`); assert.ok(carsIn(B, 20).length === 20 && Math.max(...carsIn(B, 20).map((c) => Math.hypot(c.x, c.z))) < 45);
  for (const c of C) { const b = B.reduce((m, q) => (Math.hypot(q.x - c.x, q.z - c.z) < Math.hypot(m.x - c.x, m.z - c.z) ? q : m)); for (const p of carFootprint(carHere(c.x, c.z, c.dx, c.dz, c.roll, 'na'))) { const s = (p.x - b.x) * b.dx + (p.z - b.z) * b.dz, d = -(p.x - b.x) * b.dz + (p.z - b.z) * b.dx; assert.ok(Math.abs(d) < b.wid / 2 && Math.abs(s) < b.len / 2 + 0.3); } }
  const row = baysOf({ pts: box(-13, -2.6, 13, 2.6) }); assert.equal(linesOf(row).length, row.length + 1); for (const [p, q, r] of linesOf(row)) assert.ok((q.z - p.z) * (r.x - p.x) - (q.x - p.x) * (r.z - p.z) > 0, 'painted on top, not underneath');
});
test('the asphalt: every square meter of a lot of any shape once, looking up, in pieces small enough for the land', () => {
  const L = [{ x: -20, z: -10 }, { x: 20, z: -10 }, { x: 20, z: 0 }, { x: 5, z: 0 }, { x: 5, z: 14 }, { x: -20, z: 14 }]; for (const a of [0, 0.7]) { const P = turned(L, a), T = asphalt([{ pts: P }], []), sum = T.reduce((s, t) => s + size(t), 0); assert.ok(Math.abs(sum - size(P)) < 1e-3, `${sum} ${size(P)}`); for (const [p, q, r] of T) { assert.ok((q.z - p.z) * (r.x - p.x) - (q.x - p.x) * (r.z - p.z) > 0, 'its top up'); assert.ok(Math.max(Math.hypot(p.x - q.x, p.z - q.z), Math.hypot(r.x - q.x, r.z - q.z)) < 5.7); } }
  const way = asphalt([], [{ pts: [{ x: 0, z: 0 }, { x: 20, z: 0 }], hw: 2 }]); assert.ok(Math.abs(way.reduce((s, t) => s + size(t), 0) - 80) < 1e-6); assert.equal(asphalt([{ pts: L, loose: true }], []).length, 0, 'gravel stays what it is'); const B = boxRound(turned(box(0, 0, 30, 10), 0.5)); assert.ok(Math.abs(B.l - 30) < 1e-9 && Math.abs(B.w - 10) < 1e-9);
});
test('in a level: the lot by the street is full of solid cars, its drive has a dropped curb, and nothing stands in the way', () => {
  const LAT = 40, LON = -105, F = makeFrame(LAT, LON, 0), geo = (P) => P.map((p) => F.toGeo(p.x, p.z)), way = (id, tags, P) => ({ type: 'way', id, tags, geometry: geo(P) }), ring = box(-18, -12, 18, 12);
  const around = [way(1, { highway: 'residential' }, [{ x: -150, z: 30 }, { x: 150, z: 30 }]), way(2, { amenity: 'parking' }, [...box(20, 50, 80, 68), { x: 20, z: 50 }]), way(3, { highway: 'service', service: 'parking_aisle' }, [{ x: 22, z: 59 }, { x: 78, z: 59 }]), way(4, { highway: 'service' }, [{ x: 50, z: 30 }, { x: 50, z: 59 }]), { type: 'node', id: 9, tags: { natural: 'tree' }, lat: F.toGeo(50, 45).lat, lon: F.toGeo(50, 45).lon }];
  const lv = assembleLevel({ id: 'way/77', name: 'x', lat: LAT, lon: LON, ring: geo(ring), parkTags: {}, around, terrain: null, lidar: null, radius: 260 }), C = lv.carparks, to = (x, z) => { const g = F.toGeo(x, z); return lv.frame.toLocal(g.lat, g.lon); }; assert.equal(C.lots.length, 1); assert.equal(C.lanes.length, 2); assert.ok(C.bays.length >= 34, `${C.bays.length} bays`);
  const inLot = lv.cars.filter((c) => pointInPoly(c.x, c.z, C.lots[0].pts)); assert.ok(inLot.length > C.bays.length * 0.45 && inLot.length <= C.bays.length, `${inLot.length} cars`); for (const c of inLot) assert.ok(lv.world.height(c.x, c.z) > 0.5, 'you run into them');
  assert.ok(lv.streets.some((q) => q.kind === 'driveway' && q.pts.some((p) => Math.hypot(p.x - to(50, 34).x, p.z - to(50, 34).z) < 4)), 'a dropped curb'); for (let z = 36; z < 50; z++) { const p = to(50, z); assert.ok(lv.world.height(p.x, p.z) < 0.16, `free at ${z}`); } assert.ok(!lv.trees.some((t) => Math.hypot(t.x - to(50, 45).x, t.z - to(50, 45).z) < 1));
  for (const q of lv.dress([], [])) { const p = { x: q.x, z: q.z }; assert.ok(!pointInPoly(p.x, p.z, C.lots[0].pts), `a ${q.t} in the lot`); }
});
