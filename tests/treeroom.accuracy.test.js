// The map's trees stand beside the street, not in it, and not in houses (src/treeroom.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { settleTrees, CURB_OFF, BEHIND } from '../src/treeroom.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';
import { pointInPoly } from '../src/geo.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { streetLamps, treeBy } from '../src/streetscape.js';

const R = [{ hw: 4, pts: [{ x: -80, z: 0 }, { x: 80, z: 0 }] }], none = () => false;
const settle = (x, z, roads = R, hit = none, more = {}) => settleTrees([{ x, z, sp: 'oak', ...more }], roads, hit)[0];

test('a tree in the roadway goes to its own side, behind the curb; one that has room is not touched', () => {
  for (const [z, to] of [[3.5, 4 + CURB_OFF], [1, 4 + CURB_OFF], [-2.4, -4 - CURB_OFF], [4.2, 4 + CURB_OFF]]) { const t = settle(10, z); assert.ok(Math.abs(t.z - to) < 0.02 && t.x === 10, `${z} went to ${t.z}`); assert.equal(t.sp, 'oak'); }
  const free = { x: 10, z: 6 }; assert.equal(settleTrees([free], R, none)[0], free);
});

test('gone: in the middle of a street, in a house, or where the other side of the curb is a house', () => {
  assert.equal(settle(10, 0.3), undefined); assert.equal(settle(10, 9, R, (x, z) => z > 8), undefined); assert.equal(settle(10, 3, R, (x, z) => z > 4.4), undefined);
  assert.ok(settle(10, 3, R, (x, z) => z > 5)); assert.ok(settle(10, 0, R, () => true, { fixed: true }), 'a tree in its planter stays');
});

test('near a crossing it ends up off both streets', () => {
  const X = [...R, { hw: 3, pts: [{ x: 0, z: -80 }, { x: 0, z: 80 }] }];
  for (const [x, z] of [[2.5, 3.6], [-2.9, 3], [2, -3.8]]) { const t = settle(x, z, X); assert.ok(t && Math.abs(t.z) >= 4 + CURB_OFF - 0.03 && Math.abs(t.x) >= 3 + CURB_OFF - 0.03, `${x}, ${z}: ${t && t.x}, ${t && t.z}`); }
});

test('not in a curb ramp or a drive: behind the sidewalk there', () => {
  const ramp = { pts: [{ x: 8, z: 4 }, { x: 12, z: 4 }, { x: 12, z: 6.2 }, { x: 8, z: 6.2 }], curb: { x: 8, z: 4, dx: 1, dz: 0, nx: 0, nz: 1 } }, at = (x, z, hit = none) => settleTrees([{ x, z }], R, hit, [ramp])[0];
  for (const z of [2, 4.7, 6]) assert.ok(Math.abs(at(10, z).z - (4 + BEHIND)) < 0.01); assert.ok(Math.abs(at(14, 2).z - (4 + CURB_OFF)) < 0.02, 'beside it at the curb'); assert.equal(at(10, 7.5).z, 7.5); assert.equal(at(10, 5, (x, z) => z > 6.5), undefined);
});

test('real places: nearly all of the trees are kept, none stands on a street or in a house', () => {
  for (const [id, keep] of [['bordeaux', 240], ['oslo', 1250], ['westblaak', 1120]]) {
    const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))), all = d.around.filter((e) => e.tags && e.tags.natural === 'tree').length;
    const L = assembleLevel({ id: `way/${d.park ? d.park.id : 0}`, name: id, lat: d.lat, lon: d.lon, ring: d.park ? ringOf(d.park) : [], parkTags: d.park ? d.park.tags : {}, around: d.around, terrain: null, lidar: null, radius: d.radius });
    assert.ok(L.trees.length >= keep, `${id}: ${L.trees.length} of ${all}`);
    for (const t of L.trees) {
      if (t.fixed) continue; assert.ok(!L.buildings.some((b) => pointInPoly(t.x, t.z, b.pts)), `${id}: a tree in a house at ${t.x.toFixed(0)}, ${t.z.toFixed(0)}`);
      for (const r of L.roads) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], x = r.pts[i].x - a.x, z = r.pts[i].z - a.z, u = Math.max(0, Math.min(1, ((t.x - a.x) * x + (t.z - a.z) * z) / (x * x + z * z || 1))); assert.ok(Math.hypot(t.x - a.x - x * u, t.z - a.z - z * u) > r.hw + 0.3, `${id}: a tree on a street`); }
    }
  }
});

test('no lamp stands in a tree: a street lamp goes a few steps on, a floodlight along the edge of the park', () => {
  const roads = [{ id: 7, hw: 4, pts: [{ x: -100, z: 0 }, { x: 100, z: 0 }], tags: { highway: 'residential' } }], plain = streetLamps(roads, []); assert.ok(plain.length >= 5);
  const trees = plain.map((l) => ({ x: l.x + 0.5, z: l.z })), by = treeBy(trees), moved = streetLamps(roads, [], { tree: by }); assert.equal(moved.length, plain.length, 'as many lamps');
  moved.forEach((l, i) => { const d = Math.hypot(l.x - plain[i].x, l.z - plain[i].z); assert.ok(!by(l.x, l.z) && d > 2 && d < 5.1, `${d}`); assert.ok(Math.abs(l.z - plain[i].z) < 1e-9, 'on the same line'); assert.ok(Math.abs(l.x - (-100 + l.s)) < 1e-6, 'and it knows where along the street'); });
  const wood = []; for (let x = -100; x <= 100; x += 2) wood.push({ x, z: plain[0].z }); assert.equal(streetLamps(roads, [], { tree: treeBy(wood) }).length, plain.length, 'a row of trees without a gap does not leave the street dark');
  let lamps = 0, in_ = 0; for (const id of ['coleman', 'livi', 'suvilahti', 'maloof']) { const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))), L = assembleLevel({ id: `${d.park.type}/${d.park.id}`, name: id, lat: d.lat, lon: d.lon, ring: ringOf(d.park), parkTags: d.park.tags, around: d.around, terrain: null, lidar: null, radius: d.radius });
    const near = (q) => Math.min(...L.trees.map((t) => Math.hypot(t.x - q.x, t.z - q.z))); assert.ok(L.floods.length >= 3, id); for (const q of L.floods) assert.ok(near(q) > 2, `${id}: a floodlight ${near(q).toFixed(1)} m from a trunk`); for (const q of L.lamps) { lamps++; if (near(q) < 1.8) in_++; } }
  assert.ok(lamps > 300 && in_ / lamps < 0.01, `${in_} of ${lamps} street lamps in a tree`);
});
