// The City Series (contest.js): judged contests at the eleven parks of Kickline City, easier than the World Tour, each of them winnable, with medals of their own and the stands full
import test from 'node:test';
import assert from 'node:assert/strict';
import { CITY, CITY_FIRST, CITY_LAST, FIELD, FIRST, LAST, Open, Run, SECS, SWING, fieldOf, isCity, isOpen, joined, nameOf, standing } from '../src/contest.js';
import { openCard, openList } from '../src/contestui.js';
import { STOPS } from '../src/tour.js';
import { rankingOf, rankOf } from '../src/ranking.js';
import { buildSpots } from '../src/world.js';
import { createCity } from '../src/citystreets.js';
import { sitters, STANDS_FULL } from '../src/hangout.js';
import { Crowd } from '../src/crowd.js';
import { ACHIEVEMENTS, Progress, gearById } from '../src/progress.js';
import { PATTERNS } from '../src/deckface.js';
import { find, run } from './circuitbot.js';

const SPOTS = buildSpots(), TAKES = { 'harbor-plaza': 36, 'mini-ramp': 148, spillway: 354, 'moon-bowl': 148, 'skyway-bomb': 318, rooftops: 44, 'kicker-canyon': 298, 'vert-yard': 115, superpipe: 232, 'mega-ramp': 181, 'titan-mega': 229 };
const NAMES = ['Kickflip', 'Heelflip', 'Pop Shove-it', '180', '360 Shove-it', 'Varial Kickflip', 'Hardflip', 'Tre Flip', 'Laser Flip', 'Impossible', 'Indy Grab', 'Melon Grab', 'Method Grab', '180 Kickflip', 'Japan Grab', 'Stalefish Grab', 'Double Kickflip', '180 Indy Grab', 'Nightmare Flip', '360', '50-50 Grind', 'Nosegrind', 'Boardslide'];

