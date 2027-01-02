// Which piece of the rider's clothes a corner belongs to, and the plain clothes you start in: a color and no more. The real cloth, its folds and
// seams, is a big program and a file of its own (cloth.js): the game loads it and builds it on the side once the place stands (render.js weaveLate),
// and where you look closely from the start (the Locker, the lessons) it is there from the start.
import * as THREE from '../vendor/three.module.min.js';

/** Which piece a corner belongs to. 0: none (skin and the plain colors: render.js' map); PLAIN: of a cloth's material, but hard (a helmet) */
export const PIECE = { arm: 1, fore: 3, torso: 5, seat: 6, thigh: 7, shin: 9, beanie: 11, cap: 12, shoe: 13, PLAIN: 15 };
export const PIECES = 16;
/** kit: cloth.js, once it is loaded; on: its program is built, and whoever comes wears it at once */
export const WOVEN = { kit: null, on: false };
export const newBends = () => ({ value: Array.from({ length: PIECES }, () => new THREE.Vector4(0, 0, 0, 0)) });

/** The plain ones: a corner with no piece (0) has three's own map, cloth has none */
export function plainInto(sh) {
  withPieces(sh); sh.fragmentShader = 'varying vec4 vCloth;\n' + sh.fragmentShader.replace('#include <map_fragment>', '\tfloat kPiece = floor( vCloth.x + 0.5 );\n\tif ( kPiece < 0.5 ) {\n#include <map_fragment>\n\t}');
}
export function withPieces(sh) { sh.vertexShader = 'attribute vec4 aCloth;\nvarying vec4 vCloth;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvCloth = aCloth;'); }

/** A shape with its place on the limb on every corner: [piece, x, y, z]. The shape itself is shared, not copied */
const made = new Map();
export function wornBy(geo, piece) {
  let by = made.get(geo); if (!by) made.set(geo, (by = new Map())); let g = by.get(piece); if (g) return g;
  const P = geo.attributes.position, a = new Float32Array(P.count * 4); for (let i = 0; i < P.count; i++) { a[i * 4] = piece; a[i * 4 + 1] = P.getX(i); a[i * 4 + 2] = P.getY(i); a[i * 4 + 3] = P.getZ(i); }
  g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); g.setAttribute('aCloth', new THREE.BufferAttribute(a, 4)); by.set(piece, g); return g;
}
