// Draws the street spots (pocketspots.js): every block, bank, bench and planter of one in one mesh, one material
// for them all, the surface (pavers, brick, planks, ply, poured concrete, paint) picked per triangle in the shader.
import { SNOW } from './snow.js';
import { NOISE2, GRIT, withNoise } from './noise.js';
import * as THREE from '../vendor/three.module.min.js';
import { rng } from './daily.js';

// [r, g, b, pattern]: 0 poured, 1 bricks and pavers, 2 boards, 3 worn paint, 4 leaves, 5 tarmac
export const SURF = {
  paver: [0.60, 0.46, 0.39, 1], brick: [0.52, 0.27, 0.21, 1], slab: [0.62, 0.60, 0.56, 0], stone: [0.74, 0.71, 0.65, 0], edge: [0.42, 0.40, 0.38, 0], step: [0.66, 0.63, 0.58, 0], patch: [0.58, 0.57, 0.55, 0],
  navy: [0.09, 0.19, 0.38, 3], sun: [0.90, 0.62, 0.10, 3], aqua: [0.13, 0.50, 0.58, 3], plank: [0.50, 0.35, 0.22, 2], ply: [0.66, 0.50, 0.32, 2], red: [0.72, 0.13, 0.10, 3], line: [0.88, 0.88, 0.84, 3], asphalt: [0.21, 0.205, 0.22, 5], lot: [0.235, 0.23, 0.245, 5], soil: [0.20, 0.15, 0.11, 5], green: [0.19, 0.31, 0.13, 4], iron: [0.60, 0.62, 0.66, 3],
};
const PAD = 0.014;

