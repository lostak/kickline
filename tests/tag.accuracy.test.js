// Tag (src/net/tag.js, party.js): everybody agrees who is it and how long they had it, whatever comes late, twice, never or
// from two at once; a rail is safe; nobody is tagged straight back; and somebody who left doesn't take the game with them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TAG, newTag, passTag, laterTag, cleanTag, hadIt, freeFor, nearest, canTag } from '../src/net/tag.js';
import { Party, MODES, ROUND_LEAD, GRACE, rankRows } from '../src/net/party.js';
import { partyValue } from '../src/crew.js';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { World } from '../src/world.js';

const at = (x, z, more = {}) => ({ pos: { x, y: 0, z }, ...more });

test('the token: every ms of the round is somebody\'s, and never two people\'s', () => {
  let t = newTag('a'); t = passTag(t, 'b', 10000); t = passTag(t, 'c', 25000); t = passTag(t, 'a', 31000);
  assert.deepEqual([t.n, t.it, t.from, t.at], [3, 'a', 'c', 31000]); assert.deepEqual(['a', 'b', 'c'].map((id) => hadIt(t, id, 40000)), [19000, 15000, 6000]);
  for (const el of [31000, 33333, 60000]) assert.equal(['a', 'b', 'c'].reduce((n, id) => n + hadIt(t, id, el), 0), el);
  assert.equal(freeFor(t, 'b', 40000), 25); assert.equal(freeFor(t, 'd', 40000, 38000), 2, 'only since you came'); assert.equal(freeFor(t, 'a', 40000), 21); assert.equal(freeFor(null, 'a', 0), 0);
  assert.equal(passTag(t, 'b', 100).at, 31000, 'time never runs backwards');
});

test('two tokens at once: everybody keeps the same one, whichever they heard first', () => {
  const t = passTag(newTag('a'), 'b', 5000), touch = passTag(t, 'c', 9000), hand = passTag(t, 'd', 8000, null), same = passTag(t, 'd', 9000);
  for (const [x, y, want] of [[t, touch, touch], [touch, hand, touch], [touch, same, touch], [passTag(touch, 'a', 9500), hand, 'later']]) { const p = laterTag(x, y), q = laterTag(y, x); assert.deepEqual(p, q); if (want !== 'later') assert.deepEqual(p, want); else assert.equal(p.n, 3); }
  assert.deepEqual(laterTag(null, t), t);
});

test('off the wire: rubbish is no token, and numbers are kept in bounds', () => {
  for (const w of [null, 1, {}, { it: 'a' }, { it: 5, n: 1 }, { it: 'a', n: -1 }, { it: 'a', n: 1.5 }, { it: '', n: 1 }]) assert.equal(cleanTag(w), null);
  assert.deepEqual(cleanTag({ it: 'a', n: 2, from: 7, at: -5, ms: { b: 'x', c: 1e99, d: 12.4 }, junk: 1 }), { n: 2, it: 'a', from: null, at: 0, ms: { b: 0, c: 1e8, d: 12 } });
  assert.ok(Object.keys(cleanTag({ it: 'a', n: 0, ms: Object.fromEntries(Array.from({ length: 500 }, (_, i) => ['p' + i, 1])) }).ms).length <= 24);
  const t = passTag(newTag('a'), 'b', 5000); assert.deepEqual(cleanTag(JSON.parse(JSON.stringify(t))), t);
});

test('a touch: close enough, on your level, not on a rail, and the free one before the one on a rail', () => {
  const me = at(0, 0).pos, one = (s) => nearest(me, [{ id: 'b', s }]);
  assert.ok(one(at(TAG.touch - 0.05, 0)).touch); assert.ok(!one(at(TAG.touch + 0.05, 0)).touch); assert.ok(!one({ pos: { x: 0.5, y: 3, z: 0 } }).touch, 'on the roof above you'); assert.ok(!one(at(0.5, 0, { grind: { name: '50-50' } })).touch);
  const n = nearest(me, [{ id: 'rail', s: at(1, 0, { grind: { name: '50-50' } }) }, { id: 'far', s: at(9, 0) }, { id: 'near', s: at(4, 0) }, { id: 'nowhere', s: null }]); assert.equal(n.id, 'near'); assert.equal(n.d, 4); assert.equal(nearest(me, []), null);
  const t = passTag(newTag('a'), 'b', 5000); assert.ok(!canTag(newTag('a'), 'a', 0), 'the first one waits too: you may all be standing together'); assert.ok(canTag(newTag('a'), 'a', TAG.head)); assert.ok(!canTag(t, 'b', 5000 + TAG.head - 1)); assert.ok(canTag(t, 'b', 5000 + TAG.head)); assert.ok(!canTag(t, 'a', 1e6));
});

