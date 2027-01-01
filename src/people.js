// People on the sidewalks around a real park. Pure logic: where you can walk, taken from the streets, and
// walkers who stroll along, go round corners, wait for a gap or the light before they cross, and get out of
// a skater's way. peopleview.js draws them.
//
//   net   = footNet(roads, { R, blocked, signals })
//   crowd = new People(net, { count, seed })
//   crowd.step(dt, { t, riders: [{ x, z, vx, vz }], cars, focus: { x, z } })
//   crowd.folk: [{ x, z, dx, dz, v, phase, amp, alarm, scale, look }]    crowd.crossing(): who's on the road
import { makeBlocker } from './canopy.js';
import { offset, track, at } from './drive.js';
import { SIDEWALK_W } from './streets.js';
import { BACK } from './backstreets.js';
import { LAWN } from './treelawn.js';
import { pathPieces } from './paths.js';
import { THIGH, SHIN } from './body.js';
import { signalPhase } from './streetscape.js';
import { makeStops, fillStops, maybeWait, seat, aboard, stepTrip, endTrip, TRIP } from './riders.js';

export const LANE = SIDEWALK_W * 0.52;       // how far from the curb people walk, metres
export const STRIDE = 1.42;                  // two steps, metres, at a normal stroll
const STEP = 1.5, MIN = 7, NEAR = 42, KEEP = 125;

// Sidewalk paths: the line LANE metres behind each curb, cut where another street crosses or something is
// in the way; ends are joined round the corner, and across the street.
// `paved(x, z)`: is there really sidewalk here? Paths go only where there is, over gaps of a step or two.
export function footNet(roads, { R = 200, blocked = () => false, paved = () => true, signals = [], trails = [] } = {}) {
  const street = makeBlocker({ segs: (roads || []).flatMap((r) => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, pad: r.hw + 0.35 }))) });
  const paths = [];
  for (const r of roads || []) {
    if (!r.walk && !r.back) continue;
    for (const side of [-1, 1]) {
      if (!r.back && !(side > 0 ? r.walk.right : r.walk.left)) continue;
      const tr = track(offset(r.pts, side * (r.hw + (r.back ? BACK.foot : LANE) + (r.lawn && (side > 0 ? r.lawn.right : r.lawn.left) ? LAWN.walk : 0)))); let run = [], bare = 0, good = 0; const wide = r.back ? 0.28 : 0.55;
      const flush = () => { while (bare-- > 0) run.pop(); bare = 0; if (run.length * STEP >= MIN && good > run.length * 0.75) { const p = track(run); paths.push({ tr: p, hw: r.hw, ends: [[], []] }); } run = []; good = 0; };
      for (let s = 0; s <= tr.len; s += STEP) { const p = at(tr, s); if (Math.hypot(p.x, p.z) < R && !street(p.x, p.z) && ![0, wide, -wide].some((o) => blocked(p.x - p.dz * o, p.z + p.dx * o))) { if (r.back || paved(p.x, p.z)) { bare = 0; good++; } else if (!run.length) continue; else bare++; run.push({ x: p.x, z: p.z }); if (bare > 2) flush(); } else flush(); }
      flush();
    }
  }
  // footpaths: the whole width is theirs
  for (const w of pathPieces(trails)) { const p = track(w.pts); if (p.len > 2.5 && w.pts.every((q) => Math.hypot(q.x, q.z) < R)) paths.push({ tr: p, hw: w.hw, trail: true, ends: [[], []] }); }
  const ends = paths.flatMap((p) => [0, 1].map((e) => { const q = p.tr.pts[e ? p.tr.pts.length - 1 : 0]; return { p, e, x: q.x, z: q.z }; }));
  for (const a of ends) for (const b of ends) {
    if (a.p === b.p && a.e === b.e) continue;
    const d = Math.hypot(a.x - b.x, a.z - b.z); if (d > 17 || (a.p === b.p && d < 3)) continue;
    let wet = 0, stop = false; const n = Math.ceil(d / 0.5); for (let i = 1; i < n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n; if (street(x, z)) wet++; if (blocked(x, z)) stop = true; }
    if (stop) continue;
    if (d < 7.5 && !wet) a.p.ends[a.e].push({ to: b, d, cross: false });
    else if (wet && d > 4.5) {
      // straight over the road only (a corner cut diagonally isn't a crossing)
      const h = at(a.p.tr, a.e ? a.p.tr.len - 0.01 : 0.01), along = Math.abs(((b.x - a.x) * h.dx + (b.z - a.z) * h.dz) / d); if (along < 0.93 && along > 0.37) continue;
      const m = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, sg = signals.find((q) => Math.hypot(q.jx - m.x, q.jz - m.z) < 20);
      // walking north-south goes with the north-south lights
      a.p.ends[a.e].push({ to: b, d, cross: true, signal: sg ? { jx: sg.jx, jz: sg.jz, axis: Math.abs(b.x - a.x) >= Math.abs(b.z - a.z) ? 0 : 1 } : null });
    }
  }
  return { paths, length: paths.reduce((s, p) => s + p.tr.len, 0) };
}

