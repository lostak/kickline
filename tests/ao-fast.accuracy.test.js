// The city's light bake was made several times faster (Dec 2026). The plain versions it replaced are kept here as
// (one change: exact half cells always round up; near the edge they used to go either way)
// the reference: the fast ones must give exactly the same light, cell for cell, for the real city.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as fast from '../src/ao.js';
import { createCity } from '../src/citystreets.js';
import { withBuildings } from '../src/citylayout.js';

const DIRS = 12;
const STEPS = [0.5, 1, 1.75, 2.75, 4, 5.5];    // metres out along each direction

function aoFromGrid(g, { strength = 0.75, falloff = 0.12 } = {}) {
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
        const ii = Math.round(i + (dx[k] * s.d) / cell + 1e-9), jj = Math.round(j + (dz[k] * s.d) / cell + 1e-9);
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

function blur(a, n) {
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

function sunShadow(g, sun, { step = 2, reach = 140, shade = 0 } = {}) {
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

const same = (a, b, what) => { assert.equal(a.length, b.length); let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 1e-6) n++; assert.equal(n, 0, `${what}: ${n} cells differ`); };

test('the fast bake gives the same light as the plain one, for the whole city and every mood\'s sun', () => {
  const c = createCity(), g = fast.heightGrid(withBuildings(c.world.bare, c.blocks.near), c.world.size, 0.5);
  const ao = aoFromGrid(g);
  same(fast.aoFromGrid(g), ao, 'corners');
  same(fast.blur(ao, g.n), blur(ao, g.n), 'blur');
  for (const sun of [{ x: -80, y: 40, z: -30 }, { x: -30, y: 70, z: 40 }, { x: 60, y: 9, z: 80 }, { x: 0, y: 50, z: 0 }]) same(fast.sunShadow(g, sun), sunShadow(g, sun), `sun ${JSON.stringify(sun)}`);
});

test('the running maximum matches the plain one at any reach, edges included', () => {
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const [n, k] of [[1, 1], [5, 1], [17, 3], [40, 11], [8, 20]]) { const a = Float32Array.from({ length: n * n }, () => r() * 9 - 4); same(fast.maxFilter(a, n, k), maxFilter(a, n, k), `n ${n} reach ${k}`); }
});

test('leaving the curbs out of the bake leaves out nothing else', () => {
  const c = createCity();
  for (const s of c.world.spots) { const [x0, x1, z0, z1] = s.bounds; for (let x = x0; x < x1; x += 2.1) for (let z = z0; z < z1; z += 2.1) assert.equal(c.world.bare(x, z), c.world.height(x, z)); }
});
