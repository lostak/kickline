// Yards, quays and lots of poured slabs: up close the picture from above is a blur there, and pale concrete looked like
// sand. Which ground that is, by the picture's own color: paved ground is grayer than sand (Venice Beach is half as warm
// again) and darker than a beach in full sun (Bondi); grass is green. Joints and a tone for every slab, laid along the
// streets; no geometry, no texture. The numbers are used by the shader (yardGLSL) and by slabShare, for the tests.
export const YARD = { slab: [2.4, 2], joint: 0.018, warm: [0.27, 0.35], light: [0.13, 0.22, 0.6, 0.74], green: [0, 0.025] };
const step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, f = (v) => v.toFixed(4);

/** How much of the ground at a color of the picture (linear light, 0..1) is laid with slabs, 0..1 */
export function slabShare(r, g, b) {
  const l = 0.3 * r + 0.59 * g + 0.11 * b, L = YARD.light;
  return (1 - step(...YARD.warm, (r - b) / (l + 0.02))) * step(L[0], L[1], l) * (1 - step(L[2], L[3], l)) * (1 - step(...YARD.green, g - Math.max(r, b) * 0.92 - 0.08 * l));
}
/** kYard(p, c, light, px): the light of a slabbed yard at p (m), to multiply the picture's color c by; needs the noise and GRIT. uYard: the streets' way (cos, sin).
 * Only where a pixel is small enough to show a joint. full: with dirt along the joints and oil stains; Low has the joints and the tones */
export const yardGLSL = (full = true) => `
uniform vec2 uYard;
float kYard(vec2 p, vec3 c, float l, float px) {
  float seen = 1.0 - smoothstep(${full ? '0.08, 0.15' : '0.045, 0.08'}, px); if (seen < 0.01) return 1.0;
  float share = (1.0 - smoothstep(${f(YARD.warm[0])}, ${f(YARD.warm[1])}, (c.r - c.b) / (l + 0.02))) * smoothstep(${f(YARD.light[0])}, ${f(YARD.light[1])}, l) * (1.0 - smoothstep(${f(YARD.light[2])}, ${f(YARD.light[3])}, l)) * (1.0 - smoothstep(${f(YARD.green[0])}, ${f(YARD.green[1])}, c.g - max(c.r, c.b) * 0.92 - 0.08 * l));
  if (share < 0.01) return 1.0;
  vec2 q = vec2(dot(p, uYard), dot(p, vec2(-uYard.y, uYard.x))) / vec2(${f(YARD.slab[0])}, ${f(YARD.slab[1])}), i = floor(q), e = q - i, d = min(e, 1.0 - e) * vec2(${f(YARD.slab[0])}, ${f(YARD.slab[1])});
  float m = min(d.x, d.y), w = ${f(YARD.joint)}, n = kH(i + 5.0), gap = clamp((w * 0.5 - m) / px + 0.5, 0.0, 1.0) * min(1.0, w / px);
  // a slab here and there is newer or older than the rest; dirt gathers along the joints; the odd oil stain
  float tone = 0.93 + 0.12 * n + 0.1 * step(0.9, n) - 0.12 * step(n, 0.07);
${full ? '  if (m < 0.16) tone -= 0.1 * smoothstep(0.16, 0.0, m) * kN(p * 3.1 + 9.0);\n  if (kH(i + 77.0) > 0.7) tone -= 0.22 * smoothstep(0.8, 0.92, kN(p * 0.9 + 31.0)) * smoothstep(0.02, 0.4, m);\n' : ''}  return mix(1.0, tone * (1.0 - 0.62 * gap), share * seen);
}
`;
