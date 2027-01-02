// Draws what dressing.js puts on the sidewalks. Each thing is built from boxes, discs and shrubs where it stands, on
// the ground as it slopes, and everything within a 64 m square is one mesh, so only the squares in view and near
// enough to make out are drawn. The colours are in the corners: the caller brings the material (the buildings' trim).
import * as THREE from '../vendor/three.module.min.js';
import { stoopParts, porchParts, PORCH, KIT } from './dressing.js';
import { COURT } from './courtyards.js';
import { PAINTED, SHAPES, inkMatter } from './closeup.js';
import { clothe, put } from './matter.js';
import { pier } from './craftsman.js';

export const TILE = 64;                  // metres: a square's side
const WOOD = [0.24, 0.12, 0.055], IRON = [0.035, 0.036, 0.04], STONE = [0.42, 0.40, 0.36], LEAF = [0.045, 0.105, 0.03], SOIL = [0.05, 0.035, 0.025], STEEL = [0.36, 0.37, 0.39];
const CLOTH = [[0.36, 0.03, 0.03], [0.02, 0.13, 0.08], [0.03, 0.07, 0.2], [0.62, 0.56, 0.44], [0.55, 0.3, 0.04]], BLOOM = [[0.62, 0.03, 0.05], [0.7, 0.2, 0.34], [0.75, 0.72, 0.68], [0.7, 0.42, 0.02], [0.26, 0.09, 0.5]], PAPER = [[0.42, 0.03, 0.02], [0.02, 0.08, 0.28], [0.52, 0.33, 0.02], [0.02, 0.15, 0.07], [0.5, 0.5, 0.48]];
const FRUIT = [[0.5, 0.03, 0.02], [0.62, 0.22, 0.01], [0.12, 0.26, 0.02], [0.6, 0.42, 0.03], [0.2, 0.02, 0.08]];
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const pick = (list, k) => list[Math.floor((((k % 1) + 1) % 1) * list.length)];

export const newBatch = () => ({ pos: [], nor: [], col: [], idx: [], bushes: [] });       // bushes: leaves.js grows leaves over the ones near you

// one thing's own axes: x along the wall, y up, z out to the street
function pen(T, q, land) {
  const ground = q.y === undefined ? land : () => q.y;      // (what stands level on a slope)
  const c = Math.cos(q.yaw), s = Math.sin(q.yaw);
  const face = (P, n, col) => {
    const o = T.pos.length / 3;
    for (const p of P) { const x = q.x + p[0] * c + p[2] * s, z = q.z - p[0] * s + p[2] * c; T.pos.push(x, ground(x, z) + (q.up || 0) + p[1], z); T.nor.push(n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c); T.col.push(col[0], col[1], col[2]); }
    for (let i = 2; i < P.length; i++) T.idx.push(o, o + i - 1, o + i);
  };
  // corners [[x, y, z], the way it faces, colour] and the faces between them: for what is round, or changes colour on its way up
  const skin = (V, F) => {
    const o = T.pos.length / 3; for (const [p, n, col] of V) { const x = q.x + p[0] * c + p[2] * s, z = q.z - p[0] * s + p[2] * c; T.pos.push(x, ground(x, z) + (q.up || 0) + p[1], z); T.nor.push(n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c); T.col.push(...col); }
    for (const f of F) T.idx.push(o + f[0], o + f[1], o + f[2]);
  };
  const shade = (col, k) => [col[0] * k, col[1] * k, col[2] * k];
  // a box: middle x, foot y, middle z, size, colour; low: the foot of its sides is darker; under: draw its underside too
  const box = (x, y, z, w, h, d, col, { turn = 0, under = false, tilt = 0 } = {}) => {
    const ct = Math.cos(turn), st = Math.sin(turn), at = (i, j, k) => { const a = i * w / 2, b = k * d / 2; return [x + a * ct + b * st, y + (j ? h : 0) + b * tilt, z - a * st + b * ct]; }, N = (a, b) => [a * ct + b * st, 0, -a * st + b * ct];
    const tl = Math.hypot(1, tilt), up = [-st * tilt / tl, 1 / tl, -ct * tilt / tl];
    face([at(-1, 1, 1), at(1, 1, 1), at(1, 1, -1), at(-1, 1, -1)], up, col);
    face([at(-1, 0, 1), at(1, 0, 1), at(1, 1, 1), at(-1, 1, 1)], N(0, 1), shade(col, 0.86)); face([at(1, 0, -1), at(-1, 0, -1), at(-1, 1, -1), at(1, 1, -1)], N(0, -1), shade(col, 0.86));
    face([at(1, 0, 1), at(1, 0, -1), at(1, 1, -1), at(1, 1, 1)], N(1, 0), shade(col, 0.92)); face([at(-1, 0, -1), at(-1, 0, 1), at(-1, 1, 1), at(-1, 1, -1)], N(-1, 0), shade(col, 0.92));
    if (under) face([at(-1, 0, -1), at(1, 0, -1), at(1, 0, 1), at(-1, 0, 1)], up.map((v) => -v), shade(col, 0.6));
  };
  // a round one: a drum or, with r1, a cone; lid on top
  const drum = (x, y, z, r, h, col, n = 8, r1 = r) => {
    const P = (a, k, yy) => [x + Math.cos(a) * k, yy, z + Math.sin(a) * k], sl = (r - r1) / Math.max(h, 1e-6), l = Math.hypot(1, sl);
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, m = (a + b) / 2, nn = [Math.cos(m) / l, sl / l, Math.sin(m) / l]; face(r1 < 1e-3 ? [P(b, r, y), P(a, r, y), [x, y + h, z]] : [P(b, r, y), P(a, r, y), P(a, r1, y + h), P(b, r1, y + h)], nn, shade(col, 0.82 + 0.16 * (i % 2))); }
    if (r1 >= 1e-3) face(Array.from({ length: n }, (_, i) => P(-(i / n) * 6.2832, r1, y + h)), [0, 1, 0], col);
  };
  // a wheel standing along x: two flat rings back to back are plenty at this size
  const ring = (x, y, z, r, w, col, n = 16) => { for (const k of [1, -1]) for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832 * k, b = ((i + 1) / n) * 6.2832 * k, P = (t, q2) => [x + Math.cos(t) * q2, y + Math.sin(t) * q2, z + k * 0.012]; face([P(a, r - w), P(a, r), P(b, r), P(b, r - w)], [0, 0, k], col); } };
  // a bar from a to b in the x-y plane
  const bar = (a, b, w, col, z = 0) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2; for (const k of [1, -1]) face([[a[0] - nx * k, a[1] - ny * k, z + k * 0.014], [b[0] - nx * k, b[1] - ny * k, z + k * 0.014], [b[0] + nx * k, b[1] + ny * k, z + k * 0.014], [a[0] + nx * k, a[1] + ny * k, z + k * 0.014]], [0, 0, k], col); };
  // a rounded bush, r wide and h high: in at the foot and dark there, widest at the waist, light on top. No two rings line up
  const mound = (x, y, z, r, h, col, n, rows) => {
    const V = [], F = []; rows.forEach(([k, up, light], j) => { for (let i = 0; i < n; i++) { const a = (i + j * 0.5) / n * 6.2832, w = r * k * (0.94 + 0.12 * ((i * 7 + j * 3) % 4) / 3), t = (up - 0.35) * 1.5, l = Math.hypot(1, t); V.push([[x + Math.cos(a) * w, y + h * up, z + Math.sin(a) * w], [Math.cos(a) / l, t / l, Math.sin(a) / l], shade(col, light)]); } });
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; F.push([a, a + n, b], [b, a + n, b + n]); }
    const o = (rows.length - 1) * n, top = V.length; V.push([[x, y + h, z], [0, 1, 0], shade(col, 1.2)]); for (let i = 0; i < n; i++) F.push([o + i, top, o + (i + 1) % n]); skin(V, F);
  };
  // an apple or an orange in a crate: the upper half of a ball in 13 triangles, shaded round (what is under it nobody sees)
  const fruit = (x, y, z, r, col) => {
    const V = [], F = [], n = 5; for (const [k, up] of [[1, 0.05], [0.66, 0.76]]) for (let i = 0; i < n; i++) { const a = (i + up * 0.66) / n * 6.2832 + x * 9; V.push([[x + Math.cos(a) * r * k, y + r * up, z + Math.sin(a) * r * k], [Math.cos(a) * k, up + 0.1, Math.sin(a) * k].map((v) => v / Math.hypot(k, up + 0.1)), shade(col, up < 0.5 ? 0.5 : 1.12)]); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push([i, n + i, j], [j, n + i, n + j]); } for (let i = 2; i < n; i++) F.push([n, n + i, n + i - 1]); skin(V, F);
  };
  // blooms: flowers on top, of one colour, each five petals
  const shrub = (x, y, z, r, k, bloom = null) => {
    const wx = q.x + x * c + z * s, wz = q.z - x * s + z * c; T.bushes.push([wx, ground(wx, wz) + (q.up || 0) + y, wz, r, ...shade(LEAF, 1 + 0.6 * k)]);
    // (five petals open to the outside, on the leaves)
    if (bloom) for (let i = 0; i < 9; i++) { const a = i * 2.4 + k * 6, up = 1 - i * 0.085, o = Math.sqrt(1 - up * up), n = [Math.cos(a) * o, up, Math.sin(a) * o], m = [x + n[0] * r * 1.16, y + r * (0.76 + 1.0 * up), z + n[2] * r * 1.16], u = [-Math.sin(a), 0, Math.cos(a)], v = [-Math.cos(a) * up, o, -Math.sin(a) * up], h = 0.036 + 0.012 * ((k * 11 * (i + 1)) % 1);
      face(Array.from({ length: 5 }, (_, j) => { const t = -j * 1.2566; return m.map((p, q2) => p + (u[q2] * Math.cos(t) + v[q2] * Math.sin(t)) * h); }), n, shade(bloom, 0.75 + 0.5 * ((k * 7 * (i + 1)) % 1))); }
    mound(x, y, z, r, r * 1.5, shade(LEAF, 1 + 0.6 * k), 6, [[0.72, 0, 0.45], [1, 0.42, 0.9], [0.7, 0.84, 1.15]]);
  };
  // a small one in a flower bed: one drum and four flowers, for there are hundreds of them
  const tuft = (x, y, z, r, k, bloom = null) => {
    leaf(x, y, z, r, k); mound(x, y, z, r, r * 1.3, shade(LEAF, 0.95 + 0.6 * k), 6, [[0.8, 0, 0.45], [0.95, 0.7, 1]]);
    if (bloom) for (let i = 0; i < 4; i++) { const a = i * 1.7 + k * 6, u = r * (0.25 + 0.2 * (i % 2)), h = 0.075, m = [x + Math.cos(a) * u, y + r * 1.3 - 0.42 * u + 0.045, z + Math.sin(a) * u]; face([[m[0] - h, m[1], m[2]], [m[0], m[1], m[2] + h], [m[0] + h, m[1], m[2]], [m[0], m[1], m[2] - h]], [0, 1, 0], shade(bloom, 0.75 + 0.5 * ((k * 7 * (i + 1)) % 1))); }
  };
  // leaves alone, for a clipped hedge: near you they grow out of the plain box
  const leaf = (x, y, z, r, k) => { const wx = q.x + x * c + z * s, wz = q.z - x * s + z * c; T.bushes.push([wx, ground(wx, wz) + (q.up || 0) + y, wz, r, ...shade(LEAF, 1 + 0.6 * k)]); };
  // a square pole from a to b, any way it likes; its ends stay open
  const strut = (a, b, w, col, w2 = w) => {
    const d = a.map((v, i) => b[i] - v), l = Math.hypot(...d) || 1, D = d.map((v) => v / l), cross = (p, r) => [p[1] * r[2] - p[2] * r[1], p[2] * r[0] - p[0] * r[2], p[0] * r[1] - p[1] * r[0]], unit = (p) => { const n = Math.hypot(...p) || 1; return p.map((v) => v / n); };
    const U = unit(cross(Math.abs(D[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], D)), W = cross(D, U), P = (o, i, k, h) => o.map((v, c) => v + (U[c] * i + W[c] * k) * h / 2);
    for (const [i, k, j, m, n] of [[1, -1, 1, 1, U], [1, 1, -1, 1, W], [-1, 1, -1, -1, U.map((v) => -v)], [-1, -1, 1, -1, W.map((v) => -v)]]) face([P(a, i, k, w), P(a, j, m, w), P(b, j, m, w2), P(b, i, k, w2)], n, shade(col, 0.86 + 0.14 * Math.abs(n[1])));
  };
  // what came so far is what a finer shape covers (closeup.js); what follows, earth and leaves, stays
  const hard = () => { T.hard = T.pos.length / 3; };
  return { box, drum, ring, bar, fruit, shrub, tuft, face, leaf, skin, strut, hard };
}

