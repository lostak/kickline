// One street for everybody in a session: the same cars and people in the same places. One rider's game runs
// them and sends where they are a few times a second, over direct links only (never the relay: its budget is
// for riders). The others draw what they get, a moment behind so it moves smoothly. When that rider leaves or
// puts their phone away somebody else carries on from where everything was. Pure logic, no DOM or network.
//
//   st = new StreetShare({ id, clock })          one per session
//   st.lead(now, since)                          who runs the streets: null = this game, else the rider's id
//   st.due(now) → st.pack(cars, folk, seeds, now)   the message to send
//   st.receive(m, from)
//   st.step(dt, now)                             moves st.cars and st.folk (same shapes as drive.js / people.js)
import { carLook } from '../drive.js';
import { personLook, STRIDE } from '../people.js';

export const SEND_MS = 200;                      // 5 a second
export const DELAY = 300;                        // drawn this far behind the host, ms
export const GONE = 2600;                        // nothing for this long: they've gone, somebody takes over
const OFFS = 25;                                  // deliveries looked back on for that: about 5 s
const STALE = 4;                                  // this many in a row already past when they came: it is slower now, don't wait for that
const TIE = 500, SETTLE = 3000, AHEAD = 400, JUMP = 14, MAX_CARS = 40, MAX_FOLK = 60, CAR = 6, MAN = 6;

const int = (v) => (Number.isFinite(v) ? Math.round(v) : 0);
const head = (q) => int(Math.atan2(q.dx, q.dz) * 1000);
const turn = (a, b, k) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * k; };

