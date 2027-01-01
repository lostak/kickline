// A tree without leaves. Near you it is real limbs with sprays of twigs at their ends; from farther off (and on Low everywhere) the same tree's
// picture on a few sheets that stand through its middle. One skeleton makes both, so the tree you ride up to is the one you saw. The picture is
// painted here once, like the leaves (leaves.js), and only where trees are bare (season.js).
// Crown space, as all crowns: 1 m of half-width, -1 to 1 high, the trunk comes in from below.
import * as THREE from '../vendor/three.module.min.js';
import { rng } from './daily.js';
import { Shape, leafLevels } from './leaves.js';

export const TWIG_PX = 256, SHEETS = 3, LIMBS = 11, FORKS = 4;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((c) => c / l); };
// how far out the crown reaches at height y: widest a little under its middle, round on top
export const reachAt = (y) => 0.98 * Math.sqrt(Math.max(0.02, 1 - Math.abs((y + 0.12) / (y > -0.12 ? 1.12 : 0.95)) ** 2.2));
/**
 * Its wood: [{ a, b, r0, r1, level }], a to b (crown space), r0 and r1 thick. Level 0: the trunk going on up; 1: limbs off it; 2: branches; 3: twigs; 4: their tips (in the
 * picture only). Limbs leave the trunk steeply and bend outward and up toward the light.
 */
