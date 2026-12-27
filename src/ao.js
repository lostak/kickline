// Ambient occlusion baked from Kickline City's heightfield: the ground darkens where ramps, ledges,
// walls and towers rise next to it (ramp bottoms, under ledges, inside bowls), like light really
// falls in a skatepark. Pure functions (tested in tests/ao.accuracy.test.js); render.js turns the
// result into one small texture that the ground, park and box materials sample in world space.

// heights on a regular grid: n x n cells of `cell` metres centred on (0, 0)
export function heightGrid(height, half, cell) {
  const n = Math.round((half * 2) / cell);
  const h = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    const z = -half + (j + 0.5) * cell;
    for (let i = 0; i < n; i++) h[j * n + i] = height(-half + (i + 0.5) * cell, z);
  }
  return { h, n, cell, half };
}

const all = (rows) => { let q; do q = rows.next(); while (!q.done); return q.value; };
const DIRS = 12;
const STEPS = [0.5, 1, 1.75, 2.75, 4, 5.5];    // metres out along each direction

// Horizon-based AO per cell: for each direction, the steepest rise in reach (as an elevation angle);
// AO = 1 - strength * mean(sin(angle)), so open flat ground is 1 and a cell hemmed in by walls on every
// side drops toward 1 - strength. Rises far away count less (falloff), so a tower 5 m off barely shades.
export const aoFromGrid = (g, o) => all(aoRows(g, o));
/** The same a row at a time, for work done while you play: it hands over after each one, and returns the whole at the end */
export function* aoRows(g, { strength = 0.75, falloff = 0.12 } = {}) {
  const { h, n, cell } = g;
  const out = new Float32Array(n * n);
  // the cells each direction looks at, as offsets (half a cell rounds up, whichever side of it the sine lands)
  const S = STEPS.length, oi = new Int32Array(DIRS * S), oj = new Int32Array(DIRS * S), d2 = STEPS.map((d) => d * d), w = STEPS.map((d) => 1 / (1 + falloff * d * d));
  for (let k = 0; k < DIRS; k++) { const a = (k / DIRS) * Math.PI * 2; for (let q = 0; q < S; q++) { oi[k * S + q] = Math.round((Math.cos(a) * STEPS[q]) / cell + 1e-9); oj[k * S + q] = Math.round((Math.sin(a) * STEPS[q]) / cell + 1e-9); } }
  // most of the city is open flat ground: skip every cell with nothing higher within reach
  const top = yield* maxRows(h, n, Math.ceil(STEPS[STEPS.length - 1] / cell));
  for (let j = 0; j < n; j++) { yield; for (let i = 0; i < n; i++) {
    const c = h[j * n + i];
    if (top[j * n + i] - c < 1e-3) { out[j * n + i] = 1; continue; }
    let sum = 0;
    for (let k = 0; k < DIRS; k++) {
      let best = 0;
      for (let q = 0; q < S; q++) {
        const ii = i + oi[k * S + q], jj = j + oj[k * S + q];
        if (ii < 0 || jj < 0 || ii >= n || jj >= n) break;
        const rise = h[jj * n + ii] - c;
        if (rise <= 0) continue;
        const sinA = (rise / Math.sqrt(rise * rise + d2[q])) * w[q];
        if (sinA > best) best = sinA;
      }
      sum += best;
    }
    out[j * n + i] = 1 - strength * (sum / DIRS);
  } }
  return out;
}

// the highest value within r cells (square window), separable: along each row, then down the columns. Running
// maxima over blocks of the window's length (van Herk), so the cost doesn't grow with r.
export const maxFilter = (a, n, r) => all(maxRows(a, n, r));
export function* maxRows(a, n, r) {
  const L = 2 * r + 1, N = n + 2 * r, t = new Float32Array(a.length), o = new Float32Array(a.length);
  const v = new Float32Array(N).fill(-Infinity), fwd = new Float32Array(N), back = new Float32Array(N);
  const pass = (src, dst, at, step) => {
    for (let i = 0; i < n; i++) v[i + r] = src[at + i * step];
    for (let i = 0; i < N; i++) fwd[i] = i % L && fwd[i - 1] > v[i] ? fwd[i - 1] : v[i];
    for (let i = N - 1; i >= 0; i--) back[i] = (i + 1) % L && i + 1 < N && back[i + 1] > v[i] ? back[i + 1] : v[i];
    for (let i = 0; i < n; i++) { const p = back[i], q = fwd[i + L - 1]; dst[at + i * step] = p > q ? p : q; }
  };
  for (let j = 0; j < n; j++) { pass(a, t, j * n, 1); if (j % 32 === 31) yield; }
  for (let i = 0; i < n; i++) { pass(t, o, i, n); if (i % 32 === 31) yield; }
  return o;
}

