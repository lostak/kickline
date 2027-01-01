// Moving traffic on the real streets around a park. Pure logic: a road network from the map's streets,
// and cars that keep their lane, keep their distance, obey lights and stop signs, take turns at
// junctions, and brake for anybody on the road. render.js draws them, main.js handles being hit and
// holding on to a bumper (skitching).
//
//   net  = roadNet(roads, { R, left, signals, signs })
//   city = new Traffic(net, { count, seed })
//   city.step(dt, { t, riders: [{ x, z, vx, vz }], focus: { x, z } })     every frame
//   city.cars: [{ x, z, dx, dz, v, len, wid, h, suv, colour, brake, grow }]     with { bikes: n } some of them are bikes (cyclists.js): the last ones
import { CAR, MAJOR, signalPhase } from './streetscape.js';
import { kerbs } from './bikelanes.js';
import { mixOf, mopedsOf, pick } from './carkinds.js';
import { mopedLook } from './moped.js';
import { BUS, isBus, busLook, busLines } from './bus.js';
import { RIDES, bikeLook, bikeWays, isBike, numberOf } from './cyclists.js';

// Where people drive on the left (boxes are enough: a park is never on a border river)
const LEFT = [[49.8, 61, -11, 1.8], [30, 46, 129.5, 146], [24, 30, 122.9, 132], [-48, -9.9, 112, 179], [-35, -8, 11.5, 41], [-12, 5, 29, 42], [5.5, 28, 68, 92.6], [5, 20.4, 97.4, 105.6], [-11, 7.4, 95, 141], [22.1, 22.6, 113.8, 114.5], [17.6, 18.6, -78.5, -76], [35.4, 35.8, 14.1, 14.6], [34.5, 35.8, 32.2, 34.7], [12.9, 13.4, -59.7, -59.4], [10, 11.4, -62, -60.5]];
export const drivesLeft = (lat, lon) => LEFT.some(([a, b, c, d]) => lat >= a && lat <= b && lon >= c && lon <= d);

const SPEED = { trunk: 14, primary: 13.5, secondary: 12.5, tertiary: 11, unclassified: 9, residential: 8, living_street: 4.5 };
const cls = (r) => ((r.tags || {}).highway || '').replace(/_link$/, '');
const oneway = (t) => (t.oneway === 'yes' || t.oneway === '1' || t.junction === 'roundabout' ? 1 : t.oneway === '-1' ? -1 : 0);
const lerp = (a, b, k) => a + (b - a) * k;

// a polyline with its length along it; at(s) = point and unit heading
export function track(pts) {
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  return { pts, cum, len: cum[cum.length - 1] };
}
export function at(tr, s) {
  const { pts, cum } = tr; let lo = 0, hi = pts.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
  const a = pts[lo], b = pts[hi], L = cum[hi] - cum[lo] || 1e-6, k = (s - cum[lo]) / L;
  return { x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k), dx: (b.x - a.x) / L, dz: (b.z - a.z) / L };
}
// shift a line sideways: + is to the right of the way it runs
export function offset(pts, d) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], p = pts[i], b = pts[Math.min(n - 1, i + 1)];
    let ax = p.x - a.x, az = p.z - a.z, bx = b.x - p.x, bz = b.z - p.z; const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
    if (la) { ax /= la; az /= la; } if (lb) { bx /= lb; bz /= lb; }
    if (!la) { ax = bx; az = bz; } if (!lb) { bx = ax; bz = az; }
    let mx = ax + bx, mz = az + bz; const lm = Math.hypot(mx, mz) || 1; mx /= lm; mz /= lm;
    const k = d / Math.max(0.5, mx * ax + mz * az);      // mitre, held back on hairpins
    out.push({ x: p.x - mz * k, z: p.z + mx * k });
  }
  return out;
}
// the part of a line between two distances along it
export function slice(tr, s0, s1) {
  const out = [at(tr, s0)]; for (let i = 0; i < tr.pts.length; i++) if (tr.cum[i] > s0 + 0.05 && tr.cum[i] < s1 - 0.05) out.push(tr.pts[i]); out.push(at(tr, s1));
  return out.map((p) => ({ x: p.x, z: p.z }));
}
// the way through a junction from one lane to the next: a curve that leaves and arrives in line
// big: a bus, which keeps out further before it turns in, or its middle would cut the corner
export function turnPath(a, b, big = false) {
  const d = Math.hypot(b.x - a.x, b.z - a.z), cos = a.dx * b.dx + a.dz * b.dz, n = d < 0.5 ? 1 : cos > 0.996 ? 3 : 12;
  const k = d * (big && cos < 0.9 ? 0.64 : cos > 0 ? 0.4 : 0.55), out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t, p = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    out.push({ x: p[0] * a.x + p[1] * (a.x + a.dx * k) + p[2] * (b.x - b.dx * k) + p[3] * b.x, z: p[0] * a.z + p[1] * (a.z + a.dz * k) + p[2] * (b.z - b.dz * k) + p[3] * b.z });
  }
  return out;
}

