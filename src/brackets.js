// Brackets and dentils under the cornices of old buildings (trim.js crownEdge lists them). A town has tens of thousands, and
// from across a square one is a pixel wide: only the ones round you are drawn, all in one go, so they cost the same in any town.
import * as THREE from '../vendor/three.module.min.js';

export const NEAR = { reach: { low: 45, medium: 60, high: 70 }, fade: 18, step: 5, most: { low: 500, medium: 1200, high: 2000 } };      // m; m over which they sink into the wall; m walked before looking again
/** Which to draw from (x, z): [{ q: a bracket, k: 0..1 how far it stands out, col }], nearest building first, at most `most` */
export function bracketsNear(groups, x, z, most, R = NEAR.reach.high) {
  const out = [];
  const by = groups.map((g) => ({ g, d: Math.hypot(Math.max(g.x0 - x, 0, x - g.x1), Math.max(g.z0 - z, 0, z - g.z1)) })).filter((a) => a.d < R).sort((a, b) => a.d - b.d);
  for (const { g } of by) for (const q of g.list) {
    if (out.length >= most) return out; const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz); if (d >= R || dx * q.nx + dz * q.nz < -NEAR.step) continue;      // (and not the ones round the back)
    out.push({ q, k: Math.min(1, (R - d) / NEAR.fade), col: g.col });
  }
  return out;
}
export const bracketGroup = ({ col, list }) => { const g = { col, list, x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity }; for (const q of list) { g.x0 = Math.min(g.x0, q.x); g.x1 = Math.max(g.x1, q.x); g.z0 = Math.min(g.z0, q.z); g.z1 = Math.max(g.z1, q.z); } return g; };
// one bracket, 1 out (z), 1 high, 2 wide: narrow at its foot, wide under the ledge; no back, no top
export function bracketShape() {
  const f = 0.42, P = [[-1, 0, f], [1, 0, f], [1, 1, 1], [-1, 1, 1], [-1, 0, 0], [-1, 0, f], [-1, 1, 1], [-1, 1, 0], [1, 0, f], [1, 0, 0], [1, 1, 0], [1, 1, 1], [-1, 0, 0], [1, 0, 0], [1, 0, f], [-1, 0, f]], l = Math.hypot(1, 0.5), N = [[0, -0.5 / l, 1 / l], [-1, 0, 0], [1, 0, 0], [0, -1, 0]];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P.flat()), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(P.flatMap((_, i) => N[i >> 2])), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(P.flatMap((_, i) => { const v = i < 4 ? 1 : 0.94; return [v, v, v]; })), 3)); g.setIndex([0, 4, 8, 12].flatMap((o) => [o, o + 1, o + 2, o, o + 2, o + 3])); return g;
}
export class Brackets {
  constructor(groups, material, quality = 'high') {
    this.groups = groups; this.reach = NEAR.reach[quality] || NEAR.reach.high; this.most = Math.min(NEAR.most[quality] || NEAR.most.high, groups.reduce((n, g) => n + g.list.length, 0)); this.at = null;
    this.mesh = new THREE.InstancedMesh(bracketShape(), material, this.most); this.mesh.name = 'brackets'; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.setColorAt(0, new THREE.Color(1, 1, 1)); this.mesh.count = 0;
  }
  update(x, z) {
    if (this.at && Math.hypot(x - this.at[0], z - this.at[1]) < NEAR.step) return false; this.at = [x, z];
    const A = this.mesh.instanceMatrix.array, C = this.mesh.instanceColor.array, L = bracketsNear(this.groups, x, z, this.most, this.reach);
    L.forEach(({ q, k, col }, i) => { const o = q.out * k, m = i * 16; A[m] = q.nz * q.w; A[m + 1] = 0; A[m + 2] = -q.nx * q.w; A[m + 3] = 0; A[m + 4] = 0; A[m + 5] = q.h; A[m + 6] = A[m + 7] = 0; A[m + 8] = q.nx * o; A[m + 9] = 0; A[m + 10] = q.nz * o; A[m + 11] = 0; A[m + 12] = q.x; A[m + 13] = q.y; A[m + 14] = q.z; A[m + 15] = 1; C.set(col, i * 3); });
    this.mesh.count = L.length; this.mesh.visible = L.length > 0; this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true; return true;
  }
}
