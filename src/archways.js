// Where a street or a path goes through a building (tunnel=building_passage, covered=yes) the map has one outline over it, and it stood as
// a wall across the way: cars drove into it. Here the building is cut in three: what stands on either side of the way, and what goes over
// it, which begins a few meters up (h0). They keep the building's name, so they look like the one they are. Plain numbers for place.js.
// tests/archways.accuracy.test.js.
import { wallRing } from './facade.js';

export const ARCH = {
  high: 4.4, path: 3.1,         // m of room under it: over a street, over a path
  over: 2.2,                    // m of building over that, at least
  beside: 1.3, foot: 1.7,       // m from the edge of the road to the wall; half a path's passage
  least: 7,                     // m2: a piece smaller than this isn't left standing
  aside: 0.9,                   // m to the side a way is looked for that runs along a wall
  bent: 0.8,                    // m a way may bend on its way through
};
const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const b = p[(i + 1) % p.length]; a += p[i].x * b.z - b.x * p[i].z; } return Math.abs(a) / 2; };
const cross = (a, b, c, d) => { const rx = b.x - a.x, rz = b.z - a.z, sx = d.x - c.x, sz = d.z - c.z, k = rx * sz - rz * sx; if (Math.abs(k) < 1e-9) return null; const t = ((c.x - a.x) * sz - (c.z - a.z) * sx) / k, u = ((c.x - a.x) * rz - (c.z - a.z) * rx) / k; return t >= 0 && t < 1 && u >= 0 && u < 1 ? t : null; };

/** Does the map say this way goes through or under a building? */
export const goesThrough = (t) => !!t.highway && t.highway !== 'steps' && !(parseFloat(t.layer) < 0) && t.location !== 'underground' && t.indoor !== 'yes' && !/^(corridor|elevator|proposed|construction)$/.test(t.highway) && (t.tunnel === 'building_passage' || t.covered === 'yes' || t.covered === 'arcade');

/** Where a line goes in and out of a ring: [{ a, b }], each straight enough to build round */
export function wayThrough(ring, line) {
  // (the map ends the piece that is covered right at the wall: a little longer at both ends, it goes through)
  const on = (p, q) => { const l = Math.hypot(q.x - p.x, q.z - p.z) || 1; return { x: q.x + ((q.x - p.x) / l) * 1.2, z: q.z + ((q.z - p.z) / l) * 1.2 }; }, pts = [on(line[1], line[0]), ...line.slice(1, -1), on(line[line.length - 2], line[line.length - 1])];
  const hits = []; let at = 0;
  for (let i = 1; i < pts.length; i++) { const p = pts[i - 1], q = pts[i], l = Math.hypot(q.x - p.x, q.z - p.z); for (let k = 0; k < ring.length; k++) { const t = cross(p, q, ring[k], ring[(k + 1) % ring.length]); if (t !== null) hits.push({ s: at + t * l, x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t }); } at += l; }
  hits.sort((a, b) => a.s - b.s); const out = [], len = at, point = (s) => { let d = 0; for (let i = 1; i < pts.length; i++) { const p = pts[i - 1], q = pts[i], l = Math.hypot(q.x - p.x, q.z - p.z); if (s <= d + l || i === pts.length - 1) { const t = l ? (s - d) / l : 0; return { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t }; } d += l; } return pts[0]; };
  for (let i = 0; i + 1 < hits.length; i++) {
    const a = hits[i], b = hits[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 1.5 || !inside(point((a.s + b.s) / 2), ring)) continue;
    let bend = 0; for (let k = 1; k < 8; k++) { const p = point(a.s + ((b.s - a.s) * k) / 8); bend = Math.max(bend, Math.abs((p.x - a.x) * (b.z - a.z) - (p.z - a.z) * (b.x - a.x)) / l); }
    if (bend <= ARCH.bent) out.push({ a, b, l, len });
  }
  return out;
}
function inside(p, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].z > p.z) !== (r[j].z > p.z) && p.x < ((r[j].x - r[i].x) * (p.z - r[i].z)) / (r[j].z - r[i].z) + r[i].x) c = !c; return c; }
// The part of a ring on one side of a line: side(p) >= 0
function clip(ring, side) {
  const out = []; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], u = side(a), v = side(b); if (u >= 0) out.push(a); if ((u > 0 && v < 0) || (u < 0 && v > 0)) { const t = u / (u - v); out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }); } }
  return wallRing(out);
}
/**
 * Cuts a ring along a way through it: { over, beside: [rings] }, or null where a straight cut would go through more of the house than
 * the way does (a wing across a yard). half: m from the middle of the way to its walls; off: how far to the side the ring was found
 */
