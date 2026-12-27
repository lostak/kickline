// The edge of a street, painted in the shaders of the sidewalks and of the asphalt (render.js): a curb stone along the
// sidewalk, slabs with joints that follow the street, no two poured alike, and on the road side a concrete gutter with
// dirt in the corner. Lines thinner than a pixel fade to how much they cover, so nothing crawls. No geometry, no texture.
// u: m from the curb line (into the sidewalk, or into the road), v: m along the street.
import { paveGLSL } from './localpave.js';
export const CURBSTONE = { stone: 0.16, slab: 1.5, stoneLong: 3, gutter: 0.42, line: 0.012, seam: 0.022 };
const f = (v) => v.toFixed(4), C = CURBSTONE;
export const CURB_GLSL = `
// a line w wide at d m from here: 1 on it; px: a pixel here, m
float kLine(float d, float w, float px) { return clamp((w * 0.5 - abs(d)) / px + 0.5, 0.0, 1.0) * min(1.0, w / px); }
float kEvery(float x, float n) { return (fract(x / n + 0.5) - 0.5) * n; }
float kCurbPx(float x) { return max(fwidth(x), 1e-4); }
vec3 kPoured(vec3 base, vec2 p) {
  float few = kFew(80.0, kWide(p)); vec3 c = base * (0.86 + 0.22 * (kN(p * 2.7) * 0.5 + kN(p * 0.6) * 0.35 + kN(p * 0.13) * 0.15));
  if (few > 0.0) { vec2 sp = kGrain(p * 80.0); c += (step(sp.x, 0.02) * 0.07 - step(0.95, sp.x) * 0.12) * sp.y * few; } return c;
}
vec3 kSidewalk(vec3 base, vec3 wp, vec2 q) {
  vec3 c = kPoured(base, wp.xz); float u = q.x, v = q.y, pu = kCurbPx(u), pv = kCurbPx(v);
  float stone = 1.0 - smoothstep(-pu, pu, u - ${f(C.stone)}), n = floor(v / ${f(C.slab)}), k = kH(vec2(n, floor(wp.x * 0.004) + floor(wp.z * 0.004) * 7.0));
  //LOCAL
  // slabs: each its own pour, now and then a new one
  c *= mix(0.94 + 0.12 * k + 0.07 * step(0.94, k), 1.04, stone);
  float st = smoothstep(0.55, 0.85, kN(wp.xz * 0.09 + 3.1)); c *= 1.0 - st * 0.10;
  float joint = max(kLine(kEvery(v, ${f(C.slab)}), ${f(C.line)}, pv) * (1.0 - stone), max(kLine(u - ${f(C.stone)}, ${f(C.line)}, pu), kLine(kEvery(v - 0.4, ${f(C.stoneLong)}), ${f(C.line)}, pv) * stone));
  // the trowel's smooth edge along each joint, and the wheels' marks on the rim of the stone
  float edge = max(kLine(kEvery(v, ${f(C.slab)}), 0.11, pv) * (1.0 - stone), kLine(u - ${f(C.stone)} - 0.03, 0.06, pu)); c *= 1.0 + 0.05 * edge;
  c *= 1.0 - 0.22 * kLine(u, 0.07, pu) * smoothstep(0.35, 0.75, kN(vec2(v * 0.8, 3.0)));
  return c * (1.0 - 0.5 * joint);
}
// the road's own colour c at p, d m from the curb, v m along
vec3 kGutter(vec3 c, vec2 p, float d, float v) {
  float pd = kCurbPx(d); if (d > ${f(C.gutter)} + 0.2 + pd) return c;
  float in_ = 1.0 - smoothstep(-pd, pd, d - ${f(C.gutter)}), k = kH(vec2(floor((v - 0.4) / ${f(C.stoneLong)}), 5.0));
  vec3 g = kPoured(vec3(0.43, 0.42, 0.4), p) * (0.92 + 0.14 * k);
  g *= 1.0 - 0.45 * kLine(kEvery(v - 0.4, ${f(C.stoneLong)}), ${f(C.line)}, kCurbPx(v));
  // what the rain leaves in the corner, and streaks of it further out
  float dirt = smoothstep(0.15, 0.0, d - 0.03 * kN(vec2(v * 4.0, 1.0))) * (0.55 + 0.45 * kN(vec2(v * 0.6, 9.0))); g = mix(g, vec3(0.13, 0.12, 0.105), 0.62 * dirt); g *= 1.0 - 0.16 * smoothstep(0.45, 0.8, kN(vec2(v * 0.35, d * 5.0)));
  c = mix(c * (1.0 - 0.12 * smoothstep(0.2, 0.0, d - ${f(C.gutter)})), g, in_);
  return c * (1.0 - 0.55 * kLine(d - ${f(C.gutter)}, ${f(C.seam)}, pd));
}
`;
// The same for a place whose sidewalks are laid its own way (localpave.js): the stone along the curb stays
export const curbGLSL = (kind = null, turned = 0) => {
  const own = paveGLSL(kind, turned); return own ? CURB_GLSL.replace('vec3 kSidewalk(', own + 'vec3 kSidewalk(').replace('  //LOCAL\n', `  if (stone < 1.0) { vec3 l = kLocal(wp.xz, vec2(u - ${f(C.stone)}, v), kWide(wp.xz)) * kWorn(wp.xz); c = mix(l, c * (1.0 - 0.22 * kLine(u, 0.07, pu)), stone); return c * (1.0 - 0.5 * max(kLine(u - ${f(C.stone)}, ${f(C.line)}, pu), kLine(kEvery(v - 0.4, ${f(C.stoneLong)}), ${f(C.line)}, pv) * stone)); }\n`) : CURB_GLSL;
};
