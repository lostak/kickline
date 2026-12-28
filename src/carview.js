// Cars you can walk up to. The nearest ones wear a proper body: rounded wings, real wheel arches with a round wheel in
// them, windows set between their posts, doors, mirrors, lamps that wrap round the corners. Past NEAR metres a car is the
// plain one it always was (render.js carGeometry), so a street full of them costs what it did.
//
// A car's height for its width says what kind it is (carkinds.js), the same for everyone: an SUV, a pickup and a van are
// the same corners in other places, and a taxi has a sign on its roof. The shader works that out, so all of them together
// are one draw. Unit size like the plain car: 1 wide, 1 high, 1 long, facing +z.
import { PLATE_SIZE } from './plates.js';
import * as THREE from '../vendor/three.module.min.js';
import { FROM, kindOf } from './carkinds.js';
import { WHEELS, placeWheels, wheelShape } from './carwheel.js';
import { skyUniforms } from './skyfog.js';
import { MATTER, WEAR, matter } from './matter.js';

export const NEAR = { low: 8, medium: 16, high: 26 }, MAX = 28, REPICK = 3;   // m; cars at once; m the camera moves before they are chosen again
export const LEN = 4.6, WID = 1.82, HIGH = 1.5, WHEEL = { z: 1.426, r: 0.315 };      // metres; HIGH, WHEEL.r: a sedan's
// which distances each of the two draws: of the parked cars, and of the ones that move
export const RANGE = { near: { value: new THREE.Vector2(0, 0) }, far: { value: new THREE.Vector2(0, 1e6) } }, MOVING = { near: { value: new THREE.Vector2(0, 0) }, far: { value: new THREE.Vector2(0, 1e6) } };
export const handOver = (R, at) => { R.near.value.set(0, at); R.far.value.set(at, 1e6); };
// On Low the parked cars keep their proper body for longer, as long as they are few: on a street that costs nothing, in a packed parking lot
// 2 %. So up to FEW.reach metres, or as far as the FEW.cars nearest ones go; within the reach every setting has, all of them.
export const FEW = { reach: 13, cars: 4 };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const along = (T, z) => { if (z >= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (z >= T[i][0]) { const [a, p] = T[i - 1], [b, q] = T[i]; return p + (q - p) * (a - z) / (a - b); } return T[T.length - 1][1]; };
const WIDE = [[2.3, 0.7], [2.27, 0.755], [2.18, 0.82], [2.0, 0.875], [1.7, 0.905], [1.2, 0.91], [-1.3, 0.91], [-1.8, 0.9], [-2.1, 0.87], [-2.22, 0.82], [-2.28, 0.76], [-2.3, 0.71]];   // half its width, nose to tail
const DECK = [[2.3, 0.815], [2.26, 0.85], [2.16, 0.885], [1.9, 0.93], [1.4, 0.98], [0.5, 1.015], [-1.5, 1.01], [-1.95, 0.985], [-2.16, 0.95], [-2.26, 0.905], [-2.3, 0.86]];        // bonnet, belt line, boot
const SILL = [[2.3, 0.33], [2.2, 0.27], [1.9, 0.25], [-1.9, 0.25], [-2.2, 0.28], [-2.3, 0.35]];
// posts and roof: where the windscreen starts, meets the roof, the roof's highest, its back edge, and the foot of the back window
const ROOF = { sedan: [[0.56, 1.0], [-0.02, 1.4], [-0.16, 1.455], [-0.45, 1.482], [-0.75, 1.48], [-1.0, 1.445], [-1.1, 1.405], [-1.56, 1.0]], suv: [[0.62, 1.0], [0.06, 1.4], [-0.1, 1.455], [-0.55, 1.482], [-1.2, 1.478], [-1.82, 1.445], [-1.92, 1.405], [-2.16, 0.98]] };
const up = (T, k) => T.map(([z, y]) => [z, y * k]), UP = 1.75 / HIGH;
// What makes each kind. h: how high it is drawn, k: how high its lamps, handles and sills are against a sedan's, r and
// arch: its wheels and what they turn in, lean: the cabin's half width at its foot, that height, and how it leans in,
// pane: half widths of the front and back window, win: where the side windows begin and end (y, y, the post between them,
// how far from the back edge), seams: the doors, each from how high, at: more slices along it, bed: a pickup's, z to z and
// its floor, wide: where its sides run other than a sedan's
const PICKUP = [[2.3, 0.98], [2.26, 1.03], [2.16, 1.07], [1.9, 1.11], [1.4, 1.15], [0.7, 1.175], [-2.2, 1.17], [-2.3, 1.14]], VAN = [[2.3, 0.965], [2.26, 1.005], [2.16, 1.04], [1.9, 1.1], [1.6, 1.18], [1.3, 1.22], [-2.2, 1.22], [-2.3, 1.19]], AT = [0.6, -0.5, -0.9, -1.95, -2.14, -2.25];
export const SHAPE = {
  sedan: { h: HIGH, k: 1, r: WHEEL.r, arch: 0.385, deck: DECK, roof: ROOF.sedan, lean: [0.8, 1, 0.27], pane: [0.7, 0.63, 0.68, 0.62], win: [1.035, 1.385, -0.44, -0.5, 0.17], seams: [[0.7, 0.34], [-0.47, 0.34], [-1.0, 0.72]], handles: [-0.3, -1.06], mirror: 0.5, at: AT },
  suv: { h: 1.75, k: UP, r: 0.35, arch: 0.425, deck: up(DECK, UP), roof: up(ROOF.suv, UP), lean: [0.8, UP, 0.27 / UP], pane: [0.7, 0.63, 0.68, 0.62], win: [1.035 * UP, 1.385 * UP, -0.44, -0.5, 0.12], seams: [[0.7, 0.34], [-0.47, 0.34], [-1.24, 0.72]], handles: [-0.3, -1.06], mirror: 0.5, at: AT },
  pickup: { h: 1.86, k: UP, r: 0.36, arch: 0.44, deck: PICKUP, roof: [[0.78, 1.16], [0.16, 1.71], [0.02, 1.78], [-0.3, 1.845], [-0.58, 1.84], [-0.8, 1.795], [-0.86, 1.73], [-0.92, 1.15]], lean: [0.8, 1.15, 0.2], pane: [0.7, 0.65, 0.68, 0.64], win: [1.21, 1.68, -0.14, -0.2, 0.1], seams: [[0.84, 0.34], [-0.17, 0.34], [-0.84, 0.34]], handles: [-0.02, -0.7], mirror: 0.62, at: [0.6, -0.94, -0.965, -1.95, -2.2, -2.225], bed: [-0.965, -2.2, 0.84] },
  van: { wide: [...WIDE.slice(0, 7), [-2.1, 0.905], [-2.26, 0.89], [-2.3, 0.865]], h: 2.1, k: UP, r: 0.335, arch: 0.41, deck: VAN, roof: [[1.44, 1.2], [0.7, 1.86], [0.5, 1.98], [0.1, 2.055], [-1.2, 2.086], [-2.1, 2.05], [-2.2, 1.98], [-2.27, 1.2]], lean: [0.855, 1.2, 0.09], pane: [0.77, 0.72, 0.7, 0.68], win: [1.27, 1.82, 0.02, 0, 0.1], seams: [[0.98, 0.34], [-0.03, 0.34], [-0.97, 0.34]], handles: [0.12, -0.18], mirror: 1.12, at: AT },
};
const cabX = (y, K) => K.lean[0] - (y - K.lean[1]) * K.lean[2];                // the cabin leans in as it goes up

const arch = (z, K) => { const d = Math.min(Math.abs(z - WHEEL.z), Math.abs(z + WHEEL.z)); return d < K.arch ? K.r + Math.sqrt(K.arch * K.arch - d * d) : 0; };
const inBed = (z, K) => !!K.bed && z <= K.bed[0] && z >= K.bed[1];
// half of a slice across the lower body, sill to the middle of the top
export function slice(z, K) {
  const w = along(K.wide || WIDE, z), t = along(K.deck, z), a = arch(z, K), b = Math.max(along(SILL, z) * K.k, a), up = (y, k) => Math.max(y * K.k, a + k);
  return [[w - 0.05, b], [w - 0.008, Math.max(b + 0.06, a + 0.012)], [w, up(0.56, 0.03)], [w - 0.012, up(0.75, 0.05)], [w - 0.055, t - 0.055], [w - 0.15, t], ...(inBed(z, K) ? [[w - 0.155, K.bed[2]], [0, K.bed[2]]] : [[w * 0.5, t + 0.018], [0, t + 0.024]])];
}
// how wide the side is at (y, z): for what is laid on it
function sideX(y, z, K) { const S = slice(z, K); if (y <= S[0][1]) return S[0][0]; for (let i = 1; i < 6; i++) if (y <= S[i][1]) { const [x0, y0] = S[i - 1], [x1, y1] = S[i]; return x0 + (x1 - x0) * (y - y0) / Math.max(1e-6, y1 - y0); } return S[5][0]; }

class Part {
  constructor() { this.pos = []; this.col = []; this.pane = []; }
  // three corners, turned to face the way `out` points
  tri(a, b, c, out, col, uv) { const n = b.clone().sub(a).cross(c.clone().sub(a)); for (const i of n.dot(out) < 0 ? [0, 2, 1] : [0, 1, 2]) { const p = [a, b, c][i]; this.pos.push(p.x, p.y, p.z); if (col) { this.col.push(...col); this.pane.push(...(uv ? uv[i] : [0, 0, 0])); } } }
  quad(a, b, c, d, out, col) { this.tri(a, b, c, out, col); this.tri(a, c, d, out, col); }
  // a window, foot first: meters across from its middle, 0 to 1 up it, and how many seats stand side by side behind it (carMaterial shows them)
  glass(a, b, c, d, out, seats) { const axis = seats > 1 ? 'x' : 'z', lo = Math.min(a.y, b.y, c.y, d.y), hi = Math.max(a.y, b.y, c.y, d.y), mid = seats > 1 ? 0 : (a.z + b.z + c.z + d.z) / 4, w = [a, b, c, d].map((q) => [q[axis] - mid, (q.y - lo) / (hi - lo || 1), seats]); this.tri(a, b, c, out, GLASS, [w[0], w[1], w[2]]); this.tri(a, c, d, out, GLASS, [w[0], w[2], w[3]]); }
  both(f) { for (const s of [-1, 1]) f(s, (x, y, z) => V(s * x, y, z)); }
}
// Smooth where the surface bends, sharp where it folds: each corner takes the mean of the faces within `fold` of its own.
export function softNormals(pos, fold = 0.72) {
  const n = pos.length / 9, F = new Float32Array(n * 3), at = new Map(), out = new Float32Array(pos.length), a = V(), b = V(), c = V(), place = new Float64Array(n * 3);
  for (let i = 0; i < n * 3; i++) place[i] = (Math.round(pos[i * 3] * 500) + 2000) * 16777216 + (Math.round(pos[i * 3 + 1] * 500) + 2000) * 4096 + Math.round(pos[i * 3 + 2] * 500) + 2000;      // which corners meet
  for (let t = 0; t < n; t++) {
    a.fromArray(pos, t * 9); b.fromArray(pos, t * 9 + 3).sub(a); c.fromArray(pos, t * 9 + 6).sub(a); b.cross(c); F.set([b.x, b.y, b.z], t * 3);
    for (let k = 0; k < 3; k++) { const key = place[t * 3 + k]; if (!at.has(key)) at.set(key, []); at.get(key).push(t); }
  }
  const len = (t) => Math.hypot(F[t * 3], F[t * 3 + 1], F[t * 3 + 2]) || 1e-9;
  for (const [key, list] of at) for (const t of new Set(list)) {
    let x = 0, y = 0, z = 0; for (const u of list) { const d = (F[t * 3] * F[u * 3] + F[t * 3 + 1] * F[u * 3 + 1] + F[t * 3 + 2] * F[u * 3 + 2]) / len(t) / len(u); if (d > fold || u === t) { x += F[u * 3]; y += F[u * 3 + 1]; z += F[u * 3 + 2]; } }
    const l = Math.hypot(x, y, z) || 1;
    for (let k = 0; k < 3; k++) { const i = t * 9 + k * 3; if (place[t * 3 + k] === key) { out[i] = x / l; out[i + 1] = y / l; out[i + 2] = z / l; } }
  }
  return out;
}

const C = (hex) => new THREE.Color(hex).toArray();
const GLASS = C('#1a222b'), TYRE = C('#131313'), RIM = C('#a3a6ab'), WELL = C('#08080a'), HEAD = C('#bcc6cd'), TAIL = C('#9c1219'), AMBER = C('#b85a10'), GRILLE = C('#121316'), SEAM = C('#0d0e10'), PLATE = C('#d9dadb'), PLASTIC = C('#1b1c1e'), SIGN = C('#f6efcf');
export const LAMP = { head: -1, tail: -2, grille: -3, intake: -4, plate: -5 };      // aPane.z of what is not a window; the shader draws the rest of it (FACE)
const BOX = [0.3, 0.115, 0.075];                                              // a taxi's sign: half its width, its height, half its depth

// one of the kinds, in metres: { paint, dark: Part }
function build(kind) {
  const paint = new Part(), dark = new Part(), up = V(0, 1, 0), K = SHAPE[kind], R = K.roof, ARCH = K.arch, k1 = K.k;
  // ---- the lower body: slices from nose to tail, closer together over the wheels
  const Z = [2.3, 2.26, 2.16, 1.99, ...K.at, -2.3]; for (const c of [WHEEL.z, -WHEEL.z]) { Z.push(c + ARCH + 0.002, c - ARCH - 0.002); for (let k = 0; k <= 10; k++) Z.push(c + (ARCH - 1e-4) * Math.cos(k / 10 * Math.PI)); }
  Z.sort((a, b) => b - a);
  paint.both((s, at) => {
    const rows = Z.map((z) => slice(z, K).map(([x, y]) => at(x, y, z)));
    for (let i = 1; i < rows.length; i++) for (let j = 1; j < 8; j++) { const mid = rows[i][j].clone().add(rows[i - 1][j]).add(rows[i][j - 1]).add(rows[i - 1][j - 1]).multiplyScalar(0.25); paint.quad(rows[i - 1][j - 1], rows[i][j - 1], rows[i][j], rows[i - 1][j], j === 6 && inBed(Z[i], K) && inBed(Z[i - 1], K) ? V(-s, 0, 0) : V(mid.x, mid.y - 0.55, 0), null); }
    for (const [r, d] of [[rows[0], 1], [rows[rows.length - 1], -1]]) for (let j = 1; j < 8; j++) paint.quad(r[j - 1], r[j], V(0, r[j].y, r[j].z), V(0, r[j - 1].y, r[j - 1].z), V(0, 0, d));
  });
  // ---- the cabin, all in paint; the glass is laid on it
  const foot = R[0][1] - 0.04;
  paint.both((s, at) => {
    const rows = R.map(([z, y]) => [at(cabX(foot, K), foot, z), at(cabX(y - 0.045, K), Math.max(foot + 0.005, y - 0.045), z), at(cabX(y, K) - 0.065, y, z), at(0, y + 0.012, z)]);
    for (let i = 1; i < rows.length; i++) for (let j = 1; j < 4; j++) { const [p, q] = [rows[i - 1], rows[i]], out = j === 1 ? V(s, 0.27, 0) : V(0, Math.abs(R[i][0] - R[i - 1][0]), (R[i][1] - R[i - 1][1]) * -Math.sign(R[i][0] - R[i - 1][0])); paint.quad(p[j - 1], q[j - 1], q[j], p[j], out); }
  });
  // front and back window: on the slope between two points of the roof line
  const pane = (a, b, t0, t1, w0, w1) => {
    const d = V(0, b[1] - a[1], b[0] - a[0]), n = V(0, Math.abs(d.z), Math.abs(d.y) * (a[0] > b[0] ? 1 : -1)).normalize(), at = (t, x) => V(x, a[1] + d.y * t + 0.012 + n.y * 0.006, a[0] + d.z * t + n.z * 0.006);
    dark.glass(at(t0, -w0), at(t0, w0), at(t1, w1), at(t1, -w1), n, 2);
  };
  pane(R[0], R[1], 0.1, 0.96, K.pane[0], K.pane[1]); pane(R[7], R[6], 0.16, 0.95, K.pane[2], K.pane[3]);
  const on = (s, z, y, k = 0.006) => V(s * (cabX(y, K) + k), y, z), aZ = (y) => R[0][0] + (R[1][0] - R[0][0]) * (y - R[0][1]) / (R[1][1] - R[0][1]) - 0.09, cZ = (y) => R[7][0] + (R[6][0] - R[7][0]) * (y - R[7][1]) / (R[6][1] - R[7][1]) + K.win[4];
  for (const s of [-1, 1]) {
    const n = V(s, 0.27, 0), [lo, hi, post, next] = K.win, win = (z0, z1, z2, z3) => dark.glass(on(s, z0, lo), on(s, z1, hi), on(s, z2, hi), on(s, z3, lo), n, 1), none = () => win(next, next, next, next);
    win(aZ(lo), aZ(hi), post, post);
    if (kind === 'van') { none(); none(); }                                      // (metal all the way back)
    else if (kind === 'suv') { win(next, next, -1.18, -1.22); win(-1.28, -1.24, cZ(hi), cZ(lo)); }
    else { win(next, next, cZ(hi), cZ(lo)); if (K.bed) { const [z0, z1, y] = K.bed; dark.quad(V(0, y + 0.01, z0 - 0.02), V(s * 0.72, y + 0.01, z0 - 0.02), V(s * 0.72, y + 0.01, z1 + 0.02), V(0, y + 0.01, z1 + 0.02), up, WELL); } else none(); }
    // doors, their handles, the black sill, a mirror
    const on2 = (z, y, k = 0.004) => V(s * (sideX(y, z, K) + k), y, z), side = V(s, 0, 0), reach = WHEEL.z - ARCH - 0.02;
    for (const [z, from] of K.seams) for (const [y0, y1] of [[from * k1, 0.75 * k1], [0.75 * k1, 0.95 * k1], [0.95 * k1, k1]]) dark.quad(on2(z + 0.006, y0), on2(z - 0.006, y0), on2(z - 0.006, y1), on2(z + 0.006, y1), side, SEAM);
    for (const z of K.handles) dark.quad(on2(z + 0.085, 0.845 * k1, 0.018), on2(z - 0.085, 0.845 * k1, 0.018), on2(z - 0.085, 0.872 * k1, 0.014), on2(z + 0.085, 0.872 * k1, 0.014), side, PLASTIC);
    dark.quad(on2(reach, 0.25 * k1), on2(-reach, 0.25 * k1), on2(-reach, 0.315 * k1), on2(reach, 0.315 * k1), side, PLASTIC);
    const m = (x, y, z) => V(s * x, y * k1, z + K.mirror - 0.5), M = [[0.78, 1.0], [0.985, 1.02], [0.985, 1.13], [0.8, 1.12]];
    paint.quad(...M.map(([x, y]) => m(x, y, 0.5 - (x - 0.78) * 0.35)), V(0, 0, 1)); dark.quad(...M.map(([x, y]) => m(x, y, 0.4)), V(0, 0, -1), GLASS); for (const [i, o] of [[1, V(s, 0, 0)], [2, V(0, 1, 0)], [0, V(0, -1, 0)]]) { const [p, q] = [M[i], M[(i + 1) % 4]]; paint.quad(m(...p, 0.5 - (p[0] - 0.78) * 0.35), m(...q, 0.5 - (q[0] - 0.78) * 0.35), m(...q, 0.4), m(...p, 0.4), o); }
  }
  for (const [a, b] of [[2.24, WHEEL.z + ARCH + 0.02], [WHEEL.z - ARCH - 0.01, ARCH - WHEEL.z + 0.01], [-WHEEL.z - ARCH - 0.02, -2.24]]) dark.quad(V(-0.8, 0.3 * k1, a), V(0.8, 0.3 * k1, a), V(0.8, 0.3 * k1, b), V(-0.8, 0.3 * k1, b), up, WELL);        // (no daylight through it from under)
  // ---- lamps, grille, bumpers, plates: bands laid round the corners
  // (what: which of them, for the shader, LAMP; every corner knows how far along the band it is, in meters, and how far up)
  const band = (path, low, high, col, k = 0.006, what = 0) => { const y0 = low * k1, y1 = high * k1; for (const s of [-1, 1]) for (let i = 1, u = 0; i < path.length; i++) {
    const P = ([x, z], y) => (x == null ? V(s * (sideX(y, z, K) + k), y, z + Math.sign(z) * k) : V(s * x, y, z + Math.sign(z) * k)), a = path[i - 1], b = path[i], m = P(a, y0).add(P(b, y0)), n = V(m.x * 0.6, 0, m.z * 0.6), v = u + Math.hypot(P(b, y0).x - P(a, y0).x, b[1] - a[1]), Q = [P(a, y0), P(b, y0), P(b, y1), P(a, y1)], w = [[u, 0, what], [v, 0, what], [v, 1, what], [u, 1, what]].map(([d, y, z]) => [what === LAMP.plate ? s * d : d, y, z]);      // (a plate is read across both halves)
    dark.tri(Q[0], Q[1], Q[2], n, col, what ? [w[0], w[1], w[2]] : null); dark.tri(Q[0], Q[2], Q[3], n, col, what ? [w[0], w[2], w[3]] : null); u = v; } };
  band([[0.4, 2.3], [null, 2.3], [null, 2.26], [null, 2.16], [null, 1.99]], 0.635, 0.755, HEAD, 0.006, LAMP.head); band([[0, 2.3], [0.37, 2.3]], 0.605, 0.755, GRILLE, 0.006, LAMP.grille); band([[0, 2.3], [0.6, 2.3]], 0.36, 0.5, GRILLE, 0.006, LAMP.intake);
  band([[0.42, -2.3], [null, -2.3], [null, -2.25], [null, -2.14], [null, -2.02]], 0.68, 0.79, TAIL, 0.006, LAMP.tail); band([[0, -2.3], [0.62, -2.3]], 0.36, 0.45, PLASTIC); band([[0, -2.3], [0.26, -2.3]], 0.52, 0.63, PLATE, 0.006, LAMP.plate); band([[0, 2.3], [0.26, 2.3]], 0.505, 0.6, PLATE, 0.012, LAMP.plate);
  band([[null, 1.985], [null, 1.93]], 0.68, 0.735, AMBER);
  // ---- wheels: tread, wall, a rim with five spokes over the dark behind it; and the arch they turn in
  for (const s of [-1, 1]) for (const c of [WHEEL.z, -WHEEL.z]) {
    const r = K.r, x1 = 0.875, side = V(s, 0, 0), P = (a, k, x) => V(s * x, r + Math.sin(a) * k, c + Math.cos(a) * k), N = 16;
    for (let i = 0; i < N; i++) {
      const a = i / N * 6.28319, b = (i + 1) / N * 6.28319, o = V(0, Math.sin((a + b) / 2), Math.cos((a + b) / 2));
      dark.quad(P(a, r, 0.66), P(b, r, 0.66), P(b, r, x1 - 0.015), P(a, r, x1 - 0.015), o, TYRE); dark.quad(P(a, r, x1 - 0.015), P(b, r, x1 - 0.015), P(b, r * 0.72, x1), P(a, r * 0.72, x1), side, TYRE);
      dark.quad(P(a, r * 0.72, x1), P(b, r * 0.72, x1), P(b, r * 0.62, x1 - 0.012), P(a, r * 0.62, x1 - 0.012), side, RIM); if (i > 1) dark.tri(P(0, r * 0.62, x1 - 0.05), P(i / N * 6.28319, r * 0.62, x1 - 0.05), P((i - 1) / N * 6.28319, r * 0.62, x1 - 0.05), side, WELL);
    }
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28319 + 0.3; dark.quad(P(a - 0.45, r * 0.16, x1 - 0.004), P(a + 0.45, r * 0.16, x1 - 0.004), P(a + 0.13, r * 0.65, x1 - 0.012), P(a - 0.13, r * 0.65, x1 - 0.012), side, RIM); dark.tri(P(a - 0.628, r * 0.17, x1), P(a + 0.628, r * 0.17, x1), P(a, 0, x1), side, RIM); }
    for (let i = 0; i < 8; i++) { const a = -0.17 + i / 8 * 3.4816, b = -0.17 + (i + 1) / 8 * 3.4816, w = along(WIDE, c) - 0.05, Q = (t, x) => V(s * x, r + Math.sin(t) * ARCH, c + Math.cos(t) * ARCH); dark.quad(Q(a, w), Q(b, w), Q(b, 0.5), Q(a, 0.5), V(0, -Math.sin((a + b) / 2), -Math.cos((a + b) / 2)), WELL); dark.tri(V(s * 0.5, r, c), Q(a, 0.5), Q(b, 0.5), side, WELL); }
  }
  // ---- a taxi's sign: in a speck over the roof, and how far its corners move from there is kept where an SUV's would be
  const [bw, bh, bd] = BOX, S = kind === 'suv' ? (x, y, z) => V(x * bw, K.h * (1.485 + y * bh) / HIGH, -0.42 + z * bd) : () => V(0, K.h * 1.01, -0.42);
  for (const [a, b, c, d, o] of [[[-1, 0, 1], [1, 0, 1], [0.86, 1, 0.7], [-0.86, 1, 0.7], V(0, 0, 1)], [[-1, 0, -1], [1, 0, -1], [0.86, 1, -0.7], [-0.86, 1, -0.7], V(0, 0, -1)], [[1, 0, 1], [1, 0, -1], [0.86, 1, -0.7], [0.86, 1, 0.7], V(1, 0, 0)], [[-1, 0, 1], [-1, 0, -1], [-0.86, 1, -0.7], [-0.86, 1, 0.7], V(-1, 0, 0)], [[-0.86, 1, 0.7], [0.86, 1, 0.7], [0.86, 1, -0.7], [-0.86, 1, -0.7], up]]) dark.quad(S(...a), S(...b), S(...c), S(...d), o, SIGN);
  return { paint, dark };
}

