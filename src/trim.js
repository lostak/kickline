// What stands out from a building's walls: cornices and parapets, awnings, fire escapes, balconies, window air
// conditioners, rooftop gear, eaves and chimneys. Worked out as plain numbers from the wall plan (facade.js),
// so tests/facade.accuracy.test.js can check that everything hangs where a window or a roof edge really is.
import { MAT, ROW, FLAG, HEAD, SHOP_H, pick, opening } from './facade.js';

const newTrim = () => ({ pos: [], nor: [], col: [], idx: [] });
export { newTrim };

function quad(T, p, n, c) {
  const o = T.pos.length / 3;
  for (const q of p) { T.pos.push(q[0], q[1], q[2]); T.nor.push(n[0], n[1], n[2]); T.col.push(c[0], c[1], c[2]); }
  T.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
}
const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

// The ring pushed out by d metres (negative: in), corners mitred, sharp ones held back
export function offsetRing(ring, d) {
  const n = ring.length;
  return ring.map((p, i) => {
    const a = ring[(i + n - 1) % n], c = ring[(i + 1) % n];
    const l1 = Math.hypot(p.x - a.x, p.z - a.z) || 1, l2 = Math.hypot(c.x - p.x, c.z - p.z) || 1;
    const n1 = [-(p.z - a.z) / l1, (p.x - a.x) / l1], n2 = [-(c.z - p.z) / l2, (c.x - p.x) / l2];
    const k = Math.max(0.5, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return { x: p.x + ((n1[0] + n2[0]) / k) * d, z: p.z + ((n1[1] + n2[1]) / k) * d };
  });
}
// Runs a moulding round the ring. profile: [out, y] from the bottom of its face to the top and over
export function sweep(T, ring, profile, col) {
  const n = ring.length, R = profile.map(([d]) => offsetRing(ring, d));
  for (let k = 1; k < profile.length; k++) {
    const [d0, y0] = profile[k - 1], [d1, y1] = profile[k], A = R[k - 1], B = R[k], dd = d1 - d0, dy = y1 - y0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ex = ring[j].x - ring[i].x, ez = ring[j].z - ring[i].z, l = Math.hypot(ex, ez) || 1, ox = -ez / l, oz = ex / l;
      quad(T, [[A[i].x, y0, A[i].z], [A[j].x, y0, A[j].z], [B[j].x, y1, B[j].z], [B[i].x, y1, B[i].z]], unit([ox * dy, -dd, oz * dy]), col);
    }
  }
}

// how far the walls run on above a flat roof
export const parapetOf = (b, look) => (look.pitched ? 0 : b.h >= 45 ? 1.4 : b.h < 4 ? 0.25 : 0.65 + 0.5 * pick(b.id, 3));

