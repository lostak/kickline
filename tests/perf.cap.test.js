// Battery (perf, Dec 18 2026): the frame-rate cap. Phones with 90-120 Hz screens drew every refresh;
// the cap holds them to 60 (or 30) drawn frames a second, evenly paced, on any refresh rate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FrameCap, AutoCap } from '../src/perf.js';

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }
// refreshes of a `hz` screen for `secs` seconds, with up to ±jitter ms of vsync noise
function run(hz, fps, { secs = 10, jitter = 0.4, seed = 1 } = {}) {
  const r = rng(seed), cap = new FrameCap(), draws = [];
  for (let i = 0, n = hz * secs; i < n; i++) {
    const t = (i * 1000) / hz + (r() * 2 - 1) * jitter;
    if (cap.ok(t, fps)) draws.push(t);
  }
  const gaps = draws.slice(1).map((t, i) => t - draws[i]);
  return { fps: draws.length / secs, minGap: Math.min(...gaps), maxGap: Math.max(...gaps) };
}

test('the cap holds every common refresh rate to min(screen, cap) drawn frames a second', () => {
  for (const hz of [60, 75, 90, 120, 144, 165]) for (const fps of [30, 60]) {
    const want = Math.min(hz, fps), got = run(hz, fps, { seed: hz + fps });
    assert.ok(Math.abs(got.fps - want) / want < 0.04, `${hz} Hz capped ${fps}: ${got.fps.toFixed(1)} fps, want ${want}`);
  }
});

test('120 Hz phone capped at 60 draws every other refresh: half the GPU work, even pacing', () => {
  const got = run(120, 60);
  assert.ok(Math.abs(got.fps - 60) < 0.5);
  assert.ok(got.minGap > 15.5 && got.maxGap < 18, `gaps ${got.minGap.toFixed(1)}-${got.maxGap.toFixed(1)} ms`);
});

test('a 60 Hz screen with vsync jitter never drops frames to the cap', () => {
  const got = run(60, 60, { jitter: 1.2, seed: 9 });
  assert.ok(got.fps > 59.5, `${got.fps} fps`);
});

test('no cap (0) draws every refresh; a stall resyncs instead of bursting to catch up', () => {
  const cap = new FrameCap();
  for (let t = 0; t < 100; t += 6.94) assert.equal(cap.ok(t, 0), true);
  const c2 = new FrameCap();
  assert.equal(c2.ok(0, 60), true);
  assert.equal(c2.ok(500, 60), true, 'first refresh after a half-second stall draws');
  assert.equal(c2.ok(508.3, 60), false, 'and the next 120 Hz refresh does not (no catch-up burst)');
  assert.equal(c2.ok(516.7, 60), true);
});

test('the res scaler reads capped frames in 60 fps terms: a GPU keeping up with a 30 cap never lowers resolution, a slow one still does', async () => {
  const { ResScaler, capOf } = await import('../src/perf.js');
  const keep = new ResScaler(), slow = new ResScaler();
  let dropsKeep = 0, dropsSlow = 0;
  for (let i = 0; i < 300; i++) {                     // 10 s at a 30 fps cap
    if (keep.sample(capOf(33.4, 30)) != null) dropsKeep++;
    if (slow.sample(capOf(55, 30)) != null) dropsSlow++;   // GPU can only do 18 fps
  }
  assert.equal(dropsKeep, 0);
  assert.ok(dropsSlow > 0);
  assert.equal(capOf(16.7, 60), 16.7); assert.equal(capOf(8.3, 0), 8.3);
});

// ---- adaptive cap (default) ----
// A vsynced screen at `hz`, a GPU that needs gpu(t) ms a frame. One second of loading screen first
// (light frames). Uncapped, a draw's gap is whole refreshes; capped at 60 on a fast screen, the
// animation frames still come every refresh and every other one draws, so the GPU has two to finish.
function adaptive(hz, gpu, secs, { force = () => false, seed = 3 } = {}) {
  const r = rng(seed), A = new AutoCap(), per = 1000 / hz, log = [];
  let t = 0;
  for (; t < 1000; t += per) A.light(per);
  let prev = t;
  while (t < secs * 1000) {
    const g = gpu(t) * (0.95 + r() * 0.1);
    const cap = A.sample(t - prev, t, force(t));
    log.push({ t, cap });
    prev = t;
    if (cap) { A.light(per); t += Math.max(2 * per, Math.ceil(g / per) * per); }
    else t += Math.ceil(g / per - 1e-9) * per;
  }
  return { A, log, cappedShare: (from, to) => { const xs = log.filter((x) => x.t >= from && x.t < to); return xs.filter((x) => x.cap).length / xs.length; } };
}

test('adaptive cap: a 120 Hz phone that keeps up stays at 120 the whole time', async () => {
  const sim = adaptive(120, () => 6, 30);
  assert.equal(sim.cappedShare(0, 30000), 0);
});

test('adaptive cap: frames that miss 120 Hz drop to an even 60 within about a second, and try 120 again later', async () => {
  const sim = adaptive(120, () => 10, 60);
  const first = sim.log.find((x) => x.cap);
  assert.ok(first && first.t < 1800, `capped at ${first && first.t.toFixed(0)} ms`);
  assert.ok(sim.cappedShare(2000, 20000) === 1, 'held at 60 for the hold time');
  const probe = sim.log.find((x) => x.t > first.t + 19000 && !x.cap);
  assert.ok(probe, 'probes full rate after the hold');
  assert.ok(sim.A.hold > 20, `a failed probe backs off (hold now ${sim.A.hold} s)`);
  assert.ok(sim.cappedShare(0, 60000) > 0.9, 'a phone that cannot do 120 spends nearly all its time at a steady 60');
});

test('adaptive cap: once the scene gets lighter, the next probe stays at 120', async () => {
  const sim = adaptive(120, (t) => (t < 10000 ? 10 : 5), 60);
  assert.ok(sim.cappedShare(5000, 9000) === 1);
  assert.equal(sim.cappedShare(35000, 60000), 0, 'back at full rate for good');
});

test('adaptive cap: 60 Hz screens are never capped; low battery or heat caps a fast screen at once', async () => {
  assert.equal(adaptive(60, () => 20, 20).cappedShare(0, 20000), 0);
  const hot = adaptive(120, () => 5, 20, { force: (t) => t > 5000 });
  assert.equal(hot.cappedShare(0, 5000), 0);
  assert.equal(hot.cappedShare(5600, 20000), 1);
});
