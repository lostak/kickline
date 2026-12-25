// Keep it alive (src/net/keep.js, party.js): one clock for all, the same on every phone whatever is lost, late, doubled or
// said by two at once; lines put time on, slams take it off, it gets harder, and it ends for everybody at once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { KEEP, newKeep, heard, buys, leftOf, cleanKeep, mmss } from '../src/net/keep.js';
import { Party, MODES, ROUND_LEAD, GRACE, rankRows } from '../src/net/party.js';
import { partyValue } from '../src/crew.js';
import { Progress, ACHIEVEMENTS } from '../src/progress.js';

test('what a line buys: more for a bigger one, less as it goes on, less each the more of you there are', () => {
  assert.equal(buys(99, 0), 0, 'a scrap of a line is no line'); assert.equal(buys(400, 0), 1000 * (KEEP.base + KEEP.more)); assert.equal(buys(1200, 0), 1000 * (KEEP.base + 2 * KEEP.more));
  for (const n of [1, 2, 4, 8]) for (const el of [0, 60000, 200000]) { let last = 0; for (const p of [100, 300, 1000, 5000, 50000]) { const b = buys(p, el, n); assert.ok(b > last); last = b; } }
  assert.ok(buys(1000, 60000) < buys(1000, 0) && buys(1000, 9e6) === Math.round(buys(1000, 0) * KEEP.floor)); assert.ok(buys(1000, 0, 4) < buys(1000, 0, 2)); assert.ok(4 * buys(1000, 0, 4) > 1.5 * buys(1000, 0, 1), 'but a crew together puts on more');
});

test('how long it lasts: a beginner about a minute, a good one longer, and nobody for ever', () => {
  const run = (n, pts, every, slams = 0) => { let k = newKeep(n); const T = Array(n).fill(0), F = Array(n).fill(0), next = T.map((_, i) => 5000 + i * every * 1000 / n); for (let t = 0; t < k.due; t += 250) { assert.ok(t < 36e5, 'for ever'); for (let i = 0; i < n; i++) if (t >= next[i]) { next[i] += every * 1000; T[i] += pts; if (slams && next[i] % slams < every * 1000) F[i]++; k = heard(k, 'p' + i, T[i], F[i], t); } } return k.due / 1000; };
  const a = run(1, 300, 8), b = run(1, 2500, 12), c = run(4, 300, 8), d = run(4, 800, 9); assert.ok(a > 45 && a < 100, `${a}`); assert.ok(b > a * 1.3 && b < 400, `${b}`); assert.ok(c > a && d > c && d < 600, `${c} ${d}`); assert.ok(run(4, 800, 9, 30000) < d, 'slams tell');
});

test('the clock: totals only, so the same news twice is no news, and one lost message is made up by the next', () => {
  const k = newKeep(2), a = heard(k, 'ana', 1000, 0, 5000); assert.equal(a.due, KEEP.first + buys(1000, 5000, 2)); assert.equal(a.lines, 1); assert.deepEqual(a.last, { id: 'ana', ms: buys(1000, 5000, 2) }); assert.equal(k.due, KEEP.first, 'the old one is untouched');
  assert.ok(heard(a, 'ana', 1000, 0, 7000) === a); assert.ok(heard(a, 'ana', 400, 0, 7000) === a, 'an old message'); const s = heard(a, 'ana', 1000, 1, 8000); assert.equal(s.due, a.due - KEEP.slam); assert.equal(s.last.ms, -KEEP.slam); assert.equal(s.by.ana[2], a.by.ana[2], 'a slam is not taken off what you put on');
  // never more than the most there may be; never pushed under what is gone already by a slam
  let full = k; for (let i = 1; i < 20; i++) full = heard(full, 'ana', i * 5000, 0, 1000); assert.equal(leftOf(full, 1000), KEEP.most); assert.equal(heard({ ...k, due: 10500 }, 'kai', 0, 1, 10000).due, 10000); assert.equal(leftOf(k, 9e9), 0);
  assert.ok(Math.abs(full.by.ana[2] - (full.due - KEEP.first)) < 2, 'what they put on is what the clock got');
});

