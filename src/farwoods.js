// The trees past the edge of a made town (newtown.js): by the houses out there, in rows along the edges of the fields and beside the roads that lead
// out, and woods between them, the nearer the more. Only to look at. No DOM, no three (tests/farwoods.accuracy.test.js).
import { rng } from './daily.js';

export const WOODS = { most: 620, home: 1.3, row: 17, gap: 0.3, woods: 15, each: 17, off: 7, wall: 5 };      // trees in all; a house has around it; m between the trees of a row; share of a row left out; how many woods, trees in one; m kept from the middle of a road and from a house
// how green it is there, by the look of the town
export const GREEN_OF = { coast: 0.6, river: 1, north: 1.25, east: 1.25, plains: 0.6 };

/** The fields: [{ x, z, w, d, i }], half as wide and deep as w and d say */
export const fieldsOf = (n, hash) => Array.from({ length: 26 }, (_, i) => { const a = hash(i, n) * 6.283, d = 520 + 700 * hash(i, 3), w = 60 + 90 * hash(i, 9); return { x: Math.cos(a) * d, z: Math.sin(a) * d, w, d: w * 0.7, i }; });

/** n: the town's number; near: how far out the town goes; R: as far as there is land; houses: [{ cx, cz }]; fields: fieldsOf; roads: [[a, b]], straight ones that lead out.
 *  Returns [{ x, z, k }], k its size (a crown of 2.6 k m) */
export function farWoods({ n, look, near, R, houses, fields, roads }) {
  const r = rng(n * 17 + 11), out = [], most = Math.round(WOODS.most * (GREEN_OF[look] || 1)), cells = new Map(), key = (x, z) => Math.floor(x / 60) * 4096 + Math.floor(z / 60);
  for (const h of houses) { const k = key(h.cx, h.cz); cells.set(k, [...(cells.get(k) || []), h]); }
  const byHouse = (x, z) => { for (const a of [-60, 0, 60]) for (const b of [-60, 0, 60]) for (const h of cells.get(key(x + a, z + b)) || []) if (Math.abs(h.cx - x) < 8.5 + WOODS.wall && Math.abs(h.cz - z) < 8.5 + WOODS.wall) return true; return false; };
  const onRoad = (x, z) => roads.some(([a, b]) => { const ex = b.x - a.x, ez = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez))); return Math.hypot(x - a.x - ex * t, z - a.z - ez * t) < WOODS.off; });
  const plant = (x, z, k) => { const d = Math.hypot(x, z); if (out.length < most && d > near + 8 && d < R - 30 && !onRoad(x, z) && !byHouse(x, z)) out.push({ x, z, k: d < near + 70 ? Math.min(1.5, k) : k }); }, size = () => 0.95 + 0.85 * r();
  // beside the roads out
  for (const [a, b] of roads) { const L = Math.hypot(b.x - a.x, b.z - a.z), ex = (b.x - a.x) / L, ez = (b.z - a.z) / L; for (const s of [-1, 1]) for (let d = 14; d < Math.min(L, 330); d += WOODS.row * (0.8 + 0.5 * r())) if (r() > WOODS.gap + d / 900) plant(a.x + ex * d - ez * s * (WOODS.off + 1.5 + 2 * r()), a.z + ez * d + ex * s * (WOODS.off + 1.5 + 2 * r()), size()); }
  // round the houses, the near ones first
  for (const h of [...houses].sort((p, q) => Math.hypot(p.cx, p.cz) - Math.hypot(q.cx, q.cz))) if (Math.hypot(h.cx, h.cz) < near + 420) for (let i = 0; i < 2; i++) if (r() < WOODS.home / 2) { const a = r() * 6.283, d = 15 + 5 * r(); plant(h.cx + Math.cos(a) * d, h.cz + Math.sin(a) * d, size()); }
  // woods, in the open land between
  for (let i = 0; i < Math.round(WOODS.woods * (GREEN_OF[look] || 1)); i++) { const a = r() * 6.283, d = near + 60 + (R * 0.62 - near) * r(), cx = Math.cos(a) * d, cz = Math.sin(a) * d, wide = 26 + 30 * r(); for (let j = 0; j < WOODS.each; j++) { const u = r() * 6.283, v = wide * Math.sqrt(r()); plant(cx + 1.6 * v * Math.cos(u), cz + v * Math.sin(u), 1.5 + 1.1 * r()); } }
  // and along the edges of the fields
  for (const f of fields) for (const [x0, z0, x1, z1] of [[f.x - f.w, f.z - f.d, f.x + f.w, f.z - f.d], [f.x + f.w, f.z - f.d, f.x + f.w, f.z + f.d]]) { const L = Math.hypot(x1 - x0, z1 - z0); for (let d = 0; d < L; d += WOODS.row * 1.2) if (r() > WOODS.gap) plant(x0 + (x1 - x0) * d / L + 3 * (r() - 0.5), z0 + (z1 - z0) * d / L + 3 * (r() - 0.5), 1.2 + r()); }
  return out;
}
