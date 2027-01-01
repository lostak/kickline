// The big meshes of a park are gathered straight into typed memory (src/bag.js): the same numbers must come out as from the plain arrays.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Bag, cells, more, packed, corners, bigWalls, bigTrim } from '../src/bag.js';
import { buildingLook, planWalls, newWalls, pushPlan, pushGable, wallGeometry, wallRing } from '../src/facade.js';
import { newTrim, quad, tri, crownEdge, awnings, entrances, pitchedRoof } from '../src/trim.js';
import { houseTrim } from '../src/housetrim.js';

test('a bag answers as an array does, also where it has to grow', () => {
  const B = new Bag(Float64Array, 4), A = []; let n = 0;
  for (let i = 0; i < 400; i++) { const k = 1 + (i * 7) % 12, v = Array.from({ length: k }, () => n++ / 3); assert.equal(B.push(...v), A.push(...v)); }
  assert.equal(B.length, A.length); assert.deepEqual([...B.slice()], A); assert.deepEqual([...B.slice(-5, -2)], A.slice(-5, -2)); assert.deepEqual([...B.slice(3, 9)], A.slice(3, 9));
  B.length -= 3; A.length -= 3; B.push(7); A.push(7); assert.deepEqual([...packed(B, Float64Array)], A); assert.throws(() => { B.length = 99999; }, RangeError);
});
test('room made by more() is written over in place, in both kinds', () => {
  for (const q of [[], new Bag(Int8Array, 2)]) { q.push(1, 2); for (let t = 0; t < 30; t++) { const o = more(q, 3), C = cells(q); assert.equal(o, 2 + t * 3); for (let i = 0; i < 3; i++) C[o + i] = t + i; } assert.equal(q.length, 92); assert.deepEqual([...packed(q, Int8Array)].slice(-3), [29, 30, 31]); }
});
test('what is packed is a copy of its own, and small meshes have small indices', () => {
  const B = new Bag(Uint32Array, 8); B.push(1, 2, 3); const a = packed(B, Uint32Array); B.a[0] = 9; assert.equal(a[0], 1); assert.equal(a.length, 3); assert.equal(a.buffer.byteLength, 12);
  assert.ok(corners(B, 65535) instanceof Uint16Array); assert.ok(corners(B, 65536) instanceof Uint32Array); assert.ok(corners([1, 2], 9) instanceof Uint16Array);
});
test('walls, gables, roof edges, awnings and doors of 400 buildings are the same in both', () => {
  const W = newWalls(), V = bigWalls(), T = newTrim(), U = bigTrim(); let gables = 0;
  for (let id = 1; id <= 400; id++) {
    const w = 8 + id % 23, d = 7 + id % 13, h = 4 + (id * 5) % 40, pts = [{ x: id, z: 0 }, { x: id + w, z: 0 }, { x: id + w, z: d }, { x: id, z: d }], b = { id, h, kind: ['yes', 'house', 'shop', 'industrial'][id % 4], pts }, look = buildingLook(b), plan = planWalls(b, look, { ground: id % 9, para: 0.6 }), S = look.pitched ? pitchedRoof(wallRing(pts), h + id % 9, 0.3) : null;
    for (const [w1, t1] of [[W, T], [V, U]]) {
      pushPlan(w1, plan.quads, look, id); entrances(t1, plan, b); awnings(t1, plan, b);
      if (S) { houseTrim(t1, S, plan, look, b, {}); for (const g of S.gables) { pushGable(w1, g, look, id); gables++; } } else crownEdge(t1, plan, look, b, h + id % 9, 0.6);
      quad(t1, [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], [0, 0, 1], [1, 0.5, 0.2]); tri(t1, [[0, 0, 0], [1, 0, 0], [1, 1, 0]], [0, 0, 1], [1, 0.5, 0.2]);
    }
  }
  assert.ok(gables > 100, `${gables}`); assert.ok(W.pos.length > 4096 && T.pos.length > 4096);
  const g = wallGeometry(W), k = wallGeometry(V); for (const n of Object.keys(g.attributes)) { assert.deepEqual(k.attributes[n].array, g.attributes[n].array, n); assert.equal(k.attributes[n].normalized, g.attributes[n].normalized); } assert.deepEqual(k.index.array, g.index.array);
  for (const n of ['pos', 'nor', 'col']) assert.deepEqual(packed(U[n], Float32Array), packed(T[n], Float32Array), n); assert.deepEqual(packed(U.idx, Uint32Array), packed(T.idx, Uint32Array));
  assert.ok(Math.max(...T.idx.slice(-9)) < T.pos.length / 3);
});
