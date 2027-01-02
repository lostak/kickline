// The Opens (contest.js): what each judge counts, how five marks make a score, who stands where, and that a rider on the real physics can win every one of them
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { FALL, FIELD, FINAL, FIRST, JUDGES, LAST, Open, QUIET, RUNS, Run, SECS, SWING, dropped, fieldOf, joined, kindsOf, nameOf, nth, rivalRun, Runs, scoreOf, standing, verdict } from '../src/contest.js';
import { openCard, openClock, openLines, openList, openMini, openResult } from '../src/contestui.js';
import { STOPS } from '../src/tour.js';
import { RIVALS } from '../src/rivals.js';
import { ACHIEVEMENTS, Progress, freshProgress, gearById, mergeProgress } from '../src/progress.js';
import { rng } from '../src/daily.js';
import { scoreGrind } from '../src/tricks.js';
import { find, run } from './circuitbot.js';
import { OPENTAKES } from './fixtures/opentakes.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`), of = (R, id) => R.marks[JUDGES.findIndex((j) => j.id === id)];
const ride = (R, secs, riding = false, dt = 1 / 120) => { const out = []; for (let t = 0; t < secs - 1e-9 && !R.over; t += dt) { const e = R.tick(dt, riding); if (e) out.push(e); } return out; };

