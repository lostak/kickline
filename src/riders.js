// People and buses: waiting at the stops, getting on, riding along, getting off. Pure; people.js calls it for whoever has a
// `trip`, and lets passers-by start one. Somebody aboard stays in the list, standing inside the bus where nobody sees them, so
// the shared street (net/street.js) needs nothing extra. (tests/riders.accuracy.test.js)
//
//   w.trip = { at: 'go' | 'wait' | 'board' | 'ride' | 'off', stop, spot, bus, legs, t, stops }
import { poleWay, waitSpots, doorAt } from './bus.js';
import { at } from './drive.js';

export const TRIP = { share: 0.3, start: 0.55, join: 0.4, patience: [150, 400], seats: 8, reach: 2.4 };    // share: of all people, at most, on a trip; start: how full the stops are at first; join: of those walking past; patience: s until they walk on; reach: how close to the pole you pass

// poles: the `busstop` items of dressing.js; free(x, z): room to stand there
export const makeStops = (poles, free) => poles.map((p) => { const way = poleWay(p), spots = waitSpots(p, free).map((q) => ({ ...q, by: null })); return { x: p.x, z: p.z, left: !!p.left, ...way, curb: { x: p.x - way.gx * 0.6 + way.ox * 0.4, z: p.z - way.gz * 0.6 + way.oz * 0.4 }, spots }; }).filter((s) => s.spots.length);

const on = (crowd) => crowd.folk.reduce((n, w) => n + (w.trip ? 1 : 0), 0);
const room = (crowd) => on(crowd) < Math.max(1, Math.floor(crowd.folk.length * TRIP.share));
function begin(crowd, w, stop, spot, state) { spot.by = w; const [a, b] = TRIP.patience; w.hop = null; w.wait = 0; w.trip = { at: state, stop, spot, bus: null, legs: [], t: 0, stops: 0, until: a + crowd.rand() * (b - a) }; }
export function endTrip(w) { if (w.trip && w.trip.spot && w.trip.spot.by === w) w.trip.spot.by = null; w.trip = null; }

// put somebody at a stop, already waiting: at first, and now and then when somebody new turns up
export function seat(crowd, w, near, far) {
  const f = crowd.focus, L = crowd.stops.filter((s) => { const d = Math.hypot(s.x - f.x, s.z - f.z); return d > near && d < far && s.spots.some((q) => !q.by); }); if (!L.length || !room(crowd)) return false;
  const s = L[Math.floor(crowd.rand() * L.length)], free = s.spots.filter((q) => !q.by), q = free[Math.floor(crowd.rand() * free.length)], a = Math.atan2(-s.ox - s.gx * 0.7, -s.oz - s.gz * 0.7);
  endTrip(w); begin(crowd, w, s, q, 'wait'); w.x = w.tx = q.x; w.z = w.tz = q.z; w.dx = Math.sin(a); w.dz = Math.cos(a); w.v = 0; w.amp = 0; w.alarm = 0; return true;
}
// ... or aboard a bus that is somewhere about, to get off further on
export function aboard(crowd, w, cars) {
  const f = crowd.focus, L = cars.filter((c) => c.bus && c.v > 2 && Math.hypot(c.x - f.x, c.z - f.z) < 170 && crowd.folk.filter((o) => o.trip && o.trip.bus === c).length < 3); if (!L.length || !room(crowd)) return false;
  const b = L[Math.floor(crowd.rand() * L.length)]; endTrip(w); w.hop = null; w.wait = 0; w.alarm = 0; w.trip = { at: 'ride', stop: null, spot: null, bus: b, legs: [], t: 0, stops: 0, open: false, until: 0 }; w.x = b.x; w.z = b.z; return true;
}
export function fillStops(crowd) { if (!crowd.stops.length) return; const n = Math.floor(crowd.folk.length * TRIP.share * TRIP.start); for (let i = 0; i < n; i++) seat(crowd, crowd.folk[crowd.folk.length - 1 - i], 4, 110); }
// walking past a stop: some people wait there
export function maybeWait(crowd, w) {
  let by = null; for (const s of crowd.stops) if ((s.x - w.x) ** 2 + (s.z - w.z) ** 2 < TRIP.reach ** 2) { by = s; break; }
  if (by === w.past) return; w.past = by; if (!by || w.hop || w.alarm > 0 || crowd.rand() > TRIP.join) return;
  const q = by.spots.find((o) => !o.by); if (q && room(crowd)) begin(crowd, w, by, q, 'go');
}

