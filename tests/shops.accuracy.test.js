// Real shops by their real names on real maps (shops.js, facade.js planWalls): the right ones, on the right walls, each
// with its own name on the sheet the walls read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { shopKind, signName, shopsFromTiles, giveShops, madeUp, stockOf, STOCK, SHOPS, OWN, BLANK } from '../src/shops.js';
import { CITY_SIGNS } from '../src/citynames.js';
import { planWalls, buildingLook, signRows, stockRow, SHEET, SIGNS, ROW, SHOP_BAY, SHOP_H, FLAG, opening, TRANSOM, unsunk, clearFloor, SUNK } from '../src/facade.js';
import { dressStreets } from '../src/dressing.js';
import { makeFrame } from '../src/geo.js';
import { tilesFor } from '../src/surround.js';
import { lonToPx, latToPx } from '../src/geo.js';

const box = (x0, z0, x1, z1) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];
const house = (id, x0, x1, more = {}) => ({ id, pts: box(x0, 8, x1, 20), h: 13, kind: 'apartments', ...more });
const toStreet = (mid, e) => e.nz < -0.9;          // the street is to the north, at z = 0
const frontOf = (b) => { const p = planWalls(b, buildingLook(b), { street: toStreet }); return { p, bays: p.quads.filter((q) => q.row === ROW.shop) }; };

test('what counts as a shop front', () => {
  for (const [c, s, k] of [['cafe', 'cafe', 'food'], ['bar', 'pub', 'food'], ['fast_food', 'fast_food', 'food'], ['grocery', 'supermarket', 'grocer'], ['shop', 'convenience', 'grocer'], ['shop', 'bicycle', 'bike'], ['clothing_store', 'clothes', 'shop'], ['shop', 'books', 'shop'], ['bank', 'bank', 'shop'],
    ['bicycle_parking', 'bicycle_parking', null], ['atm', 'atm', null], ['shop', 'vacant', null], ['parking', 'parking', null], ['place_of_worship', 'christian', null], ['bus', 'bus_stop', null], ['pitch', 'skateboard', null], [undefined, undefined, null]]) assert.equal(shopKind(c, s), k, `${c}/${s}`);
});

test('names as they are painted: no legal tail, no address, any script, never cut inside a word', () => {
  const n = (name) => signName({ name });
  assert.equal(n('Fong On'), 'Fong On'); assert.equal(n('  Joe\u00a0 Coffee (Broadway) '), 'Joe Coffee'); assert.equal(n('Cafe Nord - Copenhagen'), 'Cafe Nord'); assert.equal(n('Muster Optik GmbH'), 'Muster Optik'); assert.equal(n('7-Eleven'), '7-Eleven');
  assert.equal(n('豊洲ラーメン'), '豊洲ラーメン'); assert.equal(n('Кафе'), 'Кафе'); assert.equal(n('The Very Long Named Bakery And Coffee House'), 'The Very Long Named Bakery');
  for (const bad of ['', ' ', 'A', '-', '...', undefined, 5, 'Donaudampfschifffahrtsgesellschaftskapitaen']) assert.equal(signName({ name: bad }), null, String(bad));
  assert.ok([...n('Anything Goes Here For A While Ok')].length <= SHOPS.LETTERS); assert.equal(signName({ 'name:latin': 'Kaffe' }), 'Kaffe');
});

