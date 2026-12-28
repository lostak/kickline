// The balcony of a Japanese house: upstairs on the street, one or two windows wide, a solid front in the color of the wall with a rail of
// aluminum on it, and on some mornings the bedding hung over it to air. Into the trim (trim.js), before the windows of the plan; tests/japan.accuracy.test.js.
import { quad, block } from './trim.js';
import { FLAG, pick } from './facade.js';
import { builtIn } from './region.js';

export const VERANDA = { deep: 0.85, front: 0.86, rail: 1.08, thick: 0.08, slab: 0.14, least: 5.4, end: 0.25, futon: 0.3 };      // m; futon: share of them with bedding out
const FUTON = [[0.62, 0.61, 0.57], [0.5, 0.55, 0.62], [0.6, 0.46, 0.46], [0.56, 0.54, 0.4]], STEEL = [0.34, 0.33, 0.31];

/** Puts it up, or not: null, or { x, y, z, nx, nz, w }: the middle of its floor at the wall, and how wide it is. ground: the height at the foot of the house */
export function veranda(T, plan, look, b, { ground = 0, climate = 'mixed' } = {}) {
  const V = VERANDA; if (look.style !== 'house' || look.kind === 'garage' || b.h < V.least || plan.floors < 2 || b.works || pick(b.id, 270) >= (builtIn(climate).veranda || 0)) return null;
  // the longest wall on the street that has windows upstairs
  let best = null; for (const q of plan.quads) {
    if (q.flags & FLAG.blank || q.row !== look.row) continue; const e = plan.edges.find((e) => e.a.x === q.a.x && e.a.z === q.a.z); if (!e || !e.street || e.blank) continue;
    const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z); if (l >= 2.6 && (!best || l > best.l)) best = { q, l, e };
  } if (!best) return null;
  const { q, l } = best, at = []; for (let k = Math.ceil(q.u0 - 0.5 - 1e-6); k + 0.5 <= q.u1 + 1e-6; k++) { const s = (k + 0.5 - q.u0) * q.bay; if (s > 0.9 && s < l - 0.9) at.push(s); } if (!at.length) return null;
  const n = Math.min(at.length, pick(b.id, 271) < 0.45 ? 1 : 2), i = Math.floor(pick(b.id, 272) * (at.length - n + 1)), mid = (at[i] + at[i + n - 1]) / 2, w = Math.min(n * q.bay - 0.1, 5.2, 2 * (mid - V.end), 2 * (l - V.end - mid)); if (w < 1.5) return null;
  const tx = (q.c.x - q.a.x) / l, tz = (q.c.z - q.a.z) / l, { nx, nz } = q, X = q.a.x + tx * mid, Z = q.a.z + tz * mid, y = ground + plan.floor, D = V.deep, h = w / 2, t = V.thick / 2, own = look.white && pick(b.id, 273) < 0.5 ? look.white.col : look.col, c = [own.r, own.g, own.b], P = (s, o, v) => [X + tx * s + nx * o, v, Z + tz * s + nz * o];
  const part = (s, o, a, d, y0, y1, col) => { const p = P(s, o, 0); block(T, p[0], p[2], tx, tz, a, d, y0, y1, col); };
  quad(T, [P(-h, 0, y - V.slab), P(h, 0, y - V.slab), P(h, D, y - V.slab), P(-h, D, y - V.slab)], [0, -1, 0], c.map((v) => v * 0.7));
  part(0, D / 2, h, D / 2, y - V.slab, y, [0.3, 0.3, 0.29]); part(0, D - t, h, t, y - V.slab, y + V.front, c); for (const s of [-1, 1]) part(s * (h - t), D / 2 - t, t, D / 2 - t, y - V.slab, y + V.front, c);
  part(0, D - t, h, 0.025, y + V.rail - 0.05, y + V.rail, STEEL); for (const s of [-1, 1]) part(s * (h - t), D / 2, 0.025, D / 2, y + V.rail - 0.05, y + V.rail, STEEL); const m = Math.max(1, Math.round(w / 1.1)); for (let j = 0; j <= m; j++) part(-h + t + ((w - 2 * t) * j) / m, D - t, 0.018, 0.018, y + V.front, y + V.rail - 0.05, STEEL);
  if (pick(b.id, 274) < V.futon) for (let j = 0; j < (w > 3 ? 2 : 1); j++) { const s = (j - (w > 3 ? 0.5 : 0)) * 1.25 + (pick(b.id, 275) - 0.5) * 0.3, f = FUTON[Math.floor(pick(b.id, 276 + j) * FUTON.length)]; part(s, D - t, 0.5, 0.075, y + V.front - 0.55 * (0.8 + 0.4 * pick(b.id, 278 + j)), y + V.rail + 0.05, f); }
  return { x: X, y, z: Z, nx, nz, w };
}
