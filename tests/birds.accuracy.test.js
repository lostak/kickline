// The pigeons (src/birds.js): where they sit, when they go up, that they never fly through a house, and that they come back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BIRDS, Birds, openAt, birdMax } from '../src/birds.js';

const world = (h = () => 0) => ({ size: 200, height: h }), house = (x, z) => (x > 8 && x < 20 && z > -30 && z < 30) || (x > -40 && x < -16);
const run = (B, t, focus, threats, each = () => {}) => { const up = []; for (let k = 0; k < t * 60; k++) { up.push(...B.step(1 / 60, focus, threats)); each(); } return up; };

test('a spot: level, open all round, off the houses', () => {
  assert.equal(openAt(world(), house, 14, 0), 0, 'in a house'); assert.equal(openAt(world(), house, 5, 0), 0, 'too near a wall'); assert.ok(openAt(world(), house, -4, 0) >= BIRDS.open[0] && openAt(world(), house, -4, 0) <= 12); assert.equal(openAt(world(), house, 60, 0), BIRDS.open[1] - 0.5);
  assert.equal(openAt(world((x) => x * 0.2), () => false, 0, 0), 0, 'on a slope'); assert.ok(openAt(world((x) => x * 0.05), () => false, 0, 0) > 0);
});

test('flocks: as many as asked for, apart, not beside you at the start, and new ones only turn up far away', () => {
  for (let seed = 1; seed < 30; seed++) {
    const B = new Birds(world(), { blocked: house, count: 3, seed, focus: { x: 40, z: 0 } }); assert.equal(B.flocks.length, 3);
    for (const F of B.flocks) { const d = Math.hypot(F.x - 40, F.z); assert.ok(d >= BIRDS.first && d < BIRDS.keep, d); assert.ok(F.birds.length >= BIRDS.each[0] && F.birds.length <= BIRDS.each[1]); for (const o of F.birds) { assert.ok(!house(o.x, o.z) && o.y === 0); for (const p of F.birds) if (p !== o) assert.ok(Math.hypot(p.x - o.x, p.z - o.z) > 0.12, 'on top of each other'); } }
    const was = new Set(B.flocks), at = { x: 40, z: 0 }; for (let k = 0; k < 1200; k++) { at.z += 0.1; B.step(1 / 20, at, []); for (const F of B.flocks) if (!was.has(F)) { was.add(F); assert.ok(Math.hypot(F.x - at.x, F.z - at.z) >= BIRDS.from - 0.2); } } assert.ok(was.size > 3 && B.flocks.length <= 3);
  }
  let n = 0; new Birds(world(), { count: 3 }).each(() => n++); assert.ok(n <= birdMax('high'));
});

test('up when you ride at them, later the slower you go; past them at a distance they stay', () => {
  const gap = (v, car) => { const B = new Birds(world(), { count: 1, seed: 5 }), F = B.flocks[0]; for (let d = 30; d > 0; d -= Math.max(v, 1) / 60) if (B.step(1 / 60, F, [{ x: F.x + d, z: F.z, v, car }]).length) return d; return 0; };
  assert.ok(gap(8) > gap(3) && gap(3) > gap(0) && gap(8, true) > gap(0) && gap(8, true) < BIRDS.clear && gap(6, true) < gap(6)); assert.ok(gap(8) < 14 && gap(0) > 3); assert.ok(gap(30) <= BIRDS.most + 2.1);
  const B = new Birds(world(), { count: 1, seed: 5 }), F = B.flocks[0]; assert.equal(run(B, 10, F, [{ x: F.x + 16, z: F.z, v: 8 }]).length, 0); for (const b of F.birds) assert.ok(!b.air && b.y === 0 && Math.hypot(b.x - F.x, b.z - F.z) < 2.7);
});

