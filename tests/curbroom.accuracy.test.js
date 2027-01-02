// Poles, bins and hydrants stand beside curb ramps and driveways, not in them (src/curbroom.js), on every real map.
import test from 'node:test';
import { driveways as cutsFor, DRIVEWAY_W, FRONT_YARD, SIDEWALK_W } from '../src/streets.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { besideCuts, ASIDE, FARTHEST } from '../src/curbroom.js';
import { buildStreets } from '../src/streets.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';
import { makeFrame, pointInPoly } from '../src/geo.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';

const cut = (x0, x1, kind = 'ramp') => ({ kind, pts: [{ x: x0, z: 4 }, { x: x1, z: 4 }, { x: x1, z: 6.2 }, { x: x0, z: 6.2 }], curb: { x: x0, z: 4, dx: 1, dz: 0, nx: 0, nz: 1 } });

test('to the nearer end, past what lies next to it, and only where there is room', () => {
  const a = besideCuts([cut(10, 13), cut(13, 14, 'flare'), cut(20, 24, 'driveway'), cut(30, 40, 'sidewalk')]), at = (x, ok) => a({ x, z: 4.6, h: 6 }, ok);
  assert.ok(Math.abs(at(10.5).x - (10 - ASIDE)) < 1e-9); assert.ok(Math.abs(at(12.8).x - (14 + ASIDE)) < 1e-9, 'past the flare'); assert.equal(at(12.8).z, 4.6); assert.equal(at(12.8).h, 6);
  assert.ok(Math.abs(at(10.5, (x) => x > 10).x - (14 + ASIDE)) < 1e-9, 'the other end'); const p = { x: 11, z: 4.6 }; assert.equal(a(p, () => false), p, 'nowhere to go');
  for (const x of [5, 17, 35]) { const q = { x, z: 4.6 }; assert.equal(a(q), q); } const back = { x: 11, z: 7 }; assert.equal(a(back), back, 'behind the sidewalk'); assert.ok(FARTHEST >= 5);
});

const inCut = (S, p) => S.some((q) => /^(ramp|driveway|flare|slope)$/.test(q.kind) && pointInPoly(p.x, p.z, q.pts));
test('real places: no lamp, traffic light, sign, bin or hydrant in a cut, and nothing moved into a street', () => {
  for (const id of ['7hills', 'ballard', 'grant', 'macba']) {
    const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))), L = assembleLevel({ id: `way/${d.park ? d.park.id : 0}`, name: id, lat: d.lat, lon: d.lon, ring: d.park ? ringOf(d.park) : [], parkTags: d.park ? d.park.tags : {}, around: d.around, terrain: null, lidar: null, radius: d.radius });
    const lists = { lamp: L.lamps, light: L.traffic.signals, sign: L.traffic.signs, bin: L.furniture.bins, hydrant: L.furniture.hydrants }; assert.ok(L.lamps.length > 100);
    for (const k in lists) for (const p of lists[k]) {
      assert.ok(!inCut(L.streets, p), `${id}: a ${k} in a cut at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
      for (const r of L.roads) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], x = r.pts[i].x - a.x, z = r.pts[i].z - a.z, u = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1))); assert.ok(Math.hypot(p.x - a.x - x * u, p.z - a.z - z * u) > r.hw, `${id}: a ${k} on a street`); }
    }
    for (const b of L.furniture.bins) assert.ok(!L.lamps.some((q) => Math.hypot(q.x - b.x, q.z - b.z) < 0.3), `${id}: a bin round a lamp post`);
  }
});

test('a bench stands along its street unless the map says otherwise, and never in the roadway', () => {
  const frame = makeFrame(40, -105, 0), g = (x, z) => frame.toGeo(x, z), road = { type: 'way', id: 1, tags: { highway: 'residential' }, geometry: [g(-60, -60), g(60, 60)] }, bench = (x, z, tags = {}) => { const p = g(x, z); return { type: 'node', id: 7, lat: p.lat, lon: p.lon, tags: { amenity: 'bench', ...tags } }; };
  const of = (...e) => buildStreets({ around: [road, ...e], frame, radius: 100 }).solids.filter((q) => q.kind === 'bench'), way = (q) => { const [a, b] = q.pts; return Math.atan2(b.z - a.z, b.x - a.x); };
  const [q] = of(bench(8, 0)); assert.ok(Math.abs(way(q) - Math.PI / 4) < 0.02 || Math.abs(Math.abs(way(q) - Math.PI / 4) - Math.PI) < 0.02, `${way(q)}`);
  assert.equal(of(bench(1, 0)).length, 0); assert.equal(of(bench(8, 0, { direction: '0' })).length, 1); assert.ok(Math.abs(way(of(bench(8, 0, { direction: '0' }))[0]) - Math.PI / 2) < 0.02);
});

test('a house at the sidewalk has no drive in front of it, one with a front yard has, and so has a garage', () => {
  const road = { pts: [{ x: -50, z: 0 }, { x: 50, z: 0 }], hw: 3.5, tags: { highway: 'residential' } }, near = road.hw + SIDEWALK_W;
  const drives = (gap, building, side = 1) => cutsFor([{ type: 'way', tags: { building }, pts: [[-4, 0], [4, 0], [4, 9], [-4, 9]].map(([x, z]) => ({ x, z: side * (near + gap + z) })) }], [road], (el) => el.pts)[0];
  for (const side of [1, -1]) {
    for (const gap of [0, 0.5, FRONT_YARD - 0.1]) { assert.equal(drives(gap, 'house', side).length, 0, `${gap} m`); assert.equal(drives(gap, 'garage', side).length, 1); }
    for (const gap of [FRONT_YARD + 0.1, 6, 12]) { const [c] = drives(gap, 'house', side); assert.ok(c, `${gap} m`); assert.ok(Math.abs(c[1] - c[0] - DRIVEWAY_W) < 1e-9 && c[2] === side && Math.abs((c[0] + c[1]) / 2 - 50) < 1e-6); }
  }
});
