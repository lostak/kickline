// How far a pitched roof reaches out over the walls: a hand in the north, most of a meter where the sun and the rain come straight
// down. Never into the house next door, and never so low that it hangs before the windows. Pure; tests/hiproofs.accuracy.test.js.
import { builtIn } from './region.js';
import { HIP } from './trim.js';

export const EAVES = { least: 0.32, gap: 0.25, look: 2, steep: 0.72 };      // m: everywhere; left between two roofs; how far around is looked; how steep a gabled roof is

/** For every one of buildings, how far it is to the nearest other one, m (EAVES.look at most) */
export function roomRound(buildings) {
  const C = 12, grid = new Map(), K = (i, j) => i * 65536 + j, near = EAVES.look;
  buildings.forEach((b, n) => b.pts.forEach((p, i) => {
    const q = b.pts[(i + 1) % b.pts.length], x0 = Math.min(p.x, q.x) - near, x1 = Math.max(p.x, q.x) + near, z0 = Math.min(p.z, q.z) - near, z1 = Math.max(p.z, q.z) + near;
    for (let u = Math.floor(x0 / C); u <= Math.floor(x1 / C); u++) for (let v = Math.floor(z0 / C); v <= Math.floor(z1 / C); v++) { const k = K(u, v); if (!grid.has(k)) grid.set(k, []); grid.get(k).push([n, p, q]); }
  }));
  const to = (p, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z); };
  const at = new Map(buildings.map((b, n) => [b, n]));
  return (b) => {
    const n = at.get(b); let best = near;
    b.pts.forEach((p, i) => { const q = b.pts[(i + 1) % b.pts.length], seen = new Set(); for (let u = Math.floor(Math.min(p.x, q.x) / C); u <= Math.floor(Math.max(p.x, q.x) / C); u++) for (let v = Math.floor(Math.min(p.z, q.z) / C); v <= Math.floor(Math.max(p.z, q.z) / C); v++) for (const w of grid.get(K(u, v)) || []) if (w[0] !== n && !seen.has(w)) { seen.add(w); best = Math.min(best, to(p, w[1], w[2]), to(q, w[1], w[2]), to(w[1], p, q), to(w[2], p, q)); } });
    return best;
  };
}
/** m the roof of a house reaches out; room: how far it is to the next one (theirs reaches out as well) */
export function eaveOf(climate, room = EAVES.look, hip = false) {
  const want = Math.min(builtIn(climate).eave || EAVES.least, hip ? 9 : HIP.drop / EAVES.steep); return Math.max(EAVES.least, Math.min(want, (room - EAVES.gap) / 2));
}
