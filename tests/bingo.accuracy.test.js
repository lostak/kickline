// Bingo (src/net/bingo.js, party.js, bingoview.js): a card any map can give, squares marked by what is really in a banked
// line, the first row of three wins on every phone at the same moment, whatever the network does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SQUARES, LINES, bingo, bingoValue, cleanCard, cleanMarks, mark, mergeMarks, newCard, noMarks, readValue } from '../src/net/bingo.js';
import { ComboTracker, moveBook, bookNames, scoreAir, scoreHold } from '../src/tricks.js';
import { Party, MODES, ROUND_LEAD, GRACE } from '../src/net/party.js';
import { cardHtml, wants } from '../src/bingoview.js';
import { partyValue } from '../src/crew.js';
import { rng } from '../src/daily.js';

const res = (names, value = 500) => ({ names, value, count: names.length }), hits = (names, value) => Object.keys(SQUARES).filter((k) => mark([k], [0], res(names, value), 5)).sort();

test('a card: nine different squares, only what the map has, and never a row of three easy ones', () => {
  const r = rng(4), seen = new Set(), places = new Set();
  for (let i = 0; i < 600; i++) {
    const map = [{}, { rail: true }, { coping: true }, { rail: true, coping: true }][i % 4], c = newCard(map, r); assert.equal(cleanCard(c).join(), c.join()); for (const k of c) { seen.add(k); assert.ok(!SQUARES[k].needs || map[SQUARES[k].needs], `${k} on a map without`); }
    const hard = c.map((k) => SQUARES[k].hard); assert.deepEqual([1, 2, 3].map((h) => hard.filter((x) => x === h).length), [4, 3, 2]); for (const l of LINES) assert.ok(l.some((q) => hard[q] > 1), hard.join()); places.add(hard.join());
  }
  assert.equal(seen.size, Object.keys(SQUARES).length, 'all of them come up'); assert.ok(places.size > 30, 'laid out differently'); assert.equal(new Set(Object.values(SQUARES).map((s) => s.text)).size, seen.size);
  for (const bad of [null, 'x', [], newCard().slice(1), [...newCard().slice(1), 'constructor'], [...newCard().slice(1), 5], Array(9).fill('flip')]) assert.equal(cleanCard(bad), null);
});

test('each square is marked by the tricks it names and not by others', () => {
  assert.deepEqual(hits(['Kickflip']), ['flip']); assert.deepEqual(hits(['Ollie']), []); assert.deepEqual(hits(['Down 5 stairs']), []); assert.deepEqual(hits(['Bertslide 180']), ['bert', 'slide']); assert.deepEqual(hits(['Powerslide']), ['slide']);
  assert.deepEqual(hits(['BS 180 Pop Shove-it Indy']), ['grab', 'shove', 'spin180']); assert.deepEqual(hits(['FS 360']), ['spin360']); assert.deepEqual(hits(['Nollie Heelflip']), ['flip', 'heel', 'stance']); assert.deepEqual(hits(['Rock to Fakie']), ['lip']); assert.deepEqual(hits(['Invert']), ['lip']);
  assert.deepEqual(hits(['FS 50-50 Grind', 'Kickflip']), ['flip', 'grind', 'ongrind']); assert.deepEqual(hits(['BS Boardslide']), ['board']); assert.deepEqual(hits(['Smith Grind', 'Tailslide', 'Ollie']), ['board', 'grind', 'grinds2', 'line3']); assert.deepEqual(hits(['Smith Grind', 'Smith Grind']), ['grind']);
  assert.deepEqual(hits(['Nose Manual']), ['manual', 'nose']); assert.deepEqual(hits(['Pivot']), ['flat']); assert.deepEqual(hits(['Kickflip', 'Heelflip']), ['flip', 'flips2', 'heel']); assert.deepEqual(hits(['Kickflip Melon', 'Manual']), ['flip', 'flipman', 'grab', 'manual']); assert.deepEqual(hits(['Boneless']), ['jump']); assert.deepEqual(hits(['No Comply']), ['feet']);
  assert.deepEqual(hits(['Ollie'], 1999), []); assert.deepEqual(hits(['Ollie'], 2000), ['pts2']); assert.deepEqual(hits(['Ollie'], 8000), ['pts2', 'pts8']); assert.deepEqual(hits(Array(5).fill('Ollie')), ['line3', 'line5']);
  // each can be done with something out of the trick book, or by scoring
  const book = [...bookNames(), '180', '360'], can = new Set([...book.flatMap((n) => hits([n])), ...['line3', 'line5', 'pts2', 'pts8', 'ongrind', 'flips2', 'flipman', 'grinds2', 'stance']]); assert.deepEqual(Object.keys(SQUARES).filter((k) => !can.has(k)), []); assert.ok(moveBook().length > 80);
});

