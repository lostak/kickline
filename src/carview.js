// Cars you can walk up to. The nearest ones wear a proper body: rounded wings, real wheel arches with a round wheel in
// them, windows set between their posts, doors, mirrors, lamps that wrap round the corners. Past NEAR metres a car is the
// plain one it always was (render.js carGeometry), so a street full of them costs what it did.
//
// A tall car (its height for its width says so, the same for everyone) is an SUV: the same corners in another place,
// worked out in the shader, so both kinds are one draw. Unit size like the plain car: 1 wide, 1 high, 1 long, facing +z.
import * as THREE from '../vendor/three.module.min.js';

export const NEAR = { low: 0, medium: 16, high: 26 }, MAX = 28, REPICK = 3;   // m; cars at once; m the camera moves before they are chosen again
export const LEN = 4.6, WID = 1.82, HIGH = 1.5, WHEEL = { z: 1.426, r: 0.315 }, TALL = 0.89;      // metres; TALL: height over width from which it is an SUV
// which distances each of the two draws: of the parked cars, and of the ones that move
export const RANGE = { near: { value: new THREE.Vector2(0, 0) }, far: { value: new THREE.Vector2(0, 1e6) } }, MOVING = { near: { value: new THREE.Vector2(0, 0) }, far: { value: new THREE.Vector2(0, 1e6) } };
export const handOver = (R, at) => { R.near.value.set(0, at); R.far.value.set(at, 1e6); };
const ARCH = 0.385, V = (x, y, z) => new THREE.Vector3(x, y, z);

