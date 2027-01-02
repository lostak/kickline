// Accuracy tests for save/progress data (round 2, Dec 18 2026): exact level thresholds, XP from lines and stars,
// what each game event counts, achievement boundaries, and merging device + account saves.
// Level maths by hand: XP from level n to n+1 is 150 + 90(n − 1), so reaching level n takes
// 150(n − 1) + 45(n − 1)(n − 2) in total: L2 150, L3 390, L5 1,140, L10 4,590, L39 68,970, L40 72,540.
import { CITY } from '../src/contest.js';
import { MAPS as OVER_MAPS, STARS } from '../src/overtime.js';
import { GAPS, GAP_MAPS } from '../src/gaps.js';
import { STOPS } from '../src/tour.js';
import { RIVALS } from '../src/rivals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Progress, levelFor, xpToNext, MAX_LEVEL, ACHIEVEMENTS, GEAR, SLOTS, DEFAULT_LOOK, mergeProgress, freshProgress, gearById } from '../src/progress.js';
import { scoreAir } from '../src/tricks.js';

const total = (n) => 150 * (n - 1) + 45 * (n - 1) * (n - 2);

test('level thresholds: exact totals, into/need, and the level 40 cap', () => {
  assert.deepEqual([1, 2, 3, 5, 10, 39, 40].map(total), [0, 150, 390, 1140, 4590, 68970, 72540]);
  let sum = 0;
  for (let n = 1; n < MAX_LEVEL; n++) { assert.equal(sum, total(n), `L${n}`); sum += xpToNext(n); }
  assert.deepEqual(levelFor(0), { level: 1, into: 0, need: 150 });
  assert.deepEqual(levelFor(149), { level: 1, into: 149, need: 150 });
  assert.deepEqual(levelFor(150), { level: 2, into: 0, need: 240 });
  assert.deepEqual(levelFor(389), { level: 2, into: 239, need: 240 });
  assert.deepEqual(levelFor(390), { level: 3, into: 0, need: 330 });
  assert.deepEqual(levelFor(4590), { level: 10, into: 0, need: 960 });
  assert.deepEqual(levelFor(72539), { level: 39, into: 3569, need: 3570 });
  assert.deepEqual(levelFor(72540), { level: 40, into: 0, need: 0 });
  assert.deepEqual(levelFor(1e6), { level: 40, into: 1e6 - 72540, need: 0 });
});

test('XP from a banked line: 5 + points/60, rounded, capped at 2,000', () => {
  const xpFor = (v) => { const p = new Progress(); p.combo(v); return p.xp; };
  assert.equal(xpFor(0), 5);
  assert.equal(xpFor(30), 6);          // 5.5 rounds up
  assert.equal(xpFor(12000), 205);
  assert.equal(xpFor(119700), 2000);
  assert.equal(xpFor(120000), 2000);
  assert.equal(xpFor(5e6), 2000);
  const p = new Progress(); p.combo(600); p.combo(1200);
  assert.deepEqual([p.stat('combos'), p.stat('points'), p.stat('bestCombo'), p.xp], [2, 1800, 1200, 15 + 25]);
});

test('XP never goes down and is rounded', () => {
  const p = new Progress();
  p.addXp(-500); assert.equal(p.xp, 0);
  p.addXp(10.4); p.addXp(10.5); assert.equal(p.xp, 21);
});

test('park stars: 40 XP, 190 for the third, once per goal, none without a park key', () => {
  const p = new Progress();
  assert.equal(p.star('', 'score'), false);
  assert.equal(p.star(null, 'score'), false);
  assert.equal(p.xp, 0);
  p.star('osm:7', 'score'); assert.equal(p.xp, 40);
  p.star('osm:7', 'trick'); assert.equal(p.xp, 80);
  p.star('osm:7', 'trick'); assert.equal(p.xp, 80);
  p.star('osm:7', 'combo'); assert.equal(p.xp, 270);
  p.star('osm:8', 'combo'); assert.equal(p.xp, 310);
  assert.deepEqual([p.stat('stars'), p.stat('fullParks')], [4, 1]);
  assert.deepEqual(p.starsAt('osm:7'), ['score', 'trick', 'combo']);
  assert.deepEqual(p.starsAt('nowhere'), []);
});

