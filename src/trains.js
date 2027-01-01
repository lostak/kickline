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
  const T = line.T || TRAIN, run = (line.len + longOf(T)) / T.speed, one = line.both, every = Math.max(T.every, one ? 2 * (run + 9) : run + 6); return { T, run, every, shift: (line.phase || 0) * every + (way ? (one ? every / 2 : 23) : 0) };
}
const nowAt = (q, t) => (((t - q.shift) % q.every) + q.every) % q.every;
/** How far along the line the nose of train `way` is at t seconds, or null while it is off the map. Never both at the same place at the same time of every round: the second comes 23 s after */
export function noseAt(line, t, way = 0) { const q = roundOf(line, way), u = nowAt(q, t); return u > q.run ? null : u * q.T.speed; }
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
    const s = (v) => (way ? line.len - v : v), a = along(line, s(front - 2.6 * k)), b = along(line, s(back + 2.6 * k)), dx = a.x - b.x, dz = a.z - b.z, l = Math.hypot(dx, dz) || 1, off = T.track;      // (on its two bogies; each keeps to the left, as in Japan)
    out.push({ x: (a.x + b.x) / 2 + (dz / l) * off, z: (a.z + b.z) / 2 - (dx / l) * off, y: (a.y + b.y) / 2, yaw: Math.atan2(dx, dz), pitch: Math.atan2(a.y - b.y, l), nose: i === 0 ? 1 : i === T.cars - 1 ? -1 : 0, k, ...carOf(line, t, way, i) });
  }
  return out;
}
const lengths = (c, T, x, z) => { const c0 = Math.sin(c.yaw), c1 = Math.cos(c.yaw), u = (x - c.x) * c0 + (z - c.z) * c1, v = (x - c.x) * c1 - (z - c.z) * c0; return Math.hypot(Math.max(0, Math.abs(u) - T.len / 2), v); };
/** How near the nearest car is to (x, z), m: for the sound of it */
export function nearTrain(line, t, x, z) { let d = Infinity; for (const way of waysOf(line)) for (const c of carsAt(line, t, way)) d = Math.min(d, lengths(c, line.T || TRAIN, x, z)); return d; }
/** The cars near (x, z) as drive.js hitCar wants them */
export function solidCars(lines, t, x, z, reach = 30) {
  const out = []; for (const line of lines) { const T = line.T || TRAIN; for (const way of waysOf(line)) for (const c of carsAt(line, t, way)) if (Math.abs(c.x - x) < reach && Math.abs(c.z - z) < reach) out.push({ train: true, x: c.x, z: c.z, y: c.y, dx: Math.sin(c.yaw), dz: Math.cos(c.yaw), v: T.speed, len: T.len * c.k + T.gap, wid: T.wide, h: T.tall }); }
  return out;
}
/** Seconds until a train is at `s` m of the line (0 while it goes by), and until its last car is past; the next one of either way */
export function dueAt(line, t, s) {
  let best = { in: Infinity, gone: Infinity, way: 0 };
  for (const way of waysOf(line)) { const q = roundOf(line, way), u = nowAt(q, t), at = way ? line.len - s : s; for (const v of [u, u - q.every]) { const nose = at / q.T.speed - v, gone = (at + longOf(q.T)) / q.T.speed - v; if (gone < -6) continue; if (nose < best.in) best = { in: nose, gone, way }; } }
  return best.in === Infinity ? best : { ...best, in: Math.max(0, best.in) };
}
