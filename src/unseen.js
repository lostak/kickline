// What stands behind the houses isn't drawn. Down in a street the first row of buildings hides nearly all of the town, yet the
// graphics card was sent every wall of it. The outlines and roof heights of the buildings are known, so each frame that the camera
// has moved, rays go out all round from it: how steeply does the skyline rise in each direction, counting only the walls nearer than
// 10 m, than 14 m, and so on? A piece of the town (cells.js) is left out when its top is under that line in every direction it takes
// up. Never the other way: whatever could be seen is drawn (tests/unseen.accuracy.test.js asks real rays). Shadows are not touched.
import { pointInPoly } from './geo.js';

export const UNSEEN = {
  RAYS: 2048,                          // directions: a pixel or two apart on a phone
  NEAR: 6, GROW: 1.32, LAYERS: 16,     // m: the first distance, how much farther each next one is, and how many: up to about 390 m
  FAR: 380,                            // m: buildings hide something up to here
  MOVE: 0.03,                          // m the camera goes before it is worked out again
  SLACK: 0.15,                         // m: a roof hides up to a little under its edge
};
const TURN = Math.PI * 2, LG = Math.log(UNSEEN.GROW), NEARER = Float64Array.from({ length: UNSEEN.LAYERS }, (_, l) => (1 - 1e-9) / (UNSEEN.NEAR * UNSEEN.GROW ** l));      // (1 / m to each distance)
export const layerFrom = (d) => (d <= UNSEEN.NEAR ? 0 : Math.ceil(Math.log(d / UNSEEN.NEAR) / LG - 1e-9));      // the first layer that has a wall d away
export const layerTo = (d) => (d < UNSEEN.NEAR ? -1 : Math.min(UNSEEN.LAYERS - 1, Math.floor(Math.log(d / UNSEEN.NEAR) / LG + 1e-9)));   // the last one all of whose walls are nearer than d

export class Unseen {
  constructor() { const { RAYS, LAYERS } = UNSEEN; this.sky = Array.from({ length: LAYERS }, () => new Float32Array(RAYS)); this.walls = null; this.x = NaN; this.stamp = 0; this.cs = new Float32Array(RAYS); this.sn = new Float32Array(RAYS); for (let i = 0; i < RAYS; i++) { this.cs[i] = Math.cos(i / RAYS * TURN); this.sn[i] = Math.sin(i / RAYS * TURN); } }
  /** blocks: [{ pts: [{ x, z }], top }]: solid from the ground up to `top` */
  town(blocks) {
    const w = []; for (const b of blocks) { const n = b.pts.length; if (n < 3) continue; let x = 0, z = 0, r = 0; for (const p of b.pts) { x += p.x / n; z += p.z / n; } for (const p of b.pts) r = Math.max(r, Math.hypot(p.x - x, p.z - z)); let turn = 0; b.pts.forEach((p, i) => { const q = b.pts[(i + 1) % n]; turn += (p.x - x) * (q.z - z) - (q.x - x) * (p.z - z); }); w.push({ turn: Math.sign(turn), pts: b.pts, top: b.top - UNSEEN.SLACK, x, z, r }); }
    this.walls = w; this.x = NaN; this.stamp++;
  }
  /** Looks round from the eye. true: something may have changed (and `stamp` is another) */
  look(ex, ey, ez) {
    if (!this.walls || !this.walls.length) return false; if (Math.abs(ex - this.x) < UNSEEN.MOVE && Math.abs(ey - this.y) < UNSEEN.MOVE && Math.abs(ez - this.z) < UNSEEN.MOVE) return false;
    this.x = ex; this.y = ey; this.z = ez; this.stamp++; const { RAYS, LAYERS, FAR } = UNSEEN, S = this.sky, U = RAYS / TURN, { cs, sn } = this; for (const s of S) s.fill(-1e9);
    for (const b of this.walls) {
      if (Math.hypot(b.x - ex, b.z - ez) - b.r > FAR) continue; const h = b.top - ey, P = b.pts; if (Math.hypot(b.x - ex, b.z - ez) < b.r && pointInPoly(ex, ez, P)) continue;      // (inside it you see out)
      for (let i = 0; i < P.length; i++) {
        const p = P[i], q = P[(i + 1) % P.length], px = p.x - ex, pz = p.z - ez, dx = q.x - p.x, dz = q.z - p.z, k = px * dz - pz * dx;      // (k: its distance times its length)
        if (k * b.turn >= 0) continue;      // (the back of the house: its front hides more)
        let a = Math.atan2(pz, px) * U, w = Math.atan2(pz + dz, px + dx) * U - a; if (w > RAYS / 2) w -= RAYS; if (w < -RAYS / 2) w += RAYS; if (w < 0) { a += w; w = -w; } if (w > RAYS * 0.499) continue;
        let l = 0; const kx = dz / k, kz = dx / k;
        for (let j = Math.ceil(a), e = a + w; j <= e; j++) {
          const o = j & (RAYS - 1), near = cs[o] * kx - sn[o] * kz; if (!(near > 0 && near < 2.5)) continue;      // (1 / m to the wall that way)
          while (l > 0 && near >= NEARER[l - 1]) l--; while (l < LAYERS && near < NEARER[l]) l++; if (l === LAYERS) continue; const v = h * near; if (v > S[l][o]) S[l][o] = v;
        }
      }
    }
    for (let l = 1; l < LAYERS; l++) { const a = S[l - 1], b = S[l]; for (let o = 0; o < RAYS; o++) if (a[o] > b[o]) b[o] = a[o]; }
    return true;
  }
  /** Is all of this box behind houses? From x0, y0, z0 to x1, y1, z1 */
  hides(x0, y1, z0, x1, z1) {
    if (!this.walls || !this.walls.length) return false;
    const { x, y, z } = this, { RAYS } = UNSEEN, nx = Math.max(x0 - x, 0, x - x1), nz = Math.max(z0 - z, 0, z - z1), d = Math.hypot(nx, nz), l = layerTo(d); if (l < 0) return false;
    const h = y1 - y, t = h > 0 ? h / d : h / Math.hypot(Math.max(x1 - x, x - x0), Math.max(z1 - z, z - z0)), S = this.sky[l], U = RAYS / TURN;
    const m = Math.atan2((z0 + z1) / 2 - z, (x0 + x1) / 2 - x); let lo = 0, hi = 0;
    for (let i = 0; i < 4; i++) { let a = Math.atan2((i & 2 ? z1 : z0) - z, (i & 1 ? x1 : x0) - x) - m; if (a > Math.PI) a -= TURN; if (a < -Math.PI) a += TURN; if (a < lo) lo = a; if (a > hi) hi = a; }
    for (let j = Math.floor((m + lo) * U), e = Math.ceil((m + hi) * U); j <= e; j++) if (S[j & (RAYS - 1)] < t) return false;
    return true;
  }
}
