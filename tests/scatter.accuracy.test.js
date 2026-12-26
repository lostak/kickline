// The sky the phone draws (src/scatter.js) against the scattering worked out ray by ray (scripts/atmosphere.js), and against what the
// real sky is known to do: blue overhead, paler to the horizon, red round a low sun, blue still over you after sunset.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Air, AIR } from '../scripts/atmosphere.js';
import { directions, lum, HEIGHT } from '../scripts/build-sky.mjs';
import { airAt, airK, ring, shares, skyColor, SCATTER } from '../src/scatter.js';

const clear = new Air(0.7), hazy = new Air(2.6);
test('the formula follows the model: heights of the sun the table was made for, and ones between', () => {
  for (const [air, dust] of [[clear, 0.7], [hazy, 2.6]]) for (const el of [70, 45, 30, 13, 5, 3, 1]) {
    const { c, bright } = airAt(el, dust); let sum = 0, worst = 0, n = 0, mean = 0; const S = directions(el).map((q) => ({ ...q, c: air.sky(q.d, q.s, HEIGHT) })); for (const q of S) mean += lum(q.c) / S.length;
    assert.ok(Math.abs(bright / mean - 1) < 0.05, `brightness at ${el}: ${bright} for ${mean}`);
    for (const q of S) { const a = skyColor(c, q.h, q.nu); for (let k = 0; k < 3; k++) { const e = Math.abs(a[k] * mean - q.c[k]) / (q.c[k] + mean * 0.15); sum += e; n++; worst = Math.max(worst, e); } }
    assert.ok(sum / n < 0.06 && worst < 0.4, `sun ${el}, dust ${dust}: ${(100 * sum / n).toFixed(1)} % on average, ${(100 * worst).toFixed(0)} % at worst`);
  }
});
test('Rayleigh: blue is scattered 5.7 times as much as red, and it shows', () => {
  assert.ok(Math.abs(AIR.RAY[2] / AIR.RAY[0] - (680 / 440) ** 4) < 0.1, 'the fourth power of the wavelength');
  const { c } = airAt(50), up = skyColor(c, 1, Math.sin(50 * Math.PI / 180)), low = ring(c, 0.02, 0.77); assert.ok(up[2] / up[0] > 3.5, `deep blue overhead: ${up}`); assert.ok(low[2] / low[0] < 2 && lum(low) > 2.5 * lum(up), `pale at the horizon: ${low}`);
});
test('a low sun reddens the sky round it, and only there', () => {
  const s = Math.sin(3 * Math.PI / 180), { c } = airAt(3), at = (h, az) => skyColor(c, h, h * s + Math.sqrt(1 - h * h) * Math.sqrt(1 - s * s) * Math.cos(az));
  const by = at(0.03, 0.3), off = at(0.03, Math.PI), up = at(0.9, Math.PI / 2); assert.ok(by[0] / by[2] > 2.5 && lum(by) > 1.8 * lum(off), `${by} ${off}`); assert.ok(up[2] > up[0] * 1.8, `still blue overhead: ${up}`);
  const dusk = skyColor(airAt(-4).c, 0.9, 0); assert.ok(dusk[2] > dusk[0], 'the blue hour');
});
test('it fades out as the last of the sunlight leaves the sky, and never jumps', () => {
  assert.equal(airK(-8), 0); assert.equal(airK(2), 1); let last = null; for (let e = -6; e <= 80; e += 0.25) { const a = airAt(e), q = [...ring(a.c, 0.1, 0), ...skyColor(a.c, 0.6, 0.2)]; if (last) q.forEach((v, i) => assert.ok(Math.abs(v - last[i]) < 0.12, `${e}`)); last = q; }
});
test('the shader does the same sum', () => {
  const f = SCATTER.match(/return max\((.*), vec3\(0\.0\)\)/s)[1], [, a, b, g, m] = SCATTER.match(/exp\(-([\d.]+) \* h\), f = exp\(-([\d.]+) \* h\), q = ([\d.]+) - ([\d.]+) \* nu/), pm = SCATTER.match(/nu \* nu, ([\d.]+)/)[1];
  const h = 0.23, nu = 0.61, e = Math.exp(-a * h), ff = Math.exp(-b * h), q = g - m * nu, p = [1, nu * nu, pm / (q * Math.sqrt(q))], s = shares(h, nu), want = [p[0], p[1], p[2], e, e * p[1], e * p[2], ff, ff * p[1], ff * p[2]]; want.forEach((v, i) => assert.ok(Math.abs(v - s[i]) < 1e-3, `${i}`));
  for (let i = 0; i < 9; i++) assert.equal(f.split(`a[${i}]`).length, 2, `a[${i}] once`);
  assert.ok(readFileSync(new URL('../src/skydata.js', import.meta.url)).length < 12000, 'a small table');
});
