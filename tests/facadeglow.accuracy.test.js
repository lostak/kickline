// Far lit windows glow by the facade's average, never by a per-window or per-texel pick that aliases
// into a shimmering checkerboard. Pixel check: tests/browser/facade.smoke.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { glassRects, glassShare, FACADE_AVG_ON, FACADE_AVG_BRIGHT, FACADE_FAR_PX } from '../src/render.js';

test('glass share is the glass rectangles\' area (each glass texel reads roughness 0x12)', () => {
  // mid-rise: per bay two 15 x 36 panes; four bays on the 128 px tile
  assert.ok(Math.abs(glassShare('mid') - (4 * 2 * 15 * 36) / 16384 * (1 - 18 / 255)) < 1e-9);
  // curtain wall: almost all glass
  assert.ok(glassShare('tower') > 0.75 && glassShare('tower') < 0.85, String(glassShare('tower')));
  for (const st of ['mid', 'tower', 'house', 'industrial', 'shopfront']) {
    assert.ok(glassRects(st).length > 0, st);
    for (const [x, y, w, h] of glassRects(st)) assert.ok(x >= 0 && y >= 0 && x + w <= 128 && y + h <= 128, `${st} rect inside the tile`);
    assert.ok(glassShare(st) > 0 && glassShare(st) < 1, st);
  }
});

test('the far average equals the mean of the near per-window light', () => {
  // near: a window is on when hash > 0.64, brightness 0.55 + 0.45 * hash2 (independent uniform hashes)
  let sum = 0; const N = 200000;
  let seed = 12345; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  for (let i = 0; i < N; i++) { const on = rnd() > 0.64 ? 1 : 0; sum += on * (0.55 + 0.45 * rnd()); }
  assert.ok(Math.abs(sum / N - FACADE_AVG_ON) < 0.004, `${sum / N} vs ${FACADE_AVG_ON}`);
  assert.equal(FACADE_AVG_BRIGHT, 0.775);
});

test('the facade shader fades the per-window pick by on-screen window size', () => {
  const src = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
  assert.match(src, /fwidth\(vMapUv\)/);
  assert.match(src, /uGlassShare \* \$\{FACADE_AVG_ON/);
  assert.ok(FACADE_FAR_PX >= 1 && FACADE_FAR_PX <= 4);
});
