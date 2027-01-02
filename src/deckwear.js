// The underside of a board tells what it has been through: a boardslide draws lines across its middle, a noseslide across the nose, a crooked grind along it, and the tail is worn
// round by every ollie. First the picture is scratched, then the wood comes through. Kept on this device for each deck you own; a new board of the same kind is a tap away in the
// Locker. Pure planning (tests/deckwear.accuracy.test.js): which lines there are after so much of what. deckface.js draws them on the picture.
// Places as on the picture: x 0..1 across, y 0..1 from the nose to the tail.
import { DECK, TRUCK } from './board.js';

const TRUCK_AT = (1 - TRUCK.Z / DECK.L) / 2;      // y of the front truck; the other stands as far from the tail
// at, to: between which y it is worn; x: round which x, `wide` to each side; along: lines along the board, not across; most: lines when it is worn through; half: seconds of it for half of them
export const ZONES = {
  nose: { at: 0.025, to: TRUCK_AT - 0.04, x: 0.5, wide: 0.5, most: 70, half: 30 },
  mid: { at: TRUCK_AT + 0.09, to: 1 - TRUCK_AT - 0.09, x: 0.5, wide: 0.5, most: 120, half: 30 },
  tail: { at: 1 - TRUCK_AT + 0.04, to: 0.975, x: 0.5, wide: 0.5, most: 70, half: 30 },
  crook: { at: 0.03, to: TRUCK_AT + 0.02, x: 0.24, wide: 0.16, along: true, most: 46, half: 25 },
  edge: { at: TRUCK_AT + 0.08, to: 1 - TRUCK_AT - 0.06, x: 0.84, wide: 0.1, along: true, most: 40, half: 25 },
  pop: { at: 0.965, to: 0.998, x: 0.5, wide: 0.34, most: 40, half: 60 },
};
// what wears what. Nothing for what stands on its trucks alone, or on the other side of the board (a darkslide), or on its edge (a primo)
const WEARS = {
  Boardslide: 'mid', Lipslide: 'mid', Noseslide: 'nose', Tailslide: 'tail', Bluntslide: 'tail', 'Crooked Grind': 'crook', Overcrook: 'crook', 'Smith Grind': 'edge', 'Feeble Grind': 'edge', Hurricane: 'edge',
  'Rock to Fakie': 'mid', Disaster: 'mid', 'Nose Stall': 'nose', 'Tail Stall': 'tail', 'Blunt to Fakie': 'tail', 'Coping Slide': 'mid',
};
export const POP = 0.5;      // s of wear of an ollie, at the end of the tail
/** Where a grind, a slide or a stall wears the board: a zone, or '' */
const wearOf = (n) => (Object.hasOwn(WEARS, n) ? WEARS[n] : '');
export const wornBy = (name) => wearOf(String(name || '')) || wearOf(String(name || '').replace(/^(Coping|Slappy) /, ''));
/** How many lines there are after so many seconds: never fewer than before, and never more than `most` */
export const linesOf = (zone, secs) => { const z = ZONES[zone]; return z && secs > 0 ? Math.min(z.most, Math.ceil(z.most * (1 - 0.5 ** (secs / z.half)))) : 0; };

