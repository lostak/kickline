// The World Tour as you see it: its card on the menu, the passport with a stamp for every real park, and what is said when you make the jump.
// Every stamp is drawn here, for this game: a frame, a little picture of the place, its name and the day you got it. HTML from our own names
// only; main.js puts it in the page (styles: index.html, .pass). And the sticker of every city, won from the locals (bets.js), for a deck of your own (owndeck.js).
import { STOPS, TOTAL } from './tour.js';

// pictures in a 60 x 36 box, lines only ('f:' in front: filled)
const ART = {
  venice: ['M24 34c2-8 2-14 0-20', 'M24 14c-4-5-9-5-12-1M24 14c-5-1-9 2-9 6M24 14c0-5 4-8 9-7M24 14c5-2 9 1 10 5M24 14c2 2 3 5 2 8', 'f:M44 17a6 6 0 1 0 .01 0z', 'M6 34h48'],
  stoner: ['f:M8 12h19v5a9 8 0 0 1-18 0zM33 12h19l-1 5a9 8 0 0 1-18 0z', 'M27 14q3-3 6 0', 'M16 32h28M20 28h20'],
  vanshb: ['M4 12h44v4H4zM10 16v16M20 16v16M30 16v16M40 16v16', 'M44 12V6h6v6', 'M2 32q5-5 10 0t10 0 10 0 10 0 10 0 6-3'],
  cunningham: ['M16 10h28v16H16zM20 14h20v8H20z', 'M20 10V5M26 10V5M34 10V5M40 10V5M20 26v5M26 26v5M34 26v5M40 26v5M16 14h-6M16 22h-6M44 14h6M44 22h6'],
  lincoln: ['f:M16 4l8 12h-4l6 9H6l6-9H8z', 'M16 25v7', 'f:M42 10l6 9h-3l5 7H34l5-7h-3z', 'M42 26v6M4 32h52'],
  ballard: ['M8 18c8-12 26-12 36 0-10 12-28 12-36 0z', 'M44 18l10-8v16z', 'f:M17 15a2 2 0 1 0 .01 0z', 'M24 12q4 6 0 12M31 12q4 6 0 12'],
  hastings: ['M2 30l14-20 8 11 8-14 14 23', 'M12 16l4 4 4-4M28 14l4 4 4-4', 'M2 34h56M50 34V16M44 26q6-2 12-10'],
  denver: ['M2 32L18 8l9 13 8-9 21 20z', 'f:M18 8l5 7-3 3-3-3-3 2z', 'f:M35 12l5 5-4 2-4-3z', 'M46 9a4 4 0 1 0 .01 0z'],
  jamail: ['f:M30 2l4 9h9l-7 6 3 9-9-6-9 6 3-9-7-6h9z', 'M6 32q6-5 12 0t12 0 12 0 12 0'],
  louisville: ['M18 32h-6l2-5C8 14 16 3 30 3s22 11 16 24l2 5h-6', 'M18 32l2-7C14 15 20 9 30 9s16 6 10 16l2 7', 'f:M15 15a1 1 0 1 0 .01 0zM45 15a1 1 0 1 0 .01 0zM20 7a1 1 0 1 0 .01 0zM40 7a1 1 0 1 0 .01 0z'],
  lauridsen: ['M18 20a12 11 0 0 1 24 0M30 9V4', 'f:M28 9q2-7 4 0z', 'M14 20h32v3H14zM17 23v8M24 23v8M31 23v8M38 23v8M43 23v8', 'M10 31h40M7 34h46'],
  kona: ['M6 28c6 6 14 4 14-3s-8-9-2-15 14-2 14 5-6 10 0 14 12 2 13-5c1-6 2-9 7-10', 'f:M52 10a4 3 0 1 0 .01 0z', 'M55 12l4-1M55 13l4 2'],
  pier62: ['M4 33V18h7v15M11 33V10h8v23M19 33V14h6v19M25 33V7l4-6 4 6v26M33 33V16h8v17M41 33V11h7v22M48 33V20h7v13', 'M2 33h56'],
  livi: ['M22 18a8 8 0 0 0 16 0z', 'M22 18l-4-9 6 5 1-9 5 8 5-8 1 9 6-5-4 9', 'M30 26v8M30 32c-4-5-8-5-11-3M30 32c4-5 8-5 11-3'],
  rom: ['M26 34V12h8v22M26 12l4-8 4 8', 'M30 17a3 3 0 1 0 .01 0z', 'M10 34V22h10v12M40 34V20h11v14', 'M4 34h52'],
  petrusse: ['M2 12h56', 'M10 32q20-34 40 0', 'M16 12v11M23 12v5M30 12v3M37 12v5M44 12v11', 'M2 34q6-3 12 0t12 0 12 0 12 0 8-1'],
  plainpalais: ['M30 30C29 20 30 8 33 2c5 5 10 14 12 24', 'M33 8c3 4 6 11 7 18M31 14c2 4 4 8 4 14', 'M4 32q6-4 12 0t12 0 12 0 12 0', 'f:M10 24h10l-2 4h-6zM15 14l5 9h-5z'],
  bordeaux: ['M2 14h56', 'M2 30V18M58 30V18', 'M5 30q0-11 9-11t9 11M23 30q0-11 7-11t7 11M37 30q0-11 9-11t9 11', 'M2 34q5-4 10 0t10 0 10 0 10 0 10 0'],
  prado: ['f:M26 12h8v20h-8z', 'M28 12V8h4v4M30 8V3M28 5h4', 'M8 32l8-9 10-3M52 32l-8-9-10-3', 'M2 34q5-3 10 0t10 0 10 0 10 0 10 0 6-2'],
  madridrio: ['f:M20 20q4-9 14-8l4-4 3 4 4 1-2 5-5 2-1 7h-4l-1-6h-7l-2 6h-4z', 'M46 32V16M46 16c-5-7-2-11 0-12 3 2 5 6 0 12M46 20l5-4', 'M6 32h48'],
  faelled: ['M14 27a7 7 0 1 0 .01 0zM44 27a7 7 0 1 0 .01 0z', 'M14 34l8-17h16l6 17M22 17l9 17 9-12M19 13h6M38 17l-2-6h6', 'M14 20l8-3'],
  malmo: ['M16 33V6M12 33h8M16 6l-8 6h40M16 6l32 6', 'M40 12v8', 'f:M34 20h12v5H34z', 'M26 33l3-5h20l5-3-4 8z'],
  suvilahti: ['M14 8v24M46 8v24M24 5v24M36 5v24', 'M14 8q16-7 32 0-16 7-32 0M14 20q16 7 32 0M14 32q16 5 32 0'],
  taghazout: ['M4 30c6 0 8-20 24-20 8 0 12 6 8 11-2 3-7 2-7-1', 'M4 30h52M36 21c2 5 8 9 20 9', 'f:M48 9a5 5 0 1 0 .01 0z'],
  '7hills': ['M1 32q4-9 9-9t8 7q3-13 9-13t9 12q3-9 8-9t8 7q3-4 6-4', 'M25 17V7M31 17V7M23 7h10M24 4h8', 'M1 34h58'],
  komazawa: ['M4 32L22 10q8-4 16 0l18 22', 'f:M22 10q8-4 16 0l3 5-4 3-3-3-4 4-4-4-3 3-4-3z', 'f:M50 7a4 4 0 1 0 .01 0z', 'M2 32h56'],
  monster: ['M14 32V18a16 15 0 0 1 32 0v14l-5-4-5 4-6-4-6 4-5-4z', 'M17 8l-4-6M43 8l4-6', 'f:M30 12a5 5 0 1 0 .01 0z', 'M23 23h14'],
  bondi: ['M3 30C10 12 24 4 38 8c9 3 11 12 4 15-5 1-7-4-4-6', 'M3 30q7-5 14 0t14 0 14 0 12-2', 'M14 21c6-7 12-10 20-9'],
  riverslide: ['M20 4h20l4 6v18H16V10z', 'M20 11h20v8H20z', 'f:M21 22a2 2 0 1 0 .01 0zM39 22a2 2 0 1 0 .01 0z', 'M22 28l-5 6M38 28l5 6M12 34h36', 'M26 4l4-3 4 3'],
  vicpark: ['M30 3v25M30 4c10 5 15 14 15 21H30M28 7c-6 6-10 12-11 18h11', 'M12 28h36l-5 5H17z'],
  potrero: ['M2 26h56M14 32V5M18 32V5M42 32V5M46 32V5M14 10h4M14 17h4M42 10h4M42 17h4', 'M2 19q9-4 14-13 14 26 28 0 5 9 14 13', 'M2 35q5-3 10 0t10 0 10 0 10 0 10 0 6-2'],
  encinitas: ['M30 2c6 7 6 20 0 29-6-9-6-22 0-29zM30 2v29', 'M25 12h10', 'M4 26q6-6 12 0 4 4 9 1M35 27q5 3 9-1 6-6 12 0', 'M6 34q6-4 12 0t12 0 12 0 12 0'],
  marbella: ['M12 33V16l3-11 3 11v17M21 33V12l3-10 3 10v21M33 33V12l3-10 3 10v21M42 33V16l3-11 3 11v17', 'M27 33v-7a3 3 0 0 1 6 0v7', 'M8 34h44'],
  maroubra: ['f:M22 24c2-9 8-15 17-17-3 6-3 12 1 17z', 'M4 26q6-5 12 0t12 0 12 0 12 0 6-2M4 33q6-5 12 0t12 0 12 0 12 0 6-2'],
  reyes: ['M2 32l12-17 7 8L31 5l12 17 5-5 10 15z', 'f:M31 5l6 8-4 2-3-3-4 2z', 'M42 9q3-4 7-1 4-3 7 1M49 8v3'],
  eastcoast: ['M12 32l3-20h5l-2 20M27 32V12h6v20M42 32l-2-20h5l3 20', 'f:M5 8q25-4 50 0l-4 4H9z', 'M4 34h52'],
  maloof: ['M14 12l7-8h18l7 8-16 21z', 'M14 12h32M21 4l4 8 5 21 5-21 4-8M25 12l5-8 5 8', 'M8 20l-4 3M52 20l4 3M10 5L7 2M50 5l3-3'],
  etnies: ['M6 32c0-14 6-22 14-22 3 0 5 2 6 5l12 1 2-4 4 1 6 8v11', 'M22 14c-3-6 1-10 4-9M42 13c4-5 1-9-3-9', 'M14 32v-8M24 32v-6M42 32v-7M4 32h52'],
  garvanza: ['M6 20q10-9 20 0t20 0 10-3', 'M6 27q10-9 20 0t20 0 10-3', 'M12 14V4M12 7l-5-2M12 9l5-3M46 12V3M46 6l-5-2M46 8l5-3M4 33h52'],
  derby: ['M50 24c-8 2-16-2-16-9s8-10 15-6c-7 0-9 4-6 7s8 2 13 0', 'M4 24q6-5 12 0t12 0 12 2 16-2', 'M4 31q6-5 12 0t12 0 12 0 12 0 4-1'],
  stockwell: ['M33 3L18 18h11l-5 14 18-18H31z', 'M6 32h48', 'M8 10h6M6 16h5M46 20h6M49 14h5'],
  saughton: ['M4 24h52M4 18L14 4l10 14M24 18l6-3 6 3M36 18L46 4l10 14', 'M4 18l10 12 10-12M36 18l10 12 10-12M14 4v28M46 4v28', 'M2 33h56'],
  seylynn: ['M4 12h52M4 6q26 18 52 0', 'M12 10v6M20 13v5M28 14v5M36 14v4M44 12v5M52 8v7', 'f:M10 20l6 8h-3l4 5H3l4-5H4zM50 20l6 8h-3l4 5H43l4-5h-3z'],
  mellow: ['M30 2v6M30 8a5 5 0 1 0 .01 0zM30 18l-3 14h6zM25 13h10', 'M6 32h48', 'M8 32V22h10v10M42 32V20h10v12M11 25h4M45 24h4M45 28h4'],
  wanaka: ['M30 29c-1-6 1-10 0-15M30 21l-9-8M30 18l9-9M30 14l-2-9M25 17l-7 1M34 14l8 1', 'f:M20 9a4 3 0 1 0 .01 0zM40 5a4 3 0 1 0 .01 0zM27 2a4 3 0 1 0 .01 0zM16 15a3 2 0 1 0 .01 0zM44 12a3 2 0 1 0 .01 0z', 'M6 30h48M14 34h32'],
};
const INK = ['#b3261e', '#1f4e9c', '#12694a', '#6a2c91', '#8a4b08', '#0c6a78'];
// the frames: what the outline is, in a 120 x 92 box
const ring = (cx, cy, rx, ry) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`, box = (i, r) => `<rect x="${3 + i}" y="${3 + i}" width="${114 - 2 * i}" height="${86 - 2 * i}" rx="${r}"/>`;
const cut = (i) => `<path d="M${22 + i * 0.4} ${3 + i}H${98 - i * 0.4}L${117 - i} ${22 + i * 0.4}V${70 - i * 0.4}L${98 - i * 0.4} ${89 - i}H${22 + i * 0.4}L${3 + i} ${70 - i * 0.4}V${22 + i * 0.4}Z"/>`, six = (i) => `<path d="M${24 + i * 0.5} ${3 + i}H${96 - i * 0.5}L${118 - i} 46 ${96 - i * 0.5} ${89 - i}H${24 + i * 0.5}L${2 + i} 46Z"/>`;
const FRAMES = [() => ring(60, 46, 57, 43) + ring(60, 46, 52.5, 38.5), () => box(0, 9) + box(4, 6), () => cut(0) + cut(4), () => six(0) + six(5), () => box(0, 43) + box(4, 39), () => box(0, 2) + `<path stroke-dasharray="1.5 4" stroke-width="3.4" d="M8 7.5H112M8 84.5H112"/>`];
const MONTH = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
/** 2027-01-02 as a stamp has it: 02 JAN 2027 */
export const stampDay = (d) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d || ''); return m ? `${m[3]} ${MONTH[+m[2] - 1]} ${m[1]}` : ''; };
/** One stamp, as an svg. day: the day on it */
export function stampSVG(id, day) {
  const i = STOPS.findIndex((q) => q.id === id); if (i < 0) return ''; const q = STOPS[i], ink = INK[(i * 5) % INK.length], turn = ((i * 37) % 13) - 6, name = q.place.toUpperCase(), size = Math.min(11, 104 / (name.length * 0.68));
  const art = (ART[id] || []).map((p) => (p.startsWith('f:') ? `<path fill="${ink}" stroke="none" d="${p.slice(2)}"/>` : `<path d="${p}"/>`)).join('');
  return `<svg class="stamp" viewBox="0 0 120 92" style="transform:rotate(${turn}deg)" role="img" aria-label="${q.place}, ${stampDay(day)}"><g fill="none" stroke="${ink}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${FRAMES[i % FRAMES.length]()}<g transform="translate(30 11)" stroke-width="1.8">${art}</g></g><g fill="${ink}" text-anchor="middle" font-family="ui-monospace,Menlo,Consolas,monospace" font-weight="700"><text x="60" y="63.5" font-size="${size.toFixed(1)}">${name}</text><text x="60" y="76.5" font-size="9">${stampDay(day)}</text></g></svg>`;
}