// clothes, hair and skin: indexes the view turns into colours
export const LOOKS = {
  skin: ['#f0c9a4', '#e0ac7e', '#c68642', '#8d5524', '#5c3a21'],
  hair: ['#1b1512', '#3b2417', '#6b4a2b', '#b98d52', '#8c8c8c', '#7a2d1c'],
  top: ['#e8e6e0', '#1f2430', '#3d5a80', '#a63d40', '#588157', '#d9a441', '#6d597a', '#8d99ae', '#264653', '#c97b5a'],
  legs: ['#23303f', '#1c1c1e', '#4a5a70', '#7d6b57', '#3a3f34', '#9a9489'],
};
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// A car standing in the way: walk round its nearer end, not through it. (px, pz) is where they were, tx/tz where
// they'd be with no car there.
function around(w, cars, px, pz, go) {
  for (const c of cars) {
    const ex = w.x - c.x, ez = w.z - c.z; if (Math.abs(ex) > 7 || Math.abs(ez) > 7) continue;
    const a = ex * c.dx + ez * c.dz, b = -ex * c.dz + ez * c.dx, over = c.len / 2 + 0.3 - Math.abs(a), side = c.wid / 2 + 0.3 - Math.abs(b); if (over <= 0 || side <= 0) continue;
    const pa = over < side ? Math.sign(a) * over : 0, pb = over < side ? 0 : Math.sign(b) * side; w.x += pa * c.dx - pb * c.dz; w.z += pa * c.dz + pb * c.dx;
    const tb = -(w.tx - c.x) * c.dz + (w.tz - c.z) * c.dx;
    if (pb && tb * b < 0) { const was = (px - c.x) * c.dx + (pz - c.z) * c.dz, now = (w.x - c.x) * c.dx + (w.z - c.z) * c.dz, k = was + (was < 0 ? -go : go) - now; w.x += k * c.dx; w.z += k * c.dz; }
  }
}

