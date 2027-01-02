// A deck of your own: a color, and on it your photos, your words and stickers, each put where you want it, as big as you want it and turned as you like.
// What it is made of is kept on this device and goes nowhere: others see a plain deck of a color like it. The page it is made on: deckroom.js.
// The picture stands as the board does: u across, the nose at the top. Places are in parts of the board: x 0..1 across, y 0..1 from the nose down, sizes in widths of the board.
import { stopOf } from './tour.js';

// (the cities' stickers are drawn in tourui.js: fetched when a deck has one)
let sticker = null; export const stickers = () => (sticker ? Promise.resolve() : import('./tourui.js').then((m) => { sticker = m.paintSticker; }));
/** A city's sticker on a canvas, once they are here */
export const stickOn = (g, id) => { if (sticker) sticker(g, id); };

export const SIZE = { w: 280, h: 1018 }, TALL = SIZE.h / SIZE.w;
export const MOST = { items: 14, photos: 4, text: 24, src: 90000, all: 1.2e6 };      // pieces on a deck, photos among them; letters in a piece of text; bytes of a photo as kept, and of all of it
export const COLORS = ['#c8ff2e', '#58c4ff', '#ff5a36', '#a98bff', '#4dffc3', '#ffcc33', '#ff2e88', '#f4f1e8', '#8c8f99', '#8a5a34', '#1f7a4d', '#1b2c6b', '#121218'];
export const FONTS = [['Chakra Petch', '700'], ['Manrope', '800'], ['Georgia, "Noto Serif", serif', '700'], ['"Segoe Script", "Dancing Script", cursive', '700']];
export const FONT_NAMES = ['Block', 'Round', 'Serif', 'Script'];
// stickers: one path each in a box of 100 by 100 (what overlaps is cut out)
export const ART = {
  bolt: 'M60 2 20 56h24l-8 42 44-58H54z', star: 'M50 3 62 37l36 1-29 22 10 35-29-20-29 20 10-35L2 38l36-1z', heart: 'M50 92C10 62 4 42 8 27 14 8 40 6 50 27 60 6 86 8 92 27c4 15-2 35-42 65z',
  crown: 'M6 80 2 26l26 22L50 12l22 36 26-22-4 54zM8 86h84v9H8z', flame: 'M50 2c6 22 32 32 32 60 0 20-14 36-32 36S18 82 18 62c0-14 8-22 14-32 2 10 6 14 12 16C40 30 42 14 50 2zM50 60c-8 8-12 14-12 21 0 8 5 13 12 13s12-5 12-13c0-7-4-13-12-21z',
  smile: 'M50 3a47 47 0 1 0 .01 0zM33 28a7 9 0 1 1-.01 0zM67 28a7 9 0 1 1-.01 0zM22 56h56c-2 18-13 28-28 28S24 74 22 56z', skull: 'M50 4C22 4 8 22 8 46c0 14 6 22 15 27v13c0 5 3 8 8 8h38c5 0 8-3 8-8V73c9-5 15-13 15-27C92 22 78 4 50 4zM32 40a11 12 0 1 1-.01 0zM68 40a11 12 0 1 1-.01 0zM50 62l7 13H43z',
  eye: 'M2 50C20 20 36 14 50 14s30 6 48 36C80 80 64 86 50 86S20 80 2 50zM50 24a26 26 0 1 0 .01 0zM50 36a14 14 0 1 1-.01 0z', drop: 'M50 4c18 26 30 42 30 60a30 30 0 0 1-60 0C20 46 32 30 50 4zM34 62c0 10 6 17 15 18-6-6-9-11-9-18z',
  dice: 'M20 6h60q14 0 14 14v60q0 14-14 14H20Q6 94 6 80V20Q6 6 20 6zM29 20a9 9 0 1 0 .01 0zM71 20a9 9 0 1 0 .01 0zM50 41a9 9 0 1 0 .01 0zM29 62a9 9 0 1 0 .01 0zM71 62a9 9 0 1 0 .01 0z',
  wave: 'M2 62c16 0 20-34 44-34 18 0 28 12 28 26 0 10-7 16-15 16-7 0-12-5-12-11 0-5 3-8 7-9-16-2-20 24-52 24zM2 82h96v10H2z', band: 'M0 8h100v14H0zM0 32h100v36H0zM0 78h100v14H0z', check: 'M0 0h25v25H0zM50 0h25v25H50zM25 25h25v25H25zM75 25h25v25H75zM0 50h25v25H0zM50 50h25v25H50zM25 75h25v25H25zM75 75h25v25H75z',
};
export const ART_NAMES = { bolt: 'Bolt', star: 'Star', heart: 'Heart', crown: 'Crown', flame: 'Flame', smile: 'Smile', skull: 'Skull', eye: 'Eye', drop: 'Drop', dice: 'Dice', wave: 'Wave', band: 'Stripes', check: 'Checker' };

