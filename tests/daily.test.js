import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSpots } from '../src/world.js';
import { dailyChallenge, dayNumber, checkGoals, shareText, streak, trickMatches, shiftKey, dayKey } from '../src/daily.js';

// the seven original city spots: pinned dailies keep their courses when special maps are added
const spots = buildSpots().filter((s) => !s.special);

test('day numbers count from 1 Dec 2026', () => {
  assert.equal(dayNumber('2026-12-01'), 1);
  assert.equal(dayNumber('2026-12-11'), 11);
  assert.equal(dayNumber('2027-01-01'), 32);
});

test('daily challenge is deterministic and varies by day', () => {
  const a = dailyChallenge('2026-12-11', spots), b = dailyChallenge('2026-12-11', spots);
  assert.deepEqual(a, b);
  const seen = new Set();
  for (let i = 0; i < 30; i++) seen.add(dailyChallenge(shiftKey('2026-12-01', i), spots).spotId);
  assert.ok(seen.size >= 4, 'spots rotate');
  assert.equal(a.goals.length, 3);
});

test('trick goal matching', () => {
  assert.ok(trickMatches('360 Kickflip Indy', '360 Kickflip'));
  assert.ok(trickMatches('Double Kickflip', 'Kickflip'));
  assert.ok(!trickMatches('Heelflip', 'Kickflip'));
  assert.ok(trickMatches('Air 540', '540'));
  assert.ok(!trickMatches('Air 1540', '540'));
  assert.ok(trickMatches('Coping 50-50', 'Coping 50-50'));
});

test('goals complete from events', () => {
  const ch = dailyChallenge('2026-12-11', spots);
  const done = {};
  const tg = ch.goals.find((g) => g.type === 'trick');
  assert.deepEqual(checkGoals(ch, done, { kind: 'trick', name: tg.name }, 0), ['trick']);
  assert.deepEqual(checkGoals(ch, done, { kind: 'bank', count: 9 }, 999999), ['score', 'combo']);
  assert.deepEqual(checkGoals(ch, done, null, 999999), []);
});

test('share text and streaks', () => {
  const ch = dailyChallenge('2026-12-11', spots);
  const t = shareText(ch, { score: 12345, done: { score: true }, bestCombo: { label: 'Ollie + Kickflip', value: 1200 }, streak: 3 });
  assert.match(t, /Kickline Daily #11/);
  assert.match(t, /12,345 pts ■□□/);
  assert.match(t, /3-day streak/);
  const h = { '2026-12-09': 1, '2026-12-10': 1, '2026-12-11': 1, '2026-12-07': 1 };
  assert.equal(streak(h, '2026-12-11'), 3);
  assert.equal(streak(h, '2026-12-12'), 3);
  assert.equal(streak(h, '2026-12-13'), 0);
  assert.equal(shiftKey('2026-12-31', 1), '2027-01-01');
  assert.match(dayKey(new Date(2026, 0, 5)), /^2026-01-05$/);
});
