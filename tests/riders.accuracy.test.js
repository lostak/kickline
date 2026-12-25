// People at the bus stops (src/riders.js): they wait in a free place looking up the street, get on by the front door, ride
// inside the bus, get off by the middle one, and never stand in a wall, a bench, each other or the road.
import test from 'node:test';
import assert from 'node:assert/strict';
import { poleWay, inBay, waitSpots, doorAt, BUS } from '../src/bus.js';
import { makeStops, endTrip, stepTrip, TRIP } from '../src/riders.js';
import { footNet, pavement, People, LANE } from '../src/people.js';
import { roadNet, Traffic, hitCar } from '../src/drive.js';
import { dressStreets, corners, footing, KIT } from '../src/dressing.js';
import { createCity } from '../src/citystreets.js';
import { makeBlocker } from '../src/canopy.js';
import { World, polyFeature } from '../src/world.js';
import { StreetShare } from '../src/net/street.js';

const { town, world } = createCity(), POLES = town.dressing.filter((q) => q.t === 'busstop'), S = town.traffic, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const stuff = makeBlocker({ polys: town.dressing.filter((q) => q.t !== 'shelter' && q.t !== 'busstop').map(corners) }), free = (x, z) => !stuff(x, z);      // (as main.js has it)
const road = { id: 1, hw: 5.5, tags: { highway: 'secondary' }, walk: { left: true, right: true }, pts: [{ x: -200, z: 0 }, { x: 200, z: 0 }] };
const city = (seed) => ({ C: new Traffic(roadNet(town.roads, { R: 242, signals: S.signals, signs: S.signs }), { count: 28, seed: seed * 7 + 6, stops: POLES }), P: new People(footNet(town.roads, { R: 210, signals: S.signals, paved: pavement(town.streets) }), { count: 36, seed, poles: POLES, free }) });

test('a pole knows which way its buses go, on either side of the world', () => {
  for (const left of [false, true]) for (const z of [7, -7]) { const p = dressStreets({ roads: [road], stops: [{ x: 10, z }], left }).find((q) => q.t === 'busstop'), w = poleWay(p); assert.ok(w.oz * z > 0.99, 'away from the street'); assert.ok(Math.abs(w.gx - (z > 0) * 2 * (left ? -1 : 1) + (left ? -1 : 1)) < 1e-9, `${left} ${z}: ${w.gx}`);
    const b = { x: p.x - w.gx * (BUS.len / 2 - 1), z: p.z - w.oz * 3.5, dx: w.gx, dz: w.gz, len: BUS.len, wid: BUS.wid }; for (const k of [0, 1]) assert.ok(Math.abs(doorAt(b, k, 0.4, left).z) > Math.abs(b.z) + 1.2, 'the doors are on the curb side'); assert.ok(Math.abs(doorAt(b, 0, 0, left).x - p.x) < 0.2, 'the front one at the pole'); }
});

test('nobody parks where the bus stops; everybody else stays where they were', () => {
  const p = dressStreets({ roads: [road], stops: [{ x: 10, z: 7 }] }).find((q) => q.t === 'busstop'), car = (x, z) => ({ x, z, dx: 1, dz: 0, len: 4.6 }); assert.ok(inBay(car(p.x, 4.4), [p]) && inBay(car(p.x - 9, 4.4), [p])); assert.ok(!inBay(car(p.x + 5, 4.4), [p]) && !inBay(car(p.x - 15, 4.4), [p]) && !inBay(car(p.x, -4.4), [p]) && !inBay(car(p.x, 4.4), []));
  assert.ok(town.cars.length > 180 && !town.cars.some((c) => !c.lot && inBay(c, POLES)));
  // and what stood for them in the world goes too
  const box = (x) => polyFeature([{ x, z: 0 }, { x: x + 2, z: 0 }, { x: x + 2, z: 2 }, { x, z: 2 }], 1.4, 'car'), A = box(0), B = box(1.5), W = new World([], { size: 50, extra: [A, B] }); assert.equal(W.height(1, 1), 1.4); W.drop([A]); assert.equal(W.height(1, 1), 0); assert.equal(W.height(2.5, 1), 1.4); assert.ok(!W.features.includes(A) && W.features.includes(B)); W.drop([]);
});

