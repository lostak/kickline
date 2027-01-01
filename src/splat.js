// What the ground is made of, close up: grass, soil, gravel and sand, mixed by what lies highest (texture splatting). Where grass
// thins out the stones between it show first and its tufts last, instead of one picture fading into the other.
// One small tile holds how high each of the four stands, point by point (R grass, G soil, B gravel, A sand); it repeats without
// a seam, and a second look at it, larger and turned, hides that it does. The color stays the place's own (the photo from above, or
// the plan of the made ones): the tile only shades it, evenly, so nothing changes color as you come nearer.
// Pure down to splatTexture. tests/splat.accuracy.test.js.
import * as THREE from '../vendor/three.module.min.js';
import { rng } from './daily.js';
import { rain } from './erosion.js';
import { spare } from './spare.js';

export const SPLAT = { N: 256, SIZE: 1.6, BIG: 7.3, NEAR: [16, 75], DEEP: 0.022, EDGE: 0.16 };      // points; metres a tile; the larger look; seen from .. to m off; how high the relief stands (m); how sharp the change is
export const LAYERS = ['grass', 'soil', 'gravel', 'sand'];

/** The tile: 4 bytes a point, each layer spread over 0..255 with its middle at 128. A bit at a time (a generator) */
export function* splatWork(N = SPLAT.N, seed = 2207) {
  const r = rng(seed), px = new Uint8Array(N * N * 4), L = LAYERS.map(() => new Float32Array(N * N)), [grass, soil, gravel, sand] = L, w = (v) => ((v % N) + N) % N;
  // value noise that joins at the edges: f bumps across
  const noise = (f) => { const v = new Float32Array(f * f).map(() => r()); return (x, y) => { const u = x / N * f, t = y / N * f, i = Math.floor(u), j = Math.floor(t), a = u - i, b = t - j, A = a * a * (3 - 2 * a), B = b * b * (3 - 2 * b), q = (p, s) => v[((s % f) + f) % f * f + ((p % f) + f) % f]; return (q(i, j) * (1 - A) + q(i + 1, j) * A) * (1 - B) + (q(i, j + 1) * (1 - A) + q(i + 1, j + 1) * A) * B; }; };
  // stones of about c points across: each a dome of its own height
  const stones = function* (into, c, tall, share, rough) {
    const M = Math.round(N / c), C = N / M, at = Array.from({ length: M * M }, () => [0.15 + 0.7 * r(), 0.15 + 0.7 * r(), r(), r()]);
    for (let y = 0; y < N; y++) { if (y % 8 === 7) yield; for (let x = 0; x < N; x++) {
      const i = Math.floor(x / C), j = Math.floor(y / C); let a = 9, b = 9, who = null;
      for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const s = at[((j + q + M) % M) * M + (i + p + M) % M], dx = x / C - i - p - s[0], dy = y / C - j - q - s[1], d = Math.sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; who = s; } else if (d < b) b = d; }
      if (who[2] > share) continue; const edge = Math.min(1, (b - a) * 2.6), k = y * N + x; into[k] = Math.max(into[k], tall * (0.45 + 0.55 * who[3]) * Math.sqrt(edge) * (1 - 0.35 * Math.min(1, a)) + rough * (r() - 0.5));
    } }
  };
  // grass: short blades lying every way, the later ones on top
  for (let q = 0; q < N * N / 14; q++) { if (q % 300 === 299) yield; const t = r() * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), len = N * (0.03 + 0.045 * r()), x0 = r() * N, y0 = r() * N, tone = 0.3 + 0.7 * r(); for (let k = 0; k < len; k++) { const e = k / len, h = tone * (0.45 + 0.55 * e), x = Math.floor(w(x0 + c * k + s * 2 * e * e)), y = Math.floor(w(y0 + s * k - c * 2 * e * e)); grass[y * N + x] = Math.max(grass[y * N + x], h); if (e < 0.6) { const x1 = Math.floor(w(x + (Math.abs(s) > 0.7 ? 1 : 0))), y1 = Math.floor(w(y + (Math.abs(s) > 0.7 ? 0 : 1))); grass[y1 * N + x1] = Math.max(grass[y1 * N + x1], h * 0.85); } } }
  // soil: lumps, washed by the rain, with a few stones left on top
  { const a = noise(5), b = noise(13), c = noise(37), g = new Float32Array(N * N); for (let y = 0; y < N; y++) { if (y % 16 === 15) yield; for (let x = 0; x < N; x++) g[y * N + x] = 30 * (0.5 * a(x, y) + 0.32 * b(x, y) + 0.18 * c(x, y)); } yield* rain(g, N, N, 1, { wrap: true, seed: 5, drops: 0.35, life: 24, crumble: 1, slope: 1.6 }); for (let k = 0; k < g.length; k++) soil[k] = g[k] / 30 + 0.07 * (r() - 0.5); const s = new Float32Array(N * N); yield* stones(s, 13, 0.5, 0.16, 0); for (let k = 0; k < s.length; k++) if (s[k] > 0.05) soil[k] = Math.max(soil[k], 0.42 + s[k]); }
  yield* stones(gravel, 21, 1, 0.4, 0.08); yield* stones(gravel, 12, 0.72, 0.85, 0.08); yield* stones(gravel, 7, 0.4, 1, 0.06);
  // sand: grains, long low ripples, a pebble here and there
  { const a = noise(4), b = noise(90), s = new Float32Array(N * N); yield* stones(s, 10, 0.5, 0.07, 0); for (let y = 0; y < N; y++) { if (y % 16 === 15) yield; for (let x = 0; x < N; x++) { const k = y * N + x; sand[k] = 0.15 * (0.5 + 0.5 * Math.sin((y / N * 9 + 0.7 * a(x, y)) * 2 * Math.PI)) + 0.22 * a(x, y) + 0.3 * b(x, y) + 0.22 * r() + (s[k] > 0.05 ? 0.35 + s[k] : 0); } } }
  // every layer with the same middle and spread, so that shading by it neither lightens nor darkens
  for (const [c, g] of L.entries()) { yield; let m = 0, d = 0; for (const v of g) m += v; m /= g.length; for (const v of g) d += (v - m) ** 2; d = Math.sqrt(d / g.length); let sum = 0; const o = new Float32Array(g.length); for (let k = 0; k < g.length; k++) { o[k] = Math.max(0, Math.min(255, 128 + 52 * (g[k] - m) / d)); sum += o[k]; } const off = 128 - sum / g.length; for (let k = 0; k < g.length; k++) px[k * 4 + c] = Math.max(0, Math.min(255, Math.round(o[k] + off))); }
  return px;
}