// walk (or run) straight at a place, turning as you go, legs with it. -> how far there still is
function toward(w, x, z, dt, pace, face = null) {
  const ex = x - w.x, ez = z - w.z, d = Math.hypot(ex, ez), want = d < 0.02 ? 0 : Math.min(pace, d * 4 + 0.1); w.v += Math.max(-8 * dt, Math.min(4 * dt, want - w.v)); const m = Math.min(d, w.v * dt); if (d > 1e-6) { w.x += ex / d * m; w.z += ez / d * m; }
  const h = d > 0.12 ? Math.atan2(ex, ez) : face, a = Math.atan2(w.dx, w.dz); if (h != null) { const b = Math.atan2(Math.sin(h - a), Math.cos(h - a)), c = a + Math.max(-4.5 * dt, Math.min(4.5 * dt, b)); w.dx = Math.sin(c); w.dz = Math.cos(c); }
  w.phase = (w.phase + m / (1.42 * w.scale) * Math.PI * 2) % (Math.PI * 2); w.amp += (Math.min(1.25, m / dt / 1.35) - w.amp) * Math.min(1, dt * 7); w.tx = w.x; w.tz = w.z; return d - m;
}
// somebody on a board coming at you: a step out of their line. -> where to, or null
function dodge(w, x, z, riders) {
  for (const p of riders) {
    const ex = p.x - w.x, ez = p.z - w.z, d = Math.hypot(ex, ez), sp = Math.hypot(p.vx || 0, p.vz || 0); if (d > 9 || sp < 1.5) continue; const k = Math.max(0, -(ex * p.vx + ez * p.vz) / (sp * sp)); if (k > 1.6) continue;
    const mx = ex + p.vx * k, mz = ez + p.vz * k, miss = Math.hypot(mx, mz); if (miss > 1.15) { if (w.alarm > 0 && miss < 2.2 && k > 0) { w.alarm = Math.max(w.alarm, 0.7); return { x: w.x, z: w.z }; } continue; }
    w.alarm = 1; const nx = -p.vz / sp, nz = p.vx / sp, s = -(mx * nx + mz * nz) >= 0 ? 1 : -1; return { x: w.x + nx * s * 1.2, z: w.z + nz * s * 1.2 };
  }
  return null;
}
// the way back onto the sidewalk's line from here
function rejoin(crowd, w) {
  let best = null; for (const p of crowd.net.paths) { const a = p.tr.pts[0], b = p.tr.pts[p.tr.pts.length - 1]; if (Math.min(Math.hypot(a.x - w.x, a.z - w.z), Math.hypot(b.x - w.x, b.z - w.z)) > p.tr.len + 4) continue; for (let s = 0.2; s < p.tr.len; s += 0.8) { const q = at(p.tr, s), d = Math.hypot(q.x - w.x, q.z - w.z); if (d < 5 && (!best || d < best.d)) best = { p, d, s }; } }
  if (!best) return false; endTrip(w); w.path = best.p; w.s = best.s; w.dir = crowd.rand() < 0.5 ? -1 : 1; w.hop = null; w.lat = w.home; w.past = crowd.stops.find((s) => (s.x - w.x) ** 2 + (s.z - w.z) ** 2 < TRIP.reach ** 2) || null; return true;
}
// the bus at this stop with its doors open
const busAt = (s, cars) => cars.find((c) => { if (!c.bus || !(c.dwell > 0.8) || c.v > 0.1 || c.dx * s.gx + c.dz * s.gz < 0.8) return false; const d = doorAt(c, 0, 0, s.left); return Math.hypot(d.x - s.curb.x, d.z - s.curb.z) < 6 && Math.abs((d.x - s.x) * s.gx + (d.z - s.z) * s.gz) < 2.5; });

