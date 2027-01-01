// The neighbourhood past the roamable circle: real building footprints and heights from OpenFreeMap
// vector tiles (OpenStreetMap data, free, no key), out to about a kilometre. Scenery only, no collision.
import { decode, ringArea } from './mvt.js';
import { climateOf, guessHeight } from './region.js';
import { lonToPx, latToPx, pxToLon, pxToLat } from './geo.js';

export const TILEJSON = 'https://tiles.openfreemap.org/planet';
export const SURROUND_ATTRIBUTION = 'OpenFreeMap';
const Z = 14;
const PALETTE = ['#d9d3c6', '#c9b9a4', '#b9a18b', '#aaa9a4', '#e3dccf', '#a2826c', '#c3c8cd', '#cfc7b8', '#b5b0a6', '#9da6ad'];

// z14 tiles covering a square of half-size R metres around the frame origin
export function tilesFor(frame, R, z = Z) {
  const pts = [frame.toGeo(-R, -R), frame.toGeo(R, -R), frame.toGeo(-R, R), frame.toGeo(R, R)];
  const xs = pts.map((p) => Math.floor(lonToPx(p.lon, z) / 256)), ys = pts.map((p) => Math.floor(latToPx(p.lat, z) / 256));
  const out = [];
  for (let x = Math.min(...xs); x <= Math.max(...xs); x++) for (let y = Math.min(...ys); y <= Math.max(...ys); y++) out.push({ z, x, y });
  return out;
}

const hash = (n) => { let h = (n * 2654435761) >>> 0; h ^= h >>> 15; return h >>> 0; };
function polyAreaXZ(p) { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j].x * p[i].z - p[i].x * p[j].z; return Math.abs(a) / 2; }

// Pure: decoded tiles -> buildings in the local frame.
// skip(cx, cz) says which footprints the level already has (with collision). max caps the count, nearest first.
// more: outlines of houses the map doesn't have (morehouses.js), [{ geometry, height }].
export function surroundFromTiles(tiles, frame, { R, skip = () => false, max = 6000, more = [] }) {
  const list = [], mid = frame.toGeo(0, 0), climate = climateOf(mid.lat, mid.lon);
  const add = (pts, h, h0, color) => {
    const area = polyAreaXZ(pts); if (area < 12) return;
    let cx = 0, cz = 0; for (const p of pts) { cx += p.x; cz += p.z; } cx /= pts.length; cz /= pts.length;
    const d = Math.hypot(cx, cz);
    if (d > R || skip(cx, cz)) return;
    if (d > R * 0.6 && area < 40 && h < 8) return;                  // far sheds and garages: not worth the triangles
    const id = hash(Math.round(cx * 7) ^ Math.round(cz * 13) * 31);
    const own = typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) && color.toLowerCase() !== '#000000', colour = own ? color : PALETTE[id % PALETTE.length];
    const tall = h === 5 && !h0 ? guessHeight(area < 40 ? 'shed' : 'yes', area, id, climate) : h;       // (5 m is what the tiles say when nobody has measured it)
    list.push({ pts, h: Math.min(400, tall), h0: Math.min(h0, h - 1), colour, own, d, id });
  };
  for (const t of tiles) {
    const L = t.layers && t.layers.building; if (!L) continue;
    const E = L.extent;
    for (const f of L.features) {
      if (f.type !== 3 || f.props.hide_3d) continue;
      const h = +f.props.render_height || 0, h0 = +f.props.render_min_height || 0;
      if (h <= 0) continue;
      let sign = 0;
      for (const r of f.rings) {
        const a = ringArea(r); if (!sign) sign = Math.sign(a) || 1;
        if (Math.sign(a) !== sign || r.length < 4) continue;          // holes: skipped (courtyards stay roofed)
        const pts = [];
        for (const [x, y] of r) {
          const cx = Math.min(E, Math.max(0, x)), cy = Math.min(E, Math.max(0, y));   // clip the tile buffer
          const px = (t.x + cx / E) * 256, py = (t.y + cy / E) * 256;
          pts.push(frame.toLocal(pxToLat(py, t.z), pxToLon(px, t.z)));
        }
        if (pts.length > 2 && pts[0].x === pts[pts.length - 1].x && pts[0].z === pts[pts.length - 1].z) pts.pop();
        if (pts.length < 3) continue;
        add(pts, h, h0, f.props.colour);
      }
    }
  }
  for (const m of more) add(m.geometry.slice(0, -1).map((g) => frame.toLocal(g.lat, g.lon)), m.height || 5, 0, null);
  list.sort((a, b) => a.d - b.d);
  return settle(list).slice(0, max);
}
/** Upper parts of towers that nothing stands under (the map knows the part and forgot what carries it) go down to what there is, or to the street.
    list: nearest first. A tower's part that hangs 60 m up in the air is seen from everywhere */
