// Real houses where the map has none: read out of a big tile file, made square, and only put where there is room for them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { tileNumber, readHead, readDirectory, findEntry, TileFile } from '../src/pmtiles.js';
import { newest, squared, footprints, tilesRound, touches, roomFor, housesMissing, CLEAR, EMPTY, SQUARE } from '../src/footprints.js';
import { pack, unpack, isMore, MORE } from '../src/morehouses.js';
import { decode } from '../src/mvt.js';
import { lonToPx, latToPx, makeFrame } from '../src/geo.js';
import { surroundFromTiles } from '../src/surround.js';
import { unpackPlace } from '../src/baked.js';
import { parkPlace, attributionHTML } from '../src/geodata.js';
import { PORTAL_POLICY, WEB_POLICY } from '../src/portal.js';

const C = { lat: -22.86, lon: -43.34 }, KY = 110574, KX = 111320 * Math.cos((C.lat * Math.PI) / 180);
const geo = (p) => p.map(([x, y]) => ({ lat: C.lat + y / KY, lon: C.lon + x / KX })), back = (g) => g.map((v) => [(v.lon - C.lon) * KX, (v.lat - C.lat) * KY]);
const rect = (x, y, w, d) => [[x, y], [x + w, y], [x + w, y + d], [x, y + d], [x, y]], size = (p) => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return Math.abs(a / 2); };

// ---- a small file, written the way the format says
const num = (v) => { const o = []; do { const c = v % 128; v = Math.floor(v / 128); o.push(v ? c + 128 : c); } while (v); return o; }, bytes = (f, b) => [...num(f * 8 + 2), ...num(b.length), ...b], int = (f, v) => [...num(f * 8), ...num(v)], str = (s) => [...new TextEncoder().encode(s)], zig = (v) => (v < 0 ? -v * 2 - 1 : v * 2);
function houseTile(list) {          // list: [{ ring: [[x, y]] in tile units, props }]
  const keys = [], vals = [], feats = list.map(({ ring, props }) => {
    const tags = Object.entries(props).flatMap(([k, v]) => { if (!keys.includes(k)) keys.push(k); vals.push(typeof v === 'boolean' ? int(7, +v) : typeof v === 'number' ? int(5, v) : bytes(1, str(v))); return [keys.indexOf(k), vals.length - 1]; }), g = [9, zig(ring[0][0]), zig(ring[0][1]), ((ring.length - 1) << 3) | 2];
    for (let i = 1; i < ring.length; i++) g.push(zig(ring[i][0] - ring[i - 1][0]), zig(ring[i][1] - ring[i - 1][1])); g.push(15); return bytes(2, [...bytes(2, tags.flatMap(num)), ...int(3, 3), ...bytes(4, g.flatMap(num))]);
  });
  return Uint8Array.from(bytes(3, [...int(15, 2), ...bytes(1, str('building')), ...feats.flat(), ...keys.flatMap((k) => bytes(3, str(k))), ...vals.flatMap((v) => bytes(4, v)), ...int(5, 4096)]));
}
const directory = (l) => gzipSync(Uint8Array.from([...num(l.length), ...l.flatMap((e, i) => num(e.id - (i ? l[i - 1].id : 0))), ...l.flatMap((e) => num(e.run)), ...l.flatMap((e) => num(e.len)), ...l.flatMap((e) => num(e.at + 1))]));
function archive(tiles) {           // tiles: [{ z, x, y, data }]; half of them a directory further down
  const body = [], list = []; let at = 0; for (const t of tiles) { const b = gzipSync(t.data); list.push({ id: tileNumber(t.z, t.x, t.y), run: 1, len: b.length, at }); body.push(b); at += b.length; } list.sort((a, b) => a.id - b.id);
  const half = list.length >> 1, leaf = directory(list.slice(half)), root = directory([...list.slice(0, half), { id: list[half].id, run: 0, len: leaf.length, at: 0 }]), h = Buffer.alloc(127); h.write('PMTiles'); h[7] = 3; [[8, 127], [16, root.length], [40, 127 + root.length], [48, leaf.length], [56, 127 + root.length + leaf.length], [64, at]].forEach(([o, v]) => h.writeBigUInt64LE(BigInt(v), o)); h[97] = 2; h[98] = 2; h[99] = 1; h[100] = 0; h[101] = 14;
  return Buffer.concat([h, root, leaf, ...body]);
}

