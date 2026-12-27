// The water tanks of Latin America, Africa and South Asia: a round plastic or cement one on nearly every flat roof, because the mains only
// run some of the day. waterTank() says where one stands (pure), waterTankShape() is the thing itself, one meter wide and high.
import * as THREE from '../vendor/three.module.min.js';
import { pick } from './facade.js';
import { builtIn } from './region.js';
import { clearOf } from './trim.js';

export const TANKS = { r: [0.5, 0.78], h: [0.95, 1.35], stand: 0.35, highest: 24, colors: [[0.045, 0.16, 0.36], [0.06, 0.2, 0.42], [0.045, 0.16, 0.36], [0.36, 0.355, 0.33], [0.42, 0.41, 0.38], [0.045, 0.048, 0.052]] };      // m; the tallest house with one; blue, blue, blue, cement, cement, black
/** The tank on this flat roof, or null: { x, y, z, r, h, yaw, col }. taken: [{ x, z, r }] what stands there already */
export function waterTank(b, plan, roof, climate, taken = []) {
  if (b.h > TANKS.highest || b.kind === 'garage' || b.kind === 'industrial' || pick(b.id, 221) >= (builtIn(climate).tanks || 0) || plan.ring.length > 40) return null;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const p of plan.ring) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  const s = pick(b.id, 222), r = TANKS.r[0] + (TANKS.r[1] - TANKS.r[0]) * s, h = TANKS.h[0] + (TANKS.h[1] - TANKS.h[0]) * s;
  for (let k = 0; k < 14; k++) {
    const x = x0 + pick(b.id * 5 + k, 223) * (x1 - x0), z = z0 + pick(b.id * 5 + k, 224) * (z1 - z0); if (!clearOf(plan, x, z, r + 0.45) || taken.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r + 0.3)) continue;
    return { x, y: roof, z, r, h, yaw: pick(b.id, 225) * 6.283, col: TANKS.colors[Math.floor(pick(b.id, 226) * TANKS.colors.length)] };
  }
  return null;
}
/** A tank on its slab: 1 wide, 1 high; the slab reaches below the roof, so none floats */
export function waterTankShape() { const p = [[0.36, -0.1], [0.36, 0.1], [0.42, 0.1], [0.5, 0.84], [0.54, 0.84], [0.54, 0.9], [0.1, 1], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), g = new THREE.LatheGeometry(p, 10); return g; }