const PALE = [0.62, 0.61, 0.57];
// what hangs in a shelter's case, on both sides: a sun over hills, a board on a ramp or a cup of coffee, in three colours
const POSTERS = [[[0.62, 0.3, 0.03], [0.36, 0.05, 0.03], [0.75, 0.68, 0.5]], [[0.03, 0.17, 0.24], [0.62, 0.33, 0.03], [0.7, 0.7, 0.66]], [[0.45, 0.4, 0.32], [0.12, 0.05, 0.03], [0.6, 0.12, 0.04]]];
export const posterOf = (q) => Math.floor(((((q.k || 0) * 13 + (q.x || 0) * 0.37 + (q.z || 0) * 0.71) % 1) + 1) % 1 * POSTERS.length);      // each stop has its own
function poster(P, q) {
  const n = posterOf(q), [back, dark, light] = POSTERS[n];
  for (const s of [1, -1]) {
    const X = (d) => -1.62 + s * (0.031 + d * 0.002), at = (L, d, c) => P.face(L.map(([u, y]) => [X(d), 0.36 + y * 1.7, -s * u * 0.25]), [s, 0, 0], c), R = (u0, y0, u1, y1, d, c) => at([[u0, y0], [u1, y0], [u1, y1], [u0, y1]], d, c);
    const disc = (u, y, r, d, c) => at(Array.from({ length: 12 }, (_, i) => [u + Math.cos(i * 0.5236) * r, y + Math.sin(i * 0.5236) * r * 0.147]), d, c);
    const land = (L, y0, d, c) => { for (let i = 1; i < L.length; i++) at([[L[i - 1][0], y0], [L[i][0], y0], L[i], L[i - 1]], d, c); };       // hills: strips up from a line, for a face has to bulge
    R(-1, 0, 1, 1, 0, back);
    if (n === 0) { disc(0.1, 0.62, 0.55, 1, light); land([[-1, 0.36], [-0.5, 0.5], [-0.1, 0.4], [0.45, 0.56], [1, 0.42]], 0.18, 2, dark); }
    else if (n === 1) { land([[-1, 0.25], [0, 0.29], [0.6, 0.42], [1, 0.62]], 0.2, 1, light); at([[-0.55, 0.6], [0.5, 0.72], [0.47, 0.755], [-0.58, 0.635]], 2, dark); disc(-0.28, 0.595, 0.1, 3, light); disc(0.32, 0.665, 0.1, 3, light); }
    else { at([[-0.45, 0.28], [0.35, 0.28], [0.5, 0.56], [-0.6, 0.56]], 1, light); R(-0.75, 0.24, 0.65, 0.265, 1, dark); for (const u of [-0.3, 0, 0.3]) at([[u - 0.05, 0.6], [u + 0.03, 0.6], [u + 0.1, 0.72], [u + 0.02, 0.72]], 1, light); }
    R(-0.8, 0.07, 0.8, 0.12, 3, light); R(-0.5, 0.86, 0.5, 0.92, 3, n === 1 ? dark : light);
  }
}