test('tiles are numbered along the curve of the format, and a tile comes back out of a file by its place', async () => {
  // (the numbers the format gives itself)
  assert.deepEqual([[0, 0, 0], [1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0], [2, 0, 0]].map((t) => tileNumber(...t)), [0, 1, 2, 3, 4, 5]); assert.equal(tileNumber(12, 3423, 1763), 19078479);
  const all = new Set(); for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) all.add(tileNumber(4, x, y)); assert.equal(all.size, 256); assert.equal(Math.min(...all), 85); assert.equal(Math.max(...all), 340);
  const tiles = []; for (let i = 0; i < 9; i++) tiles.push({ z: 14, x: 6200 + (i % 3), y: 9270 + Math.floor(i / 3), data: Uint8Array.from([i, i * 2, 7]) }); const f = archive(tiles), asked = [];
  const F = new TileFile('u', async (u, a, n) => { asked.push([a, n]); return new Uint8Array(f.subarray(a, Math.min(f.length, a + n))); });
  for (const t of tiles) assert.deepEqual([...await F.tile(t.z, t.x, t.y)], [...t.data]); assert.equal(await F.tile(14, 1, 1), null); assert.equal(await F.tile(15, 6200, 9270), null);
  assert.equal(asked.length, 1 + 1 + tiles.length, 'the front once, the further directory once, each tile once'); asked.length = 0; const G = new TileFile('u', async (u, a, n) => { asked.push([a, n]); return new Uint8Array(f.subarray(a, Math.min(f.length, a + n))); }); assert.deepEqual((await Promise.all(tiles.map((t) => G.tile(t.z, t.x, t.y)))).map((b) => b[0]), tiles.map((t) => t.data[0])); assert.equal(asked.length, 2 + tiles.length, 'and as few when all are asked for at once'); assert.throws(() => readHead(new Uint8Array(200)));
  assert.equal(findEntry([{ id: 5, run: 3 }, { id: 9, run: 1 }], 7).id, 5); assert.equal(findEntry([{ id: 5, run: 3 }, { id: 9, run: 1 }], 8), null); assert.equal(findEntry([{ id: 5, run: 1 }], 2), null); assert.equal(readDirectory([0]).length, 0);
});

test('the newest file on the list is taken', () => {
  const xml = ['2026-11-18.0', '2026-12-16.0', '2026-10-21.0'].map((d) => `<CommonPrefixes><Prefix>tiles/${d}/</Prefix></CommonPrefixes>`).join(''); assert.match(newest(xml), /^https:\/\/[^/]+\/tiles\/2026-12-16\.0\/buildings\.pmtiles$/); assert.equal(newest('<x/>'), null);
});

test('crooked outlines get square corners, stay where they are and as big as they are', () => {
  for (const turn of [0, 0.3, 0.7, 1.2]) for (const shape of [[[0, 0], [12, 0], [12, 8], [0, 8]], [[0, 0], [14, 0], [14, 6], [7, 6], [7, 11], [0, 11]]]) {
    const c = Math.cos(turn), s = Math.sin(turn), off = [0.2, -0.25, 0.15, -0.1, 0.22, -0.2], p = shape.map(([x, y], i) => [x + off[i], y - off[(i + 2) % 6]]).map(([x, y]) => [x * c - y * s + 40, x * s + y * c - 9]), q = squared(p); assert.equal(q.length, shape.length);
    for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], d = q[(i + 2) % q.length], u = [b[0] - a[0], b[1] - a[1]], v = [d[0] - b[0], d[1] - b[1]]; assert.ok(Math.abs(u[0] * v[0] + u[1] * v[1]) < 1e-6 * Math.hypot(...u) * Math.hypot(...v), 'square'); assert.ok(Math.min(...p.map((w) => Math.hypot(w[0] - q[i][0], w[1] - q[i][1]))) < 0.8, 'near its own corner'); }
    assert.ok(Math.abs(size(q) / size(p) - 1) <= SQUARE.area);
  }
  assert.equal(squared([[0, 0], [10, 0], [5, 9]]), null, 'not a triangle'); assert.equal(squared(Array.from({ length: 12 }, (_, i) => [9 * Math.cos(i * Math.PI / 6), 9 * Math.sin(i * Math.PI / 6)])), null, 'nor a round one');
});