test('a big XP jump announces every level and every level gear in between, in order', () => {
  const p = new Progress();
  p.addXp(total(6));
  assert.equal(p.level.level, 6);
  const notes = p.take().map((n) => (n.kind === 'level' ? 'L' + n.level : n.gear.id));
  assert.deepEqual(notes, ['L2', 'wheels-black', 'L3', 'deck-violet', 'pants-khaki', 'L4', 'hoodie-grey', 'L5', 'wheels-red', 'L6', 'deck-mint', 'shoes-black']);
  assert.deepEqual(p.take(), [], 'take() empties the queue');
  // past level 40 nothing more is announced
  const q = new Progress(); q.addXp(total(40)); q.take(); q.addXp(1e6);
  assert.deepEqual(q.take(), []);
  assert.ok(q.unlocked(gearById('deck-legend')));
});

test('achievement boundaries: goal − 1 does not earn it, the goal does (every achievement)', () => {
  const setStat = (p, k, v) => {
    if (k === 'parks') p.d.parks = Array.from({ length: v }, (_, i) => 'park' + i);
    else if (k === 'stars') p.d.stars = Object.fromEntries(Array.from({ length: v }, (_, i) => ['s' + i, ['score']]));
    else if (k === 'pockets' || k === 'owned') p.d.pockets = Object.fromEntries(Array.from({ length: v }, (_, i) => ['k' + i, k === 'owned' ? 2 : 1]));
    else if (k === 'book') p.d.book = Object.fromEntries(Array.from({ length: v }, (_, i) => ['t' + i, 1]));
    else if (k === 'fullParks') p.d.stars = Object.fromEntries(Array.from({ length: v }, (_, i) => ['f' + i, ['score', 'trick', 'combo']]));
    else if (k === 'circuit') p.d.circuit = Object.fromEntries(Array.from({ length: v }, (_, i) => i).reduce((m, i) => { const n = 1 + Math.floor(i / 3); m.set(n, [...(m.get(n) || []), 'g' + i]); return m; }, new Map()));
    else if (k === 'overtime') { let n = v; for (const m of OVER_MAPS) { const k3 = Math.min(3, n); n -= k3; if (k3 > 0) p.d.overtime[m] = STARS[k3 - 1]; } }
    else if (k === 'stamps') for (const q of STOPS.slice(0, v)) p.d.tour[q.id] = '2027-01-02';
    else if (k === 'bets') p.d.bets = v ? { venice: 1 } : {};
    else if (k === 'dailyRun' || k === 'dailyFull') p.d.days = Object.fromEntries(Array.from({ length: v }, (_, i) => [i + 40, k === 'dailyFull' ? 15 : 8]));
    else if (k === 'stickers') p.d.bets = Object.fromEntries(STOPS.map((q, i) => [q.id, i < v ? 7 : 3]));
    else if (k === 'medals') for (const q of STOPS.slice(0, v)) p.d.opens[q.id] = [3, 70];
    else if (k === 'rankTop') p.d.opens = Object.fromEntries(STOPS.slice(0, v > 4 ? (v > 10 ? 10 : 9) : v > 3 ? 8 : 1).map((q) => [q.id, [v > 4 ? 1 : 4, 70]]));
    else if (k === 'titles') p.d.finals = v ? { '2027-01': [1, 80] } : {};
    else if (k === 'cityMedals' || k === 'cityGolds') for (const id of CITY.slice(0, v)) p.d.opens[id] = [k === 'cityGolds' ? 1 : 3, 50];
    else if (k === 'golds') for (const q of STOPS.slice(0, v)) p.d.opens[q.id] = [1, 80];
    else if (k === 'gaps') { let n = v; for (const m of GAP_MAPS) for (const q of GAPS[m]) if (n-- > 0) (p.d.gaps[m] = p.d.gaps[m] || []).push(q.id); }
    else if (k === 'rivals') p.d.rivals = Object.fromEntries(RIVALS.slice(0, v).map((r) => [r.id, 1]));
    else p.d.stats[k] = v;
  };
  for (const a of ACHIEVEMENTS) {
    const p = new Progress();
    setStat(p, a.stat, a.goal - (a.goal >= 1 ? 1 : 0.1));
    assert.ok(!p.check().some((x) => x.id === a.id), `${a.id} earned below its goal`);
    setStat(p, a.stat, a.goal);
    const got = p.check();
    assert.ok(got.some((x) => x.id === a.id), `${a.id} not earned at its goal`);
    if (a.gear) assert.ok(p.unlocked(gearById(a.gear)), `${a.id} unlocks ${a.gear}`);
  }
});

