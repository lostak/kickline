// Wallrides: ollie into a wall at a shallow angle and roll along it; wallie off with Space.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { createSkater, step, emptyInput, G, WALL_GRAV, WALL_MAX_T, WALL_GAP, wallRunsAhead } from '../src/physics.js';
import { scoreHold, WALLRIDE, moveBook } from '../src/tricks.js';
import { buildSkater, wallUp } from '../src/render.js';

const DT = 1 / 120;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b} (±${tol})`);
// a 4 m wall whose face is the plane x = 5 (wall at x > 5), flat ground elsewhere; a 0.5 m ledge at x < −5
const H = (x) => (x > 5 ? 4 : x < -5 ? 0.5 : 0);
const world = { size: 1000, round: false, rails: [], height: (x) => H(x), normal: (x) => { const e = 0.03, hx = H(x + e) - H(x - e), l = Math.hypot(hx, 2 * e); return { x: -hx / l, y: 2 * e / l, z: 0 }; } };

// roll along +z drifting toward the wall at `vx`, ollie, then hold/press Space as `space(i)` says
function ride(vx, vz, space = () => false, n = 400) {
  const s = createSkater(world, { x: 3.6, z: 0, yaw: Math.atan2(vx, vz), speed: 0 });
  s.vel = { x: vx, y: 0, z: vz };
  const evs = [];
  for (let i = 0; i < 30; i++) evs.push(...step(world, s, { ...emptyInput(), ollie: true }, DT));
  for (let i = 0; i < n; i++) evs.push(...step(world, s, { ...emptyInput(), ollie: space(i, s) }, DT).map((e) => ({ ...e, i, y: s.pos.y, x: s.pos.x })));
  return { s, evs };
}

test('a glancing ollie into a wall at 6 m/s sticks: wallride along the face, never into it', () => {
  const { s, evs } = ride(2, 6);
  const st = evs.find((e) => e.type === 'wallStart'), en = evs.find((e) => e.type === 'wallEnd');
  assert.ok(st && en, 'started and ended');
  assert.ok(en.time > 0.4 && en.time <= WALL_MAX_T + 1e-9, `rode ${en.time.toFixed(2)} s`);
  assert.ok(evs.every((e) => e.x === undefined || e.x <= 5), 'never inside the wall');
  assert.equal(st.air.popped, true, 'the ollie into it is scored too');
  // after the wall: back in the air, and it lands
  assert.ok(evs.findIndex((e) => e.type === 'land') > evs.indexOf(en));
  assert.ok(s.grounded);
  // standing on clear ground afterwards (it used to end wedged in the wall's foot, lying flat)
  assert.ok(world.normal(s.pos.x, s.pos.z).y > 0.99 && 5 - s.pos.x > 0.2, `x ${s.pos.x.toFixed(2)}`);
});

test('on the wall you feel 45% of gravity: vertical speed drops G·0.45 per second', () => {
  const s = createSkater(world, { x: 3.6, z: 0, yaw: Math.atan2(2, 6), speed: 0 });
  s.vel = { x: 2, y: 0, z: 6 };
  for (let i = 0; i < 30; i++) step(world, s, { ...emptyInput(), ollie: true }, DT);
  let k = 0; while (!s.wallride && k++ < 200) step(world, s, emptyInput(), DT);
  assert.ok(s.wallride);
  const vy0 = s.vel.y;
  for (let i = 0; i < 12; i++) step(world, s, emptyInput(), DT);
  if (s.wallride) near(s.vel.y, vy0 - G * WALL_GRAV * 12 * DT, 1e-9);
  assert.ok(s.wallride, 'still on after 0.1 s');
  near(s.pos.x, 5 - WALL_GAP, 0.06, 'riding just off the face');
});

test('steep (head-on) or slow hits bounce off, and a low ledge is landed on, not wallridden', () => {
  assert.ok(!ride(6, 2).evs.some((e) => e.type === 'wallStart'), 'head-on');
  assert.ok(!ride(1, 2).evs.some((e) => e.type === 'wallStart'), 'too slow');
  const s = createSkater(world, { x: -3.6, z: 0, yaw: Math.atan2(-2, 6), speed: 0 });
  s.vel = { x: -2, y: 0, z: 6 };
  const evs = [];
  for (let i = 0; i < 30; i++) evs.push(...step(world, s, { ...emptyInput(), ollie: true }, DT));
  for (let i = 0; i < 300; i++) evs.push(...step(world, s, emptyInput(), DT));
  assert.ok(!evs.some((e) => e.type === 'wallStart'), 'a 0.5 m ledge is not a wall');
});

test('wallie: press and release Space on the wall to pop off it, away from the wall and up, landing clean', () => {
  let pressed = 0;
  const { s, evs } = ride(2, 6, (i, sk) => { if (sk.wallride && sk.wallride.t > 0.2 && pressed < 20) { pressed++; return true; } return false; });
  const en = evs.find((e) => e.type === 'wallEnd'), pop = evs.filter((e) => e.type === 'pop').pop();
  assert.ok(en && pop && pop.i === en.i, 'popped off the wall');
  const land = evs.find((e) => e.type === 'land' && e.i > en.i);
  assert.ok(land && !land.sloppy, 'clean landing after the wallie');
  assert.ok(land.air.popped && land.height > 0.4, `wallie height ${land.height.toFixed(2)} m`);
  assert.ok(s.pos.x < 4.5, 'pushed away from the wall');
});

test('scoring and the move book', () => {
  assert.deepEqual(scoreHold(WALLRIDE.name, 0.8, WALLRIDE.pts), { name: 'Wallride', points: 400 + 320, time: 0.8 });
  assert.ok(moveBook().some((r) => r.name === 'Wallride'));
});

test('on the model: the board stands up against the wall, wheels toward it', () => {
  const sk = buildSkater();
  const s = createSkater(world, { x: 4.9, z: 0, yaw: 0, speed: 0 });
  s.grounded = false; s.pos.y = 1.5; s.vel = { x: 0, y: 0, z: 6 };
  s.wallride = { w: { x: -1, y: 0, z: 0 }, t: 0.3 };
  for (let i = 0; i < 30; i++) sk.update(s, 1 / 60, world);
  sk.root.updateMatrixWorld(true);
  const up = new THREE.Vector3(0, 1, 0).transformDirection(sk.parts.board.matrixWorld);
  const want = wallUp(s.wallride.w);
  near(up.x, want.x, 0.02, 'deck faces away from the wall'); near(up.y, want.y, 0.02);
  assert.ok(up.x < -0.9, 'nearly vertical, grip side out');
  // ...but the rider stays much more upright than the board (not lying flat off the wall)
  const bodyUp = new THREE.Vector3(0, 1, 0).transformDirection(sk.parts.body.matrixWorld);
  assert.ok(bodyUp.y > 0.65, `body up·sky ${bodyUp.y.toFixed(2)} (board ${up.y.toFixed(2)})`);
  assert.ok(bodyUp.x < -0.4, 'leaning out from the wall');
});

test('a 28 cm street pole is a bounce, not a wallride; a parked car (4.4 m) can be ridden', () => {
  // a pole: 0.28 m square, 6 m tall, its face at x = 5 (z −0.14..0.14); a car: 1.8 × 4.4 m, 1.5 m tall
  const pole = (x, z) => (x > 5 && x < 5.28 && Math.abs(z - 1.78) < 0.14 ? 6 : 0);
  const car = (x, z) => (x > 5 && x < 6.8 && z > 0.5 && z < 4.9 ? 1.5 : 0);
  for (const [H2, want] of [[pole, false], [car, true]]) {
    const wd = { size: 1000, round: false, rails: [], height: H2, normal: () => ({ x: 0, y: 1, z: 0 }) };
    const s = createSkater(wd, { x: 4.4, z: 0, yaw: Math.atan2(2, 6), speed: 0 });
    s.vel = { x: 2, y: 0, z: 6 };
    const evs = [];
    for (let i = 0; i < 30; i++) evs.push(...step(wd, s, { ...emptyInput(), ollie: true }, DT));
    for (let i = 0; i < 300; i++) evs.push(...step(wd, s, emptyInput(), DT));
    assert.equal(evs.some((e) => e.type === 'wallStart'), want, want ? 'car side rides' : 'pole bounces');
  }
});

test('the wall-length gate on its own: a pole face fails, a car side and a building pass', () => {
  const pole = { height: (x, z) => (x > 5 && x < 5.28 && Math.abs(z) < 0.14 ? 6 : 0) };
  const car = { height: (x, z) => (x > 5 && x < 6.8 && z > -0.5 && z < 4 ? 1.5 : 0) };
  const wall = { height: (x) => (x > 5 ? 4 : 0) };
  const p = { x: 4.75, y: 0.3, z: 0 }, w = { x: -1, y: 0, z: 0 }, along = { x: 0, y: 0, z: 6 };
  assert.equal(wallRunsAhead(pole, p, w, along), false);
  assert.equal(wallRunsAhead(car, p, w, along), true);
  assert.equal(wallRunsAhead(wall, p, w, along), true);
  assert.equal(wallRunsAhead(car, { ...p, y: 1 }, w, along), false, 'too high up the car side: it does not rise 0.7 m above you');
  assert.equal(wallRunsAhead(car, { ...p, z: 3.5 }, w, along), false, 'at the end of the car: no run left');
});
