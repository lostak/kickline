// A skatepark under a building (Jan 1 2027): London's Southbank Undercroft lies under the Queen Elizabeth Hall, and the game left the whole
// hall out, so the most famous roof in skateboarding was open sky. Now the building is cut round the park: what stands beside it goes down
// to the ground, and over the park it begins CROFT.high up, on columns, with lamps in the ceiling. Pure: place.js asks; archways.js has the
// same for a street that goes through a house, and everything after treats the two alike (arch, h0).
import { wallRing } from './facade.js';

export const CROFT = { high: 4.4, over: 2.2, beside: 0.25, least: 7, most: 0.5, edge: 0.3, lamp: 7.5, rows: 7, open: 0.12 };      // m of room under it; m of building over that, at least; at least this share of the building stands beside the park (or it is a hall round it: left open); m2; at most this share of the park lies out in the open; m the cut is outside the park's edge; m between lamps, and between their rows; at least this share of the way round it is open to the street (or it is a room inside the building, and nobody would get out)
const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const b = p[(i + 1) % p.length]; a += p[i].x * b.z - b.x * p[i].z; } return Math.abs(a) / 2; };
// the part of a ring on one side of a line: side(p) >= 0
function clip(ring, side) {
  const out = []; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], u = side(a), v = side(b); if (u >= 0) out.push(a); if ((u > 0 && v < 0) || (u < 0 && v > 0)) { const t = u / (u - v); out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }); } }
  return out.length > 2 ? wallRing(out) : [];
}
// the hull round some points, the way round that has its inside where side() >= 0
export function hullOf(pts) {
  const P = [...pts].sort((a, b) => a.x - b.x || a.z - b.z), half = (L) => { const h = []; for (const p of L) { while (h.length > 1 && (h[h.length - 1].x - h[h.length - 2].x) * (p.z - h[h.length - 2].z) - (h[h.length - 1].z - h[h.length - 2].z) * (p.x - h[h.length - 2].x) <= 1e-9) h.pop(); h.push(p); } h.pop(); return h; };
  return [...half(P), ...half([...P].reverse())];
}
/** Cuts a building's ring round a park: { over: ring, beside: [rings] }, or null where that makes no sense */
export function cutRound(ring, poly) {
  const H = hullOf(poly), sides = H.map((a, i) => { const b = H[(i + 1) % H.length], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l; return (p) => (p.x - a.x) * nx + (p.z - a.z) * nz + CROFT.edge; });
  let over = ring; const beside = []; for (const s of sides) { const out = clip(over, (p) => -s(p)); if (out.length > 2 && area(out) >= CROFT.least) { beside.push(out); over = clip(over, s); } if (over.length < 3) return null; }      // (a sliver stays with what is over it)
  let way = 0, free = 0; H.forEach((a, i) => { const b = H[(i + 1) % H.length], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, n = Math.max(1, Math.round(l)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; way++; if (!inRing(a.x + (b.x - a.x) * t + (b.z - a.z) / l, a.z + (b.z - a.z) * t - (b.x - a.x) / l, ring)) free++; } }); if (free < way * CROFT.open) return null;
  const A = area(ring), under = area(over); return area(poly) * (1 - CROFT.most) <= under && (A - under) / A >= CROFT.beside ? { over, beside } : null;
}
// Lamps in the ceiling, in rows along the longer way of it, each of them under the building
function lampsIn(ring) {
  let best = null; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], l = Math.hypot(b.x - a.x, b.z - a.z); if (!best || l > best.l) best = { l, tx: (b.x - a.x) / l, tz: (b.z - a.z) / l }; }
  const { tx, tz } = best, S = ring.map((p) => p.x * tx + p.z * tz), D = ring.map((p) => -p.x * tz + p.z * tx), s0 = Math.min(...S), s1 = Math.max(...S), d0 = Math.min(...D), d1 = Math.max(...D), n = Math.max(1, Math.round((s1 - s0) / CROFT.lamp)), m = Math.max(1, Math.round((d1 - d0) / CROFT.rows)), out = [];
  for (let k = 0; k < m; k++) for (let i = 0; i < n; i++) { const s = s0 + ((s1 - s0) * (i + 0.5)) / n, d = d0 + ((d1 - d0) * (k + 0.5)) / m, x = s * tx - d * tz, z = s * tz + d * tx; if (inRing(x, z, ring) && ring.every((a, j) => { const b = ring[(j + 1) % ring.length], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(a.x + dx * t - x, a.z + dz * t - z) > 1; })) out.push({ x, z, tx, tz }); }
  return out;
}
const inRing = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].z > z) !== (r[j].z > z) && x < ((r[j].x - r[i].x) * (z - r[i].z)) / (r[j].z - r[i].z) + r[i].x) c = !c; return c; };

/** b: a building over the park's middle. -> what stands there instead (pieces to the ground, and one that begins over the park), or null: leave it out */
export function undercroft(b, poly, ground = () => 0) {
  if (b.h < CROFT.high + CROFT.over) return null; const ring = wallRing(b.pts), cut = ring.length > 2 && cutRound(ring, poly); if (!cut) return null;
  const low = (r) => Math.min(...r.map((p) => ground(p.x, p.z))), roof = low(ring) + b.h, y = low(cut.over), h0 = CROFT.high - y; if (roof - CROFT.high < CROFT.over) return null;      // (the park lies at 0)
  return [...cut.beside.map((r, k) => ({ ...b, pts: r, h: roof - low(r), ...(k && { part: k }) })), { ...b, pts: cut.over, h: roof - y, h0, arch: true, croft: true, lamps: lampsIn(cut.over) }];
}
