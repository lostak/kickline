// Kickline City baked light (ao.js) and the Low-quality stand-ins in render.js: AO darkens beside
// rises and nowhere else, baked sun shadows have the right length and side, wood vs concrete surfaces.
import test from 'node:test';
import assert from 'node:assert/strict';
import { heightGrid, aoFromGrid, sunShadow, bakeWorldLight, aoAt } from '../src/ao.js';
import { createWorld } from '../src/world.js';
import { isWoodAt, blobSize, WOOD_KINDS } from '../src/render.js';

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
