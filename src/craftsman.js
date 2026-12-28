// The Pacific Northwest (Seattle, Portland, Vancouver): the craftsman bungalow. A low roof that reaches far out, held up at the gables by wooden
// brackets, the ends of its rafters showing under the eaves, and a porch whose roof stands on tapered wooden posts on piers of stone or brick.
// Pure: which houses, and the wood itself, into the trim (housetrim.js, dressview.js draw with it). tests/craftsman.accuracy.test.js.
import { block, quad } from './trim.js';
import { pick } from './facade.js';
import { builtIn } from './region.js';

export const CRAFT = { leg: 0.72, wood: 0.07, wall: 0.03, under: 0.1, least: 0.3, wide: 7.5, in: 0.32, tail: { every: 0.75, w: 0.045, h: 0.13, back: 0.03 } };      // m: how far a bracket reaches down the wall; half as thick; off the wall; under the roof; no brackets where the roof reaches out less; from this width of gable on two more; in from its corners; the rafters
export const PIER = { w: 0.42, up: 0.42, top: 0.2, foot: 0.29, cap: 0.07 };      // m: a pier of the porch, how much of the way up to the beam it takes; the post on it: how wide at its top and at its foot; the slab between the two
const STONES = [[0.27, 0.25, 0.225], [0.22, 0.215, 0.21], [0.3, 0.13, 0.085], [0.25, 0.1, 0.07], [0.33, 0.31, 0.28]];
/** A face that is seen from the side its normal points to, whichever way round its corners are given */
function face(T, [a, b, c, d], n, col) {
  const u = [0, 1, 2].map((i) => c[i] - a[i]), v = [0, 1, 2].map((i) => d[i] - b[i]), s = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2]; quad(T, s >= 0 ? [a, b, c, d] : [d, c, b, a], n, col);
}
/** Is this house one? */
export const craftOf = (b, look, climate) => look.style === 'house' && look.kind !== 'garage' && !look.shopfront && pick(b.id, 290) < (builtIn(climate).craft || 0);
/** The stone or brick of its piers */
export const stoneOf = (id) => STONES[Math.floor(pick(id, 291) * STONES.length)];

/** The brackets in one gable: g { a, c, y0, apex } of a pitchedRoof, over: how far the roof reaches past that wall. -> [{ x, y, z, nx, nz }]: at the wall, right under the roof */
export function bracketsAt(g, over) {
  const l = Math.hypot(g.c.x - g.a.x, g.c.z - g.a.z), rh = g.apex.y - g.y0; if (over < CRAFT.least || l < 3 || rh < 0.5) return [];
  const ux = (g.c.x - g.a.x) / l, uz = (g.c.z - g.a.z) / l, s = l / 2 - CRAFT.in, at = l >= CRAFT.wide ? [-s, -s / 2, 0, s / 2, s] : [-s, 0, s];
  return at.map((o) => ({ x: g.a.x + ux * (l / 2 + o), y: g.y0 + rh * (1 - Math.abs(o) / (l / 2)) - CRAFT.under, z: g.a.z + uz * (l / 2 + o), nx: -uz, nz: ux }));
}
/** One of them: a beam under the roof, a leg on the wall and a strut between the two. y: the top of its beam */
export function bracket(T, { x, y, z, nx, nz }, over, col) {
  const w = CRAFT.wood, tx = nz, tz = -nx, L = over - 0.1, down = Math.min(CRAFT.leg, L * 1.4), at = (s, o, v) => [x + tx * s + nx * o, y + v, z + tz * s + nz * o];
  block(T, x + nx * (L / 2), z + nz * (L / 2), tx, tz, w, L / 2, y - 2 * w, y, col); block(T, x + nx * (CRAFT.wall + w), z + nz * (CRAFT.wall + w), tx, tz, w, w, y - 2 * w - down, y - 2 * w, col);
  const o1 = L - 2 * w, y1 = -2 * w, o0 = CRAFT.wall + 2 * w, y0 = -2 * w - down + 0.08, t = w * 1.3, dark = col.map((v) => v * 0.7);
  for (const k of [-1, 1]) { const P = [at(w * 0.8 * k, o0, y0), at(w * 0.8 * k, o0, y0 + t * 1.6), at(w * 0.8 * k, o1 - t * 1.6, y1), at(w * 0.8 * k, o1, y1)]; face(T, P, [tx * k, 0, tz * k], col); }
  const m = Math.hypot(o1 - o0, y1 - y0), dn = (y1 - y0) / m, out = (o1 - o0) / m; face(T, [at(-w * 0.8, o0, y0), at(w * 0.8, o0, y0), at(w * 0.8, o1, y1), at(-w * 0.8, o1, y1)], [nx * dn, -out, nz * dn], dark);
}
/** The ends of the rafters under one eave: from A along (ux, uz), the run t0..t1 of it, the wall `over` m behind it, falling outward by k. -> how many */
export function rafters(T, { A, ux, uz, nx, nz, t0, t1, over, k }, col) {
  const { every, w, h, back } = CRAFT.tail, n = Math.max(1, Math.round((t1 - t0 - 0.4) / every)), from = -over + back, to = -0.02, y = (o) => -o * k - 0.05, dark = col.map((v) => v * 0.7);
  for (let i = 0; i <= n; i++) {
    const t = t0 + 0.2 + ((t1 - t0 - 0.4) * i) / n, at = (s, o, v) => [A.x + ux * (t + s) + nx * o, A.y + v, A.z + uz * (t + s) + nz * o];
    for (const q of [-1, 1]) face(T, [at(w * q, from, y(from) - h), at(w * q, to, y(to) - h), at(w * q, to, y(to)), at(w * q, from, y(from))], [ux * q, 0, uz * q], col);
    face(T, [at(-w, from, y(from) - h), at(w, from, y(from) - h), at(w, to, y(to) - h), at(-w, to, y(to) - h)], [0, -1, 0], dark);
  } return n + 1;
}
/** One post of its porch, from y0 (the deck) up to y1 (the beam): a pier with a slab on it, and a wooden post that gets thinner. P: the pen of dressview.js; box: [x0, x1, z0, z1] of the pier */
export function pier(P, [a, b, c, e], y0, y1, stone, trim) {
  const x = (a + b) / 2, z = (c + e) / 2, w = b - a, ym = y0 + (y1 - y0) * PIER.up, r0 = PIER.foot / 2, r1 = PIER.top / 2;
  P.box(x, y0, z, w, ym - y0, w, stone); P.box(x, ym, z, w + 0.08, PIER.cap, w + 0.08, [0.36, 0.35, 0.33], { under: true }); const f = ym + PIER.cap;
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const at = (r, s, y) => [x + nx * r + nz * r * s, y, z + nz * r - nx * r * s]; P.face([at(r0, -1, f), at(r0, 1, f), at(r1, 1, y1), at(r1, -1, y1)], [nx, 0, nz], trim); }
  P.box(x, y1 - 0.09, z, 2 * r1 + 0.1, 0.09, 2 * r1 + 0.1, trim, { under: true });
}
