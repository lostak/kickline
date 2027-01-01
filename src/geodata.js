// Network data for real places: OpenStreetMap (Overpass), terrain (AWS Terrarium), US LiDAR (USGS 3DEP), satellite imagery (Esri).
import { decodePNG, despike } from './png.js';
import { wholeTile } from './heights.js';
import { bareLand, seenFromAbove } from './bareland.js';
import { lonToPx, latToPx, metersPerPx, terrarium, mercX, mercY, makeGrid, blurGrid, makeFrame } from './geo.js';
import { readTiffFloat32 } from './tiff.js';
import { joinRings } from './outlines.js';

const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
export const IMAGERY_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
export const TERRAIN_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
export const LIDAR_URL = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage';
export const ATTRIBUTION = 'Imagery © Esri, Maxar, Earthstar Geographics · Map data © OpenStreetMap contributors (ODbL), Overture Maps, tiles OpenFreeMap · Terrain: Mapzen/AWS, USGS 3DEP';
// OSM's licence asks that the credit make clear the data is under the Open Database License, normally by
// linking openstreetmap.org/copyright (legal review crew, oss.osm_license_link). Same words, with links.
export const OSM_COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright';
export const OSM_CREDIT_HTML = `© <a href="${OSM_COPYRIGHT_URL}" target="_blank" rel="noopener">OpenStreetMap</a> contributors`;
export const ATTRIBUTION_HTML = attributionHTML({ esri: true, lidar: true });   // the web game's credit

// What this build may reach (portal.js WEB_POLICY / PORTAL_POLICY). Portal builds never ask the
// public Overpass or Nominatim servers, and never load Esri imagery: no photo means the ground is drawn.
let NET = { overpass: true, nominatim: true, esri: true, lidar: true, houses: true };
export function setNetPolicy(p) { NET = { ...NET, ...(p || {}) }; return NET; }
export const netPolicy = () => NET;
export class OffInThisBuild extends Error { constructor(what) { super(what + ' is not used in this version of Kickline'); this.name = 'OffInThisBuild'; } }
// the satellite photo's tile URL, or null when this build has no photo source for it
export const imageryUrl = () => (NET.esri ? IMAGERY_URL : null);
// the credit line for what this build shows (no Esri credit without Esri imagery)
export function attributionHTML(net = NET) {
  return (net.esri ? 'Imagery © Esri, Maxar, Earthstar Geographics · ' : '') + `Map data ${OSM_CREDIT_HTML} (<a href="${OSM_COPYRIGHT_URL}" target="_blank" rel="noopener">ODbL</a>), <a href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noopener">Overture Maps</a>, tiles OpenFreeMap · Terrain: Mapzen/AWS` + (net.lidar ? ', USGS 3DEP' : '');
}

const cache = new Map();

// A signal that aborts when the caller's does, or after ms. Every network call gets one,
// so a slow server can never hang the loading screen.
export function timeoutSignal(signal, ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(new Error('timeout')), ms);
  if (signal) {
    if (signal.aborted) ctrl.abort(signal.reason);
    else signal.addEventListener('abort', () => ctrl.abort(signal.reason), { once: true });
  }
  ctrl.signal.addEventListener('abort', () => clearTimeout(t), { once: true });
  return { signal: ctrl.signal, done: () => clearTimeout(t) };
}

// Persistent cache (Cache Storage) so a park you've skated loads instantly next time.
const CACHE_NAME = 'kickline-data-v1';
const cacheKey = (q) => `https://cache.kickline.local/overpass/${encodeURIComponent(q).slice(0, 1800)}/${q.length}`;
export async function cacheGet(q) {
  try { if (!self.caches) return null; const c = await caches.open(CACHE_NAME); const r = await c.match(cacheKey(q)); return r ? await r.json() : null; } catch { return null; }
}
export async function cachePut(q, json) {
  try { if (!self.caches) return; const c = await caches.open(CACHE_NAME); await c.put(cacheKey(q), new Response(JSON.stringify(json), { headers: { 'Content-Type': 'application/json' } })); } catch { /* storage full or blocked */ }
}

// Raw response bytes (the LiDAR raster), keyed by request URL. USGS builds each raster on demand:
// 5-10 s, often the last thing a park waits for. The same park asks the same URL every visit.
const bytesKey = (url) => `https://cache.kickline.local/bytes/${url.length}?u=${encodeURIComponent(url)}`;
export async function bytesGet(url) {
  try { if (!self.caches) return null; const c = await caches.open(CACHE_NAME); const r = await c.match(bytesKey(url)); return r ? await r.arrayBuffer() : null; } catch { return null; }
}
export async function bytesPut(url, buf) {
  try { if (!self.caches) return; const c = await caches.open(CACHE_NAME); await c.put(bytesKey(url), new Response(buf)); } catch { /* storage full or blocked */ }
}