const num = (v, lo, hi, d) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d), hex = (c, d) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : d);
/** What is kept, made safe to draw: nothing that isn't a piece, no address that isn't a picture's own bytes, no more than there may be. null when it isn't a deck */
export function clean(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.items)) return null; let photos = 0; const items = [];
  for (const q of d.items) {
    if (!q || items.length >= MOST.items) continue; const at = { x: num(q.x, -0.2, 1.2, 0.5), y: num(q.y, -0.05, 1.05, 0.5), s: num(q.s, 0.1, 6, 0.8), r: num(q.r, -Math.PI * 2, Math.PI * 2, 0) };
    if (q.k === 'p') { if (++photos > MOST.photos || typeof q.src !== 'string' || q.src.length > MOST.src * 1.4 || !/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(q.src)) continue; items.push({ k: 'p', src: q.src, ar: num(q.ar, 0.1, 10, 1), ...at }); }
    else if (q.k === 't') { const t = String(q.t ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, MOST.text); if (t.trim()) items.push({ k: 't', t, f: FONTS[q.f] ? q.f : 0, c: hex(q.c, '#ffffff'), ...at }); }
    else if (q.k === 'a' && Object.hasOwn(ART, q.a)) items.push({ k: 'a', a: q.a, c: hex(q.c, '#ffffff'), ...at });
    else if (q.k === 'c' && typeof q.a === 'string' && stopOf(q.a)) items.push({ k: 'c', a: q.a, ...at });      // a city's sticker, won from the locals
  }
  return { base: hex(d.base, COLORS[0]), fade: hex(d.fade, ''), items };
}
export const fresh = () => ({ base: '#121218', fade: '', items: [] });
/** How wide and tall a piece is, in widths of the board, before it is turned. wide(text, font): of a piece of text of height 1 (from a canvas) */
export function boxOf(q, wide = (t) => t.length * 0.62) { if (q.k === 'p') return q.ar >= 1 ? [q.s, q.s / q.ar] : [q.s * q.ar, q.s]; if (q.k === 't') return [Math.max(0.2, wide(q.t, q.f)) * q.s * 0.3, q.s * 0.3]; return [q.s, q.s]; }
/** The piece under a finger at x, y, the last one put on first; -1 for none. Small ones are easier to get than they are big */
export function hit(d, x, y, wide, least = 0.22) {
  for (let i = d.items.length - 1; i >= 0; i--) { const q = d.items[i], [w, h] = boxOf(q, wide), dx = x - q.x, dy = (y - q.y) * TALL, c = Math.cos(q.r), s = Math.sin(q.r), a = dx * c + dy * s, b = dy * c - dx * s; if (Math.abs(a) <= Math.max(w, least) / 2 && Math.abs(b) <= Math.max(h, least) / 2) return i; }
  return -1;
}
/** Two fingers on a piece: from where they were to where they are, it grows, turns and goes with them. a, b: [x, y] in widths of the board */
export function pinch(q, [a0, b0], [a1, b1]) {
  const v0 = [b0[0] - a0[0], b0[1] - a0[1]], v1 = [b1[0] - a1[0], b1[1] - a1[1]], l0 = Math.hypot(...v0), l1 = Math.hypot(...v1); if (l0 < 1e-3) return q; let r = q.r + Math.atan2(v1[1], v1[0]) - Math.atan2(v0[1], v0[0]); while (r > Math.PI) r -= Math.PI * 2; while (r < -Math.PI) r += Math.PI * 2;
  return { ...q, s: Math.min(6, Math.max(0.1, (q.s * l1) / l0)), r, x: q.x + (a1[0] + b1[0] - a0[0] - b0[0]) / 2, y: q.y + (a1[1] + b1[1] - a0[1] - b0[1]) / 2 / TALL };
}
/** Of these decks (id -> color) the one most like a color: what others see you ride */
export function likest(color, decks) { const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), a = rgb(color); let best = null, far = Infinity; for (const [id, c] of Object.entries(decks)) { const b = rgb(c), d = (a[0] - b[0]) ** 2 * 2 + (a[1] - b[1]) ** 2 * 4 + (a[2] - b[2]) ** 2 * 3; if (d < far) { far = d; best = id; } } return best; }

