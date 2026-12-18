// Riding, checked by number: smooth drawing at any refresh rate, no lost trick presses, carving
// limited by grip that keeps its speed, the lean on the right side when riding fakie, concrete-joint
// clacks and the landing thock.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { FixedClock, PressQueue, blendPose, JointTicker, WHEELBASE } from '../src/feel.js';
import { createWorld } from '../src/world.js';
import { createSkater, step, emptyInput, turnRate, CARVE_GRIP, CARVE_MIN_RATE, wrapAngle } from '../src/physics.js';
import { buildSkater } from '../src/render.js';
import { Sound, landThock } from '../src/sound.js';
import { FakeCtx, installGlobals } from './fakeaudio.js';

const w = createWorld();
const DT = 1 / 120;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b} (±${tol})`);

// ---------- fixed step + interpolation ----------
test('144 Hz screen: exactly 120 physics steps a second, never more than one per frame', () => {
  const c = new FixedClock(DT);
  let total = 0, most = 0, zeros = 0;
  for (let i = 0; i < 144; i++) { const n = c.advance(1 / 144); total += n; most = Math.max(most, n); if (!n) zeros++; assert.ok(c.alpha >= 0 && c.alpha < 1); }
  assert.ok(total === 120 || total === 119, `steps in one second: ${total}`);
  assert.equal(most, 1);
  assert.ok(zeros >= 23, `frames with no step: ${zeros}`);   // 144 − 120 = 24 frames draw between steps
});

test('60 Hz screen: two steps every frame; a stalled tab catches up at most 50 ms (6 steps)', () => {
  const c = new FixedClock(DT);
  for (let i = 0; i < 60; i++) assert.equal(c.advance(1 / 60), 2);
  assert.equal(c.advance(2), 6);
});

test('a trick press on a frame with no physics step is kept for the next step (was dropped at 144 Hz)', () => {
  const c = new FixedClock(DT), q = new PressQueue();
  // find a frame that runs no step, press on it
  let delivered = null, pressedOnEmpty = false;
  for (let i = 0; i < 40 && !delivered; i++) {
    const n = c.advance(1 / 144);
    if (!pressedOnEmpty && n === 0) { q.push('flip'); pressedOnEmpty = true; continue; }
    for (let k = 0; k < n; k++) { const p = q.take(); if (p) delivered = p; }
  }
  assert.ok(pressedOnEmpty);
  assert.equal(delivered, 'flip');
  // and each press reaches exactly one step
  q.push('flip'); q.push('shove');
  assert.deepEqual([q.take(), q.take(), q.take()], ['flip', 'shove', null]);
});

test('blendPose draws between steps, turns the short way across ±180°, and snaps on a respawn', () => {
  const a = { pos: { x: 0, y: 0, z: 0 }, yaw: Math.PI - 0.1 }, b = { pos: { x: 0.1, y: 0.02, z: -0.04 }, yaw: -Math.PI + 0.1 };
  const m = blendPose(a, b, 0.5);
  near(m.pos.x, 0.05, 1e-12); near(m.pos.y, 0.01, 1e-12); near(m.pos.z, -0.02, 1e-12);
  near(Math.abs(m.yaw), Math.PI, 1e-9, 'half way the short way round is ±π, not 0');
  const far = blendPose(a, { pos: { x: 40, y: 0, z: 0 }, yaw: 1 }, 0.3);
  assert.deepEqual(far.pos, { x: 40, y: 0, z: 0 }); assert.equal(far.yaw, 1);
  assert.deepEqual(blendPose(null, b, 0.5).pos, b.pos);
});

// ---------- carving ----------
test('turn rate: full lock below ~5.6 km/h, grip-limited above, never below the minimum', () => {
  near(turnRate(0), 2.4, 1e-12, 'standing kick turn');
  near(turnRate(2), 2.4, 1e-12);
  near(turnRate(9), CARVE_GRIP / 9, 1e-12, 'flat out push speed');
  near(turnRate(30), CARVE_MIN_RATE, 1e-12, 'bombing a hill');
  near(turnRate(1, 0.65), 2.4 * 0.65, 1e-12, 'up a wall at low speed');
});

function carve(speed, steer, fakie = false, secs = 1) {
  const s = createSkater(w, { x: 0, z: 60, yaw: fakie ? Math.PI : 0, speed: 0 });
  s.vel = { x: 0, y: 0, z: speed }; s.switchStance = fakie;
  const yaws = [], vels = [];
  for (let i = 0; i < secs * 120; i++) { step(w, s, { ...emptyInput(), steer }, DT); yaws.push(s.yaw); vels.push({ ...s.vel }); }
  return { s, yaws, vels };
}

test('carving at 8 m/s: sideways acceleration stays within grip (radius ≈ v²/a, not a pivot)', () => {
  const { s, yaws } = carve(8, 1);
  // average yaw rate over the last half second
  const rate = Math.abs(wrapAngle(yaws[119] - yaws[59])) / 0.5;
  const v = Math.hypot(s.vel.x, s.vel.z);
  assert.ok(v * rate <= CARVE_GRIP * 1.02, `lateral ${(v * rate).toFixed(2)} m/s² ≤ ${CARVE_GRIP}`);
  assert.ok(v * rate > CARVE_GRIP * 0.85, `still a real carve: ${(v * rate).toFixed(2)} m/s²`);
  const radius = v / rate;
  near(radius, v * v / CARVE_GRIP, 0.25, `turn radius at ${v.toFixed(2)} m/s is v²/grip`);
  // a carve keeps its speed: only rolling drag (~0.48 m/s² at 8 m/s) and 5% per radian of wheel slip
  const turned = Math.abs(yaws.reduce((acc, y, i) => acc + (i ? wrapAngle(y - yaws[i - 1]) : 0), 0));
  const expect = 8 * Math.exp(-0.05 * turned) - 0.48;
  near(v, expect, 0.15, `speed after turning ${turned.toFixed(2)} rad`);
});

test('slow (1 m/s): the board still pivots at the full 2.4 rad/s', () => {
  const { yaws } = carve(1, 1, false, 0.5);
  near(Math.abs(wrapAngle(yaws[59] - yaws[0])) / (59 * DT), 2.4, 0.02);
});

test('on the model: carving puts the head over the inside of the turn (regular and fakie)', () => {
  for (const fakie of [false, true]) {
    const sk = buildSkater();
    const { s, vels } = carve(8, 1, fakie, 0.5);
    // the model reads the lean from how fast the board is turning, so keep carving while it draws
    for (let i = 0; i < 30; i++) { for (let k = 0; k < 2; k++) { step(w, s, { ...emptyInput(), steer: 1 }, DT); vels.push({ ...s.vel }); } sk.update(s, 1 / 60, w); }
    sk.root.updateMatrixWorld(true);
    const head = sk.parts.torso.children.find((m) => m.geometry && m.geometry.type === 'SphereGeometry' && Math.abs(m.position.y - 0.7) < 1e-6);
    const hp = head.getWorldPosition(new THREE.Vector3()).sub(sk.root.position);
    // the turn's inside is where the velocity is being pulled: its change over the last few steps
    const a = vels[vels.length - 11], b = vels[vels.length - 1];
    const inside = new THREE.Vector3(b.x - a.x, 0, b.z - a.z).normalize();
    assert.ok(hp.dot(inside) > 0.2, `${fakie ? 'fakie' : 'regular'}: head ${hp.dot(inside).toFixed(2)} m toward the inside`);
    // and still mostly upright (a lean, not a fall)
    assert.ok(hp.y > 1.2, `head height ${hp.y.toFixed(2)}`);
  }
});

test('concrete joints: a clack pair every ~1.5–2.4 m, back wheels one wheelbase later', () => {
  const j = new JointTicker(); const out = [];
  const v = 6;
  for (let i = 0; i < 120 * 10; i++) out.push(...j.roll(v * DT, v, true));     // 60 m rolled
  assert.equal(out.length % 2, 0);
  const pairs = out.length / 2;
  assert.ok(pairs >= 60 / 2.4 && pairs <= 60 / 1.5 + 1, `${pairs} joints in 60 m`);
  for (let i = 0; i < out.length; i += 2) { assert.equal(out[i].delay, 0); near(out[i + 1].delay, WHEELBASE / v, 1e-12); }
  assert.deepEqual(new JointTicker().roll(5, 6, false), [], 'no joints on ramps');
  assert.deepEqual(new JointTicker().roll(5, 0.5, true), [], 'too slow to hear');
});

// ---------- sound ----------
test('landing thock deepens with the drop; a joint clack plays two sounds', () => {
  assert.ok(landThock(2) > landThock(10) && landThock(100) === 70);
  installGlobals();
  const snd = new Sound(); snd.wake(true);
  const c = FakeCtx.last;
  const before = c.sources.length; snd.joint(0.8); assert.equal(c.sources.length, before + 2, 'joint clack plays');
});
