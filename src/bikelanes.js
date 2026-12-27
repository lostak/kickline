// Bike lanes painted on the street, as the map has them (cycleway=lane, its left and right): a strip along the curb, or beside the
// parked cars, with a white line, a bicycle on the ground now and then, and the color such lanes have there. Streets that cars and
// bikes share get the bicycle under two chevrons. Moving cars keep out of the strip (drive.js). No DOM, no three.
import { parkingSides } from './streetscape.js';
import { busLanes } from './buslanes.js';
export const STRIP = { wide: 1.5, least: 1.15, most: 2.4, parked: 2.15, gutter: 0.42, half: 2.5, one: 2.7, every: 55, first: 9, near: 14 };
const PAINTED = /^(lane|opposite_lane|exclusive_lane|soft_lane|advisory_lane)$/, SHARED = /^(shared_lane|shared|opposite)$/;
const way = (t) => (t.oneway === 'yes' || t.oneway === '1' || t.junction === 'roundabout' ? 1 : t.oneway === '-1' ? -1 : 0);
// what the map says of one side (s: -1 left, 1 right of the street as it was drawn); near: the side a bike rides on
const tagAt = (t, s, near, ow) => { const any = t.cycleway || ''; return t['cycleway:' + (s < 0 ? 'left' : 'right')] || t['cycleway:both'] || (any === 'opposite_lane' ? (s === -near ? any : '') : !ow || s === near ? any : ''); };
/** Has the map a strip on this side (s), or may it mean this side? */
export const stripOn = (t, s) => PAINTED.test(tagAt(t, s, s, way(t)));
/** m the cars need between the strips and the parked ones */
export const roomFor = (t) => (way(t) ? STRIP.one * Math.min(2, Math.max(1, parseInt(t.lanes, 10) || 1)) : 2 * STRIP.half);
/** How many strips the map has on a street, whichever side they are on */
export const stripsAt = (t) => { const ow = way(t), near = ow || 1; return [-1, 1].filter((s) => PAINTED.test(tagAt(t, s, near, ow))).length; };
/**
 * The strips of a street: { left, right, shared }, each null or { a, b: m from the middle toward that side (b nearer the curb), soft: a dashed line, dir: 1 along
 * the street as it was drawn, -1 against it, car: parked cars between it and the curb, color: red, green, blue or null }. drive: 1 right, -1 left
 */
export function bikeLanes(t, hw, left = false) {
  const out = { left: null, right: null, shared: false }; if (!t || hw < 2.5) return out;
  const ow = way(t), drv = left ? -1 : 1, near = (ow || 1) * drv, own = {}, any = t.cycleway || '';
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'left' : 'right', v = tagAt(t, s, near, ow);
    if (SHARED.test(v) && v !== 'opposite') out.shared = true; if (!PAINTED.test(v)) continue;
    const w = parseFloat(t[`cycleway:${k}:width`] || t['cycleway:both:width'] || t['cycleway:width']), tint = String(t[`cycleway:${k}:surface:colour`] || t['cycleway:both:surface:colour'] || t['cycleway:surface:colour'] || t['cycleway:surface:color'] || '');
    own[k] = { w: Math.min(STRIP.most, Math.max(STRIP.least, w || STRIP.wide)), soft: /soft|advisory/.test(v), dir: ow ? (/^opposite/.test(v) || s !== near && !!t['cycleway:' + k] && any !== v && t['oneway:bicycle'] === 'no' ? -ow : ow) : s * drv, color: /^(red|green|blue)$/.test(tint) ? tint : null, plain: /^(none|no|black|gr[ae]y)$/.test(tint) };
  }
  if (!own.left && !own.right) return out;
  const park = parkingSides(t, hw), edge = { left: park.left ? STRIP.parked : STRIP.gutter, right: park.right ? STRIP.parked : STRIP.gutter };
  // what is left for the cars has to be a street still: narrower strips, or none
  const fits = (k) => { const a = (s) => edge[s] + (own[s] ? own[s].w * k : 0); return 2 * hw - a('left') - a('right') >= roomFor(t) - 1e-6 && (ow || Math.min(hw - a('left'), hw - a('right')) >= 1.6); };
  const k = [1, 0.88, 0.77].find(fits); if (!k) return out;
  for (const s of ['left', 'right']) if (own[s]) { const b = hw - edge[s], { w, ...o } = own[s]; out[s] = { a: b - Math.max(STRIP.least * 0.95, w * k), b, car: park[s], ...o }; }
  return out;
}
/** How much of each side of a street is not for moving cars: { left, right: parked ones and the strip; lanes: the strips; bus: the bus lanes; carsLeft, carsRight: with the bus lane at the curb too } */
export function kerbs(t, hw, left = false) {
  const p = parkingSides(t, hw), L = bikeLanes(t, hw, left), out = { left: L.left ? hw - L.left.a : p.left ? 2.15 : 0.35, right: L.right ? hw - L.right.a : p.right ? 2.15 : 0.35, lanes: L }, bus = busLanes(t, hw, out, left), at = (s) => bus.find((q) => q.edge === s);
  return { ...out, bus, carsLeft: at(-1) ? hw + at(-1).b : out.left, carsRight: at(1) ? hw - at(1).a : out.right };
}
// The color of the whole strip where a country paints it all; North America paints it only where cars cross it, before a junction
export const tintOf = (lane, { pave = null, region = 'world' } = {}) => (lane.color ? { color: lane.color, all: true } : lane.plain ? null : pave === 'tegels' ? { color: 'red', all: true } : region === 'na' ? { color: 'green', all: false } : null);

// The bicycle, in strokes: [x across, y ahead] to the next, m; seen upright by who rides toward it. Drawn long, as it is seen flat.
export const LONG = 1.7;
const ring = (x, r, n = 8) => [...Array(n)].map((_, i) => { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2; return [x + Math.cos(a) * r, Math.sin(a) * r, x + Math.cos(b) * r, Math.sin(b) * r, 0.05]; });
export const BIKE = [...ring(-0.3, 0.2), ...ring(0.3, 0.2),
  [-0.3, 0, -0.04, 0.0, 0.05], [-0.04, 0, -0.12, 0.3, 0.05], [-0.3, 0, -0.1, 0.23, 0.05], [-0.1, 0.24, 0.2, 0.27, 0.05], [-0.04, 0, 0.2, 0.25, 0.05], [0.3, 0, 0.17, 0.38, 0.05], [0.14, 0.38, 0.28, 0.38, 0.05], [-0.2, 0.31, -0.05, 0.31, 0.06]];
const CHEVRON = (y) => [[-0.42, y, 0, y + 0.24, 0.1], [0, y + 0.24, 0.42, y, 0.1]];
export const SHARROW = [...BIKE, ...CHEVRON(0.62), ...CHEVRON(0.92)];
export const ARROW = [...BIKE, [0, 0.62, 0, 1.12, 0.09], [-0.2, 0.92, 0.0, 1.16, 0.09], [0.0, 1.16, 0.2, 0.92, 0.09]];
/** Triangles [x, z] of a sign at p, read by somebody riding along (dx, dz), all face up */
export function signTriangles(strokes, p, dx, dz) {
  const out = [], at = (u, v) => [p.x - dz * u + dx * v, p.z + dx * u + dz * v];       // (u: to the rider's right)
  for (const [x0, y0, x1, y1, w] of strokes) {
    const l = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l * w / 2, ny = (x1 - x0) / l * w / 2, q = [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]].map(([u, v]) => at(u, v * LONG));
    const up = (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) - (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) > 0; out.push(...(up ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]]));
  }
  return out;
}
