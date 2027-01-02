// What stands on a sidewalk besides lamps and hydrants: café tables outside the shops, a bench, planters, a sandwich
// board, a grocer's stand, planters either side of a front door; and at the curb bike racks, news boxes and mailboxes.
// Planned from the map alone (streets, buildings), so everyone on a street sees and hits the same things. Nothing
// stands in the strip people walk along, in front of a shop's door, on a driveway or by a crossing. Benches and
// planters have edges that grind. Pure (tests/dressing.accuracy.test.js); dressview.js draws it.
import { GATE, gateSize, buildingLook, planWalls, neighbours, streetSide, pick, FLAG, STOOP_H } from './facade.js';
import { BLANK } from './shops.js';
import { BACK } from './backstreets.js';
import { LANE } from './people.js';
import { polyFeature, turned, wedge } from './world.js';
import { PIER } from './craftsman.js';

// w: along the wall or curb, d: out from it, h: metres. edge: its top edges take a board. gap: from the wall
export const KIT = {
  cafe: { w: 1.9, d: 0.7, h: 0.74 },
  bench: { w: 1.8, d: 0.5, h: 0.46, edge: true },
  planter: { w: 1.7, d: 0.55, h: 0.5, edge: true },
  tub: { w: 0.6, d: 0.6, h: 0.62 },
  board: { w: 0.6, d: 0.5, h: 0.95 },           // (stands side on, to be read from along the sidewalk)
  stand: { w: 1.9, d: 0.7, h: 0.85 },
  rack: { w: 2.5, d: 0.4, h: 0.85 },
  news: { w: 1.25, d: 0.38, h: 1.1 },
  mail: { w: 0.55, d: 0.42, h: 1.25 },
  vend: { w: 1.02, d: 0.72, h: 1.83 },           // a drinks machine, lit after dark (dressview.js)
  busstop: { w: 0.16, d: 0.12, h: 2.75 },       // the pole with the sign
  shelter: { w: 3.4, d: 0.8, h: 2.4 },
  platform: { w: 28, d: 2.4, h: 0.24, edge: true },   // a tram's, beside tracks of its own; +z to the track. It brings its own w and d
  // front doors and yards (gardens.js). An item may bring its own w or d. flat: nothing to bump into
  stoop: { w: 2, d: 1.3, h: STOOP_H, yard: true },
  porch: { w: 4, d: 2.6, h: STOOP_H, yard: true },                // (deck and steps; its roof is `top` up the wall)
  gwall: { w: 4, d: 0.24, h: 0.52, edge: true, yard: true },
  // the wall round a yard in Rio, Accra or Mumbai, and its gates of sheet iron or bars
  muro: { w: 4, d: 0.2, h: 2.1, yard: true },
  portao: { w: 1.6, d: 0.16, h: 2.05, yard: true },
  // Bali: the wall round a family's compound, a half of its split gate, and the little house of its ancestors
  bwall: { w: 4, d: 0.3, h: 1.46, yard: true },
  bgate: { w: 0.66, d: 0.6, h: 2.7, yard: true },
  offering: { w: 0.22, d: 0.22, h: 0.055, flat: true, yard: true },
  shrine: { w: 0.95, d: 0.95, h: 2.4, yard: true },
  hedge: { w: 4, d: 0.6, h: 0.95, yard: true },
  picket: { w: 4, d: 0.09, h: 0.9, yard: true },
  fence: { w: 3.6, d: 0.1, h: 1.7, yard: true },                   // (back yards, backyards.js: boards, a shed, a washing line)
  shed: { w: 2.3, d: 1.7, h: 2.15, yard: true },
  wash: { w: 4.2, d: 0.5, h: 1.8, yard: true, flat: true },
  path: { w: 1.1, d: 3, h: 0.02, flat: true, yard: true },
  pots: { w: 1.5, d: 0.42, h: 0.55, flat: true, yard: true },      // Japan: plants in pots along the wall, and the half of an air conditioner that stands outdoors (gardens.js)
  aircon: { w: 0.8, d: 0.32, h: 0.6, yard: true },
  bed: { w: 3, d: 0.72, h: 0.08, flat: true, yard: true },         // (shrubs give way: you can cut a corner through one)
  // behind the buildings of the app's city (courtyards.js); parts: what of it is solid, [x, x, z, z, how high, a ledge? (2: along its front only)]
  picnic: { w: 1.8, d: 1.52, h: 0.74, parts: [[-0.9, 0.9, -0.38, 0.38, 0.74, 1], [-0.9, 0.9, -0.76, -0.5, 0.44], [-0.9, 0.9, 0.5, 0.76, 0.44]] },
  grow: { w: 2.4, d: 1.1, h: 0.42, edge: true },
  dumpster: { w: 1.9, d: 1.1, h: 1.22, edge: true },
  bins: { w: 1.36, d: 0.72, h: 1.06 },             // (two or three on wheels, by the back door of a house: gardens.js)
  pallets: { w: 2.3, d: 1.05, h: 0.72, edge: true, parts: [[-1.15, 0.05, -0.5, 0.5, 0.72, 1], [0.22, 1.15, -0.4, 0.4, 0.62]] },
  swings: { w: 3.7, d: 1.9, h: 2.2, parts: [[-1.85, -1.73, -0.9, 0.9, 2.2], [1.73, 1.85, -0.9, 0.9, 2.2]] },
  slide: { w: 1.3, d: 4, h: 2.3, parts: [[-0.6, 0.6, -2, -0.8, 2.3]], chute: { x: 0.3, z0: -0.8, z1: 1.8, h0: 1.15, h1: 0.24 } },
  hoop: { w: 0.24, d: 0.24, h: 3.6 },
  // beside a park: three rows to sit on (outfits.js)
  stands: { w: 5.4, d: 2.2, h: 1.26, spot: true, parts: [[-2.7, 2.7, 0.36, 1.1, 0.42, 2], [-2.7, 2.7, -0.38, 0.36, 0.84, 2], [-2.7, 2.7, -1.1, -0.38, 1.26, 2]] },
  // round a real park: a bench with a back that looks at it, and where you walk in its name and its plan (parkside.js, parkboard.js)
  parkbench: { w: 1.8, d: 0.62, h: 0.46, spot: true, parts: [[-0.9, 0.9, -0.18, 0.31, 0.46, 2], [-0.9, 0.9, -0.31, -0.18, 0.88]] },
  parkboard: { w: 2.5, d: 0.16, h: 2.12, spot: true },
  // on the sand (beach.js)
  parasol: { w: 2.2, d: 2.2, h: 2.2, flat: true, sand: true },
  towel: { w: 0.92, d: 1.85, h: 0.02, flat: true, sand: true },
  beachchair: { w: 0.6, d: 0.7, h: 0.84, flat: true, sand: true },
  coolbox: { w: 0.52, d: 0.34, h: 0.36, flat: true, sand: true },
  surfboard: { w: 0.52, d: 0.1, h: 1.9, flat: true, sand: true },
  sandcastle: { w: 0.9, d: 0.9, h: 0.4, flat: true, sand: true },
  guardtower: { w: 2.6, d: 2.6, h: 4.3, parts: [[-1.3, 1.3, -1.3, 1.3, 1.5]], sand: true },
  // on the courts and fields of the real map (pitches.js)
  tennisnet: { w: 12.8, d: 0.12, h: 1, yard: true },
  chainlink: { w: 3, d: 0.08, h: 3, yard: true },      // (its wire: render.js layCourts)
  pickleballnet: { w: 6.7, d: 0.1, h: 0.91, yard: true },
  volleynet: { w: 10.6, d: 0.12, h: 2.5, yard: true, parts: [[-5.3, -5.18, -0.06, 0.06, 2.5], [5.18, 5.3, -0.06, 0.06, 2.5]] },      // (you roll through under it)
  goal: { w: 7.56, d: 2, h: 2.5, yard: true, parts: [[-3.78, -3.66, -1, 1, 2.44], [3.66, 3.78, -1, 1, 2.44], [-3.66, 3.66, -1, -0.9, 1.2]] },
  smallgoal: { w: 3.16, d: 1, h: 2.08, yard: true, parts: [[-1.58, -1.5, -0.5, 0.5, 2], [1.5, 1.58, -0.5, 0.5, 2], [-1.5, 1.5, -0.5, -0.42, 1.2]] },
  court: { w: 14, d: 10.6, h: 0.03, flat: true, yard: true },      // (paint on the ground)
  chips: { w: 10.4, d: 7, h: 0.03, flat: true, yard: true },
};
export const PORCH = { steps: 1.5, room: 2.42, post: 0.15, rail: 0.85, drop: 0.3, tread: 0.3 };      // m: how wide the steps are; the least from the deck up to the roof at the wall; how thick the posts; how high the railing; how far the roof falls
export const CHEEK = 0.24;                // the low walls either side of a stoop
export const CLEAR = 0.56;                // metres kept free each side of where people walk
const FRONT = ['cafe', 'cafe', 'cafe', 'bench', 'planter', 'board', 'stand'], CURB = ['rack', 'rack', 'news', 'planter', 'mail'];
// what a shop we know puts out: tables outside a café, crates outside a grocer's
const OF = { food: ['cafe', 'cafe', 'cafe', 'cafe', 'board', 'planter'], grocer: ['stand', 'stand', 'stand', 'planter', 'board'], bike: ['board', 'bench'], shop: ['bench', 'planter', 'board'] };
// in Japan's streets a drinks machine is never far; hardly anybody sits outside
const ASIA = { front: ['vend', 'planter', 'board', 'vend', 'board'], food: ['board', 'board', 'vend', 'planter'], shop: ['vend', 'planter', 'board'], door: 0.3, near: 5 };      // (door: share of the houses with one by the front door; near: m from the curb, no further back)
const CURB_GAP = 0.14, WALL_GAP = 0.14, JUNCTION = 11;
const NARROW = 4;                         // half a street's width: narrower ones keep their curbs free, to skate past the parked cars

