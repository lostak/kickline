// The pictures the game paints for itself out of plain numbers: walls, leaves, twigs, the skin of a treetop. Nothing in here knows the page or three.js, so that the
// painter (painter.js) can do it on a thread of its own while a place is on its way; whoever needs one sooner paints it there and then (brush.js). The same on every device.
import { rng } from './rng.js';

// ======== walls (facade.js) ========
export const WT = 256, WALL_LAYERS = 6;
export const STUCCO = { grain: 0.17, trowel: 0.3 };
export function wallTexels() { const g = wallLayers(); for (;;) { const r = g.next(); if (r.done) return r.value; } }
export function* wallLayers() {                                 // (a layer at a time, so loading can do it in the gaps)
  const N = WT, px = new Uint8Array(N * N * 4 * WALL_LAYERS), H = new Float32Array(N * N), A = new Float32Array(N * N), R = new Float32Array(N * N);
  let s = 7; const grain = new Float32Array(4096); for (let i = 0; i < 4096; i++) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; grain[i] = (s >>> 8) / 16777216; }
  const g = (i, j) => grain[(i * 61 + j * 127) & 4095];
  // soft noise that repeats with the tile
  const soft = (x, y, f) => { const u = (x / N) * f, v = (y / N) * f, i = u | 0, j = v | 0; let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const p = (m, n) => g(m % f, (n % f) + f * 3); return (p(i, j) * (1 - a) + p(i + 1, j) * a) * (1 - b) + (p(i, j + 1) * (1 - a) + p(i + 1, j + 1) * a) * b; };
  const edge = (f, w) => Math.min(1, Math.min(f, 1 - f) / w);
  const LAY = [
    (x, y) => {                                                               // brick: 25 cm x 8.3 cm, running bond
      const v = (y / N) * 24, r = v | 0, u = (x / N) * 8 + (r % 2) * 0.5, c = (u | 0) % 8, m = Math.min(edge(u - (u | 0), 0.04), edge(v - r, 0.12)), t = g(c + 11, r + 5);
      return m < 0.5 ? [1.22 + 0.1 * g(x, y), 0, 1] : [0.80 + 0.36 * t + 0.09 * g(x, y) - (t > 0.93 ? 0.25 : 0), 0.7 + 0.3 * t, 0.9];
    },
    (x, y) => { const n = soft(x, y, 128), t = soft(x, y, 28), m = soft(x, y, 8); return [0.93 + 0.07 * n + 0.03 * t + 0.06 * m, STUCCO.grain * n + STUCCO.trowel * t, 0.95]; },   // stucco: sandy, and not quite even where the trowel went (lumps of 3 cm looked like crumpled paper)
    (x, y) => { const v = (y / N) * 14, f = v - (v | 0), t = g(v | 0, 40); return [(0.95 + 0.08 * t + 0.03 * soft(x, y, 32)) * (f > 0.9 ? 0.62 : 1), 1.5 * (1 - f), 0.7]; },   // boards, each lapped over the next
    (x, y) => {                                                               // concrete: panel joints and tie holes
      const e = Math.min(edge(x / N, 0.012), edge(y / N, 0.012)), hx = ((x / N) * 2) % 1 - 0.5, hy = ((y / N) * 2) % 1 - 0.5, tie = hx * hx + hy * hy < 0.0012;
      return [(0.92 + 0.1 * soft(x, y, 6) + 0.06 * soft(x, y, 48)) * (e < 1 || tie ? 0.62 : 1), e < 1 || tie ? 0 : 0.8, 0.88];
    },
    (x, y) => {                                                               // cut stone: 1 m x 50 cm
      const v = (y / N) * 4, r = v | 0, u = (x / N) * 2 + (r % 2) * 0.5, m = Math.min(edge(u - (u | 0), 0.014), edge(v - r, 0.028)), t = g((u | 0) % 2 + 7, r + 60);
      return m < 1 ? [0.66, 0, 1] : [0.92 + 0.1 * t + 0.07 * soft(x, y, 40), 1, 0.85];
    },
    (x, y) => { const f = ((x / N) * 16) % 1, w = Math.min(1, Math.max(0, 0.5 + 1.6 * Math.sin(f * 6.2832))); return [0.88 + 0.14 * w + 0.05 * soft(x, y, 4), 1.1 * w, 0.55]; },   // ribbed metal
  ];
  for (let L = 0; L < LAY.length; L++) {
    const f = LAY[L];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = y * N + x, q = f(x, y); A[o] = q[0]; H[o] = q[1]; R[o] = q[2]; }
    let mean = 0; for (let o = 0; o < N * N; o++) mean += A[o]; mean /= N * N;                    // from far off a wall is just its colour
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const o = y * N + x, p = (L * N * N + o) * 4, dx = H[y * N + ((x + N - 1) & (N - 1))] - H[y * N + ((x + 1) & (N - 1))], dy = H[((y + N - 1) & (N - 1)) * N + x] - H[((y + 1) & (N - 1)) * N + x];
      px[p] = Math.min(255, (A[o] / mean) * 128); px[p + 1] = 128 + Math.max(-1, Math.min(1, dx * 0.8)) * 127; px[p + 2] = 128 + Math.max(-1, Math.min(1, dy * 0.8)) * 127; px[p + 3] = R[o] * 255;
    }
    yield L;
  }
  return px;
}

