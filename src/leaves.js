// Leaves you can see. A tree near you wears sprays of leaves with cut-out edges on real branches (a conifer, drooping
// boughs of needles); past `swap` metres it is the plain rounded crown it always was. One texture, painted here once
// (no download), one more draw per kind of tree, and fewer triangles than the smooth crowns these replace up close.
//
// The hand-over can't be seen: a near tree is its far crown (same shape, same colours) with sprays that grow out of it
// as you come closer. Which trees are near is read off the far crowns themselves (Leaves.update), so trees that arrive
// late, are moved off a path or drown are right without anybody telling this file.
import * as THREE from '../vendor/three.module.min.js';
import { rng } from './daily.js';

export const LEAF_PX = 256, LEAF_LEVELS = 9;          // the texture is two squares side by side: a leafy spray, a bough of needles
export const SWAP = { low: 0, medium: 45, high: 58 };   // m: where the leaves begin
export const NEAR_MAX = 220, REPICK = 5;                // trees with leaves at once; m the camera moves before they are chosen again
export const CROWD = { trees: 60, least: 0.72 };             // with more trees than that about you the leaves begin nearer, down to this share of the way: in a wood those behind are half hidden, and each costs as much as one on a street
export const GROW_MS = 900;
// the bushes in planters and tubs (dressview.js draws the plain ones, and lists them): leaves grow over those close to you
export const BUSH = { low: 0, medium: 18, high: 28 }, BUSH_MAX = 96, BUSH_CARDS = 22, BUSH_U = { value: new THREE.Vector2(0, 0) };
export const NEAR_U = { value: new THREE.Vector2(0, 0) };   // x: the distance leaves begin at now, y: where they are full

