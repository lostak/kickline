// Why you fell, in numbers, and what to do about it. The physics says what was wrong at that very moment (`why` of a bail); here it becomes one line to
// read, and now and then a tip. A tip is true: done as it says, the same jump is landed (tests/fall.accuracy.test.js skates each one twice).
// Pure: no DOM.
const DEG = 180 / Math.PI, HALF = Math.PI;

/** How the board stood to the way you were going when it came down. spin: how far you had turned (rad, signed); err: what was missing to the nearest way
 *  that rolls (rad, signed like spin); on: you were still turning. -> { short or over (degrees), of (degrees: the spin it was to be) } */
export function spinMiss({ spin, err, on }) {
  const side = Math.sign(spin) || 1, need = err * side, turned = Math.abs(spin); let to = turned + need; if ((on && need < 0) || to < HALF / 2) to += HALF;      // (still turning, or not yet half way round: it was to be the next one)
  const of = Math.round(to * DEG / 180) * 180, off = Math.round(Math.abs(to - turned) * DEG); return to >= turned ? { short: off, of } : { over: off, of };
}
/** What the line says. why: of the bail event; speed(m/s) and dist(m) -> text in the player's units */
export function sayFall(reason, why, { speed = (v) => `${Math.round(v * 3.6)} km/h`, dist = (m) => `${Math.round(m)} m` } = {}) {
  if (!why) return reason;
  switch (why.kind) {
    case 'sideways': { const m = spinMiss(why); if (Math.abs(why.spin) * DEG < 60) return 'Landed sideways'; return m.short ? `${m.short}° short of a ${m.of}` : `${m.over}° past the ${m.of}`; }
    case 'flip': return `${why.name}: ${Math.max(0.05, why.left).toFixed(2)} s too late`;
    case 'drop': return `${dist(why.fell)} down onto the flat`;
    case 'grind': return `Tipped off after ${why.t.toFixed(1)} s`;
    case 'manual': return `${reason} after ${why.t.toFixed(1)} s`;
    case 'wall': return `${reason} at ${speed(why.v)}`;
    case 'wobble': return `${reason} at ${speed(why.v)}`;
    default: return reason;
  }
}
/** What to do about it: a key of controls.js msg() and its values, or null where there is nothing to say */
export function tipFor(why) {
  if (!why) return null;
  switch (why.kind) {
    case 'sideways': { const m = spinMiss(why); if (Math.abs(why.spin) * DEG < 60) return ['fallStraight']; const s = (m.short || m.over) / DEG / why.rate; return m.over ? ['fallStop', s] : why.began >= s - 0.02 ? ['fallTurn', s] : ['fallHigh', s]; }
    case 'flip': return why.began >= why.left + 0.02 ? ['fallFlip', why.left] : ['fallHigh', why.left];
    case 'grind': return ['fallGrind', why.side];
    case 'manual': return ['fallManual', why.side];
    case 'wobble': return ['fallWobble'];
    default: return null;
  }
}
/** Which way the needle goes: to the side you lean to. Steer right on a rail and it goes right; on two wheels it goes right as you tip back */
export const needleOf = (s) => (s.grind ? -(s.grind.bal || 0) : s.manual ? s.manual.bal || 0 : null);

/** When to give a tip: the first times you fall in a way, and again when it happens over and over. seen: { kind: times told }, kept by the caller */
export const COACH = { first: 2, row: 3, rest: 20 };      // times a tip is given at first; falls of one kind, with nothing landed in between, that bring it back; s between two tips
export class Coach {
  constructor(seen = {}) { this.seen = seen; this.kind = ''; this.row = 0; this.at = -Infinity; }
  landed() { this.row = 0; }
  /** now: s. -> true when this one is worth a tip */
  fell(kind, now) { this.row = kind === this.kind ? this.row + 1 : 1; this.kind = kind; if (!kind) return false; const told = this.seen[kind] || 0; if (now - this.at < COACH.rest && !(this.row === COACH.row)) return false; if (told >= COACH.first && this.row < COACH.row) return false; this.row = 0; this.at = now; this.seen[kind] = told + 1; return true; }
}
