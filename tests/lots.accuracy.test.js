// Lawns, courtyards and car parks in the app's city: the plan the ground shader paints from has to agree with
// what stands there, and the cars put in the painted bays have to fit them and block nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCity, corridor } from '../src/citystreets.js';
import { LAWN, slabAt } from '../src/treelawn.js';
import { treePits, PIT } from '../src/treepits.js';
import { cityLots, kindAt, bays, parcels, KINDS, APRON, STALL, PARCEL, LOTS_GLSL, groundTiles } from '../src/lots.js';

const { world: W, town: T, blocks } = createCity(), P = W.lots;
const toRoad = (x, z) => Math.min(...T.roads.flatMap((r) => r.pts.slice(1).map((b, i) => { const a = r.pts[i], dx = b.x - a.x, dz = b.z - a.z, k = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a.x - dx * k, z - a.z - dz * k) - corridor(r); })));

test('the plan covers the whole city and uses all kinds of ground', () => {
  assert.ok(P.half >= W.size, 'reaches the edge');
  assert.equal(P.px.length, P.n * P.n * 4);
  const share = { lawn: 0, lot: 0, court: 0, slab: 0 }; let n = 0;
  for (let x = -W.size + 1; x < W.size; x += 3) for (let z = -W.size + 1; z < W.size; z += 3) { share[kindAt(P, x, z)]++; n++; }
  assert.ok(share.lawn / n > 0.12 && share.lawn / n < 0.5, `lawn ${share.lawn / n}`);
  assert.ok(share.court / n > 0.03 && share.lot / n > 0.01, JSON.stringify(share));
  assert.equal(kindAt(P, 9999, 0), 'slab');
});

test('no lawn or car park on a street, its sidewalks, in a park or against a wall', () => {
  for (const s of W.spots) for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) {
    const b = s.bounds; assert.equal(kindAt(P, b[0] + (b[1] - b[0]) * i / 10, b[2] + (b[3] - b[2]) * j / 10), 'slab', s.id);
  }
  for (const r of T.roads) for (let i = 1; i < r.pts.length; i++) for (let k = 0; k <= 1; k += 0.1) {
    const x = r.pts[i - 1].x + (r.pts[i].x - r.pts[i - 1].x) * k, z = r.pts[i - 1].z + (r.pts[i].z - r.pts[i - 1].z) * k;
    for (const o of [0, corridor(r) - 0.6, -corridor(r) + 0.6]) assert.equal(kindAt(P, x + o, z + 0) === 'slab' || kindAt(P, x, z + o) === 'slab', true);
    assert.equal(kindAt(P, x, z), 'slab');
  }
  const wells = (x, z) => T.trees.some((t) => Math.abs(t.x - x) < 1.4 && Math.abs(t.z - z) < 1.4);
  for (const b of blocks.near) for (const [x, z] of [[b.x - b.sx / 2 - 1, b.z], [b.x + b.sx / 2 + 1, b.z], [b.x, b.z - b.sz / 2 - 1], [b.x, b.z + b.sz / 2 + 1]]) if (!wells(x, z)) assert.equal(kindAt(P, x, z), 'slab', `by the wall of ${b.id}`);
});

test('every tree stands in earth, and a shop has paving all the way to the sidewalk', () => {
  const pits = treePits(T.trees.filter((t) => t.street), T.streets), grass = (t) => T.streets.some(({ curb: c, pts }) => { if (!c || !c.lawn) return false; const s = (t.x - c.x) * c.dx + (t.z - c.z) * c.dz, o = (t.x - c.x) * c.nx + (t.z - c.z) * c.nz, on = pts.map((p) => (p.x - c.x) * c.dx + (p.z - c.z) * c.dz); return o > LAWN.from && o < LAWN.to && s > Math.min(...on) && s < Math.max(...on) && !slabAt(c.s + s); });      // those along the streets: in a square of soil in the sidewalk, or in its strip of grass
  for (const t of T.trees) if (Math.abs(t.x) < 240 && Math.abs(t.z) < 240) assert.ok(t.set ? T.outfits[0].look.some((q) => (q.t === 'green' && t.x > q.x0 && t.x < q.x1 && t.z > q.z0 && t.z < q.z1) || (q.mat === 'soil' && Math.hypot(q.pts[0][0] + 0.75 - t.x, q.pts[0][1] + 0.75 - t.z) < 1e-6)) : t.street ? pits.some((q) => Math.hypot(q.x - t.x, q.z - t.z) < PIT.l / 2) || grass(t) : kindAt(P, t.x, t.z) === 'lawn', `tree ${t.x},${t.z}: ${kindAt(P, t.x, t.z)}`);
  // a street along x at z = 0, a shop 5 m back from its sidewalk
  const road = { hw: 4, pts: [{ x: -100, z: 0 }, { x: 100, z: 0 }] }, walk = corridor(road);
  const plan = cityLots({ size: 100, roads: [road], buildings: [{ x: 10, z: walk + 5 + 6, sx: 12, sz: 12 }], spots: [], pockets: [], trees: [] });
  for (let z = 0; z < walk + 5; z += 0.5) assert.equal(kindAt(plan, 10, z), 'slab', `z ${z}`);
  assert.notEqual(kindAt(plan, -10, walk + 6), 'slab', 'the yard beside it is not paved over');
});

