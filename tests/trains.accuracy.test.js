// The trains of Lantern Ward (src/trains.js, trainview.js): on their track, one car behind the other, on the left, at their
// speed, on time, and the same for everybody; and no two at one place.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRAIN, along, carsAt, nearTrain, noseAt, railLine } from '../src/trains.js';
import { carShape, drawTrains } from '../src/trainview.js';
import { buildWard, WARD } from '../src/lanternward.js';

const straight = railLine([{ x: -500, z: 0, y: 6 }, { x: 0, z: 0, y: 6 }, { x: 500, z: 0, y: 6 }]), bend = railLine(Array.from({ length: 60 }, (_, i) => ({ x: 300 * Math.sin(i / 30), z: 300 * (1 - Math.cos(i / 30)), y: 5 + i / 30 }))), near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} is not ${b}`);

test('along the line: its length, and every meter of it where it should be', () => {
  assert.equal(straight.len, 1000); assert.deepEqual(along(straight, 750), { x: 250, z: 0, y: 6, dx: 1, dz: 0 }); assert.equal(along(straight, -5).x, -500); assert.equal(along(straight, 2000).x, 500); near(bend.len, 590, 0.5);
});
test('a train: five cars a car and a gap apart, on the left of the line, at 17 m a second, one way and the other', () => {
  for (const way of [0, 1]) {
    const t = 30 + 23 * way, c = carsAt(straight, t, way), d = carsAt(straight, t + 1, way), dir = way ? -1 : 1; assert.equal(c.length, TRAIN.cars); for (let i = 1; i < c.length; i++) near((c[i - 1].x - c[i].x) * dir, TRAIN.len + TRAIN.gap, 1e-6); for (let i = 0; i < 5; i++) { near((d[i].x - c[i].x) * dir, TRAIN.speed, 1e-6); near(c[i].z, -TRAIN.track * dir, 1e-6, 'on the left'); near(Math.sin(c[i].yaw), dir, 1e-9); assert.equal(c[i].y, 6); }
    assert.deepEqual(c.map((q) => q.nose), [1, 0, 0, 0, -1]);
  }
});
test('round a bend every car stays on the rails, and no car touches the next', () => {
  for (let t = 0; t < 60; t += 0.7) for (const way of [0, 1]) { const c = carsAt(bend, t, way); for (const [i, q] of c.entries()) { const r = Math.hypot(q.x, q.z - 300); near(r, 300 - 0 + (way ? 1 : -1) * 0 + (Math.sign(r - 300) * TRAIN.track), 0.45); if (i) near(Math.hypot(q.x - c[i - 1].x, q.z - c[i - 1].z), TRAIN.len * (q.k + c[i - 1].k) / 2 + TRAIN.gap, 0.35); } }
});
test('on time: each comes again after the same while, and is gone in between', () => {
  const every = Math.max(TRAIN.every, (straight.len + 95.8) / TRAIN.speed + 6); for (const way of [0, 1]) { let off = 0; for (let t = 0; t < every; t += 0.5) { const n = noseAt(straight, t, way); if (n === null) off++; else if (n > 1 && n < straight.len + 94) near(noseAt(straight, t + every, way), n, 1e-6); } assert.ok(off >= 10, `gone for ${off / 2} s`); } assert.deepEqual(carsAt(straight, 1234.5), carsAt(straight, 1234.5));
  near(nearTrain(straight, 30, 0, 50), 50 + TRAIN.track, 1e-6); near(nearTrain(straight, 30, carsAt(straight, 30)[2].x, 10), 10 + TRAIN.track, 1e-6);
});
test('the cars: as long, wide and high as they say, windows outside the walls, few enough triangles for a phone', () => {
  const { solid: S, lit: G } = carShape(), span = (P, k) => { let a = Infinity, b = -Infinity; for (let i = k; i < P.length; i += 3) { a = Math.min(a, P[i]); b = Math.max(b, P[i]); } return [a, b]; }; near(span(S.P, 2)[1] - span(S.P, 2)[0], TRAIN.len, 0.1); near(span(S.P, 0)[1] - span(S.P, 0)[0], TRAIN.wide, 0.1); near(span(S.P, 1)[1], TRAIN.tall, 0.3); assert.ok(span(S.P, 1)[0] >= 0); assert.ok(S.tris + G.tris < 900, `${S.tris + G.tris}`);
  const d = drawTrains([straight]), body = d.root.getObjectByName('trainCars'), glass = d.root.getObjectByName('trainWindows'); d.tick(30, 1); assert.equal(body.count, carsAt(straight, 30).length + carsAt(straight, 30, 1).length); const day = glass.material.color.r; d.tick(30, 0); assert.ok(glass.material.color.r < day * 0.3, 'dark windows by day'); assert.ok(!body.castShadow); assert.equal(d.root.getObjectByName('trainShade').count, body.count, 'the shade goes with it');
});
test('in Lantern Ward they run on top of the viaduct, all of it, and clear of every house', () => {
  const L = buildWard(), q = railLine(L.ward.rail); assert.ok(q.len > 2000); for (let s = q.len / 2 - 285; s < q.len / 2 + 285; s += 7) { const p = along(q, s); near(p.z, WARD.tracks.z, 0.01); near(L.world.as(p.y + 1, () => L.world.height(p.x, p.z)), p.y, 0.05, `at ${p.x}`); for (const b of L.buildings) { const x = b.pts.map((v) => v.x), z = b.pts.map((v) => v.z); if (p.x > Math.min(...x) && p.x < Math.max(...x)) assert.ok(Math.min(...z) > p.z + 3.7 || Math.max(...z) < p.z - 3.7, `house at ${p.x}`); } }
});
