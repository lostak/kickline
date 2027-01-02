// What stands round a real park: benches along its edge that look at the park, and where people walk in a board with the park's name and
// plan, a bike rack and a bin. All of it off the concrete, out of the way in, and with room left for the judges' table of a contest
// (crowd.js). Follows from the map alone, so everybody has the same. Drawn by dressview.js; the board's picture is parkboard.js's.
// Plain numbers, no DOM, no three (tests/parkside.accuracy.test.js).
import { DESK, deskAt, edgeOf } from './crowd.js';
import { KIT } from './dressing.js';
import { nearWay, toWay } from './townways.js';

// off: m from the edge to the front of a bench; every: m of edge to a bench; way: m kept free each side of where people walk in; in: how far from
// the edge a path may pass and still be a way in; gates: ways in at most; board: m from the middle of the way in to the middle of the board; start: m kept free round where you begin
export const SIDE = { off: 1.25, every: 17, benches: 12, way: 1.3, in: 2.5, gates: 4, apart: 14, board: [3.4, 4.4, 5.6, 7, 9, 12], back: 1.5, steep: 0.22, start: 6, clear: 0.45 };
const turn = (nx, nz) => Math.atan2(nx, nz);
/** Where people come in: [{ x, z, nx, nz, s, far }], the nearest to the start first. Without a path: the edge toward the nearest street, else the one nearest the start */
export function waysIn(poly, { paths = [], roads = [], start = { x: 0, z: 0 } }) {
  const E = edgeOf(poly, 0.5), out = [], from = (e) => Math.hypot(e.x - start.x, e.z - start.z), toRoads = (e) => Math.min(...roads.map((r) => toWay(r, e.x, e.z) - r.hw));
  const near = E.map((e) => ({ e, d: Math.min(Infinity, ...paths.filter((w) => nearWay(w, e.x + e.nx, e.z + e.nz, (w.hw || 0) + SIDE.in)).map((w) => toWay(w, e.x + e.nx, e.z + e.nz) - (w.hw || 0))) })).filter((q) => q.d < SIDE.in).sort((a, b) => a.d + from(a.e) * 0.02 - b.d - from(b.e) * 0.02);
  for (const { e } of near) if (out.length < SIDE.gates && !out.some((o) => Math.hypot(o.x - e.x, o.z - e.z) < SIDE.apart)) out.push({ ...e, far: from(e) });
  if (!out.length && E.length) { const k = roads.length ? toRoads : from; let best = null; for (const e of E) { const d = k(e); if (!best || d < best.d) best = { e, d }; } out.push({ ...best.e, far: from(best.e) }); }
  return out.sort((a, b) => a.far - b.far);
}
/**
 * { items: [{ t, x, z, yaw, k }] for dressing.js, bins: [{ x, z }], board: the item with the board or null, gates }.
 * ok(x, z): free ground off the concrete; keep: what stands there already, [{ x, z, r }]; taken: items there already; height(x, z): the land
 */
