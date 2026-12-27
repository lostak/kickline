// Footpaths, cycle paths and promenades around a real park: taken from the vector tiles the game already
// downloads for the skyline (OpenMapTiles 'transportation', class path), so they cost no extra request and
// work for every park. Drawn as thin paving over the ground; people walk them (people.js). No DOM.
import { makeBlocker } from './canopy.js';
import { tileWays } from './surround.js';
import { SIDEWALK_W } from './streets.js';
import { streetNear } from './dressing.js';

export const PATH_LIFT = 0.035;                  // above the ground, under the streets
// what a tile path becomes: half its width and what it's made of
export function pathKind(p) {
  if (!p || p.class !== 'path' || p.brunnel || /^(steps|platform|corridor|bridleway)$/.test(p.subclass || '')) return null;
  const soft = p.surface === 'unpaved' || (p.subclass === 'path' && p.surface !== 'paved');
  const hw = p.subclass === 'pedestrian' ? 2 : p.subclass === 'cycleway' ? 1.4 : p.subclass === 'path' ? 0.8 : 1.1;
  return { hw, soft, bike: p.subclass === 'cycleway' };
}

// A sidewalk the map has as a path of its own, a few meters behind the one we lay at the curb: two of them side by side with a strip of grass between.
// Only one is walked on, so the path goes where it runs along the street. In a built-up street it stays: paving.js makes one wide sidewalk of the two.
// far: m from our sidewalk to the path's near edge; turn: how far from the street's direction it may run (sine); least: a shorter piece that is left over goes too
export const TWICE = { far: 5, turn: 0.3, least: 4, wall: 9, town: 0.35 };
export function onceWalked(paths, roads, buildings = []) {
  const near = streetNear(roads, SIDEWALK_W + TWICE.far + 3), wall = makeBlocker({ polys: buildings.filter((b) => !b.far && !(b.h0 > 0)).map((b) => b.pts) }), known = new Map(), out = [];
  // is this side of the street built up, so that everything from the curb to the walls is paved?
  const town = (r, side) => {
    const k = side > 0 ? 1 : 0; if (!known.has(r)) known.set(r, []); const K = known.get(r); if (K[k] !== undefined) return K[k]; let n = 0, hit = 0;
    for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 1) continue; const dx = (b.x - a.x) / l, dz = (b.z - a.z) / l; for (let s = 1.5; s < l; s += 4) { n++; for (let d = 1; d <= TWICE.wall; d += 1) if (wall(a.x + dx * s - dz * side * (r.hw + d), a.z + dz * s + dx * side * (r.hw + d))) { hit++; break; } } }
    return K[k] = hit >= n * TWICE.town;
  };
  for (const w of paths) {
    if (w.soft || w.bike) { out.push(w); continue; }
    const twice = w.pts.map((p, i) => {
      const e = near(p.x, p.z); if (!e || !e.r.walk || !(e.side > 0 ? e.r.walk.right : e.r.walk.left) || e.d - w.hw > e.r.hw + SIDEWALK_W + TWICE.far) return false;
      const a = w.pts[Math.max(0, i - 1)], b = w.pts[Math.min(w.pts.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return Math.abs((b.x - a.x) / l * e.dz - (b.z - a.z) / l * e.dx) < TWICE.turn && !town(e.r, e.side);
    });
    if (!twice.some(Boolean)) { out.push(w); continue; }
    let run = [], len = 0; const flush = () => { if (run.length > 1 && len > TWICE.least) out.push({ ...w, pts: run }); run = []; len = 0; };
    w.pts.forEach((p, i) => { if (twice[i]) return flush(); if (run.length) len += Math.hypot(p.x - run[run.length - 1].x, p.z - run[run.length - 1].z); run.push(p); }); flush();
  }
  return out;
}
// The paths near the park as [{ pts, hw, soft, bike }]: not in the park, buildings or water, and not where
// a street or its sidewalk already is (the tiles carry mapped sidewalks too).
export function footpaths(tiles, frame, { R, poly = null, buildings = [], roads = [], depth = () => -99, step = 2 }) {
  const wall = makeBlocker({ polys: [poly, ...buildings.map((b) => b.pts)].filter(Boolean) });
  const street = makeBlocker({ segs: roads.flatMap((r) => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, pad: r.hw + SIDEWALK_W + 0.5 }))) });
  const out = [], taken = new Set();
  for (const w of tileWays(tiles, frame, R, pathKind)) {
    let run = [], len = 0;
    const flush = () => { if (run.length > 1 && len > 6) out.push({ pts: run, hw: w.pick.hw, soft: w.pick.soft, bike: w.pick.bike }); run = []; len = 0; };
    const put = (x, z) => {
      if (Math.hypot(x, z) > R || wall(x, z) || street(x, z) || depth(x, z) > -0.4) return flush();
      const last = run[run.length - 1]; if (last) { const d = Math.hypot(x - last.x, z - last.z); if (d < 0.05) return; len += d; } run.push({ x, z });
    };
    for (let i = 0; i + 1 < w.pts.length; i++) {
      const a = w.pts[i], b = w.pts[i + 1], key = [a, b].map((p) => `${Math.round(p.x * 2)},${Math.round(p.z * 2)}`).sort().join('|');
      if (taken.has(key)) { flush(); continue; } taken.add(key);           // the same piece twice (a cycleway mapped on a footway)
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
  const pos = [], col = [], idx = [];
  for (const w of paths) {
    const n = w.pts.length, base = pos.length / 3, c = w.soft ? [0.43, 0.36, 0.265] : w.bike ? BIKEWAY[pave] || BIKEWAY[''] : [0.47, 0.455, 0.43], lift = PATH_LIFT + (w.soft ? 0 : w.bike ? 0.004 : 0.008);
    w.pts.forEach((p, i) => {
      const a = w.pts[Math.max(0, i - 1)], b = w.pts[Math.min(n - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, e0 = Math.hypot(p.x - a.x, p.z - a.z) || 1;
      const cos = i && i < n - 1 ? Math.max(0.5, Math.abs(((p.x - a.x) * dx + (p.z - a.z) * dz) / (e0 * l))) : 1, k = w.hw / cos;
      for (const s of [-1, 0, 1]) { const x = p.x - (dz / l) * k * s, z = p.z + (dx / l) * k * s; pos.push(x, y(x, z) + lift, z); col.push(c[0], c[1], c[2]); }
    });
    for (let i = 0; i < n - 1; i++) for (let s = 0; s < 2; s++) { const a = base + i * 3 + s, b = a + 3; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  return { pos, col, idx };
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