// What shines after dark: its color, and 2 more to say so (litTrim in render.js takes that off again)
export const LIT = 2, lit = (c) => [c[0] + LIT, c[1] + LIT, c[2] + LIT];
const VEND = [[0.62, 0.62, 0.6], [0.45, 0.03, 0.03], [0.02, 0.09, 0.32], [0.62, 0.62, 0.6], [0.03, 0.03, 0.035]], CANS = [[0.6, 0.04, 0.04], [0.75, 0.72, 0.66], [0.05, 0.2, 0.5], [0.1, 0.35, 0.12], [0.7, 0.4, 0.05], [0.12, 0.07, 0.04], [0.75, 0.6, 0.1]];
// (paras, the gray volcanic stone of Bali, and its soft red brick)
const PARAS = { stone: [0.27, 0.26, 0.245], dark: [0.15, 0.145, 0.14], brick: [0.36, 0.13, 0.075], deep: [0.3, 0.1, 0.06] };
function cords(P, [a, b], w, c) {      // a cord, flat, seen from both sides: across it is x where it stands up, y where it lies
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], up = Math.abs(d[0]) < 1e-6, o = up ? [w / 2, 0, 0] : [0, w / 2, 0], q = [[a[0] - o[0], a[1] - o[1], a[2]], [a[0] + o[0], a[1] + o[1], a[2]], [b[0] + o[0], b[1] + o[1], b[2]], [b[0] - o[0], b[1] - o[1], b[2]]], n = [o[1] * d[2], -o[0] * d[2], o[0] * d[1] - o[1] * d[0]], l = Math.hypot(...n) || 1, N = n.map((v) => v / l); P.face(q, N, c); P.face([...q].reverse(), N.map((v) => -v), c);
}
// a net from post to post, W m to each side, high at the posts and lower in the middle
function lowNet(P, W, high, low) {
  const cord = [0.03, 0.033, 0.03], tape = [0.66, 0.66, 0.63], y = (x) => low + (high - low) * (Math.abs(x) / W), n = Math.round(W * 10), m = 8, at = (i, k) => -W + (2 * W * i) / k; for (const s of [-1, 1]) P.drum(s * W, 0, 0, 0.045, high + 0.03, [0.03, 0.07, 0.05]);
  for (let i = 1; i < n; i++) cords(P, [[at(i, n), 0.02, 0], [at(i, n), y(at(i, n)) - 0.05, 0]], 0.012, cord); for (let j = 0; j < 5; j++) cords(P, [[-W, 0.06 + j * 0.16, 0], [W, 0.06 + j * 0.16, 0]], 0.012, cord);
  for (let i = 0; i < m; i++) { const a = at(i, m), b = at(i + 1, m); P.strut([a, y(a) - 0.025, 0], [b, y(b) - 0.025, 0], 0.055, tape); } P.box(0, 0.01, 0, 0.05, low - 0.03, 0.012, tape, { under: true });
}
// a goal, its mouth to +z: two posts and a bar, the net falling to the back
function goalOf(P, W, H, D, top, t, mesh) {
  const w = [0.68, 0.68, 0.66], c = [0.5, 0.5, 0.49], f = D - t / 2, b = -D + 0.04; for (const s of [-1, 1]) { P.box(s * W, 0, f, t, H, t, w); P.strut([s * W, H - t / 2, f], [s * W, H - t / 2, f - top], 0.04, w); P.strut([s * W, H - t / 2, f - top], [s * W, 0.03, b], 0.04, w); P.strut([s * W, 0.03, f], [s * W, 0.03, b], 0.04, w); } P.box(0, H, f, W * 2 + t, t, t, w, { under: true }); P.strut([-W, 0.03, b], [W, 0.03, b], 0.04, w);
  const n = Math.round((2 * W) / mesh), m = Math.round(H / mesh), at = (i) => -W + (2 * W * i) / n, back = (y) => b + ((f - top - b) * y) / H; for (let i = 1; i < n; i++) { cords(P, [[at(i), 0.03, b], [at(i), H, f - top]], 0.012, c); cords(P, [[at(i), H, f - top], [at(i), H, f]], 0.012, c); }
  for (let j = 1; j < m; j++) { const y = j * mesh, z = back(y); cords(P, [[-W, y, z], [W, y, z]], 0.012, c); for (const s of [-1, 1]) P.strut([s * W, y, f], [s * W, y, z], 0.012, c); } for (const s of [-1, 1]) for (let i = 1; i < 2 * D / mesh; i++) { const z = f - i * mesh; if (z <= b) break; P.strut([s * W, 0.03, z], [s * W, Math.min(H, ((z - b) / (f - top - b)) * H), z], 0.012, c); }
}
const DRAW = {
  // front doors and yards (gardens.js)
  stoop(P, k, q) {
    const c = k < 0.45 ? STONE : k < 0.75 ? q.col.map((v) => v * 0.8 + 0.04) : [0.3, 0.29, 0.27];
    stoopParts(q).forEach((p, i) => { const [a, b, z0, z1] = p.box, w = Math.abs(b - a); P.box((a + b) / 2, 0, (z0 + z1) / 2, w, p.h, z1 - z0, i > 2 ? c : STONE.map((v) => v * (1 - 0.06 * i))); });
    // a thin iron rail up one side of some
    if (k > 0.6) { const x = (q.w || KIT.stoop.w) / 2 - 0.12, h = KIT.stoop.h + 0.1; for (const z of [-0.5, 0.05, 0.55]) P.box(x, h, z, 0.03, 0.62, 0.03, IRON); P.box(x, h + 0.62, 0.02, 0.045, 0.03, 1.2, IRON); }
  },
  porch(P, k, q) {
    const trim = k < 0.65 ? PALE : k < 0.85 ? q.col.map((v) => v * 0.9 + 0.05) : WOOD, deck = k * 5 % 1 < 0.5 ? [0.27, 0.27, 0.27] : [0.3, 0.2, 0.13], h = KIT.porch.h, w0 = q.w || KIT.porch.w, W = w0 / 2, z0 = -KIT.porch.d / 2, front = KIT.porch.d / 2 - 0.6, y1 = q.top || h + PORCH.room, y0 = y1 - PORCH.drop;
    const deep = q.y === undefined ? 0 : q.drop + 0.12;      // (on a slope it goes down to the lowest ground under it)
    for (const p of porchParts(q)) {
      const [a, b, c, e] = p.box, x = (a + b) / 2, z = (c + e) / 2, w = b - a, d = e - c;
      if (p.what === 'deck') { P.box(x, -deep, z - 0.03, w - 0.06, h - 0.06 + deep, d - 0.06, trim.map((v) => v * 0.45)); P.box(x, h - 0.06, z, w, 0.06, d, deck, { under: true }); }
      else if (p.what === 'step') P.box(x, -deep, z, w, p.h + deep, d, deck.map((v) => v * 0.95));
      else if (p.what === 'post' && q.craft) pier(P, p.box, h, y0 - 0.1, q.craft, trim);
      else if (p.what === 'post') { P.box(x, h, z, w, y0 - h - 0.1, d, trim); P.box(x, h, z, w + 0.05, 0.12, d + 0.05, trim); }
      else {
        // a railing: top and bottom bars, and thin uprights with air between them
        const L = Math.max(w, d), n = Math.max(2, Math.round(L / 0.16)), on = w > d; P.box(x, h + 0.79, z, on ? w : 0.09, 0.06, on ? 0.09 : d, trim, { under: true }); P.box(x, h + 0.1, z, on ? w : 0.05, 0.05, on ? 0.05 : d, trim);
        for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n - 0.5) * L; if (on) P.bar([x + t, h + 0.14], [x + t, h + 0.8], 0.035, trim, z); else for (const s of [-1, 1]) P.face([[x + s * 0.012, h + 0.14, z + t + s * 0.018], [x + s * 0.012, h + 0.14, z + t - s * 0.018], [x + s * 0.012, h + 0.8, z + t - s * 0.018], [x + s * 0.012, h + 0.8, z + t + s * 0.018]], [s, 0, 0], trim); }
      }
    }
    // the beam on the posts and the roof over it, falling to the front, a little past the edge all round
    P.box(0, y0 - 0.12, front - 0.13, w0 - 0.06, 0.16, 0.16, trim, { under: true });
    const X = W + 0.12, zf = front + 0.2, tar = q.iron || (k * 9 % 1 < 0.5 ? [0.075, 0.07, 0.07] : [0.12, 0.075, 0.055]), t = 0.1, yf = y0 - 0.02, n = Math.hypot(y1 - yf, zf - z0), N = [0, (zf - z0) / n, (y1 - yf) / n];
    P.face([[-X, yf + t, zf], [X, yf + t, zf], [X, y1, z0], [-X, y1, z0]], N, tar); P.face([[-X, y1 - t, z0], [X, y1 - t, z0], [X, yf, zf], [-X, yf, zf]], N.map((v) => -v), trim.map((v) => v * 0.6)); P.face([[-X, yf, zf], [X, yf, zf], [X, yf + t, zf], [-X, yf + t, zf]], [0, 0, 1], trim);
    P.face([[X, yf, zf], [X, y1 - t, z0], [X, y1, z0], [X, yf + t, zf]], [1, 0, 0], trim); P.face([[-X, y1 - t, z0], [-X, yf, zf], [-X, yf + t, zf], [-X, y1, z0]], [-1, 0, 0], trim);
    // iron cast like lace, hanging from the beam (downunder.js)
    if (q.lace) { const n = Math.round((w0 - 0.2) / 0.25), s = (w0 - 0.2) / n, y = y0 - 0.12, zl = front - 0.06; P.box(0, y - 0.13, zl, w0 - 0.2, 0.018, 0.012, trim); for (let i = 0; i < n; i++) { const a = -(w0 - 0.2) / 2 + i * s, m = a + s / 2, e = a + s; for (const [p, r] of [[[a, y], [a, y - 0.17]], [[a, y - 0.15], [m, y - 0.29]], [[m, y - 0.29], [e, y - 0.15]], [[a, y], [m, y - 0.12]], [[m, y - 0.12], [e, y]]]) P.bar(p, r, 0.02, trim, zl); } }
    // something to sit on: a chair or a swing's worth of bench by the wall, on the wider side of the door
    if (w0 > 4.2 && k * 13 % 1 < 0.6) { const s = (q.door || 0) > 0 ? -1 : 1, x = s * (W - 1.0), z = z0 + 0.42; P.box(x, h + 0.38, z, 1.1, 0.06, 0.48, WOOD, { under: true }); P.box(x, h + 0.44, z - 0.24, 1.1, 0.5, 0.05, WOOD); for (const i of [-0.5, 0.5]) P.box(x + i, h, z, 0.06, 0.4, 0.42, WOOD); }
  },
  gwall(P, k, q) { const c = k < 0.35 ? STONE : q.col; P.box(0, 0, 0, q.w, 0.46, 0.2, c.map((v) => v * 0.9)); P.box(0, 0.46, 0, q.w, 0.06, 0.24, STONE, { under: true }); },
  // red brick between piers and copings of gray stone, or plaster on some
  // plastered in the house's color, white or left as bare blocks (13 mm longer than it is, so no light shows at the joints); a coping, and on some of them iron spikes
  muro(P, k, q) {
    const bare = k > 0.8, c = bare ? [0.3, 0.29, 0.27] : k < 0.34 ? [0.6, 0.58, 0.52] : q.col || STONE, w = (q.w || KIT.muro.w) + 0.013, foot = shade(c, bare ? 0.85 : 0.55); P.box(0, 0, 0, w, 0.36, 0.16, foot); P.box(0, 0.36, 0, w, 1.62, 0.15, c);
    if (bare) for (let i = 1; i < 9; i++) P.face([[-w / 2, 0.2 * i + 0.19, 0.081], [w / 2, 0.2 * i + 0.19, 0.081], [w / 2, 0.2 * i + 0.205, 0.081], [-w / 2, 0.2 * i + 0.205, 0.081]], [0, 0, 1], [0.2, 0.195, 0.18]);
    P.box(0, 1.98, 0, w, 0.05, 0.2, bare ? [0.34, 0.33, 0.31] : STONE, { under: true }); if ((k * 7) % 1 < 0.45 && !bare) { P.box(0, 2.045, 0, w, 0.012, 0.012, IRON); const n = Math.max(2, Math.round(w / 0.16)); for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * w; P.face([[x - 0.009, 2.03, 0], [x + 0.009, 2.03, 0], [x, 2.1, 0]], [0, 0, 1], IRON); P.face([[x + 0.009, 2.03, 0], [x - 0.009, 2.03, 0], [x, 2.1, 0]], [0, 0, -1], IRON); } }
  },
  portao(P, k, q) {
    const w = q.w || KIT.portao.w, c = pick([[0.035, 0.07, 0.05], [0.05, 0.05, 0.055], [0.5, 0.5, 0.47], [0.12, 0.06, 0.035], [0.04, 0.07, 0.14], [0.2, 0.2, 0.2]], k * 11), H = 2.02, post = 0.09;
    for (const s of [-1, 1]) P.box(s * (w / 2 - post / 2), 0, 0, post, H, 0.12, c); P.box(0, H - 0.06, 0, w - 2 * post, 0.06, 0.06, c, { under: true }); P.box(0, 0.06, 0, w - 2 * post, 0.06, 0.06, c); const W = w - 2 * post, low = k < 0.45 ? H - 0.18 : 0.95;
    // sheet iron pressed in ribs, all the way up or with bars over it
    const n = Math.max(3, Math.round(W / 0.2)); for (const z of [1, -1]) for (let i = 0; i < n; i++) { const a = -W / 2 + (W * i) / n, b = a + W / n, o = 0.012 + 0.018 * (i % 2); P.face(z > 0 ? [[a, 0.12, o], [b, 0.12, o], [b, 0.12 + low, o], [a, 0.12 + low, o]] : [[b, 0.12, -o], [a, 0.12, -o], [a, 0.12 + low, -o], [b, 0.12 + low, -o]], [0, 0, z], shade(c, i % 2 ? 1.12 : 0.9)); }
    if (low < 1.5) { P.box(0, 0.12 + low, 0, W, 0.05, 0.05, c); const m = Math.max(4, Math.round(W / 0.13)); for (let i = 1; i < m; i++) P.box(-W / 2 + (W * i) / m, 0.17 + low, 0, 0.018, H - 0.23 - low, 0.018, c); }
    P.box((w > 2 ? 0 : 0.3) * w, 1.0, 0.045, 0.05, 0.14, 0.03, STEEL);
  },
  bwall(P, k, q) {
    const n = Math.max(1, Math.round(q.w / 1.9)), w = q.w / n, body = k < 0.55 ? PARAS.brick : q.col.map((v) => v * 0.92); P.box(0, 0, 0, q.w, 0.26, 0.28, PARAS.dark); P.box(0, 0.26, 0, q.w, 0.94, 0.17, body);
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const x = (i + 0.5) * w - q.w / 2, z = s * 0.092, F = (a, b, y0, y1, o, c) => { const L = [[a, y0, z + s * o], [b, y0, z + s * o], [b, y1, z + s * o], [a, y1, z + s * o]]; P.face(s > 0 ? L : L.reverse(), [0, 0, s], c); }; F(x - w / 2 + 0.24, x + w / 2 - 0.24, 0.42, 1.06, 0.006, PARAS.stone); F(x - w / 2 + 0.3, x + w / 2 - 0.3, 0.48, 1.0, 0.012, k < 0.55 ? PARAS.deep : PARAS.brick); }
    P.box(0, 1.2, 0, q.w, 0.06, 0.24, PARAS.stone, { under: true }); P.box(0, 1.26, 0, q.w, 0.06, 0.3, PARAS.brick, { under: true }); P.box(0, 1.32, 0, q.w, 0.05, 0.18, PARAS.dark);
    for (let i = 0; i <= n; i++) { const x = Math.max(-q.w / 2 + 0.13, Math.min(q.w / 2 - 0.13, i * w - q.w / 2)); P.box(x, 0.26, 0, 0.26, 1.0, 0.27, PARAS.stone); P.box(x, 1.37, 0, 0.18, 0.09, 0.18, PARAS.stone); }
  },
  // half a mountain, cut clean down the side toward the path (q.s) and stepped on the other
  bgate(P, k, q) {
    const s = q.s || 1, X = KIT.bgate.w / 2; let y = 0;
    [[0.66, 0.34, 0.6, 'dark'], [0.56, 0.62, 0.46, 'brick'], [0.6, 0.09, 0.52, 'stone'], [0.46, 0.4, 0.4, 'brick'], [0.51, 0.08, 0.46, 'stone'], [0.36, 0.34, 0.33, 'brick'], [0.41, 0.07, 0.39, 'stone'], [0.25, 0.28, 0.26, 'brick'], [0.3, 0.06, 0.31, 'stone'], [0.14, 0.42, 0.17, 'stone']].forEach(([w, h, d, c], i) => { P.box(s * (X - w / 2), y, 0, w, h, d, PARAS[c], { under: i > 1 && c === 'stone' }); y += h; });
    for (const e of [-1, 1]) P.box(s * (X - 0.28), 0.5, e * 0.235, 0.26, 0.3, 0.04, PARAS.stone);
  },
  // flowers in a tray of palm leaf, laid down every morning
  offering(P, k) { P.box(0, 0.005, 0, 0.17, 0.025, 0.17, [0.2, 0.3, 0.08]); [[0.72, 0.5, 0.05], [0.62, 0.1, 0.16], [0.7, 0.66, 0.56], [0.36, 0.2, 0.5]].forEach((c, i) => P.box(((i % 2) - 0.5) * 0.075, 0.03, ((i >> 1) - 0.5) * 0.075, 0.055, 0.022, 0.055, c, { turn: k * 6 + i })); },
  // a tall foot of stone, a cloth round it, a wooden house on four posts under black palm thatch; three roofs on some
  shrine(P, k) {
    P.box(0, 0, 0, 0.9, 0.2, 0.9, PARAS.dark); P.box(0, 0.2, 0, 0.7, 0.12, 0.7, PARAS.brick); P.box(0, 0.32, 0, 0.5, 0.5, 0.5, PARAS.stone); P.box(0, 0.4, 0, 0.525, 0.24, 0.525, k < 0.5 ? [0.72, 0.5, 0.05] : [0.66, 0.65, 0.6], { under: true }); P.box(0, 0.82, 0, 0.62, 0.09, 0.62, PARAS.brick, { under: true });
    if (k >= 0.5) for (let i = 0; i < 6; i++) for (const s of [-1, 1]) if (i % 2 === (s > 0 ? 0 : 1)) { const a = -0.26 + i * 0.0875, y = s > 0 ? 0.4 : 0.52; for (const z of [-1, 1]) { const L = [[a, y, z * 0.266], [a + 0.0875, y, z * 0.266], [a + 0.0875, y + 0.12, z * 0.266], [a, y + 0.12, z * 0.266]]; P.face(z > 0 ? L : L.reverse(), [0, 0, z], [0.03, 0.03, 0.03]); const M = [[z * 0.266, y, -a], [z * 0.266, y, -a - 0.0875], [z * 0.266, y + 0.12, -a - 0.0875], [z * 0.266, y + 0.12, -a]]; P.face(z > 0 ? M : M.reverse(), [z, 0, 0], [0.03, 0.03, 0.03]); } }      // (black and white checks)
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.box(x * 0.23, 0.91, z * 0.23, 0.05, 0.5, 0.05, WOOD); P.box(0, 0.91, -0.1, 0.42, 0.42, 0.26, [0.34, 0.2, 0.07]); P.box(0, 0.99, 0.04, 0.2, 0.26, 0.02, [0.55, 0.36, 0.06]);
    let y = 1.36, r = 0.47; for (let i = 0; i < (k * 7 % 1 < 0.35 ? 3 : 1); i++) {
      const h = r * 0.8, c = [0.035, 0.032, 0.03], e = 0.1, t = i ? 0.1 : 0.05; P.box(0, y, 0, r * 2, e, r * 2, c, { under: true }); const B = [[-r, r], [r, r], [r, -r], [-r, -r]];
      B.forEach(([x, z], j) => { const [u, v] = B[(j + 1) % 4], m = Math.hypot(h, r), n = [((x + u) / 2 / r) * (h / m), r / m, ((z + v) / 2 / r) * (h / m)]; P.face([[x, y + e, z], [u, y + e, v], [u * t, y + e + h * (1 - t), v * t], [x * t, y + e + h * (1 - t), z * t]], n, c.map((q) => q * 1.5)); });
      y += e + h * (i || k * 7 % 1 < 0.35 ? 0.6 : 0.9); r *= 0.72;
    }
    P.box(0, y, 0, 0.09, 0.14, 0.09, PARAS.brick);
  },
  hedge(P, k, q) { P.box(0, 0, 0, q.w, 0.92, 0.52, LEAF.map((v) => v * (0.95 + 0.5 * k))); const n = Math.max(1, Math.round(q.w / 0.62)); for (let i = 0; i < n; i++) P.leaf(((i + 0.5) / n - 0.5) * q.w, 0.42 + 0.05 * (i % 2), 0.05 * (i % 2 ? 1 : -1), 0.42, k + 0.12 * (i % 2)); for (const e of [-1, 1]) P.leaf(e * (q.w / 2 - 0.12), 0.28, 0, 0.36, k); },
  picket(P, k, q) {
    const c = k < 0.7 ? PALE : WOOD, n = Math.max(3, Math.round(q.w / 0.17)); for (const y of [0.2, 0.62]) P.box(0, y, -0.02, q.w, 0.07, 0.03, c);
    for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * q.w, h = 0.82; P.face([[x - 0.045, 0.05, 0.012], [x + 0.045, 0.05, 0.012], [x + 0.045, h, 0.012], [x, h + 0.07, 0.012], [x - 0.045, h, 0.012]], [0, 0, 1], c); P.face([[x + 0.045, 0.05, -0.04], [x - 0.045, 0.05, -0.04], [x - 0.045, h, -0.04], [x, h + 0.07, -0.04], [x + 0.045, h, -0.04]], [0, 0, -1], c); }
  },
  // boards of one height, no two quite the same colour, two rails and posts on the yard's side (-z)
  fence(P, k, q) {
    const c = k < 0.35 ? [0.3, 0.19, 0.11] : k < 0.7 ? [0.27, 0.25, 0.22] : [0.38, 0.27, 0.16], n = Math.max(2, Math.round(q.w / 0.3)), w = q.w / n;
    for (let i = 0; i < n; i++) {
      const x = -q.w / 2 + (i + 0.5) * w, a = x - w / 2 + 0.008, b = x + w / 2 - 0.008, h = 1.62 + 0.03 * ((k * 53 * (i + 1)) % 1), m = c.map((v) => v * (0.76 + 0.48 * ((k * 29 * (i + 1)) % 1)));
      // (dark and damp at the foot, bleached toward the top, one edge in the shade of the next board: what tells it from a gray wall when it stands in the shade)
      const at = (top, l) => m.map((v, u) => (v * (top ? 1.25 : 0.6) + (top ? 0.012 * (u + 1) : 0)) * (l ? 0.62 : 1.08));
      for (const [z, n] of [[0.04, 1], [-0.02, -1]]) P.skin([[a, 0], [b, 0], [b, h], [a, h]].map(([x, y]) => [[x, y, z], [0, 0, n], at(y > 0, x === a)]), n > 0 ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]);
    }
    for (const y of [0.35, 1.3]) P.box(0, y, -0.04, q.w, 0.09, 0.04, c); for (const s of [-1, 1]) P.box(s * (q.w / 2 - 0.05), 0, -0.05, 0.1, 1.71, 0.1, c.map((v) => v * 0.9));
  },
  // boards, a door to the house (+z), a roof that falls to the back
  shed(P, k, q) {
    const c = pick([[0.25, 0.3, 0.27], [0.33, 0.22, 0.13], [0.42, 0.4, 0.35], [0.2, 0.26, 0.33]], k * 9.1), T = [0.55, 0.53, 0.48], w = q.w / 2, d = q.d / 2 - 0.05, h = 2.08, b = 1.9, dark = [0.11, 0.1, 0.1];
    P.face([[-w, 0, d], [w, 0, d], [w, h, d], [-w, h, d]], [0, 0, 1], c); P.face([[w, 0, -d], [-w, 0, -d], [-w, b, -d], [w, b, -d]], [0, 0, -1], c); P.face([[w, 0, d], [w, 0, -d], [w, b, -d], [w, h, d]], [1, 0, 0], c); P.face([[-w, 0, -d], [-w, 0, d], [-w, h, d], [-w, b, -d]], [-1, 0, 0], c);
    for (let i = 1; i < 8; i++) { const x = -w + i * q.w / 8; P.face([[x - 0.008, 0, d + 0.006], [x + 0.008, 0, d + 0.006], [x + 0.008, h, d + 0.006], [x - 0.008, h, d + 0.006]], [0, 0, 1], c.map((v) => v * 0.5)); }
    P.box(-0.35, 0.05, d + 0.015, 0.86, 1.72, 0.03, T); P.box(-0.35, 0.1, d + 0.03, 0.74, 1.62, 0.03, c.map((v) => v * 0.8)); P.box(-0.08, 0.85, d + 0.06, 0.03, 0.14, 0.03, IRON); P.box(0.62, 1.05, d + 0.015, 0.5, 0.5, 0.03, T); P.box(0.62, 1.1, d + 0.03, 0.4, 0.4, 0.02, [0.05, 0.07, 0.09]);
    const O = 0.13, y1 = h + 0.06 + O * 0.16, y0 = b + 0.06 - O * 0.16; P.face([[-w - O, y1, d + O], [w + O, y1, d + O], [w + O, y0, -d - O], [-w - O, y0, -d - O]], [0, 0.99, -0.15], dark); P.face([[-w - O, y0 - 0.07, -d - O], [w + O, y0 - 0.07, -d - O], [w + O, y1 - 0.07, d + O], [-w - O, y1 - 0.07, d + O]], [0, -0.99, 0.15], T.map((v) => v * 0.5));
    P.face([[-w - O, y1 - 0.07, d + O], [w + O, y1 - 0.07, d + O], [w + O, y1, d + O], [-w - O, y1, d + O]], [0, 0, 1], T); for (const s of [-1, 1]) { const F = [[s * (w + O), y1 - 0.07, d + O], [s * (w + O), y0 - 0.07, -d - O], [s * (w + O), y0, -d - O], [s * (w + O), y1, d + O]]; P.face(s > 0 ? F : F.reverse(), [s, 0, 0], T); }
  },
  // two posts, two lines, and what hangs on them
  wash(P, k, q) {
    const w = q.w / 2 - 0.05; for (const s of [-1, 1]) { P.box(s * w, 0, 0, 0.07, 1.84, 0.07, STEEL); P.box(s * w, 1.79, 0, 0.05, 0.04, 0.5, STEEL); }
    for (const z of [-0.22, 0.22]) { P.box(0, 1.82, z, q.w - 0.1, 0.008, 0.008, STONE); let x = -w + 0.25 + 0.2 * k; for (let i = 0; x < w - 0.5; i++) {
      const u = (k * 31 * (i + 1) + z) % 1, a = Math.abs(u), W = 0.35 + 0.5 * a, H = 0.45 + 0.65 * ((a * 7) % 1), c = a < 0.35 ? [0.62, 0.62, 0.6] : pick(CLOTH, a * 17), X = Math.min(w - 0.2, x + W); P.face([[x, 1.82 - H, z + 0.01], [X, 1.82 - H, z + 0.01], [X, 1.82, z + 0.005], [x, 1.82, z + 0.005]], [0, 0, 1], c); P.face([[X, 1.82 - H, z - 0.01], [x, 1.82 - H, z - 0.01], [x, 1.82, z - 0.005], [X, 1.82, z - 0.005]], [0, 0, -1], c); x = X + 0.12 + 0.3 * ((a * 11) % 1);
    } }
  },
  path(P, k, q) { const n = Math.max(1, Math.round(q.d / 1.1)), c = k < 0.5 ? STONE : [0.33, 0.25, 0.2]; for (let i = 0; i < n; i++) { const z = ((i + 0.5) / n - 0.5) * q.d, y = 0.025, h = q.d / n / 2 - 0.02; P.face([[-0.55, y, z + h], [0.55, y, z + h], [0.55, y, z - h], [-0.55, y, z - h]], [0, 1, 0], c.map((v) => v * (0.92 + 0.16 * ((k * 37 * (i + 1)) % 1)))); } },
  // plants in pots of every size along the wall, on crates and on the ground: nobody has a garden there, and everybody a green thumb
  pots(P, k) {
    const n = 5 + Math.floor(k * 3.99), pots = [[0.26, 0.1, 0.06], [0.3, 0.29, 0.27], [0.06, 0.07, 0.09], [0.34, 0.33, 0.31]]; for (let i = 0; i < n; i++) {
      const a = (k * 29 * (i + 1)) % 1, r = 0.075 + 0.055 * a, h = 0.12 + 0.14 * ((a * 7) % 1), x = -0.66 + (1.32 * (i + 0.5)) / n, up = (a * 13) % 1 < 0.3 ? 0.16 : 0, z = up ? -0.06 : (a - 0.5) * 0.1; if (up) P.box(x, 0, z, 0.26, up, 0.2, [0.08, 0.12, 0.22]);
      P.drum(x, up, z, r * 0.78, h, pick(pots, a * 17), 6, r); P.tuft(x, up + h - 0.03, z, Math.min(0.2, r + 0.03 + 0.1 * ((a * 11) % 1)), (a * 5) % 1, (a * 3) % 1 < 0.35 ? pick(BLOOM, a * 31) : null);
    }
  },
  aircon(P, k) {
    const c = k < 0.8 ? [0.58, 0.575, 0.54] : [0.4, 0.38, 0.33], dark = [0.05, 0.05, 0.052]; P.box(-0.26, 0, 0, 0.12, 0.05, 0.32, [0.36, 0.35, 0.33]); P.box(0.26, 0, 0, 0.12, 0.05, 0.32, [0.36, 0.35, 0.33]); P.box(0, 0.05, 0, 0.78, 0.55, 0.28, c);
    // the fan behind its grille
    const R = 0.215, X = -0.1, Y = 0.325, Z = 0.143; for (const [r, o, col] of [[R, 0, dark], [0.06, 0.004, c]]) { const ring = []; for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.2832; ring.push([X + Math.cos(a) * r, Y + Math.sin(a) * r, Z + o]); } P.face(ring, [0, 0, 1], col); } for (let i = -3; i <= 3; i++) { const y = Y + i * 0.055, w = Math.sqrt(R * R - (i * 0.055) ** 2); P.face([[X - w, y - 0.006, Z + 0.006], [X + w, y - 0.006, Z + 0.006], [X + w, y + 0.006, Z + 0.006], [X - w, y + 0.006, Z + 0.006]], [0, 0, 1], c); }
    P.box(0.42, 0.1, -0.12, 0.05, 1.1 + 0.6 * k, 0.05, [0.5, 0.49, 0.45]);      // (the pipes, up the wall in their cover)
  },
  bed(P, k, q) {
    // bark, and a row of shrubs with a taller one now and then; some of them in bloom
    const w = q.w / 2, d = 0.33, y = 0.035; P.face([[-w, y, d], [w, y, d], [w, y, -d], [-w, y, -d]], [0, 1, 0], SOIL); const n = Math.max(2, Math.round(q.w / 0.78)), bloom = k < 0.45 ? pick(BLOOM, k * 31) : null;
    for (let i = 0; i < n; i++) { const h = (k * 41 * (i + 1)) % 1, r = (i === 0 || i === n - 1) && k > 0.6 ? 0.36 : 0.22 + 0.1 * h; P.tuft(((i + 0.5) / n - 0.5) * (q.w - 0.1), 0.02, (h - 0.5) * 0.12, r, (k * 19 * (i + 1)) % 1, bloom && h > 0.35 ? bloom : null); }
  },
  cafe(P, k) {
    const cloth = pick(CLOTH, k * 7.3), chair = pick([IRON, WOOD, cloth], k * 13.1);
    P.drum(0, 0, 0, 0.2, 0.03, IRON, 8); P.box(0, 0.03, 0, 0.05, 0.68, 0.05, IRON); P.drum(0, 0.71, 0, 0.31, 0.03, k < 0.5 ? WOOD : STONE, 10);
    for (const s of [-1, 1]) {
      const x = s * 0.66; P.box(x, 0.43, 0, 0.38, 0.03, 0.38, chair, { under: true }); P.box(x + s * 0.17, 0.46, 0, 0.03, 0.4, 0.38, chair);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.box(x + a * 0.16, 0, b * 0.16, 0.025, 0.43, 0.025, IRON);
    }
    if (k > 0.55) { P.box(0, 0.74, 0, 0.035, 1.5, 0.035, WOOD); P.drum(0, 2.02, 0, 0.95, 0.34, cloth, 8, 0); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832, b = ((i + 1) / 8) * 6.2832, A = [Math.cos(a) * 0.95, Math.sin(a) * 0.95], B = [Math.cos(b) * 0.95, Math.sin(b) * 0.95]; P.face([[B[0], 1.9, B[1]], [A[0], 1.9, A[1]], [A[0], 2.02, A[1]], [B[0], 2.02, B[1]]], [Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)], cloth.map((v) => v * 0.85)); } }
  },
  bench(P, k) {
    for (let i = 0; i < 4; i++) P.box(0, 0.42, -0.183 + i * 0.122, 1.8, 0.04, 0.1, WOOD.map((v) => v * (0.85 + 0.3 * ((k * 17 * (i + 1)) % 1))), { under: true });
    for (const s of [-1, 1]) { P.box(s * 0.7, 0, 0, 0.08, 0.38, 0.4, k < 0.5 ? STONE : IRON); P.box(s * 0.7, 0.38, 0, 0.1, 0.04, 0.48, IRON); }
  },
  planter(P, k) {
    const c = k < 0.6 ? STONE : WOOD; for (const s of [-1, 1]) { P.box(0, 0, s * 0.235, 1.7, 0.5, 0.08, c); P.box(s * 0.81, 0, 0, 0.08, 0.5, 0.39, c); }
    P.hard(); const bloom = (k * 13) % 1 < 0.6 ? pick(BLOOM, k * 29) : null; P.box(0, 0.36, 0, 1.54, 0.06, 0.39, SOIL); for (let i = 0; i < 4; i++) P.shrub(-0.57 + i * 0.38, 0.41, ((k * 31 * (i + 1)) % 1 - 0.5) * 0.08, 0.2 + 0.07 * ((k * 53 * (i + 1)) % 1), (k * 19 * (i + 1)) % 1, bloom);
  },
  tub(P, k) { P.drum(0, 0, 0, 0.21, 0.56, k < 0.5 ? STONE : IRON, 8, 0.29); P.hard(); P.shrub(0, 0.55, 0, 0.34, k); P.shrub(0, 0.98, 0, 0.23, 1 - k); },
  board(P, k) {
    for (const s of [-1, 1]) { const face = (q, n, c) => P.face(s > 0 ? q : q.slice().reverse(), n, c); face([[-0.29, 0, s * 0.24], [0.29, 0, s * 0.24], [0.29, 0.94, s * 0.03], [-0.29, 0.94, s * 0.03]], [0, 0.22, s * 0.975], WOOD);
      const o = s * 0.012, z = (y) => s * (0.24 - 0.2234 * y) + o; face([[-0.24, 0.12, z(0.12)], [0.24, 0.12, z(0.12)], [0.24, 0.88, z(0.88)], [-0.24, 0.88, z(0.88)]], [0, 0.22, s * 0.975], [0.02, 0.022, 0.02]);
      // chalk: a heading and a few lines
      for (let i = 0; i < 5; i++) { const y = 0.76 - i * 0.12, w = i ? 0.1 + 0.1 * ((k * 41 * (i + 1)) % 1) : 0.18, h = i ? 0.018 : 0.045, u = s * 0.006; face([[-w, y, z(y) + u], [w, y, z(y) + u], [w, y + h, z(y + h) + u], [-w, y + h, z(y + h) + u]], [0, 0.22, s * 0.975], i ? [0.5, 0.5, 0.47] : pick(CLOTH, k * 5.7 + 0.4).map((v) => v + 0.2)); } }
  },
  stand(P, k) {
    for (const [x, z] of [[-0.88, -0.28], [0.88, -0.28], [-0.88, 0.28], [0.88, 0.28]]) P.box(x, 0, z, 0.05, z < 0 ? 0.72 : 0.5, 0.05, WOOD);
    for (let i = 0; i < 4; i++) { const x = -0.7 + i * 0.467, c = pick(FRUIT, k * 11 + i * 0.37); P.box(x, 0.56, 0, 0.44, 0.13, 0.68, WOOD, { tilt: -0.34, under: true }); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const u = x + (a - 1 + (b % 2 ? 0.14 : -0.14)) * 0.138, v = -0.215 + b * 0.205; P.fruit(u, 0.69 - v * 0.34, v, 0.082, c.map((q) => q * (0.8 + 0.4 * ((k * 97 * (a * 4 + b + 1)) % 1)))); } }
  },
  rack(P, k) {
    for (const x of [-0.7, 0, 0.7]) { P.bar([x - 0.22, 0], [x - 0.22, 0.72], 0.05, STEEL, -0.1); P.bar([x + 0.22, 0], [x + 0.22, 0.72], 0.05, STEEL, -0.1); P.bar([x - 0.245, 0.72], [x + 0.245, 0.72], 0.05, STEEL, -0.1); }
    // locked to it: none, one or two bikes
    const n = Math.floor(k * 2.99); for (let i = 0; i < n; i++) { const o = i ? 0.42 : -0.42, z = i ? 0.1 : 0.02, c = pick(PAPER, k * 23 + i * 0.41), R = 0.33, A = [o - 0.5, R], B = [o + 0.5, R], S = [o - 0.16, 0.78], H = [o + 0.33, 0.8], M = [o - 0.05, 0.28];
      P.ring(A[0], R, z, R, 0.035, IRON); P.ring(B[0], R, z, R, 0.035, IRON);
      // spokes, the chain wheel and the cranks
      for (const q of [A, B]) for (let j = 0; j < 4; j++) { const t = j * 0.785 + k * 5 + i, u = Math.cos(t) * (R - 0.03), v = Math.sin(t) * (R - 0.03); P.bar([q[0] - u, R - v], [q[0] + u, R + v], 0.007, STEEL, z); }
      P.ring(M[0], M[1], z + 0.03, 0.09, 0.03, IRON, 8); P.bar([M[0] - 0.13, M[1] - 0.09], [M[0] + 0.13, M[1] + 0.09], 0.022, STEEL, z + 0.05); P.bar(A, M, 0.014, IRON, z + 0.03);
      for (const [a, b] of [[A, M], [A, S], [M, S], [S, H], [M, H], [H, B]]) P.bar(a, b, 0.035, c, z);
      P.box(S[0] - 0.02, 0.8, z, 0.22, 0.05, 0.1, IRON); P.bar([H[0], 0.8], [H[0] - 0.03, 0.96], 0.03, IRON, z); P.box(H[0] - 0.02, 0.95, z, 0.05, 0.03, 0.34, IRON); }
  },
  news(P, k) { const n = k < 0.4 ? 2 : 3; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.42, c = pick(PAPER, k * 7 + i * 0.29); P.box(x, 0, 0, 0.07, 0.38, 0.2, IRON); P.box(x, 0.34, 0, 0.39, 0.72, 0.36, c); P.face([[x - 0.15, 0.62, 0.184], [x + 0.15, 0.62, 0.184], [x + 0.15, 0.98, 0.184], [x - 0.15, 0.98, 0.184]], [0, 0, 1], [0.03, 0.035, 0.04]); P.face([[x - 0.12, 0.64, 0.188], [x + 0.12, 0.64, 0.188], [x + 0.12, 0.84, 0.188], [x - 0.12, 0.84, 0.188]], [0, 0, 1], [0.5, 0.49, 0.45]); } },
  // ---- behind the buildings (courtyards.js)
  picnic(P, k) {
    const c = k < 0.7 ? [0.27, 0.16, 0.085] : [0.3, 0.3, 0.28], wood = (i) => c.map((v) => v * (0.82 + 0.34 * ((k * 17 * (i + 1)) % 1)));
    for (let i = 0; i < 5; i++) P.box(0, 0.7, -0.304 + i * 0.152, 1.8, 0.04, 0.138, wood(i), { under: true });
    for (const s of [-1, 1]) { for (let i = 0; i < 2; i++) P.box(0, 0.4, s * (0.565 + i * 0.13), 1.8, 0.04, 0.12, wood(6 + i + s), { under: true }); P.box(s * 0.62, 0.33, 0, 0.05, 0.08, 1.46, c); for (const e of [-1, 1]) P.strut([s * 0.62, 0.02, e * 0.6], [s * 0.62, 0.7, e * 0.22], 0.075, c); }
  },
  // boards on two cast feet, the back leaning away a little, on a slab of its own so that nobody sits in the mud
  parkbench(P, k) {
    const c = pick([WOOD, [0.16, 0.075, 0.035], [0.3, 0.17, 0.085], [0.03, 0.085, 0.05]], k * 5.7), wood = (i) => c.map((v) => v * (0.85 + 0.3 * ((k * 17 * (i + 1)) % 1))); const old = 0.24 + 0.07 * ((k * 29) % 1); P.box(0, 0, 0.06, 2.3, 0.025, 1.1, [old, old * 0.975, old * 0.91]);      // (out in the rain for years, as dull as the sidewalk)
    for (let i = 0; i < 4; i++) P.box(0, 0.42, -0.105 + i * 0.122, 1.8, 0.04, 0.1, wood(i), { under: true }); for (let i = 0; i < 3; i++) P.box(0, 0.54 + i * 0.118, -0.2 - i * 0.032, 1.8, 0.095, 0.035, wood(i + 4), { under: true });
    for (const x of [-0.72, 0.72]) { P.strut([x, 0.02, 0.22], [x, 0.42, 0.2], 0.055, IRON); P.strut([x, 0.02, -0.24], [x, 0.44, -0.13], 0.055, IRON); P.strut([x, 0.4, -0.16], [x, 0.87, -0.3], 0.05, IRON); P.box(x, 0.38, 0.05, 0.06, 0.04, 0.46, IRON, { under: true }); }
  },
  // two posts with caps, and between them the back and the frame that the picture lies in (parkboard.js): as high as a door, read from either side
  parkboard(P) {
    for (const x of [-1, 1]) { P.box(x * 1.2, 0, 0, 0.1, 2.08, 0.14, WOOD); P.box(x * 1.2, 2.08, 0, 0.14, 0.04, 0.18, IRON); } P.box(0, 0.8, 0, 2.3, 1.2, 0.09, [0.05, 0.055, 0.06], { under: true });
    for (const y of [0.78, 1.96]) P.box(0, y, 0, 2.3, 0.05, 0.13, WOOD, { under: true });
  },
  // three rows of boards on a steel frame (outfits.js); +z looks at the park
  stands(P, k) {
    const c = pick([[0.5, 0.33, 0.18], [0.1, 0.24, 0.42], [0.5, 0.1, 0.07], [0.42, 0.44, 0.46]], k * 7.3); for (let r = 0; r < 3; r++) { const y = 0.42 * (r + 1), z = 0.73 - r * 0.73; for (const o of [-0.19, 0.11]) P.box(0, y - 0.05, z + o, 5.4, 0.05, 0.27, c.map((v) => v * (0.9 + 0.2 * ((k * 19 * (r * 2 + o + 3)) % 1))), { under: true }); for (const x of [-2.6, 0, 2.6]) P.box(x, 0, z - 0.04, 0.05, y - 0.05, 0.5, STEEL); }
  },
  // boards round good earth: rows of green things, some in flower, some up a stake
  grow(P, k) {
    const c = k < 0.6 ? WOOD : [0.2, 0.17, 0.14]; for (const s of [-1, 1]) { P.box(0, 0, s * 0.52, 2.4, 0.42, 0.06, c); P.box(s * 1.17, 0, 0, 0.06, 0.42, 0.98, c); } P.face([[-1.14, 0.35, 0.49], [1.14, 0.35, 0.49], [1.14, 0.35, -0.49], [-1.14, 0.35, -0.49]], [0, 1, 0], SOIL);
    const tall = (k * 7) % 1 < 0.35, bloom = (k * 11) % 1 < 0.5 ? pick(BLOOM, k * 31) : pick(FRUIT, k * 23); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const h = (k * 41 * (i * 2 + s + 2)) % 1; if (h < 0.12) continue; const x = -0.92 + i * 0.46, z = s * 0.24; P.tuft(x, 0.34, z, 0.13 + 0.07 * h, h, h > 0.45 ? bloom : null); if (tall && s < 0) { P.strut([x, 0.3, z], [x, 1.25, z], 0.022, WOOD); P.tuft(x, 0.66, z, 0.12, h, bloom); } }
  },
  // a steel box with pockets for the truck's forks and two lids falling to the front
  dumpster(P, k) {
    const c = pick([[0.03, 0.1, 0.05], [0.025, 0.06, 0.16], [0.13, 0.12, 0.11], [0.16, 0.06, 0.02]], k * 9.7), D = c.map((v) => v * 0.7), lid = [0.025, 0.026, 0.028];
    P.box(0, 0.1, 0, 1.8, 1.0, 1.0, c); for (const s of [-1, 1]) { P.box(s * 0.94, 0.62, 0, 0.09, 0.16, 0.8, D, { under: true }); for (const e of [-1, 1]) P.box(s * 0.75, 0, e * 0.36, 0.08, 0.12, 0.14, IRON); P.box(s * 0.455, 1.1, 0, 0.88, 0.05, 1.08, lid, { tilt: -0.1, under: true }); }
    for (const x of [-0.9, -0.45, 0, 0.45, 0.9]) P.box(x, 0.1, 0.5, 0.05, 1.0, 0.05, D); P.box(0, 1.02, 0.52, 1.86, 0.07, 0.07, D, { under: true }); P.face([[-0.3, 0.45, 0.53], [0.02, 0.45, 0.53], [0.02, 0.7, 0.53], [-0.3, 0.7, 0.53]], [0, 0, 1], [0.5, 0.42, 0.05]);
  },
  // bins on wheels: a lid that falls to the front, a bar to pull it by
  bins(P, k) {
    const C = [[0.03, 0.035, 0.04], [0.02, 0.075, 0.035], [0.02, 0.05, 0.13], [0.11, 0.055, 0.02]]; for (let i = 0; i < 2; i++) {
      const x = (i - 0.5) * 0.7, z = 0.05 * (((k * 29 * (i + 2)) % 1) - 0.5), c = C[i ? (k < 0.4 ? 1 : 2) : k > 0.7 ? 3 : 0], D = c.map((v) => v * 0.6 + 0.004);
      P.box(x, 0.06, z, 0.5, 0.86, 0.5, c, { under: true }); P.box(x, 0.88, z, 0.58, 0.07, 0.6, c); P.box(x, 0.95, z + 0.01, 0.56, 0.05, 0.6, D, { tilt: -0.08 }); P.box(x, 0.9, z - 0.32, 0.44, 0.04, 0.04, IRON, { under: true }); for (const s of [-1, 1]) P.box(x + s * 0.23, 0, z - 0.2, 0.05, 0.2, 0.2, IRON);
    }
  },
  // pallets on a pile, and beside them crates or a few boxes
  pallets(P, k) {
    const wood = (i) => [0.36, 0.25, 0.14].map((v) => v * (0.75 + 0.45 * ((k * 23 * (i + 1)) % 1)));
    for (let n = 0; n < 5; n++) { const y = n * 0.144, dx = -0.55 + 0.04 * (((k * 13 * (n + 1)) % 1) - 0.5); for (const z of [-0.42, 0, 0.42]) P.box(dx, y, z, 1.16, 0.1, 0.1, wood(n * 3 + 1).map((v) => v * 0.7)); if (n < 4) P.box(dx, y + 0.1, 0, 1.18, 0.03, 0.98, wood(n)); else for (let i = 0; i < 6; i++) P.box(dx - 0.5 + i * 0.2, y + 0.1, 0, 0.13, 0.035, 0.98, wood(20 + i)); }
    const milk = k < 0.5, c = pick(milk ? [[0.03, 0.1, 0.32], [0.4, 0.05, 0.03], [0.05, 0.05, 0.055], [0.03, 0.2, 0.09]] : [[0.36, 0.25, 0.15], [0.3, 0.2, 0.11]], k * 13.7);
    for (const [x, z, y, i] of [[0.46, -0.18, 0, 0], [0.9, -0.16, 0, 1], [0.47, -0.17, 0.31, 2], [0.88, 0.22, 0, 3]]) { const s = c.map((v) => v * (0.85 + 0.35 * ((k * 47 * (i + 1)) % 1))), w = 0.4; P.box(x, y, z, w, 0.3, 0.36, s); if (milk) { P.face([[x - w / 2 + 0.03, y + 0.303, z + 0.15], [x + w / 2 - 0.03, y + 0.303, z + 0.15], [x + w / 2 - 0.03, y + 0.303, z - 0.15], [x - w / 2 + 0.03, y + 0.303, z - 0.15]], [0, 1, 0], [0.012, 0.012, 0.014]); P.face([[x - 0.12, y + 0.08, z + 0.183], [x + 0.12, y + 0.08, z + 0.183], [x + 0.12, y + 0.2, z + 0.183], [x - 0.12, y + 0.2, z + 0.183]], [0, 0, 1], s.map((v) => v * 0.35)); } else P.face([[x - 0.03, y + 0.303, z + 0.18], [x + 0.03, y + 0.303, z + 0.18], [x + 0.03, y + 0.303, z - 0.18], [x - 0.03, y + 0.303, z - 0.18]], [0, 1, 0], [0.5, 0.43, 0.3]); }
  },
  // an A at each end, a beam, two seats on chains (one of them never quite still)
  swings(P, k) {
    const c = pick(PAPER, k * 7.3), top = 2.18, seat = [0.03, 0.03, 0.035]; for (const s of [-1, 1]) { for (const e of [-1, 1]) P.strut([s * 1.79, 0.015, e * 0.86], [s * 1.79, top, 0], 0.07, c); P.box(s * 1.79, 0.8, 0, 0.05, 0.05, 1.08, c, { under: true }); }
    P.box(0, top - 0.03, 0, 3.66, 0.08, 0.08, c, { under: true }); for (const s of [-1, 1]) { const x = s * 0.72, lean = s > 0 ? 0.28 * (k - 0.5) : 0, y = 0.48; for (const e of [-1, 1]) P.strut([x + e * 0.21, top, 0], [x + e * 0.21, y, lean], 0.016, STEEL); P.box(x, y - 0.03, lean, 0.46, 0.035, 0.2, seat, { under: true }); }
  },
  // a tower with a roof, a ladder up its back and a slide down its front
  slide(P, k) {
    const a = pick(PAPER, k * 7.3), b = pick(PAPER, k * 7.3 + 0.41), z0 = -2, z1 = -0.8, m = -1.4, S = { x: 0.3, y0: 1.15, y1: 0.24, z1: 1.8 };
    for (const x of [-0.55, 0.55]) for (const z of [z0 + 0.05, z1 - 0.05]) P.box(x, 0, z, 0.09, 1.95, 0.09, a); P.box(0, 1.08, m, 1.2, 0.07, 1.2, [0.2, 0.2, 0.21], { under: true });
    for (const x of [-0.56, 0.56]) { P.box(x, 1.2, m, 0.04, 0.5, 1.02, b, { under: true }); P.box(x, 0, m, 0.03, 0.5, 1.02, b); }
    const R = 0.78, h = 2.0, tip = [0, 2.5, m]; for (const [p, q2, n] of [[[-R, h, m + R], [R, h, m + R], [0, 0.84, 0.54]], [[R, h, m + R], [R, h, m - R], [0.54, 0.84, 0]], [[R, h, m - R], [-R, h, m - R], [0, 0.84, -0.54]], [[-R, h, m - R], [-R, h, m + R], [-0.54, 0.84, 0]]]) { P.face([p, q2, tip], n, b); P.face([q2, p, tip], n.map((v) => -v), b.map((v) => v * 0.5)); }
    for (const x of [-0.24, 0.24]) P.strut([x, 0.01, z0 - 0.3], [x, 1.3, z0], 0.05, a); for (let i = 1; i < 5; i++) P.box(0, i * 0.23, z0 - 0.3 + i * 0.053, 0.5, 0.035, 0.05, a, { under: true });
    // the slide: its bed, two lips, a level bit at the end
    const n = Math.hypot(S.y0 - S.y1, S.z1 - z1), N = [0, (S.z1 - z1) / n, (S.y0 - S.y1) / n]; P.face([[-S.x, S.y1, S.z1], [S.x, S.y1, S.z1], [S.x, S.y0, z1], [-S.x, S.y0, z1]], N, [0.46, 0.47, 0.49]); P.face([[-S.x, S.y0 - 0.05, z1], [S.x, S.y0 - 0.05, z1], [S.x, S.y1 - 0.05, S.z1], [-S.x, S.y1 - 0.05, S.z1]], N.map((v) => -v), [0.16, 0.16, 0.17]);
    P.face([[-S.x, S.y1 - 0.05, S.z1], [S.x, S.y1 - 0.05, S.z1], [S.x, S.y1, S.z1], [-S.x, S.y1, S.z1]], [0, 0, 1], b); for (const s of [-1, 1]) { P.strut([s * (S.x + 0.03), S.y0 + 0.06, z1], [s * (S.x + 0.03), S.y1 + 0.06, S.z1], 0.1, b); P.box(s * 0.26, 0, S.z1 - 0.25, 0.06, S.y1 + 0.02, 0.06, a); }
  },
  // the post, an arm, the board with its square, the ring and the net
  hoop(P, k, q) {
    const zr = q.reach || COURT.ring - 0.35, zb = zr - 0.38, red = [0.55, 0.09, 0.015], w = [0.68, 0.68, 0.66]; P.box(0, 0, 0, 0.15, 3.1, 0.15, k < 0.5 ? STEEL : IRON); P.strut([0, 2.6, 0.05], [0, 3.35, zb - 0.02], 0.09, IRON); P.box(0, 3.3, zb / 2, 0.1, 0.09, zb, IRON, { under: true });
    P.box(0, 2.9, zb, 1.8, 1.07, 0.045, w, { under: true }); const line = (x0, y0, x1, y1, c) => P.face([[x0, y0, zb + 0.026], [x1, y0, zb + 0.026], [x1, y1, zb + 0.026], [x0, y1, zb + 0.026]], [0, 0, 1], c);
    for (const [x0, y0, x1, y1] of [[-0.3, 3.05, -0.25, 3.5], [0.25, 3.05, 0.3, 3.5], [-0.25, 3.45, 0.25, 3.5], [-0.9, 2.9, 0.9, 2.95], [-0.9, 3.92, 0.9, 3.97], [-0.9, 2.95, -0.85, 3.92], [0.85, 2.95, 0.9, 3.92]]) line(x0, y0, x1, y1, red);
    P.box(0, 3.0, zb + 0.08, 0.14, 0.08, 0.14, red, { under: true }); const n = 10, at = (i, r, y) => [Math.cos(i / n * 6.2832) * r, y, zr + Math.sin(i / n * 6.2832) * r]; for (let i = 0; i < n; i++) { P.strut(at(i, 0.235, 3.05), at(i + 1, 0.235, 3.05), 0.026, red); for (const e of [-1, 1]) P.strut(at(i, 0.225, 3.04), at(i + e, 0.13, 2.62), 0.011, w); }
  },
  // on the courts and fields of the real map (pitches.js): cords of a net between two lists of points, seen from both sides
  chainlink(P, k, q) {
    const W = q.w / 2, c = k < 0.5 ? [0.02, 0.07, 0.045] : [0.3, 0.31, 0.32]; const T = q.tall || 3; for (const s of [-1, 1]) P.box(s * W, 0, 0, 0.06, T, 0.06, c); for (let y = T; y > 1; y -= 3) P.box(0, y - 0.05, 0, q.w, 0.045, 0.045, c, { under: true }); P.box(0, 0.04, 0, q.w, 0.03, 0.03, c, { under: true });
  },
  tennisnet(P, k, q) { lowNet(P, q.w / 2, 1.07, 0.914); },
  pickleballnet(P) { lowNet(P, 3.35, 0.914, 0.864); },
  volleynet(P) {
    const W = 5.24, cord = [0.03, 0.03, 0.032], tape = [0.66, 0.66, 0.63], y0 = 1.43, y1 = 2.43; for (const s of [-1, 1]) P.drum(s * W, 0, 0, 0.05, 2.55, STEEL);
    for (let i = -18; i <= 18; i++) cords(P, [[i * 0.25, y0, 0], [i * 0.25, y1, 0]], 0.012, cord); for (let j = 1; j < 4; j++) cords(P, [[-4.5, y0 + j * 0.25, 0], [4.5, y0 + j * 0.25, 0]], 0.012, cord); for (const y of [y0, y1]) { P.box(0, y - 0.03, 0, 9, 0.06, 0.02, tape, { under: true }); for (const s of [-1, 1]) P.strut([s * 4.5, y, 0], [s * W, y, 0], 0.015, cord); }
  },
  goal(P) { goalOf(P, 3.72, 2.44, 1, 0.8, 0.12, 0.3); },
  smallgoal(P) { goalOf(P, 1.54, 2, 0.5, 0.35, 0.08, 0.2); },
  // half a court painted on the ground, its end line at -z
  court(P, k, q) {
    const [out, inn] = pick([[[0.05, 0.13, 0.1], [0.06, 0.1, 0.24]], [[0.3, 0.075, 0.045], [0.07, 0.17, 0.11]], [[0.08, 0.085, 0.095], [0.085, 0.09, 0.1]], [[0.06, 0.1, 0.22], [0.36, 0.17, 0.045]]], k * 5.3), W = q.w / 2, D = q.d / 2, w = [0.6, 0.6, 0.57], L = COURT.line, y0 = 0.02;
    const flat = (x0, z0, x1, z1, c, y) => P.face([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [0, 1, 0], c), E = -D + 0.35, zr = E + COURT.ring, X = W - 0.35, F = D - 0.35, K = COURT.key[0] / 2, KD = E + COURT.key[1];
    flat(-W, -D, W, D, out, y0); flat(-K, E, K, KD, inn, y0 + 0.006); const y = y0 + 0.012; flat(-X, E, X, E + L, w, y); flat(-X, F - L, X, F, w, y); for (const s of [-1, 1]) { flat(Math.min(s * X, s * (X - L)), E + L, Math.max(s * X, s * (X - L)), F - L, w, y); flat(Math.min(s * K, s * (K - L)), E + L, Math.max(s * K, s * (K - L)), KD, w, y); }
    flat(-K, KD - L, K, KD, w, y); const arc = (cz, r, a0, a1, n) => { for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n, p = (t, u) => [Math.sin(t) * u, y, cz + Math.cos(t) * u]; P.face([p(a, r), p(b, r), p(b, r - L), p(a, r - L)], [0, 1, 0], w); } };
    arc(KD, 1.8, -Math.PI / 2, Math.PI / 2, 14); const R = COURT.arc, side = X - 0.35, t = Math.asin(Math.min(1, side / R)), foot = zr + Math.cos(t) * R; arc(zr, R, -t, t, 26); for (const s of [-1, 1]) flat(Math.min(s * side, s * (side - L)), E + L, Math.max(s * side, s * (side - L)), foot, w, y);
  },
  // wood chips under the playground, in a frame of timbers
  chips(P, k, q) {
    const W = q.w / 2, D = q.d / 2, c = [0.2, 0.125, 0.07], n = 7, m = 5; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x0 = -W + i * q.w / n, z0 = -D + j * q.d / m, s = 0.86 + 0.28 * ((k * 97 * (i * 5 + j + 1)) % 1); P.face([[x0, 0.025, z0 + q.d / m], [x0 + q.w / n, 0.025, z0 + q.d / m], [x0 + q.w / n, 0.025, z0], [x0, 0.025, z0]], [0, 1, 0], c.map((v) => v * s)); }
    for (const s of [-1, 1]) { P.box(0, 0, s * (D - 0.05), q.w, 0.07, 0.1, WOOD); P.box(s * (W - 0.05), 0, 0, 0.1, 0.07, q.d - 0.2, WOOD); }
  },
  // a tram's platform: slabs, a pale edge over the track, the ribbed yellow strip behind it, and a ramp at either end
  platform(P, k, q) {
    const h = KIT.platform.h, n = Math.round(q.w / 2), l = q.w / n, D = q.d / 2, slab = [0.36, 0.355, 0.34], pale = [0.66, 0.65, 0.62], rib = [0.62, 0.43, 0.06], R = 1.5;
    for (let i = 0; i < n; i++) { const x = -q.w / 2 + (i + 0.5) * l, c = slab.map((v) => v * (0.93 + 0.14 * ((k * 53 + i * 0.37) % 1))); P.box(x, 0, -0.15, l, h, q.d - 0.3, c); P.box(x, 0, D - 0.15, l, h, 0.3, pale); P.face([[x - l / 2, h + 0.006, D - 0.42], [x + l / 2, h + 0.006, D - 0.42], [x + l / 2, h + 0.006, D - 0.74], [x - l / 2, h + 0.006, D - 0.74]], [0, 1, 0], rib); }
    for (const s of [-1, 1]) { const e = (q.w / 2) * s, o = e + R * s, t = Math.hypot(R, h), up = [(h * s) / t, R / t, 0], f = s > 0 ? [[e, h, D], [o, 0.01, D], [o, 0.01, -D], [e, h, -D]] : [[o, 0.01, D], [e, h, D], [e, h, -D], [o, 0.01, -D]]; P.face(f, up, slab); for (const z of [D, -D]) P.face((z > 0) === (s > 0) ? [[e, 0, z], [o, 0, z], [e, h, z]] : [[o, 0, z], [e, 0, z], [e, h, z]], [0, 0, Math.sign(z)], slab.map((v) => v * 0.85)); }
  },
  // a pole with the sign: a bus from the side, white on blue
  busstop(P, k, q) {
    const blue = q && q.tram ? [0.3, 0.012, 0.02] : [0.012, 0.07, 0.3], white = [0.7, 0.7, 0.68]; P.box(0, 0, 0, 0.06, 2.75, 0.06, STEEL); P.box(0, 2.1, 0.32, 0.03, 0.62, 0.5, blue); P.box(0, 1.15, 0, 0.05, 0.42, 0.24, white);
    for (const s of [-1, 1]) { const f = (z0, y0, z1, y1, c, o = 0.019) => P.face(s > 0 ? [[o, y0, z1], [o, y0, z0], [o, y1, z0], [o, y1, z1]] : [[-o, y0, z0], [-o, y0, z1], [-o, y1, z1], [-o, y1, z0]], [s, 0, 0], c); f(0.13, 2.33, 0.51, 2.6, white); f(0.16, 2.44, 0.48, 2.55, blue, 0.022); for (const z of [0.22, 0.42]) f(z - 0.035, 2.28, z + 0.035, 2.35, white, 0.021); f(0.13, 2.16, 0.51, 2.2, white); }
  },
  // Clear glass at the back: you look through it, so what is drawn is what you see of real glass: its frame, and the
  // printed band at the height of your chest that keeps people from walking into it. A poster case at one end, a flat
  // roof with a pale ceiling and a lamp along it, a bench inside. Open to the street (+z)
  shelter(P, k, q) {
    const M = [0.16, 0.17, 0.18], roof = [0.07, 0.075, 0.08], pale = [0.6, 0.61, 0.6], frost = [0.5, 0.56, 0.57], blue = [0.012, 0.07, 0.3], B = -0.36;
    for (const x of [-1.62, 1.62]) for (const z of [-0.34, 0.34]) P.box(x, 0, z, 0.07, 2.3, 0.07, M);
    P.box(0, 2.3, 0.05, 3.5, 0.1, 1.0, roof); P.face([[-1.75, 2.299, -0.45], [1.75, 2.299, -0.45], [1.75, 2.299, 0.55], [-1.75, 2.299, 0.55]], [0, -1, 0], pale);
    P.box(0, 2.255, 0.02, 2.6, 0.044, 0.09, [0.9, 0.88, 0.8], { under: true }); P.box(0, 2.16, 0.37, 3.24, 0.14, 0.04, blue, { under: true });
    P.box(0, 0.12, B, 0.05, 2.18, 0.05, M); for (const y of [0.24, 2.1]) P.box(0, y, B, 3.17, 0.045, 0.045, M, { under: true });
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) for (const [y, h] of [[1.02, 0.1], [1.16, 0.035]]) { const x = s * (0.12 + i * 0.165), z = B + 0.006; for (const o of [1, -1]) P.face(o > 0 ? [[x - 0.055, y, z], [x + 0.055, y, z], [x + 0.055, y + h, z], [x - 0.055, y + h, z]] : [[x + 0.055, y, z - 0.012], [x - 0.055, y, z - 0.012], [x - 0.055, y + h, z - 0.012], [x + 0.055, y + h, z - 0.012]], [0, 0, o], frost); }
    P.box(-1.62, 0.28, 0, 0.06, 1.86, 0.6, M, { under: true }); poster(P, q);
    P.box(0.3, 0.42, -0.14, 2.0, 0.05, 0.34, WOOD, { under: true }); for (const x of [-0.5, 1.1]) P.box(x, 0, -0.14, 0.06, 0.42, 0.28, M);
  },
  // a drinks machine: rows of cans behind a lit pane, buttons under each, the slot, the flap they fall into
  vend(P, k) {
    const { w, d, h } = KIT.vend, W = w / 2, z = d / 2, c = VEND[Math.floor(k * VEND.length) % VEND.length], R = (x0, y0, x1, y1, o, col) => P.face([[x0, y0, z + o], [x1, y0, z + o], [x1, y1, z + o], [x0, y1, z + o]], [0, 0, 1], col);
    P.box(0, 0.05, -0.02, w, h - 0.05, d - 0.04, c); P.box(0, 0, -0.04, w - 0.08, 0.05, d - 0.12, IRON); R(-W + 0.05, 0.78, W - 0.05, h - 0.2, -0.012, lit([0.86, 0.9, 0.92]));
    for (let r = 0; r < 3; r++) { const y = 0.86 + r * 0.27; R(-W + 0.05, y - 0.05, W - 0.05, y - 0.015, -0.008, [0.3, 0.31, 0.32]); for (let i = 0; i < 8; i++) { const x = (i - 3.5) * 0.112, n = (k * 97 + r * 5.3 + i * 1.7) % 1, tall = r === 2 ? 0.2 : 0.15, can = CANS[Math.floor(n * CANS.length)]; R(x - 0.034, y, x + 0.034, y + tall, -0.006, lit(can)); R(x - 0.022, y - 0.044, x + 0.022, y - 0.022, -0.004, lit([0.25, 0.75, 0.4])); } }
    R(-W + 0.05, h - 0.17, W - 0.05, h - 0.04, -0.012, lit(c.map((v) => 0.25 + v * 0.75))); R(-0.3, 0.2, 0.3, 0.42, -0.012, [0.03, 0.03, 0.035]); R(0.26, 0.5, 0.4, 0.68, -0.012, [0.5, 0.51, 0.52]); R(0.31, 0.56, 0.35, 0.62, -0.008, IRON);
  },
  mail(P) { const c = [0.012, 0.045, 0.16]; for (const x of [-0.22, 0.22]) for (const z of [-0.16, 0.16]) P.box(x, 0, z, 0.06, 0.16, 0.06, c); P.box(0, 0.14, 0, 0.55, 0.88, 0.42, c); for (let i = 0; i < 5; i++) { const a = Math.PI * i / 5, b = Math.PI * (i + 1) / 5, p = (t, x) => [x, 1.02 + Math.sin(t) * 0.21, Math.cos(t) * 0.21]; P.face([p(a, -0.275), p(a, 0.275), p(b, 0.275), p(b, -0.275)], [0, Math.sin((a + b) / 2), Math.cos((a + b) / 2)], c.map((v) => v * 1.15)); }
    for (const s of [-1, 1]) P.face(Array.from({ length: 6 }, (_, i) => { const t = Math.PI * (s > 0 ? 5 - i : i) / 5; return [s * 0.275, 1.02 + Math.sin(t) * 0.21, Math.cos(t) * 0.21]; }), [s, 0, 0], c); P.face([[-0.19, 0.98, 0.216], [0.19, 0.98, 0.216], [0.19, 1.05, 0.216], [-0.19, 1.05, 0.216]], [0, 0, 1], [0.4, 0.41, 0.42]); },
};

