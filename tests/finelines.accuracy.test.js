// Seams, screws, joints and grit are drawn as wide as the pixel they fall in: as dark in all as they are, from any distance, never
// a row of dashes that flickers when you move.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { GRIT } from '../src/noise.js';

const read = (n) => readFileSync(new URL(`../src/${n}`, import.meta.url), 'utf8'), render = read('render.js');
// a line of the shader, run here
const glsl = (body, ...names) => new Function(...names, `const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), { min, max, abs, floor } = Math, mix = (a, b, k) => a + (b - a) * k, smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }; ${body}`);
const kFine = glsl(/float kFine\(float d, float h, float w\) \{ (return [^}]+) \}/.exec(render)[1], 'd', 'h', 'w');

test('a line is as dark in all as it is, however wide the pixel: near it is sharp, far it is faint', () => {
  for (const h of [0.007, 0.012, 0.03]) for (const w of [0.001, 0.004, 0.02, 0.1, 0.4]) {
    let sum = 0, top = 0; const S = 1e-4; for (let d = -1; d < 1; d += S) { const v = kFine(Math.abs(d), h, w); sum += v * S; top = Math.max(top, v); }
    assert.ok(Math.abs(sum - 2 * h) < 0.1 * 2 * h, `h ${h}, pixel ${w}: ${sum} for ${2 * h}`); assert.ok(top <= Math.min(1, 2 * h / w) + 1e-9);
  }
});

test('nothing jumps from one pixel to the next: a ramp seam seen from 5 to 60 m, with the camera moved by a hand', () => {
  // sheets of 1.22 m across the view, pixels as wide as that distance makes them; the old line for comparison
  const old = (d) => { const t = Math.min(1, Math.max(0, (d - 0.003) / 0.008)); return 1 - t * t * (3 - 2 * t); }, e = (x) => { const f = x / 1.22 - Math.floor(x / 1.22); return Math.min(f, 1 - f) * 1.22; }; let now = 0, was = 0;
  for (const dist of [5, 10, 20, 40, 60]) { const w = dist * dist / 1.6 * 0.0014; let a = 0, b = 0, n = 0; for (let i = 0; i < 4000; i++) { const x = i * w, y = x + 0.02; a += Math.abs(kFine(e(x), 0.007, w + 0.004) - kFine(e(y), 0.007, w + 0.004)); b += Math.abs(old(e(x)) - old(e(y))); n++; } if (dist >= 10) { now += a / n; was += b / n; } }
  assert.ok(now < was * 0.35, `flicker ${now.toFixed(4)}, before ${was.toFixed(4)}`);
});

test('grit has the contrast that the mean of the grains in a pixel has: all of it up close, less and less further out', () => {
  const few = glsl(/float kFew\(float n, float w\) \{ ([^}]+) \}/.exec(GRIT)[1], 'n', 'w'); assert.equal(few(55, 0.005), 1); assert.equal(few(55, 0.4), 0);
  // square pixels of m x m grains, each 0 or 1 at random: how far their means are from the middle, against one grain
  let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const m of [2, 3, 5]) { let sum = 0, one = 0; for (let k = 0; k < 4000; k++) { let a = 0; for (let i = 0; i < m * m; i++) a += R() - 0.5; sum += (a / (m * m)) ** 2; one += (R() - 0.5) ** 2; } const real = Math.sqrt(sum / one), got = few(55, m / 55); assert.ok(Math.abs(got - real) < 0.15, `${m} grains across: ${got.toFixed(2)} for ${real.toFixed(2)}`); }
});

test('no surface draws fine grit without asking how wide a pixel is', () => {
  let n = 0; for (const f of readdirSync(new URL('../src/', import.meta.url)).filter((q) => q.endsWith('.js'))) for (const [i, line] of read(f).split('\n').entries()) for (const m of line.matchAll(/kH\(floor\(\w+ \* (\d+)\.0\)/g)) { n++; if (+m[1] > 20) assert.match(read(f).split('\n').slice(i, i + 6).join('\n'), /near|fw|kPx|kFew/, `${f}: ${line.trim().slice(0, 120)}`); }
  assert.ok(n > 2); assert.match(render, /NOISE_GLSL = NOISE2 \+ GRIT/); assert.ok(!/smoothstep\(0\.003, 0\.011/.test(render));
});
