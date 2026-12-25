// A race where there is a hill: down the streets instead of round the park. Finds its way over the map's own streets from
// somewhere high to somewhere low, not the same way each time, and puts rings along it. The route is the same thing race.js
// makes, so everybody can ride it. Pure (tests/downhill.accuracy.test.js).
export const DOWN = { drop: 14, grade: 0.035, long: 620, short: 140, apart: 46, up: 0.012, narrow: 2.2, gates: 15, edge: 16, walks: 500, turn: 2.2 };
const key = (p) => `${Math.round(p.x)},${Math.round(p.z)}`;

/** The streets as points and the ways between them you can roll down: Map of key -> { x, z, y, to: [{ k, l, fall }] } */
export function streetsDown(roads, height, size) {
  const N = new Map(), at = (p) => { const k = key(p); if (!N.has(k)) N.set(k, { k, x: p.x, z: p.z, y: height(p.x, p.z), to: [] }); return N.get(k); }, inside = (p) => Math.hypot(p.x, p.z) < size - DOWN.edge;
  for (const r of roads) if ((r.hw || 0) >= DOWN.narrow && !r.bridge) for (let i = 1; i < r.pts.length; i++) {
    const p = r.pts[i - 1], q = r.pts[i], l = Math.hypot(q.x - p.x, q.z - p.z); if (l < 0.5 || !inside(p) || !inside(q)) continue; const a = at(p), b = at(q); if (a === b) continue;
    for (const [u, v] of [[a, b], [b, a]]) if (v.y - u.y < l * DOWN.up) u.to.push({ k: v.k, l, fall: u.y - v.y });
  }
  return N;
}
const bend = (a, b) => { const d = Math.abs(a - b) % (Math.PI * 2); return d > Math.PI ? Math.PI * 2 - d : d; };

/** -> [[x, z]...] from the line at the top to the last ring, or null where there is no hill worth it. rnd: numbers 0..1; near: where
 * you are, a hill close by is the better one; size: how far out everybody's map goes */
export function planDownhill(world, roads, { rnd = Math.random, near = null, size = world.size || 400 } = {}) {
  const N = streetsDown(roads || [], (x, z) => (world.natural ? world.natural(x, z) : world.height(x, z)), size), all = [...N.values()].filter((n) => n.to.some((e) => e.fall > e.l * DOWN.grade)); if (!all.length) return null;
  // start high: walks down from a point at random, each taking the steeper street more often than not
  all.sort((a, b) => b.y - a.y); const tops = all.slice(0, Math.max(6, all.length >> 1)), found = [];
  for (let w = 0; w < DOWN.walks; w++) {
    let n = tops[Math.floor(rnd() * tops.length)], l = 0, dir = null; const way = [n], seen = new Set([n.k]);
    while (l < DOWN.long) {
      const go = n.to.filter((e) => !seen.has(e.k) && l + e.l <= DOWN.long && (dir == null || bend(Math.atan2(N.get(e.k).x - n.x, N.get(e.k).z - n.z), dir) < DOWN.turn)); if (!go.length) break;
      const v = go.map((e) => 0.03 + Math.max(0, e.fall / e.l)), sum = v.reduce((a, b) => a + b, 0); let t = rnd() * sum, i = 0; while (i < go.length - 1 && (t -= v[i]) > 0) i++;
      const m = N.get(go[i].k); dir = Math.atan2(m.x - n.x, m.z - n.z); l += go[i].l; seen.add(m.k); way.push(m); n = m;
    }
    // a flat end or a flat beginning is no part of a hill
    const flat = (a, b) => (a.y - b.y) < Math.hypot(a.x - b.x, a.z - b.z) * DOWN.grade; while (way.length > 1 && flat(way.at(-2), way.at(-1))) way.pop(); while (way.length > 1 && flat(way[0], way[1])) way.shift();
    l = 0; for (let i = 1; i < way.length; i++) l += Math.hypot(way[i].x - way[i - 1].x, way[i].z - way[i - 1].z); const drop = way[0].y - way.at(-1).y;
    if (l >= DOWN.short && drop >= DOWN.drop && drop / l >= DOWN.grade) found.push({ way, l, drop, by: drop - (near ? 0.02 * Math.hypot(way[0].x - near.x, way[0].z - near.z) : 0) });
  }
  if (!found.length) return null; found.sort((a, b) => b.by - a.by); const best = found.filter((f) => f.by > found[0].by * 0.7), { way, l } = best[Math.floor(rnd() * best.length)];
  return rings(way, Math.max(DOWN.apart, l / (DOWN.gates - 3)));
}
// the line a little way in, a ring at every real corner and one each `apart` between, the last at the end
function rings(way, apart) {
  const L = [0]; for (let i = 1; i < way.length; i++) L.push(L[i - 1] + Math.hypot(way[i].x - way[i - 1].x, way[i].z - way[i - 1].z));
  const at = (d) => { let i = 1; while (i < way.length - 1 && L[i] < d) i++; const t = (d - L[i - 1]) / (L[i] - L[i - 1]); return [way[i - 1].x + (way[i].x - way[i - 1].x) * t, way[i - 1].z + (way[i].z - way[i - 1].z) * t]; }, head = (i) => Math.atan2(way[i].x - way[i - 1].x, way[i].z - way[i - 1].z);
  const start = Math.min(7, L[1] * 0.4), marks = [start]; for (let i = 1; i < way.length - 1; i++) if (bend(head(i), head(i + 1)) > 0.6 && L[i] - marks.at(-1) > 12) marks.push(L[i]); marks.push(L.at(-1));
  const out = []; marks.forEach((d, i) => { out.push(d); if (i < marks.length - 1) { const gap = marks[i + 1] - d, n = Math.floor(gap / apart); for (let k = 1; k < n; k++) out.push(d + gap * k / n); } });
  return out.sort((a, b) => a - b).slice(0, DOWN.gates + 1).map((d) => at(d).map((v) => Math.round(v * 10) / 10));
}