// corners that are the same in everything, once: the card works each out once instead of up to six times
export function indexed(g) {
  const A = Object.entries(g.attributes), n = g.attributes.position.count, seen = new Map(), idx = [], keep = [];
  for (let i = 0; i < n; i++) { let key = ''; for (const [, { array: a }] of A) key += (Math.round(a[i * 3] * 2000) + 8192) * 268435456 + (Math.round(a[i * 3 + 1] * 2000) + 8192) * 16384 + Math.round(a[i * 3 + 2] * 2000) + 8192 + '|'; let k = seen.get(key); if (k === undefined) { k = keep.length; seen.set(key, k); keep.push(i); } idx.push(k); }
  for (const [name, a] of A) { const o = new Float32Array(keep.length * 3); keep.forEach((i, k) => o.set(a.array.subarray(i * 3, i * 3 + 3), k * 3)); g.setAttribute(name, new THREE.BufferAttribute(o, 3)); }
  g.setIndex(idx); return g;
}
// all kinds as one: the sedan's corners, and how far each moves for the others (MOVES)
export const OVER = 1.004;                                                    // corners higher than this in the unit car are a taxi's sign
export const MOVES = { suv: ['aPos', 'aNor'], pickup: ['bPos', 'bNor'], van: ['cPos', 'cNor'] };
// What each corner of the glass knows (Part.glass). The third side window is only the SUV's, folded away in the others, so it has to come from there: with
// the sedan's its corners were mixed up and dark bars ran across the glass. It looks into the trunk, so no seat stands behind it.
function panesOf({ sedan, suv }) {
  const out = sedan.dark.pane.slice(), from = suv.dark.pane;
  for (let i = 0; i < out.length; i += 9) if (out[i + 2] === 1 && !out[i] && !out[i + 3] && !out[i + 6]) for (let c = 0; c < 9; c += 3) { out[i + c] = 5; out[i + c + 1] = from[i + c + 1]; }
  return out;
}
// It takes a moment, so render.js does a step of it a frame once you are in a park: warmCars() says when it is ready.
let made = null, work = null;
export function warmCars() { if (made) return true; work = work || shape(); const q = work.next(); if (q.done) { made = q.value; work = null; } return !!made; }
export function carShape() { while (!warmCars()); return made; }
function* shape() {
  const made = {}, out = {}; for (const kind of Object.keys(SHAPE)) { made[kind] = build(kind); yield; }
  for (const k of ['paint', 'dark']) {
    const g = new THREE.BufferGeometry(); let P, n;
    for (const kind of Object.keys(SHAPE)) {
      // smoothed at real size, then squeezed into the unit car, normals the other way about
      const pos = made[kind][k].pos, soft = softNormals(pos); yield; const size = [WID, SHAPE[kind].h, LEN], at = Float32Array.from(pos, (v, i) => v / size[i % 3]), nor = new Float32Array(pos.length);
      for (let i = 0; i < nor.length; i += 3) { const v = [0, 1, 2].map((c) => soft[i + c] * size[c]), l = Math.hypot(...v) || 1; nor.set(v.map((c) => c / l), i); }
      if (!P) { P = at; n = nor; g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); }
      else [[at, P], [nor, n]].forEach(([to, from], j) => g.setAttribute(MOVES[kind][j], new THREE.BufferAttribute(to.map((v, i) => v - from[i]), 3)));
    }
    if (k === 'dark') { g.setAttribute('color', new THREE.Float32BufferAttribute(made.sedan.dark.col, 3)); g.setAttribute('aPane', new THREE.Float32BufferAttribute(panesOf(made), 3)); }
    yield; out[k === 'paint' ? 'body' : k] = indexed(g);
  }
  return out;
}

