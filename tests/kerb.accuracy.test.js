// Rolling over the edge of a 14 cm sidewalk: a small step, never a launch or a slam (found building story
// mode: the edge read as a steep bank, threw you half a metre up and dropped you "sideways").
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, polyFeature } from '../src/world.js';
import { createSkater, step, emptyInput, rideNormal, RIDE_DISC } from '../src/physics.js';

const walk = (h) => new World([], { extra: [polyFeature([{ x: 0, z: -90 }, { x: 0, z: 90 }, { x: 6, z: 90 }, { x: 6, z: -90 }], h, 'building')] });
test('over a sidewalk at any angle and speed: no launch, no slam', () => {
  const w = walk(0.14);
  for (const deg of [15, 30, 45, 60, 75, 90, 105, 130, 160]) for (const v of [1.5, 3, 5, 8]) for (const from of [-1.5, 7.5]) {
    const a = deg * Math.PI / 180, yaw = from < 0 ? a : -a, s = createSkater(w, { x: from, z: 0, yaw, speed: v }); let top = 0, bails = 0;
    for (let i = 0; i < 360; i++) { const inp = emptyInput(); inp.push = true; for (const e of step(w, s, inp, 1 / 120)) if (e.type === 'bail') bails++; top = Math.max(top, s.pos.y); }
    assert.equal(bails, 0, `${deg} deg at ${v} m/s from ${from}`); assert.ok(top < 0.14 + 0.12, `${deg} deg at ${v} m/s: up to ${top.toFixed(2)} m`);
  }
});
test('beside a kerb the ground still reads as flat; a real bank does not', () => {
  const w = walk(0.14);
  for (const x of [-0.02, -0.01, 0.01, 0.02, 5.99, 6.01]) assert.ok(rideNormal(w, x, 0).y > 0.999, 'at ' + x);
  const bank = { height: (x) => Math.max(0, x) * 1, normal: (x) => (x > 0 ? { x: -Math.SQRT1_2, y: Math.SQRT1_2, z: 0 } : { x: 0, y: 1, z: 0 }) };
  assert.ok(Math.abs(rideNormal(bank, 1, 0).y - Math.SQRT1_2) < 1e-6); assert.ok(RIDE_DISC > 0.14);
});
