// Accuracy tests for trick scoring: every expected number below is worked out by hand from the rules
// in src/tricks.js (point tables, spin curve 300·(deg/180)^1.6, air-time and height bonuses, landing
// multipliers, combo base × count with halving repeats). If a rule changes on purpose, rework the numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spinDegrees, spinPoints, flipPoints, flipName, scoreAir, scoreGrind, scoreHold, ComboTracker, COMBO_WINDOW, fmt, LANDING, moveBook } from '../src/tricks.js';

const air = (o) => ({ t: 0.5, spin: 0, flips: [], grabs: [], popped: true, vert: false, ...o });
const DEG = Math.PI / 180;

test('spin rounding: a spin counts once it is within 40° of the next 180', () => {
  assert.equal(spinDegrees(139 * DEG), 0);
  assert.equal(spinDegrees(141 * DEG), 180);
  assert.equal(spinDegrees(319 * DEG), 180);
  assert.equal(spinDegrees(321 * DEG), 360);
  assert.equal(spinDegrees(-499 * DEG), 360, 'left and right spins count the same');
  assert.equal(spinDegrees(-500 * DEG), 540);
});

test('spin points follow 300 × (deg/180)^1.6, rounded', () => {
  // 2^1.6 = 3.0314 → 909.4; 3^1.6 = 5.7995 → 1739.9; 4^1.6 = 9.1896 → 2756.9; 5^1.6 = 13.1326 → 3939.8
  assert.deepEqual([0, 180, 360, 540, 720, 900].map(spinPoints), [0, 300, 909, 1740, 2757, 3940]);
  assert.equal(spinPoints(-180), 0);
});

test('flip points: table values, unknown flips 400, repeats +60% each', () => {
  assert.equal(flipPoints([]), 0);
  assert.equal(flipPoints(['Kickflip']), 500);
  assert.equal(flipPoints(['Laser Flip']), 1250);
  assert.equal(flipPoints(['Nightmare Flip']), 1400);
  assert.equal(flipPoints(['Mystery Flip']), 400);
  assert.equal(flipPoints(['Kickflip', 'Heelflip']), 1000);
  assert.equal(flipPoints(['Kickflip', 'Kickflip']), 500 + 800);
  assert.equal(flipPoints(['Kickflip', 'Kickflip', 'Kickflip']), 500 + 800 + 1100);
  // the streak resets when the flip changes
  assert.equal(flipPoints(['Kickflip', 'Kickflip', 'Heelflip', 'Kickflip']), 500 + 800 + 500 + 500);
  assert.equal(flipPoints(['Hardflip', 'Hardflip']), 900 + 1440);
});

test('flip names: quad and beyond', () => {
  assert.equal(flipName(['Heelflip', 'Heelflip', 'Heelflip', 'Heelflip']), 'Quad Heelflip');
  assert.equal(flipName(Array(5).fill('Kickflip')), '5x Kickflip');
  assert.equal(flipName(['Kickflip', 'Kickflip', 'Heelflip']), 'Double Kickflip + Heelflip');
  assert.equal(flipName([]), '');
});

test('scoreAir: exact points for a 360 kickflip', () => {
  // 500 (kickflip) + 909 (360) + (1.0 − 0.6)·200 air time = 1489; height 1 m adds nothing
  const a = air({ t: 1.0, spin: 2 * Math.PI, flips: ['Kickflip'] });
  assert.deepEqual(scoreAir(a, 1), { name: 'FS 360 Kickflip', points: 1489, spin: 360, flips: ['Kickflip'], height: 1, landing: '' });
  assert.equal(scoreAir(a, 1, 'perfect').points, 1712);   // 1489 × 1.15 = 1712.35
  assert.equal(scoreAir(a, 1, 'sloppy').points, 1266);    // 1489 × 0.85 = 1265.65
  assert.equal(scoreAir(a, 1, 'bogus').landing, '');
  assert.deepEqual(LANDING, { perfect: 1.15, sloppy: 0.85 });
});

test('scoreAir: grabs, height bonus and names', () => {
  // Indy 250 + 0.5 s held × 500 = 500; air time 0.9 s → +60; 3.5 m high → (3.5 − 2)·120 = +180
  const r = scoreAir(air({ t: 0.9, grabs: [{ name: 'Indy', pts: 250, t: 0.5 }] }), 3.5);
  assert.equal(r.name, 'Indy Grab');
  assert.equal(r.points, 740);
  // a grab touched for under 0.12 s does not count at all
  const tap = scoreAir(air({ grabs: [{ name: 'Indy', pts: 250, t: 0.1 }] }), 0.5);
  assert.equal(tap.name, 'Ollie');
  assert.equal(tap.points, 100);
  // vert: Air 540 Melon (no flips) is named "540 Melon", while a plain vert spin is "Air 540"
  assert.equal(scoreAir(air({ vert: true, popped: false, spin: 3 * Math.PI }), 2).name, 'Air 540');
  assert.equal(scoreAir(air({ vert: true, popped: false, spin: 3 * Math.PI, grabs: [{ name: 'Melon', pts: 250, t: 0.3 }] }), 2).name, 'Air 540 Melon');
  assert.equal(scoreAir(air({ vert: true, popped: false }), 2).name, 'Air');
  // two grabs in one air
  const two = scoreAir(air({ grabs: [{ name: 'Indy', pts: 250, t: 0.2 }, { name: 'Method', pts: 350, t: 0.3 }] }), 1);
  assert.equal(two.name, 'Indy + Method Grab');
  assert.equal(two.points, 250 + 100 + 350 + 150);
});

