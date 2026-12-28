// What brings the television in: aerials on the roofs, satellite dishes on the walls and the flat roofs. Every country has its own share of each:
// an aerial on nearly every chimney in England and on the roofs of Spain and Japan, dishes by the dozen on the flat roofs of Morocco. A dish looks at
// the south (at the north, south of the equator), as steeply as the satellites stand there; the aerials of a town all look at one mast.
// Pure numbers, worked out once the place stands (render.js hearths); aerialview.js draws them. tests/aerials.accuracy.test.js.
import { ROW, FLAG, opening, pick } from './facade.js';
import { clearOf, hasBands, newTrim, quad } from './trim.js';

// aerial: of the homes; roof: flat roofs with dishes on them; wall: of the free places between two windows, those with a dish
const HOW = {
  mixed: [0.1, 0.16, 0.008], brick: [0.1, 0.16, 0.008], city: [0.06, 0.16, 0.006], bayarea: [0.08, 0.1, 0.004], cascadia: [0.08, 0.14, 0.008], dry: [0.12, 0.4, 0.012],
  oldbrick: [0.7, 0.1, 0.035], london: [0.7, 0.12, 0.035], dutch: [0.25, 0.06, 0.02], danish: [0.35, 0.06, 0.02], euro: [0.35, 0.1, 0.02], nordic: [0.3, 0.08, 0.015], paris: [0.6, 0.06, 0],
  med: [0.75, 0.4, 0.02], iberia: [0.8, 0.25, 0.015], luso: [0.7, 0.25, 0.02], japan: [0.7, 0.03, 0.02], asia: [0.12, 0.06, 0.02],
  tropic: [0.35, 0.4, 0.012], africa: [0.3, 0.7, 0.03], isles: [0.35, 0.4, 0.02], bali: [0.2, 0.35, 0.01], aus: [0.6, 0.12, 0.008], nz: [0.55, 0.1, 0.02],
};
export const howMany = (climate) => { const [aerial, roof, wall] = HOW[climate] || HOW.mixed; return { aerial, roof, wall }; };
export const DISH = { r: [0.3, 0.42], out: 0.4, pier: 0.78, high: 30, sees: 0.45, clear: 0.75, post: 1.05, most: 4 };      // m; out: from the wall to its middle; pier: wall between two windows, at least; sees: how squarely its wall must look at the satellites
export const AERIAL = { mast: 1.5, flat: 2.3, boom: 1.1, bars: 8, clear: 0.8 };      // m; mast: over the chimney or the ridge; flat: over a flat roof
const COLOR = [[0.5, 0.5, 0.48], [0.62, 0.61, 0.57], [0.13, 0.135, 0.14], [0.42, 0.38, 0.32]];      // light gray, white, the new dark ones, and one the sun has had for years

/** Which way the dishes of a town look: lat: its latitude; south: { x, z }, where south is in the game (length 1). { x, z, up }: up: the angle over the horizon, radians */
export function toSatellites(lat, south = { x: 0, z: 1 }) {
  // the satellites stand 35,786 km over the equator; this is how high the one due south of you is
  const a = Math.abs(lat) * Math.PI / 180, up = Math.atan2(Math.cos(a) - 0.1513, Math.sin(a)), s = lat < 0 ? -1 : 1; return { x: south.x * s, z: south.z * s, up };
}

/** Which walls have something hanging on them already: a function of a wall, for `busy`. list: { x, z } of balconies, signs, … */
export const hangsOn = (list) => (q) => { const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z), tx = (q.c.x - q.a.x) / l, tz = (q.c.z - q.a.z) / l; return list.some((o) => { const dx = o.x - q.a.x, dz = o.z - q.a.z, s = dx * tx + dz * tz, d = dx * q.nx + dz * q.nz; return s > -0.5 && s < l + 0.5 && d > -0.3 && d < 1.8; }); };
const HOME = new Set(['house', 'apartments', 'yes', 'shop']), NONE = [];
/**
 * What a building has: { aerials: [{ x, y, z, yaw, h, mast }], dishes: [{ x, y, z, yaw, r, col, arm: { x, y, z, nx, nz, l } | null }] }. An aerial's y is the foot of its mast; a dish's its middle; without an arm it stands on a post, `post` m high.
 * ground, roof: heights; ridge: [{ x, y, z }, …] the ends of a pitched roof's ridge; stacks: its chimneys; taken: what stands on a flat one ({ x, z, r }, added to); busy: something else hangs on its walls (true: on all; or which: hangsOn); sky: toSatellites; tower: which way the aerials look; inset: how far the flat part of a steep roof lies in from the walls
 */
