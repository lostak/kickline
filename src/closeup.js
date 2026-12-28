// Street things you can walk right up to. A hydrant, a trash can, a bench, a mailbox, news boxes, a rack with bikes, a planter and the foot of a
// street lamp are built from a few dozen flat faces each, which is right from across the street and boxy when you stop beside one. So the few nearest
// ones wear a finer shape: rounded edges, round tubes, tires, spokes, bolts and nuts, with the light rolling over them (smooth normals). A fine shape
// has the same foot, height and colors as the plain one it covers, so nothing jumps and what you ride on is where it was.
//
// The first half is pure geometry (tests/closeup.accuracy.test.js). Closeup, the second half, says who wears one: by distance, one swap a frame,
// taken off again only a few meters past where it went on. All of it lies in arrays made once; the plain things' own materials draw it, so nothing
// is compiled, and the plain shape is folded to a point meanwhile.
import * as THREE from '../vendor/three.module.min.js';
import { byInk, put } from './matter.js';

export const CLOSE = { ON: 15, OFF: 18.5, STEP: 0.6, SLOTS: 9, VERTS: 3300, TRIS: 3800, BUDGET: { low: 0, medium: 12000, high: 25000 }, EACH: 1500 };     // m, m, m; triangles
const TAU = Math.PI * 2;

