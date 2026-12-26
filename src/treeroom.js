// Where the map's trees may stand. The map knows each tree to a few decimeters, but a street's width is a guess and some
// house outlines leave out their yard: trees stood in the roadway and grew through roofs. Pure (tests/treeroom.accuracy.test.js).
export const CURB_OFF = 0.7;       // m from the curb to the middle of a trunk: where street trees are planted
export const FROM_MIDDLE = 0.8;    // m: a tree nearer than this to the middle of a street has no side to go to
export const BEHIND = 2.8;         // m from the curb: just behind a sidewalk

/**
 * trees: [{ x, z, fixed? }]; roads: [{ pts, hw }]; hit(x, z): a house or a bridge deck is there. A tree on a street moves to its own side of
 * the street, behind the curb; one that finds no room there, or stands in a house, goes. fixed ones stay.
 * ramps: the solids of curb ramps and drives ({ pts, curb: { x, z, nx, nz } }, streets.js): nobody plants a tree in one, it goes behind the sidewalk. Gives a new list.
 */
export function settleTrees(trees, roads, hit, ramps = []) {
  const CELL = 24, grid = new Map(), out = [];
  roads.forEach((r) => {
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i], w = r.hw + CURB_OFF, q = { a, b, w, x: b.x - a.x, z: b.z - a.z }; q.l2 = q.x * q.x + q.z * q.z || 1;
      for (let gx = Math.floor((Math.min(a.x, b.x) - w) / CELL); gx <= Math.floor((Math.max(a.x, b.x) + w) / CELL); gx++) for (let gz = Math.floor((Math.min(a.z, b.z) - w) / CELL); gz <= Math.floor((Math.max(a.z, b.z) + w) / CELL); gz++) { const k = gx * 65536 + gz; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(q); }
    }
  });
  // the street a place lies deepest in, with the way out of it
  const street = (x, z) => {
    let best = null;
    for (const q of grid.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL)) || []) {
      const t = Math.max(0, Math.min(1, ((x - q.a.x) * q.x + (z - q.a.z) * q.z) / q.l2)), dx = x - q.a.x - q.x * t, dz = z - q.a.z - q.z * t, d = Math.sqrt(dx * dx + dz * dz), deep = q.w - d;
      if (deep > 0.01 && (!best || deep > best.deep)) best = { deep, d, dx, dz };
    }
    return best;
  };
  const cuts = ramps.filter((q) => q.curb).map((q) => { const xs = q.pts.map((p) => p.x), zs = q.pts.map((p) => p.z); return { q, x0: Math.min(...xs) - 0.4, x1: Math.max(...xs) + 0.4, z0: Math.min(...zs) - 0.4, z1: Math.max(...zs) + 0.4 }; }), byCut = new Map();
  for (const c of cuts) for (let gx = Math.floor(c.x0 / CELL); gx <= Math.floor(c.x1 / CELL); gx++) for (let gz = Math.floor(c.z0 / CELL); gz <= Math.floor(c.z1 / CELL); gz++) { const k = gx * 65536 + gz; if (!byCut.has(k)) byCut.set(k, []); byCut.get(k).push(c); }
  const inCut = (x, z) => {
    for (const c of byCut.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL)) || []) {
      if (x < c.x0 || x > c.x1 || z < c.z0 || z > c.z1) continue; const u = c.q.curb, off = (x - u.x) * u.nx + (z - u.z) * u.nz, on = c.q.pts.map((p) => (p.x - u.x) * -u.nz + (p.z - u.z) * u.nx), s = (x - u.x) * -u.nz + (z - u.z) * u.nx;
      if (off > -0.4 && off < BEHIND - 0.3 && s > Math.min(...on) - 0.4 && s < Math.max(...on) + 0.4) return { u, off };
    }
    return null;
  };
  for (const t of trees) {
    if (t.fixed) { out.push(t); continue; }
    if (hit(t.x, t.z)) continue;
    let { x, z } = t, s = street(x, z), n = 0;
    while (s && s.d >= FROM_MIDDLE && n++ < 3) { x += s.dx / s.d * s.deep; z += s.dz / s.d * s.deep; s = street(x, z); }
    const cut = !s && inCut(x, z); if (cut) { x += cut.u.nx * (BEHIND - cut.off); z += cut.u.nz * (BEHIND - cut.off); s = street(x, z); n++; }
    if (!s && !hit(x, z)) out.push(n ? { ...t, x, z } : t);
  }
  return out;
}