export function corners(q) {              // the footprint, on the ground
  const K = KIT[q.t], w = q.w || K.w, d = q.d || K.d, c = Math.cos(q.yaw), s = Math.sin(q.yaw);         // yaw turns +z to face the street
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => { const a = i * w / 2, b = k * d / 2; return { x: q.x + a * c + b * s, z: q.z - a * s + b * c }; });
}

// the nearest street to a point: { r, ri, d (to its middle), s (along it), dx, dz, side (+1: its right), x, z }
const NONE = [];
export function streetNear(roads, reach = 22, cell = 24) {
  const grid = new Map();
  roads.forEach((r, ri) => { let s = 0; for (let i = 1; i < r.pts.length; i++) {
    const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 1e-6) continue; const g = { r, ri, a, b, l, s };
    for (let p = Math.floor((Math.min(a.x, b.x) - reach) / cell); p <= Math.floor((Math.max(a.x, b.x) + reach) / cell); p++) for (let q = Math.floor((Math.min(a.z, b.z) - reach) / cell); q <= Math.floor((Math.max(a.z, b.z) + reach) / cell); q++) { const k = p * 65536 + q; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(g); }
    s += l;
  } });
  return (x, z) => {
    // (asked tens of thousands of times while a place is dressed: nothing is made up until the nearest is known)
    let at = null, gap = reach, t0 = 0, d0 = 0;
    for (const g of grid.get(Math.floor(x / cell) * 65536 + Math.floor(z / cell)) || NONE) {
      const { a, b, l, r } = g, dx = (b.x - a.x) / l, dz = (b.z - a.z) / l, t = Math.max(0, Math.min(l, (x - a.x) * dx + (z - a.z) * dz)), ux = x - a.x - dx * t, uz = z - a.z - dz * t, d = Math.sqrt(ux * ux + uz * uz);
      if (d - r.hw < gap) { gap = d - r.hw; at = g; t0 = t; d0 = d; }
    }
    if (!at) return null; const { r, ri, a, b, l, s } = at, dx = (b.x - a.x) / l, dz = (b.z - a.z) / l;
    return { r, ri, d: d0, s: s + t0, dx, dz, side: (x - a.x) * -dz + (z - a.z) * dx >= 0 ? 1 : -1, x: a.x + dx * t0, z: a.z + dz * t0 };
  };
}

