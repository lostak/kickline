// Natas spins: ollie onto something small that stands on the street (a fire hydrant, a trash can), spin on
// top of it on the middle of the board, and pop off facing the way you want to go. What there is to spin on comes from
// the place's own solid things, so every hydrant of every city will do. Pure (tests/natas.accuracy.test.js).

//   reach: m from its middle that still catches; size, low, high: what counts as a post (m across, m tall);
//   rate: rad/s you start with, plus speed for each m/s you came in with, at most `top`; fade: share lost a second;
//   drift: where you would come down may be this far off (m) and you are helped onto it, pull m/s at most;
//   over: rad/s at which you've run out and step off; keep, least, up: what you leave with (share of your speed, m/s, m/s)
export const NATAS = { reach: 0.7, size: 0.72, low: 0.45, high: 1.2, rate: 7.4, speed: 0.5, top: 11, fade: 0.27, over: 3.3, drift: 1, pull: 1.8, keep: 0.9, least: 3.4, up: 4.6 };
export const POST_ID = -3;                 // (rails count up from 0; -1 is none, -2 a curb)
const CELL = 8, key = (x, z) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL), found = new WeakMap(), SOFT = new Set(['planter', 'tub', 'board']);      // (flowers, and a sign that would fold up)

// everything in the place you can spin on: [{ x, z, r }], by square
export function postsIn(world) {
  const list = world.features || [], old = found.get(world); if (old && old.n === list.length) return old.at;
  const at = new Map();
  for (const f of list) {
    if (f.type !== 'poly' || f.kind !== 'furniture' || SOFT.has(f.thing) || f.h < NATAS.low || f.h > NATAS.high) continue;
    const w = f.bx1 - f.bx0, d = f.bz1 - f.bz0; if (Math.max(w, d) > NATAS.size) continue;
    const p = { x: (f.bx0 + f.bx1) / 2, z: (f.bz0 + f.bz1) / 2, r: Math.max(w, d) / 2 }, k = key(p.x, p.z); if (at.has(k)) at.get(k).push(p); else at.set(k, [p]);
  }
  found.set(world, { n: list.length, at }); return at;
}
// the nearest one within `far` metres, or null
export function postNear(world, x, z, far = NATAS.reach) {
  const at = postsIn(world); if (!at.size) return null; let best = null, d = far;
  for (const ox of [-far, far]) for (const oz of [-far, far]) for (const p of at.get(key(x + ox, z + oz)) || []) { const q = Math.hypot(p.x - x, p.z - z); if (q <= d) { d = q; best = p; } }
  return best;
}
// Coming down: where you'd be at its height, against where it is. How far to move this step, or null when it is no
// post you are heading for. g: gravity, m/s²
export function postPull(world, pos, vel, g, dt) {
  if (vel.y > 2.5 || Math.hypot(vel.x, vel.z) < 2) return null;
  const t0 = Math.max(0, vel.y / g + 0.15), p = postNear(world, pos.x + vel.x * t0, pos.z + vel.z * t0, 3.2); if (!p) return null;
  const up = pos.y - world.height(p.x, p.z); if (up < 0) return null; const t = (vel.y + Math.sqrt(vel.y * vel.y + 2 * g * up)) / g, ex = p.x - pos.x - vel.x * t, ez = p.z - pos.z - vel.z * t, e = Math.hypot(ex, ez);
  if (e > NATAS.drift || e < 1e-6) return null; const m = Math.min(e, NATAS.pull * dt) / e; return { x: ex * m, z: ez * m };
}
// how fast you start, and which way round (1: to the left, as yaw grows): the way you were turning in the air (steer to the right counts up), else the side it is on
export const startRate = (speed) => Math.min(NATAS.top, NATAS.rate + NATAS.speed * speed);
export function startSide(spin, pos, vel, p) { if (Math.abs(spin) > 0.3) return -Math.sign(spin); const c = vel.z * (p.x - pos.x) - vel.x * (p.z - pos.z); return c >= 0 ? 1 : -1; }
// what it is called once you have gone round: every full half turn from 360 up is in the name
export const natasName = (turn) => { const d = Math.floor((turn * 180 / Math.PI + 1e-6) / 180) * 180; return d >= 360 ? `Natas Spin ${d}` : 'Natas Spin'; };
export const isNatas = (s) => !!(s && s.grind && /^Natas/.test(s.grind.name || ''));