// ---- the paint: R light (0.5 = the leaf's own colour), G how young and yellow, B wood, A cut-out ----
export const paintLeaves = (N = LEAF_PX) => run(paintSlices(N));
function* paintSlices(N) {
  const W = N * 2, px = new Uint8Array(W * N * 4), r = rng(2025), S = N / 256;
  const dot = (x0, x, y, l, g, b) => { x = Math.round(x); y = Math.round(y); if (x < 1 || y < 1 || x > N - 2 || y > N - 2) return; const i = (y * W + x0 + x) * 4; px[i] = l; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255; };
  const twig = (x0, ax, ay, bx, by, w) => { const n = Math.ceil(Math.hypot(bx - ax, by - ay)); for (let i = 0; i <= n; i++) { const t = i / n, k = w * (1 - 0.6 * t); for (let q = -k; q <= k; q += 0.7) dot(x0, ax + (bx - ax) * t + q * (by - ay) / n, ay + (by - ay) * t - q * (bx - ax) / n, 96 + 30 * q / k, 0, 255); } };
  // one leaf from its stalk: a pointed oval, a pale rib, one half lighter than the other
  const leaf = (x0, x, y, a, len, wid, l, g) => {
    const c = Math.cos(a), s = Math.sin(a);
    for (let u = 0; u <= len; u += 0.6) { const t = u / len, w = wid * Math.sin(Math.PI * Math.pow(t, 0.72)); for (let v = -w; v <= w; v += 0.6) dot(x0, x + c * u - s * v, y + s * u + c * v, Math.max(0, Math.min(255, l + (Math.abs(v) < 0.7 ? 26 : v > 0 ? 9 : -12) + 14 * (t - 0.5))), g, 0); }
  };
  // a spray: twigs out from the middle and shoots off them, small leaves on all of it, the deeper ones first and darker
  const mid = N / 2, shoots = [];
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * Math.PI * 2 + (r() - 0.5) * 0.4, l = (0.7 + 0.24 * r()) * mid, x = mid + Math.cos(a) * l, y = mid + Math.sin(a) * l; twig(0, mid, mid, x, y, 1.5 * S); shoots.push([mid, mid, a, l]);
    for (const [t, side] of [[0.38, 0.75], [0.6, -0.7]]) { const b = a + side * (0.8 + 0.4 * r()), q = (0.36 + 0.14 * r()) * mid, u = mid + Math.cos(a) * l * t, v = mid + Math.sin(a) * l * t; twig(0, u, v, u + Math.cos(b) * q, v + Math.sin(b) * q, S); shoots.push([u, v, b, q]); }
  }
  for (let pass = 0; pass < 3; pass++) for (const [x, y, a, l] of shoots) { yield; for (let i = 0, n = Math.round(l / (11 * S)); i < n; i++) {
    const t = (0.12 + 0.88 * (i + r() * 0.8) / n) * l, side = (i + pass) % 2 ? 1 : -1, b = a + side * (0.45 + r() * 0.8), len = (13 + 7 * r()) * S;
    leaf(0, x + Math.cos(a) * t, y + Math.sin(a) * t, b, len, len * 0.3, [82, 112, 140][pass] + (r() - 0.5) * 34, r() < 0.25 ? 150 + 100 * r() : 60 * r());
  } }
  for (let i = 0; i < 9; i++) leaf(0, mid + (r() - 0.5) * 16 * S, mid + (r() - 0.5) * 16 * S, r() * 6.28, 17 * S, 5 * S, 105 + 40 * r(), 60 * r());
  // a bough: its stem up the middle of the second square, side shoots, needles thick along all of them
  const bough = (ax, ay, a, l, w, n, nl) => {
    twig(N, ax, ay, ax + Math.cos(a) * l, ay + Math.sin(a) * l, w);
    for (let i = 0; i < n; i++) { const t = (i + r()) / n * l, side = i % 2 ? 1 : -1, b = a + side * (0.5 + r() * 0.6), k = nl * (0.75 + r() * 0.5), x = ax + Math.cos(a) * t, y = ay + Math.sin(a) * t, L = 84 + r() * 84, g = t > l * 0.8 ? 190 : 50 * r(); for (let u = 0; u < k; u += 0.6) for (let q = 0; q < 2; q++) dot(N, x + Math.cos(b) * u + q, y + Math.sin(b) * u, L + 22 * u / k, g, 0); }
  };
  for (let i = 0; i < 9; i++) { const t = 0.04 + 0.76 * i / 9, l = 0.5 * N * Math.sin(Math.PI * Math.min(0.96, 0.36 + t * 0.62)) * (0.8 + 0.25 * r()); yield; for (const s of [-1, 1]) bough(mid, (t + 0.02 * s) * N, Math.PI / 2 - s * (0.85 - 0.25 * t), l, 1.2 * S, Math.round(l / (0.8 * S)), 10 * S); }
  bough(mid, 2, Math.PI / 2, N * 0.95, 2 * S, 230, 11 * S); yield;
  // bare pixels take the colour of the paint beside them, or a dark rim shows round every leaf
  let rim = []; for (let i = 0; i < W * N; i++) if (px[i * 4 + 3]) rim.push(i);
  for (let pass = 0; pass < 6; pass++) { const next = []; for (const i of rim) for (const o of [1, -1, W, -W]) { const j = i + o; if (j < 0 || j >= W * N || px[j * 4] || px[j * 4 + 3]) continue; px[j * 4] = px[i * 4] || 1; px[j * 4 + 1] = px[i * 4 + 1]; px[j * 4 + 2] = px[i * 4 + 2]; next.push(j); } rim = next; yield; }
  return px;
}
export const cover = (d, w, h, half) => { let n = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w / 2; x++) if (d[(y * w + x + half * w / 2) * 4 + 3] > 127) n++; return n / (w / 2 * h); };
// smaller and smaller copies, each as full as the first: plain shrinking would thin a tree out as you ride away
export const leafLevels = (base = paintLeaves(), N = LEAF_PX) => run(levelSlices(base, N));
function* levelSlices(base, N) {
  const out = [{ data: base, width: N * 2, height: N }], want = [cover(base, N * 2, N, 0), cover(base, N * 2, N, 1)]; let soft = Float32Array.from(base); yield;
  for (let l = 1; l < LEAF_LEVELS; l++) {
    const w = N * 2 >> l, h = N >> l, W = w * 2, next = new Float32Array(w * h * 4);
    for (let y = 0; y < h; y++) { if (y % 16 === 15) yield; for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; let a = 0, c = [0, 0, 0]; for (const i of [0, 4, W * 4, W * 4 + 4]) { const p = (y * 2 * W + x * 2) * 4 + i, k = soft[p + 3] + 0.01; a += soft[p + 3]; for (let q = 0; q < 3; q++) c[q] += soft[p + q] * k; } for (let q = 0; q < 3; q++) next[o + q] = c[q] / (a + 0.04); next[o + 3] = a / 4; } }
    soft = next; const data = new Uint8Array(next.length);
    for (let half = 0; half < 2; half++) {
      const bins = new Uint32Array(256), at = (x, y) => next[(y * w + x + half * w / 2) * 4 + 3]; for (let y = 0; y < h; y++) for (let x = 0; x < w / 2; x++) bins[at(x, y) | 0]++;
      let cut = 255; for (let left = Math.round(want[half] * w / 2 * h); cut > 1 && (left -= bins[cut]) > 0;) cut--;       // the level that keeps the share it had
      for (let y = 0; y < h; y++) for (let x = 0; x < w / 2; x++) { const o = (y * w + x + half * w / 2) * 4; for (let q = 0; q < 3; q++) data[o + q] = next[o + q]; data[o + 3] = Math.min(255, next[o + 3] * 127.5 / cut); }
    }
    out.push({ data, width: w, height: h });
  }
  return out;
}
const run = (it) => { for (;;) { const q = it.next(); if (q.done) return q.value; } };
function* textureSlices() {
  const L = yield* levelSlices(yield* paintSlices(LEAF_PX), LEAF_PX), t = new THREE.DataTexture(L[0].data, L[0].width, L[0].height, THREE.RGBAFormat); t.mipmaps = L; t.generateMipmaps = false;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 2; t.needsUpdate = true; return t;
}
let tex = null, work = null;
// The paint is made once, the first time a tree needs it. warmLeaves(ms) does that much of it and says if it is ready:
// render.js gives it a moment a frame once you are in a park, so opening one never waits for leaves.
export function warmLeaves(ms = Infinity) {
  if (tex) return true;
  work = work || textureSlices();
  for (const t0 = performance.now(); ;) { const q = work.next(); if (q.done) { tex = q.value; work = null; return true; } if (performance.now() - t0 >= ms) return false; }
}
export function leafTexture() { warmLeaves(); return tex; }