test('achievement XP is paid exactly once', () => {
  const p = new Progress();
  p.d.stats.ollies = 10;
  assert.deepEqual(p.check().map((a) => a.id), ['ollie-10']);
  assert.equal(p.xp, 60);
  p.d.stats.ollies = 500;
  assert.deepEqual(p.check(), []);
  assert.equal(p.xp, 60);
});

const land = (air, o = {}) => ({ type: 'land', air: { t: 0.7, spin: 0, flips: [], grabs: [], popped: true, vert: false, ...air }, height: 1, ...o });

test('land events: flips, held grabs, vert airs, best spin and best height (0.1 m)', () => {
  const p = new Progress();
  p.event(land({ flips: ['Kickflip', 'Kickflip'], grabs: [{ name: 'Indy', pts: 250, t: 0.3 }], vert: true, spin: Math.PI * 2 }, { height: 2.345 }));
  p.event(land({ grabs: [{ name: 'Indy', pts: 250, t: 0.1 }] }, { height: 0.04 }));
  assert.deepEqual(['flips', 'grabs', 'vertAirs', 'bestSpin', 'bestHeight'].map((k) => p.stat(k)), [2, 1, 1, 360, 2.3]);
  p.event(land({ spin: -Math.PI }, { height: 1 }));
  assert.equal(p.stat('bestSpin'), 360, 'bests only go up');
  for (const type of ['pop', 'grindStart', 'slideStart', 'pump', 'bail', 'bail']) p.event({ type });
  p.event({ type: 'grindEnd', time: 1.25 }); p.event({ type: 'grindEnd' });
  p.event({ type: 'manualEnd', time: 0.5 });
  p.event({ type: 'unknown' });
  assert.deepEqual(['ollies', 'grinds', 'slides', 'pumps', 'bails', 'grindTime', 'manualTime'].map((k) => p.stat(k)), [1, 1, 1, 1, 2, 1.25, 0.5]);
});

test('a perfect landing counts toward Bolts/Surgeon exactly when the score shows "Perfect landing"', () => {
  // regression (Dec 18 2026): a grab tapped for under 0.12 s is not a trick (scoreAir ignores it), so a
  // perfect landing on that plain ollie must not count either
  const airs = [
    {}, { flips: ['Kickflip'] }, { spin: Math.PI }, { spin: Math.PI * 0.7 },
    { grabs: [{ name: 'Indy', pts: 250, t: 0.3 }] }, { grabs: [{ name: 'Indy', pts: 250, t: 0.1 }] },
    { grabs: [{ name: 'Indy', pts: 250, t: 0.12 }] }, { popped: false, vert: true, t: 0.9 },
  ];
  for (const a of airs) {
    const ev = land(a, { perfect: true });
    const p = new Progress(); p.event(ev);
    const shown = scoreAir(ev.air, ev.height, 'perfect').landing === 'perfect';
    assert.equal(p.stat('perfect'), shown ? 1 : 0, JSON.stringify(a));
  }
  const q = new Progress(); q.event(land({ flips: ['Kickflip'] }, { perfect: false }));
  assert.equal(q.stat('perfect'), 0);
});

