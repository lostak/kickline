// What the rider is made of: a head with a face, ears and hair, five hats, a hoodie with its hood down, a pocket and
// drawstrings, hands with fingers, trousers that bunch over the shoes, and skate shoes with soles and laces. Shapes
// only: render.js hangs them on the bones and poses them, fuse.js draws them (one draw a material, so a new part
// costs vertices and never a draw). Skin, hair and everything plain black or off-white is one material: a picture of
// four colours (Tones), and each shape's uv says which of them it is. All of it is in metres, facing +x, and made once for every rider.
import * as THREE from '../vendor/three.module.min.js';

const lerp = (a, b, t) => a + (b - a) * t;
// a value from a table of [key, ...values], straight lines between the rows
export function along(table, k, col = 1) {
  if (k <= table[0][0]) return table[0][col] ?? 0;
  for (let i = 1; i < table.length; i++) if (k <= table[i][0]) { const a = table[i - 1], b = table[i]; return lerp(a[col] ?? 0, b[col] ?? 0, (k - a[0]) / (b[0] - a[0])); }
  return table[table.length - 1][col] ?? 0;
}

// a skin over rows of points: rows go up, points go round from +x to +z. `open`: a sheet, not a tube.
// first, last: a point that closes the end
export function skin(rows, { open = false, first = null, last = null } = {}) {
  const pos = rows.flat(2), n = rows[0].length, idx = [], w = open ? n - 1 : n;
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < w; j++) {
    const a = i * n + j, c = i * n + (j + 1) % n; idx.push(a, a + n, c, c, a + n, c + n);
  }
  if (first) { const k = pos.length / 3; pos.push(...first); for (let j = 0; j < w; j++) idx.push(k, j, (j + 1) % n); }
  if (last) { const k = pos.length / 3, r = (rows.length - 1) * n; pos.push(...last); for (let j = 0; j < w; j++) idx.push(k, r + (j + 1) % n, r + j); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// rows of numbers with n - 1 more between each two, on a curve through all of them that never swings past its neighbours (Fritsch and Carlson 1980), by the first number
export function fuller(rows, n = 2) {
  const w = Math.max(...rows.map((r) => r.length)), R = rows.map((r) => Array.from({ length: w }, (_, c) => r[c] ?? 0)), h = R.slice(1).map((r, i) => r[0] - R[i][0]);
  const m = Array.from({ length: w }, (_, c) => { const d = h.map((k, i) => (R[i + 1][c] - R[i][c]) / k); return R.map((_, i) => { if (i === 0) return d[0]; if (i === R.length - 1) return d[i - 1]; const a = d[i - 1], b = d[i]; if (a * b <= 0) return 0; const p = 2 * h[i] + h[i - 1], q = h[i] + 2 * h[i - 1]; return (p + q) / (p / a + q / b); }); });
  const out = []; for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < n; j++) { const t = j / n, a = 1 + t * t * (2 * t - 3), b = t * (1 - t) ** 2, c = 1 - a, d = t * t * (t - 1); out.push(R[i].map((v, k) => (k ? a * v + b * h[i] * m[k][i] + c * R[i + 1][k] + d * h[i] * m[k][i + 1] : v + h[i] * t))); }
  out.push(R[R.length - 1]); return out;
}
// how cloth bunches: `deep` metres at y, fading over `far`, `tall` a crease; it winds a little round the limb. flat: none at a joint, where two halves meet as one ball
const flat = (y, joint) => Math.min(1, (Math.abs(y - joint) / 0.03) ** 2);
const crease = (y, at, far, deep, tall, a, turn = 2) => deep * Math.exp(-(((y - at) / far) ** 2)) * Math.sin((y - at) / tall * Math.PI * 2 + Math.sin(a) * turn + 0.8 * Math.sin(a * 2 + 1));
// a tube of ellipses standing on y: rows [y, half width x, half width z, centre x, centre z], both ends closed. fold(y, a): what its cloth stands out there
export function loft(rows, seg, { low = null, high = null, fold = null } = {}) {
  const ring = ([y, rx, rz, cx = 0, cz = 0]) => Array.from({ length: seg }, (_, j) => { const a = (j / seg) * Math.PI * 2, f = fold ? fold(y, a) : 0; return [cx + (rx + f) * Math.cos(a), y, cz + (rz + f) * Math.sin(a)]; });
  const a = rows[0], b = rows[rows.length - 1];
  return skin(rows.map(ring), { first: [a[3] || 0, low ?? a[0], a[4] || 0], last: [b[3] || 0, high ?? b[0], b[4] || 0] });
}
// ---- the plain colours of a rider: one material, one draw ----
export const TONE = { skin: 0, ink: 1, pale: 2, hair: 3 };
export function tint(geo, tone) {
  const n = geo.attributes.position.count, u = (TONE[tone] + 0.5) / 4, uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = u; uv[i * 2 + 1] = 0.5; }
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return geo;
}
export class Tones {
  constructor(skin) {
    this.px = new Uint8Array(16).fill(255); this.tex = new THREE.DataTexture(this.px, 4, 1); this.tex.colorSpace = THREE.SRGBColorSpace; this.c = new THREE.Color();
    this.set({ skin, ink: 0x15151a, pale: 0xd9d2c3, hair: 0x15151a });
  }
  set(o) { for (const k in o) if (o[k] != null) { const h = this.c.set(o[k]).getHex(), i = TONE[k] * 4; this.px[i] = h >> 16; this.px[i + 1] = (h >> 8) & 255; this.px[i + 2] = h & 255; } this.tex.needsUpdate = true; }
  get(k) { const i = TONE[k] * 4; return (this.px[i] << 16) | (this.px[i + 1] << 8) | this.px[i + 2]; }
}
// several shapes as one (one part to pose, one matrix to check)
export function join(list) {
  const pos = [], nor = [], idx = [];
  for (const g of list) { const at = pos.length / 3; for (const v of g.attributes.position.array) pos.push(v); for (const v of g.attributes.normal.array) nor.push(v); const n = g.attributes.position.count; if (g.index) for (const i of g.index.array) idx.push(at + i); else for (let i = 0; i < n; i++) idx.push(at + i); }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setIndex(idx);
  return o;
}
export const ball = (x, y, z, sx, sy, sz, a = 7, b = 4) => new THREE.SphereGeometry(1, a, b).scale(sx, sy, sz).translate(x, y, z);