export function aerialsOn(b, look, plan, { climate = 'mixed', ground = 0, roof = null, ridge = NONE, stacks = NONE, taken = [], busy = false, sky = toSatellites(40), tower = 2.1, inset = 0 } = {}) {
  const out = { aerials: [], dishes: [] }, H = howMany(climate); if (!HOME.has(look.kind) || look.style === 'tower' || look.style === 'industrial' || b.far || b.works || b.ridden || b.h0 > 0 || b.h > DISH.high || !plan.floors) return out;
  const flat = roof != null && !ridge.length, spot = (n, seed, clear) => {      // a free place on a flat roof, more likely near its edge
    const R = plan.ring; let mx = 0, mz = 0; for (const p of R) { mx += p.x / R.length; mz += p.z / R.length; }
    for (let k = 0; k < n; k++) { const p = R[Math.floor(pick(b.id * 7 + k, seed) * R.length)], q = R[Math.floor(pick(b.id * 7 + k, seed + 1) * R.length)], t = pick(b.id * 7 + k, seed + 2), f = 0.5 + 0.38 * pick(b.id * 7 + k, seed + 3), x = mx + (p.x + (q.x - p.x) * t * 0.5 - mx) * f, z = mz + (p.z + (q.z - p.z) * t * 0.5 - mz) * f; if (clearOf(plan, x, z, clear + inset) && !taken.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + clear)) { taken.push({ x, z, r: 0.45 }); return { x, z }; } }
    return null;
  };
  if (pick(b.id, 300) < H.aerial) {
    const yaw = tower + (pick(b.id, 301) - 0.5) * 0.35, s = stacks[Math.floor(pick(b.id, 302) * stacks.length)], e = ridge[Math.floor(pick(b.id, 302) * ridge.length)], h = AERIAL.mast * (0.8 + 0.5 * pick(b.id, 303));
    if (s) out.aerials.push({ x: s.x + 0.36 * Math.sin(yaw), y: s.y - 0.5, z: s.z + 0.36 * Math.cos(yaw), yaw, h: h + 0.5 });      // (strapped to the side of the chimney)
    else if (e) { const o = ridge.find((q) => q !== e) || e, l = Math.hypot(o.x - e.x, o.z - e.z) || 1, k = Math.min(0.7, l / 3) / l; out.aerials.push({ x: e.x + (o.x - e.x) * k, y: e.y - 0.1, z: e.z + (o.z - e.z) * k, yaw, h: h + 0.1 }); }
    else if (flat) { const p = spot(8, 304, AERIAL.clear); if (p) out.aerials.push({ ...p, y: roof, yaw, h: AERIAL.flat * (0.8 + 0.4 * pick(b.id, 303)) }); }
  }
  const turn = Math.atan2(sky.x, sky.z), size = (k) => DISH.r[0] + (DISH.r[1] - DISH.r[0]) * k, one = (n) => ({ yaw: turn + (pick(b.id * 5 + n, 310) - 0.5) * 0.5, r: size(pick(b.id * 5 + n, 311)), col: COLOR[Math.floor(pick(b.id * 5 + n, 312) * COLOR.length)] });
  if (flat && pick(b.id, 308) < H.roof) for (let n = 0, m = look.style === 'house' ? 1 : 1 + Math.floor(pick(b.id, 309) * DISH.most); n < m; n++) { const p = spot(5, 314 + n * 4, DISH.clear); if (p) out.dishes.push({ ...p, ...one(n), y: roof + DISH.post, post: DISH.post, arm: null }); }
  // on the walls: only where people may, and where nothing else hangs
  if (busy === true || look.front || inset || b.oriels || b.sections || b.mural || !H.wall || hasBands(plan, look, b, climate)) return out;
  const F = plan.floor, y0 = ground + plan.base, house = look.style === 'house', first = house && plan.floors < 2 ? 0 : 1, all = [];
  for (const q of plan.quads) {
    if (q.flags & FLAG.blank || q.row !== look.row || q.v0 > 0.01 && !plan.base || plan.base && q.flags & FLAG.ground || q.nx * sky.x + q.nz * sky.z < DISH.sees || busy && busy(q)) continue;
    const { a, c } = q, l = Math.hypot(c.x - a.x, c.z - a.z), tx = (c.x - a.x) / l, tz = (c.z - a.z) / l, o = opening(q.row, q.bay, F); if (q.bay - 2 * o.hw < DISH.pier) continue;
    for (let k = Math.ceil(q.u0 + 1e-6); k <= q.u1 - 1e-6; k++) { const s = (k - q.u0) * q.bay; if (s < 0.9 || s > l - 0.9) continue; for (let f = first; f < plan.floors; f++) if (pick(b.id * 13 + k * 101 + f, 313) < H.wall * (house ? 6 : 1)) all.push({ q, x: a.x + tx * s, z: a.z + tz * s, y: y0 + (f + 0.5) * F + 0.25 }); }
  }
  for (const [n, p] of (house ? all.slice(0, 1) : all).entries()) {
    const d = one(n + 20), l = DISH.out + d.r * 0.35; out.dishes.push({ ...d, x: p.x + p.q.nx * l, y: p.y, z: p.z + p.q.nz * l, arm: { x: p.x, y: p.y, z: p.z, nx: p.q.nx, nz: p.q.nz, l } });
  }
  return out;
}

