// Shapes with each corner once: the same triangles as before, in all they carry, with far fewer corners to work out.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { weld } from '../src/weld.js';
import { broadHull, broadShape, bushShape, leavesFirst, pineShape, plain } from '../src/leaves.js';
import { crownGeometry } from '../src/render.js';

const names = (g) => Object.keys(g.attributes).sort();
// every triangle as text, its corners with all they carry
const faces = (g) => { const n = g.index ? g.index.count : g.attributes.position.count, out = []; for (let t = 0; t < n; t += 3) out.push([0, 1, 2].map((c) => { const i = g.index ? g.index.getX(t + c) : t + c; return names(g).map((k) => { const a = g.attributes[k]; return Array.from(a.array.subarray(i * a.itemSize, (i + 1) * a.itemSize), (v) => v + 0 || 0).join(); }).join('|'); }).join(' ')); return out; };

test('a tree, a bush and a crown keep every triangle, in order, with a third to a half of the corners', () => {
  for (const [name, g, most] of [['tree', broadShape(crownGeometry(0, 3)), 0.5], ['crown', plain(broadHull(crownGeometry(0, 3))), 0.2], ['pine', pineShape(plain(broadHull(crownGeometry(0, 3)))), 0.75], ['bush', bushShape(), 0.7]]) {
    const w = weld(g), n = (q) => q.attributes.position.count; assert.deepEqual(names(w), names(g)); assert.deepEqual(faces(w), faces(g), name); assert.ok(n(w) <= n(g) * most, `${name}: ${n(w)} of ${n(g)}`); assert.equal(weld(w), w);
  }
});

test('corners that differ in anything stay apart; bytes, coarse shapes and long lists go through too', () => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -0, 1, 0], 3)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array([9, 9, 9, 1, 1, 1, 2, 2, 2, 9, 9, 8, 1, 1, 1, 2, 2, 2]), 3, true));
  const w = weld(g); assert.equal(w.attributes.position.count, 4); assert.equal(w.attributes.color.normalized, true); assert.ok(w.attributes.color.array instanceof Uint8Array); assert.deepEqual([...w.index.array], [0, 1, 2, 3, 1, 2]);
  g.userData.far = plain(new THREE.IcosahedronGeometry(1, 0)); assert.ok(weld(g).userData.far.index); assert.equal(g.userData.far.index, null, 'what it was made of stays');
  const big = new THREE.BufferGeometry(); big.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: 210000 }, (_, i) => i), 3)); assert.ok(weld(big).index.array instanceof Uint32Array);
});

test('a tree in leaf: leaves first, the crown behind them last, no triangle lost or turned', () => {
  const g = weld(broadShape(crownGeometry(0, 3))), was = faces(g).sort(); leavesFirst(g); assert.deepEqual(faces(g).sort(), was);
  const kind = []; for (let i = 0; i < g.index.count; i += 3) { const z = g.attributes.aFol.getZ(g.index.getX(i)); kind.push(z > 0.5 ? 0 : z < -0.5 ? 1 : 2); } assert.deepEqual(kind, [...kind].sort()); assert.deepEqual([0, 1, 2].map((k) => kind.includes(k)), [true, true, true]);
});