/** Writes closed, smooth parts into arrays that are already there. pos, nor, col, idx; room for `verts` corners and `tris` triangles, from corner `v0` on */
export class Maker {
  constructor(verts, tris) {
    this.pos = new Float32Array(verts * 3); this.nor = new Float32Array(verts * 3); this.col = new Float32Array(verts * 3); this.idx = new Uint32Array(tris * 3); this.verts = verts; this.tris = tris; this.start();
  }
  start() { this.v = 0; this.i = 0; this.parts = 0; this.ink = [1, 1, 1]; this.short = false; return this; }
  vert(x, y, z, nx, ny, nz) {
    const v = this.v, j = v * 3; if (v >= this.verts) { this.short = true; return v - 1; }
    const l = Math.hypot(nx, ny, nz) || 1; this.pos[j] = x; this.pos[j + 1] = y; this.pos[j + 2] = z; this.nor[j] = nx / l; this.nor[j + 1] = ny / l; this.nor[j + 2] = nz / l; this.col.set(this.ink, j); this.v++; return v;
  }
  // a triangle, turned to the side its corners' normals say is out; none if two corners are one
  tri(a, b, c) {
    const P = this.pos, N = this.nor, A = a * 3, B = b * 3, C = c * 3, ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], vx = P[C] - P[A], vy = P[C + 1] - P[A + 1], vz = P[C + 2] - P[A + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (x * x + y * y + z * z < 1e-18) return;
    if (this.i + 3 > this.idx.length) { this.short = true; return; }
    const out = x * (N[A] + N[B] + N[C]) + y * (N[A + 1] + N[B + 1] + N[C + 1]) + z * (N[A + 2] + N[B + 2] + N[C + 2]) >= 0; this.idx[this.i++] = a; this.idx[this.i++] = out ? b : c; this.idx[this.i++] = out ? c : b;
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  color(c, k = 1) { this.ink = k === 1 ? c : c.map((v) => v * k); return this; }

  /** A turned thing: prof [[radius, height]...] from one end to the other, n sides, about the axis 'x', 'y' or 'z' through (x, y, z). Bends under 40° are smooth */
  lathe(x, y, z, prof, n, axis = 'y', turn = 0) {
    const put = axis === 'y' ? (r, h, c, s, a, b) => this.vert(x + r * c, y + h, z + r * s, a * c, b, a * s) : axis === 'x' ? (r, h, c, s, a, b) => this.vert(x + h, y + r * c, z + r * s, b, a * c, a * s) : (r, h, c, s, a, b) => this.vert(x + r * c, y + r * s, z + h, a * c, a * s, b);
    const L = prof.length, up = Math.sign(prof[L - 1][1] - prof[0][1]) || 1, segs = []; for (let i = 0; i + 1 < L; i++) { const dr = prof[i + 1][0] - prof[i][0], dh = (prof[i + 1][1] - prof[i][1]), l = Math.hypot(dr, dh) || 1; segs.push([up * dh / l, -up * dr / l]); }
    const ring = (p, m) => { const o = this.v; for (let i = 0; i < n; i++) { const a = turn + (i / n) * TAU; put(p[0], p[1], Math.cos(a), Math.sin(a), m[0], m[1]); } return o; }, join = (a, b) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.quad(a + i, a + j, b + j, b + i); } };
    const soft = (i, j) => segs[i][0] * segs[j][0] + segs[i][1] * segs[j][1] > 0.77, mid = (i, j) => [segs[i][0] + segs[j][0], segs[i][1] + segs[j][1]];
    if (prof[0][0] > 1e-6) { const m = [0, -up], o = ring(prof[0], m), c = put(0, prof[0][1], 1, 0, 0, -up); for (let i = 0; i < n; i++) this.tri(c, o + i, o + (i + 1) % n); }
    let last = null; for (let i = 0; i + 1 < L; i++) { const a = last !== null ? last : ring(prof[i], segs[i]), s = i + 2 < L && soft(i, i + 1), b = ring(prof[i + 1], s ? mid(i, i + 1) : segs[i]); join(a, b); last = s ? b : null; }
    if (prof[L - 1][0] > 1e-6) { const o = ring(prof[L - 1], [0, up]), c = put(0, prof[L - 1][1], 1, 0, 0, up); for (let i = 0; i < n; i++) this.tri(c, o + i, o + (i + 1) % n); }
    this.parts++;
  }
  /** A tire, a rim: a ring of radius R round the axis, r thick */
  torus(x, y, z, R, r, n, m, axis = 'z') {
    const o = this.v; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a); for (let j = 0; j < m; j++) { const b = (j / m) * TAU, u = Math.cos(b), w = Math.sin(b), q = R + r * u; if (axis === 'z') this.vert(x + q * c, y + q * s, z + r * w, u * c, u * s, w); else this.vert(x + q * c, y + r * w, z + q * s, u * c, w, u * s); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const p = ((i + 1) % n) * m, q = (j + 1) % m; this.quad(o + i * m + j, o + p + j, o + p + q, o + i * m + q); } this.parts++;
  }
  /** A box, its foot at y, with edges rounded by r (0: sharp). tilt: how much its top rises with z */
  box(x, y, z, w, h, d, r = 0, tilt = 0) {
    const H = [w / 2, h / 2, d / 2], C = [x, y + h / 2, z], R = Math.min(r, H[0], H[1], H[2]), k = Math.hypot(1, tilt), put = (p, n) => this.vert(C[0] + p[0], C[1] + p[1] + tilt * p[2], C[2] + p[2], n[0], n[1], n[2] - tilt * n[1] / k);
    // (each face: a grid with its lines at both sides of each rounded edge; what the grid's rim is, the next face has too)
    const m = R > 0 ? 4 : 2, at = (h1, i) => (R > 0 ? [-h1, -h1 + R, h1 - R, h1][i] : [-h1, h1][i]);
    for (let f = 0; f < 3; f++) for (const s of [-1, 1]) {
      const u = (f + 1) % 3, v = (f + 2) % 3, o = this.v;
      for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) {
        const p = [0, 0, 0], n = [0, 0, 0]; p[f] = s * H[f]; p[u] = at(H[u], i); p[v] = at(H[v], j); n[f] = s;
        if (R > 0) { const c = p.map((q, a) => Math.max(-H[a] + R, Math.min(H[a] - R, q))), e = p.map((q, a) => q - c[a]), l = Math.hypot(...e); for (let a = 0; a < 3; a++) { n[a] = e[a] / l; p[a] = c[a] + n[a] * R; } }
        put(p, n);
      }
      for (let i = 0; i + 1 < m; i++) for (let j = 0; j + 1 < m; j++) this.quad(o + i * m + j, o + (i + 1) * m + j, o + (i + 1) * m + j + 1, o + i * m + j + 1);
    }
    this.parts++;
  }
  /** A round bar along points; r: its radius (r1: at the far end), n sides, flat ends */
  tube(pts, r, n, r1 = r) {
    const L = pts.length, dir = (i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(L - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; return d.map((q) => q / l); };
    let D = dir(0), U = Math.abs(D[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], first = 0, prev = 0; const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const ring = (p, rr, U1, W1, N = null) => { const o = this.v; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a), q = [0, 1, 2].map((j) => U1[j] * c + W1[j] * s), m = N || q; this.vert(p[0] + q[0] * rr, p[1] + q[1] * rr, p[2] + q[2] * rr, m[0], m[1], m[2]); } return o; };
    const cap = (p, rr, U1, W1, N) => { const o = ring(p, rr, U1, W1, N); for (let i = 1; i + 1 < n; i++) this.tri(o, o + i, o + i + 1); };
    for (let i = 0; i < L; i++) {
      D = dir(i); const t = U[0] * D[0] + U[1] * D[1] + U[2] * D[2]; U = U.map((q, j) => q - D[j] * t); const l = Math.hypot(...U) || 1; U = U.map((q) => q / l); const W = cross(D, U), rr = r + (r1 - r) * i / (L - 1);
      if (i === 0) cap(pts[0], rr, U, W, D.map((q) => -q)); const o = ring(pts[i], rr, U, W); if (i) for (let j = 0; j < n; j++) { const k = (j + 1) % n; this.quad(prev + j, prev + k, o + k, o + j); } else first = o; prev = o; if (i === L - 1) cap(pts[i], rr, U, W, D);
    }
    this.parts++; return first;
  }
  /** What a baker's knife cuts across x: a bulging outline [[z, y]...] w long, its rims rounded off by b */
  loaf(x, prof, w, b) {
    const n = prof.length, z0 = prof.reduce((s, p) => s + p[0], 0) / n, y0 = prof.reduce((s, p) => s + p[1], 0) / n, e = prof.map((p, i) => { const q = prof[(i + 1) % n], d = [q[1] - p[1], -(q[0] - p[0])], l = Math.hypot(...d) || 1, s = Math.sign(d[0] * (p[0] - z0) + d[1] * (p[1] - y0)) || 1; return [s * d[0] / l, s * d[1] / l]; });
    const ring = (X, inset, nx, i1) => { const o = this.v; for (let i = 0; i < n; i++) { const a = e[(i + n - 1) % n], c = e[i], k = 1 / Math.max(0.5, 1 + a[0] * c[0] + a[1] * c[1]), m = [(a[0] + c[0]) * k, (a[1] + c[1]) * k]; for (const q of i1) this.vert(X, prof[i][1] - m[1] * inset, prof[i][0] - m[0] * inset, nx, (q ? c : a)[1], (q ? c : a)[0]); } return o; };
    // (two corners at every point of the outline, one to each side of it: sharp where it is, and where it is round the sides are short)
    const S = [[-w / 2, b, -1], [-w / 2 + b, 0, -0.4], [w / 2 - b, 0, 0.4], [w / 2, b, 1]].map(([X, i, nx]) => ring(x + X, i, nx * 1.2, [0, 1]));
    for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const p = i * 2 + 1, q = ((i + 1) % n) * 2; this.quad(S[j] + p, S[j] + q, S[j + 1] + q, S[j + 1] + p); }
    for (const s of [-1, 1]) { const o = this.v; for (let i = 0; i < n; i++) { const j = ((s < 0 ? S[0] : S[3]) + i * 2) * 3; this.vert(this.pos[j], this.pos[j + 1], this.pos[j + 2], s, 0, 0); } for (let i = 1; i + 1 < n; i++) this.tri(o, o + i, o + i + 1); }
    this.parts++;
  }
  /** a nut or a bolt's head */
  nut(x, y, z, r, h, axis = 'y') { this.lathe(x, y, z, [[r, 0], [r * 0.85, h]], 6, axis); }
}

