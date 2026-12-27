// Old fronts of stone or plaster, as the towns of Europe have them: over the grooved ground floor (facade.js CUT, drawn by the wall itself)
// a molding, another under the top floor, and a small ledge of stone over each window of the best floor, the one above the shops.
// buildingLook says which buildings are one (look.front); what stands out from the wall is here.
import * as THREE from '../vendor/three.module.min.js';
import { quad, sweepAlong, tri } from './trim.js';
import { FLAG, opening, pick } from './facade.js';

// m: how far a molding stands out, how far it reaches over and under the line between two floors; how far a head is over its window, how
// high, how far out, and how much wider on either side; free: wall it needs over the window; end: no molding on a wall shorter than this;
// gable: a small one on a head rises by this share of its half width, lower where the next window leaves no room (none under least), stays so far clear of it, its rim is so thick; a round one has so many bends
export const FRONT = { out: 0.13, over: 0.1, under: 0.16, top: { out: 0.09, over: 0.07, under: 0.1 }, head: { up: 0.09, h: 0.2, out: 0.24, wide: 0.17, free: 0.36 }, end: 1.8, tall: 4,
  gable: { rise: 0.42, least: 0.16, clear: 0.34, lip: 0.055, bends: 6 } };

/** The color of its moldings: the wall's own stone, or what plaster is trimmed with */
export function trimOf(look, id) { if (look.front.trim) { const c = new THREE.Color(look.front.trim); return [c.r, c.g, c.b]; } const { r, g, b } = (look.front.base || look).col, t = pick(id, 249); return (t < 0.5 ? [0.60, 0.565, 0.49] : [r, g, b].map((v) => Math.min(0.74, v * 1.06))); }

/** At which heights a molding runs round it, and which kind: [{ y, top }] (none where bays or balconies stand out from the wall) */
export function beltsOf(plan, look, b, ground = 0) {
  if (!look.front || b.sections || b.oriels || b.works || plan.floors < 2) return []; const out = [];
  if (!plan.base) out.push({ y: ground + plan.floor, top: false });      // (over shops there is a ledge already)
  if (plan.floors >= FRONT.tall) out.push({ y: ground + plan.base + (plan.floors - 1) * plan.floor, top: true });
  return out;
}
/** Draws them into the trim T, along the street. lowest(x, z): the land, which a molding stays clear of. Returns how many lengths of it */
export function belts(T, plan, look, b, { ground = 0, lowest = null, skip = false } = {}) {
  if (skip) return 0; const col = trimOf(look, b.id); let n = 0;
  for (const { y, top } of beltsOf(plan, look, b, ground)) {
    const F = top ? FRONT.top : FRONT, on = (i) => { const e = plan.edges[i]; return e.street && !e.blank && e.l >= FRONT.end && !(lowest && Math.max(lowest(e.a.x, e.a.z), lowest(e.c.x, e.c.z)) > y - 1); };
    plan.edges.forEach((_, i) => { if (on(i)) n++; });
    sweepAlong(T, plan.ring, [[0, y - F.under], [F.out * 0.55, y - F.under * 0.7], [F.out, y + F.over * 0.5], [0, y + F.over]], col, on);
  }
  return n;
}
/** The ledges over the windows, as brackets.js draws them: [{ x, y, z (middle of the lower edge), nx, nz, w (half as wide), h, out }] */
export function headsOf(plan, look, b, ground = 0) {
  const list = [], H = FRONT.head; if (!look.front || !look.front.heads || b.works) return list;
  const zero = ground + plan.base, F = plan.floor, first = plan.base ? 0 : 1;
  for (const q of plan.quads) {
    if (q.flags & FLAG.blank || q.row !== look.row || q.white || q.y1 < zero + F) continue;
    const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z), tx = (q.c.x - q.a.x) / l, tz = (q.c.z - q.a.z) / l, o = opening(q.row, q.bay, F), w = o.hw + H.wide; if (F / 2 - o.hh < H.free || !plan.edges.some((e) => e.street && Math.abs(e.nx - q.nx) + Math.abs(e.nz - q.nz) < 1e-6 && Math.abs((q.a.x - e.a.x) * e.nx + (q.a.z - e.a.z) * e.nz) < 0.05)) continue;
    for (let k = Math.ceil(q.u0 - 0.5 - 1e-6); k + 0.5 <= q.u1 + 1e-6; k++) {
      const s = (k + 0.5 - q.u0) * q.bay; if (s < w || s > l - w || (b.oriels || b.sections || []).some((v) => v.q === q && Math.abs(v.m - s) < v.half + w)) continue;
      for (let f = first; f <= first + (look.front.both ? 1 : 0) && f < plan.floors - 1; f++) list.push({ first: f === first, n: k, room: F - 2 * o.hh, x: q.a.x + tx * s, y: zero + f * F + F / 2 + o.hh + H.up, z: q.a.z + tz * s, nx: q.nx, nz: q.nz, w, h: H.h, out: H.out });
    }
  }
  return list;
}
/**
 * Little gables on the heads of the best floor's windows, as grand houses have: pointed, or pointed and round by turns. heads: headsOf's.
 * Drawn into the trim T: a face set back in its rim, and the rim's top. Returns how many.
 */
export function gables(T, look, heads, col) {
  const G = FRONT.gable, H = FRONT.head, how = look.front && look.front.gables; if (!how) return 0; let n = 0;
  for (const q of heads) {
    if (!q.first) continue; const rise = Math.min(q.w * 2 * G.rise * 0.62, q.room - H.up - q.h - G.clear); if (rise < G.least) continue; n++;
    const round = how === 'turns' && (q.n & 1) === 1, w = q.w, y = q.y + q.h, tx = q.nz, tz = -q.nx, at = (s, h, d) => [q.x + tx * s + q.nx * d, y + h, q.z + tz * s + q.nz * d], N = [q.nx, 0, q.nz], dark = col.map((v) => v * 0.86);
    const line = round ? Array.from({ length: G.bends + 1 }, (_, i) => { const a = Math.PI * (1 - i / G.bends); return [Math.cos(a) * w, Math.sin(a) * rise]; }) : [[-w, 0], [0, rise], [w, 0]], out = q.out, back = out * 0.45, k = 1 - (2 * G.lip) / rise;
    for (let i = 1; i < line.length; i++) {
      const [a, ha] = line[i - 1], [b, hb] = line[i], l = Math.hypot(b - a, hb - ha), nx = -(hb - ha) / l, ny = (b - a) / l, inner = ([s, h]) => [s * (1 - G.lip * 1.6 / w), Math.max(0, h * k)], A = inner(line[i - 1]), B = inner(line[i]);
      quad(T, [at(a, ha, out), at(b, hb, out), at(b, hb, 0), at(a, ha, 0)], [tx * nx, ny, tz * nx], col);      // its top, sloping down to either side
      quad(T, [at(A[0], A[1], out), at(B[0], B[1], out), at(b, hb, out), at(a, ha, out)], N, col);             // the rim
      tri(T, [at(0, 0, back), at(B[0], B[1], back), at(A[0], A[1], back)], N, dark);                           // the face, in its shade
    }
  }
  return n;
}
