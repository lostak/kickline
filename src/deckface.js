// What is on the underside of a board: Kickline's own graphics, the same on the wall of the Locker and under the board you ride, and on yours what your slides have done to it
// (deckwear.js). One canvas for each kind of deck, shared by all who ride it; one of its own for the board of this device's rider.
import * as THREE from '../vendor/three.module.min.js';
import { ownDeck, stickers, stickOn } from './owndeck.js';
import { STOPS } from './tour.js';
import { deckWear, lines } from './deckwear.js';

export const FACE = { w: 128, h: 512 };
const shade = (hex, k) => { const c = new THREE.Color(hex), q = {}; c.getHSL(q); c.setHSL(q.h, q.s, Math.max(0, Math.min(1, q.l * (1 + k)))); return '#' + c.getHexString(); };
const luma = (hex) => { const c = new THREE.Color(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; };
function star(g, x, y, r, col) { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); }
const PAINT = {
  checker(g, w, h) { g.fillStyle = '#1b1b20'; for (let y = 0; y < h; y += 32) for (let x = ((y / 32) % 2) * 32; x < w; x += 64) g.fillRect(x, y, 32, 32); },
  stripes(g, w, h) { g.fillStyle = 'rgba(20,20,26,0.75)'; for (let i = -h; i < h; i += 56) { g.save(); g.translate(w / 2, h / 2 + i); g.rotate(-0.5); g.fillRect(-w, -9, w * 2, 18); g.restore(); } },
  flame(g, w, h) { for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#ffd84d' : '#ff3d1a'; g.beginPath(); const x = (i * 17) % w; g.moveTo(x - 30, h); g.quadraticCurveTo(x + 10, h * 0.55, x - 6 + (i % 3) * 14, h * (0.28 + (i % 4) * 0.07)); g.quadraticCurveTo(x + 30, h * 0.7, x + 34, h); g.fill(); } },
  globe(g, w, h, c) { g.strokeStyle = luma(c) > 0.6 ? 'rgba(40,44,60,0.75)' : 'rgba(255,255,255,0.7)'; g.lineWidth = 3; g.beginPath(); g.arc(w / 2, h / 2, 50, 0, 7); g.stroke(); for (const k of [0.4, 0.75]) { g.beginPath(); g.ellipse(w / 2, h / 2, 50 * k, 50, 0, 0, 7); g.stroke(); } for (const y of [-25, 0, 25]) { const x = Math.sqrt(2500 - y * y); g.beginPath(); g.moveTo(w / 2 - x, h / 2 + y); g.lineTo(w / 2 + x, h / 2 + y); g.stroke(); } },
  stars(g, w, h, c) { const dark = luma(c) > 0.45; let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); g.fillStyle = dark ? '#5a3d00' : '#fff6c2'; for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, z = r() * 2.4 + 0.6; g.fillRect(x, y, z, z); } star(g, w / 2, h * 0.3, 22, dark ? '#ffffff' : '#ffe14d'); },
  // the city in the evening, with the sun going down behind it
  skyline(g, w, h) {
    const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#1c1f52'); q.addColorStop(0.42, '#a8407a'); q.addColorStop(0.72, '#ffb054'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = '#fff1c4'; g.beginPath(); g.arc(w * 0.62, h * 0.5, 30, 0, 7); g.fill();
    let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (const [base, tall, col, lit] of [[0.62, 0.2, '#6d3468', 0], [0.7, 0.24, '#2a1f4a', 0.45]]) for (let x = -6; x < w; ) { const b = 16 + r() * 18, top = h * (base - tall * r()); g.fillStyle = col; g.fillRect(x, top, b, h - top); if (r() < 0.35) g.fillRect(x + b / 2 - 1.5, top - 20, 3, 20); g.fillStyle = '#ffd98a'; if (lit) for (let y = top + 7; y < h * 0.96; y += 11) for (let i = x + 4; i < x + b - 5; i += 7) if (r() < lit) g.fillRect(i, y, 4, 5); x += b + (r() < 0.3 ? 3 : 0); }
  },
  holo(g, w, h) { const q = g.createLinearGradient(0, 0, w, h); for (let i = 0; i <= 6; i++) q.addColorStop(i / 6, `hsla(${i * 60},90%,70%,0.55)`); g.fillStyle = q; g.fillRect(0, 0, w, h); },
  six(g, w, h) { ['#e0301e', '#ff7a2e', '#ffd23f', '#35b257', '#2f7dff', '#8b4fd6'].forEach((q, i) => { g.fillStyle = q; g.fillRect(0, Math.round(i * h / 6), w, Math.ceil(h / 6)); }); },
  film(g, w, h, color) { g.scale(w / 32, h / 128); g.fillStyle = '#17181f'; g.fillRect(0, 0, 32, 128); g.fillStyle = '#e9ecff'; for (let j = 3; j < 128; j += 8) { g.fillRect(2, j, 3, 4); g.fillRect(27, j, 3, 4); } for (let j = 0; j < 4; j++) { g.fillStyle = color; g.fillRect(8, 2 + j * 32, 16, 28); g.fillStyle = 'rgba(20,22,40,.8)'; g.fillRect(8, 20 + j * 32, 16, 10); g.beginPath(); g.arc(12 + j * 2.6, 18 + j * 32 - (j % 3) * 3, 2.4, 0, 7); g.fill(); } },
  // every city's sticker, one over the other
  stickers(g, w, h) { let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); STOPS.forEach((q, i) => { const n = STOPS.length, row = Math.floor((i * 16) / n), k = 0.44; g.save(); g.translate(((i * 0.38) % 1) * w, ((row + 0.5) / 16) * h + (r() - 0.5) * 12); g.rotate((r() - 0.5) * 0.9); g.scale(k, k); g.translate(-50, -48); stickOn(g, q.id); g.restore(); }); },
  wave(g, w, h) { g.scale(w / 32, h / 128); [['#f4ead6', 34], ['#c9a97c', 44], ['#8a6a48', 66], ['#5a4632', 92]].forEach(([q, y], i) => { g.fillStyle = q; g.beginPath(); g.moveTo(0, 128); for (let u = 0; u <= 32; u += 2) g.lineTo(u, y + 6 * Math.sin(u / 5.1 + i * 0.5)); g.lineTo(32, 128); g.fill(); }); },
};
export const PATTERNS = Object.keys(PAINT);
// a deck without a picture of its own is drawn in its own color, one of these ways. ink: what stands out on it; deep, pale: the color itself, darker and lighter
const word = (g, text, x, y, px, turn = -Math.PI / 2) => { g.save(); g.translate(x, y); g.rotate(turn); g.font = `800 ${px}px "Chakra Petch", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 0, px * 0.05); g.restore(); };
const slash = (g, x, y, w, t) => { g.save(); g.translate(x, y); g.rotate(-0.35); g.fillRect(-w / 2, -t / 2, w, t); g.restore(); };
const PLAIN = [
  // the name from truck to truck, over one wide slash
  (g, w, h, ink, deep, pale) => { g.fillStyle = deep; slash(g, w / 2, h * 0.5, w * 1.6, h * 0.2); g.fillStyle = pale; slash(g, w / 2, h * 0.628, w * 1.6, 5); g.fillStyle = ink; word(g, 'KICKLINE', w / 2, h / 2, 58); },
  // slashes that get thinner toward the nose
  (g, w, h, ink, deep, pale) => { for (let i = 0; i < 9; i++) { g.fillStyle = i % 3 === 2 ? pale : deep; slash(g, w / 2, h * (0.78 - i * 0.068), w * 1.6, 26 - i * 2.6); } g.fillStyle = ink; slash(g, w / 2, h * 0.5, 84, 15); g.globalAlpha = 0.55; slash(g, w / 2 + 6, h * 0.5 + 20, 52, 7); g.globalAlpha = 1; word(g, 'KICKLINE', w * 0.5, h * 0.3, 20, -0.35); },
  // a sun between the trucks, and its rings
  (g, w, h, ink, deep, pale) => { g.lineWidth = 9; for (let i = 7; i > 0; i--) { g.strokeStyle = i % 2 ? deep : pale; g.beginPath(); g.arc(w / 2, h * 0.42, 24 + i * 20, 0, 7); g.stroke(); } g.fillStyle = ink; g.beginPath(); g.arc(w / 2, h * 0.42, 27, 0, 7); g.fill(); g.fillStyle = deep; slash(g, w / 2, h * 0.42, 40, 7); g.fillStyle = ink; word(g, 'KICKLINE', w / 2, h * 0.63, 23, 0); },
];
/** Which way a plain deck is drawn: always the same one for a color */
export const plainOf = (color) => (Math.imul(parseInt(String(color).slice(1), 16) || 0, 3531) >>> 20) % PLAIN.length;
/** The picture of a deck ({ color, pattern, holo }, progress.js), w by h, the nose at the top */
export function faceOn(g, w, h, gr) {
  const c = gr.color, q = g.createLinearGradient(0, 0, 0, h), p = gr.pattern || (gr.holo ? 'holo' : ''), ink = luma(c) > 0.45 ? '#15161c' : '#ffffff'; q.addColorStop(0, c); q.addColorStop(1, shade(c, -0.35)); g.fillStyle = q; g.fillRect(0, 0, w, h);
  g.save(); if (PAINT[p]) PAINT[p](g, w, h, c); else PLAIN[plainOf(c)](g, w, h, ink, shade(c, luma(c) > 0.02 ? -0.3 : 0.6), shade(c, 0.35)); g.restore(); if (!PAINT[p] || p === 'stickers') return;
  g.fillStyle = 'rgba(255,255,255,0.9)'; slash(g, w / 2, h * 0.66, 96, 14); g.fillStyle = 'rgba(15,15,20,0.85)'; slash(g, w / 2 + 6, h * 0.66 + 17, 60, 7);
}
/** Lines (deckwear.js) on a picture w by h */
export function wearOn(g, w, h, list) {
  g.save(); g.lineCap = 'round';
  for (const q of list) {
    g.strokeStyle = q.dark ? 'rgba(28,22,18,0.5)' : q.deep < 0.3 ? `rgba(240,236,226,${0.3 + q.deep})` : q.deep < 0.65 ? 'rgba(222,190,144,0.85)' : 'rgba(205,166,114,0.92)'; g.lineWidth = Math.max(0.8, q.w * w);
    g.beginPath(); g.moveTo(q.x0 * w, q.y0 * h); g.lineTo(q.x1 * w, q.y1 * h); g.stroke();
  }
  g.restore();
}

const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const textureOf = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const faces = new Map(); let mine = null, lettered = false;
// the words on it are in a font that may still be on its way
function onLetters(fn) { const F = document.fonts; if (lettered || !F || !F.load) return; F.load('800 26px "Chakra Petch"').then(() => { lettered = true; fn(); }).catch(() => {}); }
function shared(deck) {
  const key = `${deck.pattern || ''}${deck.holo ? 'holo' : ''}${deck.color}`; let f = faces.get(key); if (f) return f;
  const c = canvasOf(FACE.w, FACE.h), go = () => faceOn(c.getContext('2d'), FACE.w, FACE.h, deck); go(); f = { c, t: textureOf(c) }; faces.set(key, f); const again = () => { go(); f.t.needsUpdate = true; if (mine && mine.of === f) mine.draw(); }; onLetters(again); if (deck.pattern === 'stickers') stickers().then(again).catch(() => {}); return f;
}
function ofMine(deck) {
  const own = deck.pattern === 'own', from = own ? null : shared(deck); if (mine && mine.id === deck.id && mine.of === from) return mine;
  const was = mine, base = own ? ownDeck().canvas : from.c, c = canvasOf(base.width, base.height), W = deckWear();
  const m = mine = { id: deck.id, of: from, c, t: textureOf(c), draw() { const g = c.getContext('2d'); g.drawImage(base, 0, 0); wearOn(g, c.width, c.height, lines(W.of(deck.id))); m.t.needsUpdate = true; } };
  const offs = [W.on((id) => { if (id === deck.id) m.draw(); }), own ? ownDeck().on(() => m.draw()) : () => {}]; m.end = () => { for (const f of offs) f(); m.t.dispose(); }; if (was) was.end(); m.draw(); return m;
}
/** The texture for the underside of a deck; null where there is nothing to draw on. `deck.mine`: the one this device's rider owns, worn as it is */
export const deckFace = (deck) => (typeof document === 'undefined' || !document.createElement ? null : (deck.mine ? ofMine(deck) : shared(deck)).t);