test('scoreAir: plain ollies and drops have a floor, and bigger airs never score less (regression)', () => {
  assert.equal(scoreAir(air({ t: 0.5 }), 0.5).points, 100);
  // a full-charge ollie is in the air about 1.0 s: its air-time bonus (80) must not replace the 100 base
  assert.equal(scoreAir(air({ t: 1.0 }), 1.58).points, 100);
  assert.equal(scoreAir(air({ t: 1.2 }), 1.58).points, 120);
  let prev = 0;
  for (let t = 0.3; t < 2; t += 0.05) {
    const p = scoreAir(air({ t }), 1).points;
    assert.ok(p >= prev, `ollie of ${t.toFixed(2)} s scored ${p} < ${prev}`);
    prev = p;
  }
  // drops (rolled off, no pop): under 0.5 s is not a trick; otherwise at least 60
  assert.equal(scoreAir(air({ popped: false, t: 0.4 }), 0.5), null);
  assert.deepEqual([0.5, 0.7, 0.9, 1.0].map((t) => scoreAir(air({ popped: false, t }), 1).points), [60, 60, 60, 80]);
  assert.equal(scoreAir(air({ popped: false, t: 0.7 }), 1).name, 'Drop');
  // landing quality never touches a plain ollie
  assert.equal(scoreAir(air({ t: 1.0 }), 1, 'sloppy').points, 100);
});

test('grind, manual and lip scoring', () => {
  assert.deepEqual(scoreGrind('50-50 Grind', 1.5), { name: '50-50 Grind', points: 1175, time: 1.5 });   // 250·0.8 + 1.5·650
  assert.equal(scoreGrind('Smith Grind', 0.8, 450).points, 360 + 520);
  assert.equal(scoreGrind('Darkslide', 0, 900).points, 720);
  assert.deepEqual(scoreHold('Manual', 2, 200), { name: 'Manual', points: 1000, time: 2 });            // 200 + 2·400
  assert.equal(scoreHold('Blunt to Fakie', 0.75, 600).points, 900);
});

test('combo: base × number of tricks, repeats halve, banks after 1.6 s rolling', () => {
  const c = new ComboTracker();
  c.add({ name: '360 Kickflip', points: 1489 });
  c.add({ name: '50-50 Grind', points: 1175 });
  c.add({ name: 'Manual', points: 1000 });
  assert.equal(c.base, 3664);
  assert.equal(c.mult, 3);
  assert.equal(c.value, 10992);
  assert.equal(c.label, '360 Kickflip + 50-50 Grind + Manual');
  // manual "hold" pauses the bank clock
  c.hold = true;
  assert.equal(c.tick(5, true), null);
  c.hold = false;
  assert.equal(c.tick(1.0, true), null);
  assert.equal(c.tick(0.5, false), null, 'leaving the ground resets the clock');
  assert.equal(c.tick(1.0, true), null);
  const res = c.tick(COMBO_WINDOW - 1.0, true);
  assert.deepEqual(res, { label: '360 Kickflip + 50-50 Grind + Manual', base: 3664, mult: 3, value: 10992, count: 3, names: ['360 Kickflip', '50-50 Grind', 'Manual'] });
  assert.equal(c.score, 10992);
  // repeats: 500, 250, 125, 62.5 → 63
  const d = new ComboTracker();
  const pts = [0, 1, 2, 3].map(() => d.add({ name: 'Kickflip', points: 500 }).points);
  assert.deepEqual(pts, [500, 250, 125, 63]);
  assert.equal(d.value, 938 * 4);
  assert.equal(d.add(null), null);
});

test('combo: best combo, a 5-line feed, and bails lose only the open combo', () => {
  const c = new ComboTracker();
  for (const v of [100, 900, 300, 50, 70, 80]) { c.add({ name: 'T' + v, points: v }); c.bank(); }
  assert.equal(c.score, 1500);
  assert.equal(c.bestCombo.value, 900);
  assert.equal(c.feed.length, 5);
  assert.deepEqual(c.feed.map((f) => f.value), [80, 70, 50, 300, 900]);
  c.add({ name: 'Kickflip', points: 500 }); c.add({ name: 'Heelflip', points: 500 });
  assert.deepEqual(c.bail(), { label: 'Kickflip + Heelflip', value: 2000 });
  assert.equal(c.score, 1500);
  assert.equal(c.bail(), null);
  assert.equal(c.bank(), null);
  c.reset();
  assert.equal(c.score, 0);
  assert.equal(c.bestCombo, null);
});

test('number formatting', () => {
  assert.equal(fmt(0), '0'); for (const n of [7, 999, 1000, 12345, 999999, 1000000, 1234567890, -4500, 1499.6, -0.2]) assert.equal(fmt(n), (Math.round(n) || 0).toLocaleString('en-US'), 'as the browser writes it');
  assert.equal(fmt(1234567.6), '1,234,568');
  assert.equal(fmt(999.4), '999');
});

test('move book: each listed trick keeps its points (pins the table)', () => {
  const pts = Object.fromEntries(moveBook().filter((r) => r.pts > 0).map((r) => [r.name, r.pts]));
  assert.deepEqual({ k: pts.Kickflip, h: pts.Hardflip, l: pts['Laser Flip'], c: pts['Christ Air'], d: pts.Darkslide, b: pts['Blunt to Fakie'], s: pts['Slide Save'], spins: pts['180, 360, 540, 720…'] },
    { k: 500, h: 900, l: 1250, c: 900, d: 900, b: 600, s: 100, spins: 909 });
});
