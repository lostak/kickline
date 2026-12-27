// The skin of leaves on a treetop (src/leafskin.js): it repeats without a seam, is as light as the noise it takes over from,
// has leaves of a leaf's size on it, and costs one look at a picture.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SKIN, SKIN_GLSL, skinPixels } from '../src/leafskin.js';

const N = SKIN.px, px = skinPixels(), at = (x, y, c) => px[((((y % N) + N) % N) * N + (((x % N) + N) % N)) * 4 + c];
const mean = (f) => { let s = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) s += f(x, y); return s / N / N; };

test('leaves and needles are half as light as can be on the whole, and go from dark to light', () => {
  for (const c of [0, 2]) {
    const m = mean((x, y) => at(x, y, c)) / 255, sd = Math.sqrt(mean((x, y) => (at(x, y, c) / 255 - m) ** 2)); assert.ok(Math.abs(m - 0.5) < 0.02, `channel ${c}: ${m}`); assert.ok(sd > 0.12 && sd < 0.3, `channel ${c}: ${sd}`);
    assert.ok(mean((x, y) => (at(x, y, c) > 250 ? 1 : 0)) < 0.04, 'burnt out');
  }
  const g = mean((x, y) => at(x, y, 1)) / 255; assert.ok(Math.abs(g - 0.5) < 0.05); assert.deepEqual(skinPixels(), px);
});
test('it repeats without a seam, both ways', () => {
  for (const c of [0, 1, 2]) {
    const step = (x, y, dx, dy) => Math.abs(at(x, y, c) - at(x + dx, y + dy, c)), inX = mean((x, y) => step(x, y, 1, 0)), inY = mean((x, y) => step(x, y, 0, 1)); let sx = 0, sy = 0; for (let i = 0; i < N; i++) { sx += step(N - 1, i, 1, 0) / N; sy += step(i, N - 1, 0, 1) / N; }
    assert.ok(sx < inX * 1.35 && sy < inY * 1.35, `${c}: ${sx} of ${inX}, ${sy} of ${inY}`);
  }
});
test('a leaf is as long as a leaf, a needle thinner, and neither is square', () => {
  const cm = (n) => (n / N) * SKIN.m * 100; assert.ok(cm(SKIN.long[0] * 2) > 10 && cm(SKIN.long[1] * 2) < 24, `${cm(SKIN.long[0] * 2)} to ${cm(SKIN.long[1] * 2)} cm`);
  // how far you go before the shade is another one: much shorter among needles
  const run = (c) => { let n = 0; for (let y = 0; y < N; y += 2) for (let x = 0; x < N; x++) if (Math.abs(at(x, y, c) - at(x + 1, y, c)) > 12) n++; return cm((N * N) / 2 / n); };
  assert.ok(run(0) > 1.4 && run(0) < 8 && run(2) < run(0) * 0.75, `${run(0)} and ${run(2)} cm`);
});
test('one look at a picture for each pixel, and a crown of leaves has no needles', () => {
  assert.equal((SKIN_GLSL.match(/texture\w*\(/g) || []).length, 1); assert.match(SKIN_GLSL, /mix\(t\.r, t\.b, uNeedles\)/);
  const r = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8'); assert.match(r, /uNeedles = \{ value: kind === 'pine' \? 1 : 0 \}/); assert.match(r, /if \(kNear > 0\.0\) \{ vec2 kOne = kSkinAt\(vCrown, vLeaf, kLeaf\);/);
});
