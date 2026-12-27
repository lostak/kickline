// Stepped gables, as on the old brick houses of the Low Countries: the street wall of a narrow house goes on above its roof as a flight of
// steps up either side, each with a cap of pale stone, a taller one in the middle, a small window under it and a beam to hoist furniture by.
// Pure numbers; render.js puts the walls with the building's others and the rest into its trim.
import { MAT, FLAG, pick, facadeRhythm } from './facade.js';
import { builtIn } from './region.js';
import { quad } from './trim.js';

// m: which walls have one (wide), how high a step is at most, how thick the wall, how far it stands over the roof behind it, the middle step (half as wide, how much higher), the cap
export const STEP = { wide: [4, 11], step: 0.62, thick: 0.3, over: 0.16, mid: { half: 0.42, up: 0.5 }, cap: { h: 0.09, out: 0.05 }, window: { half: 0.36, tall: 0.5 }, beam: { r: 0.07, out: 0.75 } };
const STONE = [0.66, 0.63, 0.55], WHITE = [0.8, 0.79, 0.75], GLASS = [0.03, 0.04, 0.05], WOOD = [0.62, 0.6, 0.55];

/** Which wall of a house gets one: the number of its first corner in the ring, -1 for none. street(mid, e): it looks at a street; blank(p, q): a neighbor's wall stands against it */
export function stepWall(b, look, ring, climate, { street = null, blank = () => false } = {}) {
  const share = builtIn(climate).steps || 0; if (!share || !look.pitched || look.mat !== MAT.brick || ring.length !== 4 || b.works || pick(b.id, 250) >= share) return -1;
  let best = -1, at = Infinity; for (let i = 0; i < 4; i++) {
    const a = ring[i], c = ring[(i + 1) % 4], l = Math.hypot(c.x - a.x, c.z - a.z), d = ring[(i + 2) % 4], deep = Math.hypot(d.x - c.x, d.z - c.z); if (l < STEP.wide[0] || l > STEP.wide[1] || deep < l * 0.7 || blank(a, c)) continue;
    if (street && !street({ x: (a.x + c.x) / 2, z: (a.z + c.z) / 2 }, { nx: -(c.z - a.z) / l, nz: (c.x - a.x) / l, tx: (c.x - a.x) / l, tz: (c.z - a.z) / l, l })) continue; if (l < at) { at = l; best = i; }
  }
  return best;
}
/** The columns the wall is made of over the eaves: [{ s0, s1, top }], m along it from its first corner, m over the eaves. l: how wide the wall is; rise: how high the roof */
export function stepsOf(l, rise) {
  const n = Math.max(2, Math.ceil(rise / STEP.step)), M = STEP.mid, half = l / 2, out = [];
  for (let j = 0, w0 = half; j < n && w0 > M.half + 1e-6; j++) {
    const next = half * (1 - (j + 1) / n), w1 = next < M.half + 0.12 ? M.half : next, top = rise * (1 - w1 / half) + STEP.over;      // (no step narrower than a brick beside the middle one)
    out.push({ s0: half - w0, s1: half - w1, top }, { s0: half + w1, s1: half + w0, top }); w0 = w1;
  }
  out.push({ s0: half - M.half, s1: half + M.half, top: rise + STEP.over + M.up }); return out.sort((p, q) => p.s0 - q.s0);
}
/** The roof ends behind the wall: what of its triangles stood out over it is drawn back. g: the gable, { a, c, y0, apex } */
export function drawBack(tris, g) {
  const l = Math.hypot(g.c.x - g.a.x, g.c.z - g.a.z) || 1, nx = -(g.c.z - g.a.z) / l, nz = (g.c.x - g.a.x) / l, seen = new Set();
  for (const t of tris) for (const p of t) { if (seen.has(p)) continue; seen.add(p); const d = (p.x - g.a.x) * nx + (p.z - g.a.z) * nz; if (d > -0.02) { p.x -= nx * (d + 0.02); p.z -= nz * (d + 0.02); } }
}
/** Its walls, as planWalls gives a building's: the front from the eaves to the top of every step, and the back of what stands over the roof */
export function stepWalls(g, id) {
  const l = Math.hypot(g.c.x - g.a.x, g.c.z - g.a.z), tx = (g.c.x - g.a.x) / l, tz = (g.c.z - g.a.z) / l, nx = -tz, nz = tx, rise = g.apex.y - g.y0, rh = facadeRhythm(id), out = [], roof = (s) => rise * (1 - Math.abs(s - l / 2) / (l / 2));
  const at = (s, o) => ({ x: g.a.x + tx * s + nx * o, z: g.a.z + tz * s + nz * o }), base = { row: 0, bay: rh.bay, floor: rh.floor, bays: 1, floors: 0, flags: FLAG.blank, door: 255 };
  for (const { s0, s1, top } of stepsOf(l, rise)) {
    out.push({ ...base, a: at(s0, 0), c: at(s1, 0), y0: g.y0, y1: g.y0 + top, u0: s0 / rh.bay, u1: s1 / rh.bay, v0: 0, v1: top / rh.floor, nx, nz });
    const low = Math.max(0, Math.min(roof(s0), roof(s1)) - 0.15); out.push({ ...base, a: at(s1, -STEP.thick), c: at(s0, -STEP.thick), y0: g.y0 + low, y1: g.y0 + top, u0: s1 / rh.bay, u1: s0 / rh.bay, v0: low / rh.floor, v1: top / rh.floor, nx: -nx, nz: -nz });
  }
  return out;
}
/** What finishes it, into the trim T: the sides of the steps, their caps, the window and the beam. col: the wall's [r, g, b]. Returns what it drew */
export function stepTrim(T, g, col, id) {
  const l = Math.hypot(g.c.x - g.a.x, g.c.z - g.a.z), tx = (g.c.x - g.a.x) / l, tz = (g.c.z - g.a.z) / l, nx = -tz, nz = tx, rise = g.apex.y - g.y0, L = stepsOf(l, rise), at = (s, o, y) => [g.a.x + tx * s + nx * o, g.y0 + y, g.a.z + tz * s + nz * o];
  const F = [nx, 0, nz], B = [-nx, 0, -nz], C = STEP.cap, th = STEP.thick;
  const box = (s0, s1, o0, o1, y0, y1, c) => {
    quad(T, [at(s0, o1, y0), at(s1, o1, y0), at(s1, o1, y1), at(s0, o1, y1)], F, c); quad(T, [at(s1, o0, y0), at(s0, o0, y0), at(s0, o0, y1), at(s1, o0, y1)], B, c); quad(T, [at(s0, o1, y1), at(s1, o1, y1), at(s1, o0, y1), at(s0, o0, y1)], [0, 1, 0], c); quad(T, [at(s0, o0, y0), at(s1, o0, y0), at(s1, o1, y0), at(s0, o1, y0)], [0, -1, 0], c);
    quad(T, [at(s0, o0, y0), at(s0, o1, y0), at(s0, o1, y1), at(s0, o0, y1)], [-tx, 0, -tz], c); quad(T, [at(s1, o1, y0), at(s1, o0, y0), at(s1, o0, y1), at(s1, o1, y1)], [tx, 0, tz], c);
  };
  L.forEach((q, i) => {
    const e = C.out; box(q.s0 - e * (i === 0 || L[i - 1].top < q.top), q.s1 + e * (i === L.length - 1 || L[i + 1].top < q.top), -th - e, e, q.top, q.top + C.h, STONE);
    const p = i ? L[i - 1].top + C.h : 0, r = i < L.length - 1 ? L[i + 1].top + C.h : 0;      // (its sides, as far as they stand over the step next to it)
    if (p < q.top) quad(T, [at(q.s0, -th, p), at(q.s0, 0, p), at(q.s0, 0, q.top), at(q.s0, -th, q.top)], [-tx, 0, -tz], col); if (r < q.top) quad(T, [at(q.s1, 0, r), at(q.s1, -th, r), at(q.s1, -th, q.top), at(q.s1, 0, q.top)], [tx, 0, tz], col);
  });
  const W = STEP.window, y = Math.max(0.35, rise * 0.34), window = rise > 1.5; if (window) {
    const m = l / 2, pane = (a, b, y0, y1, o, c) => quad(T, [at(m + a, o, y0), at(m + b, o, y0), at(m + b, o, y1), at(m + a, o, y1)], F, c), h = Math.min(W.tall, (rise - y) / 2.6);
    pane(-W.half, W.half, y, y + 2 * h, 0.015, WHITE); pane(-W.half + 0.07, W.half - 0.07, y + 0.07, y + 2 * h - 0.07, 0.025, GLASS); pane(-0.018, 0.018, y + 0.07, y + 2 * h - 0.07, 0.032, WHITE); pane(-W.half + 0.07, W.half - 0.07, y + h - 0.018, y + h + 0.018, 0.032, WHITE); box(m - W.half - 0.08, m + W.half + 0.08, 0, 0.07, y - 0.08, y, STONE);
  }
  const beam = pick(id, 251) < 0.6; if (beam) { const m = l / 2, r = STEP.beam.r, yb = rise - 0.12; box(m - r, m + r, 0, STEP.beam.out, yb, yb + 2 * r, WOOD); }
  return { steps: L.length, window, beam };
}
