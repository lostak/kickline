// Every hand-picked park opens the park it names (src/featured.js). Bowl du Prado opened a small pitch 200 m from the bowl, Dubai's park lay in the
// sea: the nearest thing on the map to a pin somebody set by eye isn't always the one that is meant.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { FEATURED, snapFeatured } from '../src/featured.js'; import { unpackPlace } from '../src/baked.js'; import { ringOf } from '../src/geodata.js'; import { ringCenter } from '../src/geodata.js';
const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8')), index = read('parks').parks.map(([lon, lat, id, name]) => ({ lon: lon / 1e5, lat: lat / 1e5, id, name }));
const km = (a, b) => Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180)) * 111.2;
const plain = (s) => String(s || '').normalize('NFD').replace(/[^a-z ]/gi, '').toLowerCase(), words = (s) => plain(s).split(' ').filter((w) => w.length > 3 && !/^(skate|park|skatepark|plaza|bowl|parque|pista|the)$/.test(w));

test('a pin that says which park it means gets that one, where the map has it, however near another is', () => {
  const list = FEATURED.map((f) => ({ ...f })), named = list.filter((f) => f.osm); assert.ok(named.length >= 11); snapFeatured(list, index);
  for (const f of named) { const p = index.find((q) => q.id === f.osm); assert.ok(p, `${f.id}: ${f.osm} isn't in the index`); assert.equal(f.osmId, f.osm); assert.equal(f.lat, p.lat); const was = FEATURED.find((q) => q.id === f.id); assert.ok(km(was, p) < 0.02, `${f.id}: the pin is ${km(was, p)} km off`); }
  const two = [{ id: 'a', lat: 0, lon: 0, osm: 'way/2' }, { id: 'b', lat: 0, lon: 0 }, { id: 'c', lat: 1, lon: 1, osm: 'way/9' }]; snapFeatured(two, [{ id: 'way/1', lat: 0.0001, lon: 0 }, { id: 'way/2', lat: 0.002, lon: 0 }]);
  assert.deepEqual(two.map((f) => f.osmId), ['way/2', 'way/1', 'way/9']); assert.equal(two[0].lat, 0.002); assert.equal(two[2].lat, 1);
});
test('the map of every hand-picked park is the one of the park its pin means, and no park of that name lies beside it', () => {
  const list = FEATURED.map((f) => ({ ...f })); snapFeatured(list, index); let parks = 0;
  for (const f of list) {
    const d = unpackPlace(read(`places/${f.id}`)); if (!f.osmId) { assert.equal(d.park, null, f.id); continue; } parks++; assert.equal(`${d.park.type}/${d.park.id}`, f.osmId, f.id);
    const c = ringCenter(ringOf(d.park)) || f; assert.ok(km(c, f) < 0.06, `${f.id}: ${km(c, f)} km`);
    if (f.osm) continue;      // (chosen by hand: under the bridge at Štvanice, not the hall beside it)
    const own = d.park.tags.name, want = words(f.name); if (!own || !want.some((w) => plain(own).includes(w))) { const better = index.find((p) => p.id !== f.osmId && p.name && km(p, f) < 1.5 && want.length && want.every((w) => plain(p.name).includes(w))); assert.ok(!better, `${f.id}: ${better && better.id} ${better && better.name}`); }
  }
  assert.ok(parks >= 46, String(parks));
});
