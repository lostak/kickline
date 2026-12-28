// Bay windows: a window or three that stand out of the wall over the sidewalk, floor over floor, as on the streets of San
// Francisco, Boston, Chicago and Bristol. Each is three pieces of the building's own wall (facade.js: the same glass, rooms and lights)
// round the window they hide, with a tapered foot and a little roof (trim.js). All of it is upstairs, over everybody's head.
// tests/oriels.accuracy.test.js.
import { quad, behindWorks, hasBands } from './trim.js';
import { FLAG, ROW, MAT, opening, clearFloor, pick } from './facade.js';
import { builtIn } from './region.js';

export const ORIEL = {
  out: 0.62, run: 0.46,             // m out of the wall; how far the slanted sides come along it
  front: [0.62, 0.95], trim: 0.14,  // m, half the front; what a window's frame takes on either side
  room: 0.12, end: 0.28,            // m between two of them, and to the end of the wall
  high: 2.85, foot: 0.34, taper: 0.42, sill: 0.05,        // m over the ground, at least; the foot under it and how far that goes in, and what is left of that right over a shop
  head: 0.18, eave: 0.09, roof: 0.2, clear: 0.12, under: 0.34,        // the molding round its top, how far that stands out, its little roof; m of wall over that, and under a gutter
  floors: 6,                        // no higher than this
  boards: 0.5,                      // of those on brick, how many are painted wood
};
const PAINT = [[0.66, 0.63, 0.55], [0.6, 0.58, 0.52], [0.13, 0.2, 0.16], [0.2, 0.055, 0.045], [0.1, 0.11, 0.13], [0.36, 0.4, 0.38]], LEAD = [0.13, 0.14, 0.15];
const HOMES = new Set(['house', 'apartments', 'yes', 'shop']), SHUT = new Set([ROW.dressed, ROW.shutters]), PLAIN = new Set([ROW.shop, ROW.lobby, ROW.industrial]);

/** Which of n windows in a row have one: every other, the same from both ends */
export function chosen(n, near) {
  if (n <= 0) return []; const out = []; for (let k = 0; k < n; k++) if (Math.min(k, n - 1 - k) % 2 === 0 && (near || !out.length || k - out[out.length - 1] > 1)) out.push(k); return out;
}
/** Those of one building: [{ q, k, m, half, front, low, top, y0, y1 }], q its wall in the plan, k the window it hides and m that one's middle along the wall. ground(x, z): the land */
export function orielsOf(plan, look, b, { climate = 'mixed', roof = Infinity, eave = 0, steep = false, ground = null } = {}) {
  const O = ORIEL, out = []; if (steep || b.far || b.mural || look.style !== 'house' && look.style !== 'mid' || !HOMES.has(look.kind) || plan.floors < 1 || plan.floors > O.floors || plan.ring.length > 16) return out;
  if (pick(b.id, 120) >= (builtIn(climate).oriels || 0) || hasBands(plan, look, b, climate)) return out;
  for (const q of plan.quads) {
    if (q.white || q.flags & (FLAG.blank | FLAG.back) || PLAIN.has(q.row) || behindWorks(b, q)) continue; const e = plan.edges.find((v) => v.nx === q.nx && v.nz === q.nz && Math.abs((q.a.x - v.a.x) * v.nx + (q.a.z - v.a.z) * v.nz) < 0.05 && Math.abs((q.a.x - v.a.x) * v.tx + (q.a.z - v.a.z) * v.tz) < v.l); if (!e || !e.street) continue;
    const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z), F = q.floor, o = opening(q.row, q.bay, F), zero = q.y0 - q.v0 * F, front = Math.max(O.front[0], Math.min(O.front[1], q.bay / 2 - O.run - O.room / 2)), half = front + O.run;
    const base = plan.base ? Math.max(0, Math.round(q.v0)) : 1, count = Math.round((roof - zero) / F), top = zero + count * F, y1 = Math.min(top, roof) - Math.max(eave, O.clear) - O.roof - O.head;
    if (half < o.hw * (SHUT.has(q.row) ? 2 : 1) + O.trim || y1 < top - F / 2 + o.hh + 0.06) continue;        // (it hides the window behind it, and has room for its own)
    const spots = []; for (let k = Math.ceil(q.u0 - 0.5 - 1e-6); k + 0.5 <= q.u1 + 1e-6; k++) { const m = (k + 0.5 - q.u0) * q.bay; if (m > half + O.end && m < l - half - O.end && !(q.flags & FLAG.door && look.style === 'house' && k === q.door)) spots.push([k, m]); }
    for (const i of chosen(spots.length, q.bay > 2 * half + O.room + 1.2)) {
      const [k, m] = spots[i], x = q.a.x + e.tx * m + q.nx * O.out, z = q.a.z + e.tz * m + q.nz * O.out; let low = ground ? Math.max(base, clearFloor(q, k, ground)) : base;
      while (low < count && zero + low * F - (ground ? ground(x, z) : zero) < O.high && (ground || !plan.base)) low++; if (low >= count) continue;
      out.push({ q, k, m, half, front, low, top: count, y0: zero + low * F, y1, over: low === 0 });
    }
  }
  return out;
}

