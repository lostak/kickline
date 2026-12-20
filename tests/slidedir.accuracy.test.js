// Powerslide direction (Bradley Dec 20 2026: "Slide always goes the same direction, it should go in
// the direction of the momentum of the movement"). The board swings the way you're turning: the stick
// at the press, or the carve you just came out of (phone: thumb leaves the stick to tap SLIDE).
// The board is drawn at yaw + side * 1.2 (render.js), so "the way you turn" = side has the sign of the
// yaw change while carving: the tests measure that from the physics itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../src/world.js';
import { createSkater, step, emptyInput, slideSide, SLIDE_MEM_TAU } from '../src/physics.js';

const w = createWorld();
const DT = 1 / 120;
// carve with `steer` for `carve` s, let go of the stick for `gap` s, then press slide
const turnSign = (steer) => {   // which way the yaw goes while carving with this stick
  const s = createSkater(w, { x: 0, z: 40, yaw: 0, speed: 8 }); const y0 = s.yaw;
  for (let t = 0; t < 0.3; t += DT) step(w, s, { ...emptyInput(), steer }, DT);
  return Math.sign(s.yaw - y0);
};
function slideAfter(steer, carve, gap) {
  const s = createSkater(w, { x: 0, z: 40, yaw: 0, speed: 8 });
  for (let t = 0; t < carve; t += DT) step(w, s, { ...emptyInput(), steer }, DT);
  for (let t = 0; t < gap; t += DT) step(w, s, emptyInput(), DT);
  const ev = step(w, s, { ...emptyInput(), slide: true, steer: 0 }, DT);
  assert.ok(ev.some((e) => e.type === 'slideStart'), 'the slide starts');
  return s.powerslide.side;
}

test('steering at the press: the slide swings that way, both ways', () => {
  for (const st of [-1, 1]) {
    const s = createSkater(w, { x: 0, z: 40, yaw: 0, speed: 8 });
    step(w, s, { ...emptyInput(), steer: st }, DT);
    step(w, s, { ...emptyInput(), slide: true, steer: st }, DT);
    assert.equal(s.powerslide.side, turnSign(st));
    assert.notEqual(turnSign(st), 0);
  }
});

test('thumb off the stick just before SLIDE: the slide still follows the carve, left and right', () => {
  assert.equal(slideAfter(-1, 0.8, 0.25), turnSign(-1));
  assert.equal(slideAfter(1, 0.8, 0.25), turnSign(1));
  assert.equal(slideAfter(-0.6, 0.5, 0.4), turnSign(-0.6));
  assert.notEqual(turnSign(-1), turnSign(1), 'left and right slide opposite ways');
});

test('the turn memory fades: long after a carve, rolling straight, the slide is frontside', () => {
  assert.equal(slideAfter(-1, 0.8, SLIDE_MEM_TAU * 6), 1);
  assert.equal(slideAfter(1, 0.8, SLIDE_MEM_TAU * 6), 1);
  assert.equal(slideSide({ steerMem: 0 }, { steer: 0 }), 1);
  assert.equal(slideSide({ steerMem: -0.3 }, { steer: 0.5 }), turnSign(0.5), 'the stick now beats the memory');
});
