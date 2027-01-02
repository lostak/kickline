// How far the knees are bent, drawn (pure). Physics says it in jumps: 1 before the pop and 0 right after it, 0 in the air and 0.7 the
// moment you land. Legs take their time: they push off within a tenth of a second, come up under you at the top of a jump, reach
// for the ground on the way down and give way at the speed you come down with.
export const BEND = { drop: 0.4, grab: 0.28,     // m the hips go down from standing to all the way bent; and with a hand on the board, which comes up to you
  easy: 0.1, fast: 0.16, at: 9,        // rolling, nobody stands on straight legs: this much, and this much more at 9 m/s
  up: 42, down: 24, calm: 22, pop: 0.2,      // 1/s: how fast they stretch, how fast they give; and in the air, from so many s after the pop on, they take it easy
  hold: 0.06,                          // s a landing is held before you stand up again
  tuck: 0.58, rise: 0.4, slow: 2.6,    // how far they come up at the top of a jump, from how many metres on, and at what speed up or down it is over
  ready: 0.14,                         // never quite straight when you come down: that hurts
  held: 0.85 };                        // with a hand on the board
const ease = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
/** How far the knees are up under you in the air, 0 to 1, by your height over where you left the ground (m) and your speed up (m/s) */
export const tuckAt = (high, vy) => { const k = ease(high / BEND.rise); return Math.max(BEND.ready * ease(-vy), BEND.tuck * k * Math.exp(-((vy / BEND.slow) ** 2))); };
/** ...and rolling along at v m/s */
export const stance = (v) => (BEND.easy + BEND.fast * Math.min(1, v / BEND.at)) * ease(v / 1.5);
export class Bend {
  constructor() { this.k = 0; this.v = 0; this.air = false; this.vy = 0; this.top = 0; this.left = 0; this.easy = 0; this.up = 0; }
  /** s: the skater, dt: seconds; -> 0 to 1 */
  step(s, dt) {
    const fly = !s.grounded && !s.grind && !s.lip && !s.wallride && !s.walk && !(s.bail > 0), c = Math.min(1, s.crouch || 0); let to = c; if (s.grounded && !s.walk && !(s.bail > 0)) to = Math.max(c, this.easy);
    if (dt > 0) this.easy += (stance(Math.hypot(s.vel.x, s.vel.z)) - this.easy) * (1 - Math.exp(-5 * dt)); if (!(dt > 0)) return this.k; if (dt > 0.25) { this.k = c; this.v = 0; this.air = fly; return this.k; }
    if (fly) { const a = s.air; to = a && a.hippie ? 0 : tuckAt(a && a.startY !== undefined ? s.pos.y - a.startY : 0, s.vel.y); if (s.grab) to = Math.max(to, BEND.held); this.left = 0; }
    else if (this.air && c > 0.3) { this.top = c; this.left = BEND.hold + 0.05; this.v = Math.max(this.v, Math.min(c * 24, Math.max(0, -this.vy) / BEND.drop)); }      // (down you come)
    if (this.left > 0) { this.left -= dt; to = Math.max(to, this.top); } this.air = fly; if (fly) this.vy = s.vel.y;
    // the exact way of a spring that never swings past, however long the frame was
    this.up = fly ? this.up + dt : 0; const w = this.up > BEND.pop ? BEND.calm : to < this.k ? BEND.up : BEND.down, x = this.k - to, q = this.v + w * x, e = Math.exp(-w * dt); this.k = to + (x + q * dt) * e; this.v = (this.v - w * q * dt) * e;
    if (this.k > 1) { this.k = 1; this.v = Math.min(0, this.v); } else if (this.k < 0) { this.k = 0; this.v = Math.max(0, this.v); } return this.k;
  }
}
