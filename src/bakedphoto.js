// A featured park's aerial photo baked next to the game (data/imagery/<id>.jpg + <id>.json), from a
// commercially clean source (US public-domain NAIP, open national orthophotos; Dirtline's shared
// scripts/imagery/sources.json + bake-imagery.mjs make them). Portal builds use these instead of Esri
// tiles; one file per park keeps a build under the portal's 1,500-file cap.
// Sidecar (shared with Dirtline): { v: 1, id, source, licence, attribution, crs: 'EPSG:3857',
//   bbox: [xmin, ymin, xmax, ymax] (web-mercator metres), w, h (pixels), mpp (ground m/px at the
//   centre latitude), date }. Row 0 of the image is the bbox's north edge.
import { mercX, mercY } from './geo.js';

// the credit line for a baked photo: Dirtline's bake already starts each attribution with "Imagery: " (joined
// with "; " for mixed photos), older or hand-made sidecars may not
export const photoCredit = (att) => { const t = String(att || '').trim(); return !t ? '' : /^Imagery:/i.test(t) ? t : 'Imagery: ' + t; };
export const PHOTO_VERSION = 1;
const KEY = /^[a-z0-9-]{1,40}$/;

export function validPhoto(m) {
  return !!m && m.v === PHOTO_VERSION && m.crs === 'EPSG:3857' && Array.isArray(m.bbox) && m.bbox.length === 4 && m.bbox.every(Number.isFinite)
    && m.bbox[2] > m.bbox[0] && m.bbox[3] > m.bbox[1] && Number.isInteger(m.w) && Number.isInteger(m.h) && m.w > 0 && m.h > 0
    && typeof m.attribution === 'string' && m.attribution.length > 0 && typeof m.licence === 'string';
}

// local (x, z) of the park's frame -> texture uv over the photo (the same convention as the tile
// photo: u east, v = 1 - rows from the top)
export function photoUV(meta, frame) {
  const [x0, y0, x1, y1] = meta.bbox;
  return (x, z) => {
    const p = frame.toGeo(x, z);
    return [(mercX(p.lon) - x0) / (x1 - x0), 1 - (y1 - mercY(p.lat)) / (y1 - y0)];
  };
}
// does the photo cover the whole roamable square (±R m, turned with the frame)?
export function covers(meta, frame, R) {
  const uv = photoUV(meta, frame);
  return [[-R, -R], [R, -R], [-R, R], [R, R]].every(([x, z]) => { const [u, v] = uv(x, z); return u >= 0 && u <= 1 && v >= 0 && v <= 1; });
}
// pixels to draw it at: never more than maxPx on a side (phones get 2048)
export function photoSize(meta, maxPx = 4096) {
  const k = Math.min(1, maxPx / Math.max(meta.w, meta.h));
  return { W: Math.max(1, Math.round(meta.w * k)), H: Math.max(1, Math.round(meta.h * k)), k };
}
// the web-mercator zoom whose tiles have this ground resolution at latitude lat
export const zoomFor = (mpp, lat) => Math.log2((2 * Math.PI * 6378137 * Math.cos((lat * Math.PI) / 180)) / (256 * mpp));

const metas = new Map();
export function photoMeta(id, { base = new URL('../data/imagery/', import.meta.url), signal } = {}) {
  if (!id || !KEY.test(id)) return Promise.resolve(null);
  const url = String(new URL(id + '.json', base));
  if (!metas.has(url)) metas.set(url, fetch(url, { signal }).then((r) => (r.ok ? r.json() : null)).then((m) => (validPhoto(m) ? m : null)).catch(() => { metas.delete(url); return null; }));
  return metas.get(url);
}

// The park's photo as the tile loader's { canvas, uv, zoom, mpp }, or null (none baked, it doesn't
// cover the roamable area, or it didn't load).
export async function loadPhoto(id, frame, R, { maxPx = 4096, signal, base = new URL('../data/imagery/', import.meta.url), ms = 15000 } = {}) {
  const meta = await photoMeta(id, { base, signal });
  if (!meta || !covers(meta, frame, R)) return null;
  const img = await new Promise((res) => {
    const im = new Image(), t = setTimeout(() => res(null), ms);
    im.decoding = 'async';
    im.onload = () => { clearTimeout(t); res(im); };
    im.onerror = () => { clearTimeout(t); res(null); };
    if (signal) signal.addEventListener('abort', () => { clearTimeout(t); res(null); }, { once: true });
    im.src = String(new URL(id + '.jpg', base));
  });
  if (!img || (signal && signal.aborted)) return null;
  const { W, H, k } = photoSize(meta, maxPx);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  cv.getContext('2d').drawImage(img, 0, 0, W, H);
  const mpp = (meta.mpp || (meta.bbox[2] - meta.bbox[0]) * Math.cos((frame.lat0 * Math.PI) / 180) / meta.w) / k;
  return { canvas: cv, uv: photoUV(meta, frame), zoom: zoomFor(mpp, frame.lat0), mpp, baked: { source: meta.source, attribution: meta.attribution, licence: meta.licence, date: meta.date } };
}
