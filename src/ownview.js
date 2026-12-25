// Edges in the colour of whoever owns them (net/own.js): one mesh, one draw, however many there are.
import * as THREE from '../vendor/three.module.min.js';

const W = 0.06, UP = 0.05, POST = 1.5;
// flat numbers for a list of { pts: [[x, y, z]...], color: '#rrggbb' }: a strip on top, one down each side, and a small
// flag over the middle so you find it from across the park. Pure, so it can be tested without a screen.
export function edgeStrips(list) {
  const pos = [], col = [], idx = [], c = new THREE.Color();
  const quad = (a, b, d, e) => { const k = pos.length / 3; for (const p of [a, b, d, e]) { pos.push(...p); col.push(c.r, c.g, c.b); } idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); };
  for (const { pts, color } of list) {
    c.set(color); let L = 0; const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(L += Math.hypot(...[0, 1, 2].map((k) => pts[i][k] - pts[i - 1][k])));
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = -(b[2] - a[2]) / l * W, nz = (b[0] - a[0]) / l * W;
      const at = (p, s, y) => [p[0] + nx * s, p[1] + y, p[2] + nz * s];
      quad(at(a, -1, UP), at(a, 1, UP), at(b, -1, UP), at(b, 1, UP));
      for (const s of [-1.05, 1.05]) quad(at(a, s, UP), at(a, s, -0.07), at(b, s, UP), at(b, s, -0.07));
    }
    let i = 1; while (i < pts.length - 1 && cum[i] < L / 2) i++;
    const t = (L / 2 - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), m = [0, 1, 2].map((k) => pts[i - 1][k] + (pts[i][k] - pts[i - 1][k]) * t);
    for (const [ax, az] of [[1, 0], [0, 1]]) { const y0 = m[1] + POST, y1 = y0 + 0.42, f = (w, y) => [m[0] + ax * w, y, m[2] + az * w]; quad(f(-0.02, m[1]), f(0.02, m[1]), f(-0.02, y1), f(0.02, y1)); quad(f(0, y0), f(0.55, y0 + 0.21), f(0, y1), f(0, y1)); }
  }
  return { pos, col, idx };
}
export class OwnView {
  constructor(scene) { this.scene = scene; this.mesh = null; this.sig = ''; }
  set(list) {
    const sig = list.map((e) => e.key + e.color).join(); if (sig === this.sig) return; this.sig = sig;
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh = null; }
    if (!list.length) return;
    const { pos, col, idx } = edgeStrips(list), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false })); this.mesh.name = 'owned'; this.mesh.frustumCulled = false; this.scene.add(this.mesh);
  }
}
