// Daily challenge seeding accuracy: the same date gives everyone the same park and goals, in any time zone.
// The pinned challenges below are what players already saw / will see; changing them changes the daily.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSpots } from '../src/world.js';
import { FEATURED } from '../src/featured.js';
import { dayMark, daysDone, joinedDays, longestRun, weekOf, weekHTML, dailyChallenge, parkGoals, dayNumber, dayKey, shiftKey, streak, rng, hashKey, trickMatches, checkGoals, shareText, SESSION_SECONDS, EPOCH } from '../src/daily.js';

// the seven original city spots: pinned dailies keep their courses when special maps are added
const spots = buildSpots().filter((s) => !s.special);
const summary = (c) => [c.number, c.spotId, ...c.goals.map((g) => g.label)].join(' | ');

test('epoch and session length', () => {
  assert.equal(new Date(EPOCH).toISOString(), '2026-12-01T00:00:00.000Z');
  assert.equal(SESSION_SECONDS, 90);
});

test('rng is mulberry32: pinned first values for seed 1', () => {
  const r = rng(1);
  assert.deepEqual([r(), r(), r()], [0.6270739405881613, 0.002735721180215478, 0.5274470399599522]);
  const a = rng(42), b = rng(42);
  for (let i = 0; i < 100; i++) assert.equal(a(), b());
  const r2 = rng(7);
  for (let i = 0; i < 1000; i++) { const v = r2(); assert.ok(v >= 0 && v < 1); }
});

test('hashKey is 32-bit FNV-1a', () => {
  assert.equal(hashKey(''), 2166136261);
  assert.equal(hashKey('a'), 0xe40c292c);       // published FNV-1a test vector
  assert.equal(hashKey('osm:123'), 3882326500);
  assert.equal(hashKey(123), hashKey('123'));
});

test('day numbers across month, year and leap boundaries', () => {
  assert.equal(dayNumber('2026-11-30'), 0);
  assert.equal(dayNumber('2026-12-31'), 31);
  assert.equal(dayNumber('2027-12-01'), 366);
  assert.equal(dayNumber('2028-03-01'), 457);   // 2028 is a leap year: Feb has 29 days
  assert.equal(dayNumber('2028-02-29') + 1, dayNumber('2028-03-01'));
});

test('pinned daily challenges for the city spots', () => {
  assert.equal(summary(dailyChallenge('2026-12-01', spots)), '1 | mini-ramp | Score 5,500 | Land a Coping Slide | Land a 4-trick combo');
  assert.equal(summary(dailyChallenge('2026-12-18', spots)), '18 | spillway | Score 8,000 | Land a Hardflip | Land a 5-trick combo');
  assert.equal(summary(dailyChallenge('2026-12-25', spots)), '25 | mega-ramp | Score 13,000 | Land an Indy Air | Land a 4-trick combo');
  assert.equal(summary(dailyChallenge('2027-01-01', spots)), '32 | vert-yard | Score 7,500 | Land a Varial Kickflip | Land a 3-trick combo');
  assert.equal(summary(dailyChallenge('2027-03-14', spots)), '104 | skyway-bomb | Score 8,500 | Land a 50-50 Grind | Land a 3-trick combo');
});

test('pinned daily challenges for the featured-park pool the game uses', () => {
  const pool = FEATURED.map((f) => ({ ...f, target: 8000 }));   // same pool as main.js
  const a = dailyChallenge('2026-12-18', pool);
  assert.equal(summary(a), `18 | ${a.spotId} | Score 9,500 | Land an Impossible | Land a 5-trick combo`);
  assert.ok(FEATURED.some((f) => f.id === a.spotId));
  assert.deepEqual(dailyChallenge('2026-12-18', pool), a, 'same date → same course');
});

