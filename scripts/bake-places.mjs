// Bakes each featured park's OpenStreetMap data into data/places/<id>.json, so the game never waits on
// Overpass for them (src/baked.js). Same queries and park pick as the game (src/geodata.js), snapped to
// the worldwide index the same way the globe does (src/featured.js snapFeatured).
// Runs in GitHub Actions (.github/workflows/places.yml), politely: one query at a time, with pauses.
//   node scripts/bake-places.mjs            -> every featured park
//   node scripts/bake-places.mjs coleman    -> just these ids
//   node scripts/bake-places.mjs houses     -> only the houses the map lacks (src/footprints.js), into the files there are; houses madureira: just these
//   node scripts/bake-places.mjs mend       -> only what lies in relations (houses with courtyards), into the files there are; mend coleman: just these
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { FEATURED, snapFeatured } from '../src/featured.js';
import { parkQuery, aroundQuery, pickPark, parkPlace } from '../src/geodata.js';
import { packPlace, unpackPlace, bakeQueue, quadrantQueries, mergeAround, mended, within } from '../src/baked.js';
import '../src/tracings.js';
import { RADIUS } from '../src/place.js';
import { roomFor } from '../src/footprints.js';
import { moreHouses, isMore } from '../src/morehouses.js';

const MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let first = 0;      // the one that answered last is asked first
async function overpass(q, tries = 4) {
  for (let attempt = 0; attempt < tries; attempt++) {
    const k = (first + attempt) % MIRRORS.length, url = MIRRORS[k];
    try {
      const res = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'kickline-bake/1.0 (github.com/lostak/kickline)' }, signal: AbortSignal.timeout(90000) });
      if (res.ok) { const j = await res.json(); first = k; return j; }
      console.log(`  ${url} -> ${res.status}`);
    } catch (e) { console.log(`  ${url} -> ${e.message}`); }
    await sleep(8000 * (attempt + 1));
  }
  throw new Error('Overpass failed');
}

const mode = ['mend', 'houses'].includes(process.argv[2]) ? process.argv[2] : null, mend = mode === 'mend', want = process.argv.slice(mode ? 3 : 2);
// what the map lacks, round one park: as elements of the map. Fewer than a handful aren't worth a new file
const HANDFUL = 10;
async function withHouses(around, park, f) { const { center: c, ring } = parkPlace(park, f.lat, f.lon), own = around.filter((e) => !isMore(e)), more = within(roomFor(await moreHouses(c, R), own, ring, c), c, R); console.log(`  ${more.length} houses the map doesn't have`); return more.length >= HANDFUL ? own.concat(more) : own; }
const parks = existsSync('data/parks.json') ? JSON.parse(readFileSync('data/parks.json', 'utf8')) : null;
const list = FEATURED.map((f) => ({ ...f }));
if (parks) snapFeatured(list, parks.parks.map(([lon, lat, id]) => ({ lon: lon / 1e5, lat: lat / 1e5, id })));   // as globe.js loadIndex
const R = Math.round(RADIUS * 1.15);
const date = new Date().toISOString().slice(0, 10);
mkdirSync('data/places', { recursive: true });
// Time budget (Dec 18 2026): the first full run hit the job's 90 min limit with nothing committed.
// Stop starting parks after BAKE_BUDGET_MIN, commit what's done; the next run picks up the rest.
const budget = Number(process.env.BAKE_BUDGET_MIN || 70) * 60000, t0 = Date.now();
const ages = {};
for (const f of list) {
  try { const d = JSON.parse(readFileSync(`data/places/${f.id}.json`, 'utf8')); ages[f.id] = (Date.now() - Date.parse(d.baked)) / 864e5; } catch { /* not baked yet */ }
}
const byId = new Map(list.map((f) => [f.id, f]));
const queue = mode ? list.map((f) => f.id).filter((id) => id in ages && (!want.length || want.includes(id))) : bakeQueue(list.map((f) => f.id), want, ages);
console.log(`${queue.length} to bake (${list.length - queue.length} fresh)`);
let ok = 0, failed = [], left = [];
for (const id of queue) {
  const f = byId.get(id);
  if (Date.now() - t0 > budget) { left.push(id); continue; }
  try {
    console.log(`${f.id}: ${f.name}`);
    if (mode === 'houses') {
      const file = `data/places/${f.id}.json`, old = unpackPlace(JSON.parse(readFileSync(file, 'utf8'))), around = await withHouses(old.around, old.park, f); if (around.length === old.around.length) { ok++; continue; }
      const out = packPlace({ ...old, around, date: old.baked }); if (!unpackPlace(out)) throw new Error('round trip failed'); writeFileSync(file, JSON.stringify(out)); ok++; continue;
    }
    if (mend) {
      const file = `data/places/${f.id}.json`, d = JSON.parse(readFileSync(file, 'utf8')), old = unpackPlace(d), c = parkPlace(old.park, f.lat, f.lon).center, own = old.park && old.park.type === 'relation' ? `relation(${old.park.id});` : '';
      const { elements } = await overpass(`[out:json][timeout:60];(relation["building"](around:${R},${c.lat},${c.lon});${own});out body geom;`), has = mended(old, elements, (list) => within(list, c, R));
      const out = packPlace({ ...has, date: old.baked }); if (!unpackPlace(out)) throw new Error('round trip failed');
      writeFileSync(file, JSON.stringify(out)); console.log(`  ${elements.length} relations, ${old.around.length} -> ${out.around.length} elements`); ok++; await sleep(4000); continue;
    }
    const j1 = await overpass(parkQuery(f.lat, f.lon));
    const park = pickPark(j1.elements, f.lat, f.lon, f.osmId || null);
    const { center } = parkPlace(park, f.lat, f.lon);
    await sleep(3000);
    const q2 = aroundQuery(center, R);
    let elements;
    try { elements = (await overpass(q2, 2)).elements; } catch {
      // dense city: the same query in four smaller boxes, each with more server time
      console.log('  big query failed: asking in quadrants');
      const parts = [];
      for (const q of quadrantQueries(q2, center, R)) { parts.push((await overpass(q)).elements); await sleep(4000); }
      elements = mergeAround(parts, center, R);
    }
    const j2 = { elements: await withHouses(elements, park, f).catch((e) => { console.log(`  no more houses: ${e.message}`); return elements; }) };
    const out = packPlace({ key: f.id, lat: f.lat, lon: f.lon, radius: R, park, around: j2.elements, date });
    if (!unpackPlace(out)) throw new Error('round trip failed');
    const txt = JSON.stringify(out);
    writeFileSync(`data/places/${f.id}.json`, txt);
    console.log(`  ${park ? `${park.type}/${park.id}` : 'no park'} · ${j2.elements.length} elements · ${(txt.length / 1024).toFixed(0)} kB`);
    ok++;
    await sleep(5000);
  } catch (e) { console.log(`  FAILED ${e.message}`); failed.push(f.id); }
}
console.log(`baked ${ok}, failed ${failed.length}${failed.length ? ': ' + failed.join(' ') : ''}, left for next run ${left.length}${left.length ? ': ' + left.join(' ') : ''}`);
if (!ok && failed.length) process.exit(1);   // every park tried failed: Overpass is down
