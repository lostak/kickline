// Cars you can walk up to (src/carview.js): the size and outline of the plain car they take over from, round wheels on
// the ground, glass on the outside; every car drawn as exactly one of the two; an SUV by its height alone, for everyone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { carShape, nearCars, NearCars, softNormals, warmCars, MAX, NEAR, RANGE, MOVING, handOver, REPICK, TALL, HIGH, LEN, WID, WHEEL } from '../src/carview.js';
import { carGeometry, Scene3D } from '../src/render.js';
import { CAR } from '../src/streetscape.js';
import { TrafficView, CLOSE } from '../src/trafficview.js';
import * as THREE from '../vendor/three.module.min.js';

let steps = 1; while (!warmCars()) steps++;
const near = carShape(), plain = carGeometry(), box = carGeometry(true);
// every corner of a part in metres, as a sedan or as an SUV, triangle by triangle
const corners = (g, tall) => { const p = g.attributes.position.array, a = g.attributes.aPos.array, I = g.index ? g.index.array : Array.from({ length: p.length / 3 }, (_, i) => i); return Array.from(I, (i) => [0, 1, 2].map((c) => (p[i * 3 + c] + (tall ? a[i * 3 + c] : 0)) * [WID, HIGH, LEN][c])); };
const KINDS = [['sedan', false], ['SUV', true]], size = (g, tall) => { const P = corners(g, tall); return [0, 1, 2].map((c) => [Math.min(...P.map((p) => p[c])), Math.max(...P.map((p) => p[c]))]); };
// how high the car is over (x = near its middle, z)
const heightAt = (g, tall, z, x = 0.11) => { const P = corners(g, tall); let h = 0; for (let i = 0; i < P.length; i += 3) { const [a, b, c] = [P[i], P[i + 1], P[i + 2]], d = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]); if (Math.abs(d) < 1e-9) continue; const u = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / d, v = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / d; if (u >= 0 && v >= 0 && u + v <= 1) h = Math.max(h, a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1])); } return h; };

test('it fits the car people bump into, and stands on the street', () => {
  for (const [name, tall] of KINDS) {
    const [x, y, z] = size(near.body, tall), [dx, dy, dz] = size(near.dark, tall);
    assert.ok(x[1] <= WID / 2 + 0.09 && x[0] >= -WID / 2 - 0.09, `${name}: mirrors ${x}`); assert.ok(y[0] > 0.2 && y[1] > HIGH - 0.02 && y[1] < HIGH + 0.02, `${name}: ${y} high`); assert.ok(Math.abs(z[1] - LEN / 2) < 0.02 && Math.abs(z[0] + LEN / 2) < 0.02, `${name}: ${z} long`);
    assert.ok(Math.abs(dy[0]) < 0.006, `${name}: tyres ${dy[0]} over the street`); assert.ok(dx[1] < WID / 2 + 0.09 && dz[1] < LEN / 2 + 0.03 && dz[0] > -LEN / 2 - 0.03);
    // without its mirrors no wider than the plain one
    const P = corners(near.body, tall).filter((p) => p[1] < 0.95); assert.ok(Math.max(...P.map((p) => Math.abs(p[0]))) <= WID / 2 + 1e-6);
  }
});

test('the hand-over does not show: the same outline as the plain car, as a sedan and as an SUV', () => {
  for (const [name, tall] of KINDS) for (let z = -2.1; z <= 2.1; z += 0.15) {
    const a = Math.max(heightAt(near.body, tall, z), heightAt(near.dark, tall, z)), b = Math.max(heightAt(plain.body, tall, z), heightAt(plain.dark, tall, z));
    assert.ok(Math.abs(a - b) < (Math.abs(b - 1.2) < 0.25 ? 0.2 : 0.09), `${name} at z ${z.toFixed(2)}: ${a.toFixed(2)} and ${b.toFixed(2)} m`);
  }
  // (the check can tell: at the back the two kinds are half a metre apart, in both)
  for (const g of [near, plain]) assert.ok(heightAt(g.body, true, -1.7) - heightAt(g.body, false, -1.7) > 0.3);
  assert.ok(heightAt(box.body, true, -1.4) - heightAt(box.body, false, -1.4) > 0.3, 'on Low as well');
});

