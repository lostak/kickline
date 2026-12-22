// Physics accuracy: fixed 1/120 s steps checked against hand-worked numbers (gravity 12.5 m/s², pop
// 4.4 + 1.9·charge m/s, rolling drag 0.22 + 0.004·v² m/s²) and determinism (same inputs → same state).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../src/world.js';
import { createSkater, step, emptyInput, G } from '../src/physics.js';

const w = createWorld();
const DT = 1 / 120;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b} (±${tol})`);

function run(s, n, inpFn) {
  const evs = [];
  for (let i = 0; i < n; i++) evs.push(...step(w, s, inpFn ? inpFn(i) : emptyInput(), DT));
  return evs;
}

test('gravity constant', () => assert.equal(G, 12.5));

test('free fall from 5 m lands after 107 steps with impact G·t', () => {
  // semi-implicit Euler: y_k = 5 − G·dt²·k(k+1)/2 ≤ 0 first at k(k+1) ≥ 11520 → k = 107 (107·108 = 11556)
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 0 });
  s.grounded = false; s.pos.y = 5;
  s.air = { t: 0, spin: 0, startY: 5, maxY: 5, popped: false, flips: [], grabs: [], vert: false };
  let n = 0, land = null;
  while (!land && n < 400) { land = step(w, s, emptyInput(), DT).find((e) => e.type === 'land'); n++; }
  assert.equal(n, 107);
  near(land.impact, G * 107 * DT, 1e-9, 'impact speed');
  near(land.air.t, 107 * DT, 1e-9, 'air time');
  assert.ok(s.grounded);
  assert.equal(s.pos.y, 0);
});

test('a full-charge ollie from standstill: 6.3 m/s pop, apex 1.5815 m, 121 steps of air', () => {
  // pop = 4.4 + 1.9 = 6.3 m/s straight up (flat ground). Lifted 0.02 m at takeoff, then after k steps
  // y = 0.02 + k·6.3·dt − G·dt²·k(k+1)/2; apex at k = 60 → 0.02 + 3.15 − 1.5885417 = 1.5814583 m.
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 0 });
  const evs = run(s, 300, (i) => ({ ...emptyInput(), ollie: i < 60 }));
  assert.deepEqual(evs.map((e) => e.type), ['pop', 'land']);
  const land = evs[1];
  near(land.height, 1.5814583333, 1e-6, 'apex');
  near(land.air.t, 121 * DT, 1e-9, 'air time');      // up and back down: 2·6.3/12.5 ≈ 1.008 s
  near(land.impact, 6.3041667, 1e-6, 'lands at about the pop speed');
  assert.equal(land.perfect, true);
  assert.equal(land.sloppy, false);
  // straight up: no drift
  near(s.pos.x, 0, 1e-12); near(s.pos.z, 60, 1e-12);
});

test('a half-charge ollie pops 5.35 m/s and goes ~1.14 m', () => {
  // ollie held 27 steps → charge 27·dt/0.45 = 0.5 → pop = 4.4 + 0.95 = 5.35 m/s; apex ≈ 5.35²/(2·12.5) − v·dt/2
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 0 });
  const land = run(s, 300, (i) => ({ ...emptyInput(), ollie: i < 27 })).find((e) => e.type === 'land');
  near(land.height, 5.35 ** 2 / 25 - 5.35 * DT / 2 + 0.02, 0.01, 'apex');
});

test('coasting on flat ground matches the closed-form drag solution', () => {
  // dv/dt = −(a + b·v²), a = 0.22, b = 0.004  →  v(t) = √(a/b)·tan(atan(v0·√(b/a)) − √(ab)·t)
  const a = 0.22, b = 0.004, v0 = 5;
  const exact = (t) => Math.sqrt(a / b) * Math.tan(Math.atan(v0 * Math.sqrt(b / a)) - Math.sqrt(a * b) * t);
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: v0 });
  run(s, 120);
  near(Math.hypot(s.vel.x, s.vel.z), exact(1), 0.01, 'speed after 1 s');
  near(s.pos.z - 60, 4.84, 0.02, 'distance after 1 s');
  run(s, 240);
  near(Math.hypot(s.vel.x, s.vel.z), exact(3), 0.01, 'speed after 3 s');
  near(s.pos.x, 0, 1e-9, 'rolls dead straight');
});

test('pushing from standstill: strokes of 0.62 s, 45% of each at 15.4 m/s², capped near 8.5 m/s', () => {
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 0 });
  const evs = run(s, 75, () => ({ ...emptyInput(), push: true }));     // first stroke + a bit (0.625 s)
  assert.equal(evs.filter((e) => e.type === 'push').length, 2, 'second stroke starts at 0.62 s');
  // first stroke: 0.279 s of 15.4 m/s² ≈ 4.30 m/s, minus a little drag
  near(Math.hypot(s.vel.x, s.vel.z), 4.17, 0.08, 'speed after one stroke');
  run(s, 405, () => ({ ...emptyInput(), push: true }));                  // 4 s in all
  const v = Math.hypot(s.vel.x, s.vel.z);
  assert.ok(v >= 8.0 && v <= 9.2, `top pushing speed ${v}`);
});

test('steering turns at 2.4 rad/s on flat ground', () => {
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 3 });
  run(s, 60, () => ({ ...emptyInput(), steer: 0.5 }));
  near(s.yaw, -0.5 * 2.4 * 0.5, 1e-9, 'yaw after 0.5 s at half steer');
});

test('a 360 in the air: 6.6 rad/s of spin while A/D is held', () => {
  const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 0 });
  // pop, then hold steer for exactly 2π / 6.6 s (114 steps ≈ 0.952 s)
  const n = Math.round((2 * Math.PI / 6.6) / DT);
  const land = run(s, 300, (i) => ({ ...emptyInput(), ollie: i < 60, steer: i > 60 && i <= 60 + n ? 1 : 0 })).find((e) => e.type === 'land');
  near(Math.abs(land.air.spin), n * DT * 6.6, 1e-9, 'spin');
  assert.equal(Math.round(Math.abs(land.air.spin) * 180 / Math.PI / 180) * 180, 360);
});

test('determinism: the same inputs give bit-identical state and events', () => {
  const script = (i) => ({ ...emptyInput(), push: i < 200, ollie: i > 240 && i < 290, steer: i > 300 && i < 340 ? 1 : 0, press: i === 300 ? 'flip' : null });
  const go = () => { const s = createSkater(w, { x: 0, z: 60, yaw: 0 }); const evs = run(s, 600, script); return JSON.stringify({ s, evs }); };
  assert.equal(go(), go());
});

test('golden run: pushing, a kickflip and a landing end in a pinned state', () => {
  // Pinned from the current tuning. If you retune physics on purpose, update these numbers in the same PR.
  const s = createSkater(w, { x: 0, z: 60, yaw: 0 });
  const evs = run(s, 480, (i) => ({ ...emptyInput(), push: i < 150, ollie: i >= 160 && i < 214, press: i === 220 ? 'flip' : null }));
  const types = evs.filter((e) => e.type !== 'push').map((e) => e.type);
  assert.deepEqual(types, ['pop', 'flip', 'land']);
  const land = evs.find((e) => e.type === 'land');
  assert.deepEqual(land.air.flips, ['Kickflip']);
  near(s.pos.z, GOLDEN.z, 1e-6, 'z');
  near(s.pos.x, 0, 1e-9, 'x');
  near(Math.hypot(s.vel.x, s.vel.z), GOLDEN.v, 1e-6, 'speed');
  near(land.height, GOLDEN.h, 1e-6, 'height');
});
const GOLDEN = { z: 89.32862757432603, v: 7.813047416203111, h: 1.58145833333333 };

// A rider nobody touches slows down for ever; past about 78 s the leftover speed was so small that
// dividing by it gave Infinity, the position became NaN and the rider vanished.
test('a rider left standing for five minutes is still there, on the ground and still', () => {
  const city = createWorld();
  for (const id of ['mini-ramp', 'harbor-plaza', 'moon-bowl']) {
    const s = createSkater(city, city.spots.find((q) => q.id === id).start);
    for (let i = 0; i < 300 * 120; i++) {
      step(city, s, emptyInput(), 1 / 120);
      assert.ok(Number.isFinite(s.pos.x + s.pos.y + s.pos.z + s.vel.x + s.vel.y + s.vel.z + s.yaw), `${id}: lost the rider after ${(i / 120).toFixed(1)} s`);
    }
    assert.ok(Math.hypot(s.vel.x, s.vel.y, s.vel.z) < 0.5, `${id}: standing still, ${Math.hypot(s.vel.x, s.vel.y, s.vel.z)} m/s`);
    assert.ok(Math.abs(s.pos.y - city.height(s.pos.x, s.pos.z)) < 0.3, `${id}: on the ground`);
  }
});