export const SETTLE = { from: 9, slack: 3, held: 0.25, tall: 25, over: 4 };      // (tall, over: a tower this high and so much higher than the house it stands in begins on its roof, as near the park: podium.js)
export function settle(list) {
  const S = SETTLE, C = 40, cells = new Map(), key = (x, z) => Math.floor(x / C) * 4096 + Math.floor(z / C), box = new Float64Array(list.length * 4);
  // (which houses are where, or every tower would be held against every house of the town)
  const mine = list.filter((b) => b.h0 > S.from || (!(b.h0 > 0) && b.h > S.tall)); if (!mine.length) return list;
  const want = new Set(), spots = mine.map((b) => {
    let cx = 0, cz = 0; for (const p of b.pts) { cx += p.x; cz += p.z; } cx /= b.pts.length; cz /= b.pts.length;
    const tower = !(b.h0 > 0), pull = tower ? 0.03 : 0.2, at = [{ x: cx, z: cz }, ...b.pts.map((p) => ({ x: p.x + (cx - p.x) * pull, z: p.z + (cz - p.z) * pull }))]; for (const p of at) want.add(key(p.x, p.z)); return { b, at, tower };
  });
  list.forEach((o, n) => {
    if (!(o.h > 0)) return; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const p of o.pts) { if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.z < z0) z0 = p.z; if (p.z > z1) z1 = p.z; } box.set([x0, x1, z0, z1], n * 4);
    for (let x = Math.floor(x0 / C); x <= Math.floor(x1 / C); x++) for (let z = Math.floor(z0 / C); z <= Math.floor(z1 / C); z++) { const k = x * 4096 + z; if (want.has(k)) { const l = cells.get(k); if (l) l.push(n); else cells.set(k, [n]); } }
  });
  // how high what stands at (x, z) under a part of b is
  const under = ({ x, z }, b, tower) => {
    let top = 0; for (const n of cells.get(key(x, z)) || []) { const o = list[n], i = n * 4; if (o === b || o.h <= top || x < box[i] || x > box[i + 1] || z < box[i + 2] || z > box[i + 3] || (tower ? o.h0 > 0 || o.h > b.h - S.over : o.h0 >= b.h0)) continue; if (inside(x, z, o.pts)) top = o.h; } return top;
  };
  for (const { b, at, tower } of spots) {
    if (tower) { let lo = Infinity; for (const p of at) { lo = Math.min(lo, under(p, b, true)); if (!(lo > S.over)) break; } if (lo > S.over) b.h0 = lo; continue; }
    let held = 0, hi = 0; for (const p of at) { const t = under(p, b, false); if (t >= b.h0 - S.slack) held++; hi = Math.max(hi, t); }
    if (held < at.length * S.held) b.h0 = Math.max(0, Math.min(b.h0, hi - 1));
  }
  return list;
}

