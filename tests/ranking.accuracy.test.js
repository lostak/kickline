// The world ranking over the Opens and the monthly Final (src/ranking.js): the sums by hand, that you climb and never fall, where the Final is, who
// skates it, and that the best runs our own riders made at the Opens win it, but not every time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COUNT, Final, POINTS, climbed, finalAt, finalNow, finalists, joinedFinals, monthOf, rankOf, rankingOf } from '../src/ranking.js';
import { FIELD, Open, RUNS, rivalRun } from '../src/contest.js';
import { openCard, openResult, rankTable } from '../src/contestui.js';
import { RIVALS } from '../src/rivals.js';
import { STOPS, stopOf } from '../src/tour.js';
import { Progress, mergeProgress } from '../src/progress.js';
import { rng } from '../src/daily.js';
const had = (n, p) => Object.fromEntries(STOPS.slice(0, n).map((q) => [q.id, [p, 70]])), pts = (h) => rankingOf(h).find((q) => q.you).points;

test('points: by place, your ten best count, and every Open hands out the same points', () => {
  assert.equal(POINTS.length, FIELD); for (let i = 1; i < FIELD; i++) assert.ok(POINTS[i] < POINTS[i - 1]);
  assert.equal(pts({}), 0); assert.equal(pts({ venice: [1, 80], stoner: [3, 60], livi: [8, 20] }), 100 + 65 + 20); assert.equal(pts(had(COUNT + 5, 2)), COUNT * 80); assert.equal(pts({ ...had(COUNT + 5, 5), venice: [1, 80] }), 100 + 9 * 45);
  const R = rankingOf({}); assert.equal(R.length, RIVALS.length + 1); assert.deepEqual(R.map((q) => q.place), R.map((q, i) => i + 1)); for (let i = 1; i < R.length; i++) assert.ok(R[i - 1].points >= R[i].points); assert.ok(R[R.length - 1].you, 'you start at the bottom');
  assert.equal(R.filter((q) => !q.you).reduce((n, q) => n + q.opens, 0), STOPS.length * (FIELD - 1), 'seven of them at every Open'); assert.deepEqual(rankingOf({}), R, 'the same every time');
  const W = rankingOf({ venice: [1, 80] }); for (const q of W) if (!q.you) assert.ok(q.points <= R.find((r) => r.id === q.id).points, `${q.name} gains nothing from your win`);
});

test('a better place never costs you one in the world, and the way up is worth skating', () => {
  const r = rng(7); for (let k = 0; k < 60; k++) { const h = {}; for (const q of STOPS) if (r() < 0.5) h[q.id] = [1 + Math.floor(r() * 8), 50]; const id = STOPS[Math.floor(r() * STOPS.length)].id, was = h[id] ? h[id][0] : 9; if (was === 1) continue; assert.ok(rankOf({ ...h, [id]: [was - 1, 50] }) <= rankOf(h), id); }
  assert.equal(rankOf({}), 11); assert.ok(rankOf(had(1, 1)) > FIELD, 'one win is not the Final'); assert.ok(rankOf(had(10, 5)) <= FIELD, 'ten fair contests are'); assert.ok(rankOf(had(10, 3)) >= 4); assert.equal(rankOf(had(10, 1)), 1, 'ten wins lead it');
});

test('the Final: another city every month, once round the tour before one comes back', () => {
  const at = Array.from({ length: STOPS.length }, (_, i) => finalAt(`${2027 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`)); assert.equal(new Set(at).size, STOPS.length); assert.ok(at.every((id) => stopOf(id))); assert.ok(stopOf(finalAt('2026-12')), 'a clock that is wrong');
  assert.equal(monthOf('2027-01-31'), '2027-01'); for (const bad of ['', '2027-13-01', '2027-1-1', 'x']) assert.equal(monthOf(bad), '');
  const F = finalNow(had(10, 4), { '2027-02': [1, 81], '2027-03': [2, 70] }, '2027-02-28'); assert.deepEqual([F.month, F.park, F.name, F.in, F.place, F.mine, F.titles], ['2027-02', finalAt('2027-02'), 'February Final', true, 7, [1, 81], 1]);
  const N = finalNow(had(3, 1), {}, '2027-01-02'); assert.equal(N.in, false); assert.equal(N.need, N.rows[7].points - 300); assert.ok(rankOf({ ...had(3, 1), kona: [1, 80], livi: [1, 80], denver: [1, 80] }) <= 8);
  assert.equal(finalNow({}, null, 'nonsense').month, '');
});

