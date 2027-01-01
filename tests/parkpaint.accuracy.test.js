// Spray paint in the parks (src/parkpaint.js): on the walls, the right way round, never on a window, a road or in the air
import test from 'node:test'; import assert from 'node:assert/strict';
import { PAINT, PIECES, paintPark, paintGeometry, wallsOf } from '../src/parkpaint.js';
import { spotRails } from '../src/skated.js';
import { buildSpots, World } from '../src/world.js';
const U = 12, V = 8, sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((m, v, i) => m + v * b[i], 0), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(...a);
const parks = buildSpots().filter((s) => s.bounds).map((s) => { const w = new World([s]), b = s.bounds, h = (x, z, y) => w.height(x, z, false, y), ok = (x, z) => x > b[0] && x < b[1] && z > b[2] && z < b[3]; return { s, b, h, L: paintPark(spotRails(s), h, { ok, boxes: s.features.filter((f) => f.type === 'box' && f.mat === 'concrete') }) }; });

test('as many pieces as the sheet has room for, and every one of them gets used', () => {
  assert.equal(PIECES.length, PAINT.cols * PAINT.rows); const used = new Set([...parks, real('suvilahti'), real('venice')].flatMap((p) => p.L.map((q) => q.art))); assert.equal(used.size, PIECES.length); assert.ok(parks.find((p) => p.s.id === 'moon-bowl').L.length >= 4); assert.ok(parks.every((p) => p.L.length <= PAINT.most));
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
// the real parks (traced.js): the backs of their quarter pipes and the faces of their walls
import { PLACES } from '../src/tracings.js'; import { buildTraced } from '../src/traced.js'; import { polyFeature, rim } from '../src/world.js';
const real = (id, tags) => { const T = PLACES.find((p) => p.id === id), t = buildTraced(T), b = t.bounds, w = new World([{ id, features: t.features, rails: t.rails, bounds: b }]), h = (x, z, y) => w.height(x, z, false, y); return { T, t, h, L: paintPark(t.rails, h, { walls: wallsOf(t.features), tags: tags ?? T.tags }) }; };
test('the faces of a park\'s walls: the deck\'s edge behind a quarter pipe, every side of a block, each with the open air on the left going along it', () => {
  const r = rim([{ x: 0, z: 0 }, { x: 8, z: 0 }], { H: 1.5, R: 2, deck: 1.2 }), [b] = wallsOf([r]); assert.deepEqual([b.h, b.pts.length], [1.5, 2]); assert.ok(b.pts.every((p) => Math.abs(p.z + 1.2) < 1e-9), 'behind the deck'); assert.deepEqual(wallsOf([rim([{ x: 0, z: 0 }, { x: 8, z: 0 }], { H: 1.5, R: 2, deck: 0 })]), []);
  for (const P of [[[0, 0], [4, 0], [4, 3], [0, 3]], [[0, 3], [4, 3], [4, 0], [0, 0]]]) { const W = wallsOf([polyFeature(P.map(([x, z]) => ({ x, z })), 1.2, 'ledge')]); assert.equal(W.length, 4); for (const { pts: [a, c] } of W) { const l = Math.hypot(c.x - a.x, c.z - a.z), o = { x: (a.x + c.x) / 2 + (c.z - a.z) / l * 0.5, z: (a.z + c.z) / 2 - (c.x - a.x) / l * 0.5 }; assert.ok(o.x < 0 || o.x > 4 || o.z < 0 || o.z > 3, 'outside'); } }
  assert.deepEqual(wallsOf([polyFeature([{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 3 }], 0.5, 'ledge')]), [], 'a low ledge has no wall');
});
test('painted backs lie on their wall, read from the left for who stands before them, touch neither the ground nor the top, and none is over another', () => {
  let n = 0; for (const id of ['suvilahti', 'taghazout', '7hills', 'lincoln', 'louisville', 'venice']) {
    const { h, t, L } = real(id, id === 'suvilahti' ? 'full' : ''), inner = paintPark(t.rails, h, {}).length, backs = L.slice(id === 'suvilahti' ? paintPark(t.rails, h, { tags: 'full' }).length : inner); n += backs.length; assert.ok(backs.length, `${id}: nothing on its walls`);
    for (const q of backs) for (const v of [0, V]) for (const j of [0, U / 2, U]) {
      const [x, y, z] = q.pos[v * (U + 1) + j], m = q.pos[v * (U + 1) + (j || 1)], a = q.pos[v * (U + 1) + (j ? j - 1 : 0)], l = Math.hypot(m[0] - a[0], m[2] - a[2]), nx = -(m[2] - a[2]) / l, nz = (m[0] - a[0]) / l;
      const before = h(x + nx * 0.25, z + nz * 0.25, 0.4), behind = h(x - nx * 0.25, z - nz * 0.25, 9); assert.ok(before < y - 0.03, `${id}: you stand before it, lower than it (${before.toFixed(2)}, ${y.toFixed(2)})`); assert.ok(behind > y + 0.02, `${id}: the wall goes on over it (${behind.toFixed(2)}, ${y.toFixed(2)})`);
    }
    const mid = backs.map((q) => q.pos[4 * (U + 1) + 6]); const way = backs.map((q) => sub(q.pos[4 * (U + 1) + 7], q.pos[4 * (U + 1) + 5])); mid.forEach((a, i) => mid.forEach((b, j) => { if (i < j && dot(way[i], way[j]) > 0) assert.ok(len(sub(a, b)) > Math.min(backs[i].w, backs[j].w) * 0.5, `${id}: ${i} over ${j}`); }));      // (the two faces of one wall read opposite ways) for (const q of backs) assert.ok(Math.abs(q.w / q.h - PAINT.W / PAINT.H) < 0.01);
  } assert.ok(n >= 30, `${n}`);
});
test('a DIY park has far more of it, a park that is kept clean has none', () => { const full = real('suvilahti').L.length; assert.ok(full > real('suvilahti', '').L.length * 1.8, `${full}`); for (const id of ['vanshb', 'pier62', 'jamail', 'komazawa']) assert.equal(real(id).L.length, 0, id); assert.ok(real('venice').L.length > 0); });
