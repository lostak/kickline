// What stands round the water, for the rays that the water throws back (ray tracing): from every dot of water the ray that reaches your eye is followed
// back, off the wave it was turned by, step by step over a map of the place, until it runs into a house, a tree or the bank; there it takes that thing's
// color, in the sun or not. So a house stands in the water under itself, moves against the one behind it as you do, and is
// broken up by the waves. What the ray doesn't meet in FAR m is the skyline's ring (mirror.js) and the sky. The map is a small picture: rgb the color
// (its square root), a the height of what is there over the water. Low has the ring alone. Pure (tests/watertrace.accuracy.test.js).
import { cellsOf, wallCells } from './bounce.js';

export const TRACE = { STEPS: 16, FIRST: 1.2, FAR: 110, SPAN: 64, PANES: 0.72, SOFT: [0.25, 0.035], FADE: [60, 105], SEEN: [120, 200] };      // SPAN: m of height that fit a byte, lowest = the water; PANES: what is left of a wall's light with its windows; SOFT: m a ray must be under a thing's top to be sure of it, near you and more per m; SEEN: m from you, beyond that the ring does
export const LONGER = (() => { let lo = 1, hi = 3; for (let q = 0; q < 60; q++) { const m = (lo + hi) / 2; if (TRACE.FIRST * (m ** TRACE.STEPS - 1) / (m - 1) < TRACE.FAR) lo = m; else hi = m; } return lo; })();
const LEAF = [0.05, 0.1, 0.03];
const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));

/** (generator) solid: n x n heights in m of land and houses; walls: r g b of the house in each cell, 0 where none; ground(x, z): [r, g, b]; trees: [{ x, z, r, low, top }]; y0: the water's height. -> RGBA bytes */
export function* traceMap({ solid, walls, n, half, ground, trees = [] }, y0) {
  const px = new Uint8Array(n * n * 4), cell = 2 * half / n, up = (y) => byte(Math.sqrt(Math.max(0, y - y0) / TRACE.SPAN));
  for (let j = 0; j < n; j++) { if (j % 8 === 7) yield; for (let i = 0; i < n; i++) {
    const k = j * n + i, w = k * 3, c = walls[w] > 0 ? [walls[w] * TRACE.PANES, walls[w + 1] * TRACE.PANES, walls[w + 2] * TRACE.PANES] : ground(-half + (i + 0.5) * cell, -half + (j + 0.5) * cell);
    for (let q = 0; q < 3; q++) px[k * 4 + q] = byte(Math.sqrt(c[q])); px[k * 4 + 3] = up(solid[k]);
  } }
  // a crown is drawn as high as it is in the middle and lower toward its rim (from above; the few meters of trunk under it count as leaves)
  for (const t of trees) {
    const i0 = Math.max(0, Math.ceil((t.x - t.r + half) / cell - 0.5)), i1 = Math.min(n - 1, Math.floor((t.x + t.r + half) / cell - 0.5)), j0 = Math.max(0, Math.ceil((t.z - t.r + half) / cell - 0.5)), j1 = Math.min(n - 1, Math.floor((t.z + t.r + half) / cell - 0.5));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * n + i, d2 = ((-half + (i + 0.5) * cell - t.x) ** 2 + (-half + (j + 0.5) * cell - t.z) ** 2) / (t.r * t.r); if (d2 >= 1) continue; const mid = (t.low + t.top) / 2, h = up(mid + (t.top - mid) * Math.sqrt(1 - d2)); if (h <= px[k * 4 + 3]) continue;
      px[k * 4 + 3] = h; for (let q = 0; q < 3; q++) px[k * 4 + q] = byte(Math.sqrt(LEAF[q]));
    }
  }
  return px;
}
/** (generator) Houses, by their outlines and not by a look at the middle of each cell: a wing narrower than a cell stands there too. buildings: [{ pts, top }], top: m, on the scale of `solid` */
export function* outlines(solid, buildings, n, half) {
  const cell = 2 * half / n, C = (i) => -half + (i + 0.5) * cell, I = (v) => (v + half) / cell - 0.5, put = (i, j, h) => { if (i >= 0 && j >= 0 && i < n && j < n && solid[j * n + i] < h) solid[j * n + i] = h; }; let did = 0;
  for (const { pts, top } of buildings) {
    if (!(top > -1e8)) continue; let z0 = 1e9, z1 = -1e9; for (const p of pts) { z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    for (let j = Math.max(0, Math.ceil(I(z0))), e = Math.min(n - 1, Math.floor(I(z1))); j <= e; j++) {
      const z = C(j), xs = []; for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length]; if ((a.z > z) !== (b.z > z)) xs.push(a.x + (b.x - a.x) * (z - a.z) / (b.z - a.z)); } xs.sort((a, b) => a - b);
      for (let q = 0; q + 1 < xs.length; q += 2) for (let i = Math.max(0, Math.ceil(I(xs[q]))), f = Math.min(n - 1, Math.floor(I(xs[q + 1]))); i <= f; i++) put(i, j, top);
    }
    for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length], m = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / cell * 2) || 1; for (let q = 0; q <= m; q++) put(Math.round(I(a.x + (b.x - a.x) * q / m)), Math.round(I(a.z + (b.z - a.z) * q / m)), top); }
    if ((did += pts.length) > 400) { did = 0; yield; }
  }
}
/** (generator) The same from a place as bounce.js takes it: { height, half, trees, ground, buildings } -> { px, n, half } */
export function* tracePlace({ height, half, trees, ground, buildings }, y0) {
  const n = cellsOf(half), cell = 2 * half / n, solid = new Float32Array(n * n);
  for (let j = 0; j < n; j++) { if (j % 4 === 3) yield; for (let i = 0; i < n; i++) solid[j * n + i] = height(-half + (i + 0.5) * cell, -half + (j + 0.5) * cell); }
  yield* outlines(solid, buildings, n, half); return { px: yield* traceMap({ solid, walls: yield* wallCells(buildings, n, half), n, half, ground, trees }, y0), n, half };
}
/** How high a cell stands over the water, m */
export const heightAt = (a) => (a / 255) ** 2 * TRACE.SPAN;

