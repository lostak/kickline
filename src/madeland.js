// Land for the places we made up, out to the horizon: buttes and a dry range behind Dry Fork, green ridges behind Fogline Heights
// and across its bay, mountains at the end of Kickline City's streets. The rough shape is drawn here in numbers; then rain runs
// over it (erosion.js) until it has gullies, valleys and fans of gravel, and hills.js draws it like a real place's land.
// Worked out in small bits once you are in, the same on every phone. tests/madeland.accuracy.test.js.
import { rain } from './erosion.js';
import { makeGrid } from './geo.js';
import { MESAS } from './desertview.js';

const cell = (i, j, s) => { let t = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1442695041)) | 0; t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Smooth noise, 0..1, one bump to a unit */
export function noise(x, z, seed) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, U = u * u * (3 - 2 * u), V = v * v * (3 - 2 * v); return (cell(i, j, seed) * (1 - U) + cell(i + 1, j, seed) * U) * (1 - V) + (cell(i, j + 1, seed) * (1 - U) + cell(i + 1, j + 1, seed) * U) * V; }
/** Ranges of hills: ridges where the noise folds over, 0..1 */
export function ridges(x, z, seed, n = 4) { let s = 0, a = 0.5, f = 1, all = 0, w = 1; for (let k = 0; k < n; k++) { const r = 1 - Math.abs(2 * noise(x * f, z * f, seed + k * 17) - 1), v = r * r * w; s += v * a; all += a; w = Math.min(1, v * 1.6); a *= 0.5; f *= 2.07; } return s / all; }

// how far in from the middle of butte m a spot is: 1 at the middle, 0 at the foot of its cliff, below 0 outside
const inside = ([mx, mz, a, b, , turn], x, z) => { const c = Math.cos(turn), s = Math.sin(turn), dx = x - mx, dz = z - mz, u = (dx * c - dz * s) / a, v = (dx * s + dz * c) / b; return 1 - Math.sqrt(u * u + v * v) * (1 + 0.24 * (noise(x / 55, z / 55, 5) - 0.5) + 0.12 * (noise(x / 19, z / 19, 6) - 0.5)); };
const buttes = (x, z) => { let h = 0; for (const m of MESAS) { const t = inside(m, x, z); if (t < -0.75) continue; h = Math.max(h, m[4] * (t < 0 ? 0.42 * smooth(-0.75, 0, t) : 0.42 + 0.58 * smooth(0, 0.07, t) + 0.02 * t)); } return h; };

export const MADE_LAND = {
  // squares of heights, as in hills.js: half the square (m), points across, what is there before the rain, how much of it, and what is too hard for it
  dryfork: { r0: 400, haze: 0, band: 0.008, low: [0.42, 0.235, 0.115], rock: [0.33, 0.16, 0.09], strata: 1, squares: [
    { R: 1500, n: 257, seed: 31, h: buttes, hard: (h) => (h < 0.5 ? 1 : h > 60 ? 0.55 : 0.1), drops: 0.7, crumble: 1, slope: 2.6 },
    { R: 24000, n: 257, seed: 77, h: (x, z) => { const d = Math.hypot(x, z); return (130 + 1500 * ridges(x / 7600, z / 7600, 41)) * smooth(5200, 15000, d + 2600 * (noise(x / 5000, z / 5000, 9) - 0.5)); }, drops: 0.7, crumble: 1, slope: 0.9 }] },
  // (the mouth of the bay is open sea: x below 0, beyond the bridge)
  fogline: { r0: 1290, haze: 0, reach: 1900, band: 0.03, sea: 28.4, low: [0.17, 0.19, 0.08], squares: [
    { R: 20000, n: 257, seed: 12, h: (x, z) => { const d = Math.hypot(x, z), a = Math.atan2(z - 450, -x), sea = 1 - smooth(0.32, 0.8, Math.abs(a)); return (60 + 1050 * ridges(x / 5200, z / 5200, 23)) * smooth(900, 7000, d) * (1 - sea); }, drops: 0.8, crumble: 1, slope: 0.8 }] },
  city: { r0: 900, haze: 0, band: 0.05, low: [0.13, 0.16, 0.075], squares: [
    { R: 26000, n: 257, seed: 5, h: (x, z) => { const d = Math.hypot(x, z); return (200 + 2100 * ridges(x / 8200, z / 8200, 61)) * smooth(5000, 17000, d + 3000 * (noise(x / 6000, z / 6000, 3) - 0.5)); }, drops: 0.8, crumble: 1, slope: 0.85 }] },
};

/** Which of them a place has. The town of the day (newtown.js) gets a range of its own every day, far off or near, high or low */
export function landSpec(id) {
  if (Object.hasOwn(MADE_LAND, id)) return MADE_LAND[id]; const m = /^town-(\d+)$/.exec(id || ''); if (!m) return null;
  const n = +m[1], a = cell(n, 1, 91), b = cell(n, 2, 91), c = cell(n, 3, 91), wide = 5200 + 4200 * a, tall = 260 + 1900 * b * b, from = 1600 + 3600 * c, gap = cell(n, 4, 91) * 6.283;      // (and open country on one side)
  return { r0: 1290, haze: 0, band: 0.03, reach: 1700, low: [0.14, 0.165, 0.075], squares: [{ R: 24000, n: 257, seed: 100 + n, h: (x, z) => { const d = Math.hypot(x, z), open = 0.5 + 0.5 * Math.cos(Math.atan2(z, x) - gap); return (40 + tall * ridges(x / wide, z / wide, 200 + n)) * smooth(from, from + 9000, d) * (1 - 0.85 * open * open); }, drops: 0.8, crumble: 1, slope: 0.85 }] };
}

/** The new land on top of what a made place knows of its own (base(x, z), m against the park), which stands `sea` m above the water */
export const lieOf = (flat, base, sea) => (base ? { ...flat, step: Math.min(flat.step, 40), sea: flat.sea + sea, at: (x, z) => { const near = Math.max(base(x, z), -sea), k = 1 - smooth(1600, 3200, Math.hypot(x, z)); return near * k + (sea ? -sea * (1 - k) : 0) + flat.at(x, z); } } : flat);

/** The grids of one of them, for hills.js landOf, a bit at a time. fine: 1, or 2 for half the points each way (Low) */
export function* madeLand(key, fine = 1) {
  const M = landSpec(key), out = [];
  for (const S of M.squares) {
    const n = Math.round((S.n - 1) / fine) + 1, step = (2 * S.R) / (n - 1), g = new Float32Array(n * n);
    for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) g[j * n + i] = S.h(-S.R + i * step, -S.R + j * step); if (j % 6 === 5) yield; }
    const was = S.hard && g.slice(); yield* rain(g, n, n, step, { seed: S.seed, drops: S.drops, crumble: S.crumble, slope: S.slope, hard: S.hard && ((i, j) => S.hard(was[j * n + i])) });
    out.push(Object.assign(makeGrid(g, n, n, -S.R, -S.R, 2 * S.R, 2 * S.R), { R: S.R }));
  }
  return out;
}
