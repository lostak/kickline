// Who comes to watch an Open (contest.js): people in twos and threes along the edge of the park, a little off the concrete, who turn with you as you
// skate and put their hands up when something big lands; and the five judges behind a long table. Where they stand follows from the park alone.
// peopleview.js draws them with everybody else: the same shape, no extra draw. No DOM, no three (tests/crowd.accuracy.test.js); deskview.js is the table.
import { personLook } from './people.js';

export const CROWD = { most: { low: 9, medium: 18, high: 28 }, all: 90, off: [0.9, 1.9], apart: 0.72, gap: [1.6, 4.6], reach: 75, turn: 2.6, big: 620, line: 2500 };      // people drawn; at a park; m behind the edge; m from one to the next, and between two groups; m; rad/s; points of a trick, and of a line, that get hands up
export const DESK = { w: 4.4, d: 0.75, h: 0.76, off: 1.5, seat: 0.46, room: 2.6, near: 7, far: 42 };      // m: the table; how far from the edge its front stands; room behind it; how far from the start it may be
const dice = (n, k) => { let h = Math.imul((n | 0) + 1013, 374761393) ^ Math.imul((k | 0) + 577, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const seedOf = (id) => { let h = 7; for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 8; };
const area = (P) => P.reduce((n, a, i) => { const b = P[(i + 1) % P.length]; return n + a.x * b.z - b.x * a.z; }, 0);
/** The edge of the park as a walk: [{ x, z, nx, nz: outward, s: how far along }] every `step` m */
export function edgeOf(poly, step = 0.25) {
  const way = area(poly) > 0 ? 1 : -1, out = []; let s = 0;
  poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 1e-6) return; const ux = (b.x - a.x) / l, uz = (b.z - a.z) / l; for (let t = 0; t < l; t += step) out.push({ x: a.x + ux * t, z: a.z + uz * t, nx: uz * way, nz: -ux * way, s: s + t }); s += l; });
  return out;
}
/** The table: { x, z, yaw, seats: [[x, z], ...] } on the nearest free stretch of the edge to the start that isn't right at it, or null. (Nothing between it and the park either: a lamp post stood in the middle of the name.) free(x, z): nothing stands there, and it is level ground off the concrete */
export function deskAt(poly, start, free) {
  // (the nearest first: the first that fits is the one, and the rest need no looking at)
  const E = edgeOf(poly, 0.5).map((e) => ({ e, d: Math.hypot(e.x - start.x, e.z - start.z) })).filter((q) => q.d >= DESK.near && q.d <= DESK.far).sort((p, q) => p.d - q.d); let best = null;
  for (const { e, d } of E) {
    const at = (a, b) => [e.x + e.nx * b - e.nz * a, e.z + e.nz * b + e.nx * a]; let ok = true;
    for (let a = -DESK.w / 2 - 0.3; ok && a <= DESK.w / 2 + 0.31; a += 0.55) for (let b = 0.3; ok && b <= DESK.off + DESK.room; b += 0.45) ok = free(...at(a, b));
    if (ok) { best = { d, x: at(0, DESK.off + DESK.d / 2)[0], z: at(0, DESK.off + DESK.d / 2)[1], yaw: Math.atan2(-e.nx, -e.nz), seats: [-2, -1, 0, 1, 2].map((i) => at((i * DESK.w) / 5.2, DESK.off + DESK.d + 0.32)) }; break; }
  }
  return best;
}
/** Where they stand: [{ ...personLook, x, z, foot, ... }]. id: the park's; desk: deskAt's */
export function standers(id, poly, free, ground = () => 0, desk = null) {
  const E = edgeOf(poly), n = seedOf(id), out = [], long = E.length ? E[E.length - 1].s : 0, every = Math.max(1, long / 130); let s = dice(n, 1) * 2, g = 0;
  while (s < long - 1 && out.length < CROWD.all) {
    const size = 1 + Math.floor(dice(n, 10 + g * 5) * 3.4);
    for (let i = 0; i < size; i++, s += CROWD.apart + dice(n, 400 + out.length) * 0.35) {
      const e = E[Math.min(E.length - 1, Math.round(s / 0.25))]; if (!e || s >= long) break; const k = out.length, b = CROWD.off[0] + dice(n, 900 + g * 7 + i) * (CROWD.off[1] - CROWD.off[0]), x = e.x + e.nx * b, z = e.z + e.nz * b;
      if (!free(x, z) || (desk && Math.hypot(x - desk.x, z - desk.z) < DESK.w / 2 + 1.2) || out.some((o) => Math.hypot(o.x - x, o.z - z) < CROWD.apart * 0.85)) continue;
      const foot = ground(x, z); out.push({ ...personLook(n, k), x, z, y: foot, foot, dx: -e.nx, dz: -e.nz, v: 0, phase: dice(n, 1300 + k) * 6.28, amp: 0, alarm: 0, play: 1, up: 0, wait: 0, eager: dice(n, 1700 + k) });
    }
    s += (CROWD.gap[0] + dice(n, 11 + g * 5) * (CROWD.gap[1] - CROWD.gap[0])) * every; g++;
  }
  return out;
}
/** The five behind the table: they sit, and watch */
export function judgesAt(desk, ground = () => 0) {
  return desk ? desk.seats.map(([x, z], i) => { const foot = ground(x, z), L = personLook(77031, i); return { ...L, scale: 0.97, look: { ...L.look, bag: false }, x, z, y: foot + DESK.seat, foot, dx: Math.sin(desk.yaw), dz: Math.cos(desk.yaw), v: 0, phase: i, amp: 0, alarm: 0, sit: 1, up: 0, wait: 0, eager: 0.9, judge: 1 }; }) : [];
}
export class Crowd {
  // seated: more of them, on the stands of a city park (hangout.js sitters)
  constructor({ id, poly, start, free, seated = [], ground = () => 0, quality = 'medium' }) {
    this.most = CROWD.most[quality] || CROWD.most.medium; this.desk = deskAt(poly, start, free); this.judges = judgesAt(this.desk, ground); this.all = [...standers(id, poly, free, ground, this.desk), ...seated.map((q, k) => ({ ...q, play: 1, up: 0, wait: 0, eager: dice(seedOf(id), 2300 + k) }))]; this.list = []; this.ask = 0; this.t = 0;
  }
  /** power 0..1: what share of those who stand near `at` put their hands up, and how long */
  cheer(power, at) {
    let n = 0; for (const w of this.list) { const d = Math.hypot(w.x - at.x, w.z - at.z), k = power * (1 - 0.5 * Math.min(1, d / 60)); if (w.eager > 1 - k * (w.judge ? 0.5 : 1)) { w.wait = 0.08 + w.eager * 0.3 + d * 0.004; w.up = Math.max(w.up, 0.7 + power * 1.8 * w.eager); n++; } } return n;
  }
  /** you: { x, z }. Afterwards `list` is who to draw: the judges, and the nearest of the others */
  step(dt, you) {
    this.t += dt; this.ask -= dt;
    if (this.ask <= 0) { this.ask = 0.5; const near = this.all.map((w) => [(w.x - you.x) ** 2 + (w.z - you.z) ** 2 - (w.on ? 30 : 0), w]).filter((q) => q[0] < CROWD.reach ** 2).sort((a, b) => a[0] - b[0]).slice(0, this.most - this.judges.length).map((q) => q[1]); for (const w of this.all) w.on = false; for (const w of near) w.on = true; this.list = [...this.judges, ...near]; }
    for (const w of this.list) {
      // they turn with you, no quicker than people do; somebody who sits turns only so far
      let want = Math.atan2(you.x - w.x, you.z - w.z) - Math.atan2(w.dx, w.dz); want = Math.atan2(Math.sin(want), Math.cos(want)); if (!w.sit) { const A = Math.atan2(w.dx, w.dz) + Math.max(-CROWD.turn * dt, Math.min(CROWD.turn * dt, want)); w.dx = Math.sin(A); w.dz = Math.cos(A); }
      if (w.wait > 0) w.wait -= dt; else if (w.up > 0) w.up = Math.max(0, w.up - dt);
      const on = w.up > 0 && w.wait <= 0 ? 1 : 0; w.alarm += (on - w.alarm) * Math.min(1, dt * (on ? 11 : 4)); if (w.alarm < 0.005) w.alarm = 0;
      // and hop
      if (!w.sit) w.y = w.foot + 0.11 * w.alarm * Math.max(0, Math.sin(this.t * (8.5 + w.eager * 2) + w.phase)) * (w.eager > 0.45 ? 1 : 0);
    }
    return this.list;
  }
}
/** How loud they are about a trick of so many points, or a line: 0 (nobody looks up) .. 1 */
export const wow = (points, line = false) => Math.max(0, Math.min(1, (points / (line ? CROWD.line : CROWD.big) - 0.75) * 0.5));