// ======== the skin of a treetop (leafskin.js) ========
export const SKIN = { px: 256, m: 1.15, leaves: 620, long: [15, 23], needles: 1500 };      // pixels across; m across on a tree of the usual size; how many leaves, and half as long as they are, in pixels

export function skinPixels(N = SKIN.px) {
  let s = 20261227; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, k = N / 256, px = new Uint8Array(N * N * 4), L = new Float32Array(N * N).fill(0.05), G = new Float32Array(N * N).fill(0.5), P = new Float32Array(N * N).fill(0.08);
  // one leaf or needle: middle, half its length and width, the way it points; paint(a, b) with a from stalk (-1) to tip (1), b across
  const stroke = (cx, cy, l, w, ang, paint) => {
    const X = Math.floor(cx), Y = Math.floor(cy), c = Math.cos(ang), n = Math.sin(ang), rx = Math.ceil(Math.abs(c) * l + Math.abs(n) * w), ry = Math.ceil(Math.abs(n) * l + Math.abs(c) * w);
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) { const a = (x * c + y * n) / l, b = (y * c - x * n) / w; if (Math.abs(a) < 1 && Math.abs(b) < 1) paint(a, b, ((Y + y) & (N - 1)) * N + ((X + x) & (N - 1))); }
  };
  for (let i = 0; i < SKIN.leaves; i++) {
    // (the later ones lie on top, out in the light)
    const t = i / SKIN.leaves, l = (SKIN.long[0] + (SKIN.long[1] - SKIN.long[0]) * rnd()) * k, shade = (0.16 + 0.72 * t) * (0.82 + 0.36 * rnd()), turn = rnd(), fold = rnd() < 0.5 ? 1 : -1;
    stroke(rnd() * N, rnd() * N, l, l * (0.42 + 0.12 * rnd()), -Math.PI / 2 + (rnd() - 0.5) * 3.4, (a, b, o) => {
      const e = 1 - a * a, edge = e * Math.sqrt(1 / Math.sqrt(e)) * (1 - 0.28 * a), q = Math.abs(b) / (edge || 1e-6); if (q >= 1) return;
      L[o] = shade * (q > 0.86 ? 0.72 : 1) * (1 + 0.13 * Math.sign(b) * fold) * (q < 0.09 ? 1.18 : 1); G[o] = 0.5 + (turn - 0.5) * 0.9 + 0.1 * Math.sign(b);
    });
  }
  for (let i = 0; i < SKIN.needles; i++) { const t = i / SKIN.needles, l = (9 + 8 * rnd()) * k, shade = (0.14 + 0.72 * t) * (0.8 + 0.4 * rnd()); stroke(rnd() * N, rnd() * N, l, 1.5 * k, -Math.PI / 2 + (rnd() - 0.5) * 2.2, (a, b, o) => { P[o] = shade; }); }
  // half as light as can be on the whole, as the noise is: a tree doesn't change its shade as you come nearer
  const mean = (A) => { let q = 0; for (let i = 0; i < A.length; i++) q += A[i]; return q / A.length; }, kl = 0.5 / mean(L), kp = 0.5 / mean(P);
  for (let i = 0; i < N * N; i++) { px[i * 4] = Math.min(255, L[i] * kl * 255); px[i * 4 + 1] = Math.max(0, Math.min(255, G[i] * 255)); px[i * 4 + 2] = Math.min(255, P[i] * kp * 255); px[i * 4 + 3] = 255; }
  return px;
}

