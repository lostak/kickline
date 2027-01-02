// Bets with the locals (src/bets.js), their stickers (src/tourui.js) and what is kept of them (src/progress.js): every bet can be won at its park on the real physics,
// three tries are three, a win counts once, and a sticker is only yours with all three.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { betsOf, betStanding, nextBet, Bet, Bets, betCard, rowOf, betsHTML, betSlip, tries, dayBet, daysOf, lend, DAY, TRIES, EACH, LONG } from '../src/bets.js';
import { partsOfSticker, stickerSVG, paintSticker } from '../src/tourui.js';
import { Progress, mergeProgress, joinedBets, joinedAgain, ACHIEVEMENTS, GEAR } from '../src/progress.js';
import { STOPS } from '../src/tour.js';
import { TRICKS } from '../src/everyday.js';
import { clean, paint, stickers, SIZE } from '../src/owndeck.js';
import { PATTERNS } from '../src/deckface.js';
import { run } from './circuitbot.js';
import { BET_RUNS } from './fixtures/betruns.js';
import { DAY_RUNS } from './fixtures/daybets.js';
lend(TRICKS);

const line = (...names) => ({ names, count: names.length });
test('every stop of the World Tour has three bets, in words a skater can read', () => {
  for (const { id } of STOPS) { const B = betsOf(id); assert.equal(B.length, EACH, id); for (const b of B) { assert.match(b.say, /^land /); assert.ok(b.short.length < 52, b.short); assert.ok(!/\ba [AEIO]/.test(b.say) && !/\ban [^AEIO]/.test(b.say), b.say); } }
  assert.equal(betsOf('harbor-plaza'), null); assert.equal(betsOf('constructor'), null); assert.ok(new Set(STOPS.map((q) => betsOf(q.id).slice(0, 2).map((b) => b.short).join())).size === STOPS.length, 'no two parks bet the same');
});
for (let part = 0; part < 3; part++) test(`every bet was won at its park on the real physics (${part + 1} of 3)`, () => {
  for (const { id } of STOPS.filter((q, i) => i % 3 === part)) betsOf(id).forEach((b, k) => {
    const [aim, seed] = BET_RUNS[id][k]; let won = false; run(id, { goals: [{ id: 'score', type: 'score', n: 1e9 }, { id: 'trick', type: 'trick', name: TRICKS[id][aim] }, { id: 'combo', type: 'combo', n: 99 }] }, seed, { banked: (res) => { won ||= b.won(res); } });
    assert.ok(won, `${id}: ${b.short}`);
  });
});
test('what wins a bet and what does not', () => {
  const [a, b, c] = betsOf('venice'); assert.equal(a.short, 'Kickflip'); assert.ok(a.won(line('Ollie', 'Kickflip')) && a.won(line('360 Kickflip')) && !a.won(line('Heelflip')));
  assert.ok(b.won(line('Manual', 'Varial Kickflip')) && !b.won(line('Varial Kickflip')) && !b.won(line('Manual', 'Kickflip'))); assert.ok(c.won(line(...'abcde')) && !c.won(line(...'abcd')) && LONG === 5);
});
test('three tries: a line with a trick in it, or a slam while doing one; rolling about is none', () => {
  const b = new Bet('venice', 0); assert.equal(b.left, TRIES); assert.equal(b.line(line('Ollie', 'Ollie')), ''); assert.equal(b.fell([], false), ''); assert.equal(b.fell(['Ollie'], false), ''); assert.equal(b.left, 3);
  assert.equal(b.line(line('Heelflip')), 'missed'); assert.equal(b.fell([], true), 'missed'); assert.equal(tries(b.left), 'last try'); assert.equal(b.line(line('50-50 Grind')), 'lost'); assert.equal(b.left, 0); assert.equal(b.line(line('Kickflip')), '', 'too late');
  const w = new Bet('venice', 0); w.fell(['Manual'], false); assert.equal(w.left, 2); assert.equal(w.line(line('Ollie', 'Kickflip')), 'won'); assert.equal(w.fell([], true), '');
});
test('a win counts once, two devices together have what either has', () => {
  const p = new Progress(), xp = p.xp; assert.equal(p.betWon('venice', 0), true); assert.equal(p.xp, xp + 100); assert.equal(p.betWon('venice', 0), false); assert.equal(p.xp, xp + 100); for (const [id, k] of [['harbor-plaza', 0], ['venice', 3], ['venice', -1], ['venice', undefined], ['toString', 0]]) assert.equal(p.betWon(id, k), false, id + k);
  assert.equal(p.stat('bets'), 1); assert.equal(p.stat('stickers'), 0); p.betWon('venice', 2); p.betWon('venice', 1); assert.equal(p.stat('bets'), 3); assert.equal(p.stat('stickers'), 1);
  const q = new Progress(); q.betWon('denver', 1); const m = mergeProgress(p.d, q.d); assert.deepEqual(m.bets, { venice: 7, denver: 2 }); assert.deepEqual(mergeProgress(q.d, p.d).bets, m.bets); assert.deepEqual(mergeProgress({ ...p.d, bets: undefined }, q.d).bets, { denver: 2 });
  assert.deepEqual(joinedBets({ venice: 99, nowhere: 7, denver: 'x', livi: 8 }, null), { venice: 3 });
  const S = betStanding(m.bets); assert.deepEqual([S.won, S.total, S.stickers, S.parks, S.next.id, S.n('denver')], [4, STOPS.length * 3, 1, STOPS.length, 'denver', 1]); assert.equal(betStanding({}).next.id, STOPS[0].id); assert.equal(nextBet(0), 0); assert.equal(nextBet(5), 1); assert.equal(nextBet(7), -1);
  const all = Object.fromEntries(STOPS.map((q) => [q.id, 7])); assert.equal(betStanding(all).next, null); assert.match(betCard(betStanding(all)), /All \d+ bets won/); const f = new Progress(); f.d.bets = all; assert.equal(f.stat('stickers'), ACHIEVEMENTS.find((q) => q.id === 'stickers-45').n ?? STOPS.length);
});
test('rolling slowly up to one who stands there takes the bet; "Not now" ends it; the next one follows a win', () => {
  globalThis.document = { head: { append() {} }, createElement: () => ({}) }; const said = [], have = {}, again = {}; let today = 40; let pop = ''; const B = new Bets({ have: () => have, day: () => today, dayDone: (id) => (again[id] || 0) >= today, win: (id, k, n) => { if (k === DAY) again[id] = n; else have[id] = (have[id] || 0) | 1 << k; }, pop: (h) => { pop = h; }, say: (t) => said.push(t), line() {}, page(h) { pop = h; }, nameOf: () => '', go() {}, deck() {} });
  const s = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 1, y: 0, z: 0 }, grounded: true }, man = { name: 'Theo', s: { pos: { x: 3, y: 0, z: 2 }, walk: { v: 0 } } }, go = (t, id = 'venice', L = [man]) => { let q; for (let i = 0; i < t * 60; i++) q = B.tick(1 / 60, id, L, s) || q; return q; };
  s.vel.x = 7; go(2); assert.equal(B.on, null, 'riding past is not asking'); s.vel.x = 1; s.pos.x = -9; go(2); assert.equal(B.on, null, 'too far off'); man.s.walk.v = 1; s.pos.x = 0; go(2); assert.equal(B.on, null, 'on the walk back'); man.s.walk.v = 0;
  assert.equal(go(1), man); assert.match(pop, /Theo bets you can't land a Kickflip. 3 tries/); assert.equal(B.text, 'Bet: Kickflip, 3 tries'); B.tap('no', 'venice'); assert.equal(B.on, null); go(3); assert.equal(B.on, null, 'they let you be');
  go(0.1, ''); B.tap('venice', ''); go(0.5); assert.equal(B.on, null, 'a moment to look round'); go(1); assert.equal(B.on.k, 0, 'from the page it is on once you stand there'); B.bank(line('Heelflip')); assert.deepEqual(said, ['2 tries left']); B.bank(line('Kickflip')); assert.equal(have.venice, 1); assert.match(pop, /2 more for the Venice Beach sticker/); go(2); assert.equal(B.on, null); go(3); assert.equal(B.on.k, 1, 'the next one');
  for (let i = 0; i < 3; i++) B.fell([], true); assert.equal(B.on, null); assert.match(pop, /Bet again/); go(3); assert.equal(B.on, null); B.tap('again', 'venice'); assert.equal(B.on.k, 1); go(0.1, 'denver', null); assert.equal(B.on, null, 'left the park: no bet');
  have.venice = 3; B.tap('venice', ''); go(1.4); B.bank(line(...'abcde')); assert.equal(have.venice, 7); assert.match(pop, /sticker is yours/); go(15); assert.equal(B.on, null, 'time to look at it');
  // the bet of the day: once a day, another one tomorrow, the day it was made on also past midnight
  go(8); assert.equal(B.on.k, DAY); const a = dayBet('venice', 40); assert.ok(pop.includes(`bets you can't ${a.say}. 3 tries`)); assert.equal(B.text, `Bet: ${a.short}, 3 tries`); today = 41; B.bank(line(a.short)); assert.deepEqual(again, { venice: 40 }); assert.match(pop, /Bet won! Come back tomorrow/);
  go(30); assert.equal(B.on.q.short, dayBet('venice', 41).short); assert.notEqual(B.on.q.short, a.short); B.bank(line(B.on.q.short)); go(60); assert.equal(B.on, null, 'nothing left to bet today');
  B.page(); assert.equal((pop.match(/<button /g) || []).length, STOPS.length); assert.equal((pop.match(/class="got"/g) || []).length, 1); assert.match(betSlip('on', 'venice', 0, ''), /The locals bet you/); delete globalThis.document;
});
for (let part = 0; part < 3; part++) test(`the bet of the day: every one of them was won at its park on the real physics (${part + 1} of 3)`, () => {
  for (const { id } of STOPS.filter((q, i) => i % 3 === part)) { const L = daysOf(id); assert.ok(L.length >= 2, id); assert.deepEqual(L, TRICKS[id].filter((t, i) => DAY_RUNS[id][i]), id);
    for (const t of L) { let won = false; const day = [0, 1, 2, 3, 4].find((n) => dayBet(id, n).short === t), b = dayBet(id, day); run(id, { goals: [{ id: 'score', type: 'score', n: 1e9 }, { id: 'trick', type: 'trick', name: t }, { id: 'combo', type: 'combo', n: 99 }] }, DAY_RUNS[id][TRICKS[id].indexOf(t)], { banked: (res) => { won ||= b.won(res); return won; } }); assert.ok(won, `${id}: ${t}`); } }
});
test('the bet of the day: another one than the day before, not the same everywhere, in words; kept once a day on all your devices', () => {
  for (const { id } of STOPS) for (let n = 30; n < 60; n++) { const b = dayBet(id, n); assert.notEqual(b.short, dayBet(id, n + 1).short, id); assert.ok(!/\ba [AEIO]/.test(b.say) && !/\ban [^AEIO]/.test(b.say), b.say); } assert.ok(new Set(STOPS.map((q) => dayBet(q.id, 35).short)).size > 9);
  const p = new Progress(), xp = p.xp; assert.equal(p.againWon('venice', 35), true); assert.equal(p.againWon('venice', 35), false); assert.equal(p.againWon('venice', 34), false); assert.equal(p.againWon('nowhere', 35), false); assert.equal(p.againWon('venice', 0), false); assert.equal(p.xp, xp + 60); assert.equal(p.againWon('venice', 36), true); assert.equal(p.stat('dayBets'), 2);
  assert.deepEqual(mergeProgress(p.d, { again: { venice: 30, bondi: 31, x: 4, rom: 'a' } }).again, { venice: 36, bondi: 31 }); assert.deepEqual(joinedAgain(null, undefined), {});
  const S = betStanding({ venice: 7 }), h = (done) => betsHTML(S, () => '', 35, done); assert.ok(h(() => false).includes(`Today: ${dayBet('venice', 35).short}<`)); assert.ok(h((id) => id === 'venice').includes("Today's bet won")); assert.equal((h(() => false).match(/Today: /g) || []).length, 1);
});
test('the row on the card: yours first, at least two you can still win, the one nearest to you next', () => {
  const ids = STOPS.map((q) => q.id), row = (n, o = {}) => rowOf(betStanding({ ...Object.fromEntries(ids.slice(0, n).map((id) => [id, 7])), ...o }));
  assert.deepEqual(row(0), ids.slice(0, 5)); assert.deepEqual(row(2), ids.slice(0, 5)); assert.deepEqual(row(10), [...ids.slice(7, 10), ...ids.slice(10, 12)]); assert.deepEqual(row(1, { bondi: 3 }), [ids[0], 'bondi', ...ids.slice(1, 4)]); assert.deepEqual(row(ids.length), ids.slice(-5)); assert.equal((betCard(betStanding({ venice: 7 })).match(/class="got"/g) || []).length, 1);
});
test('a sticker for every city, each another one, its name inside the ribbon', () => {
  const all = STOPS.map((q) => stickerSVG(q.id)); assert.equal(new Set(all).size, STOPS.length); all.forEach((s, i) => { assert.ok(s.includes(`>${STOPS[i].place.toUpperCase()}</text>`)); assert.ok(!/NaN|undefined/.test(s), STOPS[i].id); const P = partsOfSticker(STOPS[i].id); assert.ok(P.layers.length >= 5 && P.name.length * P.size * 0.72 < 82, P.name); });
  const L = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }, ratio = (a, b) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const q of STOPS) { const P = partsOfSticker(q.id), ground = P.layers[2].fill, band = P.layers.at(-1).fill, art = P.layers[3].fill || P.layers[3].stroke; assert.ok(ratio(band, P.ink) >= 3, `${q.id}: letters ${ratio(band, P.ink).toFixed(1)}`); assert.ok(ratio(ground, art) >= 3, `${q.id}: picture ${ratio(ground, art).toFixed(1)}`); }
  assert.equal(partsOfSticker('harbor-plaza'), null); assert.equal(stickerSVG('nowhere'), '');
});
test('on a deck of your own: kept, drawn, nothing that is no sticker', async () => { await stickers();
  const d = clean({ base: '#121218', items: [{ k: 'c', a: 'venice', x: 0.5, y: 0.3, s: 0.9, r: 0.2 }, { k: 'c', a: 'nowhere' }, { k: 'c', a: { x: 1 } }, { k: 'c' }] }); assert.deepEqual(d.items, [{ k: 'c', a: 'venice', x: 0.5, y: 0.3, s: 0.9, r: 0.2 }]);
  globalThis.Path2D = class { constructor(p) { this.p = p; } }; let text = [], n = 0, deep = 0; const g = { save() { deep++; }, restore() { deep--; }, clearRect() {}, fillRect() {}, translate() {}, scale() {}, rotate() {}, fill() { n++; }, stroke() { n++; }, fillText: (t) => text.push(t) }; paint(g, SIZE.w, SIZE.h, d); assert.deepEqual(text, ['VENICE BEACH']); assert.equal(n, partsOfSticker('venice').layers.length); assert.equal(deep, 0); paintSticker(g, 'nowhere'); assert.equal(text.length, 1); delete globalThis.Path2D;
  const gear = GEAR.find((q) => q.id === 'deck-stickers'); assert.ok(PATTERNS.includes(gear.pattern)); assert.ok(/id="betCard"/.test(readFileSync(new URL('../index.html', import.meta.url), 'utf8')) && /id="betPage"/.test(readFileSync(new URL('../index.html', import.meta.url), 'utf8')));
});
