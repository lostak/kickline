// What stands in Lantern Ward (lanternward.js): torii, the shrine at the head of the steps, stone lanterns, strings of paper
// lanterns over the street of shops and lamps of paper along the canal. Shapes only, worked out from a few measures and the
// same every time; wardview.js puts them up. Pure. tests/lanternward.accuracy.test.js.
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), C = new Map();
export const rgb = (hex) => { if (!C.has(hex)) { const n = parseInt(hex.slice(1), 16); C.set(hex, [n >> 16, (n >> 8) & 255, n & 255].map((v) => lin(v / 255))); } return C.get(hex); };
export const PAINT = { red: '#c03a22', black: '#1c1a1b', stone: '#a19d93', pale: '#c4bfb2', wood: '#6a4630', dark: '#3c2a20', white: '#ece6d8', roof: '#54685c', ridge: '#39473f', gold: '#c99a3c', straw: '#c9b27a', paper: '#fff1cf' };

/** Triangles being put together: y up, colors linear */
export class Shape {
  constructor() { this.P = []; this.N = []; this.C = []; this.I = []; }
  get tris() { return this.I.length / 3; }
  /** A flat face with its corners in order, seen from where they run counter-clockwise */
  face(pts, c) { const [a, b, d] = [pts[0], pts[1], pts[2]], u = b.map((v, i) => v - a[i]), w = d.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1, o = this.P.length / 3, q = typeof c === 'string' ? rgb(c) : c; for (const p of pts) { this.P.push(...p); this.N.push(n[0] / l, n[1] / l, n[2] / l); this.C.push(...q); } for (let i = 2; i < pts.length; i++) this.I.push(o, o + i - 1, o + i); return this; }
  box(x0, x1, y0, y1, z0, z1, c, { bottom = false, top = true } = {}) {
    this.face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], c).face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], c).face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], c).face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], c);
    if (top) this.face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], c); if (bottom) this.face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], c); return this;
  }
  /** Something turned on a lathe: rings [[r, y, color]] from the foot up, round or with `n` sides, leaning [x, z] over its height */
  lathe(rings, n = 12, x = 0, z = 0, { smooth = true, lean = [0, 0], turn = 0 } = {}) {
    const y0 = rings[0][1], tall = rings.at(-1)[1] - y0 || 1, at = ([r, y], k) => { const t = (k / n) * 6.283185 + turn, u = (y - y0) / tall; return [x + lean[0] * u + r * Math.cos(t), y, z + lean[1] * u - r * Math.sin(t)]; };
    for (let j = 1; j < rings.length; j++) for (let k = 0; k < n; k++) { const a = rings[j - 1], b = rings[j], from = this.N.length; this.face([at(a, k), at(a, k + 1), at(b, k + 1), at(b, k)], b[2]); if (smooth) { const dy = b[1] - a[1], dr = a[0] - b[0], l = Math.hypot(dy, dr) || 1; for (const [i, q] of [[0, k], [1, k + 1], [2, k + 1], [3, k]]) { const t = (q / n) * 6.283185 + turn; this.N[from + i * 3] = (Math.cos(t) * dy) / l; this.N[from + i * 3 + 1] = dr / l; this.N[from + i * 3 + 2] = (-Math.sin(t) * dy) / l; } } }
    return this;
  }
  /** A beam along x: stations [[x, y, half thickness in z, height]], y its middle */
  beam(st, c, z = 0) {
    const ring = ([x, y, hz, h]) => [[x, y - h / 2, z + hz], [x, y - h / 2, z - hz], [x, y + h / 2, z - hz], [x, y + h / 2, z + hz]];
    for (let i = 1; i < st.length; i++) { const a = ring(st[i - 1]), b = ring(st[i]); for (let k = 0; k < 4; k++) { const q = (k + 1) % 4; this.face([a[k], a[q], b[q], b[k]], c); } }
    const a = ring(st[0]), b = ring(st.at(-1)); return this.face([a[3], a[2], a[1], a[0]], c).face(b, c);
  }
}
const arc = (half, y, rise, hz, h, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const u = (i / n) * 2 - 1; return [u * half, y + rise * Math.abs(u) ** 2.4, hz, h]; });

