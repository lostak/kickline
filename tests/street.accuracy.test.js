// One street for a whole session (src/net/street.js): everybody sees the same cars and people, over direct
// links only; one game runs them; when it goes, another carries on without anything jumping.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { StreetShare, SEND_MS, DELAY, GONE } from '../src/net/street.js';
import { Session } from '../src/net/session.js';
import { roadNet, Traffic, drivesLeft, carLook } from '../src/drive.js';
import { footNet, People, personLook } from '../src/people.js';
import { makeBlocker } from '../src/canopy.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';

const d = unpackPlace(JSON.parse(readFileSync(new URL('../data/places/coleman.json', import.meta.url))));
const L = assembleLevel({ id: `way/${d.park.id}`, name: 'c', lat: d.lat, lon: d.lon, ring: ringOf(d.park), parkTags: d.park.tags, around: d.around, terrain: null, lidar: null, radius: d.radius });
const solid = makeBlocker({ polys: [L.poly, ...L.buildings.map((b) => b.pts)] });
const roads = roadNet(L.roads, { R: L.world.size - 8, left: drivesLeft(d.lat, d.lon), signals: L.traffic.signals, signs: L.traffic.signs }), walks = footNet(L.roads, { R: 210, signals: L.traffic.signals, blocked: solid });
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const rnd = (seed) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

// riders in one park, each with their own clock, over links with delay, jitter and loss (what main.js does)
class Rider {
  constructor(id, born, skew, seed, net) { Object.assign(this, { id, born, skew, net, since: null, from: null, on: true }); this.cars = new Traffic(roads, { count: 18, seed }); this.folk = new People(walks, { count: 22, seed: seed + 100 }); this.st = new StreetShare({ id, clock: () => net.now + skew }); }
  frame(dt) {
    const now = this.net.now + this.skew; if (this.since == null) this.since = now;
    const boss = this.st.lead(now, this.since);
    if (boss !== this.from) { if (boss == null && this.st.cars.length) { this.before = this.st.cars.map((c) => ({ ...c })); this.beforeFolk = this.st.folk.map((c) => ({ ...c })); this.cars.adopt(this.st.cars, this.st.seeds[0]); this.folk.adopt(this.st.folk, this.st.seeds[1]); this.since = now; this.took = this.net.now; } this.from = boss; }
    if (boss != null) { this.st.step(dt, now); return; }
    this.folk.step(dt, { t: this.net.now, cars: this.cars.cars }); this.cars.step(dt, { t: this.net.now });
    if (this.st.due(now)) this.net.send(this, JSON.stringify(this.st.pack(this.cars.cars, this.folk.folk, [this.cars.seed, this.folk.seed], now, this.since)));
  }
  see() { return this.from != null ? this.st.cars : this.cars.cars; }
  seeFolk() { return this.from != null ? this.st.folk : this.folk.folk; }
}
class Net {
  constructor(seed = 7) { this.now = 1e6; this.q = []; this.riders = []; this.r = rnd(seed); this.bytes = 0; this.log = []; }
  send(from, raw) { this.bytes += raw.length; for (const to of this.riders) if (to !== from && to.on && this.r() > 0.03) this.q.push({ at: this.now + 30 + this.r() * 70, to, from: from.id, raw }); }
  run(sec, each) { for (let i = 0; i < sec * 60; i++) { this.now += 1000 / 60; this.q = this.q.filter((m) => (m.at <= this.now ? (m.to.on && m.to.st.receive(JSON.parse(m.raw), m.from), false) : true)); for (const p of this.riders) if (p.on) p.frame(1 / 60); if (each) each(i); } }
}

test('three riders see the same cars and people in the same places, smoothly, whatever their clocks say', () => {
  const N = new Net(); N.riders = [new Rider('b', 0, 5e5, 11, N), new Rider('a', 0, -3e4, 22, N), new Rider('c', 0, 123, 33, N)];
  N.riders[2].on = N.riders[1].on = false; N.run(3); N.riders[1].on = N.riders[2].on = true; N.run(3);
  assert.deepEqual(N.riders.map((p) => p.from), [null, 'b', 'b'], 'the one who was here first runs it');
  const [H, A, C] = N.riders, past = []; let worst = 0, off = [], jolt = 0, last = null, slip = [];
  N.run(40, () => {
    past.push(H.see().map((c) => ({ x: c.x, z: c.z }))); if (past.length > 60) past.shift();
    assert.equal(A.see().length, H.see().length); assert.equal(A.seeFolk().length, H.seeFolk().length);
    A.see().forEach((c, i) => {
      const was = past.slice(0, 60).reverse().slice(15, 40).reduce((m, p) => Math.min(m, dist(p[i], c)), 99);        // where it was 0.25 to 0.65 s ago
      const d0 = dist(c, { x: C.see()[i].x, z: C.see()[i].z }); if (d0 < 14) off.push(d0); if (was < 14) { worst = Math.max(worst, was); slip.push(was); }
      if (last) { const m = dist(last[i], c); if (m < 14) jolt = Math.max(jolt, Math.abs(m * 60 - c.v)); }
    });
    last = A.see().map((c) => ({ x: c.x, z: c.z }));
  });
  // (the worst is a car 250 m off driving its last fifth of a second here before it starts again elsewhere)
  slip.sort((x, y) => x - y); off.sort((x, y) => x - y);
  assert.ok(slip[Math.floor(slip.length * 0.99)] < 0.3 && worst < 6, `on the host's own path: 99% within ${slip[Math.floor(slip.length * 0.99)].toFixed(2)} m, worst ${worst.toFixed(2)}`);
  assert.ok(off[Math.floor(off.length * 0.95)] < 1.2, `two friends see a car ${off[Math.floor(off.length * 0.95)].toFixed(2)} m apart`);
  assert.ok(jolt < 9, `no jolts: ${jolt.toFixed(1)} m/s off its speed at most`);
  for (let i = 0; i < A.see().length; i++) for (const k of ['colour', 'len', 'h', 'id']) assert.equal(A.see()[i][k], H.see()[i][k]);
  for (let i = 0; i < A.seeFolk().length; i++) assert.deepEqual(A.seeFolk()[i].look, H.seeFolk()[i].look);
  assert.ok(N.bytes / 46 < 12000, `${(N.bytes / 46 / 1000).toFixed(1)} kB a second`);
});

