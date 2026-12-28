// The little iron balconies and the canvas sun blinds of Spain (src/toldos.js, trim.js hangings): at real windows, as wide as they are, one color
// to a building, never over the sidewalk at street level, and only where they belong.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/facade.js';
import * as T from '../src/trim.js';
import { BUILT, climateOf } from '../src/region.js';
import { CANVAS, IRON, TOLDO } from '../src/toldos.js';

const box = (w, d) => [{ x: 0, z: 0 }, { x: w, z: 0 }, { x: w, z: d }, { x: 0, z: d }];
const many = (climate, n = 400, kind = 'apartments', h = 18) => Array.from({ length: n }, (_, i) => { const b = { id: 7001 + i * 37, h, kind, pts: box(16 + (i % 5) * 2, 12) }, look = F.buildingLook(b, climate), plan = F.planWalls(b, look, { ground: 2 }); return { b, look, plan, H: T.hangings(plan, look, b, { ground: 2, climate }) }; });

test('Spain has them, by about the shares of its row, and nobody else', () => {
  assert.equal(climateOf(40.4, -3.7), 'iberia'); const L = many('iberia'), mid = L.filter((q) => q.look.style === 'mid'); assert.ok(mid.length > 300);
  const irons = mid.filter((q) => q.H.irons.length).length / mid.length, blinds = mid.filter((q) => q.H.toldos.length).length / mid.length;
  assert.ok(irons > 0.3 && irons <= BUILT.iberia.irons + 0.05, `${irons}`); assert.ok(blinds > 0.12 && blinds <= BUILT.iberia.toldos + 0.05, `${blinds}`);
  for (const c of Object.keys(BUILT)) if (c !== 'iberia') assert.ok(many(c, 60).every((q) => !q.H.irons.length && !q.H.toldos.length), c);
  assert.ok(many('iberia', 80, 'house', 6).every((q) => !q.H.toldos.length), 'no blinds on small houses');
});

test('each stands at a window of its wall, as wide as it, clear of the next one and of the street', () => {
  let n = 0;
  for (const { b, look, plan, H } of many('iberia', 200)) {
    if (H.irons.length) { assert.equal(H.balconies.length + H.runs.length, 0, 'one kind of balcony at a time'); assert.equal(H.ac.length, 0, 'no box where the balcony is'); }
    for (const list of [H.irons, H.toldos]) for (const p of list) {
      n++; const q = plan.quads.find((w) => Math.abs(Math.atan2(w.nx, w.nz) - p.yaw) < 1e-9 && Math.abs((p.x - w.a.x) * w.nx + (p.z - w.a.z) * w.nz) < 1e-6 && (p.x - w.a.x) * (p.x - w.c.x) + (p.z - w.a.z) * (p.z - w.c.z) <= 0); assert.ok(q, 'on a wall');
      const o = F.opening(q.row, q.bay, plan.floor), s = Math.hypot(p.x - q.a.x, p.z - q.a.z) / q.bay + q.u0; assert.ok(Math.abs(s - Math.floor(s) - 0.5) < 1e-6, 'at the middle of a window'); assert.ok(p.w >= o.hw * 2 - 1e-9 && p.w < Math.max(q.bay, o.hw * 2 + 0.4), `${p.w} m for ${o.hw * 2}`);
      const up = (p.y - 2 - plan.base) / plan.floor, f = Math.floor(up + 1e-9), at = (up - f) * plan.floor, mid = plan.floor / 2;
      if (list === H.irons) assert.ok(at < mid - o.hh && at > mid - o.hh - 0.2, 'its floor just under the window'); else assert.ok(at > mid + o.hh && at < mid + o.hh + 0.3, 'it leaves the wall just over the window');
      assert.ok(p.y - 2 > (list === H.irons ? 2.2 : 4), `${p.y - 2} m over the street`);
    }
    const c = new Set(H.toldos.map((p) => p.canvas)); assert.ok(c.size <= 1, 'one color to a building'); for (const k of c) assert.ok(CANVAS[k]); assert.ok(look);
  }
  assert.ok(n > 2000, `${n}`); assert.deepEqual(many('iberia', 20).map((q) => q.H), many('iberia', 20).map((q) => q.H), 'the same for everybody');
});

test('green is the most common canvas, and some windows have theirs rolled up', () => {
  const L = many('iberia', 900).filter((q) => q.H.toldos.length), green = L.filter((q) => q.H.toldos[0].canvas === 0).length / L.length; assert.ok(Math.abs(green - CANVAS[0][1]) < 0.1, `${green}`);
  let out = 0, all = 0; for (const { b, look, plan, H } of L) { const u = T.hangings(plan, { ...look }, b, { ground: 2, climate: 'iberia' }); assert.equal(u.toldos.length, H.toldos.length); out += H.toldos.length; for (const q of plan.quads) if (!(q.flags & F.FLAG.blank)) all += Math.max(0, Math.round((q.u1 - q.u0))) * (plan.floors - 1); }
  assert.ok(out / all > 0.3 && out / all < TOLDO.out + 0.12, `${out / all}`);
});

test('the shapes: one meter wide, faces out, as deep as told; nothing nearer than head height hangs down', () => {
  for (const [what, S, deep] of [['balcony', T.ironShape(), IRON.deep], ...CANVAS.map((_, i) => ['blind ' + i, T.toldoShape(i), TOLDO.deep])]) {
    const X = S.pos.filter((_, i) => i % 3 === 0), Z = S.pos.filter((_, i) => i % 3 === 2); assert.ok(Math.min(...X) >= -0.51 && Math.max(...X) <= 0.51, what); assert.ok(Math.min(...Z) >= -0.01 && Math.abs(Math.max(...Z) - deep) < 0.03, `${what}: ${Math.max(...Z)}`);
    for (let i = 0; i < S.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => S.pos.slice(S.idx[i + k] * 3, S.idx[i + k] * 3 + 3)), n = S.nor.slice(S.idx[i] * 3, S.idx[i] * 3 + 3), u = b.map((v, k) => v - a[k]), v = c.map((w, k) => w - a[k]); assert.ok((u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] > 0, `${what}: face ${i / 3}`); }
    assert.ok(S.idx.length / 3 < 100, `${what}: ${S.idx.length / 3} triangles`);
  }
});

test('a wall has all of them or none where there are too many', () => {
  const L = many('iberia', 60).flatMap((q, i) => q.H.irons.map((p) => p)), some = T.nearest(L, 100), walls = new Set(some.map((p) => p.of)); assert.ok(some.length > 40 && some.length <= 100);
  for (const w of walls) assert.equal(some.filter((p) => p.of === w).length, L.filter((p) => p.of === w).length);
});