// The top of the building: a cornice under old roof lines, a plain metal coping on new ones; the parapet's inside down to the roof
export function crownEdge(T, plan, look, b, roof, para, simple = false) {
  if (para <= 0 || plan.ring.length > 40) return;
  const top = roof + para, c = look.col, t = pick(b.id, 4), th = 0.28;
  const old = !simple && b.h > 5 && b.h < 45 && (look.mat === MAT.brick || look.mat === MAT.stone || (look.mat === MAT.stucco && t < 0.5) || look.mat === MAT.boards);
  const pale = t < 0.45 ? [0.60, 0.56, 0.47] : t < 0.7 ? [c.r * 0.55, c.g * 0.5, c.b * 0.48] : t < 0.85 ? [0.06, 0.10, 0.085] : [0.30, 0.30, 0.30];
  if (old) {
    const o = 0.28 + 0.22 * pick(b.id, 5), y = top - Math.min(1.25, para + HEAD * 0.8);
    sweep(T, plan.ring, [[0.0, y], [0.07, y], [0.09, top - 0.42], [o * 0.6, top - 0.34], [o, top - 0.2], [o, top - 0.03], [o - 0.03, top], [-th, top]], pale);
  } else sweep(T, plan.ring, [[0.0, top - 0.16], [0.05, top - 0.16], [0.05, top], [-th, top]], simple ? [0.42, 0.43, 0.44] : [0.36, 0.37, 0.38]);
  sweep(T, plan.ring, [[-th, top], [-th, roof]], [c.r * 0.6, c.g * 0.6, c.b * 0.6]);
}
// a ledge between the shops and the floors above
export function shopLedge(T, plan) {
  for (const u of plan.units) {
    if (u.at !== 0) continue;
    const { e } = u, y = u.y + SHOP_H, P = [[0.02, y - 0.28], [0.16, y - 0.2], [0.18, y - 0.03], [0.02, y + 0.03]];
    for (let k = 1; k < P.length; k++) {
      const [d0, y0] = P[k - 1], [d1, y1] = P[k], at = (p, d, yy) => [p.x + e.nx * d, yy, p.z + e.nz * d];
      quad(T, [at(e.a, d0, y0), at(e.c, d0, y0), at(e.c, d1, y1), at(e.a, d1, y1)], unit([e.nx * (y1 - y0), -(d1 - d0), e.nz * (y1 - y0)]), [0.50, 0.47, 0.40]);
    }
  }
}

const CLOTH = [[0.36, 0.03, 0.03], [0.02, 0.13, 0.08], [0.03, 0.07, 0.2], [0.55, 0.36, 0.06], [0.05, 0.05, 0.055], [0.40, 0.14, 0.04]], CREAM = [0.72, 0.68, 0.56];
// Awnings over some of the shop windows, plain or striped, with a hanging edge. Returns how many.
export function awnings(T, plan, b) {
  let count = 0;
  for (const u of plan.units) {
    const { e, bay, bays } = u; if (u.at !== 0 || bays * bay > e.l + 0.05) continue;      // (straight fronts only)
    for (let i = 0; i < bays; i++) {
      const q = pick(b.id * 31 + i, 6); if (q > 0.42) continue;
      const cloth = CLOTH[Math.floor(pick(b.id * 31 + i, 7) * CLOTH.length)], striped = pick(b.id * 31 + i, 8) < 0.45;
      const half = bay * 0.45, mid = (i + 0.5) * bay, y1 = u.y + 3.0, y0 = u.y + 2.42, out = 1.15, n = striped ? Math.max(4, 2 * Math.round(half / 0.32) + 1) : 1;
      const at = (s, d, y) => [e.a.x + e.tx * s + e.nx * d, y, e.a.z + e.tz * s + e.nz * d], slope = unit([e.nx * (y1 - y0), out, e.nz * (y1 - y0)]);
      for (let k = 0; k < n; k++) {
        const s0 = mid - half + (2 * half * k) / n, s1 = mid - half + (2 * half * (k + 1)) / n, c = k % 2 ? CREAM : cloth;
        quad(T, [at(s0, out, y0), at(s1, out, y0), at(s1, 0.05, y1), at(s0, 0.05, y1)], slope, c);
        quad(T, [at(s0, out, y0 - 0.2), at(s1, out, y0 - 0.2), at(s1, out, y0), at(s0, out, y0)], [e.nx, 0, e.nz], c.map((v) => v * 0.9));
      }
      for (const [s, k] of [[mid - half, -1], [mid + half, 1]]) quad(T, [at(s, 0.05, y0 - 0.2), at(s, out, y0 - 0.2), at(s, out, y0), at(s, 0.05, y1)], [e.tx * k, 0, e.tz * k], cloth.map((v) => v * 0.8));
      count++;
    }
  }
  return count;
}

// A pitched roof's overhang: the boards round its edge
export function eaves(T, plan, look, roof) {
  if (plan.ring.length > 24) return;
  sweep(T, plan.ring, [[0.0, roof - 0.16], [0.24, roof - 0.12], [0.24, roof + 0.02], [0.0, roof + 0.05]], [0.66, 0.64, 0.58]);
}

