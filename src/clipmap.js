// Geometry clipmaps: the land from the edge of town to the horizon as nested squares of one small grid. Each square round you is twice
// as wide as the one inside it and its points stand twice as far apart, so they look equally close together from where you are. No
// mesh is built for the land: one patch of 8 x 8 cells is drawn over and over, and each point looks up its height and its slope in
// a picture, one layer for each square. The squares go along with you, two patches at a time. Toward a square's edge every other point
// slides onto its neighbor, so that there it is the coarser square it meets: no cracks, and nothing jumps as you ride.
// What no one in town can see (flat land in the haze, the sea, valleys behind a ridge) is found once and never drawn.
// Pure numbers and shader text; hills.js draws it. tests/clipmap.accuracy.test.js.
export const CLIP = {
  N: 8,                                         // cells a side of the patch
  HALF: { high: 64, medium: 64, low: 48 },      // cells from the middle of a square to its edge
  SPARE: 32,                                    // cells more in the picture, all round: how far the innermost square can go along with you (then all of them stay)
  SLIDE: 0.25,                                  // the outer share of a square over which it turns into the next (the one inside it may reach three quarters of the way out)
  NEAREST: [12, 28],                            // the innermost cells are at most this share of the way to where the land begins; and the second if the heights are known that closely
  TURN: Math.PI / 18,                           // the way you look, to so much: the patches are laid out anew when it changes
  RAYS: 360, STEP: 1.05,                        // for what hides behind nearer land: ways looked, and from one look to the next
  SURE: 0.004, ROAM: 0.85,                      // how much lower it has to be (as a slope), and the share of a ridge's height that counts, for where in town you stand
};

/** The squares for land from r0 to R metres whose heights are known every `step` metres: { half (cells), cells: [metres from point to point, innermost first], n: points a side of a layer, r0, R } */
export function squares(r0, R, quality = 'high', step = 0) {
  const half = CLIP.HALF[quality] || CLIP.HALF.medium, end = R * 0.97, cells = [end / half]; const [a, b] = CLIP.NEAREST; while (cells.length < 10 && (cells[0] > r0 / a || (cells[0] > r0 / b && cells[0] > step))) cells.unshift(cells[0] / 2);
  return { half, cells, n: 2 * (half + CLIP.SPARE) + 1, r0, R: end };
}
/** Where the middles of the squares are for somebody at (x, z), in cells of each: on the next square's patches, so that the patches of one always end where the other's begin */
export function middles(S, x, z) { const s = CLIP.N * 2, most = CLIP.SPARE * S.cells[0], on = (v, c) => Math.round(Math.max(-most, Math.min(most, v)) / c / s) * s + 0; return S.cells.map((c) => [on(x, c), on(z, c)]); }

/**
 * The land as pictures, a bit at a time (a generator). land: hills.js landOf; sunk(d): how far the earth has curved away. haze: how far off flat ground is gone in it (m); flat: lower than that over the horizon (as a slope)
 * it is all haze (dim: farther off than deep m); water: leave the sea out; eye: m. Returns { px: half floats, four a point (height, slope east, slope south, 0), seen: a flag for each patch of each layer, tops: its highest point, count } or null if there is nothing to see
 */
