// Featured parks ship with their OpenStreetMap data baked in (data/places/<id>.json, built by
// scripts/bake-places.mjs in GitHub Actions), so opening one never waits on a busy Overpass server.
// That's how GeoPeaks loads its mountains: its own pre-baked map data, served next to the game.
// Compact format: coordinates at 6 decimals (~0.1 m), elements as [kind, id, tags, geometry].
export const BAKE_VERSION = 1;
const r6 = (v) => Math.round(v * 1e6) / 1e6;
const flat = (geom) => geom.flatMap((g) => [r6(g.lat), r6(g.lon)]);
const pts = (a) => { const out = []; for (let i = 0; i + 1 < a.length; i += 2) out.push({ lat: a[i], lon: a[i + 1] }); return out; };

export function packElement(el) {
  const tags = el.tags && Object.keys(el.tags).length ? el.tags : 0;
  if (el.type === 'node') return ['n', el.id, tags, [r6(el.lat), r6(el.lon)]];
  if (el.type === 'way') return ['w', el.id, tags, flat(el.geometry || [])];
  if (el.type === 'relation') { const of = (role) => (el.members || []).filter((m) => m.role === role && m.geometry).map((m) => flat(m.geometry)), inner = of('inner'); return ['r', el.id, tags, of('outer'), ...(inner.length ? [inner] : [])]; }
  return null;
}
export function unpackElement([k, id, tags, g, inner = []]) {
  const t = tags || {};
  if (k === 'n') return { type: 'node', id, lat: g[0], lon: g[1], tags: t };
  if (k === 'w') return { type: 'way', id, tags: t, geometry: pts(g) };
  if (k === 'r') return { type: 'relation', id, tags: t, members: [[g, 'outer'], [inner, 'inner']].flatMap(([list, role]) => list.map((a) => ({ type: 'way', role, geometry: pts(a) }))) };
  return null;
}
export function packPlace({ key, lat, lon, radius, park, around, date }) {
  return { v: BAKE_VERSION, key, baked: date, lat, lon, radius, park: park ? packElement(park) : null, around: around.map(packElement).filter(Boolean) };
}
export function unpackPlace(d) {
  if (!d || d.v !== BAKE_VERSION || !Array.isArray(d.around)) return null;
  return { key: d.key, baked: d.baked, lat: d.lat, lon: d.lon, radius: d.radius, park: d.park ? unpackElement(d.park) : null, around: d.around.map(unpackElement).filter(Boolean) };
}

// Keep only elements that reach within r metres of c (phones roam a smaller neighbourhood than the bake).
// Lines count by their segments, so a long street crossing the area stays even if its ends are outside.
export function within(around, c, r) {
  const k = Math.cos((c.lat * Math.PI) / 180), m = 111320, r2 = r * r;
  const xy = (p) => [(p.lon - c.lon) * m * k, (p.lat - c.lat) * m];
  const segNear = (a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / L)) : 0;
    const x = a[0] + dx * t, y = a[1] + dy * t;
    return x * x + y * y <= r2;
  };
  return around.filter((el) => {
    if (el.type === 'node') { const [x, y] = xy(el); return x * x + y * y <= r2; }
    const lines = el.geometry ? [el.geometry] : (el.members || []).map((x) => x.geometry || []);
    return lines.some((g) => { const P = g.map(xy); if (P.length === 1) return segNear(P[0], P[0]); for (let i = 1; i < P.length; i++) if (segNear(P[i - 1], P[i])) return true; return false; });
  });
}

// Dense cities (LA, NYC, London...): the one big neighbourhood query runs past the map server's
// time limit (502/504, or an XML error page). The bake then asks for the same things in four
// quadrant boxes with a longer server timeout, and mergeAround joins them: one copy of each element
// (a street crossing quadrants comes back in two), only what reaches within the radius.
export function quadrantQueries(query, c, radius, timeout = 120) {
  const k = Math.cos((c.lat * Math.PI) / 180), dLat = radius / 111320, dLon = radius / (111320 * k);
  const r6 = (v) => Math.round(v * 1e6) / 1e6;
  const around = `(around:${radius},${c.lat},${c.lon})`;
  if (!query.includes(around)) throw new Error('query is not around this centre and radius');
  const out = [];
  for (const [s, n] of [[c.lat - dLat, c.lat], [c.lat, c.lat + dLat]]) {
    for (const [w, e] of [[c.lon - dLon, c.lon], [c.lon, c.lon + dLon]]) {
      out.push(query.split(around).join(`(${r6(s)},${r6(w)},${r6(n)},${r6(e)})`).replace(/\[timeout:\d+\]/, `[timeout:${timeout}]`));
    }
  }
  return out;
}
export function mergeAround(parts, c, radius) {
  const seen = new Map();
  for (const els of parts) for (const el of els) seen.set(el.type + '/' + el.id, el);
  return within([...seen.values()], c, radius);
}

/** A baked place with these relations in it instead of its own (scripts/bake-places.mjs mend). near(list): only what is close enough */
export function mended(place, relations, near = (l) => l) {
  const full = relations.filter((e) => e.type === 'relation' && (e.members || []).some((m) => m.geometry)), park = (place.park && full.find((e) => place.park.type === 'relation' && e.id === place.park.id)) || place.park, got = near(full.filter((e) => e.tags && e.tags.building)), ids = new Set(got.map((e) => e.id));
  return { ...place, park, around: [...place.around.filter((e) => e.type !== 'relation' || !(ids.has(e.id) || (e.tags && e.tags.building && !(e.members || []).length))), ...got] };
}

const KEY = /^[a-z0-9-]{1,40}$/;
// One download per bake in flight: a link straight into a park starts it while the game is still
// starting up (place.warmPlace), and loadPlace's own call joins it instead of asking again.
const inflight = new Map();
async function fetchBaked(url, ms) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal });
    if (!r.ok) return null;
    return unpackPlace(await r.json());
  } catch { return null; }
  finally { clearTimeout(t); }
}
export function loadBaked(key, { signal, ms = 5000, base = new URL('../data/places/', import.meta.url) } = {}) {
  if (!key || !KEY.test(key)) return Promise.resolve(null);
  if (signal && signal.aborted) return Promise.reject(new Error('aborted'));
  const url = String(new URL(key + '.json', base));
  let p = inflight.get(url);
  if (!p) { p = fetchBaked(url, ms); inflight.set(url, p); p.finally(() => inflight.delete(url)); }
  if (!signal) return p;
  // a cancelled load stops waiting at once (the shared download itself carries on for whoever joined)
  return new Promise((ok, no) => {
    const stop = () => no(new Error('aborted'));
    signal.addEventListener('abort', stop, { once: true });
    p.then((v) => { signal.removeEventListener('abort', stop); ok(v); });
  });
}

// Which featured parks a bake run works on, in order: the named ones always; otherwise parks with no
// bake yet first, then the stalest, skipping any baked in the last `fresh` days. So a run cut short
// by its time budget is finished by the next one instead of starting over (`ages`: id -> days old).
export function bakeQueue(ids, want = [], ages = {}, fresh = 20) {
  if (want.length) return ids.filter((id) => want.includes(id));
  const age = (id) => (id in ages ? ages[id] : Infinity);
  return ids.filter((id) => age(id) >= fresh).map((id, i) => [id, i]).sort((a, b) => age(b[0]) - age(a[0]) || a[1] - b[1]).map(([id]) => id);
}