const fontOf = (f, px) => `${FONTS[f][1]} ${px}px ${/[",]/.test(FONTS[f][0]) ? FONTS[f][0] : `"${FONTS[f][0]}"`}, sans-serif`;
export const wideBy = (g) => (t, f) => { g.save(); g.font = fontOf(f, 100); const w = g.measureText(t).width / 100; g.restore(); return w; };
/** Draw it on a canvas's context, w by h. pictures: Map src -> an image that has come (one that hasn't is left out) */
export function paint(g, w, h, d, pictures = new Map()) {
  g.save(); g.clearRect(0, 0, w, h); if (d.fade) { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, d.base); q.addColorStop(1, d.fade); g.fillStyle = q; } else g.fillStyle = d.base; g.fillRect(0, 0, w, h);
  const wide = wideBy(g);
  for (const q of d.items) {
    const [bw, bh] = boxOf(q, wide), pw = bw * w; g.save(); g.translate(q.x * w, q.y * h); g.scale(1, h / (w * TALL)); g.rotate(q.r); const H = bh * w;
    if (q.k === 'p') { const im = pictures.get(q.src); if (im) g.drawImage(im, -pw / 2, -H / 2, pw, H); }
    else if (q.k === 't') { g.font = fontOf(q.f, H); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = q.c; g.fillText(q.t, 0, H * 0.04); }
    else if (q.k === 'c') { g.scale(pw / 100, H / 100); g.translate(-50, -50); stickOn(g, q.a); }
    else { g.scale(pw / 100, H / 100); g.translate(-50, -50); g.fillStyle = q.c; g.fill(new Path2D(ART[q.a]), 'evenodd'); }
    g.restore();
  }
  g.restore();
}

/** The deck of this device: kept in `store` (get, set), drawn on one canvas that the board, the wall of the Locker and the page share */
export class OwnDeck {
  constructor(store, doc = globalThis.document) { this.store = store; this.doc = doc; this.pictures = new Map(); this.heard = new Set(); this._d = undefined; }
  get design() { if (this._d === undefined) { let d = null; try { d = clean(JSON.parse(this.store.getItem('kickline.owndeck') || 'null')); } catch { /* not ours */ } this._d = d; } return this._d; }
  /** Keep it: false when there is no room for it (then it is as it was) */
  keep(d) { const q = clean(d); if (!q) return false; try { this.store.setItem('kickline.owndeck', JSON.stringify(q)); } catch { return false; } this._d = q; this.draw(); return true; }
  get canvas() { if (!this._c) { this._c = Object.assign(this.doc.createElement('canvas'), { width: SIZE.w, height: SIZE.h }); this.draw(); } return this._c; }
  /** the pictures of a design, loaded: a promise */
  load(d) { return Promise.all([d.items.some((q) => q.k === 'c') ? stickers().catch(() => {}) : null, ...d.items.filter((q) => q.k === 'p' && !this.pictures.has(q.src)).map((q) => new Promise((ok) => { const im = new Image(); im.onload = () => { this.pictures.set(q.src, im); ok(); }; im.onerror = () => ok(); im.src = q.src; }))]); }
  draw() {
    const d = this.design || { ...fresh(), items: [] }, c = this._c; if (!c) { this.tell(); return; } const go = () => { paint(c.getContext('2d'), SIZE.w, SIZE.h, d, this.pictures); this.tell(); }; go();
    const fonts = this.doc.fonts && d.items.some((q) => q.k === 't' || q.k === 'c') ? this.doc.fonts.load('700 20px "Chakra Petch"').catch(() => {}) : null; if (fonts || (!sticker && d.items.some((q) => q.k === 'c')) || d.items.some((q) => q.k === 'p' && !this.pictures.has(q.src))) Promise.all([fonts, this.load(d)]).then(go);
  }
  /** fn is called whenever the picture on the canvas is another one */
  on(fn) { this.heard.add(fn); return () => this.heard.delete(fn); }
  tell() { for (const f of this.heard) f(); }
}
let mine = null; export const ownDeck = () => (mine ||= new OwnDeck((() => { try { return globalThis.localStorage || { getItem: () => null, setItem() {} }; } catch { return { getItem: () => null, setItem() {} }; } })()));