// a quarter round from one way to another, for a tube's path in the x-y plane (z: which) or the z-y plane
const bend = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
const WOOD = [0.24, 0.12, 0.055], IRON = [0.035, 0.036, 0.04], STONE = [0.42, 0.40, 0.36], STEEL = [0.36, 0.37, 0.39], SOIL = [0.05, 0.035, 0.025];
// what these inks are, for the light (matter.js). Any other color says nothing on the plain things, but on a mailbox or a news box, which are painted all over
export const inkMatter = byInk([[...WOOD, 'wood'], [...IRON, 'iron'], [...STEEL, 'galvanized'], [...STONE, 'stone'], [...SOIL, 'soil']]), PAINTED = new Set(['mail', 'news']);
const PAPER = [[0.42, 0.03, 0.02], [0.02, 0.08, 0.28], [0.52, 0.33, 0.02], [0.02, 0.15, 0.07], [0.5, 0.5, 0.48]], pick = (list, k) => list[Math.floor((((k % 1) + 1) % 1) * list.length)];
const fr = (v) => ((v % 1) + 1) % 1;

function bike(M, o, z, c, t0) {
  const R = 0.33, A = [o - 0.5, R], B = [o + 0.5, R], S = [o - 0.16, 0.78], H = [o + 0.33, 0.8], C = [o - 0.05, 0.28], rod = (a, b, r, n = 6, z0 = z, z1 = z) => M.tube([[a[0], a[1], z0], [b[0], b[1], z1]], r, n);
  for (const q of [A, B]) {
    M.color(IRON).torus(q[0], q[1], z, R - 0.018, 0.018, 18, 6); M.color(STEEL).torus(q[0], q[1], z, R - 0.043, 0.008, 18, 3); M.lathe(q[0], q[1], z, [[0.02, -0.04], [0.02, 0.04]], 8, 'z');
    for (let j = 0; j < 8; j++) { const t = j * TAU / 8 + t0; rod([q[0] + Math.cos(t + 0.5) * 0.018, q[1] + Math.sin(t + 0.5) * 0.018], [q[0] + Math.cos(t) * (R - 0.045), q[1] + Math.sin(t) * (R - 0.045)], 0.0022, 3, z + (j % 2 ? 0.02 : -0.02), z); }
  }
  M.color(c); rod(C, S, 0.016); rod(C, H, 0.019); rod([S[0] + 0.02, S[1] - 0.07], [H[0] - 0.01, H[1] - 0.02], 0.016); for (const s of [-1, 1]) { rod(A, C, 0.009, 5, z + s * 0.045, z + s * 0.03); rod(A, [S[0] + 0.01, S[1] - 0.06], 0.008, 5, z + s * 0.045, z + s * 0.012); rod([H[0] + 0.03, H[1] - 0.14], B, 0.011, 5, z + s * 0.022, z + s * 0.04); }
  M.tube([[H[0] + 0.035, H[1] - 0.16, z], [H[0] - 0.02, H[1] + 0.04, z]], 0.02, 8);
  M.color(STEEL); rod(S, [S[0] - 0.005, S[1] + 0.03], 0.013); rod([H[0] - 0.02, H[1] + 0.03], [H[0] - 0.02, H[1] + 0.165], 0.012);
  M.tube([[H[0] - 0.05, 0.96, z - 0.17], [H[0] - 0.02, 0.968, z - 0.06], [H[0] - 0.015, 0.968, z + 0.06], [H[0] - 0.05, 0.96, z + 0.17]], 0.011, 6); M.color(IRON); for (const s of [-1, 1]) M.tube([[H[0] - 0.025, 0.964, z + s * 0.09], [H[0] - 0.05, 0.96, z + s * 0.172]], 0.015, 6);
  M.box(S[0] - 0.02, 0.805, z, 0.23, 0.045, 0.1, 0.02); M.lathe(C[0], C[1], z + 0.036, [[0.085, 0], [0.085, 0.005], [0.05, 0.006]], 14, 'z'); rod([A[0], A[1] + 0.028], [C[0], C[1] + 0.084], 0.004, 3, z + 0.038, z + 0.038); rod([A[0], A[1] - 0.028], [C[0], C[1] - 0.084], 0.004, 3, z + 0.038, z + 0.038);
  M.color(STEEL); for (const s of [-1, 1]) { rod(C, [C[0] + s * 0.13, C[1] + s * 0.09], 0.009, 4, z + s * 0.05, z + s * 0.055); M.box(C[0] + s * 0.13, C[1] + s * 0.09 - 0.01, z + s * 0.085, 0.08, 0.02, 0.055); }
}

