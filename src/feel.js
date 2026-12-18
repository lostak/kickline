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