test('every park of the city has one, under its own name, and none of them is a stop of the World Tour', () => {
  assert.deepEqual([...CITY].sort(), SPOTS.map((s) => s.id).sort()); for (const id of CITY) { assert.equal(nameOf(id), `${SPOTS.find((s) => s.id === id).name} Open`); assert.ok(isCity(id) && isOpen(id) && !STOPS.some((q) => q.id === id)); }
  assert.ok(isOpen('venice') && !isCity('venice') && !isOpen('nowhere') && !isCity('constructor'));
});
test('the field gets better from one to the next, and the hardest is easier than the first of the World Tour', () => {
  let was = 0; for (const id of CITY) { const F = fieldOf(id); assert.equal(F.length, FIELD - 1); assert.deepEqual(F, fieldOf(id)); for (let k = 1; k < F.length; k++) assert.ok(F[k].mean < F[k - 1].mean && F[k].mean > 10); assert.ok(F[0].mean > was); was = F[0].mean; }
  assert.equal(fieldOf(CITY[0])[0].mean, CITY_FIRST); assert.equal(was, CITY_LAST); assert.ok(CITY_LAST < FIRST); assert.ok(new Set(CITY.map((id) => fieldOf(id)[0].id)).size >= 3);
});
test('every one can be won: a rider on the real physics beats the best run its favorite is good for', () => {
  const mix = NAMES.map(find); for (const id of CITY) {
    const R = new Run(); let p; run(id, { goals: [{ id: 'score', type: 'score', n: 1e9 }, { id: 'trick', type: 'trick', name: 'Kickflip' }, { id: 'combo', type: 'combo', n: 99 }] }, TAKES[id] * 7919, { secs: SECS + LAST + 1, mix, once: true, landed: (t) => R.trick(t, p.pos.x, p.pos.z), tap: (s, t, e, c) => { p = s; for (const v of e) if (v.type === 'bail') R.fall(); R.tick(1 / 120, c.tricks.length > 0 || !s.grounded); return R.over; } });
    const top = fieldOf(id)[0]; assert.ok(R.score > top.mean + SWING, `${id}: ${R.score} for ${top.name}'s ${top.mean + SWING}`);
  }
});
test('medals of their own: nothing of the World Tour or its ranking moves', () => {
  const won = Object.fromEntries(CITY.map((id) => [id, [1, 60]])), S = standing(won); assert.deepEqual([S.medals, S.golds, S.skated, S.next], [0, 0, 0, STOPS[0].id]); assert.deepEqual([S.city.medals, S.city.golds, S.city.total, S.city.next], [11, 11, 11, '']); assert.deepEqual(rankingOf(won), rankingOf({})); assert.equal(rankOf({ ...won, venice: [1, 80] }), rankOf({ venice: [1, 80] }));
  assert.deepEqual(joined({ spillway: [3, 41] }, { spillway: [5, 52.04], venice: [2, 60] }), { venice: [2, 60], spillway: [3, 52] });
  const P = new Progress(null, () => 1), xp = P.xp; P.opened('spillway', 1, 50); assert.equal(P.stat('cityMedals'), 1); assert.equal(P.stat('medals'), 0); assert.ok(P.xp - xp >= 200 && P.xp - xp < 200 + 360); for (const id of CITY) P.opened(id, 1, 60); assert.equal(P.stat('cityGolds'), 11);
  assert.deepEqual(ACHIEVEMENTS.filter((a) => /^city-/.test(a.id)).map((a) => [a.stat, a.goal]).slice(-2), [['cityMedals', 1], ['cityGolds', 11]]); const deck = gearById('deck-city'); assert.ok(deck && PATTERNS.includes(deck.pattern));
});
test('what the menu offers: a city one first, the World Tour once you have a medal', () => {
  assert.equal(standing({}).offer, 'harbor-plaza'); assert.equal(standing({ 'harbor-plaza': [5, 20] }).offer, 'harbor-plaza'); assert.equal(standing({ 'harbor-plaza': [2, 40] }).offer, 'venice'); assert.equal(standing({ venice: [6, 30] }).offer, 'venice');
  assert.match(openCard(standing({})), /data-open="harbor-plaza">Harbor Plaza Open</); assert.match(openCard(standing({ spillway: [1, 50] })), /City Series 1 of 11, 1 gold\. The World Tour is waiting/); assert.match(openCard(standing({ spillway: [2, 50], venice: [1, 70] })), new RegExp(`1 of ${STOPS.length} medals, 1 gold · City Series 1 of 11<`));
  const L = openList(standing({ spillway: [2, 50] })); assert.equal((L.match(/data-open=/g) || []).length, 11 + STOPS.length); assert.ok(L.indexOf('City Series') < L.indexOf('World Tour')); assert.match(L, /City Series<\/h3><span>1 of 11 medals/); assert.match(L, new RegExp(`World Tour</h3><span>0 of ${STOPS.length} medals`));
  const O = new Open('superpipe'); assert.equal(O.title, 'Superpipe Open'); assert.equal(O.all.length, FIELD);
});
test('the stands are full at a contest, nobody on somebody\'s lap, and they put their hands up', () => {
  const { town } = createCity(); for (const o of town.outfits) {
    const rows = o.items.filter((q) => q.t === 'stands'); if (!rows.length) continue; const there = sitters(rows), come = sitters(rows, undefined, STANDS_FULL), all = [...there, ...come]; assert.ok(all.length >= rows.length * 15 && all.length <= rows.length * 18, `${o.id}: ${all.length}`);
    for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.55);
    const b = SPOTS.find((s) => s.id === o.id).bounds, C = new Crowd({ id: o.id, poly: [{ x: b[0], z: b[2] }, { x: b[1], z: b[2] }, { x: b[1], z: b[3] }, { x: b[0], z: b[3] }], start: { x: b[0], z: b[2] }, free: () => false, seated: come, quality: 'high' }), you = { x: rows[0].x, z: rows[0].z };
    C.step(0.6, you); assert.equal(C.list.length, Math.min(28, come.length)); const y = C.list.map((w) => w.y); assert.ok(C.cheer(1, you) > C.list.length / 2); for (let i = 0; i < 60; i++) C.step(1 / 60, you); assert.ok(C.list.some((w) => w.alarm > 0.5)); assert.deepEqual(C.list.map((w) => w.y), y, 'they stay in their seats');
  }
});