export function splatTile(N, seed) { const g = splatWork(N, seed); let q; do q = g.next(); while (!q.done); return q.value; }

/** How much of each layer shows, from how much there is of it and how high it stands there (the shader's kMixed, for the tests) */
export function mixed(share, high, edge = SPLAT.EDGE) { const s = share.map((v, i) => (v > 0.001 ? v + 0.55 * high[i] : -9)), top = Math.max(...s) - edge, b = s.map((v) => Math.max(0, v - top)), all = b.reduce((a, v) => a + v, 0); return b.map((v) => v / all); }

// ...until it is made: plain grain, as light, so that no lawn is ever flat
const grain = (N) => { const r = rng(5), px = new Uint8Array(N * N * 4); for (let k = 0; k < px.length; k++) px[k] = 128 + 170 * (r() - 0.5); return px; };
let tex = null, work = null;
export function splatTexture() {
  if (tex) return tex; const N = SPLAT.N; tex = new THREE.DataTexture(grain(N), N, N, THREE.RGBAFormat); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true; work = splatWork(); return tex;
}
/** The tile is plain grain to begin with: a few ms of work on it, until it is done (once, for every place after) */
export function growSplat(ms = 3) { if (!work) return false; const end = performance.now() + ms; let q; do q = work.next(); while (!q.done && performance.now() < end); if (q.done) { work = null; tex.image.data.set(q.value); tex.needsUpdate = true; } return true; }
/** The same while nobody waits for anything (the menu, a pause between two downloads): most first places then open with their ground done */
export function growSplatEarly(later = spare, ms = 6) { splatTexture(); const go = () => { if (growSplat(ms)) later(go); }; later(go); }
const f = (v) => v.toFixed(4);
/** For a shader that has NOISE2 and vWp: kSplat(share of each layer, point, how much of it to show) -> rgb: what to multiply the color by; kRelief: how high it stands there, for the light */
export const SPLAT_GLSL = `
uniform sampler2D uSplat; float kRelief = 0.0;
vec4 kMixed(vec4 share, vec4 high) { vec4 s = share + 0.55 * high - 9.0 * step(share, vec4(0.001)), b = max(s - max(max(s.x, s.y), max(s.z, s.w)) + ${f(SPLAT.EDGE)}, 0.0); return b / (b.x + b.y + b.z + b.w); }
vec3 kSplat(vec4 share, vec2 p, float near) {
  vec4 a = texture2D(uSplat, p / ${f(SPLAT.SIZE)}, -1.6), b = texture2D(uSplat, mat2(0.8, 0.6, -0.6, 0.8) * p / ${f(SPLAT.BIG)}, -1.6), h = a * vec4(0.55, 0.8, 0.88, 0.85) + b * vec4(0.45, 0.2, 0.12, 0.15);      // (tufts of a hand's width in the grass; large stones would look like slabs)
  vec4 w = kMixed(share, h); float v = dot(w, h) - 0.5, t = dot(w, b) - 0.5;
  kRelief = max(0.0, near * 3.0 - 2.0) * ${f(SPLAT.DEEP)} * dot(w, a * vec4(0.6, 0.7, 1.0, 0.35));
  // grass is yellower at its tips, soil darker in its hollows, every stone its own gray
  vec3 tone = 1.0 + v * (w.x * vec3(1.35, 1.15, 0.8) + w.y * vec3(1.0, 1.05, 1.1) + w.z * vec3(1.15) + w.w * vec3(0.5, 0.52, 0.56)) + 0.18 * t;
  return mix(vec3(1.0), max(tone, vec3(0.12)), near);
}
`;
/** The same for Low: one look at the tile instead of two, no blending by height, no relief */
export const SPLAT_LITE_GLSL = `
uniform sampler2D uSplat; float kRelief = 0.0;
vec3 kSplat(vec4 share, vec2 p, float near) { vec4 w = share * (texture2D(uSplat, p / ${f(SPLAT.SIZE)}, -1.0) - 0.5); return max(1.0 + near * (w.x * vec3(1.35, 1.15, 0.8) + w.y * vec3(1.0, 1.05, 1.1) + w.z * vec3(1.15) + w.w * vec3(0.28, 0.29, 0.31)), vec3(0.12)); }
`;
/** Light on that relief: into the shader after its normal is known (a face seen edge-on has kd 0: never 0 / 0, speck.js) */
export const RELIEF_GLSL = `
  float khx = dFdx(kRelief), khy = dFdy(kRelief);
  if (abs(khx) + abs(khy) > 0.0) { vec3 kx = dFdx(-vViewPosition), ky = dFdy(-vViewPosition), k1 = cross(ky, normal), k2 = cross(normal, kx); float kd = dot(kx, k1); normal = normalize(max(abs(kd), 1e-12) * normal - sign(kd) * (khx * k1 + khy * k2)); }`;
/** The tile, to a shader that uses the two (from onBeforeCompile) */
export const withSplat = (sh) => { sh.uniforms.uSplat = { value: splatTexture() }; };
