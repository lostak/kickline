// Kickline City baked light (ao.js) and the Low-quality stand-ins in render.js: AO darkens beside
// rises and nowhere else, baked sun shadows have the right length and side, wood vs concrete surfaces.
import test from 'node:test';
import assert from 'node:assert/strict';
import { heightGrid, aoFromGrid, sunShadow, bakeWorldLight, aoAt, lightRows, shineRows } from '../src/ao.js';
import { createWorld } from '../src/world.js';
import { isWoodAt, blobSize, lieUnder, joinSkirt, WOOD_KINDS, Scene3D } from '../src/render.js';
import * as THREE from '../vendor/three.module.min.js';

const wall = (x, z) => (z >= 0 && z < 1 && x > -10 && x < 10 ? 4 : 0);

test('AO: open flat ground is fully lit, the foot of a wall is darker, and it fades with distance', () => {
  const g = heightGrid(wall, 30, 0.5), ao = aoFromGrid(g);
  const at = (x, z) => ao[Math.floor((z + 30) / 0.5) * g.n + Math.floor((x + 30) / 0.5)];
  assert.equal(at(-25, -25), 1);
  const foot = at(0, -0.4), near = at(0, -2), far = at(0, -8);
  assert.ok(foot < 0.9, `foot ${foot}`);
  assert.ok(foot < near && near < far, `${foot} < ${near} < ${far}`);
  assert.ok(far > 0.97);
  assert.ok(at(0, 0.5) > 0.97, 'top of the wall is open sky');
});

test('baked sun: a 4 m wall under a 15° sun shades ~15 m behind it and nothing on the sun side', () => {
  const g = heightGrid(wall, 30, 0.5), el = (15 * Math.PI) / 180;
  const v = sunShadow(g, { x: 0, y: Math.tan(el), z: -1 }, { step: 1 });
  const at = (x, z) => v[Math.floor((z + 30) / 0.5) * g.n + Math.floor((x + 30) / 0.5)];
  const len = 4 / Math.tan(el);                       // 14.9 m
  assert.equal(at(0, 3), 0); assert.equal(at(0, len - 1), 0);
  assert.equal(at(0, len + 2), 1);
  assert.equal(at(0, -3), 1);
  assert.equal(at(15, 5), 1, 'beside the wall, not behind it');
});

test('the real Kickline City bake: towers shade, open streets do not, texture packs AO + sun', () => {
  const w = createWorld();
  const b = bakeWorldLight(w, { x: 72, y: 24, z: -60 });
  assert.equal(b.data.length, b.n * b.n * 2);
  let shaded = 0; for (let k = 1; k < b.data.length; k += 2) if (b.data[k] < 128) shaded++;
  assert.ok(shaded > 1000, `shaded cells ${shaded}`);
  assert.ok(shaded < b.n * b.n * 0.25, 'most of the city is in the sun');
  const t = w.spot('titan-mega');
  assert.ok(t, 'titan-mega exists');
  assert.ok(aoAt({ data: b.data.filter((_, k) => k % 2 === 0), n: b.n, half: b.half, cell: b.cell }, -240, -240) > 0.95);
});

test('wood vs concrete: mega ramps, minis, halfpipes, vert are skatelite; plazas, bowls, ditches are concrete', () => {
  const w = createWorld();
  const centre = (id) => { const b = w.spot(id).bounds; return [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2]; };
  const woodFrac = (id) => {
    const b = w.spot(id).bounds; let n = 0, k = 0;
    for (let x = b[0]; x <= b[1]; x += 2) for (let z = b[2]; z <= b[3]; z += 2) { n++; if (isWoodAt(w, x, z)) k++; }
    return k / n;
  };
  for (const id of ['mega-ramp', 'mini-ramp', 'superpipe', 'titan-mega']) assert.ok(woodFrac(id) > 0.5, `${id} ${woodFrac(id)}`);
  for (const id of ['harbor-plaza', 'moon-bowl', 'spillway']) assert.equal(woodFrac(id), 0, id);
  assert.ok(WOOD_KINDS.has('Vert'));
  const [vx, vz] = centre('vert-yard'); void vx; void vz;
});

test('contact shadow under the rider widens and fades with height, never vanishes', () => {
  const g = blobSize(0), air = blobSize(3), huge = blobSize(30);
  assert.ok(air.size > g.size && air.opacity < g.opacity);
  assert.ok(huge.opacity >= 0.12 && huge.size <= 2.1);
});

