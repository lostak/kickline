// The land past the edge of a real place, as it is: the hills a mile off, and the mountains sixty miles behind them. Until now the
// ground evened out to one level and ended in haze, so Denver had no Rockies and Portland no Mount Hood.
// The heights come from the same open data as the park's own ground (Terrarium), in three nested squares, each coarser and wider
// than the one inside it, as in a geometry clipmap. A clipmap's rings are square and move with you; here you never leave the
// middle, so they are circles: the same angle to every step, which is what the eye sees of a far ridge, and what hides behind
// nearer land, or lies flat in the haze, is left out before it is ever drawn. A flat city costs nothing.
// Pure numbers down to `horizon`; the material is at the end. tests/hills.accuracy.test.js.
import * as THREE from '../vendor/three.module.min.js';
import { AIR, SKY_AT } from './skyfog.js';

export const HEIGHTS = [{ z: 12, R: 3000, n: 151 }, { z: 10, R: 14000, n: 201 }, { z: 8, R: 95000, n: 321 }];      // level of the tiles, half the square (m), points across
export const HILLS = {
  ROUND: 7.323e6,          // m: the earth's radius, as far as light bending in the air lets you see round it
  TURN: { high: 720, medium: 540, low: 360 }, OUT: 1.065,     // steps round; each ring so much farther out than the last
  LOOKS: 4,                // places tried between two rings: the one that stands highest is taken, so no peak is missed
  EYE: 45,                 // m: seen from as high as that; from lower down you see less, never more
  SLACK: 0.004,            // of a radian that what is just hidden may lack, for where in the park you stand
  FLAT: 0.0015,            // lower than that over the horizon it is all haze
  VEIL: 0.16,              // of the light from a hill, lost in the air of the town in front of it
  NEAR: 900, DEEP: 540,    // m: farther than NEAR it is drawn nearer than it is, so as to fit in front of the sky (at 1500 m)
  CLEAR: [130000, 95000, 62000],     // m: how far red, green and blue light get through clean air (to a third)
};

/** Heights (m, against the middle of the park) out to 95 km. grids: the ones of HEIGHTS there are, finest first, each { sample(x, z) } in m above the sea, null for one that didn't come (or its own R: madeland.js) */
export function landOf(grids) {
  const have = grids.map((g, i) => g && { g, R: g.R || HEIGHTS[i].R }).filter(Boolean); if (!have.length) return null;
  const at = (x, z) => {
    const d = Math.max(Math.abs(x), Math.abs(z)); let h = null;
    for (let i = have.length - 1; i >= 0; i--) { const { g, R } = have[i], k = h === null ? 1 : Math.max(0, Math.min(1, (R - d) / (R * 0.2))); if (k > 0) { const v = g.sample(x, z); h = h === null ? v : h + (v - h) * k; } }
    return h;
  }, sea = at(0, 0), dry = Math.min(0, sea);      // (the data has the sea floor too: that is water here)
  return { at: (x, z) => Math.max(dry, at(x, z)) - sea, sea, R: have[have.length - 1].R };
}
/** How far the earth has curved away under something d metres off */
export const sunk = (d) => (d * d) / (2 * HILLS.ROUND);
/** Where a point d metres away is drawn: in its own direction, but never as far as the sky */
export const drawnAt = (d) => (d <= HILLS.NEAR ? d : HILLS.NEAR + (HILLS.DEEP * (d - HILLS.NEAR)) / (d - HILLS.NEAR + HILLS.DEEP));

/** Metres above the sea where the trees end, and where snow lies: by latitude and month (1..12) */
export function lines(lat, month) {
  const a = Math.abs(lat), tree = Math.max(300, a < 30 ? 3900 : a < 40 ? 3900 - (a - 30) * 40 : 3500 - (a - 40) * 190), cold = Math.cos(((month - (lat >= 0 ? 1.5 : 7.5)) / 12) * 2 * Math.PI);      // 1 in the depth of winter
  return { tree, snow: Math.max(200, tree + 650 - 950 * (cold + 1) / 2 - (a > 35 ? 250 : 0)) };
}
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The color of land h metres above the sea, that steep (0 flat .. 1 a wall). low: what the country round here looks like */
export function landColor(h, steep, L, low, wet = false, rock = [0.2, 0.185, 0.17]) {
  if (wet) return [0.05, 0.09, 0.12];
  const wood = [0.045, 0.075, 0.04], snow = [0.82, 0.86, 0.92];
  let c = mix(low, wood, L.tree === 9000 ? 0 : 0.75 * step(0.08, 0.3, steep) * (1 - step(L.tree - 200, L.tree + 100, h))); c = mix(c, rock, Math.max(step(L.tree - 250, L.tree + 250, h) * 0.85, step(0.55, 0.85, steep)));
  return mix(c, snow, step(L.snow - 150, L.snow + 250, h - 500 * steep) * (1 - 0.55 * step(0.6, 0.95, steep)));
}

