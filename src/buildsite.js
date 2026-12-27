// A building the map says is still being built (building=construction): bare floors on columns with orange netting along their edges, walls
// of blocks begun here and there, a painted board fence with a gate round the foot of it, and the crane over the tall ones. It used to be
// drawn as a finished house. As solid as the finished one would be: the fence stands where its walls will. Plain numbers for
// tests/buildsite.accuracy.test.js; place.js finds them, render.js puts them up.
import { pick, wallRing } from './facade.js';
import { quad, sweep, offsetRing } from './trim.js';
import { clear } from './tanks.js';
import { CRANE, deck, coreInto } from './crane.js';

export const SITE = { least: 40, storey: 3.5, most: 14, fence: 2.4, panel: 2.44, gate: 5, column: 6, half: 0.22, slab: 0.28, net: 1.1, walled: 0.34, crane: 10, core: 3.4, grid: 7.5, inside: 72 };   // m2, at least; m a floor; floors drawn, at most; the fence, one of its boards, the gate; from column to column, half as thick; a floor's edge; the netting; share of the lower bays with a wall; m high for a crane; m free round the core; from column to column inside, and how many of them at most
const RAW = [0.31, 0.3, 0.285], EDGE = [0.4, 0.39, 0.37], UNDER = [0.36, 0.35, 0.33], INNER = [0.2, 0.195, 0.185], TOP = [0.36, 0.35, 0.33], ORANGE = [0.72, 0.2, 0.03], BLOCK = [[0.36, 0.35, 0.33], [0.4, 0.2, 0.13]], STEEL = [0.3, 0.3, 0.3], FENCES = [[0.03, 0.12, 0.27], [0.03, 0.17, 0.1], [0.5, 0.5, 0.47], [0.42, 0.29, 0.16]];

export const isSite = (t) => t.building === 'construction' || (!!t.construction && t.building === 'yes');
/** How its floors lie: { floors, storey }. The top one is as high as what you can stand on */
export const floorsOf = (h) => { const floors = Math.max(1, Math.min(SITE.most, Math.round(h / SITE.storey))); return { floors, storey: h / floors }; };
/** Where the core, and the crane beside it, stand in it: { b, x, z, yaw, paint, phase, crane }, or null where there is no room for one */
export function seatOf(b) {
  const ring = wallRing(b.pts); let long = 0, yaw = 0, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], l = Math.hypot(q.x - p.x, q.z - p.z); if (l > long) { long = l; yaw = Math.atan2(q.x - p.x, q.z - p.z); } x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); });
  for (const room of [CRANE.room, SITE.core]) for (let k = 0; k < 16; k++) {
    const f = k ? [pick(b.id * 7 + k, 92), pick(b.id * 7 + k, 93)] : [0.5, 0.5], x = x0 + f[0] * (x1 - x0), z = z0 + f[1] * (z1 - z0);
    if (clear(ring, x, z, room)) return { b, x, z, yaw, paint: Math.floor(pick(b.id, 94) * 3), phase: pick(b.id, 95), crane: room === CRANE.room && b.h >= SITE.crane };
  }
  return null;
}

