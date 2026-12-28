// God rays (crepuscular rays): where the sun or the bright sky close to it is in the picture, light streams out from between the
// buildings, trees and rails in front of it. A pass at a quarter of the size walks from each pixel toward the sun and adds up how
// much bright sky it crosses; whatever is drawn in front blocks it by itself. post.js draws it. Pure (tests/rays.accuracy.test.js).
import { AIR_GLSL } from './airlight.js';
import { SPECK_GLSL } from './speck.js';

export const RAYS = {
  STEPS: 20, REACH: 0.9, DECAY: 0.97,           // looks along the way to the sun; how much of the way; each look counts this much of the one before
  LUM: [0.8, 1.7],                              // how bright the sky must be to send any, and to send all of it
  FALL: 1.5,                                     // fading out across the picture (its height is 1)
  GAIN: 2.8,
  EDGE: 0.35,                                    // the sun may be this far outside the picture (its width or height is 1) before they are gone
};
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** How strong the rays are for a sun at (x, y) in the picture (0..1), `ahead` the cosine between it and the way you look, k the light's own strength */
export function rayStrength(x, y, ahead, k) { if (ahead <= 0 || k <= 0) return 0; const out = Math.max(0, -x, x - 1, -y, y - 1); return k * (1 - smooth(0, RAYS.EDGE, out)) * smooth(0, 0.3, ahead); }
/** By the light of the hour: most with a low sun, hardly any at noon or under a gray sky, none by night. elev in degrees */
export const rayLight = (elev, grey = 0) => smooth(-3, 1.5, elev) * (1 - 0.62 * smooth(10, 45, elev)) * (1 - grey);
/** The same walk the shader takes, over open(x, y) (0 blocked .. 1 bright sky); for the test */
export function walk(open, px, py, sx, sy, aspect = 1) {
  let w = 1, acc = 0, all = 0; for (let i = 1; i <= RAYS.STEPS; i++) { const t = (RAYS.REACH * i) / RAYS.STEPS; acc += open(px + (sx - px) * t, py + (sy - py) * t) * w; all += w; w *= RAYS.DECAY; }
  return (acc / all) * Math.exp(-Math.hypot((px - sx) * aspect, py - sy) * RAYS.FALL);
}
const total = Array.from({ length: RAYS.STEPS }, (_, i) => RAYS.DECAY ** i).reduce((a, b) => a + b, 0);
export const RAY_FRAG = `uniform sampler2D tex; uniform vec2 sun; uniform float aspect; uniform float on; varying vec2 vUv; ${SPECK_GLSL} ${AIR_GLSL}
void main() {
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); vec4 air = kAir(vUv, j, uAirK.z > 0.0 ? textureLod(tex, vUv, 0.0).a : 1.0); if (on <= 0.0) { gl_FragColor = vec4(0.0, air.x, 0.0, 1.0); if (uAirK.y > 0.0) gl_FragColor.rgb = air.yzw; return; }
  vec2 d = (sun - vUv) * ${(RAYS.REACH / RAYS.STEPS).toFixed(5)};
  // each pixel starts a little way along, all of them different: the looks don't line up in bands (blurred out afterwards)
  vec2 at = vUv + d * j;
  float w = 1.0, acc = 0.0;
  for (int i = 0; i < ${RAYS.STEPS}; i++) {
    acc += w * smoothstep(${RAYS.LUM[0].toFixed(2)}, ${RAYS.LUM[1].toFixed(2)}, dot(sound(texture2D(tex, at).rgb), vec3(0.2126, 0.7152, 0.0722)));
    at += d; w *= ${RAYS.DECAY.toFixed(3)};
  }
  gl_FragColor = vec4(acc * ${(1 / total).toFixed(5)} * exp(-length((vUv - sun) * vec2(aspect, 1.0)) * ${RAYS.FALL.toFixed(2)}), air.x, 0.0, 1.0);      // r: the beams, g: the air (after dark, without a sun: rgb the lamps in it)
}`;
