// A shape made triangle by triangle has every corner as often as triangles meet there, and the graphics card works each of them out anew:
// 690 for a tree in leaf, 340 of them the same as another. Welded, each different corner is there once and the triangles say which they use.
// Nothing in the picture changes: only corners that are the same in all they carry (place, normal, color, …) become one.
import * as THREE from '../vendor/three.module.min.js';

/** g (without an index) with each different corner once; with an index already: g as it is */
export function weld(g) {
  if (g.index) return g;
  const names = Object.keys(g.attributes), n = g.attributes.position.count, idx = new (n > 65535 ? Uint32Array : Uint16Array)(n), at = new Map(), keep = [];
  const words = names.map((k) => { const a = g.attributes[k].array; return a.BYTES_PER_ELEMENT === 4 ? new Uint32Array(a.buffer, a.byteOffset, a.length) : a; }), size = names.map((k) => g.attributes[k].itemSize);
  for (let i = 0; i < n; i++) {
    let key = ''; for (let k = 0; k < words.length; k++) for (let c = 0; c < size[k]; c++) { const w = words[k][i * size[k] + c]; key += (words[k].BYTES_PER_ELEMENT === 4 && w === 0x80000000 ? 0 : w) + ' '; }      // (-0 is 0)
    let j = at.get(key); if (j === undefined) { at.set(key, (j = keep.length)); keep.push(i); } idx[i] = j;
  }
  const out = new THREE.BufferGeometry();
  names.forEach((k, q) => { const a = g.attributes[k], s = size[q], b = new a.array.constructor(keep.length * s); keep.forEach((i, j) => { for (let c = 0; c < s; c++) b[j * s + c] = a.array[i * s + c]; }); out.setAttribute(k, new THREE.BufferAttribute(b, s, a.normalized)); });
  out.setIndex(new THREE.BufferAttribute(idx, 1)); Object.assign(out.userData, g.userData); for (const [k, v] of Object.entries(out.userData)) if (v && v.isBufferGeometry) out.userData[k] = weld(v); return out;
}
