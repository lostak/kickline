// What years of traffic leave on a street (src/wear.js): where each thing lies, and that it is drawn where it was planned.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCity } from '../src/citystreets.js';
import { WEAR, WS, WH, streetWear, wearGeometry } from '../src/wear.js';
import { pointAlong } from '../src/streetscape.js';

const T = createCity().town, W = streetWear(T.roads, T.junctions);
const spot = (q) => { // the nearest street: how far off its middle, which way, how far along
  let best = null; for (const rd of T.roads) { let run = 0; for (let i = 1; i < rd.pts.length; i++) { const a = rd.pts[i - 1], b = rd.pts[i], L = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / L, dz = (b.z - a.z) / L, s = Math.max(0, Math.min(L, (q.x - a.x) * dx + (q.z - a.z) * dz)), d = Math.hypot(q.x - a.x - dx * s, q.z - a.z - dz * s), k = d - rd.hw; if (!best || k < best.k) best = { k, d, rd, dx, dz, s: run + s, off: (q.z - a.z) * dx - (q.x - a.x) * dz }; run += L; } }
  return best;
};
const corners = (q) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: q.x + q.dx * a * q.l / 2 - q.dz * b * q.w / 2, z: q.z + q.dz * a * q.l / 2 + q.dx * b * q.w / 2 }));

test('Kickline City has every kind of wear, and is the same every time', () => {
  for (const k of Object.keys(WEAR)) if (!k.startsWith('pit')) assert.ok(W.filter((q) => q.t === k).length >= 15, k);
  assert.deepEqual(streetWear(T.roads, T.junctions), W);
  assert.ok(W.length < 1100, `${W.length} pieces`);
});

test('sizes are the real ones: a manhole cover 60 to 85 cm across and round, tire marks a car apart', () => {
  for (const k of ['cover', 'cover2']) { const [l, w] = WEAR[k].size; assert.equal(l, w); assert.ok(l >= 0.6 && l <= 0.85); }
  assert.ok(WEAR.grate.size[0] < 1.1 && WEAR.grate.size[1] < 0.6);
  const track = WEAR.skid.size[1] * (0.83 - 0.17); assert.ok(WEAR.skid.size[1] <= 1.9 && track > 1, `${track}`);
  for (const [k, { at, size }] of Object.entries(WEAR)) { assert.ok(at[0] + at[2] <= WS && at[1] + at[3] <= WH, k); const stretch = at[2] / at[3] / (size[0] / size[1]); assert.ok(stretch > 0.45 && stretch < 1.35, `${k} ${stretch}`); }
  const R = Object.values(WEAR).map((e) => e.at); for (let i = 0; i < R.length; i++) for (let j = 0; j < i; j++) { const [a, b, c, d] = R[i], [e, f, g, h] = R[j]; assert.ok(a >= e + g || e >= a + c || b >= f + h || f >= b + d, 'two share a place on the sheet'); }
});

test('all of it lies on the asphalt, none on a curb or a sidewalk', () => {
  for (const q of W) for (const c of corners(q)) assert.ok(spot(c).k < 0.02, `${q.t} at ${q.x.toFixed(1)}, ${q.z.toFixed(1)}`);
});

test('drains are at the curb, tar squares and covers out in the lanes', () => {
  for (const q of W) { const p = spot(q); if (q.t === 'grate') assert.ok(p.rd.hw - p.d < 0.35, 'at the curb'); if (/cover|patch/.test(q.t)) assert.ok(p.rd.hw - p.d > 0.6, q.t); if (/patch/.test(q.t)) assert.ok(p.d - q.w / 2 > -0.2, 'no patch over the middle line'); }
});

test('no two lie on one another', () => {
  for (let i = 0; i < W.length; i++) for (let j = 0; j < i; j++) { const a = W[i], b = W[j], d = Math.hypot(a.x - b.x, a.z - b.z); assert.ok(d >= Math.max(a.l, a.w) / 2 + Math.max(b.l, b.w) / 2, `${a.t} on ${b.t}`); }
});