// The same material for near and far cars: it leaves out the ones at the other's distances, and shapes each kind.
// (kA: an SUV, or for the corners over the roof a taxi; kB: a pickup; kC: a van)
export const LOW_SHINE = 0.7;      // how much of the sky the paint gives back on Low, beside what High shows
export const SHINE = 2.6;                                                     // the sky's own light is turned well down for what it falls on; paint and glass show the sky itself
// A car shines: the whole sky on its roof, hood and glass, then the dark line of the street's walls, then the road
const SHINES = `#include <lights_fragment_maps>
      #if defined(USE_ENVMAP) && defined(RE_IndirectSpecular)
      { vec3 kR = reflect(-normalize(vViewPosition), normal); float kUp = (vec4(kR, 0.0) * viewMatrix).y;
        float kShine = mix(mix(1.4, 0.35, smoothstep(-0.12, 0.02, kUp)), ${SHINE.toFixed(2)}, smoothstep(0.16, 0.3, kUp));
        radiance *= kShine;
        #ifdef USE_CLEARCOAT
          clearcoatRadiance *= kShine;
        #endif
        #ifdef USE_FOG
          float kEdge = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 5.0);
          totalEmissiveRadiance += fogColor * vec3(0.40, 0.38, 0.36) * (1.0 - smoothstep(0.1, 0.3, kUp)) * (0.6 + 0.4 * step(kUp, 0.0)) * (0.055 + 0.6 * kEdge);
        #endif
      }
      #elif defined( USE_FOG )      // (Low has no picture of the sky, but it knows its colors: without them a dark car in the shade was a black hole)
      { vec3 kR = (vec4(reflect(-normalize(vViewPosition), normal), 0.0) * viewMatrix).xyz; float kEdge = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 5.0), kUp = smoothstep(0.1, 0.3, kR.y), kMuch = 1.0; vec3 kUpon = vec3(0.0);
        if (kUp > 0.0) kUpon = kSkyAt(kR.y, dot(kR, uSkySunDir)) * (0.08 + 0.6 * kEdge) * kUp * ${LOW_SHINE.toFixed(2)} * kMuch;
        totalEmissiveRadiance += kUpon + fogColor * vec3(0.40, 0.38, 0.36) * (1.0 - kUp) * (0.6 + 0.4 * step(kR.y, 0.0)) * (0.055 + 0.6 * kEdge); }
      #endif`;
