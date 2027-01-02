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

/** A part that gives way at a joint instead of ending there: o.userData.soft is a list of [{ at, turn, w }]. Points at height y of the part's own space are
 *  turned about (0, at, 0) by the share w(y) of turn(q), which is how the limb (or the hips) beyond that joint stands to this one. The same for a neighbour
 *  from its side, half and half where they meet, and two stiff tubes are one that bends. Each point goes with one joint only, the first that wants it */
function softRows(p) {
  const S = p.o.userData.soft, row = new Uint8Array(p.n), rows = [null], key = new Map(); for (let i = 0; i < p.n; i++) {
    const y = p.pos[i * 3 + 1]; for (const j of S) { const w = Math.round(j.w(y) * 50) / 50; if (w <= 0) continue; const k = S.indexOf(j) * 100 + w; if (!key.has(k)) { key.set(k, rows.length); rows.push({ j, w, e: new Float64Array(12), n: new Float64Array(9) }); } row[i] = key.get(k); break; }
  }
  rows[0] = { j: null, w: 0, e: new Float64Array(12), n: new Float64Array(9) }; return { S, row, rows, q: S.map(() => new THREE.Quaternion()), was: new Float64Array(S.length * 4).fill(NaN) };
}
// the same as in bake(), with a matrix for each share of a turn (a dozen or two a part)
function softly(p, pos, nor) {
  const f = p.soft; for (const r of f.rows) {
    _m.copy(_rel); if (r.j) { _q.copy(_one).slerp(f.q[f.S.indexOf(r.j)], r.w); _m.multiply(_t.makeRotationFromQuaternion(_q)); const d = r.j.at, a = _m.elements, b = _rel.elements; for (let k = 0; k < 3; k++) a[12 + k] = b[12 + k] + (b[4 + k] - a[4 + k]) * d; }
    const a = _m.elements; for (let k = 0; k < 12; k++) r.e[k] = a[TEN[k]]; r.n.set(_n.getNormalMatrix(_m).elements);
  }
  const P = p.pos, N = p.nor, box = p.box.makeEmpty(), lo = box.min, hi = box.max; let j = p.at * 3;
  for (let i = 0, v = 0; v < p.n; v++, i += 3, j += 3) {
    const r = f.rows[f.row[v]], e = r.e, n = r.n, x = P[i], y = P[i + 1], z = P[i + 2], a = N[i], b = N[i + 1], c = N[i + 2], X = e[0] * x + e[3] * y + e[6] * z + e[9], Y = e[1] * x + e[4] * y + e[7] * z + e[10], Z = e[2] * x + e[5] * y + e[8] * z + e[11];
    pos[j] = X; pos[j + 1] = Y; pos[j + 2] = Z; if (X < lo.x) lo.x = X; if (X > hi.x) hi.x = X; if (Y < lo.y) lo.y = Y; if (Y > hi.y) hi.y = Y; if (Z < lo.z) lo.z = Z; if (Z > hi.z) hi.z = Z;
    const nx = n[0] * a + n[3] * b + n[6] * c, ny = n[1] * a + n[4] * b + n[7] * c, nz = n[2] * a + n[5] * b + n[8] * c, l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nor[j] = nx * l; nor[j + 1] = ny * l; nor[j + 2] = nz * l;
  }
}
const _t = new THREE.Matrix4(), _q = new THREE.Quaternion(), _one = new THREE.Quaternion(), _m = new THREE.Matrix4();
const TEN = [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14];
// how its joints stand now; false: as they did
function bent(f) { let same = true; f.S.forEach((j, i) => { const q = j.turn(f.q[i]); if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); const a = [q.x, q.y, q.z, q.w]; for (let k = 0; k < 4; k++) if (!(Math.abs(a[k] - f.was[i * 4 + k]) < 1e-6)) { same = false; f.was[i * 4 + k] = a[k]; } }); return !same; }

export function fuse(root) {
  root.updateMatrixWorld(true);
  const parts = [], byMat = new Map();
  let nv = 0;
  root.traverse((o) => { if (fusible(o)) { parts.push({ o, at: nv, n: o.geometry.attributes.position.count, was: null, geo: null, box: new THREE.Box3() }); nv += o.geometry.attributes.position.count; } });
  if (parts.length < 2) return null;
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), cloth = new Float32Array(nv * 4);
  for (const p of parts) {
    const g = p.o.geometry, mats = [].concat(p.o.material), A = g.attributes;
    p.pos = new Float32Array(p.n * 3); p.nor = new Float32Array(p.n * 3); shape(p); if (p.o.userData.soft) p.soft = softRows(p);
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
      if (p.soft && bent(p.soft) && on) same = false;
      if (same) continue;
      was.set(e); moved++;
      const P = p.pos, N = p.nor; let j = p.at * 3;
      if (!on) { pos.fill(0, j, j + p.n * 3); p.box.makeEmpty(); continue; }
      if (p.soft) { softly(p, pos, nor); continue; }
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
