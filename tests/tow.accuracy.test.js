// Holding on to a car: the hand is on its bumper, on the real model, for whoever sees you; and you let go cleanly.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { buildSkater } from '../src/render.js';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { TOW, towStep, bumper, roadNet, Traffic, hitCar, pushOff, stillNear, softly } from '../src/drive.js';
import { encodeState, decodeState, poseKey } from '../src/net/state.js';
import { snapRide } from '../src/replay.js';
import { BUS } from '../src/bus.js';

const DT = 1 / 60, W = { size: 1000, rails: [], height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }) }, wp = (o) => o.getWorldPosition(new THREE.Vector3());
const car = (len = 4.6, v = 6) => ({ x: 0, z: 0, dx: 0, dz: 1, len, wid: 1.9, h: 1.5, v, grow: 1 });
// ride behind `c` for `sec`, as main.js does: towStep while you hold on, the ordinary step once you don't
function hang(c, { sec = 2, steer = () => 0, sw = false, off = 99, turn = 0 } = {}) {
  const s = createSkater(W, { x: 0.1, z: -c.len / 2 - 1.2, yaw: 0, speed: 5 }), sk = buildSkater(), tow = { car: c, lat: 0, t: 0 }, out = []; s.switchStance = sw;
  for (let i = 0; i < sec / DT; i++) {
    const t = i * DT, a = turn * t; c.dx = Math.sin(a); c.dz = Math.cos(a); c.x += c.dx * c.v * DT; c.z += c.dz * c.v * DT;
    if (t >= off || !towStep(W, s, { grab: true, steer: steer(t) }, tow, DT)) step(W, s, emptyInput(), DT);
    sk.update(s, DT, W); sk.root.updateMatrixWorld(true); const h = wp(sk.parts.arms[1].userData.hand), e = wp(sk.parts.arms[1].userData.elbow), S = wp(sk.parts.arms[1]), hd = wp(sk.parts.head);
    // (how far the hand is behind the back of the car, how high, and how far to the side of you)
    out.push({ t, back: -((h.x - c.x) * c.dx + (h.z - c.z) * c.dz) - c.len / 2, y: h.y, side: Math.abs(-(h.x - s.pos.x) * c.dz + (h.z - s.pos.z) * c.dx), e, S, hd, h, feet: sk.parts.legs.map((L) => wp(L.foot).y), tow: !!s.tow });
  } return { s, sk, out };
}

test('the hand is on the bumper, not in it and not short of it, whatever you hold on to', () => {
  for (const [what, c, o] of [['a car', car(), {}], ['a bus', car(BUS.len), {}], ['riding switch', car(), { sw: true }], ['swinging out', car(), { steer: (t) => Math.sin(t * 2) }], ['round a corner', car(4.6, 5), { turn: 0.5 }], ['standing still', car(4.6, 0), {}]]) {
    const { out } = hang(c, o); for (const q of out.filter((q) => q.t > 0.8)) { assert.ok(q.tow); assert.ok(q.back > -0.06 && q.back < 0.12, `${what}: ${q.back.toFixed(3)} m behind it at ${q.t.toFixed(2)} s`); assert.ok(Math.abs(q.y - TOW.high) < 0.06, `${what}: ${q.y.toFixed(3)} m up`); assert.ok(q.side < 0.12, `${what}: ${q.side.toFixed(3)}`); }
  }
});

test('and the rest of you looks like it: low, feet on the board, elbow bent downward, your head behind the car', () => {
  const { out } = hang(car()), q = out.at(-1), up = hang(car(), { off: 0 }).out.at(-1); assert.ok(q.hd.y < up.hd.y - 0.25, `${q.hd.y.toFixed(2)} against ${up.hd.y.toFixed(2)} standing`); assert.ok(q.hd.y > 0.95); for (const y of q.feet) assert.ok(y > 0.05 && y < 0.2, `${y}`);
  assert.ok(q.e.y <= (q.S.y + q.h.y) / 2 + 0.02, 'the elbow hangs'); assert.ok(q.S.distanceTo(q.h) < 0.645); assert.ok(q.hd.z < 0 + q.h.z - 0.15, 'the head is clear of the back of it');
});

test('there and away again smoothly, and nothing of it is left once you let go', () => {
  const { s, out } = hang(car(), { sec: 4, off: 2 }); for (let i = 1; i < out.length; i++) { const a = out[i - 1], b = out[i], d = Math.hypot(b.h.x - a.h.x, b.h.y - a.h.y, (b.h.z - b.S.z) - (a.h.z - a.S.z)); assert.ok(d < 0.12, `${d.toFixed(3)} m in a frame at ${b.t.toFixed(2)} s`); }
  assert.ok(!s.tow); const plain = hang(car(), { sec: 4, off: 0 }).out.at(-1), end = out.at(-1); assert.ok(Math.abs(end.h.y - plain.h.y) < 0.05); assert.ok(Math.abs(end.hd.y - plain.hd.y) < 0.03);
  const f = createSkater(W, { x: 0, z: 0, yaw: 0, speed: 5 }), g = createSkater(W, { x: 0, z: 0, yaw: 0, speed: 5 }); f.tow = { t: 1 }; step(W, f, emptyInput(), DT); step(W, g, emptyInput(), DT); assert.equal(f.tow, null); assert.equal(f.pos.z, g.pos.z, 'it changes nothing about how you ride');
});

test('friends see it at once, and so does the replay', () => {
  const { s } = hang(car()); assert.ok(decodeState(JSON.parse(JSON.stringify(encodeState(s, 5)))).tow); assert.ok(snapRide(s, 0).tow); const was = poseKey(s); s.tow = null; assert.notEqual(poseKey(s), was); assert.equal(decodeState(encodeState(s, 5)).tow, null); assert.ok(!snapRide(s, 0).tow);
  assert.ok(bumper([car()], { x: 0, y: 0, z: -3 }, { x: 0, z: 1 }));
});