// ---- the shapes. aFol: u, v, what it is (1 leaves, 0 the crown behind them, -1 wood: u, v then are how far around it and along it); aOff: a leaf card's corner from
// its middle (position is the middle), so the card can grow; for the crown, the way back out to its full size. Crown space: 1 m of half-width, -1 to 1 high. ----
export class Shape {
  constructor() { this.pos = []; this.nor = []; this.fol = []; this.off = []; }
  v(p, n, f, o = [0, 0, 0]) { const l = Math.hypot(...n) || 1; this.pos.push(...p); this.nor.push(n[0] / l, n[1] / l, n[2] / l); this.fol.push(...f); this.off.push(...o); }
  // what the far crown is, `size` as big (or that along x, y and z), behind the leaves
  core(g, size) { const P = g.attributes.position, A = g.attributes.normal; for (let i = 0; i < P.count; i++) { const p = [P.getX(i), P.getY(i), P.getZ(i)], k = [].concat(typeof size === 'function' ? size(p) : size), q = p.map((c, j) => c * k[j % k.length]); this.v(q, [A.getX(i), A.getY(i), A.getZ(i)], [0, 0, 0], p.map((c, j) => c - q[j])); } return this; }
  tube(a, b, r0, r1, n = 4) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), u = Math.abs(d[1]) > 0.9 * l ? [1, 0, 0] : [0, 1, 0], x = [u[1] * d[2] - u[2] * d[1], u[2] * d[0] - u[0] * d[2], u[0] * d[1] - u[1] * d[0]], xl = Math.hypot(...x); for (let i = 0; i < 3; i++) x[i] /= xl;
    const y = [(d[1] * x[2] - d[2] * x[1]) / l, (d[2] * x[0] - d[0] * x[2]) / l, (d[0] * x[1] - d[1] * x[0]) / l], N = (k) => { const t = k / n * Math.PI * 2; return [0, 1, 2].map((i) => x[i] * Math.cos(t) + y[i] * Math.sin(t)); }, P = (o, q, r) => o.map((c, i) => c + q[i] * r);
    for (let k = 0; k < n; k++) { const p = N(k), q = N(k + 1); for (const [o, m, r, u] of [[a, p, r0, k], [a, q, r0, k + 1], [b, p, r1, k], [b, p, r1, k], [a, q, r0, k + 1], [b, q, r1, k + 1]]) this.v(P(o, m, r), m, [u / n * 2 * Math.PI * r0, o === a ? 0 : Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), -1]); }
    return this;
  }
  // four corners about a middle c, each lit as the crown is there
  card(c, corners, uv, light) { for (const k of [0, 1, 2, 0, 2, 3]) this.v(c, light(c.map((q, i) => q + corners[k][i])), [...uv[k], 1], corners[k]); return this; }
  geometry() {
    const g = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', this.pos, 3], ['normal', this.nor, 3], ['aFol', this.fol, 3], ['aOff', this.off, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.8); return g;
  }
}
// plain shapes (far crowns, trunks) drawn by the same shader: say what they are
export function plain(g, what = 0) { const n = g.attributes.position.count, f = new Float32Array(n * 3); for (let i = 0; i < n; i++) f[i * 3 + 2] = what; g.setAttribute('aFol', new THREE.BufferAttribute(f, 3)); return g; }

