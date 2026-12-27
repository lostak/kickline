// Stepped gables (src/stepgables.js): which houses have one, that the steps cover the end of the roof with nothing missing and no overlap,
// that the roof stops behind them, that every face looks outward, and that the crossing pads have the color of the country.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/facade.js';
import { newTrim, pitchedRoof } from '../src/trim.js';
import { BUILT, PADS } from '../src/region.js';
import { STEP, stepWall, stepsOf, drawBack, stepWalls, stepTrim } from '../src/stepgables.js';

const house = (w, d) => [{ x: 0, z: 0 }, { x: w, z: 0 }, { x: w, z: d }, { x: 0, z: d }], ids = [...Array(300)].map((_, i) => (i + 1) * 104729);
const front = (m, e) => e.nz < -0.5;

test('narrow brick houses in the Netherlands have them, on the street, and no wall a neighbor stands against', () => {
  let n = 0, all = 0; for (const [climate, B] of Object.entries(BUILT)) for (const id of ids) {
    const b = { id, h: 8, pts: house(6, 11), kind: 'house' }, look = F.buildingLook(b, climate), ring = F.wallRing(b.pts), i = stepWall(b, look, ring, climate, { street: front }); if (!B.steps) { assert.equal(i, -1, climate); continue; }
    if (look.mat === F.MAT.brick && look.pitched) all++; if (i < 0) continue; n++; assert.equal(look.mat, F.MAT.brick); assert.ok(look.pitched); const a = ring[i], c = ring[(i + 1) % 4]; assert.ok(a.z === 0 && c.z === 0, 'the wall on the street');
    assert.equal(stepWall(b, look, ring, climate, { street: front, blank: (p, q) => p.z === 0 && q.z === 0 }), -1); assert.equal(stepWall({ ...b, works: {} }, look, ring, climate, { street: front }), -1);
    for (const pts of [house(3, 9), house(14, 20), house(10, 5)]) assert.equal(stepWall(b, look, F.wallRing(pts), climate, { street: front }), -1, 'too narrow, too wide, or not deep enough');
  }
  assert.ok(all > 80 && Math.abs(n / all - BUILT.dutch.steps) < 0.1, `${n} of ${all}`); assert.deepEqual(Object.keys(BUILT).filter((k) => BUILT[k].steps), ['dutch']);
});

test('the steps run from corner to corner without a gap, rise to the middle, are the same on both sides and stand over the roof everywhere', () => {
  for (const l of [4, 5.3, 6, 8.7, 11]) for (const more of [0.9, 1, 1.1]) {
    const rise = Math.min(3.4, Math.max(1.2, l * 0.36)) * more;      // (as trim.js gableRoof has it)
    const L = stepsOf(l, rise); assert.ok(Math.abs(L[0].s0) < 1e-9 && Math.abs(L[L.length - 1].s1 - l) < 1e-9); assert.equal(L.length % 2, 1); const mid = L.length >> 1;
    L.forEach((q, i) => {
      assert.ok(q.s1 > q.s0); if (i) assert.ok(Math.abs(q.s0 - L[i - 1].s1) < 1e-9, 'no gap'); if (i && i <= mid) assert.ok(q.top > L[i - 1].top && q.top - L[i - 1].top < STEP.step + STEP.mid.up + 0.05, 'one step up'); const r = L[L.length - 1 - i]; assert.ok(Math.abs(q.top - r.top) < 1e-9 && Math.abs(q.s0 - (l - r.s1)) < 1e-9);
      for (const s of [q.s0, (q.s0 + q.s1) / 2, q.s1]) assert.ok(q.top >= rise * (1 - Math.abs(s - l / 2) / (l / 2)) + STEP.over - 1e-9, 'over the roof');
    });
  }
});

test('the roof ends behind the wall, the front goes on in its plane from the eaves up, and its back starts under the roof', () => {
  const ring = F.wallRing(house(6, 11)), i = ring.findIndex((p, k) => p.z === 0 && ring[(k + 1) % 4].z === 0), slope = pitchedRoof(ring, 8, 0.32, ring.map((_, k) => k === i)), g = slope.gables.find((v) => Math.hypot(v.a.x - ring[i].x, v.a.z - ring[i].z) < 0.01);
  assert.ok(g, 'the gable is on that wall, however deep the house'); assert.ok(slope.tris.flat().some((p) => p.z < -0.3)); drawBack(slope.tris, g); assert.ok(slope.tris.flat().every((p) => p.z >= 0.019)); assert.ok(slope.tris.flat().some((p) => p.z > 11.3), 'the other end keeps its overhang');
  const Q = stepWalls(g, 5), L = stepsOf(6, g.apex.y - 8), out = Q.filter((q) => q.nz < 0), back = Q.filter((q) => q.nz > 0); assert.equal(out.length, L.length); assert.equal(back.length, L.length);
  for (const q of out) { assert.equal(q.y0, 8); assert.ok(Math.abs(q.a.z) < 1e-9 && Math.abs(q.c.z) < 1e-9); assert.ok(q.flags & F.FLAG.blank); } for (const q of back) { assert.ok(Math.abs(q.a.z - STEP.thick) < 1e-9); assert.ok(q.y0 >= 8 && q.y0 < q.y1); }
  for (const q of Q) { const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z); assert.ok(Math.abs(-(q.c.z - q.a.z) / l - q.nx) < 1e-9 && Math.abs((q.c.x - q.a.x) / l - q.nz) < 1e-9, 'turned the way it looks'); }
  const wide = out.reduce((s, q) => s + Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z), 0); assert.ok(Math.abs(wide - 6) < 1e-9);
  for (const id of ids.slice(0, 20)) {
    const T = newTrim(), did = stepTrim(T, g, [0.4, 0.2, 0.15], id); assert.equal(did.steps, L.length); assert.ok(did.window); assert.ok(T.idx.length / 3 < 260, `${T.idx.length / 3} triangles`);
    for (let k = 0; k < T.idx.length; k += 3) { const [p, q, r] = [0, 1, 2].map((m) => T.pos.slice(T.idx[k + m] * 3, T.idx[k + m] * 3 + 3)), N = T.nor.slice(T.idx[k] * 3, T.idx[k] * 3 + 3), u = q.map((v, m) => v - p[m]), v = r.map((w, m) => w - p[m]); assert.ok((u[1] * v[2] - u[2] * v[1]) * N[0] + (u[2] * v[0] - u[0] * v[2]) * N[1] + (u[0] * v[1] - u[1] * v[0]) * N[2] > 0, `face ${k / 3} looks the way it should`); }
    for (let k = 0; k < T.pos.length; k += 3) assert.ok(T.pos[k + 2] >= -STEP.beam.out - 1e-9 && T.pos[k + 2] <= STEP.thick + 0.06 && T.pos[k + 1] >= 8 && T.pos[k + 1] < g.apex.y + 1);
  }
});

test('the pads before a crossing are yellow where they are, pale on the continent of Europe, buff in Britain', () => {
  for (const k of ['city', 'mixed', 'brick', 'dry', 'bayarea', 'asia', 'tropic', 'africa', 'isles']) assert.ok(!PADS[k], k); for (const k of ['dutch', 'euro', 'paris', 'med', 'luso', 'nordic']) { const [r, g, b] = PADS[k]; assert.ok(Math.max(r, g, b) - Math.min(r, g, b) < 0.08, `${k} is gray or white`); } for (const k of ['oldbrick', 'london']) assert.ok(PADS[k][0] > PADS[k][2] * 1.5, k);
});
