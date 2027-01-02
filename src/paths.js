// Footpaths, cycle paths and promenades around a real park: taken from the vector tiles the game already
// downloads for the skyline (OpenMapTiles 'transportation', class path), so they cost no extra request and
// work for every park. Drawn as thin paving over the ground; people walk them (people.js). No DOM.
import { makeBlocker } from './canopy.js';
import { tileWays } from './surround.js';
import { SIDEWALK_W } from './streets.js';
import { streetNear } from './dressing.js';

export const PATH_LIFT = 0.035;                  // above the ground, under the streets
export const SLAB = 1.83;                        // m (6 ft) from joint to joint of a path poured of concrete
// How a path is laid, in its shader (q: pathMesh's `laid`): slabs with a joint between, no two poured alike, dirt along the edge; a trodden one is worn pale
// in the middle and the grass comes in from its sides
export const LAID_GLSL = `
vec3 kLaidPath(vec3 c, vec3 q, vec2 p) {
  float in_ = abs(q.z) - abs(q.x), px = fwidth(q.x) + 0.002;
  if (q.z > 0.0) {
    float n = q.y / ${SLAB}, d = (0.5 - abs(fract(n) - 0.5)) * ${SLAB}, pv = fwidth(q.y) + 0.002; c *= 0.95 + 0.1 * kH(vec2(floor(n), floor(q.z * 64.0)));
    c *= 1.0 - 0.5 * kFine(d, 0.007, pv) + 0.05 * kFine(d, 0.07, pv); return c * (1.0 - 0.28 * kFine(in_, 0.05, px + 0.03));
  }
  float r = kN(p * 1.9) * 0.6 + kN(p * 7.0) * 0.4, grown = smoothstep(0.45, 0.0, in_ - 0.4 * r + 0.08); c *= 1.0 + 0.14 * smoothstep(0.1, 0.6, in_);
  return mix(c, vec3(0.15, 0.185, 0.07) * (0.8 + 0.5 * r), grown * 0.85);
}
`;
// what a tile path becomes: half its width and what it's made of
export function pathKind(p) {
  if (!p || p.class !== 'path' || p.brunnel || /^(platform|corridor|bridleway)$/.test(p.subclass || '') || (p.subclass === 'steps' && p.layer > 0)) return null;
  const soft = p.surface === 'unpaved' || (p.subclass === 'path' && p.surface !== 'paved');
  const hw = p.subclass === 'pedestrian' ? 2 : p.subclass === 'cycleway' ? 1.4 : p.subclass === 'path' ? 0.8 : p.subclass === 'steps' ? 1.2 : 1.1;
  return { hw, soft, bike: p.subclass === 'cycleway', ...(p.subclass === 'steps' && { stair: true }) };
}
// A flight of steps between two paths: paved as they are, with the edge of every tread. Without it the path broke off at the top of the stairs and began again below
export const TREAD = { deep: 0.36, edge: 0.055, up: 0.006 };      // m: a tread, the shade under its nose; over the path

