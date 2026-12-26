// What stands on a flat roof, painted onto the one plain box they all share: an air unit has louvers round its sides, a
// panel to open and a fan or two under a grille on top, on dark feet; a stair house has its door. No geometry, no texture, and no numbers
// but the box's own size, which is read off its matrix: tall ones are stair houses (trim.js roofGear, citylayout.js rooftops).
// Lines thinner than a pixel fade to their mean, so a skyline full of them doesn't crawl.
import * as THREE from '../vendor/three.module.min.js';

export const GEAR = { stair: 2, feet: 0.09, slat: 0.085, margin: 0.11, long: 1.45, fan: 0.82, door: [0.46, 2.05] };      // m; stair: from this height it is one; long: this much longer than wide, it has two fans
// the fans of a unit w by d: [x, z, radius] about its middle
export function fans(w, d) {
  const two = Math.max(w, d) / Math.min(w, d) > GEAR.long, alongX = w > d, r = Math.min(Math.min(w, d) / 2, two ? Math.max(w, d) / 4 : 9) * GEAR.fan, o = two ? Math.max(w, d) / 4 : 0;
  return two ? [-1, 1].map((s) => [alongX ? s * o : 0, alongX ? 0 : s * o, r]) : [[0, 0, r]];
}
const f = (v) => v.toFixed(4);
export const GEAR_GLSL = `varying vec3 vGp; varying vec3 vGs; varying vec3 vGn;
vec3 kGear(vec3 c) {
  bool top = abs(vGn.y) > 0.5, x = abs(vGn.x) > 0.5; float u = x ? vGp.z : vGp.x, hw = (x ? vGs.z : vGs.x) * 0.5, v = vGp.y + vGs.y * 0.5, px = max(length(fwidth(vGp)), 1e-4);
  #define kIn(d) smoothstep(-px, px, d)
  if (vGs.y > ${f(GEAR.stair)}) {
    if (top) return c * 0.55;
    c *= mix(0.86, 1.0, kIn(v - 0.15)) * mix(0.8, 1.0, kIn(vGs.y - 0.12 - v));
    if (vGn.z < 0.5) return c;
    float d = kIn(${f(GEAR.door[0] + 0.07)} - abs(u)) * kIn(${f(GEAR.door[1] + 0.07)} - v), e = kIn(${f(GEAR.door[0])} - abs(u)) * kIn(${f(GEAR.door[1])} - v);
    c = mix(mix(c, vec3(0.52, 0.51, 0.48), d), vec3(0.075, 0.1, 0.115), e);
    return mix(c, vec3(0.5), kIn(0.075 - abs(u - 0.33)) * kIn(0.018 - abs(v - 1.02)));
  }
  if (top) {
    float two = step(${f(GEAR.long)}, max(vGs.x, vGs.z) / min(vGs.x, vGs.z)), o = max(vGs.x, vGs.z) * 0.25; vec2 q = vGs.x > vGs.z ? vGp.xz : vGp.zx; q.x = mix(q.x, abs(q.x) - o, two);
    float R = min(min(vGs.x, vGs.z) * 0.5, mix(9.0, o, two)) * ${f(GEAR.fan)}, r = length(q), in_ = kIn(R - r), a = atan(q.y, q.x);
    float blade = smoothstep(-0.15, 0.15, sin(a * 5.0 + r * 3.0)), wire = mix(0.3, smoothstep(0.32, 0.18, abs(fract(r / 0.055) - 0.5)), clamp(1.6 - px / 0.018, 0.0, 1.0));
    vec3 fan = mix(vec3(0.012), vec3(0.09), blade * kIn(r - 0.09)); fan = mix(fan, c * 0.8, 0.4 * wire); fan = mix(fan, c * 0.7, kIn(0.075 - r));
    return mix(mix(c, c * 0.72, kIn(0.05 - abs(r - R - 0.02))), fan, in_);
  }
  float feet = kIn(v - ${f(GEAR.feet)}), box = kIn(hw - ${f(GEAR.margin)} - abs(u)) * kIn(v - ${f(GEAR.feet + GEAR.margin)}) * kIn(vGs.y - ${f(GEAR.margin)} - v);
  if (vGn.x > 0.5) c *= mix(1.0, 0.6, box * (1.0 - kIn(hw - ${f(GEAR.margin + 0.018)} - abs(u)) * kIn(v - ${f(GEAR.feet + GEAR.margin + 0.018)}) * kIn(vGs.y - ${f(GEAR.margin + 0.018)} - v)));      // (the panel that opens)
  else { float s = fract(v / ${f(GEAR.slat)}), k = mix(0.62, mix(0.26, 1.0, smoothstep(0.12, 0.75, s)), clamp(1.7 - px / ${f(GEAR.slat * 0.3)}, 0.0, 1.0)); c *= mix(1.0, k, box); }
  return mix(vec3(0.03), c, feet);
}
`;
export function gearMaterial(o = { roughness: 0.7 }) {
  const m = new THREE.MeshStandardMaterial(o);
  m.customProgramCacheKey = () => 'gear'; m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vGp; varying vec3 vGs; varying vec3 vGn;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
vGs = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vGp = position * vGs; vGn = normal;`);
    sh.fragmentShader = GEAR_GLSL + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = kGear(diffuseColor.rgb);');
  };
  return m;
}
