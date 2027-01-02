// Kickline City's streets: clear of every spot, solid where they should be, driven and walked properly,
// and the skating inside the spots exactly as it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCity, corridor, cityWays } from '../src/citystreets.js';
import { createWorld } from '../src/world.js';
import { flatPatches, dropUnused } from '../src/citylayout.js';
import { roadNet, Traffic } from '../src/drive.js';
import { footNet, pavement, People } from '../src/people.js';

const city = createCity(), { world: W, town: T, blocks } = city;
const inBounds = (b, x, z) => x > b[0] && x < b[1] && z > b[2] && z < b[3];
const spotAt = (x, z) => W.spots.find((s) => inBounds(s.bounds, x, z));
const segs = T.roads.flatMap((r) => r.pts.slice(1).map((b, i) => ({ r, a: r.pts[i], b })));
const toRoad = (x, z) => Math.min(...segs.map(({ r, a, b }) => { const vx = b.x - a.x, vz = b.z - a.z, k = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz))); return Math.hypot(a.x + vx * k - x, a.z + vz * k - z) - r.hw; }));

test('no street or sidewalk touches a spot or a building', () => {
  assert.equal(T.roads.length, cityWays().length);
  for (const { r, a, b } of segs) {
    const k = corridor(r), kx = a.x === b.x ? k : 0, kz = k - kx, x0 = Math.min(a.x, b.x) - kx, x1 = Math.max(a.x, b.x) + kx, z0 = Math.min(a.z, b.z) - kz, z1 = Math.max(a.z, b.z) + kz;
    for (const s of W.spots) { const q = s.bounds; assert.ok(x1 <= q[0] || x0 >= q[1] || z1 <= q[2] || z0 >= q[3], `street ${r.id} runs into ${s.id}`); }
    for (const q of blocks.near) assert.ok(x1 <= q.x - q.sx / 2 || x0 >= q.x + q.sx / 2 || z1 <= q.z - q.sz / 2 || z0 >= q.z + q.sz / 2, `street ${r.id} runs into building ${q.id}`);
  }
});

test('the spots skate exactly as before: same ground, same rails, inside every one', () => {
  const old = createWorld();
  for (const s of W.spots) {
    const [x0, x1, z0, z1] = s.bounds;
    for (let x = x0; x <= x1; x += 1.3) for (let z = z0; z <= z1; z += 1.3) assert.equal(W.height(x, z), old.height(x, z), `${s.id} at ${x},${z}`);
    assert.equal(s.rails.length, old.spot(s.id).rails.length);
  }
  const rails = (w) => w.rails.filter((r) => r.pts.every((p) => w.spots.some((s) => inBounds(s.bounds, p[0], p[2])))).length;
  assert.equal(rails(W), rails(old));
});

test('no building, near or on the skyline, stands on a spot or (skyline) inside the city', () => {
  for (const b of [...blocks.near, ...blocks.ring]) for (const s of W.spots) {
    const q = s.bounds;
    assert.ok(b.x + b.sx / 2 <= q[0] || b.x - b.sx / 2 >= q[1] || b.z + b.sz / 2 <= q[2] || b.z - b.sz / 2 >= q[3], `building ${b.id} stands on ${s.id}`);
  }
  for (const b of blocks.ring) assert.ok(Math.max(Math.abs(b.x) - b.sx / 2, Math.abs(b.z) - b.sz / 2) >= W.size, `skyline tower ${b.id} is inside the city`);
  const N = blocks.near;
  for (let i = 0; i < N.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.abs(N[i].x - N[j].x) >= (N[i].sx + N[j].sx) / 2 || Math.abs(N[i].z - N[j].z) >= (N[i].sz + N[j].sz) / 2, 'buildings do not overlap');
  assert.ok(N.length > 120, `a city, not a few blocks: ${N.length}`);
});

