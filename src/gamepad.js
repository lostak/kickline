// A gamepad, all of it: riding, the park, the menus, what it is called in every hint, and what you feel in it. Buttons
// that do what a key does simply are that key (keymap.js knows the names), so nothing works differently on one.
// Pure but for the two that say so: tests/gamepad.accuracy.test.js, tests/browser/gamepad.smoke.mjs.
import { diagOf } from './tricks.js';

export const GP = { dead: 0.16, curve: 1.4, dir: 0.5, diag: 0.4, active: 0.35, first: 0.42, again: 0.13, look: 2.6 };
// the standard gamepad: 0 bottom, 1 right, 2 left, 3 top, 4 5 bumpers, 6 7 triggers, 8 View, 9 Menu, 10 11 sticks pressed, 12-15 cross
const TRICK = { 2: 'flip', 1: 'shove', 3: 'special', 5: 'grab', 7: 'grab' };
/** What a button is while you skate: a key of the game's */
export const PARK = { 12: 'KeyV', 13: 'KeyB', 14: 'KeyR', 15: 'KeyE', 11: 'KeyC', 8: 'KeyX', 9: 'KeyH' };
/** ...and while you build, or watch a replay */
export const BUILD = { 0: 'Space', 1: 'KeyL', 2: 'KeyJ', 3: 'KeyI', 5: 'KeyK', 7: 'KeyK', 9: 'Escape', 11: 'KeyC' };
export const WATCH = { 1: 'Escape', 9: 'Escape', 11: 'KeyC', 15: 'KeyE' };

/** A stick without the play in its middle, finer near it: [x, y], each -1..1 */
export function stickOf(x = 0, y = 0) { const l = Math.hypot(x, y); if (!(l > GP.dead)) return [0, 0]; const k = Math.pow(Math.min(1, (l - GP.dead) / (1 - GP.dead)), GP.curve) / l; return [x * k, y * k]; }
const downOf = (p, i) => { const b = p.buttons[i]; return !!b && (b.pressed || b.value > 0.45); };
/** One look at it. was: what the last look gave. `fresh` = buttons that went down since */
export function readPad(p, was = null) {
  const raw = [p.axes[0] || 0, p.axes[1] || 0], [x, y] = stickOf(...raw), [lx, ly] = stickOf(p.axes[2], p.axes[3]), down = []; for (let i = 0; i < 16; i++) if (downOf(p, i)) down.push(i);
  const fresh = was ? down.filter((i) => !was.down.includes(i)) : [], far = Math.hypot(...raw);
  return { x, y, raw, lx, ly, down, fresh, moved: fresh.length > 0 || far > GP.active || Math.hypot(p.axes[2] || 0, p.axes[3] || 0) > GP.active };
}
/** What it asks of the skater, in the words of physics.js */
export function ridePad(r) {
  const [x, y] = r.raw, is = (i) => r.down.includes(i), far = Math.hypot(x, y);
  return { steer: r.x, push: y < -0.5, brake: y > 0.5, ollie: is(0), slide: is(4) || is(6), grab: is(5) || is(7), special: is(3),
    dir: far > GP.dir ? (Math.abs(x) > Math.abs(y) ? (x > 0 ? 'r' : 'l') : y < 0 ? 'u' : 'd') : 'n', diag: Math.abs(x) > GP.diag && Math.abs(y) > GP.diag ? diagOf(y < 0, y > 0, x < 0, x > 0) : null, edges: r.fresh.filter((i) => TRICK[i]).map((i) => TRICK[i]) };
}
/** Which way a menu is asked to go now: 'u' 'd' 'l' 'r' or '', the first press at once and then again and again while it is held. st is kept between looks */
export function stepOf(r, st, t) {
  const [x, y] = r.raw, d = r.down.includes(12) ? 'u' : r.down.includes(13) ? 'd' : r.down.includes(14) ? 'l' : r.down.includes(15) ? 'r' : Math.hypot(x, y) > 0.6 ? (Math.abs(x) > Math.abs(y) ? (x > 0 ? 'r' : 'l') : y < 0 ? 'u' : 'd') : '';
  if (d !== st.d) { st.d = d; st.at = t + GP.first; return d; } if (d && t >= st.at) { st.at = t + GP.again; return d; } return '';
}
/** The next one in that direction: index into rects ({ x, y, w, h }), -1 for none. What lies straight that way wins over what is nearer but aside, and left and right stay in their row while it has more */
export function nextIn(rects, from, d) {
  if (from < 0 || !rects[from]) return rects.length ? 0 : -1; const a = rects[from], flat = d === 'l' || d === 'r', s = d === 'r' || d === 'd' ? 1 : -1; let best = -1, least = Infinity;
  rects.forEach((b, i) => {
    if (i === from) return; const gap = flat ? (s > 0 ? b.x - (a.x + a.w) : a.x - (b.x + b.w)) : s > 0 ? b.y - (a.y + a.h) : a.y - (b.y + b.h), mid = flat ? (b.x + b.w / 2 - a.x - a.w / 2) * s : (b.y + b.h / 2 - a.y - a.h / 2) * s; if (gap < -4 || mid <= 1) return;
    const off = flat ? Math.max(0, b.y - (a.y + a.h), a.y - (b.y + b.h)) : Math.max(0, b.x - (a.x + a.w), a.x - (b.x + b.w)), side = flat ? Math.abs(b.y + b.h / 2 - a.y - a.h / 2) : Math.abs(b.x - a.x), m = Math.max(0, gap) + off * 3 + side * 0.2 + (flat && off ? 1e4 : 0); if (m < least) { least = m; best = i; }
  }); return best;
}