const M = 1.5 / LEAF_PX;
// CORE: the crown behind the leaves, of its full size at most, and this far under them. A spray: at most this far out against those around it, and no corner of it further over them than SPRAY_RISE
export const CORE = 0.68, SPRAY_OUT = 1.02, SPRAY_CLEAR = 0.15, SPRAY_RISE = 0.18;
// where the sprays of a broad tree sit: which way (ways), how far out (tied), and near(d, of, n): what the n nearest to that way have, least first
export const SPRAYS = 60;
function sprays(far, cards, r) {
  const P = far.attributes.position, hit = new THREE.Vector3(), ray = new THREE.Ray(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  // how far out the far crown reaches that way: the leaves sit on it, so the lumps stay
  const reach = (d) => { let best = 0.6; ray.origin.set(0, 0, 0); ray.direction.set(...d); for (let i = 0; i < P.count; i += 3) if (ray.intersectTriangle(A.fromBufferAttribute(P, i), B.fromBufferAttribute(P, i + 1), C.fromBufferAttribute(P, i + 2), false, hit)) best = Math.max(best, hit.length()); return best; };
  // (a corner of a lump that sticks out alone would carry its spray off into the air: no further than those around it)
  const ways = Array.from({ length: cards }, (_, k) => { const y = 1 - (k + 0.5) / cards * 1.86, a = k * 2.39996 + r() * 0.25, q = Math.sqrt(1 - y * y); return [Math.cos(a) * q, y, Math.sin(a) * q]; });
  const out = ways.map((d, k) => reach(d) * (k % 3 ? 0.86 + 0.1 * r() : 0.98 + 0.1 * r()));
  // (which n of them lie closest to a way, picked in one pass: sorted lists of all of them took a third of a tree's making)
  const closest = (d, n) => { const at = [], by = []; for (let j = 0; j < ways.length; j++) { const e = ways[j], c = d[0] * e[0] + d[1] * e[1] + d[2] * e[2]; let k = at.length; if (k === n && c <= by[n - 1]) continue; if (k === n) k--; for (; k > 0 && by[k - 1] < c; k--) { by[k] = by[k - 1]; at[k] = at[k - 1]; } by[k] = c; at[k] = j; } return at; };
  const near = (d, of, n) => closest(d, n).map((j) => of[j]).sort((p, q) => p - q), six = ways.map((d) => closest(d, 6));
  const mean = (k, of) => six[k].map((j) => of[j]).sort((p, q) => p - q).reduce((a, b) => a + b, 0) / 6, tie = (of) => ways.map((_, k) => Math.min(of[k], mean(k, of) * SPRAY_OUT)), tied = tie(tie(out));
  return { ways, tied, near };
}
// The whole tree from far off (and every one on Low): one closed skin round where its sprays reach, so it is the same tree
// you find when you get there. PUFF: how far a spray stands out over its middle, whatever form the tree has (kPuffed below).
// The shader bites leaves into its rim (foliageMaterial)
export const PUFF = 0.3;
export function broadHull(lumps, detail = 1) {
  const { tied, near } = sprays(lumps, SPRAYS, rng(9)), g = new THREE.IcosahedronGeometry(1, detail), P = g.attributes.position, N = new THREE.Vector3(), v = new THREE.Vector3(), sum = new Map(), key = (i) => [0, 1, 2].map((k) => Math.round(P.getComponent(i, k) * 1e3)).join(), keys = Array.from({ length: P.count }, (_, i) => key(i)), out = new Map();
  for (let i = 0; i < P.count; i++) { const d = [P.getX(i), P.getY(i), P.getZ(i)]; if (!out.has(keys[i])) out.set(keys[i], near(d, tied, 4).reduce((a, b) => a + b, 0) / 4 + PUFF); P.setXYZ(i, ...d.map((c) => c * out.get(keys[i]))); }
  // corners shared by its faces are lit as one: no facets, and the rim is where the skin turns away from you
  g.computeVertexNormals(); const A = g.attributes.normal; for (let i = 0; i < P.count; i++) { if (!sum.has(keys[i])) sum.set(keys[i], new THREE.Vector3()); sum.get(keys[i]).add(N.fromBufferAttribute(A, i)); }
  for (let i = 0; i < P.count; i++) { v.copy(sum.get(keys[i])).normalize(); A.setXYZ(i, v.x, v.y, v.z); } g.deleteAttribute('uv'); return g;
}
/** The same tree (its corners shared: weld.js) with its leaves drawn first, then boughs, then the crown behind them: what the leaves hide is not worked out */
export function leavesFirst(g) {
  const F = g.attributes.aFol, I = g.index.array, of = [[], [], []]; for (let i = 0; i < I.length; i += 3) { const z = F.getZ(I[i]); of[z > 0.5 ? 0 : z < -0.5 ? 1 : 2].push(I[i], I[i + 1], I[i + 2]); }
  I.set(of.flat()); return g;
}
// how much room a closed shape takes up
const room = (g) => { const P = g.attributes.position, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let v = 0; for (let i = 0; i < P.count; i += 3) v += a.fromBufferAttribute(P, i).dot(b.fromBufferAttribute(P, i + 1).cross(c.fromBufferAttribute(P, i + 2))) / 6; return v; };
/** few: a hull of fewer triangles, made as large as `full`: flat faces between the same corners cut the crown smaller */
export function smallHull(full, few) { const k = Math.cbrt(room(full) / room(few)); few.scale(k, k, k); return few; }
export function broadShape(lumps, skin = broadHull(lumps), cards = SPRAYS) {
  const s = new Shape(), r = rng(9), { ways, tied, near } = sprays(lumps, cards, r);
  // the crown behind them keeps under the sprays about each of its corners
  s.core(skin, (p) => { const l = Math.hypot(...p), d = p.map((c) => c / l); return Math.min(CORE, (near(d, tied, 3)[0] - SPRAY_CLEAR) / l); });
  for (let k = 0; k < cards; k++) {
    const d = ways[k], R = tied[k], c = d.map((v) => v * R);
    // faces out and somewhat up, turned any way round; a few stand nearly edge-on, for a loose outline
    const f = [d[0] + (r() - 0.5) * 0.7, d[1] * 0.85 + 0.2 + (r() - 0.5) * 0.5, d[2] + (r() - 0.5) * 0.7], l = Math.hypot(...f); for (let i = 0; i < 3; i++) f[i] /= l;
    let x = [f[2], 0, -f[0]]; const xl = Math.hypot(...x) || 1; x = x.map((v) => v / xl); const z = [f[1] * x[2] - f[2] * x[1], f[2] * x[0] - f[0] * x[2], f[0] * x[1] - f[1] * x[0]], t = r() * 6.28, h = (0.31 + 0.08 * r()) * Math.max(1, R / 0.85), co = Math.cos(t) * h, si = Math.sin(t) * h;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [0, 1, 2].map((n) => x[n] * (i * co - j * si) + z[n] * (i * si + j * co)));
    // (a flat sheet stands off a round crown like a wing where it faces sideways: its corners bend in to the sprays about them)
    for (const o of corners) { const p = o.map((v, i) => v + c[i]), m = Math.hypot(...p), n = near(p.map((v) => v / m), tied, 4), most = (n[0] + n[1] + n[2] + n[3]) / 4 + SPRAY_RISE; if (m > most) for (let i = 0; i < 3; i++) o[i] = p[i] * most / m - c[i]; }
    s.card(c, corners, [[M, M * 2], [0.5 - M, M * 2], [0.5 - M, 1 - M * 2], [M, 1 - M * 2]], (p) => [p[0], p[1] + 0.25, p[2]]);
  }
  // the fork of the trunk and the limbs under the leaves
  for (let k = 0; k < 5; k++) { const a = k * 1.2566 + r() * 0.6, o = 0.42 + 0.22 * r(), e = [Math.cos(a) * o, -0.2 + 0.25 * r(), Math.sin(a) * o]; s.tube([0, -1.02, 0], e, 0.055, 0.018, 3); }
  return s.geometry();
}
// The trunk of a leafy tree, 1 high: wide at the roots, a little crooked, and from FORK up it parts into boughs that go out
// into the crown. Across, one is a trunk's measure (species.js: about half the crown's half-width). n: its sides; boughs: how many
export const FORK = 0.5;
export function forkedTrunk(n = 7, boughs = 4) {
  const s = new Shape(), far = boughs < 4, r = rng(17), F = [0.07, FORK, -0.04];
  // (its rings lie level, one on the other: no slit where it bends)
  const rings = [[0, 0, 0, 0.215], [0.015, 0.1, 0, 0.14], [...F, 0.108]], at = ([x, y, z, q], t) => { const a = t / n * Math.PI * 2, N = [Math.cos(a), 0, Math.sin(a)]; return [[x + N[0] * q, y, z + N[2] * q], N]; };
  for (let i = 1; i < rings.length; i++) for (let k = 0; k < n; k++) for (const [o, t] of [[rings[i - 1], k], [rings[i], k], [rings[i - 1], k + 1], [rings[i - 1], k + 1], [rings[i], k], [rings[i], k + 1]]) s.v(...at(o, t), [0, 0, -1]);
  for (let k = 0; k < boughs; k++) {
    const a = k / boughs * 6.2832 + (r() - 0.5) * 0.7, out = 0.56 + 0.2 * r(), lift = (k % 2) * 0.07, b = [F[0] + Math.cos(a) * out * 0.42, FORK + 0.24 + lift, F[2] + Math.sin(a) * out * 0.42], e = [Math.cos(a) * out, 0.9 + lift, Math.sin(a) * out], from = [F[0], F[1] - 0.03 + lift * 0.6, F[2]];
    if (far) s.tube(from, [b[0] * 1.3, b[1] + 0.07, b[2] * 1.3], 0.07, 0.035, 3); else { s.tube(from, b, 0.078, 0.052, 5); s.tube(b, e, 0.052, 0.02, 4); }
  }
  s.tube(F, [0, 1, 0], 0.085, 0.03, far ? 3 : 5);
  const g = s.geometry(); g.deleteAttribute('aOff'); return plain(g, -1);
}
export const PINE_CORE = [0.07, 0.88, 0.07];
export function pineShape(far, tiers = 10) {
  // (slim, and as tall as the tree: half as tall, its skirts' hems stood between the boughs like a dark tent)
  const s = new Shape(), r = rng(31); s.core(far, PINE_CORE);
  for (let k = 0; k < tiers; k++) {
    const t = Math.pow((k + 0.4) / tiers, 1.28), y0 = 0.93 - t * 1.76, R = 0.16 + 0.88 * Math.pow(t, 0.8), n = 4 + Math.round(t * 3), turn = k * 1.1;
    for (let i = 0; i < n; i++) {
      const a = turn + (i + (r() - 0.5) * 0.4) / n * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), len = R * (0.86 + 0.24 * r()), w = Math.min(0.46, 0.2 + len * 0.34), y = y0 + (r() - 0.5) * (0.03 + 0.08 * t), drop = 0.12 + 0.19 * t + 0.05 * r(), fold = 0.07 + w * 0.12;
      // a roof of two halves along the bough, hanging to its tip
      const at = (along, side) => [c * len * along - q * w * side, y - drop * along * along - Math.abs(side) * fold, q * len * along + c * w * side], m = at(0.5, 0);
      for (const sd of [-1, 1]) s.card(m, [[0, 0], [0, sd], [1.04, sd], [1.04, 0]].map(([u, v]) => at(u, v).map((p, j) => p - m[j])), [[0.75, M * 2], [0.75 + sd * (0.25 - M), M * 2], [0.75 + sd * (0.25 - M), 1 - M * 2], [0.75, 1 - M * 2]], (p) => [p[0], 0.55, p[2]]);
    }
  }
  return s.geometry();
}

