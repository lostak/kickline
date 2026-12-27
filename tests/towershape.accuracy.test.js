// The plans and tops of the tall glass towers (src/towershape.js): inside the box everything else goes by, closed, facing out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SHAPE, SLOPE, shapeOf, shapeRing, crownRing, slopeOn, slopeFaces } from '../src/towershape.js';
import { rimQuads, RIM } from '../src/skyline.js';
import { rooftops } from '../src/citylayout.js';
import { createCity } from '../src/citystreets.js';
import { glassTower } from '../src/facade.js';

const area = (P) => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p.x * q.z - q.x * p.z; }, 0) / 2;
const box = (x, z, sx, sz) => [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([i, k]) => ({ x: x + i * sx / 2, z: z + k * sz / 2 }));
const turns = (P) => P.map((p, i) => { const q = P[(i + 1) % P.length], r = P[(i + 2) % P.length]; return (q.x - p.x) * (r.z - q.z) - (q.z - p.z) * (r.x - q.x); });
const cross = (a, b, c) => { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]); return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

test('each plan stays in its box, runs the same way round, has no dent, and is as much smaller as its corners say', () => {
  const B = box(40, -7, 30, 22), whole = area(B), by = 6;
  for (const [kind, n, less] of [['cut', 8, 4 * by * by / 2], ['prow', 6, 2 * by * by / 2], ['round', 4 * (SHAPE.arc + 1), 4 * by * by * (1 - SHAPE.arc / 2 * Math.sin(Math.PI / 2 / SHAPE.arc))]]) for (const flip of [false, true]) {
    const R = shapeRing(B, { kind, by }, flip); assert.equal(R.length, n); assert.equal(Math.sign(area(R)), Math.sign(whole)); assert.ok(Math.abs(Math.abs(area(R)) - (Math.abs(whole) - less)) < 1e-6, `${kind}: ${area(R)}`);
    for (const p of R) assert.ok(Math.abs(p.x - 40) <= 15 + 1e-9 && Math.abs(p.z + 7) <= 11 + 1e-9); const t = turns(R); assert.ok(t.every((v) => Math.sign(v) === Math.sign(whole)), `${kind}: ${t}`);
    // no wall so short that no window has room in it
    if (kind !== 'round') R.forEach((p, i) => { const q = R[(i + 1) % n]; assert.ok(Math.hypot(q.x - p.x, q.z - p.z) > 4); });
  }
});

test('the app\'s skyline: most of its tall glass towers are no box, and stone ones, low ones and the ones in town are as they were', () => {
  const { blocks } = createCity(), all = blocks.ring, tall = all.filter((b) => b.h >= SHAPE.from && glassTower(b.id, 'tower', b.kind, 'city')), kinds = new Set(tall.map((b) => b.shaped).filter(Boolean)); assert.deepEqual([...kinds].sort(), ['cut', 'prow', 'round']);
  const n = tall.filter((b) => b.shaped).length; assert.ok(n >= tall.length * 0.6 && n < tall.length, `${n} of ${tall.length}`);
  for (const b of all) { if (!b.shaped) { assert.deepEqual(b.pts, box(b.x, b.z, b.sx, b.sz)); continue; } assert.ok(tall.includes(b)); assert.deepEqual(b.pts, shapeRing(box(b.x, b.z, b.sx, b.sz), shapeOf(b), b.id % 2 === 1)); }
  assert.ok(blocks.near.every((b) => !b.shaped && b.pts.length === 4)); assert.equal(shapeOf({ id: 5, h: SHAPE.from - 1, sx: 20, sz: 20 }), null);
});

test('what stands on top has the tower\'s own outline, smaller, and its line of light runs just outside of it', () => {
  const { blocks } = createCity(), R = rooftops(blocks.ring); let n = 0;
  for (const c of R.crowns) {
    const b = c[6], P = crownRing(c); assert.equal(P.length, b.pts.length); const k = c[3] / b.sx; assert.ok(k < 1); P.forEach((p, i) => { assert.ok(Math.abs(p.x - c[0] - (b.pts[i].x - b.x) * k) < 1e-9); assert.ok(Math.abs(p.z - c[2] - (b.pts[i].z - b.z) * k) < 1e-9); });
    if (!b.shaped) continue; n++; const Q = rimQuads(c, [1, 1, 1], P); assert.equal(Q.length, P.length); Q.forEach(({ p }, i) => { const far = Math.hypot(p[0][0] - P[i].x, p[0][2] - P[i].z); assert.ok(far > 0.05 && far < RIM.out * 1.6); assert.ok(Math.hypot(p[0][0] - c[0], p[0][2] - c[2]) > Math.hypot(P[i].x - c[0], P[i].z - c[2])); });
  }
  assert.ok(n > 5, `${n}`);
});

test('a sloping top: closed from the roof up, every face looking out, its high edge at the height told, and the aircraft light over it', () => {
  const { blocks } = createCity(), R = rooftops(blocks.ring); assert.ok(R.slopes.length >= 1, `${R.slopes.length}`);
  const made = [...R.slopes]; for (let id = 1; id < 60; id++) { const b = { id, x: 0, z: 0, sx: 30, sz: 24, h: 90 }, s = slopeOn([0, 95, 0, 18, 10, 15, b], b); if (s) made.push(s); } assert.ok(Math.abs((made.length - R.slopes.length) / 59 - SLOPE.share) < 0.2);
  for (const s of made) {
    const F = slopeFaces(s), cx = s.ring.reduce((a, p) => a + p.x, 0) / s.ring.length, cz = s.ring.reduce((a, p) => a + p.z, 0) / s.ring.length, mid = [cx, s.y + s.h * 0.3, cz]; let top = 0; const seen = new Map();
    for (const { p, n } of F) {
      assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-9); const c = cross(p[0], p[1], p[2]); assert.ok(dot(c, n) > 0, 'the corners go round the way the face looks'); assert.ok(p.every((q) => Math.abs(dot(q.map((v, i) => v - p[0][i]), n)) < 1e-6), 'flat'); assert.ok(dot(p[0].map((v, i) => v - mid[i]), n) > 0, 'out');
      for (const q of p) top = Math.max(top, q[1]); p.forEach((a, i) => { const b = p[(i + 1) % p.length], k = [a, b].map((q) => q.map((v) => v.toFixed(3)).join()).sort().join('|'); seen.set(k, (seen.get(k) || 0) + 1); });
    }
    assert.ok(Math.abs(top - s.y - s.h) < 1e-6); for (const [k, m] of seen) if (m === 1) assert.ok(k.split('|').every((q) => Math.abs(+q.split(',')[1] - s.y) < 2e-3), `open at ${k}`);      // (only its foot, on the roof)
  }
  for (const s of R.slopes) { const t = R.tips.find((q) => Math.hypot(q.b.x - s.ring[0].x, q.b.z - s.ring[0].z) < 25); assert.ok(Math.abs(t.y - s.y - s.h) < 1e-6); }
});