export function shineOn(sh) { skyUniforms(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_maps>', SHINES); }
// a bus's body, and its windows: lit from inside after dark (trafficview.js turns their colour), the street in them by day
export function busMaterials() {
  const paint = matter('enamel', { color: 0xffffff, vertexColors: true, side: THREE.DoubleSide }), pane = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, forceSinglePass: true });
  paint.onBeforeCompile = shineOn; paint.customProgramCacheKey = () => 'bus';
  pane.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vBusR;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 w = vec4(position, 1.0); vec3 n = normal;
        #ifdef USE_INSTANCING
          w = instanceMatrix * w; n = mat3(instanceMatrix) * n;
        #endif
        w = modelMatrix * w; vBusR = reflect(w.xyz - cameraPosition, normalize(mat3(modelMatrix) * n)); }`);
    sh.fragmentShader = 'varying vec3 vBusR;\n' + sh.fragmentShader.replace('#include <fog_fragment>', `
      #ifdef USE_FOG
      { vec3 r = normalize(vBusR); float up = smoothstep(0.17, 0.2, r.y + 0.05 * sin(atan(r.z, r.x) * 9.0)); gl_FragColor.rgb += fogColor * mix(vec3(0.05, 0.047, 0.043), vec3(0.17, 0.24, 0.34), up) * step(vColor.r, 1.5); }
      #endif
      #include <fog_fragment>`);
  };
  pane.customProgramCacheKey = () => 'busglass';
  return { paint, pane };
}
// Its windows (trim: true): what is behind them, the light of the far side of the street above the seat backs and the
// headrests dark against it, and over that the street in the glass, more of it the flatter you look along it.
const PANES = `#include <color_fragment>
      if (vPane.z < -0.5) diffuseColor.rgb = kFace(diffuseColor.rgb, vPane);
      float kGl = vColor.b > vColor.r * 1.7 && vColor.b < 0.05 ? 1.0 : 0.0;
      #ifdef USE_FOG
      if (kGl > 0.5 && vPane.z > 2.5 && min(abs(vPane.x + 0.1), 0.86 - 0.45 * vPane.y - vPane.x) < 0.05) kGl = 0.0;      // (a post between two windows, or at the front of them)
      if (kGl > 0.5) {
        float kDay = 0.16;
        if (vPane.z > 0.5) {
          float sx = (vPane.z > 1.5 ? abs(vPane.x) - 0.36 : vPane.x) * 2.5, sy = vPane.y;       // in window heights
          float kE = max(fwidth(sy), 0.02), kHead = length(max(abs(vec2(sx, sy - 0.47)) - vec2(0.15, 0.05), 0.0)), kBack = length(max(abs(vec2(sx, sy + 0.1)) - vec2(0.36, 0.38), 0.0));
          kDay = mix(0.06, 0.26, smoothstep(0.05, 0.6, sy)) * (1.0 - 0.4 * smoothstep(0.75, 1.0, sy)) * (1.0 - 0.62 * (1.0 - smoothstep(0.07, 0.07 + kE * 1.5, min(kHead, kBack))));
        }
        totalEmissiveRadiance += fogColor * vec3(0.84, 0.95, 1.0) * kDay;
      }
      #endif`;