test('with the game\'s own names and scores: a line from the combo tracker', () => {
  const c = new ComboTracker(); c.add(scoreAir({ t: 0.6, spin: Math.PI, flips: ['Kickflip'], grabs: [], popped: true }, 0.7)); c.add(scoreHold('Manual', 1.2, 150)); c.add(scoreHold('Bertslide', 0.5, 300), { ground: true }); const r = c.bank(), card = ['flip', 'spin180', 'manual', 'slide', 'bert', 'line3', 'line5', 'pts8', 'grab'];
  const m = mark(card, noMarks(), r, 7000); assert.deepEqual(m.map(Boolean), [true, true, true, true, true, true, false, false, false], JSON.stringify(r)); assert.equal(mark(card, m, r, 9000), null, 'once'); assert.deepEqual(bingo(m), { ms: 7000, line: [0, 1, 2] });
});

test('rows: every way across, down and through; the earliest; and a table that puts them in order', () => {
  for (const l of LINES) { const m = noMarks(); l.forEach((i, k) => { m[i] = 1000 * (k + 1); }); assert.deepEqual(bingo(m), { ms: 3000, line: l }); m[l[1]] = 0; assert.equal(bingo(m), null); assert.deepEqual(wants(m, LINES), [l[1]]); }
  const a = [5, 6, 7, 1, 2, 3, 0, 0, 0]; assert.deepEqual(bingo(a).line, [3, 4, 5]); assert.ok(bingoValue(a) > bingoValue([9, 9, 9, 0, 0, 0, 0, 0, 0]) && bingoValue([9, 9, 9, 0, 0, 0, 0, 0, 0]) > bingoValue([1, 1, 0, 0, 1, 1, 0, 0, 0])); assert.deepEqual(readValue(bingoValue(a)), { ms: 3, n: 3 }); assert.deepEqual(readValue(4), { ms: null, n: 4 });
  assert.equal(partyValue({ value: 1 }, 'bingo'), '1 mark'); assert.equal(partyValue({ value: 1e8 - 83000 }, 'bingo'), 'three in a row at 1:23'); assert.deepEqual(mergeMarks([5, 0, 3], [7, 2, 1]), [5, 2, 1]); assert.equal(cleanMarks([1, 2]), null); assert.deepEqual(cleanMarks([1.4, -3, NaN, 'x', 1e12, null, 0, 2, 3]), [1, 0, 0, 0, 36e5, 0, 0, 2, 3]);
});

