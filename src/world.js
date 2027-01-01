// Kickline world: spots built from analytic terrain features.
// Pure module (no three.js) so physics and tests can share it.

import { isRamp } from './rampshape.js';

const SQ = (x) => x * x;

// ---------- feature builders ----------
export const box = (x0, x1, z0, z1, h, opts = {}) => ({ type: 'box', x0, x1, z0, z1, h, grind: opts.grind || '', mat: opts.mat || 'concrete' });
// Linear slope; axis 'x' or 'z'; h0 at the low-coordinate edge, h1 at the high edge.
export const wedge = (x0, x1, z0, z1, axis, h0, h1) => ({ type: 'wedge', x0, x1, z0, z1, axis, h0, h1 });
export const bowl = (cx, cz, r0, R, D) => ({ type: 'bowl', cx, cz, r0, R, D, w: Math.sqrt(SQ(R) - SQ(R - D)) });
// U-channel running along z, centred on cx; depth eases to 0 over `ease` metres at both ends.
export const ditch = (cx, z0, z1, r0, R, D, ease = 10) => ({ type: 'ditch', cx, z0, z1, r0, R, D, ease, w: Math.sqrt(SQ(R) - SQ(R - D)) });

// Quarter pipe whose curve starts at `start` and rises in direction dir ('+x','-x','+z','-z').
// Spans [a0,a1] across. Adds a deck box behind the lip and a coping rail.
export function quarter(start, dir, a0, a1, R, H, deck = 2) {
  const L = Math.sqrt(SQ(R) - SQ(R - H));
  const s = dir[0] === '+' ? 1 : -1;
  const ax = dir[1];
  const lip = start + s * L;
  const q = { type: 'quarter', start, dir, ax, s, a0, a1, R, H, L };
  const d0 = Math.min(lip, lip + s * deck), d1 = Math.max(lip, lip + s * deck);
  const deckBox = ax === 'x' ? box(d0, d1, a0, a1, H) : box(a0, a1, d0, d1, H);
  const rail = ax === 'x'
    ? { kind: 'coping', pts: [[lip, H, a0 + 0.3], [lip, H, a1 - 0.3]] }
    : { kind: 'coping', pts: [[a0 + 0.3, H, lip], [a1 - 0.3, H, lip]] };
  return { features: [q, deckBox], rails: [rail] };
}

// Any height feature built in its own frame around (0, 0), then turned by `ang` and moved to (cx, cz):
// real ramps, quarters and banks sit at the angle they are mapped at, not snapped to the park's axes.
export function turned(inner, cx, cz, ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const [x0, x1, z0, z1] = featureBox(inner);
  const xs = [], zs = [];
  for (const [u, v] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) { xs.push(cx + u * c - v * s); zs.push(cz + u * s + v * c); }
  return { type: 'turned', inner, cx, cz, c, s, bx0: Math.min(...xs), bx1: Math.max(...xs), bz0: Math.min(...zs), bz1: Math.max(...zs) };
}
// A point [u, y, v] in a turned feature's own frame, in world coordinates.
export const turnPt = (f, [u, y, v]) => [f.cx + u * f.c - v * f.s, y, f.cz + u * f.s + v * f.c];

// ---------- pools ----------
// A pool is a shape (circles and rounded boxes blended together) with a transition all the way
// round. Depth can change from a shallow end to a deep end, and the deep end can go past
// vertical by a little (real "vert" under the coping). Shapes: round, kidney, clover, keyhole, square with a deathbox.
const smin = (a, b, k) => { const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k)); return b + (a - b) * h - k * h * (1 - h); };
function partSdf(p, x, z) {
  if (p.t === 'c') return Math.hypot(x - p.x, z - p.z) - p.r;
  if (p.t === 'p') return p.pts.length > 16 ? nearSdf(p, x, z) : polySdf(p.pts, x, z);
  const qx = Math.abs(x - p.x) - (p.hx - p.rad), qz = Math.abs(z - p.z) - (p.hz - p.rad);
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - p.rad;
}
// Signed distance to a polygon outline (negative inside): real mapped pool outlines.
export function polySdf(pts, x, z) {
  let d = Infinity, ins = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[j], b = pts[i], abx = b.x - a.x, abz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / (abx * abx + abz * abz || 1)));
    d = Math.min(d, Math.hypot(x - a.x - abx * t, z - a.z - abz * t));
    if ((b.z > z) !== (a.z > z) && x < ((a.x - b.x) * (z - b.z)) / (a.z - b.z) + b.x) ins = !ins;
  }
  return ins ? -d : d;
}
// The same number, sooner, for an outline of many points: for each square meter of it only the legs that can be nearest
// there are looked at, and which side a whole square is on is settled once. (Asked thousands of times a frame: six legs do for a hundred.)
const LOOK = 1, HALF = LOOK * Math.SQRT1_2;
const toLeg = (a, b, x, z) => { const ex = b.x - a.x, ez = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez || 1))); return Math.hypot(x - a.x - ex * t, z - a.z - ez * t); };
// (loop: the last point joins the first; i is the leg from point i to the next)
function legsNear(pts, loop, cells, x, z) {
  const i = Math.floor(x / LOOK), j = Math.floor(z / LOOK), k = i * 65536 + j, c = cells.get(k); if (c) return c;
  const n = pts.length, m = loop ? n : n - 1, cx = (i + 0.5) * LOOK, cz = (j + 0.5) * LOOK, d = new Float64Array(m); let least = Infinity; for (let q = 0; q < m; q++) { d[q] = toLeg(pts[q], pts[(q + 1) % n], cx, cz); if (d[q] < least) least = d[q]; }
  const legs = []; for (let q = 0; q < m; q++) if (d[q] <= least + 2 * HALF + 1e-6) legs.push(q);
  const out = { legs, side: loop && least > HALF + 1e-6 ? Math.sign(polySdf(pts, cx, cz)) : 0 }; cells.set(k, out); return out;
}
function nearSdf(p, x, z) {
  const P = p.pts, n = P.length, c = legsNear(P, true, (p.cells ||= new Map()), x, z); let d = Infinity; for (const q of c.legs) d = Math.min(d, toLeg(P[q], P[(q + 1) % n], x, z)); if (c.side) return c.side * d;
  let ins = false; for (let i = 0, j = n - 1; i < n; j = i++) { const a = P[j], b = P[i]; if ((b.z > z) !== (a.z > z) && x < ((a.x - b.x) * (z - b.z)) / (a.z - b.z) + b.x) ins = !ins; } return ins ? -d : d;
}
// A polygon part for pool(): the pool's coping follows this outline exactly.
export function polyPart(pts) {
  let a = 0, cx = 0, cz = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const cr = pts[j].x * pts[i].z - pts[i].x * pts[j].z;
    a += cr; cx += (pts[j].x + pts[i].x) * cr; cz += (pts[j].z + pts[i].z) * cr;
  }
  const area = Math.abs(a / 2);
  const c = a ? { x: cx / (3 * a), z: cz / (3 * a) } : { x: pts[0].x, z: pts[0].z };
  return { t: 'p', pts, x: c.x, z: c.z, area };
}
export function poolSdf(f, x, z) {
  let d = Infinity;
  for (const p of f.parts) d = d === Infinity ? partSdf(p, x, z) : smin(d, partSdf(p, x, z), f.k);
  return d;
}
// depth and transition radius at a point: shallow → deep along the pool's axis
function poolDepth(f, x, z) {
  if (f.nodes) { let W = 0, D = 0, R = 0; for (const n of f.nodes) { const w = 1 / (0.4 + SQ(x - n.x) + SQ(z - n.z)) ** 1.5; W += w; D += w * n.D; R += w * n.R; } return { D: D / W, R: R / W }; }      // (a traced one: as deep as the places near it, traced.js)
  const t = Math.max(0, Math.min(1, ((x - f.ax0) * f.adx + (z - f.az0) * f.adz) / f.alen2));
  return { D: f.D0 + (f.D1 - f.D0) * t, R: f.R0 + (f.R1 - f.R0) * t };
}
export function poolHeight(f, x, z) {
  if (x < f.bx0 || x > f.bx1 || z < f.bz0 || z > f.bz1) return null;
  const e = -poolSdf(f, x, z);             // distance in from the coping
  if (e < 0) return null;
  const { D, R } = poolDepth(f, x, z);
  if (D <= R + 1e-9) {
    const w = Math.sqrt(R * R - (R - D) ** 2);
    if (e >= w) return -D;
    return -D + R - Math.sqrt(Math.max(0, R * R - (w - e) ** 2));
  }
  const vert = D - R, ve = Math.min(0.12, vert);          // a sliver of steep wall under the coping (thinner where it is lower: all 12 cm from the first millimeter of it on was a step in the wall)
  if (e < ve) return -vert * (e / ve);
  const u = e - ve;
  if (u >= R) return -D;
  return -D + (R - Math.sqrt(Math.max(0, R * R - (R - u) ** 2)));
}
/**
 * pool(parts, opts): parts are {t:'c',x,z,r} or {t:'b',x,z,hx,hz,rad}.
 * opts: { k: blend, shallow: [x,z], deep: [x,z], D0, D1, R0, R1, name }
 */
