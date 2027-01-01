// Spray paint in the parks (src/parkpaint.js): on the walls, the right way round, never on a window, a road or in the air
import test from 'node:test'; import assert from 'node:assert/strict';
import { PAINT, PIECES, paintPark, paintGeometry } from '../src/parkpaint.js';
import { spotRails } from '../src/skated.js';
import { buildSpots, World } from '../src/world.js';
const U = 12, V = 8, sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((m, v, i) => m + v * b[i], 0), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(...a);
const parks = buildSpots().filter((s) => s.bounds).map((s) => { const w = new World([s]), b = s.bounds, h = (x, z, y) => w.height(x, z, false, y), ok = (x, z) => x > b[0] && x < b[1] && z > b[2] && z < b[3]; return { s, b, h, L: paintPark(spotRails(s), h, { ok, boxes: s.features.filter((f) => f.type === 'box' && f.mat === 'concrete') }) }; });

test('as many pieces as the sheet has room for, and every one of them gets used', () => {
  assert.equal(PIECES.length, PAINT.cols * PAINT.rows); const used = new Set(parks.flatMap((p) => p.L.map((q) => q.art))); assert.equal(used.size, PIECES.length); assert.ok(parks.find((p) => p.s.id === 'moon-bowl').L.length >= 4); assert.ok(parks.every((p) => p.L.length <= PAINT.most));
});
test('each lies on its wall, upright, reads from left to right for who stands before it, and keeps its shape', () => {
  for (const { s, b, h, L } of parks) for (const q of L) {
    const P = (v, j) => q.pos[v * (U + 1) + j]; assert.equal(q.pos.length, (U + 1) * (V + 1)); assert.ok(q.pos.flat().every(Number.isFinite));
    for (const [x, y, z] of q.pos) { let d = Infinity; for (const a of [0, 0.05, -0.05]) for (const c of [0, 0.05, -0.05]) { const g = h(x + a, z + c, y + 0.3); d = Math.min(d, Math.abs(g - y)); if ((g - y) * (h(x - a, z - c, y + 0.3) - y) < 0) d = 0; } assert.ok(d < 0.12, `${s.id} ${q.art}: ${d.toFixed(2)} off the wall at ${[x, y, z].map((v) => v.toFixed(2))}`); assert.ok(x > b[0] - 0.1 && x < b[1] + 0.1); }
    const top = P(0, U / 2), low = P(V, U / 2), right = sub(P(V / 2, U / 2 + 1), P(V / 2, U / 2 - 1)), down = sub(P(V / 2 + 1, U / 2), P(V / 2 - 1, U / 2)); assert.ok(top[1] > low[1] + 0.25, 'its top is up');
    const out = cross(down, right), n = out.map((v) => v / len(out)), m = P(V / 2, U / 2); assert.ok(n[1] > -0.02); const e = 0.4, open = (k) => m[1] - h(m[0] + n[0] * e * k, m[2] + n[2] * e * k, m[1] + 0.3); assert.ok(open(1) > open(-1), 'you stand where it is open and it reads from the left');
    const w = len(sub(P(0, U), P(0, 0))), t = Array.from({ length: V }, (_, v) => len(sub(P(v + 1, U / 2), P(v, U / 2)))).reduce((a, c) => a + c, 0); assert.ok(Math.abs(t / q.h - 1) < 0.1, `as high as it should be: ${t} ${q.h}`); assert.ok(w > q.w * 0.75 && w < q.w * 1.02, `and as wide: ${w} ${q.w}`); assert.ok(Math.abs(q.w / q.h - PAINT.W / PAINT.H) < 0.01);
  }
});
test('no two over each other; none on a building; the mesh has all of them facing out', () => {
  for (const { s, L } of parks) { const mid = L.map((q) => q.pos[4 * (U + 1) + 6]); mid.forEach((a, i) => mid.forEach((b, j) => { if (i < j) assert.ok(len(sub(a, b)) > Math.min(L[i].w, L[j].w) * 0.5, `${s.id}: ${i} over ${j}`); })); if (s.id === 'rooftops') assert.ok(L.every((q) => q.pos.every((p) => p[1] < 4.2 || p[1] > 9)), 'none on the walls with windows'); }
  const L = parks[0].L, G = paintGeometry(L); assert.equal(G.pos.length / 3, L.length * (U + 1) * (V + 1)); assert.equal(G.idx.length, L.length * U * V * 6); assert.ok(G.uv.every((v) => v >= 0 && v <= 1));
  const at = (i) => G.pos.slice(i * 3, i * 3 + 3); for (let i = 0; i < 6; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => at(G.idx[i + k])), f = cross(sub(b, a), sub(c, a)), q = L[0].pos, want = cross(sub(q[U + 1], q[0]), sub(q[1], q[0])); assert.ok(dot(f, want) > 0, 'its face out'); }
});
test('the same every time, and nothing where the park ends', () => {
  const s = parks[1].s, w = new World([s]), h = (x, z, y) => w.height(x, z, false, y); assert.deepEqual(paintPark(spotRails(s), h), paintPark(spotRails(s), h)); assert.equal(paintPark(spotRails(s), h, { ok: () => false }).length, 0);
  const flat = () => 0; assert.equal(paintPark([{ kind: 'coping', pts: [[0, 0.3, 0], [12, 0.3, 0]] }], (x, z) => (z > 0 ? 0 : 0.3)).length, 0, 'a low curb has no wall'); assert.equal(paintPark([{ kind: 'rail', pts: [[0, 1, 0], [9, 1, 0]] }], flat).length, 0);
});