/** A torii `w` m between its legs (from middle to middle), across x, its foot at 0. It is as high as it is wide, or a little less */
export const toriiSize = (w) => ({ h: 0.86 * w, r: 0.036 * w, lean: 0.035 * w });
export function torii(w) {
  const S = new Shape(), { h, r, lean } = toriiSize(w), P = PAINT; for (const s of [-1, 1]) S.lathe([[r * 1.55, 0, P.black], [r * 1.55, 0.09 * h, P.black], [r * 1.06, 0.1 * h, P.black], [r, 0.1 * h, P.red], [r * 0.9, h * 0.93, P.red]], 14, (s * w) / 2, 0, { lean: [-s * lean, 0] });
  S.beam([[-w * 0.62, h * 0.73, r * 0.55, r * 1.9], [w * 0.62, h * 0.73, r * 0.55, r * 1.9]], P.red);                    // nuki
  for (const s of [-1, 1]) for (const d of [-1, 1]) S.box(s * (w / 2 - lean * 0.73) + d * r * 1.35 - r * 0.3, s * (w / 2 - lean * 0.73) + d * r * 1.35 + r * 0.3, h * 0.73 + r * 0.95, h * 0.73 + r * 1.5, -r * 0.45, r * 0.45, P.black);
  S.box(-r * 1.25, r * 1.25, h * 0.765, h * 0.925, -r * 0.5, r * 0.5, P.black); for (const d of [-1, 1]) S.box(-r * 0.95, r * 0.95, h * 0.785, h * 0.905, d > 0 ? r * 0.5 : -r * 0.56, d > 0 ? r * 0.56 : -r * 0.5, P.gold);      // the plaque
  S.beam(arc(w * 0.66, h * 0.945, h * 0.035, r * 1.15, r * 1.7), P.red).beam(arc(w * 0.71, h * 0.985, h * 0.042, r * 1.5, r * 1.15), P.black); return S;
}