export function* clipPictures(land, S, sunk, { haze = 1900, flat = 0.0015, dim = flat, deep = 0, water = false, eye = 45 } = {}) {
  const { n, half: H, cells, r0, R } = S, o = H + CLIP.SPARE, side = (n - 1) / CLIP.N, px = new Uint16Array(n * n * 4 * cells.length), seen = new Uint8Array(side * side * cells.length), tops = new Float32Array(side * side * cells.length), w = n + 2, h = new Float32Array(w * w), sky = yield* skyline(land, r0, R, sunk, eye); let count = 0;
  for (let l = 0; l < cells.length; l++) {
    const c = cells[l], at = (i) => (i - o) * c;
    for (let j = 0; j < w; j++) { const z = at(j - 1); for (let i = 0; i < w; i++) h[j * w + i] = land.at(at(i - 1), z); if (j % 8 === 7) yield; }
    for (let j = 0; j < n; j++) { const z = at(j); for (let i = 0; i < n; i++) {
      const k = (j + 1) * w + i + 1, q = (l * n * n + j * n + i) * 4, x = at(i); px[q] = toHalf(h[k] - sunk(Math.hypot(x, z))); px[q + 1] = toHalf((h[k + 1] - h[k - 1]) / (2 * c)); px[q + 2] = toHalf((h[k + w] - h[k - w]) / (2 * c));
    } if (j % 16 === 15) yield; }
    // which patches there is anything to see of
    for (let b = 0; b < side; b++) { for (let a = 0; a < side; a++) {
      const x0 = at(a * CLIP.N), z0 = at(b * CLIP.N), s = CLIP.N * c, nx = Math.max(x0, -x0 - s, 0), nz = Math.max(z0, -z0 - s, 0), near = Math.hypot(nx, nz), far = Math.hypot(Math.max(Math.abs(x0), Math.abs(x0 + s)), Math.max(Math.abs(z0), Math.abs(z0 + s))); if (far <= r0 || near >= R) continue;
      let top = -Infinity, dry = !water, up = -9; for (let j = 0; j <= CLIP.N; j++) for (let i = 0; i <= CLIP.N; i++) { const v = h[(b * CLIP.N + j + 1) * w + a * CLIP.N + i + 1], d = Math.max(r0, Math.hypot(x0 + i * c, z0 + j * c)), t = v - sunk(d); if (t > top) top = t; if (t / d > up) up = t / d; if (v + land.sea >= 1) dry = true; }
      if (!dry || (near >= haze && up <= (near > deep ? dim : flat)) || hidden(sky, x0 + s / 2, z0 + s / 2, s * 0.7072, top, eye)) continue; tops[l * side * side + b * side + a] = top; seen[l * side * side + b * side + a] = 1; count++;
    } yield; }
  }
  return count ? { px, seen, tops, count } : null;
}
/** For each way round, the steepest slope from the eye up to the land before each distance: { up: RAYS x steps, d: the steps } */
export function* skyline(land, r0, R, sunk, eye) {
  const d = [r0]; while (d[d.length - 1] * CLIP.STEP < R) d.push(d[d.length - 1] * CLIP.STEP); const up = new Float32Array(CLIP.RAYS * d.length);
  for (let k = 0; k < CLIP.RAYS; k++) { const a = (k / CLIP.RAYS) * 2 * Math.PI, x = Math.cos(a), z = Math.sin(a); let best = -9; for (let j = 0; j < d.length; j++) { best = Math.max(best, (land.at(x * d[j], z * d[j]) - sunk(d[j]) - eye) / d[j]); up[k * d.length + j] = best; } if (k % 24 === 23) yield; }
  return { up, d };
}
/** Is a patch wholly behind nearer land? (x, z): its middle, r: its radius, top: its highest point (m) */
export function hidden({ up, d }, x, z, r, top, eye) {
  const D = Math.hypot(x, z), near = D - r; if (near < d[0] * 1.5) return false; let j = -1; while (j + 1 < d.length && d[j + 1] < near * 0.95) j++; if (j < 0) return false;
  const want = (top - eye) / (top > eye ? near : D + r) + CLIP.SURE, a = (Math.atan2(z, x) / (2 * Math.PI)) * CLIP.RAYS, w = (Math.asin(r / D) / (2 * Math.PI)) * CLIP.RAYS;
  for (let k = Math.floor(a - w) - 1; k <= Math.ceil(a + w) + 1; k++) { const u = up[(((k % CLIP.RAYS) + CLIP.RAYS) % CLIP.RAYS) * d.length + j]; if (u * CLIP.ROAM <= want) return false; } return true;
}