export class StreetShare {
  constructor({ id, clock = () => performance.now() }) {
    this.id = id; this.clock = clock; this.hosts = new Map(); this.from = null; this.sent = -1e9; this.reset();
  }
  reset() { this.snaps = []; this.off = null; this.offs = []; this.stale = 0; this.play = null; this.cars = []; this.folk = []; this.seeds = null; }
  // Who runs the streets. `since`: when this game's own streets started (or last picked up after a pause).
  // The one who has run theirs longest; when that's too close to call, the lower id. Two who both think it's
  // them (a slow link can do that) settle it by id after a few seconds.
  lead(now, since) {
    let best = null;
    for (const [id, h] of this.hosts) {
      if (now - h.at > GONE) { this.hosts.delete(id); continue; }
      if (!best || h.since < best.since - TIE || (Math.abs(h.since - best.since) <= TIE && id < best.id)) best = { id, ...h };
    }
    const mine = this.from == null;
    if (best && mine && !(best.since < since - TIE || (best.since <= since + TIE && best.id < this.id) || (best.id < this.id && now - best.first > SETTLE))) best = null;
    const id = best ? best.id : null;
    if (id !== this.from) { const was = this.from; this.from = id; if (id != null) { const keep = best.last; this.reset(); this.take(keep.m, keep.at); } this.lost = was != null && id == null; }
    return id;
  }
  due(now) { return this.from == null && now - this.sent >= SEND_MS - 4; }
  pack(cars, folk, seeds, now, since) {
    this.sent = now; const c = [], p = [];
    for (const q of cars.slice(0, MAX_CARS)) c.push(int(q.x * 20), int(q.z * 20), head(q), int(q.v * 20), (q.brake ? 1 : 0) | (q.blocked === 'rider' ? 2 : 0) | (q.up ? 4 : 0), q.id);
    for (const q of folk.slice(0, MAX_FOLK)) p.push(int(q.x * 20), int(q.z * 20), head(q), int(q.alarm * 20), q.hop && q.hop.cross && q.hop.go ? 1 : 0, q.id);
    return { type: 'st', t: int(now), a: int(now - since), sd: [seeds[0] >>> 0, seeds[1] >>> 0], c, p };
  }
  receive(m, from) {
    const ok = (a, n, max) => Array.isArray(a) && a.length % n === 0 && a.length <= n * max && a.every(Number.isFinite);
    if (!m || from === this.id || !Number.isFinite(m.t) || !Number.isFinite(m.a) || m.a < 0 || !Array.isArray(m.sd) || !m.sd.every(Number.isFinite) || !ok(m.c, CAR, MAX_CARS) || !ok(m.p, MAN, MAX_FOLK)) return;
    const now = this.clock(), h = this.hosts.get(from);
    if (h && m.t <= h.last.m.t && h.last.m.t - m.t < 5000) return;                  // came late: newer is here
    this.hosts.set(from, { at: now, first: h ? h.first : now, since: now - m.a, last: { m, at: now } });
    if (from === this.from) this.take(m, now);
  }
  drop(id) { this.hosts.delete(id); }
  take(m, at) {
    // their clock on ours: the quickest delivery of the last few seconds is the truest. (Of all time, it was: when their
    // game or the link got slower for good, everything here ran out of news and stood still, up to a minute and a half.)
    const o = at - m.t; if (this.off == null || Math.abs(o - this.off) > 5000) this.offs = []; this.offs.push(o); if (this.offs.length > OFFS) this.offs.shift();
    this.stale = this.play != null && this.play > m.t ? this.stale + 1 : 0; if (this.stale >= STALE) this.offs = this.offs.slice(-STALE); this.off = Math.min(...this.offs);
    this.snaps.push({ t: m.t, c: m.c, p: m.p }); if (this.snaps.length > 8) this.snaps.shift();
    if (!this.seeds || this.seeds[0] !== m.sd[0] || this.seeds[1] !== m.sd[1]) { this.seeds = m.sd.slice(); this.cars = []; this.folk = []; }
    const nc = m.c.length / CAR, np = m.p.length / MAN;
    // (what each looks like comes from its number, so it never has to be sent)
    for (let i = 0; i < nc; i++) { const id = m.c[i * CAR + 5]; if (!this.cars[i] || this.cars[i].id !== id) this.cars[i] = { ...carLook(m.sd[0], id), x: NaN, z: 0, dx: 0, dz: 1, v: 0, brake: false, blocked: null, grow: 1 }; }
    for (let i = 0; i < np; i++) { const id = m.p[i * MAN + 5]; if (!this.folk[i] || this.folk[i].id !== id) this.folk[i] = { ...personLook(m.sd[1], id), x: NaN, z: 0, dx: 0, dz: 1, v: 0, alarm: 0, phase: i, amp: 0, hop: null }; }
    this.cars.length = nc; this.folk.length = np;
  }
  step(dt, now = this.clock()) {
    const S = this.snaps; if (!S.length || !(dt > 0)) return;
    // the drawing clock runs smoothly: a better idea of their clock pulls it over, a tenth faster or slower (much slower when it has run past the news)
    const goal = now - this.off - DELAY, e = this.play == null ? 0 : goal - (this.play + (now - this.at)); this.play = this.play == null || Math.abs(e) > 1000 ? goal : goal - e + Math.max(this.play > S[S.length - 1].t ? -0.6 : -0.1, Math.min(0.1, e / 200)) * Math.min(100, now - this.at); this.at = now;
    const t = this.play; let i = S.length - 1; while (i > 0 && S[i].t > t) i--;
    const a = S[i], b = S[i + 1] || null, span = b ? b.t - a.t : 1, k = b ? Math.max(0, Math.min(1, (t - a.t) / span)) : 0, on = b ? 0 : Math.max(0, Math.min(AHEAD, t - a.t)) / 1000;
    const place = (q, A, B, o, speed) => {
      const go = (x, z, h) => { const moved = Math.hypot(x - q.x, z - q.z); q.x = x; q.z = z; q.dx = Math.sin(h); q.dz = Math.cos(h); return moved < JUMP ? moved : -1; };
      if (o + 5 > A.length) return 0; const ax = A[o] / 20, az = A[o + 1] / 20, ah = A[o + 2] / 1000, av = speed ? A[o + 3] / 20 : 0; let x, z, h = ah;
      if (B && o + 5 <= B.length) {
        const bx = B[o] / 20, bz = B[o + 1] / 20, bh = B[o + 2] / 1000, bv = speed ? B[o + 3] / 20 : 0;
        if (Math.hypot(bx - ax, bz - az) > JUMP) { x = ax + Math.sin(ah) * av * k * span / 1000; z = az + Math.cos(ah) * av * k * span / 1000; if (speed) q.v = av; return go(x, z, h); }   // off somewhere else entirely: no flying across
        else if (speed) {
          // through both places at the speed and heading they had there
          const T = span / 1000, k2 = k * k, k3 = k2 * k, h1 = 2 * k3 - 3 * k2 + 1, h2 = k3 - 2 * k2 + k, h3 = 1 - h1, h4 = k3 - k2;
          x = h1 * ax + h2 * T * av * Math.sin(ah) + h3 * bx + h4 * T * bv * Math.sin(bh); z = h1 * az + h2 * T * av * Math.cos(ah) + h3 * bz + h4 * T * bv * Math.cos(bh); h = turn(ah, bh, k);
        } else { x = ax + (bx - ax) * k; z = az + (bz - az) * k; h = turn(ah, bh, k); }
        q.v = speed ? av + (bv - av) * k : q.v;
      } else { x = ax + Math.sin(h) * av * on; z = az + Math.cos(h) * av * on; if (speed) q.v = av; }
      return go(x, z, h);
    };
    const near = k > 0.5 && b ? b : a;
    this.cars.forEach((q, j) => { const m = place(q, a.c, b && b.c, j * CAR, true); if (m < 0) { q.grow = 0; q.y = undefined; } q.grow = Math.min(1, q.grow + dt * 2); const f = near.c[j * CAR + 4] | 0; q.brake = !!(f & 1); q.blocked = f & 2 ? 'rider' : null; q.up = !!(f & 4); });
    this.folk.forEach((q, j) => {
      const m = Math.max(0, place(q, a.p, b && b.p, j * MAN, false) || 0); q.v = m / dt; q.phase = (q.phase + (m / (STRIDE * q.scale)) * Math.PI * 2) % (Math.PI * 2);
      q.amp += (Math.min(1.25, q.v / 1.35) - q.amp) * Math.min(1, dt * 7); q.alarm = Math.max((near.p[j * MAN + 3] || 0) / 20, q.alarm - dt * 1.1); q.over = near.p[j * MAN + 4] === 1;
    });
  }
}
