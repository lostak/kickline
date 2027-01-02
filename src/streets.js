// The streets around a park: sidewalks (curb height) along real roads, ledges on real low walls,
// benches, handrails beside real stairs. Placement comes from OpenStreetMap; where a road does not
// say whether it has sidewalks (most don't), it gets them on both sides, as most city streets do.
import { BACK, backWidth, maybeBack } from './backstreets.js';
import { stripsAt } from './bikelanes.js';
import { polyFeature, turned } from './world.js';
import { ringOf } from './geodata.js';
import { hashStr } from './geo.js';
import { junctions, crossingSpans } from './streetscape.js';
import { medianNoses, noseQuads, goreQuads, slitQuads } from './medians.js';

export const ROAD_WIDTH = { motorway: 0, trunk: 14, primary: 12, secondary: 10, tertiary: 9, residential: 7, unclassified: 6.5, living_street: 5.5 };
export const CURB_H = 0.14;
export const SIDEWALK_W = 2.2;     // curb face to the back of the sidewalk, metres
export const SLOPE = 1.3;          // m: a sidewalk that ends at a corner without a crossing goes down over this length, not in a step (less where there is no room)
export const RAMP_LIP = 0.02;      // a curb ramp's lip above the street
export const FLARE = 0.9;          // its sides come down over this much, where the sidewalk goes on beside it
const STEP = 1;                     // m: where the next piece is so much wider or narrower to a side, the sidewalk of one doesn't meet the other's
const TEE = 0.94;                  // and past a side street: 20 degrees
const TAPER = [2.2, 4];             // m: a sidewalk goes on over a step as wide as this, the wider one running in behind the narrower over so many m
const JOIN = 0.7;                  // the cosine of the sharpest bend at which one piece of a street goes on as the next
const LONE = 6;                    // m: less sidewalk than this between two stretches of bare curb is left out
// The corners of a bend as seen from side `side` (+1: where a turn from x to z goes), row: [[corner, way, hw?], …], one entry for each way at it. A corner whose inside is
// there gets one entry, on the line halfway between its two ways (k: how much farther out it is there); the others keep theirs.
export function mitred(row, side) {
  const same = ([p, , h], [q, , g]) => h === g && (p === q || Math.hypot(p.x - q.x, p.z - q.z) < 0.01), out = [];      // (a corner: its number in the street, or the point itself)
  for (let i = 0; i < row.length;) {
    let e = i; while (e + 1 < row.length && same(row[e + 1], row[i])) e++; const a = row[i][1], b = row[e][1], cos = a.dx * b.dx + a.dz * b.dz, l = Math.hypot(a.dx + b.dx, a.dz + b.dz);
    if (e > i && (a.dx * b.dz - a.dz * b.dx) * side > 1e-6 && l > 0.3) out.push([row[i][0], { dx: (a.dx + b.dx) / l, dz: (a.dz + b.dz) / l, k: 1 / Math.sqrt((1 + cos) / 2) }, ...row[i].slice(2)]); else for (let k = i; k <= e; k++) out.push(row[k]); i = e + 1;
  }
  return out;
}
const BEND_MOST = 25;              // m: the longest stretch of short bits a sidewalk is carried across (a smooth bend is drawn in many: at 9 m it broke off in the middle of one)
const LIMITS = { curb: 2500, ledge: 600, bench: 300, rail: 400 };

export function roadHalfWidth(t) {
  const base = ROAD_WIDTH[t.highway];
  if (!base) return 0;
  const w = parseFloat(t.width);
  if (w > 2 && w < 40) return w / 2;
  const lanes = parseInt(t.lanes, 10);
  if (lanes > 0 && lanes < 10) return Math.max(base, lanes * 3.2) / 2;
  return base / 2;
}

// How wide a real street is from curb to curb: its lanes, and the cars parked beside them, which the map's lanes leave out. Measured (Dec 27 2026) on 590 streets of 19 cities
// that have their sidewalks mapped: a two-way residential street in North America is 10 m, not the 7 its lanes make. Elsewhere only parking the map tells of counts.
// region: 'na', 'world', or null for a made town, which is as wide as its plan says
export const REAL = { lane: 3.2, quiet: 2.8, one: 4.2, car: 2.2, turn: 4, bike: 1.5 };      // m: a lane, one of a quiet street, a lone one, a row of parked cars, a bike lane painted beside them (the map's lanes don't count it); from so many lanes on, only one row untold
export function realHalfWidth(t, region) {
  const hw = roadHalfWidth(t); if (!hw || !region || parseFloat(t.width) > 2 || !/^(residential|unclassified|tertiary|secondary|primary)$/.test(t.highway)) return hw;
  const n = Math.min(9, parseInt(t.lanes, 10)) || (/^(yes|1|-1)$/.test(t.oneway || '') ? 1 : 2), untold = region !== 'na' || n > REAL.turn ? 0 : n === REAL.turn ? 0.5 : 1;
  const row = (side) => { const v = [`parking:${side}`, 'parking:both', `parking:lane:${side}`, 'parking:lane:both'].map((k) => t[k]).find(Boolean); return !v ? untold : /^(lane|parallel|diagonal|perpendicular|marked|on_street)$/.test(v) ? 1 : v === 'half_on_kerb' ? 0.5 : 0; };
  return Math.max(hw, (n * (n === 1 ? REAL.one : /^(residential|unclassified)$/.test(t.highway) ? REAL.quiet : REAL.lane) + (row('left') + row('right')) * REAL.car + stripsAt(t) * REAL.bike) / 2);
}

/** Are these stairs out in the open, on the land itself? Not down to a station, up to a footbridge, or inside a building: their handrails would stand in the street above or below */
export const openStairs = (t) => (t.tunnel || 'no') === 'no' && (t.bridge || 'no') === 'no' && (t.indoor || 'no') === 'no' && t.location !== 'underground' && !(parseFloat(t.layer) || 0) && (!t.level || /^\s*0\s*$/.test(t.level));

/** The longest stretch of a line that is clear of what blocked(p) says, looked at every quarter meter; [] where less than a meter is left */
export function clearRun(pts, blocked) {
  let best = [], most = 1, run = [], len = 0; const end = () => { if (len >= most) { best = run; most = len; } run = []; len = 0; };
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(l / 0.25));
    for (let k = i > 1 ? 1 : 0; k <= n; k++) {
      const p = { x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n }; if (blocked(p)) { end(); continue; }
      if (run.length) len += l / n; if (run.length > 1 && !run[run.length - 1].bend) run.pop(); run.push(k === n || !run.length ? { ...p, bend: true } : p);
    }
  }
  end(); return best.map(({ x, z }) => ({ x, z }));
}

/** m: how wide a flight of stairs is */
export const stairWidth = (t) => Math.min(8, parseFloat(t.width) || 2.4);

// Which sides of a road have a sidewalk. OSM: sidewalk=both|left|right|no|separate (left/right
// relative to the way's direction). Untagged roads get both, footways mapped apart (separate) too.
export function sidewalkSides(t) {
  const v = t.sidewalk || (t['sidewalk:both'] ? (t['sidewalk:both'] === 'no' ? 'no' : 'both') : null);
  if (v === 'no' || v === 'none') return { left: false, right: false };
  if (v === 'left') return { left: true, right: t['sidewalk:right'] === 'yes' };
  if (v === 'right') return { left: t['sidewalk:left'] === 'yes', right: true };
  const l = t['sidewalk:left'], rt = t['sidewalk:right'];
  return { left: l !== 'no', right: rt !== 'no' };
}