/** The card on the menu. S: standing(...) */
export function tourCard(S) {
  const last = S.got && S.got < S.total ? ` · ${S.got} of ${S.total} stamps` : '';
  return S.next ? `<h2>World Tour</h2><div class="meta">${S.got ? `Next stop: ${S.next.place}${last}` : `${S.total} real parks, one jump at each, and a stamp for every one you make`}</div><div class="row"><button class="btn go" data-stamp="${S.next.id}">${S.got ? 'Next stop' : 'Start the tour'}</button><button class="btn" data-pass>Passport</button></div>`
    : `<h2>World Tour</h2><div class="meta">Round the world: all ${S.total} stamps are in your passport.</div><div class="row"><button class="btn" data-pass>Passport</button></div>`;
}
/** The passport: a page of stamps in the order of the tour. nameOf(id): the park's name; stars(id): your park stars there */
export function passHTML(S, nameOf = () => '', stars = () => 0) {
  return `<div class="pass">${STOPS.map((q, i) => { const day = S.day(q.id), n = stars(q.id); return `<button class="leaf${day ? ' got' : ''}${S.next && S.next.id === q.id ? ' next' : ''}" data-stamp="${q.id}"><span class="spotf">${day ? stampSVG(q.id, day) : `<span class="blank">${i + 1}</span>`}</span><b>${nameOf(q.id) || q.place}</b><em>${q.name}</em><small>${day ? `${'★'.repeat(n)}${'☆'.repeat(3 - n)}` : q.hint}</small></button>`; }).join('')}</div>`;
}
/** The slip that comes up with the new stamp on it: what it is, and the way on. day: today's; S: with it in the passport */
export function stampSlip(q, S, day) {
  return `${stampSVG(q.id, day)}<div><p>${S.got >= TOTAL ? `All ${TOTAL} stamps. Round the world!` : `${q.place} · ${S.got} of ${TOTAL}`}</p>${S.next ? `<button class="btn" type="button" data-stamp="${S.next.id}">Next stop: ${S.next.place}</button>` : '<button class="btn" type="button" data-pass>Your passport</button>'}</div>`;
}

// ---- the cities' stickers: a badge in the city's colors with its stamp's picture and its name on a ribbon, cut out with a white edge. In a box of 100 by 100; the same parts make an svg and a canvas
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