let bestMirror = 0;
// opts.hedge (ms): if the mirror being asked hasn't answered by then, ask the next one too and take
// whichever answers first (the others are cancelled). Busy mirrors often sit on a request for 25 s before
// failing; hedging turns that wait into a couple of seconds. Without hedge: one mirror after another.
export async function overpass(query, signal, ms = 15000, opts = {}) {
  if (!NET.overpass) throw new OffInThisBuild('The live map server');
  if (cache.has(query)) return cache.get(query);
  const stored = await cacheGet(query);
  if (stored) { cache.set(query, stored); return stored; }
  if (opts.hedge > 0) return hedged(query, signal, ms, opts.hedge);
  let lastErr;
  const start = Date.now();
  for (let k = 0; k < OVERPASS.length; k++) {
    if (k && Date.now() - start > ms * 1.6) break;      // overall budget, not per mirror
    const i = (bestMirror + k) % OVERPASS.length;
    const t = timeoutSignal(signal, ms);
    try {
      const res = await fetch(OVERPASS[i], { method: 'POST', body: 'data=' + encodeURIComponent(query), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: t.signal });
      if (!res.ok) throw new Error('Overpass ' + res.status);
      const json = await res.json();
      t.done();
      bestMirror = i;
      cache.set(query, json);
      cachePut(query, json);
      return json;
    } catch (e) { t.done(); if (signal && signal.aborted) throw e; lastErr = e; }
  }
  throw lastErr || new Error('Overpass unavailable');
}

function hedged(query, signal, ms, hedge) {
  return new Promise((resolve, reject) => {
    const start = Date.now(), live = new Set();
    let next = 0, done = false, lastErr = null, timer = null;
    const finish = (fn, v) => { if (done) return; done = true; clearTimeout(timer); for (const t of live) t.abort(); fn(v); };
    const launch = () => {
      if (done || next >= OVERPASS.length) return;
      if (next && Date.now() - start > ms * 1.6) return;
      const i = (bestMirror + next++) % OVERPASS.length;
      const t = timeoutSignal(signal, ms), ac = new AbortController();
      const ctl = { abort: () => { t.done(); ac.abort(); } };
      t.signal.addEventListener('abort', () => ac.abort(), { once: true });
      live.add(ctl);
      clearTimeout(timer); timer = setTimeout(launch, hedge);
      fetch(OVERPASS[i], { method: 'POST', body: 'data=' + encodeURIComponent(query), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ac.signal })
        .then((res) => { if (!res.ok) throw new Error('Overpass ' + res.status); return res.json(); })
        .then((json) => { live.delete(ctl); t.done(); bestMirror = i; cache.set(query, json); cachePut(query, json); finish(resolve, json); })
        .catch((e) => {
          live.delete(ctl); t.done(); if (done) return;
          if (signal && signal.aborted) return finish(reject, e);
          lastErr = e;
          launch();                                              // a quick failure moves straight on
          if (!live.size) finish(reject, lastErr || new Error('Overpass unavailable'));
        });
    };
    if (signal && signal.aborted) return reject(signal.reason || new Error('aborted'));
    launch();
  });
}

const SKATE_FILTER = (area) => `nwr["leisure"="skatepark"]${area};nwr["sport"~"skateboard"]["leisure"]${area};`;

// Skateparks inside a bounding box, as points for the globe.
export async function parksInBBox(s, w, n, e, signal) {
  const bb = `(${s.toFixed(4)},${w.toFixed(4)},${n.toFixed(4)},${e.toFixed(4)})`;
  const q = `[out:json][timeout:20];(${SKATE_FILTER(bb)});out center tags 400;`;
  const j = await overpass(q, signal);
  return j.elements.map((el) => ({
    id: `${el.type}/${el.id}`, name: (el.tags && (el.tags.name || el.tags['name:en'])) || 'Skatepark',
    lat: el.lat ?? el.center?.lat, lon: el.lon ?? el.center?.lon, tags: el.tags || {},
  })).filter((p) => Number.isFinite(p.lat));
}

const sizeOf = (r) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j].lon - r[0].lon) * (r[i].lat - r[0].lat) - (r[i].lon - r[0].lon) * (r[j].lat - r[0].lat); return Math.abs(a); };
// Outer ring of a way or multipolygon relation (the biggest, if it has several) from Overpass "out geom".
export function ringOf(el) {
  if (el.geometry) return el.geometry.map((g) => ({ lat: g.lat, lon: g.lon }));
  if (el.members) {
    const rings = joinRings(el.members.filter((m) => m.role === 'outer' && m.geometry).map((m) => m.geometry));
    return rings.sort((a, b) => sizeOf(b) - sizeOf(a))[0] || [];
  }
  if (Number.isFinite(el.lat)) return [{ lat: el.lat, lon: el.lon }];
  return [];
}

// Mean of a lat/lon ring's distinct corners (a closed OSM way repeats its first node: skip it).
export function ringCenter(r0) {
  const cl = r0.length > 1 && r0[0].lat === r0[r0.length - 1].lat && r0[0].lon === r0[r0.length - 1].lon;
  const r = cl ? r0.slice(0, -1) : r0;
  if (!r.length) return null;
  return r.reduce((a, p) => ({ lat: a.lat + p.lat / r.length, lon: a.lon + p.lon / r.length }), { lat: 0, lon: 0 });
}

