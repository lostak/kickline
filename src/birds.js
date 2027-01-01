// Pigeons. A few flocks peck about near you on level, open ground, and go up all at once when you ride at them (or a car
// comes through): up and away from whoever it was, twice or more round over the spot, and down again once it is quiet.
// They keep inside the open air over their own spot, so none ever flies through a house. Pure: birdview.js draws them,
// tests/birds.accuracy.test.js scares them. Everybody has their own: nothing of it is sent.
import { rng } from './daily.js';

export const BIRDS = {
  flocks: { low: 1, medium: 2, high: 3 }, each: [6, 11],     // how many at once, and how many birds are in one
  cell: 30, first: 13, from: 38, keep: 92,       // m: one possible spot in every square this big; how near one may start, how near one may turn up later, how far they are kept
  open: [6, 13], flat: 0.22,                     // m of open air they need round them, and use at most; m the ground may rise or fall under them
  near: 3.2, per: 0.62, most: 11,                // m from somebody they go up at: standing, more for each m/s, at most
  car: [3.3, 0.2], clear: 7.5,                  // the same of a car that drives, which keeps to its street, and they know it; m that must be clear of cars before they come down
  calm: 11, round: 6.5,                          // m that must be clear before they come down; s in the air at least
  high: [5.5, 9], fast: 9.5, climb: 4.2,         // m over the ground they circle at; m/s
  peck: 0.34,                                    // m/s they walk
};
const hash = (i, j, seed) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(seed, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// how far round (x, z) the air is open: 0 where birds can't have a spot
export function openAt(world, blocked, x, z) {
  const y = world.height(x, z), F = BIRDS.flat; if (!Number.isFinite(y) || blocked(x, z)) return 0; let R = 0;
  for (const r of [1.2, 2.4]) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; if (!(Math.abs(world.height(x + Math.cos(a) * r, z + Math.sin(a) * r) - y) < F)) return 0; }
  for (let r = 3; r <= BIRDS.open[1]; r += 1) { for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; if (blocked(x + Math.cos(a) * r, z + Math.sin(a) * r)) return R >= BIRDS.open[0] ? R : 0; } R = r - 0.5; }
  return R;
}