test('where they wait: on the sidewalk, clear of what stands there and of the walking line, under the roof and not on it', () => {
  const things = town.dressing.filter((q) => q.t !== 'shelter'), stops = makeStops(POLES, free); assert.ok(stops.length > 25); let roofs = 0; const foot = footing(town.dressing, (x, z) => world.height(x, z), () => 0);
  for (const s of stops) { const n = s.spots; assert.ok(n.length >= 1 && n.every((q) => !q.by)); for (const q of n) {
    for (const t of things) if (t.t !== 'busstop') { const c = corners(t), dx = c[1].x - c[0].x, dz = c[1].z - c[0].z, w = Math.hypot(dx, dz), ex = c[2].x - c[1].x, ez = c[2].z - c[1].z, d = Math.hypot(ex, ez), a = Math.abs((q.x - t.x) * dx + (q.z - t.z) * dz) / w, b = Math.abs((q.x - t.x) * ex + (q.z - t.z) * ez) / d; assert.ok(a > w / 2 || b > d / 2, `in a ${t.t}`); } for (const o of n) assert.ok(o === q || dist(o, q) > 0.6); const out = (q.x - s.x) * s.ox + (q.z - s.z) * s.oz + 0.2; assert.ok(out > 0.3 && Math.abs(out - LANE) > 0.4, `${out} m from the curb`);
    const y = foot(q.x, q.z); assert.ok(y >= 0 && y < 0.4, `standing ${y} m up`); if (world.height(q.x, q.z) > 2) roofs++; } }
  assert.ok(roofs > 10, 'some of them are under a roof'); assert.equal(foot(0, 0), world.height(0, 0)); const sh = town.dressing.find((q) => q.t === 'shelter'); assert.ok(corners(sh).every((c) => foot(c.x, c.z) < 0.5)); assert.ok(KIT.shelter.h > 2);
  assert.equal(makeStops(POLES, () => false).length, 0); assert.equal(waitSpots(POLES[0], (x, z) => Math.hypot(x - POLES[0].x, z - POLES[0].z) < 1.4).length, 1);
});

test('ten minutes of getting on and off, three times: through the doors, inside the bus, back onto the sidewalk', () => {
  const N = {}; for (const seed of [1, 2, 3]) {
    const { C, P } = city(seed); assert.ok(P.folk.some((w) => w.trip && w.trip.at === 'wait'), 'somebody is waiting when you arrive'); let was = P.folk.map((w) => [w.x, w.z, null]);
    for (let i = 0; i < 30 * 600; i++) {
      P.step(1 / 30, { t: i * 33, cars: C.cars }); C.step(1 / 30, { t: i * 33, riders: P.crossing().map((w) => ({ x: w.x, z: w.z, vx: w.dx * w.v, vz: w.dz * w.v, walking: true })) });
      assert.ok(P.folk.filter((w) => w.trip).length <= P.folk.length * TRIP.share + 1e-9); P.folk.forEach((w, k) => {
        const at = w.trip ? w.trip.at : 'walk', b = was[k][2]; assert.ok(Number.isFinite(w.x + w.z + w.dx + w.dz) && Math.abs(Math.hypot(w.dx, w.dz) - 1) < 1e-6); if (b && at !== b) N[`${b} ${at}`] = (N[`${b} ${at}`] || 0) + 1; const m = Math.hypot(w.x - was[k][0], w.z - was[k][1]);
        if (/go|wait|board|off/.test(at) && b === at) assert.ok(m < 0.09, `${at}: ${m} m in a thirtieth of a second`); const c = hitCar(C.cars, w, 0, () => 0, -0.05);
        if (at === 'ride') { const d = Math.hypot(w.x - w.trip.bus.x, w.z - w.trip.bus.z), gone = d > 6; assert.ok(w.trip.t < 0.05 || d < 1.6 || (gone && !w.lost), `${d} m from the middle of the bus`); w.lost = gone; }      // (a bus that leaves the map turns up elsewhere: a frame later they are off it)
         else if (c && w.trip) assert.ok(c.car === w.trip.bus && (at === 'board' ? w.trip.legs.length === 1 : w.trip.legs.length === 2), `${at} inside a ${c.car.kind}`);
        if (/go|wait|board/.test(at) && w.trip.spot) assert.ok(w.trip.spot.by === w, 'two in one place'); was[k] = [w.x, w.z, at];
      });
      if (i % 30 === 0) { for (const s of P.stops) for (const q of s.spots) assert.ok(!q.by || (q.by.trip && q.by.trip.spot === q), 'a place kept for nobody'); }
    }
  }
  assert.ok(N['wait board'] >= 8 && N['board ride'] >= N['wait board'] * 0.8, JSON.stringify(N)); assert.ok(N['ride off'] >= 12 && (N['off walk'] || 0) + (N['off wait'] || 0) >= N['ride off'] * 0.75, JSON.stringify(N)); assert.ok(!N['ride wait'] || N['ride wait'] < 5);
});