// ======== leaves (leaves.js) ========
export const LEAF_PX = 256, LEAF_LEVELS = 9;          // the texture is two squares side by side: a leafy spray, a bough of needles
// ---- the paint: R light (0.5 = the leaf's own colour), G how young and yellow, B wood, A cut-out ----
export const paintLeaves = (N = LEAF_PX) => run(paintSlices(N));
function* paintSlices(N) {
  const W = N * 2, px = new Uint8Array(W * N * 4), r = rng(2025), S = N / 256;
  const dot = (x0, x, y, l, g, b) => { x = Math.round(x); y = Math.round(y); if (x < 1 || y < 1 || x > N - 2 || y > N - 2) return; const i = (y * W + x0 + x) * 4; px[i] = l; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255; };
  const twig = (x0, ax, ay, bx, by, w) => { const n = Math.ceil(Math.hypot(bx - ax, by - ay)); for (let i = 0; i <= n; i++) { const t = i / n, k = w * (1 - 0.6 * t); for (let q = -k; q <= k; q += 0.7) dot(x0, ax + (bx - ax) * t + q * (by - ay) / n, ay + (by - ay) * t - q * (bx - ax) / n, 96 + 30 * q / k, 0, 255); } };
  // one leaf from its stalk: a pointed oval, a pale rib, one half lighter than the other
  const leaf = (x0, x, y, a, len, wid, l, g) => {
    const c = Math.cos(a), s = Math.sin(a);
    for (let u = 0; u <= len; u += 0.6) { const t = u / len, w = wid * Math.sin(Math.PI * Math.pow(t, 0.72)); for (let v = -w; v <= w; v += 0.6) dot(x0, x + c * u - s * v, y + s * u + c * v, Math.max(0, Math.min(255, l + (Math.abs(v) < 0.7 ? 26 : v > 0 ? 9 : -12) + 14 * (t - 0.5))), g, 0); }
  };
  // a spray: twigs out from the middle and shoots off them, small leaves on all of it, the deeper ones first and darker
  const mid = N / 2, shoots = [];
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * Math.PI * 2 + (r() - 0.5) * 0.4, l = (0.7 + 0.24 * r()) * mid, x = mid + Math.cos(a) * l, y = mid + Math.sin(a) * l; twig(0, mid, mid, x, y, 1.5 * S); shoots.push([mid, mid, a, l]);
    for (const [t, side] of [[0.38, 0.75], [0.6, -0.7]]) { const b = a + side * (0.8 + 0.4 * r()), q = (0.36 + 0.14 * r()) * mid, u = mid + Math.cos(a) * l * t, v = mid + Math.sin(a) * l * t; twig(0, u, v, u + Math.cos(b) * q, v + Math.sin(b) * q, S); shoots.push([u, v, b, q]); }
  }
  for (let pass = 0; pass < 3; pass++) for (const [x, y, a, l] of shoots) { yield; for (let i = 0, n = Math.round(l / (11 * S)); i < n; i++) {
    const t = (0.12 + 0.88 * (i + r() * 0.8) / n) * l, side = (i + pass) % 2 ? 1 : -1, b = a + side * (0.45 + r() * 0.8), len = (13 + 7 * r()) * S;
    leaf(0, x + Math.cos(a) * t, y + Math.sin(a) * t, b, len, len * 0.3, [82, 112, 140][pass] + (r() - 0.5) * 34, r() < 0.25 ? 150 + 100 * r() : 60 * r());
  } }
  for (let i = 0; i < 9; i++) leaf(0, mid + (r() - 0.5) * 16 * S, mid + (r() - 0.5) * 16 * S, r() * 6.28, 17 * S, 5 * S, 105 + 40 * r(), 60 * r());
  // a bough: its stem up the middle of the second square, side shoots, needles thick along all of them
  const bough = (ax, ay, a, l, w, n, nl) => {
    twig(N, ax, ay, ax + Math.cos(a) * l, ay + Math.sin(a) * l, w);
    for (let i = 0; i < n; i++) { const t = (i + r()) / n * l, side = i % 2 ? 1 : -1, b = a + side * (0.5 + r() * 0.6), k = nl * (0.75 + r() * 0.5), x = ax + Math.cos(a) * t, y = ay + Math.sin(a) * t, L = 84 + r() * 84, g = t > l * 0.8 ? 190 : 50 * r(); for (let u = 0; u < k; u += 0.6) for (let q = 0; q < 2; q++) dot(N, x + Math.cos(b) * u + q, y + Math.sin(b) * u, L + 22 * u / k, g, 0); }
  };
  for (let i = 0; i < 9; i++) { const t = 0.04 + 0.76 * i / 9, l = 0.5 * N * Math.sin(Math.PI * Math.min(0.96, 0.36 + t * 0.62)) * (0.8 + 0.25 * r()); yield; for (const s of [-1, 1]) bough(mid, (t + 0.02 * s) * N, Math.PI / 2 - s * (0.85 - 0.25 * t), l, 1.2 * S, Math.round(l / (0.8 * S)), 10 * S); }
  bough(mid, 2, Math.PI / 2, N * 0.95, 2 * S, 230, 11 * S); yield;
  // bare pixels take the colour of the paint beside them, or a dark rim shows round every leaf
  let rim = []; for (let i = 0; i < W * N; i++) if (px[i * 4 + 3]) rim.push(i);
  for (let pass = 0; pass < 6; pass++) { const next = []; for (const i of rim) for (const o of [1, -1, W, -W]) { const j = i + o; if (j < 0 || j >= W * N || px[j * 4] || px[j * 4 + 3]) continue; px[j * 4] = px[i * 4] || 1; px[j * 4 + 1] = px[i * 4 + 1]; px[j * 4 + 2] = px[i * 4 + 2]; next.push(j); } rim = next; yield; }
  return px;
}
export const cover = (d, w, h, half) => { let n = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w / 2; x++) if (d[(y * w + x + half * w / 2) * 4 + 3] > 127) n++; return n / (w / 2 * h); };
// smaller and smaller copies, each as full as the first: plain shrinking would thin a tree out as you ride away
export const leafLevels = (base = paintLeaves(), N = LEAF_PX) => run(levelSlices(base, N));
function* levelSlices(base, N) {
  const out = [{ data: base, width: N * 2, height: N }], want = [cover(base, N * 2, N, 0), cover(base, N * 2, N, 1)]; let soft = Float32Array.from(base); yield;
  for (let l = 1; l < LEAF_LEVELS; l++) {
    const w = N * 2 >> l, h = N >> l, W = w * 2, next = new Float32Array(w * h * 4);
    for (let y = 0; y < h; y++) { if (y % 16 === 15) yield; for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; let a = 0, c = [0, 0, 0]; for (const i of [0, 4, W * 4, W * 4 + 4]) { const p = (y * 2 * W + x * 2) * 4 + i, k = soft[p + 3] + 0.01; a += soft[p + 3]; for (let q = 0; q < 3; q++) c[q] += soft[p + q] * k; } for (let q = 0; q < 3; q++) next[o + q] = c[q] / (a + 0.04); next[o + 3] = a / 4; } }
    soft = next; const data = new Uint8Array(next.length);
    for (let half = 0; half < 2; half++) {
      const bins = new Uint32Array(256), at = (x, y) => next[(y * w + x + half * w / 2) * 4 + 3]; for (let y = 0; y < h; y++) for (let x = 0; x < w / 2; x++) bins[at(x, y) | 0]++;
      let cut = 255; for (let left = Math.round(want[half] * w / 2 * h); cut > 1 && (left -= bins[cut]) > 0;) cut--;       // the level that keeps the share it had
      for (let y = 0; y < h; y++) for (let x = 0; x < w / 2; x++) { const o = (y * w + x + half * w / 2) * 4; for (let q = 0; q < 3; q++) data[o + q] = next[o + q]; data[o + 3] = Math.min(255, next[o + 3] * 127.5 / cut); }
    }
    out.push({ data, width: w, height: h });
  }
  return out;
}
export function* leafSlices() { return yield* levelSlices(yield* paintSlices(LEAF_PX), LEAF_PX); }
const run = (it) => { for (;;) { const q = it.next(); if (q.done) return q.value; } };