// plain arrays: positions, normals, colours and the pattern of each corner
export function spotGeometry(spots) {
  const pos = [], nor = [], col = [], pat = [];
  // four corners, counter-clockwise from outside; `low` darkens the first two (the foot of a wall)
  const quad = (a, b, c, d, surf, low = 1) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return; nx /= l; ny /= l; nz /= l;
    const s = SURF[surf];
    for (const [p, dark] of [[a, 1], [b, 1], [c, 0], [a, 1], [c, 0], [d, 0]]) { const k = dark ? low : 1; pos.push(p[0], p[1], p[2]); nor.push(nx, ny, nz); col.push(s[0] * k, s[1] * k, s[2] * k); pat.push(s[3]); }
  };
  // a box whose top may slope: ya along one edge, yb along the opposite one
  const solid = (x0, x1, z0, z1, y0, h, surf, side = surf, slope = null) => {
    const y = slope ? (x, z) => { const t = slope.axis === 'x' ? (x - x0) / (x1 - x0) : (z - z0) / (z1 - z0); return slope.h0 + (slope.h1 - slope.h0) * t; } : () => h;
    const T = (x, z) => [x, y(x, z), z], B = (x, z) => [x, y0, z], k = y0 < 0.01 ? 0.74 : 0.9;
    quad(T(x0, z1), T(x1, z1), T(x1, z0), T(x0, z0), surf);
    for (const [a, b, c, d] of [[x0, z1, x1, z1], [x1, z1, x1, z0], [x1, z0, x0, z0], [x0, z0, x0, z1]]) if (y(a, b) - y0 > 1e-3 || y(c, d) - y0 > 1e-3) wall(B(a, b), B(c, d), T(c, d), T(a, b), side, k);
    if (y0 > 0.05 && surf === 'plank') quad(B(x0, z0), B(x1, z0), B(x1, z1), B(x0, z1), surf, 0.6);
  };
  const wall = (a, b, c, d, surf, k) => { if (c[1] - b[1] < 1e-3) tri(a, b, d, surf, k); else if (d[1] - a[1] < 1e-3) tri(a, b, c, surf, k); else quad(a, b, c, d, surf, k); };
  const tri = (a, b, c, surf, k) => {
    const s = SURF[surf], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...n);
    for (const p of [a, b, c]) { const q = p === c ? 1 : k; pos.push(...p); nor.push(n[0] / l, n[1] / l, n[2] / l); col.push(s[0] * q, s[1] * q, s[2] * q); pat.push(s[3]); }
  };
  const paint = (x0, x1, z0, z1, surf, y = PAD) => quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], surf);
  // a shrub: a squashed ball of a few flat faces, each corner nudged
  const shrub = (x, y, z, r, rnd) => {
    const n = 7, ring = (h, k) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + h, q = r * k * (0.85 + rnd() * 0.3); return [x + Math.cos(a) * q, y + h * r * 1.15, z + Math.sin(a) * q]; });
    const R = [ring(0, 0.8), ring(0.5, 1), ring(0.95, 0.62)], top = [x, y + r * 1.32, z];
    for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const m = (i + 1) % n; quad(R[j][m], R[j][i], R[j + 1][i], R[j + 1][m], 'green', j ? 0.9 : 0.55); }
    for (let i = 0; i < n; i++) tri(R[2][(i + 1) % n], R[2][i], top, 'green', 0.95);
  };
  // the angle iron along a ledge, from a to b: a top and two sides
  const iron = (a, b) => {
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]); if (l < 0.01) return;
    const nx = -(b[2] - a[2]) / l * 0.03, nz = (b[0] - a[0]) / l * 0.03, P = (p, k, y) => [p[0] + nx * k, p[1] + y, p[2] + nz * k], u = 0.012, d = -0.045;
    quad(P(a, 1, u), P(b, 1, u), P(b, -1, u), P(a, -1, u), 'iron'); quad(P(a, 1, d), P(b, 1, d), P(b, 1, u), P(a, 1, u), 'iron'); quad(P(b, -1, d), P(a, -1, d), P(a, -1, u), P(b, -1, u), 'iron');
  };
  for (const p of spots) {
    // (a painted curb has none)
    for (const e of p.rails) if (e.kind === 'ledge') for (let i = 1; i < e.pts.length; i++) if (e.pts[i][1] > 0.25) iron(e.pts[i - 1], e.pts[i]);
    const rnd = rng(Math.round(p.x * 31 + p.z * 17) >>> 0);
    for (const q of p.look) {
      const { x0, x1, z0, z1 } = q;
      if (q.t === 'pad') {
        const up = PAD + (q.up || 0); paint(x0, x1, z0, z1, q.mat, up); if (x1 - x0 < 2 || z1 - z0 < 0.2) continue;      // (a drain, not a square)
        const e = 0.32, y = up + 0.004;                    // a border of darker stone, where the paving stops
        if (q.mat !== 'lot' && q.mat !== 'asphalt') { paint(x0, x1, z0, z0 + e, 'edge', y); paint(x0, x1, z1 - e, z1, 'edge', y); paint(x0, x0 + e, z0 + e, z1 - e, 'edge', y); paint(x1 - e, x1, z0 + e, z1 - e, 'edge', y); }
        // the bays of a car park, along its far side
        if (q.mat === 'lot') for (let x = x0 + 2.1; x < x1 - 1; x += 2.8) paint(x - 0.05, x + 0.05, z0 + 0.4, z0 + 5, 'line', y);
      } else if (q.t === 'block') solid(x0, x1, z0, z1, q.y0 || 0, q.h, q.mat, q.mat);
      else if (q.t === 'bank') solid(x0, x1, z0, z1, 0, 0, q.mat, q.mat, q);
      else if (q.t === 'feet') { const alongX = x1 - x0 > z1 - z0; for (const s of [0.12, 0.76]) { if (alongX) { const a = x0 + (x1 - x0) * s; solid(a, a + 0.24, z0 + 0.05, z1 - 0.05, 0, q.h, 'stone'); } else { const a = z0 + (z1 - z0) * s; solid(x0 + 0.05, x1 - 0.05, a, a + 0.24, 0, q.h, 'stone'); } } }
      else if (q.t === 'legs') for (const s of [0.16, 0.8]) { if (q.alongX) { const a = x0 + (x1 - x0) * s; solid(a, a + 0.08, z0 + 0.42, z1 - 0.42, 0, 0.66, 'plank'); solid(a, a + 0.08, z0, z1, 0.3, 0.38, 'plank'); } else { const a = z0 + (z1 - z0) * s; solid(x0 + 0.42, x1 - 0.42, a, a + 0.08, 0, 0.66, 'plank'); solid(x0, x1, a, a + 0.08, 0.3, 0.38, 'plank'); } }
      // flat on the ground (or [x, z, y]: on what is there), any shape with no corner that goes in; drawn from above whichever way round it is given
      else if (q.t === 'mark') { const P = q.pts, y = (p) => PAD + (q.up || 0) + (p[2] || 0), up = P.reduce((s, [a, b], i) => { const [c, d] = P[(i + 1) % P.length]; return s + a * d - c * b; }, 0) < 0 ? P : [...P].reverse(); for (let i = 2; i < up.length; i++) tri([up[0][0], y(up[0]), up[0][1]], [up[i - 1][0], y(up[i - 1]), up[i - 1][1]], [up[i][0], y(up[i]), up[i][1]], q.mat, 1); }
      // cloth that hangs from `at` the way `dir` goes, [along, height], seen from both sides
      else if (q.t === 'flag') { const P = q.pts.map(([s, y]) => [q.at[0] + q.dir[0] * s, y, q.at[1] + q.dir[1] * s]); for (let i = 2; i < P.length; i++) { tri(P[0], P[i - 1], P[i], q.mat, 1); tri(P[0], P[i], P[i - 1], q.mat, 1); } }
      // a round stone: its top, and its side from the ground up
      else if (q.t === 'drum') { const P = q.pts, n = P.length, c = [P.reduce((s, v) => s + v[0], 0) / n, P.reduce((s, v) => s + v[1], 0) / n]; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; tri([b[0], q.h, b[1]], [a[0], q.h, a[1]], [c[0], q.h, c[1]], q.mat, 1); quad([b[0], 0, b[1]], [a[0], 0, a[1]], [a[0], q.h, a[1]], [b[0], q.h, b[1]], q.mat, 0.74); } }
      // a piece cut out of a plate that stands across x: pts [along z, height], round counter-clockwise seen from +x
      else if (q.t === 'plate') { const n = q.pts.length, F = (s) => q.pts.map(([u, y]) => [q.x + s * q.half, y, q.z - u]), A = F(1), B = F(-1); for (let i = 2; i < n; i++) { tri(A[0], A[i - 1], A[i], q.mat, 1); tri(B[0], B[i], B[i - 1], q.mat, 1); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; quad(A[i], B[i], B[j], A[j], q.mat); } }
      else if (q.t === 'green') {
        paint(x0, x1, z0, z1, 'soil', q.h + 0.006);
        const w = x1 - x0, d = z1 - z0, n = Math.max(1, Math.round(w / 0.75)), m = Math.max(1, Math.round(d / 0.75));
        for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x = x0 + ((i + 0.5) / n) * w, z = z0 + ((j + 0.5) / m) * d; if (q.tree && Math.hypot(x - (x0 + x1) / 2, z - (z0 + z1) / 2) < 0.5) continue; shrub(x + (rnd() - 0.5) * 0.16, q.h, z + (rnd() - 0.5) * 0.16, (q.tree ? 0.22 : 0.32) + rnd() * 0.1, rnd); }
      }
    }
  }
  return { pos, nor, col, pat };
}