/**
 * buildings, roads as the renderer gets them; js: junctions; cuts: driveways (streets.js); ok(x, z): free ground (streets are kept off here);
 * stops: where buses stop ({ x, z }, bus.js), as near to it as there is room; left: they drive on the left.
 * keep: other things standing about ({ x, z, r }). Returns [{ t, x, z, yaw, k (0..1, its own fixed number) }].
 */
const PLATFORM = { gap: 1.33, slope: 1.5 };      // m from the middle of the track to its edge; of ramp at either end
const TRAM_REACH = 6.4;      // m from the middle of a tram's track to the curb people get on from, at most
export function dressStreets({ buildings = [], roads = [], js = [], cuts = null, ok = () => true, keep = [], region = 'na', climate = 'mixed', reach = 200, max = 240, stops = [], left = false } = {}) {
  const out = [], near = streetNear(roads), taken = new Map(), cell = 4, key = (i, j) => i * 65536 + j;
  const note = (x, z, r) => { const k = key(Math.floor(x / cell), Math.floor(z / cell)); if (!taken.has(k)) taken.set(k, []); taken.get(k).push({ x, z, r }); };
  const clash = (x, z, r) => { const i = Math.floor(x / cell), j = Math.floor(z / cell); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if ((taken.get(key(i + a, j + b)) || []).some((q) => Math.hypot(q.x - x, q.z - z) < q.r + r)) return true; return false; };
  for (const q of keep) note(q.x, q.z, q.r || 0.4);
  const put = (t, x, z, yaw, k) => {
    const q = { t, x, z, yaw, k }, K = KIT[t], r = Math.max(K.w, K.d) / 2, C = corners(q);
    if (out.length >= max + (t === 'busstop' || t === 'shelter' ? 60 : 0) || clash(x, z, r + 0.25)) return false;
    // clear of walls, roads and the walking line at its corners and along its long sides
    const P = [...C, { x, z }, ...[[0, 1], [2, 3]].map(([a, b]) => ({ x: (C[a].x + C[b].x) / 2, z: (C[a].z + C[b].z) / 2 }))];
    for (const p of P) { if (!ok(p.x, p.z)) return false; const e = near(p.x, p.z); if (e) { const c = e.d - e.r.hw; if (c < 0.1 || Math.abs(c - (e.r.back ? BACK.foot : LANE)) < CLEAR) return false; } }
    for (const j of js) if (Math.hypot(j.x - x, j.z - z) < JUNCTION) return false;
    note(x, z, r); out.push(q); return true;
  };
  // beside tracks of their own: a platform as long and wide as there is room for, with the stop and its shelter on it
  const platformAt = (p) => {
    for (const w of [30, 22, 15]) { if (p.room < w / 2 + 2) continue; const L = Array.from({ length: 9 }, (_, i) => p.lat((i / 8 - 0.5) * w)), far = Math.max(...L); if (far - Math.min(...L) > 0.3) continue;
      for (const d of [3, 2.3, 1.6]) {
        const at = (u, v) => ({ x: p.x + p.gx * u + p.ox * (far + PLATFORM.gap + v), z: p.z + p.gz * u + p.oz * (far + PLATFORM.gap + v) }), n = Math.round(w / 1.5); let fine = true;
        for (let i = 0; i <= n && fine; i++) for (const v of [0.45, d / 2, d]) { const q = at((i / n - 0.5) * w, v), e = near(q.x, q.z); if (!ok(q.x, q.z) || (e && e.d - e.r.hw < 0.08) || clash(q.x, q.z, 0.45)) { fine = false; break; } }
        if (!fine) continue; const yaw = Math.atan2(p.ox, p.oz), k = pick(Math.round(p.x * 7 + p.z), 53), on = KIT.platform.h, m = at(0, d / 2); out.push({ t: 'platform', ...m, yaw: yaw + Math.PI, k, w, d }); for (let i = 0; i <= n; i++) { const q = at((i / n - 0.5) * w, d / 2); note(q.x, q.z, d / 2); }
        const pole = { t: 'busstop', ...at(1.9, 0.42), yaw, k, left, tram: true, shelter: null, on }; out.push(pole); if (d > 2.9) { pole.shelter = 2.6; out.push({ t: 'shelter', ...at(1.9 - 2.6, d - 0.5), yaw: yaw + Math.PI, k: 0.5, on }); } return;
      } }
  };
  const asia = climate === 'asia' || climate === 'japan', street = streetSide(roads), against = neighbours(buildings.filter((b) => !b.far));
  const list = buildings.map((b) => { let x = 0, z = 0; for (const p of b.pts) { x += p.x / b.pts.length; z += p.z / b.pts.length; } return { b, d: Math.hypot(x, z) }; }).filter((q) => q.d < reach && !q.b.far && q.b.h > 2.5 && !(q.b.h0 > 0)).sort((p, q) => p.d - q.d);
  for (const { b } of list) {
    if (out.length >= max) break;
    const look = buildingLook(b, climate); if (look.kind === 'garage' || look.style === 'industrial') continue;
    const plan = planWalls(b, look, { blank: against(b), street });
    for (const u of plan.units) for (let i = 0; i < u.bays; i++) {
      const { e } = u, s = (i + 0.5) * u.bay - u.at, n = b.id * 31 + i; if (s < 1.1 || s > e.l - 1.1) continue;
      const x = e.a.x + e.tx * s, z = e.a.z + e.tz * s, yaw = Math.atan2(e.nx, e.nz), own = u.shops && u.shops[i] && u.shops[i].slot !== BLANK && u.shops[i].kind, q = pick(n, 41), L = asia ? ASIA[own] || (own ? OF[own] : ASIA.front) || ASIA.front : OF[own] || FRONT;
      if (u.shops && !own ? q < 0.12 : q < (own === 'food' || own === 'grocer' ? 0.85 : 0.62)) {                                        // out from the wall, in the middle of the shop
        const t = L[Math.floor(pick(n, 42) * L.length)], side = t === 'board', D = KIT[t][side ? 'w' : 'd'] / 2 + WALL_GAP, awning = pick(n, 6) <= 0.42;      // (trim.js: no parasol under one)
        put(t, x + e.nx * D, z + e.nz * D, yaw + (side ? Math.PI / 2 : 0), pick(n, 43) * (t === 'cafe' && awning ? 0.55 : 1));
      }
      if (pick(n, 44) < (own === 'bike' ? 1 : 0.4)) {                               // and at the curb across the sidewalk from it
        const t0 = CURB[Math.floor(pick(n, 45) * CURB.length)], t = own === 'bike' || (t0 === 'mail' && region !== 'na') ? 'rack' : t0, r = near(x + e.nx * 0.5, z + e.nz * 0.5);
        if (!r || r.r.hw < NARROW || !(r.r.walk && (r.side > 0 ? r.r.walk.right : r.r.walk.left))) continue;
        if (cuts && cuts[r.ri] && cuts[r.ri].some(([c0, c1, sd]) => sd === r.side && c0 < r.s + 2 && c1 > r.s - 2)) continue;
        const ox = -r.dz * r.side, oz = r.dx * r.side, D = r.r.hw + CURB_GAP + KIT[t].d / 2;
        put(t, r.x + ox * D, r.z + oz * D, Math.atan2(ox, oz), pick(n, 46));
      }
    }
    // a drinks machine or two beside the front door
    if (asia && b.h > 5 && pick(b.id, 49) < ASIA.door) for (const w of plan.quads) if (w.flags & FLAG.door) {
      const l = Math.hypot(w.c.x - w.a.x, w.c.z - w.a.z) || 1, tx = (w.c.x - w.a.x) / l, tz = (w.c.z - w.a.z) / l, m = (w.door + 0.5 - w.u0) * w.bay, side = pick(b.id, 50) < 0.5 ? -1 : 1, D = KIT.vend.d / 2 + WALL_GAP;
      for (let j = 0; j < (pick(b.id, 51) < 0.5 ? 1 : 2); j++) { const s = m + side * (1.6 + j * 1.55); const x = w.a.x + tx * s + w.nx * D, z = w.a.z + tz * s + w.nz * D, r = s > 0.8 && s < l - 0.8 && near(x, z); if (r && r.d - r.r.hw < ASIA.near) put('vend', x, z, Math.atan2(w.nx, w.nz), pick(b.id * 3 + j, 52)); }
    }
    // planters either side of a big building's front door
    for (const w of plan.quads) if (w.flags & FLAG.door && look.kind !== 'house' && b.h > 9 && pick(b.id, 47) < 0.3) {
      const l = Math.hypot(w.c.x - w.a.x, w.c.z - w.a.z) || 1, tx = (w.c.x - w.a.x) / l, tz = (w.c.z - w.a.z) / l, m = (w.door + 0.5 - w.u0) * w.bay; const half = w.white ? gateSize(w.bay, w.floor).hw + GATE.band + 0.36 : 1.35; if (m < half + 0.45 || m > l - half - 0.45) continue;
      for (const k of [-1, 1]) { const s = m + k * half, D = KIT.tub.d / 2 + WALL_GAP; put('tub', w.a.x + tx * s + w.nx * D, w.a.z + tz * s + w.nz * D, Math.atan2(w.nx, w.nz), pick(b.id, 48)); }
    }
  }
  // the bus stops the map knows: a pole at the curb, up to a bus's length from the dot, and a shelter where the sidewalk has room behind it
  // (and where a tram stops in the street, one by its doors on the side people get on: trainlines.js waitsOf)
  for (const p of stops) {
    if (Math.hypot(p.x, p.z) > reach) continue; const r = near(p.x, p.z);
    if (p.tram) { const c = r ? r.r.hw - ((p.x - r.x) * p.ox + (p.z - r.z) * p.oz) : 0, side = r && (p.oz * r.dx - p.ox * r.dz > 0 ? 'right' : 'left'); if (!r || !(r.r.walk && r.r.walk[side]) || Math.abs(r.dx * p.gx + r.dz * p.gz) < 0.94 || c < 1.4 || c > TRAM_REACH) { platformAt(p); continue; } }
    if (!r || r.d - r.r.hw > 12 || r.r.hw < NARROW) continue;
    const way = p.tram ? (p.oz * r.dx - p.ox * r.dz > 0 ? 1 : -1) : /^(yes|1)$/.test((r.r.tags || {}).oneway || '') || r.d < 1 ? (left ? -1 : 1) : r.side, ox = -r.dz * way, oz = r.dx * way; if (!(r.r.walk && (way > 0 ? r.r.walk.right : r.r.walk.left))) continue;
    const go = left ? -way : way, dx = r.dx * go, dz = r.dz * go, yaw = Math.atan2(ox, oz), D = r.r.hw + CURB_GAP + KIT.busstop.d / 2;       // (dx, dz: the way the buses go on that side)
    if (out.some((q) => q.t === 'busstop' && Math.hypot(q.x - p.x, q.z - p.z) < (!!q.tram === !!p.tram ? 25 : 8) && Math.sin(q.yaw) * ox + Math.cos(q.yaw) * oz > 0)) continue;
    for (const m of p.tram ? [1.9, 1.2, 2.6, 0.5, 3.4] : [0, 3, -3, 6, -6, 9, -9]) { const x = r.x + dx * m, z = r.z + dz * m; if (!put('busstop', x + ox * D, z + oz * D, yaw, pick(Math.round(p.x * 7 + p.z), 53))) continue; const pole = out[out.length - 1]; pole.left = left; pole.shelter = null; if (p.tram) pole.tram = true; const E = r.r.hw + LANE + CLEAR + 0.02 + KIT.shelter.d / 2; for (const b of [2.6, 4.2, -2.6]) if (put('shelter', x + ox * E - dx * b, z + oz * E - dz * b, yaw + Math.PI, 0.5)) { pole.shelter = b; break; } break; }
  }
  return out;
}