// a light 3x3 blur so cell edges don't show as stair steps on the ground: 1 2 1 along the rows, then the columns
export const blur = (a, n) => all(blurRows(a, n));
export function* blurRows(a, n) {
  const t = new Float64Array(a.length), o = new Float32Array(a.length), W = (i) => (i === 0 || i === n - 1 ? 3 : 4);
  for (let j = 0; j < n; j++) { if (j % 32 === 31) yield; for (let i = 0, k = j * n; i < n; i++, k++) t[k] = (i ? a[k - 1] : 0) + 2 * a[k] + (i < n - 1 ? a[k + 1] : 0); }
  for (let j = 0; j < n; j++) { if (j % 32 === 31) yield; for (let i = 0, k = j * n; i < n; i++, k++) o[k] = ((j ? t[k - n] : 0) + 2 * t[k] + (j < n - 1 ? t[k + n] : 0)) / (W(i) * W(j)); }
  return o;
}

// the whole bake for a world: { data: Uint8Array (0..255 = AO 0..1), n, half, cell }
export function bakeWorldAO(world, { cell = 0.5, strength = 0.75 } = {}) {
  const half = world.size;
  const g = heightGrid((x, z) => world.height(x, z), half, cell);
  const ao = blur(aoFromGrid(g, { strength }), g.n);
  const data = new Uint8Array(ao.length);
  for (let k = 0; k < ao.length; k++) data[k] = Math.max(0, Math.min(255, Math.round(ao[k] * 255)));
  return { data, n: g.n, half, cell };
}

// what the shader does, for tests: AO at world (x, z), nearest cell
export function aoAt(b, x, z) {
  const i = Math.floor((x + b.half) / b.cell), j = Math.floor((z + b.half) / b.cell);
  if (i < 0 || j < 0 || i >= b.n || j >= b.n) return 1;
  return b.data[j * b.n + i] / 255;
}

/**
 * How high the shade reaches over each cell, a few rows at a time. h: heights with what is built, n x n, rows along x; sun: toward it. It goes cell by
 * cell away from the sun, each a step lower than the one before, or than what stands there: so it takes one look a cell however far the shadows fall
 */
export function* shadeTops({ h, n, cell }, sun, out = new Float32Array(n * n)) {
  const ax = Math.abs(sun.x) >= Math.abs(sun.z), main = ax ? sun.x : sun.z, side = ax ? sun.z : sun.x, flat = Math.hypot(sun.x, sun.z), big = Math.abs(main);
  if (big < 1e-6 || sun.y <= 0) { for (let k = 0; k < out.length; k++) out[k] = h[k] - 10; return out; }
  const turn = side / big, drop = cell * Math.hypot(1, turn) * sun.y / flat, step = ax ? 1 : n, row = ax ? n : 1, from = main > 0 ? n - 1 : 0, way = main > 0 ? -1 : 1;
  for (let c = 0, was = 0; c < n; c++) {
    if (c % 24 === 23) yield; const a = (from + way * c) * step, p = a - way * step, now = Math.round(turn * c), to = now - was; was = now;       // (the ray a cell lies on moves sideways by whole cells: nothing smears)
    for (let b = 0; b < n; b++) { const k = a + b * row, q = b + to, s = p + q * row; out[k] = c && q >= 0 && q < n ? Math.max(h[s], out[s]) - drop : h[k] - 10; }
  }
  return out;
}

