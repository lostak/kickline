// What the sidewalks are laid with, where a city has a way of its own: Lisbon's and Rio's white limestone with ornaments in
// black, Barcelona's flower tile, London's flagstones, the square tiles of Holland, Copenhagen's slabs between rows of
// setts, Berlin's granite plates in small stones, Prague's mosaic, Japan's little blocks. Everywhere else: poured slabs
// (curbstone.js). Painted in the shaders of the sidewalk and of the paved ground up to the walls; no geometry, no
// texture. Whatever is smaller than a pixel fades to its mean. Boxes on a map, as in region.js.
const BOXES = [
  ['calcada', 36.9, 42.2, -9.6, -6.6], ['calcada', -23.1, -22.7, -43.8, -43], ['panot', 41.3, 41.5, 2, 2.3], ['flags', 50.8, 55.1, -5.8, 1.8], ['tegels', 51.2, 53.6, 3.3, 7.1],
  ['copen', 54.5, 57.8, 8, 13.2], ['berlin', 52.3, 52.7, 13, 13.8], ['prague', 49.9, 50.2, 14.2, 14.7], ['blocks', 30, 45.6, 129.5, 146],
];
export const PAVES = ['calcada', 'panot', 'flags', 'tegels', 'copen', 'berlin', 'prague', 'blocks'];
export function paveOf(lat, lon) { for (const [k, a, b, c, d] of BOXES) if (lat >= a && lat <= b && lon >= c && lon <= d) return k; return null; }

// The way most of the streets run, as an angle in [0, quarter turn): the paving in front of the houses is laid along it
export function grain(roads = []) {
  let x = 0, y = 0; for (const r of roads) for (let i = 1; i < r.pts.length; i++) { const dx = r.pts[i].x - r.pts[i - 1].x, dz = r.pts[i].z - r.pts[i - 1].z, l = Math.hypot(dx, dz), a = 4 * Math.atan2(dz, dx); x += l * Math.cos(a); y += l * Math.sin(a); }
  const a = Math.atan2(y, x) / 4, q = Math.PI / 2; return x || y ? +(((a % q) + q) % q).toFixed(2) % 1.57 : 0;
}

