import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/facade.js';
import * as T from '../src/trim.js';

const rect = (x, z, w, d) => [{ x: x - w / 2, z: z - d / 2 }, { x: x + w / 2, z: z - d / 2 }, { x: x + w / 2, z: z + d / 2 }, { x: x - w / 2, z: z + d / 2 }];
const hung = (id, climate, h = 20) => { const b = { id: id * 104729, h, pts: rect(0, 0, 16, 11), kind: 'apartments' }, look = F.buildingLook(b, climate), plan = F.planWalls(b, look, { ground: 0 }); return { plan, H: T.hangings(plan, look, b, { ground: 0, climate }) }; };

test('Paris has a balcony right across the second floor and the top one, without a gap, and no single ones there', () => {
  let houses = 0; for (let id = 1; id < 200; id++) {
    const { plan, H } = hung(id, 'paris'); if (!H.runs.length) continue; houses++; assert.equal(H.balconies.length, 0);
    const runs = new Map(); for (const q of H.runs) runs.set(q.of, [...(runs.get(q.of) || []), q]);
    for (const [of, all] of runs) {
      const along = all.filter((q) => Math.abs(q.yaw - of.yaw) < 1e-6), ends = all.filter((q) => !along.includes(q)), tx = Math.cos(of.yaw), tz = -Math.sin(of.yaw), at = along.map((q) => (q.x - of.x) * tx + (q.z - of.z) * tz).sort((a, b) => a - b), w = along[0].w;
      for (let i = 1; i < at.length; i++) assert.ok(Math.abs(at[i] - at[i - 1] - w) < 1e-6, 'one piece starts where the last ends'); assert.equal(ends.length, 2, 'closed at both ends');
      const wall = Math.abs(tx) > 0.5 ? 16 : 11; assert.ok(Math.abs(w * along.length - (wall - 2 * T.RUN.short)) < 1e-6, `${w * along.length} m of a ${wall} m wall`);
      // the ends' rails stand at the ends, not out in the air
      for (const e of ends) { const s = (e.x - of.x) * tx + (e.z - of.z) * tz, dir = Math.sin(e.yaw) * tx + Math.cos(e.yaw) * tz; assert.ok(Math.abs(Math.abs(dir) - 1) < 1e-6 && Math.abs(s + dir * T.RUN.deep - Math.sign(dir) * (wall / 2 - T.RUN.short)) < 1e-6, `an end at ${s}`); }
    }
    assert.ok(new Set(H.runs.map((q) => q.y.toFixed(2))).size <= 2, `${plan.floors} floors`);
  }
  assert.ok(houses > 100, `${houses} of 200`); for (let id = 1; id < 80; id++) for (const c of ['city', 'euro', 'med']) assert.equal(hung(id, c).H.runs.length, 0);
});

test('a point in the middle of a straight front does not cut the balcony in two', () => {
  let seen = 0; for (let id = 1; id < 60; id++) {
    const b = { id: id * 104729, h: 20, pts: [{ x: -8, z: -5 }, { x: -1, z: -5 }, { x: 2.5, z: -5 }, { x: 8, z: -5 }, { x: 8, z: 5 }, { x: -8, z: 5 }], kind: 'apartments' }, look = F.buildingLook(b, 'paris'), H = T.hangings(F.planWalls(b, look, { ground: 0 }), look, b, { ground: 0, climate: 'paris' }); if (!H.runs.length) continue; seen++;
    const y = H.runs[0].y, front = H.runs.filter((q) => q.y === y && Math.abs(q.z + 5) < 0.01 && Math.abs(Math.cos(q.yaw) + 1) < 1e-6).sort((p, q) => p.x - q.x); let x = -8 + T.RUN.short;
    for (const q of front) { assert.ok(Math.abs(q.x - q.w / 2 - x) < 1e-6, `a gap at ${x}`); x += q.w; } assert.ok(Math.abs(x - 8 + T.RUN.short) < 1e-6, `it ends at ${x}`); assert.equal(H.runs.filter((q) => q.y === y && q.z < -5.01 && Math.abs(Math.sin(q.yaw)) > 0.9 && q.w === T.RUN.deep && Math.abs(q.z + 5 + T.RUN.deep / 2) < 1e-6).length, 2, 'one end piece at either end');
  }
  assert.ok(seen > 20);
});

test('where there are too many to draw, the far ones are left out whole', () => {
  const list = []; for (let k = 0; k < 10; k++) { const of = { x: 100 - k * 10, z: 0 }; for (let i = 0; i < 7; i++) list.push({ x: of.x + i, z: 0, of }); }
  const near = T.nearest(list, 25); assert.equal(near.length, 21); assert.ok(near.every((q) => q.of.x <= 30)); assert.equal(T.nearest(list, 1000).length, 70);
  assert.deepEqual(T.nearest([{ x: 5, z: 0 }, { x: 1, z: 0 }, { x: 3, z: 0 }], 2).map((q) => q.x), [1, 3]);
});

test('a piece is a meter wide and lighter than the single balcony it stands for', () => {
  const a = T.runShape(), x = a.pos.filter((_, i) => i % 3 === 0), z = a.pos.filter((_, i) => i % 3 === 2);
  assert.ok(Math.abs(Math.min(...x) + 0.5) < 1e-6 && Math.abs(Math.max(...x) - 0.5) < 1e-6); assert.ok(Math.min(...z) >= -1e-6 && Math.max(...z) <= T.RUN.deep); assert.ok(a.idx.length < T.balconyShape().idx.length * 0.6, `${a.idx.length / 3} triangles`);
});
