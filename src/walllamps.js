// Lanterns on the walls of old towns. In a lane with no room for a pole, the light hangs on a house: an iron arm with a curl under it
// and a lantern of four panes. streetLamps() (streetscape.js) stands its poles first; these hang where a street is still dark.
import * as THREE from '../vendor/three.module.min.js';

/** m: how far the lantern hangs out from the wall, how far the arm is from the end of the wall (between two houses: no window there), how
 *  far from other light it is worth hanging one, how far behind the curb a wall may stand, how high its light counts as, how bright */
export const SCONCE = { arm: 0.8, in: 0.4, apart: 19, step: 6, back: 4.6, h: 4.2, k: 0.7, high: 5.2, most: 90, deep: 0.34, up: 0.55, over: 0.28 };
/** The parts of the world whose lanes have them */
export const LANTERNS = new Set(['med', 'iberia', 'luso', 'euro', 'paris', 'london', 'oldbrick', 'dutch', 'danish', 'nordic']);

/** roads: [{ pts, hw }], heads: where light already is [{ x, z }], walls(x, z): the walls near there (streetsigns.js wallsOf), ok(x, z): is it a place of ours.
 *  -> [{ x, z, ax, az, arm, h, k, y, house, nx, nz }], (ax, az) from the wall to the street */
export function wallLamps({ roads, heads, walls, ok = () => true, reach = 200 }) {
  const out = [], S = SCONCE, lit = [...heads], order = roads.map((r) => ({ r, d: Math.min(...r.pts.map((p) => Math.hypot(p.x, p.z))) })).filter((q) => q.d < reach && !q.r.bridge && !q.r.tunnel).sort((a, b) => a.d - b.d);
  for (const { r } of order) for (let i = 1; i < r.pts.length; i++) {
    const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 2) continue; const tx = (b.x - a.x) / l, tz = (b.z - a.z) / l;
    for (let s = Math.min(l / 2, S.step / 2); s < l; s += S.step) {
      const x = a.x + tx * s, z = a.z + tz * s; if (out.length >= S.most) return out; if (Math.hypot(x, z) > reach || lit.some((q) => Math.hypot(q.x - x, q.z - z) < S.apart)) continue;
      let best = null; for (const e of walls(x, z)) {
        if (e.house.h < S.high || e.house.mural || Math.abs(e.nx * tx + e.nz * tz) > 0.35) continue;
        for (const [p, k] of [[e.a, 1], [e.b, -1]]) {
          const wx = p.x + e.tx * k * S.in, wz = p.z + e.tz * k * S.in, out_ = (x - wx) * e.nx + (z - wz) * e.nz, on = Math.abs((x - wx) * tx + (z - wz) * tz);
          if (out_ < r.hw - 0.2 || out_ > r.hw + S.back || on > S.step) continue; const hx = wx + e.nx * S.arm, hz = wz + e.nz * S.arm;
          if (!ok(hx, hz) || (best && best.d <= on + out_ * 0.5)) continue; best = { d: on + out_ * 0.5, x: wx, z: wz, e };
        }
      }
      if (!best) continue; const { e } = best, q = { x: best.x, z: best.z, ax: e.nx, az: e.nz, nx: e.nx, nz: e.nz, arm: S.arm, h: S.h, k: S.k, y: e.up + S.up, house: e.house };
      if (lit.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < S.apart * 0.7)) continue; out.push(q); lit.push({ x: q.x, z: q.z });
    }
  }
  return out;
}

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
/** The iron: a plate on the wall, the arm, its curl, the lantern's cap, base and corner bars. The wall at z = 0, the street toward +z, y = 0 the arm */
export function sconceIron(merge) {
  const { arm, deep } = SCONCE, P = [box(0.12, 0.42, 0.02, 0, -0.1, 0.01), box(0.035, 0.035, arm + 0.03, 0, 0, arm / 2 + 0.01)], n = 5, R = arm * 0.62;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI / 2, b = ((i + 1) / n) * Math.PI / 2, y0 = -0.28 + 0.27 * Math.sin(a), z0 = 0.02 + R * (1 - Math.cos(a)), y1 = -0.28 + 0.27 * Math.sin(b), z1 = 0.02 + R * (1 - Math.cos(b)), l = Math.hypot(y1 - y0, z1 - z0); P.push(new THREE.BoxGeometry(0.022, 0.022, l + 0.01).rotateX(-Math.atan2(y1 - y0, z1 - z0)).translate(0, (y0 + y1) / 2, (z0 + z1) / 2)); }
  P.push(box(0.03, 0.09, 0.03, 0, -0.05, arm), new THREE.CylinderGeometry(0.03, 0.17, 0.12, 4).rotateY(Math.PI / 4).translate(0, -0.13, arm), box(0.15, 0.025, 0.15, 0, -0.2 - deep, arm));
  for (const x of [-1, 1]) for (const z of [-1, 1]) P.push(new THREE.CylinderGeometry(0.009, 0.009, deep, 3).rotateZ(x * 0.1).rotateX(-z * 0.1).translate(x * 0.082, -0.19 - deep / 2, arm + z * 0.082));
  return merge(P);
}
/** The glass: four panes that lean in toward the base */
export const sconceGlass = () => new THREE.CylinderGeometry(0.135, 0.088, SCONCE.deep, 4).rotateY(Math.PI / 4).translate(0, -0.19 - SCONCE.deep / 2, SCONCE.arm);
/** Where the light is: x, y, z of the middle of the glass */
export const sconceHead = (q) => ({ x: q.x + q.ax * SCONCE.arm, z: q.z + q.az * SCONCE.arm, y: q.at - 0.19 - SCONCE.deep / 2 });
