// Streets at night: the light under a lamp, the light field built from a neighbourhood's lamps, park
// floodlights, and the moon, checked against worked values and real eclipses.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { pool, REACH, ARM, shopGlow, lightField, withLamps, lampAll, lampHalos, setLightField, LAMPS, WARM, WHITE } from '../src/nightlight.js';
import { parkFloods } from '../src/streetscape.js';
import { moonPosition, sunPosition, skyAt, realSky, skyVector } from '../src/sun.js';
import { pointInPoly } from '../src/geo.js';

const px = (f, x, z) => { const c = (2 * f.half) / f.N, i = Math.floor((x + f.half) / c), j = Math.floor((z + f.half) / c), o = (j * f.N + i) * 4; return [...f.px.slice(o, o + 4)]; };
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} vs ${b}`);

test('a lamp\'s pool: 1 underneath, fading all the way, nothing past its reach; taller lamps reach further', () => {
  assert.equal(pool(0, 6), 1);
  let p = 1;
  for (let d = 0.5; d < REACH * 6; d += 0.5) { const e = pool(d, 6); assert.ok(e < p && e > 0, `at ${d}`); p = e; }
  assert.equal(pool(REACH * 6, 6), 0); assert.equal(pool(100, 6), 0);
  near(pool(6, 6), (1 - 1 / REACH ** 2) ** 2 / 2 ** 1.15, 1e-12);        // as far out as it is up
  assert.equal(pool(6, 6), pool(9, 9)); assert.ok(pool(15, 9) > pool(15, 6));
});

test('light field: brightest and warm under the lamp head (over the road, not the pole), floodlights cool, black border', () => {
  const f = lightField({ half: 64, N: 256, lamps: [{ x: 0, z: 0, ax: 1, az: 0, h: 6 }, { x: 0, z: 40, ax: 0, az: 0, h: 9, flood: true }], base: () => 0 });
  const under = px(f, ARM, 0);
  near(under[0], 255, 1); near(under[1] / 255, Math.sqrt(0.71), 0.01); near(under[2] / 255, Math.sqrt(0.42), 0.01);
  assert.ok(px(f, ARM, 0)[0] >= px(f, -ARM, 0)[0] && px(f, ARM + 5, 0)[0] > px(f, ARM - 9, 0)[0]);
  for (const d of [3, 6, 12]) near((px(f, ARM + d, 0)[0] / 255) ** 2, pool(d, 6), 0.03, `${d} m out`);
  const fl = px(f, 0, 40); assert.ok(fl[2] > fl[0], 'floodlights are cool white');
  assert.deepEqual(px(f, -50, -50).slice(0, 3), [0, 0, 0]);
  const edge = lightField({ half: 20, N: 64, lamps: [{ x: 19, z: 0, h: 6 }] });
  for (let i = 0; i < 64; i++) for (const o of [i, 63 * 64 + i, i * 64, i * 64 + 63]) assert.equal(edge.px[o * 4], 0);
});

test('light field: overlapping lamps add up, and the height channel is the ground under them', () => {
  const one = lightField({ half: 40, N: 160, lamps: [{ x: -8, z: 0, h: 6 }] }), two = lightField({ half: 40, N: 160, lamps: [{ x: -8, z: 0, h: 6 }, { x: 8, z: 0, h: 6 }] });
  near((px(two, 0.1, 0.1)[0] / 255) ** 2, pool(Math.hypot(8.25, 0.25), 6) + pool(Math.hypot(7.75, 0.25), 6), 0.01);
  near((px(one, 0.1, 0.1)[0] / 255) ** 2, pool(Math.hypot(8.25, 0.25), 6), 0.01);
  const hill = lightField({ half: 100, N: 256, lamps: [], base: (x) => 50 + x * 0.1 });
  near(hill.y0, 40, 1e-6); near(hill.span, 20, 1e-6);
  for (const x of [-80, -20, 0, 55]) near(hill.y0 + (px(hill, x, 10)[3] / 255) * hill.span, 50 + x * 0.1, 0.12, `ground at ${x}`);
});

test('shopfronts spill light on the pavement outside, homes do not', () => {
  const b = (kind, w = [[0, 0], [20, 0], [20, 10], [0, 10]]) => ({ kind, pts: w.map(([x, z]) => ({ x, z })) });
  for (const w of [undefined, [[0, 10], [20, 10], [20, 0], [0, 0]]]) {       // either way round
    const s = b('shop', w), g = shopGlow([s]);
    assert.equal(g.length, 4 + 2 + 4 + 2);
    for (const p of g) { assert.ok(!pointInPoly(p.x, p.z, s.pts)); const dx = Math.max(-p.x, 0, p.x - 20), dz = Math.max(-p.z, 0, p.z - 10); near(Math.hypot(dx, dz), 1.1, 1e-9); }
  }
  assert.equal(shopGlow([b('home')]).length, 0);
});

test('park floodlights stand round the outside facing in, evenly, never where something is, never at an unlit park', () => {
  const poly = [[-20, -20], [30, -20], [30, 20], [-30, 20], [-30, -20]].map(([x, z]) => ({ x, z }));      // 200 m round
  const fl = parkFloods(poly);
  assert.equal(fl.length, 7);
  for (const l of fl) {
    assert.ok(!pointInPoly(l.x, l.z, poly) && pointInPoly(l.x + l.ax * 2, l.z + l.az * 2, poly), 'outside, facing in');
    near(Math.max(Math.abs(l.x) - 30, Math.abs(l.z) - 20), 1.3, 1e-6); near(Math.hypot(l.ax, l.az), 1, 1e-9); assert.equal(l.flood, true);
  }
  assert.deepEqual(parkFloods([...poly].reverse()).length, 7);
  assert.equal(parkFloods(poly, { lit: 'no' }).length, 0);
  assert.ok(parkFloods(poly, { ok: (x) => x < 0 }).every((l) => l.x < 0));
  assert.equal(parkFloods(poly.map((p) => ({ x: p.x * 20, z: p.z * 20 }))).length, 10);
});

test('the moon: covers the sun at the Aug 12 2026 total eclipse, full at the Mar 3 2026 lunar eclipse', () => {
  const t = new Date('2026-08-12T17:46:00Z'), m = moonPosition(t, 65.2, -25.2), s = sunPosition(t, 65.2, -25.2);
  const a = skyVector(m.elev, m.az), b = skyVector(s.elev, s.az), sep = Math.acos(Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z)) * 180 / Math.PI;
  assert.ok(sep < 0.6, `${sep.toFixed(2)} degrees apart`); assert.ok(m.illum < 0.001);
  const f = new Date('2026-03-03T11:34:00Z'); assert.ok(moonPosition(f, 0, -170).illum > 0.999);
  near(moonPosition(f, 0, -170).elev + sunPosition(f, 0, -170).elev, 0, 1.6, 'opposite the sun');
  near(moonPosition(new Date('2026-02-24T12:28:00Z'), 0, 0).illum, 0.5, 0.02, 'first quarter');
});

test('stars come out only once the sky is dark, and the lit side of the moon faces the sun', () => {
  assert.equal(skyAt(20).stars, 0); assert.equal(skyAt(-4).stars, 0); assert.equal(skyAt(-18).stars, 1); near(skyAt(-8).stars, 0.5, 1e-9);
  const noon = realSky(new Date('2026-08-12T20:00:00Z'), 34, -118); assert.equal(noon.moon.show, 0);
  // evening first quarter in the north: sun gone down in the west (right of the moon, looking south): the same side all night
  const q = realSky(new Date('2026-02-25T03:00:00Z'), 34, -118), l = realSky(new Date('2026-03-10T13:00:00Z'), 34, -118);
  assert.ok(q.moon.show > 0.9 && l.moon.show > 0.9); assert.notEqual(q.moon.side, l.moon.side, 'waxing and waning moons are lit on opposite sides');
});

test('every lit material gets the lamps once, keeps its own look, and different looks never share a program', () => {
  const a = new THREE.MeshStandardMaterial(), b = new THREE.MeshStandardMaterial(), basic = new THREE.MeshBasicMaterial();
  b.onBeforeCompile = (sh) => { sh.fragmentShader += '//tint'; };
  const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BufferGeometry(), a), new THREE.Mesh(new THREE.BufferGeometry(), [b, basic]));
  lampAll(g); lampAll(g);
  const sh = { uniforms: {}, fragmentShader: 'void main(){\n#include <lights_fragment_end>\n}' }; b.onBeforeCompile(sh);
  assert.equal(sh.fragmentShader.split('float kLn =').length, 2, 'once'); assert.ok(sh.fragmentShader.endsWith('//tint'));
  assert.equal(sh.uniforms.uLampK, LAMPS.k);
  assert.notEqual(a.customProgramCacheKey(), b.customProgramCacheKey()); assert.ok(!basic.userData.lamps);
  const c = new THREE.MeshStandardMaterial(); withLamps(c); assert.equal(a.customProgramCacheKey(), c.customProgramCacheKey());
});

test('one glow draw for all the lamps, off until dark; no lamps, no field', () => {
  assert.equal(lampHalos([]), null);
  const h = lampHalos([{ x: 1, y: 6, z: 2 }, { x: 3, y: 9, z: 4, flood: true }]);
  assert.equal(h.geometry.attributes.position.count, 2); assert.equal(h.visible, false);
  setLightField(lightField({ half: 10, N: 16, lamps: [] })); assert.equal(LAMPS.box.value.x, 10);
  setLightField(null); assert.equal(LAMPS.tex.value.image.width, 1);
});

test('the field adds up exactly what each lamp gives, to the last step of brightness', () => {
  const lamps = [{ x: -9, z: 4, ax: 1, az: 0, h: 6 }, { x: 14, z: -11, ax: 0, az: 1, h: 7.5 }, { x: 3, z: 12, ax: 0, az: 0, h: 14, flood: true }];
  const f = lightField({ lamps, half: 60, N: 200 }), cell = 120 / 200;
  for (let j = 1; j < 199; j += 3) for (let i = 1; i < 199; i += 3) {
    const o = (j * 200 + i) * 4, x = (i + 0.5) * cell - 60, z = (j + 0.5) * cell - 60;
    // red (warm lamps have the whole of it): against the pool formula itself
    let e = 0; for (const l of lamps) e += pool(Math.hypot(x - l.x - l.ax * ARM, z - l.z - l.az * ARM), l.h) * (l.flood ? 0.62 * WHITE[0] : WARM[0]);
    near(f.px[o], 255 * Math.sqrt(Math.min(1, e)), 1.01, `at ${i},${j}`);
  }
});

test('the field is worked out only once the lamps come on', async () => {
  const { Scene3D } = await import('../src/render.js');
  let n = 0; const s = { isCity: false, halos: null, lampField: () => { n++; return lightField({ half: 10, N: 16, lamps: [] }); } }, s0 = s.lampField;
  Scene3D.prototype.setLamps.call(s, 0); assert.equal(n, 0, 'nothing by day');
  Scene3D.prototype.setLamps.call(s, 0.4); Scene3D.prototype.setLamps.call(s, 1); assert.equal(n, 1); assert.equal(LAMPS.box.value.x, 10);
  // a park opened at night: it waits its turn after the first frame, and is still done just once
  setLightField(null); n = 0; const o = { isCity: false, halos: null, opening: true, townSteps: null, lampField: s0 };
  Scene3D.prototype.setLamps.call(o, 1); Scene3D.prototype.setLamps.call(o, 1); assert.equal(n, 0, 'not while opening'); assert.equal(LAMPS.k.value > 0, true);
  o.opening = false; for (const f of o.townSteps) f(); assert.equal(n, 1); assert.equal(LAMPS.box.value.x, 10);
  setLightField(null); LAMPS.k.value = 0;
});

test('lamps beyond the edge light their street too, and the pools inside stay as fine and as bright', async () => {
  const { fieldFor } = await import('../src/nightlight.js'), { createCity } = await import('../src/citystreets.js'), c = createCity(), O = c.town.out.lamps, half = c.world.size + 12;
  assert.deepEqual(fieldFor(half), { half, N: 512 }); const F = fieldFor(half, O); assert.ok(O.length > 20 && O.every((l) => Math.abs(l.x) < F.half - 20 && Math.abs(l.z) < F.half - 20)); assert.ok(F.N <= 768 && 2 * F.half / F.N < 1.15, `${2 * F.half / F.N} m a step`);
  const a = lightField({ lamps: c.town.lamps, half }), b = lightField({ lamps: c.town.lamps.concat(O), ...F }), at = (f, x, z) => f.px[(Math.floor((z + f.half) / (2 * f.half) * f.N) * f.N + Math.floor((x + f.half) / (2 * f.half) * f.N)) * 4];
  for (const l of O) assert.ok(at(b, l.x + l.ax * 2, l.z + l.az * 2) > 150, `${l.x}, ${l.z}`);
  const S = shopGlow(c.town.out.shops), lit = lightField({ lamps: c.town.lamps.concat(O), buildings: c.town.out.shops, ...F }); assert.ok(S.length > 200); for (const q of S) assert.ok(Math.abs(q.x) > c.world.size - 20 || Math.abs(q.z) > c.world.size - 20); assert.ok(S.every((q) => at(lit, q.x, q.z) > 100), 'and so do the shop windows out there');
  let off = 0, n = 0; for (const l of c.town.lamps) if (Math.abs(l.x) < 200 && Math.abs(l.z) < 200) { n++; off += Math.abs(at(a, l.x + l.ax * 2, l.z + l.az * 2) - at(b, l.x + l.ax * 2, l.z + l.az * 2)); } assert.ok(n > 20 && off / n < 8, `${off / n} of 255`);
});