test('beside a street with cars going by all the time they come down again, and stay', () => {
  const B = new Birds(world(), { count: 1, seed: 5 }), F = B.flocks[0], row = (t) => Array.from({ length: 9 }, (_, i) => ({ x: F.x + 8.2, z: F.z + ((i * 12 + t * 8) % 108) - 54, v: 8, car: true }));
  B.step(1 / 60, F, [{ x: F.x + 2, z: F.z, v: 3 }]); assert.ok(F.up); let t = 0; for (; t < 20 && (F.up || F.birds.some((b) => b.air)); t += 1 / 60) B.step(1 / 60, { x: F.x - 20, z: F.z }, [...row(t), { x: F.x - 20, z: F.z, v: 0 }]);
  assert.ok(t > BIRDS.round && t < 15, `down after ${t.toFixed(1)} s`); const ups = B.ups; for (let k = 0; k < 1200; k++) B.step(1 / 60, { x: F.x - 20, z: F.z }, [...row(t + k / 60), { x: F.x - 20, z: F.z, v: 0 }]); assert.equal(B.ups, ups);
});

test('a flight: away from you, up over your head within two seconds, never through a wall, no jerks, and down again when it is quiet', () => {
  for (let seed = 1; seed < 25; seed++) {
    const B = new Birds(world(), { blocked: house, count: 1, seed, focus: { x: -4, z: 0 } }), F = B.flocks[0], me = { x: F.x + 5, z: F.z, v: 6 }, x0 = F.birds.map((b) => b.x); assert.equal(B.step(1 / 60, F, [me]).length, 1); assert.equal(B.ups, 1);
    let high = 0; const last = new Map();
    const look = () => { for (const b of F.birds) { assert.ok(!house(b.x, b.z), `${seed}: in a house`); assert.ok(b.y >= 0 && b.y < BIRDS.high[1] + 1.5, `${b.y}`); assert.ok(Math.hypot(b.x - F.x, b.z - F.z) < F.R); const w = last.get(b); if (w) { assert.ok(Math.hypot(b.x - w[0], b.y - w[1], b.z - w[2]) * 60 < 13, 'too fast'); assert.ok(Math.abs(b.yaw - w[3]) * 60 < 7.1 || !b.air, 'spun round'); } last.set(b, [b.x, b.y, b.z, b.yaw]); high = Math.max(high, b.y); } };
    run(B, 0.8, F, [me], look); F.birds.forEach((b, i) => assert.ok(b.x < x0[i] + 0.6 && b.air, 'towards you')); run(B, 1.6, F, [me], look); assert.ok(F.birds.every((b) => b.y > 2.6), F.birds.map((b) => b.y.toFixed(1)).join());
    run(B, 12, F, [me], look); assert.ok(F.birds.every((b) => b.air), 'you are still there'); assert.ok(high > BIRDS.high[0]);
    run(B, 9, F, [], look); assert.ok(F.birds.every((b) => !b.air && b.y === 0 && b.open === 0), 'all down'); assert.ok(!F.up);
  }
});
test('the drawing: a pigeon stands on the ground and faces forward, its wings reach out either side, and it is not heavy', async () => {
  const { birdGeometry } = await import('../src/birdview.js'), g = birdGeometry(), p = g.attributes.position, part = g.attributes.aPart; g.computeBoundingBox(); const b = g.boundingBox;
  assert.ok(Math.abs(b.min.y) < 0.006 && b.max.y > 0.18 && b.max.y < 0.24); assert.ok(b.max.z < 0.16 && b.min.z < -0.18 && b.min.z > -0.22, `${b.min.z}`); assert.ok(b.max.x > 0.3 && Math.abs(b.max.x + b.min.x) < 1e-6); assert.ok(g.index.count / 3 < 300);
  let head = 0; for (let i = 0; i < p.count; i++) { assert.ok(Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))); const k = part.getX(i); if (k === 1) { head++; assert.ok(p.getZ(i) > 0.03 && p.getY(i) > 0.1); } if (k === 2) assert.ok(Math.abs(part.getY(i) - p.getX(i)) < 1e-6); if (k === 3) assert.ok(p.getY(i) < 0.08); } assert.ok(head > 10);
  // every triangle of a wing faces the way its light does
  const q = [0, 1, 2]; for (let i = 0; i < g.index.count; i += 3) { const [a, c, d] = q.map((k) => g.index.getX(i + k)); if (part.getX(a) !== 2) continue; const ux = p.getX(c) - p.getX(a), uz = p.getZ(c) - p.getZ(a), vx = p.getX(d) - p.getX(a), vz = p.getZ(d) - p.getZ(a); assert.ok((uz * vx - ux * vz) * g.attributes.normal.getY(a) > 0); }
});