test('goal ranges hold for a whole year of dailies', () => {
  for (let i = 0; i < 366; i++) {
    const c = dailyChallenge(shiftKey('2026-12-01', i), spots);
    const sp = spots.find((s) => s.id === c.spotId);
    const [score, trick, combo] = c.goals;
    assert.equal(score.n % 500, 0);
    assert.ok(score.n >= Math.round(sp.target * 0.8 / 500) * 500 && score.n <= Math.round(sp.target * 1.3 / 500) * 500, `${c.key} score ${score.n}`);
    assert.ok(combo.n >= 3 && combo.n <= 5);
    assert.ok(trick.name && (trick.label.startsWith('Land') || trick.label === 'Bomb a hill'));
    assert.equal(c.number, i + 1);
  }
});

test('the date key is the local calendar date, and stays right across DST changes', () => {
  const tz = process.env.TZ;
  try {
    for (const zone of ['UTC', 'America/Los_Angeles', 'Europe/London', 'Australia/Sydney', 'Pacific/Kiritimati']) {
      process.env.TZ = zone;
      assert.equal(dayKey(new Date(2026, 11, 18, 23, 59)), '2026-12-18', zone);
      assert.equal(dayKey(new Date(2026, 11, 19, 0, 1)), '2026-12-19', zone);
      // walking day by day over both DST switches never skips or repeats a date
      let k = '2026-01-01';
      for (let i = 0; i < 365; i++) { const n = shiftKey(k, 1); assert.equal(dayNumber(n) - dayNumber(k), 1, `${zone} ${k} → ${n}`); k = n; }
      assert.equal(k, '2027-01-01');
      assert.equal(shiftKey('2026-03-08', 1), '2026-03-09');
      assert.equal(shiftKey('2026-11-01', -1), '2026-10-31');
      assert.equal(summary(dailyChallenge('2026-12-18', spots)), '18 | spillway | Score 8,000 | Land a Hardflip | Land a 5-trick combo');
    }
  } finally {
    if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz;
  }
});

test('pinned park goals (stars) per park key', () => {
  assert.deepEqual(parkGoals('osm:123', 8000).goals.map((g) => g.label), ['Score 14,500 in one session', 'Land a Heelflip', 'Land a 5-trick combo']);
  assert.deepEqual(parkGoals('city:harbor-plaza', 8000, 'harbor-plaza').goals.map((g) => g.label), ['Score 11,000 in one session', 'Land a Smith Grind', 'Land a 5-trick combo']);
  // score goal floor of 2000
  for (let i = 0; i < 50; i++) assert.ok(parkGoals('osm:' + i, 100).goals[0].n >= 2000);
});

test('streaks across a month and year end', () => {
  const h = { '2026-12-30': 1, '2026-12-31': 1, '2027-01-01': 1, '2027-01-02': 1 };
  assert.equal(streak(h, '2027-01-02'), 4);
  assert.equal(streak(h, '2027-01-03'), 4, 'today not played yet still shows the streak');
  assert.equal(streak(h, '2027-01-04'), 0);
  assert.equal(streak({}, '2027-01-04'), 0);
});