// Find the skatepark at/near a point (or by id) and everything around it.
export async function loadPlaceData(lat, lon, wantId, radius, signal, progress = () => {}) {
  const { park, ring, center } = await findPark(lat, lon, wantId, signal, progress);
  const around = await loadAround(center, radius, signal, progress);
  return { park, ring, center, around };
}

// Step 1: the park itself (outline + tags). opts.hedge: see overpass().
export async function findPark(lat, lon, wantId, signal, progress = () => {}, opts = {}) {
  progress('Finding the park in OpenStreetMap');
  let park = null;
  try { park = pickPark((await overpass(parkQuery(lat, lon), signal, 12000, opts)).elements, lat, lon, wantId); } catch (e) { if (signal && signal.aborted) throw e; }
  return parkPlace(park, lat, lon);
}
// What a query found, with outlines. A relation's (a house with a courtyard, a park in two parts) lies in its members, and 'tags' leaves
// those out: asked for like the rest they came without any, and 506 houses of our featured parks were missing.
const OUT = (most, rels) => `->.a;(way.a;node.a;);out geom tags${most && ` ${most}`};rel.a;out body geom${rels && ` ${rels}`};`;
export const parkQuery = (lat, lon) => `[out:json][timeout:25];(${SKATE_FILTER(`(around:400,${lat},${lon})`)})${OUT('', '')}`;
// the park a click (or a featured pin) means: the wanted id, else the nearest outline, else the nearest pin
export function pickPark(elements, lat, lon, wantId) {
  let park = null;
  const cands = elements.filter((el) => el.type !== 'node' || !elements.some((o) => o.type !== 'node'));
  if (wantId) park = elements.find((el) => `${el.type}/${el.id}` === wantId) || null;
  if (!park && cands.length) {
    const d = (el) => { const c = ringCenter(ringOf(el)); if (!c) return Infinity; return (c.lat - lat) ** 2 + ((c.lon - lon) * Math.cos(lat * Math.PI / 180)) ** 2; };
    park = cands.filter((el) => ringOf(el).length > 2).sort((a, b) => d(a) - d(b))[0] || cands.sort((a, b) => d(a) - d(b))[0];
  }
  return park;
}
export function parkPlace(park, lat, lon) {
  const ring = park ? ringOf(park) : [];
  const c = ring.length > 2 ? ringCenter(ring) : ring[0] || { lat, lon };
  return { park, ring, center: c };
}

// Skatepark equipment mapped inside/next to the park: small, so it's asked for on its own and never
// lost when the big neighbourhood query is slow.
export const parkFeaturesQuery = (c) => `[out:json][timeout:20];(
    nwr["skatepark"](around:150,${c.lat},${c.lon});
    nwr["sport"="skateboard"](around:150,${c.lat},${c.lon});
    nwr["playground"~"skate|ramp|halfpipe|bowl"](around:150,${c.lat},${c.lon});
  )${OUT(500, 100)}`;

// Step 2: everything around the park. With opts.deadline (ms) it never waits longer than that: the park's
// own features are asked for separately (hedged), and if the big query is still out at the deadline the
// level is built without it (the game falls back to vector-tile footprints) while the query finishes in
// the background and lands in the cache for the next visit. Without a deadline: the original behaviour.
// The big neighbourhood query on its own, started early (before the park lookup has answered), so
// loadAround can take it over: { big } below. Resolves to its elements, or null if it failed.
export function startAround(c, radius, signal, opts = {}) {
  return aroundSlow(c, radius, signal, () => {}, { hedge: opts.hedge || 5000 }).catch((e) => { if (signal && signal.aborted) throw e; return null; });
}
// opts.big: a startAround() promise already on its way (its deadline counts from opts.since, when it
// was started, so the head start isn't wasted)
export async function loadAround(c, radius, signal, progress = () => {}, opts = {}) {
  if (!opts.deadline) { const r = await aroundSlow(c, radius, signal, progress); if (r.failed) r.partial = true; return r; }
  progress('Loading buildings and mapped features');
  const hedge = opts.hedge || 5000;
  const featP = overpass(parkFeaturesQuery(c), signal, 12000, { hedge: 2500 }).then((j) => j.elements, (e) => { if (signal && signal.aborted) throw e; return []; });
  const bigP = opts.big || startAround(c, radius, signal, { hedge });
  let timer;
  const wait = Math.max(0, opts.deadline - (opts.since != null ? Date.now() - opts.since : 0));
  const late = new Promise((r) => { timer = setTimeout(() => r(null), wait); });
  const big = await Promise.race([bigP, late]);
  clearTimeout(timer);
  // the park's own features get a little longer than the neighbourhood: they matter most
  let t2;
  const feat = await Promise.race([featP, new Promise((r) => { t2 = setTimeout(() => r([]), big ? 0 : 4000); })]).then((v) => v, () => []);
  clearTimeout(t2);
  const out = new Map();
  for (const el of (big || []).concat(feat)) out.set(el.type + '/' + el.id, el);
  const res = [...out.values()];
  // partial: the neighbourhood didn't come (too slow, or every server said no). Callers fill the
  // streets in from the vector tiles then.
  res.partial = !big || !!big.failed;
  return res;
}

