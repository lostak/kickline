// Bakes each featured park's OpenStreetMap data into data/places/<id>.json, so the game never waits on
// Overpass for them (src/baked.js). Same queries and park pick as the game (src/geodata.js), snapped to
// the worldwide index the same way the globe does (src/featured.js snapFeatured).
// Runs in GitHub Actions (.github/workflows/places.yml), politely: one query at a time, with pauses.
//   node scripts/bake-places.mjs            -> every featured park
//   node scripts/bake-places.mjs coleman    -> just these ids
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { FEATURED, snapFeatured } from '../src/featured.js';
import { parkQuery, aroundQuery, pickPark, parkPlace } from '../src/geodata.js';
import { packPlace, unpackPlace } from '../src/baked.js';
import { RADIUS } from '../src/place.js';

const MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function overpass(q) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const url = MIRRORS[attempt % MIRRORS.length];
    try {
      const res = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'kickline-bake/1.0 (github.com/lostak/kickline)' }, signal: AbortSignal.timeout(120000) });
      if (res.ok) return await res.json();
      console.log(`  ${url} -> ${res.status}`);
    } catch (e) { console.log(`  ${url} -> ${e.message}`); }
    await sleep(8000 * (attempt + 1));
  }
  throw new Error('Overpass failed');
}

const want = process.argv.slice(2);
const parks = existsSync('data/parks.json') ? JSON.parse(readFileSync('data/parks.json', 'utf8')) : null;
const list = FEATURED.map((f) => ({ ...f }));
if (parks) snapFeatured(list, parks.parks.map(([lon, lat, id]) => ({ lon: lon / 1e5, lat: lat / 1e5, id })));   // as globe.js loadIndex
const R = Math.round(RADIUS * 1.15);
const date = new Date().toISOString().slice(0, 10);
mkdirSync('data/places', { recursive: true });
let ok = 0, failed = [];
for (const f of list) {
  if (want.length && !want.includes(f.id)) continue;
  try {
    console.log(`${f.id}: ${f.name}`);
    const j1 = await overpass(parkQuery(f.lat, f.lon));
    const park = pickPark(j1.elements, f.lat, f.lon, f.osmId || null);
    const { center } = parkPlace(park, f.lat, f.lon);
    await sleep(3000);
    const j2 = await overpass(aroundQuery(center, R));
    const out = packPlace({ key: f.id, lat: f.lat, lon: f.lon, radius: R, park, around: j2.elements, date });
    if (!unpackPlace(out)) throw new Error('round trip failed');
    const txt = JSON.stringify(out);
    writeFileSync(`data/places/${f.id}.json`, txt);
    console.log(`  ${park ? `${park.type}/${park.id}` : 'no park'} · ${j2.elements.length} elements · ${(txt.length / 1024).toFixed(0)} kB`);
    ok++;
    await sleep(5000);
  } catch (e) { console.log(`  FAILED ${e.message}`); failed.push(f.id); }
}
console.log(`baked ${ok}, failed ${failed.length}${failed.length ? ': ' + failed.join(' ') : ''}`);
if (!ok) process.exit(1);