// who person number i of a seed is (the same in everybody's game)
export function personLook(seed, i) {
  const r = rng((seed ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0), one = (a) => a[Math.floor(r() * a.length)];
  return { id: i, pace: 1.15 + r() * 0.4, scale: 0.9 + r() * 0.17, look: { skin: one(LOOKS.skin), hair: one(LOOKS.hair), top: one(LOOKS.top), legs: one(LOOKS.legs),
    cut: Math.floor(r() * 3), sleeves: r() < 0.6, cap: r() < 0.18, bag: r() < 0.22, white: r() < 0.4, brolly: Math.floor(r() * 8) } };          // (drawn last: everybody's game agrees on the rest)
}
// What people walk on, from the level: its sidewalks, curb ramps and driveways
export const pavement = (streets) => makeBlocker({ polys: (streets || []).filter((q) => q.kind === 'sidewalk' || q.kind === 'ramp' || q.kind === 'slope' || q.kind === 'drop' || q.kind === 'driveway').map((q) => q.pts) });

export class People {
  constructor(net, { count = 24, seed = 1, focus = { x: 0, z: 0 }, poles = [], free } = {}) {
    this.stops = makeStops(poles, free); this.net = net; this.seed = seed >>> 0; this.rand = rng(seed); this.focus = focus; this.folk = [];
    let near = 0; for (const p of net.paths) for (let s = 3; s < p.tr.len; s += 6) { const q = at(p.tr, s); if (Math.hypot(q.x - focus.x, q.z - focus.z) < KEEP) near += 6; }
    const n = Math.min(count, Math.floor(near / 22));
    for (let i = 0; i < n; i++) { const w = this.make(this.folk.length); if (this.place(w, 6)) this.folk.push(w); }
    fillStops(this);
  }
  make(i) {
    const r = this.rand; return { ...personLook(this.seed, i), x: 0, z: 0, dx: 0, dz: 1, v: 0, phase: r() * 6.28, amp: 0, alarm: 0, lat: 0, home: (r() - 0.5) * 0.7, side: 0, hop: null, wait: 0, trip: null, past: null };
  }
  // carry on with somebody else's people (net/street.js) from where they are
  adopt(folk, seed) {
    this.seed = seed; for (const w of this.folk) endTrip(w); this.folk = [];
    folk.forEach((q) => {
      const w = this.make(q.id); let best = null, bd = 1.8;
      for (const p of this.net.paths) { const a = p.tr.pts[0], b = p.tr.pts[p.tr.pts.length - 1]; if (Math.min(Math.hypot(a.x - q.x, a.z - q.z), Math.hypot(b.x - q.x, b.z - q.z)) > p.tr.len) continue; for (let s = 0.5; s < p.tr.len; s++) { const c = at(p.tr, s), d = Math.hypot(c.x - q.x, c.z - q.z); if (d < bd) { bd = d; best = { p, s, c }; } } }
      // half way over a street: find the crossing they're on
      let hop = null; if (!best) for (const p of this.net.paths) for (const e of [0, 1]) for (const o of p.ends[e]) if (o.cross && !hop) { const a = p.tr.pts[e ? p.tr.pts.length - 1 : 0], ux = (o.to.x - a.x) / o.d, uz = (o.to.z - a.z) / o.d, s = (q.x - a.x) * ux + (q.z - a.z) * uz; if (s > 0 && s < o.d && Math.abs(-(q.x - a.x) * uz + (q.z - a.z) * ux) < 1.5 && ux * q.dx + uz * q.dz > 0.5) hop = { path: p, x: a.x, z: a.z, to: o.to, d: o.d, s, cross: true, signal: o.signal, go: true }; }
      if (best) { w.path = best.p; w.s = best.s; w.dir = best.c.dx * q.dx + best.c.dz * q.dz < 0 ? -1 : 1; } else if (hop) { w.path = hop.path; w.hop = hop; w.dir = 1; w.s = 0; } else { if (this.place(w, NEAR)) this.folk.push(w); return; }
      w.lat = w.home; w.x = q.x; w.z = q.z; w.dx = q.dx; w.dz = q.dz; w.v = Math.min(w.pace, q.v || 0); w.phase = q.phase; w.amp = q.amp; w.alarm = q.alarm; this.folk.push(w);
    });
  }
  place(w, clear) {
    const f = this.focus, r = this.rand; endTrip(w);
    for (let k = 0; k < 60; k++) {
      const p = this.net.paths[Math.floor(r() * this.net.paths.length)]; if (!p) return false;
      const s = r() * p.tr.len, q = at(p.tr, s), d = Math.hypot(q.x - f.x, q.z - f.z);
      if (d > KEEP - 8 || d < clear || r() > Math.min(1, p.tr.len / 40) * Math.min(1, 70 / d)) continue;
      w.path = p; w.s = s; w.dir = r() < 0.5 ? -1 : 1; w.hop = null; w.wait = 0; w.alarm = 0; w.lat = w.home; w.v = w.pace; w.x = w.z = NaN;
      this.pose(w, 1); return true;
    }
    return false;
  }
  // where the walker is, and which way they face (they turn, they don't snap)
  pose(w, k, most = Infinity) {
    const q = w.hop ? this.hopAt(w) : at(w.path.tr, w.s), d = w.hop ? 1 : w.dir, dx = q.dx * d, dz = q.dz * d;
    const x = q.x - dz * w.lat, z = q.z + dx * w.lat;
    w.tx = x; w.tz = z;
    if (Number.isNaN(w.x)) { w.x = x; w.z = z; w.dx = dx; w.dz = dz; return; }
    let mx = (x - w.x) * k, mz = (z - w.z) * k; const m = Math.hypot(mx, mz); if (m > most) { mx *= most / m; mz *= most / m; }
    w.x += mx; w.z += mz;
    let a = Math.atan2(w.dx, w.dz), b = Math.atan2(dx, dz) - a; b = Math.atan2(Math.sin(b), Math.cos(b)); a += b * Math.min(1, k * 0.8); w.dx = Math.sin(a); w.dz = Math.cos(a);
  }
  hopAt(w) { const h = w.hop, k = Math.min(1, h.s / h.d), ex = h.to.x - h.x, ez = h.to.z - h.z, L = Math.hypot(ex, ez) || 1; return { x: h.x + ex * k, z: h.z + ez * k, dx: ex / L, dz: ez / L }; }
  crossing() { return this.folk.filter((w) => w.hop && w.hop.cross && w.hop.go); }
  // safe to step off the curb? the light, and no car that would have to brake for you
  mayCross(w, t, cars) {
    const h = w.hop; if (h.signal) { const other = signalPhase(t, { ...h.signal, axis: 1 - h.signal.axis }), mine = signalPhase(t, h.signal), later = signalPhase(t + (h.d / w.pace) * 700, h.signal); if (mine !== 'green' || other !== 'red' || later === 'red') return false; }
    const ex = h.to.x - h.x, ez = h.to.z - h.z, L = Math.hypot(ex, ez) || 1, T = h.d / w.pace + 0.8;
    for (const c of cars) for (let k = 0; k <= T; k += 0.8) { const x = c.x + c.dx * c.v * k, z = c.z + c.dz * c.v * k, a = ((x - h.x) * ex + (z - h.z) * ez) / L, b = Math.abs(-(x - h.x) * ez + (z - h.z) * ex) / L; if (a > -2 && a < L + 2 && b < (h.signal ? 2.5 : 5)) return false; }
    return true;
  }
  next(w) {
    const e = w.dir > 0 ? 1 : 0, all = w.path.ends[e], r = this.rand, round = all.filter((q) => !q.cross), over = all.filter((q) => q.cross);
    const pick = over.length && (r() < 0.4 || !round.length) && r() < 0.85 ? over : round; if (!pick.length) { w.dir *= -1; w.home = -w.home; return; }
    const q = pick[Math.floor(r() * pick.length)], a = w.path.tr.pts[e ? w.path.tr.pts.length - 1 : 0];
    w.hop = { x: a.x, z: a.z, to: q.to, d: Math.max(0.3, q.d), s: 0, cross: q.cross, signal: q.signal, go: !q.cross }; w.wait = 0;
  }
  step(dt, { t = 0, riders = [], cars = [], shut = [], focus = this.focus } = {}) {
    this.focus = focus; dt = Math.min(0.1, dt); if (!(dt > 0)) return;
    for (const w of this.folk) {
      // (out of sight: somebody else turns up nearer by. Those on a bus ride on for a while)
      if (Math.hypot(w.x - focus.x, w.z - focus.z) > KEEP && !(w.trip && w.trip.at === 'ride' && w.trip.t < 90)) { if (!(this.stops.length && this.rand() < 0.5 && (aboard(this, w, cars) || seat(this, w, NEAR, KEEP - 8)))) this.place(w, NEAR); continue; }
      if (this.stops.length && !w.trip) maybeWait(this, w);
      if (w.trip) { if (!stepTrip(this, w, dt, { cars, riders })) this.place(w, NEAR); continue; }
      let want = w.pace, dodge = 0;
      if (w.hop && !w.hop.go) { want = 0; w.wait += dt; if (w.wait > 0.6 && this.mayCross(w, t, cars)) w.hop.go = true; else if (w.wait > 25) { w.hop = null; w.dir *= -1; w.wait = 0; } }
      else if (w.hop && w.hop.cross) want = w.pace * 1.15;
      // a train is coming (trainlines.js): not onto its track
      for (const g of shut) { const ex = g.x - w.x, ez = g.z - w.z; if (Math.abs(ex) > 20 || Math.abs(ez) > 20) continue; const d = Math.abs(ex * g.nx + ez * g.nz), go = (ex * g.nx + ez * g.nz) * (w.dx * g.nx + w.dz * g.nz); if (d > 2.6 && d < 4.2 && go > 0.3) want = 0; }
      // somebody on a board coming at you: stop, and step out of their line
      for (const p of riders) {
        const ex = p.x - w.x, ez = p.z - w.z, d = Math.hypot(ex, ez), sp = Math.hypot(p.vx || 0, p.vz || 0); if (d > 9) continue;
        const near = sp > 1.5 ? Math.max(0, Math.min(1, -(ex * p.vx + ez * p.vz) / (sp * sp))) : 0, mx = ex + (p.vx || 0) * near, mz = ez + (p.vz || 0) * near, miss = Math.hypot(mx, mz);
        if (miss > 1.15 && d > 0.9) { if (w.alarm > 0 && miss < 2.2 && near > 0) { w.alarm = Math.max(w.alarm, 0.7); if (!(w.hop && w.hop.cross)) want = 0; } continue; }   // (out of the way: stand there until they've gone by)
        w.alarm = 1; want = w.hop && w.hop.go && w.hop.cross ? w.pace * 1.8 : 0;
        // which side of their line you're on (seen the way you face)
        const across = -mx * -w.dz - mz * w.dx, sgn = Math.abs(across) > 0.05 ? Math.sign(across) : (w.side || 1); w.side = sgn; dodge = sgn * 1.15;
      }
      // two on the same bit of sidewalk walk side by side or past each other, not through
      let aside = 0; for (const o of this.folk) if (o !== w) { const ex = o.x - w.x, ez = o.z - w.z, d = ex * ex + ez * ez; if (d < 1.6 && (ex * w.dx + ez * w.dz) > -0.5) { const a = -ex * w.dz + ez * w.dx; aside = (Math.abs(a) > 0.03 ? -Math.sign(a) : w.pace > o.pace ? 1 : -1) * 0.42; break; } }
      w.alarm = Math.max(0, w.alarm - dt * 1.1); if (!w.alarm) w.side = 0;
      const lat = Math.max(-1.15, Math.min(0.95, dodge ? w.lat + dodge : w.alarm > 0.25 ? w.lat : aside ? w.lat + aside : w.home)), dl = Math.max(-3.4 * dt, Math.min((dodge ? 3.4 : 0.7) * dt, lat - w.lat));
      w.lat += dodge ? dl : Math.max(-0.7 * dt, Math.min(0.7 * dt, dl));
      w.v += Math.max(-6 * dt, Math.min(2.5 * dt, want - w.v)); if (w.v < 0.02) w.v = 0;
      const ds = w.v * dt;
      if (w.hop) { if (w.hop.go) w.hop.s += ds; if (w.hop.s >= w.hop.d) { const e = w.hop.to; w.path = e.p; w.dir = e.e ? -1 : 1; w.s = e.e ? e.p.tr.len - 0.01 : 0.01; w.hop = null; } }
      else { w.s += w.dir * ds; if (w.s <= 0 || w.s >= w.path.tr.len) { w.s = Math.max(0, Math.min(w.path.tr.len, w.s)); this.next(w); } }
      // legs go by the ground really covered
      const px = w.x, pz = w.z; this.pose(w, Math.min(1, dt * 9), (dodge ? 4 : 2.4) * dt); if (cars.length) around(w, cars, px, pz, 1.4 * dt); const moved = Math.hypot(w.x - px, w.z - pz);
      w.phase = (w.phase + (moved / (STRIDE * w.scale)) * Math.PI * 2) % (Math.PI * 2); w.amp += (Math.min(1.25, moved / dt / 1.35) - w.amp) * Math.min(1, dt * 7);
    }
  }
}
// Skated right into somebody?
export const bump = (folk, p, r = 0.42) => folk.find((w) => (w.x - p.x) ** 2 + (w.z - p.z) ** 2 < r * r) || null;

// The walk itself (the view's shader does the same sums): where a foot is, ahead of the hip and off the
// ground, for a leg at `phase` (0..2π) with swing `amp` (1 = a normal stroll). Leg lengths in metres.
export { THIGH, SHIN };
export const SWING = 0.44, KNEE = 0.95, EVEN = 0.96, CARRY = 0.3;   // EVEN: how steadily the leg swings (1 = a zigzag), so the planted foot keeps up with the ground; CARRY: the thigh leads the bent knee through, or the foot kicks up behind
// The shoe's own tip (rad, + = toe up): heel first, flat while you stand on it, toes last
export const HEEL_IN = 0.24, TOE_OFF = 0.34;
export const shoeTip = (phase, amp) => { const s = Math.sin(phase), k = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); }; return amp * (HEEL_IN * k((s - 0.7) / 0.3) - TOE_OFF * k((-s - 0.6) / 0.4)); };
export function footAt(phase, amp) {
  const hip = SWING * amp * Math.asin(EVEN * Math.sin(phase)) / Math.asin(EVEN) + CARRY * amp * Math.max(0, Math.cos(phase)) ** 2, knee = KNEE * amp * Math.max(0, Math.cos(phase)) ** 1.5;
  return { z: THIGH * Math.sin(hip) + SHIN * Math.sin(hip - knee), up: THIGH + SHIN - THIGH * Math.cos(hip) - SHIN * Math.cos(hip - knee) };
}
