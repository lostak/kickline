// The land past the edge of a real place, as it is: the hills a mile off, and the mountains sixty miles behind them. Until now the
// ground evened out to one level and ended in haze, so Denver had no Rockies and Portland no Mount Hood.
// The heights come from the same open data as the park's own ground (Terrarium), in three nested squares, each coarser and wider
// than the one inside it, and are drawn as geometry clipmaps (clipmap.js): squares of points that go along with you. What hides
// behind nearer land, or lies flat in the haze, is left out before it is ever drawn. A flat city costs nothing.
// Pure numbers first; what three draws is at the end. tests/hills.accuracy.test.js.
import * as THREE from '../vendor/three.module.min.js';
import { AIR, SKY_AT } from './skyfog.js';
import { CLIP, CLIP_NORMAL, CLIP_PARS, clipPictures, middles, patches, patchGrid, squares, wedge } from './clipmap.js';

export const HEIGHTS = [{ z: 12, R: 3000, n: 151 }, { z: 10, R: 14000, n: 201 }, { z: 8, R: 95000, n: 321 }];      // level of the tiles, half the square (m), points across
export const HILLS = {
  ROUND: 7.323e6,          // m: the earth's radius, as far as light bending in the air lets you see round it
  EYE: 45,                 // m: seen from as high as that; from lower down you see less, never more
  FLAT: 0.0015,            // lower than that over the horizon it is all haze
  VEIL: 0.16,              // of the light from a hill, lost in the air of the town in front of it
  NEAR: 900, DEEP: 540,    // m: farther than NEAR it is drawn nearer than it is, so as to fit in front of the sky (at 1500 m)
  END: 1990, TOWN: 1700,    // m: to the picture's depth the farthest land there is stands at END; the last house of the town counts as no farther off than TOWN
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
  return { at: (x, z) => Math.max(dry, at(x, z)) - sea, sea, R: have[have.length - 1].R, step: Math.min(...have.map(({ g, R }) => (g.cols ? (2 * R) / (g.cols - 1) : 0))) };      // (step: from point to point of the finest, m)
}
/** How far the earth has curved away under something d metres off */
export const sunk = (d) => (d * d) / (2 * HILLS.ROUND);
/** Where a point d metres away is drawn: in its own direction, but never as far as the sky */
export const drawnAt = (d) => (d <= HILLS.NEAR ? d : HILLS.NEAR + (HILLS.DEEP * (d - HILLS.NEAR)) / (d - HILLS.NEAR + HILLS.DEEP));

/** How far off the last house of the town can be from where you look: its own R and as far as you stand from its middle. Hills and landmarks share it: { value }, m */
export const TOWN_EDGE = { value: HILLS.NEAR };
export const edgeFrom = (R, x, y, z) => Math.min(HILLS.TOWN, Math.max(HILLS.NEAR, Math.hypot(R * 1.02 + Math.hypot(x, z), y)));
/** How far off the picture's depth takes it to be: as far as it is, as long as houses stand that far off (drawn nearer than it is, land past the edge cut them in half, seen from high up); from there so that each step out counts as much as the last one did */
export const depthAt = (d, edge = HILLS.NEAR) => { if (d <= edge) return d; const t = Math.min(1, Math.log(d / edge) / Math.log(100000 / edge)); return 1 / ((1 - t) / edge + t / HILLS.END); };
/** The same for a shader, over kD: how far it is, kS: how far off it is drawn */
export const DEPTH_GLSL = `{ float t = clamp(log(kD / kTown) / log(100000.0 / kTown), 0.0, 1.0); gl_Position.z = -projectionMatrix[2][2] * gl_Position.w + projectionMatrix[3][2] * kS * (kD > kTown ? (1.0 - t) / kTown + t / ${HILLS.END.toFixed(1)} : 1.0 / kD); }`;