test('read from the map tiles, in the right place, each once', () => {
  const lat = 40.7107, lon = -73.9917, frame = makeFrame(lat, lon, 0.4), T = tilesFor(frame, 400).map((t) => ({ ...t, layers: { poi: { extent: 4096, features: [] } } }));
  const put = (x, z, props, type = 1) => { const g = frame.toGeo(x, z); for (const t of T) { const px = lonToPx(g.lon, t.z) / 256, py = latToPx(g.lat, t.z) / 256, p = [Math.round((px - t.x) * 4096), Math.round((py - t.y) * 4096)]; if (p[0] > -300 && p[0] < 4400 && p[1] > -300 && p[1] < 4400) t.layers.poi.features.push({ type, props, rings: [[p]] }); } };
  put(30, -20, { class: 'cafe', subclass: 'cafe', name: 'Tin Cup' }); put(-250, 200, { class: 'shop', subclass: 'books', name: 'Page One' }); put(10, 10, { class: 'atm', name: 'Cash' }); put(900, 0, { class: 'cafe', name: 'Too Far' }); put(5, 5, { class: 'cafe' });
  const S = shopsFromTiles(T, frame, 420); assert.deepEqual(S.map((s) => s.name).sort(), ['Page One', 'Tin Cup']);
  const c = S.find((s) => s.name === 'Tin Cup'); assert.ok(Math.hypot(c.x - 30, c.z + 20) < 0.6, `${c.x}, ${c.z}`); assert.equal(c.kind, 'food');
  assert.deepEqual(shopsFromTiles(null, frame), []); assert.deepEqual(shopsFromTiles([{ layers: {} }], frame), []);
});

test('each goes to the building it is in, or stands just outside of, and gets a slot of its own', () => {
  const A = house(1, 0, 16), B = house(2, 17, 33), C = house(3, 60, 70), far = house(4, 34, 40, { far: true });
  const names = giveShops([A, B, C, far], [{ x: 20, z: 6, kind: 'food', name: 'Bao' }, { x: 4, z: 12, kind: 'shop', name: 'Ink' }, { x: 12, z: 12, kind: 'food', name: 'Bao' }, { x: 5, z: 13, kind: 'shop', name: 'INK' }, { x: 48, z: 12, kind: 'food', name: 'Nowhere' }]);
  assert.deepEqual(names, ['Ink', 'Bao']); assert.deepEqual(A.shops.map((s) => [s.name, s.slot]), [['Ink', OWN], ['Bao', OWN + 1]]); assert.deepEqual(B.shops.map((s) => [s.name, s.slot]), [['Bao', OWN + 1]]);
  assert.equal(C.shops, null); assert.equal(far.shops, null);
  // the same whatever order the tiles come in; and no more names than the sheet holds
  const many = Array.from({ length: 240 }, (_, i) => ({ x: (i % 30) * 0.5, z: 9 + (i % 9), kind: 'shop', name: `Shop ${i}` })), one = giveShops([A], many), two = giveShops([A], [...many].reverse());
  assert.deepEqual(one, two); assert.equal(one.length, SHOPS.NAMES); assert.equal(A.shops.length, 240); assert.equal(A.shops.filter((s) => s.slot === BLANK).length, 240 - SHOPS.NAMES);
  assert.ok(Math.max(...A.shops.filter((s) => s.slot !== BLANK).map((s) => s.slot)) === OWN + SHOPS.NAMES - 1 && SIGNS.length === OWN && OWN + SHOPS.NAMES <= SHEET[0] * SHEET[1] && OWN + SHOPS.NAMES <= BLANK);
});

test('on the street side, in the bay nearest its dot; the bays between have a blank board; the back is as it was', () => {
  const b = house(7, 0, 26); giveShops([b], [{ x: 2, z: 9, kind: 'food', name: 'West' }, { x: 24, z: 9, kind: 'shop', name: 'East' }]);
  const { p, bays } = frontOf(b), n = Math.round(26 / SHOP_BAY); assert.equal(bays.length, n); assert.ok(bays.every((q) => q.nz < -0.9), 'only the street side');
  const at = (q) => (q.a.x + q.c.x) / 2, of = (name) => bays.find((q) => q.door === b.shops.find((s) => s.name === name).slot);
  assert.ok(at(of('West')) < 6 && at(of('East')) > 20, `${at(of('West'))}, ${at(of('East'))}`); assert.equal(bays.filter((q) => q.door === BLANK).length, n - 2);
  // the bays cover the front once, whole, and count on in step
  const L = bays.reduce((s, q) => s + Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z), 0); assert.ok(Math.abs(L - 26) < 1e-6); for (const q of bays) { assert.ok(Math.abs(q.u1 - q.u0 - 1) < 1e-6 && Math.abs(q.u0 - Math.round(q.u0)) < 1e-6); }
  assert.deepEqual(p.units[0].shops.filter(Boolean).map((s) => s.name).sort(), ['East', 'West']);
  // more shops than bays: each bay one name, none twice
  const c = house(8, 0, 11); giveShops([c], ['A1', 'B2', 'C3', 'D4'].map((name, i) => ({ x: 1 + i, z: 9, kind: 'shop', name }))); const d = frontOf(c).bays.map((q) => q.door); assert.equal(d.length, 2); assert.equal(new Set(d).size, 2); assert.ok(!d.includes(BLANK));
});