export const aroundQuery = (c, radius) => `[out:json][timeout:30];(
    way["building"](around:${radius},${c.lat},${c.lon});
    relation["building"](around:${radius},${c.lat},${c.lon});
    way["highway"~"^(steps|primary|secondary|tertiary|residential|unclassified|living_street|trunk)$"](around:${radius},${c.lat},${c.lon});
    way["barrier"~"^(wall|retaining_wall|handrail|guard_rail)$"](around:${radius},${c.lat},${c.lon});
    way["highway"~"^(motorway|motorway_link|trunk_link|primary_link|secondary_link)$"](around:${radius},${c.lat},${c.lon});
    way["bridge"]["bridge"!="no"](around:${radius},${c.lat},${c.lon});
    way["highway"="service"](around:${radius},${c.lat},${c.lon});
    nwr["amenity"="parking"]["parking"!~"^(underground|multi-storey|rooftop)$"](around:${radius},${c.lat},${c.lon});
    way["leisure"="pitch"]["sport"](around:${radius},${c.lat},${c.lon});
    nwr["leisure"="playground"](around:${radius},${c.lat},${c.lon});
    way["railway"~"^(rail|light_rail|tram|subway|narrow_gauge)$"]["tunnel"!="yes"](around:${radius},${c.lat},${c.lon});
    node["railway"="tram_stop"](around:${radius},${c.lat},${c.lon});
    node["amenity"="bench"](around:${radius},${c.lat},${c.lon});
    nwr["skatepark"](around:150,${c.lat},${c.lon});
    nwr["sport"="skateboard"](around:150,${c.lat},${c.lon});
    nwr["playground"~"skate|ramp|halfpipe|bowl"](around:150,${c.lat},${c.lon});
    node["natural"="tree"](around:${radius},${c.lat},${c.lon});
  )${OUT(9000, 2000)}`;
async function aroundSlow(c, radius, signal, progress, opts = {}) {
  progress('Loading buildings and mapped features');
  const q2 = aroundQuery(c, radius);
  let around = [];
  try { around = (await overpass(q2, signal, 25000, opts)).elements; } catch (e) {
    if (signal && signal.aborted) throw e;
    // big city, slow server: settle for the blocks right around the park
    progress('Busy map server, loading a smaller area');
    const r2 = Math.min(radius, 220);
    const q3 = `[out:json][timeout:15];(
      way["building"](around:${r2},${c.lat},${c.lon});
      way["highway"~"^(steps|primary|secondary|tertiary|residential|unclassified|living_street)$"](around:${r2},${c.lat},${c.lon});
      nwr["skatepark"](around:150,${c.lat},${c.lon});
      nwr["sport"="skateboard"](around:150,${c.lat},${c.lon});
    )${OUT(3000, 500)}`;
    try { around = (await overpass(q3, signal, 12000, opts)).elements; } catch (e2) { if (signal && signal.aborted) throw e2; around.failed = true; }
  }
  return around;
}

// ---------- images ----------
function loadImage(url, signal, ms = 12000, priority = null) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    if (priority) img.fetchPriority = priority;
    const t = setTimeout(() => { img.src = ''; reject(new Error('image timeout')); }, ms);
    img.onload = () => { clearTimeout(t); resolve(img); };
    img.onerror = () => { clearTimeout(t); reject(new Error('image ' + url)); };
    if (signal) signal.addEventListener('abort', () => { clearTimeout(t); img.src = ''; reject(new Error('aborted')); });
    img.src = url;
  });
}
// One square of a photo, however weak the connection: asked for, asked for once more, and then the part of the coarser square (UP zooms above, at most)
// that covers it. A square that never came used to stay flat gray, and no trees were read there. load(z, x, y) -> image; draw(image, sx, sy, size): what
// part of it, in its own pixels. Says how much coarser than asked it is, or null when nothing came
// (nobody waits longer for a photo than LAST ms in all; one that took ages to fail is not asked for again, the smaller coarse ones are)
export const AGAIN = 350, UP = 3, FIRST = 12000, LAST = 17000;
export async function sureTile(z, x, y, load, draw, { signal = null, wait = (ms) => new Promise((r) => setTimeout(r, ms)), now = () => performance.now(), size = 256 } = {}) {
  const t0 = now(), left = () => t0 + LAST - now();
  for (let up = 0; up <= Math.min(UP, z); up++) for (let k = 0; k < (up ? 1 : 2); k++) {
    if (signal && signal.aborted) return null; if (k && now() - t0 > FIRST / 2) continue; if (k) await wait(AGAIN); if (left() < 500) return null;
    try { const img = await load(z - up, x >> up, y >> up, Math.min(FIRST, left())), n = 1 << up, s = size / n; if (signal && signal.aborted) return null; draw(img, (x % n) * s, (y % n) * s, s); return up; } catch (e) { /* the next way */ }
  }
  return null;
}
const tileUrl = (tpl, z, x, y) => tpl.replace('{z}', z).replace('{x}', x).replace('{y}', y);