// items -> squares of plain arrays: [{ x, z, r, T }], x, z the middle of what is in it
// part, of: only one share of the squares, to build them over a few frames
// lying: the ground as it is drawn (surface.js drawnLand), for what lies flat on it
export function dressTiles(items, ground = () => 0, part = 0, of = 1, lying = ground) {
  const by = new Map();
  for (const q of items) { if ((((Math.floor(q.x / TILE) + Math.floor(q.z / TILE) * 3) % of) + of) % of !== part) continue; const k = Math.floor(q.x / TILE) * 65536 + Math.floor(q.z / TILE); if (!by.has(k)) by.set(k, []); by.get(k).push(q); }
  return [...by.values()].map((list) => {
    const T = newBatch(); T.close = []; let x = 0, z = 0; for (const q of list) { const from = T.pos.length / 3; T.hard = 0; DRAW[q.t](pen(T, q, FLAT.has(q.t) ? lying : ground), q.k, { w: KIT[q.t].w, d: KIT[q.t].d, col: STONE, ...q }); if (SHAPES[q.t]) T.close.push({ t: q.t, k: q.k, x: q.x, z: q.z, yaw: q.yaw, up: q.up || 0, from, to: T.hard || T.pos.length / 3 }); x += q.x / list.length; z += q.z / list.length; }
    return { x, z, n: list.length, T };
  });
}