// ---------------- what its buttons are called ----------------
const SETS = {
  xbox: { b: ['A', 'B', 'X', 'Y'], lb: 'LB', rb: 'RB', view: 'View', menu: 'Menu', r3: 'right stick in' },
  sony: { b: ['✕', '○', '□', '△'], lb: 'L1', rb: 'R1', view: 'Create', menu: 'Options', r3: 'R3' },
  nintendo: { b: ['B', 'A', 'Y', 'X'], lb: 'L', rb: 'R', view: '−', menu: '+', r3: 'right stick in' },
};
export const makeOf = (id = '') => (/054c|dual(sense|shock)|playstation|^wireless controller/i.test(id) ? 'sony' : /057e|nintendo|pro controller|joy-?con/i.test(id) ? 'nintendo' : 'xbox');
/** The game's keys as buttons of this make, for keymap.js */
export function namesOf(make) {
  const s = SETS[make] || SETS.xbox, w = 'stick '; return { Space: s.b[0], L: s.b[1], J: s.b[2], I: s.b[3], K: s.rb, F: s.lb, W: `${w}up`, S: `${w}down`, A: `${w}left`, D: `${w}right`, 'W+A': `${w}up-left`, 'W+D': `${w}up-right`, 'S+A': `${w}down-left`, 'S+D': `${w}down-right`, WASD: 'stick', V: 'D-pad up', B: 'D-pad down', R: 'D-pad left', E: 'D-pad right', C: s.r3, X: s.view, H: s.menu, Esc: s.menu };
}

// ---------------- what you feel ----------------
/** A buzz of buzz.js (ms, or [on, off, on]) for the two motors: the heavy one for what hits, the light one for what ticks */
export function rumbleOf(p) { const a = [].concat(p), on = Math.max(...a.filter((_, i) => i % 2 === 0)), k = Math.min(1, on / 46); return { duration: Math.round(Math.max(30, a.reduce((x, y) => x + y, 0) * 1.6)), strongMagnitude: on < 12 ? 0 : Math.round(k * k * 100) / 100, weakMagnitude: Math.round(Math.min(1, 0.15 + k * 0.7) * 100) / 100 }; }
/** (this one shakes it) */
export function rumble(pad, p) { const m = pad && pad.vibrationActuator; if (m && m.playEffect) try { const r = m.playEffect('dual-rumble', rumbleOf(p)); if (r && r.catch) r.catch(() => {}); } catch { /* none in this one */ } }

// ---------------- the menus ----------------
/** (this one touches the page) The buttons of the card that is open, or of the page: go(d) moves to the next, press() presses it, scroll(y) */
export class PadMenu {
  constructor(doc, root) { this.doc = doc; this.root = root; }
  all() { const r = this.root(); return r ? [...r.querySelectorAll('button, input, select, a[href], [tabindex="0"]')].filter((e) => !e.disabled && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden') : []; }
  get at() { const a = this.doc.activeElement, r = this.root(); return a && r && r.contains(a) && a !== this.doc.body ? a : null; }
  go(d) {
    const at = this.at; if (at && at.type === 'range' && (d === 'l' || d === 'r')) { const k = Number(at.step) || 1, q = Math.max(k, (at.max - at.min) / 20); at.value = Number(at.value) + (d === 'r' ? q : -q); at.dispatchEvent(new Event('input', { bubbles: true })); return at; }
    const L = this.all(), i = nextIn(L.map((e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }), L.indexOf(at), d); if (i < 0) return at; L[i].focus({ preventScroll: true }); L[i].scrollIntoView({ block: 'nearest', inline: 'nearest' }); return L[i];
  }
  press() { const a = this.at; if (!a) return this.go('d'); if (a.tagName === 'SELECT') { a.selectedIndex = (a.selectedIndex + 1) % a.options.length; a.dispatchEvent(new Event('input', { bubbles: true })); a.dispatchEvent(new Event('change', { bubbles: true })); } else a.click(); return a; }
  /** the box that the one in focus stands in; with none, the tallest of those that have more than they show */
  box() {
    const r = this.root(); if (!r) return null; const more = (e) => e.scrollHeight > e.clientHeight + 2 && e.clientHeight > 40 && /auto|scroll/.test(getComputedStyle(e).overflowY);
    for (let e = this.at; e && e !== r.parentElement; e = e.parentElement) if (more(e)) return e;
    return [r, ...r.querySelectorAll('*')].filter((e) => more(e) && e.getClientRects().length).sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth)[0] || null;
  }
  scroll(y) { if (!y) return; const t = performance.now(); if (!this.on || !this.on.isConnected || t - (this.when || 0) > 250) this.on = this.box(); this.when = t; if (this.on) this.on.scrollTop += y; }      // (looked for once a push of the stick)
}
