// Builds the worldwide skatepark index (data/parks.json) and the city list (data/cities.json).
// Runs in GitHub Actions (see .github/workflows/index.yml), never in the browser.
//   node scripts/build-index.mjs band <west>   -> fetch one 30° longitude band into out/band-<west>.json
//   node scripts/build-index.mjs merge <dir>   -> merge band files, write data/parks.json + data/cities.json
//   node scripts/build-index.mjs               -> all bands in one go (slow; local use)
// Skateparks: OpenStreetMap via Overpass, ODbL. Cities: GeoNames cities15000, CC BY 4.0.
import { writeFileSync, readFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';

const MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function overpass(q) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const url = MIRRORS[attempt % MIRRORS.length];
    try {
      const res = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'kickline-index/1.0 (github.com/lostak/kickline)' }, signal: AbortSignal.timeout(200000) });
      if (res.ok) return await res.json();
      console.log(`  ${url} -> ${res.status}`);
    } catch (e) { console.log(`  ${url} -> ${e.message}`); }
    await sleep(10000 * (attempt + 1));
  }
  throw new Error('Overpass failed');
}

// 15° x 30° tiles cover the world; a tile that fails is split in four (twice at most).
async function tile(s, w, n, e, depth = 0) {
  const bb = `(${s},${w},${n},${e})`;
  const q = `[out:json][timeout:180];(nwr["leisure"="skatepark"]${bb};nwr["sport"~"skateboard"]["leisure"~"pitch|sports_centre|track"]${bb};);out center tags qt;`;
  try {
    const j = await overpass(q);
    return j.elements;
  } catch (err) {
    if (depth >= 2) { console.log(`  giving up on ${bb}: ${err.message}`); return []; }
    const ms = (s + n) / 2, mw = (w + e) / 2;
    const out = [];
    for (const [a, b, c, d] of [[s, w, ms, mw], [s, mw, ms, e], [ms, w, n, mw], [ms, mw, n, e]]) out.push(...await tile(a, b, c, d, depth + 1));
    return out;
  }
}

function keep(all, els) {
  for (const el of els) {
    const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
    if (!Number.isFinite(lat)) continue;
    const t = el.tags || {};
    if (t.access === 'private' || t.access === 'no') continue;
    all.set(`${el.type}/${el.id}`, { id: `${el.type}/${el.id}`, lat, lon, name: t.name || t['name:en'] || '', sk: t.leisure === 'skatepark' });
  }
}

async function band(w) {
  const all = new Map();
  for (let s = -60; s < 85; s += 15) {
    keep(all, await tile(s, w, Math.min(85, s + 15), w + 30));
    console.log(`tile ${s},${w}: total ${all.size}`);
    await sleep(3000);
  }
  return [...all.values()];
}

function dedupe(list) {
  // A skateboard pitch inside a mapped skatepark is the same place: keep the park.
  const cell = (lat, lon) => `${Math.floor(lat * 500)},${Math.floor(lon * 500)}`;
  const grid = new Map();
  for (const p of list) if (p.sk) { const k = cell(p.lat, p.lon); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(p); }
  const dup = (p) => {
    if (p.sk) return false;
    const i = Math.floor(p.lat * 500), j = Math.floor(p.lon * 500);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of grid.get(`${i + a},${j + b}`) || []) {
      if (Math.hypot(q.lat - p.lat, (q.lon - p.lon) * Math.cos(p.lat * Math.PI / 180)) < 0.0015) return true;
    }
    return false;
  };
  const kept = list.filter((p) => !dup(p));
  kept.sort((a, b) => a.lon - b.lon);
  return kept;
}

function cities(parkList) {
  if (!existsSync('/tmp/cities15000.txt')) {
    execSync('curl -sSfL -o /tmp/cities.zip https://download.geonames.org/export/dump/cities15000.zip && unzip -o -q /tmp/cities.zip -d /tmp');
  }
  const rows = readFileSync('/tmp/cities15000.txt', 'utf8').split('\n').filter(Boolean).map((l) => l.split('\t'));
  // Which cities already have a mapped park within 6 km?
  const grid = new Map();
  for (const p of parkList) { const k = `${Math.floor(p.lat * 10)},${Math.floor(p.lon * 10)}`; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(p); }
  const hasPark = (lat, lon) => {
    const i = Math.floor(lat * 10), j = Math.floor(lon * 10);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const p of grid.get(`${i + a},${j + b}`) || []) {
      const d = Math.hypot(p.lat - lat, (p.lon - lon) * Math.cos(lat * Math.PI / 180)) * 111;
      if (d < 6) return true;
    }
    return false;
  };
  const out = [];
  for (const r of rows) {
    const lat = Number(r[4]), lon = Number(r[5]), pop = Number(r[14]) || 0;
    if (!Number.isFinite(lat)) continue;
    out.push([Math.round(lon * 1e4), Math.round(lat * 1e4), r[2] || r[1], r[8], pop, hasPark(lat, lon) ? 1 : 0]);
  }
  out.sort((a, b) => b[4] - a[4]);
  return out;
}

function write(list) {
  if (list.length < 5000) { console.error(`Only ${list.length} parks; refusing to overwrite the index.`); process.exit(1); }
  const parksOut = { v: 1, generated: new Date().toISOString(), source: '© OpenStreetMap contributors, ODbL', n: list.length,
    parks: list.map((p) => [Math.round(p.lon * 1e5), Math.round(p.lat * 1e5), p.id, p.name]) };
  mkdirSync('data', { recursive: true });
  writeFileSync('data/parks.json', JSON.stringify(parksOut));
  const c = cities(list);
  writeFileSync('data/cities.json', JSON.stringify({ v: 1, generated: parksOut.generated, source: 'GeoNames, CC BY 4.0', fields: ['lonE4', 'latE4', 'name', 'cc', 'pop', 'hasPark'], cities: c }));
  console.log(`parks ${list.length}, cities ${c.length}, without a mapped park ${c.filter((x) => !x[5]).length}`);
}

const [mode, arg] = process.argv.slice(2);
if (mode === 'band') {
  const w = Number(arg);
  if (!(w >= -180 && w < 180)) throw new Error('band needs a west longitude');
  const list = await band(w);
  mkdirSync('out', { recursive: true });
  writeFileSync(`out/band-${w}.json`, JSON.stringify(list));
  console.log(`band ${w}: ${list.length}`);
} else if (mode === 'merge') {
  const dir = arg || 'out';
  const byId = new Map();
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
  for (const f of files) for (const p of JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'))) byId.set(p.id, p);
  console.log(`merged ${files.length} bands`);
  write(dedupe([...byId.values()]));
} else {
  const all = [];
  for (let w = -180; w < 180; w += 30) all.push(...await band(w));
  write(dedupe(all));
}
