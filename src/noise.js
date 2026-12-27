// The random grain behind every drawn surface (concrete, asphalt, grass, leaves, clouds), read from one
// small texture. It used to be worked out per pixel with sin(): 16 of them for a patch of concrete, up to
// 48 for a pixel of leaves. A bilinear read gives the same smooth value noise in one step (the texture
// unit does the four-corner blend), and the grain no longer depends on how exactly a phone works out sin().
// R holds 256 x 256 random values; G holds R moved by (37, 17), so two neighbouring slices of 3D noise come
// back from a single read. No mipmaps: the callers fade their own detail with distance, as before.
import * as THREE from '../vendor/three.module.min.js';
import { rng } from './daily.js';

export const NOISE_N = 256, SLICE = [37, 17];

export function noisePixels(seed = 4711) {
  const N = NOISE_N, r = rng(seed), v = new Uint8Array(N * N), px = new Uint8Array(N * N * 2);
  for (let i = 0; i < v.length; i++) v[i] = Math.floor(r() * 256);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = y * N + x;
    px[o * 2] = v[o]; px[o * 2 + 1] = v[((y + SLICE[1]) % N) * N + ((x + SLICE[0]) % N)];
  }
  return px;
}

let tex = null;
export function noiseTexture() {
  if (tex) return tex;
  tex = new THREE.DataTexture(noisePixels(), NOISE_N, NOISE_N, THREE.RGFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false; tex.needsUpdate = true;
  return tex;
}

// kH: a random number per whole-number cell. kN: smooth 2D noise. Both 0..1, like the old ones. A cell's
// 256-wide block is nudged by which block it is, so fine grit doesn't repeat in straight lines.
// Grit for a surface (fragment shaders, with NOISE2). kFew: how much of its contrast is left where a pixel holds more than one of its n grains
// a meter: the mean of many differs less than one does. w: how wide that pixel is, m (kWide). kGrit: the shade of a grain, 0.5 beside it, with that done.
// Left out, it flickers when you move (tests/finelines.accuracy.test.js)
// kGrain: a pit or a pebble in a cell: its random number (kH) and how far this point is in it. Round, uneven, and each somewhere else in its cell: with the whole cell
// in one color, concrete had square pixels on it wherever you came close
export const GRIT = `
float kFew(float n, float w) { return clamp(0.85 / (w * n) - 0.06, 0.0, 1.0); }
vec2 kGrain(vec2 q) {
  vec2 c = floor(q); ivec2 i = ivec2(c); i += (i.yx >> 8) * 57; vec2 t = texelFetch(uKNoise, i & 255, 0).rg, f = q - c - 0.5 + 0.24 * (fract(t.y * vec2(7.0, 19.0)) - 0.5); f.y *= 1.0 + 0.7 * fract(t.y * 41.0);
  return vec2(t.x, smoothstep(0.38, 0.24, length(f)));
}
float kGrit(vec2 p, float n, float w) { float few = kFew(n, w); if (few <= 0.0) return 0.5; vec2 g = kGrain(p * n); return 0.5 + (g.x - 0.5) * g.y * 1.5 * few; }
float kWide(vec2 p) { vec2 w = fwidth(p) + 0.0005; return sqrt(w.x * w.y); }
`;
export const NOISE2 = `
uniform sampler2D uKNoise;
float kH(vec2 p){ ivec2 i = ivec2(p); i += (i.yx >> 8) * 57; return texelFetch(uKNoise, i & 255, 0).r; }
float kN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return textureLod(uKNoise, (i + f + 0.5) / 256.0, 0.0).r; }
`;
export const NOISE3 = `
uniform sampler2D uKNoise;
float kN3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  vec2 g = textureLod(uKNoise, (i.xy + vec2(${SLICE[0]}.0, ${SLICE[1]}.0) * i.z + f.xy + 0.5) / 256.0, 0.0).rg; return mix(g.x, g.y, f.z); }
`;
// hand the texture to a shader that uses the functions above (from onBeforeCompile)
export const withNoise = (sh) => { sh.uniforms.uKNoise = { value: noiseTexture() }; };
