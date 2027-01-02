// A rider is about 40 little meshes (each wheel, shin, cuff...), and every one of them is an order to the
// graphics card that the processor has to write, twice when it casts a shadow. On a slow laptop that was a
// quarter of the frame. fuse() draws the same rider as one mesh per material plus one for the whole shadow:
// the parts stay in the tree and are posed as ever, and only the ones that moved are written into the
// shared vertices.
import * as THREE from '../vendor/three.module.min.js';

const _inv = new THREE.Matrix4(), _rel = new THREE.Matrix4(), _n = new THREE.Matrix3(), _b = new THREE.Box3(), _s = new THREE.Vector3();

const single = (m) => m && m.visible !== false && !m.transparent && !m.vertexColors && !m.wireframe;
export function fusible(o) {
  const g = o.geometry;
  return !!(o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && g && g.attributes.position && g.attributes.normal
    && !Object.keys(g.morphAttributes || {}).length && !o.renderOrder && [].concat(o.material).every(single));
}
// is it drawn at all: itself and everything above it, up to the rider's root
const shown = (o, root) => { for (; o && o !== root; o = o.parent) if (!o.visible) return false; return true; };

// a part's points as they are in its own geometry. A part may be given another shape later (a haircut), as long as it
// has the same points in the same order: the triangles stay
function shape(p) {
  const g = p.o.geometry, A = g.attributes; p.geo = g; p.was = null;
  if (!g.boundingBox) g.computeBoundingBox();
  for (let i = 0; i < p.n; i++) {
    p.pos[i * 3] = A.position.getX(i); p.pos[i * 3 + 1] = A.position.getY(i); p.pos[i * 3 + 2] = A.position.getZ(i);
    p.nor[i * 3] = A.normal.getX(i); p.nor[i * 3 + 1] = A.normal.getY(i); p.nor[i * 3 + 2] = A.normal.getZ(i);
  }
}

export function fuse(root) {
  root.updateMatrixWorld(true);
  const parts = [], byMat = new Map();
  let nv = 0;
  root.traverse((o) => { if (fusible(o)) { parts.push({ o, at: nv, n: o.geometry.attributes.position.count, was: null, geo: null, box: new THREE.Box3() }); nv += o.geometry.attributes.position.count; } });
  if (parts.length < 2) return null;
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), cloth = new Float32Array(nv * 4);
  for (const p of parts) {
    const g = p.o.geometry, mats = [].concat(p.o.material), A = g.attributes;
    p.pos = new Float32Array(p.n * 3); p.nor = new Float32Array(p.n * 3); shape(p);
    if (A.uv) for (let i = 0; i < p.n; i++) { uv[(p.at + i) * 2] = A.uv.getX(i); uv[(p.at + i) * 2 + 1] = A.uv.getY(i); }
    if (A.aCloth) cloth.set(A.aCloth.array, p.at * 4);
    const total = g.index ? g.index.count : p.n;
    const groups = Array.isArray(p.o.material) ? g.groups : [{ start: 0, count: total, materialIndex: 0 }];
    for (const gr of groups) {
      const m = mats[gr.materialIndex]; if (!m) continue;
      if (!byMat.has(m)) byMat.set(m, { idx: [], cast: false });
      const e = byMat.get(m); e.cast = e.cast || p.o.castShadow;
      for (let i = gr.start, end = Math.min(total, gr.start + gr.count); i < end; i++) {
        e.idx.push(p.at + (g.index ? g.index.getX(i) : i));
      }
    }
  }
  const aPos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), aNor = new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage), aUv = new THREE.BufferAttribute(uv, 2), aCloth = new THREE.BufferAttribute(cloth, 4);
  const box = new THREE.Box3(), ball = new THREE.Sphere();
  const geo = (idx) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', aPos); g.setAttribute('normal', aNor); g.setAttribute('uv', aUv); g.setAttribute('aCloth', aCloth); g.setIndex(idx);
    g.boundingBox = box; g.boundingSphere = ball;          // (shared, kept up to date by bake)
    return g;
  };
  const meshes = [];
  for (const [m, e] of byMat) {
    const k = new THREE.Mesh(geo(e.idx), m); k.name = 'rider'; k.castShadow = e.cast; k.userData.fused = true;
    meshes.push(k); root.add(k);
  }
  // the whole shadow in one go (every material with a part that casts): on no layer, so only shadowcache.js draws it
  const cast = [...byMat.values()].filter((e) => e.cast).flatMap((e) => e.idx);
  const caster = new THREE.Mesh(geo(cast), new THREE.MeshBasicMaterial()); caster.name = 'riderShadow'; caster.userData.caster = true; caster.layers.mask = 0; root.add(caster);
  for (const p of parts) { p.o.layers.mask = 0; p.o.userData.part = true; p.o.castShadow = false; }

  const stats = { moved: 0 };
  function bake() {
    let moved = 0;
    _inv.copy(root.matrixWorld).invert();
    for (const p of parts) {
      if (p.o.geometry !== p.geo && p.o.geometry.attributes.position.count === p.n) shape(p);
      const on = shown(p.o, root), e = _rel.multiplyMatrices(_inv, p.o.matrixWorld).elements;
      if (!on) e.fill(0);
      const was = p.was || (p.was = new Float64Array(16).fill(NaN));
      let same = true;
      for (let i = 0; i < 16; i++) if (!(Math.abs(e[i] - was[i]) < 1e-6)) { same = false; break; }
      if (same) continue;
      was.set(e); moved++;
      const P = p.pos, N = p.nor; let j = p.at * 3;
      if (!on) { pos.fill(0, j, j + p.n * 3); p.box.makeEmpty(); continue; }
      const n = _n.getNormalMatrix(_rel).elements;
      for (let i = 0; i < P.length; i += 3, j += 3) {
        const x = P[i], y = P[i + 1], z = P[i + 2], a = N[i], b = N[i + 1], c = N[i + 2];
        pos[j] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[j + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[j + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        const nx = n[0] * a + n[3] * b + n[6] * c, ny = n[1] * a + n[4] * b + n[7] * c, nz = n[2] * a + n[5] * b + n[8] * c, l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
        nor[j] = nx * l; nor[j + 1] = ny * l; nor[j + 2] = nz * l;
      }
      p.box.copy(p.o.geometry.boundingBox).applyMatrix4(_rel);
    }
    stats.moved = moved;
    if (!moved) return;
    aPos.needsUpdate = aNor.needsUpdate = true;
    _b.makeEmpty(); for (const p of parts) if (!p.box.isEmpty()) _b.union(p.box);
    box.copy(_b); if (box.isEmpty()) ball.set(_s.set(0, 0, 0), 0); else box.getBoundingSphere(ball);
  }
  // three walks the tree before every draw: once the parts are placed, so is the fused rider
  root.updateMatrixWorld = function (force) { THREE.Object3D.prototype.updateMatrixWorld.call(this, force); if (this.visible) { bake(); if (this.userData.drape) this.userData.drape(); } };
  bake();
  root.userData.rider = { parts, meshes, caster, stats };
  return root.userData.rider;
}
// an outfit or board gone for good: its shared vertices with it
export function disposeFused(root) { const r = root.userData.rider; if (r) { for (const m of [...r.meshes, r.caster]) m.geometry.dispose(); if (root.userData.tones) root.userData.tones.tex.dispose(); } }
