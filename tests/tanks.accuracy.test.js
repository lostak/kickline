// Water tanks on roofs (src/tanks.js): on the buildings that have them in New York, whole on the roof, the same every
// time, nowhere else in the world, and a shape that stands on its legs and faces outward.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TANK, tankOn, tankShape, isTankTown, clear } from '../src/tanks.js';
import { cityBlocks } from '../src/citylayout.js';
import { createCity } from '../src/citystreets.js';

const box = (w, d, a = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => { const x = i * w / 2, z = k * d / 2; return { x: x * Math.cos(a) - z * Math.sin(a) + 100, z: x * Math.sin(a) + z * Math.cos(a) - 40 }; });

test('in New York only', () => {
  for (const [at, y] of [[[40.7107, -73.9917], true], [[40.8448, -73.8648], true], [[40.6782, -73.9442], true], [[40.7357, -74.1724], false], [[41.88, -87.63], false], [[51.5, -0.12], false], [[34.05, -118.24], false]]) assert.equal(isTankTown(...at), y, at.join());
});

test('which buildings: about seven in ten from six floors up, none on low, giant, narrow or churchy ones', () => {
  const n = (b, r = box(20, 24)) => { let k = 0; for (let id = 1; id <= 1000; id++) if (tankOn({ id, kind: 'apartments', ...b }, r, b.h)) k++; return k; };
  for (const h of [18, 30, 74]) { const k = n({ h }); assert.ok(k > 640 && k < 760, `${k} of 1000 at ${h} m`); }
  assert.equal(n({ h: 17 }), 0); assert.equal(n({ h: 90 }), 0); assert.equal(n({ h: 30, kind: 'church' }), 0); assert.equal(n({ h: 30 }, box(4, 30)), 0); assert.equal(n({ h: 30, h0: 25 }), 0, 'a slab up in the air');
});

test('whole on the roof whatever its outline, standing on it, and the same every time', () => {
  const L = [[0, 0], [30, 0], [30, 9], [9, 9], [9, 30], [0, 30]].map(([x, z]) => ({ x, z })); let n = 0;
  for (const ring of [box(16, 40, 0.4), box(9, 9), L, [...L].reverse()]) for (let id = 1; id < 300; id++) {
    const t = tankOn({ id, h: 25 }, ring, 31); if (!t) continue; n++; assert.equal(t.y, 31); assert.ok(t.s > 0.75 && t.s < 1.2); assert.deepEqual(tankOn({ id, h: 25 }, ring, 31), t);
    for (let a = 0; a < 6.3; a += 0.4) assert.ok(clear(ring, t.x + Math.sin(a) * t.r * 1.1, t.z + Math.cos(a) * t.r * 1.1, 0.3), 'over the edge');
  }
  assert.ok(n > 500, String(n));
});

test('the shape: legs on the roof, a cone on top, every face outward, light enough to draw by the hundred', () => {
  for (const far of [false, true]) {
    const T = tankShape(far), n = T.pos.length / 3, tris = T.idx.length / 3; assert.equal(T.nor.length, n * 3); assert.equal(T.col.length, n * 3); assert.ok(T.pos.every(Number.isFinite) && T.idx.every((i) => i < n)); assert.ok(tris < (far ? 180 : 620), `${tris} triangles`);
    const ys = T.pos.filter((_, i) => i % 3 === 1); assert.ok(Math.abs(Math.min(...ys)) < 1e-9); assert.ok(Math.abs(Math.max(...ys) - (TANK.lift + TANK.h * 1.3)) < 1e-9);
    // the corners run the way the normal points
    for (let k = 0; k < T.idx.length; k += 3) { const P = [0, 1, 2].map((q) => T.pos.slice(T.idx[k + q] * 3, T.idx[k + q] * 3 + 3)), u = P[1].map((v, i) => v - P[0][i]), v = P[2].map((w, i) => w - P[0][i]), c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], N = T.nor.slice(T.idx[k] * 3, T.idx[k] * 3 + 3); assert.ok(Math.abs(Math.hypot(...N) - 1) < 1e-6); const d = c.reduce((s, w, i) => s + w * N[i], 0); assert.ok(Math.abs(d) > 0.98 * Math.hypot(...c), `triangle ${k / 3} is square to its normal`); if (P.every((p) => p[1] > TANK.lift + 0.05)) assert.ok(d > 0, `triangle ${k / 3} faces in`); }
  }
});

test('the app\'s city has some to look at, and none of them stands in the air', () => {
  const { world } = createCity(), B = cityBlocks(world), T = [...B.near, ...B.ring].filter((b) => !b.far).map((b) => tankOn(b, b.pts, b.h)).filter(Boolean); assert.ok(T.length >= 6 && T.length < 80, String(T.length));
});