// how many meters of a lane lie on a track: closer than half a tram, half a car and a hand
function onTrack(tr, trams) {
  let m = 0; for (let s = 1; s < tr.len; s += 2) { const p = at(tr, s); if (trams.some((l) => l.pts.some((b, i) => { const a = l.pts[i - 1]; if (!a || Math.abs(a.x - p.x) > 14 || Math.abs(a.z - p.z) > 14) return false; const vx = b.x - a.x, vz = b.z - a.z, k = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.z - a.z) * vz) / (vx * vx + vz * vz || 1))); return Math.hypot(a.x + vx * k - p.x, a.z + vz * k - p.z) < 2.4; }))) m += 2; } return m;
}
// trams: lines { pts } of those that run in the street. Where a lane lies on their track it is theirs alone (they go by the clock and wait for nobody)
export function roadNet(roads, { R = 390, left = false, signals = [], signs = [], trams = [] } = {}) {
  // drivable streets, cut where they leave the map
  const ways = [];
  for (const r of roads || []) {
    const c = cls(r); if (!SPEED[c] || r.hw < 1.55) continue;
    let run = null; const flush = () => { if (run && run.pts.length > 1) ways.push(run); run = null; };
    // (a long straight can cross the whole map with no point on it: give it one where it comes closest)
    const line = r.pts.flatMap((p, i) => { const a = r.pts[i - 1]; if (!a) return [p]; const vx = p.x - a.x, vz = p.z - a.z, k = -(a.x * vx + a.z * vz) / (vx * vx + vz * vz || 1), m = { x: a.x + vx * k, z: a.z + vz * k }; return k > 0 && k < 1 && Math.hypot(a.x, a.z) >= R && Math.hypot(p.x, p.z) >= R && Math.hypot(m.x, m.z) < R - 1 ? [m, p] : [p]; });
    line.forEach((p, i) => {
      const inn = Math.hypot(p.x, p.z) < R, q = line[i - 1];
      const cut = () => { let lo = 0, hi = 1; const f = (k) => Math.hypot(lerp(q.x, p.x, k), lerp(q.z, p.z, k)) < R; const s0 = f(0); for (let n = 0; n < 24; n++) { const m = (lo + hi) / 2; if (f(m) === s0) lo = m; else hi = m; } return { x: lerp(q.x, p.x, lo), z: lerp(q.z, p.z, lo), edge: true }; };
      if (inn) { if (!run) { run = { pts: [], r }; if (q) run.pts.push(cut()); } const l = run.pts[run.pts.length - 1]; if (!l || Math.hypot(l.x - p.x, l.z - p.z) > 0.02) run.pts.push({ x: p.x, z: p.z }); }
      else if (run) { run.pts.push(cut()); flush(); }
    });
    flush();
  }
  // an end that stops against the middle of another street joins it there (vector-tile streets do that)
  for (const w of ways) { w.x0 = w.z0 = Infinity; w.x1 = w.z1 = -Infinity; for (const p of w.pts) { w.x0 = Math.min(w.x0, p.x - 1.5); w.x1 = Math.max(w.x1, p.x + 1.5); w.z0 = Math.min(w.z0, p.z - 1.5); w.z1 = Math.max(w.z1, p.z + 1.5); } }
  for (const w of ways) for (const e of [0, w.pts.length - 1]) {
    const p = w.pts[e]; if (p.edge) continue;
    let best = null;
    for (const o of ways) if (o !== w && p.x >= o.x0 && p.x <= o.x1 && p.z >= o.z0 && p.z <= o.z1) for (let i = 1; i < o.pts.length; i++) {
      const a = o.pts[i - 1], b = o.pts[i]; if (Math.min(a.x, b.x) - 1.5 > p.x || Math.max(a.x, b.x) + 1.5 < p.x || Math.min(a.z, b.z) - 1.5 > p.z || Math.max(a.z, b.z) + 1.5 < p.z) continue;
      const vx = b.x - a.x, vz = b.z - a.z, k = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.z - a.z) * vz) / (vx * vx + vz * vz || 1))), d = Math.hypot(a.x + vx * k - p.x, a.z + vz * k - p.z);
      if (d < 1.5 && (!best || d < best.d)) best = { d, o, i, a, b, k };
    }
    if (!best) continue;
    const { o, i, a, b, k } = best, L = Math.hypot(b.x - a.x, b.z - a.z), near = k * L < 1.5 ? a : (1 - k) * L < 1.5 ? b : null;
    if (near) { if (!near.edge) { p.x = near.x; p.z = near.z; } } else { p.x = lerp(a.x, b.x, k); p.z = lerp(a.z, b.z, k); o.pts.splice(i, 0, { x: p.x, z: p.z }); }
  }
  // junctions are shared points
  const nodes = new Map(), key = (p) => `${Math.round(p.x * 5)},${Math.round(p.z * 5)}`, uses = new Map();
  for (const w of ways) w.pts.forEach((p, i) => { const k = key(p); uses.set(k, (uses.get(k) || 0) + (i === 0 || i === w.pts.length - 1 ? 2 : 1)); });
  const node = (p) => { const k = key(p); let n = nodes.get(k); if (!n) nodes.set(k, n = { x: p.x, z: p.z, out: [], in: [], rideOut: [], rideIn: [], edge: !!p.edge, arms: 0, wide: 0, using: [] }); n.edge = n.edge || !!p.edge; return n; };
  // (bikes have ways of their own, on any street here, once there is a lane for them somewhere)
  const arcs = [], bikes = [], sides = new Map(ways.map((w) => [w, kerbs(w.r.tags || {}, w.r.hw, left)])), ride = [...sides.values()].some((q) => q.lanes.left || q.lanes.right);
  for (const w of ways) {
    const t = w.r.tags || {}, side = sides.get(w), left1 = 2 * w.r.hw - side.carsLeft - side.carsRight; let s = 0;
    // (where two cars can't pass each other they all go the same way, whatever the map says: which one is up to where the street lies)
    const ow = oneway(t) || (left1 < 4 && left1 >= 2.2 ? (Math.round(w.r.pts[0].x + w.r.pts[0].z) & 1 ? 1 : -1) : 0);
    for (let i = 1; i < w.pts.length; i++) {
      if (i < w.pts.length - 1 && uses.get(key(w.pts[i])) < 2) continue;
      const pts = w.pts.slice(s, i + 1); s = i;
      const a = node(pts[0]), b = node(pts[pts.length - 1]); if (a === b) continue;
      a.arms++; b.arms++;
      const c = cls(w.r), v = SPEED[c], hw = w.r.hw, major = MAJOR.test(c);
      // the lanes share what the parked cars and the bike lanes leave; + is right of the way the street was drawn
      const ml = side.carsLeft, mr = side.carsRight, W = 2 * hw - ml - mr, mid = (ml - mr) / 2;
      const wide = W >= (ow ? 2.2 : 4), drv = left ? -1 : 1, lined = (major || Number(t.lanes) >= 2) && hw - Math.max(ml, mr) >= 2;
      // where a centre line is painted each way has its own half; elsewhere they share the middle of what's free
      const laneAt = (k) => (lined ? k * Math.min(3, (hw - (k > 0 ? mr : ml)) / 2) : mid + k * Math.min(3, W / 4));
      const mk = (line, from, to, k) => { const arc = { from, to, tr: track(offset(line, k)), v, hw, major, live: wide, way: w.r, room: ow ? W : lined ? hw - Math.max(ml, mr) : W / 2 }; from.out.push(arc); to.in.push(arc); arcs.push(arc);
        // (a bus lane beside it, for the buses: how far to the right of this one)
        const way = line === pts ? 1 : -1, q = side.bus.find((o) => o.dir === way && o.edge) || side.bus.find((o) => o.dir === way); if (q) { arc.busAt = way * (q.a + q.b) / 2 - k; arc.room = Math.max(arc.room, BUS.room); } return arc; };
      let f = null, g = null;
      if (ow >= 0) f = mk(pts, a, b, ow ? mid : laneAt(drv));
      if (ow <= 0) g = mk(pts.slice().reverse(), b, a, -(ow ? mid : laneAt(-drv)));
      if (f && g) { f.rev = g; g.rev = f; }
      if (!ride) continue; const pair = [];
      for (const q of bikeWays(side, hw, oneway(t), left)) { const back = q.way < 0, from = back ? b : a, to = back ? a : b, arc = { from, to, tr: track(offset(back ? pts.slice().reverse() : pts, q.off * q.way)), v: RIDES.v, hw, major, live: true, way: w.r, room: 1, bike: true, strip: q.strip }; from.rideOut.push(arc); to.rideIn.push(arc); bikes.push(arc); pair.push(arc); }
      if (pair.length > 1) { pair[0].rev = pair[1]; pair[1].rev = pair[0]; }
    }
  }
  if (trams.length) for (const a of arcs) if (a.live && onTrack(a.tr, trams) > 12) { a.live = false; a.trams = true; }
  // no dead ends: a car only enters a street it can drive out of
  for (let again = true; again;) { again = false; for (const a of arcs) if (a.live && !a.to.edge && !a.to.out.some((b) => b.live && b !== a.rev)) { a.live = false; again = true; } }
  for (let again = true; again;) { again = false; for (const a of bikes) if (a.live && !a.to.edge && !a.to.rideOut.some((b) => b.live && b !== a.rev)) { a.live = false; again = true; } }
  const live = arcs.filter((a) => a.live), rides = bikes.filter((a) => a.live), all = live.concat(rides);
  for (const n of nodes.values()) for (const k of ['out', 'in', 'rideOut', 'rideIn']) n[k] = n[k].filter((a) => a.live);
  for (const n of nodes.values()) n.merge = n.rideIn.some((a) => a.strip) && n.rideOut.some((b) => !b.strip);      // (a bike lane ends: one after the other)
  // how far it is from each street to the next bike lane: whoever has left one looks for another
  for (const a of rides) a.away = a.strip ? 0 : 999; for (let again = true; again;) { again = false; for (const a of rides) if (!a.strip) for (const b of a.to.rideOut) if (b !== a.rev && b.away + a.tr.len < a.away - 1e-6) { a.away = b.away + a.tr.len; again = true; } }
  // room for the junction: a lane ends before the crossing street (and its crosswalk)
  for (const a of all) for (const [n, end] of [[a.from, 0], [a.to, 1]]) {
    const L = a.tr.len, h = at(a.tr, end ? L - 0.01 : 0.01); let cross = 0;
    if (n.arms > 2) for (const b of n.in.concat(n.out)) if (b !== a && b !== a.rev) { const q = at(b.tr, b.from === n ? 0.01 : b.tr.len - 0.01); if (Math.abs(q.dx * h.dx + q.dz * h.dz) < 0.8) cross = Math.max(cross, b.hw); }
    let trim = n.edge && n.arms < 2 ? 0 : Math.min(L * 0.4, n.arms > 2 ? Math.max(3, cross + 4.2) : 3);
    // streets that come together at a sharp angle: the junction starts where they are a car apart
    if (n.arms > 2) for (const b of n.in.concat(n.out)) if (b !== a && b !== a.rev && b.way !== a.way) {
      const LB = b.tr.len, out = b.from === n, away = (tr, len, fromStart, d) => at(tr, fromStart ? d : len - d);
      for (; trim < L * 0.45; trim += 1) {
        const p = away(a.tr, L, !end, trim); let gap = Infinity;
        for (let e = Math.max(0, trim - 3); e <= Math.min(LB, trim + 3); e += 1) { const q = away(b.tr, LB, out, e); gap = Math.min(gap, Math.hypot(q.x - p.x, q.z - p.z)); }
        if (gap > 2.35) break;
      }
    }
    a[end ? 'trim1' : 'trim0'] = trim;
  }
  for (const a of all) {
    const L = a.tr.len; a.lane = track(slice(a.tr, a.trim0, L - a.trim1)); a.start = at(a.lane, 0); a.end = at(a.lane, a.lane.len);
    a.start.dx = at(a.lane, 0.01).dx; a.start.dz = at(a.lane, 0.01).dz;
  }
  // lights and stop signs, at the lanes they face
  for (const a of all) {
    const axis = Math.abs(a.end.dx) >= Math.abs(a.end.dz) ? 0 : 1, n = a.to;
    const sg = signals.find((q) => q.axis === axis && Math.hypot(q.jx - n.x, q.jz - n.z) < 14);
    if (a.tr.len < 20) continue;                       // (inside one big junction: you're already through)
    if (sg) a.signal = { jx: sg.jx, jz: sg.jz, axis };
    else if (!sg && n.arms > 2) a.stop = signs.some((q) => Math.hypot(q.x - a.end.x, q.z - a.end.z) < 14 && q.fx * a.end.dx + q.fz * a.end.dz < -0.8);
  }
  // a roundabout or a divided road is several junctions in a few metres: their ways can cross
  const used = [...nodes.values()].filter((n) => n.out.length || n.in.length || n.rideOut.length || n.rideIn.length);
  for (const n of used) n.near = used.filter((m) => m === n || (m.arms > 1 && Math.hypot(m.x - n.x, m.z - n.z) < 9));
  return { nodes: used, arcs: live, bikes: rides, left };
}