export function parkside({ poly, paths = [], roads = [], start, ok = () => true, keep = [], taken = [], height = () => 0 }) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const p of poly) { x0 = Math.min(x0, p.x - 12); x1 = Math.max(x1, p.x + 12); z0 = Math.min(z0, p.z - 12); z1 = Math.max(z1, p.z + 12); } const here = (x, z) => x > x0 && x < x1 && z > z0 && z < z1;
  paths = paths.filter((w) => w.pts.some((a, i) => { const b = w.pts[i + 1] || a; return Math.max(a.x, b.x) > x0 && Math.min(a.x, b.x) < x1 && Math.max(a.z, b.z) > z0 && Math.min(a.z, b.z) < z1; })); keep = keep.filter((q) => here(q.x, q.z)); taken = taken.filter((q) => here(q.x, q.z));
  const E = edgeOf(poly, 0.25), long = E.length ? E[E.length - 1].s + 0.25 : 0, gates = waysIn(poly, { paths, roads, start }), items = [], bins = [], solid = taken.filter((q) => !KIT[q.t].flat);
  const free = (x, z) => (x - start.x) ** 2 + (z - start.z) ** 2 > SIDE.start ** 2 && !keep.some((q) => { const m = q.r + 0.25, dx = q.x - x, dz = q.z - z; return dx * dx + dz * dz < m * m; }) && !solid.some((q) => inItem(q, x, z, 0.5)) && !paths.some((w) => nearWay(w, x, z, (w.hw || 0) + SIDE.clear)) && ok(x, z);
  const table = deskAt(poly, start, (x, z) => free(x, z) && level(x, z)); function level(x, z) { return Math.abs(height(x + 0.5, z) - height(x - 0.5, z)) < 0.3 && Math.abs(height(x, z + 0.5) - height(x, z - 0.5)) < 0.3; }
  // along the edge at e, `out` m off it: does all of it fit, on ground that is nearly level?
  const put = (t, e, out, face, w = KIT[t].w, d = KIT[t].d) => {
    const x = e.x + e.nx * (out + d / 2), z = e.z + e.nz * (out + d / 2), q = { t, x, z, yaw: face > 0 ? turn(e.nx, e.nz) : turn(-e.nx, -e.nz), k: 0 }; q.k = ((((x * 0.713 + z * 1.317) % 1) + 1) % 1);
    let lo = Infinity, hi = -Infinity; for (let i = 0; i <= 4; i++) for (const b of [-0.5, 0, 0.5]) { const a = (i / 4 - 0.5) * w, X = x - e.nz * a + e.nx * b * d, Z = z + e.nx * a + e.nz * b * d; if (!free(X, Z)) return null; const h = height(X, Z); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    if (hi - lo > SIDE.steep * Math.max(1, w / 2)) return null; if (table && Math.hypot(x - table.x, z - table.z) < DESK.w / 2 + w / 2 + 0.9) return null;
    return q;
  };
  const at = (s) => { const i = Math.round((((s % long) + long) % long) / 0.25); return E[Math.min(E.length - 1, i)]; }, inWay = (e, w) => gates.some((g) => Math.hypot(g.x - e.x, g.z - e.z) < SIDE.way + w / 2 + 0.9);
  // round a way in: the board on one side, the bikes and the bin on the other
  let board = null; const add = (q) => { items.push(q); solid.push(q); return q; }, beside = (g, t, list, out, face, side) => { for (const far of list) for (const k of side) { const e = at(g.s + k * far), q = put(t, e, out, face); if (q && !inWay(e, KIT[t].w)) return [add(q), k]; } return null; };
  for (const g of gates) { const q = beside(g, 'parkboard', SIDE.board, SIDE.back, 1, [1, -1]); if (!q) continue; board = q[0]; beside(g, 'rack', SIDE.board, SIDE.back, 1, [-q[1], q[1]]); break; }
  // (no room by any way in, among trees or between walls: the next place along the edge where there is)
  for (let far = SIDE.board[SIDE.board.length - 1] + 3; !board && gates.length && far < long / 2; far += 3) for (const out of [SIDE.back, 0.9, 3]) { const q = beside(gates[0], 'parkboard', [far], out, 1, [1, -1]); if (q) { board = q[0]; break; } }
  // benches, evenly round it, each moved along a little if something stands there
  const n = Math.max(2, Math.min(SIDE.benches, Math.round(long / SIDE.every))), step = long / n; for (let i = 0; i < n; i++) for (const o of [0, 1.5, -1.5, 3, -3, 5, -5, 7, -7]) {
    if (Math.abs(o) > step * 0.42) continue; const e = at((i + 0.5) * step + o); if (inWay(e, KIT.parkbench.w)) continue; const q = put('parkbench', e, SIDE.off, -1); if (!q) continue; add(q);
    // (a bin beside every third)
    if (i % 3 === 0) for (const k of [1, -1]) { const x = q.x - e.nz * 1.78 * k, z = q.z + e.nx * 1.78 * k; if (![[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].every(([a, b]) => free(x + a, z + b))) continue; bins.push({ x, z }); keep = [...keep, { x, z, r: 0.35 }]; break; }
    break;
  }
  return { items, bins, board, gates };
}
/** Is (x, z) on the thing, or nearer than m to it? */
export function inItem(q, x, z, m = 0) { const c = Math.cos(q.yaw), s = Math.sin(q.yaw), dx = x - q.x, dz = z - q.z, K = KIT[q.t]; return Math.abs(dx * c - dz * s) < (q.w || K.w) / 2 + m && Math.abs(dx * s + dz * c) < (q.d || K.d) / 2 + m; }
