// The rows of trees along Kickline City's streets (src/avenue.js): at the curb, clear of all that stands there, never in
// the way of the story, and nothing else in the city moves for them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { AVENUE, avenueTrees } from '../src/avenue.js';
import { createCity } from '../src/citystreets.js';
import { treePits } from '../src/treepits.js';

const { town: T, world } = createCity(), rows = T.trees.filter((t) => t.street), near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('hundreds of them, on many streets but not on all, the same every time, each in its square of soil', () => {
  assert.ok(rows.length > 200 && rows.length < 320, `${rows.length}`); assert.deepEqual(createCity().town.trees, T.trees);
  const paved = T.streets.map((s) => (s.curb && s.curb.lawn ? { ...s, curb: { ...s.curb, lawn: false } } : s)); assert.equal(treePits(rows, paved).length, rows.length, 'every one stands in a sidewalk'); assert.ok(treePits(rows, T.streets).length < rows.length - 30, 'some of them in its strip of grass');
  const walks = T.streets.filter((s) => s.kind === 'sidewalk' && s.curb), bare = walks.filter((s) => !rows.some((t) => { const x = t.x - s.curb.x, z = t.z - s.curb.z, off = x * s.curb.nx + z * s.curb.nz, a = x * s.curb.dx + z * s.curb.dz; return off > 0 && off < 2.2 && a > -1 && a < 60; })); assert.ok(bare.length > walks.length * 0.1 && bare.length < walks.length * 0.6, `${bare.length} of ${walks.length} without`);
});
test('clear of lamps, signals, signs, hydrants, bins and what the shops put out, and apart from each other', () => {
  const stood = [...T.lamps, ...T.traffic.signals, ...T.traffic.signs, ...T.furniture.hydrants, ...T.furniture.bins, ...T.dressing];
  for (const t of rows) { for (const q of stood) assert.ok(near(t, q) > 0.8, `a tree at ${t.x.toFixed(1)}, ${t.z.toFixed(1)} on something`); for (const o of T.trees) if (o !== t) assert.ok(near(t, o) > 3, 'two in one place'); }
  for (const t of rows) for (const b of T.buildings) assert.ok(Math.abs(t.x - b.x) > b.sx / 2 + t.r * 0.8 || Math.abs(t.z - b.z) > b.sz / 2 + t.r * 0.8, 'in a wall');
});
test('no tree in the way of the story: not before a camera, not where somebody stands, talks, puts something or rides', async () => {
  const shots = [], spots = [], seen = new Set(), num = (o) => Array.isArray(o) && o.every((v) => typeof v === 'number');
  const read = (o, path) => {
    if (!o || typeof o !== 'object' || seen.has(o)) return; seen.add(o);
    if (num(o) && o.length > 1 && o.length < 5) { if (!/\.(a|b|la|lb)$/.test(path)) spots.push({ x: o[0], z: o.length === 2 ? o[1] : o[2], m: /^CAST/.test(path) ? 3 : 1.2, path }); return; }
    if (num(o.a) && num(o.la)) for (const [p, q] of [[o.a, o.la], [o.b || o.a, o.lb || o.la]]) if (p[1] > -2 && [p, q].every((v) => Math.abs(v[0]) < 260 && Math.abs(v[2]) < 260)) shots.push([p, q]);      // (below the city's ground or past its edge: another town's)
    if (typeof o.x === 'number' && typeof o.z === 'number') spots.push({ x: o.x, z: o.z, m: 1.2, path });
    for (const k in o) read(o[k], Array.isArray(o) ? path : `${path}.${k}`);
  };
  for (const f of readdirSync(new URL('../src/story/', import.meta.url)).filter((n) => /^(chapter|chalk|been|towns)/.test(n))) { const M = await import(`../src/story/${f}`); for (const k in M) read(M[k], k); }
  assert.ok(shots.length > 100 && spots.length > 300, `${shots.length} ${spots.length}`);
  for (const t of rows) {
    for (const s of spots) assert.ok(near(t, s) > s.m, `${s.path}: a tree at ${t.x.toFixed(1)}, ${t.z.toFixed(1)}`);
    for (const [p, q] of shots) { const dx = q[0] - p[0], dz = q[2] - p[2], u = Math.max(0, Math.min(1, ((t.x - p[0]) * dx + (t.z - p[2]) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(t.x - p[0] - dx * u, t.z - p[2] - dz * u), y = p[1] + (q[1] - p[1]) * u; assert.ok(y > 7 || d > (y > 2 ? t.r + 0.3 : 0.6), `a shot from ${p}: a tree at ${t.x.toFixed(1)}, ${t.z.toFixed(1)}`); }
  }
});
test('nobody rides into one: the ground and all that is solid stay as they were', () => {
  for (const t of rows.slice(0, 60)) assert.ok(Math.abs(world.height(t.x, t.z) - world.height(t.x + 0.3, t.z + 0.3)) < 0.2);
  const one = { kind: 'sidewalk', pts: [{ x: 0, z: 0 }, { x: 60, z: 0 }, { x: 60, z: 2.2 }, { x: 0, z: 2.2 }], curb: { x: 0, z: 0, dx: 1, dz: 0, nx: 0, nz: 1 } }, all = avenueTrees({ solids: [one], keep: [] });
  if (all.length) { for (const t of all) assert.ok(Math.abs(t.z - AVENUE.off) < 1e-9 && t.x > AVENUE.ends && t.x < 60 - AVENUE.ends); assert.equal(avenueTrees({ solids: [one], keep: [], taken: [{ x: all[0].x, z: 0.7, r: 0.2 }] }).length, all.length - 1); }
  assert.equal(avenueTrees({ solids: [one], keep: [], ok: () => false }).length, 0);
});
