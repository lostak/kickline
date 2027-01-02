// The square of soil round a street tree (src/treepits.js): one under every tree in a sidewalk and nowhere else, inside
// the sidewalk, in line with the curb, with the trunk in it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { CURB_H, SIDEWALK_W } from '../src/streets.js';
import { PIT, inTown, treePits } from '../src/treepits.js';
import { WEAR, wearGeometry } from '../src/wear.js';

const level = (id) => { const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))); return assembleLevel({ id: 'way/1', name: id, lat: d.lat, lon: d.lon, ring: d.park ? ringOf(d.park) : [], parkTags: d.park ? d.park.tags : {}, around: d.around, terrain: null, lidar: null, radius: d.radius }); };
// one sidewalk, 20 m along x, its curb at z = 0
const walk = { kind: 'sidewalk', pts: [{ x: 0, z: 0 }, { x: 20, z: 0 }, { x: 20, z: SIDEWALK_W }, { x: 0, z: SIDEWALK_W }], curb: { x: 0, z: 0, dx: 1, dz: 0, nx: 0, nz: 1 } };
const across = (q, t) => ({ a: (t.x - q.x) * q.dx + (t.z - q.z) * q.dz, b: -(t.x - q.x) * q.dz + (t.z - q.z) * q.dx });

test('one under a tree in the sidewalk, none under one on the lawn or in the street', () => {
  const P = treePits([{ x: 5, z: 0.7 }, { x: 9, z: 4 }, { x: 12, z: -1 }, { x: 15, z: 1.2 }], [walk]); assert.deepEqual(P.map((q) => [q.x, +q.z.toFixed(2)]), [[5, +(PIT.IN + PIT.w / 2).toFixed(2)], [15, 1.2]]);
  assert.equal(treePits([{ x: 5, z: 0.7 }], [{ ...walk, kind: 'ramp' }]).length, 0); assert.equal(treePits([{ x: 5, z: 0.7 }], [walk], { ok: () => false }).length, 0); assert.equal(treePits([{ x: 5, z: 0.7 }], [walk, walk]).length, 1, 'only one each');
});
test('in every real place it stays inside its sidewalk and has the trunk in it, soil all round', () => {
  let n = 0; for (const id of ['westblaak', 'macba', 'malmo', 'bordeaux']) {
    const L = level(id), P = treePits(L.trees, L.streets, { iron: inTown(L.buildings) }); n += P.length; assert.ok(P.length > 25, `${id}: ${P.length}`);
    const W = L.streets.filter((s) => s.kind === 'sidewalk' && s.curb);
    for (const q of P) {
      assert.ok(L.trees.some((t) => { const { a, b } = across(q, t); return Math.abs(a) < PIT.l / 2 - 0.1 && Math.abs(b) < PIT.w / 2 - 0.1; }), `${id}: no trunk`);
      const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => ({ x: q.x + q.dx * i * q.l / 2 - q.dz * j * q.w / 2, z: q.z + q.dz * i * q.l / 2 + q.dx * j * q.w / 2 }));
      assert.ok(W.some((s) => c.every((p) => { const off = (p.x - s.curb.x) * s.curb.nx + (p.z - s.curb.z) * s.curb.nz; return off > 0.1 && off < SIDEWALK_W; })), `${id}: past the edge`);
    }
  }
  assert.ok(n > 400, `${n}`);
});
test('grates in the middle of a city, only where the trunk stands in the middle of one; soil elsewhere', () => {
  assert.ok(inTown([{ h: 20 }, { h: 15 }, { h: 5 }])); assert.ok(!inTown([{ h: 20 }, { h: 6 }, { h: 5 }])); assert.ok(!inTown([]));
  const T = [{ x: 5, z: 0.72 }, { x: 9, z: 2 }]; assert.deepEqual(treePits(T, [walk], { iron: true }).map((q) => q.t), ['pit2', 'pit']); assert.deepEqual(treePits(T, [walk]).map((q) => q.t), ['pit', 'pit']);
});
test('it lies on the sidewalk, not on the street, and its picture isn\'t stretched', () => {
  const [q] = treePits([{ x: 5, z: 0.7 }], [walk]); assert.equal(q.up, CURB_H); const { pos } = wearGeometry([q], () => 3); for (let i = 1; i < pos.length; i += 3) assert.ok(Math.abs(pos[i] - 3 - CURB_H) < 1e-9);
  for (const k of ['pit', 'pit2']) { const { at, size } = WEAR[k]; assert.deepEqual(size, [PIT.l, PIT.w]); assert.ok(Math.abs(at[2] / at[3] / (size[0] / size[1]) - 1) < 0.01); }
});