test('round wheels where the arches are, and nothing painted over them', () => {
  const D = corners(near.dark, false), B = corners(near.body, false);
  for (const zc of [WHEEL.z, -WHEEL.z]) for (const s of [-1, 1]) {
    const W = D.filter((p) => p[0] * s > 0.85 && p[1] < 0.66 && Math.abs(p[2] - zc) < 0.33 && Math.abs(Math.hypot(p[1] - WHEEL.r, p[2] - zc) - 0.32) < 0.03); assert.ok(W.length > 40);
    for (const p of W) assert.ok(Math.abs(Math.hypot(p[1] - WHEEL.r, p[2] - zc) - WHEEL.r) < 0.004, 'one distance from the hub');
    for (let i = 0; i < B.length; i += 3) { const T = [B[i], B[i + 1], B[i + 2]]; if (T.some((p) => p[0] * s < 0.4)) continue; const m = [0, 1, 2].map((c) => (T[0][c] + T[1][c] + T[2][c]) / 3); assert.ok(Math.hypot(m[1] - WHEEL.r, m[2] - zc) > WHEEL.r + 0.02, 'clear of the tyre'); }
  }
});

test('its surface is whole: every corner lit from outside, nothing inside out, windows over the paint', () => {
  for (const [name, tall] of KINDS) {
    const g = near.body, P = corners(g, tall), n = g.attributes.normal.array, dn = g.attributes.aNor.array, I = g.index.array; let bad = 0;
    for (let t = 0; t < P.length; t += 3) {
      const [a, b, c] = [P[t], P[t + 1], P[t + 2]].map((p) => new THREE.Vector3(...p)), f = b.clone().sub(a).cross(c.clone().sub(a)); if (f.length() < 1e-5) continue; f.normalize();
      for (let k = 0; k < 3; k++) { const i = I[t + k] * 3, v = new THREE.Vector3(...[0, 1, 2].map((q) => (n[i + q] + (tall ? dn[i + q] : 0)) / [WID, HIGH, LEN][q])).normalize(); if (!(v.dot(f) > 0.6)) bad++; }
    }
    assert.ok(bad / P.length < 0.01, `${name}: ${bad} of ${P.length} corners lit from the wrong side`);
    // a straight line in from above: the windscreen is met before the paint under it
    const screen = tall ? 0.34 : 0.27; assert.ok(heightAt(near.dark, tall, screen, 0.2) > heightAt(near.body, tall, screen, 0.2) && heightAt(near.dark, tall, screen, 0.2) < heightAt(near.body, tall, screen, 0.2) + 0.03, `${name}: glass on the windscreen`);
  }
  const flat = softNormals([0, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0.05, 1]), fold = softNormals([0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1]);
  assert.ok(Math.abs(flat[3] - flat[12]) < 1e-6 && Math.abs(flat[4] - flat[13]) < 1e-6, 'soft over a bend'); assert.ok(Math.abs(fold[4] - fold[13]) > 0.9, 'sharp over a fold');
});

test('cheap: few triangles, corners shared, made in small steps', () => {
  const n = (near.body.index.count + near.dark.index.count) / 3; assert.ok(n < 1900, `${n} triangles`); assert.ok(near.body.attributes.position.count + near.dark.attributes.position.count < n, 'fewer corners than triangles'); assert.ok(steps >= 6, `${steps} steps`);
});

test('a car is an SUV by its height for its width: parked or moving, the same for everyone', () => {
  assert.ok(CAR.h[0] / CAR.wid < TALL - 0.05 && CAR.h[1] / CAR.wid > TALL + 0.05); const kit = Scene3D.prototype.carKit.call({ settings: { quality: 'high' } }), src = (m) => { const sh = { uniforms: {}, vertexShader: '#include <beginnormal_vertex>\n#include <begin_vertex>' }; m.onBeforeCompile(sh); return sh; };
  const parts = [kit.far, kit.moving, kit.near(RANGE.near)].flatMap((k) => [k.paint, k.trim]); for (const m of parts) { const sh = src(m); assert.equal(sh.vertexShader, src(parts[0]).vertexShader, 'one shader for all'); assert.ok(sh.vertexShader.includes('aPos * kTall') && sh.vertexShader.includes('aNor * kTall')); }
  assert.equal(src(kit.far.paint).uniforms.uCarAt, RANGE.far); assert.equal(src(kit.near(RANGE.near).paint).uniforms.uCarAt, RANGE.near); assert.equal(src(kit.moving.trim).uniforms.uCarAt, MOVING.far);
});

