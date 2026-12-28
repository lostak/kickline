// The ground as it is drawn. A street, a path and a railway's bed are drawn a few centimeters over the land they lie on (or the two would
// flicker through each other), and a street on a bridge more than that; the land is what is ridden. So who stands on one of them has
// to be drawn that much higher, or their wheels are in the asphalt. Here the triangles themselves are asked.
export const SKIN = {
  MOST: 0.18, LEAST: 0.004,                         // m: more than this above the ground is another thing (a bridge overhead), less is nothing
  HIGH: 0.6,                                        // m over the ground at which nothing is left of it: a rail, a ledge and the air are where they are
  RATE: 0.7, FAR: 2,                                // m/s it comes and goes at, over an edge; m in a picture and somebody was put there
  CELL: 3,
};
const key = (i, j) => i * 65536 + j;

export class Skin {
  constructor() { this.P = []; this.cells = new Map(); this.n = 0; }
  /** pos: x y z of every corner, idx: three for each triangle (none: as they come), half: only what is this close to the middle */
  add(pos, idx = null, half = Infinity) {
    const n = idx ? idx.length : pos.length / 3, C = SKIN.CELL;
    for (let i = 0; i + 2 < n; i += 3) {
      const a = (idx ? idx[i] : i) * 3, b = (idx ? idx[i + 1] : i + 1) * 3, c = (idx ? idx[i + 2] : i + 2) * 3, ax = pos[a], az = pos[a + 2], bx = pos[b], bz = pos[b + 2], cx = pos[c], cz = pos[c + 2];
      const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az); if (!(Math.abs(area) > 1e-6)) continue;
      const x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), z0 = Math.min(az, bz, cz), z1 = Math.max(az, bz, cz); if (x0 > half || x1 < -half || z0 > half || z1 < -half) continue;
      const t = this.P.length; this.P.push(ax, pos[a + 1], az, bx, pos[b + 1], bz, cx, pos[c + 1], cz); this.n++;
      for (let u = Math.floor(x0 / C); u <= Math.floor(x1 / C); u++) for (let v = Math.floor(z0 / C); v <= Math.floor(z1 / C); v++) { const k = key(u, v), l = this.cells.get(k); if (l) l.push(t); else this.cells.set(k, [t]); }
    }
    return this;
  }
  /** m that something is drawn over the ground of height h at (x, z): the highest that lies on it, 0 where there is none */
  over(x, z, h) {
    const l = this.cells.get(key(Math.floor(x / SKIN.CELL), Math.floor(z / SKIN.CELL))); if (!l) return 0; const P = this.P; let best = 0;
    for (const t of l) {
      const ax = P[t], az = P[t + 2], ux = P[t + 3] - ax, uz = P[t + 5] - az, vx = P[t + 6] - ax, vz = P[t + 8] - az, d = ux * vz - vx * uz, px = x - ax, pz = z - az, u = (px * vz - vx * pz) / d, v = (ux * pz - px * uz) / d;
      if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue; const y = P[t + 1] + (P[t + 4] - P[t + 1]) * u + (P[t + 7] - P[t + 1]) * v - h; if (y > best && y < SKIN.MOST) best = y;
    }
    return best > SKIN.LEAST ? best : 0;
  }
}

/** How much higher somebody is drawn, from one picture to the next. st: theirs, { up, x, z }; s: how they ride (pos, grounded, grind ...) */
export function standOn(st, s, dt, world) {
  let want = 0; const p = s.pos;
  if (world && world.skin && !s.grind && !s.lip && !s.wallride && !s.wallplant) {
    const h = s.grounded ? p.y : world.height(p.x, p.z, false, p.y); want = world.skin.over(p.x, p.z, h) * Math.max(0, 1 - Math.max(0, p.y - h) / SKIN.HIGH);
  }
  const put = !(Math.hypot(p.x - st.x, p.z - st.z) < SKIN.FAR), most = SKIN.RATE * Math.max(0, dt || 0); st.x = p.x; st.z = p.z;
  return (st.up = put ? want : st.up + Math.max(-most, Math.min(most, want - st.up)));
}

/**
 * How high the ground is as it is drawn at x, z: triangles between the points it was cut at, so on a hillside a little over or under the
 * land itself. Whatever lies flat on it goes by this, or a garden path came and went in the lawn. T: m a tile; N: tiles each way from
 * the middle; res(i, j): how far apart the points of that tile are, 0 where it is cut finely; base(x, z): the land.
 */
export function drawnLand({ T, N, res, base }) {
  return (x, z) => {
    const i = Math.floor(x / T), j = Math.floor(z / T), r = i < -N || j < -N || i >= N || j >= N ? 0 : res(i, j); if (!r) return base(x, z);
    const a = Math.floor(x / r), b = Math.floor(z / r), u = x / r - a, v = z / r - b, x0 = a * r, z0 = b * r;
    if (u + v <= 1) { const h = base(x0, z0); return h + (base(x0 + r, z0) - h) * u + (base(x0, z0 + r) - h) * v; }
    const h = base(x0 + r, z0 + r); return h + (base(x0, z0 + r) - h) * (1 - u) + (base(x0 + r, z0) - h) * (1 - v);
  };
}