// A clipped bush, 1 m of half-width and -1 to 1 high like a crown: sprays all over a rounded top, none under it
export function bushShape(cards = BUSH_CARDS) {
  const s = new Shape(), r = rng(5);
  for (let k = 0; k < cards; k++) {
    const y = 1 - (k + 0.5) / cards * 1.5, a = k * 2.39996 + r() * 0.3, q = Math.sqrt(1 - y * y), d = [Math.cos(a) * q, y, Math.sin(a) * q], c = [d[0] * 0.84, d[1] > 0 ? d[1] * 0.96 : d[1] * 0.7, d[2] * 0.84];
    const f = [d[0] + (r() - 0.5) * 0.5, d[1] + 0.25, d[2] + (r() - 0.5) * 0.5], l = Math.hypot(...f); for (let i = 0; i < 3; i++) f[i] /= l;
    let x = [f[2], 0, -f[0]]; const xl = Math.hypot(...x) || 1; x = x.map((v) => v / xl); const z = [f[1] * x[2] - f[2] * x[1], f[2] * x[0] - f[0] * x[2], f[0] * x[1] - f[1] * x[0]], t = r() * 6.28, h = 0.44 + 0.1 * r(), co = Math.cos(t) * h, si = Math.sin(t) * h;
    s.card(c, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [0, 1, 2].map((n) => x[n] * (i * co - j * si) + z[n] * (i * si + j * co))), [[M, M * 2], [0.5 - M, M * 2], [0.5 - M, 1 - M * 2], [M, 1 - M * 2]], (p) => [p[0], p[1] + 0.4, p[2]]);
  }
  return s.geometry();
}

