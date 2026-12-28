// Draws the house numbers (housenumbers.js): every different one is painted once, on one sheet, and all of them are one draw for a whole town.
import * as THREE from '../vendor/three.module.min.js';
import { styles } from './housenumbers.js';

export const SHEET = { cols: 8, w: 128, h: 64, rows: 64 };      // places across, the pixels of each, and how many rows at the most
/** Which place on the sheet each plate has: { at: a place for each of the list (null: the sheet is full), cells: [{ text, style }] } */
export function places(list) {
  const known = new Map(), cells = [], at = list.map((q) => { const k = q.style + q.text; if (!known.has(k)) { if (cells.length >= SHEET.cols * SHEET.rows) return null; known.set(k, cells.length); cells.push({ text: q.text, style: q.style }); } return known.get(k); }); return { at, cells };
}
function paint(x, { text, style }, X, Y) {
  const S = styles[style], { w, h } = SHEET; x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip();
  if (S.plate) { x.fillStyle = S.plate; x.fillRect(X, Y, w, h); x.strokeStyle = S.rim; x.lineWidth = 3; x.strokeRect(X + 5, Y + 5, w - 10, h - 10); }
  else { const c = new THREE.Color(S.ink); x.fillStyle = `rgba(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)}, 0.004)`; x.fillRect(X, Y, w, h); }
  x.fillStyle = S.ink; x.font = `700 ${S.plate ? 46 : 62}px ${S.plate ? '"Arial Narrow", "Roboto Condensed", Arial, sans-serif' : 'Georgia, "Noto Serif", serif'}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, X + w / 2, Y + h * 0.54, w * (S.plate ? 0.78 : 0.96)); x.restore();
}
/** One mesh of them all, or null. rest(): waits a moment (called every few rows) */
export async function numberMesh(list, rest = async () => {}) {
  if (!list.length) return null; const { at, cells } = places(list), { cols, w, h } = SHEET, rows = 2 ** Math.ceil(Math.log2(Math.max(1, Math.ceil(cells.length / cols)))), c = document.createElement('canvas'); c.width = cols * w; c.height = rows * h;
  const x = c.getContext('2d'); for (let i = 0; i < cells.length; i++) { paint(x, cells[i], (i % cols) * w, Math.floor(i / cols) * h); if (i % 32 === 31) await rest(); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const pos = [], nor = [], uv = [], idx = []; list.forEach((q, i) => {
    if (at[i] === null) return; const o = pos.length / 3, X = at[i] % cols, Y = Math.floor(at[i] / cols), e = 0.02;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(q.x + q.nz * u * q.w / 2, q.y + v * q.h / 2, q.z - q.nx * u * q.w / 2); nor.push(q.nx, 0, q.nz); uv.push((X + 0.5 + u * (0.5 - e)) / cols, 1 - (Y + 0.5 - v * (0.5 - e)) / rows); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: 0.45, transparent: true, depthWrite: false })); m.name = 'houseNumbers'; m.receiveShadow = true; g.computeBoundingSphere(); return m;
}
