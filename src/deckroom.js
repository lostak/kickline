// The page where you make a deck of your own (owndeck.js): the board, and on it photos, words and stickers to push about with a finger, two fingers to make
// them bigger and turn them. Fetched when it is opened, from the Locker. Everything stays on this device. tests/browser/deckroom.smoke.mjs.
import { stickerSVG } from './tourui.js';
import { SIZE, TALL, MOST, COLORS, FONTS, FONT_NAMES, ART, ART_NAMES, clean, fresh, boxOf, hit, pinch, paint, wideBy, ownDeck, stickers } from './owndeck.js';

const CSS = `#deckRoom{padding:0!important;background:#0b0e24;z-index:70}#deckRoom .glass{position:absolute;inset:0;width:auto;max-width:none;max-height:none;height:auto;margin:0;border:0;border-radius:0;background:radial-gradient(90% 60% at 50% 35%,#2b3468,#0b0e24);display:grid;grid-template:auto minmax(0,1fr) auto/minmax(0,1fr);gap:8px;padding:calc(10px + var(--sat)) calc(12px + var(--sar)) calc(12px + var(--sab)) calc(12px + var(--sal));overflow:hidden}
#dkTop{display:flex;align-items:center;gap:8px}#dkTop h2{font-size:22px;margin-right:auto}#dkTop .btn{min-height:44px;padding:0 14px}#dkTop .btn:disabled{opacity:.4}
#dkStage{position:relative;min-height:0;touch-action:none;outline-offset:-3px}#dkStage canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none}#dkSay{position:absolute;left:0;right:0;bottom:0;margin:0;text-align:center;font-size:13px;color:var(--dim);pointer-events:none;text-wrap-style:balance}
#dkTools{display:grid;gap:8px;align-content:end;min-height:200px}.dk-add{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.dk-add .btn{padding:0 6px;min-height:48px}.dk-add .on{background:rgba(200,255,46,.16);border-color:var(--lime);color:var(--lime)}
.dk-sw{display:flex;gap:7px;overflow-x:auto;scrollbar-width:none;padding:3px}.dk-sw::-webkit-scrollbar{display:none}.dk-sw button{flex:none;width:44px;height:44px;border-radius:50%;border:2px solid rgba(255,255,255,.25);padding:0}.dk-sw .on{outline:3px solid var(--lime);outline-offset:-1px}.dk-sw .art{border-radius:12px;background:rgba(255,255,255,.07);display:grid;place-items:center}.dk-sw svg{width:28px;height:28px;fill:#fff}.dk-sw .city{width:60px;height:60px}.dk-sw .city svg{width:54px;height:54px}.dk-tip{margin:0;font-size:14px;color:var(--dim)}.dk-sw .txt{width:auto;border-radius:12px;padding:0 14px;background:rgba(255,255,255,.07);color:var(--ink);font-size:15px}
.dk-row{display:grid;grid-template-columns:auto minmax(0,1fr) auto minmax(0,1fr);gap:8px 10px;align-items:center;font:600 13px Manrope}.dk-row input[type=range]{width:100%;min-height:40px;accent-color:var(--lime)}#dkText{width:100%;min-height:46px;border-radius:12px;border:1px solid var(--line);background:rgba(255,255,255,.08);color:var(--ink);font:600 17px Manrope;padding:0 14px}.dk-do{display:flex;gap:8px}.dk-do .btn{flex:1;padding:0 8px;min-height:44px}
@media(orientation:landscape) and (max-height:560px){#deckRoom .glass{grid-template:auto minmax(0,1fr)/minmax(0,1fr) min(380px,44vw)}#dkTop{grid-column:1/-1}#dkTools{align-content:start;overflow-y:auto}}@media(min-width:800px) and (min-height:561px){#deckRoom .glass{grid-template:auto minmax(0,1fr)/minmax(0,1fr) 420px;column-gap:24px}#dkTop{grid-column:1/-1}#dkTools{align-content:center}.dk-sw{flex-wrap:wrap}}
#deckRoom.typing .glass{grid-template:auto minmax(0,1fr) auto/minmax(0,1fr)}#deckRoom.typing #dkTools{min-height:0}#deckRoom.typing #dkTools>:not(#dkText),#deckRoom.typing #dkSay{display:none}`;
const el = (tag, o = {}, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; }, btn = (text, fn, o = {}) => el('button', { type: 'button', className: 'btn', textContent: text, onclick: fn, ...o });