/** What each thing looks like up close: (maker, its own number k). Foot at y 0, x along the wall, z out to the street, as dressview.js has them */
export const SHAPES = {
  hydrant(M) {
    const ring = (y, r, n) => { for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * TAU; M.nut(Math.cos(a) * r, y, Math.sin(a) * r, 0.013, 0.022); } };
    M.lathe(0, 0, 0, [[0.12, 0.13], [0.17, 0.14], [0.17, 0.182], [0.163, 0.19], [0.14, 0.195], [0.129, 0.23], [0.121, 0.42], [0.124, 0.62], [0.15, 0.655], [0.154, 0.665], [0.154, 0.683], [0.15, 0.69], [0.15, 0.712], [0.132, 0.718], [0.124, 0.745], [0.1, 0.775], [0.062, 0.795], [0.03, 0.8]], 16);
    ring(0.188, 0.151, 8); ring(0.705, 0.139, 8); M.lathe(0, 0.79, 0, [[0.028, 0], [0.024, 0.036], [0.012, 0.042]], 5);
    const cap = (r, L, f) => [[r * 0.8, 0], [r * 0.8, L * 0.62], [r * 1.03, L * 0.68], [r, L * 0.87], [r * 0.4, L * 0.9], [r * 0.36, L]].map(([a, h]) => [a, f * h]);
    for (const s of [-1, 1]) M.lathe(0, 0.5, 0, cap(0.05, 0.172, s), 10, 'x'); M.lathe(0, 0.47, 0, cap(0.068, 0.172, 1), 12, 'z');
  },
  bin(M) {
    // a can in a cage of flat bars, a rolled rim, a lid with a round mouth
    M.lathe(0, 0, 0, [[0.235, 0.03], [0.262, 0.86], [0.255, 0.87]], 20);
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, c = Math.cos(a), s = Math.sin(a), o = M.v, w = 0.017; for (const [y, r, e] of [[0.02, 0.262, 0], [0.9, 0.29, 0]]) for (const [d, t] of [[0, -1], [0, 1], [0.009, 1], [0.009, -1]]) { void e; const q = r - 0.004 + d; M.vert(c * q - s * w * t, y, s * q + c * w * t, c * (d ? 1 : -1) - s * t * 0.7, 0, s * (d ? 1 : -1) + c * t * 0.7); } M.quad(o, o + 1, o + 5, o + 4); M.quad(o + 1, o + 2, o + 6, o + 5); M.quad(o + 2, o + 3, o + 7, o + 6); M.quad(o + 3, o, o + 4, o + 7); M.quad(o, o + 3, o + 2, o + 1); M.quad(o + 4, o + 5, o + 6, o + 7); M.parts++; }
    M.torus(0, 0.9, 0, 0.286, 0.014, 24, 6, 'y'); M.lathe(0, 0, 0, [[0.255, 0], [0.272, 0.006], [0.274, 0.045], [0.262, 0.05]], 24); M.torus(0, 0.46, 0, 0.279, 0.009, 24, 4, 'y');
    M.lathe(0, 0, 0, [[0.27, 0.895], [0.29, 0.9], [0.286, 0.915], [0.2, 0.946], [0.155, 0.95], [0.148, 0.94], [0.14, 0.885]], 24);
  },
  lamp(M) {
    const at = (i) => { const a = (i + 0.5) * TAU / 4; return [Math.cos(a) * 0.15, Math.sin(a) * 0.15]; };
    M.lathe(0, 0, 0, [[0.18, 0], [0.18, 0.05], [0.168, 0.065], [0.165, 0.4], [0.158, 0.47], [0.13, 0.52], [0.115, 0.55], [0.1, 0.56], [0.094, 0.6], [0.075, 4], [0.056, 7.93], [0.045, 7.99], [0.012, 8]], 14);
    for (let i = 0; i < 4; i++) { const [x, z] = at(i); M.box(x, 0, z, 0.07, 0.03, 0.07, 0.008); M.nut(x * 1.05, 0.03, z * 1.05, 0.02, 0.03); } M.box(0, 0.16, -0.155, 0.12, 0.2, 0.03, 0.008); M.nut(0, 0.33, -0.17, 0.008, -0.008, 'z');
    M.lathe(0, 7.42, 0, [[0.07, 0], [0.078, 0.02], [0.078, 0.14], [0.07, 0.16]], 14);
    M.tube([[0, 7.5, 0.05], [0, 7.62, 0.16], [0, 7.76, 0.36], [0, 7.88, 0.66], [0, 7.95, 1.02], [0, 7.965, 1.5], [0, 7.95, 1.62]], 0.036, 10, 0.03); M.tube([[0, 7.2, 0.06], [0, 7.8, 0.44]], 0.014, 6);
    M.box(0, 7.815, 1.78, 0.36, 0.13, 0.66, 0.05); M.lathe(0, 7.94, 1.8, [[0.04, 0], [0.04, 0.05], [0.03, 0.06]], 10);
  },
  bench(M, k) {
    for (let i = 0; i < 4; i++) { const z = -0.183 + i * 0.122; M.color(WOOD, 0.85 + 0.3 * fr(k * 17 * (i + 1))).box(0, 0.42, z, 1.8, 0.04, 0.1, 0.011); M.color(STEEL); for (const s of [-1, 1]) M.lathe(s * 0.7, 0.4585, z, [[0.011, 0], [0.007, 0.0055]], 6); }
    for (const s of [-1, 1]) {
      M.color(IRON).box(s * 0.7, 0.385, 0, 0.09, 0.036, 0.47, 0.01); if (k < 0.5) { M.color(STONE).box(s * 0.7, 0, 0, 0.09, 0.055, 0.4, 0.014); M.box(s * 0.7, 0.045, 0, 0.076, 0.345, 0.36, 0.018); continue; }
      const P = [...bend(-0.13, 0.33, 0.06, Math.PI, Math.PI / 2, 3), ...bend(0.13, 0.33, 0.06, Math.PI / 2, 0, 3)], T = [[-0.19, 0.012], ...P, [0.19, 0.012]].map(([z, y]) => [s * 0.7, y, z]); M.tube(T, 0.019, 7); M.tube([[s * 0.7, 0.14, -0.19], [s * 0.7, 0.14, 0.19]], 0.012, 6); for (const e of [-1, 1]) M.box(s * 0.7, 0, e * 0.18, 0.08, 0.014, 0.075);
    }
    if (k >= 0.5) M.color(IRON).tube([[-0.7, 0.14, 0], [0.7, 0.14, 0]], 0.012, 6);
  },
  mail(M) {
    const c = [0.012, 0.045, 0.16], out = (g, n) => [[-0.21 - g, 0.14 - g], ...Array.from({ length: n + 1 }, (_, i) => { const t = Math.PI * (1 - i / n); return [Math.cos(t) * (0.21 + g), 1.02 + Math.sin(t) * (0.21 + g)]; }), [0.21 + g, 0.14 - g]];
    M.color(c); for (const x of [-0.22, 0.22]) for (const z of [-0.16, 0.16]) { M.box(x, 0.008, z, 0.05, 0.15, 0.05, 0.01); M.box(x, 0, z, 0.075, 0.012, 0.075); }
    M.loaf(0, out(0, 16), 0.53, 0.022); M.color(c, 0.8); for (const s of [-1, 1]) M.loaf(s * 0.258, out(0.007, 16), 0.034, 0.008);
    // the door you pull, its handle, the label, the postman's door with its lock
    M.color(c, 1.25).box(0, 0.93, 0.206, 0.44, 0.17, 0.018, 0.006); M.color(STEEL).tube([[-0.13, 1.09, 0.205], [-0.12, 1.085, 0.232], [0.12, 1.085, 0.232], [0.13, 1.09, 0.205]], 0.008, 6); M.color([0.4, 0.41, 0.42]).box(0, 0.98, 0.212, 0.38, 0.07, 0.008);
    M.color(c, 1.12).box(0, 0.24, 0.205, 0.42, 0.6, 0.014, 0.005); M.color(STEEL).lathe(0.16, 0.56, 0.21, [[0.02, 0], [0.018, 0.01], [0.006, 0.012]], 10, 'z'); M.color([0.4, 0.41, 0.42]).box(0, 0.62, 0.211, 0.2, 0.14, 0.005); for (const y of [0.34, 0.74]) M.color(c, 0.8).lathe(-0.215, y - 0.03, 0.213, [[0.008, 0], [0.008, 0.06]], 6);
  },
  news(M, k) {
    const n = k < 0.4 ? 2 : 3; for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.42, c = pick(PAPER, k * 7 + i * 0.29); M.color(IRON).box(x, 0, 0, 0.2, 0.014, 0.2); M.box(x, 0.01, 0, 0.07, 0.35, 0.12);
      M.color(c).box(x, 0.34, 0, 0.39, 0.72, 0.35, 0.024); M.color(c, 0.75).box(x, 0.59, 0.172, 0.35, 0.42, 0.014, 0.005); M.color([0.03, 0.035, 0.04]).box(x, 0.62, 0.177, 0.3, 0.36, 0.006); M.color([0.5, 0.49, 0.45]).box(x, 0.64, 0.18, 0.24, 0.2, 0.006);
      M.color([0.1, 0.1, 0.1]).box(x, 0.78, 0.1835, 0.2, 0.03, 0.002); for (let j = 0; j < 3; j++) M.box(x - 0.05 + 0.02 * (j % 2), 0.755 - j * 0.025, 0.1835, 0.1, 0.008, 0.002);
      M.color(STEEL).tube([[x - 0.06, 0.6, 0.178], [x - 0.055, 0.6, 0.197], [x + 0.055, 0.6, 0.197], [x + 0.06, 0.6, 0.178]], 0.006, 5); M.box(x + 0.1, 0.985, 0.168, 0.09, 0.05, 0.018); M.color(IRON).box(x + 0.1, 1.0, 0.177, 0.004, 0.02, 0.003);
    }
  },
  rack(M, k) {
    for (const x of [-0.7, 0, 0.7]) { M.color(STEEL).tube([[x - 0.22, 0.004], ...bend(x - 0.1, 0.6, 0.12, Math.PI, Math.PI / 2, 4), ...bend(x + 0.1, 0.6, 0.12, Math.PI / 2, 0, 4), [x + 0.22, 0.004]].map(([a, b]) => [a, b, -0.1]), 0.024, 8); for (const s of [-1, 1]) M.lathe(x + s * 0.22, 0, -0.1, [[0.05, 0], [0.048, 0.008], [0.026, 0.012]], 10); }
    const n = Math.floor(k * 2.99); for (let i = 0; i < n; i++) bike(M, i ? 0.42 : -0.42, i ? 0.1 : 0.02, pick(PAPER, k * 23 + i * 0.41), k * 5 + i);
  },
  // (the box alone: the earth and the leaves in it stay as they are)
  planter(M, k) {
    if (k < 0.6) { M.color(STONE); for (const s of [-1, 1]) { M.box(0, 0.03, s * 0.23, 1.672, 0.43, 0.068, 0.012); M.box(s * 0.8, 0.03, 0, 0.068, 0.43, 0.46, 0.012); } M.color(STONE, 1.08); for (const s of [-1, 1]) { M.box(0, 0.445, s * 0.23, 1.7, 0.055, 0.09, 0.015); M.box(s * 0.805, 0.445, 0, 0.09, 0.055, 0.4, 0.015); } M.color(STONE, 0.7); for (const s of [-1, 1]) M.box(s * 0.62, 0, 0, 0.12, 0.05, 0.46, 0.012); return; }
    for (const s of [-1, 1]) { for (let j = 0; j < 3; j++) { const y = 0.02 + j * 0.156; M.color(WOOD, 0.8 + 0.4 * fr(k * 37 * (j + 2 + s))).box(0, y, s * 0.235, 1.66, 0.148, 0.045, 0.009); M.color(WOOD, 0.8 + 0.4 * fr(k * 53 * (j + 2 + s))).box(s * 0.81, y, 0, 0.045, 0.144, 0.42); } for (const e of [-1, 1]) M.color(WOOD, 0.72).box(s * 0.815, 0, e * 0.24, 0.07, 0.5, 0.07, 0.012); }
  },
  tub(M, k) { M.color(k < 0.5 ? STONE : IRON).lathe(0, 0, 0, [[0.19, 0], [0.208, 0.008], [0.21, 0.05], [0.2, 0.065], [0.222, 0.2], [0.252, 0.38], [0.268, 0.49], [0.286, 0.505], [0.29, 0.52], [0.29, 0.545], [0.282, 0.558], [0.265, 0.56], [0.255, 0.55], [0.25, 0.515]], 26); M.color(SOIL).lathe(0, 0, 0, [[0.24, 0.5], [0.24, 0.522], [0.12, 0.535]], 14); },
};

