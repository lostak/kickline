// Tricks off the end of your thumb: hold OLLIE and let go as ever, or flick off it, and the way you flick is the trick.
// Pull it back to one side first (the back foot moves) and the same flicks are other tricks; push it forward first and flick
// back and it is a nollie. Hold still for a moment and their names stand round your thumb. On a gamepad the right stick does
// the same, if you ask it to. Pure: no DOM (tests/flick.accuracy.test.js lands every one of them on the game's physics).
import { flipSpec } from './tricks.js';

// far: px a thumb goes to make it a flick, fast: px a ms while it does, slow: below this it rests (and a flick is measured from there),
// pull: px from where it came down that count as a foot moved, clear: times as far and it is a flick though the thumb is still down (shorter, it is one if it lifts on the way),
// names: ms held still until they show
export const FLICK = { far: 30, fast: 0.32, slow: 0.16, pull: 22, look: 40, beat: 12, names: 240, clear: 2.1 };
const WAYS = ['r', 'ur', 'u', 'ul', 'l', 'dl', 'd', 'dr'];
/** Which of eight ways (x to the right, y up) */
export const wayOf = (x, y) => WAYS[((Math.round(Math.atan2(y, x) / (Math.PI / 4)) % 8) + 8) % 8];

// [key, direction] as the trick list has them; null: nothing but the pop
const FROM = {
  '': { u: null, ul: ['flip', 'n'], ur: ['flip', 'u'], l: ['shove', 'n'], r: ['shove', 'd'] },
  dl: { u: ['flip', 'l'], ul: ['flip', 'd'], ur: ['shove', 'l'], r: ['shove', 'u'], l: ['special', 'n'] },
  dr: { u: ['flip', 'r'], ul: ['shove', 'r'], ur: ['special', 'l'], l: ['special', 'u'], r: ['special', 'r'] },
  u: { d: null, dl: ['flip', 'n'], dr: ['flip', 'u'], l: ['shove', 'n'], r: ['shove', 'd'] },
  air: { u: ['special', 'n'], ul: ['flip', 'n'], ur: ['flip', 'u'], l: ['shove', 'n'], r: ['shove', 'd'], dl: ['flip', 'l'], dr: ['flip', 'r'], d: ['special', 'd'] },
};
/** Where the thumb was pulled to before the flick, as one of FROM's: '', 'dl', 'dr' or 'u' (straight back is how you would stand anyway) */
export const footOf = (x, y, least = FLICK.pull) => { if (Math.hypot(x, y) < least) return ''; const w = wayOf(x, y); return w === 'u' || w === 'ul' || w === 'ur' ? 'u' : w === 'dl' || w === 'l' ? 'dl' : w === 'dr' || w === 'r' ? 'dr' : ''; };
/** What a flick is: { k: the key (null: just the pop), dir, nollie, name }, or null when that way is none */
export function trickOf(foot, way, air = false) {
  const t = FROM[air ? 'air' : foot], q = t && t[way]; if (q === undefined || !t) return null; const nollie = !air && foot === 'u';
  return { k: q ? q[0] : null, dir: q ? q[1] : 'n', nollie, name: q ? `${nollie ? 'Nollie ' : ''}${flipSpec(q[0], q[1]).name}` : nollie ? 'Nollie' : 'Ollie' };
}
/** All there are from there: [{ way, name }] */
export const around = (foot, air = false) => Object.keys(FROM[air ? 'air' : foot]).map((way) => ({ way, name: trickOf(foot, way, air).name }));
/** The way nearest to `way` that has a trick there: a thumb is no compass */
export function nearWay(foot, x, y, air = false) { let best = null, most = -2; const l = Math.hypot(x, y) || 1; for (const way of Object.keys(FROM[air ? 'air' : foot])) { const a = WAYS.indexOf(way) * Math.PI / 4, c = (x * Math.cos(a) + y * Math.sin(a)) / l; if (c > most) { most = c; best = way; } } return most > 0.7 ? best : null; }

