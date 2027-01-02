// Front doors and front yards (gardens.js): in front of houses, never in anyone's way, what the place is known for,
// as solid as drawn, and a door with steps up to it is drawn at the top of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { frontYards, BED, REAR, YARDS, LEAST, LONE } from '../src/gardens.js';
import { KIT, CLEAR, PORCH, corners, dressSolids, stoopParts, porchParts, streetNear } from '../src/dressing.js';
import { dressTiles } from '../src/dressview.js';
import { FLAG, STOOP_H, buildingLook, planWalls, floorOf, wallRing, neighbours, streetSide } from '../src/facade.js';
import { MANSARD } from '../src/trim.js';
import { BUILT } from '../src/region.js';
import { LANE } from '../src/people.js';
import { createCity } from '../src/citystreets.js';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { World } from '../src/world.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';

const place = (id, paths = []) => {
  const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url))));
  const L = assembleLevel({ id: `way/${d.park ? d.park.id : 0}`, name: id, lat: d.lat, lon: d.lon, ring: d.park ? ringOf(d.park) : [], parkTags: d.park ? d.park.tags : {}, around: d.around, terrain: null, lidar: null, radius: d.radius });
  // (what stands behind the houses has its own tests: backyards.accuracy.test.js)
  L.items = L.dress([], paths).filter((q) => !['fence', 'shed', 'wash'].includes(q.t)); L.yards = L.items.filter((q) => KIT[q.t].yard && !q.court); return L;      // (nor the courts and playgrounds: pitches.accuracy.test.js)
};
const inRing = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a.z > p.z) !== (b.z > p.z) && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) c = !c; } return c; };
const rim = (q) => { const C = corners(q); return C.flatMap((a, i) => { const b = C[(i + 1) % 4]; return [0, 0.2, 0.4, 0.6, 0.8].map((k) => ({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k })); }); };
const PLACES = ['deanlane', 'vicpark', 'coleman', 'komazawa', 'stoner', 'ballard'].map((id) => [id, place(id)]);

test('every kind of place has its yards, and they turn up on real streets', () => {
  assert.deepEqual(Object.keys(YARDS).sort(), Object.keys(BUILT).sort());
  for (const y of Object.values(YARDS)) { let last = 0; for (const [k, s] of y.line) { assert.ok(KIT[k].yard && s > last && s <= 1); last = s; } }
  for (const [id, L] of PLACES) { const n = L.yards.filter((q) => !['bed', 'pots', 'aircon'].includes(q.t) && !q.rear && !q.plain && !q.more).length, more = L.yards.filter((q) => q.more), plain = L.yards.filter((q) => q.plain); assert.ok(n > 60 && n <= 185, `${id}: ${n}`); assert.ok(more.length <= 45 && more.every((q) => q.t === 'porch' || q.t === 'stoop'), `${id}: ${more.length} more front doors`); assert.ok(plain.length <= 140 && plain.every((q) => q.t === 'path'), `${id}: ${plain.length}`); }      // (flower beds, the slabs at back doors and the paths of the houses further off are counted on their own)
  const all = PLACES.flatMap(([, L]) => L.yards); for (const t of ['stoop', 'porch', 'gwall', 'hedge', 'picket', 'path']) assert.ok(all.filter((q) => q.t === t).length > 15, t);
  // no picket fences in Tokyo or Bristol, and porches only where houses have them
  for (const [id, L] of PLACES) assert.equal(L.yards.some((q) => q.t === 'porch'), !['deanlane', 'komazawa'].includes(id), id);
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
  const [, L] = PLACES.find(([id]) => id === 'vicpark'), fence = L.yards.filter((q) => !['path', 'stoop', 'porch'].includes(q.t));
  // walks right along where the fences stood
  const paths = fence.slice(0, 40).map((q) => { const c = Math.cos(q.yaw), s = Math.sin(q.yaw); return { hw: 1.1, pts: [{ x: q.x - c * 8, z: q.z + s * 8 }, { x: q.x + c * 8, z: q.z - s * 8 }] }; }), M = place('vicpark', paths);
  assert.ok(M.yards.length > 20);
  for (const q of M.yards) if (q.t !== 'path') for (const p of rim(q)) for (const w of paths) { const [a, b] = w.pts, dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz))); assert.ok(Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t) > 1.05, `a ${q.t} on the path`); }
  // and with the paths not known in time there are none
  assert.equal(place('vicpark', null).yards.length, 0);
});

