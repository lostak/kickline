// Bali: its own part of the world, with walls round the compounds, a split gate on the path to the door, a shrine in the corner, and crowns on the roofs
import test from 'node:test';
import assert from 'node:assert/strict';
import { climateOf, builtIn, CLIMATE_PALETTES } from '../src/region.js';
import { frontYards, YARDS } from '../src/gardens.js';
import { KIT, corners } from '../src/dressing.js';
import { dressMeshes } from '../src/dressview.js';
import { wallRing, buildingLook, planWalls } from '../src/facade.js';
import { pitchedRoof, newTrim } from '../src/trim.js';
import { houseTrim } from '../src/housetrim.js';
import { coverOf } from '../src/rooftiles.js';
import { eaveOf } from '../src/eaves.js';
import { SIDEWALK_W } from '../src/streets.js';

const HW = 3.5, road = { pts: [{ x: -90, z: 0 }, { x: 90, z: 0 }], hw: HW, tags: { highway: 'residential' }, walk: { left: true, right: true } };
const row = (climate, back = 8) => { const buildings = []; let id = 1; for (let x = -80; x < 78; x += 15) for (const s of [-1, 1]) { const z0 = s * (HW + back), z1 = z0 + s * 9; buildings.push({ id: id++ * 7919, h: 3.6, kind: 'house', pts: [{ x, z: Math.min(z0, z1) }, { x: x + 11, z: Math.min(z0, z1) }, { x: x + 11, z: Math.max(z0, z1) }, { x, z: Math.max(z0, z1) }] }); } return { buildings, yards: frontYards({ buildings, roads: [road], climate }) }; };

test('the island and nothing around it', () => {
  for (const [la, lo] of [[-8.65, 115.13], [-8.51, 115.26], [-8.11, 115.09], [-8.4, 115.6]]) assert.equal(climateOf(la, lo), 'bali', `${la}, ${lo}`);
  for (const [la, lo] of [[-8.58, 116.1], [-7.25, 112.75], [-6.2, 106.8], [-8.2, 114.37]]) assert.equal(climateOf(la, lo), 'isles', `${la}, ${lo}`);
  assert.ok(builtIn('bali').hipped > 0.8 && builtIn('bali').eave > 0.7 && CLIMATE_PALETTES.bali.house.length > 8);
});

test('a gate stands in two halves either side of the way in, its straight sides toward it, the wall joins on, and the way is free', () => {
  const { yards } = row('bali'), of = (t) => yards.filter((q) => q.t === t), gates = of('bgate'), walls = of('bwall'), paths = of('path').filter((q) => !q.rear); assert.ok(gates.length >= 10, `${gates.length} halves`); assert.ok(walls.length >= 14);
  let pairs = 0; for (const g of gates) {
    const c = Math.cos(g.yaw), s = Math.sin(g.yaw), way = paths.find((p) => Math.hypot(p.x - g.x, p.z - g.z) < 7 && Math.abs(p.x - g.x) < 1.6); if (!way) continue;
    const inner = g.s * (KIT.bgate.w / 2), x = g.x + inner * c; assert.ok(Math.abs(x - way.x) < Math.abs(g.x - way.x), 'the straight side toward the path'); assert.ok(Math.abs(Math.abs(x - way.x) - 0.8) < 0.02, `${Math.abs(x - way.x)} m from the middle`);
    const other = gates.find((h) => h !== g && Math.abs(h.z - g.z) < 0.01 && Math.abs(h.x + g.x - 2 * way.x) < 0.02); if (other) { pairs++; assert.equal(other.s, -g.s); }
    const w = walls.filter((q) => Math.abs(q.z - g.z) < 0.01).map((q) => Math.abs(Math.abs(q.x - g.x) - q.w / 2 - KIT.bgate.w / 2)); assert.ok(Math.min(...w) < 0.02, `the wall begins ${Math.min(...w)} m from it`);
  } assert.ok(pairs >= 8, `${pairs}`);
  for (const q of yards.filter((v) => !v.rear)) for (const p of corners(q)) assert.ok(Math.abs(p.z) > HW + SIDEWALK_W - 0.01, `${q.t} on the sidewalk`);
  for (const p of paths) for (const q of yards) if (q !== p && !KIT[q.t].flat && !['porch', 'stoop'].includes(q.t)) for (const v of corners(q)) assert.ok(Math.abs(v.x - p.x) > 0.55 || Math.abs(v.z - p.z) > p.d / 2 + 0.05, `${q.t} in the way`);
});

