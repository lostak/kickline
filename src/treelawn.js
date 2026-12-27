// The strip of grass between the curb and the sidewalk of an American street (a tree lawn, a parkway; Australia's nature strip): the
// front of our sidewalk is lawn, with the street's trees in it, and slabs cross it here and there. Painted in the sidewalk's
// shader (curbstone.js), so it costs no triangles; what one skates on is the same. No DOM, no three.
import { makeBlocker } from './canopy.js';
import { streetNear } from './dressing.js';
import { SIDEWALK_W } from './streets.js';

// m from the curb: from, to: the grass; walk: how much further out people walk beside it; wall, share: a side with houses this near the curb for more than this share of it
// is a street of row houses, paved from curb to wall; shops: so is one with more tables, boards and racks out than this, a meter; least: a shorter piece of sidewalk stays one; every, wide, some: the slabs across, one in this many places
export const LAWN = { from: 0.16, to: 1.02, walk: 0.45, wall: 4.8, share: 0.35, shops: 0.03, least: 3, every: 8.5, wide: 1.15, some: 0.5 };
const WHERE = [[25, 60, -130, -60], [-44, -10, 112, 179]], NOT = [[36.8, 38.3, -123.2, -121.6], [36.9, 37, -122.1, -121.9]], SHOPPY = /^(cafe|board|stand|rack|tub|parasol)$/, KIND = /^(residential|unclassified|tertiary|secondary)$/;
const inside = (B, lat, lon) => B.some(([a, b, c, d]) => lat >= a && lat <= b && lon >= c && lon <= d);
/** Whether streets have them here */
export const lawnsAt = (lat, lon) => inside(WHERE, lat, lon) && !inside(NOT, lat, lon);
/** How dry the grass is there in summer, 0..1: green in the east and by the sea, straw in the deserts */
export const dryAt = (lat, lon) => (lon < 0 ? Math.max(0, Math.min(1, (37.5 - lat) / 3)) * Math.max(0, Math.min(1, (-98 - lon) / 6)) * 0.8 : Math.max(0, Math.min(1, (-20 - lat) / 8)) * 0.35);

/**
 * Marks them: r.lawn = { left, right } on the roads, curb.lawn on the pieces of sidewalk (streets.js solids). How many pieces there are.
 */
export function layLawns(solids, roads, buildings = [], things = []) {
  const wall = makeBlocker({ polys: buildings.filter((b) => !b.far && !(b.h0 > 0)).map((b) => b.pts) }); let any = false, n = 0; const near = streetNear(roads, SIDEWALK_W), out = new Map();
  for (const q of things) if (SHOPPY.test(q.t)) { const e = near(q.x, q.z); if (e) { if (!out.has(e.r)) out.set(e.r, [0, 0]); out.get(e.r)[e.side > 0 ? 1 : 0]++; } }
  for (const r of roads) {
    if (!r.walk || r.bridge || !KIND.test((r.tags || {}).highway || '')) continue; const hit = [0, 0], shop = out.get(r) || [0, 0]; let all = 0, long = 0;
    for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 1) continue; long += l; const dx = (b.x - a.x) / l, dz = (b.z - a.z) / l;
      for (let s = 1.5; s < l; s += 4) { all++; for (const k of [0, 1]) { const o = (k ? 1 : -1) * (r.hw + LAWN.wall); if (wall(a.x + dx * s - dz * o, a.z + dz * s + dx * o)) hit[k]++; } } }
    if (!all) continue; const [left, right] = hit.map((h, k) => h <= all * LAWN.share && shop[k] <= long * LAWN.shops); r.lawn = { left: left && !!r.walk.left, right: right && !!r.walk.right }; any = any || r.lawn.left || r.lawn.right;
  }
  if (!any) return 0;
  for (const q of solids) {
    if (q.kind !== 'sidewalk' || !q.curb) continue; const c = q.curb, on = q.pts.map((p) => (p.x - c.x) * c.dx + (p.z - c.z) * c.dz), s0 = Math.min(...on), s1 = Math.max(...on), m = (s0 + s1) / 2; if (q.pts.length !== 4) continue;
    const e = near(c.x + c.dx * m + c.nx * 0.3, c.z + c.dz * m + c.nz * 0.3); if (!e || !e.r.lawn || !(e.side > 0 ? e.r.lawn.right : e.r.lawn.left)) continue;
    if (s1 - s0 < LAWN.least) continue; c.lawn = true; n++;
  }
  return n;
}

const f = (v) => v.toFixed(4), part = (v) => v - Math.floor(v);
/** Whether slabs cross the grass at s m along the street, or do within `room` m (the same sum as in the shader) */
export function slabAt(s, room = 0) {
  for (const k of [-1, 0, 1]) { const n = Math.floor(s / LAWN.every) + k, h = part(n * 0.618034 + 0.31); if (h < LAWN.some && Math.abs(s - (n + 0.2 + 0.6 * part(h * 13)) * LAWN.every) < LAWN.wide / 2 + room) return true; } return false;
}
/** kVerge(c, wp, q): c is the sidewalk's own color, q = (m from the curb, m along). dry: dryAt() */
export const lawnGLSL = (dry = 0) => `
vec3 kVerge(vec3 c, vec2 p, vec2 q) {
  float pu = kCurbPx(q.x), wob = 0.035 * (kN(p * 5.0) - 0.5), in_ = smoothstep(-pu, pu, q.x - ${f(LAWN.from)} - 0.5 * abs(wob)) * (1.0 - smoothstep(-pu, pu, q.x - ${f(LAWN.to)} - wob));
  float n = floor(q.y / ${f(LAWN.every)}), h = fract(n * 0.618034 + 0.31), v = q.y - (n + 0.2 + 0.6 * fract(h * 13.0)) * ${f(LAWN.every)}, pv = kCurbPx(q.y);
  if (h < ${f(LAWN.some)}) in_ *= smoothstep(-pv, pv, abs(v) - ${f(LAWN.wide / 2)}); if (in_ <= 0.0) return c;
  float px = kWide(p), big = kN(p * 0.23), mid = kN(p * 1.9 + 4.0), fine = mix(0.5, 0.6 * kN(p * 34.0) + 0.4 * kN(vec2(p.x * 90.0, p.y * 22.0 + 3.0 * kN(p * 9.0))), 1.0 - smoothstep(0.01, 0.05, px));
  vec3 g = mix(vec3(0.098, 0.128, 0.050), vec3(0.185, 0.205, 0.092), 0.6 * mid + 0.4 * big); g = mix(g, vec3(0.29, 0.25, 0.14), clamp(${f(dry)} + 0.5 * smoothstep(0.62, 0.85, big), 0.0, 1.0) * (0.6 + 0.4 * mid));
  g *= 0.62 + 0.76 * fine; g = mix(g, vec3(0.20, 0.155, 0.105), smoothstep(0.72, 0.84, kN(p * 0.8 + 9.0)) * 0.8);                       // (worn through to the soil)
  g *= 0.75 + 0.25 * smoothstep(0.0, 0.09, min(q.x - ${f(LAWN.from)}, ${f(LAWN.to)} - q.x));                                              // (it lies a little lower than the slabs)
  return mix(c, g, in_);
}
`;