/**
 * What can be seen of the land from r0 metres on, a bit at a time (a generator). haze: how far off flat ground is gone in it (m); water: leave the sea out; dry: no woods; near: finer rings out to there;
 * lat, month, low: for its colors. Returns { pos, nor, col, idx } or null if there is nothing to see
 */
export function* horizon(land, { r0 = 1290, haze = 1900, quality = 'high', lat = 40, month = 7, low = [0.12, 0.14, 0.07], water = false, rock, dry = false, near = 0 } = {}) {
  const N = HILLS.TURN[quality] || 540, rings = [r0]; while (rings[rings.length - 1] < land.R * 0.97) rings.push(rings[rings.length - 1] * (rings[rings.length - 1] < near ? 1.02 : rings[rings.length - 1] < 4000 ? 1 + (HILLS.OUT - 1) * 1.6 : HILLS.OUT)); rings[rings.length - 1] = land.R * 0.97;
  const M = rings.length, D = new Float32Array(N * M), H = new Float32Array(N * M), seen = new Uint8Array(N * M), L = lines(lat, month); if (dry) L.tree = 9000;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); let best = -9;
    for (let j = 0; j < M; j++) {
      // the highest-standing spot from this ring to the next
      let d = rings[j], h = land.at(c * d, s * d) - sunk(d), e = (h - HILLS.EYE) / d;
      if (j && j < M - 1) for (let q = 1; q < HILLS.LOOKS; q++) { const d2 = rings[j] + (rings[j + 1] - rings[j]) * q / HILLS.LOOKS, h2 = land.at(c * d2, s * d2) - sunk(d2), e2 = (h2 - HILLS.EYE) / d2; if (e2 > e) { d = d2; h = h2; e = e2; } }
      const k = i * M + j; D[k] = d; H[k] = h; if (d < haze || (h / d > HILLS.FLAT && e > best - HILLS.SLACK)) seen[k] = 1; if (e > best) best = e;
    }
    if (i % 24 === 23) yield;
  }
  const at = new Int32Array(N * M).fill(-1), pos = [], nor = [], col = [], idx = [];
  const point = (i, j) => { const k = i * M + j; if (at[k] >= 0) return at[k]; at[k] = pos.length / 3; const a = (i / N) * 2 * Math.PI, d = D[k], x = Math.cos(a) * d, z = Math.sin(a) * d, e = Math.max(60, d * 0.012), dx = (land.at(x + e, z) - land.at(x - e, z)) / (2 * e), dz = (land.at(x, z + e) - land.at(x, z - e)) / (2 * e), l = Math.hypot(dx, 1, dz); pos.push(x, H[k], z); nor.push(-dx / l, 1 / l, -dz / l); const h = land.at(x, z) + land.sea; col.push(...landColor(h, Math.min(1, Math.hypot(dx, dz) * 1.3), L, low, !dry && h < 1 && Math.hypot(dx, dz) < 0.002, rock)); return at[k]; };
  // (the far ones first: at that distance depth can't tell two ridges apart, and the later one wins)
  for (let j = M - 2; j >= 0; j--) { for (let i = 0; i < N; i++) { const q = (i + 1) % N; if (!(seen[i * M + j] || seen[i * M + j + 1] || seen[q * M + j] || seen[q * M + j + 1])) continue;
    if (water && [i * M + j, i * M + j + 1, q * M + j, q * M + j + 1].every((k) => H[k] + sunk(D[k]) + land.sea < 1)) continue;      // (the sea is drawn already)
    const A = point(i, j), B = point(q, j), C = point(i, j + 1), E = point(q, j + 1); idx.push(A, B, C, B, E, C); } if (j % 6 === 5) yield; }
  return idx.length ? { pos, nor, col, idx } : null;
}

