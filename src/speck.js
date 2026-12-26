// One pixel that is no number (0 / 0, or brighter than the picture's format can hold) is a speck nobody would see. But the glow and the
// sun's beams spread what they read over ever smaller pictures, and whatever has no number in it stays without one: on a phone a speck
// becomes a black box over part of the screen (seen in Dirtline). So a lit surface never gives one out (installSpeckGuard), and every
// pass that reads the finished picture looks for them first (SPECK_GLSL: post.js, rays.js).
import * as THREE from '../vendor/three.module.min.js';

// MOST: the brightest a surface can be (the small format ends at 65024); SEEN: brighter counts as this much (the sun's disc is about 12)
export const SPECK = { MOST: 1000, SEEN: 16 };
// no number, or without end, is black; told by its bits, as a phone's compiler may take x != x for never true
export const SPECK_GLSL = `
vec3 sound(vec3 c) { return (floatBitsToUint(c.r + c.g + c.b) & 0x7f800000u) == 0x7f800000u ? vec3(0.0) : min(c, vec3(${SPECK.SEEN.toFixed(1)})); }
`;
// the same in JS, for the tests
const F = new Float32Array(1), U = new Uint32Array(F.buffer);
export const broken = (c) => { F[0] = c[0] + c[1] + c[2]; return (U[0] & 0x7f800000) === 0x7f800000; };

const OUT = 'gl_FragColor = vec4( outgoingLight, diffuseColor.a );';
export function guarded(chunk) {
  if (!chunk.includes(OUT)) throw new Error('three\'s opaque chunk changed: the guard against broken pixels needs a new hook');
  return chunk.replace(OUT, `gl_FragColor = vec4( clamp( outgoingLight, 0.0, ${SPECK.MOST.toFixed(1)} ), diffuseColor.a );`);
}
THREE.ShaderChunk.opaque_fragment = guarded(THREE.ShaderChunk.opaque_fragment);
