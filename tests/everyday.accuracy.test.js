// One Daily for everybody (src/everyday.js): the same on the website and in the app, every place once a round, and every goal it can ask for
// has been reached on the real physics, in one 90-second run's time.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { COMBO, PLACES, SCORE, SHARED, TRICKS, everyDaily } from '../src/everyday.js';
import { MAPS, STOPS } from '../src/circuit.js'; import { STOPS as TOUR } from '../src/tour.js'; import { packed } from '../src/packlist.js'; import { featured } from '../src/featured.js';
import { dayNumber, shareText, shiftKey } from '../src/daily.js'; import { SEEDS } from './fixtures/dayseeds.js'; import { run } from './circuitbot.js';

const ALL = 52;

test('every place is in the app, and comes once a round, never two days running; before the first day there is none', () => {
  assert.equal(PLACES.length, MAPS.length + TOUR.length); assert.equal(new Set(PLACES).size, ALL); for (const id of PLACES) assert.ok(MAPS.includes(id) !== packed(id), id);
  assert.equal(everyDaily(shiftKey(SHARED, -1)), null); assert.equal(everyDaily('2026-12-01'), null); let last = null; const seen = [];
  for (let i = 0; i < ALL * 12; i++) { const key = shiftKey(SHARED, i), c = everyDaily(key); assert.deepEqual(everyDaily(key), c); assert.equal(c.number, dayNumber(key)); assert.equal(c.key, key); assert.notEqual(c.spotId, last); last = c.spotId; seen.push(c.spotId); assert.equal(c.real, packed(c.spotId)); assert.equal(c.spotName, c.real ? featured(c.spotId).name : STOPS[c.spotId][0]); assert.equal(c.spotId in TRICKS, c.real); }
  for (let r = 0; r < 12; r++) assert.deepEqual(seen.slice(r * ALL, r * ALL + ALL).sort(), [...PLACES].sort(), `round ${r}`); assert.notDeepEqual(seen.slice(0, ALL), seen.slice(ALL, 2 * ALL));
});
test('the goals are within what has been reached', () => {
  const lo = [1e9, 9], hi = [0, 0]; for (let i = 0; i < 2000; i++) { const c = everyDaily(shiftKey(SHARED, i)); assert.deepEqual(c.goals.map((g) => g.id), ['score', 'trick', 'combo']); const [s, t, k] = c.goals; if (!c.real) { assert.ok(STOPS[c.spotId].slice(1).some((l) => l[0] === t.name)); continue; } assert.ok(TRICKS[c.spotId].includes(t.name)); assert.equal(s.n % 500, 0); lo[0] = Math.min(lo[0], s.n); hi[0] = Math.max(hi[0], s.n); lo[1] = Math.min(lo[1], k.n); hi[1] = Math.max(hi[1], k.n); }
  assert.deepEqual([lo, hi], [[SCORE[0], COMBO[0]], [SCORE[1], COMBO[1]]]);
  assert.match(shareText(everyDaily(SHARED), { score: 1, done: {}, app: false }), /^Kickline Daily #35 · /);
});
const ids = Object.keys(TRICKS);
for (let part = 0; part < 2; part++) test(`every goal at every real park has been reached on the real physics, part ${part + 1}`, () => {
  for (const id of ids.filter((_, i) => i % 2 === part)) for (const name of TRICKS[id]) {
    const ch = { goals: [{ id: 'score', type: 'score', n: SCORE[1] }, { id: 'trick', type: 'trick', name }, { id: 'combo', type: 'combo', n: COMBO[1] }] }, got = new Set();
    for (const seed of [...SEEDS[id][name], ...Array.from({ length: 40 }, (_, i) => i + 1)]) { if (got.size === 3) break; for (const k of Object.keys(run(id, ch, seed).done)) got.add(k); } assert.equal(got.size, 3, `${id} ${name}: only ${[...got]}`);
  }
});
