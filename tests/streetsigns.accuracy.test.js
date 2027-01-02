// The signs with the streets' names (streetsigns.js): the right name at the right street, where a post may stand or a plaque can hang, to be
// read from the right side, and painted at the place on the sheet that the board looks up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { createCity } from '../src/citystreets.js';
import { CITY_SIGNS, STREETS } from '../src/citynames.js';
import { SIGNS_AT, STOP, drawStreetSigns, plaqueHeight, signStyle, streetName } from '../src/streetsigns.js';
import { newBlades } from '../src/blades.js';
import { OWN } from '../src/shops.js';
import { FLAG, ROW, SHOP_H, buildingLook, opening, planWalls } from '../src/facade.js';

const place = (id) => { const d = unpackPlace(JSON.parse(fs.readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))); return { ...assembleLevel({ id: 'way/1', name: id, lat: d.lat, lon: d.lon, ring: d.park ? ringOf(d.park) : [], parkTags: {}, around: d.around }), region: d.lon < -50 && d.lat > 14 ? 'na' : 'world' }; };
const nearRoad = (roads, x, z, want) => { let best = { d: Infinity }; for (const r of roads) { if (!want(r)) continue; for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (l * l))), px = a.x + dx * t - x, pz = a.z + dz * t - z, d = Math.hypot(px, pz); if (d < best.d) best = { d, r, dx: dx / l, dz: dz / l, px: px / (d || 1), pz: pz / (d || 1) }; } } return best; };

test('a name is cut short the way a sign has it, and only in North America', () => {
  for (const [a, b] of [['Northwest 54th Street', 'NW 54th St'], ['24th Avenue Northwest', '24th Ave NW'], ['Avenue of the Americas', 'Avenue of the Americas'], ['Broadway', 'Broadway'], ['North Street', 'North St'], ['Street', 'Street'], ['East Boulevard Drive', 'E Boulevard Dr'], ['West End Avenue', 'W End Ave']]) assert.equal(streetName(a, 'na'), b);
  assert.equal(streetName('Rue Pomme-d\'Or', 'world'), 'Rue Pomme-d\'Or'); assert.equal(streetName('London Road', 'world'), 'London Road'); assert.equal(streetName('', 'na'), null); assert.equal(streetName(undefined, 'world'), null);
  assert.equal(signStyle('asia', 'world'), null); assert.equal(signStyle('paris', 'world').on, 'wall'); assert.equal(signStyle('brick', 'na').on, 'post');
});

for (const [name, L] of [['Ballard, Seattle', () => place('ballard')], ['the app\'s own city', () => { const { town } = createCity(); return { ...town, region: 'na' }; }]]) test(`${name}: every blade names the street it runs along, every light the one you come to`, () => {
  const { nameplates: S, roads, traffic, buildings, region } = L(); let blades = 0, arms = 0, stops = 0; assert.ok(S.posts.length > 7 && S.names.length > 5);
  for (const b of S.boards) {
    const n = S.names[b.name]; assert.ok(n, 'a name on the sheet'); if (b.stop) { stops++; assert.equal(n, STOP); assert.ok(traffic.signs.some((s) => Math.hypot(s.x - b.x, s.z - b.z) < 0.1 && s.fx === b.nx)); continue; }
    const q = nearRoad(roads, b.x, b.z, (r) => streetName((r.tags || {}).name, region) === n); assert.ok(q.d < 30, `${n}: ${q.d.toFixed(1)} m off`);
    // (some of it, by here: a street may turn at the corner)
    if (b.two) { blades++; assert.ok(roads.some((r) => streetName((r.tags || {}).name, region) === n && r.pts.slice(1).some((c, i) => { const a = r.pts[i], l = Math.hypot(c.x - a.x, c.z - a.z) || 1; return Math.abs(((c.x - a.x) * b.tx + (c.z - a.z) * b.tz) / l) > 0.95 && Math.min(Math.hypot(a.x - b.x, a.z - b.z), Math.hypot(c.x - b.x, c.z - b.z), Math.hypot((a.x + c.x) / 2 - b.x, (a.z + c.z) / 2 - b.z)) < 30; })), `${n} runs another way`); assert.ok(b.y - b.h / 2 >= SIGNS_AT.post - 1e-9); assert.ok(S.posts.some((p) => p.x === b.x && p.z === b.z)); }
    else { arms++; assert.ok(Math.abs(q.dx * b.nx + q.dz * b.nz) < 0.8, `${n} is the street itself`); assert.ok(b.y - b.h / 2 > 5); }
  }
  assert.ok(blades > 13 && arms > 5 && stops === traffic.signs.length, `${blades}, ${arms}, ${stops}`);
  const inside = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].z > z) !== (r[j].z > z) && x < ((r[j].x - r[i].x) * (z - r[i].z)) / (r[j].z - r[i].z) + r[i].x) c = !c; return c; };
  for (const p of S.posts.filter((q) => q.own)) { assert.ok(!buildings.some((b) => inside(p.x, p.z, b.pts)), 'in a house'); assert.ok(nearRoad(roads, p.x, p.z, () => true).d > 2.4, 'in the street'); assert.ok(![...traffic.signs, ...traffic.signals].some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.7)); }
});

