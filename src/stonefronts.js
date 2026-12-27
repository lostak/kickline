// Old fronts of stone or plaster, as the towns of Europe have them: over the grooved ground floor (facade.js CUT, drawn by the wall itself)
// a molding, another under the top floor, and a small ledge of stone over each window of the best floor, the one above the shops.
// buildingLook says which buildings are one (look.front); what stands out from the wall is here.
import * as THREE from '../vendor/three.module.min.js';
import { sweepAlong } from './trim.js';
import { FLAG, opening, pick } from './facade.js';

// m: how far a molding stands out, how far it reaches over and under the line between two floors; how far a head is over its window, how
// high, how far out, and how much wider on either side; free: wall it needs over the window; end: no molding on a wall shorter than this
export const FRONT = { out: 0.13, over: 0.1, under: 0.16, top: { out: 0.09, over: 0.07, under: 0.1 }, head: { up: 0.09, h: 0.2, out: 0.24, wide: 0.17, free: 0.36 }, end: 1.8, tall: 4 };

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
      for (let f = first; f <= first + (look.front.both ? 1 : 0) && f < plan.floors - 1; f++) list.push({ x: q.a.x + tx * s, y: zero + f * F + F / 2 + o.hh + H.up, z: q.a.z + tz * s, nx: q.nx, nz: q.nz, w, h: H.h, out: H.out });
    }
  }
  return list;
}