// what a car's dark part is made of, told by its color: glass, black rubber and plastic, bare rims, and lenses (and the plate) that are colored or bright
export const RIM_IS = [0.1, 0.45, 0.06];      // how bright its brightest part is, from and to, and how far from grey: nothing else on a car is like that
const n2 = (v) => v.toFixed(2), TRIM_ROUGH = `
      float kTop = max(vColor.r, max(vColor.g, vColor.b)), kGrey = kTop - min(vColor.r, min(vColor.g, vColor.b)), kRim = step(${RIM_IS[0].toFixed(2)}, kTop) * step(kTop, ${RIM_IS[1].toFixed(2)}) * step(kGrey, ${RIM_IS[2].toFixed(2)});
      roughnessFactor = kGl > 0.5 ? ${n2(MATTER.glass[0])} : kTop < ${RIM_IS[0].toFixed(2)} ? ${n2(MATTER.rubber[0])} : kRim > 0.5 ? ${n2(MATTER.silver[0])} : ${n2(MATTER.lens[0])};`, TRIM_METAL = `
      metalnessFactor = kRim * ${n2(MATTER.silver[1])};
      #ifndef USE_ENVMAP
        metalnessFactor *= ${n2(WEAR.FLAT)};
      #endif`;
// The face of a car: lamps with a lens, slats, a badge, letters on the plate. q: meters along from the middle or the inner end, 0 to 1 up, which (LAMP).
// All of it is as soft as a pixel is wide, so it melts into one color as you walk away
export const FACE = `
const int PLATE_ABC[8] = int[8](23469, 31015, 18727, 11245, 29842, 23533, 23213, 31140), PLATE_123[10] = int[10](31599, 11415, 29671, 29647, 23497, 31183, 31215, 29330, 31727, 31695);
flat varying float vFront; flat varying float vPlate; uniform float uPlates;
const vec3 PLATE_SIZE[${PLATE_SIZE.length}] = vec3[${PLATE_SIZE.length}](${PLATE_SIZE.map((v) => `vec3(${v.map((x) => x.toFixed(3)).join(', ')})`).join(', ')});
float kIn(float d, float w) { return clamp(0.5 - d / w, 0.0, 1.0); }
vec3 kFace(vec3 c, vec3 q) {
  vec2 w = max(fwidth(q.xy), vec2(1e-4)); float e = min(q.y, 1.0 - q.y);
  if (q.z > -1.5) {                                                        // a head lamp: a dark cup, two lenses in it, a white strip under them that runs round the corner
    vec2 p = vec2(q.x, (q.y - 0.58) * 0.125); float px = max(w.x, w.y * 0.125);
    vec3 o = vec3(0.045, 0.05, 0.056) + vec3(0.10, 0.11, 0.12) * smoothstep(0.35, 1.0, q.y);
    for (int i = 0; i < 2; i++) { float d = length(p - vec2(0.085 + 0.125 * float(i), 0.0)); o = mix(o, vec3(0.42, 0.44, 0.46), kIn(d - 0.047, px)); o = mix(o, vec3(0.10, 0.115, 0.13), kIn(d - 0.039, px)); o = mix(o, vec3(0.80, 0.86, 0.90), kIn(d - 0.026, px)); }
    o = mix(o, vec3(0.88, 0.90, 0.92), kIn(abs(q.y - 0.12) - 0.07, w.y) * kIn(q.x - 0.52, w.x));
    return mix(vec3(0.02), o, kIn(0.03 - e, w.y));
  }
  if (q.z > -2.5) {                                                        // a tail lamp: red glass in ribs, the white one for backing up at its inner end
    float rib = kIn(abs(fract(q.y * 3.0) - 0.5) - 0.34, w.y * 3.0); vec3 o = c * (0.62 + 0.75 * rib);
    o = mix(o, vec3(0.62, 0.60, 0.58), kIn(abs(q.x - 0.075) - 0.05, w.x) * kIn(abs(q.y - 0.5) - 0.26, w.y));
    return mix(vec3(0.03, 0.006, 0.007), o, kIn(0.06 - e, w.y));
  }
  if (q.z > -3.5) {                                                        // the grille: slats in a bright frame, the maker's badge in the middle
    float slat = kIn(abs(fract(q.y * 5.0) - 0.5) - 0.17, w.y * 5.0); vec3 o = mix(vec3(0.006), vec3(0.075, 0.078, 0.084), slat);
    o = mix(o, vec3(0.40, 0.41, 0.43), max(kIn(e - 0.075, w.y), kIn(0.36 - abs(q.x), w.x)));
    float d = length(vec2(q.x, (q.y - 0.5) * 0.15) / vec2(0.062, 0.04)), dw = w.x / 0.04; o = mix(o, vec3(0.50, 0.51, 0.53), kIn(d - 1.0, dw)); return mix(o, vec3(0.05, 0.055, 0.065), kIn(d - 0.72, dw) * (1.0 - kIn(abs(q.x) - 0.009, w.x)));
  }
  if (q.z > -4.5) {                                                        // the air intake under the plate: bars across it, a fog lamp at each end
    vec3 o = c * (0.5 + 1.3 * kIn(abs(fract(q.y * 4.0) - 0.5) - 0.12, w.y * 4.0)); float d = length(vec2(q.x - 0.525, (q.y - 0.5) * 0.14)), px = max(w.x, w.y * 0.14);
    o = mix(o, vec3(0.016), kIn(0.455 - q.x, w.x)); o = mix(o, vec3(0.30, 0.31, 0.33), kIn(d - 0.044, px)); return mix(o, vec3(0.66, 0.70, 0.72), kIn(d - 0.034, px));
  }
  // a plate (plates.js): seven letters and numbers, three dots by five each, on the colors of the country; a short one sits in the middle of a dark frame
  int kind = int(uPlates + 0.5); vec3 size = PLATE_SIZE[kind]; float x = vFront * q.x, low = kind == 0 || kind == 5 ? 0.12 : 0.2;
  vec2 g = vec2((x - size.z) / size.y + 3.5, (q.y - low) / 0.6), f = fract(g), k = floor(vec2(f.x * 4.0, 5.0 - g.y * 5.0)); int n = int(floor(g.x)); float in_ = step(0.0, g.x) * step(g.x, 7.0) * step(0.0, g.y) * step(g.y, 1.0);
  int row = n < 0 || n > 6 ? 0 : n < 3 ? PLATE_ABC[int(mod(vPlate * float(1 + n * 2) + float(n), 8.0))] : n == 3 ? (kind == 1 || kind == 2 ? 0 : 448) : PLATE_123[int(mod(floor(vPlate * 0.37) * float(n) + vPlate + float(n), 10.0))];
  float ink = k.x < 2.5 && k.y >= 0.0 && k.y < 5.0 ? float((row >> (14 - int(k.y) * 3 - int(k.x))) & 1) : 0.0;
  vec3 blue = vec3(0.02, 0.07, 0.42), o = kind == 3 || (kind == 2 && vFront < 0.0) ? vec3(0.78, 0.50, 0.03) : c;
  o = mix(o, kind == 0 ? vec3(0.03, 0.05, 0.13) : kind == 4 ? vec3(0.01, 0.16, 0.06) : vec3(0.02), mix(ink * 0.92, 0.36, smoothstep(0.006, 0.016, w.x)) * in_);
  if (kind == 0) o = mix(o, vec3(0.10, 0.17, 0.42), kIn(abs(q.y - 0.86) - 0.055, w.y) * kIn(abs(q.x) - 0.1, w.x));
  if (kind == 1 || kind == 3) o = mix(o, blue, kIn(x + size.x - 0.042, w.x));
  if (kind == 5) o = mix(o, blue, kIn(0.8 - q.y, w.y));
  return mix(vec3(0.025), o, kIn(abs(q.x) - size.x, w.x));
}
`;
export const platesHere = { value: 0 };      // which kind, for every car there is
export function paneOn(sh) {
  sh.uniforms.uPlates = platesHere;
  sh.vertexShader = 'attribute vec3 aPane;\nvarying vec3 vPane;\nflat varying float vFront; flat varying float vPlate;\n' + sh.vertexShader.replace('vec3 transformed = position + aPos', `vPane = aPane; vFront = position.z > 0.0 ? 1.0 : -1.0; vPlate = 0.0;
#ifdef USE_INSTANCING
vPlate = floor(length(instanceMatrix[0].xyz) * 400.0 + 0.5) + floor(length(instanceMatrix[2].xyz) * 200.0 + 0.5);
#endif
if (aPane.z > 2.5) vPane.x += (aPos.z * kA + bPos.z * kB + cPos.z * kC) * 3.68; vec3 transformed = position + aPos`);
  sh.fragmentShader = 'varying vec3 vPane;\n' + FACE + sh.fragmentShader.replace('#include <color_fragment>', PANES).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + TRIM_ROUGH).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>' + TRIM_METAL).replace('radiance *= kShine;', 'radiance *= kShine * (1.0 + 1.4 * kGl);').replace('kMuch = 1.0;', 'kMuch = 1.0 - 0.3 * kGl;');
}
export function carMaterial(mat, range, trim = false) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uCarAt = range;
    sh.vertexShader = 'uniform vec2 uCarAt;\nattribute vec3 aPos;\nattribute vec3 aNor;\nattribute vec3 bPos;\nattribute vec3 bNor;\nattribute vec3 cPos;\nattribute vec3 cNor;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `float kA = 0.0, kB = 0.0, kC = 0.0;
        #ifdef USE_INSTANCING
          float kTall = length(instanceMatrix[1].xyz) / length(instanceMatrix[0].xyz), kSuv = step(${FROM.suv.toFixed(3)}, kTall), kPick = step(${FROM.pickup.toFixed(3)}, kTall); kC = step(${FROM.van.toFixed(3)}, kTall); kB = kPick - kC;
          kA = position.y > ${OVER.toFixed(3)} ? step(${FROM.taxi.toFixed(3)}, kTall) - kSuv : kSuv - kPick;
        #endif
        vec3 objectNormal = normal + aNor * kA + bNor * kB + cNor * kC;`)
      .replace('#include <begin_vertex>', `vec3 transformed = position + aPos * kA + bPos * kB + cPos * kC;
        #ifdef USE_INSTANCING
          float kCar = distance(instanceMatrix[3].xz, cameraPosition.xz); if (kCar < uCarAt.x || kCar >= uCarAt.y) transformed = vec3(0.0);
        #endif`);
    shineOn(sh); if (trim) paneOn(sh);
  };
  mat.customProgramCacheKey = () => (trim ? 'cartrim' : 'car');
  return mat;
}

