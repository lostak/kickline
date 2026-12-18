// The skater model's pose (src/render.js buildSkater), measured in world space on the real model.
// Bradley, Dec 18 2026: "after a 180 the guy is pushing like he's facing forward but is actually
// backwards, make sure the orientation matches the push" and "the arms could look more fluid with the
// motion, can't even really see them when not doing a grab".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { buildSkater } from '../src/render.js';
import { createWorld } from '../src/world.js';
import { createSkater } from '../src/physics.js';

const w = createWorld();
const DT = 1 / 60;
const wp = (o) => o.getWorldPosition(new THREE.Vector3());
// board +z is the nose (yaw 0). Riding regular: rolling +z. Fakie (after a 180): rolling -z, tail first.
function rider(fakie) {
  const sk = buildSkater();
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 0 });
  s.vel = { x: 0, y: 0, z: fakie ? -4 : 4 };
  s.switchStance = fakie;
  s.grounded = true;
  return { sk, s };
}
function frames(sk, s, n, each) { for (let i = 0; i < n; i++) { if (each) each(i); s.time += DT; sk.update(s, DT, w); sk.root.updateMatrixWorld(true); } }
// a push stroke: settle into pushing, then sample the push foot through the contact phase
function stroke(fakie) {
  const { sk, s } = rider(fakie);
  let pp = 0;
  frames(sk, s, 90, () => { pp = (pp + DT / 0.62) % 1; s.pushPhase = pp || 0.01; });
  const { legs, body } = sk.parts;
  const at = (phase) => { s.pushPhase = phase; frames(sk, s, 1); return { f0: wp(legs[0].foot), f1: wp(legs[1].foot) }; };
  const a = at(0.05), b = at(0.4);
  // which way the chest faces: body-space +x (the rider faces +x when standing sideways)
  const face = new THREE.Vector3(1, 0, 0).transformDirection(body.matrixWorld);
  return { a, b, face, sk, s };
}

test('pushing regular: the tail-side foot drives back toward the tail, the body turns to the nose', () => {
  const { a, b, face } = stroke(false);
  const pz = s0 => s0.z - 60;
  assert.ok(pz(b.f0) < pz(a.f0) - 0.25, `push foot drives toward the tail: ${pz(a.f0).toFixed(2)} -> ${pz(b.f0).toFixed(2)}`);
  assert.ok(Math.abs(pz(b.f1) - pz(a.f1)) < 0.03, 'the other foot stays put on the board');
  assert.ok(face.z > 0.35, `body turned toward the way you roll (+z): ${face.z.toFixed(2)}`);
});

test('pushing fakie after a 180: mirrored, so the push matches the way you actually roll', () => {
  const { a, b, face } = stroke(true);
  const pz = (v) => v.z - 60;
  assert.ok(pz(b.f1) > pz(a.f1) + 0.25, `the nose-side (trailing) foot drives back toward the nose: ${pz(a.f1).toFixed(2)} -> ${pz(b.f1).toFixed(2)}`);
  assert.ok(Math.abs(pz(b.f0) - pz(a.f0)) < 0.03, 'the tail-side foot stays planted on the board');
  assert.ok(face.z < -0.35, `body turned toward the tail, the way you roll (-z): ${face.z.toFixed(2)}`);
});

test('arms ride out from the body where you can see them, and settle smoothly into the air pose', () => {
  const { sk, s } = rider(false);
  s.vel = { x: 0, y: 0, z: 6 };
  frames(sk, s, 120);
  const { arms, torso } = sk.parts;
  const hands = () => arms.map((a) => wp(a.userData.hand));
  const c = wp(torso);
  const [tail, nose] = hands();
  assert.ok(tail.z - c.z < -0.32, `tail hand out past the body toward the tail: ${(tail.z - c.z).toFixed(2)}`);
  assert.ok(nose.z - c.z > 0.32, `nose hand out toward the nose: ${(nose.z - c.z).toFixed(2)}`);
  for (const h of [tail, nose]) assert.ok(h.y > wp(sk.parts.legs[0].knee).y - 0.05, 'hands are not hanging at the knees');
  // pop into the air: hands rise, with no frame-to-frame snap (fluid, not teleporting)
  const before = hands();
  s.grounded = false; s.air = { t: 0 };
  let prev = hands(), maxStep = 0;
  frames(sk, s, 40, () => {
    sk.root.updateMatrixWorld(true);
    const now = hands();
    maxStep = Math.max(maxStep, ...now.map((h, i) => h.distanceTo(prev[i])));
    prev = now;
  });
  const after = hands();
  assert.ok(maxStep < 0.09, `largest hand move in one frame ${maxStep.toFixed(3)} m`);
  assert.ok(after[0].y > before[0].y + 0.08 && after[1].y > before[1].y + 0.08, 'arms come up for balance in the air');
});

test('carving: the arms counter the turn (outside arm higher), and come back when you straighten out', () => {
  const { sk, s } = rider(false);
  s.vel = { x: 0, y: 0, z: 6 };
  frames(sk, s, 90);
  const { arms } = sk.parts;
  const r0 = arms.map((a) => a.rotation.x);
  frames(sk, s, 60, () => { s.yaw += 1.8 * DT; });
  const r1 = arms.map((a) => a.rotation.x);
  assert.ok(r1[0] - r0[0] > 0.12 && r1[1] - r0[1] > 0.12, `arms lean with the carve ${r0.map((v) => v.toFixed(2))} -> ${r1.map((v) => v.toFixed(2))}`);
  frames(sk, s, 120);
  const r2 = arms.map((a) => a.rotation.x);
  assert.ok(Math.abs(r2[0] - r0[0]) < 0.03 && Math.abs(r2[1] - r0[1]) < 0.03, 'back to riding');
});
