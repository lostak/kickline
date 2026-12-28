// What finishes a house with a pitched roof: painted boards up the gables, gutters along the eaves and the pipes down from
// them, boards on the corners of wooden walls, and here and there a dormer with a window looking out of the slope. Plain
// numbers into the trim (trim.js), from the roof as pitchedRoof made it; tests/housetrim.accuracy.test.js.
import { quad, block } from './trim.js';
import { MAT, pick } from './facade.js';
import { bracket, bracketsAt, craftOf, rafters } from './craftsman.js';

export const HOUSE = {
  rake: 0.2, lip: 0.05,                         // m: how deep the boards up a gable are; how thick the roof looks at its edge
  gutter: 0.12, pipe: 0.05, in: 0.24,           // m across; half a pipe; how far from the corner it comes down
  cap: 0.15, high: 0.035,                      // m: how far the ridge tiles reach down either side, and how high they lie over the roof
  corner: 0.13,                                 // m, the boards on a wooden corner
  attic: { window: 0.42, vent: 0.78, clear: 0.16 },   // of the gables with room for it, how many have a little window up there, and with those a louvered vent; the rest a round window. m of wall left under the boards
  dormer: { half: 0.72, wall: 1.2, peak: 0.5, back: 0.5, out: 0.12, every: 5.2, share: 0.42, both: 0.25, least: 6.2 },       // m: half as wide, its wall and its gable, how far behind the wall under it, its own eaves; one for so many m; of the houses that could, how many do, and on both sides; m of roof, at least
};
const DORMERS = new Set(['mixed', 'brick', 'city', 'euro', 'paris', 'oldbrick', 'dutch', 'danish', 'london', 'nordic', 'cascadia']), NO_GUTTER = new Set(['dry', 'med', 'iberia', 'luso', 'bayarea', 'africa', 'isles', 'bali']);
const CROWN = [[0.2, 0.12], [0.13, 0.1], [0.17, 0.09], [0.09, 0.16], [0.04, 0.14]];      // m: half as wide, high
const inRing = (ring, x, z) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) c = !c; } return c; };
const arr = (p) => [p.x, p.y, p.z];

/** The paint on a house's boards (linear): mostly off-white, on pale walls now and then dark or the wall's own colour turned down */
export function boardCol(look, id, climate = 'mixed') {
  const t = pick(id, 40), c = look.col, l = 0.3 * c.r + 0.6 * c.g + 0.1 * c.b; if (climate === 'japan') return t < 0.45 ? [0.09, 0.075, 0.065] : t < 0.8 ? [0.6, 0.59, 0.55] : [0.2, 0.17, 0.14]; if (climate === 'med' || climate === 'iberia' || climate === 'luso' || climate === 'dry') return [0.26, 0.17, 0.11];
  if ((climate === 'euro' || climate === 'paris' || climate === 'isles' || climate === 'bali') && t < (climate === 'bali' ? 0.85 : 0.5)) return [0.2, 0.13, 0.09]; if (climate === 'nordic') return l > 0.6 && t < 0.3 ? [0.16, 0.18, 0.17] : [0.76, 0.75, 0.71]; if (l > 0.42) return t < 0.3 ? [0.07, 0.085, 0.1] : t < 0.55 ? [c.r * 0.45, c.g * 0.45, c.b * 0.45] : [0.74, 0.72, 0.67]; return t < 0.12 ? [0.1, 0.1, 0.1] : [0.68, 0.66, 0.6];
}