test('the one who is it is faster, by what it says, and nobody else is any faster than before', () => {
  const top = (pace) => { const s = createSkater(new World([], { size: 400 }), { x: 0, z: -300, yaw: 0 }); if (pace) s.pace = pace; let v = 0; for (let i = 0; i < 1800; i++) { const inp = emptyInput(); inp.push = true; step(s.world || W, s, inp, 1 / 120); v = Math.max(v, Math.hypot(s.vel.x, s.vel.z)); } return v; }, W = new World([], { size: 400 });
  const was = top(0); assert.equal(top(1), was); const r = top(TAG.pace) / was; assert.ok(r > 1.08 && r < 1.2, `${r.toFixed(3)} times`);
});

// ---- phones, with a net that can lose and hold back messages ----
const wire = () => {
  const all = new Map(), N = { drop: () => false, hold: null }, tell = () => { for (const p of all.values()) p.peers([...all.values()].map((q) => q.me)); };
  N.make = (id) => { let on = () => {}, peers = () => {}; return { onMessage: (f) => { on = f; }, onPeers: (f) => { peers = f; }, async join(room, me) { all.set(id, { me, on: (m, f) => on(m, f), peers: (l) => peers(l) }); tell(); }, leave() { all.delete(id); tell(); }, send(m) { const c = JSON.stringify(m); for (const [k, p] of all) if (k !== id && !N.drop(id, k, m)) { if (N.hold) N.hold.push(() => p.on(JSON.parse(c), id)); else p.on(JSON.parse(c), id); } } }; };
  return N;
};
async function party(names = ['ana', 'kai', 'wen'], minutes = 2) {
  let now = 1e6; const W = wire(), P = {}, spot = {}; for (const [i, id] of names.entries()) { P[id] = new Party(W.make(id), { id, name: id, since: now++ }, { now: () => now, timers: false, rnd: () => 0, ...(i ? { code: P[names[0]].code } : { create: true }) }); await P[id].join(); spot[id] = at(i * 20, 0); }
  const L = P[names[0]]; L.setPlace({ key: 'city:harbor-plaza', name: 'Plaza', lat: 0, lon: 0 }); for (const id of names.slice(1)) P[id].arrive(1); L.setOpts({ mode: 'tag', minutes });
  const look = (id) => P[id].tagTick(spot[id].pos, names.filter((n) => n !== id && P[n].joined).map((n) => ({ id: n, s: spot[n] })));
  // (a rider drifts a little, so nobody is asleep unless a test says so)
  const go = (ms, asleep = []) => { for (let t = 0; t < ms; t += 250) { now += 250; for (const id of names) if (P[id].joined) { if (!asleep.includes(id)) spot[id].pos.z = (now / 1000) % 12; look(id); if (now % 1000 < 250) P[id].beat(); } } };
  const its = () => names.filter((n) => P[n].joined).map((n) => P[n].round.tag.it), meet = (a, b) => { spot[a].pos.x = spot[b].pos.x + 1; P[a].lastPos = null; }, part = () => names.forEach((n, i) => { spot[n].pos.x = i * 20; });
  return { P, W, spot, go, look, its, meet, part, L, all: names.map((n) => P[n]) };
}
const same = (a) => assert.equal(new Set(a.map((x) => JSON.stringify(x))).size, 1, JSON.stringify(a));

test('stopped early: the same whole seconds on every phone, though the news took a moment longer to reach one', async () => {
  const G = await party(); G.L.startRound(); G.part(); G.go(ROUND_LEAD + 9000); G.P.kai.round.start += 40; while (G.L.roundState().elapsed % 1000) G.go(250);
  const el = G.L.roundState().elapsed; G.L.endRound(); const K = G.P.kai.round; assert.equal(K.end - K.start, el, 'as long as the leader had it, wherever it starts');
  K.end -= 40; assert.ok(Math.floor((K.end - K.start) / 1000) < el / 1000, 'and with an end that is off, its own clock says a second less'); G.go(GRACE + 1000);
  const T = G.all.map((p) => p.results().map((r) => [r.id, r.value]).sort()); same(T); assert.equal(Math.max(...T[0].map((r) => r[1])), el / 1000);
});