// A sidewalk the map has as a path of its own, a few meters behind the one we lay at the curb: two of them side by side with a strip of grass between.
// Only one is walked on, so the path goes where it runs along the street. In a built-up street it stays: paving.js makes one wide sidewalk of the two.
// far: m from our sidewalk to the path's near edge; turn: how far from the street's direction it may run (sine); least: a shorter piece that is left over goes too
// long: m that the stretch beside the street must have, all its pieces together: a path in a park that only comes near the street for a few steps is no sidewalk
// The last steps: a path that is cut at a street goes on to the sidewalk, or to the curb where there is none, instead of ending in the grass.
// most: m it may have to go; under: m it reaches in below the edge, so that no line of grass shows; along: the least sine of its angle to the street
export const REACH = { most: 6, under: 0.3, along: 0.3 };
const paved = (e) => e.r.hw + (!e.r.walk || (e.side > 0 ? e.r.walk.right : e.r.walk.left) ? SIDEWALK_W : 0);
// straight across from p to the paved edge of the street beside it, or null: a wall in between, too far
function across(p, near, wall) {
  const e = near(p.x, p.z); if (!e || e.d < 0.05) return null; const to = paved(e) - REACH.under, go = e.d - to; if (go < 0.05 || go > REACH.most) return null;
  const ux = (p.x - e.x) / e.d, uz = (p.z - e.z) / e.d; for (let d = 0.5; d < go; d += 0.5) if (wall(p.x - ux * d, p.z - uz * d)) return null;
  return { x: e.x + ux * to, z: e.z + uz * to };
}
export const TWICE = { far: 5, turn: 0.3, least: 4, long: 30, wall: 9, town: 0.35 };
export function onceWalked(paths, roads, buildings = []) {
  const near = streetNear(roads, SIDEWALK_W + TWICE.far + 3), wall = makeBlocker({ polys: buildings.filter((b) => !b.far && !(b.h0 > 0)).map((b) => b.pts) }), known = new Map(), out = [], gone = new Set(), key = (p) => `${Math.round(p.x * 4)},${Math.round(p.z * 4)}`;
  // is this side of the street built up, so that everything from the curb to the walls is paved?
  const town = (r, side) => {
    const k = side > 0 ? 1 : 0; if (!known.has(r)) known.set(r, []); const K = known.get(r); if (K[k] !== undefined) return K[k]; let n = 0, hit = 0;
    for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 1) continue; const dx = (b.x - a.x) / l, dz = (b.z - a.z) / l; for (let s = 1.5; s < l; s += 4) { n++; for (let d = 1; d <= TWICE.wall; d += 1) if (wall(a.x + dx * s - dz * side * (r.hw + d), a.z + dz * s + dx * side * (r.hw + d))) { hit++; break; } } }
    return K[k] = hit >= n * TWICE.town;
  };
  const marks = paths.map((w) => (w.soft || w.bike ? null : w.pts.map((p, i) => {
      const e = near(p.x, p.z); if (!e || !e.r.walk || !(e.side > 0 ? e.r.walk.right : e.r.walk.left) || e.d - w.hw > e.r.hw + SIDEWALK_W + TWICE.far) return false;
      const a = w.pts[Math.max(0, i - 1)], b = w.pts[Math.min(w.pts.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return Math.abs((b.x - a.x) / l * e.dz - (b.z - a.z) / l * e.dx) < TWICE.turn && !town(e.r, e.side);
    })));
  // the map cuts a sidewalk at every crossing: pieces that touch are one stretch
  const runs = [], at = new Map(), root = (r) => { while (r.up) r = r.up; return r; };
  marks.forEach((m, wi) => { if (m) for (let i = 0; i < m.length; i++) if (m[i]) { const P = paths[wi].pts, r = { m, a: i, len: 0, up: null, keys: [] }; for (; i < m.length && m[i]; i++) { if (i > r.a) r.len += Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z); r.keys.push(key(P[i])); } r.b = i; runs.push(r); } });
  for (const r of runs) for (const k of r.keys) { const o = at.get(k); if (!o) { at.set(k, r); continue; } const x = root(o), y = root(r); if (x !== y) { y.up = x; x.len += y.len; } }
  const brief = runs.filter((r) => root(r).len < TWICE.long); for (const r of brief) r.m.fill(false, r.a, r.b);
  for (let wi = 0; wi < paths.length; wi++) {
    const w = paths[wi], twice = marks[wi];
    if (!twice || !twice.some(Boolean)) { out.push(w); continue; }
    w.pts.forEach((p, i) => { if (twice[i]) gone.add(key(p)); });
    let run = [], len = 0; const flush = () => { if (run.length > 1 && len > TWICE.least) out.push({ ...w, pts: run }); run = []; len = 0; };
    w.pts.forEach((p, i) => { if (twice[i]) { if (run.length) run.push(p); return flush(); } if (!run.length && i) run.push(w.pts[i - 1]); if (run.length) len += Math.hypot(p.x - run[run.length - 1].x, p.z - run[run.length - 1].z); run.push(p); }); flush();
  }
  // what met the part that went (or is what's left of it) now meets our sidewalk; where several did, once
  if (gone.size) { const made = new Set(); for (const w of out) for (const last of [false, true]) { const p = last ? w.pts[w.pts.length - 1] : w.pts[0], k = key(p); if (!gone.has(k) || made.has(k)) continue; const q = across(p, near, wall); if (!q) continue; made.add(k); w.pts = last ? [...w.pts, q] : [q, ...w.pts]; } }
  return out;
}
// The paths near the park as [{ pts, hw, soft, bike }]: not in the park, buildings or water, and not where
// a street or its sidewalk already is (the tiles carry mapped sidewalks too).
export function footpaths(tiles, frame, { R, poly = null, buildings = [], roads = [], depth = () => -99, step = 2, stairs = [] }) {      // stairs: flights that are built already (bridges.js), [[{ x, z }]]
  const wall = makeBlocker({ polys: [poly, ...buildings.filter((b) => !(b.h0 > 2.2)).map((b) => b.pts)].filter(Boolean) }), built = makeBlocker({ segs: stairs.flatMap((l) => l.slice(1).map((b, i) => ({ a: l[i], b, pad: 1.5 }))) });
  const street = makeBlocker({ segs: roads.flatMap((r) => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, pad: r.hw + SIDEWALK_W + 0.5 }))) }), near = streetNear(roads, SIDEWALK_W + 3);
  // from a (free) toward b (on the street): where the paving begins, if the path comes at the street and doesn't run along it
  const meet = (a, b) => {
    const l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 1e-6) return null; const dx = (b.x - a.x) / l, dz = (b.z - a.z) / l;
    for (let d = 0.1; d <= REACH.most; d += 0.1) {
      const x = a.x + dx * d, z = a.z + dz * d, e = near(x, z); if (wall(x, z) || depth(x, z) > -0.4) return null;
      if (e && e.d <= paved(e) - REACH.under + 0.05) return Math.abs(dx * e.dz - dz * e.dx) >= REACH.along ? { x, z } : null;
    }
    return null;
  };
  const out = [], taken = new Set();
  for (const w of tileWays(tiles, frame, R, pathKind)) {
    if (w.pick.stair && stairs.length && w.pts.some((b, i) => i && built((w.pts[i - 1].x + b.x) / 2, (w.pts[i - 1].z + b.z) / 2))) continue;
    let run = [], len = 0, was = null, met = 0;      // was: the point before, when it was on a street; met: ends of this piece that meet paving
    const flush = () => { if (run.length > 1 && (len > 6 || met > 1 || w.pick.stair && len > 1)) out.push({ pts: run, ...w.pick }); run = []; len = met = 0; };
    const put = (x, z) => {
      if (Math.hypot(x, z) > R || wall(x, z) || depth(x, z) > -0.4) { was = null; return flush(); }
      if (street(x, z)) { const q = run.length && meet(run[run.length - 1], { x, z }); if (q) { met++; run.push(q); } was = { x, z }; return flush(); }
      if (was && !run.length) { const q = meet({ x, z }, was); if (q) { met++; run.push(q); } } was = null;
      const last = run[run.length - 1]; if (last) { const d = Math.hypot(x - last.x, z - last.z); if (d < 0.05) return; len += d; } run.push({ x, z });
    };
    for (let i = 0; i + 1 < w.pts.length; i++) {
      const a = w.pts[i], b = w.pts[i + 1], key = [a, b].map((p) => `${Math.round(p.x * 2)},${Math.round(p.z * 2)}`).sort().join('|');
      if (taken.has(key)) { flush(); was = null; continue; } taken.add(key);           // the same piece twice (a cycleway mapped on a footway)
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / step)); for (let k = i && run.length ? 1 : 0; k <= n; k++) put(a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n);
    }
    flush();
  }
  return onceWalked(out, roads, buildings);
}

