// The sign of the Saguaro Motel on Dry Fork's Main Street: painted sheet metal by day, neon and chasing bulbs after dark, with
// one tube that is about to go. bulbs, chase and flicker are pure (tests/motel.accuracy.test.js); desertview.js puts it up.
import * as THREE from '../vendor/three.module.min.js';

export const MOTEL = { x: -118.9, z: 52.9, foot: 0.16, w: 4.8, h: 6.4, low: 3.5, bulb: 0.075, step: 0.42 };       // m: the pole, the board, how high its lower edge is; a bulb, and how far from one to the next
// the arrow that runs down the street side and points at the ground by the pole, on the board: 0..1 across from the street, 0..1 up
export const ARROW = [[0.98, 0.985], [0.5, 0.985], [0.06, 0.93], [0.03, 0.8], [0.03, 0.2], [0.1, 0.1], [0.36, 0.075]];
/** Where the bulbs are, in meters on the board: [{ x, y }], from the tail of the arrow to its point */
export function bulbs(M = MOTEL) {
  const p = ARROW.map(([x, y]) => [x * M.w, y * M.h]), out = []; let left = 0;
  for (let i = 1; i < p.length; i++) { const [ax, ay] = p[i - 1], [bx, by] = p[i], l = Math.hypot(bx - ax, by - ay); let d = left; for (; d <= l; d += M.step) out.push({ x: ax + ((bx - ax) * d) / l, y: ay + ((by - ay) * d) / l }); left = d - l; }
  return out;
}
/** How bright bulb i is at t seconds, 0.12 to 1: every third one, running down the arrow */
export const chase = (i, t) => { const u = ((i - t * 7) % 3 + 3) % 3; return u < 1 ? 1 : u < 2 ? 0.32 : 0.12; };
/** The tube that is about to go: 1, but for a stutter every eleven seconds or so */
export function flicker(t) { const u = t % 11.3; if (u > 1.1) return 1; const s = Math.sin(Math.floor(u * 19) * 78.233) * 43758.5453; return s - Math.floor(s) < 0.45 ? 0.15 : 1; }

