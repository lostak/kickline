// Light that goes into something and comes out somewhere else (subsurface scattering). Two kinds, both for the price of a few sums:
// - things lit from behind: a crown of leaves, a blade of grass. The way through is what the light has to get past (nothing at the
//   rim of a crown, metres in its middle), and it comes out mostly onwards: brightest when you look toward the sun. What the crown's
//   own shadow falls on is still lit that way, so the sun map is asked at the spot where the light went in, not where it comes out;
// - skin: light spreads under it, so the edge between light and shade on a face is soft, and red, because red gets furthest.
// Both are put into three's own lights (tests/sss.accuracy.test.js).
import * as THREE from '../vendor/three.module.min.js';

export const SSS = {
  AROUND: 0.22, ONWARD: 3,   // of what comes out, so much goes every way; the rest toward the sun, sharper with this power
  WRAP: 0.32, RED: [1, 0.36, 0.2],      // skin: how far round the light creeps, and how much of that for each color
  RANGE: 259,                // m the sun's shadow camera sees along the light (render.js: far - near)
};
/** The share of the light that comes out of something `way` metres thick that swallows `dense` of it a metre; toSun: the cosine between the way you look and the sun */
export const outOf = (way, dense, toSun) => Math.exp(-dense * way) * (SSS.AROUND + (1 - SSS.AROUND) * Math.max(0, toSun) ** SSS.ONWARD);
/** The way through a round crown of radius r for a point on it whose outside faces the sun with cosine n: none on the lit side, 2 r right behind */
export const through = (r, n) => 2 * r * Math.max(0, -n);
/** Skin lit with cosine n: [red, green, blue] */
export const skinLight = (n) => SSS.RED.map((k) => { const w = SSS.WRAP * k, v = Math.max(0, (n + w) / (1 + w)); return v * v * w + v * (1 - w); });

const DIRECT = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
/** three's light loop with something more for the sun (the first light that comes from one side) */
export function afterSun(more, chunk = THREE.ShaderChunk.lights_fragment_begin) {
  const i = chunk.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'), j = chunk.indexOf(DIRECT, i); if (i < 0 || j < 0) throw new Error('three\'s lights have changed');
  return (more.includes('directLight.color') ? '#define K_BACK - 1.1\n' : '') + chunk.slice(0, j + DIRECT.length) + `\n#if ( UNROLLED_LOOP_INDEX == 0 )\n{ ${more} }\n#endif\n` + chunk.slice(j + DIRECT.length);
}
/**
 * thin: how much of the light behind comes through at all; tint: what color it takes on the way; dense: how much a metre of it swallows;
 * radius: of the crown, for the way through it (0: a blade or a single leaf, no way at all). GLSL each.
 */
export const lightThrough = ({ thin, tint, dense = '0.0', radius = '0.0' }) => `
  float kN0 = dot(geometryNormal, directLight.direction), kWay = 2.0 * ${radius} * max(0.0, -kN0), kOn = max(dot(-directLight.direction, geometryViewDir), 0.0);
  float kOut = ${thin} * (1.0 - max(kN0, 0.0)) * exp(-${dense} * kWay) * (${SSS.AROUND.toFixed(2)} + ${(1 - SSS.AROUND).toFixed(2)} * kOn * kOn * kOn);
  if (kOut > 0.015) {
    vec3 kSun = directionalLight.color;
    #if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
      if (receiveShadow) kSun *= getShadow(directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] - vec4(0.0, 0.0, (kWay + 0.6 * ${radius}) / ${SSS.RANGE.toFixed(1)}, 0.0));
    #endif
    reflectedLight.directDiffuse += kSun * kOut * BRDF_Lambert(material.diffuseColor * ${tint});
  }`;
/** The sun on skin; on: how much of it is skin here, 0 to 1 (GLSL) */
export const skin = (on) => `
  float kSkin = ${on};
  if (kSkin > 0.0) {
    float kN0 = dot(geometryNormal, directLight.direction); vec3 kW = ${SSS.WRAP.toFixed(2)} * vec3(${SSS.RED.map((v) => v.toFixed(2)).join(', ')}), kV = max((kN0 + kW) / (1.0 + kW), 0.0);
    reflectedLight.directDiffuse += kSkin * (kV * kV * kW + kV * (1.0 - kW) - max(kN0, 0.0)) * directLight.color * BRDF_Lambert(material.diffuseColor);
  }`;