test('the card on the screen: yours lit, a dot for each friend, the row that wins, and no markup from a name', () => {
  const card = newCard({}, rng(1)), rows = [{ you: true, name: 'Me', marks: [1, 1, 0, 0, 0, 0, 0, 0, 0] }, { name: '"><b>', color: 'red" onload=x', marks: [1, 0, 0, 0, 0, 0, 0, 0, 4] }], h = cardHtml(card, rows, { fresh: [1], near: [2] }), cells = h.split('<div').slice(1);
  assert.equal(cells.length, 9); assert.deepEqual(cells.map((c) => /class="([^"]*)"/.exec(c)[1]), ['on', 'on new', 'near', '', '', '', '', '', '']); assert.deepEqual(cells.map((c) => (c.match(/<i /g) || []).length), [1, 0, 0, 0, 0, 0, 0, 0, 1]); assert.doesNotMatch(h, /<b>|onload/); for (const [i, k] of card.entries()) assert.ok(cells[i].includes(SQUARES[k].text.slice(0, 6)));
  assert.equal((cardHtml(card, [{ you: true, name: 'Me', marks: [1, 1, 1, 0, 0, 0, 0, 0, 0] }]).match(/on win/g) || []).length, 3);
});

// ---- phones, with a net that can lose, double and hold back messages (as in keep.accuracy) ----
function net({ lose = 0, twice = 0, lag = 0 } = {}) {
  const all = new Map(), late = [], W = { lose, twice, lag, now: 1e6 }; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, tell = () => { for (const p of all.values()) p.peers([...all.values()].map((q) => q.me)); };
  W.make = (id) => { let on = () => {}, peers = () => {}; return { onMessage: (f) => { on = f; }, onPeers: (f) => { peers = f; }, async join(room, me) { all.set(id, { me, on: (m, f) => on(m, f), peers: (l) => peers(l) }); tell(); }, leave() { all.delete(id); tell(); }, onStatus() {},
    send(m) { const s = JSON.stringify(m); for (const [k] of all) if (k !== id) for (let i = 0; i < (rnd() < W.twice ? 2 : 1); i++) if (rnd() >= W.lose) late.push({ at: W.now + rnd() * W.lag, to: k, from: id, s }); W.flush(); } }; };
  W.flush = () => { for (let i = 0; i < late.length; i++) if (late[i].at <= W.now) { const [q] = late.splice(i--, 1), p = all.get(q.to); if (p) p.on(JSON.parse(q.s), q.from); } }; return W;
}
async function party(names, opts, minutes = 0) {
  const W = net(opts), P = {}; for (const [i, id] of names.entries()) { P[id] = new Party(W.make(id), { id, name: id, since: W.now++ }, { now: () => W.now, timers: false, rnd: () => 0, ...(i ? { code: P[names[0]].code } : { create: true }) }); await P[id].join(); }
  const L = P[names[0]], go = (ms) => { for (let t = 0; t < ms; t += 50) { W.now += 50; W.flush(); for (const id of names) if (P[id].joined) { P[id].bingoBeat(W.now); if (W.now % 1000 < 50) P[id].beat(); } } };
  const calm = [W.lose, W.lag]; W.lose = W.lag = 0; go(1000); L.setPlace({ key: 'city:harbor-plaza', name: 'Plaza', lat: 0, lon: 0 }); go(1000); for (const id of names.slice(1)) P[id].arrive(1); L.setOpts({ mode: 'bingo', minutes }); go(3000); [W.lose, W.lag] = calm; return { P, W, L, go, all: names.map((n) => P[n]) };
}
const CARD = ['flip', 'shove', 'heel', 'manual', 'spin360', 'grab', 'line5', 'slide', 'pts8'], table = (p) => p.results().map((r) => [r.id, r.value, r.place]);