// Terrain heights (metres above sea level) on a grid around the frame origin.
const TERRAIN_Z = 15;
// the z15 Terrarium tiles a terrain of half-size R in `frame` reads
export function terrainTileRange(frame, R, z = TERRAIN_Z) {
  const pts = [frame.toGeo(-R, -R), frame.toGeo(R, -R), frame.toGeo(-R, R), frame.toGeo(R, R)];
  const px = pts.map((p) => lonToPx(p.lon, z)), py = pts.map((p) => latToPx(p.lat, z));
  return { z, tx0: Math.floor(Math.min(...px) / 256), tx1: Math.floor(Math.max(...px) / 256), ty0: Math.floor(Math.min(...py) / 256), ty1: Math.floor(Math.max(...py) / 256) };
}
// ...and their URLs for a park somewhere within `slack` metres of (lat, lon), to fetch ahead
export function terrainTilesNear(lat, lon, R, slack = 0) {
  const { z, tx0, tx1, ty0, ty1 } = terrainTileRange(makeFrame(lat, lon, 0), R + slack), out = [];
  for (let tx = tx0; tx <= tx1; tx++) for (let ty = ty0; ty <= ty1; ty++) out.push(tileUrl(TERRAIN_URL, z, tx, ty));
  return out;
}
export const loadTerrain = (frame, R, signal) => loadLand(frame, R, { signal });
/** The same out to R metres from the tiles of any level: n points across (or one every 4 m, smoothed) */
export async function loadLand(frame, R, { z: level = TERRAIN_Z, n: across = 0, signal } = {}) {
  const { z, tx0, tx1, ty0, ty1 } = terrainTileRange(frame, R, level);
  const W = (tx1 - tx0 + 1) * 256, H = (ty1 - ty0 + 1) * 256;
  // decode the PNG bytes ourselves: canvas reads can be noised by privacy browsers (Brave), and one
  // flipped bit is a 256 m spike. Canvas is only the fallback for browsers without DecompressionStream.
  const hts = new Float32Array(W * H);
  const metres = (rgba) => { const h = new Float32Array(65536); for (let i = 0, k = 0; i < 65536; i++, k += 4) h[i] = terrarium(rgba[k], rgba[k + 1], rgba[k + 2]); return h; };
  const read = async (url) => {
    if (typeof DecompressionStream === 'function') {
      try {
        const early = await takeTile(url); if (early && early.width === 256 && early.height === 256) return metres(early.rgba);
        const t = timeoutSignal(signal, 10000);
        const res = await fetch(url, { signal: t.signal }); t.done();
        if (!res.ok) throw new Error('terrain ' + res.status);
        const png = await decodePNG(await res.arrayBuffer());
        if (png.width === 256 && png.height === 256) return metres(png.rgba);
      } catch (e) { if (signal && signal.aborted) throw e; }
    }
    const img = await loadImage(url, signal, 10000);
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    return metres(g.getImageData(0, 0, 256, 256).data);
  };
  const all = [], kept = new Map();
  for (let tx = tx0; tx <= tx1; tx++) for (let ty = ty0; ty <= ty1; ty++) all.push({ tx, ty, url: tileUrl(TERRAIN_URL, z, tx, ty) });
  const load = async (t, check) => {
    const { h, mended } = await wholeTile(t.url, read, { check, kept }); t.mended = mended;
    for (let y = 0; y < 256; y++) hts.set(h.subarray(y * 256, y * 256 + 256), (((t.ty - ty0) * 256) + y) * W + (t.tx - tx0) * 256);
  };
  await Promise.all(all.map((t) => load(t, false)));
  // beside a tile that was one big hole the data is often a poor stand-in too: hold the others against the level above
  if (all.some((t) => t.mended === 'all')) await Promise.all(all.filter((t) => !t.mended).map((t) => load(t, true)));
  if (z > 11) despike(hts, W, H);         // (farther out one pixel may well be a peak)
  const elev = (gx, gy) => {
    const x = Math.max(0, Math.min(W - 1, Math.round(gx - tx0 * 256))), y = Math.max(0, Math.min(H - 1, Math.round(gy - ty0 * 256)));
    return hts[y * W + x];
  };
  // resample onto a local 4 m grid
  const n = across || Math.round((2 * R) / 4) + 1, step = (2 * R) / (n - 1);
  const vals = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const p = frame.toGeo(-R + i * step, -R + j * step);
    vals[j * n + i] = elev(lonToPx(p.lon, z), latToPx(p.lat, z));
  }
  if (!across) { blurGrid(vals, n, n, 2); if (seenFromAbove(frame.lat0, frame.lon0)) bareLand(vals, n, step); }      // (roofs and treetops aren't the ground)
  return makeGrid(vals, n, n, -R, -R, 2 * R, 2 * R);
}

