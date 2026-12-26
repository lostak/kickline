// Where two streets meet, the sidewalk goes on round the corner: poured flush with the street, its curb line rounded, the
// gutter along it. And across from the end of a street the two sidewalks are joined straight. The slabs themselves stop
// short of every crossing (streets.js), and nothing here is solid: the ground rides as it did.
// Pure (tests/streetcorners.accuracy.test.js); render.js draws it with the sidewalks and the asphalt.
import { SIDEWALK_W } from './streets.js';

// tight, wide: the angle between the streets there, radians; round: the most its radius may be, m; far: the longest way from corner to slab; steps: pieces of an arc
export const CORNER = { tight: 0.85, wide: 2.65, straight: 0.35, round: 3, far: 8, steps: 8 };
const TAU = Math.PI * 2, OFF = 0.25;      // m: a street that bends before its first slab, or another one in the way: no corner there
// how far p is out of the roadway of the pieces of street in segs (below 0: in it)
const clearOf = (segs, p) => { let d = Infinity; for (const { a, b, hw } of segs) { const x = b.x - a.x, z = b.z - a.z, t = Math.min(1, Math.max(0, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1))); d = Math.min(d, Math.hypot(p.x - a.x - x * t, p.z - a.z - z * t) - hw); } return d; };

/**
 * roads: with .hw and .gutter (streets.js), js: junctions(roads). Returns { corners, gutters }.
 * corners: [{ front: [{ x, z, v, nx, nz }], back: [{ x, z }], point: { x, z } | null }]: along the curb line (v m along it, n: out into the street),
 * for each of those the place at the back of the sidewalk, and the square corner of the roadway its arc leaves open.
 * gutters: Map(road number -> { left, right }): the road's stretches of curb, on as far as the arcs begin.
 */
