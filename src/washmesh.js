// The concrete of a river (world.js wash), drawn along its own shape: a rib across it every few meters, each with as many
// points as the round foot needs, and the land around it cut off along the top of the bank. Cut into the grid the rest of
// the ground is drawn from, a 500 m river was a third of a million triangles with teeth along its edge; this is a few
// thousand with a clean one. Pure. tests/washmesh.accuracy.test.js.
import { washWide } from './world.js';
import { MW, MH, COLS } from './murallist.js';

export const LIP = { wide: 0.42, up: 0.012 };       // the cap along the top of the bank: how far it goes over the land and stands off it, m
const FOOT = 6;                                     // points up the round foot
/** m from the top of the bank of f at (x, z), less than 0 inside it. Good at any distance (world.js at() is only good near it) */
export function washEdge(f, x, z) {
  let best = Infinity, D = 0; const L = f.line; for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], ex = b.x - a.x, ez = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez || 1))), q = (x - a.x - ex * t) ** 2 + (z - a.z - ez * t) ** 2; if (q < best) { best = q; D = a.D + (b.D - a.D) * t; } }
  return Math.sqrt(best) - washWide(f, D);
}
/** How far down it is at (x, z) if f were dug on and on: deeper than 0 inside, above it outside. What two of them are cut against each other by */
function digs(f, x, z) { const e = washEdge(f, x, z); if (e >= 0) return e * f.tan; const { d, D } = f.at(x, z), u = d - f.half; return (u <= 0 ? 0 : u < f.foot ? f.R - Math.sqrt(f.R * f.R - u * u) : f.rise + (u - f.foot) * f.tan) - D; }

/** Keeps the part of the triangles tri ([a, b, c, …], from `from` on) where side(p) >= 0, cutting those it runs through. mix(p, q, t) makes the point between two */
export function cut(tri, from, side, mix) {
  const old = tri.splice(from), S = new Map(), at = (p) => { let v = S.get(p); if (v === undefined) S.set(p, (v = side(p))); return v; }, made = new Map();
  const edge = (p, q) => { const k = p < q ? p * 67108864 + q : q * 67108864 + p; let v = made.get(k); if (v === undefined) { const [a, b] = p < q ? [p, q] : [q, p], s = at(a), t = at(b); made.set(k, (v = mix(a, b, s / (s - t)))); } return v; };
  for (let i = 0; i < old.length; i += 3) {
    const T = [old[i], old[i + 1], old[i + 2]], inn = T.map((p) => at(p) >= 0), n = inn[0] + inn[1] + inn[2]; if (!n) continue; if (n === 3) { tri.push(...T); continue; }
    const poly = []; for (let j = 0; j < 3; j++) { const p = T[j], q = T[(j + 1) % 3]; if (inn[j]) poly.push(p); if (inn[j] !== inn[(j + 1) % 3]) poly.push(edge(p, q)); }
    for (let j = 2; j < poly.length; j++) tri.push(poly[0], poly[j - 1], poly[j]);
  }
}
/** Halves the triangles near(p, q, r, longest edge) says matter, along their longest edge, until none of those is longer than `max` m. pos: where the points are */
export function refine(tri, from, near, mix, pos, max) {
  const made = new Map(), far = (p, q) => Math.hypot(pos[p * 3] - pos[q * 3], pos[p * 3 + 1] - pos[q * 3 + 1], pos[p * 3 + 2] - pos[q * 3 + 2]), todo = tri.splice(from);
  while (todo.length) {
    let c = todo.pop(), b = todo.pop(), a = todo.pop(); const l = [far(a, b), far(b, c), far(c, a)], m = Math.max(...l); if (m <= max || !near(a, b, c, m)) { tri.push(a, b, c); continue; }
    if (l[1] === m) [a, b, c] = [b, c, a]; else if (l[2] === m) [a, b, c] = [c, a, b];
    const k = Math.min(a, b) * 67108864 + Math.max(a, b); let h = made.get(k); if (h === undefined) made.set(k, (h = mix(a, b, 0.5))); todo.push(a, h, c, h, b, c);
  }
}
/** A point between two of the arrays { pos, nor, … } (sizes: { pos: 3, … }), added at the end; its number */
export function mixer(raw, sizes) { return (p, q, t) => { const n = raw.pos.length / 3; for (const [k, w] of Object.entries(sizes)) { const A = raw[k]; for (let c = 0; c < w; c++) A.push(A[p * w + c] + (A[q * w + c] - A[p * w + c]) * t); } return n; }; }

