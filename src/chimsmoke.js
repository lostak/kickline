// Smoke from the chimneys of the houses that have somebody home (trim.js chimneys gives the stacks). Each fire is a string
// of puffs that rise, lean over with the wind, grow and thin out. Where a puff is at time t is one sum, worked out by the
// graphics card: one draw for the whole town, nothing kept, nothing sent. puffAt() is that same sum in plain numbers
// (tests/chimsmoke.accuracy.test.js holds the two together).
import * as THREE from '../vendor/three.module.min.js';

export const SMOKE = {
  puffs: 14, life: 7.5,             // to a chimney; seconds until one is gone
  rise: 3.4, wind: [0.86, 0.51], lean: 7.5,      // m up and m downwind over a life; the wind's way (x, z)
  r: [0.17, 1.15],                  // m across the middle, leaving the pot and at the end
  dense: 0.4,  far: [130, 190],     // how much of what is behind the thickest puff hides; m, where it thins out and is gone
  fires: { day: 0.3, golden: 0.45, dusk: 0.7, night: 0.55, dark: 0.55 }, most: { low: 24, medium: 50, high: 90 },
};
const some = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
/** The stacks that can have a fire under them: { x, y, z, own }, own 0..1, the ones that burn even by day first */
export function fires(stacks, quality = 'high') {
  const part = Math.max(...Object.values(SMOKE.fires)), most = SMOKE.most[quality] || SMOKE.most.high;
  return stacks.map((s) => ({ x: s.x, y: s.y + 0.34, z: s.z, own: some(s.x, s.z) })).filter((s) => s.own < part).sort((a, b) => a.own - b.own).slice(0, most);
}
/** How many of that list burn in this light */
export const burning = (list, mood) => { const part = SMOKE.fires[mood] ?? SMOKE.fires.day; let n = 0; while (n < list.length && list[n].own < part) n++; return n; };
/** Puff k of a fire at t seconds, from the pot: { x, y, z, r, a } (a: how much it hides) */
export function puffAt(own, k, t) {
  const S = SMOKE, g = (((t / S.life + k / S.puffs + own * 7) % 1) + 1) % 1, sway = Math.sin(t * 0.7 + own * 40 + g * 5) * 0.35 * g, w = S.lean * g * g * (0.8 + 0.4 * ((own * 13) % 1)) + sway;
  return { x: S.wind[0] * w - S.wind[1] * sway, y: S.rise * g * (1.35 - 0.35 * g), z: S.wind[1] * w + S.wind[0] * sway, r: S.r[0] + (S.r[1] - S.r[0]) * Math.sqrt(g) * g ** 0.25, a: S.dense * Math.min(1, g * 9) * (1 - g) ** 1.4 };
}
const f = (v) => (Number.isInteger(v) ? v.toFixed(1) : String(v)), S = SMOKE;
export const PUFF_GLSL = `
      float g = fract(uT / ${f(S.life)} + aPuff.y / ${f(S.puffs)} + aPuff.x * 7.0), sway = sin(uT * 0.7 + aPuff.x * 40.0 + g * 5.0) * 0.35 * g;
      float w = ${f(S.lean)} * g * g * (0.8 + 0.4 * fract(aPuff.x * 13.0)) + sway;
      vec3 at = aAt + vec3(${f(S.wind[0])} * w - ${f(S.wind[1])} * sway, ${f(S.rise)} * g * (1.35 - 0.35 * g), ${f(S.wind[1])} * w + ${f(S.wind[0])} * sway);
      float r = ${f(S.r[0])} + ${f(+(S.r[1] - S.r[0]).toFixed(4))} * pow(g, 0.75);
      vA = ${f(S.dense)} * min(1.0, g * 9.0) * pow(1.0 - g, 1.4);`;

export class ChimneySmoke {
  constructor(list, time) {
    const n = list.length * S.puffs, at = new Float32Array(n * 3), puff = new Float32Array(n * 2); let i = 0; const box = new THREE.Box3(), p = new THREE.Vector3();
    for (const q of list) { box.expandByPoint(p.set(q.x, q.y, q.z)); for (let k = 0; k < S.puffs; k++, i++) { at.set([q.x, q.y, q.z], i * 3); puff.set([q.own, k], i * 2); } }
    const G = new THREE.InstancedBufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); G.setIndex([0, 1, 2, 0, 2, 3]);
    G.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 3)); G.setAttribute('aPuff', new THREE.InstancedBufferAttribute(puff, 2)); G.instanceCount = n; this.list = list; G.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); G.boundingSphere.radius += S.lean + S.rise;
    this.u = { uT: time, uCol: { value: new THREE.Color() } };
    const M = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `uniform float uT; attribute vec3 aAt; attribute vec2 aPuff; varying vec2 vQ; varying float vA, vS;
    void main() {${PUFF_GLSL}
      vec4 mv = viewMatrix * vec4(at, 1.0); vA *= 1.0 - smoothstep(${f(S.far[0])}, ${f(S.far[1])}, -mv.z); vA *= smoothstep(0.6, 3.0, -mv.z);
      float c = cos(aPuff.x * 50.0 + aPuff.y * 2.4 + g), s = sin(aPuff.x * 50.0 + aPuff.y * 2.4 + g); vQ = position.xy; vS = aPuff.x * 90.0 + aPuff.y * 7.0;
      mv.xy += mat2(c, s, -s, c) * position.xy * r * step(0.004, vA); gl_Position = projectionMatrix * mv;
    }`,
      fragmentShader: `uniform vec3 uCol; varying vec2 vQ; varying float vA, vS;
    float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p) { vec2 i = floor(p), t = fract(p); t = t * t * (3.0 - 2.0 * t); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), t.x), mix(h(i + vec2(0.0, 1.0)), h(i + 1.0), t.x), t.y); }
    void main() {
      float d = dot(vQ, vQ); if (d > 1.0) discard; vec2 p = vQ * 1.9 + vS; float b = n(p) * 0.65 + n(p * 2.3) * 0.35, soft = 1.0 - d;
      gl_FragColor = vec4(uCol * (0.86 + 0.28 * b), vA * smoothstep(0.0, 1.25, soft * (0.45 + 1.1 * b)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
    this.mesh = new THREE.Mesh(G, M); this.mesh.name = 'chimneySmoke'; this.mesh.renderOrder = 6; this.mesh.matrixAutoUpdate = false;
  }
  /** what lights it: the sky's light from all round, and some of the sun's or the moon's */
  light(hemi, sun, mood) {
    if (this.mood !== mood) { this.mood = mood; const n = burning(this.list, mood); this.mesh.geometry.instanceCount = n * S.puffs; this.mesh.visible = n > 0; }
    const c = this.u.uCol.value, a = hemi, b = sun, k = 0.85 / Math.PI, v = (q) => (a.color[q] * a.intensity + b.color[q] * b.intensity * 0.35) * k; c.setRGB(v('r'), v('g'), v('b'));
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