// USGS 3DEP bare-earth DEM (best available resolution, 1 m where flown) for a local box. US only; null elsewhere.
export async function loadLidar(frame, box, signal) {
  if (!NET.lidar) return null;
  const corners = [frame.toGeo(box.x0, box.z0), frame.toGeo(box.x1, box.z0), frame.toGeo(box.x0, box.z1), frame.toGeo(box.x1, box.z1)];
  const lats = corners.map((c) => c.lat), lons = corners.map((c) => c.lon);
  const lat0 = (Math.min(...lats) + Math.max(...lats)) / 2;
  const inUS = lat0 > 17 && lat0 < 72 && Math.min(...lons) > -180 && Math.max(...lons) < -64;
  if (!inUS) return null;
  const xmin = mercX(Math.min(...lons)), xmax = mercX(Math.max(...lons)), ymin = mercY(Math.min(...lats)), ymax = mercY(Math.max(...lats));
  const groundW = (xmax - xmin) * Math.cos(lat0 * Math.PI / 180), groundH = (ymax - ymin) * Math.cos(lat0 * Math.PI / 180);
  const cell = 0.5;
  const W = Math.min(600, Math.max(16, Math.round(groundW / cell))), H = Math.min(600, Math.max(16, Math.round(groundH / cell)));
  const base = `${LIDAR_URL}?bbox=${xmin},${ymin},${xmax},${ymax}&bboxSR=3857&imageSR=3857&size=${W},${H}&pixelType=F32&noDataInterpretation=esriNoDataMatchAny&interpolation=RSP_BilinearInterpolation&f=image`;
  let vals = null, got = null;
  for (const fmt of ['bsq', 'tiff']) {
    try {
      const url = `${base}&format=${fmt}`;
      let buf = await bytesGet(url), hit = !!buf;
      if (!buf) {
        const t = timeoutSignal(signal, 12000);
        const res = await fetch(url, { signal: t.signal });
        if (!res.ok) { t.done(); continue; }
        buf = await res.arrayBuffer();
        t.done();
      }
      if (fmt === 'bsq' && buf.byteLength >= W * H * 4) vals = new Float32Array(buf.slice(0, W * H * 4));   // the server pads the end
      else if (fmt === 'tiff') vals = await readTiffFloat32(buf, W, H);
      if (vals) { got = { url, buf, hit }; break; }
    } catch (e) { if (signal && signal.aborted) throw e; }
  }
  if (!vals) return null;
  let good = 0;
  for (let i = 0; i < vals.length; i++) { if (!Number.isFinite(vals[i]) || vals[i] < -500 || vals[i] > 9000) vals[i] = NaN; else good++; }
  if (good < vals.length * 0.6) return null;
  if (!got.hit) bytesPut(got.url, got.buf);                // keep only rasters that were good
  // the image is north-up in mercator; resample onto the local (rotated) frame at 0.5 m
  const src = vals;
  const sample = (lat, lon) => {
    const u = ((mercX(lon) - xmin) / (xmax - xmin)) * (W - 1), v = ((ymax - mercY(lat)) / (ymax - ymin)) * (H - 1);
    const i = Math.max(0, Math.min(W - 2, Math.floor(u))), j = Math.max(0, Math.min(H - 2, Math.floor(v)));
    const fu = Math.min(1, Math.max(0, u - i)), fv = Math.min(1, Math.max(0, v - j)), k = j * W + i;
    const a = src[k], b = src[k + 1], c = src[k + W], d = src[k + W + 1];
    const vv = (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv;
    return Number.isFinite(vv) ? vv : [a, b, c, d].find(Number.isFinite) ?? NaN;
  };
  const step = 0.5;
  const cols = Math.round((box.x1 - box.x0) / step) + 1, rows = Math.round((box.z1 - box.z0) / step) + 1;
  const out = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const p = frame.toGeo(box.x0 + i * step, box.z0 + j * step);
    out[j * cols + i] = sample(p.lat, p.lon);
  }
  const fin = [...out].filter(Number.isFinite).sort((a, b) => a - b);
  const med = fin[Math.floor(fin.length / 2)];
  for (let i = 0; i < out.length; i++) if (!Number.isFinite(out[i])) out[i] = med;
  blurGrid(out, cols, rows, 1);
  return makeGrid(out, cols, rows, box.x0, box.z0, box.x1 - box.x0, box.z1 - box.z0);
}

// Satellite imagery stitched into one canvas, with a function mapping local (x,z) to texture uv.
// The imagery tiles a square of ±R m in the frame needs: the deepest zoom (up to maxZoom) whose
// picture fits maxPx, and the tile range covering the square's corners.
export function imageryTiles(frame, R, maxZoom, maxPx = 4096) {
  const pts = [frame.toGeo(-R, -R), frame.toGeo(R, -R), frame.toGeo(-R, R), frame.toGeo(R, R)];
  let z = maxZoom;
  const span = (zz) => { const px = pts.map((p) => lonToPx(p.lon, zz)), py = pts.map((p) => latToPx(p.lat, zz)); return Math.max(Math.max(...px) - Math.min(...px), Math.max(...py) - Math.min(...py)) + 512; };
  while (z > 14 && span(z) > maxPx) z--;
  const px = pts.map((p) => lonToPx(p.lon, z)), py = pts.map((p) => latToPx(p.lat, z));
  return { z, tx0: Math.floor(Math.min(...px) / 256), tx1: Math.floor(Math.max(...px) / 256), ty0: Math.floor(Math.min(...py) / 256), ty1: Math.floor(Math.max(...py) / 256) };
}

