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

// one cell's sun the plain way: walk toward it, as far as anything could still stand in it
function sunAtCell({ h, n, cell }, top, sun, i, j) {
  const flat = Math.hypot(sun.x, sun.z), rise = sun.y / flat, dx = sun.x / flat, dz = sun.z / flat, h0 = h[j * n + i] + 0.05;
  for (let d = cell / 2; h0 + d * rise < top; d += cell / 2) { const a = Math.round(i + dx * d / cell), b = Math.round(j + dz * d / cell); if (a < 0 || b < 0 || a >= n || b >= n) return 1; if ((a !== i || b !== j) && h[b * n + a] > h0 + d * rise) return 0; } return 1;
}

const same = (a, b, what) => { assert.equal(a.length, b.length); let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 1e-6) n++; assert.equal(n, 0, `${what}: ${n} cells differ`); };

test('the fast bake gives the same light as the plain one, for the whole city and every mood\'s sun', () => {
  const c = createCity(), g = fast.heightGrid(withBuildings(c.world.bare, c.blocks.near), c.world.size, 0.5);
  const ao = aoFromGrid(g);
  same(fast.aoFromGrid(g), ao, 'corners');
  same(fast.blur(ao, g.n), blur(ao, g.n), 'blur');
  // the sun: the same but for the cells on a shadow\u0027s edge and at the foot of a wall, and as far as the shadows go at sunset
  let top = -Infinity; for (const v of g.h) top = Math.max(top, v); const n = g.n;
  for (const sun of [{ x: -80, y: 40, z: -30 }, { x: -30, y: 70, z: 40 }, { x: 60, y: 9, z: 80 }, { x: 72, y: 24, z: -60 }]) {
    const v = fast.sunShadow(g, sun); let far = 0, dark = 0, seen = 0, off = 0;
    for (let j = 5; j < n - 5; j += 11) for (let i = 5; i < n - 5; i += 13) {
      const k = j * n + i, want = sunAtCell(g, top, sun, i, j); seen++; dark += 1 - want; if (v[k] === want) continue; off++;
      let edge = false; for (let b = -2; b <= 2 && !edge; b++) for (let a = -2; a <= 2 && !edge; a++) edge = sunAtCell(g, top, sun, i + a, j + b) !== want; if (!edge) far++;
    }
    assert.ok(dark > seen * 0.02 && far <= seen * 0.0005 && off < seen * 0.045, `sun ${JSON.stringify(sun)}: ${seen} cells, ${dark} in the shade, ${off} not the same, ${far} of them well away from an edge`);
  }
  assert.ok(fast.sunShadow(g, { x: 0, y: 50, z: 0 }).every((v) => v === 1), 'straight overhead: no shade');
});

test('the running maximum matches the plain one at any reach, edges included', () => {
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const [n, k] of [[1, 1], [5, 1], [17, 3], [40, 11], [8, 20]]) { const a = Float32Array.from({ length: n * n }, () => r() * 9 - 4); same(fast.maxFilter(a, n, k), maxFilter(a, n, k), `n ${n} reach ${k}`); }
});

test('leaving the curbs out of the bake leaves out nothing else', () => {
  const c = createCity();
  for (const s of c.world.spots) { const [x0, x1, z0, z1] = s.bounds; for (let x = x0; x < x1; x += 2.1) for (let z = z0; z < z1; z += 2.1) assert.equal(c.world.bare(x, z), c.world.height(x, z)); }
});
