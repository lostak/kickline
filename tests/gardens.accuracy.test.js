// Front doors and front yards (gardens.js): in front of houses, never in anyone's way, what the place is known for,
// as solid as drawn, and a door with steps up to it is drawn at the top of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { frontYards, YARDS } from '../src/gardens.js';
import { KIT, CLEAR, corners, dressSolids, stoopParts, streetNear } from '../src/dressing.js';
import { dressTiles } from '../src/dressview.js';
import { FLAG, STOOP_H, buildingLook, planWalls, neighbours, streetSide } from '../src/facade.js';
import { BUILT } from '../src/region.js';
import { LANE } from '../src/people.js';
import { createCity } from '../src/citystreets.js';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { World } from '../src/world.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';
import { assembleLevel } from '../src/place.js';

const place = (id, paths = []) => {
  const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url))));
  const L = assembleLevel({ id: `way/${d.park ? d.park.id : 0}`, name: id, lat: d.lat, lon: d.lon, ring: d.park ? ringOf(d.park) : [], parkTags: d.park ? d.park.tags : {}, around: d.around, terrain: null, lidar: null, radius: d.radius });
  L.items = L.dress([], paths); L.yards = L.items.filter((q) => KIT[q.t].yard); return L;
};
const inRing = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a.z > p.z) !== (b.z > p.z) && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) c = !c; } return c; };
const rim = (q) => { const C = corners(q); return C.flatMap((a, i) => { const b = C[(i + 1) % 4]; return [0, 0.2, 0.4, 0.6, 0.8].map((k) => ({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k })); }); };
const PLACES = ['deanlane', 'vicpark', 'coleman', 'komazawa', 'stoner'].map((id) => [id, place(id)]);

test('every kind of place has its yards, and they turn up on real streets', () => {
  assert.deepEqual(Object.keys(YARDS).sort(), Object.keys(BUILT).sort());
  for (const y of Object.values(YARDS)) { let last = 0; for (const [k, s] of y.line) { assert.ok(KIT[k].yard && s > last && s <= 1); last = s; } }
  for (const [id, L] of PLACES) assert.ok(L.yards.length > 60 && L.yards.length <= 175, `${id}: ${L.yards.length}`);
  const all = PLACES.flatMap(([, L]) => L.yards); for (const t of ['stoop', 'gwall', 'hedge', 'picket', 'path']) assert.ok(all.filter((q) => q.t === t).length > 15, t);
  // no picket fences in Tokyo or Bristol
  for (const id of ['deanlane', 'komazawa']) assert.ok(!PLACES.find(([k]) => k === id)[1].yards.some((q) => q.t === 'picket'), id);
});

test('nothing in a road, on the walk, in a house, in the park or through another thing', () => {
  for (const [id, L] of PLACES) {
    const near = streetNear(L.roads);
    for (const q of L.yards) for (const p of rim(q)) {
      if (!KIT[q.t].flat) { const e = near(p.x, p.z); if (e) assert.ok(e.d - e.r.hw > LANE + CLEAR - 0.25, `${id}: a ${q.t} in the way, ${(e.d - e.r.hw).toFixed(2)} m from the curb`); }
      assert.ok(!inRing(p, L.poly), `${id}: ${q.t} in the park`);
    }
    const solid = L.items.filter((q) => !KIT[q.t].flat);
    for (const q of L.yards) for (const o of solid) if (o !== q && Math.hypot(o.x - q.x, o.z - q.z) < 6) for (const p of [...rim(q), { x: q.x, z: q.z }]) assert.ok(!inRing(p, corners(o)), `${id}: a ${q.t} through a ${o.t}`);
    for (const q of L.yards) for (const b of L.buildings) if (b.pts.some((p) => Math.hypot(p.x - q.x, p.z - q.z) < 25)) assert.ok(!inRing({ x: q.x, z: q.z }, b.pts), `${id}: a ${q.t} indoors`);
  }
});

test('a mapped footpath past the houses stays free: the yards end at it', () => {
  const [, L] = PLACES.find(([id]) => id === 'vicpark'), fence = L.yards.filter((q) => q.t !== 'path' && q.t !== 'stoop');
  // walks right along where the fences stood
  const paths = fence.slice(0, 40).map((q) => { const c = Math.cos(q.yaw), s = Math.sin(q.yaw); return { hw: 1.1, pts: [{ x: q.x - c * 8, z: q.z + s * 8 }, { x: q.x + c * 8, z: q.z - s * 8 }] }; }), M = place('vicpark', paths);
  assert.ok(M.yards.length > 20);
  for (const q of M.yards) if (q.t !== 'path') for (const p of rim(q)) for (const w of paths) { const [a, b] = w.pts, dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz))); assert.ok(Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t) > 1.05, `a ${q.t} on the path`); }
  // and with the paths not known in time there are none
  assert.equal(place('vicpark', null).yards.length, 0);
});

