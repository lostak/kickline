// Light from the sky as it is, for Low (image based lighting without the image): a wall that faces the sunset is lit warm and one
// turned away from it blue. Medium and High light things by a small picture of the sky (render.js bakeEnvironment); that costs a
// few reads a pixel. This is nine numbers a color (spherical harmonics, three's own LightProbe), worked out from the same sky.
// The plain light from above stays, and the nine say only what is different: flat ground keeps exactly the light it had.
// Pure. tests/skyprobe.accuracy.test.js.
import { skyColor } from './scatter.js';

export const PROBE = { UP: 10, ROUND: 20, GRAY: 0.6, MOST: 0.9 };      // directions looked in, from the horizon up and round; how even clouds make the light; the most a side may gain or lose of the light on flat ground
const step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;
/** The sky at elevation h, nu the cosine to the sun: skyfog.js SKY_AT in numbers. S: { hor, mid, top, haze, glow: [r, g, b], air: 27 numbers, airK } */
export function skyAt(S, h, nu) {
  const o = [0, 0, 0], a = S.airK > 0 ? skyColor(S.air, h, nu) : null, k1 = step(0, 0.18, h), k2 = step(0.18, 0.7, h), k3 = step(0, 0.11, h), g = Math.exp(-h * 7);
  for (let k = 0; k < 3; k++) { let c = mix(mix(S.hor[k], S.mid[k], k1), S.top[k], k2); if (a) c = mix(c, a[k], S.airK); o[k] = mix(S.haze[k], c + S.glow[k] * g, k3); } return o;
}
const basis = (x, y, z) => [0.282095, 0.488603 * y, 0.488603 * z, 0.488603 * x, 1.092548 * x * y, 1.092548 * y * z, 0.315392 * (3 * z * z - 1), 1.092548 * x * z, 0.546274 * (x * x - y * y)];
const LOBE = [0.886227 / 0.282095, ...Array(3).fill(2 * 0.511664 / 0.488603), 2 * 0.429043 / 1.092548, 2 * 0.429043 / 1.092548, 0.743125 / (3 * 0.315392), 2 * 0.429043 / 1.092548, 0.429043 / 0.546274];
/** The light on a surface that faces n, from nine numbers (three's shGetIrradianceAt) */
export const lightOn = (sh, [x, y, z]) => [0, 1, 2].map((k) => { const c = (i) => sh[i * 3 + k]; return c(0) * 0.886227 + 2 * 0.511664 * (c(1) * y + c(2) * z + c(3) * x) + 2 * 0.429043 * (c(4) * x * y + c(5) * y * z + c(7) * x * z) + c(6) * (0.743125 * z * z - 0.247708) + c(8) * 0.429043 * (x * x - y * y); });

/** The plain light from above (up) and below (down) as the same nine numbers: added in, it need not be worked out a second time for every pixel */
export function withPlain(sh, up, down, out = new Float32Array(27)) { out.set(sh); for (let k = 0; k < 3; k++) { out[k] += (up[k] + down[k]) / 2 / 0.886227; out[3 + k] += (up[k] - down[k]) / 2 / (2 * 0.511664); } return out; }

/** S: the sky (skyAt); sun: [x, y, z]; up, down: the plain light's two colors times its strength; cloud 0..1. The nine numbers (27) to add to it (withPlain) */
export function skyProbe(S, sun, up, down, cloud = 0) {
  const sh = new Float32Array(27), { UP, ROUND } = PROBE, w = 2 * Math.PI / (UP * ROUND);
  for (let i = 0; i < UP; i++) for (let j = 0; j < ROUND; j++) { const y = (i + 0.5) / UP, r = Math.sqrt(1 - y * y), a = (j + 0.5) / ROUND * 2 * Math.PI, x = Math.cos(a) * r, z = Math.sin(a) * r, L = skyAt(S, y, x * sun[0] + y * sun[1] + z * sun[2]), b = basis(x, y, z); for (let q = 0; q < 9; q++) for (let k = 0; k < 3; k++) sh[q * 3 + k] += L[k] * b[q] * w; }
  // as much of it on flat ground as the plain light gives, color by color; the ground's own light from below
  const flat = lightOn(sh, [0, 1, 0]), under = basis(0, 0, 0).map((_, q) => { let s = 0; for (let i = 0; i < UP; i++) for (let j = 0; j < ROUND; j++) { const y = -(i + 0.5) / UP, r = Math.sqrt(1 - y * y), a = (j + 0.5) / ROUND * 2 * Math.PI; s += basis(Math.cos(a) * r, y, Math.sin(a) * r)[q] * w; } return s; });
  const even = 1 - PROBE.GRAY * Math.max(0, Math.min(1, cloud));
  for (let k = 0; k < 3; k++) {
    const s = up[k] / Math.max(1e-5, flat[k]); for (let q = 0; q < 9; q++) sh[q * 3 + k] = sh[q * 3 + k] * s + under[q] * down[k] / Math.PI;
    // less what the plain light gives already: (up + down) / 2 all round, (up - down) / 2 more the more a surface faces up
    sh[k] -= (up[k] + down[k]) / 2 / 0.886227; sh[3 + k] -= (up[k] - down[k]) / 2 / (2 * 0.511664); for (let q = 0; q < 9; q++) sh[q * 3 + k] *= even;
  }
  const off = lightOn(sh, [0, 1, 0]); for (let k = 0; k < 3; k++) sh[k] -= off[k] / 0.886227;
  // never darker than a tenth of it, never twice as light
  let worst = 1; for (let i = 0; i < 48; i++) { const y = 1 - 2 * (i + 0.5) / 48, r = Math.sqrt(1 - y * y), a = i * 2.399963, d = lightOn(sh, [Math.cos(a) * r, y, Math.sin(a) * r]); for (let k = 0; k < 3; k++) { const plain = mix(down[k], up[k], (1 + y) / 2); worst = Math.max(worst, Math.abs(d[k]) / Math.max(1e-5, PROBE.MOST * plain)); } }
  if (worst > 1) for (let q = 0; q < 27; q++) sh[q] /= worst; return sh;
}
