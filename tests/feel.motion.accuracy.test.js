// Skate feel, what you see and hear: the board pops off its tail, the rider leans into carves, the
// camera thumps on landings and backs off with speed, wheels and grinds sound like what they're on.
// Measured on the real skater model (render.js) and the real Sound class with a fake WebAudio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { buildSkater, leanFor, LEAN_MAX, popCurve, POP_PITCH } from '../src/render.js';
import { thumpKick, thumpStep, chaseDistance, THUMP_MAX } from '../src/feel.js';
import { FakeCtx, installGlobals } from './fakeaudio.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b} (±${tol})`);
const flat = { size: 1000, round: false, rails: [], height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }) };
const DT = 1 / 60;
const wp = (o) => o.getWorldPosition(new THREE.Vector3());
function rider(extra = {}) {
  const sk = buildSkater();
  const s = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, grounded: true, air: null, grind: null, bail: 0, flip: null, grab: null, manual: null, lip: null, switchStance: false, time: 0, crouch: 0, pushPhase: 0, ...extra };
  return { sk, s };
}
const frame = (sk, s, dt = DT) => { s.time += dt; sk.update(s, dt, flat); sk.root.updateMatrixWorld(true); };

// ---------- carve lean ----------
test('lean angle balances the turn: atan(v·ω / 9.8) × 0.5, capped at 18°', () => {
  assert.equal(leanFor(0, 2.4), 0);
  assert.equal(leanFor(6, 0), 0);
  near(leanFor(4, 1), Math.atan(4 / 9.8) * 0.5, 1e-12);       // 0.194 rad ≈ 11°
  near(leanFor(4, -1), -Math.atan(4 / 9.8) * 0.5, 1e-12);
  assert.equal(leanFor(9, 2.4), LEAN_MAX);                      // fast hard carve hits the cap
  assert.equal(LEAN_MAX, 0.32);
});

test('carving at speed the rider leans into the turn (head toward the centre), riding straight they stand up', () => {
  const { sk, s } = rider({ vel: { x: 0, y: 0, z: 6 } });
  const head = () => wp(sk.parts.torso.children.find((m) => m.geometry && m.geometry.type === 'SphereGeometry' && Math.abs(m.position.y - 0.7) < 1e-6));
  for (let i = 0; i < 30; i++) frame(sk, s);
  const straight = head();
  near(straight.x, 0, 0.12, 'upright head x');
  // turn with yaw increasing at 1.5 rad/s: the centre of the turn is on the rider's +x (toe) side at yaw 0
  for (let i = 0; i < 30; i++) { s.yaw += 1.5 * DT; frame(sk, s); }
  const yawNow = s.yaw, h = head(), r = sk.root.position;
  const toCentre = new THREE.Vector3(Math.cos(yawNow), 0, -Math.sin(yawNow));
  // the upright head sits straight.x off the board's centre line; measure the lean on top of that
  const off = new THREE.Vector3(h.x - r.x, 0, h.z - r.z).dot(toCentre) - straight.x;
  assert.ok(off > 0.2, `head moved ${off.toFixed(3)} m toward the turn centre`);
  // and back upright once the turn ends
  for (let i = 0; i < 60; i++) frame(sk, s);
  const h2 = head(), off2 = new THREE.Vector3(h2.x - r.x, 0, h2.z - r.z).dot(toCentre) - straight.x;
  assert.ok(Math.abs(off2) < 0.03, `stands back up (${off2.toFixed(3)})`);
});

test('no lean when stopped, on a rail or in a manual', () => {
  for (const extra of [{}, { manual: { name: 'Manual', bal: 0 } }]) {
    const { sk, s } = rider(extra);
    for (let i = 0; i < 30; i++) { s.yaw += 2 * DT; frame(sk, s); }
    near(sk.parts.body.rotation.z, 0, 1e-6, JSON.stringify(extra));
  }
});

// ---------- ollie pop ----------
test('pop curve: nose snaps up in 0.06 s, back level by 0.32 s', () => {
  assert.equal(popCurve(0), 0);
  near(popCurve(0.03), 0.5, 1e-12);
  near(popCurve(0.06), 1, 1e-12);
  near(popCurve(0.19), 0.5, 1e-12);
  assert.equal(popCurve(0.32), 0);
  assert.equal(popCurve(1), 0);
  assert.equal(POP_PITCH, 0.5);
});

