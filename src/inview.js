// Only the trees and the parked cars in the picture go to the graphics card. A town's crowns and trunks stand in lists, a few to a kind, and a list is drawn whole
// or not at all: every picture worked through all the trees of the town, also those behind you and behind houses, a twentieth of its time.
// So each kind gets one list more, with only the trees to be seen from here, nearest first, written again when that changes. The lists of all of
// them stay for the shadows (drawn on a layer of their own, shadowcache.js) and for who has to know where the trees stand (leaves.js).
import * as THREE from '../vendor/three.module.min.js';
import { aside } from './shadowcache.js';

export const PAD = { k: 1.35, m: 0.5 };      // how much wider than its shape a tree counts, and m more: the shader spreads crowns and the wind sways them
export const STIFF = 0.2;                     // m more for what doesn't sway (userData.stiff: cars), which counts as wide as it is
// A crown so far off that it is SMALL points of the screen from its middle to its edge gets the shape with a quarter of the triangles, if its
// own has one (geometry.userData.far). It gets the full one back when it is a fifth larger, so that nothing flickers between the two.
// (or a size of its own: geometry.userData.points)
export const SMALL = 9, BACK = 1.2;
const M = new THREE.Matrix4();
/** The six sides of what cam sees: [a, b, c, d, …], a x + b y + c z + d is how far inside (m) */
export function sides(cam, out = new Float64Array(24)) {
  const e = M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements;
  for (let s = 0; s < 6; s++) { const k = s >> 1, f = s & 1 ? -1 : 1, a = e[3] + f * e[k], b = e[7] + f * e[4 + k], c = e[11] + f * e[8 + k], d = e[15] + f * e[12 + k], l = Math.hypot(a, b, c) || 1; out[s * 4] = a / l; out[s * 4 + 1] = b / l; out[s * 4 + 2] = c / l; out[s * 4 + 3] = d / l; }
  return out;
}