test('the city\'s signs have the names the story uses, each at its place on the city\'s own sheet', () => {
  assert.deepEqual(CITY_SIGNS, [...new Set(STREETS.map((n) => streetName(n, 'na'))), STOP]); const { town } = createCity(); assert.equal(town.nameplates.names, CITY_SIGNS); town.roads.forEach((r, i) => assert.equal(r.tags.name, STREETS[i]));
  assert.ok(new Set(town.nameplates.boards.map((b) => b.name)).size > 10, 'nearly every street is signed somewhere');
});

for (const id of ['bordeaux', 'macba']) test(`${id}: every plaque hangs on a wall that looks at the street it names`, () => {
  const { nameplates: S, roads, region } = place(id); assert.ok(S.boards.length > 25, `${S.boards.length}`); assert.equal(S.posts.length, 0);
  for (const b of S.boards) {
    const n = S.names[b.name], q = nearRoad(roads, b.x, b.z, (r) => (r.tags || {}).name && streetName(r.tags.name, region) === n); assert.ok(q.d < 22, `${n} ${q.d}`); assert.ok(q.px * b.nx + q.pz * b.nz > 0.5, `${n}: its street is behind the wall`); assert.ok(Math.abs(q.dx * b.tx + q.dz * b.tz) > 0.8);
    const P = b.house.pts, off = Math.min(...P.map((p, i) => { const c = P[(i + 1) % P.length], dx = c.x - p.x, dz = c.z - p.z, l = Math.hypot(dx, dz) || 1, s = ((b.x - p.x) * dx + (b.z - p.z) * dz) / l; return s < b.w / 2 || s > l - b.w / 2 ? Infinity : Math.abs((b.x - p.x) * dz - (b.z - p.z) * dx) / l; })); assert.ok(off < 1e-6, 'on the wall, whole');
  }
  for (const a of S.boards) for (const b of S.boards) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 1.4);
});

test('a plaque is clear of the windows, and over the board of a shop', () => {
  const pts = [{ x: 0, z: 0 }, { x: 14, z: 0 }, { x: 14, z: 10 }, { x: 0, z: 10 }]; let homes = 0, shops = 0;
  for (const climate of ['paris', 'med', 'euro']) for (let id = 1; id < 60; id++) for (const kind of ['apartments', 'shop']) {
    const b = { id, h: 15, kind, pts }, look = buildingLook(b, climate), plan = planWalls(b, look, { ground: 2, roof: 17, street: (m, e) => e.nz < -0.9 }), q = { x: 0.8, z: 0, nx: 0, nz: -1, wall: true }, y = plaqueHeight(plan, q), h = SIGNS_AT.plaque[0] / 2; assert.ok(y !== null);
    const at = plan.quads.find((p) => p.nz < -0.9 && p.flags & FLAG.ground); if (at.row === ROW.shop) { shops++; assert.ok(Math.abs(y - h - 2 - SHOP_H - 0.14) < 1e-6); continue; }
    const o = opening(at.row, at.bay, at.floor), zero = at.y0 - at.v0 * at.floor; homes++; assert.ok(y - h >= zero + at.floor / 2 + o.hh + 0.04, 'over the window'); assert.ok(y + h < zero + 1.5 * at.floor - o.hh, 'and under the next');
  }
  assert.ok(homes > 60 && shops > 60);
});

