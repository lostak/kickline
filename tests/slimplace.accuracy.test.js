// The portal's park files without the notes the game never reads (build.mjs slimPlace): the same park comes out of them, house for house and tree for tree
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import { UNREAD, slimPlace } from '../build.mjs';
import '../src/tracings.js';
import { unpackPlace, within } from '../src/baked.js'; import { ringOf } from '../src/geodata.js'; import { assembleLevel } from '../src/place.js';
const DIR = new URL('../data/places/', import.meta.url), read = (id) => JSON.parse(readFileSync(new URL(id + '.json', DIR), 'utf8'));
const said = (d) => { const all = new Set(); for (const e of [d.park, ...d.around]) for (const q of e || []) if (q && typeof q === 'object' && !Array.isArray(q)) for (const k in q) all.add(k); return all; };

test('nothing the code asks for by name goes, in any of the parks', () => {
  const src = readdirSync(new URL('../src/', import.meta.url), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8')).join('\n'), gone = new Set(); let was = 0, is = 0;
  for (const f of readdirSync(DIR)) { const d = read(f.replace('.json', '')), s = slimPlace(d); was += JSON.stringify(d).length; is += JSON.stringify(s).length; assert.equal(s.around.length, d.around.length); assert.deepEqual(s.park, d.park); for (const k of said(d)) if (UNREAD.test(k)) gone.add(k); }
  assert.ok(gone.size > 40); for (const k of gone) { const w = k.replace(/[.*+?^${}()|[\\]\\]/g, '\\$&'); assert.ok(!new RegExp(`\\[['"]${w}['"]\\]`).test(src) && !(/^[a-z_]+$/.test(k) && new RegExp(`\\b(?:t|tags|T)\\.${k}\\b`).test(src)), `${k} is asked for`); }
  assert.ok(is < was * 0.95, `${(is / was).toFixed(3)} of it is left`); for (const k of ['building', 'building:levels', 'name', 'name:latin', 'surface', 'highway', 'genus', 'leaf_type', 'roof:shape', 'sidewalk:both', 'height']) assert.ok(!UNREAD.test(k), k);
});
for (const id of ['macba', 'deanlane', 'southbank', 'stvanice', 'venice', 'burnside'].filter((q) => readdirSync(DIR).includes(q + '.json'))) test(`${id}: the same level`, () => {
  const make = (raw) => { const d = unpackPlace(raw), p = d.park; return assembleLevel({ id: 'x', name: 'x', lat: d.lat, lon: d.lon, ring: p ? ringOf(p) : null, parkTags: p ? p.tags : {}, around: within(d.around, d, 260), terrain: null, lidar: null, radius: 260 }); }, plain = (v) => JSON.stringify(v, (k, q) => (k === 'tags' ? undefined : q));
  const a = make(read(id)), b = make(slimPlace(read(id))); assert.ok((a.buildings || []).length > 5); assert.equal(plain(b), plain(a));
});
