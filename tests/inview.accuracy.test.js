// The trees that go to the graphics card: every one that can be in the picture, none that can't, the same trees as before,
// and the lists that the shadows are drawn from are left alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { ASIDE_LAYER } from '../src/shadowcache.js';
import { InView, PAD, sides } from '../src/inview.js';
import { Unseen } from '../src/unseen.js';
import { cuttable } from '../src/cells.js';

const forest = (n, half, seed = 1) => { const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, L = new THREE.Group(), shape = [new THREE.IcosahedronGeometry(1, 1), new THREE.CylinderGeometry(0.1, 0.2, 1, 5)], mat = [new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial()], M = new THREE.Matrix4(), C = new THREE.Color();
  for (let k = 0; k < 6; k++) { const crown = k < 4, o = new THREE.InstancedMesh(shape[crown ? 0 : 1], mat[crown ? 0 : 1], n / 6 | 0); o.name = crown ? 'crowns' : 'trunks'; o.castShadow = true; o.receiveShadow = k % 2 === 0; for (let i = 0; i < o.count; i++) { const s = 1 + 2 * R(); o.setMatrixAt(i, M.makeRotationY(R() * 6).scale(new THREE.Vector3(s, s * 1.2, s)).setPosition((R() - 0.5) * 2 * half, 3 + R() * 3, (R() - 0.5) * 2 * half)); o.setColorAt(i, C.setRGB(R(), R(), R())); } L.add(o); }
  return L; };
const lists = (L) => L.children.filter((o) => o.name === 'crowns' || o.name === 'trunks'), views = (L) => L.children.filter((o) => o.name === 'treesInView');
const row = (o, i) => [...o.instanceMatrix.array.subarray(i * 16, i * 16 + 16), ...o.instanceColor.array.subarray(i * 3, i * 3 + 3), o.receiveShadow, o.geometry.id].join();
const camAt = (x, z, yaw, pitch = 0, fov = 70, w = 412 / 915) => { const c = new THREE.PerspectiveCamera(fov, w, 0.1, 900); c.position.set(x, 2, z); c.lookAt(x + Math.sin(yaw) * Math.cos(pitch), 2 + Math.sin(pitch), z + Math.cos(yaw) * Math.cos(pitch)); c.updateMatrixWorld(); return c; };

test('whichever way you look, every tree in the picture is handed over once, and few that are not in it', () => {
  const L = forest(1200, 200), V = new InView(L, lists), F = new THREE.Frustum(), S = new THREE.Sphere(); let given = 0, all = 0, inside = 0;
  for (let k = 0; k < 120; k++) {
    const cam = camAt(Math.sin(k) * 90, Math.cos(k * 1.7) * 90, k * 0.37, 0.9 * Math.sin(k * 0.6), 50 + k % 40, k % 2 ? 0.45 : 2.2); V.update(cam); F.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const got = new Map(); for (const o of views(L)) { assert.equal(o.visible, o.count > 0); for (let i = 0; i < o.count; i++) { const r = row(o, i); assert.ok(!got.has(r), 'twice'); got.set(r, 1); } }
    for (const o of lists(L)) for (let i = 0; i < o.count; i++) { all++; const A = o.instanceMatrix.array, e = i * 16, s = Math.max(Math.hypot(A[e], A[e + 1], A[e + 2]), A[e + 5]) * o.geometry.boundingSphere.radius; S.center.set(A[e + 12], A[e + 13], A[e + 14]); S.radius = s * PAD.k; if (F.intersectsSphere(S)) { inside++; assert.ok(got.delete(row(o, i)), `view ${k}: a tree in the picture is missing`); } else got.delete(row(o, i)); }
    given += views(L).reduce((a, o) => a + o.count, 0); assert.equal(got.size, 0, 'only trees that stand there');
  }
  assert.ok(given < inside * 1.12, `${given} given, ${inside} in the picture`); assert.ok(given < all * 0.35, `${(given / all).toFixed(2)} of all of them`);
});

test('nearest first; written again only when other trees come into the picture', () => {
  const L = forest(1200, 200), V = new InView(L, lists); assert.ok(V.update(camAt(0, 0, 1))); for (const o of views(L)) for (let i = 1; i < o.count; i++) { const d = (j) => Math.hypot(o.instanceMatrix.array[j * 16 + 12], o.instanceMatrix.array[j * 16 + 14]); assert.ok(d(i) >= d(i - 1) - 1.5); }
  assert.ok(!V.update(camAt(0, 0, 1))); let n = 0; for (let k = 1; k <= 100; k++) n += V.update(camAt(0, k * 0.0005, 1)); assert.ok(n < 15, `${n} of 100 pictures a hair apart`); assert.ok(V.update(camAt(0, 0, 2.4)));
});

