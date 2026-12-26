// The sky's own colors: sunlight scattered by the air (Rayleigh: blue six times as much as red) and by the dust in it (Mie: mostly
// onwards, round the sun), with ozone taking the yellow out of a high sky at dusk. scripts/atmosphere.js works all of that out along
// each ray; here is the short formula fitted to it (scripts/build-sky.mjs, skydata.js) that a phone draws: nine colors for a sun
// at a height, over how high you look and how far from the sun. Pure (tests/scatter.accuracy.test.js); render.js and skyfog.js draw it.
import { ELEV, DUST, MEAN, FIT } from './skydata.js';

export const UP = [0, 4, 14], G = 0.7;          // how fast the three layers thin out going up; how much of the dust's light goes onwards
export const DIM = [-5, 1];                    // degrees: below, there is no sunlight left in the sky; above, the sky is all of it
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
export const lumOf = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
/** The nine shares of a direction: h how high it looks (sine), nu the cosine between it and the sun */
export function shares(h, nu) { const m = (1 - G) ** 3 / (1 + G * G - 2 * G * nu) ** 1.5, out = []; for (const k of UP) { const e = k ? Math.exp(-k * h) : 1; out.push(e, e * nu * nu, e * m); } return out; }

/** The air with the sun `elev` degrees up: { c: nine colors (27 numbers), bright: how bright that sky is on average over all of it, sunlight before the air being 1 }. dust: 0.7 very clear .. 2.6 a hazy city */
export function airAt(elev, dust = DUST[0]) {
  const e = clamp(elev, ELEV[0], ELEV[ELEV.length - 1]); let i = 0; while (i < ELEV.length - 2 && e > ELEV[i + 1]) i++;
  const t = (e - ELEV[i]) / (ELEV[i + 1] - ELEV[i]), d = clamp((dust - DUST[0]) / (DUST[1] - DUST[0]), 0, 1), at = (T, k) => lerp(lerp(T[0][i][k], T[0][i + 1][k], t), lerp(T[1][i][k], T[1][i + 1][k], t), d);
  const c = new Float32Array(27); for (let k = 0; k < 27; k++) c[k] = at(FIT, k) / 1000;
  const m = (q) => Math.exp(lerp(Math.log(MEAN[q][i]), Math.log(MEAN[q][i + 1]), t));
  return { c, bright: lerp(m(0), m(1), d) };
}
/** The color of a direction out of the nine (what the shader does) */
export function skyColor(c, h, nu) { const s = shares(Math.max(0, h), nu), o = [0, 0, 0]; for (let i = 0; i < 9; i++) for (let k = 0; k < 3; k++) o[k] += c[i * 3 + k] * s[i]; return o.map((v) => Math.max(0, v)); }
/** All round at one height, for what has one color to every side (the haze, the water, a wet street) */
export function ring(c, h, up) { const o = [0, 0, 0], n = 12, r = Math.sqrt(1 - h * h), s = Math.sqrt(1 - up * up); for (let i = 0; i < n; i++) { const q = skyColor(c, h, h * up + r * s * Math.cos(((i + 0.5) / n) * Math.PI)); for (let k = 0; k < 3; k++) o[k] += q[k] / n; } return o; }
/** How much of the sky is this, by the height of the sun */
export const airK = (elev) => { const t = clamp((elev - DIM[0]) / (DIM[1] - DIM[0]), 0, 1); return t * t * (3 - 2 * t); };

export const SCATTER = `vec3 kScatter(vec3 a[9], float h, float nu) { float e = exp(-${UP[1].toFixed(1)} * h), f = exp(-${UP[2].toFixed(1)} * h), q = ${(1 + G * G).toFixed(4)} - ${(2 * G).toFixed(3)} * nu; vec3 p = vec3(1.0, nu * nu, ${((1 - G) ** 3).toFixed(5)} / (q * sqrt(q)));
  return max((a[0] + a[3] * e + a[6] * f) + (a[1] + a[4] * e + a[7] * f) * p.y + (a[2] + a[5] * e + a[8] * f) * p.z, vec3(0.0)); }`;
