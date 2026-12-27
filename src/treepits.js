// A street tree doesn't grow out of concrete: there is a square of soil left open around its trunk, with an iron rim or a
// grate over it. Where a tree stands in a sidewalk, one lies there, in line with the curb. Flat pictures on the sheet
// that the wear of the streets is drawn on (wear.js), so they cost no draw of their own. Pure (tests/treepits.accuracy.test.js).
import { CURB_H } from './streets.js';
import { LAWN, slabAt } from './treelawn.js';

export const PIT = { l: 1.44, w: 1.16, IN: 0.13, OUT: 2.14, FREE: 0.12, MID: 0.07 };      // m: along the curb, across; how near to the curb's face it comes, and how near to the back of the sidewalk; how much soil there is around the trunk at least; how far from the middle of a grate the trunk may stand

/** Whether that is the middle of a city: half of the houses are four floors or more */
export const inTown = (buildings) => buildings.filter((b) => b.h >= 11).length * 2 > buildings.length;

/** trees: [{ x, z }]; solids: the pieces of sidewalk (streets.js: { kind: 'sidewalk', pts, curb: { x, z, dx, dz, nx, nz } }). [{ t, x, z, dx, dz, l, w, flip, up }], up: m above the street. ok(x, z): is it drawn there. iron: in the middle of a city, grates where the trunk stands right */
export function treePits(trees, solids, { ok = () => true, iron = false } = {}) {
  const CELL = 16, grid = new Map(), out = [], key = (x, z) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);
  trees.forEach((t, i) => { if (t.sp === 'bush' || !ok(t.x, t.z)) return; const k = key(t.x, t.z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
  const done = new Set();
  for (const { kind, pts, curb: c } of solids) {
    if (kind !== 'sidewalk' || !c) continue;
    let s0 = 1e9, s1 = -1e9, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of pts) { const s = (p.x - c.x) * c.dx + (p.z - c.z) * c.dz; s0 = Math.min(s0, s); s1 = Math.max(s1, s); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    if (s1 - s0 < PIT.l + 0.2) continue;
    for (let gx = Math.floor(x0 / CELL); gx <= Math.floor(x1 / CELL); gx++) for (let gz = Math.floor(z0 / CELL); gz <= Math.floor(z1 / CELL); gz++) for (const i of grid.get(gx * 65536 + gz) || []) {
      if (done.has(i)) continue; const t = trees[i], x = t.x - c.x, z = t.z - c.z, s = x * c.dx + z * c.dz, off = x * c.nx + z * c.nz; if (s < s0 || s > s1 || off < 0 || off > PIT.OUT + 0.06) continue; if (c.lawn && off < LAWN.to && !slabAt(c.s + s, 0.2)) { done.add(i); continue; }      // (in the strip of grass it needs none: treelawn.js)
      // moved so that it stays inside the sidewalk, with the trunk still in the soil
      const a = Math.max(s0 + PIT.l / 2, Math.min(s1 - PIT.l / 2, s)), b = Math.max(PIT.IN + PIT.w / 2, Math.min(PIT.OUT - PIT.w / 2, off)); if (Math.abs(a - s) > PIT.l / 2 - PIT.FREE || Math.abs(b - off) > PIT.w / 2 - PIT.FREE) continue;
      done.add(i); out.push({ t: iron && Math.hypot(a - s, b - off) < PIT.MID ? 'pit2' : 'pit', x: c.x + c.dx * a + c.nx * b, z: c.z + c.dz * a + c.nz * b, dx: c.dx, dz: c.dz, l: PIT.l, w: PIT.w, flip: (i & 1) === 1, up: CURB_H });
    }
  }
  return out;
}