test('the eight: you and the best seven of the others, and it can be won, but not by anybody', () => {
  const h = had(10, 4), F = new Final('2027-02', h, rng(3)); assert.equal(F.id, finalAt('2027-02')); assert.equal(F.title, 'February Final'); assert.equal(F.all.length, FIELD); assert.ok(F.all[0].you && F instanceof Open);
  assert.deepEqual(F.all.slice(1).map((q) => q.id), rankingOf(h).filter((q) => !q.you).slice(0, 7).map((q) => q.id)); const M = finalists(h); for (let i = 1; i < M.length; i++) assert.ok(M[i].mean < M[i - 1].mean);
  const odds = (best) => { const r = rng(11); let won = 0; for (let i = 0; i < 1500; i++) { const lead = Math.max(...M.map((q) => Math.max(...Array.from({ length: RUNS }, () => rivalRun(q, r))))); if (best > lead) won++; } return won / 1500; };
  assert.ok(odds(72) < 0.02, `72: ${odds(72)}`); assert.ok(odds(78) > 0.4 && odds(78) < 0.8, `78: ${odds(78)}`); assert.ok(odds(81.7) > 0.97, `81.7: ${odds(81.7)}`);      // (our riders' best runs at the Opens: 75 to 82, fixtures/opentakes.js)
});

test('kept with your progress: the better place and run of each month, on both devices, and what it pays', () => {
  assert.deepEqual(joinedFinals({ '2027-01': [3, 70], junk: [1, 99], '2027-02': [0, 5] }, { '2027-01': [5, 74.26], '2027-03': [1, 80] }), { '2027-01': [3, 74.3], '2027-03': [1, 80] });
  const P = new Progress(null, () => 1), Q = new Progress(null, () => 1); for (const q of STOPS.slice(0, 10)) P.opened(q.id, 1, 80); assert.equal(P.stat('rankTop'), 11); assert.equal(Q.stat('rankTop'), 0); Q.opened('venice', 8, 20); assert.equal(Q.stat('rankTop'), 12 - rankOf({ venice: [8, 20] }));
  const xp = P.xp; assert.equal(P.finaled('2027-01', 4, 70), true); assert.equal(P.finaled('2027-01', 6, 71), false); assert.equal(P.xp - xp, 100); assert.equal(P.finaled('2027-01', 1, 82), true); assert.equal(P.xp - xp, 1000); assert.equal(P.stat('titles'), 1);
  assert.deepEqual(mergeProgress(P.d, Q.d).finals, { '2027-01': [1, 82] }); assert.deepEqual(mergeProgress(P.d, { ...Q.d, finals: undefined }).finals, { '2027-01': [1, 82] }, 'progress from before this');
});

test('what you read: the table with the line under eighth, what you still need, and the climb', () => {
  const out = rankTable(finalNow(had(3, 1), {}, '2027-01-02')), need = finalNow(had(3, 1), {}, '2027-01-02').need; assert.equal((out.match(/<li/g) || []).length, 11); assert.equal((out.match(/ cut"/g) || []).length, 1); assert.ok(out.includes(`You need ${need} more points.`) && !out.includes('data-final')); assert.ok(rankTable(finalNow({}, {}, '2027-01-02')).includes('Skate an Open of the World Tour to get on the board'));
  const inn = finalNow(had(10, 2), {}, '2027-01-02'); assert.match(rankTable(inn), /January Final.*You are 5th, so you are in\..*data-final/s); assert.match(openCard({ medals: 10, golds: 0, total: 38, next: 'kona', offer: 'kona', city: { medals: 0 } }, inn), /10 of 38 medals · 5th in the world\. You are in the January Final, in .*data-final/s);
  const done = finalNow(had(10, 2), { '2027-01': [2, 77] }, '2027-01-02'); assert.match(rankTable(done), /You came 2nd with 77\.0/); assert.ok(!openCard({ medals: 10, golds: 0, total: 38, next: 'kona', offer: 'kona', city: { medals: 0 } }, done).includes('data-final'));
  assert.equal(climbed(11, 11), ''); assert.equal(climbed(9, 8), 'That makes you 8th in the world, and you are in the Final.'); assert.equal(climbed(5, 3), 'That makes you 3rd in the world.');
  const F = new Final('2027-01', had(10, 1), rng(1)); F.run.over = true; F.close(); assert.match(openResult(F, null, climbed(5, 3)), /That makes you 3rd in the world\./); for (const q of F.all) q.runs = q.you ? [80] : [20]; F.n = 3; assert.match(openResult(F), /You won the January Final/);
});
