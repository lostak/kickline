// The detailed wheels of the cars right beside you (src/carwheel.js): as big as the plain ones and in the same place, on every kind of car and both sides;
// nothing of the plain wheel shows through; only the nearest few, none on Low; and the car trim's shader knows rubber from metal by their colors
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { WHEELS, placeWheels, wheelShape } from '../src/carwheel.js';
import { LEN, NEAR, NearCars, RANGE, RIM_IS, SHAPE, WHEEL, WID, carShape, handOver } from '../src/carview.js';

const g = wheelShape(), P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array, I = g.index.array;
const V = (A, i) => new THREE.Vector3().fromArray(A, i * 3);
// what you meet first from outside at (y, z): [x, corner]
const first = (y, z) => { let x = -9, k = -1; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], d = (P[b + 1] - P[a + 1]) * (P[c + 2] - P[a + 2]) - (P[c + 1] - P[a + 1]) * (P[b + 2] - P[a + 2]); if (d < 1e-12) continue; const u = ((y - P[a + 1]) * (P[c + 2] - P[a + 2]) - (P[c + 1] - P[a + 1]) * (z - P[a + 2])) / d, v = ((P[b + 1] - P[a + 1]) * (z - P[a + 2]) - (y - P[a + 1]) * (P[b + 2] - P[a + 2])) / d; if (u < 0 || v < 0 || u + v > 1) continue; const h = P[a] + u * (P[b] - P[a]) + v * (P[c] - P[a]); if (h > x) { x = h; k = I[i]; } } return [x, k]; };
const metal = (k) => { const c = [C[k * 3], C[k * 3 + 1], C[k * 3 + 2]], top = Math.max(...c); return top >= RIM_IS[0] && top <= RIM_IS[1] && top - Math.min(...c) <= RIM_IS[2]; };

test('round, as big as the plain wheel, inside the car\'s width; every face looks out and is lit from outside', () => {
  let r = 0, low = 9, high = 0; for (let i = 0; i < P.length; i += 3) { r = Math.max(r, Math.hypot(P[i + 1], P[i + 2])); low = Math.min(low, P[i]); high = Math.max(high, P[i]); assert.ok(Math.abs(Math.hypot(N[i], N[i + 1], N[i + 2]) - 1) < 1e-3); }
  assert.ok(r >= 1 && r < 1.02, `${r}`); assert.ok(low > 0.65 && high <= WHEELS.OUT + 1e-6 && high < WID / 2, `${low} to ${high}`);
  for (let i = 0; i < I.length; i += 3) { const a = V(P, I[i]), n = V(P, I[i + 1]).sub(a).cross(V(P, I[i + 2]).sub(a)); if (n.length() > 1e-10) assert.ok(n.dot(V(N, I[i]).add(V(N, I[i + 1])).add(V(N, I[i + 2]))) > 0); }
  assert.ok(I.length / 3 < 2000, `${I.length / 3} triangles`);
});

test('from outside: it covers the plain wheel everywhere; rubber, then the lip, spokes over a brake disc, a hub; the shader takes the metal for metal', () => {
  for (let a = 0; a < 6.28; a += 0.11) for (let r = 0.03; r < 0.93; r += 0.05) assert.ok(first(Math.sin(a) * r, Math.cos(a) * r)[0] > WHEELS.FACE, `${a.toFixed(2)} ${r.toFixed(2)}: the plain wheel shows`);
  const seen = (r, a) => first(Math.sin(a) * r, Math.cos(a) * r), open = 0.3 + Math.PI / WHEELS.SPOKES; assert.ok(!metal(seen(0.88, 1)[1]), 'rubber'); assert.ok(metal(seen(0.72, 1)[1]), 'the lip'); assert.ok(metal(seen(0.15, 0.3)[1]), 'the hub');
  assert.ok(metal(seen(0.4, open)[1]), 'the disc'); assert.ok(!metal(seen(0.6, open)[1]), 'dark round the disc'); assert.ok(seen(0.72, open)[0] - seen(0.4, open)[0] > 0.01, 'the disc lies deeper than the lip');
  let on = 0, all = 0; for (let a = 0; a < 6.2832; a += 0.01) { all++; if (metal(seen(0.6, a)[1])) on++; } assert.ok(on / all > 0.15 && on / all < 0.6, `spokes over ${(on / all).toFixed(2)} of the way round`);
});

