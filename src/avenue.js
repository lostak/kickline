// Street trees for Kickline City: along some of its streets a row of trees at the curb, each in its square of soil
// (treepits.js), one kind to a street (habits.js). They stand clear of lamps, signs, hydrants, stops, tables and
// the scaffolds' posts, and out of the way where the story needs the sidewalk or the view (STORY). Like all trees here they are only to look at:
// nobody rides into one. Pure (tests/avenue.accuracy.test.js).
export const AVENUE = { off: 0.72, step: 11, ends: 2.6, room: 0.85, wall: 0.85, rows: 0.62, gaps: 0.18, r: [1.45, 2.05] };      // m from the curb to the trunk; from tree to tree; from the end of a sidewalk; free round a trunk; from a wall, in half widths of its crown. Share of the streets with trees; of the places in a row that stay empty; half a crown's width
// where the story needs the sidewalk or the view (tests/avenue.accuracy.test.js reads every chapter: when a new mission fails there, add its spot): [x, z]
export const STORY = [[37.8, 22], [-64.6, 44.2], [-77.3, -10.5], [-77.3, 0.6], [89.5, 8.2], [-77.3, -112.3], [-77.3, -157.1], [-77.3, -123.2], [37.8, -100.5], [79.7, -0.2], [46.2, 100.9], [-19.9, 123.7], [58.7, -0.2], [194.5, -0.2], [46.2, 22], [-36.4, -45.7], [46.2, 57.1], [-46, -45.7], [46.2, 90], [69.2, -0.2]];
const hash = (a, b) => { let h = Math.imul(Math.round(a * 8) | 0, 73856093) ^ Math.imul(Math.round(b * 8) | 0, 19349663); h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** solids: streets.js; taken: [{ x, z, r }] what stands on the sidewalks; ok(x, z): may one stand there; wall(x, z, m): is a wall nearer than m; keep: spots to leave open. [{ x, z, r, street: true }] */
export function avenueTrees({ solids, taken = [], ok = () => true, wall = () => false, keep = STORY }) {
  const A = AVENUE, out = [];
  for (const { kind, pts, curb: c } of solids) {
    if (kind !== 'sidewalk' || !c) continue; const S = pts.map((p) => (p.x - c.x) * c.dx + (p.z - c.z) * c.dz), s0 = Math.min(...S), L = Math.max(...S) - s0; if (L < 9) continue;
    // (the street it belongs to: the line its curb lies on, so all the blocks along it have trees or none has)
    const line = Math.abs(c.nx) > Math.abs(c.nz) ? hash(Math.round(c.x / 14), 3) : hash(5, Math.round(c.z / 14)); if (line > A.rows) continue;
    const n = Math.max(1, Math.round((L - 2 * A.ends) / A.step)), by = (L - 2 * A.ends) / n;
    for (let i = 0; i < n; i++) {
      const s = s0 + A.ends + by * (i + 0.5), x = c.x + c.dx * s + c.nx * A.off, z = c.z + c.dz * s + c.nz * A.off, r = A.r[0] + (A.r[1] - A.r[0]) * hash(z, x);
      if (hash(x, z) < A.gaps || !ok(x, z) || wall(x, z, r * A.wall) || taken.some((q) => { const d = q.r + A.room; return (q.x - x) ** 2 + (q.z - z) ** 2 < d * d; }) || keep.some(([a, b]) => Math.abs(a - x) < 1 && Math.abs(b - z) < 1)) continue;
      out.push({ x, z, r, street: true });
    }
  }
  return out;
}