test('a building with no shop on the map keeps the front it had', () => {
  const plain = house(9, 0, 20), shop = house(10, 0, 20, { kind: 'shop' }), was = JSON.stringify([frontOf(plain).p.quads, frontOf(shop).p.quads]);
  giveShops([plain, shop], []); assert.equal(JSON.stringify([frontOf(plain).p.quads, frontOf(shop).p.quads]), was); assert.equal(frontOf(plain).bays.length, 0); assert.ok(frontOf(shop).bays.every((q) => q.door < OWN || q.door === 255), "the game's own names");
});

test('the sheet: every name in its own cell, a row a step, nothing over its neighbour', () => {
  const drawn = []; let row = -1;
  globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect(x, y, w) { if (w > 600) { row++; } }, fillText(t, x, y, w) { drawn.push([t, row, x, w]); }, getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(row + 1) }) }) }) };
  try {
    const [C, R, cw, ch] = SHEET, names = Array.from({ length: SHOPS.NAMES }, (_, i) => `N${i}`), all = [...SIGNS, ...names], g = signRows(all, ...SHEET); let n = 0, r = g.next(); while (!r.done) { n++; r = g.next(); }
    assert.equal(n, R); assert.equal(r.value.length, C * cw * R * ch); assert.ok(C * cw <= 2048 && R * ch <= 2048, 'no bigger than any phone takes');
    for (const [t, y, x, w] of drawn) { assert.equal(y * C + (x - cw / 2) / cw, all.indexOf(t), t); assert.ok(w <= cw - 24); }
    // the shader counts rows from the bottom of the picture: row 0 is the last lines
    assert.equal(r.value[(R * ch - 1) * C * cw], 1); assert.equal(r.value[0], R); assert.equal(drawn.length, all.length);
  } finally { delete globalThis.document; }
});

test('tables outside the café, crates outside the grocer, nothing in front of an empty shop but the odd planter', () => {
  const roads = [{ hw: 4.5, pts: [{ x: -300, z: 1.2 }, { x: 300, z: 1.2 }], walk: { left: true, right: true } }], seen = { food: {}, grocer: {}, bike: {}, none: 0 };
  const B = Array.from({ length: 40 }, (_, i) => ({ id: 500 + i * 13, pts: box(-200 + i * 10, 9.2, -190.5 + i * 10, 20), h: 13, kind: 'apartments' }));
  giveShops(B, B.map((b, i) => ({ x: b.pts[0].x + 1, z: 10, kind: ['food', 'grocer', 'bike'][i % 3], name: `S${i}` })));
  const D = dressStreets({ buildings: B, roads, max: 999 });
  for (const q of D) { const b = B.find((c) => q.x > c.pts[0].x && q.x < c.pts[1].x); if (q.z < 7.5 || !b) continue; const u = planWalls(b, buildingLook(b), { street: toStreet }).units[0], i = Math.floor((u.e.tx > 0 ? q.x - u.e.a.x : u.e.a.x - q.x) / u.bay), s = u.shops[i]; if (s) seen[s.kind][q.t] = (seen[s.kind][q.t] || 0) + 1; else seen.none++; }
  assert.ok(seen.food.cafe > 4 && !seen.food.stand, JSON.stringify(seen)); assert.ok(seen.grocer.stand > 3 && !seen.grocer.cafe, JSON.stringify(seen)); assert.ok(!seen.bike.cafe); assert.ok(seen.none < 10, JSON.stringify(seen));
  assert.ok(D.filter((q) => q.t === 'rack').length > 5, 'bike racks by the bike shops');
});

