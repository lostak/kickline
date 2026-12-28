// The shape of a motor scooter (scooters.js), and what it is painted with: one mesh, its own paint where a part has none of its own.
// Three of them: near you; one with a fifth of the faces for farther off (inview.js takes that where the scooter is small), which is
// what Low has near you; and for Low a last one of a hundred triangles down the street.
import * as THREE from '../vendor/three.module.min.js';
import { MOPED } from './scooters.js';
import { soft } from './trafficview.js';
import { CLEAR } from './peopleview.js';
import { byInk, clothe, matter, ofParts } from './matter.js';

export const AXLES = { rear: -0.6, front: 0.62, wheel: 0.235 };      // m ahead of its middle; how big a wheel is, tire and all
export const LAMPS = { front: [0.49, 0.92], rear: [-0.86, 0.6] };    // [ahead of its middle, up], m
const PAINT = null, DARK = [0.018, 0.018, 0.02], PLASTIC = [0.05, 0.05, 0.054], STEEL = [0.42, 0.43, 0.45], GLASS = [0.8, 0.8, 0.76], RED = [0.42, 0.012, 0.012], AMBER = [0.6, 0.2, 0.015], PLATE = [0.6, 0.6, 0.56], SEAT = [0.035, 0.03, 0.03];
/** As plain numbers, z ahead, y up from the street, x to its left: { pos, nor, col, own (1: the scooter's own paint), idx }. fine: all of it; box: a case behind the seat; stand: it is parked, on its stand */
export function scooterShape(fine = true, box = false, stand = true) {
  const G = { pos: [], nor: [], col: [], own: [], idx: [] };
  // faces between points; every corner looks the way its faces do, put together
  const part = (P, F, c) => {
    const o = G.own.length, N = P.map(() => [0, 0, 0]);
    for (const f of F) { const [a, b, d] = f.map((i) => P[i]), u = b.map((v, k) => v - a[k]), w = d.map((v, k) => v - a[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (const i of f) for (let k = 0; k < 3; k++) N[i][k] += n[k]; G.idx.push(o + f[0], o + f[1], o + f[2]); }
    P.forEach((p, i) => { const l = Math.hypot(...N[i]) || 1; G.pos.push(...p); G.nor.push(...N[i].map((v) => v / l)); G.col.push(...(c || [1, 1, 1])); G.own.push(c ? 0 : 1); });
  };
  // a body from section to section: rows of rings, all with as many corners, closed at both ends
  const hull = (R, c) => {
    const n = R[0].length, P = R.flat(), F = []; for (let i = 1; i < R.length; i++) for (let k = 0; k < n; k++) { const a = (i - 1) * n + k, b = (i - 1) * n + (k + 1) % n, d = a + n, e = b + n; F.push([a, b, e], [a, e, d]); }
    for (const [r, s] of [[0, 1], [R.length - 1, 0]]) { const m = P.length; P.push([0, 1, 2].map((k) => R[r].reduce((t, p) => t + p[k], 0) / n)); for (let k = 0; k < n; k++) F.push(s ? [m, r * n + (k + 1) % n, r * n + k] : [m, r * n + k, r * n + (k + 1) % n]); }
    part(P, F, c);
  };
  // sections across it, from the back to the front or the other way: [z, middle's y, half its width, half its height], rounded like a box with soft corners
  const n = fine ? 12 : 6, soft = (v) => Math.sign(v) * Math.abs(v) ** 0.72;
  const body = (S, c, x = 0) => hull((S[0][0] > S[1][0] ? S.slice().reverse() : S).map(([z, y, w, h, back = 0]) => [...Array(n)].map((_, k) => { const a = (k + 0.5) / n * Math.PI * 2, u = soft(Math.cos(a)), v = soft(Math.sin(a)); return [x + u * w, y + v * h, z - v * back]; })), c);
  const tube = (P, r, c, m = fine ? 6 : 3) => hull(P.map((p, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], d = b.map((v, k) => v - a[k]), l = Math.hypot(...d), t = d.map((v) => v / l), h = Math.abs(t[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0];
    let u = [t[1] * h[2] - t[2] * h[1], t[2] * h[0] - t[0] * h[2], t[0] * h[1] - t[1] * h[0]]; const ul = Math.hypot(...u); u = u.map((v) => v / ul); const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]], q = Array.isArray(r) ? r[i] : r;
    return [...Array(m)].map((_, k) => { const g = k / m * Math.PI * 2; return p.map((v, e) => v + (u[e] * Math.cos(g) + w[e] * Math.sin(g)) * q); });
  }), c);
  const block = (x, y, z, sx, sy, sz, c, tilt = 0) => { const P = []; for (const k of [-1, 1]) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.push([x + i * sx / 2, y + j * sy / 2, z + k * sz / 2 - j * sy / 2 * tilt]); for (const f of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]]) { const q = f.map((i) => P[i]); part(q, [[0, 1, 2], [0, 2, 3]], c); } };
  // (far down the street, on Low: what is left of it a few points high)
  if (fine === null) {
    for (const z of [AXLES.rear, AXLES.front]) { const R = AXLES.wheel, D = [...Array(6)].map((_, i) => [Math.cos(i / 6 * 6.28319) * R, Math.sin(i / 6 * 6.28319) * R]); part([-0.05, 0.05].flatMap((x) => D.map(([y, w]) => [x, R + y, z + w])), D.flatMap((_, i) => { const j = (i + 1) % 6; return [[i, j, j + 6], [i, j + 6, i + 6]]; }).concat([1, 2, 3, 4].flatMap((i) => [[0, i + 1, i], [6, 6 + i, 7 + i]])), DARK); }
    block(0, 0.55, -0.51, 0.3, 0.38, 0.74, PAINT); block(0, 0.79, -0.38, 0.24, 0.09, 0.76, SEAT); block(0, 0.63, 0.41, 0.34, 0.62, 0.1, PAINT, 0.2); block(0, 0.31, 0.12, 0.3, 0.07, 0.56, PAINT); block(0, 1.0, 0.31, 0.64, 0.05, 0.06, DARK); if (box) block(0, 0.99, -0.9, 0.38, 0.29, 0.36, PLASTIC); return G;
  }
  // the wheels: a fat tire, a pale rim with a dark middle
  for (const [z, w] of [[AXLES.rear, 0.055], [AXLES.front, 0.048]]) {
    const R = AXLES.wheel, m = fine ? 20 : 9, round = (r, x) => [...Array(m)].map((_, i) => { const a = i / m * Math.PI * 2; return [x, R + Math.cos(a) * r, z + Math.sin(a) * r]; }); hull((fine ? [[0.135, -w], [R - 0.02, -w], [R, -w * 0.45], [R, w * 0.45], [R - 0.02, w], [0.135, w]] : [[R - 0.01, -w], [R, 0], [R - 0.01, w]]).map(([r, x]) => round(r, x)), DARK);
    for (const s of [1, -1]) { const d = round(fine ? 0.14 : 0.12, s * (w + 0.002)), c = [s * (w - (fine ? 0.012 : -0.004)), R, z]; part([...d, c], d.map((_, i) => (s > 0 ? [i, (i + 1) % m, m] : [(i + 1) % m, i, m])), fine ? STEEL : STEEL.map((v) => v * 0.55)); }
  }
  // the back: from under the seat over the rear wheel to the tail, and the engine beside the wheel
  body(!fine ? [[-0.15, 0.52, 0.14, 0.21], [-0.45, 0.6, 0.19, 0.17], [-0.84, 0.69, 0.1, 0.06]] : [[-0.13, 0.5, 0.115, 0.2, -0.02], [-0.2, 0.55, 0.165, 0.2], [-0.42, 0.6, 0.19, 0.17], [-0.66, 0.65, 0.165, 0.12], [-0.84, 0.69, 0.1, 0.06]], PAINT);
  if (fine) body([[-0.12, 0.27, 0.05, 0.07], [-0.3, 0.27, 0.085, 0.1], [-0.6, 0.26, 0.075, 0.09], [-0.72, 0.26, 0.05, 0.06]], PLASTIC, 0.115);
  // the seat, a step up for who sits behind
  body(!fine ? [[0.02, 0.76, 0.09, 0.035], [-0.4, 0.785, 0.145, 0.05], [-0.8, 0.81, 0.08, 0.03]] : [[0.04, 0.755, 0.075, 0.03], [-0.08, 0.77, 0.125, 0.045], [-0.34, 0.775, 0.145, 0.045], [-0.44, 0.8, 0.14, 0.05], [-0.72, 0.815, 0.115, 0.045], [-0.8, 0.81, 0.07, 0.025]], SEAT);
  // where the feet stand, and the shield before the legs: paint in front, dark behind
  body(!fine ? [[0.4, 0.33, 0.14, 0.045], [-0.16, 0.3, 0.16, 0.045]] : [[0.4, 0.33, 0.13, 0.045], [0.3, 0.3, 0.165, 0.035], [-0.02, 0.29, 0.165, 0.035], [-0.16, 0.32, 0.13, 0.06]], PAINT); if (fine) block(0, 0.334, 0.13, 0.27, 0.012, 0.36, PLASTIC);
  {
    const H = fine ? [[0.31, 0.12, 0.46], [0.42, 0.165, 0.46], [0.6, 0.2, 0.43], [0.76, 0.195, 0.395], [0.88, 0.14, 0.365], [0.95, 0.08, 0.35]] : [[0.31, 0.13, 0.46], [0.6, 0.2, 0.43], [0.95, 0.09, 0.35]], m = fine ? 6 : 2;
    for (const [c, s, back] of [[PAINT, 1, 0], [PLASTIC, -1, 0.02]]) { const P = [], F = []; for (const [y, w, z] of H) for (let i = 0; i <= m; i++) { const u = i / m * 2 - 1; P.push([u * w, y, z + 0.085 * (1 - u * u) - back]); } for (let j = 1; j < H.length; j++) for (let i = 0; i < m; i++) { const a = (j - 1) * (m + 1) + i, b = a + 1, d = a + m + 1, e = d + 1; F.push(...(s > 0 ? [[a, b, e], [a, e, d]] : [[a, e, b], [a, d, e]])); } part(P, F, c); }
  }
  // the fork and the mudguard over the front wheel
  tube([[0, 0.93, 0.375], [0, 0.42, 0.55]], 0.03, PLASTIC); if (fine) for (const s of [1, -1]) tube([[0.062 * s, 0.46, 0.545], [0.066 * s, AXLES.wheel, AXLES.front]], 0.016, STEEL);
  { const A = fine ? [-1.15, -0.7, -0.2, 0.3, 0.8] : [-1.1, -0.1, 0.8], R = AXLES.wheel; hull(A.map((a) => { const c = Math.cos(a), s = Math.sin(a), at = (x, r) => [x, R + c * r, AXLES.front + s * r]; return [at(-0.07, R - 0.01), at(-0.055, R + 0.035), at(0, R + 0.055), at(0.055, R + 0.035), at(0.07, R - 0.01), at(0, R + 0.02)].reverse(); }), PAINT); }
  // the handlebar in its cover, the lamp in it, grips, mirrors
  body(fine ? [[0.27, 0.97, 0.07, 0.03], [0.33, 0.985, 0.12, 0.05], [0.42, 0.95, 0.105, 0.06], [0.465, 0.93, 0.065, 0.045]] : [[0.27, 0.97, 0.1, 0.04], [0.465, 0.94, 0.08, 0.05]], PAINT); if (fine) body([[0.455, 0.925, 0.058, 0.04], [0.49, 0.92, 0.035, 0.025]], GLASS); else block(0, 0.93, 0.465, 0.1, 0.07, 0.03, GLASS);
  for (const s of [1, -1]) {
    tube(fine ? [[0.09 * s, 0.985, 0.33], [0.22 * s, 1.0, 0.31], [0.34 * s, 1.0, 0.265]] : [[0.09 * s, 0.985, 0.33], [0.34 * s, 1.0, 0.27]], fine ? [0.016, 0.016, 0.018] : 0.017, DARK);
    if (fine) { tube([[0.19 * s, 1.0, 0.315], [0.225 * s, 1.09, 0.33], [0.255 * s, 1.15, 0.325]], 0.006, DARK, 4); tube([[0.22 * s, 1.01, 0.345], [0.33 * s, 1.005, 0.325]], 0.006, STEEL, 4); block(0.142 * s, 0.82, 0.452, 0.05, 0.035, 0.03, AMBER); }
    if (fine) body([[0.335, 1.165, 0.05, 0.034], [0.315, 1.165, 0.052, 0.036]], DARK, 0.262 * s);
  }
  // behind: the lamp, the plate on its flap, a rail to hold on to; the exhaust on the right
  if (fine) body([[-0.8, 0.655, 0.07, 0.035], [-0.865, 0.65, 0.05, 0.025]], RED); else block(0, 0.65, -0.835, 0.12, 0.06, 0.05, RED); block(0, 0.46, -0.862, 0.13, 0.1, 0.008, PLATE, 0.35);
  if (fine) { block(0, 0.52, -0.845, 0.09, 0.2, 0.012, PLASTIC, 0.35); for (const s of [1, -1]) { block(0.095 * s, 0.655, -0.8, 0.035, 0.035, 0.04, AMBER); tube([[0.125 * s, 0.77, -0.55], [0.14 * s, 0.815, -0.74], [0.05 * s, 0.84, -0.87], [0, 0.84, -0.88]], 0.011, STEEL, 5); } }
  tube(fine ? [[-0.12, 0.24, -0.25], [-0.135, 0.27, -0.5], [-0.14, 0.31, -0.62], [-0.14, 0.33, -0.86]] : [[-0.12, 0.24, -0.25], [-0.14, 0.33, -0.86]], fine ? [0.02, 0.045, 0.05, 0.042] : 0.045, PLASTIC); if (fine) block(-0.187, 0.31, -0.66, 0.006, 0.06, 0.26, STEEL);
  // the stand it rests on
  if (fine && stand) for (const s of [1, -1]) tube([[0.08 * s, 0.24, -0.2], [0.15 * s, 0.012, -0.29]], 0.011, STEEL, 4);
  if (box) { block(0, 0.835, -0.84, 0.12, 0.07, 0.3, PLASTIC); body(!fine ? [[-0.72, 1.0, 0.19, 0.145], [-1.08, 1.0, 0.19, 0.145]] : [[-0.72, 1.0, 0.17, 0.13], [-0.78, 1.0, 0.2, 0.15], [-1.02, 1.0, 0.2, 0.15], [-1.08, 1.0, 0.17, 0.13]], PLASTIC); if (fine) block(0, 0.96, -1.083, 0.2, 0.03, 0.006, RED); }
  return G;
}
const madeOf = byInk([[...DARK, 'rubber'], [...PLASTIC, 'plastic'], [...STEEL, 'silver'], [...SEAT, 'leather'], [...PLATE, 'enamel']]);     // (what else there is, is a lamp)
/** The shape for three, with the next simpler one for farther off; fine false: from the simple one on; null: the last of them */
export function scooterGeometry(fine = true, box = false, stand = true) {
  const S = scooterShape(fine, box, stand), g = new THREE.BufferGeometry(); g.setIndex(S.idx); for (const [k, a, n] of [['position', S.pos, 3], ['normal', S.nor, 3], ['aCol', S.col, 3], ['aPaint', S.own, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
  clothe(g, (i) => (S.own[i] ? 'enamel' : madeOf(S.col[i * 3], S.col[i * 3 + 1], S.col[i * 3 + 2]) || 'lens'));
  if (fine !== null && stand) { g.userData.far = scooterGeometry(fine ? false : null, box); g.userData.points = fine ? 60 : 16; } return g;
}
export function scooterMaterial() {
  const mat = ofParts(matter('carpaint', { color: 0xffffff }));
  mat.onBeforeCompile = (sh) => {
    // (three gives an instance's color to `vColor`; here only the painted parts take it)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPaint; attribute vec3 aCol; varying vec3 vScoot;').replace('#include <color_vertex>', '#include <color_vertex>\n  vScoot = aPaint > 0.5 ? instanceColor.rgb : aCol; vColor = vColor * 0.0 + 1.0;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vScoot;').replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= vScoot;');
  };
  mat.customProgramCacheKey = () => 'scooters'; return mat;
}
/** Where one stands, as a matrix: q from scooters.js, y the street under it, slope: [x, y, z] straight up from it; leans to its left about its wheels */
export function scooterAt(m, q, y, up = [0, 1, 0]) {
  const s = Math.sin(q.lean || 0), c = Math.cos(q.lean || 0), F = [q.dx, 0, q.dz], d = F[0] * up[0] + F[2] * up[2]; let f = [F[0] - up[0] * d, -up[1] * d, F[2] - up[2] * d]; const l = Math.hypot(...f); f = f.map((v) => v / l);
  const X = [up[1] * f[2] - up[2] * f[1], up[2] * f[0] - up[0] * f[2], up[0] * f[1] - up[1] * f[0]], x = X.map((v, k) => v * c - up[k] * s), u = up.map((v, k) => v * c + X[k] * s);
  return m.set(x[0], u[0], f[0], q.x, x[1], u[1], f[1], y, x[2], u[2], f[2], q.z, 0, 0, 0, 1);
}

/** As w of astride() (scooters.js) stands, k times as big: climbing its hill, leaning into its bend. For the scooter and for whoever sits on it */
export function rideAt(m, w, k, up = 0) {
  const u = w.rise, h = Math.sqrt(1 - u * u), s = w.tilt || 0, c = Math.sqrt(1 - s * s), X = [w.dz, 0, -w.dx], U = [-w.dx * u, h, -w.dz * u], x = X.map((v, i) => (v * c - U[i] * s) * k), y = U.map((v, i) => (v * c + X[i] * s) * k);
  return m.set(x[0], y[0], w.dx * h * k, w.x, x[1], y[1], u * k, w.y + up, x[2], y[2], w.dz * h * k, w.z, 0, 0, 0, 1);
}
/** The ones that are ridden: near you, farther off, each with a case or without; and their lamps */
export class ScooterView {
  constructor({ fine = true, max = MOPED.most } = {}) {
    this.max = max; const mat = scooterMaterial();
    const make = (f, box) => { const mesh = new THREE.InstancedMesh(scooterGeometry(f, box, false), mat, max); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.name = 'scooters'; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.count = 0; mesh.visible = false; for (let i = 0; i < max; i++) mesh.setColorAt(i, new THREE.Color()); return { mesh, names: [], n: 0 }; };
    this.sets = (fine ? [true, false] : [false]).map((f) => [make(f, false), make(f, true)]); this.ready = false; this.m = new THREE.Matrix4(); this.c = new THREE.Color();
    const L = this.lamps = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: soft((x, y) => Math.max(0, 1 - Math.hypot(x, y)) ** 2 * 1.3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true, fog: false }), max * 2);
    L.frustumCulled = false; L.visible = false; L.renderOrder = 6; L.name = 'scooterLamps'; L.count = 0; L.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < max * 2; i++) L.setColorAt(i, new THREE.Color()); this.meshes = [...this.sets.flat().map((o) => o.mesh), L];
  }
  /** riding: from astride(); night: 0 by day .. 1 after dark; eye: where it is seen from. They ride with the lamp on by day too, and the brake light shows then as well */
  update(riding, night = 0, eye = null) {
    const { m, c, sets, lamps } = this, n = Math.min(this.max, riding.length), A = lamps.instanceMatrix.array; let L = 0; for (const o of sets.flat()) o.n = 0;
    for (let i = 0; i < n; i++) {
      const w = riding[i], far = eye && (w.x - eye.x) ** 2 + (w.z - eye.z) ** 2 > CLEAR * CLEAR, o = sets[far ? sets.length - 1 : 0][w.box ? 1 : 0], j = o.n++; o.mesh.setMatrixAt(j, rideAt(m, w, w.scale * w.grow));
      if (o.names[j] !== w.colour) { o.names[j] = w.colour; o.mesh.setColorAt(j, c.setStyle(w.colour)); o.mesh.instanceColor.needsUpdate = true; }
      const white = 0.25 + 0.7 * night, red = Math.max(w.brake ? 1 : 0, 0.4 * night); for (const [[z, y], size, g, r] of [[LAMPS.front, 0.42, 0.03, white], [LAMPS.rear, 0.34, -0.05, red]]) {
        if (r < 0.02) continue; const e = m.elements, q = size * w.grow, zz = z + g, o = L * 16; A.fill(0, o, o + 16); A[o] = w.dz * q; A[o + 2] = -w.dx * q; A[o + 5] = q; A[o + 8] = w.dx; A[o + 10] = w.dz; A[o + 15] = 1; for (let k = 0; k < 3; k++) A[o + 12 + k] = e[4 + k] * y + e[8 + k] * zz + e[12 + k];
        lamps.setColorAt(L++, g > 0 ? c.setRGB(r, r * 0.95, r * 0.82) : c.setRGB(r, r * 0.09, r * 0.05));
      }
    }
    lamps.count = L; lamps.visible = this.ready && L > 0; if (L) lamps.instanceMatrix.needsUpdate = lamps.instanceColor.needsUpdate = true;
    for (const o of sets.flat()) { o.mesh.count = o.n; o.mesh.visible = this.ready && o.n > 0; if (o.n) o.mesh.instanceMatrix.needsUpdate = true; }
  }
}
