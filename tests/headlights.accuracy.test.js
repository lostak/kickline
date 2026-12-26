// Headlights light what is in front of a car (headlights.js): the fan itself, the map the materials read, the cars past it.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { FAN, HEADS, fan, headMap, lightHeads, litPart, middle, shown } from '../src/headlights.js';
import { withLamps } from '../src/nightlight.js';
import { TrafficView } from '../src/trafficview.js';

const { N, cell, tall } = FAN, map = (lamps, cx = 0, cz = 0, y0 = -tall / 2) => headMap(new Uint8Array(N * N * 4), lamps, cx, cz, y0);
const at = (px, x, z, cx = 0, cz = 0) => { const i = Math.floor((x - cx) / cell + N / 2), j = Math.floor((z - cz) / cell + N / 2), o = (j * N + i) * 4; return { v: (px[o] / 255) ** 2, x: px[o + 1] / 127.5 - 1, z: px[o + 2] / 127.5 - 1, y: px[o + 3] / 255 * tall }; };

test('a low beam: nothing behind the bumper, strongest a few meters ahead, wider and weaker further out, gone at its reach', () => {
  assert.equal(fan(-1.5, 0), 0); assert.equal(fan(FAN.reach, 0), 0); assert.equal(fan(5, 9), 0);
  let best = 0, where = 0; for (let a = -1; a < FAN.reach; a += 0.1) { const f = fan(a, 0); assert.ok(f >= 0 && f <= 1); if (f > best) { best = f; where = a; } }
  assert.ok(where > 1.5 && where < 5, `strongest at ${where}`); assert.ok(best > 0.8);
  for (let a = where + 0.5; a < FAN.reach; a += 0.5) assert.ok(fan(a, 0) < fan(a - 0.5, 0), `fades at ${a}`);
  assert.equal(fan(2, 3), 0); assert.ok(fan(12, 3) > 0, 'the fan opens'); assert.equal(fan(8, 2), fan(8, -2));
});

test('the map: light ahead of the car whichever way it points, where from, and how high the car stands', () => {
  for (let k = 0; k < 12; k++) {
    const w = k * Math.PI / 6 + 0.1, l = { x: 3, y: 5.5, z: -4, dx: Math.sin(w), dz: Math.cos(w), k: 1 }, px = map([l]);
    for (const a of [3, 6, 10]) { const q = at(px, l.x + l.dx * a, l.z + l.dz * a); assert.ok(Math.abs(q.v - fan(a, 0)) < 0.14, `${a} m ahead: ${q.v} for ${fan(a, 0)}`); assert.ok(q.x * -l.dx + q.z * -l.dz > 0.95, 'it comes from the car'); assert.ok(Math.abs(q.y - tall / 2 - 5.5) < 0.1, 'its height'); }
    assert.equal(at(px, l.x - l.dx * 4, l.z - l.dz * 4).v, 0, 'dark behind it');
    let edge = 0; for (let i = 0; i < N; i++) for (const o of [i, (N - 1) * N + i, i * N, i * N + N - 1]) edge = Math.max(edge, px[o * 4]); assert.equal(edge, 0);
  }
});

test('where two fans meet the brighter one counts, in either order; a car at the rim fades', () => {
  const a = { x: 0, y: 0, z: 0, dx: 0, dz: 1, k: 1 }, b = { x: 0, y: 0, z: 18, dx: 0, dz: -1, k: 1 }, P = map([a, b]), Q = map([b, a]);
  for (const z of [3, 6, 13, 15]) { const p = at(P, 0.2, z), q = at(Q, 0.2, z); assert.equal(p.v, q.v); assert.ok(z < 9 ? p.z < -0.9 : p.z > 0.9, `from the nearer car at ${z}`); }
  assert.equal(shown(0, 0, 0, 0), 1); assert.equal(shown(N * cell / 2, 0, 0, 0), 0); assert.ok(Math.abs(shown(0, N * cell / 2 - FAN.edge / 2, 0, 0) - 0.5) < 1e-9);
});

