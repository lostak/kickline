// Cars you can walk up to (src/carview.js): the size and outline of the plain car they take over from, round wheels on
// the ground, glass on the outside; every car drawn as exactly one of the two; what kind it is by its height alone, for
// everyone; and which kinds stand where (src/carkinds.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { carShape, nearCars, NearCars, softNormals, warmCars, MAX, NEAR, FEW, RANGE, MOVING, handOver, REPICK, HIGH, LEN, WID, WHEEL, SHAPE, MOVES, OVER, LAMP, FACE, slice , paneOn } from '../src/carview.js';
import { carGeometry, Scene3D } from '../src/render.js';
import { CAR, parkedCars } from '../src/streetscape.js';
import { KINDS as LOOKS, FROM, MIX, CAR_WID, kindOf, mixAt, mixOf, pick, seedFor } from '../src/carkinds.js';
import { carLook } from '../src/drive.js';
import { TrafficView, CLOSE, LIFT } from '../src/trafficview.js';
import * as THREE from '../vendor/three.module.min.js';
import { readFileSync } from 'node:fs';

let steps = 1; while (!warmCars()) steps++;
const near = carShape(), plain = carGeometry(), box = carGeometry(true);
// what the shader does to a corner of each kind: the sedan's, moved; the taxi's sign, over the roof, uses the SUV's column
const KINDS = ['sedan', 'taxi', 'suv', 'pickup', 'van'], H = (kind) => (kind === 'taxi' ? HIGH : SHAPE[kind].h);
const moved = (g, kind, what) => { const A = g.attributes, base = A[what ? 'normal' : 'position'].array, y = A.position.array, by = (k) => A[MOVES[k][what]].array; return Float32Array.from(base, (v, i) => { const sign = y[i - i % 3 + 1] > OVER; return v + (sign ? (kind === 'taxi' ? by('suv')[i] : 0) : kind === 'sedan' || kind === 'taxi' ? 0 : by(kind)[i]); }); };
// every corner of a part in metres, triangle by triangle
const done = new Map(), corners = (g, kind) => { const key = `${g.uuid} ${kind}`; if (!done.has(key)) { const p = moved(g, kind, 0), I = g.index ? g.index.array : Array.from({ length: p.length / 3 }, (_, i) => i); done.set(key, Array.from(I, (i) => [0, 1, 2].map((c) => p[i * 3 + c] * [WID, H(kind), LEN][c]))); } return done.get(key); };
const size = (g, kind) => { const P = corners(g, kind); return [0, 1, 2].map((c) => [Math.min(...P.map((p) => p[c])), Math.max(...P.map((p) => p[c]))]); };
// how high the car is over (x = near its middle, z)
const heightAt = (g, kind, z, x = 0.11) => { const P = corners(g, kind); let h = 0; for (let i = 0; i < P.length; i += 3) { const [a, b, c] = [P[i], P[i + 1], P[i + 2]], d = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]); if (Math.abs(d) < 1e-9) continue; const u = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / d, v = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / d; if (u >= 0 && v >= 0 && u + v <= 1) h = Math.max(h, a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1])); } return h; };

test('it fits the car people bump into, and stands on the street', () => {
  for (const name of KINDS) {
    const [x, y, z] = size(near.body, name), [dx, dy, dz] = size(near.dark, name), HIGH = H(name);
    assert.ok(x[1] <= WID / 2 + 0.09 && x[0] >= -WID / 2 - 0.09, `${name}: mirrors ${x}`); assert.ok(y[0] > 0.2 && y[1] > HIGH - 0.02 && y[1] < HIGH + 0.02, `${name}: ${y} high`); assert.ok(Math.abs(z[1] - LEN / 2) < 0.02 && Math.abs(z[0] + LEN / 2) < 0.02, `${name}: ${z} long`);
    assert.ok(Math.abs(dy[0]) < 0.006, `${name}: tyres ${dy[0]} over the street`); assert.ok(dx[1] < WID / 2 + 0.09 && dz[1] < LEN / 2 + 0.03 && dz[0] > -LEN / 2 - 0.03);
    // without its mirrors no wider than the plain one
    const P = corners(near.body, name).filter((p) => p[1] < 0.95); assert.ok(Math.max(...P.map((p) => Math.abs(p[0]))) <= WID / 2 + 1e-6);
  }
});

test('the hand-over does not show: the same outline as the plain car, as every kind', () => {
  for (const name of KINDS) for (let z = -2.1; z <= 2.1; z += 0.15) {
    if (name === 'pickup' && z < -0.9) continue;                                 // (from afar the bed is a dark lid)
    const a = Math.max(heightAt(near.body, name, z), heightAt(near.dark, name, z)), b = Math.max(heightAt(plain.body, name, z), heightAt(plain.dark, name, z));
    assert.ok(Math.abs(a - b) < (Math.abs(b - 0.8 * H(name)) < 0.17 * H(name) ? 0.2 : 0.1), `${name} at z ${z.toFixed(2)}: ${a.toFixed(2)} and ${b.toFixed(2)} m`);
  }
  // (the check can tell: at the back the two kinds are half a metre apart, in both)
  for (const g of [near, plain]) assert.ok(heightAt(g.body, 'suv', -1.7) - heightAt(g.body, 'sedan', -1.7) > 0.3);
  assert.ok(heightAt(box.body, 'suv', -1.4) - heightAt(box.body, 'sedan', -1.4) > 0.3, 'on Low as well');
  for (const g of [near, plain, box]) { const top = (k, z) => heightAt(g.body, k, z); assert.ok(top('van', -2) > 1.9 && top('van', 0) > 1.9 && top('pickup', -0.5) > 1.7 && top('pickup', -1.6) < 1.25, 'a van is tall to the back, a pickup only over the seats'); }
});

