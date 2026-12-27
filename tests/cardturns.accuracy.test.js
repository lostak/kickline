// The cards that say what was earned (src/cardturns.js): each is seen for its full time, in order, and never over the balance bar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CARD, CardTurns } from '../src/cardturns.js';

// plays `secs` seconds; bar(t): is the bar up then. Returns for every card the seconds it was seen, and whether one ever was while the bar was up at two looks in a row
const play = (cards, secs, bar = () => false, more = {}) => {
  const T = new CardTurns(), seen = new Map(), order = []; let up = null, clash = 0, sounds = 0; T.push(...cards);
  for (let i = 0; i * CARD.tick < secs; i++) { const t = i * CARD.tick; if (more[i]) T.push(...more[i]); const r = T.tick(CARD.tick, bar(t)); if (r) { up = r.up ? r.card : null; if (r.fresh) { order.push(r.card); sounds++; } } if (up) { seen.set(up, (seen.get(up) || 0) + CARD.tick); if (bar(t)) clash++; } }
  return { seen, order, clash, sounds, T };
};

test('one after another, each long enough to read, then nothing is left to do', () => {
  const r = play(['a', 'b', 'c'], 14, () => false, { 20: ['d'] }); assert.deepEqual(r.order, ['a', 'b', 'c', 'd']); for (const c of 'abcd') assert.ok(Math.abs(r.seen.get(c) - CARD.show) < 0.11, `${c}: ${r.seen.get(c)}`); assert.equal(r.T.busy, false);
  assert.equal(new CardTurns().busy, false); assert.equal(new CardTurns().tick(0.1), null);
});

test('a card earned by starting a grind waits for the end of it; one that is up steps aside and comes back, with its sound only once', () => {
  const wait = play(['metal'], 8, (t) => t < 2.05); assert.equal(wait.clash, 0); assert.ok(Math.abs(wait.seen.get('metal') - CARD.show) < 0.11);
  const split = play(['pop'], 9, (t) => t > 0.95 && t < 3.05); assert.equal(split.clash, 0); assert.ok(split.seen.get('pop') >= CARD.show - 0.11 && split.seen.get('pop') < CARD.show + 0.31, `${split.seen.get('pop')}`); assert.equal(split.sounds, 1);
  const late = play(['x'], 9, (t) => t > 2.35 && t < 4.05); assert.equal(late.clash, 0); assert.ok(late.seen.get('x') > CARD.show + 0.5, 'back for long enough to be read'); assert.equal(late.T.busy, false);
  for (let s = 0; s < 40; s++) { const r = play(['a', 'b'], 40, (t) => ((t * 7.3 + s * 1.7) % 5) < 2 && t < 25); assert.equal(r.clash, 0); assert.deepEqual(r.order, ['a', 'b']); assert.equal(r.T.busy, false); for (const c of 'ab') assert.ok(r.seen.get(c) >= CARD.show - 0.11); }
});

test('the game asks for exactly the phones on which the card and the bar share a place', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(page, new RegExp(`@media\\(max-width:${CARD.narrow}px\\)\\{#dgoals[^@]*#unlock\\{right:auto;[^}]*bottom:`)); assert.match(main, /innerWidth <= CARD\.narrow && !\$\('bal'\)\.classList\.contains\('hide'\)/); assert.match(main, /if \(!fresh\) return;\n {2}if \(n\.kind !== 'gear'\) sound\.goal\(\);/);
});

test('a look with no time gone, for when the bar has just come up: the card steps aside at once and keeps the time it had left', () => {
  const T = new CardTurns(); T.push({ id: 'a' }); assert.ok(T.tick(CARD.tick).up); T.tick(0.5); const left = T.left; assert.equal(T.tick(0), null, 'nothing in the way: nothing happens'); assert.equal(T.left, left);
  const s = T.tick(0, true); assert.ok(s && !s.up && !s.done && s.card.id === 'a'); assert.equal(T.left, left); assert.equal(T.up, false); assert.equal(T.tick(0, true), null); const b = T.tick(CARD.tick, false); assert.ok(b.up && !b.fresh); assert.equal(T.left, Math.max(left, CARD.least));
});