const along = (T, z) => { if (z >= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (z >= T[i][0]) { const [a, p] = T[i - 1], [b, q] = T[i]; return p + (q - p) * (a - z) / (a - b); } return T[T.length - 1][1]; };
const WIDE = [[2.3, 0.7], [2.27, 0.755], [2.18, 0.82], [2.0, 0.875], [1.7, 0.905], [1.2, 0.91], [-1.3, 0.91], [-1.8, 0.9], [-2.1, 0.87], [-2.22, 0.82], [-2.28, 0.76], [-2.3, 0.71]];   // half its width, nose to tail
const DECK = [[2.3, 0.815], [2.26, 0.85], [2.16, 0.885], [1.9, 0.93], [1.4, 0.98], [0.5, 1.015], [-1.5, 1.01], [-1.95, 0.985], [-2.16, 0.95], [-2.26, 0.905], [-2.3, 0.86]];        // bonnet, belt line, boot
const SILL = [[2.3, 0.33], [2.2, 0.27], [1.9, 0.25], [-1.9, 0.25], [-2.2, 0.28], [-2.3, 0.35]];
// posts and roof: where the windscreen starts, meets the roof, the roof's highest, its back edge, and the foot of the back window
const ROOF = { sedan: [[0.56, 1.0], [-0.02, 1.4], [-0.16, 1.455], [-0.45, 1.482], [-0.75, 1.48], [-1.0, 1.445], [-1.1, 1.405], [-1.56, 1.0]], suv: [[0.62, 1.0], [0.06, 1.4], [-0.1, 1.455], [-0.55, 1.482], [-1.2, 1.478], [-1.82, 1.445], [-1.92, 1.405], [-2.16, 0.98]] };
const cabX = (y) => 0.8 - (y - 1) * 0.27;                                      // the cabin leans in as it goes up

const arch = (z) => { const d = Math.min(Math.abs(z - WHEEL.z), Math.abs(z + WHEEL.z)); return d < ARCH ? WHEEL.r + Math.sqrt(ARCH * ARCH - d * d) : 0; };
// half of a slice across the lower body, sill to the middle of the top
function slice(z) {
  const w = along(WIDE, z), t = along(DECK, z), a = arch(z), b = Math.max(along(SILL, z), a), up = (y, k) => Math.max(y, a + k);
  return [[w - 0.05, b], [w - 0.008, up(b + 0.06, 0.012)], [w, up(0.56, 0.03)], [w - 0.012, up(0.75, 0.05)], [w - 0.055, t - 0.055], [w - 0.15, t], [w * 0.5, t + 0.018], [0, t + 0.024]];
}
// how wide the side is at (y, z): for what is laid on it
function sideX(y, z) { const S = slice(z); if (y <= S[0][1]) return S[0][0]; for (let i = 1; i < 6; i++) if (y <= S[i][1]) { const [x0, y0] = S[i - 1], [x1, y1] = S[i]; return x0 + (x1 - x0) * (y - y0) / Math.max(1e-6, y1 - y0); } return S[5][0]; }

class Part {
  constructor() { this.pos = []; this.col = []; }
  // three corners, turned to face the way `out` points
  tri(a, b, c, out, col) { const n = b.clone().sub(a).cross(c.clone().sub(a)); for (const p of n.dot(out) < 0 ? [a, c, b] : [a, b, c]) { this.pos.push(p.x, p.y, p.z); if (col) this.col.push(...col); } }
  quad(a, b, c, d, out, col) { this.tri(a, b, c, out, col); this.tri(a, c, d, out, col); }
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
const GLASS = C('#1a222b'), TYRE = C('#131313'), RIM = C('#a3a6ab'), WELL = C('#08080a'), HEAD = C('#e6e8ea'), TAIL = C('#9c1219'), AMBER = C('#b85a10'), GRILLE = C('#121316'), SEAM = C('#0d0e10'), PLATE = C('#d9dadb'), PLASTIC = C('#1b1c1e');

// one of the two kinds, in metres: { paint, dark: Part }
function build(kind) {
  const paint = new Part(), dark = new Part(), up = V(0, 1, 0), R = ROOF[kind];
  // ---- the lower body: slices from nose to tail, closer together over the wheels
  const Z = [2.3, 2.26, 2.16, 1.99]; for (const c of [WHEEL.z, -WHEEL.z]) { Z.push(c + ARCH + 0.002, c - ARCH - 0.002); for (let k = 0; k <= 10; k++) Z.push(c + (ARCH - 1e-4) * Math.cos(k / 10 * Math.PI)); if (c > 0) Z.push(0.6, -0.5); } Z.push(-1.95, -2.14, -2.25, -2.3);
  Z.sort((a, b) => b - a);
  paint.both((s, at) => {
    const rows = Z.map((z) => slice(z).map(([x, y]) => at(x, y, z)));
    for (let i = 1; i < rows.length; i++) for (let j = 1; j < 8; j++) { const mid = rows[i][j].clone().add(rows[i - 1][j]).add(rows[i][j - 1]).add(rows[i - 1][j - 1]).multiplyScalar(0.25); paint.quad(rows[i - 1][j - 1], rows[i][j - 1], rows[i][j], rows[i - 1][j], V(mid.x, mid.y - 0.55, 0), null); }
    for (const [r, d] of [[rows[0], 1], [rows[rows.length - 1], -1]]) for (let j = 1; j < 8; j++) paint.quad(r[j - 1], r[j], V(0, r[j].y, r[j].z), V(0, r[j - 1].y, r[j - 1].z), V(0, 0, d));
  });
  // ---- the cabin, all in paint; the glass is laid on it
  paint.both((s, at) => {
    const rows = R.map(([z, y]) => [at(cabX(0.96), 0.96, z), at(cabX(y - 0.045), Math.max(0.965, y - 0.045), z), at(cabX(y) - 0.065, y, z), at(0, y + 0.012, z)]);
    for (let i = 1; i < rows.length; i++) for (let j = 1; j < 4; j++) { const [p, q] = [rows[i - 1], rows[i]], out = j === 1 ? V(s, 0.27, 0) : V(0, Math.abs(R[i][0] - R[i - 1][0]), (R[i][1] - R[i - 1][1]) * -Math.sign(R[i][0] - R[i - 1][0]) * -1); paint.quad(p[j - 1], q[j - 1], q[j], p[j], out); }
  });
  // front and back window: on the slope between two points of the roof line
  const pane = (a, b, t0, t1, w0, w1) => {
    const d = V(0, b[1] - a[1], b[0] - a[0]), n = V(0, Math.abs(d.z), Math.abs(d.y) * (a[0] > b[0] ? 1 : -1)).normalize(), at = (t, x) => V(x, a[1] + d.y * t + 0.012 + n.y * 0.006, a[0] + d.z * t + n.z * 0.006);
    dark.quad(at(t0, -w0), at(t0, w0), at(t1, w1), at(t1, -w1), n, GLASS);
  };
  pane(R[0], R[1], 0.1, 0.96, 0.7, 0.63); pane(R[7], R[6], 0.16, 0.95, 0.68, 0.62);
  const suv = kind === 'suv', on = (s, z, y, k = 0.006) => V(s * (cabX(y) + k), y, z), aZ = (y) => R[0][0] + (R[1][0] - R[0][0]) * (y - R[0][1]) / (R[1][1] - R[0][1]) - 0.09, cZ = (y) => R[7][0] + (R[6][0] - R[7][0]) * (y - R[7][1]) / (R[6][1] - R[7][1]) + (suv ? 0.12 : 0.17);
  for (const s of [-1, 1]) {
    const n = V(s, 0.27, 0), lo = 1.035, hi = 1.385, win = (z0, z1, z2, z3) => dark.quad(on(s, z0, lo), on(s, z1, hi), on(s, z2, hi), on(s, z3, lo), n, GLASS);
    win(aZ(lo), aZ(hi), -0.44, -0.44); win(-0.5, -0.5, suv ? -1.18 : cZ(hi), suv ? -1.22 : cZ(lo)); if (suv) win(-1.28, -1.24, cZ(hi), cZ(lo)); else dark.quad(on(s, cZ(lo), lo), on(s, cZ(lo), lo), on(s, cZ(hi), hi), on(s, cZ(hi), hi), n, GLASS);
    // doors, their handles, the black sill, a mirror
    const on2 = (z, y, k = 0.004) => V(s * (sideX(y, z) + k), y, z), side = V(s, 0, 0);
    for (const z of [0.7, -0.47, suv ? -1.24 : -1.0]) for (const [y0, y1] of [[z < -0.9 ? 0.72 : 0.34, 0.75], [0.75, 0.95], [0.95, 1.0]]) dark.quad(on2(z + 0.006, y0), on2(z - 0.006, y0), on2(z - 0.006, y1), on2(z + 0.006, y1), side, SEAM);
    for (const z of [-0.3, -1.06]) dark.quad(on2(z + 0.085, 0.845, 0.018), on2(z - 0.085, 0.845, 0.018), on2(z - 0.085, 0.872, 0.014), on2(z + 0.085, 0.872, 0.014), side, PLASTIC);
    dark.quad(on2(1.02, 0.25), on2(-1.02, 0.25), on2(-1.02, 0.315), on2(1.02, 0.315), side, PLASTIC);
    const m = (x, y, z) => V(s * x, y, z), M = [[0.78, 1.0], [0.985, 1.02], [0.985, 1.13], [0.8, 1.12]];
    paint.quad(...M.map(([x, y]) => m(x, y, 0.5 - (x - 0.78) * 0.35)), V(0, 0, 1)); dark.quad(...M.map(([x, y]) => m(x, y, 0.4)), V(0, 0, -1), GLASS); for (const [i, o] of [[1, V(s, 0, 0)], [2, V(0, 1, 0)], [0, V(0, -1, 0)]]) { const [p, q] = [M[i], M[(i + 1) % 4]]; paint.quad(m(...p, 0.5 - (p[0] - 0.78) * 0.35), m(...q, 0.5 - (q[0] - 0.78) * 0.35), m(...q, 0.4), m(...p, 0.4), o); }
  }
  for (const [a, b] of [[2.24, 1.83], [1.03, -1.03], [-1.83, -2.24]]) dark.quad(V(-0.8, 0.3, a), V(0.8, 0.3, a), V(0.8, 0.3, b), V(-0.8, 0.3, b), up, WELL);        // (no daylight through it from under)
  // ---- lamps, grille, bumpers, plates: bands laid round the corners
  const band = (path, y0, y1, col, k = 0.006) => { for (const s of [-1, 1]) for (let i = 1; i < path.length; i++) { const P = ([x, z], y) => (x == null ? V(s * (sideX(y, z) + k), y, z + Math.sign(z) * k) : V(s * x, y, z + Math.sign(z) * k)), a = path[i - 1], b = path[i], m = P(a, y0).add(P(b, y0)); dark.quad(P(a, y0), P(b, y0), P(b, y1), P(a, y1), V(m.x * 0.6, 0, m.z * 0.6), col); } };
  band([[0.4, 2.3], [null, 2.3], [null, 2.26], [null, 2.16], [null, 1.99]], 0.66, 0.748, HEAD); band([[0, 2.3], [0.36, 2.3]], 0.6, 0.748, GRILLE); band([[0, 2.3], [0.6, 2.3]], 0.36, 0.5, GRILLE);
  band([[0.42, -2.3], [null, -2.3], [null, -2.25], [null, -2.14], [null, -2.02]], 0.68, 0.79, TAIL); band([[0, -2.3], [0.62, -2.3]], 0.36, 0.45, PLASTIC); band([[0, -2.3], [0.26, -2.3]], 0.52, 0.63, PLATE); band([[0, 2.3], [0.26, 2.3]], 0.51, 0.6, PLATE, 0.012);
  band([[null, 1.985], [null, 1.93]], 0.68, 0.735, AMBER);
  // ---- wheels: tread, wall, a rim with five spokes over the dark behind it; and the arch they turn in
  for (const s of [-1, 1]) for (const c of [WHEEL.z, -WHEEL.z]) {
    const r = WHEEL.r, x1 = 0.875, side = V(s, 0, 0), P = (a, k, x) => V(s * x, WHEEL.r + Math.sin(a) * k, c + Math.cos(a) * k), N = 16;
    for (let i = 0; i < N; i++) {
      const a = i / N * 6.28319, b = (i + 1) / N * 6.28319, o = V(0, Math.sin((a + b) / 2), Math.cos((a + b) / 2));
      dark.quad(P(a, r, 0.66), P(b, r, 0.66), P(b, r, x1 - 0.015), P(a, r, x1 - 0.015), o, TYRE); dark.quad(P(a, r, x1 - 0.015), P(b, r, x1 - 0.015), P(b, r * 0.72, x1), P(a, r * 0.72, x1), side, TYRE);
      dark.quad(P(a, r * 0.72, x1), P(b, r * 0.72, x1), P(b, r * 0.62, x1 - 0.012), P(a, r * 0.62, x1 - 0.012), side, RIM); if (i > 1) dark.tri(P(0, r * 0.62, x1 - 0.05), P(i / N * 6.28319, r * 0.62, x1 - 0.05), P((i - 1) / N * 6.28319, r * 0.62, x1 - 0.05), side, WELL);
    }
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28319 + 0.3; dark.quad(P(a - 0.45, r * 0.16, x1 - 0.004), P(a + 0.45, r * 0.16, x1 - 0.004), P(a + 0.13, r * 0.65, x1 - 0.012), P(a - 0.13, r * 0.65, x1 - 0.012), side, RIM); dark.tri(P(a - 0.628, r * 0.17, x1), P(a + 0.628, r * 0.17, x1), P(a, 0, x1), side, RIM); }
    for (let i = 0; i < 8; i++) { const a = -0.17 + i / 8 * 3.4816, b = -0.17 + (i + 1) / 8 * 3.4816, w = along(WIDE, c) - 0.05, Q = (t, x) => V(s * x, WHEEL.r + Math.sin(t) * ARCH, c + Math.cos(t) * ARCH); dark.quad(Q(a, w), Q(b, w), Q(b, 0.5), Q(a, 0.5), V(0, -Math.sin((a + b) / 2), -Math.cos((a + b) / 2)), WELL); dark.tri(V(s * 0.5, WHEEL.r, c), Q(a, 0.5), Q(b, 0.5), side, WELL); }
  }
  return { paint, dark };
}

// corners that are the same in everything, once: the card works each out once instead of up to six times
export function indexed(g) {
  const A = Object.entries(g.attributes), n = g.attributes.position.count, seen = new Map(), idx = [], keep = [];
  for (let i = 0; i < n; i++) { let key = ''; for (const [, { array: a }] of A) key += (Math.round(a[i * 3] * 2000) + 8192) * 268435456 + (Math.round(a[i * 3 + 1] * 2000) + 8192) * 16384 + Math.round(a[i * 3 + 2] * 2000) + 8192 + '|'; let k = seen.get(key); if (k === undefined) { k = keep.length; seen.set(key, k); keep.push(i); } idx.push(k); }
  for (const [name, a] of A) { const o = new Float32Array(keep.length * 3); keep.forEach((i, k) => o.set(a.array.subarray(i * 3, i * 3 + 3), k * 3)); g.setAttribute(name, new THREE.BufferAttribute(o, 3)); }
  g.setIndex(idx); return g;
}
// both kinds as one: the sedan's corners, and how far each moves for the SUV (aPos, aNor)
// It takes a moment, so render.js does a step of it a frame once you are in a park: warmCars() says when it is ready.
let made = null, work = null;
export function warmCars() { if (made) return true; work = work || shape(); const q = work.next(); if (q.done) { made = q.value; work = null; } return !!made; }
export function carShape() { while (!warmCars()); return made; }
function* shape() {
  const A = build('sedan'); yield; const B = build('suv'), out = {};
  for (const k of ['paint', 'dark']) {
    yield;
    // smoothed at real size, then squeezed into the unit car, normals the other way about
    const p = A[k].pos, q = B[k].pos, n = softNormals(p); yield; const m = softNormals(q); yield; const g = new THREE.BufferGeometry(), size = [WID, HIGH, LEN], unit = (a) => Float32Array.from(a, (v, i) => v / size[i % 3]);
    const tilt = (a) => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i += 3) { const v = [0, 1, 2].map((c) => a[i + c] * size[c]), l = Math.hypot(...v) || 1; o.set(v.map((c) => c / l), i); } return o; };
    const P = unit(p), Q = unit(q), n1 = tilt(n), m1 = tilt(m);
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n1, 3));
    g.setAttribute('aPos', new THREE.BufferAttribute(Q.map((v, i) => v - P[i]), 3)); g.setAttribute('aNor', new THREE.BufferAttribute(m1.map((v, i) => v - n1[i]), 3));
    if (k === 'dark') g.setAttribute('color', new THREE.Float32BufferAttribute(A[k].col, 3));
    out[k === 'paint' ? 'body' : k] = indexed(g);
  }
  return out;
}

