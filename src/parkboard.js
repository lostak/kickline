// The picture on the board where you walk into a real park (parkside.js says where; its posts and frame are dressview.js's): the park's name, and
// its plan from above, read off the very ground you skate, with a dot where the board stands. One mesh, one picture, the same on both sides.
// Loaded once you are in.
import * as THREE from '../vendor/three.module.min.js';
import { pointInPoly } from './geo.js';

export const BOARD = { w: 2.3, h: 1.12, y: 0.84, z: 0.052, px: 1024, plan: 0.47 };      // m: the picture, its foot over the ground and how far before the middle; px across; the share of it that is the plan
const COLORS = [['#12324a', '#f4f1e4', '#ffb83d'], ['#1f3b2c', '#f3f0df', '#ffd24a'], ['#4a1f26', '#f8efe2', '#ffcf5c'], ['#26264a', '#f0effa', '#7fe0d0'], ['#3b2b1d', '#f6ecd9', '#ff9d4d']];
/** The name in as few lines as fit (three at most), as large as it goes: { lines, px }. measure(text): its width at 100 px */
export function nameLines(name, wide, high, measure) {
  const W = String(name || '').trim().split(/\s+/).filter(Boolean); let best = { lines: [W.join(' ')], px: 0 };
  const split = (k, from = 0) => (k === 1 ? [[W.slice(from).join(' ')]] : Array.from({ length: Math.max(0, W.length - from - k + 1) }, (_, i) => split(k - 1, from + i + 1).map((r) => [W.slice(from, from + i + 1).join(' '), ...r])).flat());
  for (let k = 1; k <= Math.min(3, W.length); k++) for (const lines of split(k)) { const px = Math.min((wide / Math.max(1, ...lines.map(measure))) * 100, high / (k * 1.08)); if (px > best.px + 0.01) best = { lines, px }; }
  return best;
}
/** How the plan lies in a box w x h px: to(x, z) -> [px, px], from(px, px) -> [x, z], k: px a meter. North is up: rot is how far the place is turned from it (place.js frame) */
export function planFit(poly, rot, w, h, pad = 0.06) {
  const c = Math.cos(rot), s = Math.sin(rot), R = poly.map((p) => [p.x * c - p.z * s, p.x * s + p.z * c]), a = R.map((p) => p[0]), b = R.map((p) => p[1]), x0 = Math.min(...a), x1 = Math.max(...a), z0 = Math.min(...b), z1 = Math.max(...b), k = Math.min((w * (1 - 2 * pad)) / (x1 - x0 || 1), (h * (1 - 2 * pad)) / (z1 - z0 || 1)), ox = w / 2 - ((x0 + x1) / 2) * k, oz = h / 2 - ((z0 + z1) / 2) * k;
  return { k, to: (x, z) => [(x * c - z * s) * k + ox, (x * s + z * c) * k + oz], from: (u, v) => { const p = (u - ox) / k, q = (v - oz) / k; return [p * c + q * s, -p * s + q * c]; } };
}
/** breathe(): waited for between two slices of the plan, so that no frame has to wait for all of it */
export async function paintBoard({ name, poly, rot = 0, height, at, tone = 0, px = BOARD.px, breathe = () => new Promise((r) => setTimeout(r)) }) {
  const W = px, H = Math.round((px * BOARD.h) / BOARD.w), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), u = W / 1024, [back, ink, mark] = COLORS[tone % COLORS.length];
  g.fillStyle = back; g.fillRect(0, 0, W, H); const pw = Math.round(W * BOARD.plan), x0 = W - pw, font = (q) => `700 ${q}px "Chakra Petch",Arial,sans-serif`;
  // the plan: every pixel the ground there, lit from the north-west; what lies lower is darker
  const fit = planFit(poly, rot, pw, H), n = 3 * u, cols = Math.ceil(pw / n), rows = Math.ceil(H / n), Y = new Float32Array((cols + 1) * (rows + 1)).fill(NaN), img = document.createElement('canvas'); img.width = cols; img.height = rows; const ig = img.getContext('2d'), D = ig.createImageData(cols, rows), ys = [];
  for (let j = 0; j <= rows; j++) { for (let i = 0; i <= cols; i++) { const [x, z] = fit.from(i * n, j * n); if (pointInPoly(x, z, poly)) { const y = height(x, z); Y[j * (cols + 1) + i] = y; ys.push(y); } } if (j % 10 === 9) await breathe(); }
  ys.sort((a, b) => a - b); const mid = ys[ys.length >> 1] || 0, step = n / fit.k;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const o = j * (cols + 1) + i, y = Y[o], e = Y[o + 1], f = Y[o + cols + 1], q = (j * cols + i) * 4; if (y !== y) continue; const dx = e === e ? (e - y) / step : 0, dz = f === f ? (f - y) / step : 0, l = Math.max(-0.5, Math.min(0.5, (-dx - dz) * -0.34)), t = Math.max(-0.42, Math.min(0.3, (y - mid) * 0.17)), v = Math.max(0.18, Math.min(1, 0.74 + t + l * 0.6));
    D.data[q] = 226 * v; D.data[q + 1] = 228 * v; D.data[q + 2] = 222 * v; D.data[q + 3] = 255;
  }
  ig.putImageData(D, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(img, x0, 0, cols * n, rows * n);
  g.lineJoin = 'round'; g.strokeStyle = ink; g.lineWidth = 3.5 * u; g.beginPath(); poly.forEach((p, i) => { const [a, b] = fit.to(p.x, p.z); if (i) g.lineTo(x0 + a, b); else g.moveTo(x0 + a, b); }); g.closePath(); g.stroke();
  // you are here, and north
  const [hx, hy] = fit.to(at.x, at.z), px1 = Math.max(x0 + 16 * u, Math.min(W - 16 * u, x0 + hx)), py1 = Math.max(16 * u, Math.min(H - 16 * u, hy)); g.fillStyle = mark; g.strokeStyle = back; g.lineWidth = 4 * u; g.beginPath(); g.arc(px1, py1, 11 * u, 0, 7); g.fill(); g.stroke();
  // the name, and a line under it
  const left = 46 * u, wide = x0 - left - 30 * u, measure = (t) => { g.font = font(100); return g.measureText(t).width; }, N = nameLines(name, wide, H * 0.56, measure); N.px = Math.min(N.px, 120 * u); g.fillStyle = ink; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = font(N.px); N.lines.forEach((t, i) => g.fillText(t, left, H * 0.4 + (i - (N.lines.length - 1) / 2) * N.px * 1.08));
  const y = H * 0.4 + (N.lines.length * N.px * 1.08) / 2 + 16 * u; g.fillStyle = mark; g.fillRect(left, y, 92 * u, 9 * u); const say = ['Look before you drop in.', 'Leave it cleaner than you found it.']; g.fillStyle = ink; g.globalAlpha = 0.86; say.forEach((t, i) => { let q = 30 * u; g.font = font(q); const w = g.measureText(t).width; if (w > wide) { q *= wide / w; g.font = font(q); } g.fillText(t, left, H - (84 - i * 40) * u); }); g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** q: the board among the things of dressing.js. foot(x, z): the land. -> the mesh: its two faces */
export async function boardMesh(q, o) {
  const c = Math.cos(q.yaw), s = Math.sin(q.yaw), pos = [], nor = [], uv = [], idx = [], y0 = o.foot(q.x, q.z) + (q.up || 0), A = BOARD.w / 2;
  for (const k of [1, -1]) { const n = pos.length / 3; for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { const x = a * k * A, z = BOARD.z * k; pos.push(q.x + x * c + z * s, y0 + BOARD.y + b * BOARD.h, q.z - x * s + z * c); nor.push(s * k, 0, c * k); uv.push((a + 1) / 2, b); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: await paintBoard({ ...o, at: q }), roughness: 0.55, metalness: 0 })); m.name = 'parkboard'; m.receiveShadow = true; return m;
}