export function pool(parts, o = {}) {
  const f = { type: 'pool', parts, k: o.k ?? 1.6, D0: o.D0 ?? 1.6, D1: o.D1 ?? 2.6, R0: o.R0 ?? 2.2, R1: o.R1 ?? 2.4, shape: o.shape || 'pool', ...(o.nodes && { nodes: o.nodes }) };
  const [sx, sz] = o.shallow || [parts[0].x, parts[0].z], [dx, dz] = o.deep || [parts[parts.length - 1].x, parts[parts.length - 1].z];
  f.ax0 = sx; f.az0 = sz; f.adx = dx - sx; f.adz = dz - sz; f.alen2 = f.adx ** 2 + f.adz ** 2 || 1;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of parts) {
    if (p.t === 'p') {
      for (const q of p.pts) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); }
      continue;
    }
    const rx = p.t === 'c' ? p.r : p.hx, rz = p.t === 'c' ? p.r : p.hz;
    x0 = Math.min(x0, p.x - rx); x1 = Math.max(x1, p.x + rx); z0 = Math.min(z0, p.z - rz); z1 = Math.max(z1, p.z + rz);
  }
  const pad = f.k + 0.2;
  Object.assign(f, { bx0: x0 - pad, bx1: x1 + pad, bz0: z0 - pad, bz1: z1 + pad });
  // centre for tracing the coping: the area-weighted middle of the parts
  let cx = 0, cz = 0, wsum = 0;
  for (const p of parts) { const a = p.t === 'p' ? p.area || 1 : p.t === 'c' ? p.r * p.r * Math.PI : p.hx * p.hz * 4; cx += p.x * a; cz += p.z * a; wsum += a; }
  f.cx = cx / wsum; f.cz = cz / wsum;
  return f;
}
// Named pool shapes around (x, z) roughly `size` metres in radius. rot: 0..3 quarter turns.
export const POOL_SHAPES = ['round', 'kidney', 'clover', 'keyhole', 'deathbox'];
export function poolShape(kind, x, z, size = 6, rot = 0) {
  const R = (dx, dz) => { let a = dx, b = dz; for (let i = 0; i < rot; i++) [a, b] = [-b, a]; return [x + a, z + b]; };
  const C = (dx, dz, r) => { const [px, pz] = R(dx, dz); return { t: 'c', x: px, z: pz, r }; };
  const B = (dx, dz, hx, hz, rad) => { const [px, pz] = R(dx, dz); const sw = rot % 2 === 1; return { t: 'b', x: px, z: pz, hx: sw ? hz : hx, hz: sw ? hx : hz, rad }; };
  const s = size;
  switch (kind) {
    case 'kidney': {
      const parts = [C(-s * 0.42, 0, s * 0.62), C(s * 0.56, -s * 0.18, s * 0.46)];
      return pool(parts, { k: s * 0.38, shallow: R(s * 0.6, -s * 0.2), deep: R(-s * 0.5, 0), D0: 1.5, D1: 2.7, R0: 2.1, R1: 2.4, shape: 'kidney' });
    }
    case 'clover': {
      const parts = [0, 1, 2].map((i) => { const a = (i / 3) * Math.PI * 2 + 0.5; return C(Math.cos(a) * s * 0.48, Math.sin(a) * s * 0.48, s * 0.5); });
      return pool(parts, { k: s * 0.2, shallow: R(s * 0.4, 0), deep: R(-s * 0.4, 0), D0: 1.7, D1: 2.5, R0: 2.2, R1: 2.4, shape: 'clover' });
    }
    case 'keyhole': {
      const parts = [C(-s * 0.3, 0, s * 0.6), B(s * 0.55, 0, s * 0.55, s * 0.32, s * 0.25)];
      return pool(parts, { k: s * 0.25, shallow: R(s * 0.9, 0), deep: R(-s * 0.4, 0), D0: 1.3, D1: 2.8, R0: 2.0, R1: 2.4, shape: 'keyhole' });
    }
    case 'deathbox': {
      // a square pool whose deep end drops into a square pocket: the deathbox
      const parts = [B(0, 0, s * 0.9, s * 0.62, 1.4), B(-s * 0.72, 0, s * 0.34, s * 0.34, 0.5)];
      return pool(parts, { k: 0.9, shallow: R(s * 0.8, 0), deep: R(-s * 0.85, 0), D0: 1.5, D1: 3.0, R0: 2.0, R1: 2.5, shape: 'deathbox' });
    }
    default:
      return pool([C(0, 0, s)], { k: 1, shallow: [x + s * 0.5, z], deep: [x - s * 0.5, z], D0: 1.8, D1: 2.4, R0: 2.4, R1: 2.4, shape: 'round' });
  }
}

