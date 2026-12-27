// The shade of houses on what stands up, where there are no shadow maps (Low): walls, cars, trees, people. The ground has its shadows painted on
// (ao.js, shelter.js), but a street that lies in the shade had house fronts and cars in full evening sun over it. One picture from above holds how
// high up the shade of whatever stands toward the sun reaches there; whatever is lower has no sun on it. One read a pixel, only where the sun would shine.
import * as THREE from '../vendor/three.module.min.js';
import { shadeTops } from './ao.js';

/** Shared by every material. at: half the ground's side, 1 / the side, nothing, a cell in meters; to: how far toward the sun a surface looks; k: how much of it there is (0: none, 1: all) */
const nothing = new THREE.DataTexture(new Uint16Array(1), 1, 1, THREE.RedFormat, THREE.HalfFloatType); nothing.needsUpdate = true;
export const TOPS = { tex: { value: nothing }, at: { value: new THREE.Vector4(1, 1, 0, 1) }, to: { value: new THREE.Vector3(0, 1, 0) }, k: { value: 0 } };

const SUNNY = THREE.DataUtils.toHalfFloat(-60000);
/** The same for a shader to read, some rows at a time. was: the picture there is, to fill again if it has the size */
export function* topsTexture(tops, n, was = null) {
  const t = was && was.image.width === n ? was : new THREE.DataTexture(new Uint16Array(n * n), n, n, THREE.RedFormat, THREE.HalfFloatType), px = t.image.data;
  for (let k = 0; k < px.length; k++) { if (k % (n * 24) === n * 24 - 1) yield; px[k] = THREE.DataUtils.toHalfFloat(Math.max(-60000, Math.min(60000, tops[k]))); } for (let i = 0; i < n; i++) px[i] = px[n * (n - 1) + i] = px[i * n] = px[i * n + n - 1] = SUNNY;      // (beyond its edge, where the last cell counts on and on, the sun shines)
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
/** Both, for the ground grid as ao.js and shelter.js keep it; puts the picture up for every material */
export function* layTops(grid, sun) {
  const made = yield* topsTexture(yield* shadeTops(grid, sun), grid.n, TOPS.tex.value), was = TOPS.tex.value, half = grid.n * grid.cell / 2; if (was !== made && was !== nothing) was.dispose();
  TOPS.tex.value = made; TOPS.at.value.set(half, 1 / (2 * half), 0, grid.cell); const to = TOPS.to.value.copy(sun).normalize(); to.multiplyScalar(OUT * grid.cell / Math.max(0.35, Math.hypot(to.x, to.z)));
}
export const OUT = 1.5, SOFT = 0.35;      // cells it looks away from the surface, toward the sun and out of the wall, or a wall would lie in its own shade; m: how soft the edge is
/** What it does, in numbers: the share of the sun at p (x, y, z) on a surface that faces nor */
export function sunAt(tops, { n, cell, half }, p, nor, sun) {
  const l = Math.hypot(...sun), d = sun.map((v) => v / l), o = OUT * cell / Math.max(0.35, Math.hypot(d[0], d[2])), q = p.map((v, i) => v + d[i] * o + nor[i] * cell), i = Math.floor((q[0] + half) / cell), j = Math.floor((q[2] + half) / cell);
  if (i < 0 || j < 0 || i >= n || j >= n) return 1; const t = Math.max(0, Math.min(1, (q[1] - tops[j * n + i] + SOFT) / (2 * SOFT))); return t * t * (3 - 2 * t);
}
const THROUGH = 'vec3 kSun = directionalLight.color;', SUN = 'getDirectionalLightInfo( directionalLight, directLight );', PART = (always) => `
    #if !defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX == 0
      float kTopsSun = 1.0;
      if (uTopsK > 0.0${always ? '' : ' && dot(geometryNormal, directLight.direction) > 0.0'}) {
        vec3 kQ = cameraPosition + (uTopsAt.w * nonPerturbedNormal - vViewPosition) * mat3(viewMatrix) + uTopsTo;
        kTopsSun = 1.0 - uTopsK * (1.0 - smoothstep(-${SOFT}, ${SOFT}, kQ.y - textureLod(uTops, (kQ.xz + uTopsAt.x) * uTopsAt.y, 0.0).r)); directLight.color *= kTopsSun;
      }
    #endif
    `;
/** Puts it into a lit material as it compiles, unless its shade is painted on (render.js withAO: uKAO). What the sun shines through (leaves, sss.js) needs it on the side away from the sun as well */
export function withTops(sh) {
  let f = sh.fragmentShader; if (f.includes('uKAO')) return; if (!f.includes(SUN)) f = f.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin); if (!f.includes(SUN)) return;
  Object.assign(sh.uniforms, { uTops: TOPS.tex, uTopsAt: TOPS.at, uTopsTo: TOPS.to, uTopsK: TOPS.k }); sh.fragmentShader = 'uniform highp sampler2D uTops; uniform vec4 uTopsAt; uniform vec3 uTopsTo; uniform float uTopsK;\n' + f.replace(SUN, SUN + PART(f.includes(THROUGH))).replace(THROUGH, THROUGH + '\n#ifndef USE_SHADOWMAP\n    kSun *= kTopsSun;\n#endif');
}
