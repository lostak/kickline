// The magazine's page: what is printed over the picture, in four designs. Its name is set apart, because it stands behind you in the picture
// (coverroom.js hangs it there); everything else lies on top. fitBlock is pure (tests/covers.accuracy.test.js); the words come from covers.js.
export const DESIGNS = [
  { id: 'classic', name: 'Classic', mast: '#c8ff2e', ink: '#ffffff', shade: 0.72 },
  { id: 'bold', name: 'Bold', mast: '#ffffff', ink: '#14160a', band: '#c8ff2e', shade: 0.35 },
  { id: 'frame', name: 'Framed', mast: '#ff5a36', ink: '#15172b', edge: '#f5f1e6', shade: 0.25 },
  { id: 'night', name: 'Ink', mast: '#12142a', ink: '#ffffff', band: '#12142a', shade: 0.3 },
];
export const designOf = (id) => DESIGNS.find((d) => d.id === id) || DESIGNS[0];
export const MAST = { top: 0, high: 0.18 };      // the strip of the page the name is in
const DISPLAY = '"Chakra Petch",Impact,sans-serif', TEXT = 'Manrope,system-ui,sans-serif';
export const letters = () => Promise.all(['italic 800 40px "Chakra Petch"', '700 20px Manrope'].map((f) => document.fonts && document.fonts.load(f).catch(() => {})));

/** The biggest letters a text fits in, over at most `most` lines: { px, lines }. Nothing is ever cut off. wide(s): how wide it is with letters of 1 px */
export function fitBlock(text, wide, w, h, { max = Infinity, most = 3, lead = 1 } = {}) {
  const words = text.split(/\s+/).filter(Boolean); let best = { px: 0, lines: [text] };
  for (let n = 1; n <= Math.min(most, words.length); n++) {
    // (n lines as even as they come)
    let found = null; const go = (i, left, lines, big) => { if (found && big >= found.big) return; if (left === 1) { const l = words.slice(i).join(' '), b = Math.max(big, wide(l)); if (!found || b < found.big) found = { big: b, lines: [...lines, l] }; return; } for (let j = i + 1; j <= words.length - left + 1; j++) { const l = words.slice(i, j).join(' '); go(j, left - 1, [...lines, l], Math.max(big, wide(l))); } };
    go(0, n, [], 0); const px = Math.min(max, w / found.big, h / (n * lead)); if (px > best.px * 1.04) best = { px, lines: found.lines };
  }
  return best;
}
// (slanted letters reach further to the right than they are said to)
const sizeIn = (x, font, s) => { x.font = font(100); const m = x.measureText(s); return { l: m.actualBoundingBoxLeft / 100, r: m.actualBoundingBoxRight / 100 }; };
const wideIn = (x, font) => (s) => { const m = sizeIn(x, font, s); return m.l + m.r; };
const edgeOf = (D, W) => (D.edge ? W * 0.045 : 0);