// Bradley, Dec 28 2026: "releasing from the back of a car ends up making you hit it". It did, every time, after 0.3 s: the car looked for
// riders where they will be in half a second, saw the one behind it inside itself, and braked as hard as it could.
const net = roadNet([{ id: 1, hw: 5, tags: { highway: 'secondary', 'parking:both': 'no' }, pts: [{ x: -300, z: 0 }, { x: 300, z: 0 }] }], { R: 290 });
function letGo(seed, { push = false, red = false } = {}) {
  const T = new Traffic(net, { count: 1, seed, bikes: 0 }), c = T.cars[0], s = createSkater(W, { x: 0, z: 0, yaw: 0, speed: 0 }), dt = 1 / 60, b = c.len / 2 + TOW.back, out = { nudges: 0, crash: 0, first: null, most: 0, gap: 0 };
  for (let i = 0; i < 9000 && !(c.grow === 1 && c.v > 6 && Math.abs(c.x) < 120 && c.x * c.dx < 0); i++) T.step(dt, { riders: [] }); assert.ok(c.grow === 1 && c.v > 6);
  Object.assign(s.pos, { x: c.x - c.dx * b, y: 0, z: c.z - c.dz * b }); s.yaw = Math.atan2(c.dx, c.dz); const tow = { car: c, lat: 0, t: 0 }; let off = null;
  for (let k = 0; k < 60 * 6; k++) {
    const on = k < 60, v = c.v; T.step(dt, { riders: [{ ...s.pos, vx: s.vel.x, vz: s.vel.z, towed: on }] }); if (red && !on) { const n = Math.max(0, v - 8 * dt); c.v = n; }
    out.most = on ? 0 : Math.max(out.most, (v - c.v) / dt); if (on) { assert.ok(towStep(W, s, { grab: true, steer: 0 }, tow, dt)); continue; }
    if (k === 60) off = pushOff(s, c); step(W, s, { ...emptyInput(), push }, dt); off = stillNear(off, s.pos, dt); const h = hitCar([c], s.pos, 0, () => 0);
    if (h) { out.first ??= (k - 60) / 60; if (softly(off, h) || Math.hypot(s.vel.x - c.dx * c.v, s.vel.z - c.dz * c.v) < 1.6) { out.nudges++; const e = c.len / 2 + 0.32 + h.lz; s.pos.x -= c.dx * e; s.pos.z -= c.dz * e; s.vel.x = c.dx * c.v * 0.8; s.vel.z = c.dz * c.v * 0.8; } else { out.crash++; break; } }
    if (k === 60 * 3) out.gap = Math.hypot(s.pos.x - c.x, s.pos.z - c.z) - c.len / 2;
  } return out;
}
test('you let go and the car drives on: it does not brake for you, and you never touch it', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) { const q = letGo(seed); assert.equal(q.crash, 0); assert.equal(q.nudges, 0, `seed ${seed}: touched after ${q.first} s`); assert.ok(q.most < 5, `braked ${q.most.toFixed(1)} m/s2`); assert.ok(q.gap > 1.2, `${q.gap.toFixed(1)} m clear after 2 s`); }
});
test('even when you push on, or the light turns red just then: a nudge at most, never a crash', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) for (const o of [{ push: true }, { red: true }, { red: true, push: true }]) assert.equal(letGo(seed, o).crash, 0, `${seed} ${JSON.stringify(o)}`);
});
test('it still brakes for whoever crosses in front of it, also at speed; and only that bumper is soft, only until you are clear', () => {
  const T = new Traffic(net, { count: 1, seed: 1, bikes: 0 }), c = T.cars[0]; for (let i = 0; i < 9000 && !(c.grow === 1 && c.v > 6 && Math.abs(c.x) < 120 && c.x * c.dx < 0); i++) T.step(1 / 60, { riders: [] });
  const v = c.v; T.step(1 / 60, { riders: [{ x: c.x + c.dx * 7 - c.dz * 4, z: c.z + c.dz * 7 + c.dx * 4, vx: c.dz * 8, vz: -c.dx * 8 }] }); assert.ok(v - c.v > 6 / 60, `it saw you coming: ${((v - c.v) * 60).toFixed(1)} m/s2`);
  const a = car(), b = { ...car(), x: 3 }, off = { car: a, t: 0 }; assert.equal(softly(off, { car: a, lz: -2.4 }), true); assert.equal(softly(off, { car: a, lz: 2.4 }), false, 'its nose'); assert.equal(softly(off, { car: b, lz: -2.4 }), false, 'another car'); assert.equal(softly(null, { car: a, lz: -2.4 }), false);
  assert.ok(stillNear(off, { x: 0, z: -3.2 }, 0.1)); assert.equal(stillNear(off, { x: 0, z: -2.3 - TOW.clear - 0.1 }, 0.1), null); assert.equal(stillNear({ car: a, t: TOW.most }, { x: 0, z: -3.2 }, 0.1), null); assert.equal(stillNear(null, { x: 0, z: 0 }, 0.1), null);
  const s = { pos: { x: 0, z: -2.9 }, vel: { x: 0, y: 0, z: 6 } }; assert.equal(pushOff(s, a).car, a); assert.ok(Math.abs(s.vel.z - 4.8) < 1e-9); s.pos.z = -40; assert.equal(pushOff(s, a), null, 'put somewhere else'); assert.ok(Math.abs(s.vel.z - 4.8) < 1e-9);
});