test('a bus waits for whoever is on their way in, and goes without somebody who is late', () => {
  const s = makeStops([{ x: 0, z: 5.7, yaw: 0, left: false, shelter: null }])[0], P = new People({ paths: [] }, {}), w = { ...P.make(1), x: s.spots[0].x, z: s.spots[0].z, trip: null }; P.stops = [s]; P.folk = [w]; s.spots[0].by = w; w.trip = { at: 'wait', stop: s, spot: s.spots[0], legs: [], t: 0, stops: 0, until: 300 };
  assert.equal(s.gx, 1); const bus = { bus: true, x: -4.6, z: 2.2, dx: 1, dz: 0, v: 0, len: BUS.len, wid: BUS.wid, dwell: 1.2 }; let t = 0; while (w.trip.at !== 'ride' && t < 20) { stepTrip(P, w, 1 / 30, { cars: [bus] }); bus.dwell -= 1 / 30; t += 1 / 30; assert.ok(bus.dwell > 0, 'gone without them'); } assert.ok(t > 1.3 && t < 8, `${t} s to get on`); assert.ok(!s.spots[0].by);
  for (let i = 0; i < 60; i++) { stepTrip(P, w, 1 / 30, { cars: [bus] }); bus.dwell -= 1 / 30; } assert.ok(bus.dwell < 0, 'and then it goes'); assert.equal(stepTrip(P, w, 1 / 30, { cars: [] }), false, 'the bus is gone: so are they');
  endTrip(w); w.x = -1; w.z = 6.2; s.spots[0].by = w; w.trip = { at: 'board', bus, stop: s, spot: s.spots[0], legs: [s.curb, {}, {}], t: 0, stops: 0, until: 300 }; stepTrip(P, w, 1 / 30, { cars: [bus] }); assert.equal(w.trip.at, 'go');
});

test('on a board at somebody waiting: a step out of your line, and back to their place', () => {
  const s = makeStops([{ x: 0, z: 5.7, yaw: 0, left: false, shelter: null }])[0], P = new People({ paths: [] }, {}), q = s.spots[0], w = { ...P.make(1), x: q.x, z: q.z }; P.stops = [s]; P.folk = [w]; q.by = w; w.trip = { at: 'wait', stop: s, spot: q, legs: [], t: 0, stops: 0, until: 300 };
  let near = 9; for (let i = 0; i < 90; i++) { const p = { x: q.x - 7 + i * 0.2, z: q.z + 0.1, vx: 6, vz: 0 }; stepTrip(P, w, 1 / 30, { riders: [p] }); near = Math.min(near, dist(w, p)); } assert.ok(near > 0.6, `${near} m`); for (let i = 0; i < 120; i++) stepTrip(P, w, 1 / 30, {}); assert.ok(dist(w, q) < 0.12 && w.amp < 0.1); assert.ok(w.dz < 0, 'looking at the street');
});

test('everybody in a session sees them in the same place, aboard too, and a hand-over loses nobody', () => {
  const { C, P } = city(2); let now = 1000; const A = new StreetShare({ id: 'a', clock: () => now }), B = new StreetShare({ id: 'b', clock: () => now }); let off = 0;
  for (let i = 0; i < 30 * 200; i++) { now += 33; P.step(0.033, { t: now, cars: C.cars }); C.step(0.033, { t: now }); if (i % 6 === 0) { B.receive(JSON.parse(JSON.stringify(A.pack(C.cars, P.folk, [C.seed, P.seed], now, 0))), 'a'); B.lead(now, now); } B.step(0.033, now); if (i > 60) for (const w of P.folk) if (w.trip && /wait/.test(w.trip.at)) { const q = B.folk.find((o) => o.id === w.id); off = Math.max(off, w.trip.t > 1 && w.v < 0.01 ? dist(q, w) : 0); } }
  assert.ok(off < 0.3, `${off} m apart`); const n = P.folk.length; P.adopt(B.folk, P.seed); assert.equal(P.folk.length, n); assert.ok(P.folk.every((w) => !w.trip)); assert.ok(P.stops.every((s) => s.spots.every((q) => !q.by)));
});
