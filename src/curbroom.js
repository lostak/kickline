// A pole, a bin or a hydrant belongs on the flat of the sidewalk, not in the middle of a curb ramp or a driveway: half of the
// traffic lights on the real maps stood in the ramp of their own crosswalk. Pure (tests/curbroom.accuracy.test.js).
const CUT = /^(ramp|driveway|flare|slope)$/;
export const ASIDE = 0.35, FARTHEST = 7;      // m: how far beside a cut a pole stands; the farthest it is moved for that

/**
 * solids: the street's ({ pts, kind, curb: { x, z, dx, dz, nx, nz } }, streets.js). Gives aside(p, ok): p, or a copy of it moved along the curb to
 * the nearer end of the cut it stands in where ok(x, z) lets it. What finds no place stays where it was.
 */
export function besideCuts(solids) {
  const cuts = solids.filter((q) => q.curb && CUT.test(q.kind)).map((q) => {
    const u = q.curb, S = q.pts.map((p) => (p.x - u.x) * u.dx + (p.z - u.z) * u.dz), O = q.pts.map((p) => (p.x - u.x) * u.nx + (p.z - u.z) * u.nz);
    return { u, s0: Math.min(...S), s1: Math.max(...S), o0: Math.min(...O), o1: Math.max(...O) };
  });
  // by squares, each with all the cuts whose reach goes into it
  const CELL = 16, grid = new Map();
  for (const c of cuts) {
    const at = [c.s0 - ASIDE, c.s1 + ASIDE].flatMap((s) => [c.o0 - 0.3, c.o1 + 0.1].map((o) => [c.u.x + c.u.dx * s + c.u.nx * o, c.u.z + c.u.dz * s + c.u.nz * o])), xs = at.map((q) => q[0]), zs = at.map((q) => q[1]);
    for (let i = Math.floor(Math.min(...xs) / CELL); i <= Math.floor(Math.max(...xs) / CELL); i++) for (let j = Math.floor(Math.min(...zs) / CELL); j <= Math.floor(Math.max(...zs) / CELL); j++) { const k = i * 65536 + j; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c); }
  }
  const cutAt = (x, z, room) => {
    for (const c of grid.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL)) || []) {
      const gx = x - c.u.x, gz = z - c.u.z, s = gx * c.u.dx + gz * c.u.dz; if (s <= c.s0 - room || s >= c.s1 + room) continue;
      const o = gx * c.u.nx + gz * c.u.nz; if (o > c.o0 - 0.3 && o < c.o1 + 0.1) return { c, s };
    }
    return null;
  };
  return (p, ok = () => true) => {
    if (!cutAt(p.x, p.z, 0.1)) return p; let best = null;
    for (const way of [-1, 1]) {
      let { x, z } = p, gone = 0, dir = null, hit = cutAt(x, z, 0.1);
      for (let n = 0; hit && n < 8; n++) {
        const { u } = hit.c, w = dir ? Math.sign(dir.x * u.dx + dir.z * u.dz) || 1 : way; dir = { x: u.dx * w, z: u.dz * w };      // (on the same way round, whichever way the next piece was laid)
        const far = w > 0 ? hit.c.s1 + ASIDE - hit.s : hit.s - hit.c.s0 + ASIDE; x += dir.x * far; z += dir.z * far; gone += far; hit = cutAt(x, z, ASIDE - 0.02);
      }
      if (!hit && gone <= FARTHEST && (!best || gone < best.gone) && ok(x, z)) best = { x, z, gone };
    }
    return best ? { ...p, x: best.x, z: best.z } : p;
  };
}