// Coping: walk round the rim (ray march from the centre, outermost crossing) into one loop rail.
export function poolCoping(f, n = 128) {
  const pts = [];
  const maxR = Math.hypot(f.bx1 - f.bx0, f.bz1 - f.bz0);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, ux = Math.cos(a), uz = Math.sin(a);
    // outermost point still inside, then refine
    let lo = 0, hi = maxR;
    for (let r = maxR; r > 0; r -= 0.25) if (poolSdf(f, f.cx + ux * r, f.cz + uz * r) < 0) { lo = r; hi = r + 0.25; break; }
    for (let k = 0; k < 20; k++) { const m = (lo + hi) / 2; if (poolSdf(f, f.cx + ux * m, f.cz + uz * m) < 0) lo = m; else hi = m; }
    pts.push([f.cx + ux * lo, 0, f.cz + uz * lo]);
  }
  return { kind: 'coping', pts, loop: true };
}

// ---------- height evaluation ----------
const CELL = 8;

/**
 * A quarter pipe (R) or a bank (run) along a curve. pts: its lip, [{ x, z }], H high; going along it the deck, `deck` wide, is on
 * the left and the slope on the right.
 */
export function rim(pts, { H, R = 0, run = 0, deck = 1, loop = false }) {
  const n = pts.length, L = R ? Math.sqrt(SQ(R) - SQ(R - Math.min(H, R))) : run, leg = (i) => { const a = pts[(i + n) % n], b = pts[(i + 1) % n], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(b.z - a.z) / l, -(b.x - a.x) / l]; };
  // (which way the deck is at each point, a little longer at a corner so that it is as wide there)
  const out = pts.map((_, i) => { const a = leg(loop || i ? i - 1 : 0), b = leg(loop || i < n - 1 ? i : n - 2), x = a[0] + b[0], z = a[1] + b[1], q = 2 / (x * x + z * z || 1); return [x * q, z * q]; });
  const far = Math.max(L, deck) * 1.5, xs = pts.map((p) => p.x), zs = pts.map((p) => p.z), f = { type: 'rim', pts, out, H, R, L, deck, loop, bx0: Math.min(...xs) - far, bx1: Math.max(...xs) + far, bz0: Math.min(...zs) - far, bz1: Math.max(...zs) + far };
  f.near = (x0, z0, T) => { const c = (p) => Math.hypot(Math.max(0, x0 - p.x, p.x - x0 - T), Math.max(0, z0 - p.z, p.z - z0 - T)) < far + 2; for (let i = 0; i < (loop ? n : n - 1); i++) { const a = pts[i], b = pts[(i + 1) % n], m = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2); for (let k = 0; k <= m; k++) if (c({ x: a.x + ((b.x - a.x) * k) / m, z: a.z + ((b.z - a.z) * k) / m })) return true; } return false; };
  return f;
}
/** How far (x, z) is from the lip: over 0 on the deck, under it down the slope. null past either end of it. */
export function rimSide(f, x, z) {
  const P = f.pts, n = P.length, m = f.loop ? n : n - 1; let best = Infinity, side = 0, off = false;
  for (const i of legsNear(P, !!f.loop, (f.cells ||= new Map()), x, z).legs) {
    const a = P[i], b = P[(i + 1) % n], ex = b.x - a.x, ez = b.z - a.z, dx = x - a.x, dz = z - a.z, t = (dx * ex + dz * ez) / (ex * ex + ez * ez || 1), u = t < 0 ? 0 : t > 1 ? 1 : t, qx = dx - ex * u, qz = dz - ez * u, d = qx * qx + qz * qz;
    if (d >= best) continue; best = d; off = !f.loop && ((i === 0 && t < -1e-6) || (i === m - 1 && t > 1 + 1e-6));
    const o = t <= 0 ? f.out[i] : t >= 1 ? f.out[(i + 1) % n] : [ez, -ex]; side = qx * o[0] + qz * o[1] < 0 ? -1 : 1;
  }
  return off ? null : side * Math.sqrt(best);
}
// how high it is so far up from the foot of the slope
export const rimRise = (f, d) => (f.R ? f.R - Math.sqrt(Math.max(0, SQ(f.R) - SQ(d))) : (f.H * d) / f.L);

// Conservative [x0, x1, z0, z1] around everything a feature can affect.
export function featureBox(f) {
  switch (f.type) {
    case 'box': case 'wedge': return [f.x0, f.x1, f.z0, f.z1];
    case 'quarter': {
      const lo = Math.min(f.start, f.start + f.s * f.L), hi = Math.max(f.start, f.start + f.s * f.L);
      return f.ax === 'x' ? [lo, hi, f.a0, f.a1] : [f.a0, f.a1, lo, hi];
    }
    case 'bowl': { const r = f.r0 + f.w + 0.01; return [f.cx - r, f.cx + r, f.cz - r, f.cz + r]; }
    case 'ditch': { const r = f.r0 + f.w + 0.01; return [f.cx - r, f.cx + r, f.z0, f.z1]; }
    default: return [f.bx0, f.bx1, f.bz0, f.bz1];
  }
}
function inRect(f, x, z) { return x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1; }