const rnd = (seed) => { let s = (seed * 2654435761) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const ID = Object.fromEntries(Object.keys(ZONES).map((k, i) => [k, i + 1]));
/** The i-th line of a zone, the same every time: { x0, y0, x1, y1, w: how thick, in widths of the board, deep: 0 a scratch in the paint .. 1 down to the wood, dark } */
export function line(zone, i) {
  const z = ZONES[zone], r = rnd(ID[zone] * 1009 + i), mid = (z.at + z.to) / 2, half = (z.to - z.at) / 2;
  const deep = Math.min(1, Math.max(0, i / z.most * 1.1 + (r() - 0.5) * 0.5)), dark = r() < 0.16, bell = (r() + r() + r()) / 1.5 - 1;
  if (z.along) { const len = half * (0.35 + r() * 0.9), y = mid + (r() * 2 - 1) * (half - Math.min(half, len)), x = z.x + bell * z.wide, lean = (r() - 0.5) * 0.05; return { x0: x - lean, y0: Math.max(z.at, y - len), x1: x + lean, y1: Math.min(z.to, y + len), w: 0.008 + deep * 0.02 * r(), deep, dark }; }
  const y = mid + bell * half, len = z.wide * (0.3 + r() * 0.75), x = z.x + (r() * 2 - 1) * (z.wide - Math.min(z.wide, len)), lean = (r() - 0.5) * Math.min(0.012, half * 0.3), at = (v) => Math.min(z.to, Math.max(z.at, v));
  return { x0: Math.max(z.x - z.wide, x - len), y0: at(y - lean), x1: Math.min(z.x + z.wide, x + len), y1: at(y + lean), w: 0.008 + deep * 0.034 * r(), deep, dark };
}
/** Everything there is to draw on a deck worn so much */
export function lines(worn) { const out = []; for (const k of Object.keys(ZONES)) for (let i = 0, n = linesOf(k, worn && worn[k]); i < n; i++) out.push(line(k, i)); return out; }
/** What is kept, made sure of: { deck: { zone: seconds } } */
export function clean(d) {
  const out = {}; if (!d || typeof d !== 'object' || Array.isArray(d)) return out;
  for (const [id, w] of Object.entries(d).slice(0, 120)) { if (!/^deck-[a-z0-9-]{1,30}$/.test(id) || !w || typeof w !== 'object') continue; const q = {}; for (const k of Object.keys(ZONES)) if (Number.isFinite(w[k]) && w[k] > 0) q[k] = Math.min(3600, Math.round(w[k] * 10) / 10); if (Object.keys(q).length) out[id] = q; }
  return out;
}

const KEY = 'kickline.deckwear';
export class DeckWear {
  constructor(store) { this.store = store; this.heard = new Set(); this._d = null; this.due = 0; }
  get d() { if (!this._d) { let d = null; try { d = JSON.parse(this.store.getItem(KEY) || 'null'); } catch { /* not ours */ } this._d = clean(d); } return this._d; }
  of(id) { return this.d[id] || null; }
  /** seconds of slides a deck has seen (its ollies left out): what the Locker says of it */
  secs(id) { const w = this.of(id); return w ? Object.entries(w).reduce((n, [k, v]) => n + (k === 'pop' ? 0 : v), 0) : 0; }
  add(id, zone, secs) {
    if (!id || !ZONES[zone] || !(secs > 0)) return false; const w = (this.d[id] ||= {}), had = linesOf(zone, w[zone]); w[zone] = Math.min(3600, (w[zone] || 0) + secs); this.due += secs;
    if (linesOf(zone, w[zone]) === had) return false; if (this.due >= 2) this.save(); this.tell(id); return true;
  }
  /** something that happened on the board (physics.js). deck(): the id of the one that is ridden */
  event(ev, deck) { if (ev.type === 'pop') return this.add(deck(), 'pop', POP); return (ev.type === 'grindEnd' || ev.type === 'lipEnd') && !!wornBy(ev.name) && this.add(deck(), wornBy(ev.name), Math.min(20, ev.time || 0)); }
  /** a new board of the same kind */
  fresh(id) { delete this.d[id]; this.save(); this.tell(id); }
  save() { this.due = 0; try { this.store.setItem(KEY, JSON.stringify(clean(this.d))); } catch { /* no room: it is worn until the page is closed */ } }
  on(fn) { this.heard.add(fn); return () => this.heard.delete(fn); }
  tell(id) { for (const f of this.heard) f(id); }
}
let mine = null; export const deckWear = () => (mine ||= new DeckWear((() => { try { return globalThis.localStorage || { getItem: () => null, setItem() {} }; } catch { return { getItem: () => null, setItem() {} }; } })()));