test('a run is 45 seconds; a line that is open at the horn may still land, for 8 seconds at most', () => {
  const R = new Run(); assert.deepEqual(ride(R, 60), ['over']); near(R.t, SECS, 0.02); assert.equal(R.score, 0); assert.deepEqual(R.marks, [0, 0, 0, 0, 0]);
  const Q = new Run(); assert.deepEqual(ride(Q, 46, true), ['horn']); assert.ok(Q.buzzer); Q.trick({ name: 'Kickflip', points: 480 }); assert.equal(Q.tricks, 1); assert.deepEqual(ride(Q, 1, false), ['over']); Q.trick({ name: 'Heelflip', points: 480 }); assert.equal(Q.tricks, 1, 'too late');
  const Z = new Run(); ride(Z, 99, true); assert.ok(Z.over); near(Z.t, SECS + LAST, 0.05);
});
test('each judge counts one thing', () => {
  const R = new Run(); R.trick({ name: 'Kickflip', points: 560 }, 0, 0); R.trick({ name: 'Fakie Kickflip', points: 560 }, 1, 1); assert.equal(R.seen.kinds, 1 + 1.5, 'the stance does not make it another trick'); near(R.seen.hard, 168); assert.equal(R.seen.park, 1);
  for (const n of ['Heelflip', 'Tre Flip', 'Hardflip', 'Laser Flip']) R.trick({ name: n, points: 560 }, 0, 0); near(R.seen.hard, 560); assert.equal(of(R, 'hard'), 50, 'five tricks of its measure are half way'); const was = of(R, 'kinds');
  R.trick({ ...scoreGrind('50-50 Grind', 2) }, 30, 0); assert.ok(of(R, 'kinds') > was); near(R.seen.big, 0.8); assert.equal(R.seen.park, 2); R.trick({ name: 'Manual', points: 900, time: 9 }, 30, 0); near(R.seen.big, 0.8, 1e-9);
  for (const h of [1, 3, 2, 0.5]) R.trick({ name: '180', points: 100, height: h }); near(R.seen.big, 0.5 * 3 + 0.3 * 2 + 0.2 * 1 + 0.8);
  const F = new Run(); ride(F, 5); assert.equal(F.seen.flow, 0, 'rolling up to the first one is nothing yet'); F.trick({ name: 'Kickflip', points: 1 }); ride(F, 10); near(F.seen.flow, QUIET / SECS, 0.001); ride(F, 9, true); near(F.seen.flow, (QUIET + 9) / SECS, 0.001);
});
test('kinds of skating, by the name of the trick', () => {
  assert.deepEqual(kindsOf('BS 180 Kickflip Indy Grab').sort(), ['flip', 'grab', 'spin']); assert.deepEqual(kindsOf('FS 50-50 Grind'), ['rail']); assert.deepEqual(kindsOf('Manual'), ['manual']); assert.deepEqual(kindsOf('Rock to Fakie'), ['lip']); assert.deepEqual(kindsOf('Full Cab'), ['spin']); assert.deepEqual(kindsOf('Ollie'), []); assert.deepEqual(kindsOf('Boardslide'), ['rail']);
});
test('a slam costs six points with every judge, never below nothing', () => {
  const R = new Run(); for (const [i, n] of ['Kickflip', 'Heelflip', 'Tre Flip', '360', 'Hardflip'].entries()) R.trick({ name: n, points: 900, height: 2 }, i * 20, 0); ride(R, 30, true); const M = R.marks; R.fall(); R.marks.forEach((m, i) => near(m, Math.max(0, M[i] - FALL), 0.11)); for (let i = 0; i < 30; i++) R.fall(); assert.ok(R.marks.every((m) => m === 0)); assert.equal(R.score, 0);
});
test('the highest and the lowest are dropped and the other three make the score', () => {
  assert.equal(scoreOf([90, 10, 60, 70, 80]), 70); assert.deepEqual(dropped([90, 10, 60, 70, 80]), [1, 0]); assert.equal(scoreOf([50, 50, 50, 50, 50]), 50); assert.equal(new Set(dropped([50, 50, 50, 50, 50])).size, 2); assert.equal(scoreOf([0, 0, 0, 0, 100]), 0, 'one thing done well is not a run');
});
test('the field: seven rivals at every park, the same ones every time, better along the tour', () => {
  let was = 0; for (const [i, q] of STOPS.entries()) { const F = fieldOf(q.id); assert.equal(F.length, FIELD - 1); assert.equal(new Set(F.map((r) => r.id)).size, FIELD - 1); assert.deepEqual(F, fieldOf(q.id)); for (const r of F) assert.ok(RIVALS.some((k) => k.name === r.name)); for (let k = 1; k < F.length; k++) assert.ok(F[k].mean < F[k - 1].mean); assert.ok(F[0].mean >= was); was = F[0].mean; if (!i) assert.equal(was, FIRST); }
  assert.equal(was, FINAL); assert.ok(new Set(STOPS.map((q) => fieldOf(q.id)[0].id)).size >= 4, 'not the same favorite everywhere');
  const q = fieldOf('venice')[0], r = rng(5), N = Array.from({ length: 4000 }, () => rivalRun(q, r)), slams = N.filter((v) => v < q.mean - SWING - 0.1).length / N.length; near(slams, 1 - q.sure, 0.03); assert.ok(Math.max(...N) <= q.mean + SWING && Math.min(...N) > 0);
});
test('three runs, the best one counts, and equal best runs are split by the next best', () => {
  const O = new Open('denver', rng(3)); assert.equal(O.close().every((q) => !q.runs.length), true, 'not before your run is over');
  const scores = []; for (let n = 0; n < RUNS; n++) { const R = O.run; for (const [i, k] of ['Kickflip', 'Heelflip', 'Tre Flip', '360', 'Hardflip', '180'].slice(0, 2 + n).entries()) R.trick({ name: k, points: 700, height: 1 + n }, i * 20, 0); ride(R, 99); scores.push(R.score); const T = O.close(); assert.equal(T.length, FIELD); assert.ok(T.every((q) => q.runs.length === n + 1)); assert.deepEqual(T.map((q) => q.place), [1, 2, 3, 4, 5, 6, 7, 8]); for (let i = 1; i < 8; i++) assert.ok(T[i].best <= T[i - 1].best); assert.equal(O.best, Math.max(...scores)); O.close(); assert.equal(O.all[0].runs.length, n + 1, 'once'); O.next(); }
  assert.ok(O.done && O.run.over); assert.ok(scores[2] > scores[0]);
  O.all = [{ id: 'you', you: true, runs: [70, 10, 20] }, { id: 'a', runs: [70, 30, 1] }, { id: 'b', runs: [69, 69, 69] }]; assert.deepEqual(O.table.map((q) => q.id), ['a', 'you', 'b']); O.all[1].runs = [20, 70, 10]; assert.equal(O.place, 1, 'dead level goes to you');
});