export function featureHeight(f, x, z) {
  switch (f.type) {
    case 'box': return inRect(f, x, z) ? f.h : null;
    case 'wedge': {
      if (!inRect(f, x, z)) return null;
      const t = f.axis === 'x' ? (x - f.x0) / (f.x1 - f.x0) : (z - f.z0) / (f.z1 - f.z0);
      let h = f.h0 + (f.h1 - f.h0) * t; if (f.drop) { const [a, b] = f.drop, q = f.top - f.lip; if (a) h = Math.min(h, f.lip + q * (x - f.x0) / a); if (b) h = Math.min(h, f.lip + q * (f.x1 - x) / b); } if (!f.flare) return h;      // (drop: at a corner the whole ramp comes down to its lip)
      // a curb ramp's flared sides: from the sidewalk's height at each end down to its lip (streets.js)
      const [a, b] = f.flare, q = f.top - f.lip;
      return Math.max(h, a ? f.top - q * (x - f.x0) / a : 0, b ? f.top - q * (f.x1 - x) / b : 0);
    }
    case 'quarter': {
      const along = f.ax === 'x' ? x : z, across = f.ax === 'x' ? z : x;
      if (across < f.a0 || across > f.a1) return null;
      const d = (along - f.start) * f.s;
      if (d < 0 || d > f.L) return null;
      return f.R - Math.sqrt(Math.max(0, SQ(f.R) - SQ(d)));
    }
    case 'bowl': {
      const r = Math.hypot(x - f.cx, z - f.cz);
      return profile(r, f.r0, f.R, f.D, f.w);
    }
    case 'pool': return poolHeight(f, x, z);
    case 'rim': {
      if (x < f.bx0 || x > f.bx1 || z < f.bz0 || z > f.bz1) return null;
      const d = rimSide(f, x, z); if (d === null || d > f.deck || d < -f.L) return null; return d >= 0 ? f.H : rimRise(f, d + f.L);
    }
    case 'turned': {
      if (x < f.bx0 || x > f.bx1 || z < f.bz0 || z > f.bz1) return null;
      const dx = x - f.cx, dz = z - f.cz;
      const h = featureHeight(f.inner, dx * f.c + dz * f.s, -dx * f.s + dz * f.c); return h === null || !f.lift ? h : h + f.lift;      // (lift: it stands on a sidewalk)
    }
    case 'poly': {
      if (x < f.bx0 || x > f.bx1 || z < f.bz0 || z > f.bz1) return null;
      if (!pointInPolyXZ(x, z, f.pts)) return null; return f.y === undefined ? f.h : Math.max(0, f.y - f.land(x, z));      // (y: its top is level, whatever the land does under it)
    }
    case 'surface': {
      if (x < f.bx0 || x > f.bx1 || z < f.bz0 || z > f.bz1) return null;
      if (f.pts && !pointInPolyXZ(x, z, f.pts)) return null;
      return f.grid.sample(x, z) - f.level;
    }
    case 'wash': return washHeight(f, x, z);
    case 'ditch': {
      if (z < f.z0 || z > f.z1) return null;
      const k = Math.min(1, (z - f.z0) / f.ease, (f.z1 - z) / f.ease);
      const v = profile(Math.abs(x - f.cx), f.r0, f.R, f.D, f.w);
      return v === null ? null : v * k;
    }
  }
  return null;
}

/**
 * A concrete river: a flat floor `half` wide either side of a line that winds, a round foot of radius R and straight banks
 * at `lean` (radians) up to the street. line: [{ x, z, D }], D metres deep there; it may step down along the way.
 */
export function wash(line, { half, R = 5, lean = 0.6 }) {
  const n = line.length - 1, foot = R * Math.sin(lean), rise = R * (1 - Math.cos(lean)), tan = Math.tan(lean), deep = Math.max(...line.map((p) => p.D)), wide = half + foot + (deep - rise) / tan;
  const xs = line.map((p) => p.x), zs = line.map((p) => p.z), S = 16, grid = new Map(), key = (i, j) => i * 65536 + j;
  for (let i = 0; i < n; i++) { const a = line[i], b = line[i + 1]; for (let u = Math.floor((Math.min(a.x, b.x) - wide) / S); u <= Math.floor((Math.max(a.x, b.x) + wide) / S); u++) for (let v = Math.floor((Math.min(a.z, b.z) - wide) / S); v <= Math.floor((Math.max(a.z, b.z) + wide) / S); v++) { const k = key(u, v); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); } }
  // the nearest point of the line: how far off, and how deep it is there
  const at = (x, z) => {
    let best = Infinity, D = 0; for (const i of grid.get(key(Math.floor(x / S), Math.floor(z / S))) || []) { const a = line[i], b = line[i + 1], ex = b.x - a.x, ez = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez || 1))), q = (x - a.x - ex * t) ** 2 + (z - a.z - ez * t) ** 2; if (q < best) { best = q; D = a.D + (b.D - a.D) * t; } }
    return { d: Math.sqrt(best), D };
  };
  return { type: 'wash', line, half, R, lean, foot, rise, tan, wide, at, bx0: Math.min(...xs) - wide, bx1: Math.max(...xs) + wide, bz0: Math.min(...zs) - wide, bz1: Math.max(...zs) + wide, near: (x0, z0, T) => at(x0 + T / 2, z0 + T / 2).d < wide + T * 0.75 };
}
/** m from the middle of it to the top of the bank, where it is D deep */
export const washWide = (f, D) => f.half + f.foot + (D - f.rise) / f.tan;
export function washHeight(f, x, z) {
  if (x < f.bx0 || x > f.bx1 || z < f.bz0 || z > f.bz1) return null;
  const { d, D } = f.at(x, z), u = d - f.half; if (u <= 0) return -D;
  const h = u < f.foot ? f.R - Math.sqrt(f.R * f.R - u * u) : f.rise + (u - f.foot) * f.tan; return h < D ? h - D : null;
}

function pointInPolyXZ(x, z, p) {
  let ins = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i], b = p[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) ins = !ins;
  }
  return ins;
}