test('on a hill each shop stands on its own street, and the wall is whole: no gap, no overlap, nothing buried', () => {
  for (const h of [13, 9, 30, 4.6]) for (const kind of ['apartments', 'shop']) for (const rise of [0, 0.3, 0.9, 2.2, 4.1, 8]) for (const named of [false, true]) {
    const b = { ...house(31, 0, 24), h, kind }; if (named) giveShops([b], [{ x: 3, z: 9, kind: 'food', name: 'Hill' }]); const ground = 2, look = buildingLook(b);
    const opts = { street: toStreet, ground }, flat = planWalls(b, look, opts), p = planWalls(b, look, { ...opts, lift: (m, e) => (e.nz < -0.9 ? rise : 0) }), Q = p.quads.filter((q) => q.nz < -0.9);
    const roof = Math.max(...flat.quads.map((q) => q.y1)), low = Math.min(...flat.quads.map((q) => q.y0)), shops = Q.filter((q) => q.row === ROW.shop), l = 24;
    // the front is covered exactly once from the footing to the top
    const area = Q.reduce((s, q) => s + Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z) * (q.y1 - q.y0), 0); assert.ok(Math.abs(area - l * (roof - low)) < 1e-6, `${kind} ${h} up ${rise}: ${area} of ${l * (roof - low)}`);
    for (const q of Q) assert.ok(q.y1 > q.y0 - 1e-9 && Number.isFinite(q.v0) && Number.isFinite(q.v1), JSON.stringify(q));
    if (!shops.length) continue;
    const lifted = rise > 0.4 && shops[0].y0 > low + 1e-6;
    if (lifted) { for (const q of shops) { assert.ok(Math.abs(q.y0 - ground - rise) < 1e-6, 'the doorstep is at the pavement'); assert.ok(Math.abs(q.v0) < 1e-6); } assert.ok(p.units.every((u) => Math.abs(u.y - ground - rise) < 1e-6)); }
    else assert.deepEqual(Q, flat.quads.filter((q) => q.nz < -0.9), 'flat, or no room: as before');
    if (rise === 2.2 && h >= 9) assert.ok(lifted, `${kind} ${h}: lifted`);
    // the other walls do not move, and no window is cut by the shop below it: a row of windows starts where it is whole
    assert.deepEqual(p.quads.filter((q) => q.nz >= -0.9), flat.quads.filter((q) => q.nz >= -0.9));
    for (const q of Q) if (q.row !== ROW.shop && !(q.flags & FLAG.blank) && lifted) { const zero = q.y0 - q.v0 * q.floor, first = zero + (Math.ceil(q.v0 - 0.5) + 0.5) * q.floor; assert.ok(first - opening(q.row, q.bay, q.floor).hh > q.y0 - 1e-6, `a window from ${first} cut at ${q.y0}`); assert.ok(q.y0 >= ground + rise + SHOP_H - 1e-6); }
  }
});

test('where the map knows the shops, no made-up name stands among them', () => {
  const B = [house(41, 0, 20, { kind: 'shop' }), house(42, 21, 40, { kind: 'shop' }), house(43, 41, 60)], five = Array.from({ length: SHOPS.KNOWN }, (_, i) => ({ x: 1 + i * 4, z: 9, kind: 'shop', name: `Real ${i}` }));
  giveShops(B, five); const { p, bays } = frontOf(B[1]); assert.ok(bays.length > 2 && bays.every((q) => q.door === BLANK)); assert.deepEqual(p.units[0].shops, []); assert.equal(frontOf(B[2]).bays.length, 0, 'homes stay homes');
  giveShops(B, five.slice(1)); assert.ok(frontOf(B[1]).bays.every((q) => q.door < OWN || q.door === 255), 'a map with hardly any keeps the made-up ones');
});