export function skeleton(seed = 77) {
  const r = rng(seed), out = [], put = (a, b, r0, r1, level) => { out.push({ a, b, r0, r1, level }); return b; };
  // none grows far out of the crown's round shape, whatever the dice say: shorter there, each to its own measure, or the outline was a clipped hedge
  const over = (p) => Math.max(Math.hypot(p[0], p[2]) / reachAt(Math.max(-1, Math.min(0.97, p[1]))), p[1] / 0.97);
  const held = (from, to) => { const most = 0.84 + 0.2 * r(); let k = 1; while (k > 0.25 && over(add(from, add(to, from, -1), k)) > most) k -= 0.08; return add(from, add(to, from, -1), k); };
  const split = (along, d, len, rad, level) => {       // (along: 0..1 -> a point of the wood it grows from)
    if (level > 4) return;
    const side = unit([d[2] + 0.01, 0, -d[0]]), other = unit([side[1] * d[2] - side[2] * d[1], side[2] * d[0] - side[0] * d[2], side[0] * d[1] - side[1] * d[0]]), n = level === 2 ? FORKS : level === 3 ? 5 : 3, turn = r() * 6.28;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.55 + r() * 0.35) / n, a = turn + i * 2.4, w = 0.55 + 0.4 * r(), e = unit(add(add(add(d, side, Math.cos(a) * w), other, Math.sin(a) * w), [0, 1, 0], 0.16)), from = along(0.3 + 0.7 * t), l = len * (0.62 + 0.24 * r()) * (1.1 - 0.35 * t), to = held(from, add(from, e, l));
      put(from, to, rad * (1 - 0.45 * t) * 0.62, rad * 0.22, level); const way = add(to, from, -1); split((t) => add(from, way, t), unit(way), Math.hypot(...way), rad * 0.5, level + 1);
    }
  };
  let p = [0, -1.05, 0]; for (let i = 0; i < 3; i++) p = put(p, [(r() - 0.5) * 0.12 * (i + 1), -1.05 + 0.5 * (i + 1), (r() - 0.5) * 0.12 * (i + 1)], 0.05 - 0.014 * i, 0.036 - 0.014 * i, 0);
  const at = (y) => { const k = Math.min(2, Math.floor((y + 1.05) / 0.5)), { a, b } = out[k], t = (y - a[1]) / (b[1] - a[1]); return add(a, add(b, a, -1), t); };
  for (let i = 0; i < LIMBS; i++) {
    const t = i / (LIMBS - 1), from = at(-0.92 + 1.3 * t), a = i * 2.39996 + r() * 0.5, up = 0.55 + 0.75 * t, d = unit([Math.cos(a), up, Math.sin(a)]), len = (0.92 - 0.34 * t) * (0.9 + 0.2 * r()), knee = held(from, add(from, d, len * 0.5)), to = held(knee, add(knee, unit([d[0], d[1] * 1.25, d[2]]), len * 0.55)), rad = 0.03 - 0.013 * t;
    put(from, knee, rad, rad * 0.75, 1); put(knee, to, rad * 0.75, rad * 0.35, 1); const way = unit(add(to, from, -1)); split((t) => (t < 0.5 ? add(from, add(knee, from, -1), t * 2) : add(knee, add(to, knee, -1), t * 2 - 1)), way, Math.hypot(...add(to, from, -1)), rad, 2);
  }
  return out;
}
const WOOD = skeleton();
// ---- the picture: the left square a spray of twigs, growing from the middle of its lower edge; the right one the whole tree from the side. As the leaves' (R light, B wood, A cut-out) ----
export function paintTwigs(N = TWIG_PX) {
  const W = N * 2, px = new Uint8Array(W * N * 4), r = rng(41), S = N / 256;
  const dot = (x0, x, y, l) => { x = Math.round(x); y = Math.round(y); if (x < 1 || y < 1 || x > N - 2 || y > N - 2) return; const i = (y * W + x0 + x) * 4; px[i] = Math.max(px[i], l); px[i + 2] = 255; px[i + 3] = 255; };
  const line = (x0, ax, ay, bx, by, w0, w1, light) => { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 1.4)); for (let i = 0; i <= n; i++) { const t = i / n, k = Math.max(0.35, w0 + (w1 - w0) * t); for (let q = -k; q <= k; q += 0.5) dot(x0, ax + (bx - ax) * t + q * (by - ay) / n * 1.4, ay + (by - ay) * t - q * (bx - ax) / n * 1.4, light + 34 * (q / k)); } };
  const grow = (x, y, a, l, w, level) => { const bend = (r() - 0.5) * 0.3, mx = x + Math.cos(a) * l * 0.5, my = y + Math.sin(a) * l * 0.5, ex = mx + Math.cos(a + bend) * l * 0.5, ey = my + Math.sin(a + bend) * l * 0.5; line(0, x, y, mx, my, w, w * 0.8, 120); line(0, mx, my, ex, ey, w * 0.8, w * 0.5, 130);
    if (level < 3) for (let i = 0, n = [7, 5, 3][level]; i < n; i++) { const t = (i + 0.6 + 0.3 * r()) / n, s = i % 2 ? 1 : -1; grow(x + (ex - x) * t, y + (ey - y) * t, a + s * (0.45 + 0.35 * r()), l * (0.56 - 0.2 * t) * (0.85 + 0.3 * r()), w * 0.62, level + 1); } };
  for (const [a, l] of [[1.57, 0.93], [1.12, 0.74], [2.02, 0.74]]) grow(N / 2, 1, a + (r() - 0.5) * 0.1, l * N, 1.9 * S, 0);
  const X = (v) => (v * 0.49 + 0.5) * N, Y = (v) => (v * 0.49 + 0.5) * N;
  for (const { a, b, r0, r1, level } of [...WOOD].sort((p, q) => q.level - p.level)) line(N, X(a[0]), Y(a[1]), X(b[0]), Y(b[1]), r0 * N * 0.49 * 0.9, r1 * N * 0.49 * 0.9, 96 + 24 * a[2] + level * 7);
  return px;
}
let tex = null;
export function twigTexture() {
  if (tex) return tex; const L = leafLevels(paintTwigs(), TWIG_PX); tex = new THREE.DataTexture(L[0].data, L[0].width, L[0].height, THREE.RGBAFormat); tex.mipmaps = L; tex.generateMipmaps = false;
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
  for (const { a, b, r0, r1, level } of WOOD) if (level < 2) s.tube(a, b, r0, r1, 3);
  for (const { a, b, level } of WOOD) if (level === 2) {
    const d = add(b, a, -1), l = Math.hypot(...d), e = d.map((c) => c / l), u = unit(Math.abs(e[1]) > 0.9 ? [1, 0, 0] : [e[2], 0, -e[0]]), v = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]], t = r() * 3.14, h = Math.max(0.3, l * 0.62), top = (k) => { const p = add(a, e, l * 0.22 + k); return Math.max(Math.hypot(p[0], p[2]) / 1.1, p[1] / 1.06); }; let long = Math.max(0.5, l * 1.05); while (long > 0.3 && top(long) > 1) long -= 0.04;
    for (const q of [t, t + 1.57]) {      // (the sprays have the branch itself in their middle)
       const x = [0, 1, 2].map((i) => u[i] * Math.cos(q) + v[i] * Math.sin(q)), from = add(a, e, l * 0.22), mid = add(from, e, long / 2); s.card(mid, [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([i, j]) => add(add(from, x, i * h), e, j * long).map((c, n) => c - mid[n])), [[M, M * 2], [0.5 - M, M * 2], [0.5 - M, 1 - M * 2], [M, 1 - M * 2]], round); }
  }
  return s.geometry();
}
