// You roll as close as 18 cm along a wall (physics.js keepClear), but a rider with arms out and a board
// pointed at the wall is wider than that: the front arm, the head and the nose of the board went into it.
// The drawn rider stands off just far enough; what you ride, bump into and grind stays as it was.
export const ROOM = { BODY: 0.3, ENDS: 0.24, TALL: 1, FACE: 0.35, MOST: 0.4, EASE: 11 };      // m: half a body; more along the board; how high a wall must stand above you to matter; the least jump that is a face, not a slope; the farthest anyone is moved. EASE: 1/s

const DIRS = Array.from({ length: 16 }, (_, i) => [Math.sin(i * Math.PI / 8), Math.cos(i * Math.PI / 8)]);

/** How far to draw rider s from where it is, m: out.x, out.z. Nothing in the air, on a rail, a wall or a ramp, or lying down. */
export function elbowRoom(world, s, up, out) {
  out.x = 0; out.z = 0;
  if (!s.grounded || s.grind || s.lip || s.wallride || s.bail > 0 || up < 0.9 || (s.walk && (s.walk.climb || s.walk.air))) return out;
  const y = s.pos.y, fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), h = (x, z) => world.height(x, z, false, y) - y;
  for (let pass = 0; pass < 2; pass++) {      // (twice: a corner has two walls)
    let most = 0.004, mx = 0, mz = 0; const x = s.pos.x + out.x, z = s.pos.z + out.z;
    for (const [dx, dz] of DIRS) {
      const need = ROOM.BODY + (s.walk ? 0 : ROOM.ENDS * (s.powerslide ? 1 : Math.min(1, 1.4 * Math.abs(dx * fx + dz * fz))));
      if (h(x + dx * need, z + dz * need) <= ROOM.TALL) continue;
      let lo = 0, hi = need; for (let k = 0; k < 5; k++) { const m = (lo + hi) / 2; if (h(x + dx * m, z + dz * m) > ROOM.TALL) hi = m; else lo = m; }
      if (need - hi <= most || h(x + dx * hi, z + dz * hi) - h(x + dx * Math.max(0, hi - 0.05), z + dz * Math.max(0, hi - 0.05)) < ROOM.FACE) continue;
      most = need - hi; mx = dx; mz = dz;
    }
    if (!mx && !mz) break; out.x -= mx * most; out.z -= mz * most;
  }
  const d = Math.sqrt(out.x * out.x + out.z * out.z), k = d > ROOM.MOST ? ROOM.MOST / d : 1; out.x *= k; out.z *= k;
  if (d && Math.abs(h(s.pos.x + out.x, s.pos.z + out.z)) > 0.06) { out.x = 0; out.z = 0; }      // nowhere to stand there
  return out;
}

/** The same over time: at (x, z) moves to it smoothly. */
export function easeRoom(at, to, dt) { const k = 1 - Math.exp(-ROOM.EASE * Math.max(0, dt)); at.x += (to.x - at.x) * k; at.z += (to.z - at.z) * k; return at; }