test('a front the map draws in pieces still has one doorstep and one line of signs', () => {
  const b = { id: 51, h: 13, kind: 'shop', pts: [{ x: 0, z: 8 }, { x: 7, z: 8.02 }, { x: 13, z: 8 }, { x: 24, z: 8 }, { x: 24, z: 20 }, { x: 0, z: 20 }] };
  const p = planWalls(b, buildingLook(b), { street: toStreet, lift: (m) => 0.96 + m.x * 0.02 }), S = p.quads.filter((q) => q.row === ROW.shop); assert.ok(S.length > 1);
  assert.equal(new Set(S.map((q) => q.y0.toFixed(6))).size, 1); assert.ok(Math.abs(S[0].y0 - 1.2) < 0.02, `${S[0].y0}`);
});

test('what is in the window goes with the shop: the map\'s word first, then the name, then the kind', () => {
  const S = (...a) => Object.keys(STOCK).find((k) => STOCK[k] === stockOf(...a));
  for (const [want, ...a] of [['bakery', 'Mill', 'food', 'bakery'], ['tables', 'Mill', 'food', 'restaurant'], ['tables', 'Mill', 'food'], ['fruit', 'Mill', 'grocer', 'supermarket'], ['flowers', 'Mill', 'shop', 'florist'], ['books', 'Mill', 'shop', 'books'], ['bikes', 'Mill', 'bike', 'bicycle'], ['clothes', 'Mill', 'shop', 'clothes'], ['chairs', 'Mill', 'shop', 'hairdresser'], ['tools', 'Mill', 'shop', 'hardware'],
    ['fish', 'Mill', 'shop', 'seafood'], ['fish', 'Fish Market'], ['fish', 'Poissonnerie du Port'], ['tables', 'Fish & Chips'], ['boxes', 'Fishing Tackle'], ['meat', 'Mill', 'shop', 'butcher'], ['meat', 'Boucherie Sanzot'], ['washers', 'Laundromat'], ['washers', 'Mill', 'shop', 'laundry'], ['weights', 'Gym'], ['sofas', 'Furniture'], ['sofas', 'Antiques'],
    ['bakery', 'Boulangerie Petit'], ['bakery', 'Konditorei Wolf'], ['tables', 'Pizzeria Roma'], ['tables', 'Osteria Nove'], ['fruit', 'Corner Deli'], ['clothes', 'Tailor & Son'], ['books', 'Nine Lives Records'], ['decks', 'Wax & Wheels'], ['decks', 'Beacon Skate Co'], ['flowers', 'Flowers'], ['chairs', 'Barber'], ['toys', 'Mill', 'shop', 'toys'], ['toys', 'Spielwaren Kurz'], ['toys', 'Le Monde du Jouet'], ['boxes', 'Troy'], ['glasses', 'Mill', 'shop', 'optician'], ['glasses', 'Fielmann Optik'], ['glasses', 'Óptica Sol'], ['jewels', 'Mill', 'shop', 'jewelry'], ['jewels', 'Bijouterie Noir'], ['jewels', 'The Watchmaker'], ['boxes', 'Watch This'], ['pets', 'Mill', 'shop', 'pet'], ['pets', 'Aquarium Center'], ['boxes', 'Petra'], ['boxes', 'Carpet World'],
    ['screens', 'Mill', 'shop', 'electronics'], ['screens', 'Mill', 'shop', 'mobile_phone'], ['screens', 'Foto & Photo'], ['pharmacy', 'Mill', 'shop', 'pharmacy'], ['pharmacy', 'Farmacia Central'], ['pharmacy', 'Farmàcia Sants'], ['pharmacy', 'Linden-Apotheke'], ['fruit', 'Old Farm Stand'], ['wine', 'Mill', 'shop', 'alcohol_shop'], ['wine', 'Vinothek am Eck'], ['wine', 'Cave à Vin'], ['boxes', 'Vincent'], ['tables', 'Wine Bar Rosso'], ['tools', 'Quincaillerie Martin'], ['tools', 'Ferretería Gil'], ['boxes', 'Blockhouse'], ['boxes', 'Ajax'], ['boxes', '寿司']]) assert.equal(S(...a), want, a.join());
  const row = stockRow(['Mill', 'Ajax'], [STOCK.fruit]); assert.equal(row.length, 256); assert.equal(row[OWN], STOCK.fruit); assert.equal(row[OWN + 1], STOCK.boxes); SIGNS.forEach((n, i) => assert.equal(row[i], stockOf(n))); assert.ok(new Set(row.slice(0, OWN)).size >= 9, 'something of everything among the game\'s own');
  // the names a map gives keep their own beside them
  const names = giveShops([house(70, 0, 20)], [{ x: 4, z: 9, kind: 'food', name: 'Sol', sub: 'bakery' }, { x: 14, z: 9, kind: 'shop', name: 'Luna', sub: 'florist' }]); assert.deepEqual([...names], ['Sol', 'Luna']); assert.deepEqual(names.stock, [STOCK.bakery, STOCK.flowers]);
});