// A polygon prism (buildings) and a measured surface (LiDAR) inside an optional polygon.
export function polyFeature(pts, h, kind = 'building') {
  const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z);
  return { type: 'poly', pts, h, kind, bx0: Math.min(...xs), bx1: Math.max(...xs), bz0: Math.min(...zs), bz1: Math.max(...zs) };
}
export function surfaceFeature(grid, level, pts) {
  const b = pts ? { bx0: Math.min(...pts.map((p) => p.x)), bx1: Math.max(...pts.map((p) => p.x)), bz0: Math.min(...pts.map((p) => p.z)), bz1: Math.max(...pts.map((p) => p.z)) }
    : { bx0: grid.x0, bx1: grid.x0 + grid.w, bz0: grid.z0, bz1: grid.z0 + grid.d };
  return { type: 'surface', grid, level, pts, ...b };
}

// Concave transition profile: flat bottom at -D, curving up to 0 at r0 + w.
function profile(r, r0, R, D, w) {
  if (r >= r0 + w) return null;
  if (r <= r0) return -D;
  const d = r - r0;
  return -D + R - Math.sqrt(Math.max(0, SQ(R) - SQ(d)));
}

export class World {
  // opts.base(x,z): ground height outside features (terrain); opts.size: half-extent of the playable square.
  constructor(spots, opts = {}) {
    this.spots = spots;
    this.base = opts.base || null;
    this.size = opts.size || 250;
    this.round = !!opts.round;          // real places: a circle you can roam, with a soft edge
    this.features = [];
    this.rails = [];
    for (const s of spots) {
      for (const f of s.features) this.features.push(f);
      for (const r of s.rails) this.rails.push(r);
    }
    for (const f of opts.extra || []) this.features.push(f);
    for (const r of opts.rails || []) this.rails.push(r);
    for (const f of this.features) if (f.type === 'box' && f.grind) this.rails.push(...ledgeRails(f));
    this.rails.forEach((r, i) => { r.id = i; });
    this.surf = this.features.filter((f) => f.type === 'surface');
    this.neg = this.features.filter((f) => f.type === 'bowl' || f.type === 'ditch' || f.type === 'pool' || f.type === 'wash');
    this.pos = this.features.filter((f) => f.type !== 'surface' && f.type !== 'bowl' && f.type !== 'ditch' && f.type !== 'pool' && f.type !== 'wash');
    // Spatial grid so a height lookup only tests features near the point (cities have thousands).
    this.cell = CELL;
    this.grid = new Map();
    const EMPTY = { surf: [], neg: [], pos: [] };
    this.empty = EMPTY;
    this.put = (f, list) => {
      const b = featureBox(f);
      const i0 = Math.floor(b[0] / CELL), i1 = Math.floor(b[1] / CELL), j0 = Math.floor(b[2] / CELL), j1 = Math.floor(b[3] / CELL);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        if (f.near && !f.near(i * CELL, j * CELL, CELL)) continue;       // (a long thing that winds: only where it is)
        const k = i * 65536 + j;
        let c = this.grid.get(k);
        if (!c) { c = { surf: [], neg: [], pos: [] }; this.grid.set(k, c); }
        c[list].push(f);
      }
    };
    for (const f of this.surf) this.put(f, 'surf');
    for (const f of this.neg) this.put(f, 'neg');
    for (const f of this.pos) this.put(f, 'pos');
  }
  // something solid that comes later (a parked van); hidden again by giving it no height
  add(f) { this.features.push(f); this.pos.push(f); this.put(f, 'pos'); }
  // take away features that `add` or `extra` put in (before anything is drawn from them)
  drop(list) { const gone = new Set(list); if (!gone.size) return; this.features = this.features.filter((f) => !gone.has(f)); this.pos = this.pos.filter((f) => !gone.has(f)); for (const c of this.grid.values()) if (c.pos.some((f) => gone.has(f))) c.pos = c.pos.filter((f) => !gone.has(f)); }

  // (a rail taken away leaves its number free: the others keep theirs, lines being skated know them by it)
  addRails(list) { for (const r of list) { const free = this.freeRails && this.freeRails.pop(); r.id = free ?? this.rails.length; this.rails[r.id] = r; } this.railGrid = null; }
  dropRails(list) { for (const r of list) { if (this.rails[r.id] !== r) continue; this.rails[r.id] = { id: r.id, kind: 'ledge', hidden: true, gone: true, pts: [[1e6, -1e4, 1e6], [1e6 + 1, -1e4, 1e6]] }; (this.freeRails = this.freeRails || []).push(r.id); } this.railGrid = null; }

  cellAt(x, z) { return this.grid.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL)) || this.empty; }

  // Do something as somebody at height y: whether they are on a bridge or under it is settled by that.
  as(y, fn) { const was = this.eye; this.eye = y; try { return fn(); } finally { this.eye = was; } }

  // Terrain height at (x,z). skipBoxes: ignore boxes and buildings (used to mesh the ground). eye: how high whoever
  // asks is, which matters where a bridge (tops, bridges.js) goes over: on it, or under it?
  height(x, z, skipBoxes = false, eye = this.eye) {
    const b = this.base ? this.base(x, z) : 0;
    const c = this.cellAt(x, z);
    if (this.tops && !skipBoxes) {
      let y = this.tops(x, z, eye);
      if (y !== null) { for (const f of c.pos) if (f.kind === 'building' && b + f.h > y) { const v = featureHeight(f, x, z); if (v !== null) y = b + v; } return Math.max(b, y); }
    }
    let h = 0;
    for (const f of c.surf) { const v = featureHeight(f, x, z); if (v !== null) { h = v; break; } }
    for (const f of c.neg) { const v = featureHeight(f, x, z); if (v !== null && v < h) h = v; }
    for (const f of c.pos) {
      if (skipBoxes && (f.type === 'box' || f.type === 'poly' || f.street)) continue;     // drawn by their own meshes
      const v = featureHeight(f, x, z); if (v !== null && v > h) h = v;
    }
    return b + h;
  }

  // The ground under everything with a mesh of its own: what is dug into it and the odd shapes on it, no boxes and no ramps.
  under(x, z) {
    const b = this.base ? this.base(x, z) : 0, c = this.cellAt(x, z); let h = 0;
    for (const f of c.surf) { const v = featureHeight(f, x, z); if (v !== null) { h = v; break; } }
    for (const f of c.neg) { const v = featureHeight(f, x, z); if (v !== null && v < h) h = v; }
    for (const f of c.pos) { if (f.type === 'box' || f.type === 'poly' || f.street || isRamp(f)) continue; const v = featureHeight(f, x, z); if (v !== null && v > h) h = v; }
    return b + h;
  }

  // Is there nothing at all on or in the ground here but what has a mesh of its own? (a quick no for whole squares)
  levelIn(x0, z0, x1, z1) {
    return !this.base && this.bareIn(x0, z0, x1, z1);
  }
  // the same where the land has hills: nothing but the land itself
  bareIn(x0, z0, x1, z1) {
    for (let x = Math.floor(x0 / CELL); x <= Math.floor(x1 / CELL); x++) for (let z = Math.floor(z0 / CELL); z <= Math.floor(z1 / CELL); z++) { const c = this.grid.get(x * 65536 + z); if (c && (c.surf.length || c.neg.length || c.pos.some((f) => !(f.type === 'box' || f.type === 'poly' || f.street)))) return false; }
    return true;
  }

  // Ground as measured (terrain + LiDAR), without anything we built on it.
  natural(x, z) {
    const b = this.base ? this.base(x, z) : 0;
    for (const f of this.cellAt(x, z).surf) { const v = featureHeight(f, x, z); if (v !== null) return b + v; }
    return b;
  }

  // Rails whose bounding box comes within r of (x,z).
  railsNear(x, z, r = 4) {
    if (!this.railGrid) {
      this.railGrid = new Map();
      for (const rail of this.rails) {
        const xs = rail.pts.map((p) => p[0]), zs = rail.pts.map((p) => p[2]);
        const i0 = Math.floor((Math.min(...xs) - 4) / CELL), i1 = Math.floor((Math.max(...xs) + 4) / CELL);
        const j0 = Math.floor((Math.min(...zs) - 4) / CELL), j1 = Math.floor((Math.max(...zs) + 4) / CELL);
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
          const k = i * 65536 + j;
          if (!this.railGrid.has(k)) this.railGrid.set(k, []);
          this.railGrid.get(k).push(rail);
        }
      }
    }
    if (r > 4) return this.rails;
    return this.railGrid.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL)) || [];
  }

  normal(x, z) {
    const e = 0.03;
    const hx = this.height(x + e, z) - this.height(x - e, z);
    const hz = this.height(x, z + e) - this.height(x, z - e);
    const nx = -hx, ny = 2 * e, nz = -hz;
    const l = Math.hypot(nx, ny, nz);
    return { x: nx / l, y: ny / l, z: nz / l };
  }

  spot(id) { return this.spots.find((s) => s.id === id); }

  // Which spot a point belongs to (or null when out in the streets).
  spotAt(x, z) {
    for (const s of this.spots) { const b = s.bounds; if (x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3]) return s; }
    return null;
  }
}

