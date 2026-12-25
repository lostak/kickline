// Shortcuts taken while a park loads and while its street moves must give exactly what the long way gives.
import { KINDS, kindOf } from '../src/carkinds.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { overAny, assembleLevel } from '../src/place.js';
import { polyFeature, featureHeight } from '../src/world.js';
import { pointInPoly } from '../src/geo.js';
import { nearestOn } from '../src/rails.js';
import { decode } from '../src/mvt.js';
import { wavePatch } from '../src/water.js';
import { streetSide } from '../src/facade.js';
import { TrafficView, LIFT } from '../src/trafficview.js';
import { Scene3D } from '../src/render.js';
import { PeopleView, FAR, HOP } from '../src/peopleview.js';

const dice = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const toLine = (x, z, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))); return { t, d: Math.hypot(a.x + dx * t - x, a.z + dz * t - z) }; };

test('buildings by squares: the same answer as asking every one', () => {
  const R = dice(5), polys = [];
  for (let i = 0; i < 160; i++) { const x = R() * 400 - 200, z = R() * 400 - 200, w = 4 + R() * 40, d = 4 + R() * 40, a = R() * 3, c = Math.cos(a), s = Math.sin(a); polys.push(polyFeature([[-w, -d], [w, -d], [w * 0.3, d], [-w, d]].map(([p, q]) => ({ x: x + (p * c - q * s) / 2, z: z + (p * s + q * c) / 2 })), 8)); }
  const over = overAny(polys); let yes = 0;
  for (let i = 0; i < 8000; i++) { const x = R() * 500 - 250, z = R() * 500 - 250, want = polys.some((f) => featureHeight(f, x, z) !== null); if (want) yes++; assert.equal(over(x, z), want, `${x}, ${z}`); }
  assert.ok(yes > 1000 && yes < 7000);
});

test('the ground round a park runs from flat to the real slope by the distance to its edge', () => {
  const lat = 40, lon = -105, k = 111320, ring = [[-30, -20], [25, -28], [34, 5], [6, 12], [-4, 30], [-33, 22]].map(([x, z]) => ({ lat: lat + z / k, lon: lon + x / (k * Math.cos(lat * Math.PI / 180)) }));
  const terrain = { sample: (x, z) => 100 + x * 0.08 + Math.sin(z / 9) * 2 };
  const L = assembleLevel({ id: 'way/5', name: 'T', lat, lon, ring, parkTags: {}, around: [], terrain, lidar: null, radius: 200 }), R = dice(11);
  const level = terrain.sample(0, 0); let blend = 0, flat = 0, far = 0;
  for (let i = 0; i < 6000; i++) {
    const x = R() * 140 - 70, z = R() * 140 - 70; let d = Infinity; L.poly.forEach((p, j) => { d = Math.min(d, toLine(x, z, p, L.poly[(j + 1) % L.poly.length]).d); });
    const t = pointInPoly(x, z, L.poly) ? 0 : Math.min(1, d / 12), want = (terrain.sample(x, z) - level) * t * t * (3 - 2 * t);
    if (t === 0) flat++; else if (t < 1) blend++; else far++;
    assert.ok(Math.abs(L.world.base(x, z) - want) < 1e-9, `${x}, ${z}: ${L.world.base(x, z)} for ${want}`);
  }
  assert.ok(flat > 300 && blend > 300 && far > 300);
});

test('the nearest place on a long railway line is the nearest of all its pieces', () => {
  const L = Array.from({ length: 230 }, (_, i) => ({ x: i * 3, z: 70 * Math.sin(i / 17) })), near = nearestOn(L), R = dice(3);
  for (let i = 0; i < 4000; i++) {
    const x = R() * 800 - 50, z = R() * 300 - 150; let best = Infinity, at = 0;
    for (let j = 1; j < L.length; j++) { const q = toLine(x, z, L[j - 1], L[j]); if (q.d < best - 1e-12) { best = q.d; at = j - 1 + q.t; } }
    const q = near(x, z); assert.ok(Math.abs(Math.sqrt(q.d2) - best) < 1e-9); assert.ok(Math.abs(q.i - 1 + q.t - at) < 1e-6, `${q.i - 1 + q.t} for ${at}`);
  }
});