const W = 768, H = 1024;
// the board: its paint, or the tubes on it. turned: as it is on its back, with the arrow on the right and the letters as they are
function draw(neon, turned) {
  const c = document.createElement('canvas'), K = 2 / 3; c.width = W * K; c.height = H * K; const g = c.getContext('2d'), at = (x, y) => [(turned ? 1 - x : x) * W, (1 - y) * H]; g.scale(K, K); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = g.lineCap = 'round';
  const panel = (x0, y0, x1, y1, r, fill) => { const [a, b] = at(x0, y1), [d, e] = at(x1, y0); g.beginPath(); g.roundRect(Math.min(a, d), b, Math.abs(d - a), e - b, r); if (!neon) { g.fillStyle = fill; g.fill(); g.lineWidth = 9; g.strokeStyle = '#efe4cc'; g.stroke(); } };
  const tube = (text, x, y, font, color, paint, wide) => { const [a, b] = at(x, y); g.font = font; if (!neon) { g.fillStyle = paint; g.fillText(text, a, b, wide); return; } for (const [w, al] of [[26, 0.1], [15, 0.22], [7, 0.95]]) { g.globalAlpha = al; g.lineWidth = w; g.strokeStyle = color; g.strokeText(text, a, b, wide); } g.globalAlpha = 0.9; g.lineWidth = 2.5; g.strokeStyle = '#ffffff'; g.strokeText(text, a, b, wide); g.globalAlpha = 1; };
  // the arrow's band
  if (!neon) { g.strokeStyle = '#c8452d'; g.lineWidth = 58; g.beginPath(); ARROW.forEach(([x, y], i) => { const [a, b] = at(Math.min(0.955, Math.max(0.045, x)), Math.min(0.965, y)); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); g.stroke(); const [a, b] = at(0.36, 0.075); g.fillStyle = '#c8452d'; g.beginPath(); const s = turned ? -1 : 1; g.moveTo(a - 10 * s, b - 62); g.lineTo(a + 92 * s, b); g.lineTo(a - 10 * s, b + 62); g.fill(); }
  panel(0.12, 0.66, 0.97, 0.92, 40, '#1f6f74'); panel(0.12, 0.38, 0.97, 0.635, 20, '#e9a93a'); panel(0.2, 0.26, 0.97, 0.355, 14, '#efe4cc'); panel(0.5, 0.15, 0.97, 0.235, 14, '#2a2d33');
  tube('Saguaro', 0.545, 0.79, 'italic 700 158px Georgia, "Times New Roman", serif', '#ff5fa2', '#fff3dc', 600);
  tube('MOTEL', 0.545, 0.505, '700 178px "Archivo Black", Impact, sans-serif', '#ffd166', '#7c2616', 600);
  if (!neon) { g.font = '700 46px "Archivo Black", Impact, sans-serif'; g.fillStyle = '#7c2616'; const [a, b] = at(0.585, 0.307); g.fillText('POOL · ICE · QUIET', a, b, 540); }
  tube('VACANCY', 0.735, 0.192, '700 56px "Archivo Black", Impact, sans-serif', '#ff3b30', '#5d2a28', 320);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** Puts it up. ground: the height there. Returns { tick(t, k) }, k 0 by day .. 1 after dark */
export function drawMotel(into, ground, M = MOTEL) {
  const root = new THREE.Group(); root.name = 'motel'; root.position.set(M.x, ground, M.z); const steel = new THREE.MeshStandardMaterial({ color: 0x5d6468, roughness: 0.6, metalness: 0.4 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(M.foot * 0.8, M.foot, M.low + M.h - 0.3, 12).translate(0, (M.low + M.h - 0.3) / 2, 0), steel); post.castShadow = true;
  // the board hangs out over the sidewalk from the pole: half a meter behind it, the rest to the street (x-)
  const x0 = 0.75 - M.w, face = new THREE.PlaneGeometry(M.w, M.h).translate(x0 + M.w / 2, M.low + M.h / 2, 0);
  const lit = [], keep = [];
  // the back faces up the street: its letters the right way for whoever reads it there
  for (const s of [1, -1]) { const g = face.clone(); if (s < 0) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) n.setZ(i, -1); const I = g.index.array; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; const q = g.attributes.uv; for (let i = 0; i < q.count; i++) q.setX(i, 1 - q.getX(i)); } const paint = draw(false, s < 0), glow = draw(true, s < 0), b = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: paint, alphaTest: 0.5, roughness: 0.55 })), t = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); keep.push(paint, glow); if (keep.length < 3) b.material.addEventListener('dispose', () => keep.forEach((o) => o.dispose())); b.position.z = 0.17 * s; t.position.z = 0.19 * s; b.castShadow = s > 0; t.renderOrder = 8; lit.push(t); root.add(b, t); }
  const list = bulbs(M), bulb = new THREE.InstancedMesh(new THREE.SphereGeometry(M.bulb, 7, 5), new THREE.MeshBasicMaterial({ color: 0xffffff }), list.length * 2), m = new THREE.Matrix4(), c = new THREE.Color(); bulb.name = 'bulbs';
  // (from the south the street is on the left, x-; from the north on the right: the arrow is on the street side either way)
  list.forEach((p, i) => { for (const s of [0, 1]) { bulb.setMatrixAt(i * 2 + s, m.makeTranslation(x0 + p.x, M.low + p.y, s ? -0.21 : 0.21)); bulb.setColorAt(i * 2 + s, c.setRGB(0.5, 0.47, 0.4)); } }); bulb.computeBoundingSphere(); root.add(post, bulb); into.add(root);
  let was = -1;
  return { root, tick(t, k) {
    const on = k > 0.02; for (const o of lit) { o.visible = on; if (on) o.material.color.setScalar(1.5 * k * flicker(t)); } const n = on ? Math.floor(t * 14) : -2; if (n === was) return; was = n;
    list.forEach((p, i) => { const b = on ? 0.5 * (1 - k) + k * (0.09 + 1.8 * chase(i, n / 14) ** 2) : 0.5; c.setRGB(b, b * 0.9, b * 0.68); bulb.setColorAt(i * 2, c); bulb.setColorAt(i * 2 + 1, c); }); bulb.instanceColor.needsUpdate = true;
  } };
}