test('the host leaves: one other rider takes over within seconds and the cars drive on from where they were', () => {
  const N = new Net(3); N.riders = [new Rider('m', 0, 0, 1, N), new Rider('k', 0, 999, 2, N), new Rider('z', 0, -999, 3, N)];
  N.riders[1].on = N.riders[2].on = false; N.run(2); N.riders[1].on = N.riders[2].on = true; N.run(15);
  const [H, K, Z] = N.riders; assert.deepEqual([K.from, Z.from], ['m', 'm']);
  H.on = false; const t0 = N.now; N.run(9); const heads = [K, Z].filter((p) => p.from == null); assert.equal(heads.length, 1, 'one of them runs it'); const T = heads[0], F = T === K ? Z : K;
  assert.equal(F.from, T.id); assert.ok(T.took - t0 < GONE + 500); assert.equal(T.cars.cars.length, T.before.length);
  // the cars it took over were set down where they stood
  const R = new Traffic(roads, { count: 18, seed: 5 }); R.adopt(T.before, 77); let kept = 0; for (const b of T.before) { const c = R.cars.find((q) => q.id === b.id); assert.ok(c); if (dist(b, c) < 1) kept++; assert.equal(c.colour, carLook(77, b.id).colour); } assert.equal(kept, T.before.length, `${kept} of ${T.before.length} cars`);
  const P = new People(walks, { count: 22, seed: 5 }); P.adopt(T.beforeFolk, 78); let same = 0; for (const b of T.beforeFolk) { const w = P.folk.find((q) => q.id === b.id); if (w && dist(b, w) < 0.01) same++; if (w) assert.deepEqual(w.look, personLook(78, b.id).look); } assert.ok(same / T.beforeFolk.length > 0.85, `${same} of ${T.beforeFolk.length} people`);
  // the old host comes back after a pause: it joins theirs, nothing jumps back
  H.on = true; H.since = N.now; N.run(3); assert.deepEqual([H.from, T.from, F.from], [T.id, null, T.id]);
});

// Dec 23 2026: one car in eight (every other one caught halfway round a corner) vanished at a hand-over and
// turned up streets away, up to 240 m off.
test('at a hand-over no car moves, wherever it is: on a street, round a corner or half out of one', () => {
  const roads = roadNet(L.roads, { R: L.world.size - 8, left: drivesLeft(d.lat, d.lon), signals: L.traffic.signals, signs: L.traffic.signs });      // (its own: the others leave cars standing in theirs)
  const T = new Traffic(roads, { count: 18, seed: 3 }); let corner = 0, n = 0, worst = 0, turn = 0, far = 0;
  for (let k = 0; k < 60; k++) {
    for (let i = 0; i < 150; i++) T.step(1 / 30, { t: 1e6 + k * 5000 + i * 33 });
    const R = new Traffic(roads, { count: 18, seed: 9 });
    R.adopt(T.cars.map((c) => ({ id: c.id, x: c.x, z: c.z, dx: c.dx, dz: c.dz, v: c.v })), 5);
    for (const c of T.cars) {
      const q = R.cars.find((o) => o.id === c.id); n++; if (c.segs[0].turn) corner++; assert.ok(q);
      worst = Math.max(worst, dist(q, c)); if (dist(q, c) > 0.4) far++; turn = Math.max(turn, Math.acos(Math.min(1, q.dx * c.dx + q.dz * c.dz)) * 180 / Math.PI); assert.equal(q.v, c.v);
      if (q.segs[0].turn && q.segs[0].shared) assert.ok(q.segs[0].node.using.some((u) => u.car === q), 'it holds the junction it is in');
    }
    for (const c of R.cars) R.free(c);              // (both drive on the one road network here)
  }
  assert.ok(n > 1000 && corner > 100, `${corner} of ${n} round a corner`);
  assert.ok(worst < 0.7 && turn < 20 && far <= n / 200, `moved ${worst.toFixed(2)} m, turned ${turn.toFixed(0)} degrees at most, ${far} of ${n} over 40 cm`);      // (two turns side by side can be taken for each other: one car in some hundreds, and then by half a meter)
});

