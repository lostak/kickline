// Overtime: what the clock does, to the tenth, and that its stars can be earned on every built-in map by a rider on the real physics
import test from 'node:test';
import assert from 'node:assert/strict';
import { Overtime, START, CAP, LAST, STARS, MAPS, starsFor, speedAt, trickSecs, lineSecs, clockText, joined, standing, nameOf } from '../src/overtime.js';
import { overCard, overList, overResult, clockFace, runLines, runMini } from '../src/overtimeui.js';
import { Progress, mergeProgress, freshProgress, ACHIEVEMENTS, gearById } from '../src/progress.js';
import { run, find } from './circuitbot.js';
import { stopAt } from '../src/circuit.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);
const ride = (R, secs, riding = false, dt = 1 / 120) => { const out = []; for (let t = 0; t < secs - 1e-9 && !R.over; t += dt) { const e = R.tick(dt, riding); if (e) out.push(e); } return out; };

test('with no tricks the run is exactly the 30 seconds on the clock', () => {
  const R = new Overtime(), ev = ride(R, 60); near(R.t, START, 0.02); assert.ok(R.over); assert.deepEqual(ev.at(-1), 'over'); assert.equal(R.stars, 0); assert.equal(R.tick(1), null);
});
test('the clock runs 15% faster for every half minute you last', () => {
  assert.deepEqual([0, 29.9, 30, 59.9, 60, 120].map((t) => Math.round(speedAt(t) * 100)), [100, 100, 115, 115, 130, 160]);
  const R = new Overtime(); R.t = 60; R.left = 20; ride(R, 10); near(R.left, 20 - 13, 0.02); near(R.t, 70, 0.01);
});
test('a new trick is worth 0.8 s and its points / 400, at most 4 s; the same again half, and half again', () => {
  near(trickSecs(480), 2); near(trickSecs(0), 0.8); near(trickSecs(5000), 4); near(trickSecs(480, 1), 1); near(trickSecs(480, 2), 0.5);
  const R = new Overtime(); R.left = 10;
  near(R.trick('Kickflip', 480).secs, 2); near(R.left, 12); const again = R.trick('Fakie Kickflip', 480); near(again.secs, 1); assert.equal(again.fresh, false);        // (the stance does not make it another trick)
  assert.equal(R.trick('Heelflip', 480).fresh, true); near(R.left, 15); assert.equal(R.used.size, 2); assert.equal(R.tricks, 3);
});
test('one trick over and over can never buy more than twice its first time', () => {
  const R = new Overtime(); R.left = 1; for (let i = 0; i < 500; i++) R.trick('Kickflip', 480); assert.ok(R.left < 5 + 1e-6, String(R.left));
});
test('a banked line adds half a second for each trick after the first, 5 s at most, and the clock never holds more than its most', () => {
  assert.deepEqual([0, 1, 2, 5, 11, 40].map(lineSecs), [0, 0, 0.5, 2, 5, 5]);
  const R = new Overtime(); R.left = 20; assert.equal(R.bank(1), 0); near(R.bank(5), 2); near(R.left, 22); R.left = CAP - 1; near(R.bank(20), 1); assert.equal(R.left, CAP); assert.equal(R.longest, 20); near(R.won, 3);
});
test('at zero a run goes on only while you are in the air or a line is open, and a landed trick saves it', () => {
  const R = new Overtime(); R.left = 0.1; const ev = ride(R, 3, true); assert.deepEqual(ev, ['buzzer']); assert.ok(R.buzzer && !R.over); const t = R.t;
  const k = R.trick('Kickflip', 480); assert.equal(k.saved, true); near(R.left, 2); assert.ok(!R.buzzer); near(R.t, t);      // (the time at zero is not time lasted)
  R.left = 0.01; ride(R, 1, true); assert.equal(R.tick(1 / 120, false), 'over');
  const Q = new Overtime(); Q.left = 0.01; ride(Q, LAST + 1, true); assert.ok(Q.over); assert.equal(Q.trick('Kickflip', 480), null); assert.equal(Q.bank(4), 0);
});
test('stars for 1:00, 1:30 and 2:00, told once each', () => {
  assert.deepEqual([0, 59.9, 60, 89, 90, 119, 120, 999].map(starsFor), [0, 0, 1, 1, 2, 2, 3, 3]); assert.deepEqual(STARS.map(clockText), ['1:00', '1:30', '2:00']);
  const R = new Overtime(); let n = 0; for (let i = 0; i < 130 * 60; i++) { R.left = 20; if (R.tick(1 / 60) === 'star') n++; } assert.equal(n, 3);
});