// Imagery tiles a park near (lat, lon) will need, known BEFORE the park lookup says exactly where it
// is and how it's turned. Only tiles within R - slack of the point are listed (the park's centre can
// be up to `slack` m from it). The zoom depends on the turn (a square fits fewer pixels on the
// diagonal), so it's the zoom at least `agree` of the possible turns pick, or none at all.
export const PREFETCH_TURNS = 12;
export function prefetchZoom(lat, lon, R, maxZoom, maxPx = 4096, agree = 0.75) {
  const n = {};
  for (let k = 0; k < PREFETCH_TURNS; k++) { const z = imageryTiles(makeFrame(lat, lon, (k * Math.PI) / 2 / PREFETCH_TURNS), R, maxZoom, maxPx).z; n[z] = (n[z] || 0) + 1; }
  const [z, c] = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
  return c / PREFETCH_TURNS >= agree ? Number(z) : null;
}
export function imageryTilesNear(lat, lon, R, maxZoom, maxPx = 4096, slack = 150, agree = 0.75) {
  const z = prefetchZoom(lat, lon, R, maxZoom, maxPx, agree);
  if (z == null || R - slack < 50 || !imageryUrl()) return [];
  const r = R - slack, cx = lonToPx(lon, z), cy = latToPx(lat, z);
  const mpp = metersPerPx(lat, z), rp = r / mpp, out = [];
  for (let tx = Math.floor((cx - rp) / 256); tx <= Math.floor((cx + rp) / 256); tx++) {
    for (let ty = Math.floor((cy - rp) / 256); ty <= Math.floor((cy + rp) / 256); ty++) {
      // the tile's nearest point to the centre must be inside the circle
      const nx = Math.max(tx * 256, Math.min(cx, tx * 256 + 256)), ny = Math.max(ty * 256, Math.min(cy, ty * 256 + 256));
      if (Math.hypot(nx - cx, ny - cy) <= rp) out.push({ z, x: tx, y: ty, url: tileUrl(imageryUrl(), z, tx, ty) });
    }
  }
  return out;
}

// Warm the browser's HTTP cache (Esri tiles are cacheable for a day) so the real load finds them.
// priority: 'high' for the few tiles the quick photo needs, 'low' for the many sharp ones, so on a
// phone link the quick photo isn't stuck behind a megabyte of sharp tiles.
// Fetch into the HTTP cache ahead of the real loader. A URL already fetched ahead in the last
// PREFETCH_TTL ms is skipped (a park link warms the same tiles loadPlace asks for again).
export const PREFETCH_TTL = 120000;
const prefetched = new Map();
// Height tiles fetched ahead are kept here, read already, until loadLand asks for them: a busy phone takes its time to hand over even
// what lies in its cache, and everything else waits for the ground
const held = new Map();
const holdTile = (u, bytes) => {
  const p = bytes.then((b) => (b && typeof DecompressionStream === 'function' ? decodePNG(b) : null)).catch(() => null); held.set(u, p);
  const t = setTimeout(() => { if (held.get(u) === p) held.delete(u); }, PREFETCH_TTL); if (t.unref) t.unref();
};
/** ...the tile at that address, if it was fetched ahead (once: whoever asks takes it) */
export function takeTile(url, wait = 10000) {
  const p = held.get(url); if (!p) return null; held.delete(url); let t;
  return Promise.race([p, new Promise((r) => { t = setTimeout(() => r(null), wait); })]).finally(() => clearTimeout(t));
}
export function prefetch(urls, signal, priority = 'auto', hold = false) {
  const now = Date.now();
  let n = 0;
  for (const u of urls) {
    if (now - (prefetched.get(u) || -Infinity) < PREFETCH_TTL) continue;
    prefetched.set(u, now); n++;
    const got = fetch(u, { signal, mode: 'cors', credentials: 'same-origin', priority }).then((r) => r.arrayBuffer().then((b) => (r.ok ? b : null))).catch(() => { prefetched.delete(u); return null; });
    if (hold) holdTile(u, got);
  }
  return n;
}
// The coarse tiles (drop zooms up) the quick photo of a park near (lat, lon) will use, before the
// lookup says where exactly: they cover the square of half-size R + slack, a handful of tiles.
export function quickTilesNear(lat, lon, R, maxZoom, maxPx = 4096, slack = 150, drop = 2) {
  const z = prefetchZoom(lat, lon, R, maxZoom, maxPx, 0.5);
  if (z == null || !imageryUrl()) return [];
  const zl = z - drop, h = R * Math.SQRT2 + slack, mpp = metersPerPx(lat, zl);
  const cx = lonToPx(lon, zl), cy = latToPx(lat, zl), d = h / mpp, out = [];
  for (let x = Math.floor((cx - d) / 256); x <= Math.floor((cx + d) / 256); x++) for (let y = Math.floor((cy - d) / 256); y <= Math.floor((cy + d) / 256); y++) out.push({ z: zl, x, y, url: tileUrl(imageryUrl(), zl, x, y) });
  return out;
}

