// Draw only what you look at: the pieces a big mesh is cut into draw exactly the same triangles, each one
// once, sit inside the bounds they are culled by, and the things that reach back into the level still work.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { cutTriangles, groupSquares, cuttable, cut, Cells, PIECE, WORTH, REACH } from '../src/cells.js';
import { ShadowCache } from '../src/shadowcache.js';
import { rng } from '../src/daily.js';

const mat = new THREE.MeshStandardMaterial();
// n little triangles scattered over a town (indexed or not), with bumpy heights
function town(n, indexed, w = 800, d = 500) {
  const r = rng(7), pos = new Float32Array(n * 9), g = new THREE.BufferGeometry();
  for (let t = 0; t < n; t++) {
    const x = (r() - 0.5) * w, y = r() * 30, z = (r() - 0.5) * d;
    for (let k = 0; k < 3; k++) { pos[t * 9 + k * 3] = x + r() * 3; pos[t * 9 + k * 3 + 1] = y + r() * 3; pos[t * 9 + k * 3 + 2] = z + r() * 3; }
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 9), 3));
  if (indexed) g.setIndex(Array.from({ length: n * 3 }, (_, i) => n * 3 - 1 - i));
  return g;
}
const keys = (index) => { const out = []; for (let i = 0; i < index.length; i += 3) out.push(`${index[i]},${index[i + 1]},${index[i + 2]}`); return out; };

test('every triangle is in exactly one piece, corners in the same order', () => {
  for (const indexed of [false, true]) {
    const g = town(50000, indexed), pos = g.attributes.position.array, ix = g.index ? g.index.array : null;
    const parts = cutTriangles(pos, ix);
    assert.ok(parts.length >= 50000 / PIECE && parts.length <= 12, `${parts.length} pieces`);
    const was = keys(ix || Array.from({ length: 150000 }, (_, i) => i)).sort(), now = parts.flatMap((p) => keys(p.index)).sort();
    assert.equal(now.length, was.length); assert.deepEqual(now, was);
    for (const p of parts) {
      assert.ok(p.index.length / 3 <= PIECE, `${p.index.length / 3} triangles in a piece`);
      const B = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (const v of p.index) for (let a = 0; a < 3; a++) { B[a] = Math.min(B[a], pos[v * 3 + a]); B[a + 3] = Math.max(B[a + 3], pos[v * 3 + a]); }
      assert.deepEqual(p.box, B, 'the box is the piece');
    }
  }
});

test('pieces are compact: together they cover little more ground than the whole', () => {
  const parts = cutTriangles(town(80000, false).attributes.position.array, null);
  const area = parts.reduce((s, { box: b }) => s + (b[3] - b[0]) * (b[5] - b[2]), 0);
  assert.ok(area < 800 * 500 * 1.2, `${Math.round(area)} m2 of pieces over 400000 m2`);
});

test('squares are shared out whole, once each, and one crowded square is left as it is', () => {
  const counts = new Uint32Array(64); counts[3] = 90; counts[4] = 10; counts[60] = 500; counts[17] = 1;
  const g = groupSquares(counts, 8, 100);
  assert.deepEqual(g.flat().sort((a, b) => a - b), [3, 4, 17, 60]);
  assert.ok(g.some((l) => l.length === 1 && l[0] === 60));
  assert.deepEqual(groupSquares(new Uint32Array(9), 3, 10), []);
  assert.ok(groupSquares(Uint32Array.from([6, 6, 6, 6]), 4, 100, 10).every((l) => l.length === 1), 'weight counts');
});