test('on every kind of car, however it stands: at its four axle ends, on the street, facing out', () => {
  for (const [kind, K] of Object.entries(SHAPE)) {
    const car = new THREE.Matrix4().compose(new THREE.Vector3(12, 3, -7), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.8, 0)), new THREE.Vector3(WID, K.h, LEN)), out = new Float32Array(64), back = car.clone().invert(); assert.equal(placeWheels(out, 0, car, K, WHEEL.z, WID, LEN), 4);
    const ends = new Set(); for (let w = 0; w < 4; w++) {
      const M = new THREE.Matrix4().fromArray(out, w * 16); assert.ok(M.determinant() > 0, 'not turned inside out'); let low = 9; const mid = new THREE.Vector3(WHEELS.OUT, 0, 0).applyMatrix4(M).applyMatrix4(back); ends.add(`${Math.sign(mid.x)} ${(mid.z * LEN).toFixed(3)}`);
      assert.ok(Math.abs(Math.abs(mid.x * WID) - WHEELS.OUT) < 1e-4 && Math.abs(mid.y * K.h - K.r) < 1e-4, kind);
      for (let i = 0; i < P.length / 3; i++) low = Math.min(low, V(P, i).applyMatrix4(M).y); assert.ok(Math.abs(low - 3) < 0.012, `${kind}: ${low - 3} m over the street`);
    }
    assert.deepEqual([...ends].sort(), [`-1 ${-WHEEL.z}`, `-1 ${WHEEL.z}`, `1 ${-WHEEL.z}`, `1 ${WHEEL.z}`].sort(), kind);
  }
});

test('only the nearest few within reach have them, and a car on Low never does', () => {
  const cars = Array.from({ length: 40 }, (_, i) => ({ x: (i % 8) * 3 - 10, z: Math.floor(i / 8) * 6 - 12, colour: '#ffffff' })).map((c) => ({ ...c, m: new THREE.Matrix4().makeScale(WID, 1.5, LEN).setPosition(c.x, 0, c.z) })), kit = { ...carShape(), paint: new THREE.MeshBasicMaterial(), trim: new THREE.MeshBasicMaterial() };
  const v = new NearCars(new THREE.Group(), kit, cars, NEAR.high, null, WHEELS.CARS.high); v.update({ position: { x: 0, z: 0 } });
  const near = cars.map((c) => ({ c, d: Math.hypot(c.x, c.z) })).sort((a, b) => a.d - b.d).filter((o) => o.d < WHEELS.REACH).slice(0, WHEELS.CARS.high); assert.equal(v.wheels.count, near.length * 4); assert.equal(near.length, WHEELS.CARS.high); assert.equal(v.wheels.material, kit.trim, 'no program of their own');
  const M = new THREE.Matrix4(), at = new Set(); for (let i = 0; i < v.wheels.count; i += 4) { let x = 0, z = 0; for (let k = 0; k < 4; k++) { v.wheels.getMatrixAt(i + k, M); x += M.elements[12] / 4; z += M.elements[14] / 4; } at.add(`${x.toFixed(2)} ${z.toFixed(2)}`); }
  assert.deepEqual([...at].sort(), near.map(({ c }) => `${c.x.toFixed(2)} ${c.z.toFixed(2)}`).sort());
  v.update({ position: { x: 0, z: 90 } }); assert.equal(v.wheels.count, 0); assert.equal(v.wheels.visible, false);
  assert.equal(WHEELS.CARS.low, 0); assert.equal(new NearCars(new THREE.Group(), kit, cars, NEAR.low, null, WHEELS.CARS.low).wheels, null); handOver(RANGE, 0);
});
