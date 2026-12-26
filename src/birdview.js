// Draws the pigeons (birds.js): one instanced mesh for all of them, whose wings unfold and beat in the vertex shader, and
// one for the soft shade under those on the ground. Two draw calls, about 260 triangles a bird.
import * as THREE from '../vendor/three.module.min.js';
import { loft } from './rider.js';
import { soarAt, soarReach } from './soar.js';
import { PERCH } from './powerlines.js';

const SIZE = 1.18;            // (a little bigger than life, or nobody sees them)
// most are grey; some dark, some nearly white, some rust
const COATS = [[1, 1, 1], [1, 1, 1], [0.86, 0.88, 0.94], [0.52, 0.53, 0.58], [2.1, 2.1, 2.05], [1.25, 0.86, 0.68], [0.7, 0.72, 0.78], [1.15, 1.15, 1.15]];
const GREY = [0.29, 0.31, 0.36], DARK = [0.07, 0.075, 0.09], NECK = [0.13, 0.19, 0.19], PALE = [0.42, 0.44, 0.49], FEET = [0.5, 0.14, 0.12], BEAK = [0.1, 0.09, 0.09];

// facing +z, standing on y = 0. aPart: x 0 body, 1 head, 2 wing, 3 feet; y: how far out along the wing (m, + = left)
export function birdGeometry() {
  const pos = [], nor = [], col = [], part = [], idx = [];
  const add = (g, kind, tone) => { const at = pos.length / 3, p = g.attributes.position, m = g.attributes.normal; for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)]; pos.push(...v); nor.push(m.getX(i), m.getY(i), m.getZ(i)); col.push(...(typeof tone === 'function' ? tone(v) : tone)); part.push(kind, 0); } for (let i = 0; i < g.index.count; i++) idx.push(at + g.index.getX(i)); };
  // (a loft stands on end: laid down, its top is the front)
  const lay = (rows, seg, o) => loft(rows, seg, o).rotateX(Math.PI / 2);
  add(lay([[-0.1, 0.016, 0.014, 0, -0.01], [-0.06, 0.036, 0.034, 0, -0.004], [0, 0.052, 0.052, 0, 0.004], [0.055, 0.046, 0.05, 0, -0.004], [0.085, 0.03, 0.034, 0, -0.02]], 7, { low: -0.12, high: 0.1 }).translate(0, 0.105, 0), 0, (v) => (v[2] > 0.05 ? NECK : GREY));
  add(lay([[-0.2, 0.034, 0.005], [-0.09, 0.02, 0.01]], 4, { low: -0.205 }).translate(0, 0.108, 0), 0, (v) => (v[2] < -0.18 ? DARK : GREY));
  add(loft([[0.12, 0.028, 0.03, 0, 0.075], [0.165, 0.02, 0.021, 0, 0.094], [0.185, 0.022, 0.026, 0, 0.1], [0.205, 0.018, 0.022, 0, 0.1]], 6, { high: 0.214 }), 1, (v) => (v[1] < 0.17 ? NECK : GREY));
  add(lay([[0.12, 0.006, 0.006], [0.145, 0.002, 0.002]], 4).translate(0, 0.187, 0), 1, BEAK);
  for (const s of [-1, 1]) add(loft([[0, 0.012, 0.018, 0.022 * s, 0.022], [0.012, 0.004, 0.004, 0.02 * s, 0.01], [0.07, 0.006, 0.006, 0.02 * s, 0]], 4), 3, FEET);
  // a wing: the arm out to the wrist, the hand from there, both sides of it drawn; two dark bars and dark tips
  const row = [[0.03, 0.062, -0.055], [0.1, 0.075, -0.07], [0.17, 0.078, -0.066], [0.25, 0.05, -0.06], [0.335, -0.02, -0.052]], mid = 0.45;
  for (const s of [-1, 1]) for (const up of [1, -1]) {
    const at = pos.length / 3; for (const [x, f, b] of row) for (const z of [f, b + (f - b) * mid * 0.5, b]) { pos.push(x * s, 0.135 + 0.004 * up, z); nor.push(0, up, 0); col.push(...(x > 0.24 || (z === b && x < 0.2) ? DARK : up < 0 ? PALE : GREY)); part.push(2, x * s); }
    for (let i = 0; i < row.length - 1; i++) for (let j = 0; j < 2; j++) { const a = at + i * 3 + j, q = [a, a + 1, a + 3, a + 1, a + 4, a + 3]; if (s * up > 0) idx.push(...q.reverse()); else idx.push(...q); }
  }
  const g = new THREE.BufferGeometry(); g.setIndex(idx); for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['aPart', part, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); return g;
}
// aFly: x where the beat is, y 0 folded .. 1 spread, z the head down to the ground, w how hard it beats
const WINGS = `
attribute vec2 aPart; attribute vec4 aFly;
void winged(inout vec3 q, inout vec3 m) {
  if (aPart.x > 0.5 && aPart.x < 1.5) { float d = aFly.z * 1.5, c = cos(d), s = sin(d); vec2 o = q.yz - vec2(0.12, 0.07); q.yz = vec2(o.x * c - o.y * s, o.y * c + o.x * s) + vec2(0.12 - 0.03 * aFly.z, 0.07 + 0.02 * aFly.z); m.yz = vec2(m.y * c - m.z * s, m.z * c + m.y * s); }
  else if (aPart.x > 2.5) { if (aFly.y > 0.5) q = vec3(q.x, 0.09, -0.07); }
  else if (aPart.x > 1.5) {
    float side = sign(aPart.y), out_ = abs(aPart.y), a = aFly.w * 0.95 * sin(aFly.x) + 0.1, b = aFly.w * 0.75 * sin(aFly.x - 0.9) - 0.04;
    float arm = min(out_, 0.17), hand = max(0.0, out_ - 0.17);
    vec3 open = vec3(side * (cos(a) * arm + cos(a + b) * hand), 0.135 + sin(a) * arm + sin(a + b) * hand + (m.y > 0.0 ? 0.003 : -0.003), q.z);
    // folded: along the back, the tips crossed over the tail
    vec3 shut = vec3(side * (0.054 - 0.12 * hand), 0.137 - (0.062 - q.z) * 0.12 - 0.45 * max(0.0, 0.06 - out_), 0.045 + q.z * 0.45 - out_ * 0.55);
    if (m.y < 0.0) shut.x *= 0.8;
    float f = out_ > 0.17 ? a + b : a; vec3 flat_ = vec3(-side * sin(f), cos(f), 0.0) * sign(m.y);
    q = mix(shut, open, aFly.y); m = normalize(mix(vec3(side, 0.55, 0.0) * sign(m.y), flat_, aFly.y));
  }
}
`;
function birdMaterial() {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + WINGS).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(normal); vec3 beating = vec3(position); winged(beating, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = beating;'); };
  mat.customProgramCacheKey = () => 'birds'; return mat;
}
/** Gulls or vultures (soar.js), always up there: { mesh, tick(t) }, base: the height their own is counted from */
export function drawSoarers(S, base) {
  const g = birdGeometry(), fly = new THREE.InstancedBufferAttribute(new Float32Array(S.n * 4), 4); fly.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aFly', fly); const mesh = new THREE.InstancedMesh(g, birdMaterial(), S.n); mesh.name = 'soarers'; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), k = new THREE.Vector3(S.size, S.size, S.size), c = new THREE.Color(...S.coat); for (let i = 0; i < S.n; i++) mesh.setColorAt(i, c);
  const tick = (t) => { for (let i = 0; i < S.n; i++) { const b = soarAt(S, i, t); mesh.setMatrixAt(i, m.compose(p.set(b.x, base + b.y, b.z), q.setFromEuler(e.set(0, b.yaw, -b.bank)), k)); fly.setXYZW(i, b.flap, 1, 0, b.beat); } mesh.instanceMatrix.needsUpdate = fly.needsUpdate = true; };
  tick(0); mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(S.x, base + (S.y[0] + S.y[1]) / 2, S.z), soarReach(S) + 10); return { mesh, tick };
}
/** Small dark birds in rows on the power lines (powerlines.js perchRows): only the rows nearest to you are there */
export class Perched {
  constructor(rows) {
    this.rows = rows; const max = PERCH.show * PERCH.each[1], g = birdGeometry(); this.fly = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute('aFly', this.fly); this.at = null;
    this.mesh = new THREE.InstancedMesh(g, birdMaterial(), max); this.mesh.name = 'perched'; this.mesh.frustumCulled = false; const c = new THREE.Color(0.3, 0.29, 0.34); for (let i = 0; i < max; i++) this.mesh.setColorAt(i, c); this.mesh.count = 0;
  }
  update(x, z) {
    if (this.at && Math.hypot(x - this.at[0], z - this.at[1]) < 4) return; this.at = [x, z]; const d = (r) => Math.hypot(r.x - x, r.z - z), L = this.rows.filter((r) => d(r) < PERCH.reach).sort((a, b) => d(a) - d(b)).slice(0, PERCH.show); let n = 0;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), k = new THREE.Vector3(0.86, 0.86, 0.86);
    for (const r of L) for (const b of r.birds) { this.mesh.setMatrixAt(n, m.compose(p.set(b.x, b.y, b.z), q.setFromAxisAngle(up, b.yaw), k)); this.fly.setXYZW(n++, 0, 0, b.nod, 0); }
    this.mesh.count = n; this.mesh.visible = n > 0; this.mesh.instanceMatrix.needsUpdate = this.fly.needsUpdate = true;
  }
}
export class BirdView {
  constructor(max) {
    this.max = max; this.root = new THREE.Group(); this.root.name = 'birds'; const g = birdGeometry(); this.fly = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.fly.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aFly', this.fly);
    const mat = birdMaterial();
    this.mesh = new THREE.InstancedMesh(g, mat, max); this.mesh.name = 'pigeons'; this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    const N = 16, px = new Uint8Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const r = Math.hypot(i + 0.5 - N / 2, j + 0.5 - N / 2) / (N / 2), o = (j * N + i) * 4; px[o] = px[o + 1] = px[o + 2] = Math.round(130 * Math.max(0, 1 - r) ** 1.2); px[o + 3] = 255; }
    const tex = new THREE.DataTexture(px, N, N); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    this.shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, alphaMap: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), max); this.shade.renderOrder = 4;
    for (const m of [this.mesh, this.shade]) { m.frustumCulled = false; m.count = 0; m.visible = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); } this.root.add(this.mesh, this.shade); this.ready = false;
    this.m = new THREE.Matrix4(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.q = new THREE.Quaternion(); this.p = new THREE.Vector3(); this.k = new THREE.Vector3(SIZE, SIZE, SIZE); this.c = new THREE.Color(); this.eye = new THREE.Vector3();
  }
  get meshes() { return [this.mesh, this.shade]; }
  // birds: birds.js. height(x, z): the ground as it is drawn. Flocks behind you, or behind houses, are left out
  update(birds, height, camera, houses = null) {
    if (!this.ready) return; let n = 0, low = 0; camera.getWorldDirection(this.eye); const { x: ex, y: ey, z: ez } = this.eye, c = camera.position;
    for (const F of birds ? birds.flocks : []) {
      const dx = F.x - c.x, dy = F.y + 3 - c.y, dz = F.z - c.z; if (dx * ex + dy * ey + dz * ez < -F.R - 2 || (houses && houses.hides(F.x - F.R, F.y + 11, F.z - F.R, F.x + F.R, F.z + F.R))) continue;
      for (const b of F.birds) {
        if (n >= this.max) break; const g = b.air && b.y - F.y > 1.5 ? 0 : height(b.x, b.z), y = b.air ? Math.max(b.y, g) : g; this.e.set(-b.pitch, b.yaw, -b.bank); this.q.setFromEuler(this.e); this.m.compose(this.p.set(b.x, y, b.z), this.q, this.k); this.mesh.setMatrixAt(n, this.m);
        this.fly.setXYZW(n, b.flap, b.open, b.nod, b.beat); const t = COATS[b.look & 7]; this.mesh.setColorAt(n++, this.c.setRGB(t[0], t[1], t[2]));
        const up = y - g; if (b.air && b.y - F.y > 1.5) continue; const s = 0.34 * (1 - up / 1.6) + 0.02; this.m.makeScale(s, 1, s).setPosition(b.x, g + 0.015, b.z); this.shade.setMatrixAt(low++, this.m);
      }
    }
    this.mesh.count = n; this.shade.count = low; this.mesh.visible = n > 0; this.shade.visible = low > 0;
    if (n) this.mesh.instanceMatrix.needsUpdate = this.fly.needsUpdate = this.mesh.instanceColor.needsUpdate = true; if (low) this.shade.instanceMatrix.needsUpdate = true;
  }
  dispose() { for (const m of this.meshes) { m.geometry.dispose(); m.material.dispose(); m.dispose(); } this.shade.material.alphaMap.dispose(); }
}