/** The hall of the shrine: open to +z, its floor `base` m up. w, d: of the stone it stands on */
export const HALL = { w: 13, d: 9.6, base: 0.9, eave: 4.7, ridge: 8.6, out: 1.5, steps: 3.6 };
export function hall() {
  const S = new Shape(), lit = new Shape(), H = HALL, P = PAINT, W = H.w / 2, D = H.d / 2, b = H.base; S.box(-W, W, -0.6, b, -D, D, P.stone);
  for (let i = 0; i < 3; i++) S.box(-H.steps / 2, H.steps / 2, -0.6, b - (i + 1) * b / 4, D + i * 0.36, D + (i + 1) * 0.36, P.pale);
  const px = [-5.2, -2.1, 2.1, 5.2], f = D - 1.1, k = -D + 1.1, m = 0.4; for (const x of px) for (const z of [f, m, k]) S.lathe([[0.19, b, P.red], [0.17, H.eave, P.red]], 10, x, z);
  // walls behind the porch: white panels in dark wood, and the middle open, with a light inside
  const wall = (x0, x1, z) => { S.box(x0, x1, b, b + 1, z - 0.07, z + 0.07, P.dark); S.box(x0, x1, b + 1, H.eave - 0.3, z - 0.05, z + 0.05, P.white); for (let x = x0 + 0.5; x < x1 - 0.2; x += 0.5) S.box(x - 0.035, x + 0.035, b + 1, H.eave - 0.3, z + 0.05, z + 0.09, P.wood); };
  wall(-5.2, -2.1, m); wall(2.1, 5.2, m); S.box(-5.25, -5.15, b, H.eave, k, m, P.white); S.box(5.15, 5.25, b, H.eave, k, m, P.white); S.box(-5.2, 5.2, b, H.eave, k - 0.06, k + 0.06, P.white); S.box(-5.2, 5.2, b, b + 0.04, k, f, P.wood);
  lit.face([[-2, b + 0.1, k + 0.4], [2, b + 0.1, k + 0.4], [2, H.eave - 0.4, k + 0.4], [-2, H.eave - 0.4, k + 0.4]], [0.8, 0.36, 0.11]); S.box(-0.9, 0.9, b, b + 1.15, k + 0.6, k + 1.3, P.gold);
  for (const z of [f, m]) S.beam([[-6, H.eave - 0.35, 0.11, 0.3], [6, H.eave - 0.35, 0.11, 0.3]], P.red, z); for (const x of [-4, 4]) lit.lathe([[0.1, b + 1.9, P.black], [0.3, b + 2.05, '#ffd9a0'], [0.3, b + 2.7, '#ffd9a0'], [0.1, b + 2.85, P.black]], 10, x, f + 0.1);
  // the rope over the way in, with its paper streamers, and the box for coins
  S.beam(Array.from({ length: 13 }, (_, i) => { const u = i / 6 - 1; return [u * 2.1, H.eave - 0.62 - 0.34 * (1 - u * u), 0.1 + 0.09 * (1 - u * u), 0.2 + 0.18 * (1 - u * u)]; }), P.straw, f + 0.16);
  for (const u of [-0.72, -0.26, 0.26, 0.72]) { const x = u * 2.1, y = H.eave - 0.85 - 0.3 * (1 - u * u); for (let i = 0; i < 3; i++) S.box(x - 0.09 + 0.07 * (i % 2), x + 0.07 + 0.07 * (i % 2), y - 0.22 * (i + 1), y - 0.22 * i, f + 0.2, f + 0.215, P.white); } S.box(-0.8, 0.8, b, b + 0.72, f - 0.75, f - 0.1, P.wood);
  // the roof: steeper the higher it gets, its corners turned up
  const X = W + H.out, Z = D + H.out, rx = 3.7, n = 7, side = 9, at = (t, u, s) => { const hx = X + (rx - X) * t, hz = Z + (0.16 - Z) * t, far = Math.abs(u) ** 4 * (1 - t) ** 3, y = H.eave + (H.ridge - H.eave) * (0.5 * t + 0.5 * t ** 2.1) + 0.62 * far - 0.08; return s === 0 ? [u * hx, y, hz] : s === 1 ? [hx, y, -u * hz] : s === 2 ? [-u * hx, y, -hz] : [-hx, y, u * hz]; };
  for (let s = 0; s < 4; s++) for (let j = 0; j < n; j++) for (let i = 0; i < side; i++) { const u0 = (i / side) * 2 - 1, u1 = ((i + 1) / side) * 2 - 1, t0 = j / n, t1 = (j + 1) / n; S.face([at(t0, u0, s), at(t0, u1, s), at(t1, u1, s), at(t1, u0, s)], i % 2 ? P.roof : '#4c5f54'); }
  for (let s = 0; s < 4; s++) for (let i = 0; i < side; i++) { const u0 = (i / side) * 2 - 1, u1 = ((i + 1) / side) * 2 - 1, a = at(0, u0, s), q = at(0, u1, s), dn = (p) => [p[0], p[1] - 0.24, p[2]], inn = (p) => [p[0] * 0.72, H.eave - 0.12, p[2] * 0.72]; S.face([dn(a), dn(q), q, a], P.ridge).face([inn(a), inn(q), dn(q), dn(a)], P.dark); }
  S.beam([[-rx - 0.3, H.ridge + 0.1, 0.3, 0.5], [0, H.ridge, 0.3, 0.46], [rx + 0.3, H.ridge + 0.1, 0.3, 0.5]], P.ridge); for (const x of [-2, 0, 2]) S.lathe([[0, H.ridge + 0.42, P.ridge], [0.01, H.ridge + 0.42, P.ridge]], 3, x, 0).box(x - 0.16, x + 0.16, H.ridge + 0.22, H.ridge + 0.5, -0.75, 0.75, P.ridge);
  for (const x of [-rx - 0.1, rx + 0.1]) for (const s of [-1, 1]) { const q = (y, z) => [[x - 0.07, y, z], [x + 0.07, y, z]]; const a = q(H.ridge + 0.1, -s * 0.2), c = q(H.ridge + 1.7, s * 0.95), w = 0.13; S.face([a[0], [a[0][0], a[0][1], a[0][2] + w], [c[0][0], c[0][1], c[0][2] + w], c[0]], P.ridge).face([a[1], c[1], [c[1][0], c[1][1], c[1][2] + w], [a[1][0], a[1][1], a[1][2] + w]], P.ridge).face([a[0], c[0], c[1], a[1]], P.ridge).face([[a[0][0], a[0][1], a[0][2] + w], [a[1][0], a[1][1], a[1][2] + w], [c[1][0], c[1][1], c[1][2] + w], [c[0][0], c[0][1], c[0][2] + w]], P.ridge); }
  return { solid: S, lit };
}