test('every kind of window has goods of its own in the shader, and only a greengrocer puts fruit outside', () => {
  const src = readFileSync(new URL('../src/facade.js', import.meta.url), 'utf8'); for (const [name, k] of Object.entries(STOCK)) if (k) assert.match(src, new RegExp(`\\n  ((\\} )?else )?if \\((k == \\d+ \\|\\| )*k == ${k}( \\|\\| k == \\d+)*\\) \\{`), name);
  assert.equal(new Set(Object.values(STOCK)).size, Object.keys(STOCK).length);
  assert.equal(shopKind('shop', 'butcher'), 'shop'); assert.equal(shopKind('shop', 'seafood'), 'shop'); assert.equal(shopKind('grocery', 'supermarket'), 'grocer');
  for (let id = 0; id < 400; id++) for (const q of madeUp(id, 4, SIGNS)) if (q && q.kind === 'grocer') assert.equal(stockOf(q.name), STOCK.fruit, q.name);
});

test('made-up shops: a name for each bay, never two alike side by side, the same every time, and a kind that fits', () => {
  let shut = 0, all = 0;
  for (let id = 0; id < 400; id++) { const a = madeUp(id, 6, SIGNS); assert.deepEqual(a, madeUp(id, 6, SIGNS)); a.forEach((q, i) => { all++; if (!q) { shut++; return; } assert.equal(q.name, SIGNS[q.slot]); if (i && a[i - 1]) assert.notEqual(q.slot, a[i - 1].slot); }); }
  assert.ok(shut / all > 0.03 && shut / all < 0.1, `${shut} of ${all}`);
  const kinds = new Map(); for (let id = 0; id < 400; id++) for (const q of madeUp(id, 6, SIGNS)) if (q) kinds.set(q.name, q.kind);
  assert.equal(kinds.size, OWN, 'every name turns up'); for (const [n, k] of [['RAMEN', 'food'], ['CORNER DELI', 'grocer'], ['BIKE REPAIR', 'bike'], ['BARBER', 'shop'], ['BAKERY', 'food'], ['GOOD BOOKS', 'shop']]) assert.equal(kinds.get(n), k, n);
});

