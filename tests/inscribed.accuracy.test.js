// inscribedRect (src/geo.js): the axis-aligned rectangle a park layout is built in. Round 3 (Dec 18 2026) replaced
// the vertex-mean-centred fit, which poked outside concave footprints (an L), with a grid search for the largest
// rectangle. These tests pin: exact answers on hand-worked shapes, containment for every result (checked here
// with an independent test, not the module's own rectInPoly), convex footprints never get a smaller rectangle
// than the old centred fit, and the per-call cost on park-sized outlines.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inscribedRect, centredRect, rectInPoly, pointInPoly, polyArea, convexHull } from '../src/geo.js';

const pts = (a) => a.map(([x, z]) => ({ x, z }));
const close = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg || ''} ${a} vs ${b}`);
const area = (r) => r.w * r.d;
const box = (r) => [r.cx - r.w / 2, r.cz - r.d / 2, r.cx + r.w / 2, r.cz + r.d / 2];

// mulberry32: seeded, so every run checks the same polygons
function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Independent containment check: corners and 40 points along every side are inside, no polygon vertex lies
// strictly inside the rectangle and no polygon edge properly crosses a side.
function properCross(p1, p2, p3, p4) {
  const o = (a, b, c) => Math.sign((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x));
  return o(p1, p2, p3) * o(p1, p2, p4) < 0 && o(p3, p4, p1) * o(p3, p4, p2) < 0;
}
function assertInside(r, poly, label) {
  const [x0, z0, x1, z1] = box(r);
  assert.ok(r.w > 0 && r.d > 0, `${label}: empty rect ${JSON.stringify(r)}`);
  const C = [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];
  for (let k = 0; k < 4; k++) {
    const a = C[k], b = C[(k + 1) % 4];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      assert.ok(pointInPoly(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, poly), `${label}: side point outside ${JSON.stringify(r)}`);
    }
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) assert.ok(!properCross(a, b, poly[j], poly[i]), `${label}: edge crosses a side`);
  }
  for (const q of poly) assert.ok(!(q.x > x0 && q.x < x1 && q.z > z0 && q.z < z1), `${label}: vertex inside the rect`);
}

// a star-shaped polygon (always simple), concave when the radii vary
function blob(rand, V, R, stretch = 1) {
  return Array.from({ length: V }, (_, i) => {
    const a = (i / V) * 2 * Math.PI, r = R * (0.45 + 0.55 * rand());
    return { x: r * Math.cos(a) * stretch, z: r * Math.sin(a) };
  });
}

test('L footprint: the largest rectangle is one 2 × 1 arm, fully inside', () => {
  const L = pts([[0, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2]]);
  const r = inscribedRect(L);
  close(area(r), 2, 1e-4, 'area');
  assert.ok((Math.abs(r.w - 2) < 1e-4 && Math.abs(r.d - 1) < 1e-4) || (Math.abs(r.w - 1) < 1e-4 && Math.abs(r.d - 2) < 1e-4), JSON.stringify(r));
  assertInside(r, L, 'L');
  // the old centred fit is the bug: centred on (1, 1), the notch corner, and 0.08 wide
  const old = centredRect(L);
  assert.deepEqual([old.cx, old.cz], [1, 1]);
  assert.ok(area(old) < 0.01);
});

test('U, T and notched footprints: exact largest rectangles', () => {
  // U: two 1 × 3 legs on a 3 × 1 base → the base (3 × 1) or a leg (1 × 3) both have area 3
  const U = pts([[0, 0], [3, 0], [3, 3], [2, 3], [2, 1], [1, 1], [1, 3], [0, 3]]);
  const u = inscribedRect(U);
  close(area(u), 3, 1e-4, 'U'); assertInside(u, U, 'U');
  // T: a 6 × 1 bar on a 1 × 4 stem → the bar (6 × 1 = 6) beats the stem through the bar (1 × 5 = 5)
  const T = pts([[0, 0], [6, 0], [6, 1], [3.5, 1], [3.5, 5], [2.5, 5], [2.5, 1], [0, 1]]);
  const t = inscribedRect(T);
  close(t.w, 6, 1e-4, 'T w'); close(t.d, 1, 1e-4, 'T d'); close(t.cx, 3, 1e-4); close(t.cz, 0.5, 1e-4); assertInside(t, T, 'T');
  // a 10 × 6 lot with a 2 × 2 bite out of one corner: 8 × 6 beats 10 × 4
  const N = pts([[0, 0], [10, 0], [10, 4], [8, 4], [8, 6], [0, 6]]);
  const n = inscribedRect(N);
  close(n.w, 8, 1e-4, 'notch w'); close(n.d, 6, 1e-4, 'notch d'); close(n.cx, 4, 1e-4); close(n.cz, 3, 1e-4); assertInside(n, N, 'notch');
});

test('rectangles and a closed OSM ring (repeated first point) come back whole', () => {
  const r = inscribedRect(pts([[10, 20], [70, 20], [70, 54], [10, 54], [10, 20]]));
  close(r.cx, 40, 1e-6); close(r.cz, 37, 1e-6); close(r.w, 60, 1e-3); close(r.d, 34, 1e-3);
  assert.ok(r.w <= 60 && r.d <= 34, 'never larger than the footprint');
  // orientation doesn't matter
  const cw = inscribedRect(pts([[0, 0], [0, 8], [12, 8], [12, 0]]));
  close(cw.w, 12, 1e-3); close(cw.d, 8, 1e-3);
});

test('rectInPoly: touching the outline is fine, crossing it is not', () => {
  const L = pts([[0, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2]]);
  assert.equal(rectInPoly(0, 0, 2, 1, L), true);       // the bottom arm exactly
  assert.equal(rectInPoly(0, 0, 1, 2, L), true);       // the left arm exactly
  assert.equal(rectInPoly(0, 0, 1.5, 1.5, L), false);  // covers the notch corner
  assert.equal(rectInPoly(1.2, 1.2, 1.8, 1.8, L), false); // wholly in the notch, outside
  assert.equal(rectInPoly(0.5, 0.5, 0.5, 1, L), false); // zero width
});

test('property: every result lies inside 300 seeded random concave footprints', () => {
  const rand = rng(20261218);
  for (let k = 0; k < 300; k++) {
    const V = 5 + Math.floor(rand() * 40);
    const poly = blob(rand, V, 10 + rand() * 90, 0.5 + rand() * 1.5);
    const r = inscribedRect(poly);
    assertInside(r, poly, `poly ${k} (V=${V})`);
    // and it is a real share of the footprint, not a sliver
    assert.ok(area(r) > polyArea(poly) * 0.08, `poly ${k}: ${area(r).toFixed(1)} of ${polyArea(poly).toFixed(1)}`);
  }
});

test('property: convex footprints get the same or a larger rectangle than the old centred fit', () => {
  const rand = rng(42);
  for (let k = 0; k < 200; k++) {
    const hull = convexHull(blob(rand, 6 + Math.floor(rand() * 30), 10 + rand() * 90, 0.4 + rand() * 2));
    const r = inscribedRect(hull), old = centredRect(hull);
    assertInside(r, hull, `hull ${k}`);
    assert.ok(area(r) >= area(old) * (1 - 1e-5), `hull ${k}: new ${area(r)} < old ${area(old)}`);
  }
});

test('cost: park-sized outlines (up to 400 vertices) stay well under a frame budget per call', () => {
  const rand = rng(7);
  const polys = [];
  for (const V of [8, 40, 120, 400]) for (let i = 0; i < 10; i++) polys.push(blob(rand, V, 20 + rand() * 80, 1.6));
  for (const p of polys.slice(0, 5)) inscribedRect(p); // warm up the JIT
  const t = performance.now();
  for (const p of polys) inscribedRect(p);
  const per = (performance.now() - t) / polys.length;
  // ~1–10 ms on a laptop; generous so a slow CI runner doesn't flake. Called once per level load.
  assert.ok(per < 60, `${per.toFixed(1)} ms per call`);
});
