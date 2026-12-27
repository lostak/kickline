// What the water mirrors (src/mirror.js): the skyline round the shore, seen once and looked up by every dot
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { MIRROR, nearestWater, ringOf, soften, skylineAt, Mirror } from '../src/mirror.js';

const near = (a, b, e, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} is not ${b} (within ${e})`);
const run = (at, ground, b = [], top = (q) => q.h) => { const out = new Float32Array(MIRROR.N * 4); for (const _ of ringOf(at, ground, b, top, out)); return out; };
const box = (x, z, w, d, h) => ({ h, pts: [{ x: x - w / 2, z: z - d / 2 }, { x: x + w / 2, z: z - d / 2 }, { x: x + w / 2, z: z + d / 2 }, { x: x - w / 2, z: z + d / 2 }] });

test('the nearest water: here, across a street, or none', () => {
  const lake = (x, z) => 100 - Math.hypot(x - 400, z);          // round, 100 m, its middle 400 m away
  assert.deepEqual(nearestWater(lake, 400, 10), { x: 400, z: 10, d: 0 });
  const w = nearestWater(lake, 0, 0); assert.ok(lake(w.x, w.z) > 1); near(w.d, 301, 22); assert.equal(nearestWater(() => -16, 0, 0), null);
  assert.equal(nearestWater((x) => (x > MIRROR.FIND + 50 ? 16 : -16), 0, 0), null);
});

test('a ridge stands as high in the water as it does over it, from the shore and from out on the lake', () => {
  const H = 300, X = 2000, ground = (x) => (x > X ? H : 0), at = { x: 0, y: 0, z: 0 }, r = run(at, ground);
  // (looked up from one ring for the whole lake: right along the way to the ridge, and to a third of its height well aside of it)
  for (const [x, z, e] of [[0, 0, 0.1], [600, 0, 0.16], [-900, 200, 0.16], [1200, 300, 0.37]]) for (const a of [0, 0.3, -0.5]) {
    const d = (X - x) / Math.cos(a), real = H / Math.hypot(H, d), got = skylineAt(r, at, x, 0, z, Math.cos(a), Math.sin(a)).up; near(got, real, real * e + 0.004, `from ${x}, ${z} to ${a}:`);
  }
  assert.ok(skylineAt(r, at, 0, 0, 0, -1, 0).up < 1e-6, 'open water the other way');
});

test('a building is as high and as wide in the ring as from the shore, and marked as one; a shed or one a mile off is left out', () => {
  const at = { x: 0, y: -5, z: 0 }, r = run(at, () => null, [box(0, 120, 60, 20, 40), box(-200, 0, 40, 40, 2), box(3000, 0, 100, 100, 200)]);
  const up = skylineAt(r, at, 0, -5, 0, 0, 1); near(up.up, 45 / Math.hypot(45, 110), 0.02); near(1 / up.near, 110, 6); assert.ok(up.town > 0.95);
  const edge = Math.atan2(30, 110); assert.ok(skylineAt(r, at, 0, -5, 0, Math.sin(edge * 0.6), Math.cos(edge * 0.6)).up > 0.3); assert.equal(skylineAt(r, at, 0, -5, 0, Math.sin(edge + 0.2), Math.cos(edge + 0.2)).up, 0);
  assert.equal(skylineAt(r, at, 0, -5, 0, -1, 0).up, 0); assert.equal(skylineAt(r, at, 0, -5, 0, 1, 0).up, 0);
  // from far along the shore it is not in that direction any more
  assert.equal(skylineAt(r, at, 200, -5, 0, 0, 1).up, 0); assert.ok(skylineAt(r, at, 15, -5, 0, 0, 1).up > 0.3);
});

test('water on the far side of a building does not mirror it, and the shader does the same', async () => {
  const r = new Float32Array(MIRROR.N * 4), at = { x: 0, y: 0, z: 0 }; for (const step of ringOf(at, () => null, [{ h: 30, pts: [{ x: -60, z: 50 }, { x: 60, z: 50 }, { x: 60, z: 70 }, { x: -60, z: 70 }] }], (b) => b.h, r)) void step;
  const up = (z) => skylineAt(r, at, 0, 0, z, 0, 1).up; assert.ok(up(0) > 0.45 && up(30) > up(0), `${up(0)}, nearer ${up(30)}`); for (const z of [75, 90, 300]) assert.equal(up(z), 0, `${z} m on`); assert.ok(up(-60) > 0.2, 'and from the other shore as before');
  const { MIRROR_GLSL } = await import('../src/mirror.js'); assert.ok(MIRROR_GLSL.includes(`(1.0 - smoothstep(${MIRROR.PAST[0].toFixed(2)}, ${MIRROR.PAST[1].toFixed(2)}, on))`));
});

test('no hard edge in the ring, nothing lost or made up, no seam where it closes', () => {
  const r = new Float32Array(MIRROR.N * 4); r[0] = 1; soften(r); let sum = 0; for (let i = 0; i < MIRROR.N; i++) sum += r[i * 4]; near(sum, 1, 1e-6); near(r[4], r[(MIRROR.N - 1) * 4], 1e-9); assert.ok(r[0] < 0.5 && r[8] > 0);
  const q = run({ x: 0, y: 0, z: 0 }, () => 10), a = skylineAt(q, { x: 0, y: 0, z: 0 }, 0, 0, 0, 1, 1e-6).up, b = skylineAt(q, { x: 0, y: 0, z: 0 }, 0, 0, 0, 1, -1e-6).up; near(a, b, 1e-5);
});

test('it is taken again when you move on, eases over, costs little a frame, and is off without water', () => {
  const u = { ring: {}, at: { value: new THREE.Vector4() } }, M = new Mirror(u), W = { depth: (x) => (x > 50 ? 16 : -16), level: () => -3, ground: (x) => (x > 1000 ? 200 : 0), buildings: [], top: (q) => q.h };
  let n = 0; while (!u.at.value.w && n++ < 200) M.update(0.016, 0, 0, W); assert.equal(u.at.value.w, 1); assert.equal(u.at.value.y, -3); const job = M.job; M.update(0.016, 10, 0, W); assert.equal(M.job, job, 'a few meters on: the same');
  const was = M.now[0]; W.ground = () => 0; for (let i = 0; i < 200 && !(M.k < 1); i++) M.update(0.016, 0, 100, W); assert.ok(M.k < 1); near(M.now[0], was, 0.02); for (let i = 0; i < 100; i++) M.update(0.016, 0, 100, W); near(M.now[0], 3 / MIRROR.FROM, 1e-4, 'the bank, now that the hill is gone:'); assert.ok(was > 0.19);
  W.depth = () => -16; M.update(0.016, 900, 0, W); assert.equal(u.at.value.w, 0);
});
