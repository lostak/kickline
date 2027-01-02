// The skin of a treetop seen from a few steps away: leaves, laid over one another. A treetop is a plain round shape until
// you stand under it (leaves.js), and soft noise alone made it look like a camouflage net. This is one square of leaves that
// repeats: red how light each leaf is (dark down between them), green which way it is turned, blue the same for needles.
// Plain numbers, painted once (tests/leafskin.accuracy.test.js); render.js foliageMaterial lays it over the crown.
import * as THREE from '../vendor/three.module.min.js';
import { SKIN, skinPixels } from './paints.js';
import { painted } from './brush.js';
export { SKIN, skinPixels };

let tex = null;
export function skinTexture() {
  if (tex) return tex; tex = new THREE.DataTexture(painted('skin') || skinPixels(), SKIN.px, SKIN.px, THREE.RGBAFormat); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true; return tex;
}
// p: on the crown (crown space, -1 to 1), l: the same point with the tree's own place in it (vLeaf, 4.6 to the crown's half-width of about 2.6 m); wob: noise, so
// that where it goes from one side's picture to the next there is no straight seam
// (a little sharper than it comes, and with more between light and dark: a few steps off the leaves had run together into felt)
export const SHARP = 0.6, CONTRAST = 1.7;
export const SKIN_GLSL = `uniform sampler2D uSkin; uniform float uNeedles;
vec2 kSkinAt(vec3 p, vec3 l, float wob) {
  vec3 a = abs(p) + vec3(wob - 0.5, 0.0, 0.0), X = dFdx(l), Y = dFdy(l); vec2 q = a.y > max(a.x, a.z) ? l.xz : a.x > a.z ? l.zy : l.xy;
  // (how small a copy: worked out here, for the picture's own steps jump where one side goes over into the next)
  vec3 t = textureLod(uSkin, q * ${(2.6 / 4.6 / SKIN.m).toFixed(4)}, 0.5 * log2(max(max(dot(X, X), dot(Y, Y)), 1e-9)) + ${Math.log2((2.6 / 4.6 / SKIN.m) * SKIN.px * SHARP).toFixed(3)}).rgb;
  return vec2(clamp(0.5 + (mix(t.r, t.b, uNeedles) - 0.5) * ${CONTRAST.toFixed(2)}, 0.0, 1.0), t.g);
}
`;
