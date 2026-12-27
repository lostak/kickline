// Battery (perf, Dec 18 2026): with a menu open the game is paused, so the scene behind it is drawn
// at 15 fps instead of every screen refresh.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { shouldDraw, IDLE_FPS } from '../src/perf.js';

const drawsInOneSecond = (hz, idle) => {
  let last = -1e9, n = 0;
  for (let i = 0; i < hz; i++) { const now = 1000 + (i * 1000) / hz; if (shouldDraw(now, last, idle)) { n++; last = now; } }
  return n;
};

test('playing: every refresh is drawn at any screen rate', () => {
  for (const hz of [30, 60, 120, 144, 165]) assert.equal(drawsInOneSecond(hz, false), hz);
});

test('behind a menu: 15 draws a second whatever the screen rate', () => {
  assert.equal(IDLE_FPS, 15);
  assert.equal(drawsInOneSecond(60, true), 15, '60 Hz: every 4th refresh');
  assert.equal(drawsInOneSecond(120, true), 15);
  for (const hz of [144, 165]) {
    const n = drawsInOneSecond(hz, true);
    assert.ok(n >= 13 && n <= 15, `${hz} Hz: ${n}`);
  }
  assert.equal(drawsInOneSecond(30, true), 15, '30 Hz: every other refresh');
  assert.equal(drawsInOneSecond(10, true), 10, 'a slow device still draws every frame it gets');
});

test('the first frame behind a menu is drawn at once, so it never shows a stale picture', () => {
  assert.equal(shouldDraw(5000, 4990, false), true);
  assert.equal(shouldDraw(5000, 0, true), true);
});

test('the loop wires it: menus are idle only when no other skater is moving, and never feed Fit', () => {
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(src, /const idle = modal && alone && !scene\.swap;/);
  assert.match(src, /if \(idle \? shouldDraw\(now, lastDraw, true\) : cap\.ok\(now, capFps\)\) \{/);
  assert.match(src, /const capFps = auto \? autoFps : Number\(settings\.fpsCap\) \|\| 0;/);
  // the adaptive cap learns only from drawn, non-menu play frames (misses) and light frames (refresh)
  assert.match(src, /if \(measured && auto\) autoFps = autoCap\.sample\(now - lastDraw, now, !!strained\);/);
  assert.match(src, /const alone = !\(crew\.session && crew\.session\.peers && crew\.session\.peers\.size\);/);
  // Fit only reads gaps between two drawn, non-menu play frames
  assert.match(src, /const measured = steady && !modal && !document\.hidden && !scene\.swap;/);
  assert.match(src, /if \(!measured\) fit\.rest\(\);\s+else if \(settings\.autoRes !== false && !scene\.picture\.fixed\) \{ const r = fit\.sample\(capOf\(now - lastDraw, capFps\), beatOf\(autoCap\.refresh\)\)/);
  assert.match(src, /scene\.render\(\); lastDraw = now; steady = !modal;/);
  assert.equal((src.match(/fit\.sample\(/g) || []).length, 1, 'no other sample');
  assert.equal((src.match(/scene\.render\(\)/g) || []).length, 1, 'no other unthrottled draw in the loop');
});