// one step for somebody on a trip. -> false: they gave up, or there is nowhere to go on from: people.js finds them a new place
export function stepTrip(crowd, w, dt, { cars = [], riders = [] } = {}) {
  const T = w.trip, s = T.stop, hold = (b) => { if (b.dwell > 0 && b.dwell < 0.7) b.dwell = 0.7; }; T.t += dt; w.alarm = Math.max(0, w.alarm - dt * 1.1);
  if (T.at === 'ride') {
    const b = T.bus; if (!cars.includes(b) || Math.hypot(b.x - w.x, b.z - w.z) > 6) return false;      // (it went off the map, or is somebody else's now)
    w.x = w.tx = b.x; w.z = w.tz = b.z; w.dx = b.dx; w.dz = b.dz; w.v = 0; w.amp = 0; const open = b.dwell > 1;
    if (open && !T.open) { T.stops++; if (crowd.rand() < 0.25 + 0.25 * T.stops) { T.off = 0.5 + crowd.rand() * 1.8; } } T.open = open;
    if (T.off != null && open && (T.off -= dt) <= 0) { const near = crowd.stops.find((q) => busAt(q, [b])); if (near) { const a = doorAt(b, 1, -0.5, near.left), o = doorAt(b, 1, 0.5, near.left), back = (o.x - near.x) * near.gx + (o.z - near.z) * near.gz; w.x = a.x; w.z = a.z; w.dx = -b.dz; w.dz = b.dx; T.at = 'off'; T.t = 0; T.stop = near; T.legs = [o, { x: near.x + near.gx * back + near.ox * 0.95, z: near.z + near.gz * back + near.oz * 0.95 }]; T.off = null; } }
    return true;
  }
  if (T.at === 'off') { if (T.legs.length > 1) hold(T.bus); const q = T.legs[0], away = T.legs.length === 1 && dodge(w, w.x, w.z, riders); if (toward(w, (away || q).x, (away || q).z, dt, w.pace) < 0.15) T.legs.shift(); return T.legs.length ? T.t < 15 : rejoin(crowd, w); }
  if (T.at === 'board') {
    const b = T.bus; hold(b); const last = T.legs.length === 1, q = T.legs[0];
    if (!last && !(b.dwell > 0)) { T.at = 'go'; T.bus = null; return true; }                        // missed it
    // (one at a time through the door)
    if (T.legs.length === 2 && crowd.folk.some((o) => o !== w && o.trip && o.trip.bus === b && o.trip.at === 'board' && o.trip.legs.length < 3 && (o.trip.legs.length < 2 || o.id < w.id) && Math.hypot(o.x - w.x, o.z - w.z) < 0.7)) { toward(w, w.x, w.z, dt, 0, Math.atan2(q.x - w.x, q.z - w.z)); return T.t < 14; }
    if (toward(w, q.x, q.z, dt, w.pace * 1.25) < 0.12) T.legs.shift(); if (!T.legs.length) { if (T.spot.by === w) T.spot.by = null; T.at = 'ride'; T.t = 0; T.stops = 0; T.open = true; } return T.t < 16;
  }
  // on the way to the spot, or standing there looking up the street
  const away = dodge(w, T.spot.x, T.spot.z, riders), face = Math.atan2(-s.ox - s.gx * 0.7, -s.oz - s.gz * 0.7), to = away || T.spot, left = toward(w, to.x, to.z, dt, away ? 3.2 : w.pace, face); if (left < 0.1 && T.at === 'go') T.at = 'wait';
  const b = !away && w.alarm < 0.3 && busAt(s, cars);
  if (b && crowd.folk.filter((o) => o.trip && o.trip.bus === b).length < TRIP.seats) { T.at = 'board'; T.bus = b; T.t = 0; T.legs = [s.curb, doorAt(b, 0, 0.45, s.left), doorAt(b, 0, -0.7, s.left)]; }
  return T.t < T.until || rejoin(crowd, w);
}
