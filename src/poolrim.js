// The edge of a pool. The ground is a grid of points, and a pool's edge is a curve that runs between them: every square
// it crossed was half wall and half deck, so the wall ended in a row of teeth, and the low sun drew them again, larger,
// as shadows. Here the points beside the edge step onto it, so the grid follows the curve, and a second set of points in
// the same places belongs to the wall: the deck stays flat up to the coping and the wall starts there.

import { poolSdf } from './world.js';

// The top 12 cm of a wall lean out a little (poolHeight). A point that happened to lie there faced more sky than those
// beside it and drew a light streak down the wall: all of them take the way the wall faces this far in.
const FACE = 0.22, STRAIGHT = 0.12, LIP = 0.05;

// Meters to the nearest edge of these pools, negative inside.
export function rimSdf(pools, x, z) {
  let d = Infinity;
  for (const f of pools) d = Math.min(d, f.type === 'bowl' ? Math.hypot(x - f.cx, z - f.cz) - f.r0 - f.w : poolSdf(f, x, z));
  return d;
}

// The nearest place on the edge.
function onRim(pools, x, z, d) {
  for (let k = 0; k < 6 && Math.abs(d) > 1e-4; k++) {
    const e = 1e-3, gx = (rimSdf(pools, x + e, z) - rimSdf(pools, x - e, z)) / (2 * e), gz = (rimSdf(pools, x, z + e) - rimSdf(pools, x, z - e)) / (2 * e), g2 = gx * gx + gz * gz;
    if (g2 < 0.05) break;      // (where two parts of a pool meet there is no one way out)
    x -= d * gx / g2; z -= d * gz / g2; d = rimSdf(pools, x, z);
  }
  return Math.abs(d) < 0.02 ? [x, z] : null;
}

// Which points of an n x n square of ground (corner x0, z0) step onto the edge, and what side the others are on. Of two
// neighbors with the edge between them the nearer one steps. It asks about the neighbors past the end of the square as
// well, so the next square moves the points they share to the same place. Null when no edge comes through.
export function rimPoints(pools, x0, z0, n, res) {
  const T = (n - 1) * res; pools = pools.filter((f) => { const r = f.type === 'bowl' ? f.r0 + f.w : 0, B = r ? [f.cx - r, f.cx + r, f.cz - r, f.cz + r] : [f.bx0, f.bx1, f.bz0, f.bz1]; return B[0] < x0 + T + res && B[1] > x0 - res && B[2] < z0 + T + res && B[3] > z0 - res; });
  if (!pools.length) return null;
  const m = n + 2, D = new Float64Array(m * m), side = new Int8Array(n * n), at = new Map();
  for (let a = 0; a < m; a++) for (let b = 0; b < m; b++) D[a * m + b] = rimSdf(pools, x0 + (a - 1) * res, z0 + (b - 1) * res);
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
    const k = (a + 1) * m + b + 1, d = D[k], p = a * n + b; side[p] = d < 0 ? -1 : 1;
    if (![k - 1, k + 1, k - m, k + m].some((q) => (D[q] < 0) !== (d < 0) && (Math.abs(d) < Math.abs(D[q]) || (Math.abs(d) === Math.abs(D[q]) && d < 0)))) continue;
    const q = onRim(pools, x0 + a * res, z0 + b * res, d); if (q && Math.hypot(q[0] - x0 - a * res, q[1] - z0 - b * res) < res * 0.75) { side[p] = 0; at.set(p, q); }
  }
  // ...and the points of the wall right under it
  const near = []; if (at.size) for (let p = 0; p < side.length; p++) if (side[p] < 0) { const d = D[(Math.floor(p / n) + 1) * m + p % n + 1]; if (d > -FACE) near.push([p, x0 + Math.floor(p / n) * res, z0 + (p % n) * res, d]); }
  return at.size ? { pools, side, at, near, n, wall: new Map() } : null;
}

// Moves them, once the square is in `d` from point `base` on. height(x, z) is the ground with its pools, land(x, z)
// without. `extra` lists what else a point has: [array, values a point, what it is at (x, z)].
export function moveRim(d, base, R, height, land, extra = []) {
  const face = (h, x, z, e) => { const nx = h(x - e, z) - h(x + e, z), nz = h(x, z - e) - h(x, z + e), l = Math.hypot(nx, 2 * e, nz); return [nx / l, 2 * e / l, nz / l]; };
  const out = (x, z) => { const e = 1e-3, gx = rimSdf(R.pools, x + e, z) - rimSdf(R.pools, x - e, z), gz = rimSdf(R.pools, x, z + e) - rimSdf(R.pools, x, z - e), l = Math.hypot(gx, gz) || 1; return [gx / l, gz / l]; };
  const wallFace = (x, z, in_) => { const [ox, oz] = out(x, z); return face(height, x - ox * in_, z - oz * in_, 0.05); };
  for (const [p, x, z, s] of R.near) wallFace(x, z, FACE + s).forEach((v, k) => { d.nor[(base + p) * 3 + k] = v; });
  for (const [p, [x, z]] of R.at) {
    const [ox, oz] = out(x, z), q = base + p, y = land(x, z);
    d.pos[q * 3] = x; d.pos[q * 3 + 1] = y; d.pos[q * 3 + 2] = z; const up = face(land, x, z, 0.2); for (let k = 0; k < 3; k++) d.nor[q * 3 + k] = up[k];
    for (const [list, w, of] of extra) of(x + ox * 0.03, z + oz * 0.03).forEach((v, k) => { list[q * w + k] = v; });
    // the wall's own two points: at the coping, and where the wall is straight, just under it. (From the coping to the next
    // point of the grid, up to 37 cm in, was a slope: the midday sun shone on it and past it, in a streak down the wall.)
    const under = [x - ox * LIP, y + (height(x - ox * STRAIGHT, z - oz * STRAIGHT) - y) * 0.9, z - oz * LIP], f = wallFace(x, z, FACE);
    R.wall.set(p, d.pos.length / 3); d.pos.push(x, y, z, ...under); d.nor.push(...f, ...f);
    for (const [list, , of] of extra) { const v = of(x - ox * LIP, z - oz * LIP); list.push(...v, ...v); }
  }
}

// The two triangles of square (a, b), in points of `d`: cut along the edge, and what is in the pool hangs from the wall's points,
// and the strip of wall under the coping is there as well.
export function rimSquare(R, base, a, b, idx) {
  const { n, side, wall } = R, p = a * n + b, q = p + n, S = [side[p], side[p + 1], side[q], side[q + 1]], tris = S[1] * S[2] < 0 ? [p, p + 1, q + 1, p, q + 1, q] : [p, p + 1, q, p + 1, q + 1, q];
  for (let t = 0; t < 6; t += 3) {
    const T = tris.slice(t, t + 3), low = T.some((v) => side[v] < 0);
    for (const v of T) idx.push(low && wall.has(v) ? wall.get(v) + 1 : base + v);
    if (low) for (let k = 0; k < 3; k++) { const u = wall.get(T[k]), v = wall.get(T[(k + 1) % 3]); if (u !== undefined && v !== undefined) idx.push(v + 1, u + 1, u, v + 1, u, v); }
  }
}