// Long top edges of a grindable box become ledge rails.
export function ledgeRails(f) {
  const out = [], i = 0.08;
  const alongX = f.x1 - f.x0 >= f.z1 - f.z0;
  if (f.grind === 'all' || alongX) {
    out.push({ kind: 'ledge', pts: [[f.x0 + i, f.h, f.z0], [f.x1 - i, f.h, f.z0]] });
    out.push({ kind: 'ledge', pts: [[f.x0 + i, f.h, f.z1], [f.x1 - i, f.h, f.z1]] });
  }
  if (f.grind === 'all' || !alongX) {
    out.push({ kind: 'ledge', pts: [[f.x0, f.h, f.z0 + i], [f.x0, f.h, f.z1 - i]] });
    out.push({ kind: 'ledge', pts: [[f.x1, f.h, f.z0 + i], [f.x1, f.h, f.z1 - i]] });
  }
  return out;
}

// Circular coping for a bowl, split wherever another bowl cuts into it.
function copingRing(b, others, n = 48) {
  const rim = b.r0 + b.w, runs = [];
  let cur = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = b.cx + Math.cos(a) * rim, z = b.cz + Math.sin(a) * rim;
    const cut = others.some((o) => { const v = featureHeight(o, x, z); return v !== null && v < -0.05; });
    if (cut) { if (cur.length > 1) runs.push(cur); cur = []; } else cur.push([x, 0, z]);
  }
  if (cur.length > 1) runs.push(cur);
  // join the wrap-around run with the first one
  if (runs.length > 1 && !others.length) return [{ kind: 'coping', pts: runs.flat(), loop: true }];
  if (runs.length > 1) {
    const first = runs[0], last = runs[runs.length - 1];
    if (first[0][0] === b.cx + rim && last[last.length - 1][0] === b.cx + rim) { runs.shift(); runs[runs.length - 1] = last.concat(first.slice(1)); }
  }
  return runs.map((pts) => ({ kind: 'coping', pts, loop: !others.length }));
}

// ---------- the spots ----------
function plaza() {
  const f = [], r = [];
  f.push(box(-18, 2, 6, 7, 0.45, { grind: 'long' }));            // long ledge
  f.push(box(-12, -4, -9, -6, 0.25, { grind: 'long' }));         // manual pad
  f.push(wedge(2, 8, -16, -8, 'x', 0, 1.5));                     // kicker up to the platform
  f.push(box(8, 20, -16, -8, 1.5, { grind: 'long' }));            // platform
  [[20, 20.6, 1.2], [20.6, 21.2, 0.9], [21.2, 21.8, 0.6], [21.8, 22.4, 0.3]]
    .forEach(([a, b, h]) => f.push(box(a, b, -14, -10, h, { mat: 'step' })));
  r.push({ kind: 'rail', pts: [[16, 2.35, -14.5], [20, 2.35, -14.5], [22.6, 0.75, -14.5]] }); // handrail
  r.push({ kind: 'rail', pts: [[6, 0.6, 9.5], [18, 0.6, 9.5]] });                            // flat bar
  f.push(wedge(-5, -1, 14, 20, 'x', 0, 0.7));                    // funbox
  f.push(box(-1, 3, 14, 20, 0.7, { grind: 'long' }));
  f.push(wedge(3, 7, 14, 20, 'x', 0.7, 0));
  f.push(box(-30, -26, 14, 18, 0.5, { grind: 'all' }));           // planter
  f.push(box(-30, -26, -18, -14, 0.5, { grind: 'all' }));
  const q = quarter(28, '+x', -12, 12, 3.2, 2.4);
  f.push(...q.features); r.push(...q.rails);
  return {
    id: 'harbor-plaza', name: 'Harbor Plaza', kind: 'Street plaza', blurb: 'Ledges, a flat bar, a 5-stair with a handrail and a quarter pipe to finish.',
    center: [0, 0], bounds: [-36, 36, -24, 24], start: { x: -30, z: 0, yaw: Math.PI / 2, speed: 2 },
    gates: [[-20, 3], [-6, -2], [5, -12], [24, -12], [29.5, 2, 3.6]], par: 22, target: 9000,
    features: f, rails: r,
  };
}

