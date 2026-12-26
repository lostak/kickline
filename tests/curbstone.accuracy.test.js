// Curb stones, slabs and gutters (src/curbstone.js): drawn exactly where there is a curb. The road knows on which side
// and from where to where it has one, every sidewalk slab knows which of its edges is the street's, and the joints run on
// from one slab to the next.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CURBSTONE, CURB_GLSL } from '../src/curbstone.js';
import { inCurb, SIDEWALK_W } from '../src/streets.js';
import { followLand } from '../src/paving.js';
import { createCity } from '../src/citystreets.js';

const { town: T } = createCity(), slabs = T.streets.filter((q) => q.curb && q.kind !== 'flare');      // (flares lie on a ramp and share its curb)
const near = (r, p) => { let best = null, along = 0; for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / l, dz = (b.z - a.z) / l, t = Math.min(l, Math.max(0, (p.x - a.x) * dx + (p.z - a.z) * dz)), lat = (p.x - a.x) * -dz + (p.z - a.z) * dx, d = Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t); if (!best || d < best.d) best = { d, s: along + t, lat }; along += l; } return best; };

test('how far inside a stretch of curb: 0 at its ends, below 0 between two of them', () => {
  const g = [[10, 20], [30, 34]]; assert.equal(inCurb(g, 10), 0); assert.equal(inCurb(g, 15), 5); assert.equal(inCurb(g, 25), -5); assert.equal(inCurb(g, 28), -2); assert.equal(inCurb(g, 33), 1); assert.ok(inCurb([], 3) < -50 && inCurb(undefined, 3) < -50);
});

test('every slab knows its street edge: u is 0 there and its width at the back', () => {
  assert.ok(slabs.length > 200, `${slabs.length}`); assert.ok(T.streets.every((q) => !!q.curb === ['sidewalk', 'curb', 'ramp', 'driveway', 'flare', 'slope'].includes(q.kind))); for (const f of T.streets.filter((q) => q.kind === 'flare')) assert.ok(slabs.some((q) => q.curb === f.curb));
  for (const q of slabs) for (const piece of followLand(q, (x) => 0.1 * Math.sin(x * 0.4))) {
    const c = piece.curb, u = piece.pts.map((p) => (p.x - c.x) * c.nx + (p.z - c.z) * c.nz), w = q.kind === 'curb' ? 0.3 : SIDEWALK_W; assert.ok(Math.abs(Math.hypot(c.nx, c.nz) - 1) < 1e-9 && Math.abs(c.nx * c.dx + c.nz * c.dz) < 1e-9);
    assert.equal(u.filter((v) => Math.abs(v) < 1e-6).length, 2, `${u}`); assert.equal(u.filter((v) => Math.abs(v - w) < 1e-6).length, 2, `${u}`);
  }
});

test('the road has a gutter wherever a slab stands beside it, on that side, as far as it goes, and nowhere else', () => {
  let checked = 0; for (const q of slabs) {
    const c = q.curb, mid = q.pts.reduce((m, p) => ({ x: m.x + p.x / 4, z: m.z + p.z / 4 }), { x: 0, z: 0 }), s = (mid.x - c.x) * c.dx + (mid.z - c.z) * c.dz, foot = { x: c.x + c.dx * s, z: c.z + c.dz * s };
    const hits = T.roads.map((r) => [r, near(r, foot)]).filter(([r, h]) => Math.abs(h.d - r.hw) < 0.02).filter(([r, h]) => inCurb(h.lat < 0 ? r.gutter.left : r.gutter.right, h.s) > 0 && Math.abs(h.s - (c.s + s)) < 0.02); assert.ok(hits.length >= 1, `${q.kind} at ${foot.x.toFixed(1)}, ${foot.z.toFixed(1)}`); checked++;
  }
  assert.equal(checked, slabs.length);
  const long = slabs.reduce((n, q) => { const c = q.curb, v = q.pts.map((p) => (p.x - c.x) * c.dx + (p.z - c.z) * c.dz); return n + Math.max(...v) - Math.min(...v); }, 0), gut = T.roads.reduce((n, r) => n + [...r.gutter.left, ...r.gutter.right].reduce((m, [a, b]) => m + b - a, 0), 0); assert.ok(Math.abs(long - gut) < 1, `${long} m of slabs, ${gut} m of gutter`);
});

test('no gutter runs on across another street', () => {
  for (const r of T.roads) for (const [side, k] of [['left', -1], ['right', 1]]) { let along = 0; for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b.x - a.x, b.z - a.z); for (let t = 0.5; t < l; t += 1) if (inCurb(r.gutter[side], along + t) > 0.1) { const p = { x: a.x + (b.x - a.x) * t / l - (b.z - a.z) / l * k * r.hw, z: a.z + (b.z - a.z) * t / l + (b.x - a.x) / l * k * r.hw }; for (const o of T.roads) if (o !== r) assert.ok(near(o, p).d > o.hw, 'in the middle of a crossing'); } along += l; } }
});

test('the numbers in the shader are these, and joints meet: gutter and stone every 3 m, slabs every 1.5', () => {
  assert.equal(CURBSTONE.stoneLong % CURBSTONE.slab, 0); for (const k of ['stone', 'slab', 'stoneLong', 'gutter']) assert.ok(CURB_GLSL.includes(CURBSTONE[k].toFixed(4)), k); assert.ok(!/undefined|NaN/.test(CURB_GLSL));
});