// Pieces between the points where paths meet, so a walker can turn off at each.
export function pathPieces(paths) {
  const seen = new Map(), key = (p) => `${Math.round(p.x * 4)},${Math.round(p.z * 4)}`;
  for (const w of paths) for (const p of w.pts) seen.set(key(p), (seen.get(key(p)) || 0) + 1);
  const out = [];
  for (const w of paths) { let run = [w.pts[0]]; for (let i = 1; i < w.pts.length; i++) { run.push(w.pts[i]); if (i < w.pts.length - 1 && seen.get(key(w.pts[i])) > 1) { out.push({ ...w, pts: run }); run = [w.pts[i]]; } } if (run.length > 1) out.push({ ...w, pts: run }); }
  return out;
}

// a bike path's own color, by localpave.js paveOf: red asphalt in Holland, red pavers in Berlin
export const BIKEWAY = { tegels: [0.27, 0.115, 0.095], berlin: [0.30, 0.17, 0.14], '': [0.25, 0.25, 0.26] };
// Ribbons following the ground: { pos, col, idx }, three points across so they bend with a side slope.
export function pathMesh(paths, y, pave = null) {
  const pos = [], col = [], idx = [], laid = [];
  for (const w of paths) {
    const n = w.pts.length, mark = w.soft ? -w.hw : w.bike || w.stair ? 0 : w.hw; let v = 0;
    const base = pos.length / 3, c = w.soft ? [0.43, 0.36, 0.265] : w.bike ? BIKEWAY[pave] || BIKEWAY[''] : [0.47, 0.455, 0.43], lift = PATH_LIFT + (w.soft ? 0 : w.bike ? 0.004 : 0.008);
    w.pts.forEach((p, i) => {
      const a = w.pts[Math.max(0, i - 1)], b = w.pts[Math.min(n - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, e0 = Math.hypot(p.x - a.x, p.z - a.z) || 1; if (i) v += Math.hypot(p.x - a.x, p.z - a.z);
      const cos = i && i < n - 1 ? Math.max(0.5, Math.abs(((p.x - a.x) * dx + (p.z - a.z) * dz) / (e0 * l))) : 1, k = w.hw / cos;
      for (const s of [-1, 0, 1]) { const x = p.x - (dz / l) * k * s, z = p.z + (dx / l) * k * s; pos.push(x, y(x, z) + lift, z); col.push(c[0], c[1], c[2]); laid.push(w.hw * s, v, mark); }
    });
    for (let i = 0; i < n - 1; i++) for (let s = 0; s < 2; s++) { const a = base + i * 3 + s, b = a + 3; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  // the treads of a flight: a dark line under the nose of each
  for (const w of paths) if (w.stair) for (let i = 1, s = 0, next = TREAD.deep; i < w.pts.length; i++) {
    const a = w.pts[i - 1], b = w.pts[i], l = Math.hypot(b.x - a.x, b.z - a.z) || 1e-9, tx = (b.x - a.x) / l, tz = (b.z - a.z) / l;
    for (; next < s + l; next += TREAD.deep) { const base = pos.length / 3; for (const e of [-0.5, 0.5]) for (const o of [-1, 1]) { const d = next - s + e * TREAD.edge, x = a.x + tx * d - tz * o * w.hw, z = a.z + tz * d + tx * o * w.hw; pos.push(x, y(x, z) + PATH_LIFT + 0.008 + TREAD.up, z); col.push(0.2, 0.19, 0.18); laid.push(0, 0, 0); } idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2); }
    s += l;
  }
  return { pos, col, idx, laid };
}

// Where a tree (or anything standing) goes when the paving runs through it: out to the path's edge, on the
// side it's on. The map has the trees right; how wide a path is, is a guess. (x, z) → { x, z } or null (fine).
export function besidePaths(paths, gap = 0.45) {
  const cell = 6, grid = new Map(), K = (x, z) => Math.floor(x / cell) * 65536 + Math.floor(z / cell);
  for (const w of paths || []) for (let i = 1; i < w.pts.length; i++) {
    const a = w.pts[i - 1], b = w.pts[i], pad = w.hw + gap, seen = new Set();
    for (let x = Math.min(a.x, b.x) - pad; x < Math.max(a.x, b.x) + pad + cell; x += cell) for (let z = Math.min(a.z, b.z) - pad; z < Math.max(a.z, b.z) + pad + cell; z += cell) { const k = K(x, z); if (!seen.has(k)) { seen.add(k); if (!grid.has(k)) grid.set(k, []); grid.get(k).push({ a, b, pad }); } }
  }
  const worst = (x, z) => {
    let best = null;
    for (const { a, b, pad } of grid.get(K(x, z)) || []) {
      const ex = b.x - a.x, ez = b.z - a.z, l = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / l)), nx = x - a.x - ex * t, nz = z - a.z - ez * t, d = Math.hypot(nx, nz), over = pad - d;
      if (over > 1e-6 && (!best || over > best.over)) best = d > 0.02 ? { over, x: nx / d, z: nz / d } : { over, x: -ez / Math.sqrt(l), z: ex / Math.sqrt(l) };
    }
    return best;
  };
  return (x, z) => {
    let p = { x, z }, moved = false;
    for (let i = 0; i < 6; i++) { const o = worst(p.x, p.z); if (!o) return moved ? p : null; p = { x: p.x + o.x * o.over, z: p.z + o.z * o.over }; moved = true; }
    return p;
  };
}