test('what stands behind a house is left out, what sticks out over it is not', () => {
  const L = new THREE.Group(), g = new THREE.IcosahedronGeometry(1, 1), o = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial(), 3), M = new THREE.Matrix4(); o.name = 'crowns'; [[0, 4, 60], [0, 30, 60], [80, 4, 60]].forEach((p, i) => { o.setMatrixAt(i, M.makeScale(2, 2, 2).setPosition(...p)); o.setColorAt(i, new THREE.Color(i / 3, 0, 0)); }); L.add(o);
  const U = new Unseen(); U.town([{ pts: [{ x: -15, z: 20 }, { x: 15, z: 20 }, { x: 15, z: 30 }, { x: -15, z: 30 }], top: 9 }]); const cam = camAt(0, 0, 0, 0.1, 100, 2); U.look(0, 2, 0); const V = new InView(L, lists); V.update(cam, U); const v = views(L)[0], seen = [...Array(v.count)].map((_, i) => `${v.instanceMatrix.array[i * 16 + 12]},${v.instanceMatrix.array[i * 16 + 13]}`).sort(); assert.deepEqual(seen, ['0,30', '80,4']);
});

test('the lists themselves are as they were, for the shadows; trees that come, move or drown follow', () => {
  const L = forest(600, 60), O = lists(L), was = O.map((o) => [...o.instanceMatrix.array].join()), V = new InView(L, lists), cam = camAt(0, 0, 1), sum = () => views(L).reduce((a, o) => a + o.count, 0); V.update(cam);
  assert.deepEqual(O.map((o) => [...o.instanceMatrix.array].join()), was); for (const o of O) { assert.ok(o.castShadow && o.visible && o.count === 100); assert.equal(o.layers.mask & 1, 0, 'not drawn twice'); assert.ok(!cuttable(o)); } assert.ok(views(L).every((o) => !o.castShadow && o.userData.live)); assert.equal(views(L).length, 4, 'one list for each shape that is lit alike');
  const n = sum(), i = [...Array(100).keys()].find((j) => { const A = O[0].instanceMatrix.array, e = j * 16, p = new THREE.Vector3(A[e + 12], A[e + 13], A[e + 14]).project(cam); return Math.abs(p.x) < 0.9 && Math.abs(p.y) < 0.9 && p.z < 1; }); assert.ok(i >= 0);
  O[0].instanceMatrix.array.fill(0, i * 16, i * 16 + 12); O[0].instanceMatrix.needsUpdate = true; V.update(cam); assert.equal(sum(), n - 1, 'drowned'); const more = forest(6, 60, 5).children[0]; more.setMatrixAt(0, new THREE.Matrix4().setPosition(Math.sin(1) * 9, 3, Math.cos(1) * 9)); more.geometry = O[0].geometry; more.material = O[0].material; more.receiveShadow = true; L.add(more); V.update(cam); assert.equal(sum(), n, 'planted'); assert.equal(views(L).length, 4, 'no lists left behind');
  // out of the picture, but not out of the shadows
  for (const o of lists(L)) { assert.ok(o.layers.isEnabled(ASIDE_LAYER) && o.castShadow); assert.equal(o.layers.mask & 1, 0); } for (const o of views(L)) assert.equal(o.castShadow, false);
});

test('two thousand trees take well under a millisecond', () => {
  const L = forest(2400, 300), V = new InView(L, lists); V.update(camAt(0, 0, 0)); let ms = 0; for (let r = 0; r < 3; r++) { const t = performance.now(); for (let k = 0; k < 200; k++) V.update(camAt(0, 0, r + k * 0.02)); const q = (performance.now() - t) / 200; ms = r ? Math.min(ms, q) : q; } assert.ok(ms < 1, `${ms.toFixed(2)} ms`);
});
test('the sides of the picture: a point in the middle is inside of all six', () => { const F = sides(camAt(0, 0, 0)); for (let s = 0; s < 24; s += 4) assert.ok(F[s] * 0 + F[s + 1] * 2 + F[s + 2] * 10 + F[s + 3] > 0); assert.ok([0, 4, 8, 12, 16, 20].some((s) => F[s + 1] * 2 + F[s + 2] * -10 + F[s + 3] < 0)); });
