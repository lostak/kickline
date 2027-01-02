// The app's first page (src/home.js): every place on it once, with a picture that is really there; where you go on; what it offers you next.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ROOMS, TABS, CHIPS, shelf, quickList, lastOf, tryNext, cardHTML, heroHTML, chipsHTML, listHTML } from '../src/home.js';
import { picOf, picURL, hasPic } from '../src/pics.js';
import { PLACES, PIC } from '../scripts/pics.mjs';
import { PARKS, packed } from '../src/packlist.js';
import { FEATURED } from '../src/featured.js';
import { MADE } from '../src/made.js';
import { buildSpots } from '../src/world.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url)), real = FEATURED.filter((f) => packed(f.id)), city = [...MADE, ...buildSpots()], L = shelf({ real, city });

test('every place has its picture, of the right size, and none is left over', () => {
  const ids = [...new Set(PLACES.map(picOf))].sort(), have = readdirSync(new URL('../data/pics/', import.meta.url)).map((f) => f.replace('.webp', '')).sort(); assert.deepEqual(have, ids); let all = 0;
  for (const id of ids) { const b = read(`data/pics/${id}.webp`); all += b.length; assert.equal(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 15), 'RIFFWEBPVP8', id); const at = b.indexOf(Buffer.from([0x9d, 0x01, 0x2a])); assert.ok(at > 0, id); assert.deepEqual([b.readUInt16LE(at + 3) & 0x3fff, b.readUInt16LE(at + 5) & 0x3fff], [PIC.w, PIC.h], id); assert.ok(b.length > 5000 && b.length < 40000, `${id}: ${b.length}`); }
  assert.ok(all < 1.1e6, `${all} bytes`); assert.match(read('android/build.sh').toString(), /cp -r data\/pics "\$W\/assets\/www\/data\/"/, 'and they are in the app');
  for (const f of [...FEATURED, ...city]) assert.equal(hasPic(f.id), ids.includes(picOf(f.id)), f.id); assert.ok(!hasPic('') && !hasPic(undefined) && !hasPic('way/123'));
  assert.match(picURL('town-77'), /\/data\/pics\/town\.webp$/); assert.match(picURL('venice'), /\/data\/pics\/venice\.webp$/);
});
test('the shelf: each place once, real parks first, each with what you did there', () => {
  assert.deepEqual(L.map((q) => q.id).sort(), [...PARKS, ...city.map((c) => c.id)].sort()); assert.deepEqual([...new Set(L.map((q) => q.group))], ['real', 'skate', 'fun']); assert.equal(L.filter((q) => q.group === 'real').length, PARKS.length); assert.ok(L.every((q) => !q.been && !q.best && !q.stamp && q.sub && q.name));
  const M = shelf({ real, city, best: { venice: 1200, spillway: 50 }, been: ['kona', 'city:harbor-plaza', 'city:town-1', '40.1,-3.2'], stamp: (id) => (id === 'kona' ? '2027-01-01' : '') }), of = (id) => M.find((q) => picOf(q.id) === id);
  assert.deepEqual(M.filter((q) => q.been).map((q) => picOf(q.id)).sort(), ['harbor-plaza', 'kona', 'spillway', 'town', 'venice']); assert.equal(of('venice').best, 1200); assert.ok(of('kona').stamp && !of('venice').stamp);
});
test('where you go on: the last place, today\'s town for yesterday\'s, and Harbor Plaza for a new skater', () => {
  assert.equal(lastOf('venice', L).id, 'venice'); assert.equal(lastOf('', L).id, 'harbor-plaza'); assert.equal(lastOf('gone', L).id, 'harbor-plaza'); const town = L.find((q) => /^town-/.test(q.id)); assert.equal(lastOf('town-1', L), town);
});
test('what to try next: one real and one made, never where you are, not yet skated while there are any, another one each day', () => {
  const two = tryNext(L, 'venice', 5); assert.equal(two.length, 2); assert.equal(two[0].group, 'real'); assert.notEqual(two[1].group, 'real');
  const seen = new Set(Array.from({ length: 200 }, (_, d) => tryNext(L, 'venice', d)[0].id)); assert.equal(seen.size, PARKS.length - 1); assert.ok(!seen.has('venice'));
  const M = shelf({ real, city, been: PARKS.filter((id) => id !== 'kona') }); for (const d of [0, 1, 9, -3]) assert.equal(tryNext(M, 'venice', d)[0].id, 'kona');
  const all = shelf({ real, city, been: PARKS, best: Object.fromEntries(PARKS.map((id, i) => [id, id === 'malmo' ? 3 : 100 + i])) }); assert.equal(tryNext(all, 'venice')[0].id, 'malmo', 'the weakest once you know them all'); assert.notEqual(tryNext(all, 'malmo')[0].id, 'malmo');
});
test('the rooms hold every card of the menu once, and the words on them are safe', () => {
  const html = read('index.html').toString(), ids = Object.values(ROOMS).flat(); assert.deepEqual(Object.keys(ROOMS), TABS.map((t) => t.id)); assert.equal(new Set(ids).size, ids.length);
  const panel = html.slice(html.indexOf('<div id="panel"'), html.indexOf('<div id="hint"')), cards = [...panel.matchAll(/class="daily" id="(\w+)"/g)].map((m) => m[1]); assert.ok(cards.length >= 7); for (const id of cards) assert.ok(ids.includes(id), `${id} has a room`); assert.ok(ROOMS.play.indexOf('stMenu') < ROOMS.play.indexOf('dailyCard'), 'the story first');
  const bad = { id: 'x', name: '<b>"', sub: '&', kind: 'k', group: 'fun', attr: 'city', best: 1234, been: true, stamp: '' }; for (const f of [cardHTML, heroHTML]) assert.ok(!f(bad).includes('<b>"')); assert.match(cardHTML(bad), /Best 1,234/); assert.match(heroHTML(bad, true), /Skate on/); assert.match(heroHTML(bad, false), /Start here/);
  const chips = chipsHTML(L, 'real'); assert.equal((chips.match(/data-only/g) || []).length, CHIPS.length); assert.equal((chips.match(/aria-pressed="true"/g) || []).length, 1); assert.match(chips, new RegExp(`All <span>${L.length}<`)); assert.ok(!chipsHTML(shelf({ real, city, been: [...PARKS, ...city.map((c) => 'city:' + c.id)] }), 'all').includes('data-only="new"'), 'nothing new left: no such chip');
  const list = listHTML(L, (s) => s, 'Map data'); assert.equal((list.match(/<button/g) || []).length, L.length); assert.equal((list.match(/Map data/g) || []).length, 1);
});
test('a long press on the icon: where you were, today\'s challenge, the story; each goes where the page knows, with its own picture', () => {
  assert.deepEqual(quickList(L, '', 'spillway').map((q) => [q.id, q.go, q.pic]), [['daily', 'daily', 'spillway'], ['story', 'story', '']], 'a new skater has been nowhere yet');
  for (const q of L) { const [a, b] = quickList(L, q.id, 'venice'); assert.deepEqual([a.id, a.go, a.name, a.long], ['last', q.id, q.name, `Skate on: ${q.name}`]); assert.ok(hasPic(a.pic) && /^[a-z0-9-]{1,60}$/.test(a.go), q.id); assert.equal(b.long, `Today's challenge: ${L.find((o) => o.id === 'venice').name}`); }
  assert.match(quickList(L, 'town-1', 'x')[0].go, /^town-\d+$/, 'the town is today\'s'); assert.equal(quickList(L, 'x', 'x').length, 2); assert.equal(quickList(L, 'x', 'x')[0].pic, '');
  const java = read('android/src/com/lostak/kickline/MainActivity.java').toString(), main = read('src/main.js').toString(); assert.match(java, /go != null && |g != null && g\.matches\("\[a-z0-9-\]\{1,60\}"\)/); assert.match(main, /if \(h === 'daily'\) return playDaily\(\)/); assert.match(main, /if \(h === 'story' && storyMod\) return openStory\(\)/);
});

// A chosen photo is copied before the page sees it (Picked.java): the WebView refuses one that the album still writes to
test('the app hands the page its own copy of a chosen photo, which nobody else can ask for', () => {
  const java = read('android/src/com/lostak/kickline/MainActivity.java').toString(), P = read('android/src/com/lostak/kickline/Picked.java').toString(), man = read('android/AndroidManifest.xml').toString();
  const auth = P.match(/AUTHORITY = "([^"]+)"/)[1], tag = man.match(/<provider[^>]*android:name="\.Picked"[^>]*>/)[0]; assert.ok(tag.includes(`android:authorities="${auth}"`) && tag.includes('android:exported="false"'));
  assert.match(java, /Picked\.keep\(getApplicationContext\(\), u\)/); assert.doesNotMatch(java, /picked\(data\.getData/); assert.match(java, /cb != null && cb == picking/);
  const name = new RegExp('^' + P.match(/matches\("([^"]+)"\)/)[1].replace(/\\\\/g, '\\') + '$'); assert.ok(name.test(Date.now() + '.img')); for (const bad of ['../shared_prefs/a.xml', '1.img/..', 'a.img', '.img', '']) assert.ok(!name.test(bad), bad);
});
