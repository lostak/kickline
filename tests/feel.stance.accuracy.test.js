// Trick names follow stance and spin direction the way skaters call them: FS / BS spins, Fakie
// tricks, and the fakie backside 180 / 360 as the Half Cab / Full Cab. Fakie tricks score +10%.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreAir, spinSide, FAKIE_BONUS, STANCE_BONUS } from '../src/tricks.js';
import { trickMatches } from '../src/daily.js';
import { createWorld } from '../src/world.js';
import { createSkater, step, emptyInput } from '../src/physics.js';

const air = (o) => ({ t: 0.7, spin: 0, flips: [], grabs: [], popped: true, vert: false, fakie: false, ...o });
const PI = Math.PI;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b} (±${tol})`);

test('spin side: chest leads = frontside; riding fakie the sides swap', () => {
  assert.equal(spinSide(PI), 'FS'); assert.equal(spinSide(-PI), 'BS');
  assert.equal(spinSide(PI, true), 'BS'); assert.equal(spinSide(-PI, true), 'FS');
});

test('names: FS/BS spins, Fakie flips, Half Cab and Full Cab', () => {
  const N = (o) => scoreAir(air(o), 1).name;
  assert.equal(N({ spin: PI }), 'FS 180');
  assert.equal(N({ spin: -2 * PI, flips: ['Kickflip'] }), 'BS 360 Kickflip');
  assert.equal(N({ fakie: true }), 'Fakie Ollie');
  assert.equal(N({ fakie: true, flips: ['Kickflip'] }), 'Fakie Kickflip');
  assert.equal(N({ fakie: true, spin: PI }), 'Half Cab');                       // fakie backside 180
  assert.equal(N({ fakie: true, spin: PI, flips: ['Kickflip'] }), 'Half Cab Kickflip');
  assert.equal(N({ fakie: true, spin: 2 * PI }), 'Full Cab');
  assert.equal(N({ fakie: true, spin: -PI }), 'Fakie FS 180');
  assert.equal(N({ fakie: true, spin: 3 * PI }), 'Fakie BS 540');
  assert.equal(N({ fakie: true, grabs: [{ name: 'Indy', pts: 250, t: 0.4 }] }), 'Fakie Indy Grab');
  // vert airs keep their names; a roll-off drop is never "fakie"
  assert.equal(N({ vert: true, popped: false, fakie: true, spin: PI }), 'Air 180');
  assert.equal(N({ popped: false, fakie: true, t: 0.7 }), 'Drop');
});

test('fakie tricks score exactly 10% more; a plain fakie ollie is still 100', () => {
  const reg = scoreAir(air({ flips: ['Kickflip'] }), 1).points, fk = scoreAir(air({ fakie: true, flips: ['Kickflip'] }), 1).points;
  assert.equal(fk, Math.round(reg * FAKIE_BONUS));
  assert.equal(scoreAir(air({ fakie: true }), 1).points, scoreAir(air({}), 1).points);
});

test('physics: rolling tail-first and popping marks the air fakie; rolling forward does not', () => {
  const w = createWorld(), DT = 1 / 120;
  for (const [vz, fakie] of [[4, false], [-4, true]]) {
    const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 0 });
    s.vel = { x: 0, y: 0, z: vz };
    let land = null;
    for (let i = 0; i < 10; i++) step(w, s, emptyInput(), DT);
    for (let i = 0; i < 40; i++) step(w, s, { ...emptyInput(), ollie: true }, DT);
    for (let i = 0; i < 200 && !land; i++) land = step(w, s, emptyInput(), DT).find((e) => e.type === 'land');
    assert.equal(land.air.fakie, fakie);
    assert.equal(scoreAir(land.air, land.height).name, fakie ? 'Fakie Ollie' : 'Ollie');
  }
});

test('goals: a Half Cab counts as a 180 and a Full Cab as a 360; names with FS/BS still match', () => {
  const hc = scoreAir(air({ fakie: true, spin: PI }), 1), fc = scoreAir(air({ fakie: true, spin: 2 * PI }), 1);
  assert.ok(trickMatches(hc.name, '180', hc.spin));
  assert.ok(trickMatches(fc.name, '360', fc.spin));
  assert.ok(!trickMatches(fc.name, '180', fc.spin));
  assert.ok(trickMatches('FS 180 Kickflip', '180', 180) && trickMatches('BS 360 Kickflip', 'Kickflip', 360));
  assert.ok(trickMatches('Half Cab Kickflip', '180 Kickflip', 180), 'a half cab flip is a 180 kickflip');
  assert.ok(!trickMatches('Half Cab Heelflip', '180 Kickflip', 180));
  assert.ok(!trickMatches('Full Cab Kickflip', '180 Kickflip', 360));
});

test('nollie and switch: names and bonuses', () => {
  const N = (o) => scoreAir(air(o), 1);
  assert.equal(N({ nollie: true }).name, 'Nollie');
  assert.equal(N({ nollie: true, flips: ['Kickflip'] }).name, 'Nollie Kickflip');
  assert.equal(N({ nollie: true, spin: PI, flips: ['Heelflip'] }).name, 'Nollie FS 180 Heelflip');
  assert.equal(N({ nollie: true, fakie: true }).name, 'Switch Ollie');
  assert.equal(N({ nollie: true, fakie: true, spin: PI }).name, 'Switch BS 180', 'no Half Cab off the nose');
  const base = N({ flips: ['Kickflip'] }).points;
  assert.equal(N({ nollie: true, flips: ['Kickflip'] }).points, Math.round(base * STANCE_BONUS.Nollie));
  assert.equal(N({ nollie: true, fakie: true, flips: ['Kickflip'] }).points, Math.round(base * STANCE_BONUS.Switch));
  assert.equal(N({ nollie: true }).points, 100, 'a plain nollie is an ollie on points');
});

test('physics: S held through the pop is a nollie, and holding S while loading does not brake', () => {
  const w = createWorld(), DT = 1 / 120;
  const run = (brake) => {
    const s = createSkater(w, { x: 0, z: 60, yaw: 0, speed: 0 });
    s.vel = { x: 0, y: 0, z: 5 };
    for (let i = 0; i < 40; i++) step(w, s, { ...emptyInput(), ollie: true, brake }, DT);
    const sp = s.vel.z;
    let land = null;
    step(w, s, { ...emptyInput(), brake }, DT);
    for (let i = 0; i < 200 && !land; i++) land = step(w, s, emptyInput(), DT).find((e) => e.type === 'land');
    return { sp, land };
  };
  const a = run(false), b = run(true);
  assert.equal(a.land.air.nollie, false); assert.equal(b.land.air.nollie, true);
  near(b.sp, a.sp, 1e-9, 'same speed into the pop');
  assert.equal(scoreAir(b.land.air, b.land.height).name, 'Nollie');
});
