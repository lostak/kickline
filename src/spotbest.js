// The best line at a spot somebody built. A line counts here if it went on or over something that was put down, from
// just before its first trick to its last; it stands for as long as the very pieces it used stand. A score to beat
// comes with a link, or from friends in your party. Pure (tests/spotbest.accuracy.test.js).
import { offPiece } from './pieces.js';

export const BEFORE = 2.5;               // s: a kicker you left this long before the first trick is part of the line
export const MOST = 400000;              // points: more than anybody lands, so anything over it is nonsense from outside
const TOUCH = 0.4, WORD = 7;             // m round a piece that is still "on it"; letters a piece is written in
/** The pieces the board is on or over: up is a Yard's list. */
export const onPieces = (up, pos) => up.filter((u) => offPiece(u.p, pos.x, pos.z) < TOUCH).map((u) => u.key);
const words = (t) => { const out = []; for (let i = 0; i + WORD <= t.length; i += WORD) out.push(t.slice(i, i + WORD)); return out; };
/** Is every piece in this text among those standing (a Yard's list)? */
export function standing(text, up) { const has = new Set(up.map((u) => u.key)); const w = words(text || ''); return w.length > 0 && w.every((k) => has.has(k)); }
/** A score from outside (a link, a friend), or 0. */
export const scoreOf = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 && n <= MOST ? n : 0; };

/** Which pieces the line under way has used. */
export class SpotLine {
  constructor() { this.seen = new Map(); this.used = new Set(); this.going = false; }
  // every frame, before the line can be banked. keys: the pieces under the board now; going: there is a line
  tick(t, keys, going) {
    for (const k of keys) this.seen.set(k, t);
    if (going && !this.going) { this.used = new Set(); for (const [k, at] of this.seen) if (t - at <= BEFORE) this.used.add(k); else this.seen.delete(k); }
    if (going) for (const k of keys) this.used.add(k);
    this.going = going;
  }
  /** The line was banked: { v, p } (its points, the pieces it used as text), or null if it used none. */
  bank(value) { const p = [...this.used].sort().join(''), v = Math.min(MOST, Math.round(value)); this.used = new Set(); this.going = false; return p && v > 0 ? { v, p } : null; }
}

/** What there is to beat. mine: your best here; dare: { v, p } from a link; friends: [[name, v]]; up: what stands. */
export function toBeat({ mine = 0, dare = null, friends = [], up = [] }) {
  let name = '', v = 0; if (dare && standing(dare.p, up)) v = scoreOf(dare.v);
  for (const [n, f] of friends) if (scoreOf(f) > v) { v = scoreOf(f); name = n; }
  return { v, name, won: v > 0 && mine > v };
}
/** That as a line for the goals card (the number near the front: a phone cuts the end off): { text, short, ok }. fmt: how numbers are written here. */
export function beatText({ mine = 0, v = 0, name = '', won = false }, fmt = String) {
  if (v && !won) return { text: `Beat ${fmt(v)}${name ? ` by ${name}` : ' here'}${mine ? ` · you ${fmt(mine)}` : ''}`, short: `Beat ${fmt(v)}`, ok: false };
  if (mine) return { text: `Best line here ${fmt(mine)}`, short: `Best ${fmt(mine)}`, ok: true };
  return { text: 'Land a line on what you built', short: '', ok: false };
}