test('a cut mesh: same triangles, same vertices and material, nothing outside its bounds, no longer drawn itself', () => {
  const o = new THREE.Mesh(town(40000, true), mat); o.castShadow = o.receiveShadow = true; o.name = 'escapes'; o.renderOrder = 3;
  const parts = cut(o), v = new THREE.Vector3();
  assert.deepEqual(o.children, parts); assert.equal(o.layers.mask, 0); assert.equal(o.castShadow, false);
  assert.equal(parts.reduce((s, p) => s + p.geometry.index.count, 0), 120000);
  for (const p of parts) {
    assert.equal(p.geometry.attributes.position, o.geometry.attributes.position, 'one copy of the vertices');
    assert.equal(p.material, mat); assert.equal(p.castShadow, true); assert.equal(p.receiveShadow, true); assert.equal(p.renderOrder, 3); assert.equal(p.name, 'escapes');
    for (const i of p.geometry.index.array) { v.fromBufferAttribute(p.geometry.attributes.position, i); if (!p.geometry.boundingSphere.containsPoint(v)) assert.fail('a corner outside the bounds'); }
  }
  // from any spot, the pieces the camera skips hold no triangle it could see
  const cam = new THREE.PerspectiveCamera(72, 1.6, 0.1, 2000), fr = new THREE.Frustum(); let skipped = 0;
  for (let k = 0; k < 8; k++) {
    cam.position.set(Math.cos(k) * 100, 2, Math.sin(k) * 100); cam.rotation.set(0, k * 0.8, 0); cam.updateMatrixWorld();
    fr.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const p of parts) if (!fr.intersectsObject(p)) { skipped++; for (const i of p.geometry.index.array) if (fr.containsPoint(v.fromBufferAttribute(p.geometry.attributes.position, i))) assert.fail('skipped something in view'); }
  }
  assert.ok(skipped >= parts.length * 1.5, `${skipped} pieces skipped over 8 views of ${parts.length}`);
});

test('cut trees: every one kept once with its own place and colour', () => {
  const n = 3000, g = new THREE.IcosahedronGeometry(1, 0), r = rng(3), I = new THREE.InstancedMesh(g, mat, n), m = new THREE.Matrix4(), c = new THREE.Color(), was = [];
  for (let i = 0; i < n; i++) { m.makeRotationY(r() * 6).setPosition((r() - 0.5) * 700, r() * 9, (r() - 0.5) * 700); I.setMatrixAt(i, m); I.setColorAt(i, c.setRGB(r(), r(), r())); was.push([...I.instanceMatrix.array.slice(i * 16, i * 16 + 16), ...I.instanceColor.array.slice(i * 3, i * 3 + 3)].join()); }
  assert.equal(cuttable(I), true);
  const parts = cut(I), now = [];
  assert.ok(parts.length > 3);
  for (const p of parts) { assert.equal(p.geometry, g); assert.ok(p.boundingSphere.radius > 0); for (let i = 0; i < p.count; i++) now.push([...p.instanceMatrix.array.slice(i * 16, i * 16 + 16), ...p.instanceColor.array.slice(i * 3, i * 3 + 3)].join()); }
  assert.deepEqual(now.sort(), was.sort());
});

test('small, see-through, moving and many-material meshes are left alone', () => {
  const big = () => town(WORTH + 10, false), ok = new THREE.Mesh(big(), mat);
  assert.equal(cuttable(ok), true);
  assert.equal(cuttable(new THREE.Mesh(town(WORTH - 10, false), mat)), false);
  assert.equal(cuttable(new THREE.Mesh(big(), new THREE.MeshBasicMaterial({ transparent: true }))), false);
  assert.equal(cuttable(new THREE.Mesh(big(), [mat, mat])), false);
  const live = new THREE.Mesh(big(), mat); live.userData.live = true; assert.equal(cuttable(live), false);
  const sky = new THREE.Mesh(big(), mat); sky.frustumCulled = false; assert.equal(cuttable(sky), false);
  const part = new THREE.Mesh(big(), mat); part.geometry.setDrawRange(0, 30); assert.equal(cuttable(part), false);
  assert.equal(cuttable(new THREE.Group()), false);
});

test('one mesh is cut per frame, later arrivals too, and a new level starts over', () => {
  const L = new THREE.Group(), C = new Cells(), big = () => new THREE.Mesh(town(30000, false), mat);
  L.add(big(), new THREE.Mesh(town(20, false), mat), big());
  assert.ok(C.step(L)); assert.equal(L.children.filter((o) => o.userData.cut).length, 1);
  assert.ok(C.step(L)); assert.equal(C.step(L), null); assert.equal(C.step(L), null);
  const late = big(); L.add(late); assert.equal(C.step(L), late, 'the neighbourhood that loads later is cut as well');
  L.remove(late); const other = big(); L.add(other); C.step(L); C.step(L); assert.equal(C.seen.has(late), false, 'and what is taken away is forgotten');
  const M = new THREE.Group(); M.add(big()); assert.ok(C.step(M)); assert.equal(C.step(M), null); assert.equal(C.step(null), null);
});