/** The ribs of one: out from the middle of it, all the way down one side, round the end and back up the other: [{ x, z, ux, uz, k, D }] (k: how much longer at a bend) */
export function ribs(f, step = 3.2) {
  const L = f.line, n = L.length - 1, out = [], dir = L.slice(1).map((b, i) => { const a = L[i], l = Math.hypot(b.x - a.x, b.z - a.z); return { x: (b.x - a.x) / l, z: (b.z - a.z) / l, l }; });
  const side = (s) => {
    const list = []; for (let i = 0; i <= n; i++) {
      const a = dir[Math.max(0, i - 1)], b = dir[Math.min(n - 1, i)], mx = a.x + b.x, mz = a.z + b.z, m = Math.hypot(mx, mz), cos = (a.x * mx + a.z * mz) / m; list.push({ x: L[i].x, z: L[i].z, ux: (-mz / m) * s, uz: (mx / m) * s, k: 1 / cos, D: L[i].D });
      if (i === n) break; const q = L[i + 1], parts = Math.ceil(b.l / step); for (let j = 1; j < parts; j++) { const t = j / parts; list.push({ x: L[i].x + (q.x - L[i].x) * t, z: L[i].z + (q.z - L[i].z) * t, D: L[i].D + (q.D - L[i].D) * t, t, i }); }
    }
    // (between two bends the ribs turn little by little from the one to the other)
    for (let i = 0; i < list.length; i++) if (list[i].t !== undefined) { const e = list[i], d = dir[e.i]; e.ux = -d.z * s; e.uz = d.x * s; e.k = 1; }
    return list;
  };
  const right = side(1), left = side(-1).reverse(), cap = (p, ux, uz) => { const m = 26; for (let j = 1; j < m; j++) { const a = (Math.PI * j) / m, c = Math.cos(a), q = Math.sin(a); out.push({ x: p.x, z: p.z, ux: ux * c + uz * q, uz: uz * c - ux * q, k: 1, D: p.D }); } };
  out.push(...right); cap(L[n], right.at(-1).ux, right.at(-1).uz); out.push(...left); cap(L[0], left.at(-1).ux, left.at(-1).uz); return out;
}
/** Paint on the bank of f, from z on for as long as the picture needs: { art, quads } for the wall painter (render.js paintMurals).
 *  side: 1 toward x+, -1 toward x-; middle(z): the x of the middle of it, deep(z): how deep it is */
export function bankArt(f, { art, z, side }, { middle, deep, base = () => 0 }) {
  const from = f.half + f.foot + 0.35, c = art % COLS, r = Math.floor(art / COLS), px = 1.5, U = (t) => (c * MW + px + t * (MW - 2 * px)) / (MW * COLS), V = (t) => 1 - (r * MH + px + t * (MH - 2 * px)) / 1024, slope = (washWide(f, deep(z)) - 0.45 - from) / Math.cos(f.lean), wide = (slope * MW) / MH, n = Math.ceil(wide / 1.6), quads = [], out = 0.035;
  const P = (t, up) => { const q = z + side * wide * (t - 0.5), m = middle(q), e = 0.05, dx = (middle(q + e) - middle(q - e)) / (2 * e), l = Math.hypot(dx, 1), D = deep(q), d = from + (washWide(f, D) - 0.45 - from) * up, u = d - f.half; const x = m + (side * d) / l, zz = q - (side * d * dx) / l; return [x - (side / l) * out * Math.sin(f.lean), base(x, zz) - D + f.rise + (u - f.foot) * f.tan + out, zz]; };
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; quads.push({ pts: [P(a, 0), P(b, 0), P(b, 1), P(a, 1)], uv: [U(a), V(1), U(b), V(0)] }); }
  return { art, quads };
}
/** Adds the concrete of every wash in `list` to raw ({ pos, nor, uv, wood, idx }), on land base(x, z), uv(x, z) → [u, v]. Returns how many triangles */
export function layWashes(raw, list, { base = () => 0, uv }) {
  const start = raw.idx.length, mix = mixer(raw, { pos: 3, nor: 3, uv: 2, wood: 1 });
  for (const f of list) {
    const others = list.filter((o) => o !== f), R = ribs(f), first = raw.pos.length / 3, from = raw.idx.length, H = [f.half, ...Array.from({ length: FOOT }, (_, i) => f.half + f.R * Math.sin((f.lean * (i + 1)) / FOOT))], m = H.length + 5;      // the middle, the floor, the foot, the top of the bank, and three of the cap
    const add = (r, d, y, nx, ny) => { const x = r.x + r.ux * d * r.k, z = r.z + r.uz * d * r.k; raw.pos.push(x, base(x, z) + y, z); raw.nor.push(-r.ux * nx, ny, -r.uz * nx); const t = uv(x, z); raw.uv.push(t[0], t[1]); raw.wood.push(1); };
    const sin = Math.sin(f.lean), cos = Math.cos(f.lean);
    for (const r of R) {
      const W = washWide(f, r.D); add(r, 0, -r.D, 0, 1);
      for (const d of H) { const u = d - f.half, a = u <= 0 ? 0 : Math.asin(Math.min(1, u / f.R)); add(r, d, -r.D + (u <= 0 ? 0 : f.R * (1 - Math.cos(a))), Math.sin(a), Math.cos(a)); }
      add(r, W, LIP.up, sin, cos); add(r, W, LIP.up, 0, 1); add(r, W + LIP.wide, LIP.up, 0, 1); add(r, W + LIP.wide + 0.05, -0.03, -0.7, 0.7);
    }
    for (let i = 0; i < R.length; i++) { const A = first + i * m, B = first + ((i + 1) % R.length) * m; const round = R[i].x === R[(i + 1) % R.length].x && R[i].z === R[(i + 1) % R.length].z; for (let j = 0; j < m - 1; j++) { const p = A + j, q = A + j + 1, s = B + j, t = B + j + 1; if (j || !round) raw.idx.push(p, q, s); raw.idx.push(q, t, s); } }
    // where another one is dug deeper, that one is what you see (and no cap goes across it)
    const P = raw.pos; for (const o of others) refine(raw.idx, from, (a, b, c, l) => Math.abs(washEdge(o, (P[a * 3] + P[b * 3] + P[c * 3]) / 3, (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3)) < Math.max(0.6, l), mix, P, 0.5);
    for (const o of others) cut(raw.idx, from, (p) => { const x = raw.pos[p * 3], z = raw.pos[p * 3 + 2], e = washEdge(o, x, z); return e > 2 ? e : digs(o, x, z) - (raw.pos[p * 3 + 1] - base(x, z)) + 0.035; }, mix);
  }
  return (raw.idx.length - start) / 3;
}