// Things that hang on windows. Every spot is a real opening of the plan: middle of a bay, on a floor.
// Returns { ac, escapes, balconies }: each { x, y, z, yaw } (yaw turns +z to face out of the wall), y as given below.
export function hangings(plan, look, b, { ground = 0, climate = 'mixed' } = {}) {
  const out = { ac: [], escapes: [], balconies: [] }, homes = look.kind === 'apartments' || look.kind === 'shop' || look.kind === 'yes' || look.kind === 'house';
  if (!homes || look.style === 'tower' || look.style === 'industrial' || !plan.floors) return out;
  const y0 = ground + plan.base, F = plan.floor, seenEsc = new Set();
  const esc = climate !== 'dry' && look.mat === MAT.brick && plan.floors >= 3 && plan.floors <= 8 && pick(b.id, 9) < 0.7;
  const balc = !esc && look.style === 'mid' && (look.row === ROW.french || look.row === ROW.ribbon) && pick(b.id, 10) < (climate === 'dry' ? 0.75 : 0.5);
  for (const q of plan.quads) {
    if (q.flags & FLAG.blank || q.row !== look.row || (q.v0 > 0.01 && !plan.base) || (plan.base && q.flags & FLAG.ground)) continue;
    const { a, c } = q, l = Math.hypot(c.x - a.x, c.z - a.z), tx = (c.x - a.x) / l, tz = (c.z - a.z) / l, yaw = Math.atan2(q.nx, q.nz), o = opening(q.row, q.bay, F);
    const spots = []; for (let k = Math.ceil(q.u0 - 0.5 - 1e-6); k + 0.5 <= q.u1 + 1e-6; k++) { const s = (k + 0.5 - q.u0) * q.bay; if (s > o.hw && s < l - o.hw) spots.push([k, s]); }
    const at = (s, f, y) => ({ x: a.x + tx * s, y: y0 + f * F + y, z: a.z + tz * s, yaw });
    const low = plan.base ? Math.max(0, Math.round(q.v0)) : 1;                                                    // nothing over the pavement at street level
    let stair = -1;
    if (esc && spots.length >= 2 && l >= 7 && !seenEsc.size) { stair = Math.floor(spots.length / 2); seenEsc.add(q); for (let f = low; f < plan.floors; f++) out.escapes.push(at(spots[stair][1], f, F / 2 - o.hh - 0.12)); }
    if (balc && spots.length >= 2) spots.forEach(([k, s], i) => { if ((i + (b.id % 2)) % 2 === 0) for (let f = low; f < plan.floors; f++) out.balconies.push(at(s, f, F / 2 - o.hh - 0.1)); });
    if (!balc && (look.row === ROW.pair || look.row === ROW.tall || look.row === ROW['house-sash'])) spots.forEach(([k, s], i) => {
      for (let f = low; f < plan.floors; f++) if (Math.abs(i - stair) > 1 && pick(b.id * 13 + k * 101 + f, 11) < 0.09) out.ac.push(at(s, f, F / 2 - o.hh + 0.21));
    });
  }
  return out;
}

