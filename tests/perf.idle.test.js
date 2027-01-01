// Battery (perf, Dec 18 2026): with a menu open the game is paused, so the scene behind it is drawn
// at 15 fps instead of every screen refresh.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { shouldDraw, Busy, IDLE_FPS, SHARE } from '../src/perf.js';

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
  assert.match(src, /busy\.tick\(raw\);\s+if \(idle \? shouldDraw\(now, lastDraw, true, undefined, busy\.ms\) : save \|\| cap\.ok\(now, capFps\)\) \{/);
  assert.match(src, /const capFps = save \? SAVER\.FPS : auto \? autoFps : Number\(settings\.fpsCap\) \|\| 0;/);
  // the adaptive cap learns only from drawn, non-menu play frames (misses) and light frames (refresh)
  assert.match(src, /if \(measured && auto\) autoFps = autoCap\.sample\(now - lastDraw, now, hot \|\| flat\);/);
  assert.match(src, /const alone = !\(crew\.session && crew\.session\.peers && crew\.session\.peers\.size\);/);
  // Fit only reads gaps between two drawn, non-menu play frames
  assert.match(src, /const measured = steady && !modal && !document\.hidden && !scene\.swap;/);
  assert.match(src, /if \(!measured\) fit\.rest\(\);\s+else if \(settings\.autoRes !== false && !scene\.picture\.fixed\) \{ const r = fit\.sample\(capOf\(now - lastDraw, capFps\), beatOf\(autoCap\.refresh\)\)/);
  assert.match(src, /scene\.render\(\); lastDraw = now; steady = !modal; busy\.drawn\(\);/);
  assert.equal((src.match(/fit\.sample\(/g) || []).length, 1, 'no other sample');
  assert.equal((src.match(/scene\.render\(\)/g) || []).length, 1, 'no other unthrottled draw in the loop');
});

// a device whose pictures take cost ms each; late: how many callbacks later that wait shows (the graphics chip lags behind the page)
const behindMenu = (cost, seconds, late = 0) => {
  const b = new Busy(); let now = 0, last = -1e9, due = [], drawn = 0, spent = 0;
  while (now < seconds * 1000) {
    const wait = due.length && due[0].at-- <= 0 ? due.shift().ms : 0, gap = Math.max(16.7, wait); now += gap; spent += wait; b.tick(gap);
    if (shouldDraw(now, last, true, undefined, b.ms)) { drawn++; last = now; b.drawn(); due.push({ at: late, ms: cost }); }
  }
  return { drawn, share: spent / (seconds * 1000) };
};
test('a device that needs long for every picture spends a quarter of its time on the world behind a menu, not all of it', () => {
  for (const late of [0, 1, 2]) for (const cost of [100, 400, 2500, 5000]) {
    const r = behindMenu(cost, 300, late); assert.ok(r.share < 1 / SHARE + 0.06, `${cost} ms, ${late} late: ${(r.share * 100).toFixed(0)} % of the time`); assert.ok(r.drawn >= 300000 / (cost * SHARE + 100) * 0.7, 'and the world still moves');
  }
});
test('on a device that keeps up nothing changes', () => {
  for (const cost of [4, 16, 30, 55]) assert.ok(behindMenu(cost, 60).drawn > 60 * 12, `${cost} ms`);
});
test('one hitch holds the next picture back only once, and never longer than STILLEST', () => {
  const b = new Busy(); b.tick(900); assert.ok(!shouldDraw(1000, 0, true, undefined, b.ms)); assert.ok(shouldDraw(3600, 0, true, undefined, b.ms)); b.drawn(); b.tick(17); assert.ok(shouldDraw(3700, 3600, true, undefined, b.ms));
  assert.ok(shouldDraw(20000, 0, true, undefined, 60000)); assert.ok(shouldDraw(1, 0, false, undefined, 60000), 'while you play every picture is drawn');
});
