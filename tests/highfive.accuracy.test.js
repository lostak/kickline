// High fives (src/highfive.js): the hand is up in time and where the other one is, a slap happens as you pass and only then,
// both phones count it whatever the lag and frame rate, and a stranger's phone can't hand itself points from afar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FIVE, Fives, free, passing } from '../src/highfive.js';
import { Session } from '../src/net/session.js';
import { ACHIEVEMENTS, Progress } from '../src/progress.js';

const rider = (x, z, vx, vz, more = {}) => ({ pos: { x, y: 0, z }, vel: { x: vx, y: 0, z: vz }, yaw: Math.atan2(vx, vz), bail: 0, ...more });
// two riders going straight; what a sees of them. -> [{ t, d, k }] of each slap, and how far up the hand was before
function pass(a, b, { fps = 60, secs = 5, edit } = {}) {
  const f = new Fives(), dt = 1 / fps, hits = []; let far = 0, gap = 9;
  for (let t = 0; t < secs; t += dt) {
    for (const r of [a, b]) { r.pos.x += r.vel.x * dt; r.pos.z += r.vel.z * dt; } if (edit) edit(t, a, b);
    const d = Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z), n = f.tick(a, [{ id: 'b', s: b }], t, dt).length, m = f.mine(); if (n) { hits.push({ t, d, w: m.w }); gap = Math.hypot(m.at.x - (a.pos.x + b.pos.x) / 2, m.at.z - (a.pos.z + b.pos.z) / 2); } if (m && m.w > 0.05) far = Math.max(far, d);
  }
  return { hits, far, gap, f };
}

test('passing: when and how close, for two going opposite ways, one standing, and side by side', () => {
  const p = passing(rider(0, 0, 0, 5), rider(1, 20, 0, -5)); assert.ok(Math.abs(p.t - 2) < 1e-9 && Math.abs(p.miss - 1) < 1e-9); assert.ok(!p.gone); assert.ok(passing(rider(0, 0, 0, 5), rider(1, -3, 0, -5)).gone);
  assert.ok(Math.abs(passing(rider(0, 0, 0, 4), rider(1.5, 8, 0, 0)).t - 2) < 1e-9); assert.equal(passing(rider(0, 0, 0, 5), rider(1.2, 0, 0, 5)).t, 0);
});

test('one slap as you pass, hands up and between you, at any speed and frame rate', () => {
  for (const fps of [10, 30, 60, 120]) for (const v of [2, 5, 9, 13]) for (const side of [0.7, 1.2, 1.7]) {
    const go = 12 + v * 1.5, r = pass(rider(0, 0, 0, v), rider(side, go, 0, -v), { fps, secs: go / v + 1 }), tag = `${fps} fps, ${v} m/s, ${side} m`; assert.equal(r.hits.length, 1, tag);
    assert.ok(r.hits[0].d < side + 2 * v / fps + 0.6, `${tag}: as you pass, not before (${r.hits[0].d.toFixed(2)})`); assert.ok(r.hits[0].w > 0.4, tag); assert.ok(r.gap < 0.01 + 2 * v / fps, tag); assert.ok(r.far > side + 0.5, `${tag}: it was coming up before`);
  }
});

test('rolling along next to each other counts too; catching up from behind does', () => {
  assert.equal(pass(rider(0, 0, 0, 5), rider(1.3, 0, 0, 5)).hits.length, 1, 'and not over and over'); assert.equal(pass(rider(0, 0, 0, 7), rider(1.3, 6, 0, 4)).hits.length, 1);
});

test('no slap: too wide, standing about, up on something, busy with a trick, or down', () => {
  const n = (b, o, a = {}) => pass(rider(0, 0, 0, 5, a), rider(1, 20, 0, -5, b), o).hits.length; assert.equal(n({}), 1);
  assert.equal(pass(rider(0, 0, 0, 5), rider(2.4, 20, 0, -5)).hits.length, 0); assert.equal(pass(rider(0, 0, 0, 0), rider(1, 0, 0, 0)).hits.length, 0);
  for (const b of [{ bail: 1 }, { grind: {} }, { lip: {} }, { flip: {} }, { grab: {} }, { manual: {} }, { tow: {} }, { wallride: {} }]) { assert.ok(!free(rider(0, 0, 0, 1, b))); assert.equal(n(b), 0, JSON.stringify(b)); assert.equal(n({}, {}, b), 0, 'me: ' + JSON.stringify(b)); }
  const up = rider(1, 20, 0, -5); up.pos.y = 1.2; assert.equal(pass(rider(0, 0, 0, 5), up).hits.length, 0); assert.ok(free(rider(0, 0, 0, 1, { walk: { v: 1, climb: 0 } })), 'on foot is fine');
});

