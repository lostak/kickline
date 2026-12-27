// What the water mirrors: the sky as it is drawn (skyfog.js), and in front of it whatever stands round the shore, the hills and the
// buildings of the town. Tracing a ray over the land for every dot of water would take dozens of steps; instead the skyline is
// looked at once from the water's edge nearest to you, as a ring of heights all round, and each dot looks its own up in there. It
// is taken again when you have moved on, a little a frame. Pure but for the picture it is kept in (tests/mirror.accuracy.test.js).
import * as THREE from '../vendor/three.module.min.js';

export const MIRROR = {
  N: 128,                                 // directions
  FROM: 24, GROW: 1.085, TO: 14000,       // m: the first step out over the land, how much longer each next one is, and how far it looks
  FIND: 1400,                             // m: water farther from you than this mirrors the sky alone
  MOVE: 45, EASE: 1.2,                    // m you go before it looks again; s in which the new ring takes over from the old
  TOWN: 900, LOW: 2.5,                    // m: buildings count this far, and from this height
  NIGH: 0.85,                             // (the nearer you are to a hill the higher it stands: up to here)
  SIDE: [0.35, 1.1],                      // seen from this far aside, in distances to it, it is no longer in that direction
  PAST: [1, 1.3],                         // water on the far side of a building or a hill, in distances to it: it isn't in front of that any more
  BUDGET: 0.4,                            // ms a frame
};
const TURN = Math.PI * 2;

/** The water nearest to (x, z): { x, z, d }, or null. depth(x, z): metres from the shore, + in the water */
export function nearestWater(depth, x, z) {
  if (depth(x, z) > 1) return { x, z, d: 0 };
  for (let r = 8; r < MIRROR.FIND; r += Math.max(8, r * 0.06)) { const n = Math.max(12, Math.min(48, Math.ceil(r / 6))); for (let i = 0; i < n; i++) { const a = (i / n) * TURN, u = x + Math.cos(a) * r, v = z + Math.sin(a) * r; if (depth(u, v) > 1) return { x: u, z: v, d: r }; } }
  return null;
}
/** (generator) The ring seen from `at` { x, y, z }: four numbers a direction (cos, sin of i / N turns): how steeply it rises to the skyline there (tangent), 1 / m to it, how much of it is a building, 0.
 *  ground(x, z): the land, in metres on the scale of at.y, or null. buildings: [{ pts: [{ x, z }], h }], top: how high one's roof is on that scale */
