// Puts the phone's stick and buttons where you want them (pads.js says where there is room), and the page to do it on:
// drag each one, make them bigger or fainter, swap the sides, let the stick come to your thumb. Fetched when somebody has
// moved something or wants to (main.js). tests/browser/pads.smoke.mjs.
import { PIECES, PAD, PLAIN, cleanPads, mostSize, settle, placeAll, areaOf, under } from './pads.js';

const CSS = `
#padRoom{display:block;padding:0;background:none;z-index:62;touch-action:none;user-select:none;-webkit-user-select:none}
#padRoom .glass{position:absolute;top:calc(6px + var(--sat));left:50%;transform:translateX(-50%);width:min(560px,calc(100% - 16px - var(--sal) - var(--sar)));max-height:none;box-sizing:border-box;padding:8px 12px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px 10px;background:#14172f}
#padRoom p{grid-column:1/-1;margin:0;font-size:14px;line-height:1.3}#padRoom label{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:8px;font-size:13px;min-height:36px}#padRoom input{width:100%;min-width:0;margin:0;accent-color:var(--lime)}#padRoom .btn{min-height:44px;margin:0;padding:0 8px;font-size:14px}#padRoom [aria-pressed=true]{border-color:var(--lime);color:var(--lime)}
@media(max-height:500px){#padRoom .glass{width:min(700px,calc(100% - 16px - var(--sal) - var(--sar)));grid-template-columns:repeat(4,minmax(0,1fr));padding:6px 10px}#padRoom p{display:none}#padRoom label{grid-column:span 2}}
body.arranging #c{opacity:.45}body.arranging #touch{z-index:61;display:block!important}body.arranging #stick,body.arranging #tbtns,body.arranging #tbtns button{pointer-events:none!important}body.arranging #stick,body.arranging #tbtns button{outline:2px dashed rgba(255,255,255,.55);outline-offset:3px}body.arranging #touch .held{outline:3px solid var(--lime)}body.arranging #hud>:not(#tools),body.arranging #map,body.arranging #globe{visibility:hidden}`;
const el = (tag, o = {}, ...kids) => { const e = Object.assign(document.createElement(tag), o); for (const k of kids) e.append(k); return e; }, $ = (id) => document.getElementById(id);