function deckEnds(sk) {
  let deck = null;
  sk.parts.board.traverse((m) => { if (!deck && m.geometry && m.geometry.type === 'BoxGeometry' && m.position.y === 0.1) deck = m; });
  const nose = deck.localToWorld(new THREE.Vector3(0, -0.011, 0.4)), tail = deck.localToWorld(new THREE.Vector3(0, -0.011, -0.4));
  return { nose, tail };
}
// Which end pops: the tail, whichever way you roll (a fakie ollie pops the tail, which then leads),
// and the nose for a nollie. The popped end stays on the ground; the other end lifts.
for (const [fakie, nollie] of [[false, false], [true, false], [false, true], [true, true]]) {
  test(`ollie ${fakie ? 'fakie' : 'regular'}${nollie ? ' nollie' : ''}: the ${nollie ? 'nose' : 'tail'} pops and stays down, the other end lifts`, () => {
    const { sk, s } = rider({ vel: { x: 0, y: 0, z: fakie ? -4 : 4 }, switchStance: fakie });
    for (let i = 0; i < 20; i++) frame(sk, s);
    s.grounded = false; s.air = { t: 0.06, popped: true, flips: [], grabs: [], spin: 0, startY: 0, maxY: 0, nollie };
    for (let i = 0; i < 1; i++) frame(sk, s, 0);
    const { nose, tail } = deckEnds(sk);
    const popped = nollie ? nose : tail, up = nollie ? tail : nose;
    near(up.y - popped.y, 0.8 * Math.sin(POP_PITCH), 0.03, 'free end up by 0.8·sin(0.5)');
    near(popped.y, 0.1 - 0.011, 0.03, 'popped end stays where it was (the pivot)');
    s.air.t = 0.4; frame(sk, s, 0);
    const e = deckEnds(sk);
    near(e.nose.y, e.tail.y, 1e-6, 'level after the pop');
  });
}

// ---------- camera ----------
test('landing thump: nothing for a curb drop, scaled kick for big ones, capped', () => {
  assert.equal(thumpKick({ y: 0, v: 0 }, 2.5), 0);
  near(thumpKick({ y: 0, v: 0 }, 6.3), 0.99, 1e-9);          // a flat ollie: (6.3 − 3) × 0.3
  assert.equal(thumpKick({ y: 0, v: 0 }, 40), THUMP_MAX);
  near(thumpKick({ y: 0, v: 0 }, 0, true), 1.2, 1e-9);        // a slam always thumps
});

test('thump spring dips, rebounds once softly and settles within 0.7 s', () => {
  const cam = { y: 0, v: 0 };
  thumpKick(cam, 40);
  let min = 0, max = 0, t = 0;
  for (; t < 0.7; t += 1 / 60) { const y = thumpStep(cam, 1 / 60); min = Math.min(min, y); max = Math.max(max, y); }
  assert.ok(min < -0.1 && min > -0.2, `deepest dip ${min}`);
  assert.ok(max > 0 && max < -min * 0.25, `rebound ${max}`);
  assert.ok(Math.abs(cam.y) < 0.005, `settled ${cam.y}`);
});

test('chase camera backs off with speed: +0.13 m per m/s above 3 m/s, at most +1.1 m', () => {
  assert.equal(chaseDistance(4.6, 0), 4.6);
  near(chaseDistance(4.6, 8), 5.25, 1e-12);
  near(chaseDistance(4.6, 25), 5.7, 1e-12);
});

// ---------- sound ----------
installGlobals();
const { Sound, rollFreq, GRIND_TONE } = await import('../src/sound.js');
test('wheel roar brightens with speed: 220 Hz + 38 Hz per m/s, capped at 900', () => {
  assert.equal(rollFreq(0), 220);
  assert.equal(rollFreq(10), 600);
  assert.equal(rollFreq(30), 900);
  const s = new Sound(); s.wake(true); const c = FakeCtx.last;
  s.roll(10);
  near(s.rollF.frequency.at(c.currentTime + 1), 600, 0.5);
  s.roll(2);
  near(s.rollF.frequency.at(c.currentTime + 1), 296, 0.5);
});

test('grinds sound like the thing under the trucks: rail rings, coping rattles, ledges grit', () => {
  const s = new Sound(); s.wake(true); const c = FakeCtx.last;
  for (const [kind, t] of Object.entries(GRIND_TONE)) {
    s.grind(true, kind);
    near(s.grindF.frequency.at(c.currentTime + 0.2), t.freq, 0.5, kind);
    near(s.grindF.Q.at(c.currentTime + 0.2), t.q, 0.01, kind);
    near(s.grindG.gain.at(c.currentTime + 0.2), t.gain, 0.005, kind);
  }
  assert.ok(GRIND_TONE.rail.freq > GRIND_TONE.coping.freq && GRIND_TONE.coping.freq > GRIND_TONE.ledge.freq);
  s.grind(true, 'mystery');
  near(s.grindF.frequency.at(c.currentTime + 0.2), GRIND_TONE.rail.freq, 0.5, 'unknown kinds sound like a rail');
});