test('a tile gives the houses the map does not have: where they stand, near enough, and none twice', () => {
  const [t] = tilesRound(C, 1), un = ([x, y]) => { const g = geo([[x, y]])[0]; return [Math.round((lonToPx(g.lon, 14) / 256 - t.x) * 4096), Math.round((latToPx(g.lat, 14) / 256 - t.y) * 4096)]; }, h = (x, y, props) => ({ ring: rect(x, y, 14, 10).slice(0, 4).map(un), props: { id: '08b2a100d2ca5fff' + (x + 500).toString(16), '@geometry_source': 'Microsoft ML Buildings', ...props } });
  const tile = houseTile([h(30, 20, { height: 7 }), h(60, 20, { '@geometry_source': 'OpenStreetMap' }), h(90, 20, { is_underground: true }), h(30, 60, { '@geometry_source': 'Google Open Buildings' }), h(700, 20, {})]), l = footprints(tile, t, C, 400);
  assert.equal(l.length, 2); assert.deepEqual(l.map((q) => q.height), [7, 0]); assert.ok(l.every((q) => isMore(q))); for (const id of ['ffffffff-ffff-ffff-ffff-ffffffffffff', '0', '']) assert.ok(isMore(footprints(houseTile([h(30, 20, { id })]), t, C, 400)[0]), id); const p = back(l[0].geometry); assert.equal(p.length, 5); assert.deepEqual(p[0], p[4]);
  const mid = [0, 1].map((k) => p.slice(0, 4).reduce((s, v) => s + v[k], 0) / 4); assert.ok(Math.hypot(mid[0] - 37, mid[1] - 25) < 1, `${mid}`); assert.ok(Math.abs(size(p) - 140) < 15, `${size(p)}`);
  // reading only the near ones gives the same as reading all
  const all = decode(tile).building.features, few = decode(tile, ['building'], { only: ['height'], near: (x, y) => x < un([500, 0])[0] }).building.features; assert.equal(all.length, 5); assert.equal(few.length, 4); assert.deepEqual(few[0].rings, all[0].rings); assert.deepEqual(few[0].props, { height: 7 }); assert.equal(all[0].props.height, 7);
  assert.deepEqual(unpack(pack(l)).map((q) => [q.id, q.height, q.geometry.length]), l.map((q) => [q.id, q.height, q.geometry.length])); assert.ok(Math.abs(unpack(pack(l))[0].geometry[1].lat - l[0].geometry[1].lat) < 1e-6);
});

const way = (id, tags, p) => ({ type: 'way', id, tags, geometry: geo(p) }), house = (id, x, y, w = 10, d = 8) => ({ id, height: 0, geometry: geo(rect(x, y, w, d)) });
test('houses only go where the map leaves room: not on the skatepark, a pitch, water, a street, a railway or another house', () => {
  const ring = geo(rect(-15, -10, 30, 20)), map = [way(1, { building: 'yes' }, rect(60, 0, 12, 12)), way(2, { leisure: 'pitch' }, rect(60, 40, 40, 20)), way(3, { highway: 'residential' }, [[-200, 30], [200, 30]]), way(4, { natural: 'water' }, rect(-100, -100, 40, 40)), way(5, { railway: 'rail' }, [[-200, -40], [200, -40]]), way(6, { highway: 'residential', tunnel: 'yes' }, [[-200, -150], [200, -150]]), way(7, { highway: 'footway' }, [[120, -200], [120, 200]]), way(8, { leisure: 'park' }, rect(-300, -300, 600, 600))];
  const ok = (h) => roomFor([h], map, ring, C).length === 1;
  assert.ok(!ok(house(20, 0, 0)), 'the bowls'); assert.ok(!ok(house(21, 16, -4)), 'right beside the skatepark'); assert.ok(ok(house(22, 30, -4)));
  assert.ok(!ok(house(23, 64, 6)), 'on a house of the map'); assert.ok(!ok(house(24, 62, 2, 4, 5)), 'inside it'); assert.ok(!ok(house(25, 55, -5, 30, 30)), 'around it'); assert.ok(ok(house(26, 72.2, 0)), 'wall to wall with it');
  assert.ok(!ok(house(27, 70, 45)), 'on the pitch'); assert.ok(!ok(house(28, -90, -90)), 'in the water'); assert.ok(!ok(house(29, -60, 26)), 'on the street'); assert.ok(ok(house(30, -60, 33.5)), 'beside it'); assert.ok(!ok(house(31, -30, -44)), 'on the rails'); assert.ok(ok(house(32, -30, -154)), 'over a tunnel'); assert.ok(!ok(house(33, 115, -90)), 'across a path'); assert.ok(ok(house(34, -200, 100)), 'in a park a house may stand');
  const both = roomFor([house(40, 150, 100), house(41, 153, 102)], map, ring, C); assert.equal(both.length, 1); assert.deepEqual(both[0].tags, { building: 'yes' }); assert.equal(both[0].type, 'way'); assert.equal(roomFor([{ ...house(42, 150, 100), height: 9.5 }], map, ring, C)[0].tags.height, '9.5');
  assert.equal(roomFor([house(50, 150, 100), house(51, 40, 100), house(52, 180, 100)], map, ring, C, 1)[0].id, 51, 'the nearest first'); assert.ok(!roomFor([house(53, 0, 0)], [], [], C).length, 'nor on a spot without an outline');
  assert.ok(touches([[0, 0], [4, 0], [4, 4], [0, 4]], [[5, -5], [5, 9]], 1.1) && !touches([[0, 0], [4, 0], [4, 4], [0, 4]], [[5, -5], [5, 9]], 0.9));
});

