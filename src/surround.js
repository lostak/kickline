// The neighbourhood past the roamable circle: real building footprints and heights from OpenFreeMap
// vector tiles (OpenStreetMap data, free, no key), out to about a kilometre. Scenery only, no collision.
import { decode, ringArea } from './mvt.js';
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
export function surroundFromTiles(tiles, frame, { R, skip = () => false, max = 6000 }) {
  const list = [];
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
        const area = polyAreaXZ(pts); if (area < 12) continue;
        let cx = 0, cz = 0; for (const p of pts) { cx += p.x; cz += p.z; } cx /= pts.length; cz /= pts.length;
        const d = Math.hypot(cx, cz);
        if (d > R || skip(cx, cz)) continue;
        if (d > R * 0.6 && area < 40 && h < 8) continue;                  // far sheds and garages: not worth the triangles
        const id = hash(Math.round(cx * 7) ^ Math.round(cz * 13) * 31);
        const colour = typeof f.props.colour === 'string' && /^#[0-9a-f]{6}$/i.test(f.props.colour) && f.props.colour.toLowerCase() !== '#000000' ? f.props.colour : PALETTE[id % PALETTE.length];
        list.push({ pts, h: Math.min(400, h), h0: Math.min(h0, h - 1), colour, d, id });
      }
    }
  }
  list.sort((a, b) => a.d - b.d);
  return list.slice(0, max);
}

let tpl = null;
async function tileTemplate(signal) {
  if (tpl) return tpl;
  const j = await fetchT(TILEJSON, signal, 8000).then((r) => r.json());
  tpl = j.tiles[0];
  return tpl;
}
async function fetchT(url, signal, ms) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  const stop = () => c.abort(); if (signal) signal.addEventListener('abort', stop);
  try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error('http ' + r.status); return r; }
  finally { clearTimeout(t); if (signal) signal.removeEventListener('abort', stop); }
}

export async function loadSurround(frame, { R = 1200, skip, max, signal } = {}) {
  const t = await tileTemplate(signal);
  const tiles = await Promise.all(tilesFor(frame, R).map(async (k) => {
    try {
      const buf = await (await fetchT(t.replace('{z}', k.z).replace('{x}', k.x).replace('{y}', k.y), signal, 15000)).arrayBuffer();
      return { ...k, layers: decode(buf, ['building']) };
    } catch (e) { if (signal && signal.aborted) throw e; return { ...k, layers: {} }; }
  }));
  const buildings = surroundFromTiles(tiles, frame, { R, skip, max });
  return buildings.length ? { buildings, R } : null;
}