/** The nearest of the things at (px, pz) that should wear a fine shape, into out (their numbers, nearest first; returns how many). X, Z: where they are; T: triangles each takes;
 *  worn[i]: wears one now, and keeps it out to OFF. At most `room` things and `budget` triangles */
export function nearest(X, Z, T, worn, n, px, pz, room, budget, out, dist) {
  let m = 0; const on = CLOSE.ON * CLOSE.ON, off = CLOSE.OFF * CLOSE.OFF, keep = (CLOSE.ON / CLOSE.OFF) ** 2;
  for (let i = 0; i < n; i++) {
    const dx = X[i] - px, dz = Z[i] - pz; let d = dx * dx + dz * dz; if (d > (worn[i] ? off : on)) continue; if (worn[i]) d *= keep;       // (who wears one gives it up only to one a good deal nearer)
    let j = m < room ? m++ : room; if (j === room) { if (d >= dist[room - 1]) continue; j = room - 1; }
    while (j > 0 && dist[j - 1] > d) { dist[j] = dist[j - 1]; out[j] = out[j - 1]; j--; } dist[j] = d; out[j] = i;
  }
  let t = 0, k = 0; for (let j = 0; j < m; j++) if (t + T[out[j]] <= budget) { t += T[out[j]]; out[k++] = out[j]; }
  return k;
}

