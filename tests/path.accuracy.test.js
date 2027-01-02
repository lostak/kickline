// The way through the trick list (src/path.js): every trick of the book once, harder as it goes, and the right one next.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PARTS, NEEDS, stageFor, isHere, standing, nextOf, finished } from '../src/path.js';
import { moveBook, bookNames } from '../src/tricks.js';
import { lessons, hasLesson, STAGES, film } from '../src/lessons.js';

const ALL = PARTS.flatMap((p) => p.of), book = (...names) => Object.fromEntries(names.map((n) => [n, 1]));
test('every trick of the book is on the way once, and each can be shown', () => {
  assert.deepEqual([...ALL].sort(), [...bookNames()].sort()); assert.equal(new Set(ALL).size, 83);
  for (const t of ALL) assert.ok(hasLesson(t), t);
});
test('each part is worth more than the one before it', () => {
  const pts = Object.fromEntries(moveBook().filter((r) => r.key).map((r) => [r.key, r.pts])), mean = PARTS.map((p) => p.of.reduce((a, t) => a + pts[t], 0) / p.of.length);
  for (let i = 1; i < mean.length; i++) assert.ok(mean[i] > mean[i - 1] * 1.1, `${PARTS[i].name}: ${mean.map(Math.round)}`);
  // and nobody starts with one that is dear
  assert.ok(PARTS[0].of.every((t) => pts[t] <= 500)); assert.ok(PARTS[5].of.every((t) => pts[t] >= 850));
});
test('a part never opens with tricks that need more than flat ground or a rail', () => { for (const p of PARTS) assert.ok(['flat', 'rail', 'ramp'].includes(film(p.of[0]).stage), p.name); });
test('next is the first you have not landed, and the one after it when you would rather not', () => {
  assert.equal(nextOf({}), 'Pop Shove-it'); assert.equal(nextOf(book('Pop Shove-it', 'Manual')), 'Kickflip'); assert.equal(nextOf(book('Pop Shove-it', 'Manual'), { past: 'Kickflip' }), '50-50 Grind');
  // round again at the end, and the last one left stays
  const but = (...l) => Object.fromEntries(ALL.filter((t) => !l.includes(t)).map((t) => [t, 1]));
  assert.equal(nextOf(but('Indy', 'Casper'), { past: 'Casper' }), 'Indy'); assert.equal(nextOf(but('Indy'), { past: 'Indy' }), 'Indy'); assert.equal(nextOf(but()), ''); assert.equal(nextOf(but(), { past: 'Indy' }), '');
});
test('by "another one" you come past every trick that is left', () => {
  const b = book('Kickflip', 'Tre Flip'), seen = new Set(); let at = ''; for (let i = 0; i < 81; i++) seen.add(at = nextOf(b, { past: at })); assert.equal(seen.size, 81); assert.equal(nextOf(b, { past: at }), 'Pop Shove-it');
});
test('what cannot be done here waits, unless nothing else is left', () => {
  const can = (rails) => (t) => isHere(film(t).stage, rails), flat = [], rail = [{ kind: 'ledge' }], bowl = [{ kind: 'coping' }], three = book('Pop Shove-it', 'Kickflip', 'Manual');
  assert.equal(nextOf(three, { can: can(flat) }), 'Indy'); assert.equal(nextOf(three, { can: can(rail) }), '50-50 Grind'); assert.equal(nextOf(three, { can: can([{ kind: 'rail', gone: true }]) }), 'Indy');
  const b = Object.fromEntries(ALL.filter((t) => t !== 'Rock to Fakie').map((t) => [t, 1])); assert.equal(nextOf(b, { can: can(flat) }), 'Rock to Fakie'); assert.ok(isHere('ramp', bowl) && !isHere('ramp', rail) && isHere('hill', flat) && isHere('rail', null));
});
test('how far you are, and when a part is whole', () => {
  const s = standing(book('Kickflip', 'Heelflip', 'Tre Flip', 'nothing')); assert.deepEqual(s.map((p) => p.n), [2, 0, 1, 0, 0, 0]); assert.equal(s.reduce((a, p) => a + p.all, 0), 83); assert.ok(!s[0].left.includes('Kickflip'));
  const first = book(...PARTS[0].of); assert.deepEqual(finished(first, ['Boneless']), ['First days']); assert.deepEqual(finished(first, ['Tre Flip']), []); assert.deepEqual(finished(book('Kickflip'), ['Kickflip']), []);
});
test('everything a lesson is filmed on has its words', () => { for (const s of Object.keys(STAGES)) assert.ok(s === 'flat' || NEEDS[s], s); for (const t of ALL) assert.equal(stageFor(t), film(t).stage, t); assert.ok(lessons().length >= 83); });
