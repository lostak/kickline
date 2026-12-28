// Draws the bikes people ride (cyclists.js); the riders are among the crowd (peopleview.js). One mesh for all of them: the wheels, and the
// cranks with their pedals, turn in the vertex shader, so a foot stays on its pedal. A city bike: mudguards, a rack, lamps, a bent bar.
import * as THREE from '../vendor/three.module.min.js';
import { FIT, RIDES } from './cyclists.js';
import { soft } from './trafficview.js';
import { CLEAR } from './peopleview.js';
import { byInk, clothe, matter, ofParts } from './matter.js';

export const BIKE_LAMP = { front: [0.47, 0.8], rear: [-0.5, 0.72], size: [0.34, 0.26] };      // [ahead of its middle, up]; how big their glow is after dark, m

const STILL = 0, REAR = 1, FRONT = 2, CRANK = 3;        // what a vertex turns with
const PAINT = null, DARK = [0.018, 0.018, 0.02], STEEL = [0.42, 0.43, 0.45], LEATHER = [0.13, 0.06, 0.03];
/** As plain numbers, z ahead, y up from the street: { pos, nor, col, own (1: the bike's own paint), part, idx }. fine: spokes and rounder tires */
export function bikeShape(fine = true) {
  const G = { pos: [], nor: [], col: [], own: [], part: [], idx: [] }, { wheel: R, rear, front, bottom, crank, saddle, grip } = FIT, N = fine ? 7 : 4;
  const put = (p, n, c, part) => { G.pos.push(...p); G.nor.push(...n); G.col.push(...(c || [1, 1, 1])); G.own.push(c ? 0 : 1); G.part.push(part); return G.part.length - 1; };
  // a tube through the points [x, y, z], r thick, or r a list
  const tube = (P, r, c, part = STILL, n = N) => {
    const at = P.map((p, i) => {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], d = b.map((v, k) => v - a[k]), l = Math.hypot(...d), t = d.map((v) => v / l);
      const h = Math.abs(t[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0], u = [t[1] * h[2] - t[2] * h[1], t[2] * h[0] - t[0] * h[2], t[0] * h[1] - t[1] * h[0]], ul = Math.hypot(...u), U = u.map((v) => v / ul), V = [t[1] * U[2] - t[2] * U[1], t[2] * U[0] - t[0] * U[2], t[0] * U[1] - t[1] * U[0]], q = Array.isArray(r) ? r[i] : r;
      return [...Array(n)].map((_, k) => { const w = k / n * Math.PI * 2, cs = Math.cos(w), sn = Math.sin(w), m = U.map((v, e) => v * cs + V[e] * sn); return put(p.map((v, e) => v + m[e] * q), m, c, part); });
    });
    for (let i = 1; i < at.length; i++) for (let k = 0; k < n; k++) { const a = at[i - 1][k], b = at[i - 1][(k + 1) % n], d = at[i][k], e = at[i][(k + 1) % n]; G.idx.push(a, b, e, a, e, d); }
  };
  const box = (x, y, z, sx, sy, sz, c, part = STILL) => { for (const [n, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]]) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => put([0, 1, 2].map((k) => [x, y, z][k] + (n[k] + u[k] * a + v[k] * b) * [sx, sy, sz][k] / 2), n, c, part)); G.idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); } };
  // the wheels: a tire, the rim inside it, a hub, spokes
  for (const [z, part] of [[rear, REAR], [front, FRONT]]) {
    const n = fine ? 28 : 14, ring = (r, w, k, c) => { const rows = [...Array(n)].map((_, i) => { const a = i / n * Math.PI * 2, s = Math.sin(a), co = Math.cos(a); return [...Array(k)].map((__, j) => { const b = j / k * Math.PI * 2, q = r + Math.cos(b) * w; return put([Math.sin(b) * w, R + co * q, z + s * q], [Math.sin(b), co * Math.cos(b), s * Math.cos(b)], c, part); }); }); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = rows[i][j], b = rows[(i + 1) % n][j], d = rows[i][(j + 1) % k], e = rows[(i + 1) % n][(j + 1) % k]; G.idx.push(a, b, e, a, e, d); } };
    ring(R - 0.019, 0.019, fine ? 6 : 4, DARK); if (!fine) continue; ring(R - 0.047, 0.011, 4, STEEL); tube([[-0.045, R, z], [0.045, R, z]], 0.018, STEEL, part);
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, k = i % 2 ? 1 : -1; tube([[0.026 * k, R + Math.cos(a) * 0.016, z + Math.sin(a) * 0.016], [0, R + Math.cos(a + 0.12) * (R - 0.055), z + Math.sin(a + 0.12) * (R - 0.055)]], 0.0016, STEEL, part, 3); }
  }
  // the frame, low in the middle so that anybody can step over it; two stays to each wheel
  const [bz, by] = bottom, [sz, sy] = saddle, head = [0.395, 0.845], neck = [0.435, 0.665], up = (k) => [0, by + (sy - by) * k, bz + (sz - bz) * k];
  tube([[0, by, bz], [0, neck[1], neck[0]]], 0.019, PAINT); tube([up(0.62), [0, head[1] - 0.05, head[0] + 0.01]], 0.0155, PAINT); tube([up(0), up(0.72)], 0.0155, PAINT); tube([up(0.7), up(0.97)], 0.0125, STEEL);
  tube([[0, neck[1] - 0.02, neck[0] + 0.005], [0, head[1] + 0.01, head[0] - 0.002]], 0.021, PAINT);
  for (const k of [1, -1]) {
    tube([[0.028 * k, by, bz - 0.03], [0.052 * k, R, rear]], 0.0095, PAINT); tube([up(0.6), [0.046 * k, R + 0.3, rear + 0.13], [0.052 * k, R, rear]], 0.0085, PAINT);
    tube([[0.022 * k, neck[1] - 0.03, neck[0] + 0.007], [0.048 * k, neck[1] - 0.08, neck[0] + 0.02], [0.05 * k, R, front]], 0.0115, PAINT);
    // the bar, bent back to the hands
    tube([[0, head[1] + 0.16, head[0] - 0.02], [0.1 * k, grip[1] - 0.01, head[0] + 0.03], [0.2 * k, grip[1] + 0.01, head[0] + 0.02], [grip[2] * k, grip[1], grip[0] + 0.03]], 0.0115, STEEL); tube([[grip[2] * k * 0.98, grip[1], grip[0] + 0.035], [(grip[2] + 0.02) * k, grip[1] - 0.012, grip[0] - 0.08]], 0.0165, DARK);
    // a crank and its pedal, the left one up while nothing has turned
    const py = by + crank * k; tube([[0.045 * k, by, bz], [0.062 * k, py, bz]], 0.01, STEEL, CRANK, 5); box(0.115 * k, py, bz, 0.09, 0.022, 0.085, DARK, CRANK);
    if (fine) tube([[0.055 * k, R, rear - 0.01], [0.06 * k, 0.72, rear - 0.06]], 0.005, DARK, STILL, 4);
  }
  tube([[0, head[1], head[0]], [0, head[1] + 0.17, head[0] - 0.022]], 0.0135, STEEL);
  // the saddle: broad behind, a nose in front; the chain in its case; the rack; mudguards; the lamps
  { const S = [[-0.15, 0.03, 0.018], [-0.13, 0.085, 0.03], [-0.07, 0.082, 0.032], [0, 0.036, 0.026], [0.09, 0.022, 0.018], [0.115, 0.008, 0.008]], n = 8, rows = S.map(([z, w, h]) => [...Array(n)].map((_, k) => { const a = k / n * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); return put([x * w, sy + y * h, sz + 0.02 + z], [x * 0.6, y, 0], LEATHER, STILL); })); for (let i = 1; i < rows.length; i++) for (let k = 0; k < n; k++) { const a = rows[i - 1][k], b = rows[i - 1][(k + 1) % n], d = rows[i][k], e = rows[i][(k + 1) % n]; G.idx.push(a, b, e, a, e, d); } }
  { const from = [-0.05, by, bz], n = fine ? 12 : 8, disc = put([-0.06, by, bz], [-1, 0, 0], DARK, CRANK); const rim = [...Array(n)].map((_, i) => { const a = i / n * Math.PI * 2; return put([-0.06, by + Math.cos(a) * 0.09, bz + Math.sin(a) * 0.09], [-1, 0, 0], STEEL, CRANK); }); for (let i = 0; i < n; i++) G.idx.push(disc, rim[(i + 1) % n], rim[i]); for (const [y0, y1] of [[0.085, 0.035], [-0.085, -0.035]]) tube([[from[0], by + y0, bz], [from[0], R + y1, rear]], 0.0045, DARK, STILL, 4); }
  if (fine) { for (const k of [1, -1]) tube([[0.05 * k, 0.725, rear - 0.17], [0.05 * k, 0.725, rear + 0.2]], 0.006, DARK, STILL, 4); for (const z of [-0.16, 0, 0.18]) tube([[-0.05, 0.725, rear + z], [0.05, 0.725, rear + z]], 0.006, DARK, STILL, 4); }
  for (const [z, a0, a1] of [[rear, -2.1, 0.9], [front, -1.5, 0.45]]) { const n = fine ? 9 : 5, r = R + 0.022, rows = [...Array(n + 1)].map((_, i) => { const a = a0 + (a1 - a0) * i / n, c = Math.cos(a), s = Math.sin(a); return [-0.026, 0, 0.026].map((x) => put([x, R + c * (r + (x ? 0 : 0.012)), z + s * (r + (x ? 0 : 0.012))], [x * 20, c, s], PAINT, STILL)); }); for (let i = 1; i <= n; i++) for (let j = 1; j < 3; j++) { const a = rows[i - 1][j - 1], b = rows[i - 1][j], d = rows[i][j - 1], e = rows[i][j]; G.idx.push(a, d, e, a, e, b, a, e, d, a, b, e); } }
  { const [z, y] = BIKE_LAMP.front, g = [0.8, 0.8, 0.76]; tube([[0, y, z - 0.075], [0, y, z - 0.05], [0, y, z - 0.01], [0, y, z]], [0.008, 0.026, 0.034, 0.034], DARK); tube([[0, y, z - 0.002], [0, y, z + 0.008], [0, y, z + 0.012]], [0.031, 0.024, 0.001], g); }
  box(0, BIKE_LAMP.rear[1], BIKE_LAMP.rear[0] - 0.02, 0.07, 0.04, 0.03, [0.45, 0.01, 0.01]);
  return G;
}
const madeOf = byInk([[...DARK, 'rubber'], [...STEEL, 'silver'], [...LEATHER, 'leather']]);     // (what else there is, is a lamp)
export function bikeGeometry(fine) {
  const S = bikeShape(fine), g = new THREE.BufferGeometry(), k = S.part.length; g.setIndex(S.idx);
  g.setAttribute('position', new THREE.Float32BufferAttribute(S.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(S.nor, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(S.col, 3));
  const own = new Float32Array(k * 2); for (let i = 0; i < k; i++) { own[i * 2] = S.own[i]; own[i * 2 + 1] = S.part[i]; } g.setAttribute('aOwn', new THREE.BufferAttribute(own, 2)); return clothe(g, (i) => (S.own[i] ? 'enamel' : madeOf(S.col[i * 3], S.col[i * 3 + 1], S.col[i * 3 + 2]) || 'lens'));
}
const f = (x) => x.toFixed(4);
// (y, z) turned forward over the top about its middle
export const SPIN = `
attribute vec2 aOwn, aTurn; attribute vec3 aCol;
varying vec3 vBike;
void turning(inout vec3 q, inout vec3 m) {
  if (aOwn.y < 0.5) return;
  vec2 mid = aOwn.y < 1.5 ? vec2(${f(FIT.wheel)}, ${f(FIT.rear)}) : aOwn.y < 2.5 ? vec2(${f(FIT.wheel)}, ${f(FIT.front)}) : vec2(${f(FIT.bottom[1])}, ${f(FIT.bottom[0])});
  float a = aOwn.y < 2.5 ? aTurn.y : aTurn.x, c = cos(a), s = sin(a); vec2 p = q.yz - mid;
  q.yz = mid + vec2(p.x * c - p.y * s, p.y * c + p.x * s); m.yz = vec2(m.y * c - m.z * s, m.z * c + m.y * s);
}
`;
export class BikeView {
  constructor({ fine = true, max = RIDES.most } = {}) {
    this.max = max;
    const mat = ofParts(matter('enamel', { color: 0xffffff }));
    mat.onBeforeCompile = (sh) => {
      // (three gives an instance's color to `vColor`; here only the painted parts take it)
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + SPIN).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(normal); vec3 turned = vec3(position); turning(turned, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = turned;')
        .replace('#include <color_vertex>', '#include <color_vertex>\n  vBike = aOwn.x > 0.5 ? instanceColor.rgb : aCol; vColor = vColor * 0.0 + 1.0;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBike;').replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= vBike;');
    };
    mat.customProgramCacheKey = () => 'bikes';
    // the ones near you (`near`, not on Low) and the others, which have fewer faces
    const make = (g) => { const turn = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2), mesh = new THREE.InstancedMesh(g, mat, max); turn.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aTurn', turn); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.name = 'bikes'; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.count = 0; mesh.visible = false; for (let i = 0; i < max; i++) mesh.setColorAt(i, new THREE.Color()); return { mesh, turn, names: [], n: 0 }; };
    this.sets = fine ? [make(bikeGeometry(true)), make(bikeGeometry(false))] : [make(bikeGeometry(false))]; this.ready = false; this.m = new THREE.Matrix4(); this.c = new THREE.Color();
    const L = this.lamps = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: soft((x, y) => Math.max(0, 1 - Math.hypot(x, y)) ** 2 * 1.3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true, fog: false }), max * 2);
    L.frustumCulled = false; L.visible = false; L.renderOrder = 6; L.name = 'bikeLamps'; L.count = 0; L.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < max * 2; i++) L.setColorAt(i, new THREE.Color()); this.meshes = [...this.sets.map((o) => o.mesh), L];
  }
  /** riding: from cyclists.js mounted(); night: 0 by day .. 1 after dark; eye: where it is seen from */
  update(riding, night = 0, eye = null) {
    const n = Math.min(this.max, riding.length), { m, lamps, sets } = this, near = sets[0], rest = sets[sets.length - 1], lit = night > 0.02 ? n : 0; for (const o of sets) o.n = 0;
    for (let i = 0; i < n; i++) {
      const w = riding[i], s = w.scale * w.grow, u = w.rise, h = Math.sqrt(1 - u * u);
      m.set(w.dz * s, -w.dx * u * s, w.dx * h * s, w.x, 0, h * s, u * s, w.y, -w.dx * s, -w.dz * u * s, w.dz * h * s, w.z, 0, 0, 0, 1); const o = eye && (w.x - eye.x) ** 2 + (w.z - eye.z) ** 2 > CLEAR * CLEAR ? rest : near, j = o.n++; o.mesh.setMatrixAt(j, m); o.turn.setXY(j, w.phase, w.wheel);
      if (o.names[j] !== w.colour) { o.names[j] = w.colour; o.mesh.setColorAt(j, this.c.setStyle(w.colour)); o.mesh.instanceColor.needsUpdate = true; }
      if (lit) for (const [k, [z, y], g] of [[0, BIKE_LAMP.front, 0.025], [1, BIKE_LAMP.rear, -0.045]]) { const e = m.elements, q = BIKE_LAMP.size[k] * w.grow, zz = z + g, o = (i * 2 + k) * 16, A = lamps.instanceMatrix.array; A.fill(0, o, o + 16); A[o] = w.dz * q; A[o + 2] = -w.dx * q; A[o + 5] = q; A[o + 8] = w.dx; A[o + 10] = w.dz; A[o + 15] = 1; for (let j = 0; j < 3; j++) A[o + 12 + j] = e[4 + j] * y + e[8 + j] * zz + e[12 + j]; lamps.setColorAt(i * 2 + k, k ? this.c.setRGB(0.85 * night, 0.06 * night, 0.03 * night) : this.c.setRGB(0.95 * night, 0.93 * night, 0.85 * night)); }
    }
    lamps.count = lit * 2; lamps.visible = this.ready && lit > 0; if (lit) lamps.instanceMatrix.needsUpdate = lamps.instanceColor.needsUpdate = true;
    for (const o of sets) { o.mesh.count = o.n; o.mesh.visible = this.ready && o.n > 0; if (o.n) o.mesh.instanceMatrix.needsUpdate = o.turn.needsUpdate = true; }
  }
}