/** The same walk as the shader's. high(x, z): m over the water; p: [x, z] on the water; r: the ray, up in the middle. -> { t, y } where it runs into something, or null */
export function follow(high, [x, z], [rx, ry, rz], jitter = 1) {
  let t = 0, s = TRACE.FIRST, over = 0; for (let i = 0; i < TRACE.STEPS; i++, s *= LONGER) {
    const b = t + s * (i ? 1 : jitter), gap = ry * b - high(x + rx * b, z + rz * b);
    if (gap < 0) { const k = over > 0 ? over / (over - gap) : 0, at = t + (b - t) * k; return { t: at, y: ry * at }; } over = gap; t = b;
  } return null;
}

const f = (v) => v.toFixed(5);
/** kTrace(on the water, the ray, how lit things are, what of the sun they get) -> rgb and how surely something is there. uTraceBox: half, 1 / (2 half), 1 if there is a map, m of the highest thing on it */
export const TRACE_GLSL = `uniform sampler2D uTrace; uniform vec4 uTraceBox; uniform vec3 uTraceSun; uniform vec3 uTraceLit;
vec4 kTrace(vec3 p, vec3 r, vec3 sunDir) {
  float t = 0.0, s = ${f(TRACE.FIRST)}, over = 0.0, met = -1.0, sure = 0.0;
  for (int i = 0; i < ${TRACE.STEPS}; i++) {
    float b = t + s; vec2 q = p.xz + r.xz * b; if (max(abs(q.x), abs(q.y)) > uTraceBox.x || r.y * t > uTraceBox.w) break;      // (out of the map, or over the highest thing on it)
    float a = textureLod(uTrace, (q + uTraceBox.x) * uTraceBox.y, 0.0).a, gap = r.y * b - a * a * ${f(TRACE.SPAN)};
    // (a ray that only grazes a roof half misses it: soft edges, not a cut)
    if (gap < 0.0) { if (met < 0.0) met = mix(t, b, over > 0.0 ? over / (over - gap) : 0.0); sure = max(sure, -gap / (${f(TRACE.SOFT[0])} + ${f(TRACE.SOFT[1])} * b)); if (sure >= 1.0) break; }
    over = gap; t = b; s *= ${f(LONGER)};
  }
  if (met < 0.0) return vec4(0.0);
  vec2 u = (p.xz + r.xz * (met + 0.7) + uTraceBox.x) * uTraceBox.y, e = vec2(1.6 * uTraceBox.y, 0.0); vec4 c = textureLod(uTrace, u, 0.0);
  vec2 g = vec2(textureLod(uTrace, u - e.xy, 0.0).a - textureLod(uTrace, u + e.xy, 0.0).a, textureLod(uTrace, u - e.yx, 0.0).a - textureLod(uTrace, u + e.yx, 0.0).a);
  float steep = length(g); vec3 light = uTraceLit + uTraceSun * mix(max(0.0, sunDir.y), max(0.0, dot(g, sunDir.xz) / max(steep, 1e-4)), smoothstep(0.03, 0.2, steep));
  return vec4(c.rgb * c.rgb * light, min(1.0, sure) * (1.0 - smoothstep(${f(TRACE.FADE[0])}, ${f(TRACE.FADE[1])}, met)));
}`;
