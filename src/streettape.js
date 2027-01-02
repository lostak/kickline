// The street on tape: where every car, everyone on foot and the balls were, for the instant replay (replay.js) to play back
// with you. Without it the cars stand where they are now, and you are towed by nothing. Pure (tests/streettape.accuracy.test.js).
import { REPLAY_KEEP } from './replay.js';

export const TAPE = { gap: 0.045, hop: 5 };      // s between two notes, at least; m between two of them that no car or walker goes: put somewhere else
const CAR = ['x', 'z', 'y', 'dx', 'dz', 'grow', 'v'], MAN = ['x', 'z', 'y', 'dx', 'dz', 'phase', 'amp', 'alarm'], TURN = Math.PI * 2;

const note = (list, keys, extra) => { const n = keys.length + (extra ? 1 : 0), a = new Float32Array(list.length * n); let i = 0; for (const q of list) { for (const k of keys) a[i++] = q[k]; if (extra) a[i++] = q[extra] ? 1 : 0; } return a; };

export class StreetTape {
  constructor(keep = REPLAY_KEEP + 0.5) { this.keep = keep; this.f = []; this.clear(); }
  clear() { this.f.length = 0; this.i = 0; this.as = new Map(); }
  /** t: the game's clock (the replay frames' own), s; now: the real one, ms */
  push(t, now, cars, folk = [], balls = []) {
    const f = this.f, last = f[f.length - 1]; if (last && t < last.t) this.clear(); else if (last && t - last.t < TAPE.gap) return;
    f.push({ t, now, cars: cars.slice(), folk: folk.slice(), c: note(cars, CAR, 'brake'), m: note(folk, MAN), b: note(balls, ['x', 'y', 'z']) });
    let drop = 0; while (drop < f.length - 1 && t - f[drop + 1].t > this.keep) drop++; if (drop) f.splice(0, drop);
  }
  /** The street from a to b on a tape of its own, for a line that is kept (part.js) */
  cut(a, b) { const o = new StreetTape(Infinity), f = this.f; let i = f.findLastIndex((q) => q.t <= a); i = Math.max(0, i); o.f = f.slice(i, f.findLastIndex((q) => q.t <= b) + 2); return o; }
  // who stands in for a car or a person in the picture: the same one all through
  stand(q) { let s = this.as.get(q); if (!s) this.as.set(q, (s = Object.create(q))); return s; }
  mix(A, B, k, list, keys, extra, was, next) {
    const n = keys.length + (extra ? 1 : 0), near = k < 0.5 ? A : B, from = k < 0.5 ? was : next, other = k < 0.5 ? next : was, oa = k < 0.5 ? B : A, h = k < 0.5 ? k : 1 - k, out = [];
    for (let i = 0; i < near[list].length; i++) {
      const q = near[list][i], s = this.stand(q), o = i * n, j = oa[list][i] === q ? i : oa[list].indexOf(q), p = j * n;
      const on = j >= 0 && Math.hypot(from[o] - other[p], from[o + 1] - other[p + 1]) < TAPE.hop;
      for (let e = 0; e < keys.length; e++) { const a = from[o + e]; let d = on ? other[p + e] - a : 0; if (keys[e] === 'phase') d -= Math.round(d / TURN) * TURN; const v = a + d * h; if (v === v) s[keys[e]] = v; }      // (no height noted: it asks the ground)
      if (extra) s[extra] = from[o + keys.length] > 0.5; const l = Math.hypot(s.dx, s.dz); if (l > 0) { s.dx /= l; s.dz /= l; } out.push(s);
    }
    return out;
  }
  /** The street at t: { now, cars, folk, balls }, or null when there is nothing on tape */
  at(t) {
    const f = this.f; if (!f.length) return null; if (this.i >= f.length || f[this.i].t > t) this.i = 0; while (this.i < f.length - 2 && f[this.i + 1].t <= t) this.i++;
    const A = f[this.i], B = f[Math.min(f.length - 1, this.i + 1)], k = B.t > A.t ? Math.max(0, Math.min(1, (t - A.t) / (B.t - A.t))) : 0, balls = [], b = A.b, c = B.b.length === b.length ? B.b : b;
    for (let i = 0; i < b.length; i += 3) balls.push({ x: b[i] + (c[i] - b[i]) * k, y: b[i + 1] + (c[i + 1] - b[i + 1]) * k, z: b[i + 2] + (c[i + 2] - b[i + 2]) * k });
    return { now: A.now + (B.now - A.now) * k, cars: this.mix(A, B, k, 'cars', CAR, 'brake', A.c, B.c), folk: this.mix(A, B, k, 'folk', MAN, null, A.m, B.m), balls };
  }
}