// Where people on foot stand: as `height` says, but on the sidewalk under a shelter's roof, not on top of it
export function footing(items, height, bare) {
  const S = (items || []).filter((q) => q.t === 'shelter').map((q) => ({ x: q.x, z: q.z, up: q.up || 0, c: Math.cos(q.yaw), s: Math.sin(q.yaw) })), W = KIT.shelter.w / 2 + 0.1, D = KIT.shelter.d / 2 + 0.2;
  return (x, z) => { for (const q of S) { const ex = x - q.x, ez = z - q.z; if (Math.abs(ex) < 2.5 && Math.abs(ez) < 2.5 && Math.abs(ex * q.c - ez * q.s) < W && Math.abs(ex * q.s + ez * q.c) < D) return bare(x, z) + q.up; } return height(x, z); };
}

// What the board and the rider meet: { features, rails }. lift(x, z): how much paving there is on the bare ground
export function dressSolids(items, { base = null, lift = () => 0 } = {}) {
  const features = [], rails = [], g = base || (() => 0);
  for (const q of items) {
    const K = KIT[q.t], C = corners(q); if (K.flat) continue; q.up = Math.max(...C.map((p) => lift(p.x, p.z)), lift(q.x, q.z)) + (q.on || 0);
    if (q.t === 'stoop') { for (const p of stoopParts(q)) { features.push(Object.assign(polyFeature(p.pts, q.up + p.h, 'yard'), { thing: 'stoop' })); if (p.edge) rails.push({ kind: 'ledge', street: true, hidden: true, pts: [p.pts[0], p.pts[3]].map((v) => [v.x, g(v.x, v.z) + q.up + p.h, v.z]) }); } continue; }
    if (q.t === 'porch') {
      for (const p of porchParts(q)) {
        const level = q.y !== undefined, f = polyFeature(p.pts, q.up + p.h + (level ? q.drop : 0), 'yard'); features.push(Object.assign(f, { thing: 'porch' }, level && { y: q.y + q.up + p.h, land: g })); const y = (v) => [v.x, (level ? q.y : g(v.x, v.z)) + q.up + p.h, v.z];
        if (p.edge) rails.push({ kind: 'ledge', street: true, hidden: true, pts: [p.pts[3], p.pts[2]].map(y) });
      } continue;
    }
    if (K.parts) {
      const c = Math.cos(q.yaw), s = Math.sin(q.yaw), P = (a, b) => ({ x: q.x + a * c + b * s, z: q.z - a * s + b * c });
      for (const [x0, x1, z0, z1, top, edge] of K.parts) {
        const F = [P(x0, z0), P(x1, z0), P(x1, z1), P(x0, z1)]; features.push(Object.assign(polyFeature(F, q.up + top, 'furniture'), { thing: q.t }));
        if (edge) for (const [a, b] of [[F[2], F[3]], [F[0], F[1]]].slice(0, edge === 2 ? 1 : 2)) rails.push({ kind: 'ledge', street: true, hidden: true, pts: [a, b].map((p) => [p.x, g(p.x, p.z) + q.up + top, p.z]) });
      }
      // (a slide is a ramp: street, for it has a mesh of its own)
      if (K.chute) { const { x, z0, z1, h0, h1 } = K.chute; features.push({ ...turned(wedge(-x, x, z0, z1, 'z', h0, h1), q.x, q.z, -q.yaw), street: true, lift: q.up }); }
      continue;
    }
    const h = q.up + (q.tall || K.h); features.push(Object.assign(polyFeature(C, h, K.yard ? 'yard' : 'furniture'), { thing: q.t }));
    if (q.t === 'platform') for (const s of [-1, 1]) { const e = (q.w / 2) * s, o = e + PLATFORM.slope * s; features.push({ ...turned(wedge(Math.min(e, o), Math.max(e, o), -q.d / 2, q.d / 2, 'x', s < 0 ? 0 : K.h, s < 0 ? K.h : 0), q.x, q.z, -q.yaw), street: true, lift: q.up }); }
    if (K.edge) for (const [a, b] of [[C[2], C[3]], [C[0], C[1]]]) rails.push({ kind: 'ledge', street: true, hidden: true, pts: [a, b].map((p) => [p.x, g(p.x, p.z) + h, p.z]) });
  }
  return { features, rails };
}