export function* ringOf(at, ground, buildings, top, out) {
  const { N } = MIRROR;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TURN, c = Math.cos(a), s = Math.sin(a); let up = 0, far = MIRROR.TO;
    for (let t = MIRROR.FROM; t < MIRROR.TO; t *= MIRROR.GROW) { const h = ground(at.x + c * t, at.z + s * t); if (h != null && (h - at.y) / t > up) { up = (h - at.y) / t; far = t; } }
    out[i * 4] = up; out[i * 4 + 1] = 1 / far; out[i * 4 + 2] = out[i * 4 + 3] = 0; if (i % 4 === 3) yield;
  }
  let n = 0;
  for (const b of buildings) {
    if (++n % 24 === 0) yield; if (!(b.h > MIRROR.LOW) || !b.pts.length) continue; const p0 = b.pts[0]; if (Math.hypot(p0.x - at.x, p0.z - at.z) > MIRROR.TOWN) continue; const roof = top(b) - at.y; if (roof <= 0) continue;
    for (let i = 0; i < b.pts.length; i++) {      // (wall by wall: every direction that goes through it)
      const p = b.pts[i], q = b.pts[(i + 1) % b.pts.length], px = p.x - at.x, pz = p.z - at.z, qx = q.x - at.x, qz = q.z - at.z; let a = Math.atan2(pz, px) / TURN * N, w = Math.atan2(qz, qx) / TURN * N - a; if (w > N / 2) w -= N; if (w < -N / 2) w += N; if (w < 0) { a += w; w = -w; }
      for (let j = Math.ceil(a); j <= a + w; j++) {
        const g = (j / N) * TURN, c = Math.cos(g), s = Math.sin(g), ex = qx - px, ez = qz - pz, den = c * ez - s * ex; if (Math.abs(den) < 1e-6) continue; const t = Math.max(3, (px * ez - pz * ex) / den), o = (((j % N) + N) % N) * 4;
        if (roof / t > out[o]) { out[o] = roof / t; out[o + 1] = 1 / t; out[o + 2] = 1; }
      }
    }
  }
  soften(out);
}
/** Every direction takes some of its neighbors' (water never shows a hard edge), going round */
export function soften(r) { const n = r.length / 4, was = Float32Array.from(r); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) r[i * 4 + k] = was[i * 4 + k] * 0.4 + (was[((i + 1) % n) * 4 + k] + was[((i + n - 1) % n) * 4 + k]) * 0.2 + (was[((i + 2) % n) * 4 + k] + was[((i + n - 2) % n) * 4 + k]) * 0.1; }
/** What the shader does: { up: how high (sine) the skyline stands from (x, y, z) on the water, looking to (dx, dz); near: 1 / m to it; town: 0..1 } */
export function skylineAt(ring, at, x, y, z, dx, dz) {
  const { N } = MIRROR, l = Math.hypot(dx, dz) || 1, u = (((Math.atan2(dz, dx) / TURN) % 1) + 1) % 1 * N, i = Math.floor(u) % N, j = (i + 1) % N, k = u - Math.floor(u), m = (o) => ring[i * 4 + o] * (1 - k) + ring[j * 4 + o] * k;
  const near = m(1), ox = x - at.x, oz = z - at.z, d = Math.max(-4 / near, (ox * dx + oz * dz) / l), side = Math.abs(ox * dz - oz * dx) / l * near, gone = ([a, b], v) => { const w = Math.max(0, Math.min(1, (v - a) / (b - a))); return 1 - w * w * (3 - 2 * w); };
  const t = (Math.max(0, m(0) - (y - at.y) * near) / (1 - Math.min(MIRROR.NIGH, d * near))) * gone(MIRROR.SIDE, side) * gone(MIRROR.PAST, d * near); return { up: t / Math.sqrt(1 + t * t), near, town: m(2) };
}
export const MIRROR_GLSL = `uniform sampler2D uRing; uniform vec4 uRingAt; uniform vec3 uRingLand, uRingTown;
vec3 kSkyline(vec3 p, vec2 d) {
  d = normalize(d + vec2(1e-5, 0.0)); vec4 r = texture2D(uRing, vec2(atan(d.y, d.x) * 0.15915494 + ${(0.5 / MIRROR.N).toFixed(6)}, 0.5)); r.y *= 0.001;      // (kept as 1 / km)
  vec2 o = p.xz - uRingAt.xz; float side = abs(o.x * d.y - o.y * d.x) * r.y, on = dot(o, d) * r.y;
  float t = max(0.0, r.x - (p.y - uRingAt.y) * r.y) / (1.0 - clamp(on, -4.0, ${MIRROR.NIGH.toFixed(2)})) * (1.0 - smoothstep(${MIRROR.SIDE[0].toFixed(2)}, ${MIRROR.SIDE[1].toFixed(2)}, side)) * (1.0 - smoothstep(${MIRROR.PAST[0].toFixed(2)}, ${MIRROR.PAST[1].toFixed(2)}, on)) * uRingAt.w;
  return vec3(t / sqrt(1.0 + t * t), r.y, r.z);
}`;

/** The ring as the shader has it, kept up to date */
export class Mirror {
  constructor(uniforms) {
    const n = MIRROR.N * 4; this.u = uniforms; this.now = new Float32Array(n); this.old = new Float32Array(n); this.goal = new Float32Array(n); this.half = new Uint16Array(n); this.k = 1; this.job = this.from = null;
    this.tex = new THREE.DataTexture(this.half, MIRROR.N, 1, THREE.RGBAFormat, THREE.HalfFloatType); this.tex.wrapS = THREE.RepeatWrapping; this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter; this.tex.needsUpdate = true;
    this.u.ring.value = this.tex; this.u.at.value.set(0, 0, 0, 0);
  }
  /** Every frame. (x, z): you. W: { depth, level, ground, buildings, top }; anew: looks again though you stand still (more land has come in) */
  update(dt, x, z, W, anew = false) {
    const A = this.u.at.value;
    if (anew) this.from = null;
    if (!this.job && (!this.from || Math.hypot(x - this.from.x, z - this.from.z) > MIRROR.MOVE)) {
      this.from = { x, z }; const w = nearestWater(W.depth, x, z), y = w && W.level(w.x, w.z); if (y == null) { A.w = 0; return; }
      this.next = { x: w.x, y, z: w.z }; this.job = ringOf(this.next, W.ground, W.buildings, W.top, this.goal);
    }
    if (this.job) {
      const end = performance.now() + MIRROR.BUDGET; let r; do r = this.job.next(); while (!r.done && performance.now() < end); if (!r.done) return;
      this.job = null; this.old.set(this.now); this.k = A.w && Math.hypot(A.x - this.next.x, A.z - this.next.z) < 300 ? 0 : 1; A.set(this.next.x, this.next.y, this.next.z, 1); this.lay();
    } else if (this.k < 1) { this.k = Math.min(1, this.k + dt / MIRROR.EASE); this.lay(); }
  }
  lay() { for (let i = 0; i < this.now.length; i++) { this.now[i] = this.old[i] + (this.goal[i] - this.old[i]) * this.k; this.half[i] = THREE.DataUtils.toHalfFloat(this.now[i] * (i % 4 === 1 ? 1000 : 1)); } this.tex.needsUpdate = true; }
  dispose() { this.tex.dispose(); this.u.at.value.w = 0; }
}