test('the week of the Daily: Monday first, across a year end and a clock change, with what was done on each day', () => {
  const h = { '2026-12-27': { done: { score: true } }, '2026-12-28': { done: { score: true, trick: true, combo: true } }, '2026-12-31': { done: {} }, '2027-01-01': { done: { trick: true, combo: false } } }, W = weekOf(h, '2027-01-01');
  assert.deepEqual(W.map((q) => q.key), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
  assert.deepEqual(W.map((q) => q.n), [3, null, null, 0, 1, null, null], 'the Sunday before is another week, a day without a goal still counts as played');
  assert.deepEqual(W.map((q) => q.today), [false, false, false, false, true, false, false]); assert.deepEqual(W.map((q) => q.to), [false, false, false, false, false, true, true]);
  for (const [day, from, to] of [['2027-01-04', '2027-01-04', '2027-01-10'], ['2027-01-10', '2027-01-04', '2027-01-10'], ['2027-03-14', '2027-03-08', '2027-03-14'], ['2028-02-29', '2028-02-28', '2028-03-05'], ['2027-11-07', '2027-11-01', '2027-11-07']]) { const w = weekOf({}, day); assert.deepEqual([w[0].key, w[6].key, w.filter((q) => q.today).length, w.find((q) => q.today).key], [from, to, 1, day]); assert.equal(new Set(w.map((q) => q.key)).size, 7); }
  const t = weekHTML(h, '2027-01-01'); assert.match(t, /3 of 7 days played, 4 goals done/); assert.equal((t.match(/class="on"/g) || []).length, 4); assert.equal((t.match(/class="now /g) || []).length, 1); assert.match(weekHTML(undefined, '2027-01-04'), /0 of 7/);
});

test('the days played, as your progress keeps them: marks, joining two devices, the streak from them, the longest run', () => {
  assert.equal(dayMark({}), 8); assert.equal(dayMark({ score: true, combo: true }), 13); assert.equal(dayMark({ score: true, trick: true, combo: true }), 15);
  const n = dayNumber('2027-03-14'), a = { [n]: dayMark({ score: true }), [n - 1]: 8 }, b = { [n]: dayMark({ trick: true }), [n + 1]: 15, 0: 15, x: 9, 7: 3, 8: 99, '-4': 9 }, J = joinedDays(a, b);
  assert.deepEqual(J, { [n - 1]: 8, [n]: 11, [n + 1]: 15 }, 'either has it, and nothing that is none'); assert.deepEqual(joinedDays(b, a), J); assert.deepEqual(joinedDays(J, J), J); assert.deepEqual(joinedDays(), {}); assert.deepEqual(joinedDays(null, 'x'), {});
  assert.deepEqual(daysDone(J), { '2027-03-13': { done: {} }, '2027-03-14': { done: { score: true, trick: true } }, '2027-03-15': { done: { score: true, trick: true, combo: true } } });
  assert.equal(streak(daysDone(J), '2027-03-15'), 3); for (const k of ['2026-12-01', '2027-11-07', '2028-02-29', '2031-12-31']) assert.deepEqual(Object.keys(daysDone({ [dayNumber(k)]: 8 })), [k]);
  assert.equal(longestRun({}), 0); assert.equal(longestRun({ 5: 8, 6: 8, 7: 8, 9: 8, 10: 8 }), 3); const long = Object.fromEntries(Array.from({ length: 500 }, (_, i) => [i + 1, 8])); assert.equal(Object.keys(joinedDays(long)).length, 400); assert.equal(longestRun(long), 400); assert.ok(joinedDays(long)[500]);
});

test('trick goal matching edge cases', () => {
  assert.ok(trickMatches('360 Kickflip', '360'));
  assert.ok(!trickMatches('Air 360', '36'));
  assert.ok(trickMatches('Air 540 Melon', '540'));
  assert.ok(trickMatches('Nosegrind', 'Grind'));
  assert.ok(trickMatches('Coping 50-50', 'Grind'));
  assert.ok(trickMatches('Bluntslide', 'Slide'));
  assert.ok(trickMatches('Varial Kickflip Indy', 'Varial Kickflip'));
  assert.ok(!trickMatches('Varial Heelflip', 'Varial Kickflip'));
  assert.ok(trickMatches('Melon Grab', 'Melon Grab'));
  assert.ok(!trickMatches('Indy Grab', 'Melon Grab'));
});

test('a session: goals complete in order, then the share card', () => {
  const ch = dailyChallenge('2026-12-18', spots);          // spillway: 8,000 · Hardflip · 5-trick combo
  const done = {};
  assert.deepEqual(checkGoals(ch, done, { kind: 'trick', name: 'Kickflip' }, 7999), []);
  assert.deepEqual(checkGoals(ch, done, { kind: 'trick', name: '180 Hardflip' }, 7999), ['trick']);
  assert.deepEqual(checkGoals(ch, done, { kind: 'bank', count: 4 }, 8000), ['score']);
  assert.deepEqual(checkGoals(ch, done, { kind: 'bank', count: 5 }, 8000), ['combo']);
  assert.deepEqual(checkGoals(ch, done, { kind: 'bank', count: 9 }, 99999), [], 'each goal completes once');
  assert.equal(shareText(ch, { score: 8000, done, bestCombo: { label: 'Kickflip + Manual', value: 2400 }, streak: 1 }),
    'Kickline Daily #18 · Spillway\n8,000 pts ■■■\nBest combo: Kickflip + Manual (2,400)');
});