test('off the wire: rubbish is none, and the numbers are kept in bounds', () => {
  for (const w of [null, 3, {}, { due: 'x', n: 2 }, { due: 5, n: 0 }, { due: 5, n: 1.5 }, { due: Infinity, n: 1 }]) assert.equal(cleanKeep(w), null);
  assert.deepEqual(cleanKeep({ due: -4, n: 2, lines: 'q', by: { a: [1.4, -2, 1e99], b: 7 }, last: { id: 5, ms: 1 }, junk: 1 }), { due: 0, n: 2, lines: 0, by: { a: [1, 0, 1e8] }, last: null }); const k = heard(newKeep(3), 'a', 900, 1, 4000); assert.deepEqual(cleanKeep(JSON.parse(JSON.stringify(k))), k);
  assert.equal(Object.keys(cleanKeep({ due: 1, n: 1, by: Object.fromEntries(Array.from({ length: 200 }, (_, i) => ['p' + i, [1, 1, 1]])) }).by).length, 24); assert.equal(mmss(192400), '3:12'); assert.equal(mmss(9000), '0:09');
});

// ---- phones, with a net that can lose, double and hold back messages ----
function net({ lose = 0, twice = 0, lag = 0 } = {}) {
  const all = new Map(), late = [], W = { lose, twice, lag, now: 1e6 }; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, tell = () => { for (const p of all.values()) p.peers([...all.values()].map((q) => q.me)); };
  W.make = (id) => { let on = () => {}, peers = () => {}; return { onMessage: (f) => { on = f; }, onPeers: (f) => { peers = f; }, async join(room, me) { all.set(id, { me, on: (m, f) => on(m, f), peers: (l) => peers(l) }); tell(); }, leave() { all.delete(id); tell(); }, onStatus() {},
    send(m) { const s = JSON.stringify(m); for (const [k] of all) if (k !== id) for (let i = 0; i < (rnd() < W.twice ? 2 : 1); i++) if (rnd() >= W.lose) late.push({ at: W.now + rnd() * W.lag, to: k, from: id, s }); W.flush(); } }; };
  W.flush = () => { for (let i = 0; i < late.length; i++) if (late[i].at <= W.now) { const [q] = late.splice(i--, 1), p = all.get(q.to); if (p) p.on(JSON.parse(q.s), q.from); } }; return W;
}
async function party(names, opts) {
  const W = net(opts), P = {}; for (const [i, id] of names.entries()) { P[id] = new Party(W.make(id), { id, name: id, since: W.now++ }, { now: () => W.now, timers: false, rnd: () => 0, ...(i ? { code: P[names[0]].code } : { create: true }) }); await P[id].join(); }
  const L = P[names[0]], go = (ms) => { for (let t = 0; t < ms; t += 50) { W.now += 50; W.flush(); for (const id of names) if (P[id].joined) { P[id].keepTick(); if (W.now % 1000 < 50) P[id].beat(); } } };
  const calm = [W.lose, W.lag]; W.lose = W.lag = 0; go(1000); L.setPlace({ key: 'city:harbor-plaza', name: 'Plaza', lat: 0, lon: 0 }); go(1000); for (const id of names.slice(1)) P[id].arrive(1); L.setOpts({ mode: 'keep', minutes: 2 }); go(3000); [W.lose, W.lag] = calm; return { P, W, L, go, all: names.map((n) => P[n]) };
}
const near = (a, tol) => assert.ok(Math.max(...a) - Math.min(...a) <= tol, JSON.stringify(a)), line = (v) => ({ value: v, names: ['Kickflip'] });

test('three phones: one clock, one end, one table, and the length on the menu doesn\'t matter', async () => {
  const G = await party(['ana', 'kai', 'wen']); assert.match(MODES.keep.desc, /one clock/); assert.ok(G.L.startRound()); assert.equal(G.L.round.end, null); assert.equal(G.L.round.keep.n, 3); const T0 = G.L.round.start;
  G.P.kai.bank(line(5000)); assert.equal(G.L.round.keep.due, KEEP.first, 'nothing counts in the countdown'); G.go(ROUND_LEAD + 4000); for (const p of G.all) assert.equal(p.roundState().phase, 'live'); assert.equal(G.L.roundState().left, null);
  G.P.kai.bank(line(1200)); G.go(600); near(G.all.map((p) => p.round.keep.due), 0); assert.ok(G.L.round.keep.due > KEEP.first); G.P.wen.bank(line(600)); G.go(3000); G.P.ana.note('slam', 6); G.go(600); near(G.all.map((p) => p.round.keep.due), 0); assert.equal(G.L.round.keep.last.id, 'ana'); assert.equal(G.L.round.keep.lines, 2);
  near(G.all.map((p) => p.roundState().clock), 60); const due = G.L.round.keep.due; G.go(due - (G.W.now - T0) - 300); for (const p of G.all) assert.equal(p.roundState().phase, 'live'); let ends = 0; for (const p of G.all) { const f = p.onChange; p.onChange = (w) => { if (w === 'roundEnd') ends++; f(w); }; }
  G.go(300 + GRACE + 700); for (const p of G.all) { assert.equal(p.roundState().phase, 'over'); assert.equal(p.round.keep.due, due); } G.go(3000); assert.equal(ends, 3, 'once each');
  const res = G.all.map((p) => p.results().map((r) => [r.id, r.value, r.place])); for (const r of res) assert.deepEqual(r, res[0]); assert.equal(res[0][0][0], 'kai'); assert.equal(res[0].at(-1)[1], 0); assert.equal(partyValue({ value: 31 }, 'keep'), '+31 s'); assert.equal(rankRows([{ id: 'a', name: 'a', on: 3 }, { id: 'b', name: 'b', on: 9 }], 'keep')[0].id, 'b');
});