test('on every built-in map a rider with many tricks earns all three stars, and one without variety does not get far', { timeout: 120000 }, () => {
  const names = ['Kickflip', 'Heelflip', 'Pop Shove-it', '180', '360 Shove-it', 'Varial Kickflip', 'Varial Heelflip', 'Hardflip', 'Tre Flip', 'Laser Flip', 'Impossible', 'Indy Grab', 'Melon Grab', 'Method Grab', '180 Kickflip', '180 Heelflip', 'Japan Grab', 'Nosegrab', 'Stalefish Grab', 'Double Kickflip', '180 Hardflip', '180 Varial Kickflip', '180 Varial Heelflip', '180 Pop Shove-it', '180 Indy Grab', '180 Tre Flip', 'Nightmare Flip', 'Dolphin Flip', '360'];
  const many = names.map(find), two = many.slice(0, 2);
  const go = (m, seed, mix) => { const R = new Overtime(), k = MAPS.indexOf(m); run(m, stopAt(k < 13 ? k + 1 + 13 * (seed % 3) : 40 + (seed % 3)), seed * 7919, { secs: 400, mix, once: true, landed: (t) => R.trick(t.name, t.points), banked: (r) => R.bank(r.count), tap: (s, t, e, c) => { R.tick(1 / 120, c.tricks.length > 0 || !s.grounded); return R.over; } }); return R.t; };
  let wide = 0, narrow = 0;
  for (const m of MAPS) { let best = 0, seed = 0; while (best < STARS[2] && seed < 60) best = Math.max(best, go(m, ++seed, many)); assert.ok(best >= STARS[2], `${m}: ${best.toFixed(0)} s`); }
  for (let seed = 2; seed <= 12; seed += 2) { wide += go('harbor-plaza', seed, many); narrow += go('harbor-plaza', seed, two); } assert.ok(wide > narrow * 1.15, `${wide} ${narrow}`);
});

test('what you have: the longest run at each place is kept, merged from two devices, and junk is left out', () => {
  assert.deepEqual(joined({ 'mini-ramp': 61.9, rooftops: 30 }, { 'mini-ramp': 40, rooftops: 95, 'way/123': 70, 'a b': 9, spillway: 'x', dryfork: -4, fogline: 1e9 }), { 'mini-ramp': 61, rooftops: 95, 'way/123': 70, fogline: 36000 });
  const lots = Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`way/${i}`, i + 1])), J = joined(lots, { spillway: 1 }); assert.equal(Object.keys(J).length, 81); assert.equal(J.spillway, 1); assert.equal(J['way/299'], 300); assert.equal(J['way/0'], undefined);
  const S = standing({ 'harbor-plaza': 125, 'mini-ramp': 60, 'way/123': 500 }); assert.equal(S.stars, 4); assert.equal(S.max, 42); assert.equal(S.best, 125); assert.equal(S.where, 'harbor-plaza'); assert.equal(S.next, 'spillway');
  assert.equal(standing(Object.fromEntries(MAPS.map((m) => [m, 130]))).next, '');
});
test('progress: stars give XP once, the achievements and their gear open at the right counts', () => {
  const P = new Progress(null, () => 1); const a = P.lasted('mini-ramp', 64.8); assert.deepEqual(a, { had: 0, hadStars: 0, stars: 1 }); const xp = P.xp; P.lasted('mini-ramp', 50); assert.equal(P.xp, xp); assert.equal(P.d.overtime['mini-ramp'], 64);
  assert.deepEqual(P.lasted('mini-ramp', 121), { had: 64, hadStars: 1, stars: 3 }); assert.equal(P.stat('overtime'), 3);
  for (const m of MAPS) P.lasted(m, 200); assert.equal(P.stat('overtime'), 42); assert.equal(ACHIEVEMENTS.find((x) => x.id === 'over-39').n ?? 39, 39);
  for (const id of ['wheels-over', 'pants-over']) assert.ok(gearById(id)); const back = mergeProgress(JSON.parse(JSON.stringify(P.d)), freshProgress()); assert.equal(back.overtime.fogline, 200);
});

test('what it says: the clock, the lines under it, the card and the list', () => {
  const R = new Overtime(); R.left = 9.94; assert.deepEqual(clockFace(R), { text: '10.0', cls: 'ot-warn' }); R.left = 4.01; assert.deepEqual(clockFace(R), { text: '4.1', cls: 'ot-low' }); R.left = 0; assert.equal(clockFace(R).text, 'Land it!'); R.over = true; assert.equal(clockFace(R).text, '0.0');
  const Q = new Overtime(); Q.t = 72; assert.match(runLines(Q), /Lasted 1:12 ★☆☆.*Next star at 1:30.*×1\.3</); assert.match(runMini(Q), /^1:12 <i>★<\/i>☆☆$/); Q.t = 130; assert.match(runLines(Q, 200), /Your longest here is 3:20/); assert.match(runLines(Q, 100), /Your longest run here/);
  assert.match(overCard(standing({})), /Thirty seconds.*data-over="harbor-plaza">Play Harbor Plaza/); assert.match(overCard(standing({ rooftops: 95 })), /1:35<\/b> on Rooftop Run · 2 of 42/);
  assert.equal(overList(standing({})).match(/data-over=/g).length, 14); for (const m of MAPS) assert.ok(nameOf(m));
  const E = new Overtime(); E.t = 95.2; E.trick('Kickflip', 480); E.trick('Kickflip', 480); E.trick('Kickflip', 480);
  const h = overResult({ run: E, had: 62, hadStars: 1, stars: 2 }); assert.match(h, /1 different trick, 2 done again/); assert.match(h, /33 s more than before/); assert.match(h, /two stars\. Last 2:00/); assert.match(h, /worth half/);
  assert.match(overResult({ run: new Overtime(), had: 62, hadStars: 1, stars: 1 }), /stays 1:02.*Land a trick/); assert.ok(!/undefined|NaN/.test(h));
});