export function streetCorners(roads, js, ok = () => true) {
  const corners = [], gutters = new Map(), of = (ri) => { if (!gutters.has(ri)) { const g = roads[ri].gutter; gutters.set(ri, { left: g.left.map((q) => [...q]), right: g.right.map((q) => [...q]) }); } return gutters.get(ri); };
  // the first curb along this arm on that side of its street: m from the junction, or null
  const curb = (arm, side) => {
    const g = roads[arm.ri].gutter; if (!g) return null; let best = null;
    for (const [k, [a, b]] of (side < 0 ? g.left : g.right).entries()) { const from = arm.dir > 0 ? a - arm.s : arm.s - b, to = arm.dir > 0 ? b - arm.s : arm.s - a; if (to > 1 && (!best || from < best.t)) best = { t: from, k }; }
    return best;
  };
  // where that is on the street as it really runs
  const at = (arm, side, t) => { const r = roads[arm.ri]; let s = arm.s + arm.dir * t; for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b.x - a.x, b.z - a.z); if (s < l - arm.dir * 0.02 || i === r.pts.length - 1) { const x = (b.x - a.x) / (l || 1), z = (b.z - a.z) / (l || 1); return { x: a.x + x * s - z * side * r.hw, z: a.z + z * s + x * side * r.hw }; } s -= l; } };
  // that stretch begins nearer to the junction now
  const extend = (arm, side, k, t) => { const q = (side < 0 ? of(arm.ri).left : of(arm.ri).right)[k], s = arm.s + arm.dir * t; if (arm.dir > 0) q[0] = Math.min(q[0], s); else q[1] = Math.max(q[1], s); };
  const all = []; for (const r of roads) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i]; all.push({ a, b, hw: r.hw, x0: Math.min(a.x, b.x) - 30, x1: Math.max(a.x, b.x) + 30, z0: Math.min(a.z, b.z) - 30, z1: Math.max(a.z, b.z) + 30 }); }
  for (const j of js) {
    const segs = all.filter((s) => s.x0 < j.x && s.x1 > j.x && s.z0 < j.z && s.z1 > j.z);
    // the curb line may touch the streets, and has to meet the slabs where they really are
    const fits = (front, back, pa, pb) => { if (Math.hypot(pa.x - front[0].x, pa.z - front[0].z) > OFF || Math.hypot(pb.x - front.at(-1).x, pb.z - front.at(-1).z) > OFF) return false; const e = [front[0], front.at(-1)].map((p) => clearOf(segs, p)); return e.every((d) => Math.abs(d) < OFF) && front.every((p) => clearOf(segs, p) > -OFF) && back.every((p) => ok(p.x, p.z) && clearOf(segs, p) > 0); };
    const arms = j.arms.map((a) => ({ ...a, at: Math.atan2(a.dz, a.dx), hw: roads[a.ri].hw })).sort((a, b) => a.at - b.at);
    arms.forEach((A, i) => {
      const B = arms[(i + 1) % arms.length], turn = ((B.at - A.at) % TAU + TAU) % TAU, nA = [-A.dz, A.dx], nB = [B.dz, -B.dx], ca = curb(A, A.dir), cb = curb(B, -B.dir); if (!ca || !cb) return; const pa = at(A, A.dir, ca.t), pb = at(B, -B.dir, cb.t);
      const on = (arm, n, t, o) => ({ x: j.x + arm.dx * t + n[0] * (arm.hw + o), z: j.z + arm.dz * t + n[1] * (arm.hw + o) }), W = SIDEWALK_W, front = [], back = []; let point = null;
      if (Math.abs(turn - Math.PI) < CORNER.straight) {
        if (Math.min(ca.t, cb.t) < -0.05 || Math.max(ca.t, cb.t) < 0.05 || Math.max(ca.t, cb.t) > CORNER.far + j.hw || Math.abs(A.hw - B.hw) > 0.3) return;
        front.push(on(A, nA, ca.t, 0), on(B, nB, cb.t, 0)); back.push(on(A, nA, ca.t, W), on(B, nB, cb.t, W)); front.forEach((p) => { p.nx = -nA[0]; p.nz = -nA[1]; });
        if (Math.hypot(front[0].x - front[1].x, front[0].z - front[1].z) < 0.2 || !fits(front, back, pa, pb)) return; extend(A, A.dir, ca.k, 0); extend(B, -B.dir, cb.k, 0);
      } else {
        if (turn < CORNER.tight || turn > CORNER.wide) return;
        const sin = Math.sin(turn), cos = Math.cos(turn), u = (a, b, o) => (b.hw + o + (a.hw + o) * cos) / sin, uA = u(A, B, 0), uB = u(B, A, 0), tA = ca.t - uA, tB = cb.t - uB; if (Math.min(tA, tB) < 0.4 || Math.max(tA, tB) > CORNER.far) return;
        const half = Math.tan(turn / 2), L = Math.min(tA, tB, CORNER.round / half), r = L * half, qA = u(A, B, W), Q = on(A, nA, qA, W), qB = u(B, A, W), M = on(A, nA, uA + L, r); point = on(A, nA, uA, 0);
        const add = (p, q, nx, nz) => { front.push({ ...p, nx, nz }); back.push(q); }, side = (arm, n, from, q) => { const l = [from]; if (q < from - 0.05 && q > (arm === A ? uA : uB) + L + 0.05) l.push(q); return l.map((t) => [on(arm, n, t, 0), t > q + 1e-6 ? on(arm, n, t, W) : Q]); };
        for (const [p, q] of side(A, nA, ca.t, qA)) add(p, q, -nA[0], -nA[1]);
        const a0 = Math.atan2(-nA[1], -nA[0]); let da = Math.atan2(-nB[1], -nB[0]) - a0; da = ((da + Math.PI) % TAU + TAU) % TAU - Math.PI;
        for (let k = 0; k <= CORNER.steps; k++) { const w = a0 + da * k / CORNER.steps, nx = Math.cos(w), nz = Math.sin(w), t = k ? uB + L : uA + L, end = k === 0 || k === CORNER.steps; add({ x: M.x + nx * r, z: M.z + nz * r }, end && t > (k ? qB : qA) + 1e-6 ? on(k ? B : A, k ? nB : nA, t, W) : Q, nx, nz); }
        for (const [p, q] of side(B, nB, cb.t, qB).reverse()) add(p, q, -nB[0], -nB[1]);
        if (!fits(front, back, pa, pb) || !ok(point.x, point.z)) return; extend(A, A.dir, ca.k, uA + L); extend(B, -B.dir, cb.k, uB + L);
      }
      let v = 0; front.forEach((p, k) => { if (k) v += Math.hypot(p.x - front[k - 1].x, p.z - front[k - 1].z); p.v = v; }); corners.push({ front, back, point });
    });
  }
  return { corners, gutters };
}