/** A lantern of stone, 1.9 m tall: what is solid, and the four windows that are lit */
export const TORO = { h: 1.9, light: 1.3 };
export function toro() {
  const S = new Shape(), lit = new Shape(), s = PAINT.stone, p = PAINT.pale; S.lathe([[0.42, -0.3, s], [0.42, 0.12, s], [0.3, 0.24, s], [0.13, 0.3, s], [0.115, 0.95, s], [0.3, 1.06, s], [0.3, 1.14, p], [0, 1.14, p]], 6, 0, 0, { smooth: false }).lathe([[0.2, 1.14, s], [0.2, 1.46, s]], 4, 0, 0, { smooth: false, turn: 0.785 }).lathe([[0, 1.45, s], [0.46, 1.46, s], [0.44, 1.53, p], [0.14, 1.72, s], [0.07, 1.76, s], [0.1, 1.83, s], [0, 1.94, s]], 6, 0, 0, { smooth: false });
  const d = 0.1425; for (const [x, z] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const e = d + 0.006, w = 0.095, q = (u, y) => [x * e + z * u, y, z * e - x * u]; lit.face([q(-w, 1.2), q(w, 1.2), q(w, 1.41), q(-w, 1.41)], [1, 0.48, 0.15]); } return { solid: S, lit };
}
/** A lamp of paper on a post by the canal, 1.5 m */
export const BONBORI = { h: 1.5, light: 1.25 };
export function bonbori() {
  const S = new Shape(), lit = new Shape(), d = PAINT.dark; S.lathe([[0.16, -0.2, d], [0.16, 0.06, d], [0.045, 0.1, d], [0.035, 1, d], [0.15, 1.03, d], [0, 1.04, d]], 6, 0, 0, { smooth: false }).lathe([[0, 1.45, d], [0.3, 1.45, d], [0.05, 1.56, d], [0, 1.6, d]], 6, 0, 0, { smooth: false });
  lit.lathe([[0.15, 1.04, [0.8, 0.3, 0.08]], [0.235, 1.45, [1, 0.5, 0.18]]], 6, 0, 0, { smooth: false }); for (let k = 0; k < 6; k++) { const t = (k / 6) * 6.283185, c = Math.cos(t), z = -Math.sin(t); S.face([[c * 0.16, 1.03, z * 0.16], [c * 0.16 - z * 0.02, 1.03, z * 0.16 + c * 0.02], [c * 0.245 - z * 0.02, 1.46, z * 0.245 + c * 0.02], [c * 0.245, 1.46, z * 0.245]], d); } return { solid: S, lit };
}
/** A paper lantern that hangs: 0.62 m high from its ring at 0 downwards. White in the middle, for a color of its own (paper), and its caps */
export const CHOCHIN = { h: 0.66, r: 0.25 };
export function chochin(n = 10) {
  const S = new Shape(), lit = new Shape(), { h, r } = CHOCHIN, k = PAINT.black; S.lathe([[0.13, -h, k], [0.13, -h + 0.05, k]], n).lathe([[0.13, -0.07, k], [0.13, -0.02, k], [0, -0.02, k]], n); const R = []; for (let i = 0; i <= 8; i++) { const u = i / 8, y = -h + 0.05 + u * (h - 0.12), q = Math.sin(0.55 + u * 2.04); R.push([r * q, y, [0.62 + 0.38 * Math.sin(u * 3.14), 0.62 + 0.38 * Math.sin(u * 3.14), 0.62 + 0.38 * Math.sin(u * 3.14)]]); } lit.lathe(R, n); return { solid: S, lit };
}
export const PAPERS = [[1, 0.09, 0.03], [1, 0.5, 0.17], [1, 0.12, 0.04], [1, 0.6, 0.26]];
/** A line of `n` lanterns between two walls, hanging through: { line: [[x, y, z]], hang: [{ x, y, z, c }] } */
export function stringOf(a, b, { n = 5, sag = 0.55, first = 0 } = {}) {
  const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t]; return { line: Array.from({ length: 11 }, (_, i) => at(i / 10)), hang: Array.from({ length: n }, (_, i) => { const [x, y, z] = at((i + 0.5) / n); return { x, y, z, c: PAPERS[(first + i) % PAPERS.length] }; }) };
}