test('three phones: a touch is one for all, the table is the same for all, and the longest free wins', async () => {
  const G = await party(); assert.match(MODES.tag.desc, /rail/); assert.ok(G.L.startRound()); same(G.its()); const first = G.its()[0];
  G.meet('ana', 'kai'); assert.equal(G.look('ana'), null, 'not in the countdown'); assert.equal(G.look('kai'), null); G.part(); G.go(ROUND_LEAD + 10000); same(G.its()); assert.equal(G.its()[0], first);
  const [b, c] = ['ana', 'kai', 'wen'].filter((n) => n !== first); G.meet(first, b); G.go(250); same(G.its()); assert.equal(G.its()[0], b);
  G.go(1500); assert.equal(G.its()[0], b, 'not straight back'); G.part(); G.go(20000); G.meet(b, c); G.spot[c].grind = { name: '50-50 Grind' }; G.go(5000); assert.equal(G.its()[0], b, 'safe on the rail'); delete G.spot[c].grind; G.go(250); same(G.its()); assert.equal(G.its()[0], c); G.part();
  G.go(130000 + GRACE); for (const p of G.all) assert.equal(p.roundState().phase, 'over'); const res = G.all.map((p) => p.results().map((r) => [r.id, r.value, r.place])); same(res);
  assert.equal(res[0][0][0], first, 'had it the least'); assert.equal(res[0].at(-1)[0], c);
  const had = res[0].reduce((n, r) => n + 120 - r[1], 0); assert.ok(had >= 120 && had <= 123, `${had} s of it in a 120 s round`); assert.equal(partyValue({ value: 42 }, 'tag'), '42 s free');
  assert.ok(G.L.startRound()); assert.notEqual(G.its()[0], first, 'somebody else starts the next one');
});

test('lost, late and twice: a touch that only one phone heard gets round, and an old one changes nothing', async () => {
  const G = await party(); G.L.startRound(); G.go(ROUND_LEAD + 6000); const a = G.its()[0], [b, c] = ['ana', 'kai', 'wen'].filter((n) => n !== a);
  G.W.drop = (from, to, m) => m.type === 'tag'; G.meet(a, b); G.look(a); assert.equal(G.P[a].round.tag.it, b); assert.equal(G.P[c].round.tag.it, a, 'nobody heard'); G.W.drop = () => false; G.part(); G.go(2500); same(G.its()); assert.equal(G.its()[0], b);
  // messages held back a while, then all at once and backwards
  G.go(4000); G.W.hold = []; G.meet(b, c); G.look(b); G.part(); G.go(3000); const held = G.W.hold; G.W.hold = null; for (const f of held.reverse()) f(); G.go(2500); same(G.its()); assert.equal(G.its()[0], c); for (const f of held) f(); G.go(2500); same(G.its()); assert.equal(G.its()[0], c); same(G.all.map((p) => p.round.tag));
});

test('whoever is it leaves, or puts the phone down: the leader hands it on, and nobody who left can win', async () => {
  const G = await party(['ana', 'kai', 'wen', 'juno']); G.L.startRound(); G.go(ROUND_LEAD + 3000); let a = G.its()[0]; if (a === 'ana') { G.meet('ana', 'kai'); G.go(250); a = 'kai'; G.part(); } G.go(6000);
  G.P[a].leave(); G.go(TAG.gone + 3000); same(G.its()); assert.notEqual(G.its()[0], a); const row = G.L.results().find((r) => r.id === a); assert.equal(row.value, 0); assert.ok(row.gone);
  const b = G.its()[0]; G.go(TAG.idle + 4000, [b]); same(G.its()); assert.notEqual(G.its()[0], b, 'asleep'); const c = G.its()[0]; G.go(TAG.idle + 4000); assert.equal(G.its()[0], c, 'awake: keeps it');
});

test('it takes two, a late one counts from when they came, and beaming in next to somebody is no touch', async () => {
  const one = await party(['ana']); assert.equal(one.L.startRound(), false);
  const G = await party(['ana', 'kai', 'wen'], 0); G.P.wen.arrive(null); G.L.startRound(); assert.ok(!G.its().includes('wen')); G.go(ROUND_LEAD + 30000); assert.equal(G.L.results().find((r) => r.id === 'wen').value, 0); G.P.wen.arrive(1); G.go(10000);
  for (const p of G.all) { const v = p.results().find((r) => r.id === 'wen').value; assert.ok(v >= 8 && v <= 10, `${v} s`); }
  const a = G.its()[0], b = a === 'ana' ? 'kai' : 'ana'; G.spot[a].pos.x = 300; G.go(4000); G.spot[a].pos.x = G.spot[b].pos.x + 1; assert.equal(G.look(a), null, 'just beamed in'); G.go(2000); assert.equal(G.its()[0], a); G.go(1500); assert.equal(G.its()[0], b);
  assert.deepEqual(rankRows([{ id: 'x', name: 'x', free: 3 }, { id: 'y', name: 'y', free: 9 }], 'tag').map((r) => r.id), ['y', 'x']);
});
