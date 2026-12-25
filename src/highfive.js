// High fives: roll past a friend close enough and both of you put a hand up, and it is a slap if you get there. Nothing to
// press. Each phone works it out from where it sees the other one; whoever sees it first says so (net/session.js), and the
// other takes their word, so it counts for both. In story mode the people standing about do it too.
// Pure (tests/highfive.accuracy.test.js); render.js puts the hand where `pose` says, main.js scores it.
export const FIVE = {
  side: 1.9,        // m between you, at most, as you pass
  up: 0.8,          // m one may be higher than the other
  lead: 0.95,       // s before you meet that the hand starts to come up
  far: 11,          // m
  slow: 1.4,        // m/s: neither of you slower than this is no pass (standing together)
  raise: 4.5, drop: 3, hold: 0.28,        // how fast it comes up and goes down, 1/s; s it stays up after the slap
  high: 1.72,       // m above the ground the hands meet
  ready: 0.55,      // of the way up, or it is a miss
  again: 5,         // s before the same two can again
  trust: 9,         // m: somebody who says they got you from further off than this didn't
  points: 250,
};
// can this rider spare a hand just now?
export const free = (s) => !!(s && s.pos && !(s.bail > 0) && !s.grind && !s.lip && !s.wallride && !s.flip && !s.grab && !s.manual && !s.tow && !(s.walk && s.walk.climb));
const V = (s) => s.vel || { x: 0, z: 0 };
// when they come closest, s from now, and how close that is, m
export function passing(a, b) {
  const x = b.pos.x - a.pos.x, z = b.pos.z - a.pos.z, va = V(a), vb = V(b), vx = va.x - vb.x, vz = va.z - vb.z, w = vx * vx + vz * vz, t = w < 0.25 ? 0 : Math.max(0, (x * vx + z * vz) / w);
  return { t, miss: Math.hypot(x - vx * t, z - vz * t), d: Math.hypot(x, z), gone: w >= 0.25 && x * vx + z * vz <= 0 };
}
export class Fives {
  constructor() { this.by = new Map(); }
  get(id) { let q = this.by.get(id); if (!q) this.by.set(id, q = { k: 0, last: -1e9, hold: 0, at: null }); return q; }
  // me and the others, once a frame. -> the ids of those whose hand you just hit
  tick(me, others, now, dt) {
    const hits = [], here = new Set();
    for (const { id, s } of others) {
      here.add(id); if (!s || !s.pos) continue; const d = Math.hypot(s.pos.x - me.pos.x, s.pos.z - me.pos.z); if (d > FIVE.far && !this.by.has(id)) continue;
      const q = this.get(id), p = passing(me, s), fast = Math.max(Math.hypot(V(me).x, V(me).z), Math.hypot(V(s).x, V(s).z)), can = free(me) && free(s) && fast > FIVE.slow && Math.abs(s.pos.y - me.pos.y) < FIVE.up;
      q.hold = Math.max(0, q.hold - dt);
      const on = can && now - q.last > FIVE.again && p.miss <= FIVE.side && p.t < FIVE.lead && d < FIVE.far && !(p.gone && d > FIVE.side + 0.3);
      if (on && q.k >= FIVE.ready && d <= FIVE.side + 1.2 && (p.t <= Math.max(dt, 0.02))) { q.last = now; q.hold = FIVE.hold; hits.push(id); }
      q.k = Math.max(0, Math.min(1, q.k + (on || q.hold > 0 ? FIVE.raise : -FIVE.drop) * dt));
      if (q.k > 0) { const t = Math.min(p.t, 0.25); q.at = { x: (me.pos.x + s.pos.x) / 2 + (V(me).x + V(s).x) / 2 * t, y: (me.pos.y + s.pos.y) / 2 + FIVE.high, z: (me.pos.z + s.pos.z) / 2 + (V(me).z + V(s).z) / 2 * t }; }
      else if (d > FIVE.far && now - q.last > FIVE.again) this.by.delete(id);
    }
    for (const id of [...this.by.keys()]) if (!here.has(id)) this.by.delete(id);
    return hits;
  }
  // they say they got me: true if it counts, and hasn't been counted
  told(id, me, s, now) {
    if (!me || !s || !s.pos || !(Math.hypot(s.pos.x - me.pos.x, s.pos.z - me.pos.z) <= FIVE.trust) || me.bail > 0) return false;
    const q = this.get(id); if (now - q.last <= FIVE.again) return false; q.last = now; q.hold = FIVE.hold; return true;
  }
  // the hand of theirs that is up for me, { at, w }; and mine, for whoever is nearest to getting it
  pose(id) { const q = this.by.get(id); return q && q.k > 0.01 && q.at ? { at: q.at, w: ease(q.k) } : null; }
  mine() { let b = null; for (const q of this.by.values()) if (q.at && q.k > 0.01 && (!b || q.k > b.k)) b = q; return b ? { at: b.at, w: ease(b.k) } : null; }
}
const ease = (k) => k * k * (3 - 2 * k);