export function cutThrough(ring, { a, b }, half, off = 0) {
  const l = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l, d = (p) => (p.x - a.x) * nx + (p.z - a.z) * nz;
  const twice = (o) => { let n = 0; for (let i = 0; i < ring.length; i++) if ((d(ring[i]) - o > 0) !== (d(ring[(i + 1) % ring.length]) - o > 0)) n++; return n; }; if (twice(off) !== 2 || twice(half) > 2 || twice(-half) > 2) return null;
  let lo = -half, hi = half; const L = clip(ring, (p) => d(p) - hi), R = clip(ring, (p) => lo - d(p)), beside = []; if (L.length > 2 && area(L) >= ARCH.least) beside.push(L); else hi = Infinity; if (R.length > 2 && area(R) >= ARCH.least) beside.push(R); else lo = -Infinity;
  let over = ring; if (hi < Infinity) over = clip(over, (p) => hi - d(p)); if (lo > -Infinity) over = clip(over, (p) => d(p) - lo); return over.length > 2 && area(over) > 2 ? { over, beside } : null;
}
/** Lamps in its ceiling, down the middle, from one end to the other */
export const lampsIn = ({ a, b, l }) => { const n = Math.max(1, Math.round(l / 7)); return Array.from({ length: n }, (_, i) => ({ x: a.x + ((b.x - a.x) * (i + 0.5)) / n, z: a.z + ((b.z - a.z) * (i + 0.5)) / n, tx: (b.x - a.x) / l, tz: (b.z - a.z) / l })); };
/** What they light, as nightlight.js wants its lamps */
export const lampsOfArches = (buildings = []) => buildings.filter((b) => b.lamps).flatMap((b) => b.lamps.map((q) => ({ x: q.x, z: q.z, h: 2.7, ax: 0, az: 0 })));
// A line o m to its side (straight ones, as those through a house are), and a piece of it back where it was
const aside = (pts, o) => { const a = pts[0], b = pts[pts.length - 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, x = (-(b.z - a.z) / l) * o, z = ((b.x - a.x) / l) * o; return pts.map((p) => ({ x: p.x + x, z: p.z + z })); };
const unshift = (q, o) => { const [a, b] = aside([q.a, q.b], -o); return { a, b }; };
/**
 * All of them in a list of buildings, which is changed: ways: [{ pts, half, path }]. ground(x, z): the land. Returns how many it cut.
 * (part: one more piece of a building that is in the list already, for what there is one of to a building;
 * a building's height is over its own lowest corner: the pieces are given what puts their roofs level)
 */
export function cutArchways(buildings, ways, ground = () => 0) {
  let n = 0; const low = (r) => Math.min(...r.map((p) => ground(p.x, p.z)));
  for (const w of ways) for (let i = buildings.length - 1; i >= 0; i--) {
    const b = buildings[i]; if (b.far) continue; const ring = wallRing(b.pts), high = w.path ? ARCH.path : ARCH.high; if (b.h0 >= high - 0.6 || b.h < high + ARCH.over) continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const p of ring) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); } if (!w.pts.some((p, k) => k && Math.min(p.x, w.pts[k - 1].x) < x1 && Math.max(p.x, w.pts[k - 1].x) > x0 && Math.min(p.z, w.pts[k - 1].z) < z1 && Math.max(p.z, w.pts[k - 1].z) > z0)) continue;
    // (a way right on the line between two houses, or along a wall, under what sticks out: looked for a step to the side)
    let go = wayThrough(ring, w.pts), off = 0; if (!go.length) for (const o of [ARCH.aside, -ARCH.aside]) { const S = aside(w.pts, o), f = wayThrough(ring, S); if (f.length === 1) { go = f.map((q) => ({ ...q, ...unshift(q, o) })); off = o; break; } }
    if (go.length !== 1) continue; const cut = cutThrough(ring, go[0], w.half, off); if (!cut) continue;
    const roof = low(ring) + b.h, floor = Math.max(ground(go[0].a.x, go[0].a.z), ground(go[0].b.x, go[0].b.z)) + high, y = low(cut.over); if (roof - floor < ARCH.over) continue;
    const over = { ...b, pts: cut.over, h: roof - y, h0: floor - y, arch: true, lamps: lampsIn(go[0]) };
    buildings.splice(i, 1, ...cut.beside.map((r, k) => ({ ...b, pts: r, h: roof - low(r), ...(k && { part: k }) })), over); n++;
  }
  return n;
}
/**
 * A building that begins over the street rests on others, or has a street under it: then it stays up there. What has neither (the map has
 * the storeys it stands on as something else) is given the ground back. roads: lines [{ pts }]
 */
