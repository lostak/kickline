// Skate feel, input side: keyboard steering leans in instead of snapping, ollies still pop a beat
// after rolling off a lip (coyote pop), and a flip key pressed before the pop is not lost (flip
// buffer, also for flipping out of a grind). Numbers are hand-worked from the constants.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rampSteer, STEER_RISE, STEER_FALL } from '../src/feel.js';
import { createSkater, step, emptyInput, G, COYOTE, FLIP_BUFFER } from '../src/physics.js';

const DT = 1 / 120;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b} (±${tol})`);
const flatN = () => ({ x: 0, y: 1, z: 0 });
// a 1 m high flat deck that ends at z = 10, flat ground beyond
const ledge = { size: 1000, round: false, rails: [], height: (x, z) => (z < 10 ? 1 : 0), normal: flatN };
const flat = { size: 1000, round: false, rails: [], height: () => 0, normal: flatN };

function run(w, s, n, inpFn) {
  const evs = [];
  for (let i = 0; i < n; i++) evs.push(...step(w, s, inpFn ? inpFn(i) : emptyInput(), DT).map((e) => ({ ...e, i })));
  return evs;
}

// ---------- steering ramp ----------
test('keys reach full lock in 7 frames at 60 fps and centre again in 4', () => {
  assert.equal(STEER_RISE, 9); assert.equal(STEER_FALL, 18);
  let v = 0; const seen = [];
  for (let i = 0; i < 8; i++) { v = rampSteer(v, 1, 1 / 60); seen.push(+v.toFixed(4)); }
  assert.deepEqual(seen, [0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1, 1]);
  const back = [];
  for (let i = 0; i < 5; i++) { v = rampSteer(v, 0, 1 / 60); back.push(+v.toFixed(4)); }
  assert.deepEqual(back, [0.7, 0.4, 0.1, 0, 0]);
});

test('swapping sides lets go fast, then leans into the new side', () => {
  let v = 1; const seen = [];
  while (v > -1) { v = rampSteer(v, -1, 1 / 60); seen.push(+v.toFixed(4)); }
  // back through centre at 0.3/frame, then into the new turn at 0.15/frame: 10 frames ≈ 0.17 s
  assert.deepEqual(seen, [0.7, 0.4, 0.1, -0.2, -0.35, -0.5, -0.65, -0.8, -0.95, -1]);
});

test('in the air and on analog sticks steering goes straight through', () => {
  assert.equal(rampSteer(0, 1, 1 / 60, { air: true }), 1);
  assert.equal(rampSteer(0.2, -0.63, 1 / 60, { analog: true }), -0.63);
});

// ---------- coyote pop ----------
function offLedge(releaseAfterEdge) {
  const s = createSkater(ledge, { x: 0, z: 8.5, yaw: 0, speed: 5 });
  let edgeStep = null, released = false;
  const evs = run(ledge, s, 400, (i) => {
    if (edgeStep === null && !s.grounded) edgeStep = i;
    const hold = edgeStep === null || (i - edgeStep) * DT < releaseAfterEdge;
    if (!hold) released = true;
    return { ...emptyInput(), ollie: !released && hold };
  });
  return { s, evs, edgeStep };
}

test(`letting go of the ollie ${'0.05'} s after rolling off a ledge still pops`, () => {
  const { evs } = offLedge(0.05);
  const pop = evs.find((e) => e.type === 'pop');
  assert.ok(pop, 'popped');
  assert.ok(pop.late > 0 && pop.late <= COYOTE, `late ${pop.late}`);
  const land = evs.find((e) => e.type === 'land');
  assert.equal(land.air.popped, true);
  // held 0.3 s on the deck (charge 2/3 → 5.67 m/s), released 0.05 s late: still clears 0.6 m
  assert.ok(land.height > 0.6, `rises ${land.height} m above the deck`);
});

test('no pop once the coyote window has passed; the board just drops', () => {
  const { evs } = offLedge(COYOTE + 0.05);
  assert.equal(evs.filter((e) => e.type === 'pop').length, 0);
  const land = evs.find((e) => e.type === 'land');
  assert.equal(land.air.popped, false);
});

test('coyote pop speed is the ground pop minus what gravity already took', () => {
  const s = createSkater(ledge, { x: 0, z: 9.9, yaw: 0, speed: 5 });
  s.charge = 1;                               // fully loaded on the lip
  let vyBefore = null, popAt = null;
  for (let i = 0; i < 60 && popAt === null; i++) {
    const airNow = !s.grounded;
    vyBefore = s.vel.y;
    const evs = step(ledge, s, { ...emptyInput(), ollie: !(airNow && s.air.t >= 0.05) }, DT);
    if (evs.some((e) => e.type === 'pop')) popAt = s.vel.y;
  }
  assert.ok(popAt !== null, 'popped');
  // the pop step adds 6.3 m/s and that step's gravity: vy = vyBefore + 6.3 − G·dt
  near(popAt, vyBefore + 6.3 - G * DT, 1e-9, 'vy after the late pop');
});

// ---------- flip buffer ----------
test('a kickflip pressed while loading the ollie fires the moment you pop', () => {
  const s = createSkater(flat, { x: 0, z: 0, yaw: 0, speed: 5 });
  let flipAtPop = null;
  for (let i = 0; i < 300; i++) {
    const evs = step(flat, s, { ...emptyInput(), ollie: i < 40, press: i === 10 ? 'flip' : null }, DT);
    if (evs.some((e) => e.type === 'pop')) flipAtPop = s.flip && s.flip.spec.name;
    const land = evs.find((e) => e.type === 'land');
    if (land) { assert.ok(land.air.flips.includes('Kickflip'), land.air.flips.join()); break; }
  }
  assert.equal(flipAtPop, 'Kickflip');
});

test(`a flip tapped up to ${FLIP_BUFFER} s before a quick ollie still counts; earlier is dropped`, () => {
  const tryIt = (gapSteps) => {
    const s = createSkater(flat, { x: 0, z: 0, yaw: 0, speed: 5 });
    // flip on step 0, then Space held for 6 steps starting `gapSteps` later, released after
    const evs = run(flat, s, 300, (i) => ({ ...emptyInput(), press: i === 0 ? 'flip' : null, ollie: i >= gapSteps && i < gapSteps + 6 }));
    return evs.find((e) => e.type === 'land').air.flips;
  };
  // release lands on step gap+6; 0.15 s = 18 steps
  assert.deepEqual(tryIt(8), ['Kickflip']);     // pressed 14 steps (0.117 s) before the pop
  assert.deepEqual(tryIt(30), []);              // pressed 36 steps (0.3 s) before the pop
});

test('the buffer never carries over a landing to the next ollie', () => {
  const s = createSkater(flat, { x: 0, z: 0, yaw: 0, speed: 5 });
  // ollie with a buffered flip that we deliberately never use: press while loading, then roll on
  run(flat, s, 300, (i) => ({ ...emptyInput(), ollie: i < 30, press: i === 5 ? 'flip' : null }));
  const evs = run(flat, s, 300, (i) => ({ ...emptyInput(), ollie: i < 30 }));
  assert.deepEqual(evs.find((e) => e.type === 'land').air.flips, []);
});

test('flip out of a grind: press kickflip on the rail, pop off, land it back on the rail', () => {
  const railW = { ...flat, rails: [{ id: 1, kind: 'rail', pts: [[0, 0.5, 0], [0, 0.5, 30]] }] };
  const s = createSkater(railW, { x: 0, z: 1, yaw: 0, speed: 6 });
  s.grounded = false; s.pos.y = 0.7; s.vel = { x: 0, y: -0.5, z: 6 };
  s.air = { t: 0.3, spin: 0, startY: 0.7, maxY: 0.7, popped: true, flips: [], grabs: [], vert: false };
  let grinding = false, popped = false, land = null;
  for (let i = 0; i < 400 && !land; i++) {
    const g = !!s.grind;
    if (g) grinding = true;
    const inp = { ...emptyInput(), press: g && i === 30 ? 'flip' : null, ollie: g && i >= 40 && i < 42 };
    const evs = step(railW, s, inp, DT);
    if (evs.some((e) => e.type === 'pop')) { popped = true; assert.equal(s.flip && s.flip.spec.name, 'Kickflip'); }
    // (30 m of rail: since Dec 24 2026 the hop comes down back on it, tests/regrind.accuracy)
    land = (popped && evs.find((e) => e.type === 'grindStart' || e.type === 'land')) || null;
  }
  assert.ok(grinding && popped && land, 'grind, pop, land'); assert.equal(land.type, 'grindStart');
  assert.ok(land.air.flips.includes('Kickflip'));
});
