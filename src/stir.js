// Water that somebody goes through (fluid simulation): the shallow water of fluid.js on a square of 9.6 m that goes along with you. Puddles after the rain, the
// edge of a lake or a river: wheels, feet, tires and falling drops push it aside, the waves run on, come back from the edge of the puddle and die down. The
// shaders that draw water (rain.js puddles, water.js) add its slope and its foam to their own by kStir(). Nothing is worked out where there is no water.
// tests/stir.accuracy.test.js.
import * as THREE from '../vendor/three.module.min.js';
import { Shallow, FLUID } from './fluid.js';

export const STIR = {
  BOARD: { ends: [0.2, -0.2], side: 0, r: 0.17, deep: 0.03, drag: 0.55 },         // what goes through it: m ahead of its middle for either axle, m to the side of it, how wide and deep it presses, how much of the water it takes along
  FOOT: { ends: [0], side: 0, r: 0.16, deep: 0.016, drag: 0.3 },
  CAR: { ends: [1.35, -1.35], side: 0.75, r: 0.24, deep: 0.03, drag: 0.6 },
  BIKE: { ends: [0.5, -0.5], side: 0, r: 0.15, deep: 0.02, drag: 0.4 },
  PUDDLE: 0.05, SHORE: 0.22,     // m: a puddle at its deepest; how fast a shore gets deeper (m a m)
  UP: 0.16, FAR: 3,              // m: a wheel higher than this over the water is not in it; farther than this in a frame, and it was put there
  LOOK: 0.3, SLOW: 0.1,          // s between two looks whether there is water about; s: a step is never longer
  SHOW: 3.2, DROPS: 5, DROP: 0.005,      // a slope looks this much steeper than it is (the low waves of a puddle are hard to see); drops in the square a frame at the most rain; m each lifts the water
};
export const SIZE = FLUID.N * FLUID.CELL;
const still = new THREE.DataTexture(new Uint8Array([128, 128, 0, 0]), 1, 1); still.needsUpdate = true;
export const STIR_U = { tex: { value: still }, at: { value: new THREE.Vector4(0, 0, SIZE / 2, 0) } };      // at: its middle (x, z), half its width, how much of it shows
export const stirUniforms = (sh) => { sh.uniforms.uStir = STIR_U.tex; sh.uniforms.uStirAt = STIR_U.at; };
/** kStir(the world's x, z) -> the slope along x and z, how white it is */
export const STIR_PARS = `#ifndef K_STIR
#define K_STIR
uniform sampler2D uStir; uniform vec4 uStirAt;
vec3 kStir(vec2 p) {
  if (uStirAt.w <= 0.0) return vec3(0.0); vec2 d = abs(p - uStirAt.xy); float k = uStirAt.w * (1.0 - smoothstep(${FLUID.EDGE.map((v) => v.toFixed(2)).join(', ')}, max(d.x, d.y) / uStirAt.z)); if (k <= 0.0) return vec3(0.0);
  vec4 t = textureLod(uStir, p * ${(1 / SIZE).toFixed(6)}, 0.0); return vec3((t.rg * 2.0 - 1.0) * ${(FLUID.REACH * STIR.SHOW).toFixed(3)}, t.b) * k;
}
#endif
`;
/** How deep the water at rest is, m. d: m from the shore (+ in it) or null; puddle: 0..1 */
export const deepAt = (d, puddle) => (d > 0 ? Math.min(FLUID.DEEP, 0.03 + d * STIR.SHORE) : puddle > 0.08 ? STIR.PUDDLE * puddle : 0);

export class Stir {
  // deep(x, z): m of water there; any(x, z): may there be some within SIZE of it?
  constructor(deep, any) { this.sim = new Shallow((x, z, out) => { out[0] = deep(x, z); }); this.deep = deep; this.any = any; this.was = new Map(); this.on = 0; this.near = false; this.wait = 0; this.T = 0; this.roll = 1; this.tex = null; }
  /** Somebody or something at (x, z), facing yaw, `up` m over the ground, `how` it presses. Every frame while it is near */
  go(id, x, z, yaw, up, how, dt) {
    if (!this.near || !(dt > 0) || !this.at || Math.max(Math.abs(x - this.at[0]), Math.abs(z - this.at[1])) > SIZE / 2 + 2) return false;
    const q = this.was.get(id), now = q || { x, z, yaw, T: -9 }, moved = Math.hypot(x - now.x, z - now.z), ok = q && up <= STIR.UP && now.T >= this.T - 2 && moved <= STIR.FAR; let hit = false;
    if (ok && moved > 0.002) for (const e of how.ends) for (const s of how.side ? [how.side, -how.side] : [0]) {
      const a = Math.sin(now.yaw), b = Math.cos(now.yaw), c = Math.sin(yaw), d = Math.cos(yaw); if (this.sim.push(now.x + a * e + b * s, now.z + b * e - a * s, x + c * e + d * s, z + d * e - c * s, how.r, how.deep, dt, how.drag)) hit = true;
    }
    now.x = x; now.z = z; now.yaw = yaw; now.T = this.T; if (!q) this.was.set(id, now); return hit;
  }
  /** Something big falls in */
  plunge(x, z) { if (!this.near) return false; let hit = false; for (let a = 0; a < 12; a++) { const t = a * Math.PI / 6; if (this.sim.drop(x + Math.cos(t) * 0.45, z + Math.sin(t) * 0.45, 0.07)) hit = true; } return hit; }
  /** Once a frame, after everybody went. (x, z): you; rain: 0..1. True when there is a new picture of it */
  update(dt, x, z, rain = 0) {
    this.T++; this.at = [x, z]; const U = STIR_U.at.value; if ((this.wait -= dt) <= 0) { this.wait = STIR.LOOK; this.near = this.any(x, z); if (!this.near) this.was.clear(); else if (this.was.size > 60) for (const [id, q] of this.was) if (q.T < this.T - 2) this.was.delete(id); }
    this.on = Math.max(0, Math.min(1, this.on + (this.near ? dt : -dt) * 4)); if (!this.near) { U.w = this.on; return false; }
    const s = this.sim; s.move(x, z); U.set(x, z, SIZE / 2, s.wet ? this.on : 0); if (!s.wet) return false;
    for (let n = Math.ceil(rain * STIR.DROPS); n > 0; n--) { const r = () => ((this.roll = (this.roll * 16807) % 2147483647) / 2147483647 - 0.5) * SIZE * 0.9; s.drop(x + r(), z + r(), STIR.DROP); }
    if (!s.step(Math.min(STIR.SLOW, dt))) return false;
    if (!this.tex) { const t = this.tex = new THREE.DataTexture(s.px, s.N, s.N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; STIR_U.tex.value = t; }
    this.tex.needsUpdate = true; return true;
  }
  dispose() { if (this.tex) this.tex.dispose(); this.tex = null; STIR_U.tex.value = still; STIR_U.at.value.w = 0; this.was.clear(); }
}