export function restRaised(buildings, roads = []) {
  const stand = buildings.filter((b) => !b.h0 && !b.far).map((b) => ({ b, x0: Math.min(...b.pts.map((p) => p.x)), x1: Math.max(...b.pts.map((p) => p.x)), z0: Math.min(...b.pts.map((p) => p.z)), z1: Math.max(...b.pts.map((p) => p.z)) }));
  for (const b of buildings) {
    if (!b.h0 || b.arch || b.on || b.far) continue; const ring = wallRing(b.pts), n = ring.length, low = b.h0 - 3; const on = []; let all = 0;
    for (let i = 0; i < n; i++) { const p = ring[i], q = ring[(i + 1) % n], l = Math.hypot(q.x - p.x, q.z - p.z), nx = -(q.z - p.z) / l, nz = (q.x - p.x) / l, m = Math.max(1, Math.round(l / 3)); for (let k = 0; k < m; k++) { const t = (k + 0.5) / m, x = p.x + (q.x - p.x) * t, z = p.z + (q.z - p.z) * t; all++; if ([-0.6, 0.9].some((o) => stand.some((s) => { const X = x + nx * o, Z = z + nz * o; return s.b.h >= low && X > s.x0 && X < s.x1 && Z > s.z0 && Z < s.z1 && inside({ x: X, z: Z }, s.b.pts); }))) on.push({ x, z }); } }
    // (a bridge between two of them rests on its ends)
    b.held = on.length / all; const far = (l, u, v) => l.reduce((m, p) => Math.max(m, p.x * u + p.z * v), -Infinity) + l.reduce((m, p) => Math.max(m, -p.x * u - p.z * v), -Infinity), wide = Math.max(far(ring, 1, 0), far(ring, 0, 1)), ends = on.length > 1 && Math.max(far(on, 1, 0), far(on, 0, 1)) > wide * 0.7; if (ends) b.held = 1;
    const over = b.h0 < 9 && roads.some((r) => wayThrough(ring, r.pts).length > 0); if (b.held < 0.25 && !over) delete b.h0;
  }
}
/** The undersides of what begins over the street, for the camera and the top of your head */
export function raisedCeiling(buildings, ground = () => 0, under = null) {
  const L = buildings.filter((b) => b.h0 > 0 && !b.far).map((b) => ({ pts: b.pts, y: Math.min(...b.pts.map((p) => ground(p.x, p.z))) + b.h0, x0: Math.min(...b.pts.map((p) => p.x)), x1: Math.max(...b.pts.map((p) => p.x)), z0: Math.min(...b.pts.map((p) => p.z)), z1: Math.max(...b.pts.map((p) => p.z)) })); if (!L.length) return under;
  return (x, z, eye) => { let y = under ? under(x, z, eye) : Infinity; for (const o of L) if (o.y < y && x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1 && !(eye > o.y) && inside({ x, z }, o.pts)) y = o.y; return y; };
}
