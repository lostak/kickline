// The packed triangles of the streets' small pieces, and the trees of the photo a piece at a time: the same answer as the slow way
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { Soup } from '../src/soup.js';
import '../src/tracings.js';
import { canopyTrees, canopyTreesSoon, SLOW } from '../src/place.js';
import { World } from '../src/world.js';

test('packed triangles are the ones put in, with the normals three.js would give them, however many there are', () => {
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 40 - 20, v = () => [r(), r(), r()], S = new Soup(6), pos = [], col = [], conc = [], walk = [];
  for (let i = 0; i < 500; i++) {
    const [a, b, c, cl, u, w, x] = Array.from({ length: 7 }, v), k = i % 3; if (k) S.tri(a, b, c, cl, k, u, w, x); else S.tri(a, b, c, cl);
    pos.push(...a, ...b, ...c); col.push(...cl, ...cl, ...cl); conc.push(k, k, k); walk.push(...(k ? [...u, ...w, ...x] : Array(9).fill(0)));
  }
  const D = S.done(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  assert.equal(S.n, 1500); for (const [k, want, size] of [['position', pos, 3], ['color', col, 3], ['conc', conc, 1], ['walk', walk, 3]]) { assert.equal(D[k][1], size); assert.deepEqual(D[k][0], Float32Array.from(want), k); }
  const n = g.attributes.normal.array; assert.equal(D.normal[0].length, n.length); n.forEach((q, i) => assert.ok(Math.abs(q - D.normal[0][i]) < 1e-5, `normal ${i}`));
  const flat = new Soup(); flat.tri([0, 0, 0], [0, 0, 1], [1, 0, 0], [1, 1, 1]); assert.deepEqual([...flat.done().normal[0]].map((q) => q + 0), [0, 1, 0, 0, 1, 0, 0, 1, 0]); flat.tri([1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]); assert.ok(flat.done().normal[0].every(Number.isFinite));
  assert.deepEqual(Object.values(new Soup().done()).map(([a]) => a.length), [0, 0, 0, 0, 0]);
});

test('the trees in the photo are the same read in short turns, and no turn holds up a frame', async () => {
  const W = 1024, data = new Uint8ClampedArray(W * W * 4); for (let i = 0; i < W * W; i++) { const x = i % W, y = Math.floor(i / W), k = 1 + 0.35 * Math.sin(x * 0.9) * Math.sin(y * 0.7), wood = Math.sin(x / 60) + Math.sin(y / 47) > 0; data.set(wood ? [50 * k, 76 * k, 42 * k, 255] : [150, 148, 146, 255], i * 4); }
  const imagery = { canvas: { width: W, height: W }, uv: (x, z) => [(x + 256) / 512, 1 - (z + 256) / 512], mpp: 0.5 }, R = 240, lvl = { roads: [{ pts: [{ x: -240, z: 0 }, { x: 240, z: 0 }], hw: 4 }], trees: [{ x: -60, z: -60 }], poly: [{ x: -20, z: 20 }, { x: 20, z: 20 }, { x: 20, z: 50 }, { x: -20, z: 50 }], buildings: [], world: new World([], { size: R, round: true }) };
  const once = canopyTrees(lvl, imagery, R, data); assert.ok(once.length > 300, `${once.length} trees`);
  let clock = 0, rests = 0, at = 0, most = 0; const soon = await canopyTreesSoon(lvl, imagery, R, { pixels: data, ms: 5, now: () => (clock += 1), rest: async () => { rests++; most = Math.max(most, clock - at); at = clock; } });
  assert.deepEqual(soon, once); assert.ok(rests > 100, `${rests} turns`); assert.ok(most <= 9);
  // (frames of 20 ms: still 5 a turn; of 100: 25, a fifth of the time; of a second: never more than SLOW)
  for (const [frame, want] of [[20, 5], [100, 25], [1000, SLOW]]) { let c = 0, from = 0, turns = 0, long = 0; const l = await canopyTreesSoon(lvl, imagery, R, { pixels: data, ms: 5, now: () => (c += 0.5), rest: async () => { turns++; if (turns > 1) long = Math.max(long, c - from); c += frame; from = c; } }); assert.deepEqual(l, once); assert.ok(long > want * 0.8 && long <= want + 2.5, `frames of ${frame}: ${long} ms a turn`); }
  // (the longest piece between two places to stop, in real time: a small part of the whole)
  const real = []; let t = performance.now(); const t0 = t; await canopyTreesSoon(lvl, imagery, R, { pixels: data, ms: 0, rest: async () => { const n = performance.now(); real.push(n - t); t = n; } }); const all = performance.now() - t0; real.sort((a, b) => b - a); assert.ok(real[2] < all * 0.25, `${real[2]} of ${all} ms`);
  assert.deepEqual(await canopyTreesSoon({ ...lvl, buildings: null }, imagery, R, { pixels: data }), [], 'a photo that cannot be read: no trees, no error');
});