/** Metres above the sea where the trees end, and where snow lies: by latitude and month (1..12) */
// how far down snow lies in the depth of winter, by latitude: 3300 m at 30, the foothills of the Rockies, the valleys of the Alps and of New Zealand, the sea in Lapland
const WINTER = [[0, 4800], [30, 3300], [35, 2450], [40, 2100], [45, 1150], [50, 900], [60, 150], [66, 0]];
export const winterSnow = (lat) => { const a = Math.min(66, Math.abs(lat)), i = Math.max(1, WINTER.findIndex(([d]) => d >= a)), [a0, v0] = WINTER[i - 1], [a1, v1] = WINTER[i]; return v0 + (v1 - v0) * (a - a0) / (a1 - a0); };
export function lines(lat, month) {
  const a = Math.abs(lat), north = a < 30 ? 3900 : a < 40 ? 3900 - (a - 30) * 40 : 3500 - (a - 40) * 190, far = lat < 0 ? Math.max(0, Math.min(1, (a - 30) / 8)) : 0;      // (south of the last big lands the sea is near everywhere: trees end at half the height)
  const tree = Math.max(300, north + (1500 - (a - 38) * 50 - north) * far), cold = Math.cos(((month - (lat >= 0 ? 1.5 : 7.5)) / 12) * 2 * Math.PI), summer = tree + 650 - (a > 35 ? 250 : 0);      // cold: 1 in the depth of winter
  return { tree, snow: summer + Math.min(0, winterSnow(lat) - summer) * (cold + 1) / 2 };
}
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const ROCK = [0.2, 0.185, 0.17], WOOD = [0.045, 0.075, 0.04], SNOW = [0.82, 0.86, 0.92], WET = [0.05, 0.09, 0.12];
/** The color of land h metres above the sea, that steep (0 flat .. 1 a wall). low: what the country round here looks like */
export function landColor(h, steep, L, low, wet = false, rock = ROCK) {
  if (wet) return WET;
  let c = mix(low, WOOD, L.tree === 9000 ? 0 : 0.75 * step(0.08, 0.3, steep) * (1 - step(L.tree - 200, L.tree + 100, h))); c = mix(c, rock, Math.max(step(L.tree - 250, L.tree + 250, h) * 0.85, step(0.55, 0.85, steep)));
  return mix(c, SNOW, step(L.snow - 150, L.snow + 250, h - 300 * steep) * (1 - 0.55 * step(0.6, 0.95, steep)));
}

// The same for the shader. kHue: where trees and snow begin (m above the sea), whether it is dry; the colors of the country and its rock
const glsl = (v) => `vec3(${v.map((q) => q.toFixed(4)).join(', ')})`;
export const LAND_COLOR = `
uniform vec3 kHue, kLow, kRock;
vec3 kLandColor(float h, float g) {
  float s = min(1.0, g * 1.3); if (kHue.z < 0.5 && h < 1.0 && g < 0.002) return ${glsl(WET)};
  vec3 c = mix(kLow, ${glsl(WOOD)}, kHue.z > 0.5 ? 0.0 : 0.75 * smoothstep(0.08, 0.3, s) * (1.0 - smoothstep(kHue.x - 200.0, kHue.x + 100.0, h)));
  c = mix(c, kRock, max(smoothstep(kHue.x - 250.0, kHue.x + 250.0, h) * 0.85, smoothstep(0.55, 0.85, s)));
  return mix(c, ${glsl(SNOW)}, smoothstep(kHue.y - 150.0, kHue.y + 250.0, h - 300.0 * s) * (1.0 - 0.55 * smoothstep(0.6, 0.95, s)));
}
`;
/** Hills as three draws them: lit like everything else, with the real air in front of them. land: horizon()'s, tex: its pictures */
export function hillsMaterial({ strata = null, band = 0.019, land, tex }) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, depthFunc: THREE.LessDepth });      // (the near ones are drawn first: they win where depth can't tell)
  mat.customProgramCacheKey = () => 'hills' + (strata ? 'S' : '');
  mat.onBeforeCompile = (sh) => {
    const { S, L, low, rock, dry, sea } = land; Object.assign(sh.uniforms, { kLand: { value: tex }, kClip: { value: new THREE.Vector4(S.half, S.n, S.r0, sea) }, kHue: { value: new THREE.Vector3(L.tree, L.snow, dry ? 1 : 0) }, kLow: { value: new THREE.Vector3(...low) }, kRock: { value: new THREE.Vector3(...rock) } });
    sh.uniforms.kTown = TOWN_EDGE; sh.uniforms.kBand = { value: band };                       // how high over the horizon the town's haze reaches (radians)
    for (const k in AIR) sh.uniforms['uSky' + k[0].toUpperCase() + k.slice(1)] = AIR[k];
    const [N, D] = [HILLS.NEAR, HILLS.DEEP].map((v) => v.toFixed(1));
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vFar; varying vec3 vUpN; varying float vY; uniform float kTown;${CLIP_PARS}${LAND_COLOR}`).replace('#include <beginnormal_vertex>', CLIP_NORMAL).replace('#include <begin_vertex>', `
      vec3 transformed = vec3(kP.x, kT.x, kP.y); vColor.rgb = kLandColor(kT.x + dot(kP, kP) / ${(2 * HILLS.ROUND).toFixed(1)} + kClip.w, length(kT.yz));
      vec3 kO = transformed + vec3(0.0, modelMatrix[3].y, 0.0) - cameraPosition; float kD = length(kO), kS = kD > ${N} ? ${N} + ${D} * (kD - ${N}) / (kD - ${N} + ${D}) : kD; vFar = kO; vY = transformed.y; vUpN = objectNormal;
      transformed = cameraPosition - vec3(0.0, modelMatrix[3].y, 0.0) + kO * (kS / kD);`).replace('#include <project_vertex>', `#include <project_vertex>
      // which ridge is in front: drawn that close together the farthest ones would all be as far off as each other, to the picture's depth
      ${DEPTH_GLSL}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vFar; varying vec3 vUpN; varying float vY; uniform float kBand; uniform vec3 uSkyHor, uSkyMid, uSkyTop, uSkyHaze, uSkyGlow; uniform vec3 uSkyAir[9]; uniform float uSkyAirK; uniform vec3 uSkySunDir;\n${SKY_AT}`).replace('#include <opaque_fragment>', `
      { float d = length(vFar), e = vFar.y / d; vec3 air = kSkyAt(max(e, 0.0), dot(vFar / d, uSkySunDir));
        outgoingLight = mix(air, outgoingLight, (1.0 - ${HILLS.VEIL.toFixed(2)} * smoothstep(900.0, 3500.0, d)) * exp(-d / vec3(${HILLS.CLEAR.map((v) => v.toFixed(1)).join(', ')})));
        // (and down on the ground the town's own haze, as in front of its last houses: a ridge comes out of it as it rises)
        outgoingLight = mix(outgoingLight, uSkyHaze, smoothstep(fogNear, fogFar, d) * (1.0 - smoothstep(-0.002, kBand, e))); }
      #include <opaque_fragment>`).replace('#include <fog_fragment>', '').replace('#include <color_fragment>', `#include <color_fragment>${strata || ''}`);
  };
  return mat;
}