test('Low has a car past the first steps too, not a box: the hood falls to the lamps, the corners are round, every face looks out', () => {
  assert.ok((box.body.index.count + box.dark.index.count) / 3 <= 144, 'about what the plain box took');
  for (const kind of KINDS) {
    const h = H(kind); for (let z = -2.1; z <= 2.1; z += 0.15) {
      if (kind === 'pickup' && z < -0.9) continue;
      const top = (g, z) => Math.max(heightAt(g.body, kind, z), heightAt(g.dark, kind, z)), b = top(box, z), a = [-0.06, 0, 0.06].map((d) => top(plain, z + d)); assert.ok(b > Math.min(...a) - 0.12 * h && b < Math.max(...a) + 0.12 * h, `${kind} at z ${z.toFixed(2)}: ${a} and ${b.toFixed(2)} m`);
    }
    const P = corners(box.body, kind), wide = (z) => Math.max(...P.filter((p) => Math.abs(p[2] - z) < 0.02).map((p) => Math.abs(p[0])));
    assert.ok(wide(2.3) < wide(0.12 * LEN) - 0.1 || kind === 'van', `${kind}: narrower at the nose`); assert.ok(heightAt(box.body, kind, 2.25) < heightAt(box.body, kind, 1.6) - 0.1, `${kind}: the hood falls`);
    // the hull is closed around its middle: a face's own turning points away from there
    const D = corners(box.dark, kind), wheels = D.filter((p) => Math.abs(p[0]) > 0.5 * WID && Math.abs(Math.abs(p[2]) - 0.31 * LEN) < 0.36 && p[1] < 0.95);
    assert.ok(wheels.length >= 4 * 18, `${kind}: wheels to be seen from the side`); assert.ok(Math.abs(Math.min(...D.map((p) => p[1]))) < 0.004, `${kind}: on the street`);
    for (const [part, Q, only] of [['body', P, (m) => m[1] < K0(kind) * h], ['wheel', D, (m) => Math.abs(m[0]) > 0.5 * WID]]) for (let i = 0; i < Q.length; i += 3) {
      const [a, b, c] = [Q[i], Q[i + 1], Q[i + 2]].map((p) => new THREE.Vector3(...p)), n = b.clone().sub(a).cross(c.clone().sub(a)); if (n.length() < 1e-5) continue; const m = a.clone().add(b).add(c).divideScalar(3); if (!only(m.toArray())) continue;
      assert.ok(n.dot(m.sub(new THREE.Vector3(0, 0.33 * h, 0))) > 0, `${kind}: a ${part} face turned in at ${a.toArray()}`);
    }
  }
  function K0(kind) { return kind === 'van' ? 0.5 : 0.6; }
  // lamps: light in front, red behind, on both sides
  const A = box.dark.attributes, at = (f) => { const out = []; for (let i = 0; i < A.position.count; i++) if (f(A.color.getX(i), A.color.getY(i), A.color.getZ(i))) out.push([A.position.getX(i), A.position.getZ(i)]); return out; };
  const head = at((r, g, b) => r > 0.4 && b > r + 0.05), tail = at((r, g, b) => r > 0.3 && g < 0.05 && b < 0.05); for (const [list, d] of [[head, 1], [tail, -1]]) { assert.ok(list.length >= 8); for (const s of [-1, 1]) assert.ok(list.some(([x, z]) => x * s > 0.3 && z * d > 0.46)); assert.ok(list.every(([, z]) => z * d > 0.4)); }
});

test('round wheels where the arches are, and nothing painted over them', () => {
  for (const kind of KINDS) {
  const D = corners(near.dark, kind), B = corners(near.body, kind), r = (SHAPE[kind] || SHAPE.sedan).r;
  for (const zc of [WHEEL.z, -WHEEL.z]) for (const s of [-1, 1]) {
    const W = D.filter((p) => p[0] * s > 0.85 && p[1] < 2 * r + 0.03 && Math.abs(p[2] - zc) < r + 0.015 && Math.abs(Math.hypot(p[1] - r, p[2] - zc) - r - 0.005) < 0.03); assert.ok(W.length > 40);
    for (const p of W) assert.ok(Math.abs(Math.hypot(p[1] - r, p[2] - zc) - r) < 0.004, 'one distance from the hub');
    for (let i = 0; i < B.length; i += 3) { const T = [B[i], B[i + 1], B[i + 2]]; if (T.some((p) => p[0] * s < 0.4)) continue; const m = [0, 1, 2].map((c) => (T[0][c] + T[1][c] + T[2][c]) / 3); assert.ok(Math.hypot(m[1] - r, m[2] - zc) > r + 0.02, 'clear of the tyre'); }
  }
  }
});

