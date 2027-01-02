// A fall with a body in it: when you bail, what held you up lets go and thirteen joints go on with the speed they had, tied together by bones, down the
// stairs or across the flat, hands out first. Only the picture falls like this: where you are and when you are up again is the physics' word (physics.js
// bail), and the body is drawn along to there. Position-based (Verlet), a fixed step, pure: no three, no DOM (tests/tumble.accuracy.test.js). render.js
// takes the joints of the pose you fell out of, and poses the rider by these from then on, so a fall begins exactly as you stood.
export const J = { HL: 0, HR: 1, SL: 2, SR: 3, HEAD: 4, EL: 5, ER: 6, HAL: 7, HAR: 8, KL: 9, KR: 10, FL: 11, FR: 12 }, N = 13;
const R = [0.12, 0.12, 0.1, 0.1, 0.12, 0.05, 0.05, 0.045, 0.045, 0.065, 0.065, 0.055, 0.055];      // m from the joint to the skin
const M = [0.7, 0.7, 0.8, 0.8, 1, 1.6, 1.6, 2.2, 2.2, 1.1, 1.1, 1.4, 1.4];      // how easily each is moved (one over its weight)
const { HL, HR, SL, SR, HEAD, EL, ER, HAL, HAR, KL, KR, FL, FR } = J;
export const SIZE = { hip: 0.2, back: 0.5, shoulder: 0.4, thigh: 0.4, shin: 0.38, upper: 0.3, fore: 0.31 };
const side = Math.hypot((SIZE.shoulder - SIZE.hip) / 2, SIZE.back), cross = Math.hypot((SIZE.shoulder + SIZE.hip) / 2, SIZE.back);
// bones: [a, b, m, how stiff]; a back that gives a little where it is crossed: it twists
export const BONES = [[HL, HR, SIZE.hip, 1], [SL, SR, SIZE.shoulder, 1], [HL, SL, side, 1], [HR, SR, side, 1], [HL, SR, cross, 0.35], [HR, SL, cross, 0.35],
  [SL, HEAD, 0.386, 1], [SR, HEAD, 0.386, 1], [SL, EL, SIZE.upper, 1], [SR, ER, SIZE.upper, 1], [EL, HAL, SIZE.fore, 1], [ER, HAR, SIZE.fore, 1],
  [HL, KL, SIZE.thigh, 1], [HR, KR, SIZE.thigh, 1], [KL, FL, SIZE.shin, 1], [KR, FR, SIZE.shin, 1]];
// never nearer than: a joint folds only so far, a leg is not in the other one
const APART = [[HL, FL, 0.34], [HR, FR, 0.34], [SL, HAL, 0.22], [SR, HAR, 0.22], [KL, KR, 0.15], [FL, FR, 0.14], [HEAD, HL, 0.66], [HEAD, HR, 0.66], [SL, KL, 0.34], [SR, KR, 0.34], [HAL, HAR, 0.14], [HAL, SR, 0.2], [HAR, SL, 0.2], [HEAD, HAL, 0.17], [HEAD, HAR, 0.17]];
export const TUMBLE = { G: 11, step: 1 / 100, rounds: 5, brace: 0.45, home: 9, up: 0.62 };      // m/s2; s a step; passes over the bones a step; s your arms stay out in front; how hard the body is drawn to where you are, 1/s2; s before the end you begin to get up
const len = (x, y, z) => Math.hypot(x, y, z) || 1e-9;

