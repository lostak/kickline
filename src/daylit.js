// The picture from above was taken on a sunny day, and lawns behind houses lay in the shade then: darker, and blue from the
// sky. Our own shade falls on them again, so a courtyard in Barcelona was nearly black, and teal. Grass sends back more red
// than blue, always: green ground with more blue than red in it lay in the shade, and gets its color of the sun back.
// (least, more: as light as lawns in the sun are, with a little of the picture's light and dark left.)
// Blue courts, gray streets and everything light stay as they are. The numbers serve the shader and the tests.
export const DAYLIT = { cool: [-0.02, 0.12], court: [0.55, 0.85], green: [1, 1.1], light: [0.3, 0.5], tint: [0.98, 1.2, 0.46], least: 0.095, more: 0.6, most: 0.2 };
const f = (v) => v.toFixed(4), up = ([a, b]) => [1 / (b - a), -a / (b - a)], down = ([a, b]) => [-1 / (b - a), b / (b - a)];      // (a ramp from a to b, as a factor and what is added)
export const RAMPS = [up(DAYLIT.cool), down(DAYLIT.court), up(DAYLIT.green), down(DAYLIT.light)];
const sat = (v) => Math.min(1, Math.max(0, v));

// Seen from above grass is half shade: between the blades it is dark. Standing on it you see the blades. So a dark lawn of the picture, olive
// and dull beside our trees, gets lighter and greener; light grass, paths and everything that is not green stays. (green: over red and blue, against its light)
export const LUSH = { green: [0.03, 0.2], light: [0.08, 0.17], gain: 1.5, tint: [0.86, 1.23, 0.34], much: 0.9 };
export function lush(r, g, b) { const L = LUSH, l = 0.3 * r + 0.59 * g + 0.11 * b, k = sat(((g - Math.max(r, b)) / (l + 0.004) - L.green[0]) / (L.green[1] - L.green[0])) * sat((L.light[1] - l) / (L.light[1] - L.light[0])) * L.much; return [r, g, b].map((v, i) => v + (l * L.gain * L.tint[i] - v) * k); }

/** The color of the ground by day, of a color in the picture (linear light) */
export function daylit(r, g, b) {
  const D = DAYLIT, l = 0.3 * r + 0.59 * g + 0.11 * b, cool = (b - r) / (l + 0.004);
  const k = [cool, cool, g / ((r + b) * 0.5 + 0.002), l].reduce((p, v, i) => p * sat(v * RAMPS[i][0] + RAMPS[i][1]), 1);
  return [r, g, b].map((v, i) => v + ((D.least + Math.min(l, D.most) * D.more) * D.tint[i] - v) * k);
}
const V = (i) => `vec4(${RAMPS.map((r) => f(r[i])).join(', ')})`;
export const DAYLIT_GLSL = `
vec3 kLush(vec3 c) { float l = dot(c, vec3(0.3, 0.59, 0.11)); return mix(c, l * ${f(LUSH.gain)} * vec3(${LUSH.tint.map(f).join(', ')}), ${f(LUSH.much)} * clamp(((c.g - max(c.r, c.b)) / (l + 0.004) - ${f(LUSH.green[0])}) * ${f(1 / (LUSH.green[1] - LUSH.green[0]))}, 0.0, 1.0) * clamp((${f(LUSH.light[1])} - l) * ${f(1 / (LUSH.light[1] - LUSH.light[0]))}, 0.0, 1.0)); }
vec3 kDaylit(vec3 c) {
  float l = dot(c, vec3(0.3, 0.59, 0.11)), cool = (c.b - c.r) / (l + 0.004);
  vec4 k = clamp(vec4(cool, cool, c.g / ((c.r + c.b) * 0.5 + 0.002), l) * ${V(0)} + ${V(1)}, 0.0, 1.0);
  return mix(c, (${f(DAYLIT.least)} + min(l, ${f(DAYLIT.most)}) * ${f(DAYLIT.more)}) * vec3(${DAYLIT.tint.map(f).join(', ')}), k.x * k.y * k.z * k.w);
}
`;

