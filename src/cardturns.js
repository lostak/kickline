// Whose turn it is among the little cards that say what was just earned: one at a time, each for as long as it takes to read. A card never covers
// the balance bar: on a phone held upright, where both have the same place, it waits for the end of the grind or the manual, and one
// that is up already steps aside and comes back for the time it had left. Pure (tests/cardturns.accuracy.test.js); main.js draws them.
export const CARD = { show: 2.6, gap: 0.35, tick: 0.1, narrow: 700, least: 1.2 };   // s to read it, s between two, how often to look; px: up to here a card and the bar share a place (index.html); s it stays, at least, when it comes back

export class CardTurns {
  constructor() { this.queue = []; this.now = null; this.left = 0; this.gap = 0; this.up = false; }
  push(...cards) { this.queue.push(...cards); }
  get busy() { return !!this.now || this.queue.length > 0 || this.gap > 0; }
  /** One look, dt seconds after the last. inTheWay: a card would cover the bar now. Returns { card, up } when what is seen changes, else null; fresh: the card's first time */
  tick(dt, inTheWay = false) {
    if (this.gap > 0) { this.gap = Math.max(0, this.gap - dt); if (this.gap > 1e-9) return null; this.gap = 0; }
    if (!this.now) { if (inTheWay || !this.queue.length) return null; this.now = this.queue.shift(); this.left = CARD.show; this.up = true; return { card: this.now, up: true, fresh: true }; }
    if (this.up) this.left -= dt;
    if (this.left <= 1e-9) { const card = this.now; this.now = null; this.up = false; this.gap = CARD.gap; return { card, up: false, done: true }; }
    if (this.up === inTheWay) { this.up = !inTheWay; if (this.up) this.left = Math.max(this.left, CARD.least); return { card: this.now, up: this.up }; }
    return null;
  }
}