// Boxes [cx, cy, cz, sx, sy, sz, colour, faces] as one coloured shape. faces: 'post' two crossed strips for a thin
// upright bar, 'top' just its upper side (a tread), 'front' just the side facing out; hundreds of these are drawn.
function boxes(list) {
  const T = newTrim(), ALL = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], SOME = { post: [[1, 0, 0], [0, 0, 1]], top: [[0, 1, 0]], front: [[0, 0, 1]] };
  for (const [cx, cy, cz, sx, sy, sz, c, faces] of list) for (const n of SOME[faces] || ALL) {
    const u = n[0] ? [0, 0, -n[0]] : n[1] ? [1, 0, 0] : [n[2], 0, 0], v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], k = faces === 'post' ? 0 : 1;
    const p = (a, b) => [cx + ((n[0] * k + u[0] * a + v[0] * b) * sx) / 2, cy + ((n[1] * k + u[1] * a + v[1] * b) * sy) / 2, cz + ((n[2] * k + u[2] * a + v[2] * b) * sz) / 2];
    quad(T, [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)], n, c);
  }
  return T;
}
// one storey of a fire escape, 3.4 m wide, its landing at y = 0, standing out along +z; the stair climbs one floor
export function escapeShape(floor = 3.3) {
  const iron = [0.035, 0.035, 0.04], L = [], W = 3.4, D = 1.05;
  L.push([0, 0, D / 2 + 0.05, W, 0.05, D, iron], [0, 0.95, D + 0.03, W, 0.04, 0.04, iron], [0, 0.5, D + 0.03, W, 0.03, 0.03, iron, 'front']);
  for (const s of [-1, 1]) L.push([s * W / 2, 0.95, D / 2, 0.04, 0.04, D, iron], [s * W / 2, -0.28, D * 0.4, 0.05, 0.5, 0.05, iron, 'post']);
  for (let i = 0; i <= 8; i++) L.push([-W / 2 + (W * i) / 8, 0.48, D + 0.03, 0.03, 0.95, 0.03, iron, 'post']);
  for (let i = 1; i < 11; i++) L.push([-W / 2 + 0.35 + (i / 11) * (W - 0.9), (i / 11) * floor, D * 0.62, 0.3, 0.035, 0.6, iron, 'top']);     // treads
  return boxes(L);
}
export function balconyShape() {
  const slab = [0.52, 0.5, 0.46], rail = [0.06, 0.06, 0.065], L = [[0, 0, 0.55, 2.3, 0.14, 1.1, slab], [0, 1.02, 1.05, 2.3, 0.05, 0.05, rail]];
  for (const s of [-1, 1]) L.push([s * 1.125, 1.02, 0.52, 0.05, 0.05, 1.05, rail]);
  for (let i = 0; i <= 12; i++) L.push([-1.125 + (2.25 * i) / 12, 0.54, 1.05, 0.026, 0.95, 0.026, rail, 'post']);
  for (const s of [-1, 1]) for (let i = 1; i < 5; i++) L.push([s * 1.125, 0.54, (i / 5) * 1.05, 0.026, 0.95, 0.026, rail, 'post']);
  return boxes(L);
}
export function acShape() {
  const L = [[0, 0, 0.16, 0.62, 0.42, 0.5, [0.62, 0.61, 0.57]]];
  for (let i = 0; i < 4; i++) L.push([0, -0.13 + i * 0.085, 0.415, 0.52, 0.03, 0.015, [0.12, 0.12, 0.12], 'front']);
  return boxes(L);
}

// Rooftop gear on a flat roof of any outline: a stair head on the big ones, boxed units and pipes. inside(x, z, pad): on the roof.
export function roofGear(b, plan, roof) {
  const out = []; if (b.h < 4 || plan.ring.length > 40) return out;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of plan.ring) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  const big = plan.edges.reduce((a, e) => (e.l > a.l ? e : a)), yaw = Math.atan2(big.nx, big.nz), area = Math.abs(plan.ring.reduce((s, p, i) => { const q = plan.ring[(i + 1) % plan.ring.length]; return s + p.x * q.z - q.x * p.z; }, 0)) / 2;
  const want = Math.min(6, Math.floor(area / 70)) + 1;
  for (let k = 0, n = 0; k < 18 && n < want; k++) {
    const u = pick(b.id * 7 + k, 12), v = pick(b.id * 7 + k, 13), x = x0 + u * (x1 - x0), z = z0 + v * (z1 - z0);
    const stair = n === 0 && area > 120 && b.h > 8, w = stair ? 2.6 : 0.9 + 1.4 * pick(b.id * 7 + k, 14), d = stair ? 3.4 : 0.8 + 1.0 * pick(b.id * 7 + k, 15), h = stair ? 2.5 : 0.7 + 0.8 * pick(b.id * 7 + k, 16);
    const r = Math.hypot(w, d) / 2 + 0.6;
    if (!clearOf(plan, x, z, r) || out.some((o) => Math.hypot(o.x - x, o.z - z) < r + Math.hypot(o.w, o.d) / 2)) continue;
    out.push({ x, y: roof, z, w, h, d, yaw, kind: stair ? 'stair' : 'unit' }); n++;
  }
  return out;
}
// (x, z) is inside the ring and at least r metres from its walls
export function clearOf(plan, x, z, r) {
  let inside = false;
  for (const e of plan.edges) {
    const { a, c } = e;
    if ((a.z > z) !== (c.z > z) && x < ((c.x - a.x) * (z - a.z)) / (c.z - a.z) + a.x) inside = !inside;
    const t = Math.max(0, Math.min(e.l, (x - a.x) * e.tx + (z - a.z) * e.tz));
    if (Math.hypot(a.x + e.tx * t - x, a.z + e.tz * t - z) < r) return false;
  }
  return inside;
}