function moonBowl() {
  // the backyard: a kidney, a clover and a deathbox pool side by side
  const k = poolShape('kidney', -112, 30, 7), c = poolShape('clover', -112, 6, 6, 1), d = poolShape('deathbox', -112, 54, 7);
  return {
    id: 'moon-bowl', name: 'Moon Pools', kind: 'Pools', blurb: 'A kidney, a clover and a deathbox. Pump the walls on the way down, carve, air over the coping.',
    center: [-112, 30], bounds: [-128, -94, -6, 66], start: { x: -101, z: 30, yaw: -Math.PI / 2, speed: 3 },
    gates: [], par: 0, target: 7000,
    features: [k, c, d], rails: [poolCoping(k), poolCoping(c), poolCoping(d)],
  };
}

function megaRamp() {
  const z0 = -46, z1 = -34, f = [], r = [];
  f.push(box(60, 66, z0, z1, 16, { mat: 'deck' }));
  f.push(wedge(66, 96, z0, z1, 'x', 16, 0));        // roll-in
  f.push(wedge(106, 112, z0, z1, 'x', 0, 3.5));     // kicker
  f.push(wedge(126, 146, z0, z1, 'x', 5, 0));       // landing
  const q = quarter(156, '+x', z0, z1, 7, 6.5, 3);
  f.push(...q.features); r.push(...q.rails);
  return {
    id: 'mega-ramp', name: 'Skyline Mega', kind: 'Mega ramp', blurb: 'A 16 m roll-in, a 14 m gap and a 6.5 m quarter. Commit.',
    center: [113, -40], bounds: [56, 170, -54, -26], start: { x: 63, z: -40, yaw: Math.PI / 2, speed: 2 },
    gates: [[80, -40], [101, -40], [119, -40, 8], [138, -40], [159, -40, 4]], par: 9, target: 12000,
    features: f, rails: r,
  };
}

function miniRamp() {
  const z0 = 82, z1 = 98;
  const qa = quarter(56, '-x', z0, z1, 3, 2.2, 3), qb = quarter(64, '+x', z0, z1, 3, 2.2, 3);
  return {
    id: 'mini-ramp', name: 'Backyard Mini', kind: 'Mini ramp', blurb: 'A 2.2 m halfpipe. Pump, stall and grind the coping back and forth.',
    center: [60, 90], bounds: [48, 72, 78, 102], start: { x: 51.8, z: 90, yaw: Math.PI / 2, speed: 2 },
    gates: [], par: 0, target: 6000,
    features: [...qa.features, ...qb.features], rails: [...qa.rails, ...qb.rails],
  };
}

function hillBomb() {
  const f = [], r = [];
  f.push(box(-68, -52, -208, -200, 14, { mat: 'deck' }));
  f.push(wedge(-68, -52, -200, -80, 'z', 14, 0));
  const hAt = (z) => (14 * (-80 - z)) / 120;
  r.push({ kind: 'rail', pts: [[-60, hAt(-172) + 0.55, -172], [-60, hAt(-142) + 0.55, -142]] });
  r.push({ kind: 'rail', pts: [[-55, hAt(-128) + 0.5, -128], [-55, hAt(-104) + 0.5, -104]] });
  f.push(wedge(-63, -57, -72, -66, 'z', 0, 1.8));
  f.push(box(-63, -57, -66, -65, 1.8));
  return {
    id: 'skyway-bomb', name: 'Skyway Bomb', kind: 'Hill bomb', blurb: 'An unfinished overpass: 120 m of downhill, two rails and a launch at the bottom.',
    center: [-60, -135], bounds: [-72, -48, -212, -56], start: { x: -60, z: -204, yaw: 0, speed: 1 },
    gates: [[-60, -185], [-60, -157, 12], [-56, -118], [-60, -95], [-60, -68, 3.5]], par: 11, target: 8000,
    features: f, rails: r,
  };
}

function spillway() {
  return {
    id: 'spillway', name: 'Spillway', kind: 'Drainage ditch', blurb: 'An 80 m concrete channel. Pump wall to wall and keep the speed.',
    center: [150, 70], bounds: [140, 160, 28, 112], start: { x: 150, z: 31, yaw: 0, speed: 6 },
    gates: [[146, 50], [154, 65], [146, 80], [150, 98]], par: 14, target: 7000,
    features: [ditch(150, 30, 110, 3, 4, 3)], rails: [],
  };
}

function vertYard() {
  // a 3.4 m vert ramp (true vertical at the lip) and two pools behind it: round and keyhole
  const z0 = 138, z1 = 152, R = 3.4, H = 3.4;
  const qa = quarter(-8, '-x', z0, z1, R, H, 3), qb = quarter(-2, '+x', z0, z1, R, H, 3);
  const p1 = poolShape('round', -16, 178, 6), p2 = poolShape('keyhole', 10, 178, 6.5, 1);
  return {
    id: 'vert-yard', name: 'Vert Yard', kind: 'Vert', blurb: 'A 3.4 m vert ramp with real vertical, plus a round pool and a keyhole. Pump to the lip, then go up and over.',
    center: [-3, 162], bounds: [-28, 22, 132, 192], start: { x: -5, z: 145, yaw: Math.PI / 2, speed: 4 },
    gates: [], par: 0, target: 9000,
    features: [...qa.features, ...qb.features, p1, p2], rails: [...qa.rails, ...qb.rails, poolCoping(p1), poolCoping(p2)],
  };
}

