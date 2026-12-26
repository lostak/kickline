// Fits the short sky formula (src/scatter.js) to the scattering worked out ray by ray (scripts/atmosphere.js) and writes src/skydata.js.
// Run: node scripts/build-sky.mjs
import { writeFileSync } from 'node:fs';
import { Air } from './atmosphere.js';

export const ELEV = [-6, -4, -2, -1, 0, 1, 2, 4, 7, 11, 16, 24, 34, 46, 58, 72], DUST = [0.7, 2.6], HEIGHT = 300, R = Math.PI / 180;
/** Directions over half the sky (the other half is the same), without the last degrees round the sun itself: { h, nu, d, w } */
export function directions(elev) {
  const s = [Math.cos(elev * R), Math.sin(elev * R), 0], out = [];
  for (const e of [0.7, 2, 4, 7, 11, 17, 25, 36, 50, 66, 85]) for (let a = 0; a <= 180; a += 15) { const d = [Math.cos(e * R) * Math.cos(a * R), Math.sin(e * R), Math.cos(e * R) * Math.sin(a * R)], nu = d[0] * s[0] + d[1] * s[1]; if (nu < 0.985) out.push({ h: d[1], nu, d, s, w: Math.cos(e * R) ** 0.5 }); }
  return out;
}
export const lum = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
function solve(M, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; [M[i], M[p]] = [M[p], M[i]]; [b[i], b[p]] = [b[p], b[i]]; for (let j = i + 1; j < n; j++) { const f = M[j][i] / M[i][i]; for (let k = i; k < n; k++) M[j][k] -= f * M[i][k]; b[j] -= f * b[i]; } }
  for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) b[i] -= M[i][k] * b[k]; b[i] /= M[i][i]; }
  return b;
}
export async function fit() {
  const { shares } = await import('../src/scatter.js'), MEAN = [], FIT = [];
  for (const dust of DUST) {
    const air = new Air(dust), means = [], fits = [];
    for (const el of ELEV) {
      const S = directions(el).map((q) => ({ ...q, c: air.sky(q.d, q.s, HEIGHT) })), mean = S.reduce((a, q) => a + lum(q.c), 0) / S.length, x = [];
      for (let k = 0; k < 3; k++) {
        const M = Array.from({ length: 9 }, () => new Float64Array(9)), b = new Float64Array(9);
        for (const q of S) { const f = shares(q.h, q.nu), W = q.w / (q.c[k] + mean * 0.15) ** 2; for (let i = 0; i < 9; i++) { b[i] += W * f[i] * q.c[k]; for (let j = 0; j < 9; j++) M[i][j] += W * f[i] * f[j]; } }
        for (let i = 0; i < 9; i++) M[i][i] *= 1 + 1e-3; x.push(solve(M, b));
      }
      means.push(+mean.toPrecision(4)); fits.push(Array.from({ length: 27 }, (_, n) => Math.round((x[n % 3][Math.floor(n / 3)] / mean) * 1000)));
    }
    MEAN.push(means); FIT.push(fits);
  }
  return { MEAN, FIT };
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const { MEAN, FIT } = await fit();
  writeFileSync(new URL('../src/skydata.js', import.meta.url), `// Made by scripts/build-sky.mjs: nine colors of the sky (in thousandths of its mean brightness) for each height of the sun, in clear and in hazy air.
export const ELEV = ${JSON.stringify(ELEV)}, DUST = ${JSON.stringify(DUST)};
export const MEAN = ${JSON.stringify(MEAN)};
export const FIT = [
${FIT.map((d) => '  [\n' + d.map((r) => '    ' + JSON.stringify(r)).join(',\n') + '\n  ]').join(',\n')}
];
`);
}
