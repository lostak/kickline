// The stars (render.js kStars): the same sums in JS, with the numbers read out of the shader.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const glsl = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8').match(/vec3 kStars\(vec3 d\)\{[\s\S]+?\n        \}/)[0];
const num = (re) => { const m = glsl.match(re); assert.ok(m, `${re}`); return m.slice(1).map(Number); };
const [GRID] = num(/floor\(d \* ([\d.]+)\)/), [H1] = num(/fract\(i \* ([\d.]+)\)/), [H2, SHARE] = num(/h\.zyx \+ ([\d.]+)\); float a = fract\(\(h\.x \+ h\.y\) \* h\.z\) \/ ([\d.]+)/), [MOST, DIM, FEW, FALL] = num(/b = min\(([\d.]+), ([\d.]+) \* pow\(max\(a, ([\d.]+)\), -([\d.]+)\)\)/);
const fract = (v) => v - Math.floor(v), shuffle = (i) => { const h = i.map((v) => fract(v * H1)), k = h[0] * (h[2] + H2) + h[1] * (h[1] + H2) + h[2] * (h[0] + H2); return fract((h[0] + h[1] + 2 * k) * (h[2] + k)) / SHARE; };
// every cell the sky passes through, over the horizon
const stars = []; for (let x = -GRID; x < GRID; x++) for (let y = 0; y < GRID; y++) for (let z = -GRID; z < GRID; z++) { const r = Math.hypot(x + 0.5, y + 0.5, z + 0.5); if (Math.abs(r - GRID) > 0.5) continue; const a = shuffle([x, y, z]); if (a <= 1) stars.push({ x, y, z, b: Math.min(MOST, DIM * Math.max(a, FEW) ** -FALL) }); }

test('a few bright stars and a great many faint ones, as in the real sky', () => {
  assert.ok(stars.length > 1500 && stars.length < 4000, `${stars.length}`); const over = (b) => stars.filter((s) => s.b > b).length;
  // each magnitude (2.51 times fainter) has two and a half to four times as many
  for (const b of [0.8, 0.35, 0.16]) { const k = over(b / 2.51) / over(b); assert.ok(k > 2.3 && k < 4.2, `${b}: ${k}`); }
  assert.ok(over(1) < stars.length * 0.05, 'only a handful stand out'); assert.ok(stars.every((s) => s.b >= DIM && s.b <= MOST));
});

test('scattered, not in rows', () => {
  // of the neighbors of a star, as many are stars as anywhere: in every direction
  const has = new Set(stars.map((s) => `${s.x},${s.y},${s.z}`)), dirs = []; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) dirs.push([x, y, z]);
  for (const [x, y, z] of dirs) { let n = 0, all = 0; for (const s of stars) { const p = [s.x + x, s.y + y, s.z + z]; if (p[1] < 0 || Math.abs(Math.hypot(p[0] + 0.5, p[1] + 0.5, p[2] + 0.5) - GRID) > 0.5) continue; all++; if (has.has(p.join())) n++; } assert.ok(n < all * SHARE * 2 + 6, `${[x, y, z]}: ${n} of ${all}`); }
  // and every eighth of the sky has its share
  const part = new Array(8).fill(0); for (const s of stars) part[Math.floor((Math.atan2(s.z, s.x) / Math.PI + 1) * 3.9999)]++; const m = stars.length / 8; part.forEach((n) => assert.ok(Math.abs(n / m - 1) < 0.25, `${part}`));
});