test('its surface is whole: every corner lit from outside, nothing inside out, windows over the paint', () => {
  for (const name of KINDS) {
    const g = near.body, P = corners(g, name), n = moved(g, name, 1), I = g.index.array; let bad = 0;
    for (let t = 0; t < P.length; t += 3) {
      const [a, b, c] = [P[t], P[t + 1], P[t + 2]].map((p) => new THREE.Vector3(...p)), f = b.clone().sub(a).cross(c.clone().sub(a)); if (f.length() < 1e-5) continue; f.normalize();
      for (let k = 0; k < 3; k++) { const i = I[t + k] * 3, v = new THREE.Vector3(...[0, 1, 2].map((q) => n[i + q] / [WID, H(name), LEN][q])).normalize(); if (!(v.dot(f) > 0.6)) bad++; }
    }
    assert.ok(bad / P.length < 0.01, `${name}: ${bad} of ${P.length} corners lit from the wrong side`);
    // a straight line in from above: the windscreen is met before the paint under it
    const screen = { suv: 0.34, pickup: 0.47, van: 1.07 }[name] || 0.27; assert.ok(heightAt(near.dark, name, screen, 0.2) > heightAt(near.body, name, screen, 0.2) && heightAt(near.dark, name, screen, 0.2) < heightAt(near.body, name, screen, 0.2) + 0.03, `${name}: glass on the windscreen`);
  }
  const flat = softNormals([0, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0.05, 1]), fold = softNormals([0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1]);
  assert.ok(Math.abs(flat[3] - flat[12]) < 1e-6 && Math.abs(flat[4] - flat[13]) < 1e-6, 'soft over a bend'); assert.ok(Math.abs(fold[4] - fold[13]) > 0.9, 'sharp over a fold');
});

test('cheap: few triangles, corners shared, made in small steps', () => {
  const n = (near.body.index.count + near.dark.index.count) / 3; assert.ok(n < 1950, `${n} triangles`); assert.ok(near.body.attributes.position.count + near.dark.attributes.position.count < n * 1.1, 'about as many corners as triangles, not three times'); assert.ok(steps >= 6, `${steps} steps`);
});

test('only a taxi has a sign on its roof, and the rest have nothing there to see', () => {
  for (const g of [near, plain, box]) for (const kind of KINDS) {
    const P = corners(g.dark, kind), h = H(kind), over = []; for (let t = 0; t < P.length; t += 3) { const T = P.slice(t, t + 3); if (T.some((p) => p[1] > h * OVER)) over.push(T); }
    const w = Math.max(...over.flat().map((p) => p[0])) - Math.min(...over.flat().map((p) => p[0])); assert.ok(over.length >= 10);
    if (kind === 'taxi') { assert.ok(w > 0.5 && w < 0.7, `${w} wide`); assert.ok(Math.max(...over.flat().map((p) => p[1])) < h + 0.13); } else assert.ok(w < 1e-6, `${kind}: ${w}`);
  }
});

test('what stands where: each kind known by its height, the mixes as many as they say, yellow cabs only where they are', () => {
  for (const [kind, { h, lamp }] of Object.entries(LOOKS)) { assert.equal(kindOf({ h, wid: CAR_WID }), kind); assert.equal(kindOf({ h: h * 0.4, wid: CAR_WID * 0.4 }), kind, 'as it grows in too'); assert.ok(lamp.every((y) => y > 0.6 && y < 1)); for (const k of Object.values(FROM)) assert.ok(Math.abs(h / CAR_WID - k) > 0.01, `${kind} is near a border`); }
  for (const [name, M] of Object.entries(MIX)) {
    assert.equal(Object.values(M).reduce((a, b) => a + b, 0), 100); const n = {}; for (let i = 0; i < 1000; i++) { const c = pick(name, (i + 0.5) / 1000, (i * 7 % 10) / 10); n[c.kind] = (n[c.kind] || 0) + 1; assert.equal(c.h, LOOKS[c.kind].h); assert.equal(c.colour === '#f0ab12', c.kind === 'taxi'); assert.equal(c.suv, c.kind === 'suv'); }
    for (const k of Object.keys(M)) assert.equal(n[k] || 0, M[k] * 10, `${name}: ${k}`);
  }
  assert.equal(mixAt(40.71, -74.0), 'cab'); assert.equal(mixAt(47.66, -122.38), 'na'); assert.equal(mixAt(51.5, -0.1), 'world'); assert.equal(mixAt(-37.8, 145), 'world');
  // moving cars: the seed everybody shares says the mix, so two phones see the same van
  for (const name of Object.keys(MIX)) { const seed = seedFor(name, 0.4321), n = {}; assert.equal(mixOf(seed), name); assert.equal(seed, seed >>> 0); for (let i = 0; i < 3000; i++) { const c = carLook(seed, i); if (c.bus) continue; n[c.kind] = (n[c.kind] || 0) + 1; assert.ok(c.len >= CAR.len[0] && c.len <= CAR.len[1]); } for (const k of Object.keys(MIX[name])) assert.ok(Math.abs((n[k] || 0) / 27.5 - MIX[name][k]) < 3, `${name}: ${n[k]} ${k}`); assert.deepEqual(carLook(seed, 5), carLook(seed, 5)); }
  assert.equal(new Set([0, 0.3, 0.999999].map((r) => mixOf(seedFor('cab', r)))).size, 1);
  // parked: the same places whatever the mix
  const roads = Array.from({ length: 12 }, (_, i) => ({ id: i, hw: 5, tags: { highway: 'residential' }, pts: [{ x: -200, z: i * 30 }, { x: 200, z: i * 30 }] })), at = (mix) => parkedCars(roads, [], { mix, max: 2000 }), [a, b] = [at('na'), at('world')], share = (l, k) => l.filter((c) => c.kind === k).length / l.length * 100;
  assert.ok(a.length > 400 && a.length === b.length && a.every((c, i) => c.x === b[i].x && c.len === b[i].len)); for (const [l, m] of [[a, 'na'], [b, 'world']]) for (const k of Object.keys(MIX[m])) assert.ok(Math.abs(share(l, k) - MIX[m][k]) < 6, `${m}: ${share(l, k).toFixed(0)}% ${k}`);
});