// a rider of the real physics at every park, who lands many tricks (tests/fixtures/opentakes.js: whose hands win it)
const NAMES = ['Kickflip', 'Heelflip', 'Pop Shove-it', '180', '360 Shove-it', 'Varial Kickflip', 'Hardflip', 'Tre Flip', 'Laser Flip', 'Impossible', 'Indy Grab', 'Melon Grab', 'Method Grab', '180 Kickflip', 'Japan Grab', 'Stalefish Grab', 'Double Kickflip', '180 Indy Grab', 'Nightmare Flip', '360', '50-50 Grind', 'Nosegrind', 'Boardslide'];
export function skate(id, seed, names = NAMES) {
  const R = new Run(), mix = names.map(find); let p; run(id, { goals: [{ id: 'score', type: 'score', n: 1e9 }, { id: 'trick', type: 'trick', name: 'Kickflip' }, { id: 'combo', type: 'combo', n: 99 }] }, seed * 7919, { secs: SECS + LAST + 1, mix, once: true, landed: (t) => R.trick(t, p.pos.x, p.pos.z), tap: (s, t, e, c) => { p = s; for (const v of e) if (v.type === 'bail') R.fall(); R.tick(1 / 120, c.tricks.length > 0 || !s.grounded); return R.over; } }); return R;
}
test('every Open can be won: a rider on the real physics beats the best run its favorite is good for', { timeout: 200000 }, () => {
  assert.deepEqual(Object.keys(OPENTAKES).sort(), STOPS.map((q) => q.id).sort());
  for (const q of STOPS) { const R = skate(q.id, OPENTAKES[q.id]), top = fieldOf(q.id)[0]; assert.ok(R.score > top.mean + SWING, `${q.id}: ${R.score} for ${top.name}'s ${top.mean + SWING}`); }
});
test('one trick over and over, in one corner, wins nothing', () => {
  const R = new Run(); for (let t = 0; t < 45; t += 2) { ride(R, 2, true); R.trick({ name: 'Kickflip', points: 700, height: 1 }, 0, 0); } assert.ok(R.score < FIRST - 15, `${R.score}`);
});

test('what you have: the best place and the best run at each, merged from two devices, and junk left out', () => {
  assert.deepEqual(joined({ venice: [3, 61.2], kona: [9, 50], nowhere: [1, 90], denver: 'x' }, { venice: [5, 70.04], livi: [1, 88] }), { venice: [3, 70], livi: [1, 88] });
  const S = standing({ venice: [1, 70], stoner: [3, 60], vanshb: [4, 50] }); assert.deepEqual([S.medals, S.golds, S.next, S.skated, S.total], [2, 1, 'vanshb', 3, STOPS.length]); assert.equal(standing(Object.fromEntries(STOPS.map((q) => [q.id, [1, 80]]))).next, ''); assert.equal(standing(Object.fromEntries(STOPS.map((q) => [q.id, [q.id === 'kona' ? 2 : 1, 80]]))).next, 'kona');
  const P = new Progress(null, () => 1); assert.equal(P.opened('venice', 5, 40), true); assert.equal(P.opened('venice', 6, 45), false); assert.deepEqual(P.d.opens.venice, [5, 45]); const xp = P.xp; P.opened('venice', 1, 80); assert.equal(P.xp - xp >= 360, true); assert.equal(P.stat('medals'), 1); assert.equal(P.stat('golds'), 1);
  for (const q of STOPS) P.opened(q.id, 1, 80); assert.equal(P.stat('golds'), STOPS.length); for (const id of ['open-1', 'open-10', 'open-gold']) assert.ok(ACHIEVEMENTS.some((a) => a.id === id)); for (const id of ['wheels-medal', 'deck-open']) assert.ok(gearById(id)); assert.deepEqual(mergeProgress(JSON.parse(JSON.stringify(P.d)), freshProgress()).opens.venice, [1, 80]);
});
test('what it says', () => {
  assert.equal(nameOf('venice'), 'Venice Open'); assert.equal(nameOf('prado'), 'Marseille Open'); assert.deepEqual([1, 2, 3, 4, 8].map(nth), ['1st', '2nd', '3rd', '4th', '8th']);
  assert.match(openCard(standing({})), /Five judges, 3 runs of 45 seconds.*data-open="venice">Venice Open/); assert.match(openCard(standing({ venice: [1, 70] })), new RegExp(`1 of ${STOPS.length} medals, 1 gold.*data-open="stoner"`)); const L = openList(standing({ venice: [2, 70], stoner: [6, 31] })); assert.equal(L.match(/data-open=/g).length, STOPS.length); assert.match(L, /op-m2/); assert.match(L, /6th/);
  const O = new Open('venice', rng(1)); for (const [i, n] of ['Kickflip', 'Heelflip', 'Tre Flip'].entries()) O.run.trick({ name: n, points: 500, height: 1 }, i * 9, 0); assert.match(openLines(O), /Run 1 of 3<\/li>(<li class="op-j">.*){5}$/); assert.match(openMini(O), /^Run 1\/3 <i>\d+\.\d<\/i>$/); O.run.left = 3.01; assert.deepEqual(openClock(O.run), { text: '3.1', cls: 'ot-low' });
  ride(O.run, 50); O.close(); const H = openResult(O); assert.equal(H.match(/<li class="off"/g).length, 2); assert.equal(H.match(/<em>\d<\/em>/g).length, 8); assert.match(H, /class="you"/); assert.ok(!/op-end/.test(H)); O.next(); assert.match(openLines(O), /Run 2 of 3 · your best .*To beat: /); ride(O.run, 50); O.close(); O.next(); ride(O.run, 50); O.close(); assert.match(openResult(O, [1, 90]), /op-end.*Your 1st place here stays yours/); assert.match(verdict(O.run), /Nothing landed/);
  const S = new Run(); S.trick({ name: 'Kickflip', points: 500 }); for (let i = 0; i < 4; i++) S.fall(); assert.match(verdict(S), /4 slams cost you 24 points/); assert.match(verdict(S), / was the best of it\./, 'no praise for a poor mark');
});

