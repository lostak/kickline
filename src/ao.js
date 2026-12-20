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

const DIRS = 12;
const STEPS = [0.5, 1, 1.75, 2.75, 4, 5.5];    // metres out along each direction

// Horizon-based AO per cell: for each direction, the steepest rise in reach (as an elevation angle);
// AO = 1 - strength * mean(sin(angle)), so open flat ground is 1 and a cell hemmed in by walls on every
// side drops toward 1 - strength. Rises far away count less (falloff), so a tower 5 m off barely shades.
export function aoFromGrid(g, { strength = 0.75, falloff = 0.12 } = {}) {
  const { h, n, cell } = g;
  const out = new Float32Array(n * n);
  const dx = [], dz = [];
  for (let k = 0; k < DIRS; k++) { const a = (k / DIRS) * Math.PI * 2; dx.push(Math.cos(a)); dz.push(Math.sin(a)); }
  const steps = STEPS.map((d) => ({ d, w: 1 / (1 + falloff * d * d) }));
  // most of the city is open flat ground: skip every cell with nothing higher within reach
  const top = maxFilter(h, n, Math.ceil(STEPS[STEPS.length - 1] / cell));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const c = h[j * n + i];
    if (top[j * n + i] - c < 1e-3) { out[j * n + i] = 1; continue; }
    let sum = 0;
    for (let k = 0; k < DIRS; k++) {
      let best = 0;
      for (const s of steps) {
        const ii = Math.round(i + (dx[k] * s.d) / cell), jj = Math.round(j + (dz[k] * s.d) / cell);
        if (ii < 0 || jj < 0 || ii >= n || jj >= n) break;
        const rise = h[jj * n + ii] - c;
        if (rise <= 0) continue;
        const sinA = (rise / Math.hypot(rise, s.d)) * s.w;
        if (sinA > best) best = sinA;
      }
      sum += best;
    }
    out[j * n + i] = 1 - strength * (sum / DIRS);
  }
  return out;
}

// the highest value within r cells (square window), separable: rows then columns
function maxFilter(a, n, r) {
  const t = new Float32Array(a.length), o = new Float32Array(a.length);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let m = -Infinity; for (let q = Math.max(0, i - r); q <= Math.min(n - 1, i + r); q++) if (a[j * n + q] > m) m = a[j * n + q];
    t[j * n + i] = m;
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    let m = -Infinity; for (let q = Math.max(0, j - r); q <= Math.min(n - 1, j + r); q++) if (t[q * n + i] > m) m = t[q * n + i];
    o[j * n + i] = m;
  }
  return o;
}

// a light 3x3 blur so cell edges don't show as stair steps on the ground
export function blur(a, n) {
  const o = new Float32Array(a.length);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let s = 0, c = 0;
    for (let b = -1; b <= 1; b++) for (let q = -1; q <= 1; q++) {
      const ii = i + q, jj = j + b;
      if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue;
      const w = q === 0 && b === 0 ? 4 : q === 0 || b === 0 ? 2 : 1;
      s += a[jj * n + ii] * w; c += w;
    }
    o[j * n + i] = s / c;
  }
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

// Sun shadows baked from the same heightfield, for graphics settings without real shadow maps (Low).
// Marches from each cell toward the sun; a cell is shaded when terrain rises above the ray. Done on a
// grid `step` cells apart, then spread back to full size. sun: direction TO the sun (any length).
// Returns visibility 0 (shade) .. 1 (sunlit), same layout as the grid.
export function sunShadow(g, sun, { step = 2, reach = 140, shade = 0 } = {}) {
  const { h, n, cell } = g;
  const l = Math.hypot(sun.x, sun.y, sun.z) || 1;
  const sx = sun.x / l, sy = sun.y / l, sz = sun.z / l;
  const flat = Math.hypot(sx, sz) || 1e-6;
  const rise = sy / flat;                         // metres up per metre along the ground toward the sun
  let top = -Infinity; for (let k = 0; k < h.length; k++) if (h[k] > top) top = h[k];
  const m = Math.ceil(n / step), lo = new Float32Array(m * m);
  const dx = (sx / flat) / cell, dz = (sz / flat) / cell;    // cells per metre along the ground
  const ds = cell;                                            // march one cell (in metres) at a time
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    const ci = Math.min(n - 1, i * step), cj = Math.min(n - 1, j * step);
    const h0 = h[cj * n + ci] + 0.05;
    let lit = 1;
    for (let d = ds; d <= reach; d += ds) {
      const ray = h0 + d * rise;
      if (ray > top) break;
      const ii = Math.round(ci + dx * d), jj = Math.round(cj + dz * d);
      if (ii < 0 || jj < 0 || ii >= n || jj >= n) break;
      if (h[jj * n + ii] > ray) { lit = shade; break; }
    }
    lo[j * m + i] = lit;
  }
  const out = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    // bilinear from the coarse grid
    const fi = Math.min(m - 1.001, i / step), fj = Math.min(m - 1.001, j / step);
    const i0 = Math.floor(fi), j0 = Math.floor(fj), a = fi - i0, b = fj - j0;
    const v = lo[j0 * m + i0] * (1 - a) * (1 - b) + lo[j0 * m + i0 + 1] * a * (1 - b) + lo[(j0 + 1) * m + i0] * (1 - a) * b + lo[(j0 + 1) * m + i0 + 1] * a * b;
    out[j * n + i] = v;
  }
  return out;
}

// AO (R) and baked sun (G) packed for one RG texture
// height: what to march over instead of world.height (Kickline City adds its buildings: citylayout.js)
export function bakeWorldLight(world, sun, { cell = 0.5, strength = 0.75, shadows = true, height = null } = {}) {
  const half = world.size;
  const g = heightGrid(height || ((x, z) => world.height(x, z)), half, cell);
  const ao = blur(aoFromGrid(g, { strength }), g.n);
  const sh = shadows && sun ? blur(sunShadow(g, sun), g.n) : null;
  const data = new Uint8Array(ao.length * 2);
  for (let k = 0; k < ao.length; k++) {
    data[k * 2] = Math.max(0, Math.min(255, Math.round(ao[k] * 255)));
    data[k * 2 + 1] = sh ? Math.max(0, Math.min(255, Math.round(sh[k] * 255))) : 255;
  }
  return { data, n: g.n, half, cell, grid: g };
}