/**
 * How wide a street can be where its houses stand: the map rarely gives a width, and a lane of an old town drawn 7 m wide ran into the houses
 * on both sides. Half of what is free between them, less a curb, where the houses come nearest (all but the nearest SLACK of the way: one corner
 * that sticks out narrows no street); never under LEAST m, a main street never under MAIN of its width. indoors(x, z): in a house. A house right over the street (an arch) doesn't count.
 */
export const LANE_FIT = { STEP: 4, SLACK: 0.08, LEAST: 1.6, MAIN: 0.7, CURB: 0.35 };
export function fitWidth(pts, hw, indoors, main = false) {
  const free = freeWidth(pts, hw + LANE_FIT.CURB, indoors); return free === null ? hw : Math.min(hw, Math.max(main ? hw * LANE_FIT.MAIN : LANE_FIT.LEAST, free - LANE_FIT.CURB));
}
// how far to either side of the way it is free of what taken(x, z) says, `most` at the most: where it is tightest, all but SLACK of it (null: nowhere to look)
export function freeWidth(pts, most, taken) {
  const free = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], x = b.x - a.x, z = b.z - a.z, l = Math.sqrt(x * x + z * z); if (l < 0.5) continue;
    const n = Math.max(1, Math.round(l / LANE_FIT.STEP)), nx = -z / l, nz = x / l;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, px = a.x + x * t, pz = a.z + z * t; if (taken(px, pz)) continue; let room = most;
      for (const s of [-1, 1]) {
        let lo = 0, hi = 0; for (const o of [0.35, 0.7, 1]) { if (taken(px + nx * s * most * o, pz + nz * s * most * o)) { hi = most * o; break; } lo = most * o; }
        if (hi) { for (let q = 0; q < 4; q++) { const m = (lo + hi) / 2; if (taken(px + nx * s * m, pz + nz * s * m)) hi = m; else lo = m; } room = Math.min(room, lo); }
      }
      free.push(room);
    }
  }
  if (!free.length) return null; free.sort((p, q) => p - q); return free[Math.floor(free.length * LANE_FIT.SLACK)];
}
// Streets as wide as they really are (want: half widths, realHalfWidth), where there is room for that and for the sidewalks: not into a house or a park, nor over the median to the
// other half of the street, or another street that runs beside it. Never narrower than they were
export function widen(roads, want, taken) {
  const S = roads.flatMap((r, ri) => r.pts.slice(1).map((b, i) => { const a = r.pts[i], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { ri, a, l, tx: (b.x - a.x) / l, tz: (b.z - a.z) / l }; })), was = roads.map((r) => r.hw);
  roads.forEach((r, ri) => {
    const w = want[ri]; if (!(w > was[ri] + 0.05)) return; let room = Infinity;
    for (const q of S) if (q.ri === ri) for (let s = Math.min(3, q.l / 2); s < q.l; s += 8) {
      const x = q.a.x + q.tx * s, z = q.a.z + q.tz * s;
      for (const o of S) { if (o.ri === ri || Math.abs(o.tx * q.tx + o.tz * q.tz) < 0.94) continue; const u = (x - o.a.x) * o.tx + (z - o.a.z) * o.tz, d = Math.abs((z - o.a.z) * o.tx - (x - o.a.x) * o.tz); if (u > 1 && u < o.l - 1 && d > 2 && d < w + was[o.ri] + SIDEWALK_W * 2) room = Math.min(room, (d - Math.max(0, want[o.ri] - was[o.ri]) - was[o.ri] - 1.5)); }
    }
    const free = freeWidth(r.pts, w + SIDEWALK_W + 0.2, taken); if (free !== null) room = Math.min(room, free - SIDEWALK_W - 0.2);
    r.hw = Math.max(was[ri], Math.min(w, room));
  });
}

/**
 * The map cuts a street in pieces wherever anything about it changes, and gives each its lanes: five before the lights, four behind. The curbs of a real street
 * don't jump there: the paint changes, or parked cars make room for a lane to turn. So the pieces of one street that join end to end, with nothing else coming in there,
 * have the width of the widest of them (none more than MOST wider than its own lanes say, and only going on more or less straight). -> half widths, by road
 */
// Where two ways join end to end with nothing else coming in: [{ a: [road, 0 its start / 1 its end], b, turn: the cosine of the bend, 1 straight on }]
// tees: and where a side street meets one that goes straight on: the two pieces of that one, for the curb opposite the side street (its own roadway lies over the near side)
export function jointsOf(roads, tees = false) {
  const at = new Map(), key = (p) => `${Math.round(p.x * 5)},${Math.round(p.z * 5)}`, out = [];
  roads.forEach((r, ri) => { for (let i = 0; i < r.pts.length; i++) { const k = key(r.pts[i]); if (!at.has(k)) at.set(k, []); at.get(k).push([ri, i]); } });
  // the way along road ri away from its end i
  const from = ([ri, i]) => { const P = roads[ri].pts, p = P[i], q = P[i ? i - 1 : 1], l = Math.hypot(q.x - p.x, q.z - p.z) || 1; return [(q.x - p.x) / l, (q.z - p.z) / l]; };
  for (const v of at.values()) {
    if (v.length < 2 || v.length > (tees ? 3 : 2) || new Set(v.map((q) => q[0])).size < v.length || v.some(([ri, i]) => i && i !== roads[ri].pts.length - 1)) continue;
    const way = v.map(from), ends = v.map(([ri, i]) => [ri, i ? 1 : 0]), turn = (i, j) => -(way[i][0] * way[j][0] + way[i][1] * way[j][1]);
    if (v.length === 2) { out.push({ a: ends[0], b: ends[1], turn: turn(0, 1) }); continue; }
    const [i, j] = [[0, 1], [0, 2], [1, 2]].sort((p, q) => turn(...q) - turn(...p))[0]; if (turn(i, j) >= TEE) out.push({ a: ends[i], b: ends[j], turn: turn(i, j), tee: ends[3 - i - j] });
  }
  return out;
}
export const EVEN = { MOST: 2.1, BEND: 0.8 };       // m to a side; the cosine of the sharpest bend that is still the same street going on
export function evenWidths(roads) {
  const up = roads.map((_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (const { a, b, turn } of jointsOf(roads)) { const p = roads[a[0]].tags || {}, q = roads[b[0]].tags || {}; if ((p.name || '') === (q.name || '') && (p.oneway === 'yes') === (q.oneway === 'yes') && turn >= EVEN.BEND) up[top(a[0])] = top(b[0]); }
  const most = new Map(); roads.forEach((r, i) => { const k = top(i); most.set(k, Math.max(most.get(k) || 0, r.hw)); });
  return roads.map((r, i) => Math.min(most.get(top(i)), r.hw + EVEN.MOST));
}

// Where two pieces of one street came out a little unequal (a house beside one of them left less room), both get the narrower one's width: a curb that jumps by a hand
// or two, and a sidewalk that ends in a step there, is worse than a street that is that much narrower
export const LEVEL = { most: 0.85, rounds: 3 };
export function levelOff(roads) {
  const J = [...jointsOf(roads), ...jointsOf(roads, true)].filter(({ a, b, turn }) => turn >= EVEN.BEND && ((roads[a[0]].tags || {}).name || '') === ((roads[b[0]].tags || {}).name || ''));
  for (let k = 0; k < LEVEL.rounds; k++) for (const { a, b } of J) { const p = roads[a[0]], q = roads[b[0]]; if (Math.abs(p.hw - q.hw) <= LEVEL.most) p.hw = q.hw = Math.min(p.hw, q.hw); }
}

// A thin quad strip either side of a segment, offset sideways by `off`.
/** How far inside a stretch of curb a place s m along the street is (below 0: that far from the nearest one). spans: road.gutter.left or .right */
export function inCurb(spans, s) { let best = -99; if (spans) for (let i = 0; i < spans.length; i++) { const q = spans[i], d = Math.min(s - q[0], q[1] - s); if (d > best) best = d; } return best; }
function strip(a, b, off, w) {
  const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
  const nx = -dz / l, nz = dx / l;
  const o0 = off - w / 2, o1 = off + w / 2;
  return [
    { x: a.x + nx * o0, z: a.z + nz * o0 }, { x: b.x + nx * o0, z: b.z + nz * o0 },
    { x: b.x + nx * o1, z: b.z + nz * o1 }, { x: a.x + nx * o1, z: a.z + nz * o1 },
  ];
}

function segDist(p, a, b) {
  const abx = b.x - a.x, abz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.z - a.z) * abz) / (abx * abx + abz * abz || 1)));
  return Math.hypot(p.x - a.x - abx * t, p.z - a.z - abz * t);
}