test('with friends, one run follows another: each starts with its first trick, lasts as long as at an Open, and the best one stays', () => {
  const R = new Runs('r1'), go = (secs, riding = false) => { for (let t = 0; t < secs - 1e-9; t += 0.05) { const e = R.tick(0.05, riding); if (e) return e; } return null; };
  assert.equal(go(60), null, 'nothing starts by itself'); assert.equal(R.says, 'a trick starts your run'); R.fall(); assert.equal(R.n, 0);
  R.trick({ name: 'Kickflip', points: 400, height: 1.2 }, 0, 0); assert.match(R.says, /^run 1: 45 s, \d/); assert.equal(go(20), null); R.trick({ name: 'Heelflip', points: 400, height: 1 }, 20, 0); const one = go(30); assert.ok(one && one.n === 1 && one.best && one.score > 0 && one.score === R.best, JSON.stringify(one));
  // (the same run, seen by the Run an Open has)
  const S = new Run(); S.trick({ name: 'Kickflip', points: 400, height: 1.2 }, 0, 0); ride(S, 20, false, 0.05); S.trick({ name: 'Heelflip', points: 400, height: 1 }, 20, 0); ride(S, 30, false, 0.05); near(one.score, S.score);
  R.trick({ name: 'Ollie', points: 50, height: 0.4 }, 0, 0); R.fall(); R.fall(); const two = go(50); assert.ok(two.n === 2 && !two.best && R.best === one.score && JUDGES.some((j) => j.low === two.say), JSON.stringify(two));
  // the round's clock runs out in the middle of one: what it has is what counts
  for (const n of ['Tre Flip', '360', 'Indy Grab', '50-50 Grind', 'Manual', 'Hardflip']) { R.trick({ name: n, points: 900, height: 2, time: 1 }, R.n * 9, 9 * n.length); go(2); } const so = R.run.score, three = R.close(); near(three.score, so); assert.ok(three.best && R.close() === null && R.run === null);
  // and so it is with few frames a second, where none falls into the last 0.4 s; a trick after that starts nothing
  for (const late of [[{ phase: 'live', left: 300 }], [{ phase: 'live', left: 900 }, { phase: 'scoring', left: 0 }]]) {
    const L = new Runs('r2'); L.trick({ name: 'Kickflip', points: 400, height: 1.2 }, 0, 0); const mark = L.run.score, got = late.map((on) => L.beat(on, 0.9)); assert.equal(got.pop().score, mark); assert.deepEqual(got.filter(Boolean), []);
    assert.equal(L.beat({ phase: 'scoring', left: 0 }, 0.9), null); L.trick({ name: 'Heelflip', points: 400, height: 1 }, 1, 0); assert.equal(L.run, null); assert.equal(L.n, 1);
  }
  // a phone that gets a frame every three seconds: its run ends while the others still listen; one with sixty a second goes on to the last 0.4 s
  for (const [every, from, to] of [[3000, 1, 4500], [1000, 1, 1500], [16, 380, 400]]) { const L = new Runs('r3'); let at = null; for (let left = 20001; left > 0 && at === null; left -= every) { if (left < 20000 && !L.run) L.trick({ name: 'Kickflip', points: 400, height: 1.2 }, 0, 0); if (L.beat({ phase: 'live', left }, 0.001)) at = left; } assert.ok(at >= from && at < to, `every ${every} ms: over with ${at} ms to go`); }
});

test("in the app's menu every card of the day goes under the story, the Opens too", () => {
  const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8'), moved = read('../src/main.js').match(/const day = \[([^\]]+)\]/)[1];
  const cards = [...read('../index.html').matchAll(/<div class="daily" id="(\w+)">/g)].map((m) => m[1]); assert.ok(cards.length >= 7);
  for (const id of cards) assert.ok(moved.includes(`$('${id}')`), id);
});