test('a town without its houses is told from one that has them, and from the country', () => {
  const streets = []; for (let i = -4; i <= 4; i++) streets.push(way(i + 10, { highway: 'residential' }, [[-400, i * 80 + 5], [400, i * 80 + 5]])); const houses = []; for (let x = -400; x < 400; x += 20) for (let i = -4; i <= 4; i++) houses.push(way(1000 + houses.length, { building: 'house' }, rect(x, i * 80 + 15, 12, 10)));
  assert.equal(housesMissing(streets, C, 400).missing, true); assert.equal(housesMissing(streets.concat(houses), C, 400).missing, false); assert.equal(housesMissing([way(1, { highway: 'track' }, [[-400, 0], [400, 0]]), way(2, { highway: 'residential' }, [[-300, 90], [300, 90]])], C, 400).missing, false, `fewer than ${EMPTY.least} squares`);
  const half = housesMissing(streets.concat(houses.filter((h) => back(h.geometry)[0][0] < 0)), C, 400); assert.equal(half.missing, true); assert.ok(half.bare / half.all > 0.4 && half.bare / half.all < 0.6);
});

test('far houses the map lacks join the view beyond the park, not the ground you skate', () => {
  const frame = makeFrame(C.lat, C.lon, 0), more = [house(1, 600, 0), house(2, 100, 0), house(3, 900, 0), { ...house(4, 0, 650), height: 12 }], l = surroundFromTiles([], frame, { R: 800, skip: (x, z) => Math.abs(x) <= 400 && Math.abs(z) <= 400, more }); assert.equal(l.length, 2);
  assert.ok(Math.abs(l[0].d - 605) < 2 && l[0].pts.length === 4 && l[0].h > 2); assert.equal(l[1].h, 12); assert.equal(surroundFromTiles([], frame, { R: 800 }).length, 0);
});

test('Rio, Addis Ababa and Grand Cayman have their houses, clear of the skatepark, and the credit names who drew them', () => {
  for (const [p, least] of [['madureira', 1500], ['addis', 700], ['blackpearl', 150]]) {
    const o = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${p}.json`, import.meta.url)))), more = o.around.filter(isMore), { ring, center } = parkPlace(o.park, o.lat, o.lon); assert.ok(more.length >= least, `${p} ${more.length}`); assert.equal(new Set(o.around.map((e) => e.type + e.id)).size, o.around.length, 'none twice');
    const again = roomFor(more.map((e) => ({ ...e, height: 0 })), o.around.filter((e) => !isMore(e)), ring, center).length; assert.ok(again >= more.length * 0.985, `${p}: each has its room (${again} of ${more.length}; the last digits are rounded off in the file)`);
  }
  assert.match(attributionHTML(), /docs\.overturemaps\.org\/attribution\/"[^>]*>Overture Maps<\/a>/); assert.equal(PORTAL_POLICY.houses, false); assert.equal(WEB_POLICY.houses, true); assert.ok(MORE.wait <= 5000 && CLEAR.park >= 3);
});
