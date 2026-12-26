// What stands on the greens of a made town (newtown.js) and round its towers: a playground, a basketball court or garden beds, picnic
// tables and benches, clear of the two paths that cross a green. The same things, put down the same way, as behind the buildings
// of the app's city (courtyards.js). No DOM, no three (tests/towngreens.accuracy.test.js).
import { courtyards, COURT, CHIPS } from './courtyards.js';
import { KIT } from './dressing.js';

export const GREEN = { half: 19.6, tower: 22.4, tries: 70, path: 0.45 };      // m from the middle to the edge; places tried for each thing; m kept clear beside a path
const BIG = ['play', 'hoop', 'grow'], half = (t) => Math.hypot(t.w || KIT[t.t].w, t.d || KIT[t.t].d) / 2;

/** The big thing on a green, the k-th of its town (in turn: one of each before there are two), and its place { what, x, z, turn, w, d }: a playground or
 *  beds in one of the four parts between the paths, a court in the corner beside the one path of its green (newtown.js) */
export function bigThing(q, k) {
  const what = BIG[k % 3], turn = what === 'hoop' ? (k % 2) * 2 : Math.floor(k / 3) % 4, c = Math.cos(turn * Math.PI / 2), s = Math.sin(turn * Math.PI / 2), [w, d] = what === 'hoop' ? [COURT.w, COURT.d] : what === 'play' ? [CHIPS.w, CHIPS.d] : [2 * KIT.grow.w + 1.4, 3 * (KIT.grow.d + 1.2) + 2.4];
  const a = what === 'hoop' ? 10.8 : 0, b = what === 'hoop' ? -12.6 : w / 2 + (1.5 + GREEN.path) * Math.SQRT2 + 0.2 + d / 2; return { what, x: q.x + a * c + b * s, z: q.z - a * s + b * c, turn, w, d };
}
/** is (x, z) on it, or within m of it? */
export const onIt = (g, x, z, m = 0) => { const [w, d] = g.turn % 2 ? [g.d, g.w] : [g.w, g.d]; return Math.abs(x - g.x) < w / 2 + m && Math.abs(z - g.z) < d / 2 + m; };

/** plan: townPlan; trees: [{ x, z }] as they stand; items: what is out already (dressing.js). Returns more items */
export function townGreens(plan, { trees = [], items = [], keep = [], size = 298, ok = null } = {}) {
  const open = plan.squares.filter((q) => q.kind === 'green' || q.kind === 'tower'), near = (x, z, m = 30) => open.some((q) => Math.abs(q.x - x) < m && Math.abs(q.z - z) < m), stand = [...keep];
  for (const p of plan.paths) p.pts.slice(1).forEach((b, i) => { const a = p.pts[i], n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.8); for (let k = 0; k <= n; k++) stand.push({ x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n, r: p.hw + GREEN.path }); });
  for (const q of items) if (near(q.x, q.z)) stand.push({ x: q.x, z: q.z, r: half(q) + 0.7 });
  const buildings = plan.buildings.map((b, id) => { const x = b.pts.map((p) => p.x), z = b.pts.map((p) => p.z), x0 = Math.min(...x), x1 = Math.max(...x), z0 = Math.min(...z), z1 = Math.max(...z); return { id, x: (x0 + x1) / 2, z: (z0 + z1) / 2, sx: x1 - x0, sz: z1 - z0, kind: 'shop' }; }).filter((b) => near(b.x, b.z, 50));
  const parcels = open.map((q) => {
    const m = q.kind === 'green' ? GREEN.half : GREEN.tower;
    return { at: q.big, i: q.i + plan.n * 17, j: q.j, x0: q.x - m, x1: q.x + m, z0: q.z - m, z1: q.z + m, tries: GREEN.tries, wants: q.kind === 'green' ? [q.big.what, 'picnic', 'seats'] : ['picnic', 'seats'] };
  });
  return courtyards({ parcels, buildings, roads: plan.roads.map((r) => ({ hw: r.width / 2, pts: r.pts })), trees: trees.filter((t) => near(t.x, t.z)), keep: stand, size, ok });
}