// Stones and slabs, m. cube: a side of the small stones; the rest: a slab's length along the street and its width
export const LAID = { cube: { calcada: 0.065, berlin: 0.07, prague: 0.06, copen: 0.1 }, panot: 0.2, flags: [0.76, 0.6], tegels: 0.3, copen: [0.8, 0.62], berlin: [1.1, 1], blocks: [0.2, 0.1] };
const f = (v) => v.toFixed(4);
// kLocal(p, q, px): the color at p (m, on the ground), q: m from the curb's stone (below 0: no street beside it) and along the street; px: a pixel, m
const HELP = `
float kJoint(vec2 e, vec2 size, float w, float px) { vec2 d = min(e, 1.0 - e) * size; return clamp((w * 0.5 - min(d.x, d.y)) / px + 0.5, 0.0, 1.0) * min(1.0, w / px); }
// stones broken by hand, in rows: xy the middle of this one, z its own number, w how much of the pixel is joint
vec4 kCubes(vec2 p, float s, float px) {
  vec2 g = p / s; g.x += 0.5 * mod(floor(g.y), 2.0) + 0.16 * sin(g.y * 0.7); g.y += 0.13 * sin(g.x * 0.9); vec2 i = floor(g), e = fract(g); float see = 1.0 - smoothstep(0.25, 0.7, px / s);
  vec2 d = abs(e - 0.5); float l = max(max(d.x, d.y), (d.x + d.y) * 0.62 + 0.03 * kH(i)); return vec4(p + (0.5 - e) * s * see, mix(0.5, kH(i + 0.5), see), mix(0.22, smoothstep(0.43, 0.5, l), see)); }
`;
const LOOK = {
  calcada: `vec4 k = kCubes(p, ${f(LAID.cube.calcada)}, px); vec2 m = q + (k.xy - p); float black = 0.0;
  if (q.x > 0.0) {                                                          // (the ornament is made of whole stones: worked out at the middle of each)
    float way = kH(floor(p * 0.004) + 3.0), u = m.x, v = m.y;
    black = step(abs(u - 0.2), 0.05) + step(abs(u - 1.84), 0.05);
    if (way < 0.5) { float a = abs(kEvery(v, 1.8)), b = abs(u - 1.02); black += step(a / 0.55 + b / 0.5, 1.0) - step(a / 0.3 + b / 0.27, 1.0) + step(abs(kEvery(v - 0.9, 1.8)) / 0.16 + b / 0.15, 1.0); }
    else black += step(abs(u - 1.02 - 0.34 * sin(v * 2.6)), 0.15);
    black = mix(clamp(black, 0.0, 1.0), 0.24, smoothstep(0.09, 0.3, px));
  }
  vec3 c = mix(vec3(0.76, 0.74, 0.68) * (0.86 + 0.24 * k.z), vec3(0.085, 0.09, 0.1) * (0.8 + 0.5 * k.z), black); return c * (1.0 - 0.5 * k.w * (1.0 - 0.5 * black));`,
  panot: `vec2 g = q.yx / ${f(LAID.panot)}, i = floor(g), e = fract(g), d = abs(e - 0.5) * ${f(LAID.panot)}; float n = kH(i + 11.0);
  float cut = max(clamp((0.0035 - abs(length(d - 0.038) - 0.031)) / px + 0.5, 0.0, 1.0), clamp((0.0035 - abs(length(d) - 0.014)) / px + 0.5, 0.0, 1.0)); cut = max(cut, clamp((0.0025 - abs(length(d) - 0.086)) / px + 0.5, 0.0, 1.0)) * min(1.0, 0.007 / px);
  vec3 c = vec3(0.56, 0.55, 0.525) * (0.9 + 0.14 * n + 0.1 * step(0.95, n)); return c * (1.0 - 0.42 * cut) * (1.0 - 0.5 * kJoint(e, vec2(${f(LAID.panot)}), 0.005, px));`,
  flags: `vec2 s = vec2(${f(LAID.flags[0])}, ${f(LAID.flags[1])}), g = q.yx / s; float r = floor(g.y); g.x += 0.37 * r + 0.13 * kH(vec2(r, 2.0)); vec2 i = floor(g); float n = kH(i + 5.0);
  vec3 c = mix(vec3(0.60, 0.56, 0.47), vec3(0.50, 0.50, 0.475), kH(i + 9.0)) * (0.86 + 0.24 * n) * (0.93 + 0.14 * kN(p * 2.1 + n * 9.0)); return c * (1.0 - 0.55 * kJoint(fract(g), s, 0.012, px));`,
  tegels: `vec2 s = vec2(${f(LAID.tegels)}), g = q.yx / s; g.x += 0.5 * mod(floor(g.y), 2.0); float n = kH(floor(g) + 5.0);
  vec3 c = vec3(0.515, 0.51, 0.49) * (0.88 + 0.2 * n + 0.12 * step(0.97, n)); return c * (1.0 - 0.6 * kJoint(fract(g), s, 0.008, px));`,
  copen: `float u = q.x; vec2 s = vec2(${f(LAID.copen[0])}, ${f(LAID.copen[1])}); float a = u - 0.24, b = u - 1.08, w = a > 0.0 && a < s.y ? a : b > 0.0 && b < s.y ? b : -1.0;
  if (u > 0.0 && w > 0.0) { vec2 g = vec2(q.y / s.x + (b > 0.0 ? 0.5 : 0.0), w / s.y); float n = kH(vec2(floor(g.x), b > 0.0 ? 1.0 : 2.0)); return vec3(0.60, 0.59, 0.565) * (0.9 + 0.17 * n) * (0.95 + 0.1 * kN(p * 1.7)) * (1.0 - 0.55 * kJoint(fract(g), s, 0.014, px)); }
  vec4 k = kCubes(p, ${f(LAID.cube.copen)}, px); return mix(vec3(0.40, 0.39, 0.385), vec3(0.47, 0.41, 0.375), step(0.6, k.z)) * (0.8 + 0.4 * fract(k.z * 7.0)) * (1.0 - 0.55 * k.w);`,
  berlin: `float w = q.x - 0.42; vec2 s = vec2(${f(LAID.berlin[0])}, ${f(LAID.berlin[1])});
  if (q.x > 0.0 && w > 0.0 && w < s.y) { vec2 g = vec2(q.y / s.x, w / s.y); float n = kH(vec2(floor(g.x), 3.0)); vec3 c = mix(vec3(0.50, 0.49, 0.475), vec3(0.54, 0.485, 0.44), step(0.6, n)) * (0.9 + 0.16 * fract(n * 5.0)); return c * (0.94 + 0.12 * kH(floor(p * 90.0)) * kFew(90.0, px)) * (1.0 - 0.6 * kJoint(fract(g), s, 0.018, px)); }
  vec4 k = kCubes(p, ${f(LAID.cube.berlin)}, px); return mix(vec3(0.36, 0.365, 0.38), vec3(0.52, 0.50, 0.46), step(0.62, k.z)) * (0.8 + 0.4 * fract(k.z * 7.0)) * (1.0 - 0.5 * k.w);`,
  prague: `vec4 k = kCubes(p, ${f(LAID.cube.prague)}, px); vec2 m = (q + (k.xy - p)).yx, g = vec2(m.x + m.y, m.x - m.y) / 0.62, i = floor(g), e = abs(fract(g) - 0.5); float fade = smoothstep(0.09, 0.3, px), odd = mod(i.x + i.y, 2.0);
  vec3 c = mix(mix(vec3(0.33, 0.35, 0.39), vec3(0.54, 0.42, 0.38), odd), vec3(0.435, 0.385, 0.385), fade); c = mix(c, vec3(0.74, 0.72, 0.68), mix(step(0.42, max(e.x, e.y)), 0.29, fade)); return c * (0.82 + 0.34 * k.z) * (1.0 - 0.5 * k.w);`,
  blocks: `vec2 s = vec2(${f(LAID.blocks[0])}, ${f(LAID.blocks[1])}), g = q.yx / s; g.x += 0.5 * mod(floor(g.y), 2.0); float n = kH(floor(g) + 5.0), see = 1.0 - smoothstep(0.25, 0.7, px / s.y);
  vec3 c = n < 0.45 ? vec3(0.53, 0.51, 0.475) : n < 0.8 ? vec3(0.60, 0.555, 0.48) : vec3(0.46, 0.385, 0.33); c = mix(vec3(0.54, 0.50, 0.45), c * (0.92 + 0.16 * fract(n * 13.0)), see); return c * (1.0 - 0.45 * kJoint(fract(g), s, 0.006, px));`,
};
/** The shader text of one kind, after CURB_GLSL and the noise; turned: grain(), for the ground without a street of its own */
export const paveGLSL = (kind, turned = 0) => (LOOK[kind] ? `${HELP}
float kWorn(vec2 p) { return 0.88 + 0.2 * (kN(p * 0.6) * 0.6 + kN(p * 0.13) * 0.4); }
vec3 kLocal(vec2 p, vec2 q, float px) {
  ${LOOK[kind]}
}
vec3 kFront(vec2 p) { return kLocal(p, vec2(dot(p, vec2(${f(-Math.sin(turned))}, ${f(Math.cos(turned))})) - 2400.0, dot(p, vec2(${f(Math.cos(turned))}, ${f(Math.sin(turned))}))), kWide(p)) * kWorn(p) * vec3(0.74, 0.73, 0.7); }      // (as light as the sidewalk's mesh makes its own, render.js shade)
` : '');
