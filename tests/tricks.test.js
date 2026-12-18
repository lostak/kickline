import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spinDegrees, flipName, scoreAir, ComboTracker, COMBO_WINDOW, scoreGrind, moveBook, flipPoints } from '../src/tricks.js';

const air = (o) => ({ t: 0.7, spin: 0, flips: [], grabs: [], popped: true, vert: false, ...o });
const indy = (t) => [{ name: 'Indy', pts: 250, t }];

test('spin rounding', () => {
  assert.equal(spinDegrees(0.2), 0);
  assert.equal(spinDegrees(Math.PI), 180);
  assert.equal(spinDegrees(-Math.PI * 2 * 0.95), 360);
  assert.equal(spinDegrees(Math.PI * 3), 540);
});

test('flip names collapse repeats', () => {
  assert.equal(flipName(['Kickflip']), 'Kickflip');
  assert.equal(flipName(['Kickflip', 'Kickflip']), 'Double Kickflip');
  assert.equal(flipName(['Kickflip', 'Kickflip', 'Kickflip']), 'Triple Kickflip');
  assert.equal(flipName(['Kickflip', 'Heelflip']), 'Kickflip + Heelflip');
});

test('move book has a big unique trick list with points', () => {
  const book = moveBook();
  const names = book.filter((r) => r.pts > 0).map((r) => r.name);
  assert.ok(names.length >= 45, `only ${names.length}`);
  assert.equal(new Set(names).size, names.length, 'no duplicate trick names');
  for (const n of ['Hardflip', 'Tre Flip', 'Laser Flip', 'Impossible', 'Crooked Grind', 'Smith Grind', 'Feeble Grind', 'Lipslide', 'Tailslide', 'Nose Manual', 'Rock to Fakie', 'Revert', 'Stalefish', 'Christ Air']) assert.ok(names.includes(n), n);
});

test('harder flips score more', () => {
  assert.ok(flipPoints(['Laser Flip']) > flipPoints(['Kickflip']));
  assert.ok(flipPoints(['Kickflip', 'Kickflip']) > 2 * flipPoints(['Kickflip']));
});

test('air naming and points', () => {
  assert.equal(scoreAir(air({}), 0.6).name, 'Ollie');
  assert.equal(scoreAir(air({ spin: Math.PI * 2, flips: ['Kickflip'] }), 1).name, 'FS 360 Kickflip');
  assert.equal(scoreAir(air({ vert: true, popped: false, spin: Math.PI }), 2).name, 'Air 180');
  assert.equal(scoreAir(air({ grabs: indy(0.5) }), 1).name, 'Indy Grab');
  assert.equal(scoreAir(air({ flips: ['Kickflip'], grabs: indy(0.4) }), 1).name, 'Kickflip Indy');
  assert.equal(scoreAir(air({ vert: true, popped: false, grabs: [{ name: 'Method', pts: 350, t: 0.5 }] }), 2).name, 'Method Air');
  assert.equal(scoreAir(air({ popped: false, t: 0.2 }), 0.1), null);
  const a = scoreAir(air({ flips: ['Kickflip'] }), 1).points, b = scoreAir(air({ flips: ['Kickflip'], spin: Math.PI * 2 }), 1).points;
  assert.ok(b > a);
});

test('combo multiplies, banks after the window, and is lost on bail', () => {
  const c = new ComboTracker();
  c.add({ name: 'Ollie', points: 100 });
  c.add({ name: 'Kickflip', points: 500 });
  assert.equal(c.value, 1200);
  assert.equal(c.tick(COMBO_WINDOW / 2, true), null);
  const res = c.tick(COMBO_WINDOW, true);
  assert.equal(res.value, 1200);
  assert.equal(c.score, 1200);
  c.add({ name: 'Ollie', points: 100 });
  assert.deepEqual(c.bail(), { label: 'Ollie', value: 100 });
  assert.equal(c.score, 1200);
});

test('repeats in a combo are worth less', () => {
  const c = new ComboTracker();
  c.add({ name: 'Kickflip', points: 500 });
  const t = c.add({ name: 'Kickflip', points: 500 });
  assert.equal(t.points, 250);
});

test('grind points grow with time', () => {
  assert.ok(scoreGrind('5-0 Grind', 2).points > scoreGrind('5-0 Grind', 0.5).points);
});

test('landing quality: perfect adds 15%, sloppy takes 15%, plain ollies unaffected', async () => {
  const { scoreAir } = await import('../src/tricks.js');
  const air = { spin: 0, flips: ['Kickflip'], grabs: [], t: 0.5, popped: true };
  const base = scoreAir(air, 0.5).points;
  assert.equal(scoreAir(air, 0.5, 'perfect').points, Math.round(base * 1.15));
  assert.equal(scoreAir(air, 0.5, 'sloppy').points, Math.round(base * 0.85));
  assert.equal(scoreAir(air, 0.5, 'perfect').landing, 'perfect');
  const ollie = { spin: 0, flips: [], grabs: [], t: 0.5, popped: true };
  assert.equal(scoreAir(ollie, 0.5, 'perfect').points, scoreAir(ollie, 0.5).points);
  assert.equal(scoreAir(ollie, 0.5, 'perfect').landing, '');
});
