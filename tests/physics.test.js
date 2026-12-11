import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../src/world.js';
import { createSkater, step, emptyInput, placeSkater } from '../src/physics.js';

const w = createWorld();
const DT = 1 / 120;

function run(s, secs, inpFn) {
  const evs = [];
  for (let t = 0; t < secs; t += DT) {
    const inp = inpFn ? inpFn(t) : emptyInput();
    evs.push(...step(w, s, inp, DT));
  }
  return evs;
}

test('pushing on flat ground speeds up to a cap, friction slows down', () => {
  const s = createSkater(w, { x: 0, z: 60, yaw: 0 });
  run(s, 4, () => ({ ...emptyInput(), push: true }));
  const v = Math.hypot(s.vel.x, s.vel.z);
  assert.ok(v > 7 && v < 9.5, `speed ${v}`);
  assert.ok(s.pos.z > 70);
  run(s, 3);
  assert.ok(Math.hypot(s.vel.x, s.vel.z) < v);
});

test('ollie leaves the ground and lands cleanly', () => {
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 5 });
  const evs = run(s, 2, (t) => ({ ...emptyInput(), ollie: t < 0.3 }));
  const types = evs.map((e) => e.type);
  assert.ok(types.includes('pop'));
  const land = evs.find((e) => e.type === 'land');
  assert.ok(land, 'landed');
  assert.ok(land.height > 0.5, `ollie height ${land.height}`);
  assert.ok(!types.includes('bail'));
  assert.ok(s.grounded);
});

test('kickflip that finishes before landing is clean; a 90 bails', () => {
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 5 });
  const evs = run(s, 2, (t) => ({ ...emptyInput(), ollie: t < 0.4, flip: t > 0.45 && t < 0.47 ? 'kick' : null }));
  const land = evs.find((e) => e.type === 'land');
  assert.ok(land && land.air.flips.includes('kick'));
  const s2 = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 5 });
  const evs2 = run(s2, 2, (t) => ({ ...emptyInput(), ollie: t < 0.4, steer: t > 0.42 && t < 0.42 + 0.24 ? 1 : 0 }));
  assert.ok(evs2.some((e) => e.type === 'bail'), 'quarter turn should bail');
});

test('a 180 lands fakie and counts as clean', () => {
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 5 });
  // 180° at 6.6 rad/s ≈ 0.476 s of steering
  const evs = run(s, 2.5, (t) => ({ ...emptyInput(), ollie: t < 0.45, steer: t > 0.47 && t < 0.47 + 0.476 ? 1 : 0 }));
  const land = evs.find((e) => e.type === 'land');
  assert.ok(land, 'landed');
  assert.ok(!evs.some((e) => e.type === 'bail'));
  assert.ok(Math.abs(Math.abs(land.air.spin) - Math.PI) < 0.3);
});

test('rolling into a quarter pipe goes up and comes back fakie', () => {
  const s = createSkater(w, { x: 20, z: 0, yaw: Math.PI / 2, speed: 7 });
  let maxY = 0;
  run(s, 3, () => { maxY = Math.max(maxY, s.pos.y); return emptyInput(); });
  assert.ok(maxY > 1.2, `climbed to ${maxY}`);
  assert.ok(s.vel.x < 0, 'rolling back down');
  assert.ok(s.bail <= 0);
});

test('vert air on the mega quarter returns onto the ramp', () => {
  const s = createSkater(w, { x: 146, z: -40, yaw: Math.PI / 2, speed: 15 });
  const evs = run(s, 5);
  assert.ok(evs.some((e) => e.type === 'launch'), 'launched off the lip');
  const land = evs.find((e) => e.type === 'land');
  assert.ok(land, 'came back down');
  assert.ok(s.pos.x < 166, 'did not end on the deck');
});

test('hitting a wall stops forward motion instead of passing through', () => {
  const s = createSkater(w, { x: 2, z: -12, yaw: Math.PI / 2, speed: 0 });
  // drive into the platform's back wall from the stairs side: start east of it, head west
  placeSkater(w, s, { x: 24, z: -12.5, yaw: -Math.PI / 2, speed: 5 });
  run(s, 1);
  assert.ok(s.pos.x > 21.7, `x ${s.pos.x}`);
});

test('dropping down the roll-in reaches big speed', () => {
  const s = createSkater(w, { x: 63, z: -40, yaw: Math.PI / 2, speed: 3 });
  let vmax = 0;
  run(s, 4, () => { vmax = Math.max(vmax, Math.hypot(s.vel.x, s.vel.y, s.vel.z)); return emptyInput(); });
  assert.ok(vmax > 15, `vmax ${vmax}`);
});

test('ollie onto the flat bar starts a grind', () => {
  const s = createSkater(w, { x: 4, z: 9.5, yaw: Math.PI / 2, speed: 6 });
  s.pos.z = 9.5;
  const evs = run(s, 2.5, (t) => ({ ...emptyInput(), ollie: t < 0.25 }));
  const g = evs.find((e) => e.type === 'grindStart');
  assert.ok(g, 'grind started');
  assert.equal(g.name, '50-50 Grind');
  assert.ok(evs.some((e) => e.type === 'grindEnd'));
});