// The nearest `max` of these cars within `reach` of (x, z), nearest first, and one more to tell where the last one stood
export const nearCars = (cars, x, z, reach, max = MAX) => { const out = []; for (const o of cars) { const d = Math.hypot(o.x - x, o.z - z); if (d < reach) out.push({ o, d }); } return out.sort((a, b) => a.d - b.d).slice(0, max + 1); };
export class NearCars {
  // cars: [{ x, z, m: its matrix, colour }]; paint, trim: carMaterial's, for the near range
  constructor(level, { body, dark, paint, trim }, cars, reach, few = null, wheels = 0) {
    this.cars = cars; this.reach = reach; this.few = few; this.at = null; const set = (g, mat, max = MAX) => { const o = new THREE.InstancedMesh(g, mat, max); o.count = 0; o.visible = false; o.frustumCulled = false; o.receiveShadow = true; o.name = 'nearCars'; o.userData.live = true; level.add(o); return o; };
    this.body = set(body, paint); this.dark = set(dark, trim); this.wheels = wheels ? set(wheelShape(), trim, wheels * 4) : null; this.body.setColorAt(0, new THREE.Color()); this.c = new THREE.Color(); this.size = new THREE.Vector3();
  }
  update(cam) {
    const p = cam.position; if (this.at && Math.hypot(p.x - this.at.x, p.z - this.at.z) < REPICK) return false; this.at = { x: p.x, z: p.z };
    const F = this.few, wide = F ? Math.max(F.reach, this.reach) : this.reach, got = nearCars(this.cars, p.x, p.z, wide + REPICK), reach = F && got.length > F.cars ? Math.min(wide, Math.max(this.reach, got[F.cars].d - REPICK)) : wide;
    const list = got.filter((o, i) => i < MAX && o.d < reach + REPICK), at = got.length > MAX ? Math.min(reach, got[MAX].d - REPICK) : reach;
    handOver(RANGE, at);
    list.forEach(({ o }, i) => { this.body.setMatrixAt(i, o.m); this.dark.setMatrixAt(i, o.m); this.body.setColorAt(i, this.c.setStyle(o.colour)); });
    for (const o of [this.body, this.dark]) { o.count = list.length; o.visible = !!list.length; o.instanceMatrix.needsUpdate = true; } this.body.instanceColor.needsUpdate = true;
    // the few right beside you: every part of their wheels (carwheel.js)
    const W = this.wheels; if (W) {
      let n = 0; for (const { o, d } of list) { if (d >= Math.min(at, WHEELS.REACH) || n >= W.instanceMatrix.count) break; const v = this.size.setFromMatrixScale(o.m), K = SHAPE[kindOf({ h: v.y, wid: v.x })] || SHAPE.sedan; n = placeWheels(W.instanceMatrix.array, n, o.m, K, WHEEL.z, WID, LEN); }
      W.count = n; W.visible = n > 0; W.instanceMatrix.needsUpdate = true;
    }
    return true;
  }
}
