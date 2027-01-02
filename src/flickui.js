// The names round your thumb while you hold OLLIE (flick.js): what each way would do from here. They come when you hold still
// for a moment, change as you pull back, and the one you flick stays a blink longer. Never in the way of a touch.
import { around, nearWay } from './flick.js';

const AT = { r: [1, 0], ur: [0.86, 0.72], u: [0, 1.12], ul: [-0.86, 0.72], l: [-1, 0], dl: [-0.86, -0.62], d: [0, -1], dr: [0.86, -0.62] };
const CSS = `#flk{position:fixed;inset:0;pointer-events:none;z-index:30;opacity:0;transition:opacity .12s}#flk.on{opacity:1}#flk span{position:absolute;left:0;top:0;padding:3px 9px;border-radius:12px;background:rgba(12,14,32,.82);color:#fff;font:600 13px "Chakra Petch",sans-serif;white-space:nowrap;border:1px solid rgba(200,255,46,.45)}body.naming #tbtns button:not(.ol){opacity:.22;transition:opacity .12s}#flk span.hit{background:#c8ff2e;color:#14160a}`;
/** Where each name goes round a thumb at x, y: { way: [left, top] } for boxes of { way: [w, h] }, all inside view { w, h, t, r, b, l } and none on another */
export function roundThumb(x, y, sizes, view, R = 74) {
  const out = {}, put = [], m = 6, side = x > view.w / 2 ? -1 : 1, low = view.h - view.b - m, hit = (a, b) => a[0] < b[0] + b[2] + 3 && a[0] + a[2] + 3 > b[0] && a[1] < b[1] + b[3] + 3 && a[1] + a[3] + 3 > b[1];
  // (from the top down, the one by the edge of the screen first; whoever comes on top of another takes the nearest free place, up, down or
  // in toward the middle of the screen)
  for (const way of Object.keys(sizes).sort((a, b) => AT[b][1] - AT[a][1] || (AT[a][0] - AT[b][0]) * side)) {
    const [w, h] = sizes[way], [u, v] = AT[way], cx = x + u * R + (u > 0.1 ? w / 2 - 10 : u < -0.1 ? 10 - w / 2 : 0), b = [Math.min(view.w - view.r - m - w, Math.max(view.l + m, cx - w / 2)), Math.min(low - h, Math.max(view.t + m, y - v * R - h / 2)), w, h];
    let best = Infinity, at = null; if (put.some((p) => hit(b, p))) for (let i = 0; i <= 30; i++) for (let j = -22; j <= 22; j++) {
      const c = i * 0.75 + Math.abs(j) + (j * v > 0 ? 0.5 : 0), q = [b[0] + side * i * 6, b[1] + j * 6, w, h]; if (c < best && q[0] >= view.l + m && q[0] + w <= view.w - view.r - m && q[1] >= view.t + m && q[1] + h <= low && !put.some((p) => hit(q, p))) { best = c; at = q; }
    } if (at) { b[0] = at[0]; b[1] = at[1]; }
    put.push(b); out[way] = [b[0], b[1]];
  } return out;
}
export class Names {
  constructor() { const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); this.el = document.createElement('div'); this.el.id = 'flk'; this.el.setAttribute('aria-hidden', 'true'); document.body.append(this.el); this.key = ''; this.off = 0; }
  show(x, y, foot, k, view) {
    const key = `${foot} ${Math.round(x / 6)} ${Math.round(y / 6)}`; if (key !== this.key) {
      this.key = key; const L = around(foot); this.el.replaceChildren(...L.map(({ way, name }) => { const e = document.createElement('span'); e.textContent = name.replace(/^Nollie (?=.)/, 'N. ').replace('Frontside', 'FS'); e.dataset.way = way; return e; }));
      const E = [...this.el.children], at = roundThumb(x, y, Object.fromEntries(E.map((e) => [e.dataset.way, [e.offsetWidth, e.offsetHeight]])), view, 74 * k); for (const e of E) e.style.transform = `translate(${at[e.dataset.way][0].toFixed(0)}px,${at[e.dataset.way][1].toFixed(0)}px)`;
    } clearTimeout(this.off); this.off = 0; this.el.classList.add('on'); document.body.classList.add('naming');
  }
  /** let go: f: the flick it was, or null */
  hide(f = null) {
    if (!this.key) return; const way = f && nearWay(f.foot, f.x, f.y); for (const e of this.el.children) e.classList.toggle('hit', e.dataset.way === way); const go = () => { this.el.classList.remove('on'); document.body.classList.remove('naming'); this.key = ''; this.off = 0; }; if (!way) go(); else if (!this.off) this.off = setTimeout(go, 260);
  }
}
