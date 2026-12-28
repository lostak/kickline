// "Stop" in Japan: written across the street in big letters, 止まれ, read from the far one to the near one, behind a thick line. There is one wherever a
// street comes out on one that has the right of way, small streets among themselves too. Cars stop there (main.js hands these to drive.js). Pure.
import { MAJOR, crossingAt, pointAlong, CROSSWALK_W } from './streetscape.js';
import { LONG } from './bikelanes.js';

export const TOMARE = { wide: 1.15, high: 1.55, gap: 0.42, stroke: 0.17, line: 0.42, before: 1.1, least: 1.7, side: 0.3, same: 0.75 };      // m; before: from the line to the last letter; least: half a street too narrow for it; same: how straight on (cosine) a street goes on
// each letter 1 wide and 1 high, in the strokes of a brush
const LETTER = [
  [[0.54, 1, 0.54, 0.05], [0.54, 0.6, 0.93, 0.6], [0.2, 0.66, 0.2, 0.05], [0, 0.04, 1, 0.04]],
  [[0.1, 0.8, 0.9, 0.8], [0.15, 0.56, 0.85, 0.56], [0.55, 1, 0.55, 0.18], [0.55, 0.18, 0.4, 0.03], [0.4, 0.03, 0.18, 0.04], [0.18, 0.04, 0.1, 0.17], [0.1, 0.17, 0.22, 0.29], [0.22, 0.29, 0.5, 0.27], [0.5, 0.27, 0.92, 0.05]],
  [[0.26, 1, 0.26, 0], [0.04, 0.72, 0.42, 0.78], [0.42, 0.78, 0.04, 0.22], [0.1, 0.32, 0.52, 0.72], [0.52, 0.72, 0.68, 0.7], [0.68, 0.7, 0.72, 0.56], [0.72, 0.56, 0.67, 0.18], [0.67, 0.18, 0.77, 0.05], [0.77, 0.05, 1, 0.2]],
];
/** Strokes for signTriangles(), the first letter the farthest; k: how much narrower */
export function tomareStrokes(k = 1) {
  const T = TOMARE, out = []; LETTER.forEach((L, i) => { const y0 = (2 - i) * (T.high + T.gap); for (const [a, b, c, d] of L) out.push([(a - 0.5) * T.wide * k, (y0 + b * T.high) / LONG, (c - 0.5) * T.wide * k, (y0 + d * T.high) / LONG, T.stroke]); }); return out;
}
export const LENGTH = 3 * TOMARE.high + 2 * TOMARE.gap;

const RANK = { trunk: 6, primary: 6, secondary: 5, tertiary: 4, unclassified: 3, residential: 3, living_street: 2, service: 1 }, rank = (r) => RANK[((r.tags || {}).highway || '').replace('_link', '')] || (MAJOR.test((r.tags || {}).highway || '') ? 5 : 2);
/**
 * Where they are: [{ x, z: the middle of the line; dx, dz: away from the junction; wide: of the line; text: { x, z, dx, dz } its near end and the way it is read, or null; k }].
 * Whoever goes straight on over the junction on the bigger street has the right of way, everybody else stops; nobody does where there are lights.
 * ok(x, z): on the map, and not in the park.
 */
export function stopsOf(roads, js, { left = true, signals = [], ok = () => true } = {}) {
  const T = TOMARE, out = []; for (const j of js) {
    if (signals.some((s) => Math.hypot(s.jx - j.x, s.jz - j.z) < 1)) continue; let best = null;
    for (const [i, a] of j.arms.entries()) for (const b of j.arms.slice(i + 1)) { if (a.dx * b.dx + a.dz * b.dz > -T.same) continue; const A = roads[a.ri], B = roads[b.ri], v = Math.min(rank(A), rank(B)) * 100 + Math.min(A.hw, B.hw) * 10 + (a.ri === b.ri ? 1 : 0); if (!best || v > best.v + 1e-6) best = { v, a, b }; }
    if (!best) continue;
    for (const a of j.arms) {
      if (a === best.a || a === best.b) continue; const r = roads[a.ri], t = r.tags || {}; if (r.hw < T.least || rank(r) < 2 || rank(r) * 100 > best.v) continue;
      const one = t.oneway === 'yes' || t.oneway === '1' ? 1 : t.oneway === '-1' ? -1 : 0; if (one && one === a.dir) continue;      // (nobody comes this way)
      const at = crossingAt(roads, j, a) + (j.major ? CROSSWALK_W / 2 + 0.9 : -CROSSWALK_W / 2 + 0.4), room = (a.dir > 0 ? a.total - a.s : a.s) - at; if (room < 1) continue;
      // the half they drive on, all of it on a one-way street; toward the junction, so its left is the other way round seen from there
      const half = one ? r.hw - T.side : (r.hw - T.side) / 2, off = one ? 0 : (left ? 1 : -1) * (half + 0.06), P = (d) => { const p = pointAlong(r, a.s + a.dir * d), q = pointAlong(r, a.s + a.dir * (d + 0.5)), l = Math.hypot(q.x - p.x, q.z - p.z) || 1, dx = (q.x - p.x) / l, dz = (q.z - p.z) / l; return { x: p.x - dz * off, z: p.z + dx * off, dx, dz }; };
      const L = P(at); if (!ok(L.x, L.z)) continue; const d = at + T.line / 2 + T.before, A = P(d), B = P(d + LENGTH), k = Math.min(1, (2 * half - 0.3) / T.wide), fits = k > 0.6 && room > T.before + LENGTH + 3 && A.dx * B.dx + A.dz * B.dz > 0.985 && ok(B.x, B.z);
      out.push({ x: L.x, z: L.z, dx: L.dx, dz: L.dz, wide: 2 * half, k, text: fits ? { x: B.x, z: B.z, dx: -B.dx, dz: -B.dz } : null });
    }
  } return out;
}
