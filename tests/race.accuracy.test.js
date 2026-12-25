// A party race (src/net/race.js, party.js): a way round that can be ridden, the same rings for everyone, the right winner
// whatever comes late or twice, and an end nobody has to wait for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RACE, cleanRoute, cleanScore, planRace, raceRead, raceScore, raceTime, reachFrom, slot, through } from '../src/net/race.js';
import { Party, ROUND_LEAD, GRACE } from '../src/net/party.js';
import { partyValue } from '../src/crew.js';
import { turnTo } from '../src/raceview.js';
import { createCity } from '../src/citystreets.js';
import { World, polyFeature } from '../src/world.js';

const dice = (k = 1) => () => (k = (k * 16807) % 2147483647) / 2147483647, { world } = createCity();
// can you get from a to b? asked of a fresh map around a, not of the one the route came from
const gets = (W, a, b) => { const G = reachFrom((x, z) => W.height(x, z), a[0], a[1], 130), i = Math.round((b[0] - a[0]) / 1.5), j = Math.round((b[1] - a[1]) / 1.5); return G.dist(i, j); };

test('every spot in the city has a race: on open ground, rings apart, each reached from the last without climbing', () => {
  for (const sp of world.spots) for (const seed of [3, 77]) {
    const r = planRace(world, sp.start, { rnd: dice(seed) }); assert.ok(r, sp.id); assert.ok(r.length >= 5 && r.length <= RACE.gates + 1, `${sp.id}: ${r.length}`); assert.deepEqual(r[0], r.at(-1), 'home again');
    for (let k = 1; k < r.length; k++) {
      const [a, b] = [r[k - 1], r[k]], d = Math.hypot(a[0] - b[0], a[1] - b[1]), way = gets(world, a, b); assert.ok(d > 5, `${sp.id}: rings ${d.toFixed(1)} m apart`); assert.ok(way < 260, `${sp.id}: ring ${k} is ${way} m from the one before`);
      const h = world.height(...b); for (const [u, v] of [[1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]]) assert.ok(Math.abs(world.height(b[0] + u, b[1] + v) - h) < 0.4, `${sp.id}: ring ${k} stands level`);
    }
    // eight riders fit on the line, facing the first ring, nobody on top of anybody
    const S = Array.from({ length: 8 }, (_, k) => slot(r, k)); for (const [i, p] of S.entries()) { for (const q of S.slice(i + 1)) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 1); const f = [Math.sin(p.yaw), Math.cos(p.yaw)], to = [r[1][0] - r[0][0], r[1][1] - r[0][1]]; assert.ok((f[0] * to[0] + f[1] * to[1]) / Math.hypot(...to) > 0.999); assert.ok((p.x - r[0][0]) * f[0] + (p.z - r[0][1]) * f[1] < 0, 'behind the line'); }
  }
  assert.notDeepEqual(planRace(world, world.spots[0].start, { rnd: dice(3) }), planRace(world, world.spots[0].start, { rnd: dice(4) }), 'another way round another time');
});

test('walls are walls: rings stay on your side of one, and a box of a room has no race', () => {
  const box = (x0, x1, z0, z1, h) => polyFeature([{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }], h, 'building');
  const wall = new World([], { size: 90, extra: [box(20, 21, -200, 200, 4)] }), r = planRace(wall, { x: 0, z: 0 }, { rnd: dice(9) }); assert.ok(r); for (const [x, z] of r) assert.ok(x < 19 && Math.abs(z) < 90, `ring at ${x}, ${z}`);
  assert.equal(gets(wall, [0, 0], [30, 0]), Infinity); assert.equal(planRace(new World([], { size: 9 }), { x: 0, z: 0 }), null);
  // from up on a roof: on the ground beside it
  const roof = new World([], { size: 90, extra: [box(-5, 5, -5, 5, 6)] }), q = planRace(roof, { x: 0, z: 0 }, { rnd: dice(2) }); assert.ok(q); for (const p of q) assert.equal(roof.height(...p), 0);
});

