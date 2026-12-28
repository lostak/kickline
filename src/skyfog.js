// The air in front of something far off takes the color of the sky behind it, not of the ground's own haze: over a lit city the
// haze at street level is brighter than the sky, so a tower a kilometer away stood there at night as a pale block, brighter than
// the sky round it. Here it fades into what the sky dome (render.js) has at that height, and lit windows come through it.
import { AIR as LIT_AIR } from './airlight.js';
import * as THREE from '../vendor/three.module.min.js';
import { SCATTER } from './scatter.js';

/** The sky dome's own colors, the very same objects once render.js has made it (shareSky) */
export const AIR = { hor: { value: new THREE.Color(0) }, mid: { value: new THREE.Color(0) }, top: { value: new THREE.Color(0) }, haze: { value: new THREE.Color(0) }, glow: { value: new THREE.Color(0) },
  air: { value: Array.from({ length: 9 }, () => new THREE.Vector3()) }, airK: { value: 0 }, sunDir: { value: new THREE.Vector3(0, 1, 0) } };
export function shareSky(uniforms) { for (const k in AIR) if (uniforms[k]) AIR[k].value = uniforms[k].value; }

/** The sky at elevation h (0 the horizon, 1 straight up), nu the cosine to the sun, without its clouds: what the dome's shader does, and the test does too */
export const SKY_AT = `${SCATTER}
vec3 kSkyAt(float h, float nu) { vec3 c = mix(uSkyHor, uSkyMid, smoothstep(0.0, 0.18, h)); c = mix(c, uSkyTop, smoothstep(0.18, 0.7, h)); if (uSkyAirK > 0.0) c = mix(c, kScatter(uSkyAir, h, nu), uSkyAirK); return mix(uSkyHaze, c + uSkyGlow * exp(-h * 7.0), smoothstep(0.0, 0.11, h)); }`;
/** How much of the haze a lit window goes through */
export const THROUGH = 0.8;

/** Gives a shader the sky: kSkyAt */
export function skyUniforms(sh) {
  if (sh.fragmentShader.includes('uSkyHor')) return;
  for (const k in AIR) sh.uniforms['uSky' + k[0].toUpperCase() + k.slice(1)] = AIR[k];
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uSkyHor, uSkyMid, uSkyTop, uSkyHaze, uSkyGlow;
uniform vec3 uSkyAir[9]; uniform float uSkyAirK; uniform vec3 uSkySunDir;\n${SKY_AT}`);
}
// Drawn straight to the screen (Low, and wherever the pass after the picture is off) three.js maps the tones of what is lit, but mixes the haze in as it
// is, and the sky was left as it is too: so the sky stood over the city in a harder, bluer color than on High, where the pass maps the tones of both, and
// hills (which map the air in front of them) never quite met it. FILM does to a color what the pass does to the picture. (fogColor comes ready for the
// screen, so it goes back first; the garage, whose haze ends within SMALL meters, has a plain background and keeps its own.)
export const SMALL = 40;
export const FILM = (c) => `
  #ifdef TONE_MAPPING
    ${c} = toneMapping(${c});
  #endif`;
// The haze's own color is worked out once a frame and handed to every shader: done in each of them it made the first picture half a second later on a slow phone.
export const HAZE = { r: 0, g: 0, b: 0 };      // (a plain object: three copies its own kinds for every material, this one they all share)
const ACES = [[0.59719, 0.35458, 0.04823], [0.07600, 0.90834, 0.01566], [0.02840, 0.13383, 0.83777]], OUT = [[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]];
/** What three.js' ACES film makes of a color (r, g, b as light) on the screen, 0 to 1 */
export function filmed(c, exposure, out = { r: 0, g: 0, b: 0 }) {
  const k = exposure / 0.6, r = c.r * k, g = c.g * k, b = c.b * k, fit = (v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081), show = (v) => { v = Math.max(0, Math.min(1, v)); return v <= 0.0031308 ? v * 12.92 : 1.055 * v ** 0.41666 - 0.055; };
  const x = fit(ACES[0][0] * r + ACES[0][1] * g + ACES[0][2] * b), y = fit(ACES[1][0] * r + ACES[1][1] * g + ACES[1][2] * b), z = fit(ACES[2][0] * r + ACES[2][1] * g + ACES[2][2] * b);
  out.r = show(OUT[0][0] * x + OUT[0][1] * y + OUT[0][2] * z); out.g = show(OUT[1][0] * x + OUT[1][1] * y + OUT[1][2] * z); out.b = show(OUT[2][0] * x + OUT[2][1] * y + OUT[2][2] * z); return out;
}
export const FILM_FOG = `
  #if defined( TONE_MAPPING ) && defined( USE_FOG )
    if (fogFar > ${SMALL.toFixed(1)}) kHaze = uHaze;
  #endif`;
for (const k in THREE.ShaderLib) { const m = THREE.ShaderLib[k]; if (m.uniforms.fogColor) m.uniforms.uHaze = { value: HAZE }; }
THREE.ShaderChunk.fog_pars_fragment = THREE.ShaderChunk.fog_pars_fragment.replace('uniform vec3 fogColor;', 'uniform vec3 fogColor;\n\tuniform vec3 uHaze;');
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace(/gl_FragColor\.rgb = mix\(\s*gl_FragColor\.rgb, fogColor, fogFactor\s*\);/, () => `vec3 kHaze = fogColor;${FILM_FOG}
	gl_FragColor.rgb = mix(gl_FragColor.rgb, kHaze, fogFactor);`);
// How far off a thing is goes along with its color, in the fourth number of the picture, which nothing else uses for things you can't see through: the light
// in the air (airlight.js) stops there. (Never on the way straight to the screen, where the same number lets the page behind shine through: there the tone is
// mapped at once.) 1: AIR.FAR m or more, and whatever says nothing (the sky). Glass and glows only ever push it up.
THREE.ShaderChunk.dithering_fragment += `
#if defined( OPAQUE ) && defined( USE_FOG ) && !defined( TONE_MAPPING )
	gl_FragColor.a = min(1.0, vFogDepth * ${(1 / LIT_AIR.FAR).toFixed(6)});
#endif`;
/** Puts it into a lit material as it compiles. lit: what in its shader is a light of its own, a vec3 */
export function skyFog(sh, lit = null) {
  skyUniforms(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG
    float fogFactor = smoothstep(fogNear, fogFar, vFogDepth); vec3 kHaze = fogColor; float kUp = -dot(normalize(vViewPosition), viewMatrix[1].xyz);
    if (kUp > 0.0 && fogFactor > 0.0) { kHaze = kSkyAt(kUp, -dot(normalize(vViewPosition), (viewMatrix * vec4(uSkySunDir, 0.0)).xyz));${FILM('kHaze')}
      kHaze = linearToOutputTexel(vec4(kHaze, 1.0)).rgb; } else {${FILM_FOG}
    }
    ${lit ? `fogFactor *= 1.0 - ${THROUGH.toFixed(2)} * smoothstep(0.0, 0.09, max(${lit}.r, ${lit}.g));` : ''}
    gl_FragColor.rgb = mix(gl_FragColor.rgb, kHaze, fogFactor);
  #endif`);
}
