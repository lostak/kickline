// Trains on a railway that is carried over the streets: where each car of each train is at any moment, worked out from the
// clock, so that everybody in a party sees the same one pass. The line is the middle of the viaduct, with the height of its
// deck; a train runs on the left-hand or right-hand track of it (`side`). Pure; trainview.js draws them.
// tests/trains.accuracy.test.js.
export const TRAIN = { cars: 5, len: 18.6, gap: 0.7, wide: 2.8, tall: 3.55, floor: 1.02, track: 1.95, speed: 17, every: 54 };
/** The line with its lengths: pts [{ x, z, y }] */
export function railLine(pts) { const at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z)); return { pts, at, len: at.at(-1) }; }
/** Where you are `s` m along it, and the way it goes there (held to its ends) */
export function along(line, s, i0 = 1) { const { pts, at, len } = line, q = Math.max(0, Math.min(len, s)); let i = i0; while (i < pts.length - 1 && at[i] < q) i++; while (i > 1 && at[i - 1] > q) i--; const a = pts[i - 1], b = pts[i], l = at[i] - at[i - 1] || 1, t = (q - at[i - 1]) / l; return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: a.y + (b.y - a.y) * t, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l }; }
const long = TRAIN.cars * (TRAIN.len + TRAIN.gap) - TRAIN.gap;
/** How far along the line the nose of train `way` (0 there, 1 back) is at t seconds, or null while it is off the map. Never both at the same place at the same time of every round: the second comes 23 s after */
export function noseAt(line, t, way = 0, T = TRAIN) { const run = (line.len + long) / T.speed, every = Math.max(T.every, run + 6), u = (((t - way * 23) % every) + every) % every; return u > run ? null : u * T.speed; }
/** The cars of it: [{ x, y, z, yaw, nose }], the first one leading; those not on the map yet, or off it again, left out. y: the rails */
export function carsAt(line, t, way = 0, T = TRAIN) {
  const n = noseAt(line, t, way, T), out = []; if (n === null) return out;
  for (let i = 0; i < T.cars; i++) {
    const front = n - i * (T.len + T.gap), back = front - T.len; if (back < 0 || front > line.len) continue;
    const s = (v) => (way ? line.len - v : v), a = along(line, s(front - 2.6)), b = along(line, s(back + 2.6)), dx = a.x - b.x, dz = a.z - b.z, l = Math.hypot(dx, dz) || 1, off = T.track;      // (on its two bogies; each keeps to the left, as in Japan)
    out.push({ x: (a.x + b.x) / 2 + (dz / l) * off, z: (a.z + b.z) / 2 - (dx / l) * off, y: (a.y + b.y) / 2, yaw: Math.atan2(dx, dz), nose: i === 0 ? 1 : i === T.cars - 1 ? -1 : 0 });
  }
  return out;
}
/** How near the nearest car is to (x, z), m: for the sound of it */
export function nearTrain(line, t, x, z, T = TRAIN) { let d = Infinity; for (const way of [0, 1]) for (const c of carsAt(line, t, way, T)) { const c0 = Math.sin(c.yaw), c1 = Math.cos(c.yaw), u = (x - c.x) * c0 + (z - c.z) * c1, v = (x - c.x) * c1 - (z - c.z) * c0; d = Math.min(d, Math.hypot(Math.max(0, Math.abs(u) - T.len / 2), v)); } return d; }
