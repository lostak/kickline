// Overtime: a run against a clock that only your own tricks wind back up. It starts at 30 seconds, every trick you
// land puts seconds on it, a banked line adds some more, and every half minute you last it runs a little faster. A
// trick you have not done yet on this run is worth the most, the same one again half, and half again, so a long run
// is a run of many tricks. When the clock is at zero and you are in the air or your line is still open, you have
// until it lands. Works on every map, needs no network. Pure: main.js feeds it time and tricks, overtimeui.js shows
// it. The star times below were reached by a rider on the real physics on each of the built-in maps
// (tests/overtime.accuracy.test.js).
import { trickKey } from './net/skate.js';
import { STOPS } from './circuit.js';

export const START = 30, CAP = 45;                          // seconds at the start, and the most the clock holds
export const STEP = 30, FASTER = 0.15;                      // every STEP seconds of the run the clock runs FASTER more
export const LAST = 10;                                     // the longest a combo may stay open at zero
export const STARS = [60, 90, 120];                         // lasting so long is a star each
export const MAPS = Object.keys(STOPS);
export const nameOf = (map) => (STOPS[map] ? STOPS[map][0] : '');

export const starsFor = (secs) => STARS.filter((n) => secs >= n).length;
export const clockText = (secs) => { const n = Math.max(0, Math.floor(secs + 1e-6)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
// how much faster the clock runs when you have lasted t seconds
export const speedAt = (t) => 1 + FASTER * Math.floor((t + 1e-6) / STEP);
// the seconds one trick is worth, by its points and how often you did it before on this run
export const trickSecs = (points, before = 0) => Math.min(4, 0.8 + Math.max(0, points) / 400) * 0.5 ** before;
// a line that is banked: half a second for each trick after the first, 5 seconds at most
export const lineSecs = (n) => Math.min(5, 0.5 * Math.max(0, n - 1));

export class Overtime {
  constructor() { this.left = START; this.t = 0; this.open = 0; this.over = false; this.used = new Map(); this.tricks = 0; this.won = 0; this.longest = 0; }
  get speed() { return speedAt(this.t); }
  get stars() { return starsFor(this.t); }
  /** the next star you can last for, in seconds, or 0 */
  get next() { return STARS[this.stars] || 0; }
  /** at zero, with a combo that can still save the run */
  get buzzer() { return !this.over && this.left <= 0; }
  /** dt: seconds skated. riding: a combo is open or you are off the ground. -> 'star' | 'faster' | 'buzzer' | 'over' | null */
  tick(dt, riding = false) {
    if (this.over || !(dt > 0)) return null;
    const stars = this.stars, speed = this.speed, had = this.left > 0;
    if (had) { this.left = Math.max(0, this.left - dt * speed); this.t += dt; }
    if (this.left <= 0) {
      this.open += dt;
      if (!riding || this.open > LAST) { this.over = true; return 'over'; }
      if (had) return 'buzzer';
    }
    return this.stars > stars ? 'star' : this.speed > speed ? 'faster' : null;
  }
  wind(secs) { const was = this.left; this.left = Math.min(CAP, was + secs); this.open = 0; this.won += this.left - was; return this.left - was; }
  /** a trick landed. -> { secs: put on the clock, fresh: new to this run, saved: it was at zero } */
  trick(name, points) {
    if (this.over || !name) return null;
    const k = trickKey(name.replace(/^(Perfect|Sloppy) /, '')) || name, had = this.used.get(k) || 0, saved = this.left <= 0;
    this.used.set(k, had + 1); this.tricks++; return { secs: this.wind(trickSecs(points, had)), fresh: !had, saved };
  }
  /** a line of n tricks banked: the seconds it put on the clock */
  bank(n) { if (this.over || !(n > 0)) return 0; this.longest = Math.max(this.longest, n); return n > 1 ? this.wind(lineSecs(n)) : 0; }
}

// ---------- what you have ----------
// have: { map: the longest you lasted, in whole seconds }, kept with the rest of your progress (progress.js)
const LONGEST = 36000, key = (k) => /^[\w:/.-]{1,48}$/.test(k), OTHERS = 80;
export const secsOf = (v) => (Number.isFinite(v) && v > 0 ? Math.min(LONGEST, Math.floor(v)) : 0);
export function joined(a = {}, b = {}) {
  const out = {}; for (const src of [a || {}, b || {}]) for (const [k, v] of Object.entries(src)) { const n = secsOf(v); if (n && key(k) && n > (out[k] || 0)) out[k] = n; }
  // (the built-in maps always, and the longest runs at other parks: this goes along with your account)
  Object.keys(out).filter((k) => !STOPS[k]).sort((p, q) => out[q] - out[p]).slice(OTHERS).forEach((k) => delete out[k]);
  return out;
}
/** The built-in maps only: stars, the map to go for next (the first with fewest stars), your longest run of all */
export function standing(have) {
  const at = (m) => secsOf((have || {})[m]), star = (m) => starsFor(at(m)); let stars = 0, next = '', low = 3, best = 0, where = '';
  for (const m of MAPS) { const n = star(m); stars += n; if (n < low) { low = n; next = m; } if (at(m) > best) { best = at(m); where = m; } }
  return { stars, max: MAPS.length * 3, next, best, where, at, star };
}
