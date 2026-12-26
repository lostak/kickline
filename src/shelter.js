// The light that corners, walls and trees keep off the ground (ambient occlusion), for the real and the made places: what Kickline
// City has had all along (ao.js), worked out from the place's own heights once you are in, a few milliseconds a frame, and faded
// in. Under every tree it is a little darker too. Where there are no real shadow maps (Low), the sun's shadows of the houses and
// the treetops come with it. Pure numbers here (tests/shelter.accuracy.test.js); render.js makes the texture.
import { aoRows, sunRows, blurRows } from './ao.js';

export const SHELTER = { high: 1024, medium: 1024, low: 512, STRENGTH: 0.95, LEAFY: 0.34, ROWS: 4, DEEP: 24 };      // cells across; how dark in a corner; under the middle of a crown; m: nothing higher than this counts for more

/** How much of the sky a crown of radius r leaves over the ground d metres from its trunk */
export const underTree = (d, r) => { const q = d / (r * 1.25); return q >= 1 ? 1 : 1 - SHELTER.LEAFY * (1 - q * q) ** 1.5; };

/**
 * All of it, a bit at a time (a generator: go on until it is done). built(x, z), bare(x, z): heights with and without what was
 * built; trees: [{ x, z, r, low, top }] (heights of the crown); sun: a direction, for shadows as well. Returns { data (RG, 0..255), n, half, grid, sky }
 */
export function* shelter({ built, bare, half, n, trees = [], sun = null }) {
  const cell = (half * 2) / n, up = new Float32Array(n * n), h = sun ? new Float32Array(n * n) : null;
  for (let j = 0; j < n; j++) {
    const z = -half + (j + 0.5) * cell;
    for (let i = 0; i < n; i++) { const x = -half + (i + 0.5) * cell, y = built(x, z), b = bare(x, z), k = j * n + i; up[k] = Math.min(SHELTER.DEEP, y - b); if (h) h[k] = y; }
    if (j % SHELTER.ROWS === SHELTER.ROWS - 1) yield;
  }
  // (over the bare land, not the sea: a hillside doesn't darken itself)
  const ao = yield* blurRows(yield* aoRows({ h: up, n, cell }, { strength: SHELTER.STRENGTH }), n);
  const each = (t, R, f) => { const i0 = Math.max(0, Math.floor((t.x - R + half) / cell)), i1 = Math.min(n - 1, Math.ceil((t.x + R + half) / cell)), j0 = Math.max(0, Math.floor((t.z - R + half) / cell)), j1 = Math.min(n - 1, Math.ceil((t.z + R + half) / cell)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(j * n + i, Math.hypot(-half + (i + 0.5) * cell - t.x, -half + (j + 0.5) * cell - t.z)); };
  for (const [q, t] of trees.entries()) { each(t, t.r * 1.25, (k, d) => { ao[k] *= underTree(d, t.r); }); if (q % 200 === 199) yield; }
  const data = new Uint8Array(n * n * 2); for (let k = 0; k < n * n; k++) { if (k % 65536 === 0) yield; data[k * 2] = Math.max(0, Math.min(255, Math.round(ao[k] * 255))); data[k * 2 + 1] = 255; } yield;
  const out = { data, n, half, grid: null };
  if (sun) {
    const top = new Float32Array(n * n).fill(-1e9), low = new Float32Array(n * n).fill(1e9);
    for (const t of trees) each(t, t.r, (k, d) => { if (d > t.r) return; const s = Math.sqrt(1 - (d / t.r) ** 2), mid = (t.low + t.top) / 2, tall = (t.top - t.low) / 2; top[k] = Math.max(top[k], mid + tall * s); low[k] = Math.min(low[k], mid - tall * s); }); yield;
    out.grid = { h, n, cell, half, crowns: { top, low } }; yield* shine(out, sun);
  }
  return out;
}
/** The sun's shadows again, for where it stands now, into the same data */
export function* shine(out, sun) {
  const sh = yield* blurRows(yield* sunRows(out.grid, sun), out.n); for (let k = 0; k < sh.length; k++) out.data[k * 2 + 1] = Math.max(0, Math.min(255, Math.round(sh[k] * 255)));
}
