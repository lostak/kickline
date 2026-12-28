// Far lit windows glow by the facade's average, never by a per-window or per-texel pick that aliases
// into a shimmering checkerboard. Pixel check: tests/browser/facade.smoke.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ROWS, opening, glassShare, FACADE_AVG_ON, FACADE_AVG_BRIGHT, FACADE_FAR_PX, LATE, OFFICE } from '../src/facade.js';

test('glass share is the opening\'s part of its bay and floor, for every kind of front', () => {
  ROWS.forEach((r, i) => {
    for (const [bay, floor] of [[2.6, 3.0], [3.2, 3.2], [3.8, 3.6], [5.2, 4.2]]) {
      const o = opening(i, bay, floor), s = glassShare(i, bay, floor);
      assert.ok(s > 0 && s <= 1, `${r.name} ${s}`);
      if (2 * o.hw <= bay && 2 * o.hh <= floor) assert.ok(Math.abs(s - (4 * o.hw * o.hh) / (bay * floor)) < 1e-9, r.name);
    }
  });
  // sash windows leave most of a wall as wall; a curtain wall is mostly glass
  const at = (n) => glassShare(ROWS.findIndex((r) => r.name === n), 3.2, 3.2);
  assert.ok(at('house-sash') < 0.25 && at('pair') < 0.4, `${at('house-sash')} ${at('pair')}`);
  assert.ok(at('curtain') > 0.7, String(at('curtain')));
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
  const src = readFileSync(new URL('../src/facade.js', import.meta.url), 'utf8');
  assert.match(src, /fwidth\(kM\)/);
  assert.match(src, /kShare \* uGlow \* \$\{f2\(FACADE_AVG_ON\)\}/);
  assert.ok(FACADE_FAR_PX >= 1 && FACADE_FAR_PX <= 4);
});

test('a far tower lit floor by floor is as bright as one lit evenly', () => {
  assert.ok(Math.abs(LATE.share * LATE.on + (1 - LATE.share) * LATE.off - 1) < 0.005); assert.ok(LATE.on * FACADE_AVG_ON < FACADE_AVG_BRIGHT, 'never brighter than with every window on');
});

test('at night a glass tower is mostly dark, with a few bright floors, and as bright from afar as from near by', () => {
  const O = OFFICE, near = O.on * FACADE_AVG_BRIGHT, lit = O.on / 0.36; assert.ok(O.on > 0.15 && O.on < 0.3);
  assert.ok(Math.abs(O.share * O.bright + (1 - O.share) * O.off - 1) < 0.005); assert.ok(Math.abs(FACADE_AVG_ON * lit - near) < 1e-9);
  assert.ok(O.bright * FACADE_AVG_ON * lit < FACADE_AVG_BRIGHT, 'never brighter than with every window on'); assert.ok(O.bright / O.off > 10 && O.off * lit < LATE.off / 2, 'dark floors are dark');
});