/** A thumb on the button. x, y: screen px, t: ms, k: how large things are drawn; air: off the ground now. down(), then move() and up(): each gives { foot, x, y } (y up) once it was a flick, else null */
export class Thumb {
  constructor(k = 1) { this.k = k; this.air = false; this.on = false; this.foot = ''; }
  down(x, y, t) { this.on = true; this.done = false; this.at = [x, y]; this.rest = [x, y]; this.foot = ''; this.trail = [[x, y, t]]; this.since = 0; this.still = t; return null; }
  move(x, y, t, end = false) {
    if (!this.on || this.done) return null; const T = this.trail, F = FLICK; this.quiet(t, t - F.beat); T.push([x, y, t]); while (T.length > 2 && t - T[1][2] >= F.look) T.shift();
    const a = T[0], dt = Math.max(1, t - a[2]), v = Math.hypot(x - a[0], y - a[1]) / dt, dx = x - this.rest[0], dy = this.rest[1] - y, far = Math.hypot(dx, dy) / this.k;
    if (!this.since && v / this.k < F.slow && !end) { this.rest = [x, y]; const was = this.foot; this.foot = footOf((x - this.at[0]) / this.k, (this.at[1] - y) / this.k); if (was !== this.foot) this.still = t - F.names; return null; }
    if (v / this.k < F.slow && !end) { this.since = 0; this.rest = [x, y]; this.foot = footOf((x - this.at[0]) / this.k, (this.at[1] - y) / this.k); this.still = t; return null; }      // (it only moved over)
    if (!this.since && far >= F.far && v / this.k >= F.fast) this.since = t;
    if (!this.since || (!end && (far < F.far * F.clear || !nearWay(this.foot, dx, dy, this.air)))) return null;
    this.done = true; return { foot: this.foot, x: dx, y: dy };
  }
  up(x, y, t) { const r = this.move(x, y, t, true); this.on = false; return r; }
  /** A thumb that lies still says nothing: after a while without news it rests where it was last (until `to`, ms) */
  quiet(t, to = t) { const T = this.trail, [x, y, was] = T.at(-1); if (t - was <= FLICK.look) return; T.splice(0, T.length, [x, y, to]); const foot = footOf((x - this.at[0]) / this.k, (this.at[1] - y) / this.k); if (foot !== this.foot) this.still = was - FLICK.names; this.rest = [x, y]; this.since = 0; this.foot = foot; }
  /** Held still long enough for the names? */
  names(t) { if (this.on && !this.done) this.quiet(t); return this.on && !this.done && !this.since && t - this.still >= FLICK.names; }
}

// ---- the right stick of a gamepad: pull it back and you crouch, and the way it is flung is the flick
export const STICK = { held: 0.55, rest: 0.045, fling: 0.16, full: 0.72, home: 0.3, step: 0.08, round: 0.09 };
/** look(x, y, t): x, y -1..1 (y up), t: s -> { ollie: crouched, flick: { foot, x, y } or null } */
export class StickFlick {
  constructor() { this.foot = null; this.from = null; this.next = null; this.since = this.t = 0; this.was = [0, 0]; }
  look(x, y, t) {
    const l = Math.hypot(x, y), S = STICK; let flick = null;
    if (this.foot === null) {          // not crouched: only back, or forward for a nollie, and kept there a moment
      if (l > S.held && Math.abs(y) > 0.4) { if (!this.from || this.from.s !== Math.sign(y)) this.from = { s: Math.sign(y), t }; else if (t - this.from.t >= S.rest) { this.foot = this.next = this.footAt(x, y); this.since = this.t = t; this.was = [x, y]; } } else this.from = null;
      return { ollie: this.foot !== null, flick };
    }
    const back = this.foot === 'u' ? y > 0.3 : y < -0.3;
    // (a stick on its way round passes through the other corner: a foot is moved once it stays there)
    if (l > S.held && back) { const f = this.footAt(x, y); if (f !== this.next) { this.next = f; this.since = t; } if (t - this.since >= S.rest) this.foot = f; this.t = t; this.was = [x, y]; return { ollie: true, flick }; }
    // it has left: flung to another side, or let go (an ollie)
    const fast = Math.hypot(x - this.was[0], y - this.was[1]) > S.step; this.was = [x, y];
    if (l > S.full && (!fast || t - this.t > S.round)) flick = { foot: this.foot, x, y }; else if (t - this.t < S.fling) return { ollie: true, flick }; else if (l < S.home) flick = { foot: this.foot, x: 0, y: this.foot === 'u' ? -1 : 1, soft: true }; else if (t - this.t < 0.4) return { ollie: true, flick };
    this.foot = null; this.from = null; return { ollie: false, flick };
  }
  footAt(x, y) { return y > 0 ? 'u' : x < -0.38 ? 'dl' : x > 0.38 ? 'dr' : ''; }
}

/** A flick -> what goes into the line of presses, or null */
export function pressOf(f, air = false) { const way = f && !(air && f.soft) && nearWay(f.foot, f.x, f.y, air); return way ? trickOf(f.foot, way, air) : null; }
/** One physics step's input with a press from that line: a plain key, or a flick, which brings its own direction and leaves the stick alone. -> the input for this step */
export function withPress(inp, p) { if (!p || typeof p === 'string') { inp.press = p; return inp; } return { ...inp, press: p.k, dir: p.dir, diag: null, ollie: false, ...(p.nollie && { brake: true, push: false }) }; }