test('most yards have a shrine inside the wall, off the path, and only on Bali; none where the yard is too shallow', () => {
  const { yards, buildings } = row('bali'), S = yards.filter((q) => q.t === 'shrine'), walls = yards.filter((q) => q.t === 'bwall'); assert.ok(S.length >= buildings.length * 0.5, `${S.length} of ${buildings.length}`);
  for (const q of S) { assert.ok(walls.some((w) => Math.sign(w.z) === Math.sign(q.z) && Math.abs(q.z) - Math.abs(w.z) > 0.6), 'behind the wall'); for (const p of corners(q)) assert.ok(Math.abs(p.z) < HW + 8 - 0.3, 'clear of the house'); }
  for (const c of ['isles', 'mixed', 'med', 'asia']) assert.ok(!YARDS[c].shrine && !row(c).yards.some((q) => ['shrine', 'bgate', 'bwall', 'offering'].includes(q.t)), c);
  assert.equal(row('bali', 3).yards.filter((q) => q.t === 'shrine').length, 0);
});

test('everything of it is drawn, inside its own footprint, and gate and shrine are taller than you', () => {
  for (const t of ['bwall', 'bgate', 'shrine', 'offering']) for (const k of [0.05, 0.4, 0.7, 0.95]) for (const s of [1, -1]) {
    const q = { t, x: 0, z: 0, yaw: 0, k, s, w: KIT[t].w, col: [0.5, 0.5, 0.5] }, M = dressMeshes([q], () => 0); let hi = 0, n = 0; for (const g of [M].flat().map((m) => m.geometry || m)) { const P = g.attributes ? g.attributes.position.array : g.pos; if (!P) continue; for (let i = 0; i < P.length; i += 3) { n++; hi = Math.max(hi, P[i + 1]); assert.ok(Math.abs(P[i]) <= KIT[t].w / 2 + 0.05 && Math.abs(P[i + 2]) <= KIT[t].d / 2 + 0.05 && P[i + 1] > -0.05, t); } }
    if (n) assert.ok(Math.abs(hi - KIT[t].h) < (t === 'shrine' ? 0.5 : 0.09), `${t}: ${hi} m`);
  }
});

test('crowns on both ends of the ridge, one on a square roof, tips on the corners, only there', () => {
  const pts = [{ x: 0, z: 0 }, { x: 12, z: 0 }, { x: 12, z: 8 }, { x: 0, z: 8 }], sq = pts.map((p) => ({ x: p.x * 0.75, z: p.z * 1.125 }));
  const run = (c, P, id) => { const b = { id, h: 4, kind: 'house', roof: 'hipped', pts: P }, look = buildingLook(b, c), ring = wallRing(P), slope = pitchedRoof(ring, 4, eaveOf(c, 2, true), null, true), T = newTrim(); return { did: houseTrim(T, slope, planWalls(b, look, { ground: 0, roof: 4 }), look, b, { climate: c, cover: coverOf(b, c) }), T, slope, cover: coverOf(b, c) }; };
  let n = 0; for (let id = 1; id < 40; id++) { const a = run('bali', pts, id), q = run('bali', sq, id); if (a.cover.kind !== 'tile') { assert.ok(!a.did.crowns); continue; } n++; assert.equal(a.did.crowns, 2); assert.equal(q.did.crowns, 1); const top = Math.max(...a.T.pos.filter((_, i) => i % 3 === 1)); assert.ok(top > a.slope.ridge + 0.4 && top < a.slope.ridge + 0.7, `${top - a.slope.ridge}`); assert.ok(!run('isles', pts, id).did.crowns); }
  assert.ok(n > 20);
});