/** The slopes of a pitchedRoof: [{ A, B, rA, rB, gA, gB }], A to B its eave, rA and rB above them; gA, gB: that end is a gable (its index) or -1 */
export function slopesOf(slope) {
  const out = [], ridge = (p) => slope.gables.findIndex((g) => Math.hypot(g.apex.x - p.x, g.apex.z - p.z) < 0.85 && Math.abs(g.apex.y - p.y) < 0.2);
  if (slope.slopes) return slope.slopes.map((s) => ({ ...s, gA: ridge(s.rA), gB: ridge(s.rB) }));
  for (let i = 0; i + 1 < slope.tris.length; i += 2) { const [A, B, rB] = slope.tris[i], rA = slope.tris[i + 1][2]; out.push({ A, B, rA, rB, gA: slope.cap ? -1 : ridge(rA), gB: slope.cap ? -1 : ridge(rB) }); } return out;
}
/** The parts of an eave that are outdoors, not inside the other wing of an L: [[from, to]] in m along it */
export function outdoors(A, B, ring) {
  const l = Math.hypot(B.x - A.x, B.z - A.z), n = Math.max(1, Math.ceil(l / 0.2)), out = []; let from = null;
  for (let i = 0; i <= n; i++) { const t = i / n, inside = inRing(ring, A.x + (B.x - A.x) * t, A.z + (B.z - A.z) * t); if (!inside && from === null) from = t * l; if ((inside || i === n) && from !== null) { const to = inside ? ((i - 1) / n) * l : l; if (to - from > 0.6) out.push([from, to]); from = null; } } return out;
}

/** All of it for one house. ground: the height at its foot; blank(p, q): that wall stands against a neighbor's; street(mid, { nx, nz }): it looks on a street; round: its wood on every side, not only toward the street.
 *  Adds the roofs of its dormers to slope.tris. -> what it put up: { rakes, eaves, pipes, corners, dormers: [{ x, y, z, nx, nz }], attics: [{ kind, x, y, z, w, h, g }] } */
