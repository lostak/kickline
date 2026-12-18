// Small input-feel helpers, kept pure so the numbers can be tested.

// Keyboard steering is on/off. Fed straight to the trucks it snaps the board into full lock in one
// frame and wobbles the camera, so on the ground we lean into it instead: full lock in STEER_RISE⁻¹
// seconds, back to centre (or across to the other side) twice as fast, so letting go never feels
// sluggish. In the air the keys go straight through, because spins need to be exact.
export const STEER_RISE = 9;    // per second: 0 → full lock in ~0.11 s
export const STEER_FALL = 18;   // per second: full lock → centre in ~0.056 s
export function rampSteer(cur, target, dt, { air = false, analog = false } = {}) {
  if (air || analog) return target;
  const growing = Math.abs(target) > Math.abs(cur) && (cur === 0 || Math.sign(target) === Math.sign(cur));
  const rate = growing ? STEER_RISE : STEER_FALL;
  const d = target - cur, stepMax = rate * dt;
  return Math.abs(d) <= stepMax ? target : cur + Math.sign(d) * stepMax;
}

// Camera thump: a landing (or a slam) kicks the chase camera down and a spring brings it back, so a
// big drop feels heavy and a small one barely registers. Under-damped a touch for one soft rebound.
export const THUMP_K = 110, THUMP_DAMP = 0.62, THUMP_MAX = 3.5;
export function thumpKick(cam, impact, bail = false) {
  // m/s of camera drop speed: nothing under 3 m/s of impact, then 0.3 per m/s, capped
  const v = Math.min(THUMP_MAX, Math.max(0, impact - 3) * 0.3 + (bail ? 1.2 : 0));
  cam.v -= v;
  return v;
}
export function thumpStep(cam, dt) {
  const h = Math.min(dt, 1 / 30), d = 2 * Math.sqrt(THUMP_K) * THUMP_DAMP;
  cam.v += (-cam.y * THUMP_K - cam.v * d) * h;
  cam.y += cam.v * h;
  if (Math.abs(cam.y) < 1e-4 && Math.abs(cam.v) < 1e-3) { cam.y = 0; cam.v = 0; }
  return cam.y;
}

// Speed sense: the chase camera drifts back as you go faster (up to 1.1 m extra at ~40 km/h).
export function chaseDistance(base, speed) {
  return base + Math.min(1.1, Math.max(0, speed - 3) * 0.13);
}
