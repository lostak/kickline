// What you jumped (over.js): the count of stairs is the count of stairs, a bench is a bench, and nothing is named that
// you didn't clear.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Flight, countStairs, groundUnder, stairPoints } from '../src/over.js';
import { World, box, wedge, polyFeature } from '../src/world.js';
import { createCity } from '../src/citystreets.js';
import { createSkater, step, emptyInput } from '../src/physics.js';

const DT = 1 / 120, sp = (features) => ({ id: 'x', features, rails: [], bounds: [-50, 50, -50, 50] }), world = (...f) => new World([sp(f)]);
// a straight flight from a to b, k steps, `y` high
function fly(W, a, b, { cars = null, secs = 0.8, y = 1.2, ...opts } = {}) {
  const F = new Flight(), n = Math.round(secs / DT); F.start(a);
  for (let i = 1; i <= n; i++) F.move({ x: a.x + (b.x - a.x) * i / n, y, z: a.z + (b.z - a.z) * i / n }, DT, cars ? cars(i / n) : null);
  return F.land(b, W, opts);
}
const names = (r) => r.map((o) => o.name);
const flight = (n, rise, tread = 0.3) => [box(-10, 0, -2, 2, n * rise), ...Array.from({ length: n - 1 }, (_, i) => box(i * tread, (i + 1) * tread, -2, 2, (n - 1 - i) * rise))];

test('stairs are counted, down and up, whatever their size and whichever way across; a kerb or a ramp is not stairs', () => {
  for (const [n, rise, tread] of [[3, 0.18, 0.3], [5, 0.3, 0.6], [7, 0.171, 0.36], [13, 0.15, 0.33], [4, 0.12, 1.2]]) {
    const W = world(...flight(n, rise, tread)), end = n * tread + 0.6;
    for (const z of [0, 1.1]) { assert.ok(names(fly(W, { x: -0.8, z: 0 }, { x: end, z })).includes(`Down ${n} stairs`), `${n} down, ${names(fly(W, { x: -0.8, z: 0 }, { x: end, z }))}`); assert.ok(names(fly(W, { x: end, z }, { x: -0.8, z: 0 })).includes(`Up ${n} stairs`), `${n} up`); }
  }
  const W = world(...flight(8, 0.17)); assert.deepEqual(names(fly(W, { x: -0.8, z: 0 }, { x: 1.0, z: 0 })), ['Down 4 stairs'], 'only the ones you passed');
  assert.deepEqual(fly(world(box(-10, 0, -2, 2, 0.15)), { x: -1, z: 0 }, { x: 2, z: 0 }), [], 'a kerb'); assert.deepEqual(fly(world(wedge(0, 6, -2, 2, 'x', 2, 0)), { x: 0.2, z: 0 }, { x: 5.5, z: 0 }), [], 'a ramp');
  assert.equal(stairPoints(4), 350); assert.ok(stairPoints(12) > 2 * stairPoints(6), 'big ones pay more than twice'); assert.ok(stairPoints(5, true) > stairPoints(5));
});

const thing = (x, w, h, t, kind = 'furniture') => Object.assign(polyFeature([{ x: x - w / 2, z: -0.5 }, { x: x + w / 2, z: -0.5 }, { x: x + w / 2, z: 0.5 }, { x: x - w / 2, z: 0.5 }], h, kind), t ? { thing: t } : {});
test('what stands in the way: named by what it is, once each, not when you came down on it or went round', () => {
  const W = world(thing(3, 0.5, 0.46, 'bench'), thing(5, 1.8, 1.4, null, 'car'), thing(9, 0.5, 0.46, 'bench'), thing(-4, 0.3, 0.9, null));
  assert.deepEqual(names(fly(W, { x: 1, z: 0 }, { x: 7, z: 0 })), ['Over a bench', 'Over a parked car']); assert.deepEqual(names(fly(W, { x: 1, z: 0 }, { x: 11, z: 0 })), ['Over a bench', 'Over a parked car']);
  assert.deepEqual(fly(W, { x: 1, z: 0 }, { x: 3, z: 0 }), [], 'landed on it'); assert.deepEqual(fly(W, { x: 3, z: 0 }, { x: 1, z: 0 }), [], 'jumped off it'); assert.deepEqual(fly(W, { x: 1, z: 2 }, { x: 11, z: 2 }), [], 'went past');
  assert.deepEqual(fly(W, { x: -6, z: 0 }, { x: -2, z: 0 }), [], 'a hydrant has no name'); assert.deepEqual(fly(W, { x: 1, z: 0 }, { x: 7, z: 0 }, { secs: 0.1 }), [], 'too short to be a jump'); assert.deepEqual(fly(W, { x: 1, z: 0 }, { x: 7, z: 0 }, { vert: true }), []);
});

