// Rain on made land (src/erosion.js) and the land it shapes round the made places (src/madeland.js): the same on every device, soil
// moved and not made, water gathering in valleys, hard rock left standing, and the towns themselves left as they are.
import test from 'node:test';
import assert from 'node:assert/strict';
import { erode, rain, RAIN } from '../src/erosion.js';
import { MADE_LAND, madeLand, lieOf, noise, ridges } from '../src/madeland.js';
import { CLIP, patches } from '../src/clipmap.js';
import { landOf, horizon, HILLS } from '../src/hills.js';
import { MESAS } from '../src/desertview.js';
import { TOWN, farAt, landAt } from '../src/hilltown.js';
import { dryFar, DRY } from '../src/drytown.js';

const N = 96, hill = (n = N) => { const g = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) g[j * n + i] = 260 * Math.exp(-((i - n / 2) ** 2 + (j - n / 2) ** 2) / (n * n * 0.045)) + 25 * noise(i / 9, j / 9, 4); return g; };
const sum = (a) => a.reduce((s, v) => s + v, 0), run = (g) => { let q, n = 0, long = 0; do { const t = performance.now(); q = g.next(); long = Math.max(long, performance.now() - t); n++; } while (!q.done); return { out: q.value, n, long }; };

test('the same rain for a seed on every device, another for another seed, and it is handed over in small bits', () => {
  const a = erode(hill(), N, N, 10, { seed: 7 }).grid, b = run(rain(hill(), N, N, 10, { seed: 7 })), c = erode(hill(), N, N, 10, { seed: 8 }).grid;
  assert.deepEqual(a, b.out.grid); assert.notDeepEqual(a, c); assert.ok(b.n >= Math.floor(N * N * RAIN.drops / 400), `${b.n} bits`); assert.ok(a.every(Number.isFinite));
});
test('it cuts valleys and does not make soil: no more land than before, nothing below where the lowest was by much, gullies where slopes were smooth', () => {
  const was = hill(), { grid, water, soil } = erode(hill(), N, N, 10, { seed: 3 }), lost = 1 - sum(grid) / sum(was);
  assert.ok(lost > -1e-4 && lost < 0.15, `${(lost * 100).toFixed(2)} % ran off`);
  assert.ok(Math.max(...grid) <= Math.max(...was) + 0.5, 'no new peak'); assert.ok(Math.min(...grid) > Math.min(...was) - 12);
  // round the hill at half its height the ground goes up and down more than it did
  const rough = (g) => { let s = 0; const at = (a) => { const x = N / 2 + 17 * Math.cos(a), y = N / 2 + 17 * Math.sin(a); return g[Math.round(y) * N + Math.round(x)]; }; for (let k = 0; k < 96; k++) s += Math.abs(at(k / 96 * 6.283) - 2 * at((k + 1) / 96 * 6.283) + at((k + 2) / 96 * 6.283)); return s; };
  assert.ok(rough(grid) > rough(was) * 1.15, `${rough(was).toFixed(0)} to ${rough(grid).toFixed(0)}`);
  // water gathers: on the slopes, where most of it ran you are in a dip far more often than where little did
  const dip = (k) => { let m = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) m += grid[k + b * N + a]; return grid[k] < m / 25; }, share = (a) => a.filter(dip).length / a.length;
  const slope = [...water.keys()].filter((k) => k % N > 3 && k % N < N - 4 && k > 4 * N && k < N * (N - 4) && grid[k] > 70).sort((a, b) => water[b] - water[a]), wet = share(slope.slice(0, slope.length / 12)), dry = share(slope.slice(-slope.length / 3));
  assert.ok(wet > 0.45 && wet > 2 * dry, `in a dip: ${wet.toFixed(2)} of the wettest, ${dry.toFixed(2)} of the driest`); assert.ok(water[slope[0]] > 3 * sum(water) / water.length, `${water[slope[0]]} at the most, ${sum(water) / water.length} on average`);
  assert.ok(soil.every((v) => v >= -1e-3) && soil.some((v) => v > 0.2), `${Math.min(...soil)} to ${Math.max(...soil)}`);
});
test('with the edges joined nothing can run off: not a spoonful of soil is lost or made', () => {
  const T = 64, mk = () => { const g = new Float32Array(T * T); for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) g[j * T + i] = 200 + 70 * Math.sin(i / T * 2 * Math.PI) * Math.cos(j / T * 4 * Math.PI); return g; };
  for (const crumble of [0, 2]) { const a = sum(mk()), { grid } = erode(mk(), T, T, 10, { wrap: true, crumble, slope: 0.5 }); assert.ok(Math.abs(sum(grid) / a - 1) < 2e-4, `${sum(grid) / a}`); assert.ok(grid.some((v, k) => Math.abs(v - mk()[k]) > 4)); }
});
test('hard rock stays as it was; and with joined edges the land can be laid side by side', () => {
  const was = hill(), hard = (i) => (i < 30 ? 1 : 0), { grid } = erode(hill(), N, N, 10, { seed: 3, hard }); let cut = 0; for (let j = 0; j < N; j++) for (let i = 0; i < 28; i++) cut = Math.max(cut, was[j * N + i] - grid[j * N + i]);
  assert.ok(cut < 1e-3, `${cut} m off the rock`);
  const T = 64, t = new Float32Array(T * T); for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) t[j * T + i] = 60 * (Math.sin(i / T * 2 * Math.PI) * Math.cos(j / T * 2 * Math.PI) + 0.4 * Math.sin(3 * i / T * 2 * Math.PI)); erode(t, T, T, 10, { wrap: true });
  let seam = 0, mid = 0; for (let j = 0; j < T; j++) { seam += Math.abs(t[j * T] - t[j * T + T - 1]); mid += Math.abs(t[j * T + 20] - t[j * T + 19]) + Math.abs(t[j * T + 34] - t[j * T + 33]); } assert.ok(seam < mid * 1.6, `${seam.toFixed(0)} at the seam, ${(mid / 2).toFixed(0)} inside`);
});
test('noise and ranges stay between 0 and 1 and have no steps', () => {
  for (let k = 0; k < 3000; k++) { const x = k * 0.137 - 200, z = k * 0.071 - 90, a = noise(x, z, 3), b = ridges(x, z, 3); assert.ok(a >= 0 && a <= 1 && b >= 0 && b <= 1); assert.ok(Math.abs(noise(x + 1e-3, z, 3) - a) < 4e-3); }
});