// The picture in a file. A phone that is short of memory, or an album that is slow to hand a photo over, may fail once and not the next time: it is asked three times, from the second
// on with the bytes read first. (decode() is not used: it gives up on big photos that an <img> shows without trouble.) null when it isn't a picture
export async function pictureOf(file, { tries = 3, wait = 300, long = 20000, img = () => new Image() } = {}) {
  let why; for (let n = 0; n < tries; n++) {
    if (n) await new Promise((ok) => setTimeout(ok, wait * n)); let url = ''; try {
      url = URL.createObjectURL(n ? new Blob([await file.arrayBuffer()], { type: file.type }) : file);
      return await new Promise((ok, no) => { const im = img(), late = setTimeout(() => no(new Error('too long')), long); im.onload = () => { clearTimeout(late); if (im.naturalWidth > 0 && im.naturalHeight > 0) ok(im); else no(new Error('no size')); }; im.onerror = () => { clearTimeout(late); no(new Error('not a picture')); }; im.src = url; });
    } catch (e) { why = e; } finally { if (url) setTimeout(() => URL.revokeObjectURL(url), 4 * long); }
  }
  console.warn('photo not read', why && (why.name || ''), why && why.message, file.size, file.type); return null;
}
/** A photo as it is kept: no bigger than it is drawn, in few bytes. -> { src, ar } or null when it isn't a picture */
export async function shrink(file, side = 420) {
  const im = await pictureOf(file); if (!im) return null; try {
    const ar = im.naturalWidth / im.naturalHeight;
    for (const [n, q] of [[side, 0.82], [side, 0.66], [side * 0.7, 0.6], [side * 0.45, 0.5]]) { const k = Math.min(1, n / Math.max(im.naturalWidth, im.naturalHeight)), c = el('canvas', { width: Math.max(1, Math.round(im.naturalWidth * k)), height: Math.max(1, Math.round(im.naturalHeight * k)) }); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); let src = c.toDataURL('image/webp', q); if (!src.startsWith('data:image/webp')) src = c.toDataURL('image/png').length < MOST.src ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', q); if (src.length <= MOST.src * 1.35) return { src, ar: Math.min(10, Math.max(0.1, ar)) }; }
    return null;
  } catch (e) { console.warn('photo not drawn', e && e.message); return null; }
}
/** As big as it must be to cover the whole board, lengthwise when it is a wide one */
export function filling(q) { const wide = q.ar > 1, w = wide ? 1 / q.ar : q.ar, k = Math.max(1 / w, TALL); return { ...q, x: 0.5, y: 0.5, r: wide ? -Math.PI / 2 : 0, s: Math.min(6, k * 1.01) }; }

