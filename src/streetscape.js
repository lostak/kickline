// Street furniture that the map rarely records but every real street has: junctions found from the
// road geometry, painted crosswalks and stop lines at them, and street lamps along the sidewalks.
// Pure geometry (no three.js), so it is tested on its own and runs the same on phones.
import { BACK } from './backstreets.js';
import { rowAt, scooterRow } from './scooters.js';
import { STRIP, roomFor, stripOn, stripsAt } from './bikelanes.js';
import { BUSLANE, busAt } from './buslanes.js';
import { SIDEWALK_W } from './streets.js';
import { KINDS, CAR_WID, pick } from './carkinds.js';
import { hashStr, pointInPoly } from './geo.js';

const H = (n) => hashStr(String(n)) >>> 0;

export const MAJOR = /^(trunk|primary|secondary|tertiary)$/;
export const CROSSWALK_W = 3;          // metres along the road
export const BAR_W = 0.5, BAR_GAP = 0.6;
const MERGE = 4;                        // way ends closer than this are one junction

function segHit(a, b, c, d) {
  const rx = b.x - a.x, rz = b.z - a.z, sx = d.x - c.x, sz = d.z - c.z;
  const den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-9) return null;
  const qx = c.x - a.x, qz = c.z - a.z;
  const t = (qx * sz - qz * sx) / den, u = (qx * rz - qz * rx) / den;
  const la = Math.hypot(rx, rz), lc = Math.hypot(sx, sz);
  const ea = 0.6 / (la || 1), ec = 0.6 / (lc || 1);       // way ends that stop just short still meet
  if (t < -ea || t > 1 + ea || u < -ec || u > 1 + ec) return null;
  return { x: a.x + rx * t, z: a.z + rz * t };
}

// Where a road passes a point: arc length there and the directions you can leave along it.
function armsAt(r, p) {
  let best = null, along = 0;
  const lens = [];
  for (let i = 0; i < r.pts.length - 1; i++) {
    const a = r.pts[i], b = r.pts[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z);
    lens.push(L);
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / (L * L || 1)));
    const d = Math.hypot(a.x + (b.x - a.x) * t - p.x, a.z + (b.z - a.z) * t - p.z);
    if (!best || d < best.d) best = { d, s: along + L * t };
    along += L;
  }
  const arms = [];
  if (best.s > 3) arms.push(-1);
  if (along - best.s > 3) arms.push(1);
  return { s: best.s, total: along, arms };
}

// The point and direction a distance along a road (clamped to its ends).
export function pointAlong(r, s) {
  let acc = 0;
  for (let i = 0; i < r.pts.length - 1; i++) {
    const a = r.pts[i], b = r.pts[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z);
    if (s <= acc + L || i === r.pts.length - 2) {
      const t = L ? Math.max(0, Math.min(1, (s - acc) / L)) : 0;
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: (b.x - a.x) / (L || 1), dz: (b.z - a.z) / (L || 1) };
    }
    acc += L;
  }
  const p = r.pts[0];
  return { x: p.x, z: p.z, dx: 1, dz: 0 };
}

/**
 * Real junctions (three or more ways out) between road centrelines. Overpass `out geom tags` gives no
 * node ids, so they come from the geometry: crossings and way ends that touch another road.
 * Returns [{ x, z, hw (widest road there), major, arms: [{ ri, dir (+1/-1 along the way), s, dx, dz }] }].
 */
