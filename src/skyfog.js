// The air in front of something far off takes the color of the sky behind it, not of the ground's own haze: over a lit city the
// haze at street level is brighter than the sky, so a tower a kilometer away stood there at night as a pale block, brighter than
// the sky round it. Here it fades into what the sky dome (render.js) has at that height, and lit windows come through it.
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
export const FILM_FOG = `
  #if defined( TONE_MAPPING ) && defined( USE_FOG )
    if (fogFactor > 0.0 && fogFar > ${SMALL.toFixed(1)}) kHaze = linearToOutputTexel(vec4(toneMapping(sRGBTransferEOTF(vec4(fogColor, 1.0)).rgb), 1.0)).rgb;
  #endif`;
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace(/gl_FragColor\.rgb = mix\(\s*gl_FragColor\.rgb, fogColor, fogFactor\s*\);/, () => `vec3 kHaze = fogColor;${FILM_FOG}
	gl_FragColor.rgb = mix(gl_FragColor.rgb, kHaze, fogFactor);`);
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