export class DeckRoom {
  /** h: { name(): yours, done(made), won(): the cities whose sticker is yours [{ id, name }] } */
  constructor(h) {
    this.h = h; this.own = ownDeck(); stickers().catch(() => {}); document.head.append(el('style', { textContent: CSS })); this.at = -1; this.show = ''; this.fingers = new Map(); this.was = [];
    this.stage = el('div', { id: 'dkStage', tabIndex: 0 }, this.cv = el('canvas'), this.say = el('p', { id: 'dkSay' })); this.stage.setAttribute('aria-label', 'Your deck'); this.say.setAttribute('role', 'status');
    this.tools = el('div', { id: 'dkTools' }); this.file = el('input', { type: 'file', accept: 'image/*', hidden: true, id: 'dkFile' }); this.file.onchange = () => { const f = this.file.files[0]; this.file.value = ''; if (f) this.photo(f); };
    this.box = el('div', { id: 'deckRoom', className: 'modal hide' }, el('div', { className: 'glass' }, el('div', { id: 'dkTop' }, el('h2', { textContent: 'Your own deck' }), this.undoB = btn('Undo', () => this.undo(), { id: 'dkUndo' }), btn('Done', () => this.close(), { id: 'dkDone', className: 'btn go' })), this.stage, this.tools, this.file));
    this.box.setAttribute('role', 'dialog'); this.box.setAttribute('aria-label', 'Your own deck'); document.body.append(this.box);
    for (const n of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) this.stage.addEventListener(n, (e) => this.finger(e)); this.stage.addEventListener('wheel', (e) => { if (this.q) { e.preventDefault(); this.edit({ s: Math.min(6, Math.max(0.1, this.q.s * Math.exp(-e.deltaY * 0.0012))) }, 'wheel'); } }, { passive: false });
    this.stage.onkeydown = (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code]; if (!this.q || (!d && e.code !== 'Delete' && e.code !== 'Backspace')) return; e.preventDefault(); e.stopPropagation(); if (!d) return this.remove(); const [x, y] = this.lay ? [d[1], -d[0]] : d; this.edit({ x: this.q.x + x * 0.02, y: this.q.y + (y * 0.02) / TALL }, 'keys'); };
    this.press = (e) => { if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); this.close(); } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && e.target !== this.text) { e.preventDefault(); e.stopImmediatePropagation(); this.undo(); } }; this.box.addEventListener('keydown', (e) => e.stopPropagation());      // (heard before the game hears it: its Escape closes every page, and what you made would be lost)
    this.fit = new ResizeObserver(() => this.draw());
  }
  get on() { return !this.box.classList.contains('hide'); }
  get q() { return this.d && this.d.items[this.at] || null; }
  open() { const had = this.own.design; this.d = had ? structuredClone(had) : fresh(); this.made = !!had; this.was = []; this.same = ''; this.at = -1; this.show = had ? '' : 'base'; this.box.classList.remove('hide'); window.addEventListener('keydown', this.press, true); this.fit.observe(this.stage); this.own.load(this.d).then(() => this.draw()); if (document.fonts) document.fonts.load('700 20px "Chakra Petch"').then(() => this.draw()).catch(() => {}); this.bar(); this.tell(''); this.draw(); this.stage.focus({ preventScroll: true }); }
  close() {
    if (!this.on) return; const d = clean(this.d), touched = this.was.length > 0; if (touched && (!d || !this.own.keep(d))) return this.tell('There is no room on this device for that many photos. Take one off.');
    window.removeEventListener('keydown', this.press, true); this.fit.disconnect(); this.fingers.clear(); this.box.classList.add('hide'); this.h.done(touched || this.made);
  }
  tell(t) { this.say.textContent = t || (this.d.items.length ? (this.q ? 'Move it with one finger, two make it bigger and turn it.' : 'Choose a piece on the board to change it.') : 'The top is the nose. Put a photo, words or a sticker on it.'); }

  // ---- what you do to it ----
  /** Before a change: remember how it was. Changes of one kind in a row (a slider, a push) are one step back */
  note(kind = '') { if (kind && kind === this.same) return; this.same = kind; this.was.push(JSON.stringify({ d: this.d, at: this.at })); if (this.was.length > 40) this.was.shift(); this.undoB.disabled = false; }
  undo() { const q = this.was.pop(); if (!q) return; const { d, at } = JSON.parse(q); this.d = d; this.at = at; this.same = ''; this.own.load(d).then(() => this.draw()); this.bar(); this.tell(''); this.draw(); }
  edit(to, kind) { if (!this.q) return; this.note(kind + this.at); Object.assign(this.q, to); this.q.x = Math.min(1.1, Math.max(-0.1, this.q.x)); this.q.y = Math.min(1.02, Math.max(-0.02, this.q.y)); this.draw(); if (this.sliders) this.sliders(); }
  add(q) { if (this.d.items.length >= MOST.items) return this.tell(`That is ${MOST.items} pieces, as many as a deck can hold. Take one off first.`); this.note(); this.d.items.push({ x: 0.5, y: [0.5, 0.26, 0.74, 0.38, 0.62][this.d.items.filter((o) => o.k !== 'p').length % 5], r: 0, ...q }); this.at = this.d.items.length - 1; this.show = ''; this.bar(); this.tell(''); this.draw(); return true; }
  remove() { if (!this.q) return; this.note(); this.d.items.splice(this.at, 1); this.at = -1; this.bar(); this.tell(''); this.draw(); }
  async photo(f) {
    if (this.d.items.filter((q) => q.k === 'p').length >= MOST.photos) return this.tell(`${MOST.photos} photos are as many as a deck can hold. Take one off first.`);
    const p = await shrink(f); if (!p) return this.tell('That file is not a picture this device can read. Try another one.'); await this.own.load({ items: [{ k: 'p', src: p.src }] }); this.add({ k: 'p', ...p, s: 0.95, y: 0.5 });
  }

  // ---- fingers ----
  board(e) { const r = this.stage.getBoundingClientRect(), { k, ox, oy } = this.V, px = e.clientX - r.left - ox, py = e.clientY - r.top - oy; return this.lay ? [py / k, TALL - px / k] : [px / k, py / k]; }      // in widths of the board
  finger(e) {
    if (e.type === 'pointerdown') {
      if (this.fingers.size >= 2 || (e.pointerType === 'mouse' && e.button)) return; e.preventDefault(); this.stage.focus({ preventScroll: true }); try { this.stage.setPointerCapture(e.pointerId); } catch { /* gone again */ } const p = this.board(e);
      if (!this.fingers.size) { const i = hit(this.d, p[0], p[1] / TALL, this.wide); if (i !== this.at) { this.at = i; this.show = ''; this.bar(); this.tell(''); this.draw(); } this.same = ''; } this.fingers.set(e.pointerId, p); this.from = this.q && { q: { ...this.q }, at: [...this.fingers.values()] }; return;
    }
    if (!this.fingers.has(e.pointerId)) return;
    if (e.type !== 'pointermove') { this.fingers.delete(e.pointerId); this.from = this.q && { q: { ...this.q }, at: [...this.fingers.values()] }; return; }
    this.fingers.set(e.pointerId, this.board(e)); const F = this.from; if (!F || !this.q) return; const now = [...this.fingers.values()];
    if (now.length === 2) { const { x, y, s, r } = pinch(F.q, F.at, now); this.edit({ x, y, s, r }, 'push'); } else { const dx = now[0][0] - F.at[0][0], dy = now[0][1] - F.at[0][1]; if (Math.hypot(dx, dy) < 0.02 && this.same !== 'push' + this.at) return; let x = F.q.x + dx, y = F.q.y + dy / TALL; if (Math.abs(x - 0.5) < 0.03) x = 0.5; this.edit({ x, y }, 'push'); }
  }

  // ---- the buttons under it ----
  bar() {
    const q = this.q, rows = [], sw = (on, pick) => el('div', { className: 'dk-sw' }, ...COLORS.map((c) => { const b = btn('', () => pick(c), { className: c === on ? 'on' : '', title: c }); b.style.background = c; b.setAttribute('aria-label', 'Color ' + c); b.setAttribute('aria-pressed', c === on); return b; })); this.sliders = null; this.text = null; this.typing(false);
    if (q) {
      if (q.k === 't') { const t = this.text = el('input', { id: 'dkText', value: q.t, maxLength: MOST.text, autocomplete: 'off', enterKeyHint: 'done' }); t.setAttribute('aria-label', 'Your words'); if (matchMedia('(pointer:coarse)').matches) { t.onfocus = () => this.typing(true); t.onblur = () => this.typing(false); }      // (a phone's keyboard takes half the page: the board and the words get the rest)
        t.oninput = () => { this.edit({ t: t.value }, 'text'); }; t.onkeydown = (e) => { if (e.key === 'Enter') t.blur(); }; rows.push(t);
        rows.push(el('div', { className: 'dk-sw' }, ...FONTS.map((f, i) => { const b = btn(FONT_NAMES[i], () => { this.edit({ f: i }, ''); this.bar(); }, { className: 'txt' + (q.f === i ? ' on' : '') }); b.style.fontFamily = f[0]; b.style.fontWeight = f[1]; return b; }))); }
      if (q.k !== 'p' && q.k !== 'c') rows.push(sw(q.c, (c) => { this.edit({ c }, ''); this.bar(); }));
      const size = el('input', { type: 'range', min: -100, max: 78, id: 'dkSize' }), turn = el('input', { type: 'range', min: -180, max: 180, id: 'dkTurn' }); this.sliders = () => { const q = this.q; if (!q) return; size.value = Math.round(Math.log10(q.s) * 100); turn.value = Math.round((q.r * 180) / Math.PI); }; this.sliders(); size.setAttribute('aria-label', 'Size'); turn.setAttribute('aria-label', 'Turn');
      size.oninput = () => this.edit({ s: 10 ** (size.value / 100) }, 'size'); turn.oninput = () => { let a = +turn.value; for (const n of [-180, -90, 0, 90, 180]) if (Math.abs(a - n) < 5) a = n; this.edit({ r: (a * Math.PI) / 180 }, 'turn'); };
      rows.push(el('div', { className: 'dk-row' }, el('span', { textContent: 'Size' }), size, el('span', { textContent: 'Turn' }), turn));
      rows.push(el('div', { className: 'dk-do' }, ...(q.k === 'p' ? [btn('Fill the deck', () => { const { x, y, s, r } = filling(this.q); this.edit({ x, y, s, r }, ''); }, { id: 'dkFill' })] : []), btn('To the front', () => { this.note(); this.d.items.push(...this.d.items.splice(this.at, 1)); this.at = this.d.items.length - 1; this.draw(); }, { id: 'dkFront' }), btn('Take off', () => this.remove(), { id: 'dkOff' })));
    } else if (this.show === 'base') rows.push(sw(this.d.base, (c) => { this.note('base'); this.d.base = c; this.bar(); this.draw(); }), el('div', { className: 'dk-do' }, btn(this.d.fade ? 'One color' : 'Fade into another color', () => { this.note(); const i = COLORS.indexOf(this.d.base); this.d.fade = this.d.fade ? '' : COLORS[(i + 1 + Math.floor(Math.random() * (COLORS.length - 1))) % COLORS.length]; this.bar(); this.draw(); }, { id: 'dkFade' })));
    else if (this.show === 'art') rows.push(el('div', { className: 'dk-sw' }, ...Object.entries(ART).map(([a, d]) => { const b = btn('', () => this.add({ k: 'a', a, c: '#ffffff', s: a === 'band' || a === 'check' ? 1 : 0.7 }), { className: 'art', title: ART_NAMES[a] }); b.dataset.art = a; b.setAttribute('aria-label', ART_NAMES[a]); b.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><path fill-rule="evenodd" d="${d}"/></svg>`; return b; })), this.cities());
    const tab = (id, name, fn) => btn(name, fn, { id, className: 'btn' + ((id === 'dkColor' && this.show === 'base') || (id === 'dkArt' && this.show === 'art') ? ' on' : '') }), open = (w) => () => { this.at = -1; this.show = this.show === w ? '' : w; this.bar(); this.tell(''); this.draw(); };
    rows.push(el('div', { className: 'dk-add' }, tab('dkPhoto', 'Photo', () => this.file.click()), tab('dkWords', 'Words', () => { if (this.add({ k: 't', t: String(this.h.name() || 'Kickline').slice(0, MOST.text), f: 0, c: '#ffffff', s: 1.3, r: -Math.PI / 2 })) this.text.select(); }), tab('dkArt', 'Sticker', open('art')), tab('dkColor', 'Color', open('base'))));
    this.tools.replaceChildren(...rows); this.undoB.disabled = !this.was.length;
  }

  // the stickers of cities: those you have won from the locals (bets.js), or how to get one
  cities() {
    const W = this.h.won ? this.h.won() : []; if (!W.length) return el('p', { className: 'dk-tip', textContent: 'Win the locals\' three bets at a real park, and its city\'s sticker is here too.' });
    return el('div', { className: 'dk-sw', id: 'dkCities' }, ...W.map(({ id, name }) => { const b = btn('', () => this.add({ k: 'c', a: id, s: 0.9 }), { className: 'art city', title: name }); b.dataset.city = id; b.setAttribute('aria-label', `${name} sticker`); b.innerHTML = stickerSVG(id); return b; }));
  }

  // (drawn for its new room right away: on a phone with much to do the observer's word of it came late, or not at all)
  typing(on) { if (this.box.classList.contains('typing') === on) return; this.box.classList.toggle('typing', on); this.draw(); }

  // ---- the picture ----
  get wide() { return (this._w ||= wideBy(this.cv.getContext('2d'))); }
  draw() {
    const r = this.stage.getBoundingClientRect(), dpr = Math.min(3, devicePixelRatio || 1), W = Math.round(r.width * dpr), H = Math.round(r.height * dpr); if (!(W > 20 && H > 20) || !this.d) return; if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; }
    this.lay = r.width > r.height * 1.25; const long = this.lay ? r.width : r.height, over = this.lay ? r.height : r.width, k = Math.min((long - 46) / TALL, over - (this.lay ? 40 : 56), 260), a = k * TALL; this.V = this.lay ? { k, ox: (r.width - a) / 2, oy: (r.height - 24 - k) / 2 } : { k, ox: (r.width - k) / 2, oy: Math.max(6, (r.height - 30 - a) / 2) };
    const g = this.cv.getContext('2d'), full = (this._f ||= el('canvas', { width: SIZE.w * 2, height: SIZE.h * 2 })); paint(full.getContext('2d'), full.width, full.height, this.d, this.own.pictures);
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, r.width, r.height); g.translate(this.V.ox, this.V.oy); if (this.lay) { g.translate(a, 0); g.rotate(Math.PI / 2); }
    const shape = new Path2D(); shape.roundRect(0, 0, k, a, k * 0.5); g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 26; g.shadowOffsetY = 10; g.fillStyle = '#000'; g.fill(shape); g.restore(); g.save(); g.clip(shape); g.drawImage(full, 0, 0, k, a);
    const q = this.q; for (const y of [0.16, 0.84]) for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.fillStyle = 'rgba(20,22,34,.75)'; g.beginPath(); g.arc(k * (0.5 + i * 0.093), a * y + j * k * 0.122, k * 0.022, 0, 7); g.fill(); } g.restore();      // (the trucks' bolts: where they will be)
    if (q) { const [w, h] = boxOf(q, this.wide); g.save(); g.translate(q.x * k, q.y * a); g.rotate(q.r); g.lineWidth = 2; g.strokeStyle = 'rgba(10,12,30,.7)'; g.strokeRect((-w / 2) * k - 4, (-h / 2) * k - 4, w * k + 8, h * k + 8); g.strokeStyle = '#c8ff2e'; g.setLineDash([7, 5]); g.strokeRect((-w / 2) * k - 4, (-h / 2) * k - 4, w * k + 8, h * k + 8); g.restore(); }
  }
}