test('a link or a phone that gets slower for good: the cars are driving smoothly again within seconds', () => {
  const st = new StreetShare({ id: 'b', clock: () => 0 }), at = (t) => 40 + 6 * t / 1000; let late = 40, still = 0, worst = 0, last = null; const stood = [];
  for (let now = 0; now < 30000; now += 20) {
    if (now === 8000) late = 1040;                                 // from here every piece of news takes a second longer
    st.clock = () => now; const sent = now - late; if (sent >= 0 && Math.round(sent / 20) % 10 === 0) st.receive({ type: 'st', t: sent, a: sent, sd: [1, 2], c: [Math.round(at(sent) * 20), 0, Math.round(Math.PI / 2 * 1000), 120, 0, 3], p: [] }, 'a');
    st.lead(now, now - 1); st.step(0.02, now); const q = st.cars[0]; if (!q || !Number.isFinite(q.x)) continue;
    if (last !== null) { const m = q.x - last; if (now > 11500) worst = Math.max(worst, Math.abs(m)); if (now > 1000) { still = m < 0.02 ? still + 20 : 0; if (still > 60) stood.push(now); } } last = q.x;
  }
  assert.ok(worst < 0.2, `${worst} m in one frame`); assert.ok(!stood.some((t) => t > 11500), `standing still as late as ${stood.at(-1)}`);
});

test('starting at the same moment settles on one host, whoever is quicker', () => {
  for (let k = 1; k <= 12; k++) { const N = new Net(k * 31), r = rnd(k); N.riders = ['q', 'd', 'x'].map((id, i) => new Rider(id, 0, r() * 1e5, i + k, N)); N.riders.forEach((p) => { p.since = N.now + p.skew - r() * 900; }); N.run(6); assert.equal(N.riders.filter((p) => p.from == null).length, 1, `round ${k}`); const h = N.riders.find((p) => p.from == null).id; assert.ok(N.riders.every((p) => p.from == null || p.from === h)); }
});

test('bad or stale messages change nothing; a car that starts again elsewhere does not fly there', () => {
  let now = 1000; const S = new StreetShare({ id: 'me', clock: () => now });
  for (const m of [null, {}, { t: 1, a: 1, sd: [1, 2], c: [1], p: [] }, { t: 1, a: 1, sd: [1, 2], c: [1, 2, 3, 4, 5, NaN], p: [] }, { t: 1, a: -5, sd: [1, 2], c: [], p: [] }, { t: 1, a: 1, sd: [1, 2], c: Array(6 * 500).fill(0), p: [] }]) S.receive(m, 'x');
  assert.equal(S.hosts.size, 0); const msg = (t, x) => ({ type: 'st', t, a: 9000, sd: [1, 2], c: [x * 20, 0, 1571, 160, 0, 0], p: [] });
  S.receive(msg(500, 0), 'x'); assert.equal(S.lead(now, 900), 'x'); now += 200; S.receive(msg(700, 1.6), 'x'); now += 200; S.receive(msg(600, 50), 'x'); S.receive(msg(900, 90), 'x'); now += 200; S.receive(msg(1100, 91.6), 'x');
  const seen = []; for (let i = 0; i < 40; i++) { now += 1000 / 60; S.step(1 / 60, now); seen.push(S.cars[0].x); }
  assert.ok(seen.every((x) => x < 6 || x >= 89.9), 'never in between'); assert.ok(seen[0] < 6 && seen.at(-1) > 91 && seen.at(-1) < 95, `${seen.at(-1)}`);
  now += GONE; assert.equal(S.lead(now, 900), null); assert.ok(DELAY > SEND_MS);
});

test('only over direct links: a rider on the relay costs it nothing', () => {
  const sent = [], t = { onMessage() {}, onPeers() {}, send: (m, o) => sent.push([m, o]), link: (id) => ({ route: id === 'near' ? 'direct' : 'relay', rtt: 20, loss: 0 }) }; let now = 5000;
  const s = new Session(t, { id: 'me', name: 'M', color: '#fff' }, { parkKey: 'x', clock: () => now }); s.joined = true; const go = () => s.shareStreet([], [], [1, 2], 0, now);
  assert.equal(go(), false); s.syncPeers([{ id: 'far', name: 'F' }]); assert.equal(go(), false); s.syncPeers([{ id: 'far', name: 'F' }, { id: 'near', name: 'N' }]); assert.equal(go(), true); assert.equal(sent.length, 1); assert.equal(sent[0][1].relay, false); assert.equal(go(), false, 'five a second'); now += SEND_MS; assert.equal(go(), true);
  s.receive({ type: 'st', t: 1, a: 1e6, sd: [1, 2], c: [], p: [] }, 'near'); assert.equal(s.street.lead(now, 0), 'near'); s.syncPeers([]); assert.equal(s.street.lead(now, 0), null, 'gone from the room: gone from the street');
});
