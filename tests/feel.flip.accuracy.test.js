// Skate feel round 3: flips that whip and get caught, shoulders that lead spins, and concrete joints
// going clack-clack under the wheels. Measured on the real skater model and the real Sound class.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { buildSkater, flipEase, catchWeight, flickOut, spinLeadFor } from '../src/render.js';
import { flipFor } from '../src/tricks.js';
import { jointsCrossed, JOINT, WHEELBASE } from '../src/feel.js';
import { FakeCtx, installGlobals } from './fakeaudio.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b} (±${tol})`);
const flat = { size: 1000, round: false, rails: [], height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }) };
const DT = 1 / 60;
function rider(extra = {}) {
  const sk = buildSkater();
  const s = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 4 }, yaw: 0, grounded: true, air: null, grind: null, bail: 0, flip: null, grab: null, manual: null, lip: null, switchStance: false, time: 0, crouch: 0, pushPhase: 0, ...extra };
  return { sk, s };
}
const frame = (sk, s, dt = DT) => { s.time += dt; sk.update(s, dt, flat); sk.root.updateMatrixWorld(true); };

test('flip rotation is whipped out and slows into the catch', () => {
  assert.equal(flipEase(0), 0); assert.equal(flipEase(1), 1);
  near(flipEase(0.5), 1 - 0.5 ** 1.8, 1e-12);         // 71% of the rotation done at half time
  let prev = -1;
  for (let p = 0; p <= 1.0001; p += 0.05) { const e = flipEase(p); assert.ok(e >= prev); prev = e; }
  // the last 10% of the time turns the board only ~1.6% of a rotation: it's being caught
  assert.ok(flipEase(1) - flipEase(0.9) < 0.02);
});

test('catch and flick timing', () => {
  assert.equal(catchWeight(0.7), 0); assert.equal(catchWeight(0.95), 1);
  near(catchWeight(0.835), 0.5, 1e-12);
  assert.equal(flickOut(0), 0); near(flickOut(0.15), 1, 1e-12); assert.equal(flickOut(0.3), 0); assert.equal(flickOut(0.6), 0);
});

function frontFootDuring(name, pr) {
  const { sk, s } = rider();
  for (let i = 0; i < 20; i++) frame(sk, s);
  const spec = ['flip', 'shove', 'special'].map((k) => ['n', 'u', 'd', 'l', 'r'].map((d) => flipFor(k, d))).flat().find((f) => f.name === name);
  s.grounded = false; s.air = { t: 0.2, popped: true, flips: [], grabs: [], spin: 0, startY: 0, maxY: 0 };
  s.flip = { spec, kind: 'flip', t: spec.dur * pr, dur: spec.dur };
  frame(sk, s, 0);
  const { legs, tilt } = sk.parts;
  // the foot in tilt space: +x is the toe side
  return tilt.worldToLocal(legs[1].foot.getWorldPosition(new THREE.Vector3()));
}
test('kickflip flicks off the toe edge, heelflip off the heel edge', () => {
  const kf = frontFootDuring('Kickflip', 0.15), hf = frontFootDuring('Heelflip', 0.15), sh = frontFootDuring('Pop Shove-it', 0.15);
  near(kf.x, 0.2, 0.02, 'kickflip foot out toward the toes');
  near(hf.x, -0.2, 0.02, 'heelflip foot out toward the heels');
  near(sh.x, 0, 0.02, 'a shove-it has no flick');
});

test('by the end of the flip both feet are back on the bolts', () => {
  for (const name of ['Kickflip', 'Tre Flip', 'Impossible']) {
    const { sk, s } = rider();
    for (let i = 0; i < 20; i++) frame(sk, s);
    const before = sk.parts.legs.map((L) => L.foot.getWorldPosition(new THREE.Vector3()));
    const spec = ['flip', 'shove', 'special'].map((k) => ['n', 'u', 'd', 'l', 'r'].map((d) => flipFor(k, d))).flat().find((f) => f.name === name);
    // late in the air, past the pop's nose-up (render.js popCurve), so only the flip moves the board
    s.grounded = false; s.air = { t: 0.5, popped: true, flips: [], grabs: [], spin: 0, startY: 0, maxY: 0 };
    s.flip = { spec, kind: 'flip', t: spec.dur, dur: spec.dur };
    frame(sk, s, 0);
    const after = sk.parts.legs.map((L) => L.foot.getWorldPosition(new THREE.Vector3()));
    // same spot on the deck as when riding (the board may sit higher with the pop/flip lift)
    for (let i = 0; i < 2; i++) { near(after[i].x, before[i].x, 0.01, name + ' x'); near(after[i].z, before[i].z, 0.01, name + ' z'); }
  }
});

test('shoulders lead air spins: 0.07 rad per rad/s, capped at 0.45', () => {
  near(spinLeadFor(2), 0.14, 1e-12);
  assert.equal(spinLeadFor(6.6), 0.45);
  assert.equal(spinLeadFor(-9), -0.45);
  const { sk, s } = rider(); for (let i = 0; i < 60; i++) frame(sk, s); const rolling = sk.parts.torso.rotation.y; near(rolling, -0.42, 0.01, 'rolling, the chest is open to where you go');
  s.grounded = false; s.air = { t: 0.2, popped: true, flips: [], grabs: [], spin: 0, startY: 0, maxY: 0 };
  for (let i = 0; i < 20; i++) { s.yaw += 6.6 * DT; frame(sk, s); }
  assert.ok(sk.parts.torso.rotation.y > 0.4, `torso ahead by ${sk.parts.torso.rotation.y}`);
  s.grounded = true; s.air = null;
  for (let i = 0; i < 40; i++) frame(sk, s);
  near(sk.parts.torso.rotation.y, rolling, 0.01, 'as before again after landing');
});

test('concrete joints: every 4 m line crossed counts once', () => {
  assert.equal(JOINT, 4); assert.equal(WHEELBASE, 0.54);
  assert.equal(jointsCrossed(3.9, 1, 4.1, 1), 1);
  assert.equal(jointsCrossed(1, 1, 2, 2), 0);
  assert.equal(jointsCrossed(3.9, 3.9, 4.1, 4.1), 2);   // a corner: both lines
  assert.equal(jointsCrossed(-0.1, 1, 0.1, 1), 1);      // through zero
  assert.equal(jointsCrossed(4.1, 1, 3.9, 1), 1);       // backwards too
});

installGlobals();
const { Sound } = await import('../src/sound.js');
test('a joint sounds twice: front truck, then back truck one wheelbase later', () => {
  const snd = new Sound(); snd.wake(true); const c = FakeCtx.last;
  c.currentTime = 10; c.sources.length = 0;
  const gap = snd.joint(6);
  near(gap, 0.54 / 6, 1e-12);
  const starts = c.sources.map((n) => n.started).sort((a, b) => a - b);
  assert.deepEqual(starts.map((t) => +t.toFixed(4)), [10, 10, 10.09, 10.09]);
  c.sources.length = 0;
  assert.equal(snd.joint(0.8), undefined, 'too slow to hear');
  assert.equal(c.sources.length, 0);
});
