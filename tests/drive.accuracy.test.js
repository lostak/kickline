// Moving traffic (src/drive.js): the road network from real map streets, and the rules every car keeps:
// its side of the road, its distance, red lights, stop signs, turns at junctions, and never through you.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { roadNet, Traffic, drivesLeft, track, at, offset, turnPath, hitCar, bumper, towStep, loudness, KEEP, NEAR } from '../src/drive.js';
import { signalPhase, SIGNAL_CYCLE, parkingSides, parkedCars, CAR } from '../src/streetscape.js';
import { knock, createSkater } from '../src/physics.js';
import { counts } from '../src/net/skate.js';
import { World } from '../src/world.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';

const near = (a, b, e, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} vs ${b}`);
const no = { 'parking:both': 'no' };
const road = (id, pts, highway = 'secondary', tags = no, hw = 5) => ({ id, hw, tags: { highway, ...tags }, pts: pts.map(([x, z]) => ({ x, z })) });
const cross = (tags) => [road(1, [[-300, 0], [0, 0], [300, 0]], 'secondary', tags), road(2, [[0, -300], [0, 0], [0, 300]], 'secondary', tags)];
// two cars' outlines, do they overlap?
function overlap(A, B, slack = 0.05) {
  const ex = B.x - A.x, ez = B.z - A.z;
  for (const [x, z] of [[A.dx, A.dz], [-A.dz, A.dx], [B.dx, B.dz], [-B.dz, B.dx]]) { const r = (o) => Math.abs(o.dx * x + o.dz * z) * o.len / 2 + Math.abs(-o.dz * x + o.dx * z) * o.wid / 2; if (Math.abs(ex * x + ez * z) > r(A) + r(B) - slack) return false; }
  return true;
}
function level(id) {
  const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url))));
  return Object.assign(assembleLevel({ id: `way/${d.park.id}`, name: id, lat: d.lat, lon: d.lon, ring: ringOf(d.park), parkTags: d.park.tags, around: d.around, terrain: null, lidar: null, radius: d.radius }), { lat: d.lat, lon: d.lon });
}

test('which side of the road: checked for the parks we ship and a few more', () => {
  for (const [n, lat, lon] of [['London', 51.5, -0.1], ['Dublin', 53.3, -6.3], ['Tokyo', 35.7, 139.7], ['Sydney', -33.9, 151.2], ['Auckland', -36.8, 174.8], ['Cape Town', -33.9, 18.4], ['Mumbai', 19.1, 72.9], ['Bangkok', 13.7, 100.5], ['Hong Kong', 22.3, 114.2], ['Nairobi', -1.3, 36.8]]) assert.equal(drivesLeft(lat, lon), true, n);
  for (const [n, lat, lon] of [['Denver', 39.7, -105], ['Paris', 48.86, 2.35], ['Barcelona', 41.4, 2.17], ['Copenhagen', 55.7, 12.6], ['Berlin', 52.5, 13.4], ['Sao Paulo', -23.5, -46.6], ['Seoul', 37.5, 127], ['Shanghai', 31.2, 121.5], ['Addis Ababa', 9, 38.7], ['Dubai', 25.2, 55.3], ['Oslo', 59.9, 10.7], ['Manila', 14.6, 121]]) assert.equal(drivesLeft(lat, lon), false, n);
});

test('lanes: your side of the road, beside the parked cars, never through them', () => {
  const east = [road(1, [[-300, 0], [300, 0]])], z = (net, dir) => net.arcs.find((a) => a.start.dx * dir > 0.9).start.z;
  // heading east (+x), your right is south (+z)
  const R = roadNet(east, { R: 290 }), L = roadNet(east, { R: 290, left: true });
  assert.equal(R.arcs.length, 2); near(z(R, 1), 2.33, 0.05); near(z(R, -1), -2.33, 0.05); near(z(L, 1), -2.33, 0.05); near(z(L, -1), 2.33, 0.05);
  const one = roadNet([road(1, [[-300, 0], [300, 0]], 'secondary', { ...no, oneway: 'yes' })], { R: 290 }); assert.equal(one.arcs.length, 1); near(one.arcs[0].start.z, 0, 1e-6); assert.ok(one.arcs[0].start.dx > 0);
  const back = roadNet([road(1, [[-300, 0], [300, 0]], 'secondary', { ...no, oneway: '-1' })], { R: 290 }); assert.ok(back.arcs.length === 1 && back.arcs[0].start.dx < 0);
  // an ordinary residential street, untagged: parked cars on one side, and room for two to pass
  for (const hw of [3.5, 4, 4.5, 5, 6]) {
    const r = road(7, [[-300, 0], [300, 0]], 'residential', {}, hw), parked = parkedCars([r], []), net = roadNet([r], { R: 290 });
    assert.ok(parked.length > 20 && net.arcs.length === 2, `${hw}: ${parked.length} parked, ${net.arcs.length} lanes`);
    const [a, b] = net.arcs.map((q) => q.start.z); assert.ok(Math.abs(a - b) > CAR.wid + 0.1, `${hw}: two cars pass (${a}, ${b})`);
    for (const c of parked) for (const q of [a, b]) assert.ok(Math.abs(c.z - q) > CAR.wid, `${hw}: lane ${q} clears a car parked at ${c.z}`);
  }
  assert.deepEqual(parkingSides({ highway: 'residential' }, 3.5), { left: false, right: true });
  // a street with a painted centre line: both ways stay on their own side of it, parked cars or not
  for (const hw of [3.5, 4.5, 5, 6]) for (const tags of [{}, { 'parking:left': 'no' }, { 'parking:both': 'no' }]) { const net = roadNet([road(8, [[-300, 0], [300, 0]], 'tertiary', tags, hw)], { R: 290 }); assert.equal(net.arcs.length, 2); for (const a of net.arcs) assert.ok(a.start.z * a.start.dx > CAR.wid / 2 + 0.05, `${hw} ${JSON.stringify(tags)}: ${a.start.z}`); }
  // parked cars face the way their side drives
  const r = road(7, [[-300, 0], [300, 0]], 'residential', {}, 5); for (const left of [false, true]) for (const c of parkedCars([r], [], { left })) assert.equal(Math.sign(c.dx), Math.sign(c.z) * (left ? -1 : 1));
});

test('the network: junctions join, dead ends are left alone, the map edge is a way in and out', () => {
  const net = roadNet([...cross(), road(3, [[150, 0], [150, 80]], 'residential')], { R: 290 });
  const mid = net.nodes.find((n) => Math.hypot(n.x, n.z) < 0.1); assert.equal(mid.arms, 4); assert.equal(mid.out.length, 4);
  assert.ok(net.arcs.every((a) => a.way.id !== 3 || a.to.arms > 1), 'nobody drives into the cul-de-sac');
  assert.equal(net.nodes.filter((n) => n.edge).length, 4); for (const n of net.nodes.filter((q) => q.edge)) near(Math.hypot(n.x, n.z), 290, 0.05);
  // a side street that only touches the middle of the main road (vector tiles) still joins it
  const t = roadNet([road(1, [[-300, 0], [300, 0]]), road(2, [[40, 0.8], [40, 300]])], { R: 290 });
  assert.ok(t.nodes.some((n) => n.arms === 3 && Math.hypot(n.x - 40, n.z) < 0.01));
  assert.deepEqual(roadNet([], {}).arcs, []); assert.equal(new Traffic(roadNet([], {})).cars.length, 0);
});

test('turns leave one lane and arrive in the next in line; offsets keep their distance round a bend', () => {
  const net = roadNet(cross(), { R: 290 });
  for (const a of net.arcs) for (const b of a.to.out) if (b !== a.rev) {
    const p = track(turnPath(a.end, b.start)), s = at(p, 0.01), e = at(p, p.len - 0.01);
    assert.ok(s.dx * a.end.dx + s.dz * a.end.dz > 0.97 && e.dx * b.start.dx + e.dz * b.start.dz > 0.97); near(p.pts[0].x, a.end.x, 1e-9); near(p.pts.at(-1).z, b.start.z, 1e-9);
  }
  const bend = [{ x: 0, z: 0 }, { x: 50, z: 0 }, { x: 80, z: 40 }], o = offset(bend, 2);
  near(o[0].z, 2, 1e-9); const d = (p) => Math.min(...[[bend[0], bend[1]], [bend[1], bend[2]]].map(([a, b]) => { const vx = b.x - a.x, vz = b.z - a.z, k = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.z - a.z) * vz) / (vx * vx + vz * vz))); return Math.hypot(a.x + vx * k - p.x, a.z + vz * k - p.z); }));
  for (const p of o) near(d(p), 2, 0.02);
});

test('red means stop: nobody crosses the line on red, and everybody gets going on green', () => {
  const signals = [0, 1].map((axis) => ({ jx: 0, jz: 0, axis })), net = roadNet(cross(), { R: 290, signals });
  assert.equal(net.arcs.filter((a) => a.signal).length, 4);
  const T = new Traffic(net, { count: 12, seed: 5 }); let crossed = 0;
  for (let i = 0; i < 60 * SIGNAL_CYCLE * 4; i++) {
    const t = (i * 1000) / 60, was = T.cars.map((c) => c.segs[0]);
    T.step(1 / 60, { t });
    T.cars.forEach((c, k) => { if (c.segs[0] !== was[k] && c.segs[0].turn && was[k].arc && was[k].arc.signal && c.v > 0.1) { crossed++; assert.notEqual(signalPhase(t - 900, was[k].arc.signal), 'red', `through a red at ${t}`); } });
  }
  assert.ok(crossed > 20, `${crossed} went through`);
});

test('a stop sign: down to a standstill before pulling out', () => {
  const rs = [road(1, [[-300, 0], [0, 0], [300, 0]]), road(2, [[0, 0], [0, 300]], 'residential')], signs = [{ x: -4, z: 9, fx: 0, fz: 1 }];
  const net = roadNet(rs, { R: 290, signs }), side = net.arcs.find((a) => a.way.id === 2 && a.to.arms === 3); assert.equal(side.stop, true); assert.equal(net.arcs.filter((a) => a.stop).length, 1);
  const T = new Traffic(net, { count: 8, seed: 3 }); const low = new Map(); let n = 0;
  for (let i = 0; i < 60 * 240; i++) { const was = T.cars.map((c) => c.segs[0]); T.step(1 / 60, { t: 0 }); T.cars.forEach((c, k) => { if (c.segs[0].arc === side && !c.segs[0].turn) low.set(c, c.grow < 1 ? 9 : Math.min(low.get(c) ?? 9, c.v)); if (was[k].arc === side && !was[k].turn && c.segs[0].turn && c.segs[0].from === side) { n++; assert.ok(low.get(c) < 0.4, `rolled through at ${low.get(c)}`); low.delete(c); } }); }
  assert.ok(n >= 2, `${n} came out of the side street`);
});

for (const id of ['coleman', 'burnside', 'stoner', 'bondi', 'macba']) test(`${id}, two minutes of real streets: no jumps, no pile-ups, nobody stuck, all on the road`, () => {
  const L = level(id), net = roadNet(L.roads, { R: L.world.size - 8, left: drivesLeft(L.lat, L.lon), signals: L.traffic.signals, signs: L.traffic.signs });
  const T = new Traffic(net, { count: 28, seed: 11 }); assert.ok(T.cars.length >= 8, `${T.cars.length} cars`);
  let clash = 0, n = 0, moving = 0, worst = 0; const still = new Map();
  for (let i = 0; i < 60 * 120; i++) {
    const was = T.cars.map((c) => [c.x, c.z]); T.step(1 / 60, { t: (i * 1000) / 60 });
    T.cars.forEach((c, k) => { if (c.grow === 1 && Math.hypot(c.x, c.z) < KEEP) { const d = Math.hypot(c.x - was[k][0], c.z - was[k][1]); assert.ok(d < 0.4, `jumped ${d.toFixed(2)} m`); } assert.ok(Number.isFinite(c.x + c.z + c.v) && c.v <= 16); if (c.v > 0.5) moving++; n++; still.set(c, c.v < 0.1 ? (still.get(c) || 0) + 1 / 60 : 0); worst = Math.max(worst, still.get(c)); });
    if (i % 12 === 0) for (let a = 0; a < T.cars.length; a++) {
      for (let b = 0; b < a; b++) if (overlap(T.cars[a], T.cars[b], 0.25)) clash++;
      if (i % 120 === 0) { const c = T.cars[a]; assert.ok(L.roads.some((r) => r.pts.some((p, j) => { if (!j) return false; const q = r.pts[j - 1], vx = p.x - q.x, vz = p.z - q.z, k = Math.max(0, Math.min(1, ((c.x - q.x) * vx + (c.z - q.z) * vz) / (vx * vx + vz * vz || 1))); return Math.hypot(q.x + vx * k - c.x, q.z + vz * k - c.z) < r.hw + 1.5; })), 'off the road'); }
    }
  }
  assert.ok(clash <= 4, `${clash} touching at 5 looks a second`); assert.ok(moving / n > 0.6, `moving ${(100 * moving / n).toFixed()}%`); assert.ok(worst < 60, `one stood ${worst.toFixed()} s`);
});

test('it brakes for you: standing in the lane, a car stops short, waits, and drives on once you step off', () => {
  const net = roadNet([road(1, [[-300, 0], [300, 0]])], { R: 290 }), T = new Traffic(net, { count: 1, seed: 2 });
  T.cars.length = 1; const c = T.cars[0], me = at(net.arcs[0].lane, 200), dir = net.arcs[0];
  c.segs = [{ tr: dir.lane, arc: dir }]; c.prev = null; c.s = 120; c.v = 12.5; c.done = false;
  const p = { x: me.x, z: me.z, vx: 0, vz: 0 };
  for (let i = 0; i < 60 * 12; i++) { T.step(1 / 60, { riders: [p], focus: { x: 0, z: 0 } }); assert.equal(hitCar(T.cars, p, 0, () => 0), null, 'never touches you'); }
  const gap = Math.hypot(c.x - p.x, c.z - p.z) - c.len / 2; assert.ok(c.v < 0.05 && gap > 1 && gap < 5, `stopped ${gap.toFixed(1)} m away at ${c.v.toFixed(2)}`); assert.equal(c.blocked, 'rider'); assert.equal(c.brake, true);
  p.z += 8; for (let i = 0; i < 120; i++) T.step(1 / 60, { riders: [p], focus: { x: 0, z: 0 } }); assert.ok(c.v > 2, 'off again');
  // stepping out right in front of it: too late to stop, but it brakes as hard as it can
  const v0 = c.v = 12; T.step(1 / 60, { riders: [{ x: c.x + c.dx * 6, z: c.z + c.dz * 6 }], focus: { x: 0, z: 0 } }); near(v0 - c.v, 8 / 60, 0.01);
});

test('hit: the outline of the car, not over its roof; you go down, thrown its way, and it is not a S.K.A.T.E. go', () => {
  const c = { x: 10, z: 5, dx: 1, dz: 0, len: 4.6, wid: 1.82, h: 1.45, v: 9 }, H = (x, z, y = 0) => hitCar([c], { x, z }, y, () => 0);
  assert.ok(H(10, 5)); assert.ok(H(12.4, 5.9)); assert.equal(H(13, 5), null); assert.equal(H(10, 6.3), null); assert.equal(H(10, 5, 1.5), null, 'ollied over it');
  near(H(11, 5.5).lz, 1, 1e-9); near(H(11, 5.5).lx, 0.5, 1e-9);
  const s = createSkater(new World([], { size: 100 }), { x: 0, z: 0, yaw: 0 }), ev = knock(s, 'Hit by a car', { x: 6, z: 1 }); assert.deepEqual([ev[0].type, ev[0].reason, ev[0].tried], ['bail', 'Hit by a car', false]); assert.equal(s.vel.x, 6); assert.ok(s.bail > 0); assert.deepEqual(knock(s, 'again', { x: 0, z: 0 }), []);
});

test('skitching: catch the bumper from behind, get pulled at the car\'s speed, let go and keep it', () => {
  const c = { x: 0, z: 0, dx: 0, dz: 1, len: 4.6, wid: 1.82, h: 1.45, v: 10, grow: 1 }, w = { height: () => 0.5 };
  assert.equal(bumper([c], { x: 0.3, z: -3.6 }, { x: 0, z: 1 }).car, c); assert.equal(bumper([c], { x: 0.3, z: -3.6 }, { x: 0, z: -1 }), null, 'facing away'); assert.equal(bumper([c], { x: 0, z: 3.5 }, { x: 0, z: 1 }), null, 'not the front'); assert.equal(bumper([c], { x: 0, z: -7 }, { x: 0, z: 1 }), null, 'too far');
  const s = { pos: { x: 0.8, y: 0, z: -4 }, vel: { x: 0, y: 0, z: 7 }, yaw: 0.3, time: 0 }, tow = { car: c, lat: 0, t: 0 };
  for (let i = 0; i < 240; i++) { c.z += c.v / 120; assert.equal(towStep(w, s, { grab: true, steer: i < 120 ? 0 : 1 }, tow, 1 / 120), true); if (i === 119) { near(s.pos.x, 0, 0.02); near(c.z - s.pos.z, 2.3 + 0.62, 0.05); near(s.yaw, 0, 0.01); } }
  near(s.pos.x, -0.82, 0.05, 'leaning swings you out'); assert.equal(s.vel.z, 10); assert.equal(s.pos.y, 0.5); near(tow.t, 2, 1e-6);
  assert.equal(towStep(w, s, { grab: false }, tow, 1 / 120), false); assert.equal(s.vel.z, 10); assert.equal(towStep(w, s, { grab: true, ollie: true }, tow, 1 / 120), false, 'pop off it');
  s.pos.x = 60; assert.equal(towStep(w, s, { grab: true }, tow, 1 / 120), false, 'not across the map'); assert.equal(counts('Skitch'), false);
});

test('new cars never pop up beside you, and traffic is louder close by and at speed', () => {
  const L = level('coleman'), T = new Traffic(roadNet(L.roads, { R: L.world.size - 8 }), { count: 28, seed: 4 }), f = { x: 0, z: 0 }; let n = 0;
  for (let i = 0; i < 60 * 60; i++) { f.x = Math.min(150, i / 20); T.step(1 / 60, { t: 0, focus: f }); for (const c of T.cars) if (c.grow > 0 && c.grow < 0.05) { n++; assert.ok(Math.hypot(c.x - f.x, c.z - f.z) > NEAR - 12); } }
  assert.ok(n > 10); const c = { x: 0, z: 0, v: 10 };
  assert.ok(loudness([c], { x: 2, z: 0 }) > 3 * loudness([c], { x: 20, z: 0 })); assert.ok(loudness([c], { x: 5, z: 0 }) > loudness([{ ...c, v: 0 }], { x: 5, z: 0 })); assert.equal(loudness([], { x: 0, z: 0 }), 0);
});

test('nobody drives through a parked car: a minute of traffic in eight parks where they did', async () => {
  const { carsMeet, inLane } = await import('../src/streetscape.js'), { parkPlace } = await import('../src/geodata.js'); let cars = 0, hits = 0, looks = 0;
  for (const id of ['fdr', 'addis', 'faelled', 'roosevelt', 'blackpearl', 'jamail', 'malmo', 'burnside']) {
    const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))), P = parkPlace(d.park, d.lat, d.lon), L = assembleLevel({ id: 'x', name: id, lat: P.center.lat, lon: P.center.lon, ring: P.ring, parkTags: {}, around: d.around, terrain: null, lidar: null, radius: 400 });
    const T = new Traffic(roadNet(L.roads, { R: L.world.size - 8, left: drivesLeft(d.lat, d.lon), signals: L.traffic.signals, signs: L.traffic.signs }), { count: 28, seed: 11 }); cars += L.cars.length;
    for (let i = 0; i < 60 * 60; i++) { T.step(1 / 60, { t: (i * 1000) / 60 }); if (i % 30) continue; for (const c of T.cars) { looks++; const a = { ...c, len: c.len - 0.25, wid: c.wid - 0.25 }; if (L.cars.some((q) => carsMeet(a, q))) hits++; } }
  }
  assert.ok(looks > 10000 && cars > 2500, `${looks} looks, ${cars} parked`); assert.ok(hits <= 4, `${hits} in a parked car`);
  // the rule itself: at the curb of its own street it stands well, also right beside the next piece of the same street; on another's lane it doesn't
  const A = road(1, [[-100, 0], [0, 0]]), B = road(2, [[0, 0], [100, 0]]), C = road(3, [[-50, -60], [-50, 60]]), at = (x, z, dx = 1, dz = 0) => ({ x, z, dx, dz, len: 4.6, wid: 1.8 });
  assert.equal(inLane([A, B], 0, at(-2, 3.85)), false); assert.equal(inLane([A, B, C], 0, at(-50, 3.85)), true); assert.equal(inLane([A, B, C], 0, at(-40, 3.85)), false);
});