test('oil and tire marks before a corner are in the lane that drives up to it, whichever side they drive on', () => {
  for (const left of [false, true]) {
    let n = 0; for (const q of streetWear(T.roads, T.junctions, { left })) {
      if (q.t !== 'skid') continue; const p = spot(q), ends = []; // (a short block can have a corner either way)
      T.junctions.forEach((j) => (j.arms || []).forEach((m) => { if (T.roads[m.ri] !== p.rd) return; const d = (p.s - m.s) * m.dir; if (d > 0 && d < j.hw + 14) ends.push({ d, m, j }); })); if (!ends.length) continue; n++;
      // driving toward the corner is against the arm's direction; the driver's right is (-dz, dx) of the way driven; the marks get darker toward the stop
      assert.ok(ends.some((e) => { const a = pointAlong(p.rd, p.s), way = -e.m.dir, right = (q.x - a.x) * -a.dz * way + (q.z - a.z) * a.dx * way; return (left ? right < 0 : right > 0) && q.dx * a.dx * way + q.dz * a.dz * way > 0.9 && e.d - q.l / 2 > e.j.hw; }), `${q.x.toFixed(1)}, ${q.z.toFixed(1)}, left ${left}`);
    }
    assert.ok(n >= 10, `${n}`);
  }
  // a one-way street into a corner has them, the same street out of it hasn't
  const js = [{ x: 0, z: 0, hw: 4, major: true, arms: [{ ri: 0, dir: -1, s: 200, total: 200, dx: -1, dz: 0 }] }], street = (oneway) => streetWear([{ hw: 4, tags: { highway: 'residential', oneway }, pts: [{ x: -200, z: 0 }, { x: 0, z: 0 }] }], js).filter((q) => q.t === 'oil').length;
  assert.equal(street('yes'), 1); assert.equal(street('-1'), 0); assert.equal(street('no'), 1);
});

test('nothing on paths, bridges or dirt, or outside the drawn world', () => {
  const rd = (tags) => [{ pts: [{ x: 0, z: 0 }, { x: 300, z: 0 }], hw: 4, tags }];
  assert.ok(streetWear(rd({ highway: 'residential' }), []).length > 20);
  for (const t of [{ highway: 'footway' }, { highway: 'track' }, { highway: 'residential', bridge: 'yes' }, { highway: 'residential', tunnel: 'yes' }, { highway: 'residential', surface: 'gravel' }, { highway: 'residential', surface: 'unpaved' }]) assert.equal(streetWear(rd(t), []).length, 0, JSON.stringify(t));
  assert.ok(streetWear(rd({ highway: 'residential' }), [], { ok: (x) => x < 100 }).every((q) => q.x < 100));
  assert.equal(streetWear(rd({ highway: 'residential' }), [], { max: 5 }).length, 5);
});

test('the mesh faces up, keeps to the ground, and shows each its own picture', () => {
  const y = (x, z) => x * 0.05 + z * 0.02, g = wearGeometry(W, y), P = (i) => g.pos.slice(i * 3, i * 3 + 3);
  assert.ok(g.idx.length / 3 < 6000); let area = 0;
  for (let i = 0; i < g.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => P(g.idx[i + k])), up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); assert.ok(up > 0, 'faces up'); area += up / 2; }
  assert.ok(Math.abs(area - W.reduce((s, q) => s + q.l * q.w, 0)) < 0.5);
  for (let i = 0; i < g.pos.length / 3; i++) { const [x, h, z] = P(i); assert.ok(Math.abs(h - y(x, z)) < 1e-9); }
  const [px, py, pw, ph] = WEAR[W[0].t].at; for (let i = 0; i < 4; i++) { const u = g.uv[i * 2] * WS, v = (1 - g.uv[i * 2 + 1]) * WH; assert.ok(u > px && u < px + pw && v > py && v < py + ph); }
});

test('a drain lies at a curb: none in the middle of a wide street, where its two halves touch', () => {
  const pts = [{ x: -100, z: 0 }, { x: 100, z: 0 }], rd = { pts, hw: 5, tags: { highway: 'primary', oneway: 'yes' }, gutter: { left: [], right: [[0, 200]] } };
  const D = streetWear([rd], []).filter((q) => q.t === 'grate'); assert.ok(D.length >= 3); for (const q of D) assert.ok(q.z > 4, `at ${q.z}`);
});
