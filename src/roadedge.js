// The edge of a street that has no curb: the asphalt is broken off along it, uneven, with a dark lip, and what lies beside the street has been carried
// onto it: earth and grit, thick at the edge, a thin film as far as the wheels reach. A straight line between asphalt and grass is what a drawing has.
// render.js asphaltMaterial draws it; which ends of the ribbon are so is told in the attribute `gutter` (BARE), and it is left out where streets meet.
const f = (v) => v.toFixed(4);
export const EDGE_OF = { BROKEN: 0.5, FILM: 1.3, THICK: 0.55, LIP: 0.04, EARTH: [0.265, 0.22, 0.162] };   // m the asphalt is gone at most; m the film reaches; how much of it at the edge; m the lip is wide; its color
export const BARE = -1, NONE = -99;                       // in place of how much of a gutter there is (0..1): a bare edge, and no edge at all
/** how far in (m) the asphalt is gone where the noise says n (0..1) */
export const brokenAt = (n) => EDGE_OF.BROKEN * Math.max(0, (n - 0.3) / 0.7);
/** how much of the film lies d m from the edge, where the noise says n */
export const filmAt = (d, n) => { const k = Math.min(1, Math.max(0, 1 - d / EDGE_OF.FILM)); return EDGE_OF.THICK * k * k * (0.4 + 1.2 * n); };
export const EDGE_GLSL = `
vec3 kBareEdge(vec3 c, vec2 p, float d) {
  if (d > ${f(EDGE_OF.FILM)}) return c;
  float n = kN(p * 0.9) * 0.45 + kN(p * 3.3 + 5.0) * 0.35 + kN(p * 11.0) * 0.2, k = max(0.0, 1.0 - d / ${f(EDGE_OF.FILM)}), e = d - ${f(EDGE_OF.BROKEN)} * max(0.0, (n - 0.3) / 0.7), px = max(fwidth(d), 0.004);
  vec3 earth = vec3(${EDGE_OF.EARTH.map(f).join(', ')}) * (0.72 + 0.56 * kN(p * 17.0));
  c = mix(c, earth, ${f(EDGE_OF.THICK)} * k * k * (0.4 + 1.2 * n));
  c *= 1.0 - 0.4 * smoothstep(${f(EDGE_OF.LIP)} + px, 0.0, abs(e)) * min(1.0, ${f(EDGE_OF.LIP)} / px);
  return mix(earth, c, smoothstep(-px, px, e));
}`;
