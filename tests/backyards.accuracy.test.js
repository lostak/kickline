// Back yards (backyards.js): fenced on bare ground behind houses, never across anything, always with a way in, as solid as drawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { backYards, BACK, FENCED } from '../src/backyards.js';
import { KIT, CLEAR, corners, streetNear } from '../src/dressing.js';
import { dressTiles } from '../src/dressview.js';
import { YARDS } from '../src/gardens.js';
import { LANE } from '../src/people.js';
import { buildNew, townPlan, SHARED } from '../src/newtown.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';

const real = (id) => { const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))), L = assembleLevel({ id: 'way/1', name: id, lat: d.lat, lon: d.lon, ring: d.park ? ringOf(d.park) : [], parkTags: d.park ? d.park.tags : {}, around: d.around, terrain: null, lidar: null, radius: d.radius }); return { ...L, dressing: L.dress([], []) }; };
const TOWNS = [12, 26, 44].map((n) => [n, buildNew(n)({}), townPlan(n)]), ALL = [...TOWNS, ...['deanlane', 'stoner', 'ballard'].map((id) => [id, real(id), null])];
const inRing = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a.z > p.z) !== (b.z > p.z) && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) c = !c; } return c; };
const rim = (q) => { const C = corners(q); return C.flatMap((a, i) => { const b = C[(i + 1) % 4]; return [0, 0.25, 0.5, 0.75].map((k) => ({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k })); }); };
const cross = (P, Q) => { const axes = [P, Q].flatMap((R) => [0, 1].map((i) => ({ x: R[i + 1].x - R[i].x, z: R[i + 1].z - R[i].z }))); return axes.every((a) => { const s = [P, Q].map((R) => R.map((p) => p.x * a.x + p.z * a.z)); return Math.min(...s[0]) < Math.max(...s[1]) - 1e-6 && Math.min(...s[1]) < Math.max(...s[0]) - 1e-6; }); };
const YARD = new Set(['fence', 'shed', 'wash']), of = (L) => L.dressing.filter((q) => YARD.has(q.t) && !q.back);      // (back: what stands on a green, towngreens.js)