// (plain meshes in place: cells.js leaves out the squares too far away to make out, their shadows stay in the cache)
// What lies flat on the ground is a mesh of its own that throws no shadow: it would throw it on itself, in stripes.
/** More things to draw, from a file that is fetched only where they stand (beachview.js) */
export const alsoDraw = (more) => Object.assign(DRAW, more);
const LIES = new Set(['court', 'chips']), FLAT = new Set([...LIES, 'path', 'towel']);
export function dressMeshes(items, ground, mat, part, of, bushes = null, lying = ground) {
  const lies = items.filter((q) => LIES.has(q.t)), make = (list, throws) => dressTiles(list, ground, part, of, lying).map(({ T }) => {
    if (bushes) bushes.push(...T.bushes);
    const n = T.nor, nor = new Int8Array(n.length / 3 * 4); for (let i = 0, j = 0; i < n.length; i += 3, j += 4) for (let c = 0; c < 3; c++) nor[j + c] = Math.round(n[i + c] * 127);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(T.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', new THREE.Float32BufferAttribute(T.col, 3)); g.setIndex(T.idx);
    clothe(g, (i) => inkMatter(T.col[i * 3], T.col[i * 3 + 1], T.col[i * 3 + 2])); for (const q of T.close) if (PAINTED.has(q.t)) for (let i = q.from; i < q.to; i++) if (!g.attributes.aMatter.array[i * 2]) put(g.attributes.aMatter.array, i, 'paint');
    const m = new THREE.Mesh(g, mat); m.castShadow = throws; m.receiveShadow = true; m.name = 'dressing'; if (T.close.length) m.userData.close = T.close; return m;
  });
  return lies.length ? [...make(items.filter((q) => !LIES.has(q.t)), true), ...make(lies, false)] : make(items, true);
}