test('wherever you stand every parked car is drawn once: near or plain', () => {
  let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, cars = Array.from({ length: 160 }, () => { const x = rnd() * 160 - 80, z = rnd() * 160 - 80; return { x, z, m: new THREE.Matrix4().makeTranslation(x, 0, z), colour: '#8e1c1c' }; });
  for (const crowd of [cars, [...cars, ...Array.from({ length: 60 }, (_, i) => ({ x: (i % 10) * 2 - 10, z: 40 + Math.floor(i / 10) * 2, m: new THREE.Matrix4().makeTranslation((i % 10) * 2 - 10, 0, 40 + Math.floor(i / 10) * 2), colour: '#ffffff' }))]]) {
    const L = new THREE.Group(), v = new NearCars(L, { ...near, paint: new THREE.MeshBasicMaterial(), trim: new THREE.MeshBasicMaterial() }, crowd, NEAR.high); let most = 0;
    for (let i = 0; i < 300; i++) {
      const p = { x: Math.sin(i / 40) * 60, z: i / 3 - 50 }; v.update({ position: p }); const set = new Set(); const M = new THREE.Matrix4(); for (let k = 0; k < v.body.count; k++) { v.body.getMatrixAt(k, M); set.add(`${M.elements[12].toFixed(3)} ${M.elements[14].toFixed(3)}`); } most = Math.max(most, v.body.count); assert.equal(v.dark.count, v.body.count);
      for (const c of crowd) { const d = Math.hypot(c.x - p.x, c.z - p.z), A = RANGE.near.value, B = RANGE.far.value, one = d >= A.x && d < A.y && set.has(`${Math.fround(c.x).toFixed(3)} ${Math.fround(c.z).toFixed(3)}`), two = d >= B.x && d < B.y; assert.equal(+one + +two, 1, `car ${d.toFixed(1)} m away drawn ${+one + +two} times`); }
    }
    assert.ok(most > 5 && most <= MAX, `${most} at most`);
  }
  assert.ok(REPICK < NEAR.medium); assert.equal(nearCars([], 0, 0, 30).length, 0); handOver(RANGE, 0);
});

test('Low keeps the plain ones; else the proper bodies arrive after you are in, for parked and moving cars', () => {
  const made = (quality) => { const c = Object.assign(Object.create(Scene3D.prototype), { world: { size: 200, height: () => 0 }, settings: { quality }, L: new THREE.Group(), carsDue: false }); c.buildCars({ cars: [{ x: 4, z: 5, dx: 1, dz: 0, wid: 1.82, h: 1.45, len: 4.6, colour: '#ffffff' }] }); c.setTraffic(3); return c; };
  const lo = made('low'); assert.equal(lo.carsDue, false); assert.equal(lo.carKit().near, null);
  const hi = made('high'); assert.equal(hi.carsDue, true); assert.ok(hi.traffic instanceof TrafficView && !hi.traffic.close, 'plain while you wait'); let n = 0; while (hi.carsDue && n < 50) { hi.growCars(); n++; } assert.ok(hi.nearCars && hi.traffic.close.body.geometry === near.body && hi.traffic.close.dark.geometry === near.dark);
  hi.nearCars.update({ position: { x: 0, z: 0 } }); assert.equal(hi.nearCars.body.count, 1); handOver(RANGE, 0);
});

test('moving cars change over the same way, each drawn once every frame, in its own colour', () => {
  const kit = Scene3D.prototype.carKit.call({ settings: { quality: 'high' } }), v = new TrafficView({ ...kit.moving, max: 24 }); v.wear({ ...kit.near(MOVING.near), reach: NEAR.high });
  const cars = Array.from({ length: 24 }, (_, i) => ({ x: i * 6 - 70, z: (i % 3) * 4, dx: 1, dz: 0, len: 4.6, wid: 1.82, h: i % 2 ? 1.75 : 1.45, grow: 1, colour: ['#8e1c1c', '#ffffff', '#2b3a55'][i % 3] })), M = new THREE.Matrix4(), c = new THREE.Color(); let seen = 0;
  for (let f = 0; f < 200; f++) {
    for (const q of cars) q.x += 0.4; const eye = { x: Math.sin(f / 20) * 30, z: 3 }; v.update(cars, () => 0, 0, eye); handOver(MOVING, v.near(cars, eye)); const at = MOVING.far.value.x; assert.equal(at, MOVING.near.value.y); assert.equal(at, NEAR.high);
    const close = []; for (let k = 0; k < v.close.body.count; k++) { v.close.body.getMatrixAt(k, M); v.close.body.getColorAt(k, c); close.push([M.elements[12], M.elements[14], c.getHexString()]); }
    for (const q of cars) if (Math.hypot(q.x - eye.x, q.z - eye.z) < at) { seen++; assert.ok(close.some(([x, z, col]) => Math.abs(x - q.x) < 1e-3 && Math.abs(z - q.z) < 1e-3 && `#${col}` === q.colour), 'the near one stands where the plain one is hidden'); }
  }
  assert.ok(seen > 300); const jam = Array.from({ length: 24 }, (_, i) => ({ ...cars[i], x: i % 6, z: i / 6 })); v.update(jam, () => 0, 0); assert.equal(v.near(jam, { x: 0, z: 0 }), 0, 'a jam bigger than fits stays plain'); assert.equal(v.close.body.count, CLOSE); handOver(MOVING, 0);
});