test('a kind is told by height for width: parked or moving, the same for everyone', () => {
  const kit = Scene3D.prototype.carKit.call({ settings: { quality: 'high' } }), src = (m) => { const sh = { uniforms: {}, vertexShader: '#include <beginnormal_vertex>\n#include <begin_vertex>', fragmentShader: THREE.ShaderLib.standard.fragmentShader }; m.onBeforeCompile(sh); return sh; };
  const parts = [kit.far, kit.moving, kit.near(RANGE.near)].flatMap((k) => [k.paint, k.trim]); for (const [at, m] of parts.entries()) { const sh = src(m); assert.equal(sh.vertexShader, src(parts[at % 2]).vertexShader, 'one shader for all the paint, one for all the rest'); assert.ok(sh.fragmentShader.includes('radiance *= kShine') && THREE.ShaderChunk.lights_fragment_maps.includes('radiance += iblRadiance'), 'and all shine'); for (const [i, [pos, nor]] of Object.values(MOVES).entries()) assert.ok(sh.vertexShader.includes(`${pos} * k${'ABC'[i]}`) && sh.vertexShader.includes(`${nor} * k${'ABC'[i]}`) && sh.vertexShader.includes(`attribute vec3 ${pos};`)); for (const v of [...Object.values(FROM), OVER]) assert.ok(sh.vertexShader.includes(v.toFixed(3))); }
  assert.equal(src(kit.far.paint).uniforms.uCarAt, RANGE.far); assert.equal(src(kit.near(RANGE.near).paint).uniforms.uCarAt, RANGE.near); assert.equal(src(kit.moving.trim).uniforms.uCarAt, MOVING.far);
});

test('wherever you stand every parked car is drawn once: near or plain', () => {
  let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, cars = Array.from({ length: 160 }, () => { const x = rnd() * 160 - 80, z = rnd() * 160 - 80; return { x, z, m: new THREE.Matrix4().makeTranslation(x, 0, z), colour: '#8e1c1c' }; });
  for (const crowd of [cars, [...cars, ...Array.from({ length: 60 }, (_, i) => ({ x: (i % 10) * 2 - 10, z: 40 + Math.floor(i / 10) * 2, m: new THREE.Matrix4().makeTranslation((i % 10) * 2 - 10, 0, 40 + Math.floor(i / 10) * 2), colour: '#ffffff' }))]]) {
    for (const [reach, few] of [[NEAR.low, null], [NEAR.low, FEW], [NEAR.high, null]]) { const L = new THREE.Group(), v = new NearCars(L, { ...near, paint: new THREE.MeshBasicMaterial(), trim: new THREE.MeshBasicMaterial() }, crowd, reach, few); let most = 0;
    for (let i = 0; i < 300; i++) {
      const p = { x: Math.sin(i / 40) * 60, z: i / 3 - 50 }; v.update({ position: p }); const set = new Set(); const M = new THREE.Matrix4(); for (let k = 0; k < v.body.count; k++) { v.body.getMatrixAt(k, M); set.add(`${M.elements[12].toFixed(3)} ${M.elements[14].toFixed(3)}`); } most = Math.max(most, v.body.count); assert.equal(v.dark.count, v.body.count);
      for (const c of crowd) { const d = Math.hypot(c.x - p.x, c.z - p.z), A = RANGE.near.value, B = RANGE.far.value, one = d >= A.x && d < A.y && set.has(`${Math.fround(c.x).toFixed(3)} ${Math.fround(c.z).toFixed(3)}`), two = d >= B.x && d < B.y; assert.equal(+one + +two, 1, `car ${d.toFixed(1)} m away drawn ${+one + +two} times`); }
    }
    assert.ok(most > (reach === NEAR.high ? 5 : 1) && most <= MAX, `${most} at most`); }
  }
  assert.ok(REPICK < NEAR.medium); assert.equal(nearCars([], 0, 0, 30).length, 0); handOver(RANGE, 0);
});

const made = (quality, height = () => 0) => { const c = Object.assign(Object.create(Scene3D.prototype), { world: { size: 200, height }, settings: { quality }, L: new THREE.Group(), carsDue: false }); c.buildCars({ cars: [{ x: 4, z: 5, dx: 1, dz: 0, wid: 1.82, h: 1.45, len: 4.6, colour: '#ffffff' }] }); c.setTraffic(3); return c; };
test('the proper bodies arrive after you are in, for parked and moving cars: on Low too, but only right beside you', () => {
  for (const q of ['low', 'medium', 'high']) {
    const c = made(q); assert.equal(c.carsDue, true); assert.ok(c.traffic instanceof TrafficView && !c.traffic.close, 'plain while you wait'); let n = 0; while (c.carsDue && n < 50) { c.growCars(); n++; } assert.ok(c.nearCars && c.traffic.close.body.geometry === near.body && c.traffic.close.dark.geometry === near.dark);
    c.nearCars.update({ position: { x: 0, z: 0 } }); assert.equal(c.nearCars.body.count, 1, q); c.nearCars.update({ position: { x: 40, z: 0 } }); assert.equal(c.nearCars.body.count, 0, q); handOver(RANGE, 0);
  }
  assert.ok(NEAR.low <= 10 && NEAR.low < NEAR.medium && NEAR.medium < NEAR.high, 'more than ten metres on Low costs 5 %');
});

