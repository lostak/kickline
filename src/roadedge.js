// The edge of a street that has no curb: the asphalt is broken off along it, uneven, with a dark lip, and what lies beside the street has been carried
// onto it: earth and grit, thick at the edge, a thin film as far as the wheels reach. A straight line between asphalt and grass is what a drawing has.
// render.js asphaltMaterial draws it; which ends of the ribbon are so is told in the attribute `gutter` (BARE), and it is left out where streets meet.
const f = (v) => v.toFixed(4);
export const EDGE_OF = { BROKEN: 0.5, FILM: 1.3, THICK: 0.55, LIP: 0.04, EARTH: [0.265, 0.22, 0.162] };   // m the asphalt is gone at most; m the film reaches; how much of it at the edge; m the lip is wide; its color
// What the attribute says at an end of the ribbon: over 0 so many meters inside a length of curb, under 0 so many from the next one (streets.js inCurb: a
// gap in it, a driveway or a crossing, never below NONE); BARE far below any distance, or every gap in a curb would be a broken edge too.
export const BARE = -1000, NONE = -99, EDGED = -800;
export const isBare = (v) => v < EDGED, curbAt = (d) => Math.max(NONE, d);
/** Tells whether (x, z), at the edge of road ri, lies on another road: there is no edge there. roads: [{ pts, hw }] */
export function onOthers(roads) {
  const all = roads.flatMap((r, ri) => r.pts.slice(1).map((b, i) => { const a = r.pts[i], h = r.hw - 0.2; return { ri, a, b, h, x0: Math.min(a.x, b.x) - h, x1: Math.max(a.x, b.x) + h, z0: Math.min(a.z, b.z) - h, z1: Math.max(a.z, b.z) + h }; }));
  // (asked for every metre of every edge: only the lengths of road that touch its square of the map are looked at)
  const C = 24, at = new Map(), key = (i, j) => i * 65536 + j;
  for (const q of all) for (let i = Math.floor(q.x0 / C); i <= Math.floor(q.x1 / C); i++) for (let j = Math.floor(q.z0 / C); j <= Math.floor(q.z1 / C); j++) { const k = key(i, j), c = at.get(k); if (c) c.push(q); else at.set(k, [q]); }
  return (ri, x, z) => {
    const c = at.get(key(Math.floor(x / C), Math.floor(z / C))); if (!c) return false;
    for (const q of c) {
      if (q.ri === ri || x < q.x0 || x > q.x1 || z < q.z0 || z > q.z1) continue;
      const dx = q.b.x - q.a.x, dz = q.b.z - q.a.z, t = Math.max(0, Math.min(1, ((x - q.a.x) * dx + (z - q.a.z) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - q.a.x - dx * t, z - q.a.z - dz * t) < q.h) return true;
    }
    return false;
  };
}
/** how far in (m) the asphalt is gone where the noise says n (0..1) */
export const brokenAt = (n) => EDGE_OF.BROKEN * Math.max(0, (n - 0.3) / 0.7);
/** how much of the film lies d m from the edge, where the noise says n */
export const filmAt = (d, n) => { const k = Math.min(1, Math.max(0, 1 - d / EDGE_OF.FILM)); return EDGE_OF.THICK * k * k * (0.4 + 1.2 * n); };
export const EDGE_GLSL = `
#define kIsBare(v) ((v) < ${f(EDGED)})
vec3 kBareEdge(vec3 c, vec2 p, float d) {
  if (d > ${f(EDGE_OF.FILM)}) return c;
  float fine = kN(p * 9.0), n = kN(p * 1.7) * 0.68 + fine * 0.32, k = max(0.0, 1.0 - d / ${f(EDGE_OF.FILM)}), e = d - ${f(EDGE_OF.BROKEN)} * max(0.0, (n - 0.3) / 0.7), px = max(fwidth(d), 0.004);
  vec3 earth = vec3(${EDGE_OF.EARTH.map(f).join(', ')}) * (0.72 + 0.56 * fine);
  c = mix(c, earth, ${f(EDGE_OF.THICK)} * k * k * (0.4 + 1.2 * n));
  c *= 1.0 - 0.4 * smoothstep(${f(EDGE_OF.LIP)} + px, 0.0, abs(e)) * min(1.0, ${f(EDGE_OF.LIP)} / px);
  return mix(earth, c, smoothstep(-px, px, e));
}`;