// Trees scattered inside mapped woods and parks (OpenMapTiles landcover/landuse/park layers), deterministic.
const GREEN = (layer, p) => {
  if (layer === 'landcover') return p.class === 'wood' ? 1 / 180 : p.class === 'grass' && /park|garden|recreation|village_green/.test(p.subclass || '') ? 1 / 700 : 0;
  if (layer === 'landuse') return /park|cemetery/.test(p.class || '') ? 1 / 700 : 0;
  if (layer === 'park') return 1 / 900;
  return 0;
};
// The parks, lawns and woods of the map within R metres, for the trees in a winter photo (canopy.js): [[{ x, z }]]
export function greensFromTiles(tiles, frame, R) {
  const out = [];
  for (const t of tiles || []) for (const name of ['landcover', 'landuse']) {
    const L = t.layers && t.layers[name]; if (!L) continue; const E = L.extent;
    for (const f of L.features) {
      if (f.type !== 3 || !(name === 'landcover' ? /^(wood|grass)$/.test(f.props.class || '') && !/golf|farm|meadow/.test(f.props.subclass || '') : /^cemetery$/.test(f.props.class || ''))) continue;
      let sign = 0;
      for (const r of f.rings) {
        const a = ringArea(r); if (!sign) sign = Math.sign(a) || 1; if (Math.sign(a) !== sign || r.length < 4) continue;
        const pts = r.map(([x, y]) => frame.toLocal(pxToLat((t.y + y / E) * 256, t.z), pxToLon((t.x + x / E) * 256, t.z)));
        if (Math.min(...pts.map((p) => p.x)) < R && Math.max(...pts.map((p) => p.x)) > -R && Math.min(...pts.map((p) => p.z)) < R && Math.max(...pts.map((p) => p.z)) > -R) out.push(pts);
      }
    }
  }
  return out;
}
function inside(x, z, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) c = !c;
  }
  return c;
}
export function sandsFromTiles(tiles, frame, R) {
  const out = []; for (const t of tiles || []) { const L = t.layers && t.layers.landcover; if (L) for (const f of L.features) if (f.type === 3 && f.props.class === 'sand') for (const r of f.rings) if (r.length > 3) {
    const pts = r.map(([x, y]) => frame.toLocal(pxToLat((t.y + y / L.extent) * 256, t.z), pxToLon((t.x + x / L.extent) * 256, t.z))), xs = pts.map((p) => p.x), zs = pts.map((p) => p.z), q = { pts, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; if (q.x0 < R && q.x1 > -R && q.z0 < R && q.z1 > -R) out.push(q);
  } }
  return out;
}
export function treesFromTiles(tiles, frame, { R, skip = () => false, max = 3000 }) {
  const out = [];
  let seed = 1;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const sand = sandsFromTiles(tiles, frame, R), onSand = (x, z) => sand.some((q) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && inside(x, z, q.pts));      // (a park may take in its beach, and no oak stands on that)
  for (const t of tiles) for (const [name, L] of Object.entries(t.layers || {})) {
    if (!['landcover', 'landuse', 'park'].includes(name)) continue;
    const E = L.extent;
    for (const f of L.features) {
      const dens = f.type === 3 ? GREEN(name, f.props) : 0;
      if (!dens) continue;
      const r0 = f.rings[0]; if (!r0 || r0.length < 4) continue;
      const poly = r0.map(([x, y]) => {
        const cx = Math.min(E, Math.max(0, x)), cy = Math.min(E, Math.max(0, y));
        return frame.toLocal(pxToLat((t.y + cy / E) * 256, t.z), pxToLon((t.x + cx / E) * 256, t.z));
      });
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const p of poly) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
      x0 = Math.max(x0, -R); x1 = Math.min(x1, R); z0 = Math.max(z0, -R); z1 = Math.min(z1, R);
      if (x0 >= x1 || z0 >= z1) continue;
      const area = (x1 - x0) * (z1 - z0), n = Math.min(4000, Math.round(area * dens));
      seed = (Math.abs(Math.round(x0 * 13 + z0 * 7)) % 2147483646) + 1;
      for (let i = 0; i < n; i++) {
        const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0);
        if (Math.hypot(x, z) > R || skip(x, z) || !inside(x, z, poly) || onSand(x, z)) continue;
        out.push({ x, z, k: 0.7 + rnd() * 0.8 });
      }
    }
  }
  out.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  return out.slice(0, max);
}

let tpl = null;
async function tileTemplate(signal) {
  if (tpl) return tpl;
  if (asked) { await asked; if (tpl) return tpl; }
  const j = await fetchT(TILEJSON, signal, 8000).then((r) => r.json());
  tpl = j.tiles[0];
  return tpl;
}
// Where the map's tiles are, asked for before it is known which: a round trip less, and the line to their server is open
let asked = null;
export function warmTiles() { if (!tpl && !asked) asked = tileTemplate().catch(() => null).then(() => { asked = null; }); }
async function fetchT(url, signal, ms) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  const stop = () => c.abort(); if (signal) signal.addEventListener('abort', stop);
  try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error('http ' + r.status); return r; }
  finally { clearTimeout(t); if (signal) signal.removeEventListener('abort', stop); }
}

export async function loadSurround(frame, { R = 1200, skip, treeSkip, max, signal } = {}) {
  return surroundFrom(await fetchSurroundTiles(frame, R, signal), frame, { R, skip, treeSkip, max });
}
// The two halves of loadSurround, so the tiles can download while other data is still on its way and
// be turned into buildings once the level knows what it already has (skip).
export async function fetchSurroundTiles(frame, R, signal) {
  const t = await tileTemplate(signal);
  return Promise.all(tilesFor(frame, R).map(async (k) => {
    try {
      // (lost once, asked for once more: without it a whole district has no houses. Not after a long wait)
      const at = Date.now(), get = async () => (await fetchT(t.replace('{z}', k.z).replace('{x}', k.x).replace('{y}', k.y), signal, 15000)).arrayBuffer();
      const buf = await get().catch(async (e) => { if ((signal && signal.aborted) || Date.now() - at > 5000) throw e; await new Promise((r) => setTimeout(r, 350)); return get(); });
      return { ...k, layers: decode(buf, ['building', 'landcover', 'landuse', 'park', 'transportation', 'water', 'poi']) };
    } catch (e) { if (signal && signal.aborted) throw e; return { ...k, layers: {} }; }
  }));
}
export function surroundFrom(tiles, frame, { R = 1200, skip, treeSkip, max, more } = {}) {
  const buildings = surroundFromTiles(tiles, frame, { R, skip, max, more });
  const trees = treesFromTiles(tiles, frame, { R, skip: treeSkip || (() => false), max: Math.round((max || 6000) / 2) });
  return buildings.length || trees.length ? { buildings, trees, R } : null;
}