const WALL = 2.5;       // m: this much higher than the cell beside it, it is a roof
// Sun shadows baked from the same heightfield, for graphics settings without real shadow maps (Low): whatever lies lower than the shade
// reaches there (shadeTops). It used to walk from every cell toward the sun, 140 m at most, so at sunset the street in front of a house lay
// in the sun while the house stood in the shade of a tower farther off. Only treetops (g.crowns: { low, top }, two more grids of heights),
// which let the sun by underneath, are still looked for that way, on a grid `step` cells apart, no farther than `reach` meters.
// sun: direction TO the sun (any length). Returns visibility 0 (shade) .. 1 (sunlit), same layout as the grid.
export const sunShadow = (g, sun, o) => all(sunRows(g, sun, o));
export function* sunRows(g, sun, { step = 2, reach = 140, shade = 0 } = {}) {
  const { h, n, cell } = g, crown = g.crowns ? g.crowns.top : null, under = g.crowns ? g.crowns.low : null, out = yield* shadeTops(g, sun);
  for (let k = 0; k < out.length; k++) { if (k % (n * 32) === n * 32 - 1) yield; out[k] = out[k] > h[k] + 0.05 ? shade : 1; }
  // (the sidewalk at the foot of a wall is as dark as the street beside it: half the cell is roof, and the sun on that shone out from under the wall)
  const roof = new Uint8Array(n * n); for (let j = 2; j < n - 2; j++) { if (j % 32 === 31) yield; for (let i = 2; i < n - 2; i++) { const k = j * n + i, y = h[k] - WALL; if (out[k] === 1 && (h[k - 2] < y || h[k + 2] < y || h[k - 2 * n] < y || h[k + 2 * n] < y)) roof[k] = 1; } }
  for (let k = 0; k < roof.length; k++) if (roof[k]) { const y = h[k] - WALL; for (const o of [1, -1, 2, -2, n, -n, 2 * n, -2 * n]) if (h[k + o] < y && !roof[k + o] && out[k + o] === shade) { out[k] = shade; break; } }
  if (!crown) return out;
  const l = Math.hypot(sun.x, sun.y, sun.z) || 1, sx = sun.x / l, sy = sun.y / l, sz = sun.z / l, flat = Math.hypot(sx, sz) || 1e-6;
  const rise = sy / flat;                         // metres up per metre along the ground toward the sun
  let top = -Infinity; for (let k = 0; k < h.length; k++) if (crown[k] > top) top = crown[k];
  const m = Math.ceil(n / step), lo = new Float32Array(m * m);
  const dx = (sx / flat) / cell, dz = (sz / flat) / cell;    // cells per metre along the ground
  const ds = cell;                                            // march one cell (in metres) at a time
  // the highest treetop in and around each block of cells: where the ray is already over it, it can jump a block
  const B = 16, bn = Math.ceil(n / B), peak = new Float32Array(bn * bn).fill(-Infinity);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = ((j / B) | 0) * bn + ((i / B) | 0), v = crown[j * n + i]; if (v > peak[k]) peak[k] = v; }
  const over = maxFilter(peak, bn, 1), jump = B - 1;
  for (let j = 0; j < m; j++) { yield; for (let i = 0; i < m; i++) {
    const ci = Math.min(n - 1, i * step), cj = Math.min(n - 1, j * step), h0 = h[cj * n + ci] + 0.05;
    let lit = 1; if (out[cj * n + ci] === 1) for (let q = 1, d = ds; d <= reach; q++, d = q * ds) {
      const ray = h0 + d * rise;
      if (ray > top) break;
      const ii = Math.round(ci + dx * d), jj = Math.round(cj + dz * d);
      if (ii < 0 || jj < 0 || ii >= n || jj >= n) break;
      if (crown[jj * n + ii] > ray && under[jj * n + ii] < ray) { lit = shade; break; }
      if (over[((jj / B) | 0) * bn + ((ii / B) | 0)] <= ray) q += jump;
    }
    lo[j * m + i] = lit;
  } }
  for (let j = 0; j < n; j++) { if (j % 32 === 31) yield; for (let i = 0; i < n; i++) {
    // bilinear from the coarse grid
    const fi = Math.min(m - 1.001, i / step), fj = Math.min(m - 1.001, j / step);
    const i0 = Math.floor(fi), j0 = Math.floor(fj), a = fi - i0, b = fj - j0;
    const v = lo[j0 * m + i0] * (1 - a) * (1 - b) + lo[j0 * m + i0 + 1] * a * (1 - b) + lo[(j0 + 1) * m + i0] * (1 - a) * b + lo[(j0 + 1) * m + i0 + 1] * a * b;
    if (v < out[j * n + i]) out[j * n + i] = v;
  } }
  return out;
}

// AO (R) and baked sun (G) packed for one RG texture
// height: what to march over instead of world.height (Kickline City adds its buildings: citylayout.js)
export const bakeWorldLight = (world, sun, o) => all(lightRows(world, sun, o));
/** The same a little at a time, for work done while you play (render.js lightCity) */
export function* lightRows(world, sun, { cell = 0.5, strength = 0.75, shadows = true, height = null } = {}) {
  const half = world.size, n = Math.round((half * 2) / cell), g = { h: new Float32Array(n * n), n, cell, half }, at = height || ((x, z) => world.height(x, z));
  for (let j = 0; j < n; j++) { if (j % 8 === 7) yield; const z = -half + (j + 0.5) * cell; for (let i = 0; i < n; i++) g.h[j * n + i] = at(-half + (i + 0.5) * cell, z); }
  const ao = yield* blurRows(yield* aoRows(g, { strength }), n), data = new Uint8Array(n * n * 2).fill(255);
  for (let k = 0; k < ao.length; k++) data[k * 2] = Math.max(0, Math.min(255, Math.round(ao[k] * 255)));
  if (shadows && sun) yield* shineRows(g, sun, data);
  return { data, n, half, cell, grid: g };
}
/** Only the sun's half of it anew: it has moved. Written into data when all of it is known */
export function* shineRows(g, sun, data) {
  const sh = yield* blurRows(yield* sunRows(g, sun), g.n); for (let k = 0; k < sh.length; k++) data[k * 2 + 1] = Math.max(0, Math.min(255, Math.round(sh[k] * 255))); return data;
}
