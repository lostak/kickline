// What your wheels leave behind: two thin tracks where snow lies, and the dark bands of a powerslide, which fade. They darken what they lie on
// (multiplied with it), so they need no light of their own. One pool, one draw, nothing made while you skate. The pool and where the wheels are:
// pure (tests/marks.accuracy.test.js); markMesh draws it.
import * as THREE from '../vendor/three.module.min.js';
import { TRUCK } from './board.js';
import { SNOW, SNOWY, SNOW_HEAD } from './snow.js';

export const MARK = {
  most: 1400, step: 0.14, wheel: 0.045, lift: 0.014, jump: 1.2,      // strips in all; m between two looks; m wide; m over the ground; m: further than this in one go is no rolling (a reset)
  life: { snow: 75, slide: 40 }, full: 0.55,                       // s until gone; the share of it before it begins to fade
  snow: [0.66, 0.74, 0.85], slide: [0.5, 0.49, 0.48], swing: 1.2,     // what is left of the light; rad: how far a powerslide swings the board
  least: 1.2,                                                      // m/s: slower than this a slide leaves nothing
};
/** Which way the board points in a powerslide, as the rider is drawn (render.js) */
export const boardYaw = (s) => { const p = s.powerslide; return (s.yaw || 0) + (p ? p.side * (p.save ? (p.off ?? 0.6) * Math.max(0, 1 - p.time / (p.auto || 1)) : MARK.swing) : 0); };
/** Where the wheels touch: in a slide the two trucks, each a band as wide as a wheel and what it scrubs; rolling, left and right */
export function contacts(s) {
  const yaw = boardYaw(s), fx = Math.sin(yaw), fz = Math.cos(yaw), { x, z } = s.pos;
  return s.powerslide ? [-1, 1].map((k) => ({ x: x + fx * TRUCK.Z * k, z: z + fz * TRUCK.Z * k })) : [-1, 1].map((k) => ({ x: x + fz * TRUCK.WHEEL * k, z: z - fx * TRUCK.WHEEL * k }));
}
export class Marks {
  constructor(n = MARK.most) { this.n = n; this.pos = new Float32Array(n * 12); this.info = new Float32Array(n * 16); this.idx = new Uint16Array(n * 6); this.next = 0; this.count = 0; this.from = n; this.to = -1; this.last = new Map(); for (let i = 0; i < n; i++) this.idx.set([0, 1, 2, 2, 1, 3].map((k) => i * 4 + k), i * 6); this.info.fill(-1e6); }
  clear() { this.info.fill(-1e6); this.last.clear(); this.next = this.count = 0; this.from = 0; this.to = this.n - 1; }
  strip(a, b, w, kind, keep, now) {
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz); if (!(l > 1e-4)) return; const nx = (-dz / l) * (w / 2), nz = (dx / l) * (w / 2), i = this.next, P = i * 12, I = i * 16;
    // (from where the one before ended, or a bend has gaps in it)
    const s = a.edge || [a.x + nx, a.y, a.z + nz, a.x - nx, a.y, a.z - nz], e = [b.x + nx, b.y, b.z + nz, b.x - nx, b.y, b.z - nz]; this.pos.set(s, P); this.pos.set(e, P + 6); b.edge = e;
    for (let k = 0; k < 4; k++) { this.info[I + k * 4] = now; this.info[I + k * 4 + 1] = k % 2 ? 1 : -1; this.info[I + k * 4 + 2] = kind; this.info[I + k * 4 + 3] = keep; }
    this.from = Math.min(this.from, i); this.to = Math.max(this.to, i); this.next = (i + 1) % this.n; this.count = Math.min(this.n, this.count + 1);
  }
  /** s: a rider as they are now; height(x, z, y): the ground; now: s; snow: how much lies, 0..1; keep(x, z): how much of it stays there (SNOW.on) */
  tick(id, s, { height, now, snow = 0, keep = () => 1 }) {
    const slide = !!s.powerslide, on = s.grounded && !s.walk && !s.grind && !s.lip && !(s.bail > 0) && (slide || (snow > 0 && !s.manual)), was = this.last.get(id);
    if (!on) { if (was) this.last.delete(id); return; }
    const moved = was ? Math.hypot(s.pos.x - was.x, s.pos.z - was.z) : 0, speed = s.vel ? Math.hypot(s.vel.x, s.vel.z) : 9; if (was && was.slide === slide && moved < MARK.step) return;
    const C = contacts(s).map((c) => ({ ...c, y: height(c.x, c.z, s.pos.y) + MARK.lift }));
    if (was && was.slide === slide && moved < MARK.jump + speed * 0.12) {      // (few pictures a second: longer strips)
      const k = keep(s.pos.x, s.pos.z); if (slide ? speed > MARK.least : snow * k > 0.1) C.forEach((c, i) => { const a = was.C[i]; if (Math.abs(a.y - c.y) < 0.35) this.strip(a, c, slide ? MARK.wheel * 1.5 : MARK.wheel, slide ? 1 : 0, k, now); });
    }
    this.last.set(id, { x: s.pos.x, z: s.pos.z, slide, C });
  }
}
/** How much of a mark is left after so many seconds, 0..1 */
export const markLeft = (age, slide) => { const L = slide ? MARK.life.slide : MARK.life.snow, t = age / L; return t < 0 || t >= 1 ? 0 : t < MARK.full ? 1 : 1 - (t - MARK.full) / (1 - MARK.full); };
const v3 = (c) => `vec3(${c.map((v) => v.toFixed(3)).join(', ')})`, f = (v) => v.toFixed(3);
export function markMesh(pool) {
  const g = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(pool.pos, 3), I = new THREE.BufferAttribute(pool.info, 4); P.setUsage(THREE.DynamicDrawUsage); I.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', P); g.setAttribute('aMark', I); g.setIndex(new THREE.BufferAttribute(pool.idx, 1));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7, uniforms: { uSnow: SNOWY, uSnowOn: { value: 1 }, uNow: { value: 0 } },
    vertexShader: 'attribute vec4 aMark; varying vec4 vM; varying vec3 vW; varying float vFar; void main() { vM = aMark; vW = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vFar = -p.z; gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform float uNow; varying vec4 vM; varying vec3 vW; varying float vFar;
${SNOW_HEAD}void main() {
  float slide = step(0.5, vM.z), t = (uNow - vM.x) / mix(${f(MARK.life.snow)}, ${f(MARK.life.slide)}, slide); if (t < 0.0 || t >= 1.0) discard;
  float left = min(1.0, (1.0 - t) / ${f(1 - MARK.full)}) * smoothstep(1.0, 0.55, abs(vM.y)) * smoothstep(60.0, 25.0, vFar);
  float n = kSnowN(vW.xz * 0.55) * 0.55 + kSnowN(vW.xz * 2.3 + 9.0) * 0.3 + kSnowN(vW.xz * 9.0 + 4.0) * 0.15, white = smoothstep(n * 0.8, n * 0.8 + 0.16, uSnow.x * vM.w);
  float grain = 0.55 + 0.45 * kSnowN(vW.xz * 43.0);
  vec3 c = mix(mix(vec3(1.0), ${v3(MARK.snow)}, white * left), mix(vec3(1.0), mix(${v3(MARK.slide)}, ${v3(MARK.snow)}, white), left * mix(grain, 1.0, white)), slide);
  gl_FragColor = vec4(c, 1.0); }`,
  }));
  m.frustumCulled = false; m.renderOrder = 2; m.visible = false; m.name = 'marks';
  m.sync = (now) => { m.material.uniforms.uNow.value = now; m.visible = pool.count > 0; if (pool.to < pool.from) return; for (const [A, k] of [[P, 12], [I, 16]]) { A.clearUpdateRanges(); A.addUpdateRange(pool.from * k, (pool.to - pool.from + 1) * k); A.needsUpdate = true; } pool.from = pool.n; pool.to = -1; };
  return m;
}
