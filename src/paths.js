// Footpaths, cycle paths and promenades around a real park: taken from the vector tiles the game already
// downloads for the skyline (OpenMapTiles 'transportation', class path), so they cost no extra request and
// work for every park. Drawn as thin paving over the ground; people walk them (people.js). No DOM, no three.
import { makeBlocker } from './canopy.js';
import { tileWays } from './surround.js';
import { SIDEWALK_W } from './streets.js';

export const PATH_LIFT = 0.035;                  // above the ground, under the streets
// what a tile path becomes: half its width and what it's made of
export function pathKind(p) {
  if (!p || p.class !== 'path' || p.brunnel || /^(steps|platform|corridor|bridleway)$/.test(p.subclass || '')) return null;
  const soft = p.surface === 'unpaved' || (p.subclass === 'path' && p.surface !== 'paved');
  const hw = p.subclass === 'pedestrian' ? 2 : p.subclass === 'cycleway' ? 1.4 : p.subclass === 'path' ? 0.8 : 1.1;
  return { hw, soft, bike: p.subclass === 'cycleway' };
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
  return out;
}

// Pieces between the points where paths meet, so a walker can turn off at each.
export function pathPieces(paths) {
  const seen = new Map(), key = (p) => `${Math.round(p.x * 4)},${Math.round(p.z * 4)}`;
  for (const w of paths) for (const p of w.pts) seen.set(key(p), (seen.get(key(p)) || 0) + 1);
  const out = [];
  for (const w of paths) { let run = [w.pts[0]]; for (let i = 1; i < w.pts.length; i++) { run.push(w.pts[i]); if (i < w.pts.length - 1 && seen.get(key(w.pts[i])) > 1) { out.push({ ...w, pts: run }); run = [w.pts[i]]; } } if (run.length > 1) out.push({ ...w, pts: run }); }
  return out;
}

// Ribbons following the ground: { pos, col, idx }, three points across so they bend with a side slope.
export function pathMesh(paths, y) {
  const pos = [], col = [], idx = [];
  for (const w of paths) {
    const n = w.pts.length, base = pos.length / 3, c = w.soft ? [0.52, 0.45, 0.34] : w.bike ? [0.3, 0.3, 0.31] : [0.6, 0.585, 0.555], lift = PATH_LIFT + (w.soft ? 0 : w.bike ? 0.004 : 0.008);
    w.pts.forEach((p, i) => {
      const a = w.pts[Math.max(0, i - 1)], b = w.pts[Math.min(n - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, e0 = Math.hypot(p.x - a.x, p.z - a.z) || 1;
      const cos = i && i < n - 1 ? Math.max(0.5, Math.abs(((p.x - a.x) * dx + (p.z - a.z) * dz) / (e0 * l))) : 1, k = w.hw / cos;
      for (const s of [-1, 0, 1]) { const x = p.x - (dz / l) * k * s, z = p.z + (dx / l) * k * s; pos.push(x, y(x, z) + lift, z); col.push(c[0], c[1], c[2]); }
    });
    for (let i = 0; i < n - 1; i++) for (let s = 0; s < 2; s++) { const a = base + i * 3 + s, b = a + 3; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  return { pos, col, idx };
}
