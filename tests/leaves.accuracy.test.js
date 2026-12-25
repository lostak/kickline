// Leaves on the trees near you (src/leaves.js): every tree is drawn as exactly one of the two, near or far, wherever
// you stand; a near tree is the same tree; the hand-over doesn't show; the paint stays as full when it shrinks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LEAF_PX, LEAF_LEVELS, NEAR_MAX, NEAR_U, REPICK, SWAP, broadShape, cover, leafLevels, nearest, paintLeaves, pineShape, plain } from '../src/leaves.js';
import { Scene3D } from '../src/render.js';
import { Cells } from '../src/cells.js';
import { pineGeometry } from '../src/species.js';
import * as THREE from '../vendor/three.module.min.js';

const build = (trees, quality = 'high', geo = {}) => { const L = new THREE.Group(), ctx = Object.assign(Object.create(Scene3D.prototype), { world: { height: () => 1 }, settings: { quality }, L }); ctx.buildTrees({ trees, ...geo }); return ctx; };
const cam = (x, z) => ({ position: new THREE.Vector3(x, 2, z), fov: 72 });
const M = new THREE.Matrix4();
// what the two shaders do with a tree at (x, z), seen from c: far crown drawn? leaves drawn?
const drawnFar = (x, z, c) => !(Math.hypot(x - c.position.x, z - c.position.z) < NEAR_U.value.x);
const spot = (x, z) => [Math.fround(x), Math.fround(z)];
const placed = (o) => Array.from({ length: o.count }, (_, i) => { o.getMatrixAt(i, M); return spot(M.elements[12], M.elements[14]); });