// a bar between two points of a shape: its four long sides
function bar(T, a, c, w, col) {
  const d = [0, 1, 2].map((i) => c[i] - a[i]), l = Math.hypot(...d), n = d.map((v) => v / l), u0 = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], x = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], unit = (p) => { const m = Math.hypot(...p); return p.map((v) => v / m); }, u = unit(x(u0, n)), v = x(n, u), h = w / 2;
  for (const [s, t] of [[u, v], [v, u.map((e) => -e)], [u.map((e) => -e), v.map((e) => -e)], [v.map((e) => -e), u]]) { const P = (e, k) => e.map((m, i) => m + s[i] * h + t[i] * h * k); quad(T, [P(a, -1), P(a, 1), P(c, 1), P(c, -1)], s, col); }
}
/** An aerial, 1 m from the foot of its mast to its boom, looking along +z: the mast is drawn as high as it is, the rest keeps its size (`head`: the part that does) */
export function aerialShape() {
  const T = newTrim(), G = [0.36, 0.37, 0.38], { boom, bars } = AERIAL; bar(T, [0, 0, -boom * 0.35], [0, 0, boom * 0.65], 0.028, G);
  for (let i = 0; i < bars; i++) { const z = -boom * 0.3 + (i / (bars - 1)) * boom * 0.93, w = i === 0 ? 0.36 : i === 1 ? 0.3 : 0.24 - i * 0.012; if (i === 0) for (const y of [-0.13, 0.13]) bar(T, [-w, y, z], [w, y, z], 0.02, G); else bar(T, [-w / 1.2, 0.02, z], [w / 1.2, 0.02, z], i === 1 ? 0.034 : 0.018, G); }
  return T;
}
/** A dish of 1 m across half its width (its radius), its middle at the origin, looking along +z: the bowl from both sides, and the arm with the receiver in front of it */
export function dishShape(n = 12) {
  const T = newTrim(), D = 0.26, W = [1, 1, 1], R = (i, r) => { const a = (i / n) * 2 * Math.PI; return [Math.cos(a) * r, Math.sin(a) * r * 1.08, D * r * r - D * 0.6]; }, N = (i, r, s) => { const a = (i / n) * 2 * Math.PI, k = 2 * D * r, l = Math.hypot(1, k); return [-Math.cos(a) * k / l * s, -Math.sin(a) * k / l * s, s / l]; };
  const put = (P, M, c) => { const o = T.pos.length / 3; P.forEach((p, i) => { T.pos.push(...p); T.nor.push(...M[i]); T.col.push(...c); }); for (let i = 2; i < P.length; i++) T.idx.push(o, o + i - 1, o + i); };
  for (let i = 0; i < n; i++) for (const [r0, r1] of [[0, 0.6], [0.6, 1]]) for (const s of [1, -1]) { const back = (p) => (s > 0 ? p : [p[0], p[1], p[2] - 0.03]), A = r0 ? [[i, r0], [i, r1], [i + 1, r1], [i + 1, r0]] : [[i, 0], [i, r1], [i + 1, r1]], E = s > 0 ? A : A.slice().reverse(); put(E.map(([k, r]) => back(R(k, r))), E.map(([k, r]) => N(k, r, s)), s > 0 ? W : [0.8, 0.8, 0.8]); }
  const tip = [0, -0.52, 0.92]; bar(T, [0, -1.0, 0.02], tip, 0.075, [0.7, 0.7, 0.7]); bar(T, [0, -0.6, 1.02], [0, -0.42, 0.78], 0.17, [0.75, 0.75, 0.72]); return T;
}