// ---- no two alike ----
// Every broad tree is one crown, instanced; what makes it an elm, a maple or a round linden is done to it on the way to
// the screen, near and far alike (render.js foliageMaterial), by where it stands: spreading like a vase or drawn up to a
// point, and boughs that bulge and hollows between them, which catch the light on their own. FORM.lump: the three waves
// (how far in and out; along which way) that make them; most: a bough may reach out further than this, but only a third as much further.
export const FORM = { lump: [[0.2, 2.7, 1.5, -2.1], [0.19, -2.4, 3.3, 3.1], [0.13, 5.2, -4.4, 2.6]], vase: 0.5, point: 0.5, flat: 0.34, tall: 0.24, lit: 0.8, most: 0.16 };
const frac = (v) => v - Math.floor(v), step01 = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// the same in script, for the tests: a point of the plain crown of the tree at (x, z) -> where it is drawn (crown space)
export const formSeed = (x, z) => [frac(x * 0.137 + z * 0.311), frac(x * 0.271 - z * 0.173), frac(x * 0.093 + z * 0.219)];
const bulge = (k) => Math.min(k, FORM.most + (k - FORM.most) / 3);
export function formed([x, y, z], [a, b, c]) {
  const F = FORM, l = Math.max(Math.hypot(x, y, z), 0.001), k = 1 + bulge(F.lump.reduce((s, [h, u, v, w], i) => s + h * Math.sin((x * u + y * v + z * w) / l + [a, b, c][i] * 6.2832), 0)), vase = step01(0.45, 0.6, a), pt = step01(0.42, 0.3, a);
  const wide = (1 - F.vase * vase * step01(0.5, -1, y)) * (1 - F.point * pt * step01(-0.3, 1, y)) * k * (1 + 0.5 * F.tall * (vase - pt)), up = (y + F.flat * step01(-0.25, -1, y) * (0.4 + 0.6 * c)) * (1 + F.tall * (pt - vase));
  return [x * wide, up * (1 + (k - 1) * 0.6), z * wide];
}
// ... which way the skin faces there, n: which way it did (kFormSkin below)
export function formedSkin(n, p, s) {
  const l = Math.hypot(...p), e = p.map((c) => c / l), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], q = FORM.lump.map(([, u, v, w], i) => e[0] * u + e[1] * v + e[2] * w + s[i] * 6.2832), G = [1, 2, 3].map((k) => FORM.lump.reduce((t, m, i) => t + m[0] * m[k] * Math.cos(q[i]), 0)), g = G.map((c, i) => c - e[i] * dot(e, G)), b = FORM.lump.reduce((t, m, i) => t + m[0] * Math.sin(q[i]), 0), k = 1 + bulge(b), soft = b > FORM.most ? 1 / 3 : 1;
  const o = n.map((c, i) => c * k - g[i] * soft * dot(e, n)), r = Math.hypot(...o); return o.map((c) => c / r);
}
// how much of the way straight out from the middle goes into what counts as the crown's edge (render.js: the leafy rim)
export const RIM_OUT = 0.8;
const n3 = (v) => v.toFixed(3);
/** A tall narrow crown is a round one pulled out: its leaves are not. o: a spray's corner from its middle, w: how wide and how high the crown is -> that corner, the spray as long as it is wide again and about as big */
export const SQUARE = [0.72, 1.35];
export const squared = (o, [w, h]) => { const k = Math.min(SQUARE[1], Math.max(SQUARE[0], Math.sqrt(h / w))); return [o[0] * k, o[1] * k * w / h, o[2] * k]; };
export const FORM_GLSL = `uniform float uForm;
vec3 kSquare(vec3 o, vec2 w) { float k = clamp(sqrt(w.y / w.x), ${n3(SQUARE[0])}, ${n3(SQUARE[1])}); return mix(o, o * vec3(k, k * w.x / w.y, k), uForm); }
// (told by the way out from the middle alone: the crown behind the leaves bulges where they do)
vec3 kLump(vec3 p, vec3 s) { p /= max(length(p), 0.001); return vec3(${FORM.lump.map(([, u, v, w], i) => `dot(p, vec3(${n3(u)}, ${n3(v)}, ${n3(w)})) + s.${'xyz'[i]} * 6.2832`).join(', ')}); }
vec3 kSeed(vec2 q) { return fract(vec3(q.x * 0.137 + q.y * 0.311, q.x * 0.271 - q.y * 0.173, q.x * 0.093 + q.y * 0.219)); }
float kBulge(float k) { return min(k, ${n3(FORM.most)} + (k - ${n3(FORM.most)}) / 3.0); }
vec3 kFormed(vec3 p, vec3 s) {
  float k = kBulge(dot(sin(kLump(p, s)), vec3(${FORM.lump.map((l) => n3(l[0])).join(', ')}))), vase = smoothstep(0.45, 0.6, s.x), pt = 1.0 - smoothstep(0.3, 0.42, s.x);
  float wide = (1.0 - ${n3(FORM.vase)} * vase * (1.0 - smoothstep(-1.0, 0.5, p.y))) * (1.0 - ${n3(FORM.point)} * pt * smoothstep(-0.3, 1.0, p.y)) * (1.0 + k) * (1.0 + ${n3(FORM.tall * 0.5)} * (vase - pt));
  float up = (p.y + ${n3(FORM.flat)} * (1.0 - smoothstep(-1.0, -0.25, p.y)) * (0.4 + 0.6 * s.z)) * (1.0 + ${n3(FORM.tall)} * (pt - vase));
  return mix(p, vec3(p.x * wide, up * (1.0 + 0.6 * k), p.z * wide), uForm);
}
// a point of the skin: the crown under it takes the form, the sprays stand out from that as far as ever. k: how much of them is skin yet
vec3 kPuffed(vec3 p, vec3 s, float k) { vec3 u = p / max(length(p), 0.001) * (${n3(PUFF)} * k * uForm); return kFormed(p - u, s) + u; }
// how the skin really lies once it is in that form (kFormLight below is softer, for the light)
vec3 kFormSkin(vec3 n, vec3 p, vec3 s) {
  vec3 e = p / max(length(p), 0.001), q = kLump(p, s), c = cos(q), g = ${FORM.lump.map(([h, u, v, w], i) => `c.${'xyz'[i]} * vec3(${n3(h * u)}, ${n3(h * v)}, ${n3(h * w)})`).join(' + ')};
  g -= e * dot(e, g); float k = dot(sin(q), vec3(${FORM.lump.map((l) => n3(l[0])).join(', ')}));
  return mix(n, normalize(n * (1.0 + kBulge(k)) - g * ((k > ${n3(FORM.most)} ? 0.333 : 1.0) * dot(e, n))), uForm);
}
vec3 kFormLight(vec3 n, vec3 p, vec3 s) { vec3 c = cos(kLump(p, s)); return normalize(n - uForm * ${n3(FORM.lit)} * (${FORM.lump.map(([h, u, v, w], i) => `c.${'xyz'[i]} * vec3(${n3(h * u)}, ${n3(h * v)}, ${n3(h * w)})`).join(' + ')})); }
`;

