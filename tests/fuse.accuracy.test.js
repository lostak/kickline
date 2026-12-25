// A rider drawn as one mesh per material (src/fuse.js) is the same rider: every vertex where its part puts it,
// every triangle in its part's material, hidden parts gone, and one shadow with all of what casts one.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { buildSkater } from '../src/render.js';
import { fuse, fusible, disposeFused } from '../src/fuse.js';

const world = { height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }), rails: [], solids: [] };
const state = (o = {}) => ({ pos: { x: 812.4, y: 3.1, z: -455.7 }, vel: { x: 0, y: 0, z: 6 }, yaw: 0.4, grounded: true, time: 1, push: 0, air: null, bail: 0, ...o });
const tri = (g, i) => [0, 1, 2].map((k) => g.index ? g.index.getX(i * 3 + k) : i * 3 + k);
const v = new THREE.Vector3(), nm = new THREE.Matrix3();

// every triangle of the parts: material -> list of nine world coordinates and three normals
function loose(parts) {
  const out = new Map(), add = (m, t) => { if (!out.has(m)) out.set(m, []); out.get(m).push(t); };
  for (const { o } of parts) {
    let on = true; for (let q = o; q; q = q.parent) on = on && q.visible;
    if (!on) continue;
    const g = o.geometry, mats = [].concat(o.material), n = (g.index ? g.index.count : g.attributes.position.count) / 3;
    nm.getNormalMatrix(o.matrixWorld);
    for (const gr of Array.isArray(o.material) ? g.groups : [{ start: 0, count: n * 3, materialIndex: 0 }]) for (let i = gr.start / 3; i < (gr.start + gr.count) / 3; i++) {
      const t = []; for (const k of tri(g, i)) { v.fromBufferAttribute(g.attributes.position, k).applyMatrix4(o.matrixWorld); t.push(v.x, v.y, v.z); v.fromBufferAttribute(g.attributes.normal, k).applyMatrix3(nm).normalize(); t.push(v.x, v.y, v.z); }
      add(mats[gr.materialIndex], t);
    }
  }
  return out;
}
function drawn(mesh) {
  const g = mesh.geometry, out = [];
  for (let i = 0; i < g.index.count / 3; i++) {
    const t = []; for (const k of tri(g, i)) { v.fromBufferAttribute(g.attributes.position, k).applyMatrix4(mesh.matrixWorld); t.push(v.x, v.y, v.z); v.fromBufferAttribute(g.attributes.normal, k); t.push(v.x, v.y, v.z); }
    const flat = [0, 1, 2].every((a) => t[a] === t[a + 6] && t[a] === t[a + 12]);   // a hidden part: all three corners in one spot
    if (!flat) out.push(t);
  }
  return out;
}
const off = (a, b) => { assert.equal(a.length, b.length, 'the same triangles'); let d = 0; a.forEach((t, i) => t.forEach((x, k) => { d = Math.max(d, Math.abs(x - b[i][k])); })); return d; };

test('a fused rider is the loose one, vertex for vertex, in every pose', () => {
  const scene = new THREE.Scene(), sk = buildSkater(); scene.add(sk.root);
  const parts = []; sk.root.traverse((o) => { if (fusible(o)) parts.push({ o, casts: o.castShadow }); });
  const draws = parts.reduce((a, p) => a + (Array.isArray(p.o.material) ? p.o.geometry.groups.length : 1), 0);
  const casting = new Set(parts.filter((p) => p.casts).flatMap((p) => [].concat(p.o.material)));
  const F = fuse(sk.root);
  assert.equal(F.parts.length, parts.length);
  assert.ok(draws === 48 && F.meshes.length === 9, `${draws} draws are now ${F.meshes.length}`);
  const poses = [state(), state({ yaw: 2.2, vel: { x: 5, y: 0, z: 2 } }), state({ grounded: false, pos: { x: 813, y: 4.4, z: -454 }, vel: { x: 1, y: 2, z: 6 }, air: { t: 0.2, popped: true, spin: 0 } }), state({ bail: 1, vel: { x: 1, y: 0, z: 2 } })];
  for (const [i, s] of poses.entries()) {
    if (i === 1) sk.setGear({ hat: { id: 'none', color: null } });          // bare head
    if (i === 2) sk.setGear({ hat: { id: 'hat-helmet', color: 0x3355ff }, hair: { cut: 'afro' } });   // another hat, and another shape of hair in place
    for (let k = 0; k < 6; k++) { s.time += 1 / 60; sk.update(s, 1 / 60, world); }
    scene.updateMatrixWorld();
    const want = loose(parts), whole = [...want].filter(([m]) => casting.has(m)).flatMap(([, t]) => t);
    for (const m of F.meshes) { const w = want.get(m.material) || []; assert.ok(off(drawn(m), w) < 2e-4, `pose ${i}: ${m.material.color.getHexString()}`); want.delete(m.material); }
    assert.equal(want.size, 0, 'no material left out');
    assert.equal(drawn(F.caster).length, whole.length, `pose ${i}: shadow`);
    for (const m of F.meshes) assert.equal(m.castShadow, casting.has(m.material), 'without the cache the same meshes cast');
    // what it is culled and shadowed by holds all of it
    const box = F.caster.geometry.boundingBox.clone().expandByScalar(1e-4).applyMatrix4(sk.root.matrixWorld);
    for (const m of F.meshes) for (const t of drawn(m)) for (const k of [0, 6, 12]) assert.ok(box.containsPoint(v.set(t[k], t[k + 1], t[k + 2])), 'inside its box');
  }
  disposeFused(sk.root);
});

test('only what moved is written again', () => {
  const scene = new THREE.Scene(), sk = buildSkater(); scene.add(sk.root); sk.update(state(), 1 / 60, world);
  const F = fuse(sk.root), at = F.caster.geometry.attributes.position;
  scene.updateMatrixWorld(); assert.equal(F.stats.moved, 0, 'nothing moved since it was fused');
  const v0 = at.version;
  sk.root.position.x += 40; scene.updateMatrixWorld(); assert.equal(F.stats.moved, 0, 'riding along moves the whole rider, not its vertices'); assert.equal(at.version, v0);
  sk.parts.wheels[0].rotation.x += 1; scene.updateMatrixWorld(); assert.equal(F.stats.moved, 1, 'one wheel'); assert.ok(at.version > v0);
  sk.root.visible = false; sk.parts.wheels[0].rotation.x += 1; scene.updateMatrixWorld(); assert.equal(F.stats.moved, 1, 'nobody sees a hidden rider'); sk.root.visible = true;
});

test('see-through things and signs stay on their own', () => {
  const root = new THREE.Group(), box = new THREE.BoxGeometry(1, 1, 1), solid = new THREE.MeshStandardMaterial();
  const glass = new THREE.Mesh(box, new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.5 })), a = new THREE.Mesh(box, solid), b = new THREE.Mesh(box, solid);
  b.position.x = 2; root.add(glass, a, b);
  const F = fuse(root); assert.equal(F.meshes.length, 1); assert.equal(glass.layers.mask, 1); assert.equal(a.layers.mask, 0);
  assert.equal(F.meshes[0].castShadow, false); assert.equal(F.caster.geometry.index.count, 0, 'nothing here casts a shadow');
});