export function houseTrim(T, slope, plan, look, b, { ground = 0, climate = 'mixed', blank = () => false, street = null, cover = null, round = false } = {}) {
  const H = HOUSE, ring = plan.ring, paint = boardCol(look, b.id, climate), did = { attics: [], rakes: 0, eaves: 0, pipes: 0, corners: 0, dormers: [] }, more = []; if (!slope || !slope.tris.length) return did;
  const metal = climate === 'euro' || climate === 'paris' ? [0.3, 0.31, 0.32] : paint[0] > 0.5 ? [paint[0] * 0.94, paint[1] * 0.94, paint[2] * 0.95] : paint, slopes = slopesOf(slope), closed = slope.gables.map((g) => blank(g.a, g.c)), two = pick(b.id, 43) < H.dormer.both;
  let lit = -1; const wants = DORMERS.has(climate) && look.style === 'house' && !slope.cap && pick(b.id, 41) < H.dormer.share;
  if (wants) { lit = pick(b.id, 42) < 0.5 ? 0 : 1; if (street) slopes.forEach((s, i) => { const e = out(s); if (i < 2 && street({ x: (s.A.x + s.B.x) / 2, z: (s.A.z + s.B.z) / 2 }, e)) lit = i; }); }
  // the ridge: a row of tiles over it, or a strip of sheet metal (cover: rooftiles.js)
  if (cover && !slope.cap) for (let i = 0; i < slopes.length; i++) { if (slopes[i].low) continue;
    const { A, rA, rB } = slopes[i], { nx, nz } = out(slopes[i]), run = (A.x - rA.x) * nx + (A.z - rA.z) * nz, fall = rA.y - A.y, l = Math.hypot(run, fall); if (run < 0.5 || Math.hypot(rB.x - rA.x, rB.z - rA.z) < 1) continue;
    const c = Math.min(H.cap, run * 0.3), dx = (run / l) * c, dy = (fall / l) * c, tone = cover.kind === 'metal' ? 1.12 : 0.78, at = (p, o, y) => [p.x + nx * o, p.y + H.high - y, p.z + nz * o]; const turned = (rB.x - rA.x) * nz - (rB.z - rA.z) * nx > 0, P = [at(rA, dx, dy), at(rB, dx, dy), at(rB, 0, 0), at(rA, 0, 0)]; quad(T, turned ? P : P.reverse(), [(nx * fall) / l, run / l, (nz * fall) / l], cover.col.map((v) => v * tone)); did.ridges = (did.ridges || 0) + 1;
  }
  // Bali: a crown of clay on each end of the ridge, and the corners turned up into tips
  if (climate === 'bali' && slope.edges && cover && cover.kind === 'tile') {
    const clay = cover.col.map((v) => v * 0.72), tops = slope.tops, one = Math.hypot(tops[1].x - tops[0].x, tops[1].z - tops[0].z) < 0.3, l = Math.hypot(tops[1].x - tops[0].x, tops[1].z - tops[0].z) || 1, tx = one ? 1 : (tops[1].x - tops[0].x) / l, tz = one ? 0 : (tops[1].z - tops[0].z) / l;
    for (const t of one ? tops.slice(0, 1) : tops) { let y = t.y - 0.05; for (const [w, h] of CROWN) { block(T, t.x, t.z, tx, tz, w, w, y, y + h, clay); y += h; } did.crowns = (did.crowns || 0) + 1; }
    for (const [low, top] of slope.edges) { const l = Math.hypot(low.x - top.x, low.z - top.z) || 1, ux = (low.x - top.x) / l, uz = (low.z - top.z) / l, at = (o, s, y) => [low.x + ux * o - uz * s, low.y + y, low.z + uz * o + ux * s]; for (const k of [-1, 1]) quad(T, [at(-0.34, 0.07 * k, 0.12), at(0.02, 0.07 * k, -0.03), at(0.14, 0.02 * k, 0.24), at(-0.02, 0.05 * k, 0.16)], [-uz * k, 0, ux * k], clay); }
  }
  // Japan: a high ridge of stacked tiles, one that looks out at each end of it
  if (climate === 'japan' && cover && cover.kind === 'tile' && !slope.cap) {
    const clay = cover.col.map((v) => v * 0.7), S = slopes.find((s) => !s.low); if (S && Math.hypot(S.rB.x - S.rA.x, S.rB.z - S.rA.z) > 0.8) {
      const { rA, rB } = S, l = Math.hypot(rB.x - rA.x, rB.z - rA.z), tx = (rB.x - rA.x) / l, tz = (rB.z - rA.z) / l, y = rA.y - 0.05; block(T, (rA.x + rB.x) / 2, (rA.z + rB.z) / 2, tx, tz, l / 2, 0.1, y, y + 0.22, clay); block(T, (rA.x + rB.x) / 2, (rA.z + rB.z) / 2, tx, tz, l / 2, 0.14, y + 0.22, y + 0.27, clay);
      for (const [p, k] of [[rA, 1], [rB, -1]]) block(T, p.x + tx * k * 0.05, p.z + tz * k * 0.05, tx, tz, 0.06, 0.17, y - 0.06, y + 0.4, clay); did.stacked = true;
    }
  }
  // and over the edges between two slopes of a hipped one, down to the corners
  if (cover) for (const [low, top] of slope.edges || []) {
    const dx = top.x - low.x, dz = top.z - low.z, l = Math.hypot(dx, dz); if (l < 0.6) continue; const px = -dz / l, pz = dx / l, c = H.cap * 0.9, fall = slope.pitch * c * Math.SQRT1_2, col = cover.col.map((v) => v * (cover.kind === 'metal' ? 1.12 : 0.78)), at = (p, o) => [p.x + px * o, p.y + H.high - (o ? fall : 0), p.z + pz * o], n = (k) => { const v = [px * k * fall, c, pz * k * fall], m = Math.hypot(...v); return v.map((q) => q / m); };
    quad(T, [at(low, 0), at(low, c), at(top, c), at(top, 0)], n(1), col); quad(T, [at(low, -c), at(low, 0), at(top, 0), at(top, -c)], n(-1), col); did.hips = (did.hips || 0) + 1;
  }
  slopes.forEach((s, i) => {
    const { A, B, rA, rB } = s, l = Math.hypot(B.x - A.x, B.z - A.z); if (l < 0.6) return; const ux = (B.x - A.x) / l, uz = (B.z - A.z) / l, { nx, nz } = out(s);
    // up the gables: a board under the edge of the roof, and the edge itself
    for (const [low, top, g, k] of [[A, rA, s.gA, -1], [B, rB, s.gB, 1]]) if (g >= 0 && !closed[g]) {
      const n = [ux * k, 0, uz * k], d = (p, y, o = 0) => [p.x + n[0] * o, p.y - y, p.z + n[2] * o]; quad(T, [d(low, H.rake, 0.012), d(top, H.rake, 0.012), d(top, -0.015, 0.012), d(low, -0.015, 0.012)], n, paint); quad(T, [d(low, H.rake, 0.012), d(top, H.rake, 0.012), d(top, H.rake, -H.lip), d(low, H.rake, -H.lip)], [0, -1, 0], paint); did.rakes++;
    }
    if (s.up) return;      // (over a small gable: its foot lies on the slope under it)
    // along the eave, wherever it is outdoors: a gutter, or a plain board where it hardly rains
    const runs = outdoors(A, B, ring), wet = !NO_GUTTER.has(climate), G = H.gutter, at = (t, o, y) => [A.x + ux * t + nx * o, A.y + y, A.z + uz * t + nz * o];
    for (const [t0, t1] of runs) {
      const P = wet ? [[0, 0.01], [G, 0.01], [G, -G * 0.55], [G * 0.35, -G], [-0.03, -G]] : [[0.012, 0.01], [0.012, -0.17], [-0.05, -0.17]];
      for (let j = 1; j < P.length; j++) { const [o0, y0] = P[j - 1], [o1, y1] = P[j], m = Math.hypot(o1 - o0, y1 - y0) || 1, up = -(o1 - o0) / m, side = -(y1 - y0) / m; if (wet && j === 1) { quad(T, [at(t0, o0, y0 - 0.025), at(t1, o0, y0 - 0.025), at(t1, o1, y1 - 0.025), at(t0, o1, y1 - 0.025)], [0, 1, 0], [0.05, 0.05, 0.05]); continue; } quad(T, [at(t0, o0, y0), at(t1, o0, y0), at(t1, o1, y1), at(t0, o1, y1)], [nx * side, up === 0 ? 0 : -Math.abs(up), nz * side], wet ? metal : paint); }
      if (wet) for (const t of [t0, t1]) quad(T, [at(t, 0, 0.01), at(t, G, 0.01), at(t, G, -G * 0.55), at(t, 0, -G)], [ux * (t === t0 ? -1 : 1), 0, uz * (t === t0 ? -1 : 1)], metal); did.eaves++;
      // the pipe: out of the gutter, back to the wall and down it
      if (!wet || t1 - t0 < 3) continue; const over = overOf(s, ring), end = pick(b.id * 7 + i, 44) < 0.5, t = end ? t0 + (t0 < 0.1 ? over : 0) + H.in : t1 - (t1 > l - 0.1 ? over : 0) - H.in, w = H.pipe, back = -over + w + 0.02, y0 = -G, y1 = -G - Math.max(0.2, over * 0.8), foot = ground + 0.12 - A.y;
      if (foot > y1 - 1.2 || !onWall(ring, at(t, -over, 0))) continue;
      const tube = (oa, ya, ob, yb) => { const c = (dt, o, y) => at(t + dt, o, y); quad(T, [c(-w, oa + w, ya), c(w, oa + w, ya), c(w, ob + w, yb), c(-w, ob + w, yb)], [nx, 0, nz], metal); for (const q of [-1, 1]) quad(T, [c(w * q, oa - w, ya), c(w * q, oa + w, ya), c(w * q, ob + w, yb), c(w * q, ob - w, yb)], [ux * q, 0, uz * q], metal); };
      tube(G * 0.35, y0 + 0.02, back, y1); tube(back, y1, back, foot); tube(back, foot, back + 0.16, foot - 0.09); did.pipes++;
    }
    // dormers, evenly along the slope
    if (!wants || i > 1 || (i !== lit && !two) || s.gA < 0 || s.gB < 0) return; const D = H.dormer, run = Math.hypot(rA.x - A.x, rA.z - A.z), cross = Math.abs((rA.x - A.x) * -nx + (rA.z - A.z) * -nz), k = (rA.y - A.y) / cross, over = overOf(s, ring), whole = runs.length === 1 && runs[0][1] - runs[0][0] > l - 0.5; if (!whole || run > cross * 1.02 || l < D.least + 2 * over) return;
    const o0 = -(over + D.back), base = -o0 * k, y0 = base - 0.06, y1 = base + D.wall, y2 = y1 + D.peak, o1 = -y1 / k, o2 = -y2 / k; if (y2 > rA.y - A.y - 0.2 || -o2 > cross - 0.15) return; const n = Math.max(1, Math.floor((l - 2 * over) / D.every)), W = D.half, side = [look.col.r * 0.92, look.col.g * 0.92, look.col.b * 0.92], N = [nx, 0, nz], glass = [0.035, 0.045, 0.055];
    for (let j = 0; j < n; j++) {
      const m = over + ((l - 2 * over) * (j + 0.5)) / n, c = (dt, o, y) => at(m + dt, o, y), pt = (dt, o, y) => { const q = c(dt, o, y); return { x: q[0], y: q[1], z: q[2] }; };
      quad(T, [c(-W, o0, y0), c(W, o0, y0), c(W, o0, y1), c(-W, o0, y1)], N, side); quad(T, [c(-W, o0, y1), c(W, o0, y1), c(0, o0, y2), c(0, o0, y2)], N, side);
      for (const q of [-1, 1]) quad(T, [c(W * q, o0, y0), c(W * q, o0, y1), c(W * q, o1, y1), c(W * q, o1, y1)], [ux * q, 0, uz * q], side);
      const pane = (h0, h1, v0, v1, o, col) => quad(T, [c(h0, o0 + o, y0 + v0), c(h1, o0 + o, y0 + v0), c(h1, o0 + o, y0 + v1), c(h0, o0 + o, y0 + v1)], N, col); pane(-0.52, 0.52, 0.16, 1.2, 0.015, paint); pane(-0.42, 0.42, 0.26, 1.1, 0.025, glass); pane(-0.42, 0.42, 0.655, 0.705, 0.035, paint); pane(-0.02, 0.02, 0.26, 1.1, 0.035, paint); quad(T, [c(-0.56, o0, y0 + 0.16), c(0.56, o0, y0 + 0.16), c(0.56, o0 + 0.09, y0 + 0.14), c(-0.56, o0 + 0.09, y0 + 0.14)], [0, 1, 0], paint);
      // its own little roof, of the same shingles, its boards in front
      const f = o0 + D.out, slip = D.out * (D.peak / W), e = W + D.out; for (const q of [-1, 1]) { const a = pt(e * q, f, y1 - slip), z = pt(e * q, -(y1 - slip) / k - 0.02, y1 - slip), r0 = pt(0, f, y2 + 0.03), r1 = pt(0, o2 - 0.05, y2 + 0.03); more.push([a, z, r1], [a, r1, r0]); const lo = arr(a), hi = arr(r0); quad(T, [[lo[0] + nx * 0.01, lo[1] - 0.12, lo[2] + nz * 0.01], [hi[0] + nx * 0.01, hi[1] - 0.12, hi[2] + nz * 0.01], [hi[0] + nx * 0.01, hi[1] + 0.01, hi[2] + nz * 0.01], [lo[0] + nx * 0.01, lo[1] + 0.01, lo[2] + nz * 0.01]], N, paint); }
      const p = c(0, o0, y0); did.dormers.push({ x: p[0], y: p[1], z: p[2], nx, nz, top: A.y + y2 });
    }
  });
  slope.tris.push(...more);
  // a craftsman house: brackets under the roof at the gables, and the ends of its rafters under the eaves, where a street sees them (round the park: on every side)
  if (!slope.cap && craftOf(b, look, climate)) {
    const seen = (x, z, nx, nz) => round || !street || street({ x, z }, { nx, nz });
    slope.gables.forEach((g, i) => { if (closed[i]) return; const l = Math.hypot(g.c.x - g.a.x, g.c.z - g.a.z), nx = -(g.c.z - g.a.z) / l, nz = (g.c.x - g.a.x) / l, s = slopes.find((s) => s.gA === i || s.gB === i); if (!s || !seen((g.a.x + g.c.x) / 2, (g.a.z + g.c.z) / 2, nx, nz)) return;
      const p = s.gA === i ? s.rA : s.rB, over = (p.x - g.a.x) * nx + (p.z - g.a.z) * nz; for (const q of bracketsAt(g, over)) { bracket(T, q, over, paint); did.brackets = (did.brackets || 0) + 1; } });
    slopes.forEach((s) => { if (s.up || s.low) return; const { nx, nz } = out(s), { A, B, rA } = s, l = Math.hypot(B.x - A.x, B.z - A.z), over = overOf(s, ring); if (l < 2 || !(over > 0.2 && over < 1.2) || !seen((A.x + B.x) / 2 - nx * over, (A.z + B.z) / 2 - nz * over, nx, nz)) return;
      const k = (rA.y - A.y) / Math.abs((rA.x - A.x) * -nx + (rA.z - A.z) * -nz); for (const [t0, t1] of outdoors(A, B, ring)) if (t1 - t0 > 1) did.rafters = (did.rafters || 0) + rafters(T, { A, ux: (B.x - A.x) / l, uz: (B.z - A.z) / l, nx, nz, t0, t1, over, k }, paint); });
  }
  // up in the gables: a little window, a louvered vent, or a round one
  if (look.style === 'house' && !slope.cap) slope.gables.forEach((g, i) => {
    if (closed[i]) return; const l = Math.hypot(g.c.x - g.a.x, g.c.z - g.a.z), rh = g.apex.y - g.y0, ux = (g.c.x - g.a.x) / l, uz = (g.c.z - g.a.z) / l, N = [-uz, 0, ux], cx = (g.a.x + g.c.x) / 2, cz = (g.a.z + g.c.z) / 2, t = pick(b.id, 45), kind = NO_GUTTER.has(climate) || climate === 'japan' || t >= H.attic.window && t < H.attic.vent ? 'vent' : t < H.attic.window ? 'window' : 'round';
    const [w, h] = kind === 'window' ? [0.44, 0.6] : kind === 'vent' ? [0.3, 0.42] : [0.42, 0.42], tilt = Math.hypot(1, rh / (l / 2)), room = (y) => ((rh - y) / rh) * (l / 2) - (H.rake * tilt + H.attic.clear) / (rh / (l / 2)), y = Math.max(h + 0.12, rh * 0.42); if (room(y + h) < (kind === 'round' ? w * 0.42 : w) || room(y) < w) return;
    const at = (a, v, o) => [cx + ux * a + N[0] * o, g.y0 + y + v, cz + uz * a + N[2] * o], box = (a0, a1, v0, v1, o, col, up = 0) => quad(T, [at(a0, v0, o + up), at(a1, v0, o + up), at(a1, v1, o), at(a0, v1, o)], N, col), glass = [0.035, 0.045, 0.055];
    if (kind === 'round') { const disc = (r, o, col) => { const k = r * 0.414; quad(T, [at(-r, -k, o), at(r, -k, o), at(r, k, o), at(-r, k, o)], N, col); for (const q of [-1, 1]) quad(T, [at(-r, k * q, o), at(r, k * q, o), at(k, r * q, o), at(-k, r * q, o)], N, col); }; disc(w, 0.02, paint); disc(w - 0.09, 0.03, glass); box(-w + 0.09, w - 0.09, -0.02, 0.02, 0.04, paint); box(-0.02, 0.02, -w + 0.09, w - 0.09, 0.04, paint); }
    else { box(-w, w, -h, h, 0.02, paint); const e = 0.09, dark = [0.03, 0.03, 0.032]; if (kind === 'window') { box(-w + e, w - e, -h + e, h - e, 0.03, glass); box(-w + e, w - e, -0.025, 0.025, 0.04, paint); box(-0.02, 0.02, -h + e, h - e, 0.04, paint); quad(T, [at(-w - 0.04, -h, 0.02), at(w + 0.04, -h, 0.02), at(w + 0.04, -h, 0.1), at(-w - 0.04, -h, 0.1)], [0, 1, 0], paint); }
      else { box(-w + e, w - e, -h + e, h - e, 0.025, dark); const n = 5, s = (2 * (h - e)) / n; for (let j = 0; j < n; j++) box(-w + e, w - e, -h + e + s * j, -h + e + s * (j + 0.62), 0.03, paint, 0.03); } }
    did.attics.push({ kind, x: cx, y: g.y0 + y, z: cz, w, h, g: i });
  });
  // boards on the corners of wooden walls, up to the eaves
  if (look.mat === MAT.boards && !slope.cap) ring.forEach((p, i) => {
    const a = ring[(i + ring.length - 1) % ring.length], c = ring[(i + 1) % ring.length], cr = (p.x - a.x) * (c.z - p.z) - (p.z - a.z) * (c.x - p.x); if (cr >= 0 || blank(a, p) || blank(p, c)) return; did.corners++; const top = (slope.y0 ?? Math.min(...slope.gables.map((g) => g.y0))) - 0.02;
    for (const [q, r, dir] of [[a, p, -1], [p, c, 1]]) { const l = Math.hypot(r.x - q.x, r.z - q.z) || 1, tx = ((r.x - q.x) / l) * dir, tz = ((r.z - q.z) / l) * dir, ox = -(r.z - q.z) / l, oz = (r.x - q.x) / l, w = H.corner, o = 0.025, s = (t, y) => [p.x + tx * t + ox * o, y, p.z + tz * t + oz * o]; quad(T, [s(-o, ground + 0.1), s(w, ground + 0.1), s(w, top), s(-o, top)], [ox, 0, oz], paint); }
  });
  return did;
}
// which way a slope looks: level, away from the ridge
function out({ A, B, rA }) { const l = Math.hypot(B.x - A.x, B.z - A.z) || 1; let nx = -(B.z - A.z) / l, nz = (B.x - A.x) / l; if ((rA.x - A.x) * nx + (rA.z - A.z) * nz > 0) { nx = -nx; nz = -nz; } return { nx, nz }; }
// how far the eave stands out from the wall under it
function overOf({ A, B }, ring) { let best = Infinity; const x = (A.x + B.x) / 2, z = (A.z + B.z) / 2; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1; if (Math.abs(dx * (B.z - A.z) - dz * (B.x - A.x)) > 0.12 * l * Math.hypot(B.x - A.x, B.z - A.z)) return; const d = Math.abs((x - p.x) * dz - (z - p.z) * dx) / l; best = Math.min(best, d); }); return best < 0.6 ? best : 0.32; }
function onWall(ring, [x, , z]) { return ring.some((p, i) => { const q = ring[(i + 1) % ring.length], dx = q.x - p.x, dz = q.z - p.z, l2 = dx * dx + dz * dz || 1, t = ((x - p.x) * dx + (z - p.z) * dz) / l2; return t > 0 && t < 1 && Math.hypot(p.x + dx * t - x, p.z + dz * t - z) < 0.12; }); }
