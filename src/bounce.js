// Light that bounces (global illumination, its first and strongest turn): a sunny street lights up the walls beside it from below, a sunny brick wall
// throws red light onto the sidewalk and the house across, and deep in the shade there is none of it. Until now the light from below was the same
// everywhere. The place is looked at from above, a cell every few meters: how much sun each bit of ground and each wall gets, in which color, and
// where that light goes from there. The result is one small picture (rgb: the light's square root, a: how much of it comes from walls), which every
// lit surface looks up a few meters out in the direction it faces: so a wall is lit by what is in front of it, not by what is behind. By night
// the same place in the shaders holds the street lamps (nightlight.js), so it takes no texture more. Worked out a little a frame.
// Pure (tests/bounce.accuracy.test.js).
import { blurRows, shadeTops, treeShade } from './ao.js';
import { pointInPoly } from './geo.js';

export const BOUNCE = {
  CELL: 2, MOST: 256,            // m a cell, unless that makes more than MOST of them
  SPREAD: 9, WALLS: 9,           // m that the light from the ground and from walls spreads
  AGAIN: 2,                    // it bounces on, from house to house and back: all turns together, against the first
  STEP: 2, HIGH: 10,             // m: a drop this big is a wall; no wall sends out more than this much of its height
  OUT: 4,                        // m out from a surface that it looks
  TURN: 0.06,                    // radians the sun moves before it is worked out again
};
export const GROUND = [0.33, 0.31, 0.28], ROAD = [0.09, 0.09, 0.095], LAWN = [0.1, 0.16, 0.045];      // light each gives back, r g b
export const cellsOf = (half) => Math.min(BOUNCE.MOST, Math.max(16, Math.round((2 * half) / BOUNCE.CELL)));

/** The color of the wall in each cell a building stands in: rows of r g b, 0 where there is none. buildings: [{ pts, rgb }] */
export function* wallCells(buildings, n, half) {
  const cell = 2 * half / n, out = new Float32Array(n * n * 3); let did = 0;
  for (const b of buildings) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of b.pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    // (its box where nothing else is yet, then what it really covers: a cell on its edge counts for it too)
    const i0 = Math.max(0, Math.floor((x0 + half) / cell)), i1 = Math.min(n - 1, Math.floor((x1 + half) / cell)), j0 = Math.max(0, Math.floor((z0 + half) / cell)), j1 = Math.min(n - 1, Math.floor((z1 + half) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = (j * n + i) * 3; if (!(out[k] > 0) || pointInPoly(-half + (i + 0.5) * cell, -half + (j + 0.5) * cell, b.pts)) out.set(b.rgb, k); } did += (i1 - i0 + 1) * (j1 - j0 + 1); if (did > 8000) { did = 0; yield; }
  }
  return out;
}

/** a spread over r cells each way, three times a running mean (as good as a bell); open: 1 where light can be, 0 in a building, which neither gives nor takes */
function* spread(a, open, n, r) {
  let s = new Float32Array(a.length), t = new Float32Array(a.length); for (let k = 0; k < a.length; k++) s[k] = a[k] * open[k];
  const run = (from, to, at, step) => { let sum = 0; for (let i = 0; i <= Math.min(r, n - 1); i++) sum += from[at + i * step]; for (let i = 0; i < n; i++) { to[at + i * step] = sum / (2 * r + 1); if (i + r + 1 < n) sum += from[at + (i + r + 1) * step]; if (i - r >= 0) sum -= from[at + (i - r) * step]; } };
  for (let q = 0; q < 3; q++) { for (let j = 0; j < n; j++) run(s, t, j * n, 1); yield; for (let i = 0; i < n; i++) run(t, s, i, n); yield; } return s;
}

