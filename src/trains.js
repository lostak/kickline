// Trains on a railway that is carried over the streets: where each car of each train is at any moment, worked out from the
// clock, so that everybody in a party sees the same one pass. The line is the middle of the viaduct, with the height of its
// deck, and the trains keep to the left of it; or one track of a real railway (trainlines.js), with trains one way, or both
// by turns where there is only that one. Pure; trainview.js draws them. tests/trains.accuracy.test.js.
/** What runs there. cars, and m: length, gap, width, height, floor over the rails, track: from the middle of the line; m/s; s between two */
export const TRAIN = { cars: 5, len: 18.6, gap: 0.7, wide: 2.8, tall: 3.55, floor: 1.02, track: 1.95, speed: 17, every: 54 };
export const KINDS = {
  train: { cars: 4, len: 20, gap: 0.7, wide: 2.9, tall: 3.8, floor: 1.12, track: 0, speed: 19, every: 96 },
  metro: { cars: 5, len: 16, gap: 0.6, wide: 2.66, tall: 3.5, floor: 1.02, track: 0, speed: 14, every: 72 },
  light: { cars: 2, len: 15, gap: 0.5, wide: 2.6, tall: 3.4, floor: 0.62, track: 0, speed: 11, every: 66 },
  // a tram in the street, five short parts on a low floor; it stops at its stops (line.halts): dwell s there, and brakes and pulls away with pull m/s2
  tram: { cars: 5, len: 6.1, gap: 0.24, wide: 2.42, tall: 3.5, floor: 0.34, track: 0, speed: 9, every: 88, dwell: 13, pull: 1.1, bogie: 1.5 },
  freight: { cars: 15, len: 15.6, gap: 1.1, wide: 3, tall: 4.4, floor: 1.15, track: 0, speed: 10, every: 190, locos: 2 },
};
/** The clock they all go by, s. CLOCK.at: held still there, for a picture or a test */
export const CLOCK = { at: null }, trainClock = () => CLOCK.at ?? Date.now() / 1000;
/** The line with its lengths: pts [{ x, z, y }] */
export function railLine(pts) { const at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z)); return { pts, at, len: at.at(-1) }; }
/** Where you are `s` m along it, and the way it goes there (held to its ends) */
export function along(line, s, i0 = 1) { const { pts, at, len } = line, q = Math.max(0, Math.min(len, s)); let i = i0; while (i < pts.length - 1 && at[i] < q) i++; while (i > 1 && at[i - 1] > q) i--; const a = pts[i - 1], b = pts[i], l = at[i] - at[i - 1] || 1, t = (q - at[i - 1]) / l; return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: a.y + (b.y - a.y) * t, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l }; }
const longOf = (T) => T.cars * (T.len + T.gap) - T.gap, mix = (a, b) => { let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); return (h ^ (h >>> 13)) >>> 0; };
/** Which ways trains run on it: 0 from its start to its end, 1 back */
export const waysOf = (line) => line.ways || [0, 1];
// The round of one way of a line: how long one takes from the first car in to the last one out, how often it comes, and when.
// On a track both ways share, the next one waits until the other is gone.
function roundOf(line, way) {
  const T = line.T || TRAIN, plan = planOf(line, way), run = (line.len + longOf(T)) / T.speed + (plan ? plan.more : 0), one = line.both, every = Math.max(T.every, one ? 2 * (run + 9) : run + 6); return { T, run, every, shift: (line.phase || 0) * every + (way ? (one ? every / 2 : 23) : 0) };
}
// Its way in time: where the nose stands at each stop (the middle of the train at it), none so near the edge or the last one that
// it could not brake for it. Without stops it goes at one speed.
function planOf(line, way) {
  const T = line.T || TRAIN; if (!line.halts || !line.halts.length || !T.dwell) return null; const P = line.plans || (line.plans = []); if (P[way]) return P[way];
  const b = (T.speed * T.speed) / (2 * T.pull), long = longOf(T), at = []; for (const p of line.halts.map((h) => (way ? line.len - h : h) + long / 2).sort((x, y) => x - y)) if (p > b && p + b < line.len + long && !(at.length && p - at.at(-1).p < 2 * b + 1)) at.push({ p });
  let pos = 0, t = 0; for (const q of at) { q.t0 = t += (q.p - b - pos) / T.speed; q.t1 = t += T.speed / T.pull; q.t2 = t += T.dwell; q.t3 = t += T.speed / T.pull; pos = q.p + b; } return (P[way] = { at, b, more: at.length * (T.dwell + T.speed / T.pull) });      // (t0 brakes, t1 stands, t2 pulls away, t3 at speed)
}
/** How far the nose is u seconds after it came in, and how fast it goes there */
export function runAt(line, way, u) {
  const T = line.T || TRAIN, v = T.speed, plan = planOf(line, way); if (!plan) return { s: u * v, v }; let lost = 0;
  for (const q of plan.at) { if (u < q.t0) break; if (u < q.t1) { const x = u - q.t0; return { s: q.p - plan.b + v * x - (T.pull * x * x) / 2, v: v - T.pull * x }; } if (u < q.t2) return { s: q.p, v: 0, halt: q.p }; if (u < q.t3) { const x = u - q.t2; return { s: q.p + (T.pull * x * x) / 2, v: T.pull * x }; } lost += T.dwell + v / T.pull; }
  return { s: (u - lost) * v, v };
}
/** When the nose is s m in (the moment it goes on from there, at a stop) */
export function timeAt(line, way, s) {
  const T = line.T || TRAIN, v = T.speed, plan = planOf(line, way); let lost = 0; if (plan) for (const q of plan.at) { if (s <= q.p - plan.b) break; if (s < q.p) { const x = (v - Math.sqrt(Math.max(0, v * v - 2 * T.pull * (s - q.p + plan.b)))) / T.pull; return q.t0 + x; } if (s < q.p + plan.b) return q.t2 + Math.sqrt((2 * (s - q.p)) / T.pull); lost += T.dwell + v / T.pull; }
  return s / v + lost;
}
/** s it goes on standing where it is, 0 while it moves */
export function standsAt(line, t, way = 0) { const q = roundOf(line, way), u = nowAt(q, t), plan = planOf(line, way), at = plan && u <= q.run ? plan.at.find((p) => u >= p.t1 && u < p.t2) : null; return at ? at.t2 - u : 0; }
const nowAt = (q, t) => (((t - q.shift) % q.every) + q.every) % q.every;
/** How far along the line the nose of train `way` is at t seconds, or null while it is off the map. Never both at the same place at the same time of every round: the second comes 23 s after */
export function noseAt(line, t, way = 0) { const q = roundOf(line, way), u = nowAt(q, t); return u > q.run ? null : runAt(line, way, u).s; }
/** How fast it goes then, m/s */
export function paceAt(line, t, way = 0) { const q = roundOf(line, way), u = nowAt(q, t); return u > q.run ? 0 : runAt(line, way, u).v; }
const WAGONS = ['box', 'hopper', 'tank', 'hopper', 'box', 'box'];
/** What car i of the train of this round is: the same for everybody. loco, or what it carries and a number for its color */
export function carOf(line, t, way, i) {
  const T = line.T || TRAIN; if (!T.locos) return { role: 'car', tint: 0 }; if (i < T.locos) return { role: 'loco', tint: 0 };
  const q = roundOf(line, way), n = Math.floor((t - q.shift) / q.every), block = mix(n * 31 + (line.id || 0), (i - T.locos) >> 2); return { role: WAGONS[block % WAGONS.length], tint: mix(block, i) % 97 };      // (four alike, then others)
}
/** The cars of it: [{ x, y, z, yaw, pitch, nose, k, role, tint }], the first one leading; those not on the map yet, or off it again, left out, and of one that is just coming in only what is in (k of its length). y: the rails */
export function carsAt(line, t, way = 0) {
  const T = line.T || TRAIN, n = noseAt(line, t, way), out = []; if (n === null) return out;
  for (let i = 0; i < T.cars; i++) {
    const nose = n - i * (T.len + T.gap), front = Math.min(line.len, nose), back = Math.max(0, nose - T.len), whole = front === nose && back === nose - T.len, k = whole ? 1 : (front - back) / T.len; if (k < 0.04) continue;
    const w = T.bogie || 2.6, s = (v) => (way ? line.len - v : v), a = along(line, s(front - w * k)), b = along(line, s(back + w * k)), dx = a.x - b.x, dz = a.z - b.z, l = Math.hypot(dx, dz) || 1, off = T.track;      // (on its two bogies; each keeps to the left, as in Japan)
    out.push({ x: (a.x + b.x) / 2 + (dz / l) * off, z: (a.z + b.z) / 2 - (dx / l) * off, y: (a.y + b.y) / 2, yaw: Math.atan2(dx, dz), pitch: Math.atan2(a.y - b.y, l), nose: i === 0 ? 1 : i === T.cars - 1 ? -1 : 0, k, ...carOf(line, t, way, i) });
  }
  return out;
}
const lengths = (c, T, x, z) => { const c0 = Math.sin(c.yaw), c1 = Math.cos(c.yaw), u = (x - c.x) * c0 + (z - c.z) * c1, v = (x - c.x) * c1 - (z - c.z) * c0; return Math.hypot(Math.max(0, Math.abs(u) - T.len / 2), v); };
/** How near the nearest car is to (x, z), m: for the sound of it */
export const nearTrain = (line, t, x, z) => nearCar(line, t, x, z).d;
/** The car nearest to (x, z): { d, x, z, vx, vz }; d Infinity where there is none */
export function nearCar(line, t, x, z) { let b = null, d = Infinity, w = 0; for (const way of waysOf(line)) for (const c of carsAt(line, t, way)) { const q = lengths(c, line.T || TRAIN, x, z); if (q < d) { d = q; b = c; w = way; } } if (!b) return { d }; const v = paceAt(line, t, w); return { d, x: b.x, z: b.z, vx: Math.sin(b.yaw) * v, vz: Math.cos(b.yaw) * v }; }
/** The cars near (x, z) as drive.js hitCar wants them */
export function solidCars(lines, t, x, z, reach = 30) {
  const out = []; for (const line of lines) { const T = line.T || TRAIN; for (const way of waysOf(line)) { const v = paceAt(line, t, way); for (const c of carsAt(line, t, way)) if (Math.abs(c.x - x) < reach && Math.abs(c.z - z) < reach) out.push({ train: true, tram: line.kind === 'tram', x: c.x, z: c.z, y: c.y, dx: Math.sin(c.yaw), dz: Math.cos(c.yaw), v, len: T.len * c.k + T.gap, wid: T.wide, h: T.tall }); } }
  return out;
}
/** The middle car of every tram on the way, as riders.js wants a bus: people get on and off there. keep: a Map that holds them from one moment to the next, so that somebody aboard stays aboard */
export function tramCabs(lines, t, keep = new Map()) {
  const out = []; lines.forEach((line, i) => { if (line.kind !== 'tram' || !line.halts || !line.halts.length) return; const T = line.T || TRAIN; for (const way of waysOf(line)) {
    const key = i * 2 + way, n = noseAt(line, t, way), mid = n === null ? null : n - longOf(T) / 2; if (mid === null || mid < T.len / 2 || mid > line.len - T.len / 2) { keep.delete(key); continue; }
    const w = T.bogie || 2.6, s = (v) => (way ? line.len - v : v), a = along(line, s(mid + T.len / 2 - w)), b = along(line, s(mid - T.len / 2 + w)), l = Math.hypot(a.x - b.x, a.z - b.z) || 1, c = keep.get(key) || { bus: true, tram: true }; keep.set(key, c);
    out.push(Object.assign(c, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, dx: (a.x - b.x) / l, dz: (a.z - b.z) / l, v: paceAt(line, t, way), dwell: standsAt(line, t, way), len: T.len, wid: T.wide, h: T.tall }));
  } });
  return out;
}
/** Seconds until a train is at `s` m of the line (0 while it goes by), and until its last car is past; the next one of either way */
export function dueAt(line, t, s) {
  let best = { in: Infinity, gone: Infinity, way: 0 };
  for (const way of waysOf(line)) { const q = roundOf(line, way), u = nowAt(q, t), at = way ? line.len - s : s; for (const v of [u, u - q.every]) { const nose = timeAt(line, way, at) - v, gone = timeAt(line, way, at + longOf(q.T)) - v; if (gone < -6) continue; if (nose < best.in) best = { in: nose, gone, way }; } }
  return best.in === Infinity ? best : { ...best, in: Math.max(0, best.in) };
}