test('on Low a few parked cars keep their proper body to 13 m, and in a packed lot only the nearest', () => {
  const at = (n, step) => { const cars = Array.from({ length: n }, (_, i) => ({ x: 0, z: (i + 1) * step, m: new THREE.Matrix4().makeTranslation(0, 0, (i + 1) * step), colour: '#ffffff' })), v = new NearCars(new THREE.Group(), { ...near, paint: new THREE.MeshBasicMaterial(), trim: new THREE.MeshBasicMaterial() }, cars, NEAR.low, FEW); v.update({ position: { x: 0, z: 0 } }); return [RANGE.near.value.y, v.body.count]; };
  assert.deepEqual(at(2, 6), [FEW.reach, 2], 'a street: both of them'); assert.deepEqual(at(20, 3), [12, 4], 'a row of cars: the fifth stands at 15 m, less what you may walk'); assert.deepEqual(at(20, 1), [NEAR.low, 10], 'packed: as before'); handOver(RANGE, 0);
});

test('a parked car is dark underneath: on the street, not in it, and on its slope', () => {
  for (const slope of [0, 0.08]) {
    const height = (x) => 3 + slope * x, c = made('low', height), there = () => c.L.children.filter((o) => o.name === 'underCars'); assert.equal(there().length, 0, 'not before you are in: its shader would hold up the start'); for (let n = 0; c.carsDue && n < 50; n++) c.growCars(); const U = there(); assert.equal(U.length, 1); assert.equal(U[0].count, 1);
    const m = new THREE.Matrix4(), v = new THREE.Vector3(), P = U[0].geometry.attributes.position; U[0].getMatrixAt(0, m); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); const over = v.y - height(v.x) - LIFT; assert.ok(over > 0.005 && over < 0.08, `${over} over the street`); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); }
    assert.ok(x0 < 4 - 2.3 && x1 > 4 + 2.3 && z0 < 5 - 0.91 && z1 > 5 + 0.91, 'wider than the car, along it'); assert.ok(x1 - x0 < 4.6 * 1.3 && z1 - z0 < 1.82 * 1.5);
    assert.ok(U[0].material.transparent && !U[0].material.depthWrite && !U[0].castShadow);
  }
});

test('moving cars change over the same way, each drawn once every frame, in its own colour', () => {
  const kit = Scene3D.prototype.carKit.call({ settings: { quality: 'high' } }), v = new TrafficView({ ...kit.moving, max: 24 }); v.wear({ ...kit.near(MOVING.near), reach: NEAR.high });
  const cars = Array.from({ length: 24 }, (_, i) => ({ x: i * 6 - 70, z: (i % 3) * 4, dx: 1, dz: 0, len: 4.6, wid: 1.82, h: i % 2 ? 1.75 : 1.45, grow: 1, colour: ['#8e1c1c', '#ffffff', '#2b3a55'][i % 3] })), M = new THREE.Matrix4(), c = new THREE.Color(); let seen = 0;
  for (let f = 0; f < 200; f++) {
    for (const q of cars) q.x += 0.4; const eye = { x: Math.sin(f / 20) * 30, z: 3 }; v.update(cars, () => 0, 0, eye); handOver(MOVING, v.near(eye)); const at = MOVING.far.value.x; assert.equal(at, MOVING.near.value.y); assert.equal(at, NEAR.high);
    const close = []; for (let k = 0; k < v.close.body.count; k++) { v.close.body.getMatrixAt(k, M); v.close.body.getColorAt(k, c); close.push([M.elements[12], M.elements[14], c.getHexString()]); }
    for (const q of cars) if (Math.hypot(q.x - eye.x, q.z - eye.z) < at) { seen++; assert.ok(close.some(([x, z, col]) => Math.abs(x - q.x) < 1e-3 && Math.abs(z - q.z) < 1e-3 && `#${col}` === q.colour), 'the near one stands where the plain one is hidden'); }
  }
  assert.ok(seen > 300); const jam = Array.from({ length: 24 }, (_, i) => ({ ...cars[i], x: i % 6, z: i / 6 })); v.update(jam, () => 0, 0); assert.equal(v.near({ x: 0, z: 0 }), 0, 'a jam bigger than fits stays plain'); assert.equal(v.close.body.count, CLOSE); handOver(MOVING, 0);
});