// A stoop in its solid parts: the landing, two steps down from it, and a low wall either side (z: out from the door)
export function stoopParts(q) {
  const { d, h } = KIT.stoop, w = q.w || KIT.stoop.w, c = Math.cos(q.yaw), s = Math.sin(q.yaw), P = (a, b) => ({ x: q.x + a * c + b * s, z: q.z - a * s + b * c }), W = w / 2, z0 = -d / 2, z1 = d / 2, tread = 0.3;
  const part = (x0, x1, a, b, top, edge = false) => ({ pts: [P(x0, a), P(x1, a), P(x1, b), P(x0, b)], h: top, edge, box: [x0, x1, a, b] });
  return [part(CHEEK - W, W - CHEEK, z0, z1 - 2 * tread, h), part(CHEEK - W, W - CHEEK, z1 - 2 * tread, z1 - tread, (h * 2) / 3), part(CHEEK - W, W - CHEEK, z1 - tread, z1, h / 3), part(-W, CHEEK - W, z0, z1, h + 0.1, true), part(W, W - CHEEK, z0, z1, h + 0.1, true)];
}

// A porch in its solid parts: the deck (a ledge along its front, either side of the steps), two steps down from it, the posts, and railings between them (z: out from the wall)
export function porchParts(q) {
  const { d, h } = KIT.porch, { steps, rail, tread } = PORCH, post = q.craft ? PIER.w : PORCH.post, w = q.w || KIT.porch.w, c = Math.cos(q.yaw), s = Math.sin(q.yaw), P = (a, b) => ({ x: q.x + a * c + b * s, z: q.z - a * s + b * c }), W = w / 2, z0 = -d / 2, z1 = d / 2, front = z1 - 2 * tread, D = q.door || 0, s0 = D - steps / 2, s1 = D + steps / 2;
  const part = (what, x0, x1, a, b, top, edge = false) => ({ what, pts: [P(x0, a), P(x1, a), P(x1, b), P(x0, b)], h: top, edge, box: [x0, x1, a, b] });
  const out = [part('deck', -W, W, z0, front, h), part('step', s0, s1, front, front + tread, (h * 2) / 3), part('step', s0, s1, front + tread, z1, h / 3)], y = (q.top || h + PORCH.room) - PORCH.drop, pz = front - 0.06 - post;
  for (let i = 2; i < (q.steps || 2); i++) out.push(part('step', s0, s1, z1 + (i - 2) * tread, z1 + (i - 1) * tread, h - ((i + 1) * h) / 3));      // (more of them down a slope)
  // the posts: at the corners, and either side of the steps where those aren't at a corner anyway
  const X = [-W + 0.05, W - 0.05 - post]; if (s0 - post > -W + 0.7) X.push(s0 - post); if (s1 + post < W - 0.7) X.push(s1); X.sort((a, b) => a - b);
  for (const x of X) out.push(part('post', x, x + post, pz, pz + post, y));
  for (let i = 1; i < X.length; i++) { const a = X[i - 1] + post, b = X[i]; if (b - a > 0.3 && (b <= s0 + 0.02 || a >= s1 - 0.02)) out.push(part('rail', a, b, pz + post / 2 - 0.03, pz + post / 2 + 0.03, h + rail)); }
  for (const x of [X[0], X[X.length - 1]]) out.push(part('rail', x + post / 2 - 0.03, x + post / 2 + 0.03, z0, pz, h + rail));
  return out;
}