export async function loadImagery(frame, R, maxZoom, signal, progress = () => {}, maxPx = 4096) {
  const url = imageryUrl(); if (!url) return null;
  const { z, tx0, tx1, ty0, ty1 } = imageryTiles(frame, R, maxZoom, maxPx);
  const W = (tx1 - tx0 + 1) * 256, H = (ty1 - ty0 + 1) * 256;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = '#6d6a63'; g.fillRect(0, 0, W, H);
  const total = (tx1 - tx0 + 1) * (ty1 - ty0 + 1);
  let done = 0, ok = 0;
  const jobs = [];
  for (let tx = tx0; tx <= tx1; tx++) for (let ty = ty0; ty <= ty1; ty++) {
    jobs.push(sureTile(z, tx, ty, (a, b, c, ms) => loadImage(tileUrl(url, a, b, c), signal, ms), (img, x, y, s) => g.drawImage(img, x, y, s, s, (tx - tx0) * 256, (ty - ty0) * 256, 256, 256), { signal })
      .then((up) => { if (up !== null) ok++; })
      .finally(() => { done++; progress(`Satellite imagery ${Math.round((done / total) * 100)}%`); }));
  }
  await Promise.all(jobs);
  if (!ok) return null;
  return { canvas: cv, uv: imageryUV(frame, z, tx0, ty0, W, H), zoom: z, mpp: metersPerPx(frame.lat0, z) };
}
// local (x, z) -> texture uv over the tile range tx0.., ty0.. at zoom z, W x H pixels at that zoom
// (asked half a million times while a place is built. East to west it is a straight line; north to south a parabola through three points is the map's own curve to less than a millimeter)
export function imageryUV(frame, z, tx0, ty0, W, H) {
  const at = (n) => 1 - (latToPx(frame.lat0 + n, z) - ty0 * 256) / H, D = 0.01, v0 = at(0), a = (at(D) + at(-D) - 2 * v0) / (2 * D * D), b = (at(D) - at(-D)) / (2 * D);      // D, n: degrees
  const u0 = (lonToPx(frame.lon0, z) - tx0 * 256) / W, u1 = (256 * 2 ** z) / 360 / W;
  return (x, zz) => { const p = frame.toGeo(x, zz), n = p.lat - frame.lat0; return [u0 + (p.lon - frame.lon0) * u1, v0 + n * (b + n * a)]; };
}

// Load speed (Dec 18 2026): a quick, softer version of loadImagery's photo, from tiles `drop` zooms
// up (1/16 of the downloads for drop 2), covering exactly the same extent, so it has the very same
// uv and the sharp photo can later replace it in the same texture (Scene3D.sharpen) with no rebuild.
export async function loadImageryQuick(frame, R, maxZoom, signal, maxPx = 4096, drop = 2) {
  const url = imageryUrl(); if (!url) return null;
  const { z, tx0, tx1, ty0, ty1 } = imageryTiles(frame, R, maxZoom, maxPx);
  const zl = Math.max(0, z - drop), k = 1 << (z - zl);
  const W = (tx1 - tx0 + 1) * 256, H = (ty1 - ty0 + 1) * 256;
  const X0 = (tx0 * 256) / k, Y0 = (ty0 * 256) / k;
  const cv = document.createElement('canvas'); cv.width = Math.ceil(W / k); cv.height = Math.ceil(H / k);
  const g = cv.getContext('2d');
  g.fillStyle = '#6d6a63'; g.fillRect(0, 0, cv.width, cv.height);
  let ok = 0;
  const jobs = [];
  for (const [lx, ly] of quickTiles(tx0, tx1, ty0, ty1, k)) {
    jobs.push(sureTile(zl, lx, ly, (a, b, c, ms) => loadImage(tileUrl(url, a, b, c), signal, ms, 'high'), (img, x, y, s) => g.drawImage(img, x, y, s, s, lx * 256 - X0, ly * 256 - Y0, 256, 256), { signal }).then((up) => { if (up !== null) ok++; }));
  }
  await Promise.all(jobs);
  if (!ok) return null;
  return { canvas: cv, uv: imageryUV(frame, z, tx0, ty0, W, H), zoom: zl, mpp: metersPerPx(frame.lat0, zl), quick: true };
}
// the tiles k times coarser that cover tile range tx0..tx1 x ty0..ty1
export function quickTiles(tx0, tx1, ty0, ty1, k) {
  const out = [];
  for (let x = Math.floor(tx0 / k); x <= Math.floor(tx1 / k); x++) for (let y = Math.floor(ty0 / k); y <= Math.floor(ty1 / k); y++) out.push([x, y]);
  return out;
}

// Place search (OpenStreetMap Nominatim). Called only on submit, at most once a second.
let lastSearch = 0;
export async function searchPlace(q, signal) {
  if (!NET.nominatim) throw new OffInThisBuild('Place search');
  const wait = 1100 - (Date.now() - lastSearch);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastSearch = Date.now();
  const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&q=${encodeURIComponent(q)}`, { signal, headers: { 'Accept-Language': 'en' } });
  if (!res.ok) throw new Error('Search failed');
  return (await res.json()).map((r) => ({ name: r.display_name, lat: Number(r.lat), lon: Number(r.lon), bbox: r.boundingbox && r.boundingbox.map(Number) }));
}