/**
 * around: Overpass elements (with geometry); frame: local frame; base(x,z): ground height;
 * inPark(x,z): true inside the park footprint; radius: half-size of the playable area.
 * Returns { features, rails, solids } where solids are { pts, h, kind } for rendering.
 */
export function buildStreets({ around, frame, base = () => 0, inPark = () => false, radius = 400, indoors = () => false, ways = [], region = null, back = null, service = null }) {
  const features = [], rails = [], solids = [], stairs = [];
  const count = { nose: 0, bend: 0, curb: 0, sidewalk: 0, ramp: 0, slope: 0, driveway: 0, ledge: 0, bench: 0, rail: 0 };
  const inside = (p) => Math.hypot(p.x, p.z) < radius - 4 && !indoors(p.x, p.z);
  const local = (el) => ringOf(el).map((p) => frame.toLocal(p.lat, p.lon));
  const yAt = (p, h) => base(p.x, p.z) + h;
  const solid = (pts, h, kind, rail, curb) => {
    features.push(polyFeature(pts, h, kind));
    solids.push(curb ? { pts, h, kind, curb } : { pts, h, kind });
    if (rail) rails.push(rail);
  };

  // Roads: index their centrelines so curbs can stop where another road crosses.
  const roads = [];
  for (const el of around) {
    const t = el.tags || {};
    if (el.type !== 'way' || !t.highway) continue;
    const hw = roadHalfWidth(t);
    if (!hw || t.tunnel === 'yes' || t.bridge === 'yes' || t.area === 'yes' || t.layer && t.layer !== '0') continue;
    const pts = local(el);
    if (pts.length > 1) roads.push({ pts, hw, id: el.id, tags: t, walk: sidewalkSides(t) });
  }
  const real = evenWidths(roads.map((r) => ({ ...r, hw: realHalfWidth(r.tags, region) }))), even = evenWidths(roads);
  roads.forEach((r, i) => { r.hw = fitWidth(r.pts, even[i], indoors, /^(trunk|primary|secondary|tertiary)$/.test(r.tags.highway)); });
  if (region) { widen(roads, real, (x, z) => indoors(x, z) || inPark(x, z)); levelOff(roads); }
  // back streets without sidewalks (backstreets.js)
  if (back) for (const r of roads) { if (!maybeBack(r.tags)) continue; const hw = backWidth(r.tags, r.hw, freeWidth(r.pts, BACK.look, (x, z) => indoors(x, z) || inPark(x, z)), back); if (hw) { r.hw = hw; r.back = back; r.walk = { left: false, right: false }; } }
  const CELL = 24, grid = new Map();
  roads.forEach((r, ri) => {
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i], b = r.pts[i + 1], pad = r.hw + 2;
      for (let gx = Math.floor((Math.min(a.x, b.x) - pad) / CELL); gx <= Math.floor((Math.max(a.x, b.x) + pad) / CELL); gx++)
        for (let gz = Math.floor((Math.min(a.z, b.z) - pad) / CELL); gz <= Math.floor((Math.max(a.z, b.z) + pad) / CELL); gz++) {
          const k = gx * 65536 + gz;
          if (!grid.has(k)) grid.set(k, []);
          grid.get(k).push([ri, i]);
        }
    }
  });
  // Pieces of one street, end to end: neither is a street the other one crosses, so curbs and sidewalks run on from one to the next. joined: by road, [what goes on at its start, at its end]: { rj, e (its start 0 or end 1), flip }
  const joined = roads.map(() => [null, null]);
  for (const { a, b, turn, tee } of jointsOf(roads, true)) if (turn >= JOIN) { const flip = a[1] === b[1]; joined[a[0]][a[1]] = { rj: b[0], e: b[1], flip, tee }; joined[b[0]][b[1]] = { rj: a[0], e: a[1], flip, tee }; }
  const onOtherRoad = (p, ri) => {
    const J = joined[ri];
    for (const [rj, i] of grid.get(Math.floor(p.x / CELL) * 65536 + Math.floor(p.z / CELL)) || []) {
      if (rj === ri) continue;
      const r = roads[rj];
      if ((J[0] && J[0].rj === rj) || (J[1] && J[1].rj === rj)) {      // (only on its roadway, and not what lies back past its end)
        const a = r.pts[i], b = r.pts[i + 1], x = b.x - a.x, z = b.z - a.z, t = ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1), by = 1.5 / (Math.hypot(x, z) || 1); if ((t <= by && i === 0) || (t >= 1 - by && i === r.pts.length - 2)) continue;
        if (segDist(p, a, b) < r.hw - 0.05) return true; continue;
      }
      // (a side street ends in the middle of this one: what lies past its end is the far side)
      const T = J[0] && J[0].tee && J[0].tee[0] === rj ? J[0].tee : J[1] && J[1].tee && J[1].tee[0] === rj ? J[1].tee : null;
      if (T && i === (T[1] ? r.pts.length - 2 : 0)) { const a = r.pts[T[1] ? i + 1 : i], b = r.pts[T[1] ? i : i + 1]; if ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z) <= 0) continue; }
      if (segDist(p, r.pts[i], r.pts[i + 1]) < r.hw + 1.2) return true;
    }
    return false;
  };

  // Where crossings meet the sidewalks: curb ramps there (roll from the street onto the sidewalk)
  const spans = crossingSpans(roads, junctions(roads));
  // Driveways: houses beside a street get a sloped curb cut (an apron) in front of them
  const lanes = service ? service(roads, local) : [];      // (carparks.js)
  const cuts = driveways(around, roads, local, spans, (p) => Math.hypot(p.x, p.z) < radius - 4, ways, lanes);

  // Sort nearest-first so the limit keeps the streets closest to the park.
  const near = (r) => Math.min(...r.pts.map((p) => Math.hypot(p.x, p.z)));
  const bare = [];      // where a bare curb just stops (medians.js)
  const order = roads.map((r, i) => i).sort((a, b) => near(roads[a]) - near(roads[b]));
  // What lies along each side of a street, in pieces of 3 m: { marks, sts } by straight and side. 0 nothing, 1 a bare curb, 2 a sidewalk, 3 a curb ramp, 4 a driveway's apron
  const known = new Map(), pieces = (r, ri) => {
    if (known.has(ri)) return known.get(ri); const all = new Map(); known.set(ri, all); let sAt = 0;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i], b = r.pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), n = Math.ceil(L / 3), nx = -dz / L, nz = dx / L, at0 = sAt; sAt += L;
      if (L < 3) continue;
      for (const side of [-1, 1]) {
        const wantWalk = side < 0 ? r.walk.left : r.walk.right;
        // a piece is clear at an offset when its start, middle and end all are
        const clear = (s0, s1, off) => [s0 + 0.05, (s0 + s1) / 2, s1 - 0.05].every((sv) => {
          const p = { x: a.x + dx * sv / L + nx * side * off, z: a.z + dz * sv / L + nz * side * off };
          return inside(p) && !inPark(p.x, p.z) && !onOtherRoad(p, ri);
        });
        // (a parking lot's drive has its own two cuts, so its apron is as wide as it is and lies where it does)
        let marks = Array.from({ length: n + 1 }, (_, k) => (k / n) * L);
        for (const [c0, c1, sd, exact] of cuts[ri]) if (exact && sd === side && c0 - at0 > 1 && c1 - at0 < L - 1) marks = [...marks.filter((m) => m < 0.01 || m > L - 0.01 || m < c0 - at0 - 0.8 || m > c1 - at0 + 0.8), c0 - at0, c1 - at0].sort((p, q) => p - q);
        const sts = [];
        for (let k = 0; k < marks.length - 1; k++) {
          const s0 = marks[k], s1 = marks[k + 1];
          let st = !r.back && clear(s0, s1, r.hw + 0.15) ? 1 : 0;
          if (st && wantWalk && clear(s0, s1, r.hw + SIDEWALK_W / 2) && clear(s0, s1, r.hw + SIDEWALK_W - 0.05)) st = 2;
          // a sidewalk piece that a crossing lands on becomes a curb ramp
          if (st === 2 && spans[ri].some(([c0, c1]) => Math.min(c1, at0 + s1) - Math.max(c0, at0 + s0) >= 1.2)) st = 3;
          // a driveway: an apron like a ramp (no warning pad) where there is a sidewalk, the curb cut where there isn't
          else if (st && cuts[ri].some(([c0, c1, sd]) => sd === side && Math.min(c1, at0 + s1) - Math.max(c0, at0 + s0) >= 1.2)) st = st === 2 ? 4 : 0;
          sts.push(st);
        }
        // (a few slabs alone between bare curbs are no sidewalk)
        for (let k = 1, from = 1; k < sts.length; k++) if (sts[k] !== sts[k - 1]) { if (sts[k] === 1 && sts[k - 1] === 2 && sts[from - 1] === 1 && marks[k] - marks[from] < LONE) sts.fill(1, from, k); from = k; }
        all.set(`${i}:${side}`, { marks, sts });
      }
    }
    return all;
  };
  // what the next piece of the street has on this side where the two join, at the end e of road ri: the kind of its first piece there, 0 if nothing
  const onAt = (ri, side, e) => {
    const J = joined[ri][e], step = J ? Math.abs(roads[J.rj].hw - roads[ri].hw) : 9; if (step > TAPER[0]) return 0; const q = longEnd(J.rj, J.e); if (!q) return 0;
    const got = pieces(roads[J.rj], J.rj).get(`${q.i}:${J.flip ? -side : side}`), st = got ? got.sts[J.e ? got.sts.length - 1 : 0] : 0; return step > STEP && st < 2 ? 0 : st;
  };
  // the last straight of road ri before its end e that is long enough for slabs, and the corners between: { i, at: [vertices, from that straight out to the end] }
  const longEnd = (ri, e) => {
    const P = roads[ri].pts, n = P.length - 1, at = [e ? n : 0]; let gap = 0;
    for (let k = 0; k < n; k++) { const i = e ? n - 1 - k : k, l = Math.hypot(P[i + 1].x - P[i].x, P[i + 1].z - P[i].z); if (l >= 3) return { i, at: at.reverse() }; if ((gap += l) > BEND_MOST) return null; at.push(e ? i : i + 1); }
    return null;
  };
  const endsOf = [];
  for (const ri of order) {
    const r = roads[ri], ends = endsOf[ri] = new Map(), long = []; r.gutter = { left: [], right: [] };      // ends: the pieces that reach the end of their straight, by straight, side and end; long: m to where each straight starts
    let segS = 0;
    const laid = pieces(r, ri), lens = r.pts.slice(1).map((b, i) => Math.hypot(b.x - r.pts[i].x, b.z - r.pts[i].z));
    // does the sidewalk go on round the bend at this end of straight i, or in the next piece of the street? (past the short bits, see below)
    const goesOn = (i, side, e) => { let j = i, gap = 0; do { j += e ? 1 : -1; if (j < 0 || j >= lens.length) return gap <= BEND_MOST && onAt(ri, side, e) >= 2; if (lens[j] < 3) gap += lens[j]; } while (lens[j] < 3); const st = laid.get(`${j}:${side}`).sts[e ? 0 : laid.get(`${j}:${side}`).sts.length - 1]; return st >= 2 && gap <= BEND_MOST; };
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i], b = r.pts[i + 1];
      const L = lens[i];
      const sAt = segS;
      segS += L; long.push(sAt);
      if (L < 3) continue;
      for (const side of [-1, 1]) {
        // walk the segment in 3 m pieces; each piece gets a sidewalk, a bare curb or nothing,
        // and runs of the same kind become one solid
        const n = Math.ceil(L / 3);
        const dx = b.x - a.x, dz = b.z - a.z, nx = -dz / L, nz = dx / L;
        let run = null;
        // how a slab lies: its curb line (a point on it, the way along, the way out from the street, m along the street there);
        // and the road remembers where it has a curb, for the gutter
        const lay = () => { const o = side * r.hw, g = side < 0 ? r.gutter.left : r.gutter.right, s0 = sAt + run[0], s1 = sAt + run[1], was = g[g.length - 1]; if (was && s0 - was[1] < 0.02) was[1] = s1; else g.push([s0, s1]); return { x: a.x + nx * o, z: a.z + nz * o, dx: dx / L, dz: dz / L, nx: nx * side, nz: nz * side, s: sAt }; };
        const flush = (next = 0) => {
          if (run && (run[2] === 3 || run[2] === 4) && count.curb < LIMITS.curb) {
            // a curb ramp: from street level at the curb face up to the sidewalk at its back
            const p0 = { x: a.x + dx * run[0] / L, z: a.z + dz * run[0] / L };
            const p1 = { x: a.x + dx * run[1] / L, z: a.z + dz * run[1] / L };
            const pts = strip(p0, p1, side * (r.hw + SIDEWALK_W / 2), SIDEWALK_W);
            const lo = RAMP_LIP, hs = side > 0 ? [lo, lo, CURB_H, CURB_H] : [CURB_H, CURB_H, lo, lo];
            const hl = (run[1] - run[0]) / 2, z0 = side > 0 ? r.hw : -(r.hw + SIDEWALK_W), z1 = side > 0 ? r.hw + SIDEWALK_W : -r.hw;
            const inner = { type: 'wedge', x0: -hl, x1: hl, z0, z1, axis: 'z', h0: side > 0 ? lo : CURB_H, h1: side > 0 ? CURB_H : lo };
            // flared sides, not a step, where a sidewalk goes on: [at its start, at its end]; and where nothing does, at the corner between two
            // streets, its back comes down to the pavement there over the same length
            const size = Math.min(FLARE, (run[1] - run[0]) * 0.36), past = [run[3], next], on = past.map((st, e) => st >= 2 || ((e ? run[1] > L - 0.01 : run[0] < 0.01) && goesOn(i, side, e)));
            const flare = on.map((v) => (v ? size : 0)), drop = on.map((v, e) => (!v && !past[e] ? size : 0));
            if (flare[0] || flare[1]) { inner.flare = flare; inner.top = CURB_H; inner.lip = lo; } if (drop[0] || drop[1]) { inner.drop = drop; inner.top = CURB_H; inner.lip = lo; }
            // street: true = drawn as a street solid, so the ground mesh neither follows it nor refines under it
            features.push({ ...turned(inner, (p0.x + p1.x) / 2, (p0.z + p1.z) / 2, Math.atan2(dz, dx)), street: true });
            const drive = run[2] === 4, curb = lay();
            const whole = pts.map((p) => ({ ...p })), ends_ = (e) => (side > 0 ? [e, 3 - e] : [3 - e, e]);      // (front and back corner at an end)
            for (const e of [0, 1]) if (drop[e]) { const [f, b] = ends_(e), k = (e ? -1 : 1) * drop[e] / L; pts[b] = { x: whole[b].x + dx * k, z: whole[b].z + dz * k }; solids.push({ pts: [whole[f], whole[b], pts[b]], h: CURB_H, hs: [lo, lo, CURB_H], kind: 'drop', lie: curb }); }
            solids.push({ pts, h: CURB_H, hs, kind: drive ? 'driveway' : 'ramp', curb });
            for (const e of [0, 1]) if (flare[e]) {
              const [front, back] = ends_(e).map((q) => whole[q]), k = (e ? -1 : 1) * flare[e] / L;
              solids.push({ pts: [back, front, { x: front.x + dx * k, z: front.z + dz * k }], h: CURB_H, hs: [CURB_H, CURB_H, lo], kind: 'flare', curb });
            }
            // the bumpy warning pad at the bottom of a crossing's ramp, where it meets the street
            if (!drive) {
              const pad = strip(p0, p1, side * (r.hw + 0.35), 0.6), k = (0.6 / SIDEWALK_W) * (CURB_H - lo);
              solids.push({ pts: pad, h: lo, hs: (side > 0 ? [lo, lo, lo + k, lo + k] : [lo + k, lo + k, lo, lo]).map((v) => v + 0.008), kind: 'tactile' });
            }
            count.curb++; if (drive) count.driveway++; else count.ramp++;
            for (const e of [0, 1]) if (Math.abs(run[e] - e * L) < 0.01) ends.set(`${i}:${side}:${e}`, -SIDEWALK_W);      // (minus: a ramp)
            run = null;
            return;
          }
          // (a short bit is left out, unless the sidewalk may go on round a bend at one end of it)
          if (run && run[1] - run[0] >= ((run[0] < 0.01 && (i > 0 || onAt(ri, side, 0))) || (run[1] > L - 0.01 && (i < r.pts.length - 2 || onAt(ri, side, 1))) ? 1.4 : 2.5) && count.curb < LIMITS.curb) {
            const wide = run[2] === 2, w = wide ? SIDEWALK_W : 0.3, [r0, r1] = run;
            // an open end slopes down to the street, unless the sidewalk goes on round a bend there or is too short for it. Where only the curb goes on
            // (a house stands closer), the curb does, and the slabs go down behind it
            const past = [run[3], next], open = [0, 1].map((e) => wide && past[e] < 2 && !((e ? r1 > L - 0.01 : r0 < 0.01) && goesOn(i, side, e))); const S = Math.min(SLOPE, (r1 - r0 - 0.3) / Math.max(1, open[0] + open[1])); if (S < 0.6) open.fill(false);
            const slope = (s0, s1, up) => {
              const P = (s) => ({ x: a.x + dx * s / L, z: a.z + dz * s / L }), q0 = P(s0), q1 = P(s1), lo = RAMP_LIP, h0 = up ? lo : CURB_H, h1 = up ? CURB_H : lo, c = past[up ? 0 : 1] === 1 ? 0.3 : 0, z0 = side > 0 ? r.hw + c : -(r.hw + SIDEWALK_W); run[0] = s0; run[1] = s1;
              if (c) { const o = side * (r.hw + 0.05), E = [q0, q1].map((q) => ({ x: q.x + nx * o, z: q.z + nz * o })); solid(strip(q0, q1, side * (r.hw + c / 2), c), CURB_H, 'curb', { kind: 'curb', hidden: true, pts: E.map((v) => [v.x, yAt(v, CURB_H), v.z]) }, lay()); }
              features.push({ ...turned({ type: 'wedge', x0: (s0 - s1) / 2, x1: (s1 - s0) / 2, z0, z1: z0 + SIDEWALK_W - c, axis: 'x', h0, h1 }, (q0.x + q1.x) / 2, (q0.z + q1.z) / 2, Math.atan2(dz, dx)), street: true });
              solids.push({ pts: strip(q0, q1, side * (r.hw + (w + c) / 2), w - c), h: CURB_H, hs: [h0, h1, h1, h0], kind: 'slope', curb: lay() }); count.slope++;
            };
            if (open[0]) slope(r0, r0 + S, true); run[0] = r0 + (open[0] ? S : 0); run[1] = r1 - (open[1] ? S : 0);
            const p0 = { x: a.x + dx * run[0] / L, z: a.z + dz * run[0] / L };
            const p1 = { x: a.x + dx * run[1] / L, z: a.z + dz * run[1] / L };
            const pts = strip(p0, p1, side * (r.hw + w / 2), w);
            const o = side * (r.hw + 0.05);
            const e0 = { x: p0.x + nx * o, z: p0.z + nz * o }, e1 = { x: p1.x + nx * o, z: p1.z + nz * o };
            solid(pts, CURB_H, wide ? 'sidewalk' : 'curb', { kind: 'curb', hidden: true, pts: [[e0.x, yAt(e0, CURB_H), e0.z], [e1.x, yAt(e1, CURB_H), e1.z]] }, lay());
            if (open[1]) slope(r1 - S, r1, false); run[0] = r0; run[1] = r1;
            count.curb++;
            if (wide) count.sidewalk++;
            else for (const e of [0, 1]) if (!(e ? next : run[3])) { const q = e ? e1 : e0, k = side * 0.1, u = e ? 1 / L : -1 / L; bare.push({ x: q.x + nx * k, z: q.z + nz * k, dx: dx * u, dz: dz * u, nx: nx * side, nz: nz * side, road: ri }); }
            for (const e of [0, 1]) if (Math.abs(run[e] - e * L) < 0.01) ends.set(`${i}:${side}:${e}`, w);
          }
          run = null;
        };
        let was = 0;                             // the kind of the piece before
        const { marks, sts } = laid.get(`${i}:${side}`);
        for (let k = 0; k < sts.length; k++) {
          const s0 = marks[k], s1 = marks[k + 1], st = sts[k];
          if (run && run[2] === st) run[1] = s1;
          else { flush(st); if (st) run = [s0, s1, st, was]; }
          was = st;
        }
        flush();
      }
    }
    // round the outside of a bend: wedges from the end of one straight's piece to the start of the next one's, past the short bits between them, that get none of their own
    long.push(segS); for (const side of [-1, 1]) for (let i = 0; i < r.pts.length - 2; i++) {
      const one = ends.get(`${i}:${side}:1`); if (!one) continue; const w = Math.abs(one); let j = i + 1; while (j < r.pts.length - 2 && long[j + 1] - long[j] < 3) j++;
      const two = ends.get(`${j}:${side}:0`); if (!two || Math.abs(two) !== w || (one < 0 && two < 0) || long[j] - long[i + 1] > BEND_MOST) continue;
      const way = (k) => { const a = r.pts[k], b = r.pts[k + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { dx: (b.x - a.x) / l, dz: (b.z - a.z) / l }; }, at = (v, d, o) => ({ x: r.pts[v].x - d.dz * side * o * (d.k || 1), z: r.pts[v].z + d.dx * side * o * (d.k || 1) });
      // (a sharp turn in more than one, so its rim is round)
      const row = [[i + 1, way(i)]], turn = (v, to) => { const from = row[row.length - 1][1], t = Math.atan2(from.dx * to.dz - from.dz * to.dx, from.dx * to.dx + from.dz * to.dz), m = Math.ceil(Math.abs(t) / 0.4); for (let q = 1; q < m; q++) { const c = Math.cos(t * q / m), z = Math.sin(t * q / m); row.push([v, { dx: from.dx * c - from.dz * z, dz: from.dx * z + from.dz * c }]); } row.push([v, to]); };
      for (let k = i + 1; k < j; k++) { turn(k, way(k)); row.push([k + 1, way(k)]); } turn(j, way(j));
      // (on the inside of the corners between short bits each meets the next on the line halfway: one after the other they'd run back over each other)
      const inner = mitred(row, side);
      const over = (row) => { const out = []; for (let k = 1; k < row.length; k++) {
        const [v0, d0] = row[k - 1], [v1, d1] = row[k], P = at(v0, d0, r.hw), Q = at(v1, d1, r.hw), P2 = at(v0, d0, r.hw + w), Q2 = at(v1, d1, r.hw + w), f = (A, B) => Math.min((B.x - A.x) * d0.dx + (B.z - A.z) * d0.dz, (B.x - A.x) * d1.dx + (B.z - A.z) * d1.dz);
        if (Math.hypot(Q2.x - P2.x, Q2.z - P2.z) < 0.03) continue; if (f(P, Q) < -0.02 || f(P2, Q2) < 0) return []; out.push([P, Q, Q2, P2, v0, d0]);
      } return out; };
      // (on the inside of a bend with a short bit in it the wedges would run back over each other: straight across, then)
      let pieces = over(row); if (!pieces.length && inner.length > 1) pieces = over(inner); if (!pieces.length && row.length > 2) pieces = over([row[0], row[row.length - 1]]);
      // (all of it or nothing, and not where another street or the park is)
      if (!pieces.length || pieces.some(([P, Q, Q2, P2]) => [[P, Q], [P2, Q2]].some(([A, B]) => { const m = { x: (A.x + B.x) / 2, z: (A.z + B.z) / 2 }; return !inside(m) || inPark(m.x, m.z) || onOtherRoad(m, ri); }))) continue;
      const g = side < 0 ? r.gutter.left : r.gutter.right; if (long[j] - long[i + 1] > 0.02) g.push([long[i + 1], long[j]]);
      for (const [P, Q, Q2, P2, v0, d0] of pieces) {
        if (count.curb >= LIMITS.curb) break; const l = Math.hypot(Q.x - P.x, Q.z - P.z), d = l > 0.05 ? { dx: (Q.x - P.x) / l, dz: (Q.z - P.z) / l } : d0, edge = [P, Q].map((p) => [p.x - d.dz * side * 0.05, yAt(p, CURB_H), p.z + d.dx * side * 0.05]);
        solid(side > 0 ? [P, Q, Q2, P2] : [P2, Q2, Q, P], CURB_H, w === SIDEWALK_W ? 'sidewalk' : 'curb', l > 0.4 ? { kind: 'curb', hidden: true, pts: edge } : null, { x: P.x, z: P.z, dx: d.dx, dz: d.dz, nx: -d.dz * side, nz: d.dx * side, s: long[v0] }); count.bend++;
      }
    }
  }

  // and where one piece of a street goes on as the next: over the short bits at their ends, and round the outside of the bend
  roads.forEach((r, ri) => { for (const e of [0, 1]) {
    const J = joined[ri][e]; if (!J || J.rj < ri || Math.abs(roads[J.rj].hw - r.hw) > TAPER[0]) continue; const q = roads[J.rj], one = longEnd(ri, e), two = longEnd(J.rj, J.e); if (!one || !two) continue;
    // corners on the way from this road's last straight to the next one's first, each with the way on from there
    const way = (a, b) => { const l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { dx: (b.x - a.x) / l, dz: (b.z - a.z) / l }; }, row = [], A = one.at.map((v) => r.pts[v]), B = [...two.at].reverse().map((v) => q.pts[v]);
    row.push([A[0], way(r.pts[e ? one.i : one.i + 1], r.pts[e ? one.i + 1 : one.i]), r.hw]); for (let k = 1; k < A.length; k++) { const d = way(A[k - 1], A[k]); row.push([A[k - 1], d, r.hw], [A[k], d, r.hw]); } for (let k = 1; k < B.length; k++) { const d = way(B[k - 1], B[k]); row.push([B[k - 1], d, q.hw], [B[k], d, q.hw]); }
    row.push([B[B.length - 1], way(q.pts[J.e ? two.i + 1 : two.i], q.pts[J.e ? two.i : two.i + 1]), q.hw]);
    for (const out of [-1, 1]) {                                          // which side of that way
      const m = endsOf[ri].get(`${one.i}:${e ? out : -out}:${e}`), n = endsOf[J.rj].get(`${two.i}:${J.e ? -out : out}:${J.e}`); if (!m || !n || Math.abs(m) !== Math.abs(n) || (m < 0 && n < 0)) continue;
      const w = Math.abs(m), step = q.hw - r.hw; if (Math.abs(step) > STEP && w !== SIDEWALK_W) continue; const P = ([p, d, hw], o) => ({ x: p.x - d.dz * out * (hw + o) * (d.k || 1), z: p.z + d.dx * out * (hw + o) * (d.k || 1) });
      const over = (row) => { const list = []; for (let k = 1; k < row.length; k++) { const u = row[k - 1], v = row[k], Q = [P(u, 0), P(v, 0), P(v, w), P(u, w)], f = (a, b) => Math.min((b.x - a.x) * u[1].dx + (b.z - a.z) * u[1].dz, (b.x - a.x) * v[1].dx + (b.z - a.z) * v[1].dz); if (f(Q[0], Q[1]) < -0.02 || f(Q[3], Q[2]) < -0.02) return []; if (f(Q[3], Q[2]) > 0.03) list.push([Q, u[1]]); } return list; };
      let laid = over(row); if (!laid.length) { const inner = mitred(row, out); if (inner.length > 1) laid = over(inner); } if (!laid.length && row.length > 2) laid = over([row[0], row[row.length - 1]]);
      if (laid.some(([[a, b]]) => { const c = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }; return !inside(c) || inPark(c.x, c.z) || onOtherRoad(c, ri); })) continue;
      // a street that gets wider: its curb runs out over the first few meters of the wider piece, and the back of the wider sidewalk in behind the narrower one
      if (Math.abs(step) > 0.3 && w === SIDEWALK_W) for (const front of [true, false]) {
        if (count.curb >= LIMITS.curb) break; const mine = (step > 0) !== front, R = mine ? r : q, i = mine ? one.i : two.i, [p, d] = mine ? row[0] : row[row.length - 1], k = mine ? -1 : 1, len = Math.min(TAPER[1], Math.hypot(R.pts[i + 1].x - R.pts[i].x, R.pts[i + 1].z - R.pts[i].z)), far = { x: p.x + d.dx * k * len, z: p.z + d.dz * k * len };
        const o = Math.min(r.hw, q.hw) + (front ? 0 : w), T = [P([p, d, 0], o), P([p, d, 0], o + Math.abs(step)), P([far, d, 0], front ? o + Math.abs(step) : o)], area = (T[1].x - T[0].x) * (T[2].z - T[0].z) - (T[2].x - T[0].x) * (T[1].z - T[0].z), m = { x: (T[0].x + T[2].x) / 2, z: (T[0].z + T[2].z) / 2 };
        if (T.some((c) => !inside(c) || inPark(c.x, c.z)) || onOtherRoad(m, mine ? ri : J.rj)) continue;
        const [u, v] = k < 0 ? [T[2], T[0]] : [T[0], T[2]], l = Math.hypot(v.x - u.x, v.z - u.z) || 1, c = { dx: (v.x - u.x) / l, dz: (v.z - u.z) / l };
        solid(area > 0 ? T : [T[0], T[2], T[1]], CURB_H, 'sidewalk', front && l > 0.4 ? { kind: 'curb', hidden: true, pts: [u, v].map((g) => [g.x - c.dz * out * 0.05, yAt(g, CURB_H), g.z + c.dx * out * 0.05]) } : null, { x: u.x, z: u.z, dx: c.dx, dz: c.dz, nx: -c.dz * out, nz: c.dx * out, s: 0 }); count.bend++;
      }
      for (const [[a, b, b2, a2], d0] of laid) {
        if (count.curb >= LIMITS.curb) break; const l = Math.hypot(b.x - a.x, b.z - a.z), d = l > 0.05 ? { dx: (b.x - a.x) / l, dz: (b.z - a.z) / l } : d0;
        solid(out > 0 ? [a, b, b2, a2] : [a2, b2, b, a], CURB_H, w === SIDEWALK_W ? 'sidewalk' : 'curb', l > 0.4 ? { kind: 'curb', hidden: true, pts: [a, b].map((p) => [p.x - d.dz * out * 0.05, yAt(p, CURB_H), p.z + d.dx * out * 0.05]) } : null, { x: a.x, z: a.z, dx: d.dx, dz: d.dz, nx: -d.dz * out, nz: d.dx * out, s: 0 }); count.bend++;
      }
    }
  } });

  // the strip between the two halves of a wide street: a round nose where both its curbs stop (not where one goes on round a bend, or in the next piece of the street)
  const open = bare.filter((p) => !bare.some((q) => q !== p && (q.road === p.road || joined[p.road].some((J) => J && J.rj === q.road)) && Math.hypot(p.x - q.x, p.z - q.z) < 1 && p.nx * q.nx + p.nz * q.nz > 0));
  // the first other street that p lies on, at least `by` m in, or -1 (asked tens of thousands of times: squares, no roots)
  const roadAt = (p, ri, by) => {
    const near = grid.get(Math.floor(p.x / CELL) * 65536 + Math.floor(p.z / CELL)); if (!near) return -1;
    for (let k = 0; k < near.length; k++) {
      const rj = near[k][0]; if (rj === ri) continue; const r = roads[rj], a = r.pts[near[k][1]], b = r.pts[near[k][1] + 1], x = b.x - a.x, z = b.z - a.z, px = p.x - a.x, pz = p.z - a.z, w = r.hw - by;
      const t = Math.max(0, Math.min(1, (px * x + pz * z) / (x * x + z * z || 1))), gx = px - x * t, gz = pz - z * t; if (gx * gx + gz * gz < w * w) return rj;
    }
    return -1;
  }, onRoads = (p, by) => roadAt(p, -1, by) >= 0, gores = [];
  for (const nose of medianNoses(open, (p) => inside(p) && !inPark(p.x, p.z) && !onRoads(p, -0.1))) {
    if (count.curb >= LIMITS.curb) break; let s = 0; const { line } = nose; gores.push(...goreQuads(nose, onRoads));
    for (const [k, quad] of noseQuads(line).entries()) {
      const p = line[k], q = line[k + 1], l = Math.hypot(q.x - p.x, q.z - p.z), d = { x: (q.x - p.x) / l, z: (q.z - p.z) / l };
      solid(quad, CURB_H, 'curb', { kind: 'curb', hidden: true, pts: [p, q].map((v) => [v.x, yAt(v, CURB_H), v.z]) }, { x: p.x, z: p.z, dx: d.x, dz: d.z, nx: -d.z, nz: d.x, s }); s += l;
    }
    count.nose++; count.curb++;
  }
  const slits = slitQuads(roads, (p, ri) => roadAt(p, ri, 0), (p) => inside(p) && !inPark(p.x, p.z)); gores.push(...slits.quads);

  const alongStreet = (p) => {
    let best = null, far = 144; for (const [rj, i] of grid.get(Math.floor(p.x / CELL) * 65536 + Math.floor(p.z / CELL)) || []) { const a = roads[rj].pts[i], b = roads[rj].pts[i + 1], x = b.x - a.x, z = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1))), d = (p.x - a.x - x * t) ** 2 + (p.z - a.z - z * t) ** 2; if (d < far) { far = d; best = Math.atan2(z, x); } }
    return best;
  };
  for (const el of around) {
    const t = el.tags || {};
    // Stairs: handrails down both sides, treads between them (render.js buildStreetBits)
    if (t.highway === 'steps' && el.type === 'way') {
      const pts = openStairs(t) ? clearRun(local(el), (p) => roadAt(p, -1, -1.6) >= 0) : [];      // (the map draws them from the middle of one street to the middle of the next)
      if (pts.length < 2 || !pts.every(inside) || pts.some((p) => inPark(p.x, p.z))) continue;
      const hw = stairWidth(t) / 2 + 0.1; stairs.push({ pts, width: hw * 2 });
      for (const side of [-1, 1]) {
        if (count.rail >= LIMITS.rail) break;
        const off = pts.map((p, i) => {
          const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
          const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
          return { x: p.x - dz / l * side * hw, z: p.z + dx / l * side * hw };
        });
        rails.push({ kind: 'rail', street: true, pts: off.map((p) => [p.x, yAt(p, 0.85), p.z]) });
        count.rail++;
      }
    }
    // Low walls are ledges, tall ones stay walls; handrails and guard rails are rails.
    else if (t.barrier && el.type === 'way') {
      const pts = local(el);
      if (pts.length < 2 || pts.some((p) => !inside(p) || inPark(p.x, p.z))) continue;
      if (t.barrier === 'wall' || t.barrier === 'retaining_wall') {
        const h = Math.max(0.3, Math.min(3, parseFloat(t.height) || 0.55));
        for (let i = 0; i < pts.length - 1 && count.ledge < LIMITS.ledge; i++) {
          const a = pts[i], b = pts[i + 1];
          if (Math.hypot(b.x - a.x, b.z - a.z) < 1) continue;
          const grind = h <= 1.2;
          solid(strip(a, b, 0, 0.4), h, grind ? 'ledge' : 'wall', grind ? { kind: 'ledge', street: true, pts: [[a.x, yAt(a, h), a.z], [b.x, yAt(b, h), b.z]] } : null);
          count.ledge++;
        }
      } else if ((t.barrier === 'handrail' || t.barrier === 'guard_rail') && count.rail < LIMITS.rail) {
        const h = t.barrier === 'guard_rail' ? 0.75 : 0.9;
        rails.push({ kind: 'rail', street: true, pts: pts.map((p) => [p.x, yAt(p, h), p.z]) });
        count.rail++;
      }
    }
    // Benches: a short ledge, turned a stable random way.
    else if (t.amenity === 'bench' && Number.isFinite(el.lat) && count.bench < LIMITS.bench) {
      const c = frame.toLocal(el.lat, el.lon);
      if (!inside(c) || inPark(c.x, c.z) || roadAt(c, -1, -0.3) >= 0) continue;
      const ang = parseFloat(t.direction);
      const a = Number.isFinite(ang) ? (ang * Math.PI) / 180 + Math.PI / 2 : alongStreet(c) ?? ((hashStr(String(el.id)) % 360) * Math.PI) / 180;      // (which way it looks, if the map says; else along the street it stands at)
      const ux = Math.cos(a) * 0.9, uz = Math.sin(a) * 0.9;
      const p0 = { x: c.x - ux, z: c.z - uz }, p1 = { x: c.x + ux, z: c.z + uz };
      solid(strip(p0, p1, 0, 0.5), 0.45, 'bench', { kind: 'ledge', street: true, pts: [[p0.x, yAt(p0, 0.45), p0.z], [p1.x, yAt(p1, 0.45), p1.z]] });
      count.bench++;
    }
  }
  return { features, rails, solids, stairs, count, roads, lanes, cuts, gores, middles: slits.lines };
}

