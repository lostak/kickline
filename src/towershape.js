// The plan and the top of the tall glass towers. A box with a smaller box on it was every one of them: now some have
// their corners cut or rounded, some come to an edge at two of them like a prow, and some end in a slope. The older
// ones of stone and brick keep their steps and pyramids (skyline.js). Pure (tests/towershape.accuracy.test.js).
import { pick } from './facade.js';

// shares of the towers of glass from `from` m up; by: how much of the shorter side a corner takes away; arc: pieces of a rounded one
export const SHAPE = { from: 60, cut: 0.25, round: 0.27, prow: 0.22, by: { cut: [0.14, 0.24], round: [0.26, 0.42], prow: [0.42, 0.62] }, arc: 3 };
export const SLOPE = { share: 0.6, rise: [0.35, 0.75], glass: [0.17, 0.24, 0.32], top: [0.12, 0.135, 0.15] };      // of the towers that end in one block, how many end in a slope; how steep; its colors (linear)

/** What shape tower b (its box b.x, b.z, b.sx, b.sz) has: { kind, by m } or null: a box */
export function shapeOf(b) {
  if (b.h < SHAPE.from) return null; let t = pick(b.id, 251);
  for (const kind of ['cut', 'round', 'prow']) { if (t < SHAPE[kind]) { const [lo, hi] = SHAPE.by[kind]; return { kind, by: Math.min(b.sx, b.sz) * (lo + (hi - lo) * pick(b.id, 212)) }; } t -= SHAPE[kind]; }
  return null;
}
/** Its outline inside that box, the same way round as the box */
export function shapeRing(pts, { kind, by }, flip = false) {
  const out = [], n = pts.length, to = (p, q, m) => { const l = Math.hypot(q.x - p.x, q.z - p.z) || 1; return { x: p.x + ((q.x - p.x) * m) / l, z: p.z + ((q.z - p.z) * m) / l }; };
  pts.forEach((p, i) => {
    if (kind === 'prow' && (i + (flip ? 1 : 0)) % 2) { out.push({ ...p }); return; }
    const a = to(p, pts[(i + n - 1) % n], by), c = to(p, pts[(i + 1) % n], by); if (kind !== 'round') { out.push(a, c); return; }
    const mx = a.x + c.x - p.x, mz = a.z + c.z - p.z;      // (the middle of the arc: across the square from the corner)
    for (let k = 0; k <= SHAPE.arc; k++) { const w = (k / SHAPE.arc) * Math.PI / 2, s = Math.cos(w), t = Math.sin(w); out.push({ x: mx + (a.x - mx) * s + (c.x - mx) * t, z: mz + (a.z - mz) * s + (c.z - mz) * t }); }
  });
  return out;
}
/** The outline of a block on top of it: crown = [x, y, z, sx, h, sz, building] (citylayout.js rooftops) */
export function crownRing([x, , z, sx, , sz, b]) {
  if (b && b.shaped) { const k = sx / b.sx, m = sz / b.sz; return b.pts.map((p) => ({ x: x + (p.x - b.x) * k, z: z + (p.z - b.z) * m })); }
  return [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([i, k]) => ({ x: x + (i * sx) / 2, z: z + (k * sz) / 2 }));
}
/** The slope a tower of glass ends in, on its one block, or null: { ring, y, dir: the way it rises, h } */
export function slopeOn(crown, b) {
  if (pick(b.id, 213) >= SLOPE.share) return null; const [, y, , sx, h, sz] = crown, [lo, hi] = SLOPE.rise, d = Math.floor(pick(b.id, 214) * 4), dir = [[1, 0], [0, 1], [-1, 0], [0, -1]][d];
  return { ring: crownRing(crown), y: y + h / 2 + 0.8, dir, h: (dir[0] ? sx : sz) * (lo + (hi - lo) * pick(b.id, 215)) };
}
/** Its faces, { p: corners in the order that faces out, n, col } */
export function slopeFaces({ ring, y, dir, h }) {
  const at = ring.map((p) => p.x * dir[0] + p.z * dir[1]), lo = Math.min(...at), all = Math.max(...at) - lo, top = ring.map((p, i) => [p.x, y + (h * (at[i] - lo)) / all, p.z]), out = [], l = Math.hypot(h, all);
  ring.forEach((p, i) => {
    const j = (i + 1) % ring.length, q = ring[j], a = top[i][1] - y > 1e-3, b = top[j][1] - y > 1e-3; if (!a && !b) return; const w = Math.hypot(q.x - p.x, q.z - p.z) || 1;
    out.push({ p: [[p.x, y, p.z], [q.x, y, q.z], ...(b ? [top[j]] : []), ...(a ? [top[i]] : [])], n: [-(q.z - p.z) / w, 0, (q.x - p.x) / w], col: SLOPE.glass });
  });
  out.push({ p: top, n: [(-dir[0] * h) / l, all / l, (-dir[1] * h) / l], col: SLOPE.top }); return out;
}
