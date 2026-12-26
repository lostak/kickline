// What you see beyond the edge of the app's city (src/outskirts.js): streets that carry on, blocks between them, and no
// building or paving on a street.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LIFE, OUT, outskirts, outerBlocks } from '../src/outskirts.js';
import { createCity } from '../src/citystreets.js';

const { blocks, town, world } = createCity(), { streets, pads, cells } = blocks.out, S = world.size;
const box = ({ a, b, hw }) => (Math.abs(a.x - b.x) > Math.abs(a.z - b.z) ? [Math.min(a.x, b.x), Math.max(a.x, b.x), a.z - hw, a.z + hw] : [a.x - hw, a.x + hw, Math.min(a.z, b.z), Math.max(a.z, b.z)]);
const over = (p, q) => Math.min(p[1], q[1]) - Math.max(p[0], q[0]) > 1e-6 && Math.min(p[3], q[3]) - Math.max(p[2], q[2]) > 1e-6;
const ways = streets.map(box), own = town.roads.flatMap((r) => r.pts.slice(1).map((b, i) => box({ a: r.pts[i], b, hw: r.hw }))), walls = blocks.ring.map((b) => [b.x - b.sx / 2, b.x + b.sx / 2, b.z - b.sz / 2, b.z + b.sz / 2]);

test('every street that leaves the city goes on, as wide as it was, from where it ended until the haze takes it', () => {
  let n = 0; for (const r of town.roads) for (const p of [r.pts[0], r.pts.at(-1)]) {
    if (Math.max(Math.abs(p.x), Math.abs(p.z)) <= S) continue; n++; const alongX = Math.abs(p.x) > Math.abs(p.z), sign = Math.sign(alongX ? p.x : p.z); let at = Math.abs(alongX ? p.x : p.z);
    while (at < OUT.end) { const q = streets.find((s) => s.hw === r.hw && [s.a, s.b].some((e) => Math.abs((alongX ? e.x : e.z) - at * sign) < 1e-6 && Math.abs((alongX ? e.z : e.x) - (alongX ? p.z : p.x)) < 1e-6) && Math.max(...[s.a, s.b].map((e) => (alongX ? e.x : e.z) * sign)) > at); assert.ok(q, `street ends at ${at}`); at = Math.max(...[q.a, q.b].map((e) => (alongX ? e.x : e.z) * sign)); }
    assert.equal(at, OUT.end);
  }
  assert.ok(n >= 12, `${n} streets lead out`);
});

test('no two pieces of street lie on each other, nor on the city\'s own', () => {
  ways.forEach((p, i) => { ways.forEach((q, j) => { if (j > i) assert.ok(!over(p, q), `${p} on ${q}`); }); own.forEach((q) => assert.ok(!over(p, q), `${p} on the city's ${q}`)); });
});

test('no building and no paving stands on a street, and no building on another or inside the city', () => {
  for (const p of [...walls, ...pads.map((q) => [q.x0, q.x1, q.z0, q.z1])]) for (const q of [...ways, ...own]) assert.ok(!over(p, q), `${p} on the street ${q}`);
  walls.forEach((p, i) => { walls.forEach((q, j) => { if (j > i) assert.ok(!over(p, q), `${p} in ${q}`); }); assert.ok(Math.max(p[0], -p[1], p[2], -p[3]) >= S, `${p} inside the city`); assert.ok(pads.some((q) => p[0] >= q.x0 && p[1] <= q.x1 && p[2] >= q.z0 && p[3] <= q.z1), `${p} is on a paved block`); });
});

test('a skyline: towers behind, lower houses in front, on every side, and about as many as it can carry', () => {
  const B = blocks.ring; assert.ok(B.length >= 70 && B.length <= 105, String(B.length)); assert.ok(B.every((b) => b.far && b.h >= 9 && b.h < 181)); assert.equal(new Set([...blocks.near, ...B].map((b) => b.id)).size, blocks.near.length + B.length, 'every one its own number');
  for (const side of ['n', 's', 'w', 'e']) { const far = (b) => (side === 'n' ? -b.z : side === 's' ? b.z : side === 'w' ? -b.x : b.x), mean = (l) => l.reduce((a, b) => a + b.h, 0) / l.length, first = B.filter((b) => far(b) > S && far(b) < 310), second = B.filter((b) => far(b) > 322); assert.ok(first.length > 6 && second.length > 6, side); assert.ok(mean(second) > mean(first) * 1.8, `${side}: ${mean(first)} then ${mean(second)}`); assert.ok(second.some((b) => b.h > 120), `${side}: a real tower`); }
  assert.deepEqual(outerBlocks(cells), outerBlocks(cells)); assert.deepEqual(outskirts(town.roads, S), blocks.out, 'the same city for everyone');
});