test('you see into them: every window is known as one, with seats behind it, level in the car and no wider than it', () => {
  const g = near.dark, A = g.attributes, P = A.aPane, I = g.index.array, kit = Scene3D.prototype.carKit.call({ settings: { quality: 'high' } }); let front = 0, side = 0;
  for (let t = 0; t < I.length; t += 3) {
    const v = [0, 1, 2].map((k) => I[t + k]), col = [0, 1, 2].map((c) => A.color.getComponent(v[0], c)), glass = col[2] > col[0] * 1.7 && col[2] < 0.05, seats = P.getZ(v[0]);
    if (!glass) { for (const i of v) assert.ok(P.getZ(i) <= 0, 'no seats in a tyre'); continue; }
    if (!seats) continue;       // (a mirror)
    for (const i of v) { assert.equal(P.getZ(i), seats); assert.ok(P.getY(i) >= -1e-6 && P.getY(i) <= 1 + 1e-6); assert.ok(Math.abs(P.getX(i)) <= (seats === 2 ? 0.71 : 0.95) || (seats === 1 && P.getX(i) === 5), `${P.getX(i)}`);      // (5: the SUV's trunk, no seat there)
      if (seats === 2) assert.ok(Math.abs(P.getX(i) - A.position.getX(i) * WID) < 1e-3, 'meters across the car'); }
    if (seats === 2) front++; else side++;
  }
  assert.equal(front, 4); assert.ok(side >= 12, `${side}`);
  // the shader reads them, only for the part that has them; the plain car far off has none and still shows some light
  const src = (m) => { const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; m.onBeforeCompile(sh); return sh; }, trim = src(kit.far.trim), paint = src(kit.far.paint);
  assert.match(trim.vertexShader, /vPane = aPane;/); assert.match(trim.fragmentShader, /if \(vPane\.z > 0\.5\)/); assert.ok(trim.fragmentShader.indexOf('vec3 totalEmissiveRadiance') < trim.fragmentShader.indexOf('kGl = ')); assert.match(trim.fragmentShader, /kShine \* \(1\.0 \+ 1\.4 \* kGl\)/); assert.doesNotMatch(paint.vertexShader + paint.fragmentShader, /aPane|kGl/);
  assert.notEqual(kit.far.trim.customProgramCacheKey(), kit.far.paint.customProgramCacheKey());
});

test('the plain car has windows too: each pane knows how far up it is, posts between them in the body\'s color, on Low and Medium', async () => {
  const { carGeometry } = await import('../src/render.js');
  for (const low of [true, false]) {
    const g = carGeometry(low), p = g.dark.attributes.position, w = g.dark.attributes.aPane, idx = g.dark.index.array; let panes = 0, y0 = 9, y1 = -9; for (const i of idx) if (w.getZ(i) > 0) { panes++; y0 = Math.min(y0, w.getY(i)); y1 = Math.max(y1, w.getY(i)); assert.ok(p.getY(i) > 0.66 && p.getY(i) < 0.98, 'only up in the cabin'); assert.ok(Math.abs(w.getX(i)) < 1.05, `${w.getX(i)} m`); }
    assert.equal(panes, 24, 'four panes of two triangles'); assert.ok(Math.abs(y0) < 1e-3 && Math.abs(y1 - 1) < 1e-3); for (const k of ['aPos', 'bPos', 'cPos']) assert.equal(g.dark.attributes[k].count, w.count);
    const b = g.body.attributes, n = g.body.index.count / 3; assert.ok(n < (low ? 66 : 190), `${n} triangles`); for (let i = 0; i < b.normal.count; i++) assert.ok(Math.abs(Math.hypot(b.normal.getX(i), b.normal.getY(i), b.normal.getZ(i)) - 1) < 0.02);
    let out = 0; for (let i = 0; i < b.position.count; i++) if (b.position.getY(i) > 0.7 && b.position.getY(i) < 0.95 + 0.03 && Math.abs(b.position.getX(i)) > 0.38) out++; assert.ok(low || out >= 12, 'posts at the sides'); let painted = 0; for (const i of idx) if (w.getZ(i) === 3) painted++; assert.equal(painted, low ? 12 : 0, 'on Low they are painted on the two sides');
  }
});

test('the plain cars are made once, while the first place is still loading, and every place gets its own copy', () => {
  const todo = [], s = { settings: { quality: 'low' }, warm: Scene3D.prototype.warm, carKit: Scene3D.prototype.carKit }; s.warm((f) => todo.push(f)); let n = 0; while (todo.length) { todo.shift()(); n++; } assert.ok(n >= 4, 'a piece at a time');
  const fresh = carGeometry(true), a = s.carKit().far, b = (s.carParts = null, s.carKit().far); for (const [part, mine] of [['body', a.body], ['dark', a.dark]]) for (const [k, v] of Object.entries(fresh[part].attributes)) assert.deepEqual(mine.attributes[k].array, v.array, `${part} ${k}`);
  assert.notEqual(a.body, b.body); a.body.attributes.position.array.fill(7); assert.deepEqual(b.body.attributes.position.array, fresh.body.attributes.position.array, 'what one place does to its cars stays there');
});