export function junctions(roads) {
  const CELL = 30, grid = new Map(), hits = [];
  roads.forEach((r, ri) => {
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i], b = r.pts[i + 1];
      for (let gx = Math.floor(Math.min(a.x, b.x) / CELL); gx <= Math.floor(Math.max(a.x, b.x) / CELL); gx++)
        for (let gz = Math.floor(Math.min(a.z, b.z) / CELL); gz <= Math.floor(Math.max(a.z, b.z) / CELL); gz++) {
          const k = gx * 65536 + gz;
          if (!grid.has(k)) grid.set(k, []);
          grid.get(k).push([ri, i]);
        }
    }
  });
  const seen = new Set();
  for (const cell of grid.values()) {
    for (let m = 0; m < cell.length; m++) for (let n = m + 1; n < cell.length; n++) {
      const [ra, ia] = cell[m], [rb, ib] = cell[n];
      if (ra === rb) continue;
      const key = ra < rb ? `${ra}.${ia}.${rb}.${ib}` : `${rb}.${ib}.${ra}.${ia}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const p = segHit(roads[ra].pts[ia], roads[ra].pts[ia + 1], roads[rb].pts[ib], roads[rb].pts[ib + 1]);
      if (p) hits.push({ ...p, rs: [ra, rb] });
    }
  }
  // merge hits that are the same junction (four way ends meeting give six pairs)
  const groups = [];
  for (const h of hits) {
    const g = groups.find((q) => Math.hypot(q.x - h.x, q.z - h.z) < MERGE);
    if (g) { g.n++; g.x += (h.x - g.x) / g.n; g.z += (h.z - g.z) / g.n; h.rs.forEach((r) => g.rs.add(r)); }
    else groups.push({ x: h.x, z: h.z, n: 1, rs: new Set(h.rs) });
  }
  const out = [];
  for (const g of groups) {
    const arms = [];
    for (const ri of g.rs) {
      const r = roads[ri], at = armsAt(r, g);
      for (const dir of at.arms) {
        const q = pointAlong(r, at.s + dir * 3);
        const p0 = pointAlong(r, at.s);
        const l = Math.hypot(q.x - p0.x, q.z - p0.z) || 1;
        const dx = (q.x - p0.x) / l, dz = (q.z - p0.z) / l;
        // two pieces of one street leaving the same way (overlapping ways) are one arm
        if (arms.some((a) => a.dx * dx + a.dz * dz > 0.94)) continue;
        arms.push({ ri, dir, s: at.s, total: at.total, dx, dz });
      }
    }
    if (arms.length < 3) continue;          // a bend or one street continuing as another way
    const hw = Math.max(...arms.map((a) => roads[a.ri].hw));
    const major = arms.some((a) => MAJOR.test((roads[a.ri].tags || {}).highway || ''));
    out.push({ x: g.x, z: g.z, hw, major, arms });
  }
  return out;
}

const oneway = (t) => t.oneway === 'yes' || t.oneway === '1' || t.oneway === '-1' || t.junction === 'roundabout';

// Widest street crossing this arm (its own other half doesn't count), and how far from the junction centre
// the crossing (crosswalk, curb ramps) sits along the arm.
export function crossedWidth(roads, j, a) {
  return Math.max(...j.arms.filter((b) => b.ri !== a.ri && Math.abs(a.dx * b.dx + a.dz * b.dz) < 0.7).map((b) => roads[b.ri].hw), 0);
}
export function crossingAt(roads, j, a) { return crossedWidth(roads, j, a) + SIDEWALK_W * 0.5 + CROSSWALK_W / 2; }

// Arc-length spans (per road) where a crossing meets the sidewalks: curb ramps go there, at every junction
// corner (painted or not), like real streets.
export function crossingSpans(roads, js) {
  const spans = roads.map(() => []);
  for (const j of js) for (const a of j.arms) {
    if (!crossedWidth(roads, j, a)) continue;
    const c = a.s + a.dir * crossingAt(roads, j, a);
    spans[a.ri].push([c - CROSSWALK_W / 2, c + CROSSWALK_W / 2]);
  }
  return spans;
}

// Does a crosswalk lie on another street? Where streets with two halves cross there are four junctions side by side, and the
// ones painted between them lay in the middle of the crossing, one over the other. (d: the way along its own street)
const AMID = [[-0.6, 0], [0, 0], [0.6, 0], [0, 3], [0, 6], [0, 9]];      // [across its street as a share of its half width, m on past it: the other half beyond the strip]
function amid(roads, ri, p, d, hw) {
  const ahead = { x: d.dx, z: d.dz };
  for (let j = 0; j < roads.length; j++) {
    if (j === ri) continue; const r = roads[j], w = r.hw - 0.4, far = w + hw + 9; if (w <= 0) continue;
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i]; if ((a.x < p.x - far && b.x < p.x - far) || (a.x > p.x + far && b.x > p.x + far) || (a.z < p.z - far && b.z < p.z - far) || (a.z > p.z + far && b.z > p.z + far)) continue;
      const x = b.x - a.x, z = b.z - a.z, l = Math.sqrt(x * x + z * z); if (l < 0.01 || Math.abs(x * d.dx + z * d.dz) > 0.9 * l) continue;      // (its own other half, or the same street going on)
      for (const [o, on] of oneway(r.tags || {}) ? AMID : AMID.slice(0, 3)) { const px = p.x - d.dz * hw * o + ahead.x * on - a.x, pz = p.z + d.dx * hw * o + ahead.z * on - a.z, t = Math.max(0, Math.min(1, (px * x + pz * z) / (l * l))), gx = px - x * t, gz = pz - z * t; if (gx * gx + gz * gz < w * w) return true; }
    }
  }
  return false;
}

/**
 * Painted crossings at junctions. Junctions with a major road are painted, quiet residential ones are not
 * (as in most cities). North America: ladder bars across major roads, two lines across side streets, and a
 * stop line on side streets meeting a major road. Elsewhere: zebra bars on every arm.
 * Returns { walks: [{ x, z, dx, dz, hw, style: 'bars'|'lines' }], stops: [{ x, z, dx, dz, hw }] } where
 * (dx, dz) runs along the road away from the junction and (x, z) is the crosswalk's centre.
 */
export function crosswalks(roads, js, region = 'na', ok = () => true) {
  const found = [], NA = region === 'na';
  for (const j of js) {
    if (!j.major) continue;
    for (const a of j.arms) {
      const r = roads[a.ri], t = r.tags || {};
      if (r.hw < 2.5) continue;
      // the street being crossed: arms not running the same line as this one (its own other half)
      const d = crossingAt(roads, j, a), room = (a.dir > 0 ? a.total - a.s : a.s) - CROSSWALK_W, isMajor = MAJOR.test(t.highway || '');
      const at = (d) => { const p = pointAlong(r, a.s + a.dir * d); return room < d || !ok(p.x, p.z) || amid(roads, a.ri, p, a, r.hw) ? null : { x: p.x, z: p.z, dx: a.dx, dz: a.dz, hw: r.hw, style: NA && !isMajor ? 'lines' : 'bars' }; };
      const w = at(d); if (w) found.push({ r, a, d, at, w, i: found.length, stop: NA && !isMajor && !oneway(t) });
    }
  }
  // where two streets meet at a sharp angle, or two junctions lie close together, two of them came to lie on each other: the one over the
  // wider street stays, the other goes a little up its own street (at most APART m), or is left out where there is no room or it leads over the same street
  const kept = [];
  for (const q of found.slice().sort((p, q) => q.w.hw - p.w.hw || p.i - q.i)) {
    if (kept.some((k) => sameWalk(k.w, q.w))) continue;
    for (let m = 0; m <= APART; m++) { const w = m ? q.at(q.d + m) : q.w; if (!w) break; if (kept.some((k) => onEachOther(k.w, w))) continue; kept.push({ ...q, w, d: q.d + m }); break; }
  }
  kept.sort((p, q) => p.i - q.i); const stops = [];
  for (const { r, a, d, w, stop } of kept) if (stop) { const q = pointAlong(r, a.s + a.dir * (d + CROSSWALK_W / 2 + 0.9)); if (!kept.some((k) => k.w !== w && onEachOther(k.w, { ...w, x: q.x, z: q.z }, 0.3))) stops.push({ x: q.x, z: q.z, dx: a.dx, dz: a.dz, hw: r.hw }); }
  return { walks: kept.map((k) => k.w), stops };
}
const APART = 7;
/** Two crosswalks over the same bit of street: one behind the other, less than 9 m apart */
export function sameWalk(a, b) {
  const dx = a.x - b.x, dz = a.z - b.z; if (Math.abs(a.dx * b.dx + a.dz * b.dz) < 0.85) return false;
  return Math.abs(dx * b.dx + dz * b.dz) < 9 && Math.abs(dz * b.dx - dx * b.dz) < 0.6 * (a.hw + b.hw);
}
/** Does the paint of crosswalk a lie on that of b? deep: how wide b's is, m along its street */
export function onEachOther(a, b, deep = CROSSWALK_W) {
  const dx = a.x - b.x, dz = a.z - b.z, far = a.hw + b.hw + CROSSWALK_W; if (dx * dx + dz * dz > far * far) return false;
  const box = (r, h) => [[r.dx, r.dz, h / 2], [-r.dz, r.dx, r.hw - 0.3]], A = box(a, CROSSWALK_W), B = box(b, deep), reach = (R, ux, uz) => Math.abs(R[0][0] * ux + R[0][1] * uz) * R[0][2] + Math.abs(R[1][0] * ux + R[1][1] * uz) * R[1][2];
  return [...A, ...B].every(([ux, uz]) => Math.abs(dx * ux + dz * uz) < reach(A, ux, uz) + reach(B, ux, uz) - 0.02);
}

/**
 * Quads (4 corners each, counter-clockwise from above) for the paint of crosswalks and stop lines.
 * Bars run along the road (continental / zebra), lines are two 30 cm stripes across it.
 */
export function crosswalkQuads({ walks, stops }) {
  const quads = [];
  const quad = (cx, cz, ux, uz, vx, vz, hu, hv) => {
    // u along the road, v across it; corners counter-clockwise seen from above (y up, z south)
    const c = [[-hu, -hv], [-hu, hv], [hu, hv], [hu, -hv]].map(([a, b]) => ({ x: cx + ux * a + vx * b, z: cz + uz * a + vz * b }));
    const cross = (c[1].x - c[0].x) * (c[2].z - c[0].z) - (c[1].z - c[0].z) * (c[2].x - c[0].x);
    quads.push(cross < 0 ? c : c.reverse());
  };
  for (const w of walks) {
    const vx = -w.dz, vz = w.dx, span = w.hw - 0.3;
    if (w.style === 'bars') {
      const n = Math.max(1, Math.floor((2 * span + BAR_GAP) / (BAR_W + BAR_GAP)));
      const used = n * BAR_W + (n - 1) * BAR_GAP;
      for (let k = 0; k < n; k++) {
        const o = -used / 2 + BAR_W / 2 + k * (BAR_W + BAR_GAP);
        quad(w.x + vx * o, w.z + vz * o, w.dx, w.dz, vx, vz, CROSSWALK_W / 2, BAR_W / 2);
      }
    } else {
      for (const s of [-1, 1]) quad(w.x + w.dx * s * (CROSSWALK_W / 2 - 0.15), w.z + w.dz * s * (CROSSWALK_W / 2 - 0.15), w.dx, w.dz, vx, vz, 0.15, span);
    }
  }
  for (const s of stops) {
    // traffic on this arm drives toward the junction (-d); in North America it keeps right of that
    const rx = s.dz, rz = -s.dx, half = (s.hw - 0.3) / 2;
    quad(s.x + rx * (half + 0.15), s.z + rz * (half + 0.15), s.dx, s.dz, rx, rz, 0.2, half);
  }
  return quads;
}

// Paint (centre and lane lines) stops at junctions instead of running across the other road.
export function junctionClear(js, roads) {
  const CELL = 40, grid = new Map();
  for (const j of js) {
    const r = j.hw + 0.4;
    for (let gx = Math.floor((j.x - r) / CELL); gx <= Math.floor((j.x + r) / CELL); gx++)
      for (let gz = Math.floor((j.z - r) / CELL); gz <= Math.floor((j.z + r) / CELL); gz++) {
        const k = gx * 65536 + gz;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(j);
      }
  }
  return (x, z) => {
    for (const j of grid.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL)) || []) {
      if (Math.hypot(x - j.x, z - j.z) < j.hw + 0.4 + (j.major ? CROSSWALK_W + SIDEWALK_W * 0.5 : 0)) return true;
    }
    return false;
  };
}

// m: a painted line that turns this close to where it stops (sine: that much of a turn) would end in a hook
export const HOOK = { within: 3.2, turn: 0.2 };
/**
 * Where a street jogs into a crossing its paint stops before the jog. line: the street's points; clear(x, z): where nothing is painted anyway.
 * -> such a function for this street
 */
export function tidyEnds(line, clear) {
  const n = line.length - 1, len = [], way = [], on = [], hide = [];
  for (let i = 0; i < n; i++) { const a = line[i], b = line[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z); len.push(l); way.push([(b.x - a.x) / (l || 1), (b.z - a.z) / (l || 1)]); on.push(!clear((a.x + b.x) / 2, (a.z + b.z) / 2)); }
  for (let i = 0; i < n; i++) for (const step of [1, -1]) {
    if (!on[i] || on[i - step]) continue;      // (a piece at which the paint begins, seen that way)
    let far = 0, cut = -1; for (let k = i; on[k] && far + len[k] <= HOOK.within; k += step) { far += len[k]; const m = k + step; if (on[m] && len[k] > 1e-6 && Math.abs(way[k][0] * way[m][1] - way[k][1] * way[m][0]) + (way[k][0] * way[m][0] + way[k][1] * way[m][1] < 0 ? 1 : 0) > HOOK.turn) cut = k; }
    if (cut >= 0) for (let k = i; ; k += step) { hide.push([line[k], line[k + 1], len[k]]); if (k === cut) break; }
  }
  if (!hide.length) return clear;
  return (x, z) => clear(x, z) || hide.some(([a, b, l]) => { const u = ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / (l || 1); return u > 0 && u < l && Math.abs((x - a.x) * (b.z - a.z) - (z - a.z) * (b.x - a.x)) / (l || 1) < 0.01; });
}

/**
 * Street lamps along the roads: both sides (staggered) on major roads every 30 m, one side on side
 * streets every 34 m, at the back of the sidewalk (or just off the curb), never in a junction, a building,
 * the park or another road. ok(x, z) says whether a spot is free. Returns [{ x, z, ax, az, h }], (ax, az)
 * pointing from the pole to the road, h the pole height.
 */
/** Whether a tree of the list stands within r of a place: a lamp put up there would stand in its crown */
export function treeBy(trees, r = 2.2) {
  const grid = new Map(), at = (x, z) => Math.floor(x / 8) * 65536 + Math.floor(z / 8); for (const t of trees) { const k = at(t.x, t.z); if (grid.has(k)) grid.get(k).push(t); else grid.set(k, [t]); }
  return (x, z) => { const ks = new Set([at(x - r, z - r), at(x + r, z - r), at(x - r, z + r), at(x + r, z + r)]); for (const k of ks) for (const t of grid.get(k) || []) if (Math.hypot(t.x - x, t.z - z) < r) return true; return false; };
}

export function streetLamps(roads, js, { ok = () => true, max = 600, hash = H, tree = () => false } = {}) {
  const lamps = [], CELL = 12, grid = new Map();
  const near = (r) => Math.min(...r.pts.map((p) => Math.hypot(p.x, p.z)));
  const order = roads.map((r, i) => i).sort((a, b) => near(roads[a]) - near(roads[b]));
  const inJunction = (x, z) => js.some((j) => Math.hypot(x - j.x, z - j.z) < j.hw + SIDEWALK_W + 6);   // corners keep signals and signs
  const tooClose = (x, z) => {
    const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL);
    for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++)
      for (const l of grid.get((gx + i) * 65536 + gz + k) || []) if (Math.hypot(l.x - x, l.z - z) < 12) return true;
    return false;
  };
  for (const ri of order) {
    const r = roads[ri], t = r.tags || {};
    const major = MAJOR.test(t.highway || '');
    const spacing = major ? 30 : 34;
    const total = r.pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - r.pts[i].x, p.z - r.pts[i].z), 0);
    const one = hash(r.id || ri) % 2 ? 1 : -1;
    const sides = major ? [-1, 1] : [one];
    for (const side of sides) {
      const walk = side < 0 ? r.walk && r.walk.left : r.walk && r.walk.right;
      const off = r.hw + (r.back ? BACK.pole : walk ? SIDEWALK_W - 0.35 : 0.7);
      const start = (side > 0 && major ? spacing / 2 : 0) + 6 + (hash((r.id || ri) + 7) % 10);
      for (let s = start; s < total - 3; s += spacing) {
        if (lamps.length >= max) return lamps;
        const spot = (s) => { const p = pointAlong(r, s), nx = -p.dz * side, nz = p.dx * side, x = p.x + nx * off, z = p.z + nz * off; return inJunction(x, z) || tooClose(x, z) || !ok(x, z) ? null : { x, z, nx, nz, s }; };      // side > 0: right of the way's direction
        let q = spot(s); if (!q) continue;
        if (tree(q.x, q.z)) for (const d of [2.5, -2.5, 5, -5]) { const o = s + d > 3 && s + d < total - 3 && spot(s + d); if (o && !tree(o.x, o.z)) { q = o; break; } }      // (a few steps on, out of a tree's crown)
        const { x, z, nx, nz } = q, h = major ? 8 : 6.5;
        const l = { x, z, ax: -nx, az: -nz, h, r: ri, s: q.s, major };      // (r, s: whose lamp it is and how far along; powerlines.js)
        lamps.push(l);
        const k = Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(l);
      }
    }
  }
  return lamps;
}

// ---------- parked cars, signals, stop signs ----------

// Which sides a road has parking on. OSM: parking:both|left|right (newer) or parking:lane:* = no|no_parking|
// no_stopping|fire_lane means none. Untagged streets park both sides, narrow ones one side.
const oneWay = (t) => /^(yes|1|-1)$/.test(t.oneway || '');
export function parkingSides(t, hw) {
  const v = (k) => t['parking:' + k] || t['parking:lane:' + k];
  const no = (x) => /^(no|no_parking|no_stopping|fire_lane|separate)$/.test(x || '');
  if (t.highway === 'trunk' || t.highway === 'motorway') return { left: false, right: false };
  const both = v('both');
  let left = !no(both) && !no(v('left')), right = !no(both) && !no(v('right'));
  // narrow: one side, so two cars can still pass, and none where a centre line is painted (no room beside it)
  if (hw < 4.1 && !v('both') && !oneWay(t)) {
    if (MAJOR.test(t.highway || '')) { left = left && !!v('left'); right = right && !!v('right'); } else if (right && !v('left')) left = false;
  }
  // and a lane goes on past them: one side only in a narrow one-way street, nobody in an alley
  if (hw < 2.8) return { left: false, right: false };
  if (hw < 3.25 && left && right && oneWay(t)) left = false;
  // a bike lane the map tells of comes before parked cars it doesn't: where there is no room for both, nobody parks beside it, or at all
  const strips = [stripOn(t, -1), stripOn(t, 1)]; if (strips[0] || strips[1]) {
    const told = (k) => !!(both || v(k)), free = () => 2 * hw - (left ? 2.15 : 0.42) - (right ? 2.15 : 0.42) - STRIP.wide * stripsAt(t) >= roomFor(t);
    if (!free() && strips[0] && !told('left')) left = false; if (!free() && strips[1] && !told('right')) right = false; if (!free() && !told('left')) left = false; if (!free() && !told('right')) right = false;
  }
  // and so does a bus lane at the curb
  const bus = [busAt(t, -1), busAt(t, 1)]; if (bus[0] || bus[1]) {
    const told = (k) => !!(both || v(k)), n = Math.max(oneWay(t) ? 2 : 3, parseInt(t.lanes, 10) || (t['bus:lanes'] || t['psv:lanes'] || '').split('|').length), free = () => 2 * hw - (left ? 2.15 : 0.42) - (right ? 2.15 : 0.42) >= n * BUSLANE.wide - 0.6;
    if (!free() && bus[0] && !told('left')) left = false; if (!free() && bus[1] && !told('right')) right = false; if (!free() && !told('left')) left = false; if (!free() && !told('right')) right = false;
  }
  return { left, right };
}

export const CAR = { len: [4.4, 4.9], wid: CAR_WID, h: [KINDS.sedan.h, KINDS.suv.h] };

/** One parked car, looking the way of (dx, dz); roll: a whole number that says which */
export const carHere = (x, z, dx, dz, roll, mix = 'na') => ({ x, z, dx, dz, len: CAR.len[0] + ((roll >>> 3) % 6) / 10, wid: CAR.wid, ...pick(mix, ((roll >>> 7) % 997) / 997, ((roll >>> 17) % 991) / 991) });

// Is that side of a one-way street its middle: the other half beyond it, a strip of at most MIDDLE m between them? Nobody parks there.
export const MIDDLE = 9;
function besideOther(roads, ri, p, nx, nz, hw) {
  for (let j = 0; j < roads.length; j++) {
    if (j === ri) continue; const r = roads[j], far = hw + MIDDLE + r.hw;
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i]; if ((a.x < p.x - far && b.x < p.x - far) || (a.x > p.x + far && b.x > p.x + far) || (a.z < p.z - far && b.z < p.z - far) || (a.z > p.z + far && b.z > p.z + far)) continue;
      const x = b.x - a.x, z = b.z - a.z, l = Math.sqrt(x * x + z * z); if (l < 0.01 || Math.abs(x * nx + z * nz) > 0.35 * l) continue;      // (runs along it)
      const t = ((p.x - a.x) * x + (p.z - a.z) * z) / (l * l); if (t < 0 || t > 1) continue;
      const out = (a.x + x * t - p.x) * nx + (a.z + z * t - p.z) * nz; if (out > hw && out < far) return true;
    }
  }
  return false;
}

/**
 * Cars parked along the curbs: 6 m slots, some empty (more on side streets than main roads), never in a
 * junction or its crosswalks, or across a driveway (cuts: per road [[s0, s1, side]]). Facing the way traffic drives on that side (right-hand traffic).
 * mix: which kinds are common there (carkinds.js).
 * Returns [{ x, z, dx, dz (heading), len, wid, h, kind, suv, colour }].
 */
export function parkedCars(roads, js, { ok = () => true, max = 400, hash = H, cuts = null, left = false, mix = 'na', climate = '' } = {}) {
  const cars = [], taken = standing();
  const near = (r) => Math.min(...r.pts.map((p) => Math.hypot(p.x, p.z)));
  const order = roads.map((r, i) => i).sort((a, b) => near(roads[a]) - near(roads[b]));
  const keepOut = (x, z) => js.some((j) => Math.hypot(x - j.x, z - j.z) < j.hw + SIDEWALK_W + CROSSWALK_W + 3);
  for (const ri of order) {
    const r = roads[ri], t = r.tags || {};
    if (r.hw < 2.8) continue;
    const sides = parkingSides(t, r.hw);
    const major = MAJOR.test(t.highway || '');
    const ow = t.oneway === 'yes' || t.oneway === '1' ? 1 : t.oneway === '-1' ? -1 : 0;
    const total = r.pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - r.pts[i].x, p.z - r.pts[i].z), 0);
    for (const side of [-1, 1]) {
      if (!(side < 0 ? sides.left : sides.right)) continue;
      for (let s = 4, slot = 0; s < total - 4; s += 6, slot++) {
        if (cars.length >= max) return cars;
        const hsh = hash(`${r.id || ri}:${side}:${slot}`) >>> 0;
        if (hsh % 100 >= (major ? 45 : 60)) continue;               // empty space
        if (cuts && cuts[ri] && cuts[ri].some(([c0, c1, sd]) => sd === side && c0 < s + 3 && c1 > s - 3)) continue;   // never across a driveway
        const p = pointAlong(r, s);
        const nx = -p.dz * side, nz = p.dx * side;
        const off = r.hw - CAR.wid / 2 - 0.25;
        const x = p.x + nx * off, z = p.z + nz * off;
        if (keepOut(x, z) || !ok(x, z) || (ow && besideOther(roads, ri, p, nx, nz, r.hw))) continue;
        // facing the way traffic drives on that side; one-way roads all face the flow
        const f = ow ? ow : left ? -side : side;
        const c = rowAt(climate, hsh) ? scooterRow(x, z, p.dx, p.dz, nx, nz, hsh) : carHere(x, z, p.dx * f, p.dz * f, hsh, mix);
        if (taken(c) || inLane(roads, ri, c) || !carFootprint(c).every((q) => ok(q.x, q.z))) continue;      // (around a bend, or where two streets run close together, two of them met; and a corner of one stood in a house)
        cars.push(c); taken.add(c);
      }
    }
  }
  return cars;
}

// The car's footprint, corners counter-clockwise from above, for a solid feature.
export function carFootprint(c) {
  const hl = c.len / 2, hw = c.wid / 2, vx = -c.dz, vz = c.dx;
  return [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].map(([a, b]) => ({ x: c.x + c.dx * a + vx * b, z: c.z + c.dz * a + vz * b }));
}

/** Do the outlines of two parked cars meet? */
export function carsMeet(a, b) {
  const dx = a.x - b.x, dz = a.z - b.z, far = (a.len + a.wid + b.len + b.wid) / 2; if (dx * dx + dz * dz > far * far) return false;
  const reach = (c, ux, uz) => Math.abs(c.dx * ux + c.dz * uz) * c.len / 2 + Math.abs(c.dx * uz - c.dz * ux) * c.wid / 2;
  return [[a.dx, a.dz], [-a.dz, a.dx], [b.dx, b.dz], [-b.dz, b.dx]].every(([ux, uz]) => Math.abs(dx * ux + dz * uz) < reach(a, ux, uz) + reach(b, ux, uz));
}
// Does a car parked on street ri stand where people drive on another one that runs into it or past it? (a street's own curb strip is 2.15 m; nobody drives farther from its middle than LANE m)
const LANE = 3.95;
export function inLane(roads, ri, c) {
  for (let j = 0; j < roads.length; j++) {
    const r = roads[j]; if (j === ri || r.hw < 1.55 || /^(footway|path|steps|cycleway|pedestrian)$/.test((r.tags || {}).highway || '')) continue; const free = Math.min(r.hw - 2.15, LANE), far = free + 3.4; if (free <= 0) continue;
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i]; if ((a.x < c.x - far && b.x < c.x - far) || (a.x > c.x + far && b.x > c.x + far) || (a.z < c.z - far && b.z < c.z - far) || (a.z > c.z + far && b.z > c.z + far)) continue;
      const x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z); if (l < 0.01) continue; const ux = x / l, uz = z / l, along = (c.x - a.x) * ux + (c.z - a.z) * uz, aside = Math.abs((c.x - a.x) * uz - (c.z - a.z) * ux), k = Math.abs(c.dx * ux + c.dz * uz), q = Math.abs(c.dx * uz - c.dz * ux), ra = (k * c.len + q * c.wid) / 2, rs = (q * c.len + k * c.wid) / 2;
      if (along + ra > 0 && along - ra < l && aside - rs < free) return true;
    }
  }
  return false;
}
/** The cars that already stand somewhere: taken(car) is there one in the way?, taken.add(car) */
export function standing(cars = []) {
  const C = 12, at = new Map(), K = (x, z) => Math.floor(x / C) * 65536 + Math.floor(z / C), taken = (c) => { for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) if ((at.get(K(c.x + i * C, c.z + j * C)) || []).some((q) => carsMeet(q, c))) return true; return false; };
  taken.add = (c) => { const k = K(c.x, c.z); if (at.has(k)) at.get(k).push(c); else at.set(k, [c]); }; cars.forEach(taken.add); return taken;
}

/** How a parked car stands on its four wheels where the street goes up or falls to the side: { y (under its middle), ahead: [x, y, z], up: [x, y, z] }, unit vectors. height(x, z): the ground */
export function carStand(c, height) {
  const a = c.len * 0.29, b = c.wid * 0.42, vx = -c.dz, vz = c.dx, at = (s, t) => height(c.x + c.dx * s * a + vx * t * b, c.z + c.dz * s * a + vz * t * b), P = [at(1, 1), at(1, -1), at(-1, 1), at(-1, -1)];
  const rise = (P[0] + P[1] - P[2] - P[3]) / (4 * a), lean = (P[0] + P[2] - P[1] - P[3]) / (4 * b), n = Math.hypot(1, rise, lean), l = Math.hypot(1, rise);
  return { y: (P[0] + P[1] + P[2] + P[3]) / 4, ahead: [c.dx / l, rise / l, c.dz / l], up: [-(rise * c.dx + lean * vx) / n, 1 / n, -(rise * c.dz + lean * vz) / n] };
}

/**
 * Traffic control at junctions. Two major roads meeting: a signal on each approach, on a pole at the
 * right-hand corner with a mast arm over the lanes. North America, a side street meeting a major road:
 * a stop sign at the right-hand corner of the side street. Returns { signals: [{ x, z, ax, az, reach }],
 * signs: [{ x, z, fx, fz }] }: (ax, az) points along the arm, (fx, fz) is the way the sign faces.
 */
export function trafficControl(roads, js, region = 'na', ok = () => true) {
  const signals = [], signs = [];
  for (const j of js) {
    const majors = j.arms.filter((a) => MAJOR.test((roads[a.ri].tags || {}).highway || ''));
    const both = majors.length >= 2 && majors.some((a) => majors.some((b) => Math.abs(a.dx * b.dx + a.dz * b.dz) < 0.7));
    for (const a of j.arms) {
      const r = roads[a.ri], t = r.tags || {};
      const others = Math.max(...j.arms.filter((b) => b.ri !== a.ri && Math.abs(a.dx * b.dx + a.dz * b.dz) < 0.7).map((b) => roads[b.ri].hw), 0);
      if (!others) continue;
      const leaving = ((t.oneway === 'yes' || t.oneway === '1') && a.dir > 0) || (t.oneway === '-1' && a.dir < 0);
      if (leaving) continue;                    // one-way traffic only drives away from here
      // traffic on this arm drives toward the junction; its right-hand side
      const rx = a.dz, rz = -a.dx;
      const back = others + SIDEWALK_W + 0.6, side = r.hw + 0.8;
      const room = a.dir > 0 ? a.total - a.s : a.s;
      if (room < back + 2) continue;
      const p = pointAlong(roads[a.ri], a.s + a.dir * back);
      const x = p.x + rx * side, z = p.z + rz * side;
      if (!ok(x, z)) continue;
      if (both) signals.push({ x, z, ax: -rx, az: -rz, reach: Math.min(7, r.hw * 0.75 + 0.8), fx: a.dx, fz: a.dz, jx: j.x, jz: j.z, axis: Math.abs(a.dx) >= Math.abs(a.dz) ? 0 : 1 });
      else if (region === 'na' && j.major && !MAJOR.test(t.highway || '')) signs.push({ x, z, fx: a.dx, fz: a.dz });
    }
  }
  return { signals, signs };
}

// Traffic light cycle, on the wall clock so every player sees the same lights. One road of a junction
// gets green 13 s, yellow 3 s, then red while the crossing road has its turn; junctions are offset.
export const SIGNAL_CYCLE = 32, SIGNAL_GREEN = 13, SIGNAL_YELLOW = 3;
export function signalPhase(tMs, s) {
  const off = H(`${Math.round(s.jx || 0)},${Math.round(s.jz || 0)}`) % SIGNAL_CYCLE;
  const t = ((tMs / 1000 + off) % SIGNAL_CYCLE + SIGNAL_CYCLE) % SIGNAL_CYCLE;
  const k = s.axis ? (t + SIGNAL_CYCLE / 2) % SIGNAL_CYCLE : t;      // the crossing road runs half a cycle later
  return k < SIGNAL_GREEN ? 'green' : k < SIGNAL_GREEN + SIGNAL_YELLOW ? 'yellow' : 'red';
}

/**
 * Corner furniture: a fire hydrant at the curb just past one crossing of each junction (North America),
 * and trash cans at the back of the sidewalk at junctions with a major road. Kept off driveways
 * (cuts) and wherever ok(x, z) says no. Returns { hydrants: [{ x, z }], bins: [{ x, z }] }.
 */
export function cornerFurniture(roads, js, { region = 'na', ok = () => true, cuts = null, max = 300 } = {}) {
  const hydrants = [], bins = [];
  const onCut = (ri, s, side) => cuts && cuts[ri] && cuts[ri].some(([c0, c1, sd]) => sd === side && c0 < s + 1 && c1 > s - 1);
  const place = (j, a, along, off, sideHint) => {
    const r = roads[a.ri], s = a.s + a.dir * along;
    const room = a.dir > 0 ? a.total - a.s : a.s;
    if (room < along + 1) return null;
    const p = pointAlong(r, s);
    // the side of this way the furniture stands on (+1 = right of the way's direction)
    const side = sideHint;
    const x = p.x - p.dz * side * off, z = p.z + p.dx * side * off;
    if (onCut(a.ri, s, side) || !ok(x, z)) return null;
    return { x, z };
  };
  for (const j of js) {
    if (hydrants.length + bins.length >= max) break;
    const h = H(`${Math.round(j.x)},${Math.round(j.z)}`);
    const arms = j.arms.filter((a) => roads[a.ri].hw >= 2.5 && crossedWidth(roads, j, a) > 0);
    if (!arms.length) continue;
    if (region === 'na') {
      const a = arms[h % arms.length], side = (h >>> 4) % 2 ? 1 : -1;
      const q = place(j, a, crossingAt(roads, j, a) + CROSSWALK_W / 2 + 2, roads[a.ri].hw + 0.45, side);
      if (q) hydrants.push(q);
    }
    if (j.major) {
      const a = arms[(h >>> 8) % arms.length], side = (h >>> 12) % 2 ? 1 : -1;
      const q = place(j, a, crossingAt(roads, j, a) + CROSSWALK_W / 2 + 3.5, roads[a.ri].hw + SIDEWALK_W - 0.45, side);
      if (q) bins.push(q);
    }
  }
  return { hydrants, bins };
}

// Floodlights round the park, so it can be skated after dark: masts just outside its edge, about 30 m
// apart, reaching in. Most city skateparks have them and OpenStreetMap rarely says so; a park tagged
// lit=no keeps its dark. Never on a road, in a building or in front of a way in (ok says no there).
export function parkFloods(poly, { ok = () => true, lit = null, gap = 30, max = 10 } = {}) {
  if (lit === 'no' || !poly || poly.length < 3) return [];
  const n = poly.length, seg = [];
  let per = 0;
  for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n], L = Math.hypot(b.x - a.x, b.z - a.z); seg.push({ a, b, L, s: per }); per += L; }
  const count = Math.max(2, Math.min(max, Math.round(per / gap))), out = [];
  const at = (s) => {
    s = ((s % per) + per) % per;
    const q = seg.find((g) => s <= g.s + g.L) || seg[n - 1];
    if (q.L < 1e-6) return null;
    const t = (s - q.s) / q.L, dx = (q.b.x - q.a.x) / q.L, dz = (q.b.z - q.a.z) / q.L;
    const x = q.a.x + (q.b.x - q.a.x) * t, z = q.a.z + (q.b.z - q.a.z) * t;
    const k = pointInPoly(x - dz * 0.3, z + dx * 0.3, poly) ? 1 : -1;       // which side is in
    const ax = -dz * k, az = dx * k;
    return { x: x - ax * 1.3, z: z - az * 1.3, ax, az, h: 9, flood: true };
  };
  for (let i = 0; i < count; i++) {
    // the even spot first, then a little along the edge either way if something stands there
    for (const d of [0, 2, -2, 4, -4, 6, -6, 8, -8]) {
      const l = at((i + 0.5) * (per / count) + d);
      if (!l || pointInPoly(l.x, l.z, poly) || !ok(l.x, l.z) || out.some((q) => Math.hypot(q.x - l.x, q.z - l.z) < 9)) continue;
      out.push(l); break;
    }
  }
  return out;
}
