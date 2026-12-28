// The shadows of the clouds, drifting over the town. A cloud is hundreds of meters across and its shadow's edge many meters wide, so no map has to be drawn
// and no texture read (the ground has none to spare): how thick the clouds are over the place is asked at 4 x 4 spots, once a frame, and the surface through those
// (a cubic along both ways: 16 numbers) says it for all in between. Where it passes what the sky's shader takes for a cloud, the edge of the shadow lies.
// It is the noise the sky paints its clouds with (clouds.js), asked where the line from here to the sun goes through them: the sun goes in over you when it goes in over the street.
// What knows where its pixels are (nightlight.js withLamps) has each lit by what is over it; everything else goes by what is over you (the sun's strength itself).
import * as THREE from '../vendor/three.module.min.js';
import { DRIFT } from './clouds.js';
import { DECK, fromOf } from './cloudmarch.js';
import { NOISE_N, noisePixels } from './noise.js';

export const SHADE = { HALF: 450, DEEP: 0.85, FROM: 0.11, TO: 0.145, OCTAVES: 3, HIGH: 0.25, LOW: [0.06, 0.18], SUNNY: 150, SOON: 420 };
// HALF m from the middle to the outermost spots, beyond which it goes on as it is there; DEEP of the sun's light is gone under one; FROM, TO: how much more cloud than the sky's own edge of it for the shadow to begin, and to be all there;
// HIGH: how far up in the deck it is asked; LOW: the sine of the sun's height from where they are seen, to where they are all there; SUNNY s: how long a ride begins in the sun, SOON: by when a cloud has come
const UV = 0.9, LIFT = 0.12, M = UV / DECK.BASE;            // the sky laid out flat (cloudmarch.js); M of it to a meter

let px = null; const cell = (x, y) => px[((y & (NOISE_N - 1)) * NOISE_N + (x & (NOISE_N - 1))) * 2] / 255;
const smooth = (t) => t * t * (3 - 2 * t), step = (a, b, v) => smooth(Math.min(1, Math.max(0, (v - a) / (b - a))));
/** noise.js kN, in plain numbers: 256 on it begins again, as the texture does */
export function noise(x, y) {
  if (!px) px = noisePixels(); const i = Math.floor(x), j = Math.floor(y), f = smooth(x - i), g = smooth(y - j);
  return (cell(i, j) * (1 - f) + cell(i + 1, j) * f) * (1 - g) + (cell(i, j + 1) * (1 - f) + cell(i + 1, j + 1) * f) * g;
}
/** How much cloud there is at a spot of the sky laid out flat: clouds.js fbm, its first few layers (the last ones only fray the edge) */
export function cover(x, y, n = SHADE.OCTAVES) { let a = 0.5, s = 0; for (let i = 0; i < 5; i++) { s += a * (i < n ? noise(x, y) : 0.5); x = x * 2.03 + 17; y = y * 2.03 + 17; a *= 0.5; } return s; }
/** Where in it the sun is seen from the middle of the place, at a moment. sun: which way it is (length 1) */
export function sunAt(sun, time, out = [0, 0]) { const k = UV * (1 + SHADE.HIGH * DECK.THICK / DECK.BASE) / (Math.max(sun.y, 0) + LIFT); out[0] = sun.x * k + time * DRIFT[0]; out[1] = sun.z * k + time * DRIFT[1]; return out; }
/** What share of the sun's light gets through, by the cover there */
export const through = (d, from, k = 1) => 1 - SHADE.DEEP * k * step(from + SHADE.FROM, from + SHADE.TO, d);
/** How much of all this there is: none at night, under a sky all gray or without clouds, or with the sun on the roofs */
export const strength = (sunY, cloud, night = false) => (night || cloud <= 0 ? 0 : step(SHADE.LOW[0], SHADE.LOW[1], sunY) * Math.min(1, Math.max(0, 2 - cloud)));

/** A moment (s) in the clouds' drift for a ride to begin: in the sun, with a cloud on its way */
export function goodStart(sun, cloud) {
  const from = fromOf(cloud), q = [0, 0], shade = (t) => { sunAt(sun, t, q); return step(from + SHADE.FROM, from + SHADE.TO, cover(q[0], q[1])); }; let a = 0, b = -10, best = 0, most = -1;      // the sun shines from a to b
  for (let t = 0; t < 14400; t += 10) {
    const k = shade(t); if (k < 0.05) { if (b < t - 10) a = t; b = t; if (b - a > most) { most = b - a; best = a; } } else if (k > 0.9 && b - a >= SHADE.SUNNY && t - b < 100) return Math.max(a, b - SHADE.SOON);
  }
  return best;
}

