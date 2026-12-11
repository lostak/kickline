import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ResScaler } from '../src/perf.js';

const run = (r, ms, secs) => { let last = null; for (let t = 0; t < secs * 1000; t += ms) { const v = r.sample(ms); if (v != null) last = v; } return last; };

test('steady 60 fps keeps full resolution', () => {
  const r = new ResScaler();
  assert.equal(run(r, 16.7, 20), null);
  assert.equal(r.scale, 1);
});

test('slow frames drop the scale step by step, never below the floor', () => {
  const r = new ResScaler({ min: 0.5 });
  run(r, 40, 3);
  assert.ok(r.scale < 1 && r.scale >= 0.5);
  run(r, 60, 30);
  assert.equal(r.scale, 0.5);
});

test('recovers when frames get fast again', () => {
  const r = new ResScaler();
  run(r, 40, 3);
  const low = r.scale;
  run(r, 16, 40);
  assert.ok(r.scale > low);
  assert.equal(r.scale, 1);
});

test('stops raising after it keeps bouncing back down', () => {
  const r = new ResScaler();
  for (let i = 0; i < 6; i++) { run(r, 40, 2); run(r, 16, 6.5); }
  assert.ok(r.strikes >= 2);
  const s = r.scale; run(r, 16, 30);
  assert.equal(r.scale, s, 'holds the lower scale');
});

test('ignores stalls like tab switches', () => {
  const r = new ResScaler();
  for (let i = 0; i < 20; i++) r.sample(1000);
  assert.equal(r.scale, 1);
});