test('small details are left out only past their reach, further when zoomed in, and their shadows stay', () => {
  const L = new THREE.Group(), C = new Cells(), g = new THREE.BoxGeometry(2, 2, 2), o = new THREE.Mesh(g, mat); o.name = 'windowUnits'; o.castShadow = true; L.add(o);
  const w = new THREE.Mesh(g, mat); w.name = 'walls'; L.add(w); C.step(L);
  const cam = new THREE.PerspectiveCamera(72, 1, 0.1, 2000), seen = (x) => { cam.position.set(x, 0, 0); C.cull(cam); return o.layers.isEnabled(0); };
  assert.equal(seen(REACH.windowUnits - 5), true); assert.equal(seen(REACH.windowUnits + 5), false); assert.equal(seen(10), true);
  assert.equal(w.layers.isEnabled(0), true);
  cam.fov = 30; assert.equal(seen(REACH.windowUnits + 50), true, 'a zoomed photo keeps them');
  cam.fov = 72; seen(500); assert.equal(o.castShadow, true);
});

test('cutting a mesh does not count as a change of shadows', () => {
  const L = new THREE.Group(), a = new THREE.Mesh(town(40000, true), mat), I = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), mat, 2000), m = new THREE.Matrix4(), r = rng(9);
  for (let i = 0; i < 2000; i++) I.setMatrixAt(i, m.makeTranslation(r() * 500, 0, r() * 500));
  a.castShadow = I.castShadow = true; L.add(a, I);
  const sig = () => ShadowCache.prototype.signature(L), was = sig();
  assert.ok(cut(a) && cut(I)); assert.equal(sig(), was);
  a.castShadow = false; I.children[0].castShadow = false; assert.notEqual(sig(), was);
});

test('sky reflections are baked again only once the real sky has visibly changed', async () => {
  const { skyMoved } = await import('../src/render.js');
  const at = (deg, o = {}) => ({ sunDir: { x: Math.cos(deg * Math.PI / 180), y: Math.sin(deg * Math.PI / 180), z: 0 }, top: 0x2f6fd6, mid: 0x7fb0ec, hor: 0xd9e6f2, stars: 0, ...o });
  assert.equal(skyMoved(null, at(20)), true); assert.equal(skyMoved(at(20), at(21.5)), false); assert.equal(skyMoved(at(20), at(22.5)), true);
  assert.equal(skyMoved(at(20), at(20, { hor: 0xe8c090 })), true); assert.equal(skyMoved(at(20), at(20, { stars: 0.4 })), true);
});

test('the scene follows what the device can hold: sharpness, edge samples, bloom', async () => {
  const { Scene3D } = await import('../src/render.js');
  let pr = 2; const samples = [], post = () => ({ setSamples: (n) => samples.push(n), dispose() { samples.push('off'); } });
  const sc = { prCap: 2, settings: { quality: 'high' }, post: post(), renderer: { getPixelRatio: () => pr, setPixelRatio: (v) => { pr = v; } }, fitPost: Scene3D.prototype.fitPost };
  const set = (r) => Scene3D.prototype.setRung.call(sc, r);
  set({ pr: 1.3, msaa: 2, bloom: true }); assert.equal(pr, 1.3); assert.equal(samples.at(-1), 2);
  set({ pr: 9, msaa: 4, bloom: true }); assert.equal(pr, 2, 'never sharper than the setting allows'); assert.equal(samples.at(-1), 4);
  set({ pr: 1, msaa: 4, bloom: false }); assert.equal(sc.post, null); assert.equal(samples.at(-1), 'off');
  sc.post = post(); set(null); assert.equal(pr, 2); assert.equal(samples.at(-1), 4);
});