const PASS = 1.55;                                // m from the middle of a car to somebody on a bike it goes by
export const KEEP = 250, NEAR = 130;         // cars live within KEEP of you, and never appear closer than NEAR
const ONE = [0], LONG = [-4.2, 0, 4.2];           // where a car is, for the others; a bus is several of them in a row
const NOW = [0], SOON = [0, 0.5];
const GAP = 1.6, ACC = 1.9, SOFT = 2.6, HARD = 8, HEAD = 1.5;
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// what car number i of a seed looks like (the same in everybody's game)
export function carLook(seed, i) {
  if (isBike(i)) return bikeLook(seed, i);
  const r = rng((seed ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0), u = r(), len = lerp(CAR.len[0], CAR.len[1], r());
  const car = { id: i, len, wid: CAR.wid, ...pick(mixOf(seed), u, r()), temper: 0.9 + r() * 0.22 }; return isBus(i) ? { ...car, ...busLook((car.temper - 0.9) / 0.22) } : mopedLook(seed, i, mopedsOf(seed), car) || car;
}
// one of them on the bridge, the other under it
// Does this turn cut across a bus that goes along beside it in its own lane?
const across = (bus, seg) => { if (!bus.bus || Math.abs(bus.aside) < 1.5 || !seg.arc) return false; const a = seg.from.end, b = seg.arc.start, side = a.dx * b.dz - a.dz * b.dx; return Math.abs(side) > 0.35 && side * bus.aside > 0; };
const apart = (a, b) => Math.abs(a.y - b.y) > 3;

export class Traffic {
  constructor(net, { count = 18, seed = 1, focus = { x: 0, z: 0 }, stops = [], bikes = 0 } = {}) {
    this.net = net; busLines(net, stops, at); this.seed = seed >>> 0; this.rand = rng(seed); this.cars = []; this.t = 0; this.focus = focus;
    let total = 0;                                       // metres of lane near the park
    for (const a of net.arcs) for (let d = 5; d < a.lane.len; d += 10) { const p = at(a.lane, d); if (Math.hypot(p.x - focus.x, p.z - focus.z) < KEEP) total += 10; }
    const n = Math.min(count, Math.floor(total / 110));
    // (no street here a bus fits down: the next number is a car again)
    const busy = net.arcs.some((a) => a.bus && a.lane.len > 40);
    for (let i = 0; i < n + 3 && this.cars.length < n; i++) { if (isBus(i) && !busy) continue; const c = this.make(i); if (this.place(c, 22)) { c.grow = 1; this.cars.push(c); } }
    // and people on bikes, where there are lanes for them
    this.strips = (net.bikes || []).filter((a) => a.strip && a.lane.len >= 12); let lanes = 0;
    if (bikes) for (const a of this.strips) for (let d = 5; d < a.lane.len; d += 10) { const p = at(a.lane, d); if (Math.hypot(p.x - focus.x, p.z - focus.z) < KEEP) lanes += 10; }
    for (let k = 0, m = Math.min(bikes, RIDES.most, Math.ceil(lanes / RIDES.apart)); k < m; k++) { const c = this.make(numberOf(k)); if (this.place(c, 12)) { c.grow = 1; this.cars.push(c); } }
  }
  make(i) {
    return { ...carLook(this.seed, i), x: 0, z: 0, dx: 0, dz: 1, v: 0, brake: false, grow: 1, segs: [], s: 0, prev: null, held: [], stuck: 0, waited: 0, blocked: null, aside: 0, slew: 0 };
  }
  // carry on with somebody else's cars (net/street.js) from where they are: along a street, or halfway round a
  // corner (those used to vanish and turn up streets away, one car in eight)
  adopt(cars, seed) {
    for (const c of this.cars) this.free(c); this.cars = []; this.seed = seed;
    const lost = [];
    for (const q of cars) {
      const c = this.make(q.id), way = this.wayAt(q, c);
      if (way) {
        // (two in one spot were squeezing past each other in a jam: they go on doing that)
        if (this.cars.some((o) => o.segs[0].arc === way.seg.arc && o.segs[0].from === way.seg.from && Math.abs(o.s - way.s) < (o.len + c.len) / 2 + 0.3)) c.ghost = 4;
        c.segs = way.seg.turn ? [way.seg, { tr: way.seg.arc.lane, arc: way.seg.arc }] : [way.seg]; c.prev = way.prev; c.s = way.s; c.v = q.v;
        // to the centimetre: slide it along until the car itself, not a point on its line, is where it was
        const gap = () => { this.pose(c); return Math.hypot(c.x - q.x, c.z - q.z); }, L = way.seg.tr.len - 0.01;
        this.plan(c);
        for (let step = 1, d = gap(); step > 0.01; step /= 2) for (const k of [-step, step]) for (;;) { const s0 = c.s; c.s = Math.max(0, Math.min(L, s0 + k)); const e = gap(); if (e < d - 1e-6) d = e; else { c.s = s0; break; } }
        this.pose(c); this.cars.push(c);
        // the junction it's in is taken, also with only the nose or the tail in it
        const hold = (seg) => { if (seg && seg.shared && !c.held.includes(seg.node)) { seg.node.using.push({ car: c, seg }); c.held.push(seg.node); } };
        if (way.seg.turn) hold(way.seg); else { if (c.s < c.len / 2) hold(way.out); if (way.seg.tr.len - c.s < c.len / 2) hold(c.segs[1]); }
      } else lost.push(c);
    }
    for (const c of lost) if (this.place(c, NEAR)) this.cars.push(c);      // (once everybody else has their spot)
  }
  // the lane or the turn that somebody at q, heading that way, is on
  wayAt(q, { bus = false, bike = false, len = 4.5 } = {}) {
    let best = null; const axle = len * 0.29;
    const look = (seg, prev) => { const T = seg.tr; for (let s = 0; s < T.len; s += Math.min(1, T.len / 4)) { const p = at(T, s), d = Math.hypot(p.x - q.x, p.z - q.z), cos = p.dx * q.dx + p.dz * q.dz, cost = d + 5 * (1 - cos); if (d < 5 && cos > 0.5 && (!best || cost < best.cost)) best = { seg, s, prev, cost }; } };
    const behind = (a) => track(slice(a.lane, Math.max(0, a.lane.len - 8), a.lane.len));
    const nodes = new Set();
    for (const a of (bike ? this.net.bikes || [] : this.net.arcs)) {
      const p0 = a.start, p1 = a.end, reach = a.lane.len + 40;
      if (Math.hypot(p0.x - q.x, p0.z - q.z) > reach && Math.hypot(p1.x - q.x, p1.z - q.z) > reach) continue;
      look({ tr: a.lane, arc: a }, null); nodes.add(a.to);
    }
    for (const n of nodes) if (Math.hypot(n.x - q.x, n.z - q.z) < 45) for (const a of bike ? n.rideIn : n.in) for (const b of bike ? n.rideOut : n.out) if (b !== a.rev) look(this.turn(a, b, bus), behind(a));
    // just out of a corner: the back axle is still in it
    if (best && !best.seg.turn && best.s < axle + 2.7) { const b = best.seg.arc; let near = Infinity; for (const a of bike ? b.from.rideIn : b.from.in) if (b !== a.rev) { const seg = this.turn(a, b, bus), t = seg.tr, p = at(t, Math.max(0, t.len + best.s - axle * 2)), d = Math.hypot(p.x - (q.x - q.dx * axle), p.z - (q.z - q.dz * axle)); if (d < near) { near = d; best.prev = t; best.out = seg; } } }
    return best;
  }
  // the way from the end of one street, through the junction, onto another
  turn(a, b, big = false) {
    const n = a.to, tr = track(turnPath(a.end, b.start, big)), turn = Math.acos(Math.max(-1, Math.min(1, a.end.dx * b.start.dx + a.end.dz * b.start.dz)));
    return { tr, turn: true, big, small: !!a.bike, node: n, arc: b, from: a, shared: n.arms > 2 || turn > 0.45 || !!n.merge, vmax: turn < 0.15 ? Infinity : Math.max(2.6, Math.sqrt(((big ? 1.3 : 2.4) * tr.len) / turn)) };
  }
  // put a car on a street: likelier on busy ones and near the park, never on top of somebody
  place(c, clear) {
    const f = this.focus, r = this.rand, from = c.bike ? this.strips : this.net.arcs;
    for (let k = 0; k < 150; k++) {
      const a = from[Math.floor(r() * from.length)]; if (!a || a.lane.len < 12 || (c.bus && (!a.bus || a.lane.len < 30))) continue;
      const s = c.bus ? c.len + r() * (a.lane.len - 2 * c.len) : 4 + r() * (a.lane.len - 8), p = at(a.lane, s), d = Math.hypot(p.x - f.x, p.z - f.z);
      if (d > KEEP - 15 || d < clear || r() > (a.major || c.bike ? 1 : 0.4) * Math.min(1, 160 / d)) continue;
      let room = 99; for (const o of this.cars) if (o !== c) room = Math.min(room, Math.hypot(o.x - p.x, o.z - p.z));
      if (room < (c.bus ? 20 : c.bike ? 7 : 14) || (c.bus && k < 100 && this.cars.some((o) => o !== c && o.bus && Math.hypot(o.x - p.x, o.z - p.z) < 110))) continue;
      this.free(c); c.segs = [{ tr: a.lane, arc: a }]; c.prev = null; c.s = s; c.y = undefined; c.v = Math.min(a.v * 0.8, Math.sqrt(2 * SOFT * Math.max(0, Math.min(a.lane.len - s - c.len / 2, room - 8)))); c.stuck = 0; c.waited = 0; c.grow = 0; c.stopped = false; c.aside = c.bus ? a.busAt || 0 : 0; c.slew = 0;
      this.plan(c); this.pose(c); return true;
    }
    return false;
  }
  free(c) { for (const n of c.held) n.using = n.using.filter((u) => u.car !== c); c.held = []; }
  // always know the way through the next junction and the street after it
  plan(c) {
    while (c.segs.length < 7) {
      const a = c.segs[c.segs.length - 1].arc, n = a.to; if (n.edge && n.arms < 2) return;
      let opts = (c.bike ? n.rideOut : n.out).filter((b) => b !== a.rev); if (!opts.length) return;
      const w = opts.map((b) => { const cos = b.start.dx * a.end.dx + b.start.dz * a.end.dz; return (cos > 0.7 ? 4 : cos < -0.75 ? 0.05 : 1) * (b.major ? 1.6 : 1) * (c.bus ? (b.bus ? 1 : 1e-6) * (cos > 0.7 ? 4 : 1) : 1) * (c.bike ? (b.strip ? 9 : 40 / (40 + b.away)) : 1); }); let k = this.rand() * w.reduce((x, y) => x + y, 0), i = 0;
      while (i < w.length - 1 && (k -= w[i]) > 0) i++;
      const b = opts[i]; c.segs.push(this.turn(a, b, c.bus), { tr: b.lane, arc: b });
    }
  }
  // a point s metres along from the start of where the car is now (behind it too, for the back axle)
  along(c, s) {
    if (s < 0) { if (c.prev && c.prev.len > 0.01) return at(c.prev, Math.max(0, c.prev.len + s)); const p = at(c.segs[0].tr, 0); return { ...p, x: p.x + p.dx * s, z: p.z + p.dz * s }; }
    for (let i = 0; i < c.segs.length; i++) { const L = c.segs[i].tr.len; if (s <= L || i === c.segs.length - 1) return at(c.segs[i].tr, Math.min(s, L)); s -= L; }
    return null;
  }
  pose(c) {
    const w = c.len * 0.29, f = this.along(c, c.s + w), b = this.along(c, c.s - w), L = Math.hypot(f.x - b.x, f.z - b.z);
    c.x = (f.x + b.x) / 2; c.z = (f.z + b.z) / 2; if (L > 0.3) { c.dx = (f.x - b.x) / L; c.dz = (f.z - b.z) / L; } else { c.dx = f.dx; c.dz = f.dz; }
    // (out of its line, past a bike)
    if (c.aside || c.slew) { const k = Math.atan(c.slew / Math.max(3, c.v)), cs = Math.cos(k), sn = Math.sin(k), dx = c.dx, dz = c.dz; c.x -= dz * c.aside; c.z += dx * c.aside; c.dx = dx * cs - dz * sn; c.dz = dz * cs + dx * sn; }
    const S = c.segs[0]; c.up = !!(S.arc.way.up || (S.from && S.from.way.up));      // on a bridge (bridges.js)
  }
  // may this car go through the junction now? Others already in it are fine when the two ways don't meet
  mayEnter(c, i) {
    // junctions with no room to wait between them are taken together or not at all
    const all = [c.segs[i]]; while (all.length < 3 && c.segs[i + 2] && c.segs[i + 1].tr.len < c.len + 3) { i += 2; if (c.segs[i].shared && !c.held.includes(c.segs[i].node)) all.push(c.segs[i]); }
    if (!all.every((q) => this.clear(c, q))) return false;
    for (const seg of all) { seg.node.using.push({ car: c, seg }); c.held.push(seg.node); }
    return true;
  }
  clear(c, seg) {
    const n = seg.node;
    for (const m of n.near) for (const u of m.using) if (u.car !== c && (u.seg.from !== seg.from ? meet(u.seg, seg) : across(u.car, seg) || across(c, u.seg))) return false;
    // and is there room on the other side? (never stop in the middle of a junction)
    const T = seg.arc.start, far = (c.len / 2 + 4.8) ** 2; for (const o of this.cars) if (o !== c && o.v < 1.5) for (const u of o.bus ? LONG : ONE) { const x = o.x + o.dx * u - T.x, z = o.z + o.dz * u - T.z; if (x * x + z * z < far && x * T.dx + z * T.dz > -1 && Math.abs(-x * T.dz + z * T.dx) < (c.bike || o.bike ? 1 : 1.4)) return false; }
    return true;
  }
  step(dt, { t = 0, riders = [], focus = this.focus } = {}) {
    this.focus = focus; this.rides = this.cars.some((c) => c.bike); dt = Math.min(0.1, dt); if (!(dt > 0)) return;
    for (const c of this.cars) this.drive(c, dt, t, riders);
    for (const c of this.cars) {
      const d = Math.hypot(c.x - focus.x, c.z - focus.z);
      if (d > KEEP || c.done || (c.stuck > 25 && d > 60)) { if (this.place(c, NEAR)) c.done = false; }
      c.grow = Math.min(1, c.grow + dt * 2);
    }
  }
  // How far a car moves over for somebody on a bike in front of it, m to the right: as far as it takes to go by, when nobody comes the other way
  past(c) {
    if (c.bus || c.segs[0].turn || !this.rides) return 0; let go = 0; const left = c.segs[0].tr.len - c.s;
    for (const o of this.cars) {
      if (!o.bike || o.dx * c.dx + o.dz * c.dz < 0.8 || apart(o, c)) continue; const ex = o.x - c.x, ez = o.z - c.z, a = ex * c.dx + ez * c.dz, b = -ex * c.dz + ez * c.dx + c.aside;
      if (a < -c.len / 2 - 2 || a > 26 || Math.abs(b) > PASS || (!c.aside && left < a + 22)) continue;      // (b: from its own line, not from where it is now; not just before a junction)
      const to = b > 0 ? b - PASS : b + PASS; if (Math.abs(to) > Math.abs(go)) go = to;
    }
    if (!go || Math.abs(go) > 1.6) return 0;
    for (const o of this.cars) if (o !== c && !o.bike && !apart(o, c)) { const ex = o.x - c.x, ez = o.z - c.z, a = ex * c.dx + ez * c.dz, b = -ex * c.dz + ez * c.dx + c.aside, on = o.dx * c.dx + o.dz * c.dz < -0.3; if (a > -4 && a < (on ? 62 : 9) && Math.abs(b - go) < 2.15 && (on || a < 0)) return 0; }
    return go;
  }
  // A bus drives in the lane that is there for it: how far to the right that is, m. It is back in the common way before it turns off or the lane ends
  lane(c) {
    const S = c.segs[0], left = S.tr.len - c.s, T = S.turn ? S : c.segs[1], next = c.segs[S.turn ? 1 : 2], own = S.arc.busAt || 0, ends = T && (Number.isFinite(T.vmax) || (next && !next.arc.busAt)); c.back = false;
    const to = ends && (S.turn || left < 12 + 4.5 * Math.abs(c.aside || own)) ? 0 : own; if (Math.abs(to - c.aside) < 0.3) return to;
    for (const o of this.cars) if (o !== c && !apart(o, c)) for (const u of o.bus ? LONG : ONE) { const ex = o.x + o.dx * u - c.x, ez = o.z + o.dz * u - c.z, a = ex * c.dx + ez * c.dz, b = -ex * c.dz + ez * c.dx; if (Math.abs(a) < (c.len + (o.bus ? 3 : o.len)) / 2 + (a < 0 ? 2 + Math.max(0, o.v - c.v) * 1.5 : 2) && b * (to - c.aside) > 0 && Math.abs(b) < Math.abs(to - c.aside) + 1.5) { if (!to) c.back = 1; return c.aside; } }      // (somebody beside it: it waits)
    if (!to) c.back = 2; return to;
  }
  drive(c, dt, t, riders) {
    const seg = c.segs[0], half = c.len / 2, look = 5 + (c.v * c.v) / (2 * SOFT) + half + 6;
    let want = seg.arc.v * c.temper, hard = false, wait = false; c.blocked = null;
    const stopIn = (d, b = SOFT) => { want = Math.min(want, Math.sqrt(Math.max(0, 2 * b * (d - 0.15)))); };
    if (seg.turn) want = Math.min(want, seg.vmax);
    // the way ahead: slow for the turns, stop for the light, the sign or the queue in the junction
    let end = seg.tr.len - c.s, lane = seg;
    for (let i = 1; i < c.segs.length && end < look; i++) {
      const nx = c.segs[i], line = end - half;
      end += nx.tr.len;
      if (!nx.turn) { lane = nx; continue; }
      if (Number.isFinite(nx.vmax)) want = Math.min(want, Math.sqrt(nx.vmax ** 2 + 2 * SOFT * Math.max(0, line + half)));
      if (!nx.shared || c.held.includes(nx.node)) continue;
      const a = lane.arc, ph = a.signal ? signalPhase(t, a.signal) : 'green', canStop = line > (c.v * c.v) / (2 * 4.5);
      if (i === 1 && a.stop && c.v < 0.4 && line < 2) { c.waited += dt; if (c.waited > 0.9) c.stopped = true; }
      const go = (ph === 'green' || (ph === 'yellow' && !canStop && line > -1)) && (!a.stop || (i === 1 && c.stopped));
      if (!(go && line < 2 + (c.v * c.v) / (2 * SOFT) && this.mayEnter(c, i))) { stopIn(line); wait = ph !== 'green'; break; }      // (nothing past it matters yet)
    }
    // a bus: to the next stop, and a while there with the doors open
    if (c.dwell > 0) { c.dwell -= dt; want = 0; } else if (c.bus) for (let i = 0, d = -c.s; i < c.segs.length && d < look; d += c.segs[i++].tr.len) {
      const q = c.segs[i]; if (q.turn || !q.arc.stops) continue;
      for (const s of q.arc.stops) { const gap = d + s - half; if (gap < -0.6 || (c.last && c.last[0] === q.arc && c.last[1] === s)) continue; stopIn(gap); if (gap < 0.6 && c.v < 0.25) { c.dwell = BUS.dwell * (0.7 + 0.6 * this.rand()); c.last = [q.arc, s]; } }
    }
    if (c.back && !seg.turn && Math.abs(c.aside) > 0.3) { const room = seg.tr.len - c.s - half; if (c.back === 1) stopIn(room - 2 * Math.abs(c.aside) - 1); else want = Math.min(want, Math.max(1.2, 1.5 * room / Math.abs(c.aside))); }      // (not into the junction before it is back in the common way)
    // bends in the street itself
    const h0 = this.along(c, c.s), h1 = this.along(c, c.s + 9), bend = Math.acos(Math.max(-1, Math.min(1, h0.dx * h1.dx + h0.dz * h1.dz)));
    if (bend > 0.12) want = Math.min(want, Math.sqrt((2.6 * 9) / bend));
    // whoever is in the way: the car in front, or somebody on a board
    const cand = [], slide = c.bus ? 1.5 : 1.1, over = c.bike ? 0 : c.bus ? this.lane(c) : this.past(c); { const was = c.aside; c.aside += Math.max(-slide * dt, Math.min(slide * dt, over - was)) * Math.min(1, c.v / 2); const k = (c.aside - was) / dt; c.slew += (k - c.slew) * Math.min(1, dt * 5); if (!over && Math.abs(c.aside) < 1e-3 && Math.abs(c.slew) < 1e-3) c.aside = c.slew = 0; }
    for (const o of this.cars) if (o !== c && !apart(o, c)) for (const u of o.bus ? LONG : ONE) { const x = o.x + o.dx * u, z = o.z + o.dz * u; if ((x - c.x) * c.dx + (z - c.z) * c.dz > (c.bus ? 0 : -3) && Math.abs(x - c.x) < look && Math.abs(z - c.z) < look) cand.push({ x, z, r: o.bike && c.bike ? 0.75 : (o.back === 2 ? 2.6 : o.bus || c.bus ? 1.75 : 1.45) - (o.bike || c.bike ? 0.2 : 0), back: half + (o.bus ? 1.4 : o.len / 2) + HEAD, v: Math.max(0, o.v * (o.dx * c.dx + o.dz * c.dz)), o }); }
    // (where a rider will be in half a second counts for those who cross its way, not for one who rolls along behind it: a car braked hard
    // for whoever let go of its bumper, since at its own speed that point lies inside the car)
    for (const p of riders) if (!p.towed && !apart(p, c) && !(p.gate && (p.gx * c.dx + p.gz * c.dz < 0.5 || (p.x - c.x) * c.dx + (p.z - c.z) * c.dz < half))) for (const q of (p.x - c.x) * c.dx + (p.z - c.z) * c.dz < -half && (p.vx || 0) * c.dx + (p.vz || 0) * c.dz > 0 ? NOW : SOON) { const x = p.x + (p.vx || 0) * q, z = p.z + (p.vz || 0) * q; if (Math.abs(x - c.x) < look && Math.abs(z - c.z) < look) cand.push({ x, z, r: c.bike ? 0.95 : GAP, back: half + 1.8, v: 0, rider: true, walking: p.walking }); }
    if (cand.length) for (let d = 0.5; d < look; d += 1.2) {
      const p = this.along(c, c.s + d); let any = false; if (over || c.aside) { const w = c.aside + Math.max(-d * 0.14, Math.min(d * 0.14, over - c.aside)); p.x -= p.dz * w; p.z += p.dx * w; }
      for (let i = cand.length - 1; i >= 0; i--) {
        const q = cand[i], ex = q.x - p.x, ez = q.z - p.z, a = ex * p.dx + ez * p.dz;
        if (Math.abs(-ex * p.dz + ez * p.dx) > q.r || a < -0.6 || a > 0.6) { any = true; continue; }
        const gap = d + a - q.back;
        if (q.rider) { if (gap < 2) hard = true; if (gap < 6) c.blocked = q.walking && c.blocked !== 'rider' ? 'walker' : 'rider'; stopIn(gap, gap < 8 ? HARD * 0.8 : SOFT); if (Math.sqrt(Math.max(0, 2 * HARD * 0.8 * gap)) < c.v) hard = true; } else if (!(c.ghost > 0)) { want = Math.min(want, gap > 0 ? Math.sqrt(q.v * q.v + 2 * SOFT * gap) : q.v * 0.6); if (gap < 0.3 && q.v < 0.3) want = 0; if (c.v > q.v + 1 && c.v * c.v - q.v * q.v > 2 * SOFT * 1.5 * gap) hard = true; if (gap < 3 && c.v < 0.5) { if (!c.blocked) c.blocked = 'car'; if (q.o.wait && q.o.dx * c.dx + q.o.dz * c.dz > 0.5) wait = true; } }
        cand.splice(i, 1);
      }
      if (!any && !cand.length) break;
    }
    const v0 = c.v; c.v = Math.max(0, c.v + Math.max(-(hard ? HARD : SOFT * 1.7) * dt, Math.min((c.bike ? RIDES.acc : ACC) * dt, want - c.v)));
    c.brake = c.v < v0 - 0.4 * dt || c.v < 0.3;
    // gridlock never lasts: after a while the oldest one squeezes past (waiting at a red light, or behind somebody who is, is not gridlock)
    c.wait = wait; c.stuck = c.v < 0.2 && !wait && c.blocked !== 'rider' && c.blocked !== 'walker' ? c.stuck + dt : 0; if (c.stuck > 40) { c.ghost = 4; c.stuck = 0; } if (c.ghost > 0) c.ghost -= dt;
    c.s += (c.v + v0) / 2 * dt;
    while (c.s >= c.segs[0].tr.len) {
      const done = c.segs.length === 1; if (done) { c.s = c.segs[0].tr.len; c.done = true; this.free(c); break; }
      const g = c.segs.shift(); c.s -= g.tr.len; c.stopped = false; c.waited = 0;
      // the last few metres behind, for the back axle (several short pieces can fit under one car)
      const back = c.prev && g.tr.len < 6 ? track(c.prev.pts.concat(g.tr.pts.slice(1))) : g.tr; c.prev = back.len > 8 ? track(slice(back, back.len - 8, back.len)) : back;
      this.plan(c);
    }
    // out of the junction once the back bumper is
    if (c.held.length && !c.segs[0].turn && c.s > half) { const ahead = (h) => c.segs.some((q) => q.node === h); for (const h of c.held) if (!ahead(h)) h.using = h.using.filter((u) => u.car !== c); c.held = c.held.filter(ahead); }
    this.pose(c);
  }
}
// do two ways through a junction come within a car's width of each other?
const met = new WeakMap();
function meet(a, b) {
  const near = (Number.isFinite(a.vmax) || Number.isFinite(b.vmax) ? 2.4 : 1.9) + (a.big || b.big ? 0.6 : 0) - (a.small && b.small ? 1.1 : a.small || b.small ? 0.35 : 0);      // a turning car swings wide
  let m = met.get(a); if (!m) met.set(a, m = new WeakMap()); if (m.has(b)) return m.get(b);
  let hit = false; const pa = [], pb = []; for (const [s, o] of [[a, pa], [b, pb]]) for (let d = -2.4; d <= s.tr.len + 2.4; d += 1) { const q = at(s.tr, Math.max(0, Math.min(s.tr.len, d))), e = d < 0 ? d : d > s.tr.len ? d - s.tr.len : 0; o.push({ x: q.x + q.dx * e, z: q.z + q.dz * e }); }
  for (const p of pa) { for (const q of pb) if ((p.x - q.x) ** 2 + (p.z - q.z) ** 2 < near ** 2) { hit = true; break; } if (hit) break; }
  m.set(b, hit); return hit;
}

// Did a rider run into a car (or it into them)? Returns { car, lx, lz } with where on the car.
export function hitCar(cars, p, y, carY, pad = 0.28) {
  for (const c of cars) {
    const ex = p.x - c.x, ez = p.z - c.z, lz = ex * c.dx + ez * c.dz, lx = -ex * c.dz + ez * c.dx;
    if (Math.abs(lz) > c.len / 2 + pad || Math.abs(lx) > c.wid / 2 + pad) continue;
    if (y - carY(c) > c.h * 0.92 || y < carY(c) - 1.9) continue;               // sailed over the top, or it's on the bridge over you
    return { car: c, lx, lz };
  }
  return null;
}
// The bumper to hold on to: the back of a car right in front of you, going your way.
export function bumper(cars, p, dir, reach = 2.4) {
  let best = null;
  for (const c of cars) {
    if (c.bike || c.moped) continue; const x = c.x - c.dx * (c.len / 2 + 0.55), z = c.z - c.dz * (c.len / 2 + 0.55), d = Math.hypot(p.x - x, p.z - z);
    if (apart(c, p)) continue;
    if (d < reach && dir.x * c.dx + dir.z * c.dz > 0.5 && (p.x - x) * c.dx + (p.z - z) * c.dz < 0.8 && (!best || d < best.d)) best = { car: c, x, z, d };
  }
  return best;
}

// How loud the traffic is at p, 0..1: engine and tyres grow with speed, and fall off with distance.
export const loudness = (cars, p) => Math.min(1, cars.reduce((a, c) => a + (c.bike ? 0 : 0.12 + c.v / 14) / (1 + ((c.x - p.x) ** 2 + (c.z - p.z) ** 2) / 30), 0));

// Holding on: you roll behind the bumper at the car's speed, swinging side to side a little as you lean.
// tow: { car, lat, t }. Returns false once you let go (or the car is gone).
// how far behind the back of it you roll, and where your hand is on it: this far ahead of you, this high (m)
export const TOW = { back: 0.62, reach: 0.6, high: 0.6, off: 1.2, clear: 2.5, most: 4 };
export function towStep(world, s, inp, tow, dt) {
  const c = tow.car; tow.t += dt; s.tow = null;
  if (!inp.grab || inp.ollie || c.grow < 1) return false;
  tow.lat += ((inp.steer || 0) * 0.85 - tow.lat) * Math.min(1, dt * 3);
  const back = c.len / 2 + TOW.back; if (Math.hypot(s.pos.x - c.x, s.pos.z - c.z) > back + 5) return false;      // (moved elsewhere)
  const x = c.x - c.dx * back - c.dz * tow.lat, z = c.z - c.dz * back + c.dx * tow.lat, k = 1 - Math.exp(-14 * dt);
  s.pos.x = lerp(s.pos.x + c.dx * c.v * dt, x, k); s.pos.z = lerp(s.pos.z + c.dz * c.v * dt, z, k); s.pos.y = world.height(s.pos.x, s.pos.z, false, s.pos.y);
  s.vel.x = c.dx * c.v; s.vel.y = 0; s.vel.z = c.dz * c.v;
  const want = Math.atan2(c.dx, c.dz); let d = want - s.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); s.yaw += d * Math.min(1, dt * 10);
  s.grounded = true; s.air = null; s.time += dt; s.pushPhase = 0; s.tow = { t: tow.t };
  return true;
}
// Letting go: you push yourself off and fall back a little. Until you are clear of that car (TOW.clear m behind it, or TOW.most s later)
// its back is no wall to run into: a light that turns red just then slows you both. Returns { car, t } for stillNear, or null.
export function pushOff(s, car) {
  const v = s.vel.x * car.dx + s.vel.z * car.dz, d = Math.min(TOW.off, Math.max(0, v) * 0.25); if (Math.hypot(s.pos.x - car.x, s.pos.z - car.z) > car.len / 2 + 5) return null;
  s.vel.x -= car.dx * d; s.vel.z -= car.dz * d; return { car, t: 0 };
}
export const stillNear = (off, p, dt) => { if (!off) return null; off.t += dt; const c = off.car, back = -((p.x - c.x) * c.dx + (p.z - c.z) * c.dz) - c.len / 2; return off.t < TOW.most && back > -c.len && back < TOW.clear ? off : null; };
// is it the bumper you just let go of that you touch (hit: from hitCar)? Then it is a nudge, never a crash
export const softly = (off, hit) => !!off && off.car === hit.car && hit.lz < 0;
