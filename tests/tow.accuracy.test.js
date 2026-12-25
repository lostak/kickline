// Holding on to a car: the hand is on its bumper, on the real model, for whoever sees you; and you let go cleanly.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { buildSkater } from '../src/render.js';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { TOW, towStep, bumper } from '../src/drive.js';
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