test('city buildings: same seeded layout, never on a spot, real footprints and roof clutter', async () => {
  const { cityBlocks, rooftops, withBuildings } = await import('../src/citylayout.js');
  const w = createWorld();
  const a = cityBlocks(w), b = cityBlocks(w);
  assert.deepEqual(a.near.map((x) => [x.x, x.z, x.h]), b.near.map((x) => [x.x, x.z, x.h]), 'stable between runs');
  assert.ok(a.near.length > 20, `near ${a.near.length}`);
  assert.equal(a.ring.length, 70);
  for (const k of a.near) {
    assert.ok(k.h >= 6 && k.h <= 51 && k.sx >= 10 && k.sx <= 18, `size ${k.sx} h ${k.h}`);
    assert.equal(k.pts.length, 4);
    const area = Math.abs(k.pts.reduce((s, p, i) => { const q = k.pts[(i + 1) % 4]; return s + p.x * q.z - q.x * p.z; }, 0)) / 2;
    assert.ok(Math.abs(area - k.sx * k.sz) < 1e-6, 'footprint matches its size');
    for (const sp of w.spots) {
      const [x0, x1, z0, z1] = sp.bounds;
      const apart = k.x + k.sx / 2 < x0 || k.x - k.sx / 2 > x1 || k.z + k.sz / 2 < z0 || k.z - k.sz / 2 > z1;
      assert.ok(apart, `building ${k.id} overlaps ${sp.id}`);
    }
  }
  for (const k of a.ring) assert.ok(Math.hypot(k.x, k.z) > w.size + 20, 'skyline stays outside the world');
  // heights the light bake marches over: the roof inside a footprint, the ground just outside it
  const k = a.near[0], H = withBuildings(() => 0, a.near);
  assert.equal(H(k.x, k.z), k.h);
  assert.equal(H(k.x + k.sx / 2 + 0.5, k.z), a.near.some((o) => o !== k && Math.abs(k.x + k.sx / 2 + 0.5 - o.x) <= o.sx / 2 && Math.abs(k.z - o.z) <= o.sz / 2) ? H(k.x + k.sx / 2 + 0.5, k.z) : 0);
  const R = rooftops([...a.near, ...a.ring]);
  for (const [x, y, z, sx, sy, sz] of R.ac) {
    const owner = a.near.find((o) => Math.abs(x - o.x) <= o.sx / 2 && Math.abs(z - o.z) <= o.sz / 2);
    assert.ok(owner, 'AC unit sits on a roof');
    assert.ok(Math.abs(y - sy / 2 - owner.h) < 1e-9, 'on the roof, not floating or sunk');
    assert.ok(Math.abs(x - owner.x) + sx / 2 <= owner.sx / 2 && Math.abs(z - owner.z) + sz / 2 <= owner.sz / 2, 'inside the parapet');
  }
  assert.ok(R.crowns.length > 3, `crowns ${R.crowns.length}`);
  for (const c of R.crowns) assert.ok(a.ring.concat(a.near).some((o) => o.h >= 70 && Math.abs(o.x - c[0]) < 1e-9), 'crowns only on tall towers');
});

test('the city bake shades the streets with the buildings: a street cell north of a tower is in shade at golden hour', async () => {
  const { cityBlocks, withBuildings } = await import('../src/citylayout.js');
  const w = createWorld(), { near } = cityBlocks(w);
  const sun = { x: 72, y: 24, z: -60 };
  const plain = bakeWorldLight(w, sun), lit = bakeWorldLight(w, sun, { height: withBuildings((x, z) => w.height(x, z), near) });
  const tall = near.filter((k) => k.h > 20).sort((p, q) => q.h - p.h)[0];
  // a cell just beyond the tower, away from the sun (sun is toward +x, -z)
  const l = Math.hypot(sun.x, sun.z), dx = -sun.x / l, dz = -sun.z / l;
  const px = tall.x + dx * (Math.max(tall.sx, tall.sz) / 2 + 3), pz = tall.z + dz * (Math.max(tall.sx, tall.sz) / 2 + 3);
  const G = (b, x, z) => b.data[(Math.floor((z + b.half) / b.cell) * b.n + Math.floor((x + b.half) / b.cell)) * 2 + 1] / 255;
  if (w.height(px, pz) < 0.1) {
    assert.ok(G(lit, px, pz) < 0.2, `shaded behind the tower: ${G(lit, px, pz)}`);
    assert.ok(G(plain, px, pz) > G(lit, px, pz), 'the buildings made the difference');
  }
  let shadedPlain = 0, shadedLit = 0;
  for (let k = 1; k < lit.data.length; k += 2) { if (plain.data[k] < 128) shadedPlain++; if (lit.data[k] < 128) shadedLit++; }
  assert.ok(shadedLit > shadedPlain * 1.5, `${shadedLit} vs ${shadedPlain} shaded cells`);
});