test('the map lies ahead of you on whole texels, and says nothing by day or with no car near', () => {
  const [x, z] = middle(10.3, -7.8, 0, 2); assert.equal(x % cell, 0); assert.equal(z % cell, 0); assert.ok(Math.abs(z - (FAN.ahead - 7.8)) <= cell / 2 && Math.abs(x - 10.3) <= cell / 2);
  assert.ok(N * cell / 2 - FAN.ahead >= 12, 'and still a little behind you');
  const l = { x: 5, y: 1, z: 5, dx: 1, dz: 0, k: 1 };
  assert.equal(lightHeads([l], 0, 0, 2, 0), 0); assert.equal(HEADS.box.value.w, 0); assert.equal(lightHeads([{ ...l, x: 300 }], 0, 0, 2, 1), 0); assert.equal(HEADS.box.value.w, 0);
  assert.equal(lightHeads([l], 0, 0, 2, 0.5), 1); assert.equal(HEADS.box.value.w, FAN.power / 2); assert.equal(HEADS.y0.value.x, 2 - tall / 2); assert.ok(HEADS.y0.value.y > 2.5 && HEADS.y0.value.y < 5); assert.equal(HEADS.box.value.x, -N * cell / 2);
});

test('the piece with light in it leaves out nothing lit, and is no bigger than need be', () => {
  for (let k = 0; k < 10; k++) {
    const L = [0, 1, 2].map((i) => { const w = k * 0.63 + i * 2.1; return { x: 6 * i - 8, y: 0, z: 5 - 7 * i, dx: Math.sin(w), dz: Math.cos(w), k: 1 }; }), px = map(L), [mx, mz, hx, hz] = litPart(L);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (px[(j * N + i) * 4] > 5) { const x = (i + 0.5 - N / 2) * cell, z = (j + 0.5 - N / 2) * cell; assert.ok(Math.abs(x - mx) < hx && Math.abs(z - mz) < hz, `${x}, ${z} is lit`); }
  }
  const far = litPart([{ x: 35, z: 0, dx: 1, dz: 0 }, { x: -60, z: -60, dx: 0, dz: -1 }], [0, 0]); assert.equal(far[0] + far[2], N * cell / 2); assert.equal(far[1] - far[3], -N * cell / 2);
  const [x, z, hx, hz] = litPart([{ x: 0, z: 0, dx: 0, dz: 1 }]); assert.equal(x, 0); assert.ok(z > 8 && hx < 11 && hz < 12);
});

test('every lit material reads the map, and three\'s own shader still holds the place for it', () => {
  const m = withLamps(new THREE.MeshStandardMaterial()), sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; m.onBeforeCompile(sh, null);
  assert.equal(sh.uniforms.uHeadTex, HEADS.tex); assert.equal(sh.uniforms.uHeadBox, HEADS.box); assert.equal(sh.uniforms.uHeadY, HEADS.y0); assert.equal(sh.uniforms.uHeadLit, HEADS.lit);
  assert.equal(sh.fragmentShader.split('texture2D(uHeadTex').length, 2); assert.ok(sh.fragmentShader.indexOf('uniform sampler2D uHeadTex') < sh.fragmentShader.indexOf('texture2D(uHeadTex'));
});

test('a car on the map has no plain patch, one past it has, one at the rim some of both; parked cars light nothing', () => {
  const g = new THREE.BufferGeometry(), m = new THREE.MeshBasicMaterial(), V = new TrafficView({ body: g, dark: g, paint: m, trim: m, max: 8 });
  const car = (z, o = {}) => ({ x: 0, z, dx: 0, dz: 1, len: 4.4, wid: 1.8, h: 1.5, grow: 1, colour: '#fff', ...o }), cars = [car(20), car(120), car(FAN.ahead + N * cell / 2 - FAN.edge / 2 - 7.2), car(30, { parked: true })];
  V.update(cars, () => 0, 1); assert.equal(V.heads.length, 3); assert.ok(Math.abs(V.heads[0].z - 22.2) < 1e-9);
  const eye = new THREE.Vector3(0, 2, 0), way = new THREE.Vector3(0, 0, 1);
  for (let k = 0; k < 2; k++) {                          // (twice from the same cars: a replay's camera moves while they stand)
    assert.equal(V.lightUp(eye, way), 2); assert.equal(V.beam.count, 2); const zs = [14, 30].map((o) => V.beam.instanceMatrix.array[o]);
    assert.ok(Math.abs(zs[0] - 126.8) < 1e-3 && zs[1] < 70, zs.join()); assert.ok(V.beam.instanceColor.array[0] === 1 && V.beam.instanceColor.array[3] > 0.2 && V.beam.instanceColor.array[3] < 0.8);
  }
  V.update(cars, () => 0, 0); assert.equal(V.lightUp(eye, way), 0); assert.equal(V.beam.visible, false); assert.equal(HEADS.box.value.w, 0);
});
