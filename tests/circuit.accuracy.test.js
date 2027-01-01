// The Circuit (src/circuit.js) and the offline app's daily: every goal can be reached on the real physics, stars open
// stops in order and are never lost, and the daily goes round every map before one comes back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STOPS, TOTAL, LAPPED, LAPS, stopAt, standing, offlineDaily } from '../src/circuit.js';
import { cardHTML, listHTML, resultText } from '../src/circuitui.js';
import { buildSpots } from '../src/world.js';
import { madePlace } from '../src/made.js';
import { shiftKey, dayNumber, trickMatches, trickLabel, shareText } from '../src/daily.js';
import { Progress, mergeProgress, freshProgress } from '../src/progress.js';
import { cardFrom } from '../src/profilepage.js';
import { run } from './circuitbot.js';
import { SEEDS } from './fixtures/circuitseeds.js';

test('42 stops: every built-in map three times, in the same order, each lap harder; the first 39 never move', () => {
  const maps = [...buildSpots().map((s) => s.id), 'fogline', 'dryfork', 'lanternward'];
  assert.deepEqual(Object.keys(STOPS).sort(), maps.sort()); assert.equal(TOTAL, maps.length * 3); assert.equal(stopAt(0), null); assert.equal(stopAt(TOTAL + 1), null); assert.equal(stopAt(1.5), null);
  assert.deepEqual([1, 13, 14, 39, 40, 42].map((n) => [stopAt(n).spotId, stopAt(n).lap]), [['harbor-plaza', 1], ['titan-mega', 1], ['harbor-plaza', 2], ['titan-mega', 3], ['lanternward', 1], ['lanternward', 3]], 'what you have saved goes by these numbers');
  const names = new Map(buildSpots().map((s) => [s.id, s.name]));
  for (let n = 1; n <= TOTAL; n++) {
    const c = stopAt(n); assert.equal(c.stop, n); assert.equal(c.spotName, names.get(c.spotId) || madePlace(c.spotId).name, 'the name on the map');
    assert.deepEqual(c.goals.map((g) => g.id), ['score', 'trick', 'combo']);
    if (c.lap < LAPS) { const d = stopAt(n + (n > LAPPED ? 1 : LAPPED / LAPS)); assert.equal(d.spotId, c.spotId); assert.ok(d.goals[0].n > c.goals[0].n * 1.5 && d.goals[2].n > c.goals[2].n && d.goals[1].name !== c.goals[1].name); }
  }
});
// a few runs by a rider with seeded hands. The seeds are ones that did it; should the physics change, it may look for others
for (let part = 0; part < 4; part++) test(`every goal has been reached by a rider on the real physics, ${part < 3 ? `lap ${part + 1}` : 'the encore'}`, () => {
  for (let n = part * 13 + 1; n <= Math.min(TOTAL, part * 13 + 13); n++) {
    const c = stopAt(n), got = new Set(); let tries = 0;
    for (const seed of [...(SEEDS[n] || []), ...Array.from({ length: 120 }, (_, i) => i + 1)]) { if (got.size === 3) break; tries++; for (const k of Object.keys(run(c.spotId, c, seed).done)) got.add(k); }
    assert.equal(got.size, 3, `stop ${n} (${c.spotName}): only ${[...got]} after ${tries} runs`);
  }
});
test('stars: one opens the next stop, they add up over runs, and a finished Circuit sends you back for the rest', () => {
  const have = {}; let S = standing(have); assert.deepEqual([S.stars, S.max, S.next, S.open], [0, 126, 1, 1]);
  have[1] = ['trick']; S = standing(have); assert.deepEqual([S.stars, S.next, S.open, S.at(1), S.at(2)], [1, 2, 2, 1, 0]);
  have[2] = ['score', 'trick', 'combo']; S = standing(have); assert.deepEqual([S.stars, S.next, S.open], [4, 3, 3]);
  for (let n = 1; n <= TOTAL; n++) have[n] = ['score', 'trick', 'combo']; have[7] = ['score'];
  S = standing(have); assert.deepEqual([S.stars, S.next, S.open], [124, 7, TOTAL]); have[7].push('trick', 'combo'); S = standing(have); assert.deepEqual([S.stars, S.next, S.open], [126, 0, TOTAL]);
});
test('they are kept with your progress, on every device, and are not counted as park stars', () => {
  const p = new Progress(); p.star('city:mini-ramp', 'score'); for (const k of ['trick', 'score', 'combo']) assert.equal(p.circuit(1, k), true);
  assert.equal(p.circuit(1, 'score'), false, 'once'); p.check(); assert.deepEqual([p.stat('stars'), p.stat('fullParks'), p.stat('circuit')], [1, 0, 3]); assert.ok(p.has('circuit-1') && !p.has('circuit-39') && !p.has('clean-5'));
  const other = freshProgress(); other.circuit = { 1: ['score'], 2: ['score', 'nonsense'], 99: ['score'], x: 1 }; const m = mergeProgress(JSON.parse(JSON.stringify(p.d)), other); assert.deepEqual(m.circuit, { 1: ['score', 'trick', 'combo'], 2: ['score'] }); assert.equal(standing(m.circuit).next, 3);
  const old = freshProgress(); delete old.circuit; assert.deepEqual(mergeProgress(old, m).circuit, m.circuit, 'progress saved before there was a Circuit');
  const card = cardFrom(m); assert.deepEqual([card.stars, card.fullParks], [1, 0]);
});
test('the app\'s daily: the same for everybody, every map once in 14 days, never two days running', () => {
  let last = null; const seen = [];
  for (let i = 0; i < 400; i++) {
    const key = shiftKey('2026-12-01', i), c = offlineDaily(key); assert.deepEqual(offlineDaily(key), c); assert.equal(c.number, dayNumber(key));
    assert.ok(STOPS[c.spotId] && c.spotName === STOPS[c.spotId][0]); assert.notEqual(c.spotId, last); last = c.spotId; seen.push(c.spotId);
    const [score, trick, combo] = c.goals; assert.ok(STOPS[c.spotId].slice(1).some((l) => l[0] === trick.name)); assert.ok(combo.n >= 3 && combo.n <= 5); assert.ok(score.n % 500 === 0 && score.n >= 7000 && score.n <= 33000, `${score.n}`);
  }
  for (let r = 0; r + 14 <= 400; r += 14) assert.equal(new Set(seen.slice(r, r + 14)).size, 14, `round ${r / 14}`);
  const c = offlineDaily('2027-01-01'); assert.match(shareText(c, { score: 1, done: {}, app: true }), /^Kickline Offline Daily #32 · /); assert.match(shareText(c, { score: 1, done: {} }), /^Kickline Daily #32 · /);
});
test('what the goals ask for, and how it reads', () => {
  for (const n of ['Indy Grab', 'FS 180 Melon', 'Christ Air Grab', 'Method Air', 'Fakie Japan Grab']) assert.ok(trickMatches(n, 'Grab'), n); for (const n of ['Kickflip', 'Grabby', 'Smith Grind']) assert.ok(!trickMatches(n, 'Grab'), n);
  assert.ok(trickMatches('Full Cab', '360', 360)); assert.ok(trickMatches('Air 540 Indy', 'Air 540', 540)); assert.ok(!trickMatches('BS 540', 'Air 540', 540)); assert.ok(trickMatches('Fakie Double Kickflip', 'Double Kickflip'));
  assert.equal(trickLabel('Impossible'), 'Land an Impossible'); assert.equal(trickLabel('Kickflip'), 'Land a Kickflip'); assert.equal(trickLabel('Grab'), 'Land any grab');
  const S = standing({ 1: ['trick'] }), card = cardHTML(S, () => ['trick']); assert.match(card, /Stop 2 of 42: Backyard Mini · 1 of 126 ★/); assert.match(card, /data-stop="2">Skate stop 2</); assert.equal(card.match(/class="ok"/g).length, 1);
  const list = listHTML(S, (n) => (n === 1 ? 4100 : 0)); assert.equal(list.match(/data-stop=/g).length, 42); assert.equal(list.match(/ disabled/g).length, 40); assert.match(list, /best 4,100/); assert.equal(list.match(/Lap \d/g).length, 3); assert.match(list, /Encore<\/div>[^]*40\. Lantern Ward/);
  assert.match(cardHTML({ ...S, next: 0, stars: 126 }, () => []), /Every star is yours/);
  assert.equal(resultText({ had: 0, has: 1, next: 2 }), 'One more star. Stop 2 is open.'); assert.equal(resultText({ had: 1, has: 3, next: 2 }), '2 more stars: all three are yours.');
  assert.match(resultText({ had: 0, has: 0, next: 0 }), /One is enough/); assert.match(resultText({ had: 2, has: 2, next: 3 }), /stay yours/); assert.match(resultText({ had: 3, has: 3 }), /already/);
});
