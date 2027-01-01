// Battery saver: how many pictures and pixels it costs, and that "about 3 h left" is the truth.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SAVER, saverCap, saverStart, Drain, batteryLine, FrameCap, rungs } from '../src/perf.js';
import { CAP } from '../src/graphics.js';

test('30 pictures a second on every screen, evenly spaced', () => {
  for (const hz of [60, 90, 120, 144]) {
    const c = new FrameCap(), at = []; for (let i = 0; i < hz * 10; i++) { const now = i * 1000 / hz; if (c.ok(now, SAVER.FPS)) at.push(now); }
    assert.ok(Math.abs(at.length - 300) <= 2, `${hz} Hz: ${at.length} in 10 s`);
    const gaps = at.slice(2).map((t, i) => t - at[i + 1]); assert.ok(Math.max(...gaps) < 50, `${hz} Hz: no frame longer than the physics takes in one go`);
  }
});
test('about half the pixels at every quality, never more than without it', () => {
  for (const q of ['low', 'medium', 'high']) {
    const o = { w: 412, h: 915, dpr: 2.625, post: q === 'high', steady: true }, full = rungs({ ...o, cap: CAP[q] })[0].pr, less = rungs({ ...o, cap: saverCap(CAP[q]) })[0].pr, share = (less / full) ** 2;
    assert.ok(share > 0.5 && share < 0.66, `${q}: ${share}`);
  }
});
test('switching it on never draws more than before, wherever the phone had settled', () => {
  for (const q of ['low', 'medium', 'high']) {
    const o = { w: 412, h: 915, dpr: 2.625, post: q === 'high', steady: true }, full = rungs({ ...o, cap: CAP[q] }), less = rungs({ ...o, cap: saverCap(CAP[q]) });
    for (const r of full) { const to = less[saverStart(less, r.pr)].pr; assert.ok(to <= r.pr + 1e-9, `${q}: ${r.pr} -> ${to}`); if (r.pr * 0.75 > full.at(-1).pr) assert.ok(to <= r.pr * 0.75 + 0.002, `${q}: ${r.pr} -> ${to}`); }
  }
});
const play = (d, s) => { for (let i = 0; i < s * 30; i++) d.tick(1 / 30); };
test('hours left: a phone that loses 1% every 5 minutes at 60% has 5 hours', () => {
  const d = new Drain(); d.level(0.63); play(d, 120);          // (somewhere inside 63%)
  d.level(0.62); assert.equal(d.hours, null, 'one drop says nothing yet');
  play(d, 300); d.level(0.61); assert.equal(d.hours, null, 'one percent is too rough');
  play(d, 300); d.level(0.60); assert.ok(Math.abs(d.hours - 5) < 0.02, String(d.hours));
  assert.equal(batteryLine(d, '1:05 PM'), '1:05 PM · Battery 60% · about 5 h left');
});
test('nothing is promised while charging, after a switch or after the phone was away', () => {
  const d = new Drain(); d.level(0.5); d.level(0.49); play(d, 600); d.level(0.46); assert.ok(d.hours > 0);
  d.level(0.46, true); assert.equal(d.hours, null); assert.equal(batteryLine(d), 'Battery 46%, charging');
  d.level(0.46); d.level(0.45); play(d, 600); d.level(0.42); assert.ok(d.hours > 0); d.reset(); assert.equal(d.hours, null);
  play(d, 600); assert.equal(d.hours, null, 'and it starts from a drop it has seen, not from the switch');
  d.level(0.41); play(d, 300); d.level(0.39); assert.ok(Math.abs(d.hours - 0.39 / 0.02 * 300 / 3600) < 0.01, String(d.hours));
});
test('a frame that took long (the phone asleep) counts one second at most; odd readings are ignored', () => {
  const d = new Drain(); d.tick(3600); assert.equal(d.t, 1); d.tick(-5); assert.equal(d.t, 1);
  d.level(NaN); d.level(7); assert.equal(d.now, null); assert.equal(batteryLine(d, '13:05'), '13:05'); assert.equal(batteryLine(d), '');
});
test('the words: hours and minutes to the nearest ten, nothing beyond a day', () => {
  const at = (h) => batteryLine({ now: 0.5, charging: false, hours: h });
  assert.equal(at(3.17), 'Battery 50% · about 3 h 10 min left'); assert.equal(at(0.7), 'Battery 50% · about 40 min left');
  assert.equal(at(1.98), 'Battery 50% · about 2 h left'); assert.equal(at(0.01), 'Battery 50% · about 10 min left'); assert.equal(at(30), 'Battery 50%');
});