test('through a ring at any speed, not past it, and only the next one', () => {
  const r = [[0, 0], [20, 0], [40, 0], [0, 0]];
  assert.ok(!through(r, 0, { x: 10, z: 0 }, { x: 15, z: 0 })); assert.ok(through(r, 0, { x: 10, z: 0 }, { x: 16.5, z: 0 })); assert.ok(through(r, 0, { x: 12, z: 0 }, { x: 28, z: 0 }), 'over it between two frames');
  assert.ok(!through(r, 0, { x: 12, z: 5 }, { x: 28, z: 5 }), 'beside it'); assert.ok(!through(r, 1, { x: 19, z: 0 }, { x: 21, z: 0 }), 'the one behind you'); assert.ok(!through(r, 3, { x: 0, z: 0 }, { x: 0, z: 0 }), 'none left');
  assert.ok(!through(r, 1, { x: 0, z: 0 }, { x: 80, z: 0 }), 'put somewhere else: only where you land');
});

test('one number says who is ahead, and reads back', () => {
  for (const [n, ms] of [[1, 0], [3, 12345], [8, 9999999]]) assert.deepEqual(raceRead(raceScore(n, ms)), { n, ms: Math.min(ms, 9999998 + 1) });
  assert.ok(raceScore(3, 90000) > raceScore(2, 100)); assert.ok(raceScore(3, 40000) > raceScore(3, 40001)); assert.equal(raceScore(0, 5), 0); assert.deepEqual(raceRead(0), { n: 0, ms: 0 });
  assert.equal(raceTime(43250), '0:43.2'); assert.equal(raceTime(605990), '10:05.9'); const r = [[0, 0], [9, 0], [0, 0]];
  assert.equal(cleanScore(raceScore(2, 500), r), raceScore(2, 500)); assert.equal(cleanScore(raceScore(3, 500), r), 0, 'more rings than there are'); assert.equal(cleanScore('x', r), 0); assert.equal(cleanScore(5e7, null), 0);
  assert.equal(cleanRoute([[0, 0], [1, 2]]), null); assert.equal(cleanRoute([[0, 0], [1, NaN], [0, 0]]), null); assert.equal(cleanRoute(Array(40).fill([1, 1])), null); assert.deepEqual(cleanRoute([[0, 0.04], [1, 2, 'x'], [0, 0]]), [[0, 0], [1, 2], [0, 0]]);
});

test('the arrow points the way you have to turn', () => {
  const at = { x: 0, z: 0 }, deg = (v) => Math.round(v * 180 / Math.PI);          // looking along -z, +x is on the right
  assert.equal(deg(turnTo(at, 0, -1, [0, -9])), 0); assert.equal(deg(turnTo(at, 0, -1, [9, 0])), 90); assert.equal(deg(turnTo(at, 0, -1, [-9, 0])), -90); assert.equal(Math.abs(deg(turnTo(at, 0, -1, [0, 9]))), 180); assert.equal(deg(turnTo(at, 1, 0, [0, 9])), 90);
});