export class PadRoom {
  /** h: { kept(): what is kept, keep(pads), playing(): in the game, teaching(): the tutorial is on, still(): nothing may be steered now, closed() } */
  constructor(h) {
    this.h = h; this.p = cleanPads(h.kept()); document.head.append(el('style', { textContent: CSS })); addEventListener('resize', () => requestAnimationFrame(() => this.lay())); this.thumb();
  }
  el(k) { return k === 'stick' ? $('stick') : document.querySelector(`#tbtns [data-k="${k}"]`); }
  get way() { return innerWidth > innerHeight ? 'side' : 'up'; }
  view() { const s = getComputedStyle(document.documentElement), v = (n) => parseFloat(s.getPropertyValue(n)) || 0; return { w: innerWidth, h: innerHeight, t: v('--sat'), b: v('--sab'), l: v('--sal'), r: v('--sar') }; }
  /** Everything to its place: as it was kept, or as it comes while you are taught */
  lay() {
    const p = this.h.teaching() && !this.room ? PLAIN : this.p, B = document.body, st = $('touch').style, hidden = $('touch').classList.contains('hide') && !this.room; B.classList.toggle('lefty', p.lefty); st.setProperty('--psee', this.room ? Math.max(0.55, p.see) : p.see); for (const k of PIECES) this.el(k).style.translate = '';
    st.setProperty('--pu', p.size); if (hidden) return; this.most = this.biggest(); if (p.size > this.most) st.setProperty('--pu', this.most);
    const moved = p[this.way]; this.base = this.rects(); if (!Object.keys(moved).length) { this.at = placeAll(this.base, {}, areaOf(this.view())); return; }
    this.at = placeAll(this.base, moved, areaOf(this.view()), this.solid()); this.put();
  }
  put() { for (const k of PIECES) { const [x, y] = this.at[k] || [0, 0]; this.el(k).style.translate = x || y ? `${x.toFixed(1)}px ${y.toFixed(1)}px` : ''; } }
  rects() { const out = {}; for (const k of PIECES) { const r = this.el(k).getBoundingClientRect(); if (r.width) out[k] = { x: r.left, y: r.top, w: r.width, h: r.height }; } return out; }
  /** What else is there to keep clear of: the tools at the side */
  solid() { return [...document.querySelectorAll('#tools > button')].map((b) => b.getBoundingClientRect()).filter((r) => r.width).map((r) => ({ x: r.left, y: r.top, w: r.width, h: r.height })); }
  biggest() {
    const st = $('touch').style, was = st.getPropertyValue('--pu'); st.setProperty('--pu', 1); const r = this.rects(), v = this.view(), all = ['flip', 'shove', 'special', 'ollie'].map((k) => r[k]), a = Math.min(...all.map((q) => q.x)), z = Math.max(...all.map((q) => q.x + q.w)); st.setProperty('--pu', was);
    const S = r.stick, far = S.x < a ? [S.x, z] : [a, S.x + S.w]; return Math.max(1, Math.min(mostSize(v.w, S.w + z - a, far[0] + v.w - far[1] + PAD.gap + 18), (v.h - v.t - v.b - 132) / 168));       // (and three rows of buttons under the page's card)       // (the edges they keep now, and a gap between the two)
  }
  // ---- a stick that comes to the thumb: a finger on the open picture on that side, and the stick is under it until you let go
  thumb() {
    const S = $('stick'); let id = null; const back = (e) => { if (e.pointerId !== id) return; id = null; this.put(); };
    addEventListener('pointerdown', (e) => {
      if (!this.p.float || id !== null || e.pointerType === 'mouse' || !e.target || e.target.id !== 'c' || this.h.still() || !S.offsetParent || e.clientY < innerHeight * 0.4 || (e.clientX < innerWidth / 2) === this.p.lefty) return;
      e.stopPropagation(); e.preventDefault(); if (!this.at || !this.base) this.lay(); const b = this.base.stick, [x, y] = under(e.clientX, e.clientY, b.w, this.view()); id = e.pointerId; S.style.translate = `${x - b.x - b.w / 2}px ${y - b.y - b.h / 2}px`;
      S.dispatchEvent(new PointerEvent('pointerdown', { pointerId: id, clientX: e.clientX, clientY: e.clientY, pointerType: e.pointerType, isPrimary: e.isPrimary }));
    }, true); for (const n of ['pointerup', 'pointercancel']) S.addEventListener(n, back);
  }
  // ---- the page to do it on
  open() {
    if (!this.room) this.make(); const r = this.room; r.classList.remove('hide'); this.on = true; this.was = $('touch').classList.contains('hide'); $('touch').classList.remove('hide'); document.body.classList.add('arranging'); this.lay(); this.show();
  }
  make() {
    const b = (text, id, fn) => { const q = el('button', { type: 'button', className: 'btn', textContent: text, id }); q.onclick = fn; return q; }, slide = (text, id, a, z, fn) => { const i = el('input', { type: 'range', id, min: a, max: z, step: 0.01 }); i.oninput = () => { fn(Number(i.value)); this.lay(); this.save(); }; return [el('label', {}, el('span', { textContent: text }), i), i]; };
    const [size, si] = slide('Size', 'pdSize', PAD.least, PAD.most, (v) => { this.p.size = v; }), [see, ei] = slide('Visible', 'pdSee', PAD.seeLeast, 1, (v) => { this.p.see = v; }); this.si = si; this.ei = ei;
    this.left = b('Left-handed', 'pdLeft', () => { this.p.lefty = !this.p.lefty; this.p.up = {}; this.p.side = {}; this.lay(); this.save(); this.show(); }); this.flo = b('Stick at my thumb', 'pdFloat', () => { this.p.float = !this.p.float; this.save(); this.show(); });
    this.room = el('div', { id: 'padRoom', className: 'modal hide' }, el('div', { className: 'glass' }, el('p', { textContent: 'Drag the stick and the buttons to where your thumbs are. Upright and sideways are kept apart.' }), size, see, this.left, this.flo, b('As it came', 'pdReset', () => { this.p = cleanPads(null); this.lay(); this.save(); this.show(); }), b('Done', 'pdDone', () => this.close())));
    this.room.querySelector('#pdDone').classList.add('go'); this.room.setAttribute('role', 'dialog'); this.room.setAttribute('aria-label', 'Arrange the buttons'); document.body.append(this.room);
    new MutationObserver(() => { if (this.on && this.room.classList.contains('hide')) this.close(); }).observe(this.room, { attributes: true, attributeFilter: ['class'] });
    let d = null; const R = this.room;
    R.addEventListener('pointerdown', (e) => {
      if (e.target !== R) return; const at = this.rects(); let best = null, far = 22; for (const k of PIECES) { const q = at[k]; if (!q) continue; const x = Math.max(q.x - e.clientX, 0, e.clientX - q.x - q.w), y = Math.max(q.y - e.clientY, 0, e.clientY - q.y - q.h), m = Math.hypot(x, y); if (m < far) { far = m; best = k; } }
      if (!best) return; R.setPointerCapture(e.pointerId); d = { k: best, x: e.clientX, y: e.clientY, from: this.at[best] || [0, 0] }; this.el(best).classList.add('held');
    });
    const move = (e) => { if (!d) return; const b = this.base[d.k], A = areaOf(this.view()), q = settle({ ...b, x: b.x + d.from[0] + e.clientX - d.x, y: b.y + d.from[1] + e.clientY - d.y }, A, []); this.at[d.k] = [q.x - b.x, q.y - b.y]; this.put(); }; R.addEventListener('pointermove', move);
    const up = (e) => {
      if (!d) return; if (e.type === 'pointerup') move(e);               // (a slow phone skips the last steps of a drag)
      const k = d.k, b = this.base[k], m = this.at[k]; this.el(k).classList.remove('held'); d = null; const rest = this.rects(), solid = [...this.solid(), ...PIECES.filter((q) => q !== k && rest[q]).map((q) => rest[q])], q = settle({ ...b, x: b.x + m[0], y: b.y + m[1] }, areaOf(this.view()), solid);
      // where every piece is now is what is kept: the next one that moves pushes none of them about
      this.at[k] = q ? [q.x - b.x, q.y - b.y] : [0, 0]; const W = this.p[this.way]; for (const n of PIECES) { const a = this.at[n]; if (a && (Math.abs(a[0]) > 1 || Math.abs(a[1]) > 1)) W[n] = a.map(Math.round); else delete W[n]; } this.lay(); this.save();
    };
    for (const n of ['pointerup', 'pointercancel']) R.addEventListener(n, up);
  }
  show() { this.si.max = this.most; this.si.value = Math.min(this.p.size, this.most); this.ei.value = this.p.see; this.left.setAttribute('aria-pressed', this.p.lefty); this.flo.setAttribute('aria-pressed', this.p.float); }
  save() { this.h.keep(cleanPads(this.p)); }
  close() { if (!this.on) return; this.on = false; this.room.classList.add('hide'); document.body.classList.remove('arranging'); if (this.was) $('touch').classList.add('hide'); this.room.remove(); this.room = null; this.lay(); this.h.closed(); }
}