// The same material for near and far cars: it leaves out the ones at the other's distances, and shapes the tall ones.
export function carMaterial(mat, range) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uCarAt = range;
    sh.vertexShader = 'uniform vec2 uCarAt;\nattribute vec3 aPos;\nattribute vec3 aNor;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `float kTall = 0.0;
        #ifdef USE_INSTANCING
          kTall = step(${TALL.toFixed(3)} * length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
        #endif
        vec3 objectNormal = normal + aNor * kTall;`)
      .replace('#include <begin_vertex>', `vec3 transformed = position + aPos * kTall;
        #ifdef USE_INSTANCING
          float kCar = distance(instanceMatrix[3].xz, cameraPosition.xz); if (kCar < uCarAt.x || kCar >= uCarAt.y) transformed = vec3(0.0);
        #endif`);
  };
  mat.customProgramCacheKey = () => 'car';
  return mat;
}

// The nearest `max` of these cars within `reach` of (x, z), nearest first, and one more to tell where the last one stood
export const nearCars = (cars, x, z, reach, max = MAX) => { const out = []; for (const o of cars) { const d = Math.hypot(o.x - x, o.z - z); if (d < reach) out.push({ o, d }); } return out.sort((a, b) => a.d - b.d).slice(0, max + 1); };
export class NearCars {
  // cars: [{ x, z, m: its matrix, colour }]; paint, trim: carMaterial's, for the near range
  constructor(level, { body, dark, paint, trim }, cars, reach) {
    this.cars = cars; this.reach = reach; this.at = null; const set = (g, mat) => { const o = new THREE.InstancedMesh(g, mat, MAX); o.count = 0; o.visible = false; o.frustumCulled = false; o.receiveShadow = true; o.name = 'nearCars'; o.userData.live = true; level.add(o); return o; };
    this.body = set(body, paint); this.dark = set(dark, trim); this.body.setColorAt(0, new THREE.Color()); this.c = new THREE.Color();
  }
  update(cam) {
    const p = cam.position; if (this.at && Math.hypot(p.x - this.at.x, p.z - this.at.z) < REPICK) return false; this.at = { x: p.x, z: p.z };
    const got = nearCars(this.cars, p.x, p.z, this.reach + REPICK), list = got.slice(0, MAX), at = got.length > MAX ? Math.min(this.reach, got[MAX].d - REPICK) : this.reach;
    handOver(RANGE, at);
    list.forEach(({ o }, i) => { this.body.setMatrixAt(i, o.m); this.dark.setMatrixAt(i, o.m); this.body.setColorAt(i, this.c.setStyle(o.colour)); });
    for (const o of [this.body, this.dark]) { o.count = list.length; o.visible = !!list.length; o.instanceMatrix.needsUpdate = true; } this.body.instanceColor.needsUpdate = true; return true;
  }
}
