// "Own the spot" (src/net/own.js, party.js): who owns an edge is the same on every phone, whatever came late, twice or
// out of order; it takes a bigger line to take one; a slam takes the line's edges with it; the paint lies on the edge.
import test from 'node:test';
import assert from 'node:assert/strict';
import { OWN_MAX, claim, edgeKey, mergeClaims, owners, spotsOf, tints } from '../src/net/own.js';
import { ComboTracker } from '../src/tricks.js';
import { Party, MODES, GRACE, ROUND_LEAD, BEAT_MS } from '../src/net/party.js';
import { createCity } from '../src/citystreets.js';
import { edgeStrips } from '../src/ownview.js';
import { createSkater, emptyInput, step } from '../src/physics.js';
import { partyValue } from '../src/crew.js';

const { world } = createCity(), A = '10_20_8', B = '-4_6_12', C = '0_0_3';
test('an edge is known by where it is: every edge in the city its own name, the same whichever way it was drawn', () => {
  const seen = new Map(); for (const r of world.rails) { const k = edgeKey(r); assert.match(k, /^-?\d+_-?\d+_\d+$/); (seen.get(k) || seen.set(k, []).get(k)).push(r); }
  assert.ok(seen.size > 400); for (const [k, [a, b, more]] of seen) if (b) assert.ok(!more && Math.hypot(a.pts[0][0] - b.pts[0][0], a.pts[0][2] - b.pts[0][2]) < 0.55 && a.pts[0][1] === b.pts[0][1], `${k}: only the two sides of one bench share a name`);
  for (const r of world.rails.slice(0, 50)) assert.equal(edgeKey({ pts: [...r.pts].reverse() }), edgeKey(r));
});
test('a bigger line takes it, an equal one does not, and your best stays', () => {
  const m = {}; assert.ok(claim(m, [A, B], 900)); assert.ok(!claim(m, [A], 500)); assert.ok(claim(m, [A], 1500.4)); assert.deepEqual(m, { [A]: 1500, [B]: 900 });
  assert.ok(!claim(m, ['<b>', 'x'], 9e9)); assert.ok(!claim(m, [A], 0));
  let o = owners([['kai', { [A]: 1500 }], ['me', m]]); assert.deepEqual(o.get(A), { id: 'kai', pts: 1500 }, 'a tie: one answer on every phone'); assert.deepEqual(owners([['me', m], ['kai', { [A]: 1500 }]]).get(A), o.get(A));
  o = owners([['me', m], ['kai', { [A]: 1501, [C]: 10 }]]); assert.equal(spotsOf(o, 'kai'), 2); assert.equal(spotsOf(o, 'me'), 1);
  const big = {}; for (let i = 0; i < OWN_MAX + 20; i++) claim(big, [`${i}_0_1`], 100 + i); assert.equal(Object.keys(big).length, OWN_MAX); assert.ok(big[`${OWN_MAX + 19}_0_1`] && !big['0_0_1'], 'the cheapest make room');
});
test('what others send is checked, and never goes down', () => {
  assert.deepEqual(mergeClaims({ [A]: 800 }, { [A]: 300, [B]: 40.6, bad: 5, [C]: 'x', '1_1_1': -4, '2_2_2': Infinity }), { [A]: 800, [B]: 41 }); assert.deepEqual(mergeClaims(null, null), {}); assert.deepEqual(mergeClaims({ [A]: 1 }, 'x'), { [A]: 1 });
});
test('everybody has a colour of their own, the same on every phone, and keeps theirs if they can', () => {
  const pal = ['#58c4ff', '#ff7a1a', '#9be15d'], all = [{ id: 'c', color: '#58C4FF' }, { id: 'a', color: '#58c4ff' }, { id: 'b' }, { id: 'd', color: '#ff7a1a' }];
  assert.deepEqual([...tints(all, pal)].sort(), [['a', '#58c4ff'], ['b', '#9be15d'], ['c', '#ffffff'], ['d', '#ff7a1a']]); assert.deepEqual([...tints(all.reverse(), pal)].sort(), [...tints(all, pal)].sort());
});
test('a line carries the edges ground in it; a slam or a fresh start drops them', () => {
  const c = new ComboTracker(); c.onRail(7); c.add({ name: '50-50 Grind', points: 200 }); c.onRail(4); c.onRail(4); c.onRail(9); assert.deepEqual(c.bank().rails, [4, 9]);
  c.add({ name: 'Ollie', points: 50 }); assert.ok(!('rails' in c.bank()), 'none in the next one'); c.add({ name: 'Boardslide', points: 200 }); c.onRail(3); c.bail(); c.add({ name: 'Ollie', points: 50 }); assert.ok(!('rails' in c.bank()));
  // the real board on the plaza's flat bar says which edge it was
  const bar = world.rails.find((r) => r.kind === 'rail' && r.pts[0][0] === 6 && r.pts[0][2] === 9.5), s = createSkater(world, { x: 2, z: 9.5, yaw: Math.PI / 2, speed: 6 }), got = [];
  for (let i = 0; i < 480; i++) { const q = emptyInput(); q.push = i < 60; q.ollie = i > 5 && s.pos.x < 4.6; for (const e of step(world, s, q, 1 / 120)) if (e.type === 'grindEnd') got.push(e); }
  assert.ok(got.length && got.every((e) => e.on === bar.id), JSON.stringify(got));
});
// three phones on one relay that loses, repeats and reorders on demand
function net() {
  const all = []; return { all, make(id) { const t = { id, q: [], join: async () => { all.push(t); for (const x of all) x.peers(all.filter((y) => y !== x).map((y) => y.me)); }, send: (m) => { for (const x of all) if (x !== t) (x.hold ? x.q : { push: (f) => f() }).push(() => x.msg(JSON.parse(JSON.stringify(m)), id)); }, onMessage: (f) => { t.msg = f; }, onPeers: (f) => { t.peers = f; }, leave() {} }; return t; } };
}
test('a round of it: painted the same on every phone, late and repeated messages change nothing, most spots wins', async () => {
  let now = 1e12; const n = net(), P = {}; for (const [i, id] of ['ana', 'kai', 'wen'].entries()) { const t = n.make(id); t.me = { id, name: id, color: '#fff', since: i }; P[id] = new Party(t, t.me, { code: 'ABCDEF', create: !i, timers: false, now: () => now }); await P[id].join(); }
  const { ana, kai, wen } = P, go = (ms) => { now += ms; for (const p of Object.values(P)) p.beat(); }, view = (p) => JSON.stringify([...p.owned()].sort());
  ana.setPlace({ key: 'city:harbor-plaza', name: 'Plaza', lat: 0, lon: 0 }); kai.arrive(1); wen.arrive(1); ana.setOpts({ mode: 'own', minutes: 1 }); assert.ok(ana.startRound()); go(ROUND_LEAD + 10);
  assert.equal(kai.roundState().mode, 'own'); ana.bank({ value: 1200, names: ['50-50 Grind'], edges: [A, B] }); kai.bank({ value: 800, names: [], edges: [A] }); assert.equal(wen.owned().get(A).id, 'ana', 'too small to take it');
  // wen's phone is behind: it hears the next three in the wrong order, one of them twice
  const w = n.all[2]; w.hold = true; kai.bank({ value: 1300, names: [], edges: [A] }); ana.bank({ value: 500, names: [], edges: [C] }); kai.bank({ value: 2000, names: [], edges: [C] }); w.hold = false; const q = w.q.reverse(); for (const f of [...q, q[0]]) f();
  for (const p of [ana, kai, wen]) { assert.equal(p.owned().get(A).id, 'kai'); assert.equal(p.owned().get(C).id, 'kai'); assert.equal(p.owned().get(B).id, 'ana'); } assert.equal(view(ana), view(wen)); assert.equal(view(ana), view(kai));
  assert.deepEqual(wen.roundState().results.map((r) => [r.id, r.value, r.place]), [['kai', 2, 1], ['ana', 1, 2], ['wen', 0, 3]]); assert.equal(partyValue(wen.results('own')[1], 'own'), '1 spot'); assert.equal(partyValue(wen.results('own')[0], 'own'), '2 spots');
  go(60000 + GRACE + BEAT_MS); assert.equal(wen.roundState().phase, 'over'); assert.ok(!kai.bank({ value: 9999, names: [], edges: [B] }), 'after the bell nothing changes hands'); assert.equal(view(ana), view(wen));
  ana.setOpts({ mode: 'points' }); ana.startRound(); go(ROUND_LEAD + 10); assert.equal(wen.owned().size, 0, 'the next round starts with bare metal'); ana.bank({ value: 100, names: [], edges: [A] }); assert.equal(kai.owned().size, 0); assert.ok(MODES.own.desc.length < 170);
});
test('the paint lies on the edge, in its colour, with a flag over the middle', () => {
  const r = { pts: [[0, 1, 0], [4, 1, 0], [10, 0.4, 0]], color: '#ff0000' }, g = edgeStrips([r, { pts: [[0, 0, 5], [3, 0, 5]], color: '#0000ff' }]); assert.equal(g.pos.length, g.col.length);
  const v = Array.from({ length: g.pos.length / 3 }, (_, i) => [g.pos.slice(i * 3, i * 3 + 3), g.col.slice(i * 3, i * 3 + 3)]), first = v.filter(([p]) => p[2] < 2); assert.ok(first.every(([, c]) => c[0] === 1 && c[2] === 0) && v.some(([, c]) => c[2] === 1));
  for (const [p] of first) if (p[0] < 4.01 && p[1] < 1.1) assert.ok(Math.abs(p[2]) < 0.08 || p[1] > 0.9, String(p)); assert.ok(Math.max(...first.map(([p]) => p[1])) > 2, 'the flag'); assert.ok(g.idx.every((i) => i < v.length));
});