export class InView {
  /** L: the level; trees(L): the lists of trees in it now (InstancedMesh) */
  constructor(L, trees) { this.L = L; this.trees = trees; this.sets = []; this.was = ''; this.F = new Float64Array(24); this.pose = new Float64Array(32); this.stamp = -1; }
  // the lists as they are now: how many, and written how often
  sign(lists) { let s = ''; for (const o of lists) s += `${o.id}.${o.count}.${o.instanceMatrix.version}.${o.instanceColor ? o.instanceColor.version : 0} `; return s; }
  gather(lists) {
    const of = new Map(); for (const o of lists) { aside(o); const k = `${o.geometry.id} ${o.material.id} ${o.receiveShadow} ${o.renderOrder}`; if (!of.has(k)) of.set(k, []); of.get(k).push(o); }
    const old = this.sets, taken = new Set(); this.sets = [];
    for (const [k, list] of of) {
      const n = list.reduce((a, o) => a + o.count, 0), p = list[0], had = old.find((q) => q.k === k && q.o.instanceMatrix.count >= n); const far = p.geometry.userData.far;
      const make = (geometry) => { const o = new THREE.InstancedMesh(geometry, p.material, n); if (list.some((q) => q.instanceColor)) o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); o.name = 'treesInView'; o.userData.live = true; o.frustumCulled = false; o.castShadow = false; o.receiveShadow = p.receiveShadow; o.renderOrder = p.renderOrder; o.matrixAutoUpdate = false; for (const a of [o.instanceMatrix, o.instanceColor]) if (a) a.setUsage(THREE.DynamicDrawUsage); this.L.add(o); return o; };
      if (had) taken.add(had); const o = had ? had.o : make(p.geometry), small = had ? had.small : far ? make(far) : null;
      // where each stands and how wide it is
      if (!p.geometry.boundingSphere) p.geometry.computeBoundingSphere(); const { center: c, radius: R } = p.geometry.boundingSphere, B = p.userData.stiff ? p.geometry.boundingBox || (p.geometry.computeBoundingBox(), p.geometry.boundingBox) : null, at = new Float32Array(n * 4), from = []; let i = 0;
      for (const q of list) { const A = q.instanceMatrix.array; for (let j = 0; j < q.count; j++, i++) { const e = j * 16, sx = Math.hypot(A[e], A[e + 1], A[e + 2]), sy = Math.hypot(A[e + 4], A[e + 5], A[e + 6]), sz = Math.hypot(A[e + 8], A[e + 9], A[e + 10]), s = Math.max(sx, sy, sz); for (let x = 0; x < 3; x++) at[i * 4 + x] = A[e + x] * c.x + A[e + 4 + x] * c.y + A[e + 8 + x] * c.z + A[e + 12 + x]; at[i * 4 + 3] = B ? Math.hypot(sx * (B.max.x - B.min.x), sy * (B.max.y - B.min.y), sz * (B.max.z - B.min.z)) / 2 + STIFF : A[e + 5] ? s * R * PAD.k + PAD.m : -1; from.push(q, j); } }      // (-1: taken out of the water)
      this.sets.push({ k, o, small, points: p.geometry.userData.points || SMALL, n, at, from, drawn: new Uint8Array(n), count: -1, now: [] });
    }
    for (const q of old) if (!taken.has(q)) for (const o of [q.o, q.small]) if (o) { this.L.remove(o); o.dispose(); }
    this.stamp = -1;
  }
  /** cam: where the picture is taken from; unseen: what stands behind houses from there (unseen.js), or null; high: how many points high the picture is. true: a list was written again */
  update(cam, unseen = null, high = 0) {
    const lists = this.trees(this.L), sign = this.sign(lists), P = this.pose, w = cam.matrixWorldInverse.elements, p = cam.projectionMatrix.elements, stamp = unseen ? unseen.stamp : 0; let same = sign === this.was && stamp === this.stamp;
    if (sign !== this.was) { this.was = sign; this.gather(lists); }
    for (let i = 0; i < 16; i++) { if (P[i] !== w[i] || P[16 + i] !== p[i]) { same = false; P[i] = w[i]; P[16 + i] = p[i]; } } if (same) return false; this.stamp = stamp;
    const F = sides(cam, this.F), eye = cam.position, px = p[5] * high / 2; let wrote = false;
    for (const S of this.sets) {
      const { at, drawn, now, n, small } = S, reach = small && px ? (px / PAD.k / S.points) ** 2 : Infinity, far = (i) => (at[i * 4] - eye.x) ** 2 + (at[i * 4 + 1] - eye.y) ** 2 + (at[i * 4 + 2] - eye.z) ** 2; let k = 0, fresh = 0;      // (small: farther than its size times this)
      for (let i = 0, a = 0; i < n; i++, a += 4) {
        const r = at[a + 3]; if (r < 0) continue; const x = at[a], y = at[a + 1], z = at[a + 2]; let out = false;
        for (let s = 0; s < 24; s += 4) if (F[s] * x + F[s + 1] * y + F[s + 2] * z + F[s + 3] < -r) { out = true; break; }
        if (out || (unseen && unseen.hides(x - r, y + r, z - r, x + r, z + r))) continue; if (!drawn[i] || (drawn[i] === 2 && far(i) < reach * r * r / (BACK * BACK))) fresh++; now[k++] = i;
      }
      now.length = k; if (!fresh && k === S.count) continue;      // (the same ones as before)
      S.count = k; drawn.fill(0); const { from } = S, count = [0, 0];
      const order = now.map((i) => [far(i), i]).sort((a, b) => a[0] - b[0]);
      order.forEach(([d, i]) => { const s = d > reach * at[i * 4 + 3] ** 2 ? 1 : 0, o = s ? small : S.o, A = o.instanceMatrix, C = o.instanceColor, e = count[s]++; drawn[i] = 1 + s; const q = from[i * 2], j = from[i * 2 + 1]; A.array.set(q.instanceMatrix.array.subarray(j * 16, j * 16 + 16), e * 16); if (C && q.instanceColor) C.array.set(q.instanceColor.array.subarray(j * 3, j * 3 + 3), e * 3); });
      [S.o, small].forEach((o, s) => { if (!o) return; const c = count[s]; o.count = c; o.visible = c > 0; for (const [b, m] of [[o.instanceMatrix, 16], [o.instanceColor, 3]]) if (b) { b.clearUpdateRanges(); b.addUpdateRange(0, c * m); b.needsUpdate = c > 0; } }); wrote = true;
    }
    return wrote;
  }
}