test('the paint: a spray and a bough, neither thin nor solid, clear at the edges, as full at every size', () => {
  const L = leafLevels(paintLeaves()); assert.equal(L.length, LEAF_LEVELS); assert.equal(L[0].width, LEAF_PX * 2); assert.equal(L.at(-1).height, 1);
  for (const half of [0, 1]) { const full = cover(L[0].data, L[0].width, L[0].height, half); assert.ok(full > 0.3 && full < 0.65, `${half}: ${full}`); for (const l of L.slice(1, 6)) assert.ok(Math.abs(cover(l.data, l.width, l.height, half) - full) < 0.07, `${l.width}: ${cover(l.data, l.width, l.height, half)} not ${full}`); }
  for (let i = 0; i < LEAF_PX * 2; i++) for (const y of [0, LEAF_PX - 1]) assert.equal(L[0].data[(y * LEAF_PX * 2 + i) * 4 + 3], 0, 'no leaf cut off at the edge');
  assert.deepEqual(paintLeaves(64), paintLeaves(64), 'the same on every device');
});
test('the shapes: few triangles, leaves out to the crown and not past it, and grown in they are the far crown', () => {
  const pine = plain(pineGeometry(true)), ico = plain(new THREE.IcosahedronGeometry(1, 0));
  for (const [far, shape] of [[pine, pineShape(pine)], [ico, broadShape(ico)]]) {
    const A = shape.attributes, n = A.position.count; assert.ok(n / 3 <= 330, `${n / 3} triangles`); assert.ok(A.aFol.count === n && A.aOff.count === n && A.normal.count === n);
    const core = far.attributes.position.count; let leaves = 0, wood = 0;
    for (let i = 0; i < n; i++) {
      const P = [A.position.getX(i), A.position.getY(i), A.position.getZ(i)], O = [A.aOff.getX(i), A.aOff.getY(i), A.aOff.getZ(i)], what = A.aFol.getZ(i), full = P.map((p, k) => p + O[k]);
      if (i < core) { assert.equal(what, 0); full.forEach((v, k) => assert.ok(Math.abs(v - far.attributes.position.getComponent(i, k)) < 1e-6, 'drawn back out, it is the far crown')); continue; }
      if (what > 0) { leaves++; assert.ok(Math.hypot(full[0], full[2]) < 1.6 && Math.abs(full[1]) < 1.6, String(full)); assert.ok(A.aFol.getX(i) >= 0 && A.aFol.getX(i) <= 1 && A.aFol.getY(i) >= 0 && A.aFol.getY(i) <= 1); } else { wood++; assert.equal(what, -1); }
    }
    assert.ok(leaves > 300); assert.equal(wood > 0, far === ico, 'a leafy tree shows its limbs');
    const half = shape === undefined ? 0 : far === ico ? [0, 0.5] : [0.5, 1]; for (let i = 0; i < n; i++) if (A.aFol.getZ(i) > 0) assert.ok(A.aFol.getX(i) >= half[0] && A.aFol.getX(i) <= half[1], 'its own half of the paint');
  }
});
const forest = (n, R) => Array.from({ length: n }, (_, i) => { const a = i * 2.39996, d = R * Math.sqrt((i + 0.5) / n); return { x: Math.cos(a) * d, z: Math.sin(a) * d, r: 2.2, sp: i % 3 ? 'broad' : 'pine' }; });
test('from anywhere, after any ride, each tree is drawn once: with leaves near you, plain past that', () => {
  const trees = forest(900, 260), c = build(trees), L = c.leaves; assert.ok(L); let picks = 0;
  for (let k = 0; k < 60; k++) {
    const at = cam(Math.cos(k / 9) * k * 3, Math.sin(k / 9) * k * 3); picks += L.update(at); const near = new Set(L.sets.flatMap(({ o }) => placed(o).filter(([x, z]) => !drawnFar(x, z, at))).map(String));
    for (const t of trees) { const d = Math.hypot(t.x - at.position.x, t.z - at.position.z); assert.equal(near.has(String(spot(t.x, t.z))), d < NEAR_U.value.x, `a tree ${d} m away, leaves begin at ${NEAR_U.value.x}`); }
    assert.equal(near.size, trees.filter((t) => !drawnFar(t.x, t.z, at)).length);
  }
  assert.equal(NEAR_U.value.x, SWAP.high); assert.ok(picks > 10 && picks <= 60); assert.ok(!L.update(cam(Math.cos(59 / 9) * 177 + REPICK - 1, Math.sin(59 / 9) * 177)), 'not chosen again for a few metres');
  // the same tree: its size, turn and colour
  const { o } = L.sets[0], from = c.L.children.filter((q) => q.name === 'crowns' && q.material.userData.foliage.kind === 'broad'); o.getMatrixAt(0, M); const col = [...o.instanceColor.array.slice(0, 3)];
  assert.ok(from.some((q) => { for (let i = 0; i < q.count; i++) if (q.instanceMatrix.array.subarray(i * 16, i * 16 + 16).every((v, k) => v === M.elements[k] || Math.fround(M.elements[k]) === v)) return [...q.instanceColor.array.slice(i * 3, i * 3 + 3)].join() === col.join(); return false; }));
});
test('a thick wood: never more than there is room for, and still nobody twice or missing', () => {
  const trees = forest(3000, 80).map((t) => ({ ...t, sp: 'broad' })), c = build(trees), at = cam(0, 0); c.leaves.update(at); const { o } = c.leaves.sets[0]; assert.equal(o.count, NEAR_MAX); assert.ok(NEAR_U.value.x > 5 && NEAR_U.value.x < SWAP.high);
  for (const p of [at, cam(REPICK - 0.1, 0), cam(-3, 3)]) { const near = new Set(placed(o).map(String)); for (const t of trees) if (!drawnFar(t.x, t.z, p)) assert.ok(near.has(String(spot(t.x, t.z))), 'left out of one, it is in the other'); }
});
test('cut into pieces, moved off the path or drowned: the leaves go with the trees; low quality has none', () => {
  const trees = forest(6000, 100), c = build(trees), cells = new Cells(), at = cam(0, 0); c.leaves.update(at); const before = placed(c.leaves.sets[0].o).map(String).sort();
  while (cells.step(c.L)); assert.ok(cells.pieces > 0); assert.ok(!c.leaves.sets[0].o.userData.cut); c.leaves.stale(); c.leaves.update(at); assert.deepEqual(placed(c.leaves.sets[0].o).map(String).sort(), before);
  c.drownTrees((x) => x); assert.ok(c.leaves.update(at), 'chosen again at once'); for (const { o } of c.leaves.sets) for (const [x] of placed(o)) assert.ok(x <= -0.5 + 1e-3, 'none left standing in the water');
  c.addTrees = Scene3D.prototype.buildTrees; c.addTrees({ trees: [{ x: -1, z: 0.5, r: 2, sp: 'broad' }] }); assert.equal(c.L.children.filter((o) => o.name === 'leaves').length, 2, 'one set, however often trees arrive'); c.leaves.update(at); assert.ok(placed(c.leaves.sets[0].o).some(([x, z]) => Math.abs(x + 1) < 0.01 && Math.abs(z - 0.5) < 0.01), 'a late tree too');
  NEAR_U.value.set(0, 0); assert.equal(build(trees, 'low').leaves, undefined); assert.ok(drawnFar(0, 0, at), 'and nothing is left out for them');
  assert.deepEqual(nearest([], 0, 0, 70), []);
});