test('buildings are solid, curbs are curb high, the road is flat', () => {
  for (const b of blocks.near) assert.ok(Math.abs(W.height(b.x, b.z) - b.h) < 1e-9);
  const walk = T.streets.filter((s) => s.kind === 'sidewalk');
  assert.ok(walk.length > 60, `sidewalks ${walk.length}`);
  for (const s of walk) { const x = s.pts.reduce((a, p) => a + p.x, 0) / 4, z = s.pts.reduce((a, p) => a + p.z, 0) / 4; assert.ok(W.height(x, z) >= 0.139, 'sidewalk height'); }
  for (const { a, b } of segs) for (let k = 0.05; k < 1; k += 0.1) { const x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k; if (Math.abs(x) < 240 && Math.abs(z) < 240) assert.equal(W.height(x, z), 0, `middle of the road at ${x},${z}`); }
  assert.ok(T.streets.some((s) => s.kind === 'ramp'), 'curb ramps at the crossings');
});

test('lamps, signals, signs, hydrants and trees are off the road, off the spots and out of the walls', () => {
  const walls = (x, z, pad) => blocks.near.some((b) => Math.abs(x - b.x) < b.sx / 2 + pad && Math.abs(z - b.z) < b.sz / 2 + pad);
  const all = { lamps: T.lamps, signals: T.traffic.signals, signs: T.traffic.signs, hydrants: T.furniture.hydrants, bins: T.furniture.bins, trees: T.trees };
  for (const [name, list] of Object.entries(all)) {
    assert.ok(list.length >= 10, `${name}: ${list.length}`);
    for (const p of list) { assert.ok(!spotAt(p.x, p.z) || p.set === 'planter', `${name} on a spot`); assert.ok(toRoad(p.x, p.z) > 0.1, `${name} on the road`); assert.ok(!walls(p.x, p.z, name !== 'trees' ? 0 : p.street ? p.r * 0.8 : 3), `${name} in a wall`); }
  }
  for (const c of T.cars) { assert.ok(!spotAt(c.x, c.z)); assert.ok(c.lot ? toRoad(c.x, c.z) > 3 : toRoad(c.x, c.z) < 0, 'parked at the curb, on the street, or in a car park off it'); }
});

test('two minutes of traffic: cars keep moving, on the streets, never across a spot', () => {
  const net = roadNet(T.roads, { R: W.size - 8, signals: T.traffic.signals, signs: T.traffic.signs });
  const tr = new Traffic(net, { count: 18, seed: 5, focus: { x: 0, z: 0 } });
  let moved = 0, n = 0, far = -9;
  for (let i = 0; i < 2400; i++) {
    tr.step(0.05, { t: i * 50, riders: [], focus: { x: 0, z: 0 } });
    if (i % 10) continue;
    for (const c of tr.cars) { n++; if (c.v > 1) moved++; far = Math.max(far, toRoad(c.x, c.z)); assert.ok(!spotAt(c.x, c.z), 'a car drove through a spot'); }
  }
  assert.ok(tr.cars.length >= 12, `cars ${tr.cars.length}`);
  assert.ok(moved / n > 0.5, `moving ${(moved / n).toFixed(2)} of the time`);
  assert.ok(far < 0, `centre of a car is always on a street (${far.toFixed(2)} m)`);
});

test('two minutes of people: on foot, off the spots, never through a wall', () => {
  const net = footNet(T.roads, { R: 210, signals: T.traffic.signals, paved: pavement(T.streets), blocked: (x, z) => blocks.near.some((b) => Math.abs(x - b.x) < b.sx / 2 && Math.abs(z - b.z) < b.sz / 2) });
  const P = new People(net, { count: 22, seed: 5, focus: { x: 0, z: 0 } }); let went = 0;
  for (let i = 0; i < 2400; i++) {
    const was = P.folk.map((f) => [f.x, f.z]);
    P.step(0.05, { t: i * 50, riders: [], cars: [], focus: { x: 0, z: 0 } });
    P.folk.forEach((f, k) => { const d = was[k] ? Math.hypot(f.x - was[k][0], f.z - was[k][1]) : 0; if (d < 1) went += d; });
    if (i % 10 === 0) for (const f of P.folk) { assert.ok(!spotAt(f.x, f.z), 'somebody walked onto a spot'); assert.ok(!blocks.near.some((b) => Math.abs(f.x - b.x) < b.sx / 2 && Math.abs(f.z - b.z) < b.sz / 2), 'somebody walked into a wall'); }
  }
  assert.ok(P.folk.length >= 15 && went / P.folk.length > 40, `people ${P.folk.length}, ${(went / P.folk.length).toFixed(0)} m each`);
});