/** joints: 13 [x, y, z] in the world as they were at that moment; vel: { x, y, z }, m/s. Returns what stepTumble moves on. lean: -1..1, which way it was going over already; over: m the feet are above the ground */
export function startTumble(joints, vel, lean = 0, over = 0) {
  const p = new Float64Array(N * 3), v = new Float64Array(N * 3); let cy = 0; joints.forEach((q, i) => { p.set(q, i * 3); cy += q[1] / N; });
  // the board stops and you don't: you pitch forward over your feet, quicker the faster you were; and a little to the side
  const h = Math.hypot(vel.x, vel.z), dx = h > 0.3 ? vel.x / h : 0, dz = h > 0.3 ? vel.z / h : 0, down = (vel.y + Math.sqrt(vel.y * vel.y + 2 * TUMBLE.G * Math.max(0, over))) / TUMBLE.G, w = Math.min(5.5, 1.1 + 0.5 * h, 1.5 / (0.27 + Math.max(0, down))), s = 0.9 * lean;      // (high up there is time to go over: no faster than brings you down flat)
  for (let i = 0; i < N; i++) { const up = p[i * 3 + 1] - cy; v[i * 3] = vel.x + dx * w * up + dz * s * up; v[i * 3 + 2] = vel.z + dz * w * up - dx * s * up; const ahead = h > 0.3 ? (p[i * 3] - p[0]) * dx + (p[i * 3 + 2] - p[2]) * dz : 0; v[i * 3 + 1] = Math.max(-9, Math.min(4, vel.y)) - w * ahead; }
  return { p, v, t: 0, left: 0, dx, dz, hit: 0, was: new Float64Array(N * 3), touch: new Uint8Array(N) };
}
const front = (p, out) => {      // the way the chest looks: the back's line across the line of hips and shoulders
  const ux = p[6] + p[9] - p[0] - p[3], uy = p[7] + p[10] - p[1] - p[4], uz = p[8] + p[11] - p[2] - p[5], rx = p[3] + p[9] - p[0] - p[6], ry = p[4] + p[10] - p[1] - p[7], rz = p[5] + p[11] - p[2] - p[8];
  const x = uy * rz - uz * ry, y = uz * rx - ux * rz, z = ux * ry - uy * rx, l = len(x, y, z); out[0] = x / l; out[1] = y / l; out[2] = z / l; return out;
};
const F = [0, 0, 0];
// getting up: where each joint goes, [front, up, along the board], until you are down on your haunches over where the board will be
const CROUCH = [[-0.12, 0.5, -0.1], [-0.12, 0.5, 0.1], [0.1, 0.93, -0.2], [0.1, 0.93, 0.2], [0.24, 1.25, 0], [0.2, 0.68, -0.34], [0.2, 0.68, 0.34], [0.42, 0.5, -0.38], [0.42, 0.5, 0.38], [0.24, 0.46, -0.2], [0.24, 0.46, 0.2], [0, 0.14, -0.23], [0, 0.14, 0.23]];
/** How far you are in getting up, 0..1, by what is left of the fall (physics.js bail, s) */
export const riseOf = (bail) => { const k = Math.max(0, Math.min(1, (TUMBLE.up - bail) / (TUMBLE.up - 0.1))); return k * k * (3 - 2 * k); };
/** dt: s. ground(x, z, y): the height there for something at height y. at: { x, y, z, yaw } where you are, or null; rise: riseOf. Returns how hard something hit, m/s (0: nothing) */
export function stepTumble(T, dt, ground, at = null, rise = 0) {
  T.left += Math.min(dt, 0.1); let hit = 0; const { p, v, was, touch } = T, h = TUMBLE.step;
  while (T.left >= h - 1e-9) {
    T.left -= h; T.t += h; was.set(p); touch.fill(0); front(p, F);
    // arms out to where you are falling, as long as there is time for it; after that they only give
    const b = Math.max(0, 1 - T.t / TUMBLE.brace);
    for (let i = 0; i < N; i++) { const k = i * 3; v[k + 1] -= TUMBLE.G * h; }
    if (b > 0) for (const [s, a] of [[SL, HAL], [SR, HAR]]) { const k = a * 3, q = s * 3; v[k] += (p[q] + (F[0] * 0.25 + T.dx * 0.35) - p[k]) * 90 * b * h; v[k + 1] += (p[q + 1] - 0.28 - p[k + 1]) * 70 * b * h; v[k + 2] += (p[q + 2] + (F[2] * 0.25 + T.dz * 0.35) - p[k + 2]) * 90 * b * h; }
    if (at) { const mx = (p[0] + p[3]) / 2, mz = (p[2] + p[5]) / 2, ex = at.x - mx, ez = at.z - mz, e = Math.hypot(ex, ez), g = TUMBLE.home * (1 + Math.max(0, e - 0.6) * 2) * h; for (let i = 0; i < N; i++) { v[i * 3] += ex * g; v[i * 3 + 2] += ez * g; } }
    if (at && rise > 0) {
      const sn = Math.sin(at.yaw), cs = Math.cos(at.yaw), pull = 210 * rise * h, calm = Math.exp(-17 * rise * h); for (let i = 0; i < N; i++) { const k = i * 3, [f, u, a] = CROUCH[i]; v[k + 1] += TUMBLE.G * rise * h; v[k] = v[k] * calm + (at.x + cs * f + sn * a - p[k]) * pull; v[k + 1] = v[k + 1] * calm + (at.y + u - p[k + 1]) * pull; v[k + 2] = v[k + 2] * calm + (at.z - sn * f + cs * a - p[k + 2]) * pull; }
    }
    for (let i = 0; i < N * 3; i++) p[i] += v[i] * h;
    for (let r = 0; r < TUMBLE.rounds; r++) {
      for (const [a, c, l, k] of BONES) tie(p, a, c, l, k, false); for (const [a, c, l] of APART) tie(p, a, c, l, 0.8, true);
      front(p, F); bend(p, HL, KL, FL, F, 0.01); bend(p, HR, KR, FR, F, 0.01); bend(p, SL, EL, HAL, F, -0.01); bend(p, SR, ER, HAR, F, -0.01);
      if (r % 2 === 0) for (let i = 0; i < N; i++) {
        const k = i * 3, g = ground(p[k], p[k + 2], p[k + 1]) + R[i]; if (p[k + 1] >= g) continue; touch[i] = 1;
        // (a step or a wall from the side: it stops there; from above: it lies on it)
        if (g - p[k + 1] > 0.1) { const o = ground(was[k], was[k + 2], was[k + 1]) + R[i]; if (o < g - 0.1) { p[k] = was[k]; p[k + 2] = was[k + 2]; if (p[k + 1] < o) p[k + 1] = o; continue; } } p[k + 1] = g;
      }
    }
    const still = Math.exp(-1.1 * h); for (let i = 0; i < N; i++) {
      const k = i * 3, vy = v[k + 1]; for (let j = 0; j < 3; j++) { v[k + j] = ((p[k + j] - was[k + j]) / h) * still; if (!(Math.abs(v[k + j]) < 16)) v[k + j] = Math.sign(v[k + j]) * 16 || 0; }
      // on the ground: what came down hard gives back a little, and cloth on concrete slows you
      const e = 0.05, g = ground(p[k], p[k + 2], p[k + 1]) + R[i]; if (p[k + 1] <= g + 0.012) { if (vy < -1.2) { hit = Math.max(hit, -vy); v[k + 1] = Math.max(v[k + 1], -vy * 0.12); } const gx = (ground(p[k] + e, p[k + 2], p[k + 1]) - g + R[i]) / e, gz = (ground(p[k], p[k + 2] + e, p[k + 1]) - g + R[i]) / e, steep = Math.abs(gx) < 2 && Math.abs(gz) < 2 ? 1 : 0; v[k] -= gx * steep * 5 * h; v[k + 2] -= gz * steep * 5 * h; const s = Math.hypot(v[k], v[k + 2]); if (touch[i]) v[k + 1] = Math.min(v[k + 1], Math.max(vy, 0.35 + 3 * rise, -vy * 0.12, steep * s * Math.hypot(gx, gz))); const slow = s > 1e-6 ? Math.max(0, s - (4.5 + 1.4 * s) * (1 - rise) * h) / s : 0; v[k] *= slow; v[k + 2] *= slow; }
    }
  }
  T.hit = Math.max(hit, T.hit * Math.exp(-10 * dt)); return hit;
}
function tie(p, a, c, l, k, least) {
  const i = a * 3, j = c * 3, x = p[j] - p[i], y = p[j + 1] - p[i + 1], z = p[j + 2] - p[i + 2], d = len(x, y, z); if (least && d >= l) return; const f = (k * (d - l)) / (d * (M[a] + M[c])), m = f * M[a], n = f * M[c]; p[i] += x * m; p[i + 1] += y * m; p[i + 2] += z * m; p[j] -= x * n; p[j + 1] -= y * n; p[j + 2] -= z * n;
}
// a knee goes forward and an elbow back: by: m the joint is at least in front (+) of the line from one end to the other, or behind it (-)
function bend(p, a, b, c, F, by) {
  const i = a * 3, j = b * 3, k = c * 3, s = Math.sign(by), d = ((p[j] - (p[i] + p[k]) / 2) * F[0] + (p[j + 1] - (p[i + 1] + p[k + 1]) / 2) * F[1] + (p[j + 2] - (p[i + 2] + p[k + 2]) / 2) * F[2]) * s - Math.abs(by); if (d >= 0) return; const m = -d * s * 0.5; for (let q = 0; q < 3; q++) { p[j + q] += F[q] * m; p[i + q] -= (F[q] * m) / 2; p[k + q] -= (F[q] * m) / 2; }
}
/** How the body lies: { hip: [x, y, z] the middle of the hips, up, front, across: unit vectors (across: from the left hip to the right), chest: across of the shoulders } */
export function frameOf(T, out = { hip: [0, 0, 0], up: [0, 0, 0], front: [0, 0, 0], across: [0, 0, 0], chest: [0, 0, 0] }) {
  const { p } = T, u = out.up, a = out.across, c = out.chest; for (let q = 0; q < 3; q++) { out.hip[q] = (p[q] + p[3 + q]) / 2; u[q] = (p[6 + q] + p[9 + q]) / 2 - out.hip[q]; a[q] = p[3 + q] - p[q]; c[q] = p[9 + q] - p[6 + q]; }
  const n = (w) => { const l = len(w[0], w[1], w[2]); w[0] /= l; w[1] /= l; w[2] /= l; }, flat = (w) => { const d = w[0] * u[0] + w[1] * u[1] + w[2] * u[2]; for (let q = 0; q < 3; q++) w[q] -= d * u[q]; n(w); }; n(u); flat(a); flat(c); const f = out.front; f[0] = u[1] * a[2] - u[2] * a[1]; f[1] = u[2] * a[0] - u[0] * a[2]; f[2] = u[0] * a[1] - u[1] * a[0]; return out;
}