test('whoever stands before a sign reads it from left to right, upright, and from both sides of a blade', () => {
  const style = signStyle('brick', 'na'), names = ['Main St', STOP]; for (const yaw of [0, 0.7, 2.1, 4]) for (const [board, faces] of [[{ two: true, h: 0.21, w: 0.9, name: 0 }, 2], [{ two: false, h: 0.42, w: 1.6, name: 0 }, 1], [{ stop: true, h: 0.76, w: 0.76, name: 1 }, 1], [{ wall: true, h: 0.31, w: 0.9, name: 0 }, 1]]) {
    const n = [Math.sin(yaw), Math.cos(yaw)], B = newBlades(), q = { x: 3, z: -2, gx: 3, gz: -2, y: 2.5, nx: n[0], nz: n[1], tx: -n[1], tz: n[0], ...board }; assert.equal(drawStreetSigns(B, { boards: [q], names, style: board.wall ? { ...style, rim: [0, 0, 0] } : style }, 100, () => 1), 1); let read = 0;
    for (let i = 0; i < B.name.length / 3; i += 4) {
      if (B.name[i * 3] < 0) continue; read++; assert.equal(B.name[i * 3], 100 + board.name); const p = (k) => B.pos.slice((i + k) * 3, (i + k) * 3 + 3), u = (k) => B.name.slice((i + k) * 3 + 1, (i + k) * 3 + 3), N = B.nor.slice(i * 3, i * 3 + 3), right = [N[2], -N[0]];
      const [a, b, c] = [p(0), p(1), p(2)]; assert.ok((b[0] - a[0]) * right[0] + (b[2] - a[2]) * right[1] > 0.3 === u(1)[0] > u(0)[0]); assert.ok(u(1)[0] > u(0)[0]); assert.ok(c[1] > b[1] && u(2)[1] > u(1)[1]);
      // letters as wide as they are high on the sheet, 8.3 to 1 (those of a stop sign are narrower)
      const W = Math.hypot(b[0] - a[0], b[2] - a[2]) / (u(1)[0] - u(0)[0]), H = (c[1] - b[1]) / (u(2)[1] - u(1)[1]); assert.ok(Math.abs(W / H - (board.stop ? 6.5 : 8.3)) < 0.1, `${(W / H).toFixed(2)}`);
      const e1 = b.map((v, k) => v - a[k]), e2 = c.map((v, k) => v - a[k]), cr = [e1[1] * e2[2] - e1[2] * e2[1], 0, e1[0] * e2[1] - e1[1] * e2[0]]; assert.ok(cr[0] * N[0] + cr[2] * N[2] > 0, 'it faces the way it says');
    }
    assert.equal(read, faces);
  }
});

test('the sheet has the streets after the shops, in their own plain letters, and grows if it must', async () => {
  const { useSigns, SIGN_GRID, SHEET, SIGNS } = await import('../src/facade.js'); const said = []; let font = '';
  globalThis.document = { createElement: () => ({ getContext: () => ({ set font(v) { font = v; }, fillRect() {}, fillText(t, x, y) { said.push([t, Math.floor(x / SHEET[2]), font]); }, getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }) }) };
  try {
    const shops = Array.from({ length: 146 }, (_, i) => `Shop ${i}`), streets = Array.from({ length: SIGNS_AT.names }, (_, i) => `Street ${i}`), now = () => Promise.resolve(); await useSigns(shops, now, streets);
    const S = said.filter(([t]) => t.startsWith('Street')); assert.equal(S.length, streets.length); S.forEach(([, col], i) => assert.equal(col, (OWN + shops.length + i) % SHEET[0])); assert.equal(new Set(S.map((q) => q[2])).size, 1); assert.ok(SIGN_GRID.value.y * SHEET[0] >= OWN + 146 + streets.length);
    said.length = 0; await useSigns([], now, ['High St']); assert.equal(said.length, SIGNS.length + 1); assert.equal(said[OWN][0], 'High St');
  } finally { delete globalThis.document; }
});