test('everyone in a party gets the same city', () => {
  const b = createCity(), pick = (c) => JSON.stringify([c.town.roads, c.town.lamps, c.town.cars, c.town.trees, c.town.traffic, c.blocks]);
  assert.equal(pick(b), pick(city));
});

for (const [n, res, K] of [[41, 0.25, 10], [25, 10 / 24, 4], [21, 0.5, 4], [17, 0.625, 4]]) test(`flat ground takes few triangles, curved ground all of them, and no cracks (${n - 1} cells a tile)`, () => {
  const M = (n - 1) / K, all = 2 * (n - 1) ** 2, plane = 4 * M * K + 4 * M * (M - 1);      // a whole rim, one triangle to a side inside
  const mesh = (f) => {
    const d = { pos: [], nor: [], uv: [], wood: [], idx: [] };
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const x = a * res, z = b * res; d.pos.push(x, f(x, z), z); const e = 0.05, nx = f(x - e, z) - f(x + e, z), nz = f(x, z - e) - f(x, z + e), l = Math.hypot(nx, 2 * e, nz); d.nor.push(nx / l, 2 * e / l, nz / l); d.wood.push(0); d.uv.push(x / 4, z / 4); }
    flatPatches(d, 0, n, K);
    return d;
  };
  const check = (d, f, tris) => {
    assert.equal(d.idx.length / 3, tris);
    let area = 0; const edges = new Map();
    for (let i = 0; i < d.idx.length; i += 3) {
      const [p, q, r] = d.idx.slice(i, i + 3).map((k) => d.pos.slice(k * 3, k * 3 + 3));
      const cr = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]);
      assert.ok(cr > 0, 'faces up'); area += cr / 2;
      const m = [0, 1, 2].map((k) => (p[k] + q[k] + r[k]) / 3); assert.ok(Math.abs(m[1] - f(m[0], m[2])) < 0.02, 'on the ground');
      for (const [u, v] of [[0, 1], [1, 2], [2, 0]]) { const s = [d.idx[i + u], d.idx[i + v]].sort((x, y) => x - y).join(); edges.set(s, (edges.get(s) || 0) + 1); }
    }
    assert.ok(Math.abs(area - 100) < 1e-6, `covers the square once: ${area}`);
    // every inner edge is shared by exactly two triangles: no crack, no overlap
    for (const [s, c] of edges) { const [u, v] = s.split(',').map(Number), rim = [0, n - 1].some((e) => (Math.floor(u / n) === e && Math.floor(v / n) === e) || (u % n === e && v % n === e)); assert.equal(c, rim ? 1 : 2, 'edge ' + s); }
  };
  assert.ok(plane < all * 0.45); check(mesh(() => 0), () => 0, plane);
  // dropping the unused points moves no triangle, and leaves only points in use
  const full = mesh(() => 0), lean = dropUnused(full), at = (d, k, q, m) => [...d[q].slice(d.idx[k] * m, d.idx[k] * m + m)].map(Math.fround);
  for (let k = 0; k < full.idx.length; k++) for (const [q, m] of [['pos', 3], ['nor', 3], ['uv', 2], ['wood', 1]]) assert.deepEqual(at(lean, k, q, m), at(full, k, q, m));
  assert.equal(new Set(lean.idx).size, lean.pos.length / 3); assert.ok(lean.pos.length < full.pos.length * 0.55, `${lean.pos.length / 3} of ${full.pos.length / 3} points`);
  const ramp = (x) => x * 0.5; check(mesh(ramp), ramp, plane);
  const curve = (x) => 0.05 * x * x; check(mesh(curve), curve, all);
  const half = (x) => (x > 5 ? 0.05 * (x - 5) ** 2 : 0); const h = mesh(half);
  assert.ok(h.idx.length / 3 > plane && h.idx.length / 3 < all); check(h, half, h.idx.length / 3);
});