test('towns have them, with sheds and washing, and every kind of place says how many', () => {
  for (const k of Object.keys(YARDS)) assert.ok(FENCED[k] > 0 && FENCED[k] <= 1, k);
  for (const [n, L] of TOWNS) { const c = {}; for (const q of of(L)) c[q.t] = (c[q.t] || 0) + 1; assert.ok(c.fence > 60 && c.fence < 420 && c.wash > 3 && c.shed > 1, `${n} ${JSON.stringify(c)}`); }
});
test('never in a street, on the walk, in a house, across a path, a plaza, a ramp or another thing', () => {
  for (const [n, L, P] of ALL) {
    const near = streetNear(L.roads), Y = of(L), rest = L.dressing.filter((q) => !Y.includes(q));
    for (const q of Y) for (const p of rim(q)) {
      const e = near(p.x, p.z); assert.ok(!e || e.d - e.r.hw > LANE + CLEAR, `${n}: ${q.t} ${e && (e.d - e.r.hw)} m from the curb`);
      for (const b of L.buildings) if (!(b.h0 > 0) && Math.abs(b.pts[0].x - p.x) < 60 && Math.abs(b.pts[0].z - p.z) < 60) assert.ok(!inRing(p, b.pts), `${n}: ${q.t} in a house`);
      if (P) {
        for (const s of P.squares) assert.ok(Math.max(Math.abs(p.x - s.x), Math.abs(p.z - s.z)) > SHARED[s.kind] - 0.2, `${n}: ${q.t} on a ${s.kind}`);
        assert.ok(P.toDitch(p.x, p.z) > 0, 'in a ditch');
        for (const w of P.paths) for (let i = 1; i < w.pts.length; i++) { const a = w.pts[i - 1], b = w.pts[i], l = Math.hypot(b.x - a.x, b.z - a.z), t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / l / l)); assert.ok(Math.hypot(p.x - a.x - (b.x - a.x) * t, p.z - a.z - (b.z - a.z) * t) > w.hw, `${n}: across a path`); }
        for (const f of [...P.boxes, ...P.ramps]) if (f.x0 !== undefined) assert.ok(p.x < f.x0 || p.x > f.x1 || p.z < f.z0 || p.z > f.z1, `${n}: on a ramp`);
      }
    }
    for (const q of Y) for (const o of rest) if (Math.hypot(q.x - o.x, q.z - o.z) < 8) assert.ok(!cross(corners(q), corners(o)) , `${n}: ${q.t} through ${o.t}`);
    for (const q of Y) if (q.t !== 'fence') for (const o of Y) if (o !== q && Math.hypot(q.x - o.x, q.z - o.z) < 8) assert.ok(!cross(corners(q), corners(o)), `${n}: ${q.t} through ${o.t}`);
    for (const t of L.trees) for (const q of Y) if (Math.hypot(q.x - t.x, q.z - t.z) < 4) assert.ok(!inRing(t, corners(q)), `${n}: a tree in the ${q.t}`);
  }
});
test('nobody is shut in: from every washing line and shed you can walk out to a street', () => {
  for (const [n, L] of TOWNS) {
    const S = 0.35, solid = new Set(), key = (i, j) => i * 100000 + j, near = streetNear(L.roads);
    for (const q of L.dressing) if (!KIT[q.t].flat) { const w = (q.w || KIT[q.t].w) / 2 + 0.3, d = (q.d || KIT[q.t].d) / 2 + 0.3, c = Math.cos(q.yaw), s = Math.sin(q.yaw), R = Math.hypot(w, d); for (let i = Math.floor((q.x - R) / S); i <= (q.x + R) / S; i++) for (let j = Math.floor((q.z - R) / S); j <= (q.z + R) / S; j++) { const x = i * S - q.x, z = j * S - q.z; if (Math.abs(x * c - z * s) < w && Math.abs(x * s + z * c) < d) solid.add(key(i, j)); } }
    for (const b of L.buildings) { const X = b.pts.map((p) => p.x), Z = b.pts.map((p) => p.z); for (let i = Math.floor(Math.min(...X) / S); i <= Math.max(...X) / S; i++) for (let j = Math.floor(Math.min(...Z) / S); j <= Math.max(...Z) / S; j++) if (inRing({ x: i * S, z: j * S }, b.pts)) solid.add(key(i, j)); }
    for (const q of of(L).filter((v) => v.t === 'wash')) {
      const todo = [[Math.round(q.x / S), Math.round(q.z / S)]], seen = new Set([key(...todo[0])]); let out = false;
      while (todo.length && !out) { const [i, j] = todo.pop(); const e = near(i * S, j * S); if (e && e.d - e.r.hw < 1) { out = true; break; } if (Math.hypot(i * S - q.x, j * S - q.z) > 60) { out = true; break; } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(i + a, j + b); if (!seen.has(k) && !solid.has(k)) { seen.add(k); todo.push([i + a, j + b]); } } }
      assert.ok(out, `${n}: shut in at ${q.x.toFixed(1)}, ${q.z.toFixed(1)}`);
    }
  }
});
test('solid as drawn: a fence stops you at its height, a washing line does not; each fence stands on its ground', () => {
  for (const [, L] of TOWNS) for (const q of of(L)) {
    const top = L.world.height(q.x, q.z) ; if (q.t === 'wash') { assert.ok(top < 0.3); continue; } assert.ok(Math.abs(top - KIT[q.t].h - (q.up || 0)) < 0.05, `${q.t} ${top}`);
    assert.ok(q.t !== 'fence' || (q.w <= BACK.piece + 1e-6 && q.w > 0.5));
  }
  for (const t of YARD) { const [T] = dressTiles([{ t, x: 0, z: 0, yaw: 0, k: 0.4, w: KIT[t].w }]), ys = T.T.pos.filter((_, i) => i % 3 === 1), xs = T.T.pos.filter((_, i) => i % 3 === 0); assert.ok(Math.abs(Math.max(...ys) - KIT[t].h) < 0.12, `${t} ${Math.max(...ys)}`); assert.ok(Math.max(...xs) <= KIT[t].w / 2 + 0.16); assert.ok(T.T.idx.length / 3 < 240, `${t} ${T.T.idx.length / 3}`); }
});
test('the same map gives the same yards, in whatever order the houses come; none without room', () => {
  const L = TOWNS[1][1], ask = (buildings) => backYards({ buildings, roads: L.roads, ok: (x, z) => !L.buildings.some((b) => inRing({ x, z }, b.pts)), climate: 'mixed' }), key = (l) => l.map((q) => `${q.t} ${q.x.toFixed(2)} ${q.z.toFixed(2)}`).sort();
  const a = ask(L.buildings); assert.ok(a.length > 50); assert.deepEqual(key(ask(L.buildings.slice().reverse())), key(a)); assert.equal(backYards({ buildings: L.buildings, roads: L.roads, ok: () => false }).length, 0); assert.ok(ask(L.buildings).length <= 36 * 16);
});