test('three phones: the same card, everybody\'s marks, and it ends at the moment of the first row for all', async () => {
  const G = await party(['ana', 'kai', 'wen']); assert.equal(MODES.bingo.name, 'Bingo'); assert.equal(G.L.startRound(), false, 'no card, no round'); assert.ok(G.L.startRound({ card: CARD })); G.P.kai.bank(res(['Kickflip'])); G.go(ROUND_LEAD + 4000); for (const p of G.all) { assert.deepEqual(p.round.card, CARD); assert.equal(p.results()[0].value, 0, 'nothing counts in the countdown'); }
  G.P.kai.bank(res(['Kickflip'])); G.P.wen.bank(res(['Pop Shove-it'])); G.go(2000); assert.deepEqual(table(G.L), [['kai', 1, 1], ['wen', 1, 1], ['ana', 0, 3]]); G.P.kai.bank(res(['Pop Shove-it'])); G.go(1000); assert.equal(G.L.roundState().phase, 'live');
  let ends = 0; for (const p of G.all) { const f = p.onChange; p.onChange = (w) => { if (w === 'roundEnd') ends++; f(w); }; } const at = G.W.now - G.L.round.start; G.P.kai.bank(res(['FS Heelflip'])); G.go(GRACE - 300); assert.equal(G.L.round.end, null, 'late news of an earlier row may still come'); G.go(4000);
  for (const p of G.all) { assert.equal(p.roundState().phase, 'over'); assert.deepEqual(table(p), [['kai', 1e8 - at, 1], ['wen', 1, 2], ['ana', 0, 3]]); } G.go(5000); assert.equal(ends, 3, 'once each');
});

test('two rows close together: the earlier one wins, though its news came later', async () => {
  const G = await party(['ana', 'kai', 'wen']); G.L.startRound({ card: CARD }); G.go(ROUND_LEAD + 1000); G.W.lag = 1200; G.P.kai.bank(res(['Kickflip', 'Pop Shove-it', 'Heelflip'])); G.go(200); G.P.ana.bank(res(['Heelflip', 'Kickflip', 'Pop Shove-it'])); G.go(9000);
  for (const p of G.all) { assert.equal(p.roundState().phase, 'over'); assert.equal(table(p)[0][0], 'kai'); assert.deepEqual(table(p), table(G.L)); }
});

test('a net that loses a quarter, doubles some and holds others back: the same winner everywhere', async () => {
  const G = await party(['ana', 'kai', 'wen', 'bo'], { lose: 0.25, twice: 0.2, lag: 400 }), T = [['Kickflip'], ['Pop Shove-it'], ['Manual'], ['FS 360'], ['Indy'], ['Powerslide'], ['Heelflip']], r = rng(3); G.L.startRound({ card: CARD }); G.go(ROUND_LEAD + 3000);
  for (let i = 0; i < 200 && !G.L.round.ended; i++) { const id = ['ana', 'kai', 'wen', 'bo'][i % 4]; G.P[id].bank(res(T[Math.floor(r() * T.length)])); G.go(1700); } assert.ok(G.L.round.ended); G.W.lose = 0; G.go(15000); for (const p of G.all) { assert.equal(p.roundState().phase, 'over'); assert.equal(table(p)[0][0], table(G.L)[0][0]); assert.ok(table(p)[0][1] > 1e7); }
});

test('with a length: when the clock is out first, most marks wins; and the next leader carries on with the card', async () => {
  const G = await party(['ana', 'kai', 'wen'], {}, 1); G.L.startRound({ card: CARD }); G.go(ROUND_LEAD + 1000); G.P.wen.bank(res(['Kickflip', 'Manual'])); G.P.kai.bank(res(['Powerslide'])); G.go(61000 + GRACE); for (const p of G.all) { assert.equal(p.roundState().phase, 'over'); assert.deepEqual(table(p), [['wen', 2, 1], ['kai', 1, 2], ['ana', 0, 3]]); }
  const H = await party(['ana', 'kai', 'wen']); H.L.startRound({ card: CARD }); H.go(ROUND_LEAD + 1000); H.P.wen.bank(res(['Kickflip', 'Pop Shove-it'])); H.go(800); await H.P.ana.leave(); H.go(3000); H.P.wen.bank(res(['Heelflip'])); H.go(5000); for (const id of ['kai', 'wen']) { assert.equal(H.P[id].roundState().phase, 'over'); assert.equal(table(H.P[id])[0][0], 'wen'); }
});