// The surface through 4 x 4 spots: at -1, -1/3, 1/3 and 1 along both ways
export const SPOTS = [-1, -1 / 3, 1 / 3, 1];
const CUBIC = [[-1 / 16, 9 / 16, 9 / 16, -1 / 16], [1 / 16, -27 / 16, 27 / 16, -1 / 16], [9 / 16, -9 / 16, -9 / 16, 9 / 16], [-9 / 16, 27 / 16, -27 / 16, 9 / 16]];      // what each spot adds to 1, x, x^2, x^3
/** v[j * 4 + i]: what it is at (SPOTS[i], SPOTS[j]). out: a mat4 as three has it, for dot(X, m * Z), X = (1, x, x^2, x^3) */
export function surface(v, out) { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let j = 0; j < 4; j++) { const k = CUBIC[c][j]; for (let i = 0; i < 4; i++) s += k * CUBIC[r][i] * v[j * 4 + i]; } out[c * 4 + r] = s; } return out; }
export function onSurface(m, x, z) { let s = 0, zc = 1; for (let c = 0; c < 4; c++) { s += zc * (m[c * 4] + x * (m[c * 4 + 1] + x * (m[c * 4 + 2] + x * m[c * 4 + 3]))); zc *= z; } return s; }

// in the shaders of what knows where it is. n: the surface; edge: from, to, DEEP, and what the sun's light, already down to what gets through over you, is set against (0: no shadows now)
export const CLOUD_SHADE = { n: { value: new THREE.Matrix4() }, edge: { value: [0, 1, 0, 0] } };
const F = (v) => v.toFixed(5);
export const SHADE_HEAD = `#define K_CLOUDS\nuniform mat4 uCloudN;\nuniform vec4 uCloudE;
float kClouded( const in vec3 v ) {      // v: from the eye to here, turned as the eye is
	vec2 q = clamp( ( cameraPosition.xz + vec2( dot( v, viewMatrix[ 0 ].xyz ), dot( v, viewMatrix[ 2 ].xyz ) ) ) * ${F(1 / SHADE.HALF)}, - 1.0, 1.0 ), s = q * q;
	return ( 1.0 - uCloudE.z * smoothstep( uCloudE.x, uCloudE.y, dot( vec4( 1.0, q.x, s.x, s.x * q.x ), uCloudN * vec4( 1.0, q.y, s.y, s.y * q.y ) ) ) ) * uCloudE.w;
}\n`;
const SUN = 'getDirectionalLightInfo( directionalLight, directLight );';
/** three's lights: the first of them is the sun */
export function clouded(chunk) {
  if (!chunk.includes(SUN)) throw new Error('three\'s lights have changed');
  return chunk.replace(SUN, `${SUN}\n\t\t#if defined( K_CLOUDS ) && UNROLLED_LOOP_INDEX == 0\n\t\tif ( uCloudE.w > 0.0 ) directLight.color *= kClouded( - vViewPosition );\n\t\t#endif`);
}
THREE.ShaderChunk.lights_fragment_begin = clouded(THREE.ShaderChunk.lights_fragment_begin);
export function shadeUniforms(sh) { sh.uniforms.uCloudN = CLOUD_SHADE.n; sh.uniforms.uCloudE = CLOUD_SHADE.edge; }

export class CloudShade {
  constructor(u = CLOUD_SHADE) { this.u = u; this.at = new Float64Array(16); this.s = [0, 0]; }
  /** The same for what stands at (x, z): what the shader says there, before it is set against you */
  over(x, z) { const H = SHADE.HALF, c = (v) => Math.min(1, Math.max(-1, v / H)), E = this.u.edge.value; return E[3] > 0 ? 1 - E[2] * step(E[0], E[1], onSurface(this.u.n.value.elements, c(x), c(z))) : 1; }
  /** Once a frame. sun: which way it is; k: strength(); (x, z): where you are. Returns what share of the sun's light reaches you */
  tick(time, sun, cloud, k, x = 0, z = 0) {
    const E = this.u.edge.value; if (!(k > 0)) { E[3] = 0; return 1; }
    const s = sunAt(sun, time, this.s), R = SHADE.HALF * M, from = fromOf(cloud); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) this.at[j * 4 + i] = cover(s[0] + SPOTS[i] * R, s[1] + SPOTS[j] * R);
    surface(this.at, this.u.n.value.elements); E[0] = from + SHADE.FROM; E[1] = from + SHADE.TO; E[2] = SHADE.DEEP * k; E[3] = 1; const here = this.over(x, z); E[3] = 1 / here; return here;
  }
}