/** The name of the magazine, on a canvas as wide as the page and MAST.high of its height */
export function paintMast(x, W, H, design) {
  const D = designOf(design), font = (p) => `italic 800 ${p}px ${DISPLAY}`, e = edgeOf(D, W), w = W * 0.925 - e * 1.4, px = w / wideIn(x, font)('KICKLINE'); x.clearRect(0, 0, W, H * MAST.high); x.save(); x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  const sh = x.createLinearGradient(0, 0, 0, H * MAST.high); sh.addColorStop(0, `rgba(6,7,16,${D.shade * 0.45})`); sh.addColorStop(1, 'rgba(6,7,16,0)'); x.fillStyle = sh; x.fillRect(0, 0, W, H * MAST.high); x.fillStyle = D.mast;
  const l = sizeIn(x, font, 'KICKLINE').l; x.font = font(px); if (D.id !== 'night') { x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = W * 0.012; } x.fillText('KICKLINE', (W - w) / 2 + px * l, H * 0.03 + e + px * 0.72); x.restore();
}
/** Everything over the picture, W x H. words: covers.js wordsOf */
export function paintWords(x, W, H, words, design, sealed = '') {
  const D = designOf(design), u = W / 100, e = edgeOf(D, W), pad = e + 5 * u, name = (p) => `italic 800 ${p}px ${DISPLAY}`, text = (p) => `700 ${p}px ${TEXT}`; x.save(); x.clearRect(0, 0, W, H); x.textBaseline = 'alphabetic';
  const g = x.createLinearGradient(0, H * 0.5, 0, H); g.addColorStop(0, 'rgba(6,7,16,0)'); g.addColorStop(1, `rgba(6,7,16,${D.shade})`); x.fillStyle = g; x.fillRect(0, H * 0.5, W, H * 0.5);
  const big = fitBlock(words.name.toUpperCase(), wideIn(x, name), W - pad * 2, H * (D.band || D.edge ? 0.145 : 0.2), { max: 17 * u, lead: 0.92 }), bigH = big.lines.length * big.px * 0.92, subPx = (s) => Math.min(3.6 * u, (W - pad * 2) / wideIn(x, text)(s)), subs = words.sub.slice(0, 2), subH = subs.length * 4.9 * u;
  const foot = H - pad * (D.edge ? 0.72 : 0.9), top = foot - subH - bigH; x.textAlign = 'left';
  if (D.band || D.edge) { x.fillStyle = D.band || D.edge; x.fillRect(0, top - 3.2 * u, W, H - top + 3.2 * u); } if (D.edge) { x.fillRect(0, 0, W, e); x.fillRect(0, 0, e, H); x.fillRect(W - e, 0, e, H); }
  const bold = D.band || D.edge, shadow = (on) => { x.shadowColor = on ? 'rgba(0,0,0,.6)' : 'transparent'; x.shadowBlur = on ? 1.4 * u : 0; };
  shadow(!bold); x.fillStyle = D.id === 'night' ? '#c8ff2e' : D.ink; x.font = name(big.px); big.lines.forEach((l, i) => x.fillText(l, pad, top + big.px * 0.78 + i * big.px * 0.92));
  x.fillStyle = D.ink; subs.forEach((s, i) => { x.font = text(subPx(s)); x.globalAlpha = i ? 0.86 : 1; x.fillText(s, pad, foot - subH + (i + 1) * 4.9 * u - 1.1 * u); }); x.globalAlpha = 1;
  if (words.credit) { const c = (p) => `600 ${p}px ${TEXT}`; x.font = c(Math.min(1.7 * u, (W - pad * 2) / wideIn(x, c)(words.credit))); x.globalAlpha = 0.72; x.fillText(words.credit, pad, H - pad * 0.3); x.globalAlpha = 1; }      // (a real place: whose maps and pictures it is made of)
  // what is true about it, up the side, and which number this is
  shadow(true); x.fillStyle = '#ffffff'; x.textAlign = 'right'; const over = top - (bold ? 3.2 * u : 0) - 2.6 * u; words.lines.slice().reverse().forEach((l, i) => { x.font = `800 ${3.5 * u}px ${TEXT}`; x.fillText(l, W - pad, over - i * 4.9 * u); });
  x.font = text(2.9 * u); x.fillText(words.issue, W - pad, e + H * 0.03 + 21.2 * u * (1 - (e * 1.4) / (W * 0.925)) + 1.6 * u); shadow(false);
  // (what this month asked for, met: the editor's mark)
  if (sealed) { const r = 8.6 * u, cx = pad + r, cy = over - r + 1.4 * u; x.fillStyle = D.edge ? '#ff5a36' : D.id === 'bold' ? '#14160a' : '#c8ff2e'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.fillStyle = D.edge || D.id === 'bold' ? '#ffffff' : '#14160a'; x.textAlign = 'center'; x.save(); x.translate(cx, cy); x.rotate(-0.16); const s = fitBlock(sealed, wideIn(x, (p) => `800 ${p}px ${TEXT}`), r * 1.62, r * 1.3, { max: 3.1 * u, lead: 1.14 }); x.font = `800 ${s.px}px ${TEXT}`; s.lines.forEach((l, i) => x.fillText(l, 0, (i - (s.lines.length - 1) / 2) * s.px * 1.14 + s.px * 0.36)); x.restore(); }
  x.restore();
}