/**
 * The land from r0 metres on as clipmaps, a bit at a time (a generator). haze: how far off flat ground is gone in it (m); water: leave the sea out; dry: no woods; band: how high the town's haze reaches (hillsMaterial): what stands no higher than a tenth of it is haze to the eye; lat, month, low, rock: for its colors.
 * Returns what hillsMesh draws, or null if there is nothing to see
 */
export function* horizon(land, { r0 = 1290, haze = 1900, quality = 'high', lat = 40, month = 7, low = [0.12, 0.14, 0.07], water = false, rock = ROCK, dry = false, band = 0.019 } = {}) {
  const S = squares(r0, land.R, quality, land.step), pics = yield* clipPictures(land, S, sunk, { haze, flat: HILLS.FLAT, dim: Math.max(HILLS.FLAT, band * 0.1), deep: 4000, water, eye: HILLS.EYE }); if (!pics) return null;
  const L = lines(lat, month); if (dry) L.tree = 9000; return { S, ...pics, sea: land.sea, L, low, rock, dry };
}
/** The mesh: one patch, drawn once for each part of the squares in view. up: m, strata, band: hillsMaterial's */
export function hillsMesh(H, up = 0, strata = null, band = 0.019) {
  const { S, px, seen, tops } = H, g = new THREE.InstancedBufferGeometry(), P = patchGrid(), pos = new THREE.BufferAttribute(P.pos, 3); g.setAttribute('position', pos); g.setAttribute('normal', pos); g.setIndex(new THREE.BufferAttribute(P.idx, 1));      // (three asks for normals before it shades with any: the real ones come from the picture)
  const most = Math.min(H.count, 4 * S.cells.length * (S.half / CLIP.N + 1) ** 2); for (const [k, n] of [['aAt', 4], ['aMid', 2]]) { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = 0;
  const t = new THREE.DataArrayTexture(px, S.n, S.n, S.cells.length); t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; g.addEventListener('dispose', () => t.dispose());
  const mesh = new THREE.Mesh(g, hillsMaterial({ strata, band, land: H, tex: t })); mesh.name = 'hills'; mesh.position.y = up; mesh.frustumCulled = false; mesh.userData.clip = { S, seen, tops, most, key: '', list: [], stamp: -1 }; return mesh;
}
/** Before each frame: the patches in view of the camera, laid out anew when it has gone a patch on or turned; and of those the ones that no row of houses hides (houses: unseen.js) */
export function layHills(mesh, camera, houses = null) {
  const C = mesh.userData.clip; if (!C) return 0; const { S } = C, p = camera.position, g = mesh.geometry, ty = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom, view = wedge(camera.matrixWorld.elements, ty * camera.aspect, ty), M = middles(S, p.x, p.z), step = CLIP.N * S.cells[0], ix = Math.round(p.x / step), iz = Math.round(p.z / step), key = M.join() + '|' + ix + ',' + iz + '|' + (view || ''), stamp = houses ? houses.stamp : 0;
  if (key === C.key && stamp === C.stamp) return g.instanceCount;
  // (seen from the middle of the spot you are in: a way of looking wide enough for all of it)
  if (key !== C.key) C.list = patches(S, C.seen, p.x, p.z, view, step * 0.7072); C.key = key; C.stamp = stamp;
  const A = g.attributes.aAt, B = g.attributes.aMid, up = mesh.position.y; let n = 0;
  for (const [x, z, l, , k] of C.list) { const c = S.cells[l], e = CLIP.N * c; if (n >= C.most) break; if (houses && houses.hides(x * c, C.tops[k] + up, z * c, x * c + e, z * c + e)) continue; A.setXYZW(n, x, z, l, c); B.setXY(n++, M[l][0], M[l][1]); }
  A.clearUpdateRanges(); B.clearUpdateRanges(); A.addUpdateRange(0, n * 4); B.addUpdateRange(0, n * 2); A.needsUpdate = B.needsUpdate = true; g.instanceCount = n; return n;
}