test('map tiles: names in any alphabet, every kind of value, and only the layers asked for', () => {
  const vi = (n) => { const o = []; do { const b = n % 128; n = Math.floor(n / 128); o.push(n ? b | 128 : b); } while (n); return o; };
  const f = (id, bytes) => [...vi(id * 8 + 2), ...vi(bytes.length), ...bytes], str = (s) => [...new TextEncoder().encode(s)], zig = (n) => (n < 0 ? -n * 2 - 1 : n * 2);
  const words = ['name', 'höhe', '高さ', 'a rather long property name that goes on', '🛹'], dbl = [...new Uint8Array(new Float64Array([12.75]).buffer)], flt = [...new Uint8Array(new Float32Array([0.5]).buffer)];
  const values = [f(1, str('Miyashita Park 宮下公園')), [3 * 8 + 1, ...dbl], [2 * 8 + 5, ...flt], [6 * 8, ...vi(zig(-7))], [7 * 8, 1]];
  const feature = [...f(2, [0, 0, 1, 1, 2, 2, 3, 3, 4, 4]), 3 * 8, 3, ...f(4, [9, zig(10), zig(300), 26, zig(5), zig(0), zig(0), zig(-9), zig(-5), zig(0), 15].flatMap(vi))];
  const layer = (name) => f(3, [...f(1, str(name)), ...f(2, feature), ...words.flatMap((w) => f(3, str(w))), ...values.flatMap((v) => f(4, v)), 5 * 8, ...vi(8192)]);
  const out = decode(new Uint8Array([...layer('water'), ...layer('building')]), ['building']);
  assert.deepEqual(out, { building: { extent: 8192, features: [{ type: 3, props: { name: 'Miyashita Park 宮下公園', höhe: 12.75, 高さ: 0.5, 'a rather long property name that goes on': -7, '🛹': true }, rings: [[[10, 300], [15, 300], [15, 291], [10, 291]]] }] } });
  assert.deepEqual(Object.keys(decode(new Uint8Array([...layer('water'), ...layer('building')]))), ['water', 'building']);
});

test('the ripples on the water are the sum of their waves', () => {
  const N = 32, { px } = wavePatch(N), rnd = dice(7), W = [], F = [], T = 2 * Math.PI / N, B = (v) => Math.max(0, Math.min(1, v * 0.5 + 0.5)) * 255;
  for (let i = 0; i < 26; i++) { const k = 1 + i * 0.42, a = 0.6 + (rnd() - 0.5) * 2.4; W.push([Math.round(Math.cos(a) * k), Math.round(Math.sin(a) * k) || 1, rnd() * 6.283, 1 / (0.6 + k)]); }
  for (let i = 0; i < 22; i++) { const k = 3 + rnd() * 9, a = rnd() * 6.283; F.push([Math.round(Math.cos(a) * k) || 1, Math.round(Math.sin(a) * k), rnd() * 6.283]); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let h = 0, dx = 0, dz = 0, f = 0; for (const [a, b, p, m] of W) { const q = (a * i + b * j) * T + p; h += m * Math.sin(q); dx += a * m * Math.cos(q); dz += b * m * Math.cos(q); } for (const [a, b, p] of F) f += Math.sin((a * i + b * j) * T + p);
    [B(dx / 9), B(dz / 9), B(h / 4), B(1 - Math.abs(f) / 3.2)].forEach((v, c) => assert.ok(Math.abs(px[(j * N + i) * 4 + c] - v) <= 0.5001, `${i}, ${j}, ${c}`));
  }
});

test('which side of a building faces a street: the same as asking every street', () => {
  const R = dice(9), roads = [];
  for (let i = 0; i < 120; i++) { let x = R() * 800 - 400, z = R() * 800 - 400; const pts = [{ x, z }]; for (let k = 0; k < 4; k++) pts.push({ x: x += R() * 120 - 60, z: z += R() * 120 - 60 }); roads.push({ pts, hw: i % 5 ? 2 + R() * 8 : 0 }); }
  const side = streetSide(roads); let yes = 0;
  for (let i = 0; i < 6000; i++) {
    const a = R() * 6.283, mid = { x: R() * 900 - 450, z: R() * 900 - 450 }, e = { nx: Math.cos(a), nz: Math.sin(a) };
    const want = roads.some((r) => r.pts.slice(1).some((q, j) => { const p = r.pts[j], { t, d } = toLine(mid.x, mid.z, p, q); return d < (r.hw || 3) + 9 && (p.x + (q.x - p.x) * t - mid.x) * e.nx + (p.z + (q.z - p.z) * t - mid.z) * e.nz > d * 0.6; }));
    if (want) yes++; assert.equal(side(mid, e), want);
  }
  assert.ok(yes > 300); assert.equal(streetSide([]), null);
});

