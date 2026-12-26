// Birds high up that never come down: gulls along Fogline's shore, vultures over Dry Fork. Each hangs on its wings round a
// circle that drifts, a few beats now and then, and where it is at time t is one sum: the same on every device, nothing
// kept. Pure (tests/soar.accuracy.test.js); birdview.js draws them.
export const SOAR = {
  // n birds; x, z the middle of where they are, wide how far their circles' middles lie from it, y over `base` (m), R their circles, v m/s, beat how much of the time they beat, size: 1 a pigeon
  gulls: { n: 9, x: 10, z: 262, wideX: 150, wideZ: 34, y: [25, 41], R: [11, 22], v: [7.5, 9.5], beat: 0.3, size: 2.8, coat: [2.75, 2.75, 2.7] },
  vultures: { n: 5, x: -120, z: 60, wideX: 26, wideZ: 26, y: [44, 72], R: [24, 42], v: [9, 11], beat: 0.05, size: 3.9, coat: [0.34, 0.26, 0.22] },
};
const some = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); }, mix = ([a, b], t) => a + (b - a) * t;
/** Bird i of a kind at t seconds: { x, y (over base), z, yaw, bank, flap, beat } */
export function soarAt(S, i, t) {
  const R = mix(S.R, some(i, 1)), v = mix(S.v, some(i, 2)), way = some(i, 3) < 0.5 ? 1 : -1, w = way * v / R, a = some(i, 4) * 6.2832 + w * t, slow = t / (70 + 40 * some(i, 5)) + some(i, 6) * 6.2832;
  const cx = S.x + S.wideX * Math.sin(slow) * (0.4 + 0.6 * some(i, 7)), cz = S.z + S.wideZ * Math.sin(slow * 1.7 + i) * (0.4 + 0.6 * some(i, 8)), y = mix(S.y, some(i, 9)) + 2.2 * Math.sin(t / 9 + i * 2.1);
  // (beats come in bursts, longer or shorter, between glides)
  const k = Math.sin(t * 0.55 + i * 1.9) * 0.5 + 0.5, beat = Math.max(0, Math.min(1, (k - (1 - S.beat)) * 8));
  return { x: cx + R * Math.cos(a), y, z: cz + R * Math.sin(a), yaw: Math.atan2(-Math.sin(a) * way, Math.cos(a) * way), bank: -way * Math.min(0.55, Math.atan(v * v / (R * 9.81))), flap: (t * (13 / Math.sqrt(S.size)) * 1.6 + i) % 6.2832, beat: 0.1 + 0.6 * beat };
}
/** How far any of them can be from (S.x, S.z) */
export const soarReach = (S) => Math.hypot(S.wideX, S.wideZ) + S.R[1] + 3;
