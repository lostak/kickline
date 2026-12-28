// A tower on its base: the map has an outline for each, one inside the other, and both of them stood from the street up. Where they share a
// wall the windows of the one showed through the other. Here the tower begins on the roof of its base, set back a little from its edge,
// and a house that ends inside a bigger one is left out. Plain numbers for place.js; tests/podium.accuracy.test.js.
export const PODIUM = {
  over: 1.5,        // m a tower is higher than its base, at least: less, and it is a part of it
  back: 0.35,       // m its walls stand back from where the map has them: a wall in the plane of another flickers
  slack: 0.35,      // m its outline may reach past the base's
  same: 0.92,       // two outlines of nearly the same size are the same house twice
};
const sum = (p) => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j].x * p[i].z - p[i].x * p[j].z; return a / 2; };
const inside = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) c = !c; } return c; };
const off = (x, z, p) => { let m = Infinity; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[j], b = p[i], ux = b.x - a.x, uz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz || 1))); m = Math.min(m, Math.hypot(x - a.x - ux * t, z - a.z - uz * t)); } return m; };

/** Does the one outline lie in the other, all of it? */
export function liesIn(s, p, slack = PODIUM.slack) {
  for (let i = 0; i < s.length; i++) {      // (its corners, and the middle of every wall)
    const a = s[i], b = s[(i + 1) % s.length]; for (const [x, z] of [[a.x, a.z], [(a.x + b.x) / 2, (a.z + b.z) / 2]]) if (!inside(x, z, p) && off(x, z, p) > slack) return false;
  }
  // (and nothing of the bigger one's yard is in it: one of its corners well inside the small one)
  return !p.some((q) => inside(q.x, q.z, s) && off(q.x, q.z, s) > slack);
}
/** The outline with every wall moved in by d, or as it was where that doesn't work out */
export function drawnIn(p, d = PODIUM.back) {
  const A = sum(p), g = Math.sign(A), n = p.length, out = [];
  const N = p.map((a, i) => { const b = p[(i + 1) % n], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(-(b.z - a.z) / l) * g, ((b.x - a.x) / l) * g]; });
  for (let i = 0; i < n; i++) { const [ax, az] = N[(i + n - 1) % n], [bx, bz] = N[i], k = Math.max(0.35, 1 + ax * bx + az * bz); out.push({ x: p[i].x + ((ax + bx) / k) * d, z: p[i].z + ((az + bz) / k) * d }); }
  const B = sum(out); return B * g > Math.abs(A) * 0.5 && B * g < Math.abs(A) && out.every((q) => inside(q.x, q.z, p)) ? out : p;
}
/** buildings: [{ pts, h, h0? }], changed: a tower gets `on` (its base) and begins at its roof (h0). ground: the height of the land. Returns those that are left */
export function onPodiums(buildings, ground = () => 0) {
  const L = buildings.filter((b) => !b.h0 && !b.far && b.pts.length > 2).map((b) => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const p of b.pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); } return { b, x0, x1, z0, z1, a: Math.abs(sum(b.pts)), pts: b.pts }; }).sort((p, q) => p.x0 - q.x0);
  const gone = new Set(), e = PODIUM.slack, foot = (b) => Math.min(...b.pts.map((p) => ground(p.x, p.z))), set = [];
  for (const p of L) {
    // (sorted by where they begin: what lies in p begins after it, or that little before)
    let i = 0, j = L.length; const from = p.x0 - e; while (i < j) { const m = (i + j) >> 1; if (L[m].x0 < from) i = m + 1; else j = m; }
    for (; i < L.length && L[i].x0 < p.x1; i++) {
      const s = L[i]; if (s === p || s.x1 > p.x1 + e || s.z0 < p.z0 - e || s.z1 > p.z1 + e || s.a > p.a || (s.a === p.a && s.b.id >= p.b.id) || /^stadium$/.test(p.b.kind || '') || !liesIn(s.pts, p.pts)) continue;
      const twice = s.a > p.a * PODIUM.same, top = foot(p.b) + p.b.h, up = foot(s.b) + s.b.h - top;
      if (twice) gone.add(up > 0 ? p.b : s.b); else if (up < PODIUM.over) gone.add(s.b); else set.push([s, p, top]);
    }
  }
  for (const [s, p, top] of set) { if (gone.has(s.b) || gone.has(p.b)) continue; const h0 = top - foot(s.b); if (!(s.b.h0 >= h0)) { s.b.h0 = h0; s.b.on = p.b; } }
  for (const { b, pts } of L) if (b.on && !gone.has(b)) b.pts = drawnIn(pts);
  return gone.size ? buildings.filter((b) => !gone.has(b)) : buildings;
}
