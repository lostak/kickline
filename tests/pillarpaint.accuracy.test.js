// The painted columns under a bridge (src/pillarpaint.js): only thick ones, close to the park, out of rivers; the paint goes round on the concrete, closes on itself and reads the right way round
import test from 'node:test'; import assert from 'node:assert/strict'; import { readdirSync, readFileSync } from 'node:fs';
import { PILLAR, WRAPS, paintPillars, pillarGeometry, toPark } from '../src/pillarpaint.js';
import { unpackPlace } from '../src/baked.js'; import { makeFrame } from '../src/geo.js'; import { buildStreets } from '../src/streets.js'; import { buildBridges } from '../src/bridges.js';
const PARK = [{ x: -20, z: -10 }, { x: 20, z: -10 }, { x: 20, z: 10 }, { x: -20, z: 10 }], row = (n, z, o = {}) => Array.from({ length: n }, (_, i) => ({ x: -18 + i * 9, z, r: 0.7, top: 8, ...o }));
const real = (id) => { const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))), frame = makeFrame(d.lat, d.lon, 0), local = (e) => (e.geometry || []).map((p) => frame.toLocal(p.lat, p.lon)), st = buildStreets({ around: d.around, frame, base: () => 0, inPark: () => false, radius: 400 }); return { piers: buildBridges({ around: d.around, local, roads: st.roads, radius: 400 }).piers, poly: d.park && d.park.geometry ? local(d.park) : null }; };

test('how far a column is from the park', () => {
  assert.equal(toPark(0, 15, PARK).d, 5); assert.equal(toPark(0, 7, PARK).d, -3); assert.ok(Math.abs(toPark(23, 14, PARK).d - 5) < 1e-9); assert.deepEqual([toPark(30, 2, PARK).x, toPark(30, 2, PARK).z], [20, 2]);
});
test('thick columns by the park, not thin, far, low or wet ones', () => {
  const L = paintPillars(row(5, 12), PARK); assert.ok(L.length >= 3, `${L.length}`); for (const q of L) { assert.equal(q.y, 0); assert.ok(q.h <= PILLAR.high && q.h >= PILLAR.least); }
  assert.equal(paintPillars(row(5, 12, { r: 0.3 }), PARK).length, 0); assert.equal(paintPillars(row(5, 10.1 + PILLAR.near), PARK).length, 0); assert.equal(paintPillars(row(5, 12, { top: 2 }), PARK).length, 0); assert.equal(paintPillars(row(5, 12), PARK, () => 0, { ok: () => false }).length, 0); assert.equal(paintPillars(row(5, 12), null).length, 0);
  for (const q of paintPillars(row(5, 12, { top: 3 }), PARK)) assert.ok(q.y + q.h <= 3 - PILLAR.clear + 1e-9, 'it ends under the deck');
  const many = Array.from({ length: 12 }, (_, i) => row(5, -11 + i * 2)).flat(); assert.equal(paintPillars(many, PARK).length, PILLAR.most); assert.deepEqual(paintPillars(many, PARK), paintPillars([...many].reverse(), PARK));
});
test('its foot is on the lowest ground round it, its front looks at the park', () => {
  const g = (x, z) => x * 0.1, L = paintPillars(row(5, 13), PARK, g); for (const q of L) { assert.ok(q.y <= g(q.x - q.r) && q.y > g(q.x - q.r) - 0.05); assert.ok(Math.cos(q.face) < -0.999); } for (const q of paintPillars(row(5, -5), PARK)) assert.ok(Math.cos(q.face) > 0, 'inside it: to the middle');
});
test('on the concrete all the way round, facing out, read from left to right, closing on itself', () => {
  for (const sides of [8, 14]) { const L = paintPillars(row(5, 12), PARK), G = pillarGeometry(L, sides), at = (a, i, n) => a.slice(i * n, i * n + n); assert.equal(G.pos.length / 3, L.length * (sides + 1) * 2); assert.equal(G.idx.length, L.length * sides * 6); assert.ok([...G.pos, ...G.nor, ...G.uv].every(Number.isFinite)); assert.ok(G.uv.every((v) => v >= 0 && v <= 1));
    L.forEach((q, k) => { const o = k * (sides + 1) * 2; for (let i = 0; i <= sides; i++) for (const v of [0, 1]) { const [x, y, z] = at(G.pos, o + i * 2 + v, 3); assert.ok(Math.abs(Math.hypot(x - q.x, z - q.z) - q.r - PILLAR.lift) < 1e-9); assert.equal(y, q.y + v * q.h); const a = Math.atan2(x - q.x, z - q.z) / ((Math.PI * 2) / sides); assert.ok(Math.abs(a - Math.round(a)) < 1e-6, 'on the corners of the column'); }
      const a = at(G.pos, o, 3), b = at(G.pos, o + sides * 2, 3); assert.ok(Math.hypot(a[0] - b[0], a[2] - b[2]) < 1e-9);
      const mid = at(G.pos, o + sides, 3), dot = (mid[0] - q.x) * Math.sin(q.face) + (mid[2] - q.z) * Math.cos(q.face); assert.ok(dot > q.r * 0.85, 'the middle of the picture looks at the park'); });
    for (let i = 0; i < G.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => at(G.pos, G.idx[i + k], 3)), n = at(G.nor, G.idx[i], 3), u = b.map((v, j) => v - a[j]), w = c.map((v, j) => v - a[j]); assert.ok((u[1] * w[2] - u[2] * w[1]) * n[0] + (u[0] * w[1] - u[1] * w[0]) * n[2] > 0); }
    const [x0, , z0] = at(G.pos, 0, 3), [x1, , z1] = at(G.pos, 2, 3), n = at(G.nor, 0, 3); assert.ok((x1 - x0) * n[2] - (z1 - z0) * n[0] > 0, 'u grows to the right of who looks at it'); assert.ok(G.uv[4] > G.uv[0]); assert.ok(G.uv[3] > G.uv[1], 'its top is up'); }
});
test('eight wraps, and no two the same side by side', () => {
  assert.equal(WRAPS.length, PILLAR.cols * PILLAR.rows); const L = paintPillars(Array.from({ length: 6 }, (_, i) => row(5, -11 + i * 4)).flat(), PARK); for (const a of L) { const close = L.filter((b) => b !== a && Math.hypot(a.x - b.x, a.z - b.z) < 7); assert.ok(close.every((b) => b.art !== a.art)); } assert.ok(new Set(L.map((q) => q.art)).size >= 6);
});
test('the famous ones have them: Burnside, FDR, Marginal Way, SoMa', () => {
  for (const [id, n] of [['burnside', 2], ['fdr', 12], ['marginal', 2], ['soma', 2]]) { const { piers, poly } = real(id), L = paintPillars(piers, poly); assert.ok(L.length >= n, `${id}: ${L.length}`); }
  assert.ok(readdirSync(new URL('../data/places', import.meta.url)).length > 40);
});
