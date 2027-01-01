// What the ground is made of close up (src/splat.js): four materials in one tile that has no seam and changes no color, and a mix
// in which the higher one shows first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SPLAT, LAYERS, splatTile, splatWork, mixed, growSplat, splatTexture, SPLAT_GLSL, SPLAT_LITE_GLSL } from '../src/splat.js';

const N = SPLAT.N, px = splatTile(), at = (c, x, y) => px[(((y % N) + N) % N * N + ((x % N) + N) % N) * 4 + c];
test('the tile is the same every time, and every layer is as light as the next: nothing changes color as you come nearer', () => {
  assert.deepEqual(splatTile(), px); assert.equal(px.length, N * N * 4);
  LAYERS.forEach((name, c) => { let m = 0, d = 0; for (let k = c; k < px.length; k += 4) m += px[k]; m /= N * N; for (let k = c; k < px.length; k += 4) d += (px[k] - m) ** 2; d = Math.sqrt(d / N / N); assert.ok(Math.abs(m - 128) < 1, `${name} ${m}`); assert.ok(d > 38 && d < 60, `${name} spread ${d}`); });
});
test('it has no seam: from the last row to the first is no bigger a step than between two rows inside', () => {
  LAYERS.forEach((name, c) => { const step = (x, dx, dy) => { let s = 0; for (let k = 0; k < N; k++) s += Math.abs(dx ? at(c, x, k) - at(c, x + 1, k) : at(c, k, x) - at(c, k, x + 1)); return s / N; }; for (const dx of [1, 0]) { let most = 0; for (let x = 3; x < N - 4; x++) most = Math.max(most, step(x, dx)); assert.ok(step(N - 1, dx) <= most * 1.05, `${name}: ${step(N - 1, dx).toFixed(1)} at the seam, up to ${most.toFixed(1)} inside`); } });
});
test('they look like what they are: gravel is stones of a few centimetres with dark gaps, grass is finer, soil is broad', () => {
  // how far you go before the height has nothing to do with where you began
  const far = (c) => { for (let d = 1; d < 60; d++) { let s = 0, q = 0; for (let y = 0; y < N; y += 3) for (let x = 0; x < N; x += 3) { s += (at(c, x, y) - 128) * (at(c, x + d, y) - 128); q += (at(c, x, y) - 128) ** 2; } if (s / q < 0.3) return d; } return 60; };
  const [grass, soil, gravel] = [0, 1, 2].map(far), cm = SPLAT.SIZE / N * 100; assert.ok(grass * cm < 2.5 && gravel > grass && gravel * cm < 6 && soil > gravel, `${grass} ${gravel} ${soil}`);
});
test('the mix: shares add up, one alone is all of it, and half and half the higher one shows', () => {
  for (let q = 0; q < 400; q++) { const r = (k) => ((q * 7919 + k * 104729) % 1000) / 1000, w = mixed([r(1), r(2), r(3), r(4)], [r(5), r(6), r(7), r(8)]); assert.ok(Math.abs(w.reduce((a, b) => a + b, 0) - 1) < 1e-9 && w.every((v) => v >= 0)); }
  assert.deepEqual(mixed([1, 0, 0, 0], [0, 1, 1, 1]), [1, 0, 0, 0]);      // (nothing shows that is not there, however high)
  const a = mixed([0.5, 0, 0.5, 0], [0.2, 0, 0.9, 0]), b = mixed([0.5, 0, 0.5, 0], [0.9, 0, 0.2, 0]); assert.ok(a[2] === 1 && b[0] === 1);
  // as the grass gives way, stones come up one after another
  let was = -1; for (let s = 0; s <= 1.001; s += 0.05) { let n = 0; for (let k = 0; k < N * N; k += 37) n += mixed([1 - s, 0, s, 0], [0, 1, 2, 3].map((c) => px[k * 4 + c] / 255))[2]; assert.ok(n >= was - 1e-6); was = n; }
});
test('it is made in small bits, after the picture stands, and is plain grain, just as light, until then', () => {
  const g = splatWork(); let n = 0, q; do { q = g.next(); n++; } while (!q.done); assert.ok(n > 150, `${n} bits`); assert.deepEqual(q.value, px);
  const t = splatTexture(); { const d = t.image.data; let m = 0, q = 0; for (const v of d) m += v; m /= d.length; for (const v of d) q += (v - m) ** 2; q = Math.sqrt(q / d.length); assert.ok(Math.abs(m - 128) < 1 && q > 40 && q < 60, `${m} ${q}`); } let f = 0; while (growSplat(3)) f++; assert.ok(f > 1); assert.deepEqual(new Uint8Array(t.image.data), px); assert.equal(growSplat(), false); assert.equal(splatTexture(), t);
});
test('in spare moments it is made before the first place opens, a few ms at a time, and stops when it is done', async () => {
  const M = await import('../src/splat.js?early'), jobs = []; M.growSplatEarly((f) => jobs.push(f), 4); let n = 0, most = 0; assert.equal(jobs.length, 1);
  while (jobs.length) { const t = performance.now(); jobs.shift()(); most = Math.max(most, performance.now() - t); n++; } assert.ok(n > 10 && n < 1000, `${n} turns`); assert.ok(most < 120, `${most} ms`);
  assert.deepEqual(new Uint8Array(M.splatTexture().image.data), px); assert.equal(M.growSplat(), false);
});
test('the shader reads the tile twice and no more, and only grass, soil, gravel and sand take part, never paving', () => {
  assert.equal((SPLAT_GLSL.match(/texture2D\(uSplat/g) || []).length, 2); const src = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
  assert.match(src, /kRelief \*= 1\.0 - gray/); assert.match(src, /kRelief \*= 1\.0 - pv/); assert.match(readFileSync(new URL('../src/lots.js', import.meta.url), 'utf8'), /kRelief \*= on\.r/);
});

test('Low looks at the tile once, has the same kinds in the same order and no relief', () => {
  assert.equal((SPLAT_LITE_GLSL.match(/texture2D\(uSplat/g) || []).length, 1); assert.match(SPLAT_LITE_GLSL, /vec3 kSplat\(vec4 share, vec2 p, float near\)/); const kinds = (s) => ['w.x', 'w.y', 'w.z', 'w.w'].map((k) => s.indexOf(k + ' * vec3')); for (const s of [SPLAT_GLSL, SPLAT_LITE_GLSL]) { const k = kinds(s); assert.ok(k.every((v, i) => v > 0 && (!i || v > k[i - 1]))); }
  assert.ok(!/kRelief = max/.test(SPLAT_LITE_GLSL)); const src = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8'); assert.equal(src.split('relief ? SPLAT_GLSL : SPLAT_LITE_GLSL').length, 3);
});
