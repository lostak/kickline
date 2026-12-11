import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spinDegrees, flipName, scoreAir, ComboTracker, COMBO_WINDOW, scoreGrind } from '../src/tricks.js';

const air = (o) => ({ t: 0.7, spin: 0, flips: [], grabT: 0, popped: true, vert: false, ...o });

test('spin rounding', () => {
  assert.equal(spinDegrees(0.2), 0);
  assert.equal(spinDegrees(Math.PI), 180);
  assert.equal(spinDegrees(-Math.PI * 2 * 0.95), 360);
  assert.equal(spinDegrees(Math.PI * 3), 540);
});

test('flip names', () => {
  assert.equal(flipName(['kick']), 'Kickflip');
  assert.equal(flipName(['kick', 'kick']), 'Double Kickflip');
  assert.equal(flipName(['kick', 'shove']), 'Varial Kickflip');
  assert.equal(flipName(['heel', 'shove']), 'Varial Heelflip');
});

test('air naming and points', () => {
  assert.equal(scoreAir(air({}), 0.6).name, 'Ollie');
  assert.equal(scoreAir(air({ spin: Math.PI * 2, flips: ['kick'] }), 1).name, '360 Kickflip');
  assert.equal(scoreAir(air({ vert: true, popped: false, spin: Math.PI }), 2).name, 'Air 180');
  assert.equal(scoreAir(air({ grabT: 0.5 }), 1).name, 'Indy Grab');
  assert.equal(scoreAir(air({ flips: ['kick'], grabT: 0.4 }), 1).name, 'Kickflip Indy');
  assert.equal(scoreAir(air({ popped: false, t: 0.2 }), 0.1), null);
  const a = scoreAir(air({ flips: ['kick'] }), 1).points, b = scoreAir(air({ flips: ['kick'], spin: Math.PI * 2 }), 1).points;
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
