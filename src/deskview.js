// The judges' table at an Open (crowd.js says where), drawn: a long table under a cloth with the contest's name on it, and a tall flag at each end.
// One mesh, one picture. Loaded when a contest starts.
import * as THREE from '../vendor/three.module.min.js';
import { DESK } from './crowd.js';

const W = 1024, H = 512, FRONT = 190, COLORS = [['#16264f', '#ffcf3a'], ['#8c1d2f', '#fff3d6'], ['#0e5b4f', '#f4ffe0'], ['#2b2140', '#c8ff2e'], ['#b4441a', '#fff3d6']];
/** The cloth and the flag, in one picture: the front on top, the flag lying on its side under it, a patch of plain cloth at the end */
export function paintDesk(name, tone = 0) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), [back, ink] = COLORS[tone % COLORS.length], font = (px) => `700 ${px}px "Chakra Petch",Arial,sans-serif`;
  const fit = (text, x, y, px, wide) => { g.font = font(px); const w = g.measureText(text).width; if (w > wide) g.font = font(Math.floor((px * wide) / w)); g.fillText(text, x, y); };
  g.fillStyle = back; g.fillRect(0, 0, W, H); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(name.toUpperCase(), W / 2, 84, 104, W - 110); g.fillRect(56, 148, W - 112, 7);
  for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(W / 2 + (i - 2) * 40, 170, 7, 0, 7); g.fill(); }
  // (the flag reads from the bottom up)
  g.save(); g.translate(0, FRONT + 20); g.globalAlpha = 0.16; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(40 + i * 95, 0); g.lineTo(90 + i * 95, 0); g.lineTo(30 + i * 95, 170); g.lineTo(-20 + i * 95, 170); g.fill(); } g.globalAlpha = 1; fit(name.toUpperCase(), 410, 86, 96, 700); g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** desk: deskAt's; foot(x, z): the ground. -> the mesh */
export function deskMesh(desk, name, foot, tone = 0) {
  const pos = [], uv = [], nor = [], idx = [], c = Math.cos(desk.yaw), s = Math.sin(desk.yaw), y0 = foot(desk.x, desk.z), P = ([x, y, z]) => [desk.x + x * c + z * s, y0 + y, desk.z - x * s + z * c];
  const plain = [(W - 30) / W, 30 / H]; const quad = (a, b, d, e, n, t = null) => { const k = pos.length / 3; for (const q of [a, b, d, e]) { pos.push(...P(q)); nor.push(n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c); } uv.push(...(t ? t.flat() : [plain, plain, plain, plain].flat())); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const w = DESK.w / 2, d = DESK.d / 2, h = DESK.h, v0 = 1 - FRONT / H, low = -0.6;      // (the ground may fall away under it)
  quad([-w, 0, d], [w, 0, d], [w, h, d], [-w, h, d], [0, 0, 1], [[0, v0 + 0.005], [1, v0 + 0.005], [1, 1], [0, 1]]); quad([-w, low, d], [w, low, d], [w, 0, d], [-w, 0, d], [0, 0, 1]); quad([w, low, d], [w, low, -d], [w, h, -d], [w, h, d], [1, 0, 0]); quad([-w, low, -d], [-w, low, d], [-w, h, d], [-w, h, -d], [-1, 0, 0]); quad([-w, h, d], [w, h, d], [w, h, -d], [-w, h, -d], [0, 1, 0]); quad([w, low, -d], [-w, low, -d], [-w, h, -d], [w, h, -d], [0, 0, -1]);
  // the flags: a pole, and a cloth that bends away from it a little, both sides of it printed
  const top = 1 - (FRONT + 20) / H, bot = 1 - (FRONT + 190) / H, u1 = 820 / W; for (const e of [-1, 1]) {
    const x = e * (w + 0.55), n = 6, F = (i, j) => [x + e * (0.02 + j * 0.62 * (1 - 0.25 * (i / n) ** 3)), 0.45 + (i / n) * 2.35, 0.05 * Math.sin(i * 0.9) * j];
    for (let i = 0; i < n; i++) { const a = F(i, 0), b = F(i, 1), p = F(i + 1, 1), q = F(i + 1, 0), t = (i2, j) => [(i2 / n) * u1, (e > 0 ? 1 - j : j) * (top - bot) + bot]; const T = [t(i, 0), t(i, 1), t(i + 1, 1), t(i + 1, 0)]; if (e > 0) { quad(a, b, p, q, [0, 0, 1], T); quad(b, a, q, p, [0, 0, -1], [T[1], T[0], T[3], T[2]]); } else { quad(b, a, q, p, [0, 0, 1], [T[1], T[0], T[3], T[2]]); quad(a, b, p, q, [0, 0, -1], T); } }
    for (const [nx, nz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const r = 0.022, a = [x + nx * r - nz * r, low, nz * r + nx * r], b = [x + nx * r + nz * r, low, nz * r - nx * r]; quad(b, a, [a[0], 2.95, a[2]], [b[0], 2.95, b[2]], [nx, 0, nz]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: paintDesk(name, tone), roughness: 0.85, metalness: 0 })); m.name = 'desk'; m.receiveShadow = true; return m;
}