test('no way to see into the metal: from behind, in front, above and the sides the first thing met faces you', () => {
  // (the van, the pickup and the SUV had no back to their cabins: it was turned inside out, and you saw the deck through it)
  for (const name of KINDS) {
    const P = corners(near.body, name); let seen = 0;
    for (const [axis, dir] of [[2, 1], [2, -1], [1, -1], [0, 1], [0, -1]]) {
      const [u, v] = [0, 1, 2].filter((c) => c !== axis), lo = [-0.6, 0.62, -2.15], hi = [0.6, H(name) - 0.12, 2.15], n = 9;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const U = lo[u] + (hi[u] - lo[u]) * (i + 0.37) / n, W = lo[v] + (hi[v] - lo[v]) * (j + 0.41) / n; let best = null;
        for (let k = 0; k < P.length; k += 3) {
          const [a, b, c] = [P[k], P[k + 1], P[k + 2]], d = (b[u] - a[u]) * (c[v] - a[v]) - (c[u] - a[u]) * (b[v] - a[v]); if (Math.abs(d) < 1e-9) continue;
          const s = ((U - a[u]) * (c[v] - a[v]) - (c[u] - a[u]) * (W - a[v])) / d, t = ((b[u] - a[u]) * (W - a[v]) - (U - a[u]) * (b[v] - a[v])) / d; if (s < 0 || t < 0 || s + t > 1) continue;
          const at = (a[axis] + s * (b[axis] - a[axis]) + t * (c[axis] - a[axis])) * dir, face = (axis === 1 ? -d : d) * dir < 0; if (!best || at < best.at - 1e-4) best = { at, face };
        }
        if (best) { seen++; assert.ok(best.face, `${name}: inside out at ${U.toFixed(2)}, ${W.toFixed(2)} looking along ${'xyz'[axis]} ${dir}`); }
      }
    }
    assert.ok(seen > 200, `${name}: ${seen}`);
  }
});

test('every window of every kind knows how far up it each corner is: no bars across the glass', () => {
  const g = near.dark, w = g.attributes.aPane, I = g.index.array; let trunk = 0;
  for (const name of KINDS) {
    const P = corners(g, name), K = SHAPE[name === 'taxi' ? 'sedan' : name], [lo, hi] = K.win;
    for (let k = 0; k < I.length; k += 3) {
      if (w.getZ(I[k]) !== 1) continue; const [a, b, c] = [P[k], P[k + 1], P[k + 2]], area = Math.abs((b[1] - a[1]) * (c[2] - a[2]) - (c[1] - a[1]) * (b[2] - a[2])); if (area < 1e-3) continue;
      for (let j = 0; j < 3; j++) assert.ok(Math.abs(w.getY(I[k + j]) - (P[k + j][1] - lo) / (hi - lo)) < 0.02, `${name}: ${w.getY(I[k + j])} at ${P[k + j]}`);
      if (w.getX(I[k]) > 2) { trunk++; assert.equal(name, 'suv'); }
    }
  }
  assert.equal(trunk, 4, 'the SUV has one on each side');
});

