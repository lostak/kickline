// Load time (perf, Dec 18 2026): despike() is on every park load (~600k terrain heights). The fast
// path must give exactly the old answer, on smooth ground, cliffs and spikes alike, and be faster.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { despike } from '../src/png.js';

// the original: sort the 8 neighbours of every height
function despikeRef(vals, w, h, tol = 60) {
  const out = Float32Array.from(vals), nb = [];
  let fixed = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    nb.length = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < w && yy < h) nb.push(vals[yy * w + xx]);
    }
    nb.sort((a, b) => a - b);
    const m = nb[nb.length >> 1];
    if (Math.abs(vals[y * w + x] - m) > tol) { out[y * w + x] = m; fixed++; }
  }
  vals.set(out);
  return fixed;
}
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }
function terrain(w, h, seed, { cliffs = false, spikes = 0, noise = 2 } = {}) {
  const r = rng(seed), a = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 40 * Math.sin(x / 37) + 30 * Math.cos(y / 23) + r() * noise;
    if (cliffs && x > w / 2) v += 120;                                  // a 120 m cliff
    if (cliffs && (x + y) % 97 < 2) v += 70;                            // thin walls
    a[y * w + x] = v;
  }
  for (let i = 0; i < spikes; i++) a[Math.floor(r() * w * h)] += (r() < 0.5 ? -1 : 1) * (100 + r() * 300);
  return a;
}

test('fast despike gives exactly the same heights and count as the original', () => {
  const cases = [[64, 48, 1, {}], [80, 80, 2, { spikes: 60 }], [96, 64, 3, { cliffs: true, spikes: 40 }], [33, 17, 4, { noise: 200 }], [1, 9, 5, { spikes: 2 }], [9, 1, 6, { spikes: 2 }]];
  for (const [w, h, seed, o] of cases) {
    const a = terrain(w, h, seed, o), b = Float32Array.from(a);
    const fa = despike(a, w, h), fb = despikeRef(b, w, h);
    assert.equal(fa, fb, `count ${w}x${h} seed ${seed}`);
    assert.deepEqual(a, b, `heights ${w}x${h} seed ${seed}`);
  }
});

test('fast despike is several times faster on a park-sized terrain grid', () => {
  const w = 768, h = 768, base = terrain(w, h, 9, { spikes: 30 });
  const time = (f) => { const a = Float32Array.from(base); const t = performance.now(); f(a, w, h); return performance.now() - t; };
  time(despike); time(despikeRef);                                    // warm up
  const fast = Math.min(time(despike), time(despike)), ref = Math.min(time(despikeRef), time(despikeRef));
  assert.ok(fast * 3 < ref, `fast ${fast.toFixed(1)} ms vs ${ref.toFixed(1)} ms`);
});
