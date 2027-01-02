// A tree without leaves. Near you it is real limbs with sprays of twigs at their ends; from farther off (and on Low everywhere) the same tree's
// picture on a few sheets that stand through its middle. One skeleton makes both, so the tree you ride up to is the one you saw. The picture is
// painted here once, like the leaves (leaves.js), and only where trees are bare (season.js).
// Crown space, as all crowns: 1 m of half-width, -1 to 1 high, the trunk comes in from below.
import * as THREE from '../vendor/three.module.min.js';
import { rng } from './daily.js';
import { Shape, leafLevels } from './leaves.js';
import { TWIG_PX, LIMBS, add, unit, reachAt, skeleton, paintTwigs } from './paints.js';
import { painted } from './brush.js';
export { TWIG_PX, LIMBS, reachAt, skeleton, paintTwigs };

export const SHEETS = 3;
let WOOD = null; const wood = () => (WOOD = WOOD || skeleton());
let tex = null;
export function twigTexture() {
  if (tex) return tex; const L = painted('twigs') || leafLevels(paintTwigs(), TWIG_PX); tex = new THREE.DataTexture(L[0].data, L[0].width, L[0].height, THREE.RGBAFormat); tex.mipmaps = L; tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 4; tex.needsUpdate = true; return tex;
}
const M = 1 / TWIG_PX, round = (p) => [p[0], p[1] * 0.6 + 0.35, p[2]];
/** From far off: its picture on SHEETS upright sheets through the middle (every other one the other way round) */
export function bareFar() {
  const s = new Shape();
  for (let k = 0; k < SHEETS; k++) {
    const a = k / SHEETS * Math.PI, c = Math.cos(a) / 0.98, q = Math.sin(a) / 0.98, f = k % 2 ? -1 : 1, P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [c * u, v / 0.98, q * u]), T = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([u, v]) => [0.75 + f * u * (0.25 - M), v ? 1 - M * 2 : M * 2]);
    for (const i of [0, 1, 2, 0, 2, 3]) s.v(P[i], round(P[i]), [...T[i], 1]);
  }
  // (uv as well: its shadow is cut out by three's own depth material)
  const g = s.geometry(), F = g.attributes.aFol, uv = new Float32Array(F.count * 2); for (let i = 0; i < F.count; i++) { uv[i * 2] = F.getX(i); uv[i * 2 + 1] = F.getY(i); } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
/** Near you: limbs and branches, and a spray of twigs along the end of every branch, turned about it */
export function bareNear() {
  const s = new Shape(), r = rng(12);
  for (const { a, b, r0, r1, level } of wood()) if (level < 2) s.tube(a, b, r0, r1, 3);
  for (const { a, b, level } of wood()) if (level === 2) {
    const d = add(b, a, -1), l = Math.hypot(...d), e = d.map((c) => c / l), u = unit(Math.abs(e[1]) > 0.9 ? [1, 0, 0] : [e[2], 0, -e[0]]), v = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]], t = r() * 3.14, h = Math.max(0.3, l * 0.62), top = (k) => { const p = add(a, e, l * 0.22 + k); return Math.max(Math.hypot(p[0], p[2]) / 1.1, p[1] / 1.06); }; let long = Math.max(0.5, l * 1.05); while (long > 0.3 && top(long) > 1) long -= 0.04;
    for (const q of [t, t + 1.57]) {      // (the sprays have the branch itself in their middle)
       const x = [0, 1, 2].map((i) => u[i] * Math.cos(q) + v[i] * Math.sin(q)), from = add(a, e, l * 0.22), mid = add(from, e, long / 2); s.card(mid, [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([i, j]) => add(add(from, x, i * h), e, j * long).map((c, n) => c - mid[n])), [[M, M * 2], [0.5 - M, M * 2], [0.5 - M, 1 - M * 2], [M, 1 - M * 2]], round); }
  }
  return s.geometry();
}