test('a city block is not all pawn rooms: 64 trades, every kind of window among them, and no name on many fronts', () => {
  const kinds = new Set(SIGNS.map((n) => stockOf(n)));
  assert.equal(new Set(SIGNS).size, 64); assert.equal(SIGNS.length, OWN); assert.ok(SIGNS.every((n) => n.length <= SHOPS.LETTERS)); assert.equal(kinds.size, Object.keys(STOCK).length - 1); assert.ok(!kinds.has(STOCK.wine), 'wine only where a map has a wine shop');
  for (const [n, k] of [['MOON DUMPLINGS', 'tables'], ['THE OWL BOOKSHOP', 'books'], ['CITY CYCLES', 'bikes'], ['GREEN MARKET', 'fruit'], ['STAR SALON', 'chairs'], ['RIVET JEANS', 'clothes'], ['BLUE DOOR CAFE', 'bakery'], ['PLANT PARLOR', 'flowers'], ['SEVEN PLY SKATE SHOP', 'decks'], ['TOY BOX', 'toys'], ['OPTICIAN', 'glasses'], ['JEWELER', 'jewels'], ['PET SUPPLY', 'pets'], ['CAMERA SHOP', 'screens'], ['PHARMACY', 'pharmacy'], ['KEY & LOCK', 'tools'], ['HARDWARE', 'tools'], ['THE PAWN ROOM', 'boxes'], ['PRINT SHOP', 'books']]) assert.equal(stockOf(n), STOCK[k], n);
  const many = new Map(); let all = 0; for (let id = 0; id < 300; id++) for (const q of madeUp(id, 4, SIGNS)) if (q) { all++; many.set(q.name, (many.get(q.name) || 0) + 1); }
  assert.ok(Math.max(...many.values()) < all * 0.035, `the commonest is on ${Math.max(...many.values())} of ${all} fronts`);
});

test('only the names that show are painted: none of the game\'s own where the map knows its shops, and those are back in the app\'s city', async () => {
  const { useSigns, ownSigns, SIGN_SHEET, SIGN_GRID, SIGN_STOCK, OWN_SHEET } = await import('../src/facade.js'); let said = [];
  globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, fillText(t) { said.push(t); }, getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(9) }) }) }) };
  try {
    const few = Array.from({ length: SHOPS.KNOWN - 1 }, (_, i) => `Few ${i}`), many = Array.from({ length: 12 }, (_, i) => `Real ${i}`), now = () => Promise.resolve();
    await useSigns(many, now); assert.deepEqual(said, many); assert.deepEqual(SIGN_GRID.value.toArray(), SHEET.slice(0, 2)); const real = SIGN_SHEET.value; let gone = 0; real.addEventListener('dispose', () => gone++);
    const [C, R, cw, ch] = SHEET, line = (slot) => real.image.data[((R - 1 - Math.floor(slot / C)) * ch + 5) * C * cw + (slot % C) * cw + 5]; assert.equal(line(0), 0); assert.equal(line(OWN + 3), 9);
    said = []; ownSigns(); assert.deepEqual(said, [...SIGNS, ...CITY_SIGNS]); assert.deepEqual(SIGN_GRID.value.toArray(), OWN_SHEET); assert.equal(gone, 1, 'the other sheet is let go'); const own = SIGN_SHEET.value;
    said = []; await useSigns(few, now); assert.deepEqual(said, [...SIGNS, ...few], 'a map with hardly any shops keeps the game\'s own beside them');
    // nobody waits: blank boards at once, the names later, and never those of a place you have left
    const waits = [], slow = () => new Promise((r) => waits.push(r)), first = useSigns(many, slow), blank = SIGN_SHEET.value; assert.equal(blank.image.width, 1); assert.equal(blank.image.data[0], 0); assert.equal(SIGN_STOCK.value.image.data[OWN], stockOf(many[0]));
    const second = useSigns(few, now); await second; const kept = SIGN_SHEET.value; assert.notEqual(kept, blank); said = []; waits.splice(0).forEach((r) => r()); await first; assert.equal(SIGN_SHEET.value, kept); assert.equal(said.length, 0);
    ownSigns(); said = []; await useSigns(null, now); assert.equal(SIGN_SHEET.value, own); assert.equal(said.length, 0, 'painted once');
  } finally { delete globalThis.document; }
});