test('a door has steps up to it exactly where it is drawn higher', () => {
  for (const [id, L] of PLACES) {
    const stoops = L.yards.filter((q) => q.t === 'stoop' || q.t === 'porch'), street = streetSide(L.roads), against = neighbours(L.buildings.filter((b) => !b.far)); let n = 0;
    for (const b of L.buildings) {
      if (b.far) continue; const plan = planWalls(b, buildingLook(b, L.climate), { blank: against(b), street }), up = plan.quads.filter((q) => q.flags & FLAG.stoop);
      assert.equal(up.length > 0, !!b.stoop, `${id} building ${b.id}`); if (!b.stoop) continue; n++;
      assert.ok(plan.floor >= STOOP_H + 2.4, 'the door fits under the ceiling');
      const at = up.map((w) => { const l = Math.hypot(w.c.x - w.a.x, w.c.z - w.a.z), m = (w.door + 0.5 - w.u0) * w.bay; return { x: w.a.x + ((w.c.x - w.a.x) * m) / l, z: w.a.z + ((w.c.z - w.a.z) * m) / l }; });
      assert.ok(stoops.some((q) => at.some((p) => { const c = Math.cos(q.yaw), s = Math.sin(q.yaw), ex = p.x - q.x, ez = p.z - q.z; return Math.abs(ex * c - ez * s - (q.door || 0)) < 0.03 && Math.abs(ex * s + ez * c + KIT[q.t].d / 2) < 0.03; })), `${id}: the steps are at the door`);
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
  for (const t of ['stoop', 'porch', 'gwall', 'hedge', 'picket', 'path']) for (const k of [0.1, 0.5, 0.9]) {
    const w = t === 'stoop' ? 2.7 : t === 'porch' ? 6 : 3.1, [{ T }] = dressTiles([{ t, x: 0, z: 0, yaw: 0, door: 0.6, top: 3.1, w: t === 'path' ? undefined : w, d: t === 'path' ? 2.4 : undefined, k, col: [0.3, 0.2, 0.2] }]);
    for (let i = 0; i < T.pos.length; i += 3) { assert.ok(T.pos[i + 1] > -1e-6, `${t} under the ground`); assert.ok(Math.abs(T.pos[i]) <= (t === 'path' ? 0.56 : w / 2 + (t === 'porch' ? 0.13 : 0.02)), `${t}: ${T.pos[i]}`); assert.ok(Math.abs(T.pos[i + 2]) <= (t === 'path' ? 1.2 : KIT[t].d / 2 + 0.02), `${t} deep: ${T.pos[i + 2]}`); }
    assert.ok(T.idx.length / 3 < (t === 'porch' ? 620 : 420), `${t}: ${T.idx.length / 3} triangles`);
  }
});

test('a porch: one deck, steps at the door, posts up to the roof, railings with the way in left open; all of it on the wall it belongs to', () => {
  let n = 0; for (const [id, L] of PLACES) for (const q of L.yards) if (q.t === 'porch') {
    n++; const P = porchParts(q), of = (w) => P.filter((p) => p.what === w), W = q.w / 2, s = [q.door - PORCH.steps / 2, q.door + PORCH.steps / 2]; assert.ok(q.w >= 3 && q.w <= (q.iron ? 9.5 : 6.6) && s[0] > -W && s[1] < W, `${id}: steps past the end of it`);
    for (const p of P) assert.ok(p.box[0] >= -W - 1e-9 && p.box[1] <= W + 1e-9 && p.box[2] >= -KIT.porch.d / 2 - 1e-9 && p.box[3] <= KIT.porch.d / 2 + 1e-9); assert.deepEqual(of('step').map((p) => +(p.h / STOOP_H).toFixed(3)), [0.667, 0.333]);
    for (const p of of('post')) { assert.ok(p.h >= STOOP_H + 2.1 && p.h < q.top); assert.ok(p.box[1] <= s[0] + 1e-9 || p.box[0] >= s[1] - 1e-9 || Math.abs(p.box[0]) > W - 0.3, 'a post in the way in'); }
    // nobody walks into a railing at the top of the steps; no gap a railing should have closed is left at the front
    for (const p of of('rail')) if (p.box[1] - p.box[0] > 0.1) assert.ok(p.box[1] <= s[0] + 0.03 || p.box[0] >= s[1] - 0.03, `${id}: a railing across the steps`);
    // its back on a wall: just behind it is indoors, and its roof is under the next floor
    const c = Math.cos(q.yaw), k = Math.sin(q.yaw), b = L.buildings.find((v) => inRing({ x: q.x - k * (KIT.porch.d / 2 + 0.3), z: q.z - c * (KIT.porch.d / 2 + 0.3) }, v.pts)); assert.ok(b && b.stoop, `${id}: a porch on nothing`); for (const e of [-1, 1]) assert.ok(inRing({ x: q.x + c * e * (W - 0.1) - k * (KIT.porch.d / 2 + 0.06), z: q.z - k * e * (W - 0.1) - c * (KIT.porch.d / 2 + 0.06) }, b.pts), `${id}: wider than its house`); assert.ok(q.top < b.h);
  }
  assert.ok(n > 40, String(n));
  // solid as drawn, and the edge of its deck is a ledge
  const q = { t: 'porch', x: 2, z: 5, yaw: -0.4, w: 5, door: 1, top: 3.1, k: 0.4, col: [0.3, 0.2, 0.2] }, S = dressSolids([q]), W = new World([], { size: 40, extra: S.features }), at = (x, z) => W.height(2 + x * Math.cos(q.yaw) + z * Math.sin(q.yaw), 5 - x * Math.sin(q.yaw) + z * Math.cos(q.yaw));
  assert.ok(Math.abs(at(-1, 0) - STOOP_H) < 1e-6 && Math.abs(at(1, 0.85) - (STOOP_H * 2) / 3) < 1e-6 && Math.abs(at(1, 1.15) - STOOP_H / 3) < 1e-6 && at(-1, 0.85) === 0 && at(1, 1.4) === 0); assert.ok(Math.abs(at(-1, 0.565) - STOOP_H - PORCH.rail) < 1e-6); assert.ok(at(-2.38, 0.565) > 2.5); assert.ok(at(1, 0.565) < STOOP_H + 1e-6, 'the way in is open');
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

test('flower beds: against the wall of a house, clear of its doors and of everything else, and no more than there should be', () => {
  let all = 0;
  for (const [id, L] of PLACES) {
    const beds = L.yards.filter((q) => q.t === 'bed'), near = streetNear(L.roads); all += beds.length; assert.ok(beds.length <= 110, `${id}: ${beds.length}`);
    for (const q of beds) {
      assert.ok(q.w >= BED.least && q.w <= BED.most, `${q.w} m`);
      // its back is along a wall, and it looks away from it
      const nx = Math.sin(q.yaw), nz = Math.cos(q.yaw), back = { x: q.x - nx * (KIT.bed.d / 2 + 0.04), z: q.z - nz * (KIT.bed.d / 2 + 0.04) }, own = L.buildings.find((b) => inRing({ x: back.x - nx * 0.1, z: back.z - nz * 0.1 }, b.pts) && !inRing({ x: back.x + nx * 0.02, z: back.z + nz * 0.02 }, b.pts));
      assert.ok(own, `${id}: a bed at ${q.x.toFixed(1)}, ${q.z.toFixed(1)} against nothing`);
      for (const p of rim(q)) { assert.ok(!L.buildings.some((b) => inRing(p, b.pts)), `${id}: a bed in a house`); const e = near(p.x, p.z); if (e) assert.ok(e.d > e.r.hw, `${id}: a bed on a road`); }
      for (const o of L.items) if (o !== q && Math.hypot(o.x - q.x, o.z - q.z) < 6) for (const p of rim(q)) assert.ok(!inRing(p, corners(o)), `${id}: a bed through a ${o.t}`);
    }
  }
  assert.ok(all > 60, `${all} beds in six places`);
  assert.equal(dressSolids([{ t: 'bed', x: 0, z: 0, yaw: 0, w: 3, k: 0.4 }]).features.length, 0, 'you ride through one');
});

test('a slab at each back door, level and whole, and no flower bed in front of one', () => {
  let slabs = 0, doors = 0;
  for (const [id, L] of PLACES) {
    const street = streetSide(L.roads), against = neighbours(L.buildings.filter((b) => !b.far)), mine = L.yards.filter((q) => q.rear), beds = L.yards.filter((q) => q.t === 'bed'); slabs += mine.length; assert.ok(mine.length <= 90, `${id}: ${mine.length}`);
    const at = []; for (const b of L.buildings) { if (b.far) continue; const look = buildingLook(b, L.climate), g = L.world.base || (() => 0), y = floorOf(b, look, wallRing(b.pts), b.h - (look.mansard ? MANSARD : 0), street, g); for (const q of planWalls(b, look, { blank: against(b), street, level: (x, z) => g(x, z) - y }).quads) if (q.flags & FLAG.back && q.flags & FLAG.ground) { const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z), s = (q.door + 0.5 - q.u0) * q.bay / l; at.push({ x: q.a.x + (q.c.x - q.a.x) * s, z: q.a.z + (q.c.z - q.a.z) * s, nx: q.nx, nz: q.nz }); } }
    doors += at.length;
    for (const q of mine) { const d = at.find((o) => Math.hypot(o.x + o.nx * 0.58 - q.x, o.z + o.nz * 0.58 - q.z) < 1e-6); assert.ok(d, `${id}: a slab without a door`); assert.ok(Math.sin(q.yaw) * d.nx + Math.cos(q.yaw) * d.nz > 0.999); }
    for (const d of at) for (const q of beds) assert.ok(!inRing({ x: d.x + d.nx * 0.3, z: d.z + d.nz * 0.3 }, corners(q)), `${id}: a bed in front of a back door`);
  }
  assert.ok(slabs > 60 && doors >= slabs, `${slabs} slabs, ${doors} doors`); console.log(slabs, 'slabs', doors, 'doors');
});

test('beside the way out at the back: bins at a house, a dumpster or pallets at the others; at the wall, on level ground, never in the door or its slab', () => {
  const all = { bins: 0, dumpster: 0, pallets: 0 }; for (const [id, L] of PLACES) {
    const street = streetSide(L.roads), against = neighbours(L.buildings.filter((b) => !b.far)), g = L.world.base || (() => 0), mine = L.items.filter((q) => q.back && q.t in all), slabs = L.items.filter((q) => q.rear); assert.ok(mine.length <= REAR.most); assert.equal(new Set(mine.map((q) => q.back)).size, mine.length, 'one to a building');
    for (const q of mine) {
      all[q.t]++; const b = L.buildings.find((v) => `r${v.id}` === q.back), look = buildingLook(b, L.climate), y = floorOf(b, look, wallRing(b.pts), b.h - (look.mansard ? MANSARD : 0), street, g); assert.equal(q.t === 'bins', look.style === 'house', `${id}: ${q.t} at a ${look.style}`);
      const w = planWalls(b, look, { blank: against(b), street, level: (x, z) => g(x, z) - y }).quads.find((e) => e.flags & FLAG.back && e.flags & FLAG.ground), l = Math.hypot(w.c.x - w.a.x, w.c.z - w.a.z), tx = (w.c.x - w.a.x) / l, tz = (w.c.z - w.a.z) / l, door = (w.door + 0.5 - w.u0) * w.bay;
      for (const p of corners(q)) { const m = (p.x - w.a.x) * tx + (p.z - w.a.z) * tz, o = (p.x - w.a.x) * w.nx + (p.z - w.a.z) * w.nz; assert.ok(m > 0.25 && m < l - 0.25 && o > 0.1 && o < REAR.wall + KIT[q.t].d + 0.01, `${id}: ${q.t} ${m} of ${l}, ${o} out`); assert.ok(Math.abs(m - door) > 0.9, `${id}: ${q.t} in the door`); assert.ok(Math.abs(g(p.x, p.z) - g(q.x, q.z)) < 0.08); for (const s of slabs) assert.ok(!inRing(p, corners(s)), `${id}: ${q.t} on a slab`); }
    }
  }
  console.log(JSON.stringify(all)); assert.ok(all.bins > 15 && all.dumpster > 8 && all.pallets > 4, JSON.stringify(all));
});

test('bins and pallets are solid where they are drawn, and you can jump up on the pallets', () => {
  const S = dressSolids([{ t: 'pallets', x: 0, z: 0, yaw: 0, k: 0.4 }, { t: 'bins', x: 6, z: 0, yaw: 0, k: 0.4 }]), w = new World([], { size: 40, extra: S.features }), h = (x, z) => +w.height(x, z).toFixed(3);
  assert.deepEqual([h(-0.55, 0), h(0.6, 0), h(0.14, 0), h(-0.55, 0.7), h(6, 0), h(6.5, 0.2), h(6, 0.5)], [0.72, 0.62, 0, 0, 1.06, 1.06, 0]); assert.ok(S.rails.length > 0, 'an edge to grind');
});

test('a wall, hedge or fence longer than one piece stands from the gate to the end of the house, both sides, with no piece missing', () => {
  const roads = [{ pts: [{ x: -90, z: 0 }, { x: 90, z: 0 }], hw: 3.5, tags: {}, walk: { left: true, right: true } }], buildings = []; let id = 1; for (let x = -80; x < 74; x += 18) for (const s of [-1, 1]) buildings.push({ id: id++ * 7919, h: 6.5, kind: 'house', pts: [{ x, z: s > 0 ? 11.5 : -20.5 }, { x: x + 15, z: s > 0 ? 11.5 : -20.5 }, { x: x + 15, z: s > 0 ? 20.5 : -11.5 }, { x, z: s > 0 ? 20.5 : -11.5 }] });
  for (const climate of ['brick', 'mixed', 'isles', 'euro', 'nordic']) {
    let fenced = 0; const Y = frontYards({ buildings, roads, climate }).filter((q) => ['gwall', 'hedge', 'picket'].includes(q.t));
    for (const b of buildings) { const x0 = Math.min(...b.pts.map((p) => p.x)), s = Math.sign(b.pts[0].z), L = Y.filter((q) => Math.sign(q.z) === s && q.x > x0 - 0.5 && q.x < x0 + 15.5).sort((p, q) => p.x - q.x); if (!L.length) continue; fenced++;
      const ends = [x0 - 0.4, ...L.flatMap((q) => [q.x - q.w / 2, q.x + q.w / 2]), x0 + 15.4], gaps = ends.filter((_, i) => i % 2 === 0).map((a, i) => ends[i * 2 + 1] - a); assert.equal(gaps.filter((g) => g > 0.05).length, 1, `${climate}: gaps of ${gaps.map((g) => g.toFixed(2))}`); const w = Math.max(...gaps), i = gaps.indexOf(w); assert.ok(Math.abs(w - 1.6) < 0.05 || ((i === 0 || i === gaps.length - 1) && w > 1.6 && w < 2.65), `the way in is ${w} m`); }      // (a strip of less than a meter beside it, at the corner of the house, gets none)
    assert.ok(fenced >= 5, `${climate}: ${fenced}`);
  }
});

test('no piece of front fence, hedge or low wall stands alone: a front has a good part of its line, or none', () => {
  let runs = 0; for (const [id, L] of PLACES) {
    const Y = L.yards.filter((q) => ['gwall', 'hedge', 'picket'].includes(q.t) && !q.side), seen = new Set();
    for (const a of Y) { if (seen.has(a)) continue; const S = [a]; seen.add(a); for (const s of S) for (const o of Y) if (!seen.has(o) && o.t === s.t && Math.abs(o.yaw - a.yaw) < 1e-9 && Math.hypot(o.x - s.x, o.z - s.z) < 14) { seen.add(o); S.push(o); } runs++; { const dx = Math.cos(a.yaw), dz = -Math.sin(a.yaw), on = S.map((q) => (q.x - a.x) * dx + (q.z - a.z) * dz), W = S.reduce((v, q) => v + q.w, 0), span = Math.max(...on.map((o, i) => o + S[i].w / 2)) - Math.min(...on.map((o, i) => o - S[i].w / 2)); if (span - W < 0.6) assert.ok(W >= LONE - 0.05, `${id}: ${W.toFixed(1)} m of ${a.t} alone at ${a.x.toFixed(0)}, ${a.z.toFixed(0)}`); } assert.ok(S.reduce((v, q) => v + q.w, 0) >= LEAST[0] - 0.05, `${id}: ${a.t} at ${a.x.toFixed(0)}, ${a.z.toFixed(0)}`); }
  }
  assert.ok(runs > 30, `${runs}`);
});