// Streets from the vector tiles, as OpenStreetMap-like ways, for when the map server is too slow to send
// them: same centrelines (OpenMapTiles 'transportation' layer is OSM's highways), road class -> highway,
// one-way and bridges/tunnels kept. Lines are clipped to their own tile, so neighbours don't overlap.
const TILE_HIGHWAY = { trunk: 'trunk', primary: 'primary', secondary: 'secondary', tertiary: 'tertiary', minor: 'residential', service: 'service' };
function clipSeg(a, b, E) {
  let t0 = 0, t1 = 1;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  for (const [p, q] of [[-dx, a[0]], [dx, E - a[0]], [-dy, a[1]], [dy, E - a[1]]]) {
    if (p === 0) { if (q < 0) return null; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
  }
  return [[a[0] + dx * t0, a[1] + dy * t0], [a[0] + dx * t1, a[1] + dy * t1]];
}
function segToOrigin(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz;
  const t = L ? Math.max(0, Math.min(1, -(a.x * dx + a.z * dz) / L)) : 0;
  return Math.hypot(a.x + dx * t, a.z + dz * t);
}
// Lines of the transportation layer near the origin, clipped to their own tile: `pick(props)` says which, and
// what to keep about them. Returns [{ pick, pts (local metres), geometry (lat/lon) }].
export function tileWays(tiles, frame, R, pick) {
  const out = [];
  for (const t of tiles) {
    const L = t.layers && t.layers.transportation; if (!L) continue;
    const E = L.extent;
    const geo = (x, y) => { const px = (t.x + x / E) * 256, py = (t.y + y / E) * 256; return { lat: pxToLat(py, t.z), lon: pxToLon(px, t.z) }; };
    for (const f of L.features) {
      const got = f.type === 2 ? pick(f.props) : null; if (!got) continue;
      for (const line of f.rings) {
        let run = [];
        const flush = () => {
          if (run.length > 1) {
            const pts = run.map(([x, y]) => { const g = geo(x, y); return frame.toLocal(g.lat, g.lon); });
            if (pts.some((p, i) => i && segToOrigin(pts[i - 1], p) < R)) out.push({ pick: got, pts, geometry: run.map(([x, y]) => geo(x, y)) });
          }
          run = [];
        };
        for (let i = 0; i < line.length - 1; i++) {
          const c = clipSeg(line[i], line[i + 1], E);
          if (!c) { flush(); continue; }
          const last = run[run.length - 1];
          if (!last || Math.abs(last[0] - c[0][0]) > 1e-6 || Math.abs(last[1] - c[0][1]) > 1e-6) { flush(); run.push(c[0]); }
          run.push(c[1]);
        }
        flush();
      }
    }
  }
  return out;
}
export function roadsFromTiles(tiles, frame, R) {
  let id = 8e12;
  return tileWays(tiles, frame, R, (p) => {
    const hw = TILE_HIGHWAY[p.class]; if (!hw || p.ramp) return null;
    const tags = { highway: hw, source: 'tiles', ...(hw === 'service' && p.service && { service: p.service }) };
    if (p.brunnel === 'bridge' || p.brunnel === 'tunnel') tags[p.brunnel] = 'yes';
    if (p.oneway === 1) tags.oneway = 'yes'; else if (p.oneway === -1) tags.oneway = '-1';
    return tags;
  }).map((w) => ({ type: 'way', id: id++, tags: w.pick, geometry: w.geometry }));
}
// The beaches of the map within R metres: [[{ x, z }]], outlines only (a tile's edge cuts them: beach.js asks for each place once)
export function beachesFromTiles(tiles, frame, R) {
  const out = []; for (const t of tiles || []) {
    const L = t.layers && t.layers.landcover; if (!L) continue; const E = L.extent; for (const f of L.features) {
      if (f.type !== 3 || f.props.class !== 'sand' || f.props.subclass !== 'beach') continue; let sign = 0;
      for (const r of f.rings) {
        const a = ringArea(r); if (!sign) sign = Math.sign(a) || 1; if (Math.sign(a) !== sign || r.length < 4) continue; const pts = r.map(([x, y]) => frame.toLocal(pxToLat((t.y + y / E) * 256, t.z), pxToLon((t.x + x / E) * 256, t.z)));
        const X = pts.map((p) => p.x), Z = pts.map((p) => p.z); if (Math.min(...X) < R && Math.max(...X) > -R && Math.min(...Z) < R && Math.max(...Z) > -R) out.push(pts);
      }
    }
  } return out;
}
