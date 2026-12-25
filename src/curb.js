// Slappies: any curb is something to grind, without an ollie. The streets of a real place have kilometres of
// curb and none of it is listed as a rail (that would be thousands of them to look through every step), so the
// edge under your wheels is found when you ask for it and followed along the ground, both ways, as far as it
// runs. Works on whatever is that high: curbs, low steps, a manual pad. Pure (tests/curb.accuracy.test.js).

export const CURB = { min: 0.07, max: 0.32, reach: 0.8, angle: 0.8, step: 0.4, ahead: 60, behind: 2, turn: 0.45, shortest: 1.5, room: 0.45 };
export const CURB_ID = -2;                 // (rails of the world count up from 0, -1 is none)

// From p, looking along the unit vector n: the low side is behind, the high side ahead, the edge between.
// Returns { x, z, y } on top of the edge, or null when there is no single step of a curb's height there.
function edgeAt(H, x, z, nx, nz, half) {
  const at = (o) => H(x + nx * o, z + nz * o); let a = -half, b = half; const lo = at(a), hi = at(b), rise = hi - lo;
  if (rise < CURB.min || rise > CURB.max) return null;
  while (b - a > 0.008) { const m = (a + b) / 2, h = at(m); if (h - lo > rise / 2) b = m; else a = m; }
  // a step, not a slope: a hand's width either side is already flat ground
  if (Math.abs(at(a - 0.08) - lo) > 0.03 || Math.abs(at(b + 0.08) - hi) > 0.03) return null;
  return { x: x + nx * b, z: z + nz * b, y: at(b + 0.02) };
}
// nothing standing where the rider goes: a parked car, a bin, a wall's foot
const clear = (H, e, nx, nz) => { for (const o of [-CURB.room, CURB.room * 0.6]) if (H(e.x + nx * o, e.z + nz * o) > e.y + 0.1) return false; return true; };

// the curb beside a rider at pos rolling with vel (flat speed): a rail { id, kind, pts, curb } to lock on to, or null
export function findCurb(H, pos, vel) {
  const hv = Math.hypot(vel.x, vel.z); if (hv < 0.5) return null;
  const vx = vel.x / hv, vz = vel.z / hv, here = H(pos.x, pos.z); let best = null;
  for (const side of [1, -1]) for (let o = 0.08; o <= CURB.reach && (!best || o < best.o); o += 0.08) {
    const d = H(pos.x - vz * side * o, pos.z + vx * side * o) - here; if (Math.abs(d) < CURB.min) continue;
    if (Math.abs(d) <= CURB.max) best = { o, side: d > 0 ? side : -side, x: pos.x - vz * side * (o - 0.04), z: pos.z + vx * side * (o - 0.04) };
    break;
  }
  if (!best) return null;
  let nx = -vz * best.side, nz = vx * best.side; const first = edgeAt(H, best.x, best.z, nx, nz, 0.25); if (!first) return null;
  // which way it really runs: the edge a little further along, then square to that
  const b0 = edgeAt(H, first.x + vx * 0.3, first.z + vz * 0.3, nx, nz, 0.36) || edgeAt(H, first.x - vx * 0.3, first.z - vz * 0.3, nx, nz, 0.36); if (!b0) return null;
  let dx = b0.x - first.x, dz = b0.z - first.z; const l = Math.hypot(dx, dz) * (dx * vx + dz * vz < 0 ? -1 : 1); dx /= l; dz /= l;
  if (dx * vx + dz * vz < Math.cos(CURB.angle)) return null;                        // (head on it's something to roll up, not along)
  const s0 = nx * -dz + nz * dx > 0 ? 1 : -1; nx = -dz * s0; nz = dx * s0;          // from the road up onto the curb
  if (!clear(H, first, nx, nz)) return null;
  const run = (sgn, far) => {
    const out = []; let p = first, ux = dx * sgn, uz = dz * sgn; const k = s0 * sgn;
    for (let m = 0; m < far; m += CURB.step) {
      const e = edgeAt(H, p.x + ux * CURB.step, p.z + uz * CURB.step, -uz * k, ux * k, 0.2); if (!e || !clear(H, e, -uz * k, ux * k) || Math.abs(e.y - p.y) > 0.12) break;
      const ex = e.x - p.x, ez = e.z - p.z, q = Math.hypot(ex, ez); if (q < 0.1 || (ex * ux + ez * uz) / q < Math.cos(CURB.turn)) break;
      ux = ex / q; uz = ez / q; out.push(e); p = e;
    }
    return out;
  };
  const line = smooth([...run(-1, CURB.behind).reverse(), first, ...run(1, CURB.ahead)]);
  let len = 0; for (let i = 1; i < line.length; i++) len += Math.hypot(line[i][0] - line[i - 1][0], line[i][2] - line[i - 1][2]);
  return len >= CURB.shortest ? { id: CURB_ID, kind: 'ledge', curb: true, pts: line } : null;
}
// fewest points that stay within 1.5 cm of what was found (a straight curb is two), so the board runs steady
function smooth(e) {
  const out = [e[0]]; let i = 0;
  while (i < e.length - 1) {
    let j = e.length - 1;
    for (; j > i + 1; j = i + Math.max(1, Math.floor((j - i) * 0.6))) {
      const ax = e[i].x, az = e[i].z, ay = e[i].y, bx = e[j].x - ax, bz = e[j].z - az, L = Math.hypot(bx, bz) || 1; let ok = true;
      for (let k = i + 1; k < j && ok; k++) { const t = ((e[k].x - ax) * bx + (e[k].z - az) * bz) / (L * L); ok = Math.abs((e[k].x - ax) * bz - (e[k].z - az) * bx) / L < 0.015 && Math.abs(e[k].y - ay - (e[j].y - ay) * t) < 0.015; }
      if (ok) break;
    }
    out.push(e[j]); i = j;
  }
  return out.map((p) => [p.x, p.y, p.z]);
}