// ---------- special maps (Dec 18 2026): bigger, stranger, all original ----------
// (all inside ±222 m: the last 25 m of the city is the soft edge that turns you back)
function titanMega() {
  // a 27 m tower, a 44 m roll-in, a 5 m kicker over a 16 m gap, a long landing and a 9 m quarter
  const x0 = 190, x1 = 206, f = [], r = [];
  f.push(box(x0, x1, -222, -214, 27, { mat: 'deck' }));
  f.push(wedge(x0, x1, -214, -170, 'z', 27, 0));                    // roll-in
  f.push(wedge(x0, x1, -158, -150, 'z', 0, 5));                     // kicker
  f.push(box(x0, x1, -150, -149, 5, { mat: 'deck' }));
  f.push(box(x0, x1, -133, -129, 4.5, { mat: 'deck' }));            // knuckle deck
  f.push(wedge(x0, x1, -129, -99, 'z', 4.5, 0));                    // landing
  const q = quarter(-84, '+z', x0, x1, 9.5, 9, 3);
  f.push(...q.features); r.push(...q.rails);
  // a rail down the side of the roll-in, for the brave
  const hAt = (z) => (27 * (-170 - z)) / 44;
  r.push({ kind: 'rail', pts: [[x0 + 1.2, hAt(-208) + 0.55, -208], [x0 + 1.2, hAt(-180) + 0.55, -180]] });
  return {
    id: 'titan-mega', name: 'Titan Mega', kind: 'Mega ramp', blurb: 'A 27 m tower, a 16 m gap and a 9 m quarter. The biggest air in Kickline.',
    center: [198, -150], bounds: [184, 212, -225, -68], start: { x: 198, z: -219, yaw: 0, speed: 2 },
    gates: [[198, -195], [198, -164], [198, -141, 9], [198, -115], [198, -78, 9]], par: 12, target: 16000,
    features: f, rails: r, special: true,
  };
}

function superpipe() {
  // two 5.6 m quarters facing each other over a 10 m flat: back and forth forever
  const z0 = 100, z1 = 180, R = 6.4, H = 5.6;
  const qa = quarter(188, '-x', z0, z1, R, H, 3), qb = quarter(198, '+x', z0, z1, R, H, 3);
  return {
    id: 'superpipe', name: 'Superpipe', kind: 'Halfpipe', blurb: 'An 80 m long, 5.6 m tall halfpipe. Pump, boost, spin and grab wall to wall.',
    center: [193, 140], bounds: [174, 212, 96, 184], start: { x: 193, z: 104, yaw: Math.PI / 2, speed: 9 },
    gates: [], par: 0, target: 14000,
    features: [...qa.features, ...qb.features], rails: [...qa.rails, ...qb.rails], special: true,
  };
}

function rooftops() {
  // three rooftops and two gaps, a rail and a ledge up top, then a roof bank down to a street quarter
  const x0 = -222, x1 = -202, f = [], r = [];
  f.push(box(x0, x1, -222, -182, 12));                               // roof A
  f.push(wedge(x0 + 4, x1 - 4, -188, -182, 'z', 12, 13.3));          // roof kicker
  f.push(box(x0, x1, -176, -144, 11));                               // roof B (a step down)
  f.push(box(x0 + 1, x0 + 2.5, -170, -152, 11.5, { grind: 'long' })); // ledge
  r.push({ kind: 'rail', pts: [[-206, 11.6, -171], [-206, 11.6, -151]] });
  f.push(wedge(x0 + 4, x1 - 4, -150, -144, 'z', 11, 12.2));          // roof kicker
  f.push(box(x0, x1, -139, -100, 9.5));                              // roof C
  f.push(box(x1 - 5, x1 - 1.5, -126, -122, 10.3, { grind: 'all' })); // AC unit, off to the side
  f.push(wedge(x0, x1, -100, -62, 'z', 9.5, 0));                     // roof bank to the street
  const q = quarter(-46, '+z', x0, x1, 4, 3.6, 3);
  f.push(...q.features); r.push(...q.rails);
  return {
    id: 'rooftops', name: 'Rooftop Run', kind: 'Rooftops', blurb: 'Gap the alleys roof to roof, 12 m up. Miss and you\'re in the alley.',
    center: [-212, -130], bounds: [-225, -198, -225, -36], start: { x: -212, z: -218, yaw: 0, speed: 3 },
    gates: [[-212, -196], [-212, -179, 14.5], [-206, -162, 12.8], [-212, -142, 13.5], [-212, -113], [-212, -76], [-212, -40, 4]], par: 16, target: 11000,
    features: f, rails: r, special: true,
  };
}

function kickerCanyon() {
  // a 110 m slope with four step-down kickers, each bigger than the last
  const x0 = 92, x1 = 110, f = [], r = [];
  f.push(box(x0, x1, 100, 108, 22, { mat: 'deck' }));
  f.push(wedge(x0, x1, 108, 218, 'z', 22, 0));
  const hAt = (z) => (22 * (218 - z)) / 110;
  for (const [z, k] of [[126, 1.1], [152, 1.6], [178, 2.2], [202, 2.9]]) f.push(wedge(x0 + 3, x1 - 3, z, z + 5, 'z', hAt(z), hAt(z + 5) + k));
  r.push({ kind: 'rail', pts: [[x0 + 1.5, hAt(112) + 0.5, 112], [x0 + 1.5, hAt(140) + 0.5, 140]] });
  return {
    id: 'kicker-canyon', name: 'Kicker Canyon', kind: 'Jump line', blurb: 'A long slope with four kickers that keep getting bigger. Flip every one.',
    center: [101, 160], bounds: [86, 116, 96, 222], start: { x: 101, z: 104, yaw: 0, speed: 2 },
    gates: [[101, 120], [101, 136, 8.5], [101, 162, 6.5], [101, 188, 4.5], [101, 212, 2.5]], par: 13, target: 10000,
    features: f, rails: r, special: true,
  };
}

export function buildSpots() { return [plaza(), moonBowl(), megaRamp(), miniRamp(), hillBomb(), spillway(), vertYard(), titanMega(), superpipe(), rooftops(), kickerCanyon()]; }
export function createWorld() { return new World(buildSpots()); }