export class Birds {
  // blocked(x, z): a house, water, a street. half: the map's half size
  constructor(world, { blocked = () => false, count = 2, seed = 1, focus = { x: 0, z: 0 }, half = world.size || 200 } = {}) {
    this.world = world; this.blocked = blocked; this.count = count; this.seed = seed; this.half = half; this.rand = rng(seed); this.flocks = []; this.known = new Map(); this.due = 0; this.focus = focus; this.ups = 0;
    this.fill(BIRDS.first, BIRDS.keep - 12, 60);
  }
  // the spot in square (i, j): the same each time you come by, or null
  spot(i, j) {
    const k = i + ',' + j; if (this.known.has(k)) return this.known.get(k); let q = null;
    const C = BIRDS.cell; for (let t = 0; t < 4 && !q; t++) { const r = rng(hash(i, j, this.seed + t)), x = (i + 0.1 + 0.8 * r()) * C, z = (j + 0.1 + 0.8 * r()) * C; if (Math.max(Math.abs(x), Math.abs(z)) > this.half - 14) continue; const R = openAt(this.world, this.blocked, x, z); if (R) q = { k, x, z, R, y: this.world.height(x, z) }; }
    this.known.set(k, q); return q;
  }
  // more flocks, from spots between `from` and `to` m away, looking at no more than `most` squares
  fill(from, to, most = 3) {
    const f = this.focus, C = BIRDS.cell, r = this.rand;
    for (let n = 0; n < most && this.flocks.length < this.count; n++) {
      const a = r() * Math.PI * 2, d = from + Math.sqrt(r()) * (to - from), q = this.spot(Math.floor((f.x + Math.cos(a) * d) / C), Math.floor((f.z + Math.sin(a) * d) / C)); if (!q || this.flocks.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 24)) continue;
      const away = Math.hypot(q.x - f.x, q.z - f.z); if (away >= from && away <= to) this.flocks.push(this.flock(q));
    }
  }
  flock(q) {
    const r = this.rand, [lo, hi] = BIRDS.each, n = lo + Math.floor(r() * (hi - lo + 1)), F = { ...q, up: false, t: 0, way: r() < 0.5 ? 1 : -1, birds: [] };
    for (let i = 0; i < n; i++) { const b = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: r() * 6.283, bank: 0, pitch: 0, open: 0, flap: r() * 6.283, beat: 0, nod: 0, look: Math.floor(r() * 256), wait: r() * 2, walk: 0, air: false, late: 0, home: null }; this.perch(F, b); b.x = b.home.x; b.z = b.home.z; b.y = b.home.y; F.birds.push(b); }
    return F;
  }
  // where one comes down: near the middle, not on top of another
  perch(F, b) {
    const r = this.rand; let best = null, far = -1;
    for (let k = 0; k < 6; k++) { const a = r() * 6.283, d = 0.3 + 2 * Math.sqrt(r()), x = F.x + Math.cos(a) * d, z = F.z + Math.sin(a) * d, m = F.birds.reduce((n, o) => (o === b || !o.home ? n : Math.min(n, Math.hypot(o.home.x - x, o.home.z - z))), 9); if (m > far) { far = m; best = { x, z }; } }
    b.home = { ...best, y: this.world.height(best.x, best.z) };
  }
  // threats: [{ x, z, v, car }]. -> the flocks that went up just now
  step(dt, focus, threats = []) {
    dt = Math.min(0.05, dt); if (!(dt > 0)) return []; this.focus = focus; const gone = [];
    this.flocks = this.flocks.filter((F) => Math.hypot(F.x - focus.x, F.z - focus.z) < BIRDS.keep);
    if ((this.due -= dt) < 0) { this.due = 0.5; if (this.flocks.length < this.count) this.fill(BIRDS.from, BIRDS.keep - 12); }
    for (const F of this.flocks) {
      let who = null, gap = Infinity;
      for (const p of threats) { const d = Math.hypot(p.x - F.x, p.z - F.z), v = p.v || 0; gap = Math.min(gap, p.car ? d + BIRDS.calm - BIRDS.clear : d); if (!F.up && d < 2 + (p.car && v > 1 ? BIRDS.car[0] + v * BIRDS.car[1] : Math.min(BIRDS.most, BIRDS.near + v * BIRDS.per))) who = who || p; }
      F.t += dt;
      if (who) { F.up = true; F.t = 0; this.ups++; gone.push(F); for (const b of F.birds) { const d = Math.hypot(b.x - who.x, b.z - who.z) || 1; b.late = Math.min(0.5, d * 0.035) + this.rand() * 0.12; b.k = 0.45 + 0.5 * this.rand(); b.h = BIRDS.high[0] + (BIRDS.high[1] - BIRDS.high[0]) * this.rand(); b.from = { x: (b.x - who.x) / d, z: (b.z - who.z) / d }; b.a = Math.atan2(b.from.z, b.from.x) + (this.rand() - 0.5) * 1.2; } }
      else if (F.up && F.t > BIRDS.round && gap > BIRDS.calm) { F.up = false; F.t = 0; for (const b of F.birds) { this.perch(F, b); b.late = this.rand() * 1.6; } }
      for (const b of F.birds) if (b.air || (F.up && F.t > b.late)) this.fly(F, b, dt); else this.peck(F, b, dt);
    }
    return gone;
  }
  fly(F, b, dt) {
    if (!b.air) { b.air = true; b.vx = b.from.x * 2.6; b.vz = b.from.z * 2.6; b.vy = 3.2; }
    const down = !F.up && F.t > b.late, R = F.R * b.k; let tx, ty, tz, most = BIRDS.fast;
    if (down) { const h = b.home, d = Math.hypot(h.x - b.x, h.z - b.z); tx = h.x; tz = h.z; ty = h.y + Math.max(0, d - 0.4) * 0.55; most = Math.min(BIRDS.fast, 1.1 + d * 1.6); if (d < 0.12 && b.y < h.y + 0.05) { b.air = false; b.x = h.x; b.z = h.z; b.y = h.y; b.vx = b.vy = b.vz = b.bank = b.pitch = b.beat = 0; b.wait = 0.5 + this.rand(); return; } }
    else { const on = Math.min(1, Math.max(0, F.t - b.late - 0.5) * 1.5); b.a += F.way * dt * on * Math.min(1.5, 6.6 / R); b.round = on; tx = F.x + Math.cos(b.a) * R; tz = F.z + Math.sin(b.a) * R; ty = F.y + b.h; }
    // steer for it: so much faster or slower a second and no more, which is what makes them swing round
    let wx = (tx - b.x) * 2.4, wy = (ty - b.y) * 1.7, wz = (tz - b.z) * 2.4; if (!down) { wx -= Math.sin(b.a) * F.way * 6 * b.round; wz += Math.cos(b.a) * F.way * 6 * b.round; } const w = Math.hypot(wx, wz); if (w > most) { wx *= most / w; wz *= most / w; } wy = Math.max(-3.4, Math.min(BIRDS.climb, wy));
    let ax = wx - b.vx, ay = wy - b.vy, az = wz - b.vz; const a = Math.hypot(ax, ay, az), top = (down ? 26 : 17) * dt; if (a > top) { ax *= top / a; ay *= top / a; az *= top / a; }
    b.vx += ax; b.vy += ay; b.vz += az; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    const g = this.world.height(b.x, b.z); if (b.y < g) { b.y = g; if (b.vy < 0) b.vy = 0; }
    // never out of their own piece of open air
    const ox = b.x - F.x, oz = b.z - F.z, o = Math.hypot(ox, oz); if (o > F.R - 0.4) { const k = (F.R - 0.4) / o; b.x = F.x + ox * k; b.z = F.z + oz * k; const out = (b.vx * ox + b.vz * oz) / o; if (out > 0) { b.vx -= out * ox / o; b.vz -= out * oz / o; } }
    const v = Math.hypot(b.vx, b.vz); if (v > 0.6) { const to = turn(Math.atan2(b.vx, b.vz) - b.yaw), q = Math.max(-7 * dt, Math.min(7 * dt, to)); b.yaw += q; b.bank += (Math.max(-0.9, Math.min(0.9, q / dt * v * 0.075)) - b.bank) * Math.min(1, dt * 6); }
    const low = down && b.y < b.home.y + 1.6; b.pitch += ((low ? 0.75 : Math.max(-0.4, Math.min(0.7, b.vy * 0.16))) - b.pitch) * Math.min(1, dt * 7);
    b.open = Math.min(1, b.open + dt * 9); const work = low || b.vy > 0.5 || F.t < 1.4 ? 1 : 0.35 + 0.35 * Math.sin(b.look + F.t * 1.3); b.beat += (work - b.beat) * Math.min(1, dt * 6); b.flap = (b.flap + dt * (24 + 20 * b.beat)) % 6.2832; b.nod = 0;
  }
  peck(F, b, dt) {
    b.open = Math.max(0, b.open - dt * 5); b.wait -= dt;
    if (b.walk > 0) { b.walk -= dt; const x = b.x + Math.sin(b.yaw) * BIRDS.peck * dt, z = b.z + Math.cos(b.yaw) * BIRDS.peck * dt, y = this.world.height(x, z); if (Math.hypot(x - F.x, z - F.z) < 2.6 && Math.abs(y - b.y) < 0.06) { b.x = x; b.z = z; b.y = y; } else { b.yaw += 2.2; b.walk = 0; } b.nod = 0.22 * Math.abs(Math.sin(b.walk * 9)); return; }
    if (b.wait > 0) { b.nod = b.dip ? Math.max(0, Math.sin(b.wait * 9)) : b.nod * Math.max(0, 1 - dt * 8); return; }
    const r = this.rand(); b.dip = r < 0.55; if (r > 0.45) { b.walk = 0.4 + this.rand() * 1.2; b.yaw += (this.rand() - 0.5) * 2.4; } b.wait = b.walk + 0.4 + this.rand() * 1.5;
  }
  each(fn) { for (const F of this.flocks) for (const b of F.birds) fn(b, F); }
}
export const birdMax = (q) => (BIRDS.flocks[q] || 2) * BIRDS.each[1];