test('cars, lamps and trees along the streets that lead out: on every side, off the roadway or at its curb, nobody in a wall, none in the city', () => {
  const { cars, lamps, trees } = town.out, far = (q) => Math.max(Math.abs(q.x), Math.abs(q.z)), all = [...ways, ...own], inside = (p, b, pad) => p.x > b[0] - pad && p.x < b[1] + pad && p.z > b[2] - pad && p.z < b[3] + pad;
  assert.ok(cars.length > 20 && cars.length <= LIFE.cars && lamps.length > 25 && lamps.length <= LIFE.lamps && trees.length > 25 && trees.length <= LIFE.trees, [cars.length, lamps.length, trees.length].join());
  for (const q of [...cars, ...lamps, ...trees]) assert.ok(far(q) > S && far(q) < LIFE.reach, JSON.stringify(q));
  for (const q of [...lamps, ...trees]) { assert.ok(!all.some((b) => inside(q, b, 0)), 'not on the roadway'); assert.ok(!walls.some((b) => inside(q, b, 0.3)), 'not in a wall'); }
  for (const c of cars) assert.ok(all.some((b) => inside(c, b, -0.9)), 'at the curb, on the road');
  cars.forEach((a, i) => cars.forEach((b, j) => { if (j > i) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 3, 'not in each other'); })); for (const k of ['cars', 'lamps', 'trees']) for (const side of [(q) => q.x, (q) => -q.x, (q) => q.z, (q) => -q.z]) assert.ok(town.out[k].some((q) => side(q) > S) || (k === 'cars' && !streets.some((w) => w.away && w.hw > 4 && side(w.b) > OUT.second)), `${k} on every side`);      // (no parking on a narrow street with a line down its middle)
  assert.ok(!cars.some((c) => world.features.some((f) => f.kind === 'car' && Math.abs((f.bx0 + f.bx1) / 2 - c.x) < 1 && Math.abs((f.bz0 + f.bz1) / 2 - c.z) < 1)), 'nothing of it is solid');
});

test('the ground out there is a city\'s: sidewalks along every street, and lawns, courtyards and car parks between them, never on a street or under a wall', async () => {
  const { outerWalks, outerLots, outerParked } = await import('../src/outskirts.js'), { kindAt } = await import('../src/lots.js'), { createCity } = await import('../src/citystreets.js'), { SIDEWALK_W } = await import('../src/streets.js');
  const c = createCity(), O = c.town.out, W = outerWalks(O, c.town.roads), L = outerLots(O, O.blocks, c.town.roads), wide = (q) => [q.x1 - q.x0, q.z1 - q.z0];
  // each sidewalk lies on its pad, is as wide as one, and lies on no other
  for (const q of W) { assert.ok(O.pads.some((p) => q.x0 >= p.x0 - 1e-6 && q.x1 <= p.x1 + 1e-6 && q.z0 >= p.z0 - 1e-6 && q.z1 <= p.z1 + 1e-6)); assert.ok(Math.abs(Math.min(...wide(q)) - SIDEWALK_W) < 1e-6, String(wide(q))); }
  for (let i = 0; i < W.length; i++) for (let j = 0; j < i; j++) assert.ok(!(W[i].x0 < W[j].x1 - 1e-6 && W[j].x0 < W[i].x1 - 1e-6 && W[i].z0 < W[j].z1 - 1e-6 && W[j].z0 < W[i].z1 - 1e-6), `${i} on ${j}`);
  // both sides of each street that leads out have one
  for (const { a, b, hw, curb, away } of O.streets) if (curb && away && Math.hypot(a.x, a.z) < 390) { const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, l = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l; for (const s of [-1, 1]) { const px = x + nx * s * (hw + 1), pz = z + nz * s * (hw + 1); assert.ok(W.some((q) => px > q.x0 && px < q.x1 && pz > q.z0 && pz < q.z1), `${px}, ${pz}`); } }
  // what is where, by its area
  const n = { lawn: 0, lot: 0, court: 0, slab: 0 }; let all = 0; for (const p of O.pads) for (let x = p.x0 + 1; x < p.x1; x += 4) for (let z = p.z0 + 1; z < p.z1; z += 4) { n[kindAt(L, x, z)]++; all++; }
  for (const k of ['lawn', 'lot', 'court']) assert.ok(n[k] / all > 0.08 && n[k] / all < 0.6, `${k} ${(n[k] / all).toFixed(2)}`);
  for (const b of O.blocks) assert.equal(kindAt(L, b.x, b.z), 'slab'); for (const { a, b } of O.streets) if (Math.max(Math.abs(a.x), Math.abs(a.z)) < 460) assert.equal(kindAt(L, a.x * 0.98 + b.x * 0.02, a.z * 0.98 + b.z * 0.02), 'slab');
  // and a few cars in the bays, on every side, none on another
  const P = outerParked(L, S); assert.equal(P.length, LIFE.bays); for (const q of P) { assert.equal(kindAt(L, q.x, q.z), 'lot'); assert.ok(Math.max(Math.abs(q.x), Math.abs(q.z)) > S && q.h > 1 && q.len > 4); assert.ok(P.every((o) => o === q || Math.hypot(o.x - q.x, o.z - q.z) > 2.6)); }
  assert.equal(new Set(P.map((q) => (Math.abs(q.x) > Math.abs(q.z) ? 'x' + Math.sign(q.x) : 'z' + Math.sign(q.z)))).size, 4);
});
