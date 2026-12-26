// Where the map's trees may stand. The map knows each tree to a few decimeters, but a street's width is a guess and some
// house outlines leave out their yard: trees stood in the roadway and grew through roofs. Pure (tests/treeroom.accuracy.test.js).
export const CURB_OFF = 0.7;       // m from the curb to the middle of a trunk: where street trees are planted
export const FROM_MIDDLE = 0.8;    // m: a tree nearer than this to the middle of a street has no side to go to

/**
 * trees: [{ x, z, fixed? }]; roads: [{ pts, hw }]; hit(x, z): a house or a bridge deck is there. A tree on a street moves to its own side of
 * the street, behind the curb; one that finds no room there, or stands in a house, goes. fixed ones stay. Gives a new list.
 */
export function settleTrees(trees, roads, hit) {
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
  for (const t of trees) {
    if (t.fixed) { out.push(t); continue; }
    if (hit(t.x, t.z)) continue;
    let { x, z } = t, s = street(x, z), n = 0;
    while (s && s.d >= FROM_MIDDLE && n++ < 3) { x += s.dx / s.d * s.deep; z += s.dz / s.d * s.deep; s = street(x, z); }
    if (!s && !hit(x, z)) out.push(n ? { ...t, x, z } : t);
  }
  return out;
}
