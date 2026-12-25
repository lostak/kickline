// The grain texture: a fair spread of random values, the second channel is the first moved by SLICE (that is
// what makes one read give two slices of 3D noise), and it wraps round without a seam.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noisePixels, NOISE_N as N, SLICE, NOISE2, NOISE3 } from '../src/noise.js';
import fs from 'node:fs';

const px = noisePixels(), R = (x, y) => px[(((y % N) + N) % N * N + ((x % N) + N) % N) * 2] / 255, G = (x, y) => px[(((y % N) + N) % N * N + ((x % N) + N) % N) * 2 + 1] / 255;

test('values are spread evenly over 0..1 and neighbours have nothing to do with each other', () => {
  let s = 0, s2 = 0, c = 0; const bins = new Array(16).fill(0);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = R(x, y); s += v; s2 += v * v; c += (v - 0.5) * (R(x + 1, y) - 0.5) + (v - 0.5) * (R(x, y + 1) - 0.5); bins[Math.min(15, v * 16 | 0)]++; }
  const n = N * N, mean = s / n, vr = s2 / n - mean * mean;
  assert.ok(Math.abs(mean - 0.5) < 0.01, `mean ${mean}`); assert.ok(Math.abs(vr - 1 / 12) < 0.003, `variance ${vr}`);
  assert.ok(Math.abs(c / (2 * n) / vr) < 0.02, `correlation ${c / (2 * n) / vr}`);
  for (const b of bins) assert.ok(Math.abs(b / (n / 16) - 1) < 0.1, `bin ${b}`);
  assert.deepEqual(noisePixels(), px, 'the same on every device');
});

test('the second channel is the next slice of 3D noise, so the noise has no jump between slices', () => {
  for (let i = 0; i < 2000; i++) { const x = i * 7 % 300 - 20, y = i * 13 % 300 - 20; assert.equal(G(x, y), R(x + SLICE[0], y + SLICE[1])); }
  // kN3 as the shader works it out
  const lerp = (a, b, t) => a + (b - a) * t, sm = (f) => f * f * (3 - 2 * f);
  const read = (T, x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j; return lerp(lerp(T(i, j), T(i + 1, j), f), lerp(T(i, j + 1), T(i + 1, j + 1), f), g); };
  const n3 = (x, y, z) => { const k = Math.floor(z), u = Math.floor(x) + SLICE[0] * k + sm(x - Math.floor(x)), v = Math.floor(y) + SLICE[1] * k + sm(y - Math.floor(y)); return lerp(read(R, u, v), read(G, u, v), sm(z - k)); };
  for (let i = 0; i < 500; i++) { const x = i * 0.37, y = i * 0.71, k = i % 40; assert.ok(Math.abs(n3(x, y, k - 1e-6) - n3(x, y, k + 1e-6)) < 1e-4, `jump at slice ${k}`); assert.ok(Math.abs(n3(k - 1e-6, x, y) - n3(k + 1e-6, x, y)) < 1e-4, `jump at cell ${k}`); }
});

test('no surface works its grain out with sin() any more, and every one that reads the texture is given it', () => {
  const src = fs.readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
  assert.equal(/float k(H|N|N3)\(/.test(src), false, 'the noise functions live in noise.js');
  assert.ok(NOISE2.includes('textureLod') && NOISE3.includes('textureLod'));
});
