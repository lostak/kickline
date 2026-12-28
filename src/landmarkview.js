// Draws the landmarks on the horizon (landmarks.js): one mesh, each point put nearer the way the hills behind it are (hills.js drawnAt), with
// the same air in front of it. After dark its windows are lit, old towers stand in floodlight and a red lamp burns on every tip.
import * as THREE from '../vendor/three.module.min.js';
import { AIR, SKY_AT } from './skyfog.js';
import { HILLS, sunk } from './hills.js';

/** How much of a tower comes through the air: last, right behind the town's last houses; known: of one with a name, which stands out a little; air: how clear it is from there on, against what hills are seen through */
export const VIEW = { last: 0.42, known: 0.66, air: 0.24 };
export const LAMP = 0.0011;      // half as big as a lamp looks, a part of its distance (radians)

/** near: how far the town's own houses reach, m: all of them stand in front of it; glow: how lit windows are now, { value } (facade.js); band: hillsMaterial's */
export function landmarkMaterial(near, glow, band = 0.019) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.customProgramCacheKey = () => 'landmarks';
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.kNear = { value: near }; sh.uniforms.uGlow = glow; sh.uniforms.kBand = { value: band };
    for (const k in AIR) sh.uniforms['uSky' + k[0].toUpperCase() + k.slice(1)] = AIR[k];
    const [N, D, E, Z] = [HILLS.NEAR, HILLS.DEEP, HILLS.EVEN, HILLS.END].map((v) => v.toFixed(1));
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aLit; attribute vec3 aOut; varying vec3 vLit; varying vec3 vFar, vSpot; uniform float kNear, uGlow;').replace('#include <begin_vertex>', `
      vec3 transformed = position + (aLit.x < 0.0 && uGlow > 0.05 ? aOut : vec3(0.0)); vLit = aLit; vSpot = vec3(dot(position.xz, vec2(-normal.z, normal.x)), position.y, abs(normal.y));
      vec3 kO = transformed - cameraPosition; float kD = length(kO), kS = kD > ${N} ? ${N} + ${D} * (kD - ${N}) / (kD - ${N} + ${D}) : kD; vFar = kO; transformed = cameraPosition + kO * (kS / kD);`).replace('#include <project_vertex>', `#include <project_vertex>
      // how far off the picture takes it to be: as the hills (hills.js), but never nearer than the last houses of the town
      { float kZ = kS; if (kD > ${E}) { float a = 1.0 / (${N} + ${D} * (${E} - ${N}) / (${E} - ${N} + ${D})), t = min(1.0, log(kD / ${E}) / log(100000.0 / ${E})); kZ = 1.0 / mix(a, 1.0 / ${Z}, t); }
        gl_Position.z = -projectionMatrix[2][2] * gl_Position.w + projectionMatrix[3][2] * kS / max(kZ, kNear); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLit; varying vec3 vFar, vSpot; uniform float kBand, uGlow; uniform vec3 uSkyHor, uSkyMid, uSkyTop, uSkyHaze, uSkyGlow; uniform vec3 uSkyAir[9]; uniform float uSkyAirK; uniform vec3 uSkySunDir;\n${SKY_AT}
      float kDice(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }`).replace('#include <opaque_fragment>', `
      { float d = length(vFar), e = vFar.y / d; vec3 air = kSkyAt(max(e, 0.0), dot(vFar / d, uSkySunDir));
        // (as much air as in front of the last houses of the town, and a little more with every mile: any less and a tower miles off stood out against those before it)
        vec3 kClear = mix(${VIEW.last.toFixed(2)}, ${VIEW.known.toFixed(2)}, vLit.z) * exp(-d / vec3(${HILLS.CLEAR.map((v) => (v * VIEW.air).toFixed(1)).join(', ')}));
        // windows: rows of them by day, some lit at night; where they are finer than the picture, what they come to together
        vec2 g = vSpot.xy / vec2(9.0, 8.0), fw = fwidth(g); float fine = 1.0 - smoothstep(0.35, 0.9, max(fw.x, fw.y)), side = 1.0 - step(0.6, vSpot.z), win = max(vLit.x, 0.0) * side;
        vec2 c = fract(g); float pane = smoothstep(0.0, 0.18, c.y) * (1.0 - smoothstep(0.62, 0.8, c.y)) * smoothstep(0.0, 0.12, c.x) * (1.0 - smoothstep(0.86, 0.98, c.x));
        outgoingLight *= 1.0 - 0.3 * step(0.05, win) * (mix(0.5, pane, fine) - 0.5);
        float lit = step(1.0 - win * 0.8, kDice(floor(g))); vec3 own = uGlow * (vec3(1.0, 0.74, 0.44) * mix(win * 0.11, lit * pane * 0.36, fine) + vLit.y * diffuseColor.rgb * vec3(1.0, 0.82, 0.55) * 0.7);
        if (vLit.x < 0.0) own = uGlow > 0.05 ? vec3(2.4, 0.05, 0.02) * min(1.0, uGlow) : own;
        outgoingLight = mix(air, outgoingLight, kClear) + own * (0.35 + 0.65 * kClear.g);
        outgoingLight = mix(outgoingLight, uSkyHaze, smoothstep(fogNear, fogFar, d) * (1.0 - smoothstep(-0.002, kBand, e)) * 0.94); }
      #include <opaque_fragment>`).replace('#include <fog_fragment>', '');
  };
  return mat;
}
/** S: skylineOf(...); near, glow: landmarkMaterial's */
export function landmarksMesh(S, near, glow) {
  const g = new THREE.BufferGeometry(), out = new Float32Array(S.pos.length + S.lamps.length * 18), pos = S.pos.slice(), nor = S.nor.slice(), col = S.col.slice(), lit = S.lit.slice(), idx = S.idx.slice(); let o = pos.length / 3;
  for (const [x, y, z, d] of S.lamps) { const r = d * LAMP; for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { out.set([a * r, b * r, c * r], pos.length); pos.push(x, y, z); nor.push(a, b, c); col.push(0.4, 0.4, 0.4); lit.push(-1, 0, 1); } for (const [i, j, k] of [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]]) idx.push(o + i, o + j, o + k); o += 6; }
  // (the earth curves away under it)
  for (let i = 0; i < pos.length; i += 3) pos[i + 1] -= sunk(Math.hypot(pos[i], pos[i + 2]));
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aLit', new THREE.Float32BufferAttribute(lit, 3)); g.setAttribute('aOut', new THREE.BufferAttribute(out, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, landmarkMaterial(near, glow)); m.name = 'landmarks'; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; return m;
}