// Houses (and their garages) beside a street: one 3 m driveway each, on their side of the street, in front
// of the house, clear of the junction ramps. Returns per road [[s0, s1, side], ...] in arc length.
const HOUSE = /^(house|detached|semidetached_house|terrace|bungalow|residential|garage|garages|yes)$/;
export const DRIVEWAY_W = 3, FRONT_YARD = 2.5;      // m; the least between the sidewalk and a house with a drive
export function driveways(around, roads, local, spans = roads.map(() => []), inside = () => true, ways = [], lanes = []) {
  const cuts = roads.map(() => []);
  const segs = [];
  roads.forEach((r, ri) => {
    let acc = 0;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i], b = r.pts[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z);
      if (/^(residential|unclassified|living_street|tertiary)$/.test((r.tags || {}).highway || '')) segs.push({ ri, a, b, L, s: acc, dx: b.x - a.x, dz: b.z - a.z, x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z) });
      acc += L;
    }
  });
  // the drives of a made town's parking lots, first come: { pts, hw }, from the lot to the curb (townways.js)
  // (and those of the map's service ways, at each end that meets a street)
  for (const w of [...ways.map((q) => ({ hw: q.hw, e: q.pts[q.pts.length - 1] })), ...lanes.flatMap((q) => [q.pts[0], q.pts[q.pts.length - 1]].filter((_, i) => q.ends[i]).map((e) => ({ hw: q.hw, e })))]) {
    const e = w.e; let best = null, acc = 0;
    roads.forEach((r, ri) => { acc = 0; for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), u = Math.max(0, Math.min(1, ((e.x - a.x) * dx + (e.z - a.z) * dz) / (L * L || 1))), d = Math.hypot(a.x + dx * u - e.x, a.z + dz * u - e.z) - r.hw; if (!best || d < best.d) best = { ri, d, s: acc + L * u, side: Math.sign(-dz * (e.x - a.x) + dx * (e.z - a.z)) || 1 }; acc += L; } });
    if (best && best.d < SIDEWALK_W + 1 && !spans[best.ri].some((q) => Math.min(q[1], best.s + w.hw) > Math.max(q[0], best.s - w.hw))) cuts[best.ri].push([best.s - w.hw, best.s + w.hw, best.side, true]);
  }
  if (!segs.length || ways.length) return cuts;      // (such a town says where each house's drive is)
  let last = null;
  for (const el of around) {
    const t = el.tags || {};
    if (el.type !== 'way' || !t.building || !HOUSE.test(t.building)) continue;
    const pts = local(el);
    if (pts.length < 4) continue;
    let area = 0;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) area += pts[j].x * pts[i].z - pts[i].x * pts[j].z;
    area = Math.abs(area) / 2;
    if (area < 40 || area > 450 || (parseFloat(t.height) || 0) > 12 || (parseFloat(t['building:levels']) || 0) > 3) continue;
    const c = pts.reduce((o, p) => ({ x: o.x + p.x / pts.length, z: o.z + p.z / pts.length }), { x: 0, z: 0 });
    if (!inside(c)) continue;
    // nearest street centreline to the house
    // (squares, no roots; the street the last house found is near this one too, so most others are out by the box round them)
    const far = (q) => { const x = c.x - q.a.x, z = c.z - q.a.z, t = Math.max(0, Math.min(1, (x * q.dx + z * q.dz) / (q.L * q.L || 1))), ex = q.dx * t - x, ez = q.dz * t - z; u = t; return ex * ex + ez * ez; };
    let g = null, u = 0, at = 0, d2 = last ? far(last) * (1 + 1e-9) + 1e-9 : Infinity;
    for (let k = 0; k < segs.length; k++) {
      const q = segs[k], ox = c.x < q.x0 ? q.x0 - c.x : c.x > q.x1 ? c.x - q.x1 : 0, oz = c.z < q.z0 ? q.z0 - c.z : c.z > q.z1 ? c.z - q.z1 : 0; if (ox * ox + oz * oz > d2) continue;
      const e = far(q); if (e < d2) { d2 = e; g = q; at = u; }
    }
    last = g; u = at;
    const best = { g, u, side: Math.sign(-(g.b.z - g.a.z) * (c.x - g.a.x) + (g.b.x - g.a.x) * (c.z - g.a.z)) || 1 };
    const r = roads[best.g.ri];
    // the house must face the street: its nearest wall within a front yard of it
    const wall = Math.min(...pts.map((p) => { const g = best.g, dx = g.b.x - g.a.x, dz = g.b.z - g.a.z; return Math.abs(-dz * (p.x - g.a.x) + dx * (p.z - g.a.z)) / (g.L || 1); }));
    if (wall > r.hw + SIDEWALK_W + 14 || best.u <= 0.02 || best.u >= 0.98) continue;
    // a house that stands at the sidewalk (a row in Bordeaux, a brick front in Philadelphia) has nowhere to drive to, unless it is a garage
    if (wall < r.hw + SIDEWALK_W + FRONT_YARD && !/^garages?$/.test(t.building)) continue;
    const s = best.g.s + best.g.L * best.u;
    const span = [s - DRIVEWAY_W / 2, s + DRIVEWAY_W / 2, best.side];
    const clash = (q) => Math.min(q[1], span[1]) - Math.max(q[0], span[0]) > -4;      // keep 4 m apart
    if (spans[best.g.ri].some(clash) || cuts[best.g.ri].some((q) => q[2] === span[2] && clash(q))) continue;
    cuts[best.g.ri].push(span);
  }
  return cuts;
}