test('a door has steps up to it exactly where it is drawn higher', () => {
  for (const [id, L] of PLACES) {
    const stoops = L.yards.filter((q) => q.t === 'stoop'), street = streetSide(L.roads), against = neighbours(L.buildings.filter((b) => !b.far)); let n = 0;
    for (const b of L.buildings) {
      if (b.far) continue; const plan = planWalls(b, buildingLook(b, L.climate), { blank: against(b), street }), up = plan.quads.filter((q) => q.flags & FLAG.stoop);
      assert.equal(up.length > 0, !!b.stoop, `${id} building ${b.id}`); if (!b.stoop) continue; n++;
      assert.ok(plan.floor >= STOOP_H + 2.4, 'the door fits under the ceiling');
      const at = up.map((w) => { const l = Math.hypot(w.c.x - w.a.x, w.c.z - w.a.z), m = (w.door + 0.5 - w.u0) * w.bay; return { x: w.a.x + ((w.c.x - w.a.x) * m) / l, z: w.a.z + ((w.c.z - w.a.z) * m) / l }; });
      assert.ok(stoops.some((q) => at.some((p) => Math.abs(Math.hypot(q.x - p.x, q.z - p.z) - KIT.stoop.d / 2) < 0.03)), `${id}: the steps are at the door`);
    }
    assert.equal(n, stoops.length, id);
  }
});

test('solid as drawn: three even steps, low walls either side, and a path is only paving', () => {
  const q = { t: 'stoop', x: 4, z: -3, yaw: 0.7, w: 2, k: 0.7, col: [0.3, 0.2, 0.2] }, P = stoopParts(q); assert.deepEqual(P.slice(0, 3).map((p) => +(p.h / STOOP_H).toFixed(3)), [1, 0.667, 0.333]);
  const S = dressSolids([q, { t: 'path', x: 4, z: 0, yaw: 0, d: 3, k: 0.2 }]); assert.equal(S.features.length, 5); assert.equal(S.rails.length, 2);
  for (const r of S.rails) assert.ok(Math.abs(Math.hypot(r.pts[1][0] - r.pts[0][0], r.pts[1][2] - r.pts[0][2]) - KIT.stoop.d) < 1e-9, 'a rail as long as the wall');
  const W = new World([], { size: 40, extra: S.features }), at = (z) => W.height(4 + z * Math.sin(0.7), -3 + z * Math.cos(0.7));
  assert.ok(Math.abs(at(-0.3) - STOOP_H) < 1e-6 && Math.abs(at(0.2) - (STOOP_H * 2) / 3) < 1e-6 && Math.abs(at(0.5) - STOOP_H / 3) < 1e-6 && at(0.8) === 0);
  // drawn inside its own footprint, nothing under the ground
  for (const t of ['stoop', 'gwall', 'hedge', 'picket', 'path']) for (const k of [0.1, 0.5, 0.9]) {
    const w = t === 'stoop' ? 2.7 : 3.1, [{ T }] = dressTiles([{ t, x: 0, z: 0, yaw: 0, w: t === 'path' ? undefined : w, d: t === 'path' ? 2.4 : undefined, k, col: [0.3, 0.2, 0.2] }]);
    for (let i = 0; i < T.pos.length; i += 3) { assert.ok(T.pos[i + 1] > -1e-6, `${t} under the ground`); assert.ok(Math.abs(T.pos[i]) <= (t === 'path' ? 0.56 : w / 2 + 0.02), `${t}: ${T.pos[i]}`); assert.ok(Math.abs(T.pos[i + 2]) <= (t === 'path' ? 1.2 : KIT[t].d / 2 + 0.02), `${t} deep: ${T.pos[i + 2]}`); }
    assert.ok(T.idx.length / 3 < 420, `${t}: ${T.idx.length / 3} triangles`);
  }
});

test('a garden wall grinds like any ledge', () => {
  const q = { t: 'gwall', x: 0, z: 0, yaw: 0, w: 4, k: 0.2, col: [0.3, 0.2, 0.2] }, S = dressSolids([q]), W = new World([], { size: 60, extra: S.features, rails: S.rails });
  let ground = 0; for (const from of [2.6, 3, 3.4, 3.8]) {
    const s = createSkater(W, { x: -from - 3, z: KIT.gwall.d / 2 + 0.14, yaw: Math.PI / 2, speed: 6.5 });
    for (let k = 0; k < 300; k++) { const i = emptyInput(); i.ollie = s.pos.x > -from - 2 && s.pos.x < -from; step(W, s, i, 1 / 120); if (s.grind && S.rails.includes(s.grind.rail)) { ground++; break; } }
  }
  assert.ok(ground >= 1, 'never got on it');
});

test('the same map gives the same yards, in whatever order the buildings come', () => {
  const [, L] = PLACES[1], look = (list) => JSON.stringify(list.map(({ col, ...q }) => q)), M = place('vicpark'); assert.equal(look(M.yards), look(L.yards));
  const args = { roads: L.roads, climate: 'mixed' }, a = frontYards({ ...args, buildings: L.buildings }), b = frontYards({ ...args, buildings: L.buildings.slice().reverse() }); assert.ok(a.length > 25); assert.equal(look(a), look(b));
  assert.deepEqual(frontYards({}), []); assert.ok(createCity().town.dressing.some((q) => q.t === 'stoop'));
});