// ---- which trees are near ----
const _m = new THREE.Matrix4(), _s = new THREE.Vector3();
// The nearest `max` standing trees within `reach` of (x, z) in these far crowns: [{ o, i, d }], nearest first.
export function nearest(crowns, x, z, reach, max = NEAR_MAX) {
  const out = []; for (const o of crowns) { const A = o.instanceMatrix.array; for (let i = 0; i < o.count; i++) { if (!A[i * 16 + 5]) continue; const d = Math.hypot(A[i * 16 + 12] - x, A[i * 16 + 14] - z); if (d < reach) out.push({ o, i, d }); } }
  return out.sort((a, b) => a.d - b.d).slice(0, max + 1);
}
// The same of the bushes, [x, foot y, z, half-width, r, g, b] each
export function nearBushes(list, x, z, reach, max = BUSH_MAX) {
  const out = []; for (const b of list) { const d = Math.hypot(b[0] - x, b[2] - z); if (d < reach) out.push({ b, d }); }
  return out.sort((p, q) => p.d - q.d).slice(0, max + 1);
}
/** Which way the camera looks over the ground and how far to each side it sees: { yaw, half } (rad), or null: it looks down or up so steeply that it may see all round */
export function lookOf(cam) {
  if (!cam.projectionMatrix || !cam.matrixWorld) return null; const e = cam.matrixWorld.elements, p = cam.projectionMatrix.elements, l = Math.hypot(e[8], e[10]), c = l - Math.sqrt(Math.max(0, 1 - l * l)) / p[5]; if (!(c > 0.15)) return null;
  return { yaw: Math.atan2(-e[8], -e[10]), half: Math.atan(1 / p[0] / c) };
}
const apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** Whether something r m wide standing (dx, dz) from the camera may come into the picture before the leaves are sorted out again (TURN) */
export const TURN = 0.25, SPARE = 0.32;
export const inLook = (look, dx, dz, r) => { if (!look) return true; const d = Math.hypot(dx, dz); return d < r + 2 || apart(Math.atan2(dx, dz), look.yaw) < look.half + SPARE + Math.asin(Math.min(1, r / d)); };
export class Leaves {
  // kinds: { broad: { shape, material }, pine: ... }; crowns(kind): the far crowns standing in the level now.
  // bushes: { shape, material, swap, list() }
  constructor(level, swap, kinds, crowns, bushes = null) {
    this.level = level; this.swap = swap; this.crowns = crowns; this.at = null; this.look = null; this.near = []; this.waiting = false; this.t0 = 0; this.reach = [0, 0];
    const set = (shape, material, max) => { const o = new THREE.InstancedMesh(shape, material, max); o.setColorAt(0, new THREE.Color()); o.count = 0; o.visible = false; o.frustumCulled = false; o.receiveShadow = true; o.name = 'leaves'; o.userData.live = true; level.add(o); return o; };
    this.sets = Object.entries(kinds).map(([kind, { shape, material }]) => ({ kind, o: set(shape, material, NEAR_MAX) }));
    this.bushes = bushes && { ...bushes, o: set(bushes.shape, bushes.material, BUSH_MAX), reach: [0, 0] };
  }
  get meshes() { return [...this.sets, ...(this.bushes ? [this.bushes] : [])].map((s) => s.o); }
  // after trees came, moved or went
  stale() { this.at = null; }
  // their shader is built (until then: plain crowns). They grow out over a moment, not all at once
  show(now = performance.now()) { if (this.waiting) { this.waiting = false; this.t0 = now; } }
  update(cam, now = performance.now()) {
    if (this.waiting) return false;
    const picked = this.pick(cam), k = this.t0 ? Math.min(1, (now - this.t0) / GROW_MS) : 1; if (k === 1) this.t0 = 0;
    if (picked || k < 1 || this.k < 1) for (const [u, r] of [[NEAR_U, this.reach], [BUSH_U, this.bushes ? this.bushes.reach : [0, 0]]]) u.value.set(Math.max(0.01, r[0] * k), r[1] * k);
    this.k = k; return picked;
  }
  pick(cam) {
    const p = cam.position, look = lookOf(cam);
    if (this.at && Math.hypot(p.x - this.at.x, p.z - this.at.z) < REPICK) {
      // (turned: the same trees, but only those in front of you are drawn)
      if (!look === !this.look && (!look || (apart(look.yaw, this.look.yaw) < TURN && Math.abs(look.half - this.look.half) < SPARE - TURN))) return false; this.look = look; this.fill(p); return false;
    }
    this.look = look;
    this.at = { x: p.x, z: p.z }; let begin = this.swap; const got = this.sets.map((s) => nearest(this.crowns(s.kind), p.x, p.z, this.swap + REPICK));
    // a wood: more trees than that near you. The leaves begin nearer, where the last one still fits
    for (const g of got) if (g.length > NEAR_MAX) begin = Math.min(begin, g[NEAR_MAX].d - REPICK);
    const all = got.flat(); if (all.length > CROWD.trees) { const d = Float64Array.from(all, (t) => t.d).sort(); begin = Math.min(begin, Math.max(this.swap * CROWD.least, d[CROWD.trees] - REPICK)); }
    this.reach = [begin, Math.max(0, begin * 0.6)]; if (begin < this.swap) for (const g of got) { let n = g.length; while (n && g[n - 1].d >= begin + REPICK) n--; g.length = n; }      // (none that is not drawn)
    this.near = got.map((g) => g.slice(0, NEAR_MAX));
    if (this.bushes) this.pickBushes(this.bushes, p);
    this.fill(p); return true;
  }
  fill(p) {
    this.sets.forEach(({ o }, k) => {
      const list = this.look ? this.near[k].filter((t) => { const A = t.o.instanceMatrix.array, j = t.i * 16; return inLook(this.look, A[j + 12] - p.x, A[j + 14] - p.z, 1.6 * Math.max(Math.hypot(A[j], A[j + 1], A[j + 2]), A[j + 5])); }) : this.near[k]; o.count = list.length; o.visible = !!list.length;
      list.forEach((t, i) => { t.o.getMatrixAt(t.i, _m); o.setMatrixAt(i, _m); o.instanceColor.array.set(t.o.instanceColor.array.subarray(t.i * 3, t.i * 3 + 3), i * 3); });
      o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true;
    });
  }
  pickBushes(B, p) {
    const got = nearBushes(B.list(), p.x, p.z, B.swap + REPICK), begin = got.length > BUSH_MAX ? Math.min(B.swap, got[BUSH_MAX].d - REPICK) : B.swap, list = got.slice(0, BUSH_MAX), { o } = B; B.reach = [begin, Math.max(0, begin * 0.6)];
    o.count = list.length; o.visible = !!list.length;
    // (each turned its own way, by where it stands)
    list.forEach(({ b: [x, y, z, r, ...c] }, i) => { _m.makeRotationY((x * 7.3 + z * 3.1) % 6.2832).scale(_s.set(r * 1.12, r * 0.92, r * 1.12)).setPosition(x, y + r * 0.72, z); o.setMatrixAt(i, _m); o.instanceColor.array.set(c, i * 3); });
    o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true;
  }
}
