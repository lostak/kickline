// The rainbow after a shower. Where one is: on a circle 42 degrees round the point straight across from the sun, so it
// stands higher the lower the sun is and is gone once the sun is over 42 degrees up. When: the ground still wet, the
// cloud gone from the sun. A fainter one 51 degrees round, with its colors the other way about. One draw, and none at
// all when there isn't one. The numbers are pure (tests/rainbow.accuracy.test.js).
import * as THREE from '../vendor/three.module.min.js';

const RAD = Math.PI / 180;
// degrees from the point across from the sun: inside (violet) and outside (red) of each bow, and how strong the second is
export const BOW = { inner: 40.4, outer: 42.6, inner2: 50, outer2: 53.6, second: 0.3, top: 42 };
const step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How strong it is, 0 to 1. sun: the way to the sun (a unit vector); wet, rain, grey: the weather (rain.js); dark: 1 at night. */
export function bowOf({ sun, wet = 0, rain = 0, grey = 0, dark = 0 }) {
  if (!sun || sun.y <= 0.01) return 0; const up = Math.asin(Math.min(1, sun.y)) / RAD;
  // (a hill of color a hand high is no rainbow: it fades out before the sun gets that far up)
  return Math.min(1, step(0.05, 0.55, wet) * (1 - step(0.15, 0.85, grey)) * (1 - 0.6 * rain) * (1 - Math.min(1, dark * 2)) * (1 - step(BOW.top - 9, BOW.top - 2, up)) * step(0.01, 0.05, sun.y));
}
/** A point of it: the way you look to see it. deg: how far round the middle; a: which way round, 0 is its top. */
export function bowDir(sun, deg, a) {
  const m = [-sun.x, -sun.y, -sun.z], l = Math.hypot(m[0], m[2]) || 1e-6, r = [-m[2] / l, 0, m[0] / l], u = [r[1] * m[2] - r[2] * m[1], r[2] * m[0] - r[0] * m[2], r[0] * m[1] - r[1] * m[0]], k = u[1] < 0 ? -1 : 1, c = Math.cos(deg * RAD), s = Math.sin(deg * RAD);
  return [0, 1, 2].map((i) => m[i] * c + (u[i] * k * Math.cos(a) + r[i] * Math.sin(a)) * s);
}
/** What color it is t of the way across, violet (0) to red (1). */
export function bowColor(t) {
  const h = (0.77 - 0.77 * t) * 6, f = (n) => Math.max(0, Math.min(1, Math.abs(((h + n) % 6) - 3) - 1)); return [f(0), f(4), f(2)];
}

export class Rainbow {
  constructor() {
    const g = new THREE.BufferGeometry(), N = 96, pos = [], idx = [];
    // x: round it, -1 to 1; y: across; z: which of the two
    for (const z of [0, 1]) for (let i = 0; i <= N; i++) for (const y of [0, 1]) pos.push((i / N) * 2 - 1, y, z);
    for (const z of [0, 1]) for (let i = 0; i < N; i++) { const k = z * (N + 1) * 2 + i * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    this.u = { uM: { value: new THREE.Vector3() }, uU: { value: new THREE.Vector3() }, uR: { value: new THREE.Vector3() }, uK: { value: 0 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
      vertexShader: `uniform vec3 uM; uniform vec3 uU; uniform vec3 uR; varying vec2 vT; varying float vUp;
void main() {
  float deg = position.z < 0.5 ? mix(${(BOW.inner - 1).toFixed(2)}, ${(BOW.outer + 1).toFixed(2)}, position.y) : mix(${(BOW.inner2 - 1).toFixed(2)}, ${(BOW.outer2 + 1).toFixed(2)}, position.y), r = deg * ${RAD.toFixed(8)}, a = position.x * 1.75;
  vec3 d = uM * cos(r) + (uU * cos(a) + uR * sin(a)) * sin(r); vT = vec2(deg, position.z); vUp = d.y;
  vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(d * 100.0, 1.0); gl_Position = p.xyww;      // (as far away as there is: every building stands before it)
  gl_Position.z = p.w * 0.99999;
}`,
      fragmentShader: `uniform float uK; varying vec2 vT; varying float vUp;
void main() {
  float t = vT.y < 0.5 ? (vT.x - ${BOW.inner.toFixed(2)}) / ${(BOW.outer - BOW.inner).toFixed(2)} : 1.0 - (vT.x - ${BOW.inner2.toFixed(2)}) / ${(BOW.outer2 - BOW.inner2).toFixed(2)};
  float h = (0.77 - 0.77 * clamp(t, 0.0, 1.0)) * 6.0; vec3 c = clamp(abs(mod(h + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  float a = smoothstep(-0.4, 0.22, t) * (1.0 - smoothstep(0.82, 1.35, t)) * smoothstep(-0.01, 0.1, vUp) * uK * (vT.y < 0.5 ? 1.0 : ${BOW.second.toFixed(2)});
  gl_FragColor = vec4(mix(vec3(dot(c, vec3(0.33))), c, 0.86) * a, 1.0);
}`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.visible = false; this.mesh.name = 'rainbow';
  }
  // k: how strong; sun: the way to the sun
  set(k, sun) {
    this.mesh.visible = k > 0.01; if (!this.mesh.visible) return; this.u.uK.value = k * 0.42;
    const top = bowDir(sun, 90, 0), side = bowDir(sun, 90, Math.PI / 2); this.u.uM.value.set(-sun.x, -sun.y, -sun.z); this.u.uU.value.set(...top); this.u.uR.value.set(...side);
  }
}