// ---- the head (its own space: the middle of the skull is 0) ----
// how wide the skull is at each height: [y, half depth, half width, how far forward]
export const SKULL = [[-0.127, 0.034, 0.036, 0.048], [-0.115, 0.06, 0.056, 0.038], [-0.088, 0.084, 0.075, 0.022], [-0.05, 0.1, 0.088, 0.009], [0, 0.111, 0.098, 0], [0.04, 0.115, 0.102, -0.002],
  [0.08, 0.104, 0.094, -0.005], [0.108, 0.078, 0.071, -0.008], [0.126, 0.042, 0.038, -0.01]];
const onSkull = (y, a, out = 0) => [along(SKULL, y, 3) + (along(SKULL, y, 1) + out) * Math.cos(a), y, (along(SKULL, y, 2) + out) * Math.sin(a)];
export const EYE = { x: 0.1, y: 0.004, z: 0.042 };
// where the hair stops, by how far round from the nose (radians): brow, temple, over the ear, nape
export const HAIRLINE = [[0, 0.074], [0.75, 0.07], [1.0, 0.03], [1.2, -0.012], [1.42, 0.012], [1.85, 0.0], [2.1, -0.06], [Math.PI, -0.078]];
// How each style stands off the head: `out` metres, `puff` how much of the way up it takes to get there, `bumps` for
// curls, `long` how far it hangs behind the ears, `back` what is tied at the back: [x, y, half width, half height] along it
export const HAIR = {
  short: { out: 0.0085 }, buzz: { out: 0.005 },
  curly: { out: 0.03, puff: 0.3, bumps: 0.007 }, afro: { out: 0.068, puff: 0.5 },
  long: { out: 0.0085, long: 0.12 },
  tail: { out: 0.007, back: [[-0.1, 0.012, 0.012, 0.01], [-0.128, 0.012, 0.018, 0.016], [-0.158, -0.012, 0.025, 0.02], [-0.176, -0.06, 0.028, 0.02], [-0.18, -0.12, 0.024, 0.018], [-0.176, -0.17, 0.014, 0.011]] },
  bun: { out: 0.007, back: [[-0.1, -0.012, 0.012, 0.012], [-0.112, -0.012, 0.034, 0.034], [-0.13, -0.012, 0.043, 0.043], [-0.15, -0.012, 0.041, 0.041], [-0.166, -0.012, 0.028, 0.028], [-0.172, -0.012, 0.012, 0.012]] },
};
// how low a hat comes: hair above that lies flat
const COVER = { beanie: 0.0, cap: 0.01, crown: 0.02, helmet: -0.035 };
const NOBACK = Array.from({ length: 6 }, (_, i) => [-0.02 - i * 0.002, 0, 0.004, 0.004]);        // tucked away in the skull
// Every style has the same points in the same order, so one rider's hair can change shape where it stands (fuse.js)
export function hairGeo(style = 'short', hat = null, seg = 20) {
  const S = HAIR[style] || HAIR.short, long = S.long || 0, rows = [0, 0.02, 0.3, 0.6, 0.79, 0.9, 0.975], top = 0.128;
  const at = (j, t, i) => {
    const a = (j / seg) * Math.PI * 2, r = a > Math.PI ? 2 * Math.PI - a : a, low = along(HAIRLINE, r) - long * Math.max(0, Math.min(1, (r - 1.05) / 0.5));
    const y = lerp(low, top, t); let out = S.out;
    if (S.puff) { const u = Math.min(1, 0.12 + t / S.puff); out = out * Math.sqrt(1 - (1 - u) ** 2) + (hat ? 0 : S.bumps || 0) * Math.sin(j * 2.5 + i * 2) * Math.min(1, t * 6); }
    if (hat) out = Math.min(out, 0.0085 + Math.max(0, COVER[hat] - y) * 0.9);
    if (i === 0) out = -0.006; else if (i === 1 && !long) out = Math.min(out, 0.005 + (S.puff ? out * 0.6 : 0));
    if (y < -0.04) { const q = onSkull(-0.04, a, out + (long ? 0.01 : 0)); return [q[0] - (long ? 0.02 : 0.1 * (-0.04 - y)), y, q[2] * (long ? 1.02 : 0.94)]; }
    const q = onSkull(y, a, out); if (S.puff && !hat) q[1] += out * t ** 1.5 * 0.78; return q;
  };
  const crown = Math.min(hat ? 0.0085 : 1, S.out), shell = skin(rows.map((t, i) => Array.from({ length: seg }, (_, j) => at(j, t, i))), { last: [-0.01, 0.134 + crown * (S.puff && !hat ? 0.95 : 0.35), 0] });
  const B = S.back || NOBACK, ring = ([x, y, w, h], i) => { const p = B[Math.max(0, i - 1)], q = B[Math.min(B.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / l, ny = (q[0] - p[0]) / l; return Array.from({ length: 7 }, (_, j) => { const a = -(j / 7) * Math.PI * 2; return [x + h * Math.sin(a) * nx, y + h * Math.sin(a) * ny, w * Math.cos(a)]; }); };
  return join([shell, skin(B.map(ring), { first: [B[0][0], B[0][1], 0], last: [B[5][0], B[5][1], 0] })]);
}
export const nose = () => skin([[[0.105, -0.034, -0.017], [0.13, -0.03, 0], [0.105, -0.034, 0.017]], [[0.103, -0.018, -0.013], [0.129, -0.02, 0], [0.103, -0.018, 0.013]], [[0.106, 0.018, -0.007], [0.115, 0.018, 0], [0.106, 0.018, 0.007]]], { open: true });
const under = () => skin([[[0.105, -0.034, 0.017], [0.13, -0.03, 0], [0.105, -0.034, -0.017]], [[0.1, -0.036, 0.017], [0.1, -0.036, 0], [0.1, -0.036, -0.017]]], { open: true });
// a beard along the jaw from ear to ear, under the mouth
function beardGeo() {
  const n = 15, top = (r) => lerp(-0.082, -0.012, Math.max(0, Math.min(1, (r - 0.42) / 0.5)));
  return skin([0, 0.25, 0.55, 0.95, 1].map((t, i) => Array.from({ length: n }, (_, j) => { const a = ((j / (n - 1)) * 2 - 1) * 1.5, y = lerp(-0.128, top(Math.abs(a)), t); return onSkull(y, a, i === 4 || j === 0 || j === n - 1 ? -0.003 : 0.0075); })), { open: true });
}
// a mouth: a thin line with its corners up
export const smile = () => skin([-1, 1].map((d) => Array.from({ length: 5 }, (_, j) => { const u = (j / 4) * 2 - 1, y = -0.067 + 0.006 * u * u + d * 0.0024 * (1 - 0.7 * u * u), z = u * 0.027; const q = Math.asin(z / along(SKULL, y, 2)); return onSkull(y, q, 0.0022); })), { open: true });
const dome = (r, seg = 22) => loft(fuller(r), seg);
const HATS = {
  beanie: () => dome([[0.026, 0.112, 0.1], [0.028, 0.125, 0.113], [0.05, 0.13, 0.118], [0.074, 0.126, 0.114, -0.002], [0.079, 0.119, 0.107, -0.003], [0.11, 0.108, 0.098, -0.01], [0.138, 0.08, 0.072, -0.018], [0.154, 0.042, 0.038, -0.024]]).rotateZ(0.13),
  cap: () => join([dome([[0.034, 0.112, 0.1], [0.036, 0.124, 0.112], [0.075, 0.122, 0.11, -0.002], [0.11, 0.105, 0.095, -0.006], [0.138, 0.066, 0.06, -0.008], [0.149, 0.02, 0.02, -0.008]]).rotateZ(0.08), ball(-0.02, 0.15, 0, 0.012, 0.007, 0.012, 6, 4), brim(1), brim(-1)]),
  helmet: () => join([dome([[-0.02, 0.112, 0.1, -0.014], [-0.018, 0.136, 0.124, -0.012], [0.01, 0.142, 0.13, -0.007], [0.05, 0.143, 0.132, -0.004], [0.09, 0.128, 0.12, -0.006], [0.128, 0.094, 0.088, -0.008], [0.148, 0.05, 0.047, -0.01]]).rotateZ(0.2).translate(0.004, 0.022, 0)]),
  crown: () => { const n = 16, r = (y, k, o) => Array.from({ length: n }, (_, j) => { const a = (j / n) * Math.PI * 2; return [-0.004 + (0.124 + o) * Math.cos(a), y + (j % 2 ? k : 0), (0.113 + o) * Math.sin(a)]; }); return join([skin([r(0.06, 0, 0), r(0.1, 0.062, 0.006)]), skin([r(0.1, 0.062, 0.003), r(0.06, 0, -0.004)])]).rotateZ(0.08); },
  halo: () => new THREE.TorusGeometry(0.115, 0.011, 6, 24).rotateX(Math.PI / 2).translate(0, 0.215, 0),
};
// a cap's brim: a sheet that bends down at the sides, seen from both sides
function brim(side) {
  const row = (t) => Array.from({ length: 9 }, (_, j) => { const u = (j / 8) * 2 - 1, a = u * 1.05 * side, r = 0.108 + 0.096 * t * Math.sqrt(1 - u * u); return [r * Math.cos(a) + 0.012 * t, 0.049 - 0.012 * t - 0.016 * u * u * (0.4 + t) + (side > 0 ? 0 : -0.005 * Math.sqrt(1 - u * u)), (0.105 + 0.02 * t) * Math.sin(a)]; });
  return skin([row(1), row(0)], { open: true });
}
export const hatKind = (h) => (!h || !h.color ? null : { 'hat-cap': 'cap', 'hat-helmet': 'helmet', 'hat-crown': 'crown', 'hat-halo': 'halo' }[h.id] || 'beanie');

// ---- the hoodie (the torso's space: 0 at the hips) ----
export const TORSO = [[0.008, 0.132, 0.168], [0.012, 0.142, 0.178], [0.055, 0.143, 0.18], [0.062, 0.152, 0.192], [0.1, 0.16, 0.2], [0.2, 0.152, 0.194], [0.32, 0.15, 0.2], [0.42, 0.146, 0.212, 0.002], [0.49, 0.132, 0.214, 0.002],
  [0.53, 0.112, 0.2], [0.558, 0.09, 0.16, -0.002], [0.58, 0.072, 0.1, -0.004], [0.592, 0.06, 0.068, -0.004]];
const onTorso = (y, a, out = 0) => [along(TORSO, y, 3) + (along(TORSO, y, 1) + out) * Math.cos(a), y, (along(TORSO, y, 2) + out) * Math.sin(a)];
function hoodGeo() {
  const n = 17, seg = 10, rows = [];
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * 2 - 1, a = Math.PI + t * 2.35, k = Math.cos(t * Math.PI / 2) ** 0.7, r = 0.014 + 0.036 * k;   // k: 1 behind the neck, 0 at the throat
    const R = 0.08 + 0.022 * k, cy = 0.584 - 0.014 * k, tall = 1 + 0.45 * k, dx = Math.cos(a), dz = Math.sin(a);
    rows.push(Array.from({ length: seg }, (_, j) => { const b = (j / seg) * Math.PI * 2, o = R + r * Math.cos(b); return [-0.012 + o * dx, cy + r * tall * Math.sin(b) - 0.03 * k * Math.max(0, Math.cos(b)), o * dz * 0.98]; }));
  }
  const mid = (r) => [0, 1, 2].map((c) => r.reduce((s, p) => s + p[c], 0) / seg);
  return skin(rows, { first: mid(rows[0]), last: mid(rows[n - 1]) });
}
// the pocket on the front, and what it stands out by
const pocket = () => skin([[0.075, 0.62, 0], [0.085, 0.62, 0.012], [0.17, 0.6, 0.014], [0.235, 0.4, 0.013], [0.245, 0.39, 0]].map(([y, w, o]) => Array.from({ length: 7 }, (_, j) => { const u = (j / 6) * 2 - 1; return onTorso(y, u * w, Math.abs(u) === 1 ? -0.002 : o); })), { open: true });
const string = (s) => { const at = (y, a) => onTorso(y, a * s, 0.006), P = [at(0.43, 0.24), at(0.5, 0.26), at(0.555, 0.36)]; return skin(P.map(([x, y, z], i) => Array.from({ length: 5 }, (_, j) => { const a = (j / 5) * Math.PI * 2, r = i ? 0.004 : 0.0065; return [x + r * Math.cos(a), y, z + r * Math.sin(a)]; })), { first: P[0], last: P[2] }); };

// ---- arms and hands (hanging down -y from the shoulder and from the elbow) ----
const upperArm = () => loft(fuller([[-0.335, 0.036, 0.036], [-0.32, 0.05, 0.05], [-0.295, 0.0565, 0.0565], [-0.24, 0.056, 0.056], [-0.13, 0.062, 0.06], [-0.05, 0.067, 0.063], [-0.012, 0.064, 0.058], [0.016, 0.053, 0.046], [0.03, 0.034, 0.03]], 3), 12, { low: -0.342, high: 0.036, fold: (y, a) => flat(y, -0.3) * crease(y, -0.26, 0.06, 0.003, 0.045, a) + crease(y, -0.02, 0.05, 0.0018, 0.05, a) });
const foreArm = () => loft(fuller([[-0.276, 0.04, 0.037], [-0.274, 0.044, 0.04], [-0.238, 0.043, 0.04], [-0.232, 0.054, 0.05], [-0.205, 0.056, 0.053], [-0.12, 0.05, 0.048], [-0.04, 0.055, 0.054], [0.01, 0.0555, 0.0555], [0.036, 0.042, 0.042]], 3), 12, { high: 0.05, fold: (y, a) => (y < -0.228 ? 0 : crease(y, -0.19, 0.035, 0.003, 0.034, a) + flat(y, 0) * crease(y, -0.04, 0.05, 0.0028, 0.042, a)) });
// a hand, thumb forward: a palm, four fingers a little curled, each its own length
function handGeo(side) {
  const g = [loft([[-0.03, 0.036, 0.012], [-0.012, 0.041, 0.016], [0.012, 0.038, 0.018], [0.045, 0.025, 0.02]], 8)];
  const finger = (x, y, len, lean, r) => { const at = (t) => [x + lean * t * len, y - len * t, -side * 0.02 * t * t]; return skin([1, 0.55, 0].map((t) => { const p = at(t), q = r * (1 - 0.25 * t); return Array.from({ length: 5 }, (_, j) => { const a = (j / 5) * Math.PI * 2; return [p[0] + q * Math.cos(a), p[1], p[2] + q * Math.sin(a)]; }); }), { first: [at(1)[0], at(1)[1] - r * 0.6, at(1)[2]], last: at(0) }); };
  [[-0.029, 0.04, -0.12], [-0.01, 0.05, -0.04], [0.01, 0.052, 0.03], [0.029, 0.044, 0.1]].forEach(([x, len, lean]) => g.push(finger(x, -0.024, len, lean, 0.0105)));
  g.push(finger(0.032, 0.018, 0.052, 0.55, 0.0125));
  return join(g);
}

// ---- trousers and shoes ----
const seat = () => loft(fuller([[-0.1, 0.06, 0.11], [-0.07, 0.1, 0.16], [-0.01, 0.124, 0.184], [0.05, 0.13, 0.17], [0.09, 0.11, 0.14]], 2), 20, { low: -0.108 });
const thigh = () => loft(fuller([[-0.445, 0.04, 0.04], [-0.425, 0.061, 0.061], [-0.39, 0.0715, 0.0715], [-0.34, 0.072, 0.072], [-0.2, 0.082, 0.08], [-0.06, 0.091, 0.087], [0.0, 0.088, 0.085], [0.05, 0.06, 0.06]], 3), 14, { low: -0.455, fold: (y, a) => flat(y, -0.4) * crease(y, -0.35, 0.07, 0.003, 0.05, a) + crease(y, -0.03, 0.07, 0.0035, 0.06, a, 3) });
const shin = () => loft(fuller([[-0.374, 0.066, 0.066], [-0.37, 0.077, 0.077], [-0.348, 0.08, 0.08], [-0.33, 0.071, 0.071], [-0.306, 0.076, 0.076], [-0.285, 0.067, 0.067], [-0.17, 0.068, 0.068], [-0.06, 0.071, 0.071], [0.01, 0.0705, 0.0705], [0.045, 0.05, 0.05]], 3), 14, { high: 0.06, fold: (y, a) => (y < -0.365 ? 0 : crease(y, -0.3, 0.06, 0.0034, 0.04, a, 1.2) + flat(y, 0) * crease(y, -0.05, 0.06, 0.003, 0.05, a)) });
// a shoe along z, heel to toe: [z, half width, height of the top]
export const SHOE = [[-0.102, 0.024, 0.07], [-0.09, 0.037, 0.084], [-0.055, 0.044, 0.088], [-0.005, 0.045, 0.086], [0.03, 0.047, 0.076], [0.07, 0.051, 0.06], [0.11, 0.051, 0.05], [0.14, 0.042, 0.043], [0.157, 0.026, 0.036]];
export const shoe = (n = 10, rows = SHOE) => skin(rows.map(([z, w, h]) => Array.from({ length: n }, (_, j) => { const a = Math.PI / 2 - (j / n) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), sq = (v) => Math.sign(v) * Math.abs(v) ** 0.75; return [w * sq(c), Math.max(0.016, 0.03 + (h - 0.03) * sq(s)), z]; })), { first: [0, 0.045, -0.107], last: [0, 0.027, 0.164] });
function soleGeo() {
  const n = SHOE.length, loop = (o, y) => [...Array.from({ length: n }, (_, i) => [SHOE[i][1] + o, y, SHOE[i][0] * 1.03]), ...Array.from({ length: n }, (_, i) => [-SHOE[n - 1 - i][1] - o, y, SHOE[n - 1 - i][0] * 1.03])];
  return skin([loop(0.002, 0), loop(0.006, 0.004), loop(0.005, 0.023), loop(-0.004, 0.026)], { first: [0, 0, 0.03] });
}
const laces = () => join([0.022, 0.043, 0.064, 0.085].map((z) => { const y = along(SHOE, z, 2), w = along(SHOE, z, 1) * 0.62; return skin([[-w, y - 0.0085], [-w * 0.5, y + 0.0015], [w * 0.5, y + 0.0015], [w, y - 0.0085]].map(([x, h]) => [[x, h, z - 0.005], [x, h + 0.0035, z], [x, h, z + 0.005]]), { open: true }); }));