/** Into the trim T. y0: what its height is measured from; ground(x, z): how high the ground is. Returns { slabs: [y], under: [y], ring, seat, top, hides (up to here nothing behind it is seen) } */
export function drawSite(T, b, { y0 = 0, ground = () => y0 } = {}) {
  const wall = wallRing(b.pts), ring = offsetRing(wall, -0.25), n = ring.length, { floors, storey } = floorsOf(b.h), S = SITE, slabs = [], under = [], block = BLOCK[pick(b.id, 141) < 0.6 ? 0 : 1], id = b.id;
  for (let f = 0; f < floors; f++) {
    const y = y0 + f * storey, top = y + storey; slabs.push(top); under.push(top - S.slab);
    for (let i = 0; i < n; i++) {
      const a = ring[i], c = ring[(i + 1) % n], l = Math.hypot(c.x - a.x, c.z - a.z); if (l < 0.05) continue; const k = Math.max(1, Math.round(l / S.column)), tx = (c.x - a.x) / l, tz = (c.z - a.z) / l, nx = -tz, nz = tx, low = f ? y : Math.min(y, ground(a.x, a.z)) - 0.2, h = S.half;
      for (let j = 0; j < k; j++) {
        // a column at the start of each bay, set in from the edge: its front and its two sides
        const at = j ? (l * j) / k : h + 0.05, x = a.x + tx * at - nx * (h + 0.05), z = a.z + tz * at - nz * (h + 0.05), P = (s, d, yy) => [x + tx * s + nx * d, yy, z + tz * s + nz * d], hi = top - S.slab;
        quad(T, [P(-h, h, low), P(h, h, low), P(h, h, hi), P(-h, h, hi)], [nx, 0, nz], RAW); quad(T, [P(h, h, low), P(h, -h, low), P(h, -h, hi), P(h, h, hi)], [tx, 0, tz], RAW); quad(T, [P(-h, -h, low), P(-h, h, low), P(-h, h, hi), P(-h, -h, hi)], [-tx, 0, -tz], RAW);
        // the wall between it and the next, where they have begun: fewer the higher up, and none on the top floor
        if (f && (f === floors - 1 || pick(id + i * 131 + j * 17 + f * 7919, 142) > S.walled * (1.6 - (1.4 * f) / floors))) continue;
        if (!f) continue; const s0 = at + h, s1 = (j + 1 < k ? (l * (j + 1)) / k : l - h - 0.05) - h; if (s1 - s0 < 0.8) continue;
        const part = pick(id + i * 131 + j * 17 + f * 7919, 143), up = part < 0.4 ? y + 0.4 * storey : hi, Q = (s, yy, d = 0) => [a.x + tx * s - nx * (0.12 + d), yy, a.z + tz * s - nz * (0.12 + d)];
        quad(T, [Q(s0, y), Q(s1, y), Q(s1, up), Q(s0, up)], [nx, 0, nz], block); if (up < hi) quad(T, [Q(s0, up), Q(s1, up), Q(s1, up, 0.2), Q(s0, up, 0.2)], [0, 1, 0], block); quad(T, [Q(s1, y, 0.2), Q(s0, y, 0.2), Q(s0, up, 0.2), Q(s1, up, 0.2)], [-nx, 0, -nz], block);
      }
    }
    sweep(T, ring, [[0, top - S.slab], [0, top]], EDGE); if (f >= floors - 3) sweep(T, ring, [[0.05, top + 0.05], [0.05, top + S.net]], ORANGE);
  }
  // the fence: boards side by side, each a little lighter or darker, level along its top, with a gate in the longest side
  const paint = FENCES[Math.floor(pick(id, 144) * FENCES.length)]; let side = 0, best = 0; wall.forEach((p, i) => { const q = wall[(i + 1) % n], l = Math.hypot(q.x - p.x, q.z - p.z); if (l > best) { best = l; side = i; } });
  for (let i = 0; i < wall.length; i++) {
    const a = wall[i], c = wall[(i + 1) % wall.length], l = Math.hypot(c.x - a.x, c.z - a.z); if (l < 0.05) continue; const k = Math.max(1, Math.round(l / S.panel)), tx = (c.x - a.x) / l, tz = (c.z - a.z) / l, nx = -tz, nz = tx, mid = i === side && l > S.gate * 2 ? Math.floor(k / 2) : -9;
    for (let j = 0; j < k; j++) {
      const s0 = (l * j) / k, s1 = (l * (j + 1)) / k, P = (s, d = 0.02) => ({ x: a.x + tx * s + nx * d, z: a.z + tz * s + nz * d }), p = P(s0), q = P(s1), g0 = ground(p.x, p.z), g1 = ground(q.x, q.z), top = Math.max(g0, g1) + S.fence, gate = j === mid || j === mid - 1, tone = gate ? 1 : 0.88 + 0.24 * pick(id + i * 53 + j, 145), col = gate ? STEEL : paint.map((v) => v * tone);
      quad(T, [[p.x, g0 - 0.15, p.z], [q.x, g1 - 0.15, q.z], [q.x, top, q.z], [p.x, top, p.z]], [nx, 0, nz], col); const r = P(s1, -0.08), u = P(s0, -0.08); quad(T, [[p.x, top, p.z], [q.x, top, q.z], [r.x, top, r.z], [u.x, top, u.z]], [0, 1, 0], col.map((v) => v * 1.1)); quad(T, [[r.x, g1 - 0.15, r.z], [u.x, g0 - 0.15, u.z], [u.x, top, u.z], [r.x, top, r.z]], [-nx, 0, -nz], col.map((v) => v * 0.7));
      if (gate) for (const y of [0.5, 1.2, 1.9]) { const e = P(s0 + 0.08, 0.05), w = P(s1 - 0.08, 0.05), g = Math.max(g0, g1); quad(T, [[e.x, g + y, e.z], [w.x, g + y, w.z], [w.x, g + y + 0.07, w.z], [e.x, g + y + 0.07, e.z]], [nx, 0, nz], [0.55, 0.55, 0.53]); }
    }
  }
  const seat = seatOf(b), top = y0 + b.h;
  // the columns inside, in rows along the building, through every floor
  if (seat) {
    const c = Math.cos(seat.yaw), s = Math.sin(seat.yaw), rows = []; let far = 0; for (const p of ring) far = Math.max(far, Math.hypot(p.x - seat.x, p.z - seat.z)); const m = Math.min(12, Math.ceil(far / S.grid));
    for (let i = -m; i < m; i++) for (let j = -m; j < m; j++) { const e = (i + 0.5) * S.grid, d = (j + 0.5) * S.grid, x = seat.x + e * c + d * s, z = seat.z - e * s + d * c; if (clear(ring, x, z, 2)) rows.push([Math.hypot(e, d), x, z]); }
    rows.sort((p, q) => p[0] - q[0]); for (const [, x, z] of rows.slice(0, S.inside)) for (const [u, v] of [[c, -s], [s, c], [-c, s], [-s, -c]]) quad(T, [[-1, y0 - 0.2], [1, y0 - 0.2], [1, top - S.slab], [-1, top - S.slab]].map(([k, y]) => [x + (u + v * k) * S.half, y, z + (v - u * k) * S.half]), [u, 0, v], INNER);
  }
  if (seat) { coreInto(T, seat, y0 - 0.2, top + 2.6); deck(T, seat, ring, top); }
  return { slabs, under, ring, seat, top, hides: y0 + S.fence - 0.05, colors: { top: TOP, inner: INNER, under: UNDER } };
}