/** height(x, z), bare(x, z): with what is built and without; sun: toward it (any length); trees: as in ao.js; ground(x, z): what light it gives back [r, g, b]; buildings: wallCells. -> { px (RGBA bytes), n, half, tops, solid (m) } */
export function* bounce({ height, bare, half, sun, trees = [], ground = () => GROUND, buildings = [] }) {
  const n = cellsOf(half), cell = 2 * half / n, h = new Float32Array(n * n), N = n * n, len = Math.hypot(sun.x, sun.y, sun.z) || 1, sx = sun.x / len, sy = Math.max(0, sun.y / len), sz = sun.z / len;
  for (let j = 0; j < n; j++) { if (j % 4 === 3) yield; for (let i = 0; i < n; i++) h[j * n + i] = height(-half + (i + 0.5) * cell, -half + (j + 0.5) * cell); }
  const walls = yield* wallCells(buildings, n, half), tops = yield* shadeTops({ h, n, cell }, sun), lit = new Float32Array(N), open = new Float32Array(N);
  for (let j = 0; j < n; j++) { if (j % 8 === 7) yield; for (let i = 0; i < n; i++) { const k = j * n + i; lit[k] = tops[k] > h[k] + 0.05 ? 0 : 1; open[k] = h[k] - bare(-half + (i + 0.5) * cell, -half + (j + 0.5) * cell) < BOUNCE.STEP ? 1 : 0; } } const seen = yield* treeShade(yield* blurRows(lit, n), { h, n, cell, half, trees }, sun);
  const G = [0, 1, 2].map(() => new Float32Array(N)), W = [0, 1, 2].map(() => new Float32Array(N)), put = [0, 0, 0];
  for (let j = 1; j < n - 1; j++) { if (j % 8 === 7) yield; for (let i = 1; i < n - 1; i++) {
    const k = j * n + i; if (!open[k]) continue;
    const c = ground(-half + (i + 0.5) * cell, -half + (j + 0.5) * cell), s = sy * seen[k]; for (let q = 0; q < 3; q++) G[q][k] = c[q] * s;
    // the walls that stand right beside it: the part of each that the sun reaches, by how squarely it does
    put.fill(0); for (const [o, x, z] of [[-1, 1, 0], [1, -1, 0], [-n, 0, 1], [n, 0, -1]]) {
      const up = h[k + o] - h[k]; if (up < BOUNCE.STEP) continue; const face = sun.y > 0 ? x * sx + z * sz : 0; if (face <= 0) continue;
      const tall = Math.min(up, BOUNCE.HIGH), dark = Math.max(0, Math.min(tall, Math.max(tops[k], tops[k + (o === -1 ? 1 : o === 1 ? -1 : -o)]) - h[k])), m = face * (tall - dark), w = (k + o) * 3, none = !(walls[w] > 0);
      for (let q = 0; q < 3; q++) put[q] += (none ? GROUND[q] : walls[w + q]) * m;
    }
    for (let q = 0; q < 3; q++) W[q][k] = put[q] / cell;
  } }
  const near = (m) => Math.max(1, Math.round(m / cell / 1.7)), full = yield* spread(open.map(() => 1), open, n, near(BOUNCE.SPREAD)), px = new Uint8Array(N * 4), g = [], w = [];
  for (let q = 0; q < 3; q++) { g.push(yield* spread(G[q], open, n, near(BOUNCE.SPREAD))); w.push(yield* spread(W[q], open, n, near(BOUNCE.WALLS))); }
  for (let k = 0; k < N; k++) {
    const e = Math.max(0.15, full[k]); let a = 0, b = 0; for (let q = 0; q < 3; q++) { const u = 0.5 * g[q][k] / e, v = 0.5 * w[q][k]; a += u; b += v; px[k * 4 + q] = Math.round(255 * Math.sqrt(Math.min(1, u + v))); } px[k * 4 + 3] = a + b > 0 ? Math.round(255 * b / (a + b)) : 0;
  }
  const edge = (k) => px.fill(0, k * 4, k * 4 + 4); for (let i = 0; i < n; i++) { edge(i); edge(N - 1 - i); edge(i * n); edge(i * n + n - 1); }
  return { px, n, half, tops, solid: h };      // (how high the shade and how high things reach: airlight.js)
}

const f = (v) => v.toFixed(2);
/** In the shaders (nightlight.js): what comes to a surface at kLw that faces kLm; a level one gets it from walls alone (in the color of all that is about there), one that looks down from the
 * ground alone. In full sun nobody would see it: there it isn't looked up */
export const SUNNY = 0.3;      // of the sun's light straight on: from here on it is left out
export const BOUNCE_GLSL = `vec4 kGi = textureLod(uLampTex, (kLw.xz + kLm.xz * ${f(BOUNCE.OUT)} + uLampBox.x) * uLampBox.y, 0.0);
    reflectedLight.indirectDiffuse += BRDF_Lambert(diffuseColor.rgb) * kGi.rgb * kGi.rgb * uSunB * (${f(BOUNCE.AGAIN)} * kShady * mix(1.0 - kLn, 1.0 - 0.4 * abs(kLn), kGi.a));`;
export const SHADY_GLSL = `float kShady = uSunB.g > 0.0 ? 1.0 - reflectedLight.directDiffuse.g * PI / (max(diffuseColor.g, 0.001) * uSunB.g * ${f(SUNNY)}) : 0.0;`;
/** The same in numbers */
export function bounceAt({ px, n, half }, p, nor) {
  const at = (v, d) => Math.max(0, Math.min(n - 1, Math.floor((v + d * BOUNCE.OUT + half) / (2 * half) * n))), k = (at(p[2], nor[2]) * n + at(p[0], nor[0])) * 4, a = px[k + 3] / 255, w = (1 - nor[1]) * (1 - a) + (1 - 0.4 * Math.abs(nor[1])) * a; return [0, 1, 2].map((q) => (px[k + q] / 255) ** 2 * w * BOUNCE.AGAIN);
}
