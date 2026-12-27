// The long apartment blocks of today: no wall of one color from corner to corner, but sections of it that stand out over the sidewalk and
// up past the roof, in another color and stuff than what lies between them (panels, wood, brick, plaster). Each section is a piece of
// the building's own wall, window for window (facade.js), with its sides, an underside and a coping (trim.js), as bay windows are
// (oriels.js). All of it is upstairs, over everybody's head. No DOM. tests/blockfronts.accuracy.test.js.
import { quad, behindWorks } from './trim.js';
import { FLAG, ROW, MAT, clearFloor, pick } from './facade.js';
import { builtIn } from './region.js';

export const SECTION = {
  long: 21, floors: [3, 9],         // m of wall, and how many floors a block has that is built this way
  wide: 7.4, gap: 6,                // m, about: a section, and what lies between two
  out: 0.7, back: 0.34,             // m out of the wall; and how far in behind it goes, over the roof
  high: 3.2, rise: [0.35, 1.15],    // m over the ground, at least; over the parapet
  cap: 0.16, lip: 0.05,             // its coping
};
const HOMES = new Set(['apartments', 'yes', 'office']), PLAIN = new Set([ROW.shop, ROW.lobby, ROW.industrial]);
const INKS = {
  bold: [['stucco', [0.10, 0.11, 0.12]], ['stucco', [0.70, 0.69, 0.66]], ['boards', [0.33, 0.185, 0.095]], ['stucco', [0.31, 0.115, 0.065]], ['stucco', [0.17, 0.24, 0.31]], ['stucco', [0.50, 0.34, 0.12]], ['stucco', [0.25, 0.30, 0.23]], ['metal', [0.34, 0.35, 0.36]], ['brick', [0.33, 0.12, 0.075]], ['boards', [0.22, 0.13, 0.08]]],
  calm: [['stucco', [0.74, 0.73, 0.69]], ['stucco', [0.30, 0.31, 0.32]], ['boards', [0.36, 0.22, 0.12]], ['stucco', [0.52, 0.42, 0.27]], ['brick', [0.36, 0.16, 0.10]], ['stucco', [0.42, 0.44, 0.41]]],
};
const light = ([r, g, b]) => Math.sqrt(0.3 * r + 0.6 * g + 0.1 * b);

/** What n bays in a row are divided into: [first bay, how many] of each section, the same from both ends, a bay of wall at either end at least */
export function divided(n, bay) {
  const S = SECTION, w = Math.max(2, Math.round(S.wide / bay)), g = Math.max(1, Math.round(S.gap / bay)), c = Math.floor((n - 2 + g) / (w + g)); if (c < 1) return [];
  const used = c * w + (c - 1) * g, from = Math.floor((n - used) / 2), wide = (n - used) % 2 && c === 1 ? w + 1 : w;      // (one alone takes the odd bay, so it stands in the middle)
  return Array.from({ length: c }, (_, i) => [from + i * (w + g), wide]);
}
/** The sections' own color and stuff, a good deal lighter or darker than the wall between them */
export function inkOf(look, id, climate) {
  const L = light([look.col.r, look.col.g, look.col.b]), all = INKS[builtIn(climate).blocks > 0.4 ? 'bold' : 'calm'].filter(([m, c]) => Math.abs(light(c) - L) > 0.16 && !(m === 'brick' && look.mat === MAT.brick)), [mat, c] = all[Math.floor(pick(id, 143) * all.length)];
  return { mat: MAT[mat], col: { r: c[0], g: c[1], b: c[2] } };
}
/**
 * Those of one building: [{ q, k, n, m, half, low, y0, y1 }]: q its wall in the plan, bays k to k + n of it, their middle m m along it, from floor `low` up.
 * ground(x, z): the land
 */