/** Hills as three draws them: lit like everything else, with the real air in front of them */
export function hillsMaterial({ strata = null, band = 0.019 } = {}) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }); mat.customProgramCacheKey = () => 'hills' + (strata ? 'S' : '');
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.kBand = { value: band };                       // how high over the horizon the town's haze reaches (radians)
    for (const k in AIR) sh.uniforms['uSky' + k[0].toUpperCase() + k.slice(1)] = AIR[k];
    sh.vertexShader = 'varying vec3 vFar; varying vec3 vUpN; varying float vY;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 o = transformed - cameraPosition; float d = length(o); vFar = o; vY = transformed.y; vUpN = normal; if (d > ${HILLS.NEAR.toFixed(1)}) transformed = cameraPosition + o / d * (${HILLS.NEAR.toFixed(1)} + ${HILLS.DEEP.toFixed(1)} * (d - ${HILLS.NEAR.toFixed(1)}) / (d - ${(HILLS.NEAR - HILLS.DEEP).toFixed(1)})); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vFar; varying vec3 vUpN; varying float vY; uniform float kBand; uniform vec3 uSkyHor, uSkyMid, uSkyTop, uSkyHaze, uSkyGlow; uniform vec3 uSkyAir[9]; uniform float uSkyAirK; uniform vec3 uSkySunDir;\n${SKY_AT}`).replace('#include <opaque_fragment>', `
      { float d = length(vFar), e = vFar.y / d; vec3 air = kSkyAt(max(e, 0.0), dot(vFar / d, uSkySunDir));
        outgoingLight = mix(air, outgoingLight, (1.0 - ${HILLS.VEIL.toFixed(2)} * smoothstep(900.0, 3500.0, d)) * exp(-d / vec3(${HILLS.CLEAR.map((v) => v.toFixed(1)).join(', ')})));
        // (and down on the ground the town's own haze, as in front of its last houses: a ridge comes out of it as it rises)
        outgoingLight = mix(outgoingLight, uSkyHaze, smoothstep(fogNear, fogFar, d) * (1.0 - smoothstep(-0.002, kBand, e))); }
      #include <opaque_fragment>`).replace('#include <fog_fragment>', '').replace('#include <color_fragment>', `#include <color_fragment>${strata || ''}`);
  };
  return mat;
}

// ---- only what is ahead of you ----
// The land lies all round, and three can only leave out whole things. So its triangles are sorted into slices like a cake, twice round,
// and the run of slices in view is one stretch of them, whichever way you look: one draw, a third of the points.
export const SLICES = 24;
/** idx sorted by the way each triangle lies, once and then again; from[i]: where slice i starts (2 SLICES + 1 of them) */
export function sliced(pos, idx) {
  const n = SLICES, bins = Array.from({ length: n }, () => []), TAU = 2 * Math.PI;
  for (let i = 0; i < idx.length; i += 3) { let x = 0, z = 0; for (let k = 0; k < 3; k++) { x += pos[idx[i + k] * 3]; z += pos[idx[i + k] * 3 + 2]; } bins[Math.floor(((Math.atan2(z, x) + TAU) % TAU) / TAU * n) % n].push(idx[i], idx[i + 1], idx[i + 2]); }
  const out = [], from = [0]; for (let r = 0; r < 2; r++) for (const b of bins) { for (const v of b) out.push(v); from.push(out.length); } return { idx: out, from };      // (the order in a slice stays: far ones first)
}
/** The slices in view: [first, how many]. (x, z): where you are; ways: the four corners of the picture as directions [x, y, z]; r0: how far off the nearest land is */
export function inView(x, z, ways, r0) {
  const n = SLICES, all = [0, n], TAU = 2 * Math.PI; if (x * x + z * z > r0 * r0 * 0.9) return all;
  let fx = 0, fz = 0; for (const w of ways) { fx += w[0]; fz += w[2]; } const l = Math.hypot(fx, fz); if (l < 0.8) return all; fx /= l; fz /= l; const mid = Math.atan2(fz, fx); let lo = 0, hi = 0;
  for (const w of ways) {
    const h = Math.hypot(w[0], w[2]), dx = w[0] / (h || 1), dz = w[2] / (h || 1); if (h < 0.15 || dx * fx + dz * fz < 0.2) return all;      // (looking up or down: everything)
    // along this edge of the picture, from where the land begins to the end of the world
    const b = x * dx + z * dz, t = -b + Math.sqrt(b * b + r0 * r0 - x * x - z * z); for (const a of [Math.atan2(dz, dx), Math.atan2(z + dz * t, x + dx * t)]) { const d = ((a - mid + 5 * Math.PI) % TAU) - Math.PI; lo = Math.min(lo, d); hi = Math.max(hi, d); }
  }
  const a = Math.floor((mid + lo) / TAU * n) - 1, b = Math.floor((mid + hi) / TAU * n) + 1; return b - a + 1 >= n ? all : [((a % n) + n) % n, b - a + 1];      // (one more to each side: a triangle lies where its middle is)
}
const corner = new THREE.Vector3(), WAYS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
/** Before each frame. mesh.userData.slices: { from, r0 } */
export function turnHills(mesh, camera) {
  const S = mesh.userData.slices; if (!S) return; const p = camera.position, ways = WAYS.map(([u, v]) => { corner.set(u, v, 0.5).unproject(camera).sub(p).normalize(); return [corner.x, corner.y, corner.z]; });
  const [a, k] = inView(p.x, p.z, ways, S.r0); mesh.geometry.setDrawRange(S.from[a], S.from[a + k] - S.from[a]);
}