const once = {};      // kind -> its shape, for those that are all alike
export function shapeOf(kind) { return once[kind] || (once[kind] = (() => { const M = new Maker(2600, CLOSE.TRIS); SHAPES[kind](M, 0); return M; })()); }
const size = new Maker(CLOSE.VERTS, CLOSE.TRIS), sizes = new Map();
/** How many triangles a thing's fine shape takes */
export const trisOf = (kind, k) => { const key = kind + (kind === 'rack' ? Math.floor(k * 2.99) : kind === 'news' ? +(k < 0.4) : kind === 'planter' ? +(k < 0.6) : kind === 'bench' ? +(k < 0.5) : ''); if (!sizes.has(key)) { SHAPES[kind](size.start(), k); sizes.set(key, size.i / 3); } return sizes.get(key); };

const POOL = { hydrant: 3, bin: 3, lamp: 3 }, _m = new THREE.Matrix4();
/** Who near you wears a fine shape. watch(L, height): once a frame; a level's things say so themselves: mesh.userData.close, a kind (instances) or [{ t, k, x, z, yaw, up, from, to }] (dressview.js: the corners from..to of the mesh) */
export class Closeup {
  constructor() { this.maker = new Maker(CLOSE.VERTS, CLOSE.TRIS); this.out = new Int32Array(32); this.dist = new Float64Array(32); this.L = null; this.clear(null); }
  clear(L) { this.L = L; this.known = new Set(); this.things = []; this.X = new Float32Array(256); this.Z = new Float32Array(256); this.T = new Int32Array(256); this.worn = new Uint8Array(256); this.mesh = null; this.slots = []; this.pools = {}; this.at = [Infinity, Infinity]; this.busy = false; this.tris = 0; }
  add(o) { const i = this.things.length; if (i === this.X.length) for (const a of ['X', 'Z', 'T', 'worn']) { const b = new this[a].constructor(i * 2); b.set(this[a]); this[a] = b; } this.things.push(o); this.X[i] = o.x; this.Z[i] = o.z; this.T[i] = trisOf(o.t, o.k || 0); }
  // what the level has now (it is built over many frames): one more of its meshes. -> whether that was all
  learn(L, tell) {
    for (const o of L.children) {
      if (this.known.has(o)) continue; this.known.add(o); const c = o.userData.close; if (!c) continue;
      if (typeof c === 'string') {
        if (!this.pools[c]) { const S = shapeOf(c), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(S.pos.slice(0, S.v * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(S.nor.slice(0, S.v * 3), 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(S.idx.subarray(0, S.i)), 1)); const P = this.pools[c] = { I: new THREE.InstancedMesh(g, o.material, POOL[c]), by: new Array(POOL[c]).fill(null) }; for (let i = 0; i < POOL[c]; i++) P.I.setMatrixAt(i, _m.makeScale(0, 0, 0)); this.join(P.I, o, L, tell); }
        const A = o.instanceMatrix.array; for (let i = 0; i < o.count; i++) this.add({ t: c, k: 0, x: A[i * 16 + 12], z: A[i * 16 + 14], o, was: A.slice(i * 16, i * 16 + 16), pool: this.pools[c], slot: -1 });
      } else {
        if (!this.mesh) this.roomy(o, L, tell); for (const q of c) if (SHAPES[q.t] && q.to - q.from <= CLOSE.VERTS) this.add({ ...q, o, slot: -1 });
      }
      return false;
    }
    return true;
  }
  join(m, like, L, tell) { m.name = 'closeup'; m.frustumCulled = false; m.castShadow = like.castShadow; m.receiveShadow = true; m.matrixAutoUpdate = false; this.known.add(m); L.add(m); if (tell) tell(m); }
  // one mesh for all that stands on sidewalks: a part of its arrays for each
  roomy(o, L, tell) {
    const V = CLOSE.SLOTS * CLOSE.VERTS, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(V * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(V * 4), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(V * 3), 3)); g.setAttribute('aMatter', new THREE.BufferAttribute(new Uint8Array(V * 2), 2, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(CLOSE.SLOTS * CLOSE.TRIS * 3), 1));
    this.mesh = new THREE.Mesh(g, o.material); this.slots = Array.from({ length: CLOSE.SLOTS }, () => ({ by: null, was: new Float32Array(CLOSE.VERTS * 3) })); this.join(this.mesh, o, L, tell);
  }
  // an instance of o, and of the pieces cells.js may have cut it into, drawn (M) or folded to a point
  matrix(q, on) {
    for (const o of [q.o, ...q.o.children]) { if (!o.isInstancedMesh) continue; const A = o.instanceMatrix.array; for (let i = 0; i < o.count; i++) if (A[i * 16 + 12] === q.was[12] && A[i * 16 + 14] === q.was[14]) { for (let j = 0; j < 12; j++) A[i * 16 + j] = on ? q.was[j] : 0; o.instanceMatrix.addUpdateRange(i * 16, 16); o.instanceMatrix.needsUpdate = true; } }
  }
  wear(i, height) {
    const q = this.things[i];
    if (q.pool) { const s = q.pool.by.indexOf(null); if (s < 0) return false; q.pool.by[s] = q; q.slot = s; const I = q.pool.I; I.instanceMatrix.array.set(q.was, s * 16); I.instanceMatrix.needsUpdate = true; this.matrix(q, false); this.worn[i] = 1; this.tris += this.T[i]; return true; }
    const s = this.slots.findIndex((v) => !v.by); if (s < 0) return false; const S = this.slots[s], M = this.maker.start(), g = this.mesh.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, Q = g.attributes.aMatter, v0 = s * CLOSE.VERTS, i0 = s * CLOSE.TRIS * 3, c = Math.cos(q.yaw), sn = Math.sin(q.yaw), up = q.up || 0;
    SHAPES[q.t](M, q.k); if (M.short) return false;
    for (let v = 0; v < M.v; v++) {
      const j = v * 3, x = q.x + M.pos[j] * c + M.pos[j + 2] * sn, z = q.z - M.pos[j] * sn + M.pos[j + 2] * c, a = (v0 + v) * 3, b = (v0 + v) * 4; P.array[a] = x; P.array[a + 1] = height(x, z) + up + M.pos[j + 1]; P.array[a + 2] = z;
      N.array[b] = Math.round((M.nor[j] * c + M.nor[j + 2] * sn) * 127); N.array[b + 1] = Math.round(M.nor[j + 1] * 127); N.array[b + 2] = Math.round((-M.nor[j] * sn + M.nor[j + 2] * c) * 127); C.array[a] = M.col[j]; C.array[a + 1] = M.col[j + 1]; C.array[a + 2] = M.col[j + 2]; put(Q.array, v0 + v, inkMatter(M.col[j], M.col[j + 1], M.col[j + 2]) || 'paint');
    }
    for (let t = 0; t < CLOSE.TRIS * 3; t++) g.index.array[i0 + t] = t < M.i ? v0 + M.idx[t] : v0;
    P.addUpdateRange(v0 * 3, M.v * 3); N.addUpdateRange(v0 * 4, M.v * 4); C.addUpdateRange(v0 * 3, M.v * 3); Q.addUpdateRange(v0 * 2, M.v * 2); g.index.addUpdateRange(i0, CLOSE.TRIS * 3); P.needsUpdate = N.needsUpdate = C.needsUpdate = Q.needsUpdate = g.index.needsUpdate = true;
    // the plain one: all its corners in one place
    const O = q.o.geometry.attributes.position, A = O.array; S.was.set(A.subarray(q.from * 3, q.to * 3)); for (let v = q.from; v < q.to; v++) { A[v * 3] = S.was[0]; A[v * 3 + 1] = S.was[1]; A[v * 3 + 2] = S.was[2]; } O.addUpdateRange(q.from * 3, (q.to - q.from) * 3); O.needsUpdate = true;
    S.by = q; q.slot = s; this.worn[i] = 1; this.tris += this.T[i]; return true;
  }
  bare(i) {
    const q = this.things[i]; this.worn[i] = 0; this.tris -= this.T[i];
    if (q.pool) { const I = q.pool.I; I.instanceMatrix.array.fill(0, q.slot * 16, q.slot * 16 + 15); I.instanceMatrix.needsUpdate = true; q.pool.by[q.slot] = null; this.matrix(q, true); q.slot = -1; return; }
    const S = this.slots[q.slot], g = this.mesh.geometry, i0 = q.slot * CLOSE.TRIS * 3, O = q.o.geometry.attributes.position; g.index.array.fill(q.slot * CLOSE.VERTS, i0, i0 + CLOSE.TRIS * 3); g.index.addUpdateRange(i0, CLOSE.TRIS * 3); g.index.needsUpdate = true;
    O.array.set(S.was.subarray(0, (q.to - q.from) * 3), q.from * 3); O.addUpdateRange(q.from * 3, (q.to - q.from) * 3); O.needsUpdate = true; S.by = null; q.slot = -1;
  }
  /** Once a frame: p: where the eye is; height(x, z): the ground the things stand on; level: 'low' (none), 'medium', 'high'; tell(mesh): a mesh of mine has joined the level */
  watch(L, p, height, level = 'high', tell = null) {
    if (L !== this.L) this.clear(L); const budget = CLOSE.BUDGET[level] ?? CLOSE.BUDGET.high; if (!L || !budget) return;
    if (this.seen !== L.children.length) { if (this.learn(L, tell)) this.seen = L.children.length; this.busy = true; }
    if (!this.busy && Math.hypot(p.x - this.at[0], p.z - this.at[1]) < CLOSE.STEP) return;
    this.at[0] = p.x; this.at[1] = p.z; this.busy = false; const n = this.things.length, k = nearest(this.X, this.Z, this.T, this.worn, n, p.x, p.z, CLOSE.SLOTS, budget, this.out, this.dist);
    // one swap a frame: first off, then on
    for (let i = 0; i < n; i++) if (this.worn[i]) { let still = false; for (let j = 0; j < k; j++) if (this.out[j] === i) still = true; if (!still) { this.bare(i); this.busy = true; return; } }
    for (let j = 0; j < k; j++) if (!this.worn[this.out[j]] && this.wear(this.out[j], height)) { this.busy = true; return; }
  }
}
