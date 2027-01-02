import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clearRun, stairWidth } from '../src/streets.js';
import { stepTreads, TREAD } from '../src/landlook.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';
import { makeGrid } from '../src/geo.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';

const long = (p) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - p[i].x, q.z - p[i].z), 0);

test('a line drawn from street to street is cut back to what lies between them, with its bends', () => {
  const line = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 20 }], run = clearRun(line, (p) => p.x < 4 || p.z > 15);
  assert.ok(Math.abs(run[0].x - 4) < 0.26 && run[0].z === 0, JSON.stringify(run)); assert.ok(Math.abs(run.at(-1).z - 15) < 0.26); assert.ok(run.some((p) => p.x === 10 && p.z === 0), 'the bend is kept'); assert.ok(run.length <= 4, `${run.length} points`); assert.ok(Math.abs(long(run) - 21) < 0.5);
  assert.deepEqual(clearRun(line, () => true), []); assert.deepEqual(clearRun([{ x: 0, z: 0 }, { x: 0.5, z: 0 }], () => false), []);
});

test('the stairs of Amman climb between the streets: clear of them and of trees, level from rail to rail, a hand high each', () => {
  const d = unpackPlace(JSON.parse(readFileSync(new URL('../data/places/7hills.json', import.meta.url)))), n = 201, v = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) v[j * n + i] = 0.3 * (i * 5 - 500) + 0.1 * (j * 5 - 500);
  const L = assembleLevel({ id: 'way/1', name: 'a', lat: d.lat, lon: d.lon, ring: ringOf(d.park), parkTags: d.park.tags, around: d.around, terrain: makeGrid(v, n, n, -500, -500, 1000, 1000), lidar: null }), b = L.world.base; let steps = 0, lean = 0, seen = 0;
  assert.ok(L.stairs.length > 10, `${L.stairs.length} flights`);
  for (const f of L.stairs) {
    for (let i = 1; i < f.pts.length; i++) for (const t of [0, 0.5, 1]) {
      const x = f.pts[i - 1].x + (f.pts[i].x - f.pts[i - 1].x) * t, z = f.pts[i - 1].z + (f.pts[i].z - f.pts[i - 1].z) * t, p = f.pts[i - 1], q = f.pts[i], l = Math.hypot(q.x - p.x, q.z - p.z);
      for (const r of L.roads) for (let k = 1; k < r.pts.length; k++) { const a = r.pts[k - 1], c = r.pts[k], dx = c.x - a.x, dz = c.z - a.z, u = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))); assert.ok(Math.hypot(x - a.x - dx * u, z - a.z - dz * u) > r.hw + 1, `in the street at ${x.toFixed(1)}, ${z.toFixed(1)}`); }
      for (const o of L.trees) if (!o.fixed) assert.ok(Math.hypot(o.x - x, o.z - z) > f.width / 2 - 0.2, `a tree on the stairs at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      if (t === 0.5 && l > 12 && Math.hypot(x, z) < 380) { const nx = (q.z - p.z) / l, nz = -(q.x - p.x) / l; lean += Math.abs(b(x + nx, z + nz) - b(x - nx, z - nz)) / 2; seen++; }
    }
    const T = stepTreads(f.pts, b); for (let i = 1; i < T.length; i++) if (T[i].d < 1 && T[i - 1].d < 1 && T[i].d > 0.41) { steps++; assert.ok(Math.abs(T[i].y - T[i - 1].y) < TREAD.rise * 2.4, `a step of ${Math.abs(T[i].y - T[i - 1].y).toFixed(2)} m`); }
  }
  assert.ok(steps > 200, `${steps} steps`); assert.ok(seen > 5 && lean / seen < 0.09, `they lean by ${(lean / seen).toFixed(3)}`);
  assert.equal(stairWidth({}), 2.4); assert.equal(stairWidth({ width: '5' }), 5);
});
