// The picture from above was taken on a sunny day, and lawns behind houses lay in the shade then: darker, and blue from the
// sky. Our own shade falls on them again, so a courtyard in Barcelona was nearly black, and teal. Grass sends back more red
// than blue, always: green ground with more blue than red in it lay in the shade, and gets its color of the sun back.
// (least, more: as light as lawns in the sun are, with a little of the picture's light and dark left.)
// Blue courts, gray streets and everything light stay as they are. The numbers serve the shader and the tests.
export const DAYLIT = { cool: [-0.02, 0.12], court: [0.55, 0.85], green: [1, 1.1], light: [0.3, 0.5], tint: [0.98, 1.2, 0.46], least: 0.095, more: 0.6, most: 0.2 };
const step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, f = (v) => v.toFixed(4);

/** The color of the ground by day, of a color in the picture (linear light) */
export function daylit(r, g, b) {
  const D = DAYLIT, l = 0.3 * r + 0.59 * g + 0.11 * b, cool = (b - r) / (l + 0.004);
  const k = step(...D.cool, cool) * (1 - step(...D.court, cool)) * step(...D.green, g / ((r + b) * 0.5 + 0.002)) * (1 - step(...D.light, l));
  return [r, g, b].map((v, i) => v + ((D.least + Math.min(l, D.most) * D.more) * D.tint[i] - v) * k);
}
const S = (r) => `${f(r[0])}, ${f(r[1])}`;
export const DAYLIT_GLSL = `
vec3 kDaylit(vec3 c) {
  float l = dot(c, vec3(0.3, 0.59, 0.11)), cool = (c.b - c.r) / (l + 0.004);
  float k = smoothstep(${S(DAYLIT.cool)}, cool) * (1.0 - smoothstep(${S(DAYLIT.court)}, cool)) * smoothstep(${S(DAYLIT.green)}, c.g / ((c.r + c.b) * 0.5 + 0.002)) * (1.0 - smoothstep(${S(DAYLIT.light)}, l));
  return mix(c, (${f(DAYLIT.least)} + min(l, ${f(DAYLIT.most)}) * ${f(DAYLIT.more)}) * vec3(${DAYLIT.tint.map(f).join(', ')}), k);
}
`;