export function sectionsOf(plan, look, b, { climate = 'mixed', roof = Infinity, para = 0, flat = true, ground = null } = {}) {
  const S = SECTION, out = []; if (!flat || para <= 0 || b.far || b.mural || b.ridden || b.h0 > 0 || look.style !== 'mid' || !HOMES.has(look.kind) || plan.floors < S.floors[0] || plan.floors > S.floors[1] || plan.ring.length > 24) return out;
  if (pick(b.id, 140) >= (builtIn(climate).blocks || 0) * (look.kind === 'apartments' ? 1.25 : 1)) return out;
  const rise = S.rise[0] + (S.rise[1] - S.rise[0]) * pick(b.id, 141);
  for (const q of plan.quads) {
    if (q.white || q.flags & FLAG.blank || PLAIN.has(q.row) || behindWorks(b, q) || q.y1 < roof + para - 0.01) continue; const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z); if (l < S.long) continue;
    const tx = (q.c.x - q.a.x) / l, tz = (q.c.z - q.a.z) / l, F = q.floor, zero = q.y0 - q.v0 * F, first = Math.ceil(q.u0 - 1e-6), n = Math.floor(q.u1 + 1e-6) - first, count = Math.round((roof - zero) / F), base = plan.base ? Math.max(0, Math.round(q.v0)) : 1;
    for (const [i, w] of divided(n, q.bay)) {
      const k = first + i, half = w * q.bay / 2, m = (k + w / 2 - q.u0) * q.bay; if (m - half < 0.4 || m + half > l - 0.4) continue; let low = base;
      const G = (s) => (ground ? ground(q.a.x + tx * s + q.nx * S.out, q.a.z + tz * s + q.nz * S.out) : zero - plan.base), top = Math.max(G(m - half), G(m), G(m + half)); if (ground) for (let j = 0; j < w; j++) low = Math.max(low, clearFloor(q, k + j, ground));
      while (low < count && zero + low * F - top < S.high) low++; if (count - low < 2) continue;
      out.push({ q, k, n: w, m, half, low, y0: zero + low * F, y1: roof + para + rise });
    }
  }
  return out;
}
const at = ({ q, m }, s, o) => { const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z); return { x: q.a.x + (q.c.x - q.a.x) / l * (m + s) + q.nx * o, z: q.a.z + (q.c.z - q.a.z) / l * (m + s) + q.nz * o }; };

/** Their walls, as planWalls gives a building's: the front, with the windows it hides, and two bare sides */
export function sectionWalls(list) {
  const S = SECTION, out = [];
  for (const w of list) {
    const { q, half } = w, l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z), tx = (q.c.x - q.a.x) / l, tz = (q.c.z - q.a.z) / l, zero = w.y0 - w.low * q.floor, v = { y0: w.y0, y1: w.y1, v0: w.low, v1: (w.y1 - zero) / q.floor, row: q.row, bay: q.bay, floor: q.floor, bays: q.bays, floors: q.floors, door: 255 }, deep = (S.out + S.back) / q.bay;
    out.push({ ...v, a: at(w, -half, S.out), c: at(w, half, S.out), u0: w.k, u1: w.k + w.n, nx: q.nx, nz: q.nz, flags: 0 });
    out.push({ ...v, a: at(w, -half, -S.back), c: at(w, -half, S.out), u0: 0, u1: deep, nx: -tx, nz: -tz, flags: FLAG.blank }, { ...v, a: at(w, half, S.out), c: at(w, half, -S.back), u0: 0, u1: deep, nx: tx, nz: tz, flags: FLAG.blank });
  }
  return out;
}
/** What finishes them, into the trim T: the underside, the back over the roof and the coping. roof: m. Returns how many */
export function sectionTrim(T, list, ink, roof) {
  const S = SECTION, { r, g, b } = ink.col, own = [r, g, b], cap = light(own) > 0.4 ? own.map((c) => c * 0.8) : [0.08, 0.085, 0.09], v3 = (p, y) => [p.x, y, p.z];
  for (const w of list) {
    const { q, half } = w, l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z), tx = (q.c.x - q.a.x) / l, tz = (q.c.z - q.a.z) / l, A = at(w, -half, 0), B = at(w, half, 0), A1 = at(w, -half, S.out), B1 = at(w, half, S.out), A0 = at(w, -half, -S.back), B0 = at(w, half, -S.back);
    quad(T, [v3(A, w.y0), v3(B, w.y0), v3(B1, w.y0), v3(A1, w.y0)], [0, -1, 0], own.map((c) => c * 0.7)); quad(T, [v3(B0, roof), v3(A0, roof), v3(A0, w.y1), v3(B0, w.y1)], [-q.nx, 0, -q.nz], own);
    const L = S.lip, y = w.y1, y2 = y + S.cap, a = at(w, -half - L, S.out + L), c = at(w, half + L, S.out + L), a0 = at(w, -half - L, -S.back - L), c0 = at(w, half + L, -S.back - L);
    for (const [p, s, n] of [[a, c, [q.nx, 0, q.nz]], [c, c0, [tx, 0, tz]], [c0, a0, [-q.nx, 0, -q.nz]], [a0, a, [-tx, 0, -tz]]]) quad(T, [v3(p, y), v3(s, y), v3(s, y2), v3(p, y2)], n, cap); quad(T, [v3(a, y2), v3(c, y2), v3(c0, y2), v3(a0, y2)], [0, 1, 0], cap);
  }
  return list.length;
}