test('a car going by under you counts, one that you only passed near or that was not under you yet does not', () => {
  const W = world(), car = (z, v = 8) => ({ x: 4, z, dx: 0, dz: 1, len: 4.4, wid: 1.8, h: 1.45, v, y: 0 }), go = (f, o) => names(fly(W, { x: 0, z: 0 }, { x: 8, z: 0 }, { cars: f, y: 1.6, ...o }));
  assert.deepEqual(go((k) => [car((k - 0.5) * 6)]), ['Over a moving car']); assert.deepEqual(go(() => [car(0, 0)]), ['Over a parked car']);
  assert.deepEqual(go((k) => [car(20 - k)]), []); assert.deepEqual(go((k) => [car((k - 0.5) * 6)], { y: 0.6 }), [], 'not high enough: that is a crash');
});

test('gaps and drops: as wide and as high as they are, in metres or feet', () => {
  const roofs = world(box(-10, 0, -3, 3, 6), box(5, 15, -3, 3, 5.5)); assert.deepEqual(names(fly(roofs, { x: -1, z: 0 }, { x: 7, z: 0 })), ['5 m gap']); assert.deepEqual(names(fly(roofs, { x: -1, z: 0 }, { x: 7, z: 0 }, { unit: 'ft' })), ['16 ft gap']);
  const r = fly(world(box(-10, 0, -3, 3, 3)), { x: -1, z: 0 }, { x: 4, z: 0 }); assert.deepEqual(names(r), ['3 m drop']); assert.equal(r[0].points, 360); assert.deepEqual(fly(world(box(-10, 0, -3, 3, 3)), { x: -1, z: 0 }, { x: 4, z: 0 }, { popped: false }), [], 'rolled off it');
  assert.deepEqual(fly(world(), { x: 0, z: 0 }, { x: 9, z: 0 }), [], 'nothing there, nothing said'); assert.equal(groundUnder([{ x: 0, z: 0 }, { x: 3, z: 0 }], () => 1).length, 101); assert.equal(countStairs([]).n, 0);
});

test("skated for real in Kickline City: the schoolhouse's eight and the plaza's five", () => {
  const { world: W } = createCity(), P = W.pockets.find((p) => p.id === 'schoolhouse');
  const ride = (a, b, pop, speed) => {
    const F = new Flight(), l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, s = createSkater(W, { x: a[0], z: a[1], yaw: Math.atan2(dx, dz), speed });
    for (let i = 0, gone = false; i < 600; i++) { const at = (s.pos.x - a[0]) * dx + (s.pos.z - a[1]) * dz, inp = { ...emptyInput(), ollie: !gone && at > pop - 3 && at < pop }; if (at >= pop) gone = true; if (s.air) F.move(s.pos, DT); for (const e of step(W, s, inp, DT)) { if (e.type === 'pop') F.start(s.pos); if (e.type === 'bail') return [e.reason]; if (e.type === 'land' && F.on) return names(F.land(s.pos, W, { popped: true })); } }
    return ['never landed'];
  };
  assert.ok(ride(P.at(24, 0), P.at(44, 0), 9.6, 9).includes('Down 8 stairs'), `${ride(P.at(24, 0), P.at(44, 0), 9.6, 9)}`);
  assert.ok(ride([10, -12], [30, -12], 9.6, 7).includes('Down 5 stairs'), `${ride([10, -12], [30, -12], 9.6, 7)}`);
});