// ======== a tree without leaves (bare.js) ========
export const TWIG_PX = 256, LIMBS = 11, FORKS = 4;
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((c) => c / l); };
// how far out the crown reaches at height y: widest a little under its middle, round on top
export const reachAt = (y) => 0.98 * Math.sqrt(Math.max(0.02, 1 - Math.abs((y + 0.12) / (y > -0.12 ? 1.12 : 0.95)) ** 2.2));
/**
 * Its wood: [{ a, b, r0, r1, level }], a to b (crown space), r0 and r1 thick. Level 0: the trunk going on up; 1: limbs off it; 2: branches; 3: twigs; 4: their tips (in the
 * picture only). Limbs leave the trunk steeply and bend outward and up toward the light.
 */
export function skeleton(seed = 77) {
  const r = rng(seed), out = [], put = (a, b, r0, r1, level) => { out.push({ a, b, r0, r1, level }); return b; };
  // none grows far out of the crown's round shape, whatever the dice say: shorter there, each to its own measure, or the outline was a clipped hedge
  const over = (p) => Math.max(Math.hypot(p[0], p[2]) / reachAt(Math.max(-1, Math.min(0.97, p[1]))), p[1] / 0.97);
  const held = (from, to) => { const most = 0.84 + 0.2 * r(); let k = 1; while (k > 0.25 && over(add(from, add(to, from, -1), k)) > most) k -= 0.08; return add(from, add(to, from, -1), k); };
  const split = (along, d, len, rad, level) => {       // (along: 0..1 -> a point of the wood it grows from)
    if (level > 4) return;
    const side = unit([d[2] + 0.01, 0, -d[0]]), other = unit([side[1] * d[2] - side[2] * d[1], side[2] * d[0] - side[0] * d[2], side[0] * d[1] - side[1] * d[0]]), n = level === 2 ? FORKS : level === 3 ? 5 : 3, turn = r() * 6.28;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.55 + r() * 0.35) / n, a = turn + i * 2.4, w = 0.55 + 0.4 * r(), e = unit(add(add(add(d, side, Math.cos(a) * w), other, Math.sin(a) * w), [0, 1, 0], 0.16)), from = along(0.3 + 0.7 * t), l = len * (0.62 + 0.24 * r()) * (1.1 - 0.35 * t), to = held(from, add(from, e, l));
      put(from, to, rad * (1 - 0.45 * t) * 0.62, rad * 0.22, level); const way = add(to, from, -1); split((t) => add(from, way, t), unit(way), Math.hypot(...way), rad * 0.5, level + 1);
    }
  };
  let p = [0, -1.05, 0]; for (let i = 0; i < 3; i++) p = put(p, [(r() - 0.5) * 0.12 * (i + 1), -1.05 + 0.5 * (i + 1), (r() - 0.5) * 0.12 * (i + 1)], 0.05 - 0.014 * i, 0.036 - 0.014 * i, 0);
  const at = (y) => { const k = Math.min(2, Math.floor((y + 1.05) / 0.5)), { a, b } = out[k], t = (y - a[1]) / (b[1] - a[1]); return add(a, add(b, a, -1), t); };
  for (let i = 0; i < LIMBS; i++) {
    const t = i / (LIMBS - 1), from = at(-0.92 + 1.3 * t), a = i * 2.39996 + r() * 0.5, up = 0.55 + 0.75 * t, d = unit([Math.cos(a), up, Math.sin(a)]), len = (0.92 - 0.34 * t) * (0.9 + 0.2 * r()), knee = held(from, add(from, d, len * 0.5)), to = held(knee, add(knee, unit([d[0], d[1] * 1.25, d[2]]), len * 0.55)), rad = 0.03 - 0.013 * t;
    put(from, knee, rad, rad * 0.75, 1); put(knee, to, rad * 0.75, rad * 0.35, 1); const way = unit(add(to, from, -1)); split((t) => (t < 0.5 ? add(from, add(knee, from, -1), t * 2) : add(knee, add(to, knee, -1), t * 2 - 1)), way, Math.hypot(...add(to, from, -1)), rad, 2);
  }
  return out;
}
// ---- the picture: the left square a spray of twigs, growing from the middle of its lower edge; the right one the whole tree from the side. As the leaves' (R light, B wood, A cut-out) ----
export function paintTwigs(N = TWIG_PX) {
  const W = N * 2, px = new Uint8Array(W * N * 4), r = rng(41), S = N / 256;
  const dot = (x0, x, y, l) => { x = Math.round(x); y = Math.round(y); if (x < 1 || y < 1 || x > N - 2 || y > N - 2) return; const i = (y * W + x0 + x) * 4; px[i] = Math.max(px[i], l); px[i + 2] = 255; px[i + 3] = 255; };
  const line = (x0, ax, ay, bx, by, w0, w1, light) => { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 1.4)); for (let i = 0; i <= n; i++) { const t = i / n, k = Math.max(0.35, w0 + (w1 - w0) * t); for (let q = -k; q <= k; q += 0.5) dot(x0, ax + (bx - ax) * t + q * (by - ay) / n * 1.4, ay + (by - ay) * t - q * (bx - ax) / n * 1.4, light + 34 * (q / k)); } };
  const grow = (x, y, a, l, w, level) => { const bend = (r() - 0.5) * 0.3, mx = x + Math.cos(a) * l * 0.5, my = y + Math.sin(a) * l * 0.5, ex = mx + Math.cos(a + bend) * l * 0.5, ey = my + Math.sin(a + bend) * l * 0.5; line(0, x, y, mx, my, w, w * 0.8, 120); line(0, mx, my, ex, ey, w * 0.8, w * 0.5, 130);
    if (level < 3) for (let i = 0, n = [7, 5, 3][level]; i < n; i++) { const t = (i + 0.6 + 0.3 * r()) / n, s = i % 2 ? 1 : -1; grow(x + (ex - x) * t, y + (ey - y) * t, a + s * (0.45 + 0.35 * r()), l * (0.56 - 0.2 * t) * (0.85 + 0.3 * r()), w * 0.62, level + 1); } };
  for (const [a, l] of [[1.57, 0.93], [1.12, 0.74], [2.02, 0.74]]) grow(N / 2, 1, a + (r() - 0.5) * 0.1, l * N, 1.9 * S, 0);
  const X = (v) => (v * 0.49 + 0.5) * N, Y = (v) => (v * 0.49 + 0.5) * N;
  for (const { a, b, r0, r1, level } of [...skeleton()].sort((p, q) => q.level - p.level)) line(N, X(a[0]), Y(a[1]), X(b[0]), Y(b[1]), r0 * N * 0.49 * 0.9, r1 * N * 0.49 * 0.9, 96 + 24 * a[2] + level * 7);
  return px;
}

/** What the painter does, in this order: what a place needs first */
export const JOBS = { wall: wallTexels, skin: () => skinPixels(), twigs: () => leafLevels(paintTwigs(), TWIG_PX), leaves: () => leafLevels() };