test('over a shop there are windows, however high the building and the street: never a blank wall over 2.2 m between the sign and the roof', () => {
  for (let h = 4.4; h < 16; h += 0.23) for (const rise of [0, 0.5, 0.9, 1.6, 2.4]) for (const id of [31, 77, 1204]) {
    const b = { ...house(id, 0, 24), h, kind: 'shop' }, p = planWalls(b, buildingLook(b), { street: toStreet, lift: (m, e) => (e.nz < -0.9 ? rise : 0) }), Q = p.quads.filter((q) => q.nz < -0.9), shops = Q.filter((q) => q.row === ROW.shop); if (!shops.length) continue;
    // up the middle of a bay: where the last window ends, or the small ones over the sign (facade.js TRANSOM: from 4.2 m to 10 cm under the ceiling)
    let top = shops[0].y0 - shops[0].v0 * shops[0].floor + 3.9; if (shops[0].floor > TRANSOM) top = shops[0].y0 - shops[0].v0 * shops[0].floor + shops[0].floor - 0.1; let gap = 0;
    for (const q of Q.filter((q) => q.row !== ROW.shop && !(q.flags & FLAG.blank) && q.y0 > shops[0].y0 + 1).sort((m, n) => m.y0 - n.y0)) { const zero = q.y0 - q.v0 * q.floor, o = opening(q.row, q.bay, q.floor); for (let f = Math.ceil(q.v0 - 0.5); f < q.floors; f++) { const c = zero + (f + 0.5) * q.floor; gap = Math.max(gap, c - o.hh - top); top = c + o.hh; } }
    gap = Math.max(gap, h - top); assert.ok(gap < 2.2, `${h.toFixed(2)} m high, street up ${rise}: ${gap.toFixed(2)} m of nothing`);
  }
});

test('no window runs into the ground on a slope: plain wall there, every other window stays, and the wall is whole', () => {
  let cut = 0, kept = 0;
  for (const h of [6, 9.5, 14, 27]) for (const kind of ['apartments', 'house']) for (const id of [31, 77, 1204, 5]) for (const rise of [0, 0.04, 0.12, 0.3]) {
    const b = { ...house(id, 0, 26), h, kind }, look = buildingLook(b), land = (x) => rise * x, plan = planWalls(b, look, { street: toStreet, foot: 1 }), cutQ = unsunk(plan.quads, land), size = (Q) => Q.reduce((s, q) => s + Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z) * (q.y1 - q.y0), 0);
    assert.ok(Math.abs(size(cutQ) - size(plan.quads)) < 1e-6, 'the same wall'); assert.equal(unsunk(plan.quads, null), plan.quads);
    if (!rise) { assert.deepEqual(cutQ, plan.quads, 'flat: nothing changes'); continue; }
    // each window by where it is: [quad, bay, floor] -> its middle and its foot
    const windows = (Q) => { const out = new Map(); for (const q of Q) { if (q.flags & FLAG.blank || q.row === ROW.shop || q.row === ROW.lobby || q.row === ROW.industrial) continue; const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z), o = opening(q.row, q.bay, q.floor), zero = q.y0 - q.v0 * q.floor;
      for (let i = Math.ceil(q.u0 - 0.5); i + 0.5 < q.u1; i++) for (let f = Math.max(0, Math.ceil(q.v0 - 0.5)); f < q.floors && (f + 0.5) * q.floor + zero < q.y1; f++) { const s = (i + 0.5 - q.u0) * q.bay / l, x = q.a.x + (q.c.x - q.a.x) * s, z = q.a.z + (q.c.z - q.a.z) * s, y = zero + (f + 0.5) * q.floor; out.set([x, z, y].map((v) => v.toFixed(3)).join(), { x, foot: y - o.hh, half: q.nz ? o.hw : 0, door: !!(q.flags & (FLAG.door | FLAG.back)) && i === q.door }); } } return out; };
    const was = windows(plan.quads), now = windows(cutQ);
    for (const key of now.keys()) assert.ok(was.has(key), 'no window that was not there');
    for (const [key, w] of was) { const free = w.foot - land(Math.min(26, w.x + w.half)); if (w.door) assert.ok(now.has(key), 'the door stays'); else if (now.has(key)) { kept++; assert.ok(free > 0, `a window ${(-free).toFixed(2)} m in the ground`); } else { cut++; assert.ok(free < SUNK.clear + SUNK.off * rise + 1e-6, `gone, though ${free.toFixed(2)} m clear`); } }
  }
  assert.ok(cut > 60 && kept > 1000, `${cut} gone, ${kept} left`);
});
