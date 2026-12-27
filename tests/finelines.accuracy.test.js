// Seams, screws, joints and grit are drawn as wide as the pixel they fall in: as dark in all as they are, from any distance, never
// a row of dashes that flickers when you move.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { GRIT, noisePixels } from '../src/noise.js';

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

test('no surface draws fine grit as squares, nor without asking how wide a pixel is', () => {
  let n = 0; for (const f of readdirSync(new URL('../src/', import.meta.url)).filter((q) => q.endsWith('.js'))) { const src = read(f), lines = src.split('\n');
    for (const m of src.matchAll(/kH\(floor\(\w+ \* (\w+)(\.\d+)?\)/g)) assert.ok(+m[1] < 20, `${f}: square grains, ${m[0]}`);
    for (const [i, line] of lines.entries()) if (f !== 'noise.js' && /kGrain\(|kGrit\(/.test(line)) { n++; assert.match(lines.slice(Math.max(0, i - 2), i + 6).join('\n'), /near|fine|fw|kPx|kFew|kWide\(|\bpx\b/, `${f}: ${line.trim().slice(0, 120)}`); } }
  assert.ok(n > 6, `${n} surfaces with grit`); assert.match(render, /NOISE_GLSL = NOISE2 \+ GRIT/); assert.ok(!/smoothstep\(0\.003, 0\.011/.test(render));
});

test('beside a grain grit leaves the color alone, and on average it makes nothing darker or lighter', () => {
  const [, far, mid, back, k] = GRIT.match(/float kGrit\(vec2 p, float n, float w\) \{ float few = kFew\(n, w\); if \(few <= 0\.0\) return ([\d.]+); vec2 g = kGrain\(p \* n\); return ([\d.]+) \+ \(g\.x - ([\d.]+)\) \* g\.y \* ([\d.]+) \* few; \}/) || []; assert.equal(+far, 0.5); assert.equal(+mid, 0.5); assert.equal(+back, 0.5); assert.ok(+k <= 2);
  const px = noisePixels(); let sum = 0; for (let i = 0; i < 65536; i++) sum += px[i * 2] / 255; assert.ok(Math.abs(sum / 65536 - 0.5) < 0.02, `mean shade of the grains ${(sum / 65536).toFixed(3)}`);
});

test('a pit in the concrete is round and whole: never the square of its cell, and each lies somewhere else in it', () => {
  // the shader's own numbers (GRIT, kGrain)
  const m = GRIT.match(/f = q - c - 0\.5 \+ ([\d.]+) \* \(fract\(t\.y \* vec2\(([\d.]+), ([\d.]+)\)\) - 0\.5\); f\.y \*= 1\.0 \+ ([\d.]+) \* fract\(t\.y \* ([\d.]+)\);[\s\S]*?smoothstep\(([\d.]+), ([\d.]+), length\(f\)\)/); assert.ok(m, 'kGrain as this test knows it'); const [move, ax, ay, flat, af, out, inn] = m.slice(1).map(Number), fr = (x) => x - Math.floor(x);
  const px = noisePixels(), at = (x, y, i) => { const t = px[i * 2 + 1] / 255, u = x - 0.5 + move * (fr(t * ax) - 0.5), v = (y - 0.5 + move * (fr(t * ay) - 0.5)) * (1 + flat * fr(t * af)), k = Math.max(0, Math.min(1, (Math.hypot(u, v) - out) / (inn - out))); return k * k * (3 - 2 * k); };
  const mids = []; for (let i = 0; i < 400; i++) {
    for (let k = 0; k <= 10; k++) for (const [x, y] of [[k / 10, 0], [k / 10, 1], [0, k / 10], [1, k / 10]]) assert.ok(at(x, y, i) < 0.02, `cell ${i}: cut off at its edge`);
    let area = 0, sx = 0, sy = 0; for (let a = 0.5; a < 20; a++) for (let b = 0.5; b < 20; b++) { const v = at(a / 20, b / 20, i); area += v; sx += v * a / 20; sy += v * b / 20; } const share = area / 400; assert.ok(share > 0.12 && share < 0.4, `cell ${i}: ${share.toFixed(2)} of it`); mids.push([sx / area, sy / area]);
  }
  for (const c of [0, 1]) { const v = mids.map((q) => q[c]); assert.ok(Math.max(...v) - Math.min(...v) > 0.18, 'not in rows'); }
  for (const src of ['render.js', 'curbstone.js']) assert.ok(!/float (sp|gr) = kH\(floor/.test(readFileSync(new URL(`../src/${src}`, import.meta.url), 'utf8')), `${src}: no square grains`);
});