// ---- three phones ----
const wire = () => { const all = new Map(); return { all, late: [], make: (id) => { let on = () => {}, peers = () => {}; const t = { onMessage: (f) => { on = f; }, onPeers: (f) => { peers = f; }, async join(room, me) { all.set(id, { me, on: (m, f) => on(m, f), peers: (l) => peers(l) }); for (const p of all.values()) p.peers([...all.values()].map((q) => q.me)); }, leave() { all.delete(id); for (const p of all.values()) p.peers([...all.values()].map((q) => q.me)); }, send(m) { const c = JSON.parse(JSON.stringify(m)); for (const [k, p] of all) if (k !== id) p.on(c, id); } }; return t; } }; };
const ROUTE = [[0, 0], [20, 0], [20, 20], [0, 0]];
async function three() {
  let now = 1e6; const W = wire(), mk = async (id, o) => { const p = new Party(W.make(id), { id, name: id, since: now++ }, { now: () => now, timers: false, ...o }); await p.join(); return p; };
  const ana = await mk('ana', { create: true }), kai = await mk('kai', { code: ana.code }), wen = await mk('wen', { code: ana.code }), all = [ana, kai, wen]; ana.setPlace({ key: 'city:harbor-plaza', name: 'Plaza', lat: 0, lon: 0 }); kai.arrive(1); wen.arrive(1);
  const go = (ms) => { for (let t = 0; t < ms; t += 250) { now += 250; for (const p of all) if (p.joined) p.beat(); } };
  // ride through the next ring
  const ring = (p) => { const n = raceRead(p.mine.race).n, g = p.round.route[n + 1]; return p.ride({ x: g[0], z: g[1] }); };
  return { ana, kai, wen, all, go, ring };
}
test('a race for three: the same rings everywhere, first home wins, and it ends when all are home', async () => {
  const { ana, kai, wen, all, go, ring } = await three(); ana.setOpts({ mode: 'race' }); assert.equal(ana.startRound(), false, 'no race without a way round'); assert.ok(ana.startRound({ route: ROUTE }));
  for (const p of all) { assert.deepEqual(p.roundState().route, ROUTE); assert.equal(p.ride({ x: 20, z: 0 }), 0, 'not before the start'); }
  go(ROUND_LEAD + 1000); for (const p of all) p.ride({ x: 0, z: 0 });
  assert.equal(ring(kai), 1); go(1000); assert.equal(ring(ana), 1); assert.equal(ring(ana), 2); assert.equal(ana.ride({ x: 20, z: 20 }), 0, 'once each');
  for (const p of all) assert.deepEqual(p.results('race').map((r) => [r.id, raceRead(r.value).n, r.place]), [['ana', 2, 1], ['kai', 1, 2], ['wen', 0, 3]]);
  assert.equal(partyValue(wen.results('race')[1], 'race'), '1 of 3 rings'); go(4000); ring(kai); assert.equal(ring(kai), 3); go(2000); assert.equal(ring(ana), 3);
  const top = wen.results('race')[0]; assert.equal(top.id, 'kai'); assert.match(partyValue(top, 'race'), /^0:0[56]\.\d$/); assert.equal(wen.roundState().phase, 'live', 'one still out'); ring(wen); ring(wen); ring(wen); go(1000 + GRACE);
  for (const p of all) { assert.equal(p.roundState().phase, 'over'); assert.deepEqual(p.results('race').map((r) => r.id), ['kai', 'ana', 'wen']); }
  ana.setOpts({ mode: 'points' }); assert.ok(ana.startRound()); assert.equal(kai.round.route, undefined);
});
test('a rider who never gets home holds nobody up; one who left is not waited for; late and old scores change nothing', async () => {
  const { ana, kai, wen, go, ring } = await three(); ana.setOpts({ mode: 'race' }); ana.startRound({ route: ROUTE }); go(ROUND_LEAD + 1000); for (const p of [ana, kai, wen]) p.ride({ x: 0, z: 0 });
  ring(kai); const old = { type: 'score', round: ana.round.id, pts: 0, best: 0, n: 0, race: kai.mine.race }; ring(kai); ana.receive(old, 'kai'); ana.receive({ ...old, race: raceScore(9, 1) }, 'kai'); assert.equal(raceRead(ana.scores.get('kai').race).n, 2, 'an old one, and a lie');
  ring(kai); go(RACE.wait - 3000); assert.equal(ana.roundState().phase, 'live'); go(4000 + GRACE); for (const p of [ana, kai, wen]) assert.equal(p.roundState().phase, 'over', 'time is up');
  ana.startRound({ route: ROUTE }); go(ROUND_LEAD + 500); wen.leave(); for (const p of [ana, kai]) { p.ride({ x: 0, z: 0 }); ring(p); ring(p); ring(p); } go(500 + GRACE); assert.equal(kai.roundState().phase, 'over');
});