/** Their walls, as planWalls gives a building's: three to each */
export function orielWalls(list) {
  const O = ORIEL, out = []; let n = 0;
  for (const w of list) {
    const { q } = w, side = Math.hypot(O.run, O.out), P = outline(w), zero = w.y0 - w.low * q.floor; n += 3;
    for (let i = 0; i < 3; i++) {
      const a = P[i], c = P[i + 1], l = Math.hypot(c.x - a.x, c.z - a.z), u = (n - 3 + i) % 240;
      out.push({ a, c, y0: w.y0, y1: w.y1, u0: u, u1: u + 1, v0: w.low, v1: (w.y1 - zero) / q.floor, nx: -(c.z - a.z) / l, nz: (c.x - a.x) / l, row: q.row === ROW.shutters ? ROW.casement : q.row === ROW.dressed ? ROW['house-sash'] : q.row,      // (no room for shutters)
        bay: i === 1 ? 2 * w.front : side, floor: q.floor, bays: 254, floors: q.floors, flags: 0, door: 255 });
    }
  }
  return out;
}
/** The four corners of one, along the wall; o: all three sides that much further out (less than 0: further in) */
export function outline({ q, m, half }, o = 0) {
  const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z), tx = (q.c.x - q.a.x) / l, tz = (q.c.z - q.a.z) / l, d = ORIEL.out + o, s0 = half + (o * Math.hypot(ORIEL.run, ORIEL.out)) / ORIEL.out, s1 = s0 - (d * ORIEL.run) / ORIEL.out, p = (s, v) => ({ x: q.a.x + tx * (m + s) + q.nx * v, z: q.a.z + tz * (m + s) + q.nz * v });
  return [p(-s0, 0), p(-s1, d), p(s1, d), p(s0, 0)];
}
/** The wood they are painted in, or null: made of what the wall is */
export const dressOf = (look, id) => (look.mat === MAT.brick && pick(id, 121) < ORIEL.boards ? { mat: MAT.boards, col: PAINT[Math.floor(pick(id, 122) * PAINT.length)] } : null);

/** What finishes them, into the trim T: the foot, the molding round the top and the roof. Returns how many */
export function orielTrim(T, list, look) {
  const O = ORIEL, c = look.col, wall = [c.r, c.g, c.b], pale = 0.3 * c.r + 0.6 * c.g + 0.1 * c.b > 0.5 ? wall.map((v) => v * 0.82) : [0.62, 0.6, 0.54], v3 = (p, y) => [p.x, y, p.z];
  const C = Math.hypot(O.head, O.eave);
  for (const w of list) {
    const P = outline(w), W = outline(w, O.eave), drop = w.over ? O.sill : O.foot, back = outline(w, -O.taper), y2 = w.y1 + O.head, R = outline(w, -O.out);
    for (let i = 0; i < 3; i++) {
      const a = P[i], b = P[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l, N = Math.hypot(drop, O.taper), A = W[i], B = W[i + 1];
      quad(T, [v3(back[i], w.y0 - drop), v3(back[i + 1], w.y0 - drop), v3(b, w.y0), v3(a, w.y0)], [nx * drop / N, -O.taper / N, nz * drop / N], pale);
      quad(T, [v3(a, w.y1), v3(b, w.y1), v3(B, y2), v3(A, y2)], [nx * O.head / C, -O.eave / C, nz * O.head / C], pale);
      const top = i === 1 ? [R[2], R[1]] : i === 0 ? [R[1], R[1]] : [R[2], R[2]], rise = O.out + O.eave, M = Math.hypot(O.roof, rise); quad(T, [v3(A, y2), v3(B, y2), v3(top[0], y2 + O.roof), v3(top[1], y2 + O.roof)], [nx * O.roof / M, rise / M, nz * O.roof / M], LEAD);
    }
    if (w.over) quad(T, [v3(back[0], w.y0 - drop), v3(back[3], w.y0 - drop), v3(back[2], w.y0 - drop), v3(back[1], w.y0 - drop)], [0, -1, 0], pale);
  }
  return list.length;
}