// Where no tree read from a photo may stand, as (x, z) => boolean: in anything put out on the street, on a garden path, before a gate, a porch
// or the steps up to a door (IN_FRONT m), nor before a door in the wall itself. (The photo shows a crown; whose doorstep its trunk is on nobody can see.)
export const IN_FRONT = 2.5;
export function treeStops({ dressing = [], buildings = [], roads = [], climate = 'mixed' } = {}) {
  const C = 8, items = new Map(), homes = new Map(), put = (m, x0, x1, z0, z1, v) => { for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) { const k = i * 65536 + j, l = m.get(k); if (l) l.push(v); else m.set(k, [v]); } };
  for (const q of dressing || []) {
    const K = KIT[q.t] || {}, w = (q.w || K.w || 1) / 2 + 0.2, d = (q.d || K.d || 0.5) / 2, r = Math.hypot(w, d + IN_FRONT);
    put(items, q.x - r, q.x + r, q.z - r, q.z + r, { x: q.x, z: q.z, s: Math.sin(q.yaw || 0), c: Math.cos(q.yaw || 0), w, back: -d - 0.2, front: d + (/^(portao|bgate|porch|stoop)$/.test(q.t) ? IN_FRONT : 0.2) });
  }
  for (const b of buildings || []) if (!b.far) { const X = b.pts.map((p) => p.x), Z = b.pts.map((p) => p.z); put(homes, Math.min(...X) - 2, Math.max(...X) + 2, Math.min(...Z) - 2, Math.max(...Z) + 2, b); }
  const doors = new Map(); let blank = null, street = null;
  const doorsOf = (b) => {      // (only the houses with a tree beside them are asked)
    let l = doors.get(b); if (l) return l; blank = blank || neighbours(buildings.filter((q) => !q.far)); street = street || streetSide(roads || []); l = [];
    for (const q of planWalls(b, buildingLook(b, climate), { blank: blank(b), street }).quads) if (q.flags & (FLAG.door | FLAG.back) && q.flags & FLAG.ground) {
      const L = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z) || 1, tx = (q.c.x - q.a.x) / L, tz = (q.c.z - q.a.z) / L, at = (q.door + 0.5 - q.u0) * q.bay; l.push({ x: q.a.x + tx * at, z: q.a.z + tz * at, nx: q.nx, nz: q.nz });
    }
    doors.set(b, l); return l;
  };
  return (x, z) => {
    const k = Math.floor(x / C) * 65536 + Math.floor(z / C);
    for (const q of items.get(k) || []) { const dx = x - q.x, dz = z - q.z, out = dx * q.s + dz * q.c; if (out > q.back && out < q.front && Math.abs(dx * q.c - dz * q.s) < q.w) return true; }
    for (const b of homes.get(k) || []) for (const d of doorsOf(b)) { const dx = x - d.x, dz = z - d.z, out = dx * d.nx + dz * d.nz; if (out > -0.2 && out < 1.8 && Math.abs(dx * d.nz - dz * d.nx) < 0.75) return true; }
    return false;
  };
}
