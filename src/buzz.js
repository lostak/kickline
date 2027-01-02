// What you feel in your hands on a phone: the pop, the catch of a flip, the landing (as hard as it was), a slam; and on a
// rail a tick that gets longer as the needle leans, so that your thumbs know before your eyes do. Short taps only: a
// phone's motor costs little that way, and with the battery saver on the ticking stays off. Pure but for the one line
// that buzzes (tests/buzz.accuracy.test.js).
export const BUZZ = { pop: 14, catch: 9, hard: 46, every: 0.13, slide: 0.16, near: 0.45 };

/** An event of the physics as a buzz: ms, or [on, off, on…]; 0 for nothing */
export function buzzOf(ev) {
  switch (ev.type) {
    case 'pop': case 'plantOff': case 'caveman': return BUZZ.pop;
    case 'flip': return BUZZ.catch;
    case 'land': { const k = Math.round(Math.max(12, Math.min(BUZZ.hard, 6 + (ev.impact || 0) * 3.2))); return ev.perfect ? [k, 45, 16] : ev.sloppy ? [k, 30, k, 30, 12] : k; }
    case 'grindStart': case 'wallStart': case 'wallPlant': case 'lipStart': return 22;
    case 'manualStart': case 'pivot': case 'revert': return 12;
    case 'bail': return ev.tried || ev.speed > 4 ? [70, 40, 35] : 40;
    default: return 0;
  }
}
/** What goes on while you hold something: { every: s between ticks, ms }, or null. The further the needle leans the longer the tick */
export function tickOf(s) {
  const lean = s.grind ? s.grind.bal : s.manual ? s.manual.bal : null;
  if (lean !== null) { const a = Math.min(1, Math.abs(lean)); if (!s.grind && a < BUZZ.near) return null; return { every: BUZZ.every, ms: Math.round(5 + (a < BUZZ.near ? 0 : ((a - BUZZ.near) / (1 - BUZZ.near)) * 34)) }; }
  if (s.powerslide) return { every: BUZZ.slide, ms: 11 }; if (s.hill && s.hill.wob > 0.3) return { every: BUZZ.slide, ms: Math.round(8 + 26 * Math.min(1, s.hill.wob)) };
  return null;
}
export class Buzz {
  /** go(pattern): what buzzes; on(): does the person want it; quiet(): no ticking now (the battery saver) */
  constructor(go, on = () => true, quiet = () => false) { this.go = go; this.on = on; this.quiet = quiet; this.last = -9; this.busy = -9; }
  /** One buzz. It wins over a tick, and a harder one over a softer one at the same moment */
  now(p, t = 0) { if (!p || !this.on()) return false; const long = [].concat(p).reduce((a, b) => a + b, 0) / 1000; if (t < this.busy && long < this.long) return false; this.long = long; this.busy = t + long; this.go(p); return true; }
  event(ev, t) { return this.now(buzzOf(ev), t); }
  /** Once a picture, with the game's clock */
  tick(s, t) { if (t < this.last) this.last = this.busy = -9; const k = this.on() && !this.quiet() && tickOf(s); if (!k || t < this.busy || t - this.last < k.every) return false; this.last = t; this.go(k.ms); return true; }
}
/** The phone's motor, where there is one */
export const motor = (nav = navigator) => (p) => { if (nav.vibrate) try { nav.vibrate(p); } catch { /* not allowed */ } };
