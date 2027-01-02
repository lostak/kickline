// The sticker of every city on the World Tour: a badge in the city's colors with its picture (tourui.js ART) and its name on a ribbon, cut out with a white edge.
// Won from the locals (bets.js), and put on a deck of your own (owndeck.js). In a box of 100 by 100; the same parts make an svg and a canvas.
import { ART } from './tourui.js';
import { STOPS } from './tour.js';

const SHAPES = ['M50 5a41 41 0 1 0 .01 0z', 'M27 7h46l20 38-20 41H27L7 45z', 'M50 5c12 7 25 9 38 8 3 40-10 60-38 76C22 73 9 53 12 13 25 14 38 12 50 5z', 'M20 7h60q11 0 11 11v56q0 11-11 11H20Q9 85 9 74V18Q9 7 20 7z'];
const RIBBON = 'M3 66h94l-5 9.500 5 9.500H3l5-9.500z';
// the ground, the picture on it, the ribbon, the letters
const INKS = [['#12355b', '#ffd23f', '#e4572e', '#ffffff'], ['#e4572e', '#fff3d6', '#1b2a49', '#ffd23f'], ['#0b6e69', '#fdf0d5', '#f2b632', '#12302e'], ['#f2b632', '#3a1f5d', '#3a1f5d', '#ffe9a8'], ['#5b2a86', '#8ff7d2', '#d6246a', '#ffffff'], ['#1f7a4d', '#f8ffd7', '#14261d', '#c8ff2e'], ['#b3203a', '#ffe1c2', '#123c69', '#ffffff'], ['#58b6e8', '#0d1b3e', '#0d1b3e', '#ffffff']];
/** What a city's sticker is made of, from the bottom up: { layers: [{ d, fill | stroke, w, art }], name, size, ink }, or null */
export function partsOfSticker(id) {
  const i = STOPS.findIndex((q) => q.id === id); if (i < 0) return null; const [ground, ink, band, letters] = INKS[(i * 3) % INKS.length], shape = SHAPES[(i * 5 + (i >> 2)) % SHAPES.length], name = STOPS[i].place.toUpperCase();
  return { layers: [{ d: shape, stroke: '#ffffff', w: 9 }, { d: RIBBON, stroke: '#ffffff', w: 6 }, { d: shape, fill: ground }, ...(ART[id] || []).map((p) => (p.startsWith('f:') ? { d: p.slice(2), fill: ink, art: true } : { d: p, stroke: ink, w: 2.1, art: true })), { d: RIBBON, fill: band }], name, size: Math.min(12.5, 78 / (name.length * 0.74)), ink: letters };
}
// the picture's 60 x 36 box on the badge
const AT = [17, 21, 1.1];
export function stickerSVG(id) {
  const P = partsOfSticker(id); if (!P) return '';
  return `<svg class="stick" viewBox="-3 0 106 96" aria-hidden="true"><g fill="none" stroke-linejoin="round" stroke-linecap="round">${P.layers.map((q) => `<path d="${q.d}"${q.art ? ` transform="translate(${AT[0]} ${AT[1]}) scale(${AT[2]})"` : ''} ${q.fill ? `fill="${q.fill}"` : `stroke="${q.stroke}" stroke-width="${q.w}"`}/>`).join('')}</g><text x="50" y="${75.5 + P.size * 0.35}" text-anchor="middle" font-family="Chakra Petch, sans-serif" font-weight="700" font-size="${P.size.toFixed(2)}" fill="${P.ink}">${P.name}</text></svg>`;
}
/** The same on a canvas, in the box 0..100 as it stands */
export function paintSticker(g, id, P2 = globalThis.Path2D) {
  const P = partsOfSticker(id); if (!P) return; g.lineJoin = g.lineCap = 'round';
  for (const q of P.layers) { g.save(); if (q.art) { g.translate(AT[0], AT[1]); g.scale(AT[2], AT[2]); } const p = new P2(q.d); if (q.fill) { g.fillStyle = q.fill; g.fill(p); } else { g.strokeStyle = q.stroke; g.lineWidth = q.w; g.stroke(p); } g.restore(); }
  g.fillStyle = P.ink; g.font = `700 ${P.size}px "Chakra Petch", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(P.name, 50, 75.5 + P.size * 0.35);
}