// A pitched roof over the ring: a ridge along the long side with gable ends and an overhang on four-cornered
// houses, slopes up to a smaller flat top on other outlines that have the room, null where neither fits.
// { tris: [[p, p, p]], gables: [{ a, c, y0, apex }], ridge } (p: { x, y, z }).
export function pitchedRoof(ring, top, over = 0.32) {
  const n = ring.length, V = (p, y) => ({ x: p.x, y, z: p.z }), len = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  if (n === 4) {
    const [a, b, c, d] = len(ring[0], ring[1]) + len(ring[2], ring[3]) >= len(ring[1], ring[2]) + len(ring[3], ring[0]) ? ring : [ring[1], ring[2], ring[3], ring[0]];
    const short = (len(b, c) + len(d, a)) / 2, rh = Math.min(3.4, Math.max(1.2, short * 0.36)), drop = (rh / (short / 2)) * over;      // the slope carries on past the wall
    const mid = (p, q) => ({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }), gA = V(mid(d, a), top + rh), gB = V(mid(b, c), top + rh);
    const [A, B, C, D] = offsetRing([a, b, c, d], over).map((p) => V(p, top - drop)), rA = V(mid(D, A), top + rh + 0.04), rB = V(mid(B, C), top + rh + 0.04);
    return { tris: [[A, B, rB], [A, rB, rA], [C, D, rA], [C, rA, rB]], gables: [{ a: b, c, y0: top, apex: gB }, { a: d, c: a, y0: top, apex: gA }], ridge: top + rh };
  }
  let near = Infinity; for (let i = 0; i < n; i++) near = Math.min(near, len(ring[i], ring[(i + 1) % n]));
  if (n < 3 || n > 16) return null;
  for (const d of [2.4, 1.5]) {
    const I = offsetRing(ring, -d);
    const ok = ring.every((p, i) => { const j = (i + 1) % n, q = ring[j]; return (I[j].x - I[i].x) * (q.x - p.x) + (I[j].z - I[i].z) * (q.z - p.z) > 0.08 * len(p, q) ** 2; }) && ring.every((_, i) => ring.every((p, k) => { const q = ring[(k + 1) % n], l = len(p, q) || 1, t = Math.max(0, Math.min(1, ((I[i].x - p.x) * (q.x - p.x) + (I[i].z - p.z) * (q.z - p.z)) / (l * l))); return Math.hypot(p.x + (q.x - p.x) * t - I[i].x, p.z + (q.z - p.z) * t - I[i].z) > d * 0.93; }));
    if (!ok) continue;
    const O = offsetRing(ring, over), rh = d * 0.62, tris = [];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = V(O[i], top - over * 0.62), b = V(O[j], top - over * 0.62), c = V(I[j], top + rh), e = V(I[i], top + rh); tris.push([a, b, c], [a, c, e]); }
    return { tris, gables: [], cap: I, capY: top + rh, ridge: top + rh };
  }
  return null;
}
