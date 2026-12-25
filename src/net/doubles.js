// Doubles: you and somebody next to you land a trick at the same time. Everyone says what they land and where, but only
// with a rider near enough to share it; each phone then works out for itself who landed together. Pure module
// (tests/doubles.accuracy.test.js); session.js carries it, main.js scores it.
//
// Two landings go together when they are WITHIN each other's `ms` and `reach`. News takes a moment to arrive, so the
// second to land names who they landed with, and the first takes their word for it: both get it or neither does.
export const DOUBLES = { ms: 1300, late: 1500, reach: 9, near: 25, same: 900, other: 450 };
export const TOGETHER = ['Doubles', 'Triples', 'Quads'];                    // you and one, two, three or more others

const clean = (v) => (typeof v === 'string' ? v.replace(/[^\p{L}\p{N} .'°+/-]/gu, '').trim().slice(0, 40) : '');

export class Doubles {
  constructor(id) { this.id = id; this.mine = null; this.theirs = new Map(); }
  // (its name goes as `k`: the mesh numbers every message in `n`)
  // I landed `name` at (x, z). Returns the message to send, and in `hits` who was already down with me.
  land(name, now, x, z) {
    const me = (this.mine = { name: clean(name), at: now, x, z, with: new Set() }), hits = [];
    if (!me.name) return { hits, msg: null };
    for (const [id, t] of this.theirs) if (!t.used && now - t.at <= DOUBLES.ms && this.close(me, t)) hits.push(this.pair(id, t));
    return { hits, msg: { type: 'land', k: me.name, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, ...(hits.length ? { w: hits.map((h) => h.id) } : {}) } };
  }
  // somebody else says they landed something: the hit, if it goes with my last one
  hear(id, m, now) {
    const name = clean(m && m.k), x = Number(m && m.x), z = Number(m && m.z); if (!name || !Number.isFinite(x) || !Number.isFinite(z)) return null;
    const t = { name, at: now, x, z, used: false }, me = this.mine; this.theirs.set(id, t);
    const told = Array.isArray(m.w) && m.w.length <= 32 && m.w.includes(this.id);
    if (!me || me.with.has(id) || now - me.at > DOUBLES.ms + (told ? DOUBLES.late : 0) || !this.close(me, t)) return null;
    return this.pair(id, t);
  }
  close(a, b) { return Math.hypot(a.x - b.x, a.z - b.z) <= DOUBLES.reach; }
  pair(id, t) { t.used = true; this.mine.with.add(id); const n = this.mine.with.size, same = t.name === this.mine.name; return { id, n, same, trick: t.name, name: TOGETHER[Math.min(n, TOGETHER.length) - 1], points: same ? DOUBLES.same : DOUBLES.other }; }
  drop(id) { this.theirs.delete(id); }
}