test('rolling distance: only sane per-frame steps count, and they do not bump the save time', () => {
  let t = 1000;
  const p = new Progress(null, () => t);
  p.roll(0.4); p.roll(12.5); p.roll(0); p.roll(-3); p.roll(50); p.roll(9999); p.roll(NaN);
  assert.equal(p.stat('distance'), 12.9);
  assert.equal(p.dirty, true);
  assert.equal(p.d.updated, 0);
  t = 2000; p.visit('osm:1'); p.visit('osm:1'); p.visit(''); p.visit(null);
  assert.deepEqual([p.d.parks, p.d.updated], [['osm:1'], 2000]);
});

test('merging saves: max of counters and bests, union of sets, newer look, tolerant of old saves', () => {
  const a = freshProgress(), b = freshProgress();
  Object.assign(a, { xp: 900, parks: ['p1', 'p2'], done: ['flip-1'], stars: { p1: ['score', 'trick'] }, updated: 10 });
  Object.assign(b, { xp: 400, parks: ['p2', 'p3'], done: ['flip-1', 'grind-1'], stars: { p1: ['trick', 'combo'], p3: ['score'] }, updated: 10 });
  a.stats.distance = 50.5; b.stats.distance = 70; a.stats.bestSpin = 720; b.stats.bestSpin = 540;
  a.look.deck = 'deck-sky'; b.look.deck = 'deck-hot';
  const m = mergeProgress(a, b);
  assert.deepEqual([m.xp, m.stats.distance, m.stats.bestSpin, m.updated], [900, 70, 720, 10]);
  assert.deepEqual(m.parks, ['p1', 'p2', 'p3']);
  assert.deepEqual(m.done, ['flip-1', 'grind-1']);
  assert.deepEqual(m.stars, { p1: ['score', 'trick', 'combo'], p3: ['score'] });
  assert.equal(m.look.deck, 'deck-sky', 'a tie on update time keeps the first (device) look');
  // merging is idempotent and the stats part is order-free
  assert.deepEqual(mergeProgress(m, m), m);
  const ba = mergeProgress(b, a);
  assert.deepEqual([ba.xp, ba.stats, ba.parks.sort(), ba.done.sort()], [m.xp, m.stats, m.parks, m.done]);
  // an old/partial save (no stats, no look, no stars) still merges into a full one
  const old = mergeProgress({ xp: 300, parks: ['p9'] }, freshProgress());
  assert.deepEqual([old.xp, old.parks, old.stats.flips, old.look, old.stars], [300, ['p9'], 0, DEFAULT_LOOK, {}]);
  assert.equal(mergeProgress(null, b), b);
  assert.equal(mergeProgress(a, undefined), a);
});

test('a save survives a JSON round trip unchanged', () => {
  const p = new Progress(null, () => 1734500000000);
  p.combo(9000); p.star('osm:1', 'score'); p.visit('osm:1'); p.event(land({ flips: ['Heelflip'] }, { perfect: true })); p.check();
  p.equip('deck-sky');
  const back = new Progress(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(back.toJSON(), p.toJSON());
  assert.deepEqual([back.level, back.look().deck.id, back.stat('stars')], [p.level, 'deck-sky', 1]);
});

test('gear catalogue: every slot has a starter, level gear sits within 1..40, defaults are starters', () => {
  for (const slot of SLOTS) assert.ok(GEAR.some((g) => g.slot === slot && g.unlock.level === 1), slot);
  for (const g of GEAR) if (g.unlock.level) assert.ok(g.unlock.level >= 1 && g.unlock.level <= MAX_LEVEL, g.id);
  for (const slot of SLOTS) assert.equal(gearById(DEFAULT_LOOK[slot]).unlock.level, 1, slot);
  const stats = new Set([...Object.keys(freshProgress().stats), 'parks', 'stars', 'fullParks', 'pockets', 'owned', 'book', 'circuit', 'rivals', 'gaps', 'overtime', 'stamps', 'bets', 'stickers', 'dailyRun', 'dailyFull', 'medals', 'golds', 'cityMedals', 'cityGolds', 'rankTop', 'titles']);
  for (const a of ACHIEVEMENTS) assert.ok(stats.has(a.stat), `${a.id} tracks unknown stat ${a.stat}`);
});
