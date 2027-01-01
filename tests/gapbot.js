// One jump, ridden on the real physics: a take is [x, z, yaw, speed, when you let the ollie go, how long it is held, until when you push,
// how you steer, until when, when a second ollie starts (or null)]. What the gap hunt's tests and scripts/gap-lines.mjs ride.
import { cleared } from '../src/gaps.js';
import { place } from './circuitbot.js';
import { createSkater, placeSkater, step, emptyInput } from '../src/physics.js';
import { rng } from '../src/daily.js';
const DT = 1 / 120;
/** -> [{ ids, a, b, top, t, grind }], the gaps of that map it clears without a fall */
export function jumps(map, k, secs = 13) {
  const { world } = place(map), at = { x: k[0], z: k[1], yaw: k[2], speed: k[3] }, s = createSkater(world, at), out = [], keep = Math.random; placeSkater(world, s, at); let from = null, top = 0; Math.random = rng(7);
  try {
    for (let t = 0; t < secs; t += DT) {
      const i = emptyInput(); i.push = s.grounded && t < k[6]; if (t >= k[4] - k[5] && t < k[4]) i.ollie = true; if (s.grounded && !s.grind && k[7]) i.steer = t < k[8] ? k[7] : 0; if (k[9] != null && t > k[9] && t < k[9] + 0.3) i.ollie = true; if (s.grind) i.steer = Math.max(-1, Math.min(1, -(s.grind.bal || 0) * 3));
      let fell = false; for (const e of step(world, s, i, DT)) {
        if (e.type === 'pop' || e.type === 'launch') { from = { ...s.pos }; top = s.pos.y; }
        else if (e.type === 'land' || e.type === 'grindStart') { if (from) { const ids = cleared([map], from, s.pos, e.type === 'grindStart').map((q) => q.id); if (ids.length) out.push({ ids, a: from, b: { ...s.pos }, top, t, grind: e.type === 'grindStart' }); } from = null; }
        else if (e.type === 'bail') fell = true;
      }
      if (from) top = Math.max(top, s.pos.y); if (fell) { while (out.length && t - out[out.length - 1].t < 0.3) out.pop(); break; }
    }
  } finally { Math.random = keep; }
  return out;
}
