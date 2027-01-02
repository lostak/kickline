// People on bikes (src/cyclists.js): they ride in the lanes the map has, stop for the same lights, nobody touches anybody, cars go
// by when there is room, and the riders' hands and feet are where the bike has its bar and its pedals.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
import { SEAT } from '../src/scooters.js';
import { roadNet, Traffic, carLook, hitCar, bumper, loudness, drivesLeft } from '../src/drive.js';
import { signalPhase } from '../src/streetscape.js';
import { bikeLanes } from '../src/bikelanes.js';
import { RIDES, FIT, bikeLook, bikeWays, isBike, mounted, numberOf, pedalAt, reach, seat } from '../src/cyclists.js';
import { THIGH, HIP, ANKLE, SHOULDER, ELBOW, WRIST } from '../src/body.js';
import { HEAD, PeopleView, kindOf } from '../src/peopleview.js';
import { BIKE_LAMP, BikeView, SPIN, bikeShape } from '../src/bikeview.js';
import { TrafficView } from '../src/trafficview.js';
import { Scene3D } from '../src/render.js';
import { StreetShare } from '../src/net/street.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';

const near = (a, b, e, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} vs ${b}`);
const no = { 'parking:both': 'no' }, lane = { ...no, cycleway: 'lane' };
const road = (id, pts, tags = lane, hw = 6, highway = 'secondary') => ({ id, hw, tags: { highway, ...tags }, pts: pts.map(([x, z]) => ({ x, z })) });
const cross = (tags = lane) => [road(1, [[-300, 0], [0, 0], [300, 0]], tags), road(2, [[0, -300], [0, 0], [0, 300]], tags)];
const lights = [0, 1].map((axis) => ({ axis, jx: 0, jz: 0 }));
function overlap(A, B, slack = 0.05) {
  const ex = B.x - A.x, ez = B.z - A.z;
  for (const [x, z] of [[A.dx, A.dz], [-A.dz, A.dx], [B.dx, B.dz], [-B.dz, B.dx]]) { const r = (o) => Math.abs(o.dx * x + o.dz * z) * o.len / 2 + Math.abs(-o.dz * x + o.dx * z) * o.wid / 2; if (Math.abs(ex * x + ez * z) > r(A) + r(B) - slack) return false; }
  return true;
}
function level(id) {
  const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url))));
  return Object.assign(assembleLevel({ id: `way/${d.park.id}`, name: id, lat: d.lat, lon: d.lon, ring: ringOf(d.park), parkTags: d.park.tags, around: d.around, terrain: null, lidar: null, radius: d.radius }), { lat: d.lat, lon: d.lon });
}

test('their ways: the middle of the strip, on the side they ride on; a one-way street one way, unless its lane says otherwise', () => {
  for (const left of [false, true]) {
    const net = roadNet([road(1, [[-300, 0], [300, 0]])], { R: 290, left }), L = bikeLanes(lane, 6, left), mid = (L.right.a + L.right.b) / 2;
    assert.equal(net.bikes.length, 2); assert.equal(net.arcs.length, 2);
    // heading east (+x) your right is south (+z)
    const east = net.bikes.find((a) => a.start.dx > 0.9), west = net.bikes.find((a) => a.start.dx < -0.9), k = left ? -1 : 1;
    near(east.start.z, mid * k, 1e-6); near(west.start.z, -mid * k, 1e-6); assert.ok(east.strip && west.strip && east.rev === west);
    for (const c of net.arcs) for (const b of net.bikes) if (c.start.dx * b.start.dx > 0) assert.ok(Math.abs(c.start.z - b.start.z) > 0.93 + RIDES.wid / 2 + 0.4, 'a car in its own lane goes by without moving over');
  }
  const one = { ...lane, oneway: 'yes' }, A = roadNet([road(1, [[-300, 0], [300, 0]], one, 5)], { R: 290 }); assert.equal(A.bikes.length, 1); assert.ok(A.bikes[0].start.dx > 0 && A.bikes[0].start.z > 2);
  const against = roadNet([road(1, [[-300, 0], [300, 0]], { ...no, oneway: 'yes', 'cycleway:left': 'opposite_lane' }, 5)], { R: 290 }), W = against.bikes.filter((a) => a.strip); assert.equal(W.length, 1); assert.ok(W[0].start.dx < 0 && W[0].start.z < -2, 'against the cars, on the left of the street');
  // no lane anywhere: no bikes, and the cars have the ways they always had
  const none = roadNet(cross(no), { R: 290, signals: lights }); assert.deepEqual(none.bikes, []); assert.equal(new Traffic(none, { count: 8, seed: 3, bikes: 8 }).cars.filter((c) => c.bike).length, 0);
  // where a lane ends they ride on along the edge, clear of the parked cars
  const side = { left: 2.15, right: 0.35, lanes: { left: null, right: null } }, E = bikeWays(side, 5, 0); near(E[0].off, 5 - 0.35 - RIDES.edge, 1e-9); near(E[1].off, -(5 - 2.15 - RIDES.edge), 1e-9); assert.ok(!E[0].strip);
});

test('four minutes at a crossing with lights: nobody runs a red one, nobody touches anybody, and the cars get on as well as ever', () => {
  const speed = {};
  for (const bikes of [0, 8]) {
    let v = 0, n = 0, rode = 0, stood = 0, through = 0;
    for (const seed of [1, 2, 3]) {
      const net = roadNet(cross(), { R: 290, signals: lights }), T = new Traffic(net, { count: 12, seed, bikes }), was = new Map(), B = T.cars.filter((c) => c.bike);
      assert.equal(B.length, bikes, 'one for every so many meters of lane'); assert.ok(T.cars.slice(-bikes || T.cars.length).every((c) => c.bike === (bikes > 0) || !bikes), 'after the cars in the list');
      for (let i = 0; i < 80 * 30; i++) {
        const t = i * 1000 / 30; T.step(1 / 30, { t });
        for (const c of T.cars) {
          const S = c.segs[0], from = was.get(c); was.set(c, S);
          if (!c.bike) { v += c.v; n++; } else { rode++; if (c.v < 0.2) stood++; assert.ok(S.arc.bike); if (from && from !== S && S.turn && !from.turn && from.arc.signal) { through++; assert.notEqual(signalPhase(t, from.arc.signal), 'red', 'over the line on red'); } }
          if (i % 5 === 0 && c.grow >= 1) for (const o of T.cars) if (o !== c && o.grow >= 1 && (c.bike || o.bike)) assert.ok(!overlap(c, o), `${c.id} and ${o.id} touch at ${t}`);
        }
      }
    }
    speed[bikes] = v / n; if (bikes) { assert.ok(through > 10, `${through} went through on green`); assert.ok(stood > 0 && stood / rode < 0.5, `${stood / rode} of the time standing`); }
  }
  assert.ok(speed[8] > speed[0] * 0.88, `cars ${speed[8]} m/s with bikes, ${speed[0]} without`);
});

test('the real streets around parks: all of them keep out of each other, and most of the riding is in the lanes', () => {
  for (const [id, least] of [['coleman', 0.55], ['westblaak', 0.45], ['vanshb', 0.8]]) {
    const L = level(id), G = L.geo || L, T = G.traffic || {}, net = roadNet(G.roads, { R: 292, left: drivesLeft(L.lat, L.lon), signals: T.signals, signs: T.signs }), C = new Traffic(net, { count: 28, seed: 5, bikes: 8 }); let on = 0, all = 0, go = 0;
    assert.equal(C.cars.filter((c) => c.bike).length, 8, id);
    for (let i = 0; i < 30 * 90; i++) {
      C.step(1 / 30, { t: i * 33.33 }); if (i % 6) continue;
      for (const b of C.cars) if (b.bike) { all++; on += b.segs[0].arc.strip ? 1 : 0; go += b.v; assert.ok([b.x, b.z, b.dx, b.dz, b.v].every(Number.isFinite)); if (!(b.ghost > 0)) for (const o of C.cars) if (o !== b && o.grow >= 1 && b.grow >= 1 && !(o.ghost > 0) && !!o.up === !!b.up) assert.ok(!overlap(b, o, 0.12), `${id}: ${b.id} and ${o.id} at ${b.x | 0},${b.z | 0}`); }
    }
    assert.ok(on / all > least, `${id}: ${on / all} of it in lanes`); assert.ok(go / all > 2.5, `${id}: ${go / all} m/s`);
  }
});

test('a car behind somebody on a street without a lane moves over and goes by, not into who comes the other way', () => {
  const roads = [road(1, [[-300, 0], [300, 0]], no, 2.8, 'residential'), road(2, [[-300, 200], [300, 200]])], net = roadNet(roads, { R: 290 });
  const run = (oncoming) => {
    const T = new Traffic(net, { count: 0, seed: 4 }), put = (i, dir, x, v) => { const c = T.make(i), arcs = c.bike ? net.bikes : net.arcs, a = arcs.find((q) => Math.abs(q.start.z) < 9 && q.start.dx * dir > 0.9); c.segs = [{ tr: a.lane, arc: a }]; c.s = Math.abs(x - a.start.x); c.v = v; T.plan(c); T.pose(c); T.cars.push(c); return c; };
    const car = put(1, 1, -200, 8), bike = put(numberOf(0), 1, -175, 4); if (oncoming) for (let k = 0; k < 3; k++) put(2 + k * 2, -1, -155 + k * 38, 8); const line = car.z; let by = null, most = 0, tight = 9;
    for (let i = 0; i < 30 * 40 && by == null; i++) { T.step(1 / 30, { t: 0, focus: { x: car.x, z: 0 } }); most = Math.max(most, Math.abs(car.z - line)); if (Math.abs(car.x - bike.x) < 3) tight = Math.min(tight, Math.abs(car.z - bike.z)); for (const o of T.cars) if (o !== car) assert.ok(!overlap(car, o), `into ${o.id}`); if (car.x > bike.x + 5) by = i / 30; }
    return { by, most, tight, car, bike, T, line };
  };
  const free = run(false); assert.ok(free.by != null && free.by < 16, `by after ${free.by} s`); assert.ok(free.tight > 1.35, `${free.tight} m from the middle of the car to the rider`);
  for (let i = 0; i < 150; i++) free.T.step(1 / 30, { t: 0, focus: { x: free.car.x, z: 0 } }); near(free.car.z, free.line, 0.02, 'back in its lane'); assert.equal(free.car.aside, 0);
  const held = run(true); assert.ok(held.by != null && held.by > free.by + 0.5, `waits for them: ${held.by} s, not ${free.by}`);
});

test('what one looks like comes from its number alone, so a party sees the same riders; carried on from somebody else they stay where they are', () => {
  const kinds = new Set(), hats = [0, 0]; for (let k = 0; k < 200; k++) { const a = carLook(77, numberOf(k)), b = bikeLook(77, numberOf(k)); assert.deepEqual(a, b); assert.ok(a.bike && !a.bus && isBike(a.id)); kinds.add(a.colour); hats[a.look.helmet ? 1 : 0]++; assert.ok(!(a.look.helmet && a.look.cap)); }
  assert.ok(kinds.size > 5); assert.ok(hats[1] > 90 && hats[0] > 40); for (let i = 0; i < 60; i++) assert.ok(!carLook(77, i).bike);
  const net = () => roadNet(cross(), { R: 290, signals: lights }), H = new Traffic(net(), { count: 8, seed: 9, bikes: 6 }); for (let i = 0; i < 300; i++) H.step(1 / 30, { t: i * 33 });
  let now = 1000; const S = new StreetShare({ id: 'b', clock: () => now }), wire = JSON.parse(JSON.stringify(H.cars.map((c) => c.id))), P = new StreetShare({ id: 'a', clock: () => now });
  S.receive(P.pack(H.cars, [], [H.seed, 1], now, 0), 'a'); S.lead(now, now); S.step(0.03, now); now += 30; S.step(0.03, now); assert.deepEqual(S.cars.map((c) => c.id), wire); assert.equal(S.cars.filter((c) => c.bike).length, 6);
  const G = new Traffic(net(), { count: 8, seed: 1, bikes: 6 }); G.adopt(H.cars, H.seed); for (const c of G.cars) { const o = H.cars.find((q) => q.id === c.id); assert.ok(Math.hypot(c.x - o.x, c.z - o.z) < 0.4, `${c.id} moved ${Math.hypot(c.x - o.x, c.z - o.z)}`); if (c.bike) assert.ok(c.segs[0].arc.bike); }
});

test('into one: it is a bike, not a car, that you hit; there is no bumper to hold on to, and no engine to hear', () => {
  const b = { ...bikeLook(1, numberOf(0)), x: 0, z: 0, y: 0, dx: 0, dz: 1, v: 4, grow: 1 };
  assert.ok(hitCar([b], { x: 0.3, z: 0.5 }, 0, () => 0)); assert.equal(hitCar([b], { x: 0.8, z: 0 }, 0, () => 0), null, 'by its side, close'); assert.equal(hitCar([b], { x: 0, z: 0 }, 1.8, () => 0), null, 'over the rider');
  assert.equal(bumper([b], { x: 0, y: 0, z: -1.4 }, { x: 0, z: 1 }), null); assert.equal(loudness([b], { x: 0, z: 0 }), 0);
});

test('feet stay on the pedals and hands on the bar, all the way round; waiting, one foot is on the street', () => {
  // where a limb of two parts ends up
  const end = (from, [a, k], l1, l2, knee) => { const b = a - knee * k; return [from[0] + l1 * Math.sin(a) + l2 * Math.sin(b), from[1] - l1 * Math.cos(a) - l2 * Math.cos(b)]; }, calf = HIP - THIGH - ANKLE;
  for (let i = 0; i < 48; i++) for (const s of [0, 1]) for (const ride of [1, 0.5, 0]) for (const foot of [0, 1]) {
    const ph = i / 48 * Math.PI * 2, S = seat(ph, ride, s, foot), want = S.ankle, leg = reach(want[0] - S.hip[0], want[1] - S.hip[1], THIGH, calf, 1), got = end(S.hip, leg, THIGH, calf, 1);
    if (ride !== 0.5 || !foot) near(Math.hypot(got[0] - want[0], got[1] - want[1]), 0, 0.012, `leg ${s} at ${ph} riding ${ride}`); assert.ok(leg[1] > 0 && leg[1] < 2.4, `knee ${leg[1]}`);
    const g = FIT.grip, arm = reach(g[0] - S.shoulder[0], g[1] - S.shoulder[1], SHOULDER - ELBOW, ELBOW - WRIST, -1), h = end(S.shoulder, arm, SHOULDER - ELBOW, ELBOW - WRIST, -1); near(Math.hypot(h[0] - g[0], h[1] - g[1]), 0, 0.012, 'hand'); assert.ok(arm[1] > 0.1 && arm[1] < 1.6, `elbow ${arm[1]}`);
  }
  const D = seat(1, 0, 1, 1); assert.deepEqual(D.ankle, FIT.down.foot); near(D.ankle[1], ANKLE, 1e-9, 'flat on the street');
  // the pedal at the top goes forward
  assert.ok(pedalAt(0.1, 0)[0] > pedalAt(0, 0)[0] && pedalAt(0, 0)[1] > pedalAt(1, 0)[1]); near(pedalAt(0, 1)[1], FIT.bottom[1] - FIT.crank, 1e-9);
});

test('the shader does the same sums as cyclists.js', () => {
  const js = (src) => src.replace(/\bfloat (\w+) = /g, 'let $1 = ').replace(/vec2\(/g, 'v(').replace(/\b(length|clamp|atan|acos|abs|cos|sin)\(/g, 'M.$1(').replace(/(\d)\.0\b/g, '$1'), M = { length: (t) => Math.hypot(t.x, t.y), clamp: (x, a, b) => Math.min(b, Math.max(a, x)), atan: Math.atan2, acos: Math.acos, abs: Math.abs, cos: Math.cos, sin: Math.sin }, v = (x, y) => ({ x, y });
  const bend = new Function('M', 'v', 't', 'a', 'b', 'knee', js(HEAD.match(/vec2 bend\([^)]*\) \{([\s\S]*?)\n\}/)[1]));
  for (const [z, y] of [[0.1, -0.7], [0.3, -0.5], [-0.2, -0.75], [0.35, -0.36], [0.6, -0.9]]) for (const k of [1, -1]) { const g = bend(M, v, { x: y, y: z }, 0.43, 0.4, k), w = reach(z, y, 0.43, 0.4, k); near(g.x, w[0], 1e-6); near(g.y, w[1], 1e-6); }
  // a foot, by the lines of rides() itself against pedalAt()
  const F = HEAD.match(/vec2 foot = mix\(mix\(vec2\(([\d.-]+), ([\d.-]+)\) \+ ([\d.]+) \* vec2\(cos\(a\), sin\(a\)\) \+ vec2\(([\d.-]+), ([\d.-]+)\), vec2\(([\d.-]+), ([\d.-]+)\), motor\), mix\(vec2\(([\d.-]+), ([\d.-]+)\), vec2\(([\d.-]+), ([\d.-]+)\), motor\), down\)/).slice(1).map(Number);
  for (const ph of [0, 1, 2.5, 4]) { const P = seat(ph, 1, 0, 0).ankle; near(F[1] + F[2] * Math.sin(ph) + F[4], P[0], 1e-3); near(F[0] + F[2] * Math.cos(ph) + F[3], P[1], 1e-3); } assert.deepEqual([F[8], F[7]], FIT.down.foot); assert.deepEqual([[F[6], F[5]], [F[10], F[9]]], [SEAT.foot, SEAT.down.foot], 'and on a scooter');
  assert.ok(!/%|undefined|NaN/.test(HEAD)); assert.match(HEAD, /if \(has\(256\.0\)\) \{ rides\(q, m\); return; \}/);
  assert.equal(kindOf({ cut: 1, helmet: true }), 513);
  // the crank turns the way the pedals of the pose go
  const turn = (y, z, a) => { const [cy, cz] = [FIT.bottom[1], FIT.bottom[0]], p = [y - cy, z - cz], c = Math.cos(a), s = Math.sin(a); return [cz + p[1] * c + p[0] * s, cy + p[0] * c - p[1] * s]; };
  assert.match(SPIN, /q\.yz = mid \+ vec2\(p\.x \* c - p\.y \* s, p\.y \* c \+ p\.x \* s\)/);
  for (const a of [0.3, 1.7, 4]) { const g = turn(FIT.bottom[1] + FIT.crank, FIT.bottom[0], a), w = pedalAt(a, 0); near(g[0], w[0], 1e-9); near(g[1], w[1], 1e-9); }
});

test('the bike: wheels on the street, a pedal on each side, the bar in both hands, and not many triangles', () => {
  for (const [fine, most] of [[true, 2600], [false, 900]]) {
    const G = bikeShape(fine), n = G.part.length, at = (i) => G.pos.slice(i * 3, i * 3 + 3), low = [9, 9, 9, 9]; assert.ok(G.idx.length / 3 < most, `${G.idx.length / 3} triangles`); assert.ok(G.idx.every((i) => i >= 0 && i < n)); assert.ok(G.pos.every(Number.isFinite) && G.nor.every(Number.isFinite));
    const ped = [[], []]; let len = [9, -9], hands = 0; for (let i = 0; i < n; i++) { const [x, y, z] = at(i); low[G.part[i]] = Math.min(low[G.part[i]], y); len = [Math.min(len[0], z), Math.max(len[1], z)]; if (G.part[i] === 3 && Math.abs(x) > 0.09) ped[x > 0 ? 0 : 1].push([z, y]); if (Math.hypot(Math.abs(x) - FIT.grip[2], y - FIT.grip[1], z - FIT.grip[0]) < 0.05) hands |= x > 0 ? 1 : 2; near(Math.hypot(...G.nor.slice(i * 3, i * 3 + 3)), 1, 0.45, 'normal'); }
    near(low[1], 0, 0.006); near(low[2], 0, 0.006); assert.ok(low[0] > 0.02 && low[3] > 0.05); assert.ok(len[1] - len[0] < RIDES.len + 0.1 && len[1] - len[0] > 1.6); assert.equal(hands, 3, 'a grip for each hand');
    for (const s of [0, 1]) { const w = pedalAt(0, s), m = ped[s].reduce((a, p) => [a[0] + p[0] / ped[s].length, a[1] + p[1] / ped[s].length], [0, 0]); near(m[0], w[0], 0.01); near(m[1], w[1], 0.012); }
    // every face looks the way its corners' normals do: none is inside out (the mudguards are drawn from both sides)
    let back = 0; for (let i = 0; i < G.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => at(G.idx[i + k])), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]), f = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], m = [0, 1, 2].map((k) => [0, 1, 2].reduce((t, e) => t + G.nor[G.idx[i + e] * 3 + k], 0)); if (f[0] * m[0] + f[1] * m[1] + f[2] * m[2] < 0) back++; } assert.ok(back <= (fine ? 72 : 40), `${back} faces inside out`);
  }
});

test('they pedal as far as the bike rolls, freewheel to brake, and put a foot down when they stand', () => {
  const c = { ...bikeLook(3, numberOf(1)), x: 0, z: 0, y: 0.2, rise: 0.1, dx: 0, dz: 1, v: 5, grow: 1, brake: false }, dt = 1 / 60, w = mounted([c], 0)[0], p0 = w.phase;
  for (let i = 0; i < 60; i++) { c.z += 5 * dt; assert.equal(mounted([{ v: 1 }, c], dt)[0], w, 'the same rider all along'); }
  near((w.phase - p0 + Math.PI * 4) % (Math.PI * 2), (5 / c.scale / FIT.roll) * Math.PI * 2 % (Math.PI * 2), 1e-6); near(w.wheel, (5 / c.scale / FIT.wheel) % (Math.PI * 2), 1e-6); near(w.amp, 1, 1e-6); assert.deepEqual([w.x, w.z, w.y, w.rise], [c.x, c.z, 0.2, 0.1]);
  c.brake = true; const p = w.phase; c.z += 0.5; mounted([c], dt); assert.equal(w.phase, p); c.v = 0; for (let i = 0; i < 90; i++) mounted([c], dt); assert.ok(w.amp < 0.01); assert.equal(w.alarm, 0, 'the right one, by the curb'); assert.equal(mounted([{ ...c }], dt, true)[0].alarm, 1, 'the left one where they ride on the left');
  c.z += 200; const q = w.wheel; mounted([c], dt); assert.equal(w.wheel, q, 'put somewhere else: nothing spins');
});

test('the picture: no car body where a bike is, its rider at its height among the people, lamps after dark', () => {
  const kit = Scene3D.prototype.carKit.call({ settings: { quality: 'high' } }), v = new TrafficView({ ...kit.moving, max: 6 }), car = { ...carLook(1, 0), x: 5, z: 0, dx: 0, dz: 1, v: 3, grow: 1, brake: false }, bike = { ...bikeLook(1, numberOf(0)), x: 0, z: 0, dx: 0, dz: 1, v: 3, grow: 1, brake: false }, up = (x, z) => 1 + z * 0.1;
  v.update([car, bike], up, 0); assert.equal(v.body.count, 1); assert.equal(v.shade.count, 1); near(bike.y, 1.06, 1e-9); near(bike.rise, 0.0995, 1e-3); const day = v.lamps.count; v.update([car, bike], up, 1); assert.equal(v.lamps.count - day, 2, 'the car has its two'); assert.equal(v.beam.count, 1);
  const on = mounted([bike], 0), B = new BikeView({}); B.ready = true; B.update(on, 0, { x: 3, z: 0 }); const [N, F] = B.sets.map((o) => o.mesh); assert.ok(N.visible && !F.visible); assert.equal(N.count, 1); const m = new THREE.Matrix4(); N.getMatrixAt(0, m); const f = new THREE.Vector3(0, 0, FIT.front).applyMatrix4(m), r = new THREE.Vector3(0, 0, FIT.rear).applyMatrix4(m);
  near(f.y, up(0, f.z) + 0.06, 0.004, 'the front wheel on the slope'); near(r.y, up(0, r.z) + 0.06, 0.004, 'and the rear one'); near(m.determinant(), bike.scale ** 3, 1e-6);
  const P = new PeopleView({ max: 4 }); P.update(on, () => 99); const k = new THREE.Matrix4(); P.mesh.getMatrixAt(0, k); k.elements.forEach((e, i) => near(e, m.elements[i], 1e-6, 'one matrix for both')); assert.equal(Math.floor(P.walk.getW(0) / 256) % 2, 1);
  assert.ok(!B.lamps.visible); B.update(on, 1); assert.ok(B.lamps.visible); assert.equal(B.lamps.count, 2); for (const [i, [z, y]] of [[0, BIKE_LAMP.front], [1, BIKE_LAMP.rear]]) { const L = new THREE.Matrix4(); B.lamps.getMatrixAt(i, L); const p = new THREE.Vector3().setFromMatrixPosition(L), w = new THREE.Vector3(0, y, z).applyMatrix4(m); assert.ok(p.distanceTo(w) < 0.06, `lamp ${i}`); }
  B.update(on, 0, { x: 60, z: 0 }); assert.ok(!N.visible && F.visible && F.count === 1, 'fewer faces from further off'); assert.ok(F.geometry.index.count < N.geometry.index.count * 0.4);
  B.update([], 1); assert.ok(!N.visible && !F.visible && !B.lamps.visible); assert.equal(new BikeView({ fine: false }).sets.length, 1);
});