// And it was taken in winter, some of it: under bare trees in a park in Copenhagen or Berlin the picture is brown, while ours have
// their leaves on. In a park or a wood of the map (greensMask) dark brown ground gets the green of early summer. Pale paths,
// sand, brick and gray stay. (warm: red over blue; brick: how much green against red; dull: green already; light: where paths begin)
export const SUMMER = { warm: [0.15, 0.4], brick: [0.5, 0.66], dull: [1.25, 1.5], light: [0.11, 0.18], tint: [0.94, 1.18, 0.42], least: 0.045, more: 0.8 };
export const SUMMER_RAMPS = [up(SUMMER.warm), up(SUMMER.brick), down(SUMMER.dull), down(SUMMER.light)];
/** How much of it is winter's brown, 0..1 (linear light) */
export function wintry(r, g, b) {
  const l = 0.3 * r + 0.59 * g + 0.11 * b;
  return [(r - b) / (l + 0.004), g / (r + 0.002), g / ((r + b) * 0.5 + 0.002), l].reduce((p, v, i) => p * sat(v * SUMMER_RAMPS[i][0] + SUMMER_RAMPS[i][1]), 1);
}
export function summery(r, g, b) { const l = 0.3 * r + 0.59 * g + 0.11 * b, k = wintry(r, g, b); return [r, g, b].map((v, i) => v + ((SUMMER.least + l * SUMMER.more) * SUMMER.tint[i] - v) * k); }
const W = (i) => `vec4(${SUMMER_RAMPS.map((r) => f(r[i])).join(', ')})`;
export const SUMMER_GLSL = `
vec3 kSummer(vec3 c, float on) {
  float l = dot(c, vec3(0.3, 0.59, 0.11));
  vec4 k = clamp(vec4((c.r - c.b) / (l + 0.004), c.g / (c.r + 0.002), c.g / ((c.r + c.b) * 0.5 + 0.002), l) * ${W(0)} + ${W(1)}, 0.0, 1.0);
  return mix(c, (${f(SUMMER.least)} + l * ${f(SUMMER.more)}) * vec3(${SUMMER.tint.map(f).join(', ')}), k.x * k.y * k.z * k.w * on);
}
`;
// In the middle of winter lawns are straw where the frost is hard, or where they are of a grass that sleeps then (season.js lawnSleep). Whatever is green on the
// ground goes that way, `value` of the way: dry grass is lighter than green, and keeps the light and dark of the lawn. (green: over red and blue, against its light)
export const STRAW = { value: 0 }, DRY = { green: [0.03, 0.24], tint: [1.36, 1.02, 0.6], light: 1.22 };
export function strawed(r, g, b, k) { const l = 0.3 * r + 0.59 * g + 0.11 * b, t = sat(((g - Math.max(r, b)) / (l + 0.004) - DRY.green[0]) / (DRY.green[1] - DRY.green[0])), on = t * t * (3 - 2 * t) * k; return [r, g, b].map((v, i) => v + (l * DRY.light * DRY.tint[i] - v) * on); }
export const STRAW_GLSL = `
uniform float uStraw;
vec3 kStraw(vec3 c) { float l = dot(c, vec3(0.3, 0.59, 0.11)); return mix(c, l * ${f(DRY.light)} * vec3(${DRY.tint.map(f).join(', ')}), uStraw * smoothstep(${f(DRY.green[0])}, ${f(DRY.green[1])}, (c.g - max(c.r, c.b)) / (l + 0.004))); }
`;
/** The parks and woods of the map as n x n cells over R metres each way: 255 in one, 0 outside */
export function greensMask(polys, R, n, px = new Uint8Array(n * n)) {
  const k = n / (R * 2);
  for (const p of polys || []) {
    const X = p.map((q) => (q.x + R) * k - 0.5), Z = p.map((q) => (q.z + R) * k - 0.5), z0 = Math.max(0, Math.ceil(Math.min(...Z))), z1 = Math.min(n - 1, Math.floor(Math.max(...Z)));
    for (let j = z0; j <= z1; j++) {
      const cut = []; for (let i = 0, q = p.length - 1; i < p.length; q = i++) if ((Z[i] > j) !== (Z[q] > j)) cut.push(X[i] + ((X[q] - X[i]) * (j - Z[i])) / (Z[q] - Z[i]));
      cut.sort((a, b) => a - b); for (let c = 0; c + 1 < cut.length; c += 2) px.fill(255, j * n + Math.max(0, Math.min(n, Math.ceil(cut[c]))), j * n + Math.max(0, Math.min(n, Math.floor(cut[c + 1]) + 1)));
    }
  }
  return px;
}
