// Legs on foot, measured on the skater that is really drawn (Bradley, Dec 23 2026: "the peoples legs look
// really weird", with a picture of his skater standing with both knees bent backward). You, the riders in your
// party and everybody in story mode are this one figure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { buildSkater } from '../src/render.js';
import { createSkater } from '../src/physics.js';
import { gaitFoot, footTip, RUN_V, WALK_V, BACK_V } from '../src/walk.js';

const W = { size: 500, round: false, rails: [], height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }) };
const at = (o) => o.getWorldPosition(new THREE.Vector3());
// every frame of `secs` on foot at speed v, facing yaw, once the pose has settled
function onFoot(v, yaw, secs, each) {
  const sk = buildSkater(), s = createSkater(W, { x: 0, z: 0, yaw }), f = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  s.walk = { v, vy: 0, air: false, climb: 0, dist: 0 }; s.vel = { x: f.x * v, y: 0, z: f.z * v };
  for (let i = 0; i < 60 + secs * 60; i++) {
    s.time += 1 / 60; s.pos.x += s.vel.x / 60; s.pos.z += s.vel.z / 60; sk.update(s, 1 / 60, W); if (i < 60) continue;
    sk.root.updateMatrixWorld(true);
    each(sk.parts.legs.map((L) => {
      const hip = at(L.hip), knee = at(L.knee), foot = at(L.foot), ankle = foot.clone(); ankle.y += 0.045;
      // how far the knee sits ahead of the straight line from hip to ankle, and how bent it is
      const line = ankle.clone().sub(hip), k = knee.clone().sub(hip), off = k.clone().addScaledVector(line, -k.dot(line) / line.lengthSq());
      const toe = new THREE.Vector3(0, 0, 1).transformDirection(L.foot.matrixWorld);
      return { ahead: off.dot(f), aside: Math.abs(off.dot(side)), bend: Math.PI - k.clone().negate().angleTo(ankle.clone().sub(knee)), foot, toe: toe.dot(f), out: foot.clone().sub(at(sk.root)).dot(side), hip };
    }), i);
  }
}

test('knees bend forward: standing, walking, running, stepping back, whichever way you face', () => {
  for (const yaw of [0, 1.1, Math.PI, -2]) for (const v of [0, WALK_V, RUN_V, -BACK_V]) onFoot(v, yaw, 1.5, (legs, i) => {
    for (const L of legs) { assert.ok(L.ahead > -0.012, `knee ${(L.ahead * 100).toFixed(1)} cm behind the leg (v ${v}, frame ${i})`); assert.ok(L.aside < 0.03, `knee ${(L.aside * 100).toFixed(1)} cm out to the side`); }
  });
});

test('standing about: legs all but straight, feet flat, under the hips and apart', () => {
  onFoot(0, 0.7, 0.2, (legs) => {
    for (const L of legs) { assert.ok(L.bend < 0.5, `knees bent ${(L.bend * 57.3).toFixed()} degrees`); assert.ok(Math.abs(L.foot.y) < 0.005, `feet at ${L.foot.y}`); assert.ok(L.toe > 0.999, 'toes ahead'); }
    const gap = Math.abs(legs[0].out - legs[1].out); assert.ok(gap > 0.17 && gap < 0.26, `feet ${gap.toFixed(2)} m apart`);
    assert.ok(Math.sign(legs[0].out) !== Math.sign(legs[1].out), 'legs not crossed');
  });
});

test('walking: the heel lands first, the sole rolls flat, the toes leave last, and the toes stay out of the ground', () => {
  let land = 9, off = -9;
  for (const runK of [0, 1]) for (let ph = 0, was = null; ph <= 1; ph += 0.002) {
    const g = gaitFoot(ph, 0, runK), t = footTip(g);
    if (g.planted && g.u > 0.3 && g.u < 0.6) assert.equal(t.tip, 0, 'flat while it carries you');
    if (g.planted) { land = Math.min(land, t.tip); off = Math.max(off, t.tip); assert.ok(t.heel - 0.13 * Math.sin(Math.max(0, t.tip)) > -1e-9); }
    if (was !== null) assert.ok(Math.abs(t.tip - was) < 0.03, `no snap at ${ph.toFixed(3)}`); was = t.tip;
  }
  assert.ok(land < -0.2 && off > 0.45, `lands at ${land.toFixed(2)}, leaves at ${off.toFixed(2)}`);
});
