// Light in the air itself (volumetric lighting): from each bit of the picture a ray goes out from your eye until it meets the ground or a house, and at
// every step asks whether the sun gets there. So the air glows where the sun shines through between two houses and stays clear in their shade, whichever
// way you look, and after dark there is a soft body of light under every street lamp. (rays.js draws the beams of a sun that is in the picture, out of the
// picture itself; this needs no sun in it.) The ray goes through two pictures the game has already: how high the shade reaches and how high things stand over
// each spot (bounce.js, one texture) and the lamps' light on the ground (nightlight.js). At a quarter of the picture's size, in the same pass as the beams,
// so it is blurred and laid on with them. Pure but for airTexture (tests/airlight.accuracy.test.js).
import * as THREE from '../vendor/three.module.min.js';

export const AIR = {
  STEPS: 12, FAR: 130, FIRST: 1.5,        // steps to a ray; m it goes at most; m the first one is long, each next one longer
  THICK: 0.00022,                          // how much of the light a meter of air turns toward you
  AHEAD: 0.5,                            // most of it goes on the way it went: you see more of it toward the sun
  LAMP: 0.022, UNDER: 7.5,                // the same for lamps, whose light is worth more in the dark; m over the ground: up to the heads
  SOFT: 1.5,                              // m: how soft the edge of a shaft is
};
/** How long each step is: they grow so that STEPS of them make FAR */
export const GROW = (() => { let lo = 1, hi = 3; for (let q = 0; q < 60; q++) { const m = (lo + hi) / 2, all = AIR.FIRST * (m ** AIR.STEPS - 1) / (m - 1); if (all < AIR.FAR) lo = m; else hi = m; } return lo; })();
/** How much light comes your way from air you look at along a ray whose cosine with the way to the sun is c; 1 all round on average */
export const toward = (c, g = AIR.AHEAD) => (1 - g * g) / (1 + g * g - 2 * g * c) ** 1.5;

/** The same walk the shader takes. tops(x, z), solid(x, z): how high the shade and how high things reach; eye, dir: [x, y, z]; j 0..1: where in each step it looks; far: m to the thing in the picture. m of sunny air in the way */
export function sunny(tops, solid, eye, dir, j = 0.5, far = Infinity) {
  let t = 0, s = AIR.FIRST, sum = 0; for (let i = 0; i < AIR.STEPS && t < far; i++) {
    const part = Math.min(s, far - t), a = t + part * j, [x, y, z] = eye.map((v, k) => v + dir[k] * a); if (y < solid(x, z)) break;
    const q = Math.max(0, Math.min(1, (y - tops(x, z)) / AIR.SOFT)); sum += q * q * (3 - 2 * q) * part; t += s; s *= GROW;
  } return sum;
}

const f = (v) => v.toFixed(5);
/** In the pass: kAir(uv) -> how much of the sun's light (x) and of the lamps' (yzw) the air there sends you. uAirK: the sun's strength, the lamps', 1 where there is a picture to go by */
export const AIR_GLSL = `uniform sampler2D uAirTex; uniform sampler2D uAirLamps; uniform vec4 uAirBox; uniform vec4 uAirLampBox; uniform vec3 uAirK; uniform vec3 uAirSun; uniform vec3 uAirEye; uniform vec3 uAirAhead; uniform mat4 uAirView;
// far: how far off the thing in the picture is (skyfog.js), 1: nothing there says
vec4 kAir(vec2 uv, float j, float far) {
  if (uAirK.z <= 0.0) return vec4(0.0);
  vec4 q = uAirView * vec4(uv * 2.0 - 1.0, 1.0, 1.0); vec3 dir = normalize(q.xyz / q.w - uAirEye), lamps = vec3(0.0); far = far > 0.995 ? 1e5 : far * ${f(AIR.FAR)} / max(0.3, dot(dir, uAirAhead)); float t = 0.0, s = ${f(AIR.FIRST)}, sum = 0.0;
  for (int i = 0; i < ${AIR.STEPS}; i++) {
    if (t >= far) break; float part = min(s, far - t); vec3 p = uAirEye + dir * (t + part * j); vec2 a = textureLod(uAirTex, (p.xz + uAirBox.x) * uAirBox.y, 0.0).rg; if (p.y < a.g) break;
    if (uAirK.x > 0.0) sum += smoothstep(0.0, ${f(AIR.SOFT)}, p.y - a.r) * part;
    else { vec4 l = textureLod(uAirLamps, (p.xz + uAirLampBox.x) * uAirLampBox.y, 0.0); lamps += l.rgb * l.rgb * max(l.r, l.g) * smoothstep(${f(AIR.UNDER)}, ${f(AIR.UNDER * 0.75)}, p.y - a.g) * part; }
    t += s; s *= ${f(GROW)};
  }
  float g = ${f(AIR.AHEAD)};
  return vec4(sum * ${f(AIR.THICK)} * uAirK.x * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * dot(dir, uAirSun), 1.5), lamps * ${f(AIR.LAMP)} * uAirK.y);
}`;

const none = new THREE.DataTexture(new Uint16Array(2), 1, 1, THREE.RGFormat, THREE.HalfFloatType); none.needsUpdate = true;
export const NOTHING = none;
/** tops, solid: n x n heights in m (bounce.js); was: the picture there is, filled again if it has the size */
export function airTexture({ tops, solid, n }, was = null) {
  const own = was && was !== none && was.image.width === n, t = own ? was : new THREE.DataTexture(new Uint16Array(n * n * 2), n, n, THREE.RGFormat, THREE.HalfFloatType), px = t.image.data, h = THREE.DataUtils.toHalfFloat;
  for (let k = 0; k < n * n; k++) { px[k * 2] = h(Math.max(-9000, Math.min(9000, tops[k]))); px[k * 2 + 1] = h(Math.max(-9000, Math.min(9000, solid[k]))); }
  t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; if (was && !own && was !== none) was.dispose(); return t;
}