const GLSL = NOISE2 + GRIT + `
// fw: metres to a pixel. Joints and boards fade to their average before they get thinner than one, so nothing shimmers
vec3 sSurf(vec3 c, float pat, vec3 wp, vec3 wn) {
  bool flat_ = abs(wn.y) > 0.6;
  vec2 p = flat_ ? wp.xz : (abs(wn.x) > abs(wn.z) ? wp.zy : wp.xy);
  float fw = max(length(dFdx(p)), length(dFdy(p)));
  float m = kN(p * 2.3) * 0.5 + kN(p * 0.55) * 0.5;
  c *= 0.86 + 0.26 * m;
  if (pat < 0.5) {                                       // poured: a joint every 2 m, specks up close
    vec2 e = abs(fract(p / 2.0) - 0.5) * 2.0; float j = flat_ ? smoothstep(0.985, 0.994, max(e.x, e.y)) * clamp(0.012 / fw, 0.0, 1.0) : 0.0;
    c *= 1.0 - 0.35 * j; float few = kFew(45.0, fw); if (few > 0.0) { vec2 sp = kGrain(p * 45.0); c *= 1.0 - 0.2 * step(0.9, sp.x) * sp.y * few; }
  } else if (pat < 1.5) {                                // bricks: 22 x 7 cm in a wall, 20 x 10 flat
    vec2 z = flat_ ? vec2(0.2, 0.1) : vec2(0.225, 0.075), q = p / z; q.x += 0.5 * mod(floor(q.y), 2.0);
    vec2 f = abs(fract(q) - 0.5) * z; float near = clamp(0.03 / fw - 0.4, 0.0, 1.0);
    float j = max(smoothstep(z.x * 0.5 - 0.007, z.x * 0.5 - 0.002, f.x), smoothstep(z.y * 0.5 - 0.007, z.y * 0.5 - 0.002, f.y));
    c *= mix(1.0, 0.8 + 0.4 * kH(floor(q)), near); c = mix(c, vec3(0.52, 0.49, 0.45) * (0.7 + 0.3 * m), j * near * 0.75);
    c = mix(c, mix(c, vec3(0.52, 0.49, 0.45), 0.13), 1.0 - near);
  } else if (pat < 2.5) {                                // boards 14 cm wide, grain along them
    float q = p.y / 0.14, near = clamp(0.04 / fw - 0.3, 0.0, 1.0), g = abs(fract(q) - 0.5);
    c *= mix(1.0, 0.82 + 0.36 * kH(vec2(floor(q), 3.0)), near); c *= mix(1.0, 0.86 + 0.28 * kN(vec2(p.x * 2.5, p.y * 60.0)), near);
    c *= 1.0 - 0.55 * smoothstep(0.455, 0.485, g) * near;
  } else if (pat < 3.5) {                                // paint, scraped down to the concrete where boards slide
    float w = smoothstep(0.52, 0.74, kN(p * vec2(3.0, 9.0)) * 0.6 + kN(p * 1.3) * 0.4); c = mix(c, vec3(0.62, 0.6, 0.57), w * 0.8);
  } else if (pat < 4.5) {                                // leaves
    c *= 0.72 + 0.62 * mix(0.5, kN(p * 17.0), clamp(0.05 / fw - 0.2, 0.0, 1.0));
  } else c *= 0.84 + 0.32 * kGrit(p, 60.0, fw);   // tarmac, soil
  return c;
}
`;

export function spotMaterial() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  mat.userData.kBase = 'pocket'; mat.userData.snow = SNOW.on.swept;
  mat.customProgramCacheKey = () => 'pocket';
  mat.onBeforeCompile = (sh) => {
    withNoise(sh);
    sh.vertexShader = 'attribute float pat;\nflat varying float vPat;\nvarying vec3 vWp;\nvarying vec3 vWn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPat = pat;\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWn = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = 'flat varying float vPat;\nvarying vec3 vWp;\nvarying vec3 vWn;\n' + sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = sSurf(diffuseColor.rgb, vPat, vWp, vWn);');
  };
  return mat;
}

export function spotMesh(spot, mat = spotMaterial()) {
  const d = spotGeometry([spot]), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(d.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(d.nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(d.col, 3)); g.setAttribute('pat', new THREE.Float32BufferAttribute(d.pat, 1));
  const m = new THREE.Mesh(g, mat); m.name = 'pocket'; m.renderOrder = -1;      // (before the ground under it, which then needn't be painted)
  m.castShadow = m.receiveShadow = true;
  return m;
}