test('the shadow under you lies on a bank as the bank does, and flat over a ledge', () => {
  const near = (a, b, e) => assert.ok(Math.abs(a - b) < e, `${a} for ${b}`), bank = (x) => (x > 0 ? 4 - Math.sqrt(16 - Math.min(x, 3) ** 2) : 0);      // (a quarter pipe 4 m round)
  for (const x of [-1, 0.5, 1.2, 2]) { const [a, b] = lieUnder(bank, x, 0), [c, d] = lieUnder((u, v) => bank(v), 0, x), want = x > 0 ? x / Math.sqrt(16 - x * x) : 0; near(a, want, 0.03); near(b, 0, 1e-9); near(d, want, 0.03); near(c, 0, 1e-9); }
  assert.deepEqual(lieUnder((x) => (x > 0.1 ? 0.45 : 0), 0, 0), [0, 0]); assert.deepEqual(lieUnder(() => 2, 5, 5), [0, 0]);
});

test('worked out a little at a time it is the very same light, and when the sun moves only its half changes', () => {
  const sun = { x: 72, y: 24, z: -60 }, other = { x: -60, y: 50, z: 20 }, w = createWorld(), whole = bakeWorldLight(w, sun), it = lightRows(w, sun); let n = 0, longest = 0, r; do { const t = performance.now(); r = it.next(); longest = Math.max(longest, performance.now() - t); n++; } while (!r.done);
  assert.ok(n > 500, `${n} steps`); assert.deepEqual(r.value.data, whole.data); const was = r.value.data.slice(), then = bakeWorldLight(w, other).data, s = shineRows(r.value.grid, other, r.value.data); let q, held = true; do { q = s.next(); if (!q.done && r.value.data[1] !== was[1]) held = false; } while (!q.done);
  assert.ok(held, 'nothing is shown half done'); assert.deepEqual(r.value.data, then); let moved = 0; for (let k = 0; k < was.length; k += 2) { assert.equal(r.value.data[k], was[k]); if (r.value.data[k + 1] !== was[k + 1]) moved++; } assert.ok(moved > 1000);
});

test('the city lights up in half a minute even at a frame a second, and at full speed never takes more than about 8 ms of a frame', () => {
  const real = performance.now, w = createWorld(); let clock = 1000; const step = 0.5; performance.now = () => clock;      // (a piece of the work: half a millisecond)
  try {
    for (const [frame, most] of [[1000, 30], [16, 400]]) {
      const sun = new THREE.Vector3(-80, 40, -30); let pieces = 0; const S = { isCity: true, world: w, lightCity: Scene3D.prototype.lightCity, _ao: { world: w, u: { uKAO: { value: null }, uKAOr: { value: { z: 0 } } }, tex: null, sig: 's', want: { sun, sig: 's' }, work: { next() { clock += step; return ++pieces < 1600 ? { done: false } : { done: true, value: { data: new Uint8Array(8), n: 2, half: 1, cell: 1, grid: {} } }; } } } };
      let n = 0, longest = 0; for (; S._ao.u.uKAOr.value.z < 1 && n < 9999; n++) { const t = clock; S.lightCity(); if (n) longest = Math.max(longest, clock - t); clock = t + Math.max(frame, clock - t); } assert.ok(n < most, `${n} frames of ${frame} ms`); assert.ok(longest <= Math.max(8.5, frame * 0.12 + 1), `${longest} ms in a frame of ${frame}`);
    }
  } finally { performance.now = real; }
});

test('the land and the sea past the edge of the map begin where the map ends, not higher or lower', async () => {
  const THREE = await import('../vendor/three.module.min.js'), make = () => new THREE.RingGeometry(1293, 2500, 96, 1).rotateX(-Math.PI / 2);
  // sea at -9 to the south, land that goes up and down to the north, far land at 7.5 (Bondi)
  const sea = (x, z) => (z > 0 ? -9 : null), ground = (x, z) => 20 + x / 100, o = { sea, ground, flat: 7.5 }, g = joinSkirt(make(), o), p = g.attributes.position, n = p.count / 2; assert.equal(n, 97);
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), z = p.getZ(i); assert.ok(Math.abs(Math.hypot(x, z) - 1293) < 1e-2, 'the near row'); assert.ok(Math.abs(Math.hypot(p.getX(i + n), p.getZ(i + n)) - 2500) < 1e-2, 'the far row');
    if (z > 0) for (const k of [i, i + n]) assert.ok(Math.abs(p.getY(k) + 9) < 0.05, 'the sea goes on as high as it is'); else { const d = ground(x, z) - p.getY(i); assert.ok(d >= 0 && d < 0.2, 'the land begins under its own edge'); assert.ok(Math.abs(p.getY(i + n) - 7.5) < 1e-6); }
  }
  // with the hills there only the water is wanted: everything else lies under them
  const q = joinSkirt(make(), { ...o, under: true }).attributes.position; for (let i = 0; i < n * 2; i++) assert.ok(q.getY(i) <= -9 && q.getY(i) > -10);
  const r = joinSkirt(make(), { sea: () => null, ground, flat: 7.5 }).attributes.position; for (let i = 0; i < n; i++) assert.ok(r.getY(i) > 6.9, 'no sea, no hole');
});