const made = new Map();
const once = (k, f) => { if (!made.has(k)) made.set(k, f()); return made.get(k); };
export const riderGeo = {
  skull: () => once('skull', () => tint(join([loft(fuller(SKULL), 20, { low: -0.131, high: 0.133 }), ball(-0.008, -0.008, 0.098, 0.018, 0.029, 0.01), ball(-0.008, -0.008, -0.098, 0.018, 0.029, 0.01)]), 'skin')),
  // nose and eyelids (skin), eye whites, brows, and all that is dark: pupils, mouth
  nose: () => once('nose', () => tint(join([nose(), under(), ...[-1, 1].map((s) => ball(EYE.x - 0.0055, EYE.y + 0.0105, s * EYE.z, 0.0135, 0.0075, 0.0215))]), 'skin')),
  whites: () => once('whites', () => tint(join([-1, 1].map((s) => ball(EYE.x - 0.0045, EYE.y, s * EYE.z, 0.0105, 0.011, 0.019))), 'pale')),
  dark: () => once('dark', () => tint(join([...[-1, 1].map((s) => ball(EYE.x + 0.003, EYE.y - 0.001, s * EYE.z * 0.97, 0.0042, 0.0085, 0.008, 8, 5)), smile()]), 'ink')),
  brows: () => once('brows', () => tint(join([-1, 1].map((s) => ball(0.1045, 0.034, s * 0.043, 0.008, 0.0042, 0.022, 6, 4).rotateX(s * -0.1))), 'hair')),
  hair: (style = 'short', hat = null) => { const h = hat in COVER ? hat : null; return once(`hair ${style} ${h}`, () => tint(hairGeo(style, h), 'hair')); },
  beard: () => once('beard', () => tint(beardGeo(), 'hair')),
  hat: (k) => once(`hat${k}`, HATS[k]),
  straps: () => once('straps', () => tint(join([-1, 1].flatMap((s) => [[0.03, 0.02], [-0.045, -0.03]].map(([x, x1]) => skin([[x1 * 0.4 + 0.012, -0.132, s * 0.012], [x1 * 0.8 + 0.006, -0.1, s * 0.079], [x, 0.0, s * 0.112]].map(([X, y, z]) => (s > 0 ? [1, -1] : [-1, 1]).map((d) => [X + d * 0.006, y, z])), { open: true })))), 'ink')),
  neck: () => once('neck', () => tint(loft([[0.52, 0.05, 0.052], [0.61, 0.047, 0.048, 0.002], [0.67, 0.05, 0.05, 0.004]], 10), 'skin')),
  hoodie: () => once('hoodie', () => join([loft(fuller(TORSO), 24, { fold: (y, a) => (y < 0.06 ? 0 : crease(y, 0.09, 0.05, 0.0032, 0.05, a, 2.5) + crease(y, 0.42, 0.09, 0.0022, 0.09, a, 3)) }), hoodGeo(), pocket()])),
  strings: () => once('strings', () => tint(join([string(1), string(-1)]), 'pale')),
  upperArm: () => once('upperArm', upperArm), foreArm: () => once('foreArm', foreArm), hand: (side) => once(`hand${side}`, () => tint(handGeo(side), 'skin')),
  seat: () => once('seat', seat), thigh: () => once('thigh', thigh), shin: () => once('shin', shin),
  shoe: () => once('shoe', () => shoe(14, fuller(SHOE))), sole: () => once('sole', () => tint(join([soleGeo(), laces()]), 'pale')),
};

// ---- where the rider looks ----
// The turn of the head on the neck, so that the face points down the road while the body stands across it. `body`:
// how far body and shoulders are already turned; dir: +1 rolling forward, -1 fakie; k: 0 standing still .. 1 moving.
export const NECK = 1.3;                                          // rad: no neck turns further
export const lookYaw = (body, dir, k) => Math.max(-NECK, Math.min(NECK, (-Math.PI / 2 * dir - body) * k));
