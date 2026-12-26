// Ramps drawn as their own shape (rampshape.js): the picture is the ramp you ride, up to the coping, closed on every side.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RAMP, isRamp, layRamps, rampFaces } from '../src/rampshape.js';
import { World, box, createWorld, featureHeight, quarter, turned, wedge } from '../src/world.js';

const QUARTERS = [['+x', 3, 2.2], ['-x', 2.4, 1.4], ['+z', 3, 3], ['-z', 2, 0.9]].map(([dir, R, H]) => quarter(1.3, dir, -4, 5, R, H).features[0]);
const RAMPS = [...QUARTERS, wedge(2, 8, -3, 3, 'x', 0, 1.5), wedge(-6, 0, -3, 3, 'z', 2, 0), wedge(0, 4, 0, 9, 'z', 0.4, 1.1)];
const ALL = [...RAMPS, ...RAMPS.map((f) => turned(f, 20, -7, 0.63)), { ...turned(RAMPS[0], 3, 3, -1.1), lift: 0.15 }];

test('its surface is the surface you ride, from the ground to the lip', () => {
  for (const f of ALL) for (const flat of [true, false]) {
    const [top, ...walls] = rampFaces(f, flat); assert.equal(top.wall, false); assert.ok(walls.length >= 3 && walls.every((w) => w.wall));
    let high = 0;
    for (let t = 0; t < top.idx.length; t += 3) for (const [a, b, c] of [[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4]]) {
      const [A, B, C] = [0, 1, 2].map((k) => top.pts[top.idx[t + k]]), s = a + b + c, [x, y, z] = [0, 1, 2].map((k) => (A[k] * a + B[k] * b + C[k] * c) / s), near = [[0, 0], [0.008, 0], [-0.008, 0], [0, 0.008], [0, -0.008]].map(([i, j]) => featureHeight(f, x + i, z + j) ?? Infinity), h = near[0];
      // (within a centimeter, measured whichever way the ramp is steep)
      assert.ok(h < Infinity && Math.min(...near) - 0.008 < y - RAMP.up && y - RAMP.up < Math.max(...near) + 0.008, `${f.type}: ${y} drawn, ${h} ridden`); high = Math.max(high, y);
    }
    const q = f.inner || f, H = q.type === 'quarter' ? q.H : Math.max(q.h0, q.h1);
    assert.ok(Math.abs(Math.max(...top.pts.map((p) => p[1])) - H - (f.lift || 0) - RAMP.up) < 1e-6, 'up to the coping');
  }
});

test('every face looks out of the ramp, and nothing is open but the bottom', () => {
  for (const f of ALL) {
    const edges = new Map(), key = (p) => p.map((v) => v.toFixed(4)).join();
    for (const { pts, nor, idx } of rampFaces(f, true)) for (let t = 0; t < idx.length; t += 3) {
      const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]], [A, B, C] = [pts[a], pts[b], pts[c]], u = B.map((v, k) => v - A[k]), w = C.map((v, k) => v - A[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n);
      for (const v of [a, b, c]) { assert.ok(Math.abs(Math.hypot(...nor[v]) - 1) < 1e-9); assert.ok(n.reduce((s, x, k) => s + x * nor[v][k], 0) / l > 0.98, 'wound the way it faces'); }
      // a step out of the middle of it is not in the ramp any more, a step in is
      const m = [0, 1, 2].map((k) => (A[k] + B[k] + C[k]) / 3), at = (s) => m.map((v, k) => v + (s * n[k]) / l), inside = (s) => { const [x, y, z] = at(s), h = featureHeight(f, x, z); return h !== null && y < h + 0.012; };
      if (l > 0.02 && m[1] > 0.03) { assert.ok(!inside(0.03)); const [x, , z] = m; if (featureHeight(f, x + 0.03, z) !== null && featureHeight(f, x - 0.03, z) !== null && featureHeight(f, x, z + 0.03) !== null && featureHeight(f, x, z - 0.03) !== null) assert.ok(inside(-0.02) || inside(-0.006), `${(f.inner || f).type} ${at(-0.01)}`); }
      for (const [p, q] of [[A, B], [B, C], [C, A]]) { const k = key(p) + '|' + key(q), r = key(q) + '|' + key(p); if (edges.get(r)) edges.set(r, edges.get(r) - 1); else edges.set(k, (edges.get(k) || 0) + 1); }
    }
    for (const [k, v] of edges) if (v) { const ys = k.split('|').map((p) => +p.split(',')[1]); assert.ok(ys.every((y) => y <= (f.inner || f).h0 + RAMP.up + 0.021 || y <= RAMP.up + (f.lift || 0) + 0.021), `open at ${k}`); }
  }
});

test('the ground under a ramp stays as it was, and everything else on it is still there', () => {
  const pool = { type: 'bowl', cx: 0, cz: 20, r0: 2, R: 2, D: 1.5, w: Math.sqrt(4 - 0.25) }, ditchy = wedge(30, 34, 0, 4, 'x', 0, 0.15); ditchy.street = true;
  const w = new World([{ id: 'a', bounds: [-40, 40, -40, 40], features: [...RAMPS, pool, box(10, 12, 10, 12, 0.5), ditchy], rails: [] }], { base: (x, z) => x * 0.05 - z * 0.02 });
  for (let x = -35; x < 35; x += 0.7) for (let z = -35; z < 35; z += 0.7) { const at = w.natural(x, z), y = w.under(x, z), in_ = featureHeight(pool, x, z); assert.ok(Math.abs(y - at - (in_ || 0)) < 1e-9, `${x}, ${z}`); }
  assert.deepEqual([isRamp(ditchy), isRamp(box(0, 1, 0, 1, 1)), isRamp(pool), isRamp(turned(ditchy, 0, 0, 1)), isRamp(ALL[8])], [false, false, false, false, true]);
  const d = { pos: [], nor: [], idx: [] }; let n = 0; layRamps(d, w.pos.filter(isRamp), (x, z) => w.natural(x, z), () => n++);
  assert.equal(n * 3, d.pos.length); assert.equal(d.nor.length, d.pos.length); assert.ok(Math.max(...d.idx) === n - 1);
  for (let i = 0; i < d.pos.length; i += 3) assert.ok(d.pos[i + 1] <= w.height(d.pos[i] , d.pos[i + 2]) + 3.02 && d.pos[i + 1] >= w.natural(d.pos[i], d.pos[i + 2]) - RAMP.foot - 1e-9);
});

test('the whole city of the app takes few triangles for its ramps', () => {
  const w = createWorld(), d = { pos: [], nor: [], idx: [] }, R = w.pos.filter(isRamp); layRamps(d, R, () => 0, () => {}, true);
  assert.ok(R.length > 20, `${R.length} ramps`); assert.ok(d.idx.length / 3 < R.length * 120, `${d.idx.length / 3} triangles for ${R.length}`);
});
