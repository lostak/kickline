// A real place without a signal: what the game asks the net for while it opens a park, kept in one file next to the game (data/packs/<id>.json,
// made by scripts/packs.mjs): the lie of the land near and far, and the map round it. The park itself and what stands near it is in data/places
// (baked.js) already; the ground is painted from the map (landpaint.js), as there is no photo in it. For the offline app. Tested: packs.accuracy.test.js.
import { makeGrid, makeFrame } from './geo.js';

export const PACK = { v: 1, R: 1320, shops: 450, near: { R: 420, n: 211, q: 0.05 }, land: [0.5, 2, 8] };      // m round the park the map is kept for, and its shops and stops; its near ground (one height each 4 m, to 5 cm); how fine hills.js HEIGHTS are kept (m)
export const KEEP = { building: ['class', 'render_height', 'render_min_height', 'hide_3d', 'colour'], landcover: ['class', 'subclass'], landuse: ['class'], park: ['class'], transportation: ['class', 'subclass', 'brunnel', 'oneway', 'layer', 'surface', 'ramp'], water: ['class', 'intermittent', 'brunnel'], poi: ['class', 'subclass', 'name', 'name:en', 'name_en', 'rank'] };

// --- heights: whole steps of q, each told as the change from the one before it in its row (the first: from the one above), in letters of 32 (zig-zag) ---
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const put = (v) => { let u = v < 0 ? -2 * v - 1 : 2 * v, s = ''; while (u > 31) { s += AZ[32 + (u & 31)]; u >>>= 5; } return s + AZ[u]; };
function* take(s) { let u = 0, k = 0; for (let i = 0; i < s.length; i++) { const c = CODE[s.charCodeAt(i)]; u |= (c & 31) << k; if (c & 32) { k += 5; continue; } yield u & 1 ? -((u + 1) >>> 1) : u >>> 1; u = 0; k = 0; } }
const CODE = new Uint8Array(128); for (let i = 0; i < 64; i++) CODE[AZ.charCodeAt(i)] = i;
export const packInts = (list) => { let s = ''; for (const v of list) s += put(v); return s; };
export const unpackInts = (s) => Array.from(take(s));
/** grid: as makeGrid's (square, its middle on 0, 0); q: m a step */
export function packGrid(grid, q) {
  const n = grid.cols, v = grid.values, out = []; let p = 0;
  for (let j = 0; j < n; j++) { p = j ? Math.round(v[(j - 1) * n] / q) : 0; for (let i = 0; i < n; i++) { const h = Math.round(v[j * n + i] / q); out.push(h - p); p = h; } }
  return { n, q, R: grid.w / 2, d: packInts(out) };
}
export function unpackGrid({ n, q, R, d }) {
  const v = new Float32Array(n * n); let i = 0, p = 0, top = 0;
  for (const c of take(d)) { p = (i % n ? p : top) + c; if (!(i % n)) top = p; v[i++] = p * q; }
  if (i !== n * n) throw new Error('a pack of heights cut short'); return makeGrid(v, n, n, -R, -R, 2 * R, 2 * R);
}

// --- the map: the tiles' own things and their corners (whole numbers already), in the same letters ---
/** cut(tile, extent, feature, layer) -> the lines or rings of it to keep */
export function packTiles(tiles, cut = (t, E, f) => f.rings) {
  return tiles.map((t) => ({ z: t.z, x: t.x, y: t.y, layers: Object.fromEntries(Object.entries(KEEP).filter(([k]) => t.layers[k]).map(([k, want]) => {
    const L = t.layers[k], sorts = [], index = new Map(), f = [];
    for (const q of L.features) {
      const keep = cut(t, L.extent, q, k); if (!keep.length) continue; const props = {}; for (const w of want) if (q.props[w] !== undefined && q.props[w] !== null && q.props[w] !== '') props[w] = q.props[w];
      const key = JSON.stringify(props); if (!index.has(key)) { index.set(key, sorts.length); sorts.push(props); }
      const nums = []; let x = 0, y = 0; for (const r of keep) { nums.push(r.length); for (const [a, b] of r) { nums.push(a - x, b - y); x = a; y = b; } } f.push([q.type, index.get(key), packInts(nums)]);
    }
    return [k, { extent: L.extent, sorts, f }];
  })) }));
}
export function unpackTiles(tiles) {
  return tiles.map((t) => ({ z: t.z, x: t.x, y: t.y, layers: Object.fromEntries(Object.entries(t.layers).map(([k, L]) => [k, {
    extent: L.extent, features: L.f.map(([type, s, d]) => { const n = unpackInts(d), rings = []; let x = 0, y = 0; for (let i = 0; i < n.length;) { const r = []; for (let c = n[i++]; c > 0; c--) { x += n[i++]; y += n[i++]; r.push([x, y]); } rings.push(r); } return { type, props: { ...L.sorts[s] }, rings }; }),
  }])) }));
}

/** The pack of a park as the game wants it: terrain(frame) and land(i, frame): heights to ask in any frame near it; tiles() as fetchSurroundTiles gives them */
export function openPack(d) {
  if (!d || d.v !== PACK.v) return null;
  const home = makeFrame(d.lat, d.lon, d.rot || 0), made = {}, grid = (k, g) => made[k] || (made[k] = unpackGrid(g));
  const seen = (g, frame) => { const same = Math.abs(frame.lat0 - home.lat0) + Math.abs(frame.lon0 - home.lon0) < 1e-9 && Math.abs((frame.rot || 0) - (home.rot || 0)) < 1e-9; return same ? g : { R: g.w / 2, sample: (x, z) => { const q = frame.toGeo(x, z), p = home.toLocal(q.lat, q.lon); return g.sample(p.x, p.z); } }; };
  return { id: d.id, lat: d.lat, lon: d.lon, made: d.made, terrain: (frame) => seen(grid('near', d.near), frame), land: (i, frame) => seen(grid(i, d.land[i]), frame), tiles: () => made.tiles || (made.tiles = unpackTiles(d.tiles)) };
}
export async function loadPack(id, { signal, base = new URL('../data/packs/', import.meta.url) } = {}) {
  try { const r = await fetch(new URL(id + '.json', base), { signal }); return r.ok ? openPack(await r.json()) : null; } catch (e) { if (signal && signal.aborted) throw e; return null; }
}