test('parcels: trees never land in a car park, a car park is never cut by a street or a park', () => {
  const list = parcels({ size: W.size, trees: T.trees, buildings: blocks.near, spots: [...W.spots, ...W.pockets], roads: T.roads });
  for (const p of list) {
    assert.ok(KINDS.includes(p.kind));
    if (p.kind !== 'lot') continue;
    assert.equal(p.trees, 0);
    for (const [x, z] of [[p.x0, p.z0], [p.x1, p.z0], [p.x0, p.z1], [p.x1, p.z1], [p.x0 + 12, p.z0 + 12]]) assert.ok(toRoad(x, z) >= -1e-9, 'street through a car park');
  }
  assert.deepEqual(list, parcels({ size: W.size, trees: T.trees, buildings: blocks.near, spots: [...W.spots, ...W.pockets], roads: T.roads }), 'the same on every phone');
});

test('cars in the car parks fit their bays and leave the way through open', () => {
  const B = bays(P), cars = T.cars.filter((c) => c.lot && !c.pump);      // (pump: the one at the gas station)
  assert.ok(cars.length > 30 && cars.length < 120, `${cars.length} cars`);
  for (const c of cars) {
    const b = B.find((q) => q.x === c.x && q.z === c.z); assert.ok(b, 'in a bay');
    assert.ok(c.wid < STALL.w - STALL.line && c.len < STALL.d, 'fits between the lines');
    assert.equal(kindAt(P, c.x, c.z), 'lot');
    assert.ok(Math.abs(W.height(c.x, c.z) - c.h) < 1e-6, 'solid');
    const back = c.z - c.dz * (STALL.d / 2 + 2); assert.equal(W.height(c.x, back), 0, 'the aisle behind it is clear');
    for (const o of blocks.near) assert.ok(Math.abs(o.x - c.x) > o.sx / 2 + APRON || Math.abs(o.z - c.z) > o.sz / 2 + APRON, 'clear of the walls');
  }
  for (let i = 0; i < cars.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.abs(cars[i].x - cars[j].x) >= 2.6 || Math.abs(cars[i].z - cars[j].z) >= 5, 'two cars in one bay');
  assert.equal(PARCEL % 24, 0);
});

test('the shader reads the same plan: channel per kind, numbers written as floats', () => {
  assert.match(LOTS_GLSL, /grass.*c \+= s \* on\.r;.*asphalt.*\* on\.g;.*brick.*\* on\.b;/s);
  assert.doesNotMatch(LOTS_GLSL, /undefined|NaN|\$\{/);
});

test('no lawn under a park\'s concrete, anywhere in the city: the grass would grow through it', async () => {
  const { createCity } = await import('../src/citystreets.js'), { groundTiles, clearConcrete, TILE } = await import('../src/lots.js'), { world: w } = createCity(), L = clearConcrete(w.lots, w), G = groundTiles(w); let concrete = 0, lawn = 0;
  for (let i = -G.N; i < G.N; i++) for (let j = -G.N; j < G.N; j++) {
    const k = G.at(i, j), mid = w.spotAt((i + 0.5) * TILE, (j + 0.5) * TILE); assert.ok(k === 2 || k === (mid ? 1 : 0)); if (k) concrete++;
    for (let a = 0.25; a < TILE; a += 0.5) for (let b = 0.25; b < TILE; b += 0.5) { const x = i * TILE + a, z = j * TILE + b, on = kindAt(L, x, z) === 'lawn'; if (on) { lawn++; assert.equal(k, 0, `grass on concrete at ${x} ${z}`); } if (k < 2 && a === b) assert.ok(Math.abs(w.height(x, z, true)) < 1e-3, `a square called flat is not: ${x} ${z}`); }
  }
  assert.ok(concrete > 200, String(concrete)); assert.ok(lawn > 20000, `the lawns are still there: ${lawn / 4} m2`); assert.equal(groundTiles(w), G, 'worked out once');
  assert.match((await import('node:fs')).readFileSync(new URL('../src/render.js', import.meta.url), 'utf8'), /clearConcrete\(this\.world\.lots, w\)/, 'and the ground and the grass are drawn from that plan');
});

test('nothing narrower than a meter and a half is left on the ground, and hardly anything else goes', async () => {
  const { clearConcrete, SLIVER } = await import('../src/lots.js'), { world: w } = createCity(), L = w.lots, area = () => { let s = 0; for (let i = 0; i < L.px.length; i += 4) s += L.px[i] + L.px[i + 1] + L.px[i + 2]; return s / 255 / 4; }, was = area(), parked = bays(L).length; clearConcrete(L, w); const now = area();
  assert.ok(was - now > 20 && was - now < was * 0.08, `${(was - now).toFixed(0)} of ${was.toFixed(0)} m2 went`); assert.equal(bays(L).length, parked, 'every parking bay stays');
  for (let k = 0; k < 3; k++) for (let j = 0; j < L.n; j++) { let sum = 0; for (let i = 0; i <= L.n; i++) { const v = i < L.n ? L.px[(i * L.n + j) * 4 + k] : 0; if (v) sum += v; else { if (sum) assert.ok((sum / 255) * L.cell > SLIVER - 0.1, `${KINDS[k]} ${(sum / 255) * L.cell} m wide`); sum = 0; } } }
});

test('squares with nothing on them are told apart without probing them: the same squares come out', () => {
  const quick = createCity().world, slow = createCity().world; slow.groundTiles = null; slow.levelIn = null; quick.groundTiles = null; const A = groundTiles(quick), B = groundTiles(slow), n = [0, 0, 0]; for (let i = -A.N; i < A.N; i++) for (let j = -A.N; j < A.N; j++) { assert.equal(A.at(i, j), B.at(i, j), `${i}, ${j}`); n[A.at(i, j)]++; } assert.ok(n.every((v) => v > 20), `${n}`);
});