test('a net that loses a quarter, doubles some and holds others back: they still agree, and end together', async () => {
  const G = await party(['ana', 'kai', 'wen', 'bo'], { lose: 0.25, twice: 0.2, lag: 400 }), T0 = () => G.L.round.start; assert.ok(G.L.startRound()); G.go(ROUND_LEAD + 2000); let i = 0, off = 0, n = 0;
  while (!G.L.round.ended && i < 400) { const id = ['ana', 'kai', 'wen', 'bo'][i % 4]; if (i % 7 === 6) G.P[id].note('slam', 5); else G.P[id].bank(line(400 + (i * 137) % 900)); i++; G.go(2300); if (!G.L.round.ended) { const d = G.all.filter((p) => p.round).map((p) => p.round.keep.due); off += Math.max(...d) - Math.min(...d) > 4000 ? 1 : 0; n++; } }
  assert.ok(G.L.round.ended && n > 15, `${n}`); assert.ok(off <= n * 0.2, `${off} of ${n} times more than 4 s apart`); const alive = (G.L.round.end - T0()) / 1000; assert.equal(Math.round(alive * 1000), G.L.round.keep.due); G.W.lose = 0; G.go(9000); for (const p of G.all) { assert.equal(p.roundState().phase, 'over'); assert.equal(p.round.keep.due, G.L.round.keep.due); }
  const sum = Object.values(G.L.round.keep.by).reduce((a, v) => a + v[2], 0); assert.ok(sum >= G.L.round.keep.due - KEEP.first, 'every second of it was put on by somebody');
});

test('a line that comes in just as it runs out still saves it; one after that doesn\'t', async () => {
  for (const [late, saved] of [[GRACE - 400, true], [GRACE + 300, false]]) { const G = await party(['ana', 'kai']); G.L.startRound(); G.go(ROUND_LEAD); const T0 = G.L.round.start; G.go(KEEP.first - (G.W.now - T0) + late); G.P.kai.bank(line(3000)); G.go(500); assert.equal(G.L.roundState().phase === 'live', saved, `${late} ms late`); }
});

test('the leader leaves: the clock carries on with the next one, and still runs out', async () => {
  const G = await party(['ana', 'kai', 'wen']); G.L.startRound(); G.go(ROUND_LEAD + 5000); G.P.wen.bank(line(2000)); G.go(700); const due = G.P.kai.round.keep.due; await G.P.ana.leave(); G.go(3000); assert.ok(G.P.kai.isLeader || G.P.wen.isLeader); near([G.P.kai.round.keep.due, G.P.wen.round.keep.due, due], 0);
  G.P.kai.bank(line(1500)); G.go(700); assert.ok(G.P.wen.round.keep.due > due); near([G.P.kai.round.keep.due, G.P.wen.round.keep.due], 0); G.go(60000 + GRACE); for (const id of ['kai', 'wen']) assert.equal(G.P[id].roundState().phase, 'over');
});

test('alone in a party you can play it too, and your best is kept', async () => {
  const G = await party(['ana']); assert.ok(G.L.startRound()); G.go(ROUND_LEAD + 1000); G.P.ana.bank(line(900)); assert.equal(G.L.round.keep.due, KEEP.first + buys(900, 1000, 1)); G.go(KEEP.most + 9000); assert.equal(G.L.roundState().phase, 'over');
  const p = new Progress(null); p.best('keptAlive', 119); p.check(); assert.ok(!p.has('keep-120')); p.best('keptAlive', 121); p.best('keptAlive', 50); assert.equal(p.stat('keptAlive'), 121); p.check(); assert.ok(p.has('keep-120')); assert.ok(ACHIEVEMENTS.some((a) => a.id === 'keep-120')); assert.equal(new Progress(JSON.parse(JSON.stringify(p.toJSON()))).stat('keptAlive'), 121, 'after a restart');
});