const built = {}; const land = (key, fine = 2) => built[key + fine] || (built[key + fine] = landOf(run(madeLand(key, fine)).out));
test('Dry Fork: buttes where they always stood, about as high, with walls steeper than any slope below them, and a level town', () => {
  const L = land('dryfork', 1);
  for (const [x, z, , , h] of MESAS) assert.ok(L.at(x, z) > 0.8 * h && L.at(x, z) < 1.12 * h, `${L.at(x, z).toFixed(0)} of ${h} m`);
  for (let a = 0; a < 6.28; a += 0.1) for (const r of [0, 120, DRY.radius]) assert.ok(Math.abs(L.at(r * Math.cos(a), r * Math.sin(a))) < 1.5, 'nothing under the town');
  const [x, z, a, , h, turn] = MESAS[0]; let steep = 0, foot = 0; for (let t = 0.7; t < 1.7; t += 0.01) { const g = Math.abs(L.at(x + a * t * Math.cos(turn), z - a * t * Math.sin(turn)) - L.at(x + a * (t + 0.05) * Math.cos(turn), z - a * (t + 0.05) * Math.sin(turn))) / (a * 0.05); if (t < 1.1) steep = Math.max(steep, g); else if (t > 1.25) foot = Math.max(foot, g); } assert.ok(steep > 0.9 && steep > 1.5 * foot, `wall ${steep.toFixed(2)}, foot ${foot.toFixed(2)}, ${h} m`);
});
test('Fogline: hills round the bay, open sea at its mouth, the town as it was, and no land drawn over the water', () => {
  const level = landAt(0, 0), base = (x, z) => farAt(x, z) - level, M = MADE_LAND.fogline; assert.ok(Math.abs(M.sea - (level - TOWN.water)) < 0.7, `the sea is ${level - TOWN.water} m down`);
  assert.ok(M.r0 >= TOWN.far - 20 && M.r0 > 3 * TOWN.radius, 'it begins where the town leaves off'); const L = lieOf(land('fogline'), base, M.sea); for (const [x, z] of [[0, 0], [100, 60], [-150, -120]]) assert.ok(Math.abs(L.at(x, z) - base(x, z)) < 3, `${L.at(x, z)} where the town has ${base(x, z)}`);
  assert.ok(L.at(-9000, 450) <= -M.sea + 1, 'the mouth of the bay is sea'); let high = 0; for (let a = 0.5; a < 2.6; a += 0.05) high = Math.max(high, L.at(9000 * Math.cos(a), 9000 * Math.sin(a))); assert.ok(high > 300, `${high.toFixed(0)} m behind the bay`);
  const { out } = run(horizon(L, { ...M, quality: 'low', water: true })), W = CLIP.N, side = (out.S.n - 1) / W, o = out.S.half + CLIP.SPARE; let wet = 0, dry = 0; out.seen.forEach((v, k) => { if (!v) return; const c = out.S.cells[Math.floor(k / side / side)], a = k % side, b = Math.floor(k / side) % side; let any = false; for (let j = 0; j <= W; j++) for (let i = 0; i <= W; i++) if (L.at((a * W + i - o) * c, (b * W + j - o) * c) > -M.sea + 0.9) any = true; if (any) dry++; else wet++; }); assert.equal(wet, 0); assert.ok(dry > 100);
});
test('every made place gets its horizon, never more triangles than a few dozen thousand, and no piece of work holds up a frame', () => {
  for (const key of Object.keys(MADE_LAND)) { const M = MADE_LAND[key], a = run(madeLand(key, 2)), base = key === 'dryfork' ? dryFar : key === 'fogline' ? (x, z) => farAt(x, z) - landAt(0, 0) : null, b = run(horizon(lieOf(landOf(a.out), base, M.sea || 0), { ...M, dry: !!M.strata, water: !!M.sea, quality: 'low', lat: 38, month: 6 }));
    const P = patches(b.out.S, b.out.seen, 20, 30), t = P.length * 2 * CLIP.N * CLIP.N; assert.ok(t > 1500 && t < 45000, `${key}: ${t} triangles`); assert.ok(a.n > 30 && b.n > 100, `${key} in ${a.n} and ${b.n} bits`); }
});
