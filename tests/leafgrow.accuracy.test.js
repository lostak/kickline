// Leaves come after you are in a park (render.js growLeaves, leaves.js warmLeaves). A file of its own: the paint is made
// once per page, so this has to be the first thing that asks for it.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { Scene3D } from '../src/render.js';
import { GROW_MS, NEAR_U, SWAP } from '../src/leaves.js';

test('opening a park never waits for leaves: painted a moment a frame, shown once the shader is built, grown out smoothly', async () => {
  let built; const L = new THREE.Group(), cam = new THREE.PerspectiveCamera(); cam.position.set(0, 2, 0); cam.lookAt(14, 2, 9); cam.updateMatrixWorld(true);
  const S = Object.assign(Object.create(Scene3D.prototype), { opening: true, townSteps: null, settings: { quality: 'high' }, L, world: { height: () => 0 }, compileLate: () => new Promise((ok) => { built = ok; }) });
  NEAR_U.value.set(0, 0); S.buildTrees({ trees: [{ x: 9, z: 9, r: 3 }] }); S.opening = false;
  assert.ok(!S.leaves, 'no leaves in the way of opening'); assert.ok(L.children.some((o) => o.name === 'crowns'), 'the tree itself stands');
  S.buildTrees({ trees: [{ x: 20, z: 9, r: 3 }] }); assert.equal(S.leafSteps.length, 4, 'trees that come late do not start it twice');
  let frames = 0; while (S.leafSteps && frames < 2000) { S.growLeaves(); frames++; }
  assert.ok(frames >= 4 && frames < 2000, `${frames} frames`); const v = S.leaves; assert.ok(v.waiting);
  v.update(cam); assert.equal(NEAR_U.value.x, 0, 'plain crowns until the shader is there');
  built(); await new Promise((r) => setTimeout(r)); assert.equal(v.waiting, false); v.waiting = true; v.show(1000); v.show(5000);
  const at = [1000, 1000 + GROW_MS / 2, 1000 + GROW_MS, 9000].map((t) => { v.update(cam, t); return NEAR_U.value.x; });
  assert.ok(at[0] < 0.02 && Math.abs(at[1] - at[2] / 2) < 1e-6 && at[2] === SWAP.high && at[3] === SWAP.high, at.join());
  assert.equal(v.sets[0].o.count, 2, 'both trees wear leaves');
  // painted: the next park has them at once
  const T = Object.assign(Object.create(Scene3D.prototype), { opening: true, townSteps: null, settings: { quality: 'high' }, L: new THREE.Group(), world: { height: () => 0 } });
  T.buildTrees({ trees: [{ x: 9, z: 9, r: 3 }] }); assert.ok(T.leaves && !T.leaves.waiting && !T.leafSteps); NEAR_U.value.set(0, 0);
});
