// Real water (src/water.js): what the map tiles say is water, how far from the shore each spot is, the
// levelled ground under it, and riding in. Worked shapes with known answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { waterFromTiles, waterField, waterBase, floodWorld, inWater, wavePatch, withWater, KINDS, SHORE, LAP, HARBOUR_PIERS } from '../src/water.js';
import { makeFrame, lonToPx, latToPx, pxToLon, pxToLat } from '../src/geo.js';
import { placeWater } from '../src/place.js';
import { World } from '../src/world.js';
import { SparkPool } from '../src/sparks.js';

const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} vs ${b}`);
const ring = (w) => ({ pts: w.map(([x, z]) => ({ x, z })), cut: w.map(() => false) });
const box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const poly = (kind, ...rs) => ({ kind, rings: rs.map(ring) });

test('distance from the shore: a lake 100 x 60 m with an island, right to 10 cm', () => {
  const f = waterField({ polys: [poly(0.35, box(-50, -30, 50, 30), box(-10, -8, 10, 8))] }, { half: 100, N: 256 });
  near(f.depth(-40, 0), 10, 0.1); near(f.depth(0, 25), 5, 0.1); near(f.depth(-55, 0), -5, 0.1); near(f.depth(0, 40), -10, 0.1);
  near(f.depth(-53, -34), -5, 0.35, 'corner');
  near(f.depth(0, 0), -8, 0.45, 'island'); near(f.depth(0, 12), 4, 0.1);
  near(f.depth(-30, 0), SHORE, 0.1, 'far out is capped'); near(f.depth(90, 90), -SHORE, 1e-6);
  near(f.share, (100 * 60 - 20 * 16) / 40000, 0.004); assert.equal(f.bodies, 1);
  // the same numbers in the picture the shader reads
  const c = 200 / 256, i = Math.round((-40 + 100) / c - 0.5), j = Math.round(100 / c - 0.5), px = f.px[(j * 256 + i) * 2];
  near((px / 255 - 0.5) * 2 * SHORE, f.depth((i + 0.5) * c - 100, (j + 0.5) * c - 100), 0.07); near(f.px[(j * 256 + i) * 2 + 1] / 255, 0.35, 0.003);
});

test('two mapped halves of a river join without a shore between; streets, piers, buildings and the park stay dry', () => {
  const halves = [poly(0.6, box(-80, -20, 0, 20)), poly(0.6, box(0, -20, 80, 20))];
  const f = waterField({ polys: halves }, { half: 100, N: 256 });
  assert.equal(f.bodies, 1); near(f.depth(0, 0), SHORE, 0.3, 'the join is open water');
  const g = waterField({ polys: halves, piers: [box(-40, -20, -30, 5).map(([x, z]) => ({ x, z }))], pierLines: [[{ x: 60, z: -20 }, { x: 60, z: 0 }]] },
    { half: 100, N: 256, dry: { segs: [{ a: { x: 20, z: -40 }, b: { x: 20, z: 40 }, pad: 5 }], polys: [box(-70, 0, -55, 30).map(([x, z]) => ({ x, z }))] } });
  for (const [x, z, m] of [[-35, -5, 'pier'], [20, 0, 'street'], [23, 10, 'street edge'], [-62, 10, 'park'], [60, -10, 'jetty']]) assert.ok(g.depth(x, z) < 0, m);
  near(g.depth(30, 0), 5, 0.2, 'beside the street'); assert.ok(g.depth(-10, 0) > 9);
  assert.equal(waterField({ polys: [] }, { half: 100 }), null);
});

test('the ground is level in the water at the low side of its banks, slopes up over the bank, and is untouched beyond', () => {
  const base = (x, z) => 5 + 0.02 * z + (Math.abs(z) < 20 ? 3 * Math.sin(x) : 0);           // lumpy data under the river
  const f = waterField({ polys: [poly(0.6, box(-150, -20, 150, 20))] }, { half: 100, N: 256, base });
  const lvl = f.level(0, 0); assert.ok(lvl < 5 - 0.02 * 20 + 0.1 && lvl > 5 - 0.02 * 24 - 0.5, `level ${lvl}`);
  const b = waterBase(base, f);
  for (const x of [-60, -3, 0, 44]) for (const z of [-15, 0, 15]) near(b(x, z), lvl, 1e-6);
  assert.equal(b(0, 20 + LAP + 1), base(0, 20 + LAP + 1)); assert.equal(b(10, -60), base(10, -60));
  let p = b(5, 20); for (let z = 20.5; z < 24; z += 0.5) { const h = b(5, z); assert.ok(h >= p - 1e-9 && h <= base(5, z) + 1e-9); p = h; }
});

test('riding in: only on the ground, past the edge, and not up on something; dry land never', () => {
  const f = waterField({ polys: [poly(1, box(20, -100, 200, 100))] }, { half: 100, N: 256 });
  const w = new World([], { base: null, size: 90, extra: [] });
  assert.equal(inWater(w, { x: 50, y: 0, z: 0 }), false, 'no water known yet');
  assert.equal(floodWorld(w, f), true); assert.equal(floodWorld(w, f), false, 'once');
  const y = w.height(50, 0); assert.ok(y < 0);
  assert.equal(inWater(w, { x: 50, y, z: 0 }), true); assert.equal(inWater(w, { x: 50, y, z: 0 }, false), false, 'in the air over it');
  assert.equal(inWater(w, { x: 50, y: y + 2, z: 0 }), false, 'on a deck above it');
  assert.equal(inWater(w, { x: 20.6, y: w.height(20.6, 0), z: 0 }), false, 'wheels at the edge'); assert.equal(inWater(w, { x: 0, y: 0, z: 0 }), false);
});

test('map tiles: polygons land where they are, tile cuts are not shores, dry river beds and tunnels are left out', () => {
  const lat = 34, lon = -118.5, z = 14, f = makeFrame(lat, lon, 0.4), tx = Math.floor(lonToPx(lon, z) / 256), ty = Math.floor(latToPx(lat, z) / 256);
  const sq = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d], [a, b]];
  const feat = (cls, r, more = {}) => ({ type: 3, props: { class: cls, ...more }, rings: [r] });
  const tiles = [
    { z, x: tx, y: ty, layers: { water: { extent: 4096, features: [feat('ocean', sq(3000, 1000, 4160, 2000)), feat('river', sq(0, 0, 50, 50), { intermittent: 1 }), feat('river', sq(0, 0, 50, 50), { brunnel: 'tunnel' }), feat('swimming_pool', sq(500, 500, 520, 510))] }, transportation: { extent: 4096, features: [feat('pier', sq(3100, 1000, 3120, 1400)), feat('primary', sq(0, 0, 9, 9))] } } },
    { z, x: tx + 1, y: ty, layers: { water: { extent: 4096, features: [feat('ocean', sq(-64, 1000, 800, 2000))] } } },
  ];
  const w = waterFromTiles(tiles, f);
  assert.deepEqual(w.polys.map((p) => p.kind), [KINDS.ocean, KINDS.swimming_pool, KINDS.ocean]); assert.equal(w.piers.length, 1);
  assert.deepEqual(w.polys[0].rings[0].cut, [false, true, false, false], 'the side past the tile edge');
  const p = w.polys[0].rings[0].pts[0], g = f.toGeo(p.x, p.z);
  near((lonToPx(g.lon, z) / 256 - tx) * 4096, 3000, 0.01); near((latToPx(g.lat, z) / 256 - ty) * 4096, 1000, 0.01);
  // across the tile seam the sea is open water
  const seam = f.toLocal(pxToLat((ty + 1500 / 4096) * 256, z), pxToLon((tx + 1) * 256, z)), F = waterField(w, { half: 2600, N: 1024 });
  if (Math.max(Math.abs(seam.x), Math.abs(seam.z)) < 2500) near(F.depth(seam.x, seam.z), SHORE, 0.01);
  // a harbour full of piers has no surf
  tiles[0].layers.transportation.features = [...Array(HARBOUR_PIERS + 1)].map((_, i) => feat('pier', sq(3100 + i * 30, 1000, 3110 + i * 30, 1400)));
  assert.ok(waterFromTiles(tiles, f).polys.every((q) => q.kind <= KINDS.river));
});

test('placeWater keeps the park, its buildings and the streets out of the water, and never throws', () => {
  const f = makeFrame(34, -118.5, 0), z = 14, E = 4096;
  const tx = Math.floor(lonToPx(-118.5, z) / 256), ty = Math.floor(latToPx(34, z) / 256), tiles = [{ z, x: tx, y: ty, layers: { water: { extent: E, features: [{ type: 3, props: { class: 'lake' }, rings: [[[0, 0], [E, 0], [E, E], [0, E], [0, 0]]] }] } } }];
  const sq = (x0, z0, x1, z1) => box(x0, z0, x1, z1).map(([x, z2]) => ({ x, z: z2 }));
  const lvl = { frame: f, poly: sq(-20, -15, 20, 15), buildings: [{ pts: sq(40, 40, 60, 60) }], roads: [{ hw: 4, pts: [{ x: -200, z: -40 }, { x: 200, z: -40 }] }], world: { base: null } };
  const w = placeWater(lvl, tiles, { R: 800, radius: 260 });
  for (const [x, z2] of [[0, 0], [19, 14], [50, 50], [100, -40], [0, -35]]) assert.ok(w.depth(x, z2) < 0, `dry at ${x},${z2}`);
  assert.equal(placeWater(lvl, [], { R: 800, radius: 260 }), null);
});

test('the ripple tile repeats without a seam and has no slope on average', () => {
  const { px, N } = wavePatch(64); let sx = 0, step = 0, wrap = 0;
  for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) { sx += px[(j * N + i) * 4]; if (i) step = Math.max(step, Math.abs(px[(j * N + i) * 4 + 2] - px[(j * N + i - 1) * 4 + 2])); } wrap = Math.max(wrap, Math.abs(px[j * N * 4 + 2] - px[(j * N + N - 1) * 4 + 2])); }
  near(sx / (N * N), 127.5, 1.5); assert.ok(wrap <= step + 1, `seam ${wrap} vs neighbours ${step}`);
});

test('the water reaches the shader in every place it has to, on a plain and a photo ground', () => {
  const m = withWater(new THREE.MeshStandardMaterial()), sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  m.onBeforeCompile(sh);
  for (const k of ['kFoam = open', 'mix(0.1, 0.32, kFar)', 'vec4(kWn, 0.0)', 'vec3 kSky =', 'uniform vec3 uSkyHor', 'vec3 kSkyline(']) assert.equal(sh.fragmentShader.split(k).length, 2, k);
  assert.match(sh.vertexShader, /varying vec3 vWp;/); assert.match(sh.vertexShader, /vWp = \(modelMatrix/);
  assert.ok(sh.fragmentShader.indexOf('float kW') < sh.fragmentShader.indexOf('uWaterBox.z > 0.5')); assert.match(m.customProgramCacheKey(), /^water\|/);
});

test('a splash: every drop goes up and out, and is gone within a second', () => {
  const p = new SparkPool(40); p.splash({ x: 5, y: 1, z: -3 });
  for (let i = 0; i < 40; i++) { assert.ok(p.vel[i * 3 + 1] > 2); assert.ok(p.vel[i * 3] * (p.pos[i * 3] - 5) + p.vel[i * 3 + 2] * (p.pos[i * 3 + 2] + 3) > 0); }
  assert.equal(p.update(0.1), 40); for (let t = 0; t < 1; t += 0.1) p.update(0.1); assert.equal(p.update(0.01), 0);
});