/** The patches to draw for somebody at (x, z), the near ones first, so that what they hide costs nothing: [first column, first row (in cells of its layer, from the middle of the land), layer, how far (squared), its number in `seen`]. view: wedge(); room: how far you may go (m) before it is asked again */
export function patches(S, seen, x, z, view = null, room = 0) {
  const M = middles(S, x, z), { half: H, cells } = S, N = CLIP.N, side = (S.n - 1) / N, o = H + CLIP.SPARE, out = [];
  for (let l = 0; l < cells.length; l++) {
    const c = cells[l], [mx, mz] = M[l], q = l && M[l - 1], own = [];
    for (let j = mz - H; j < mz + H; j += N) for (let i = mx - H; i < mx + H; i += N) {
      const k = l * side * side + ((j + o) / N) * side + (i + o) / N; if (!seen[k]) continue;
      if (q && i * 2 >= q[0] - H && i * 2 + 2 * N <= q[0] + H && j * 2 >= q[1] - H && j * 2 + 2 * N <= q[1] + H) continue;      // (that is the next one in)
      const dx = (i + N / 2) * c - x, dz = (j + N / 2) * c - z; if (view && !within(view, dx, dz, N * c * 0.7072 + room)) continue; own.push([i, j, l, dx * dx + dz * dz, k]);
    }
    own.sort((a, b) => a[3] - b[3]); for (const p of own) out.push(p);
  }
  return out;
}
/** What a camera can see of the land round it, from above: [the way it looks, how far to each side], in steps of TURN so that it seldom changes; null: all round. m: its world matrix, tx, ty: the tangents of half its angles */
export function wedge(m, tx, ty) {
  const way = Math.atan2(-m[10], -m[8]); let side = 0;
  for (const [a, b] of [[tx, ty], [tx, -ty], [-tx, ty], [-tx, -ty]]) { const x = m[0] * a + m[4] * b - m[8], y = m[1] * a + m[5] * b - m[9], z = m[2] * a + m[6] * b - m[10], h = Math.hypot(x, z); if (h < Math.abs(y) * 0.7) return null; let d = Math.abs(Math.atan2(z, x) - way); if (d > Math.PI) d = 2 * Math.PI - d; if (d > side) side = d; }
  const n = Math.ceil(side / CLIP.TURN) + 1; return n * CLIP.TURN > 2.4 ? null : [Math.round(way / CLIP.TURN) * CLIP.TURN, n * CLIP.TURN];
}
/** Is any of a disc of radius r round (x, z) in the wedge? */
export function within([way, side], x, z, r) { const d = Math.hypot(x, z); if (d <= r) return true; let a = Math.abs(Math.atan2(z, x) - way) % (2 * Math.PI); if (a > Math.PI) a = 2 * Math.PI - a; return a <= side + Math.asin(r / d); }

/** How far a point q cells from its square's middle has slid onto the coarser grid, 0..1, and where point (i, j) of a patch ends up, in cells (JS twins of the shader) */
export const slid = (q, half) => Math.max(0, Math.min(1, (q / half - (1 - CLIP.SLIDE)) / CLIP.SLIDE));
export function pointAt(S, [x, z, l], i, j, M) { const px = x + i, pz = z + j, k = slid(Math.max(Math.abs(px - M[l][0]), Math.abs(pz - M[l][1])), S.half); return [px - (i & 1) * k, pz - (j & 1) * k]; }

/** The patch: points 0..N each way. Its diagonals run to the points that stay, so a patch that has slid all the way is the coarser grid's triangles too */
export function patchGrid() {
  const n = CLIP.N + 1, pos = new Float32Array(n * n * 3), idx = new Uint16Array(CLIP.N * CLIP.N * 6); let q = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { pos[(j * n + i) * 3] = i; pos[(j * n + i) * 3 + 2] = j; }
  for (let j = 0; j < CLIP.N; j++) for (let i = 0; i < CLIP.N; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; for (const v of (i + j) & 1 ? [a, c, b, b, c, d] : [a, c, d, a, d, b]) idx[q++] = v; }
  return { pos, idx };
}
const F32 = new Float32Array(1), U32 = new Uint32Array(F32.buffer);
/** A number as a half float, to the nearest */
export function toHalf(v) { F32[0] = v; const b = U32[0], s = (b >>> 16) & 0x8000, e = ((b >>> 23) & 255) - 112; if (e <= 0) return s; if (e > 30) return s | 0x7bff; return s | ((e << 10) + (((b & 0x7fffff) + 0x1000) >>> 13)); }

/** aAt: the patch's first column and row, its layer, metres a cell; aMid: the middle of its square. Leaves kP (m), kT (height, slopes) */
export const CLIP_PARS = `
attribute vec4 aAt; attribute vec2 aMid; uniform highp sampler2DArray kLand; uniform vec4 kClip;      // half a square, points a side, where the land begins (m), metres above the sea
vec2 kP; vec4 kT;
`;
export const CLIP_NORMAL = `
  { vec2 g = position.xz; kP = aAt.xy + g; vec2 q = abs(kP - aMid); float k = clamp((max(q.x, q.y) / kClip.x - ${(1 - CLIP.SLIDE).toFixed(3)}) / ${CLIP.SLIDE.toFixed(3)}, 0.0, 1.0);
    kP -= step(0.5, mod(g, 2.0)) * k; kP *= max(1.0, kClip.z / (aAt.w * max(length(kP), 0.001)));      // (what would lie under the town is drawn up to its edge)
    kT = textureLod(kLand, vec3((kP + ${CLIP.SPARE.toFixed(1)} + kClip.x + 0.5) / kClip.y, aAt.z), 0.0); kP *= aAt.w; }
  vec3 objectNormal = normalize(vec3(-kT.y, 1.0, -kT.z));
`;
