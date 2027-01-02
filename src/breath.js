// Breath on a cold day: a small cloud from the mouth of whoever is near, you too, every few seconds, quicker when you have been pushing. It goes out
// ahead, slows, spreads and is gone. Where a puff is at t is one sum worked out by the graphics card; here only who breathes out when is kept, in a ring
// of a few. Fetched the first time it is cold (render.js). tests/breath.accuracy.test.js holds sum and shader together.
import * as THREE from '../vendor/three.module.min.js';
export const BREATH = { cold: 6, full: -4, most: 72, each: 4, life: 1.5, r: [0.05, 0.3], go: 0.85, up: 0.16, dense: 0.5, near: 13, every: [3.1, 4.9], hard: 1.5 };      // °C from where down it shows, and where it is thickest; puffs at once, and to a breath; s one lasts; m across; m ahead and up in that time; how much it hides; m away you still see it; s between two, at ease and out of breath
/** How much of it there is at so many °C, 0..1; none when nobody knows how warm it is */
export const frosty = (temp) => (Number.isFinite(temp) ? Math.max(0, Math.min(1, (BREATH.cold - temp) / (BREATH.cold - BREATH.full))) : 0);
/** Puff g (0..1) of its life: how far ahead, up, across (m), and how much it hides */
export function puffAt(g) { const B = BREATH, s = 1 - (1 - g) ** 2.5; return { ahead: B.go * s, up: B.up * g * g, r: B.r[0] + (B.r[1] - B.r[0]) * g ** 0.7, a: B.dense * Math.min(1, g * 10) * (1 - g) ** 1.6 }; }
/** When somebody breathes: once every `every` s, each at their own beat (own 0..1). Back: the number of breaths so far */
export const breathsBy = (t, own, every) => Math.floor(t / every + own * 7);
export const beatOf = (own) => BREATH.every[0] + (BREATH.every[1] - BREATH.every[0]) * ((own * 17) % 1);
const f = (v) => (Number.isInteger(v) ? v.toFixed(1) : String(v)), B = BREATH;
export const BREATH_GLSL = `float g = (uT - aGo.w) / ${f(B.life)}; float s = 1.0 - pow(1.0 - clamp(g, 0.0, 1.0), 2.5); vec3 at = aAt.xyz + aGo.xyz * ${f(B.go)} * s + vec3(0.0, ${f(B.up)} * g * g, 0.0); float r = ${f(B.r[0])} + ${f(+(B.r[1] - B.r[0]).toFixed(4))} * pow(clamp(g, 0.0, 1.0), 0.7); vA = g < 0.0 || g > 1.0 ? 0.0 : uK * ${f(B.dense)} * min(1.0, g * 10.0) * pow(1.0 - g, 1.6);`;
export class Breath {
  constructor() {
    const G = new THREE.InstancedBufferGeometry(), n = B.most; G.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); G.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.go = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(-99), 4); for (const [k, a] of [['aAt', this.at], ['aGo', this.go]]) { a.setUsage(THREE.DynamicDrawUsage); G.setAttribute(k, a); } G.instanceCount = n;
    this.u = { uT: { value: 0 }, uK: { value: 0 }, uCol: { value: new THREE.Color(1, 1, 1) } }; this.i = 0; this.last = -99; this.who = new WeakMap(); this.p = new THREE.Vector3(); this.q = new THREE.Vector3();
    this.mesh = new THREE.Mesh(G, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `uniform float uT, uK; attribute vec4 aAt, aGo; varying vec2 vQ; varying float vA, vS; void main() { ${BREATH_GLSL} vec4 mv = viewMatrix * vec4(at, 1.0); vA *= smoothstep(0.25, 0.9, -mv.z); vQ = position.xy; vS = aAt.w * 90.0; mv.xy += position.xy * r * step(0.003, vA); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 uCol; varying vec2 vQ; varying float vA, vS; float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p) { vec2 i = floor(p), t = fract(p); t = t * t * (3.0 - 2.0 * t); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), t.x), mix(h(i + vec2(0.0, 1.0)), h(i + 1.0), t.x), t.y); }
    void main() { float d = dot(vQ, vQ); if (d > 1.0) discard; vec2 p = vQ * 1.7 + vS; float b = n(p) * 0.65 + n(p * 2.3) * 0.35; gl_FragColor = vec4(uCol, vA * pow(1.0 - d, 1.5) * (0.55 + 0.9 * b));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); this.mesh.name = 'breath'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false;
  }
  // one breath: a few puffs one after the other, the first goes farthest
  out(t, x, y, z, dx, dy, dz, own) {
    for (let k = 0; k < B.each; k++) { const i = this.i, j = (i * 0.37) % 1, v = 1 - k * 0.2, a = (j - 0.5) * 0.3; this.i = (i + 1) % B.most; this.at.setXYZW(i, x, y, z, own + j); this.go.setXYZW(i, dx * v - dz * a, dy + (j - 0.5) * 0.16, dz * v + dx * a, t + k * 0.05); }
    this.at.needsUpdate = this.go.needsUpdate = true; this.last = t + (B.each - 1) * 0.05;
  }
  // who: an object of theirs to remember the count by; true once for every breath
  due(who, t, own, every) { const n = breathsBy(t, own, every), was = this.who.get(who); this.who.set(who, n); return was !== undefined && n > was; }
  /** Each frame. t: s; temp: °C; folk: people.js walkers; feet(i): the ground under them; eye: the camera's place; me: { head, body, speed } the skater's own, or null */
  update(t, temp, { folk = [], feet = () => 0, eye, me = null, hemi, sun }) {
    const k = this.u.uK.value = frosty(temp); this.u.uT.value = t; if (!k) { this.mesh.visible = false; return; }
    for (let i = 0; i < folk.length; i++) {
      const w = folk[i]; if (w.sit || w.rides || (w.x - eye.x) ** 2 + (w.z - eye.z) ** 2 > B.near * B.near) continue; const own = ((w.id ?? i) * 0.618034) % 1;
      if (this.due(w, t, own, beatOf(own))) this.out(t, w.x + w.dx * 0.13 * w.scale, feet(i) + 1.6 * w.scale, w.z + w.dz * 0.13 * w.scale, w.dx * (1 + w.v * 0.5), -0.1, w.dz * (1 + w.v * 0.5), own);
    }
    if (me && me.head && this.due(this, t, 0.3, me.speed > 4 ? B.hard : 2.6)) { const p = me.head.localToWorld(this.p.set(0.13, -0.05, 0)), q = me.head.localToWorld(this.q.set(1.13, -0.13, 0)).sub(p); this.out(t, p.x, p.y, p.z, q.x + me.vx * 0.9, q.y, q.z + me.vz * 0.9, 0.3); }
    this.mesh.visible = t - this.last < B.life; if (hemi) { const c = this.u.uCol.value, v = (q) => (hemi.color[q] * hemi.intensity + sun.color[q] * sun.intensity * 0.35) * 0.95 / Math.PI; c.setRGB(v('r'), v('g'), v('b')); }
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