test('cars on a hill: body, shadow, headlights and lamps sit where the car\'s own axes put them', () => {
  const box = new THREE.BoxGeometry(), mat = new THREE.MeshBasicMaterial(), V = new TrafficView({ body: box, dark: box, paint: mat, trim: mat, max: 4 });
  const h = (x, z) => x * 0.1 + Math.sin(z / 5), q = { x: 12, z: -7, dx: 0.6, dz: 0.8, len: 4.4, wid: 1.8, h: 1.5, grow: 0.5, brake: true, colour: '#123456' };
  V.update([q], h, 1);
  const w = q.len * 0.29, f = h(q.x + q.dx * w, q.z + q.dz * w), b = h(q.x - q.dx * w, q.z - q.dz * w), Z = new THREE.Vector3(q.dx * 2 * w, f - b, q.dz * 2 * w).normalize(), X = new THREE.Vector3(q.dz, 0, -q.dx), Y = new THREE.Vector3().crossVectors(Z, X);
  const car = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(q.x, (f + b) / 2 + LIFT, q.z), got = new THREE.Matrix4();
  const is = (mesh, i, y, z, s) => { mesh.getMatrixAt(i, got); const want = car.clone().multiply(new THREE.Matrix4().makeTranslation(0, y, z)).scale(new THREE.Vector3(...s)); want.elements.forEach((v, k) => assert.ok(Math.abs(v - got.elements[k]) < 1e-5, `${k}: ${got.elements[k]} for ${v}`)); };
  is(V.body, 0, 0, 0, [0.9, 0.75, 2.2]); is(V.dark, 0, 0, 0, [0.9, 0.75, 2.2]); is(V.shade, 0, 0.025, 0, [1.8 * 0.65, 1, 4.4 * 0.57]); is(V.beam, 0, 0.05, 6.8, [4.4, 1, 9.4]);
  const [front, back] = KINDS[kindOf(q)].lamp; is(V.lamps, 0, front, 2.25, [2.25, 0.62, 1]); is(V.lamps, 1, back, -2.25, [2.16, 0.5, 1]); assert.equal(V.lamps.count, 2);
});

test('people: right on the ground near you, and never more than a short step behind it far off', () => {
  const V = new PeopleView({ max: 3, low: true }), look = { skin: '#fff', top: '#fff', legs: '#fff', hair: '#fff' }, who = (x) => ({ x, z: 0, dx: 1, dz: 0, scale: 1, amp: 0, phase: 0, alarm: 0, look });
  let asked = 0; const h = (x) => { asked++; return x * 0.2; }, near = who(2), far = who(FAR + 20), M = new THREE.Matrix4(), y = (i) => { V.mesh.getMatrixAt(i, M); return M.elements[13]; }, eye = { x: 0, z: 0 };
  for (let k = 0; k < 200; k++) { near.x += 0.02; far.x += 0.02; V.update([near, far], h, eye); assert.ok(Math.abs(y(0) - near.x * 0.2) < 1e-5); assert.ok(Math.abs(y(1) - far.x * 0.2) <= HOP * 0.2 + 1e-5); }
  assert.ok(asked < 200 + 200 / 6, `${asked} looks at the ground`);
  V.update([far, near], h, eye); assert.ok(Math.abs(y(0) - far.x * 0.2) < 1e-5 && Math.abs(y(1) - near.x * 0.2) < 1e-5, 'somebody else in that place gets their own ground');
  far.x = 5; V.update([far], h, eye); assert.ok(Math.abs(y(0) - 1) < 1e-5, 'and at once when they come near');
});

test('ledges and steps: one mesh for each material, every box where it stood', () => {
  const box = (x0, x1, z0, z1, h, mat) => ({ type: 'box', x0, x1, z0, z1, h, mat }), F = [box(0, 4, 1, 2, 0.4, 'concrete'), box(-9, -3, 5, 5.5, 0.9, 'step'), box(20, 26, -8, -6, 1.2, 'concrete'), { type: 'bank' }, box(1, 2, 30, 33, 0.3, 'no such')];
  const L = new THREE.Group(); Scene3D.prototype.buildBoxes.call({ L, ao: null, world: { features: F } });
  assert.equal(L.children.length, 2); assert.deepEqual(L.children.map((m) => m.geometry.index.count / 3), [36, 12]);
  const [c, st] = L.children, P = c.geometry.attributes.position, N = c.geometry.attributes.normal; assert.ok(c.castShadow && c.receiveShadow && c.material !== st.material);
  [F[0], F[2], F[4]].forEach((f, i) => {
    const B = new THREE.Box3(); for (let k = i * 24; k < i * 24 + 24; k++) { B.expandByPoint(new THREE.Vector3().fromBufferAttribute(P, k)); assert.ok(Math.abs(Math.hypot(N.getX(k), N.getY(k), N.getZ(k)) - 1) < 1e-6); }
    [[B.min.x, f.x0], [B.max.x, f.x1], [B.min.y, 0], [B.max.y, f.h], [B.min.z, f.z0], [B.max.z, f.z1]].forEach(([got, want]) => assert.ok(Math.abs(got - want) < 1e-5, `${got} for ${want}`));
  });
});

test('the outlines round the spots are one drawing, four sides each', () => {
  const L = new THREE.Group(); Scene3D.prototype.buildSpotMarks.call({ L, world: { spots: [{ bounds: [0, 10, 0, 5] }, { bounds: [-20, -12, 3, 9] }] } });
  assert.equal(L.children.length, 1); const p = L.children[0].geometry.attributes.position; assert.equal(p.count, 16);
  let len = 0; for (let i = 0; i < 16; i += 2) len += Math.hypot(p.getX(i) - p.getX(i + 1), p.getZ(i) - p.getZ(i + 1)); assert.equal(len, 30 + 28);
});