test('in a replay the cars stand still and only the camera flies: every car it comes near has its body, once, in its colour, and a bus has only its own', () => {
  const kit = Scene3D.prototype.carKit.call({ settings: { quality: 'high' } }), v = new TrafficView({ ...kit.moving, max: 24 }); v.wear({ ...kit.near(MOVING.near), reach: NEAR.high }); v.bus = null;
  const cars = Array.from({ length: 12 }, (_, i) => ({ x: i * 24, z: (i % 2) * 6, y: 0, dx: 1, dz: 0, len: 4.6, wid: 1.8, h: 1.45, grow: 1, colour: i % 3 ? '#a02020' : '#2040a0', kind: 'sedan' })); v.update(cars, () => 0, 0);
  // (a bus leaves its place among the cars empty: as update() writes it)
  v.body.instanceMatrix.array.fill(0, 5 * 16, 5 * 16 + 12); let seen = 0; const C = v.close, want = new THREE.Color(), got = new THREE.Color();
  for (let x = -40; x < 300; x += 2.5) {
    const R = v.near({ x, y: 2, z: 12 }), bodies = new Map(); assert.equal(R, NEAR.high); for (let k = 0; k < C.body.count; k++) { const at = C.body.instanceMatrix.array[k * 16 + 12]; assert.ok(!bodies.has(at)); bodies.set(at, k); }
    for (const [i, q] of cars.entries()) { const d = Math.hypot(q.x - x, q.z - 12); if (i === 5) { assert.ok(!bodies.has(q.x)); continue; } if (d > R) continue; assert.ok(bodies.has(q.x), `car ${i}, ${d.toFixed(0)} m from the camera, is only lamps`); C.body.getColorAt(bodies.get(q.x), got); assert.ok(Math.abs(got.r - want.setStyle(q.colour).r) < 1e-6); seen++; }
  }
  assert.ok(seen > 100, `${seen}`);
  const src = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8'); assert.match(src.slice(src.indexOf('\n  render() {')), /^[^]{0,2600}this\.traffic\.near\(this\.camera\.position\)/, 'chosen when the picture is drawn');
});

test('the face of a car: each lamp, the grille and both plates know in metres where along them you look, and the plates can be read', () => {
  const A = near.dark.attributes, P = A.aPane, I = near.dark.index.array, seen = {};
  for (let t = 0; t < I.length; t += 3) {
    const v = [I[t], I[t + 1], I[t + 2]], z = P.getZ(v[0]); if (z >= 0) continue; assert.ok(v.every((i) => P.getZ(i) === z), 'one thing to a face');
    const F = (seen[z] = seen[z] || { n: 0, most: 0, low: 9, high: -9, front: 0, y: new Set() }); F.n++; if (A.position.getZ(v[0]) > 0) F.front++;
    for (const i of v) { F.most = Math.max(F.most, Math.abs(P.getX(i))); F.y.add(P.getY(i)); F.low = Math.min(F.low, A.position.getY(i) * HIGH); F.high = Math.max(F.high, A.position.getY(i) * HIGH); }
    // as far apart along it as they are on the car, at its foot
    for (const [a, b] of [[v[0], v[1]], [v[1], v[2]], [v[2], v[0]]]) { if (P.getY(a) || P.getY(b)) continue; const d = Math.hypot((A.position.getX(a) - A.position.getX(b)) * WID, (A.position.getZ(a) - A.position.getZ(b)) * LEN), u = Math.abs(P.getX(a) - P.getX(b)); assert.ok(Math.abs(d - u) < 0.012, `${u.toFixed(3)} m along for ${d.toFixed(3)}`); }
  }
  assert.deepEqual(Object.keys(seen).map(Number).sort((a, b) => a - b), Object.values(LAMP).sort((a, b) => a - b)); for (const F of Object.values(seen)) assert.deepEqual([...F.y].sort(), [0, 1]);
  const h = (k) => seen[LAMP[k]]; assert.equal(h('head').front, h('head').n); assert.equal(h('tail').front, 0); assert.equal(h('plate').front, h('plate').n / 2, 'one in front, one behind');
  assert.ok(h('head').most > 0.55 && h('head').most < 0.85, `lamps ${h('head').most.toFixed(2)} m long`); assert.ok(Math.abs(h('plate').most - 0.26) < 1e-3); assert.ok(h('plate').high < h('tail').high && h('intake').high <= h('grille').low);
  // the letters: three dots by five each, every one another, none empty; the shader has the same numbers
  const nums = (name) => FACE.match(new RegExp(name + '\\[\\d+\\] = int\\[\\d+\\]\\(([^)]*)\\)'))[1].split(',').map(Number), abc = nums('PLATE_ABC'), dig = nums('PLATE_123');
  assert.equal(abc.length, 8); assert.equal(dig.length, 10); assert.equal(new Set([...abc, ...dig]).size, 18); const draw = (g) => [0, 1, 2, 3, 4].map((y) => [0, 1, 2].map((x) => ((g >> (14 - y * 3 - x)) & 1 ? '#' : '.')).join('')).join('/');
  assert.equal(draw(abc[0]), '#.#/#.#/##./#.#/#.#', 'a K'); assert.equal(draw(dig[7]), '###/..#/.#./.#./.#.', 'a 7'); assert.equal(draw(448), '.../.../###/.../...', 'the dash');
  // on no kind of car does the paint come through its lamps: a slice of the body goes up all the way, and they lie on it
  for (const [kind, K] of Object.entries(SHAPE)) for (const z of [2.3, 2.26, 2.16, 1.99, -2.02, -2.14, -2.25, -2.3]) { const S = slice(z, K); for (let i = 1; i < 6; i++) assert.ok(S[i][1] >= S[i - 1][1] - 1e-9, `${kind} folds at z ${z}: ${S[i - 1][1].toFixed(3)} then ${S[i][1].toFixed(3)}`); }
  // the plain car far off has the same on its lamps and grille, on Low too
  for (const low of [true, false]) {
    const g = carGeometry(low).dark, Q = g.attributes.aPane, X = g.attributes.position, n = {}; for (const i of g.index.array) { const z = Q.getZ(i); if (z >= 0) continue; n[z] = (n[z] || 0) + 1; assert.ok(Q.getY(i) >= 0 && Q.getY(i) <= 1); assert.ok(X.getZ(i) > 0 === (z !== LAMP.tail), 'at its own end'); assert.ok(Math.abs(Q.getX(i)) <= 0.45, `${Q.getX(i)} m`); }
    assert.ok(n[LAMP.head] >= 12 && n[LAMP.tail] >= 12 && n[LAMP.grille] >= 6, JSON.stringify(n));
  }
});
test('on Low the paint shows the sky\'s own colors, by how high up it sees: a dark hood is no black hole, and with the picture of the sky on nothing is added', async () => {
  const { shineOn, LOW_SHINE } = await import('../src/carview.js'), sh = { uniforms: {}, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; shineOn(sh); const f = sh.fragmentShader, low = f.slice(f.indexOf('#elif defined( USE_FOG )'), f.indexOf('totalEmissiveRadiance += kUpon'));
  assert.ok(sh.uniforms.uSkyTop && sh.uniforms.uSkySunDir, 'it is given the sky'); assert.ok(low.length > 100 && f.indexOf('vec3 kSkyAt(') < f.indexOf('#elif defined( USE_FOG )')); assert.equal(f.lastIndexOf('#if defined(USE_ENVMAP)', f.indexOf('#elif defined( USE_FOG )')) > 0, true);
  const [, flat, edge] = low.match(/\(([\d.]+) \+ ([\d.]+) \* kEdge\)/).map(Number), give = (c) => (flat + edge * (1 - c) ** 5) * LOW_SHINE; assert.ok(give(1) > 0.04 && give(1) < 0.07, `straight on, as lacquer does: ${give(1)}`); assert.ok(give(0.1) > 5 * give(1) && give(0) < 0.5, 'more along the paint, never a mirror');
  assert.ok(low.includes('if (kUp > 0.0) kUpon = kSkyAt('), 'looked up only where it sees the sky'); const pane = { uniforms: {}, vertexShader: '', fragmentShader: f }; paneOn(pane); assert.ok(pane.fragmentShader.includes('kMuch = 1.0 - 0.3 * kGl;'), 'glass knows it is glass');
});