test('the hand comes down again, and there is a while before the next one with the same friend', () => {
  const r = pass(rider(0, 0, 0, 5), rider(1, 20, 0, -5), { secs: 6 }); assert.equal(r.f.mine(), null); assert.equal(r.f.pose('b'), null);
  // round and round each other for twenty seconds
  let h = 0; const f = new Fives(); for (let i = 0; i < 1200; i++) { const t = i / 60, a = t * 2.4, me = rider(Math.sin(a) * 2, Math.cos(a) * 2, Math.cos(a) * 4.8, -Math.sin(a) * 4.8), s = rider(1.2, 0, 0, 0); h += f.tick(me, [{ id: 'b', s }], t, 1 / 60).length; } assert.ok(h >= 2 && h <= 20 / FIVE.again + 1, `${h}`);
});

// two phones, `lag` ms apart: each sees the other where they were, and carries them on from there
function phones(lag, side, v, fps) {
  let now = 1000; const wire = [], on = {}, got = { a: 0, b: 0 }, F = { a: new Fives(), b: new Fives() }, S = {}, R = { a: rider(0, 0, 0, v), b: rider(side, 26, 0, -v) }, past = [];
  const seen = (id) => { const p = past.find((q) => q.t >= now - lag) || past.at(-1); return p[id]; }, other = { a: 'b', b: 'a' };
  for (const id of ['a', 'b']) {
    const t = { join: async () => {}, onMessage: (f) => { on[id] = f; }, onPeers() {}, leave() {}, send: (m) => wire.push({ at: now + lag, to: other[id], from: id, m: JSON.parse(JSON.stringify(m)) }) };
    S[id] = new Session(t, { id, name: id }, { parkKey: 'p', clock: () => now, onFive: (from) => { if (F[id].told(from, R[id], seen(from), now / 1000)) got[id]++; } }); S[id].joined = true;
  }
  for (const id of ['a', 'b']) S[id].syncPeers([{ id: other[id], name: other[id] }]);
  for (let i = 0; i < 7 * fps; i++) {
    now += 1000 / fps; for (const r of [R.a, R.b]) r.pos.z += r.vel.z / fps; past.push({ t: now, a: { ...R.a, pos: { ...R.a.pos } }, b: { ...R.b, pos: { ...R.b.pos } } }); while (past.length > 200) past.shift();
    for (const w of wire.splice(0).sort((x, y) => x.at - y.at)) if (w.at <= now) on[w.to](w.m, w.from); else wire.push(w);
    for (const id of ['a', 'b']) for (const hit of F[id].tick(R[id], [{ id: other[id], s: seen(other[id]) }], now / 1000, 1 / fps)) { got[id]++; S[id].five(hit); }
  }
  return got;
}
test('both phones count it, once, whatever the lag', () => {
  for (const lag of [0, 60, 150, 300]) for (const side of [0.8, 1.6]) for (const v of [3, 6]) for (const fps of [20, 60]) assert.deepEqual(phones(lag, side, v, fps), { a: 1, b: 1 }, `${lag} ms, ${side} m, ${v} m/s, ${fps} fps`);
  assert.deepEqual(phones(60, 3, 5, 60), { a: 0, b: 0 }, 'too wide for both');
});

test('their word only goes so far: from across the park, twice, from somebody not here, or about somebody else', () => {
  const f = new Fives(), me = rider(0, 0, 0, 3); assert.equal(f.told('b', me, rider(0, FIVE.trust + 1, 0, 0), 10), false); assert.equal(f.told('b', me, null, 10), false); assert.equal(f.told('b', { ...me, bail: 1 }, rider(1, 0, 0, 0), 10), false);
  assert.equal(f.told('b', me, rider(1, 0, 0, 0), 10), true); assert.equal(f.told('b', me, rider(1, 0, 0, 0), 11), false);
  const got = [], S = new Session({ join: async () => {}, onMessage() {}, onPeers() {}, leave() {}, send() {} }, { id: 'me', name: 'me' }, { parkKey: 'p', clock: () => 0, onFive: (id) => got.push(id) }); S.joined = true; S.syncPeers([{ id: 'b', name: 'b' }]);
  S.receive({ type: 'five', w: 'me' }, 'ghost'); S.receive({ type: 'five', w: 'cy' }, 'b'); S.receive({ type: 'five' }, 'b'); assert.deepEqual(got, []); S.receive({ type: 'five', w: 'me' }, 'b'); assert.deepEqual(got, ['b']);
});

test('it counts toward its goals', () => { const p = new Progress(); p.add('fives'); assert.equal(p.stat('fives'), 1); assert.equal(ACHIEVEMENTS.filter((a) => a.stat === 'fives').length, 2); });
