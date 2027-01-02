// Australia and New Zealand are a part of the world of their own (Dec 28 2026): they had the stucco of Los Angeles. Brick and boards under terracotta
// and iron, verandas upstairs with iron lace, flat awnings over the sidewalk at the shops (src/downunder.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as D from '../src/downunder.js';
import * as F from '../src/facade.js';
import { hangings, newTrim } from '../src/trim.js';
import { BUILT, climateOf } from '../src/region.js';
import { coverOf } from '../src/rooftiles.js';
import { frontYards } from '../src/gardens.js';
import { powerPoles } from '../src/powerlines.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { unpackPlace } from '../src/baked.js';
import { parkPlace } from '../src/geodata.js';

const rect = (x, z, w, d) => [{ x: x - w / 2, z: z - d / 2 }, { x: x + w / 2, z: z - d / 2 }, { x: x + w / 2, z: z + d / 2 }, { x: x - w / 2, z: z + d / 2 }];
const road = { pts: [{ x: -300, z: 0 }, { x: 300, z: 0 }], hw: 4, tags: { highway: 'residential' }, walk: { left: true, right: true } }, street = F.streetSide([road]);
const home = (id, climate, over = {}) => { const b = { id, h: 6.8, kind: 'house', pts: rect(0, -(4 + 2.2 + 3 + 5), 6, 10), ...over }, look = F.buildingLook(b, climate), plan = F.planWalls(b, look, { street, blank: over.blank }); return { b, look, plan, at: D.terraceOf(plan, look, b, climate) }; };
const ids = (n) => Array.from({ length: n }, (_, i) => i * 7919 + 3);

test('walls and roofs: brick and boards, terracotta and iron; New Zealand mostly white boards under iron', () => {
  const share = (climate, f) => ids(600).filter((id) => f({ id, h: 5, kind: 'house', pts: rect(0, 0, 10, 9) }, climate)).length / 600, mat = (m) => (b, c) => F.buildingLook(b, c).mat === F.MAT[m], roof = (k) => (b, c) => coverOf(b, c).kind === k;
  const brick = share('aus', mat('brick')), boards = share('aus', mat('boards')); assert.ok(brick > 0.4 && brick < 0.65, `${brick}`); assert.ok(boards > 0.18 && boards < 0.45, `${boards}`); assert.ok(share('nz', mat('boards')) > 0.65);
  const tile = share('aus', roof('tile')); assert.ok(tile > 0.42 && tile < 0.58, `${tile}`); assert.ok(share('nz', roof('metal')) > 0.74); for (const c of ['aus', 'nz']) assert.equal(share(c, roof('shingle')), 0);
  for (const c of ['aus', 'nz']) { assert.equal(BUILT[c].escapes, 0); assert.equal(BUILT[c].ac, 'wall'); }
});

test('a veranda upstairs: only there, as often as said, on the street side, all along the front, at the height of the floor', () => {
  for (const [c, want] of [['aus', BUILT.aus.lace], ['nz', BUILT.nz.lace], ['dry', 0], ['mixed', 0], ['city', 0], ['japan', 0], ['london', 0]]) { const n = ids(500).filter((id) => home(id, c).at).length / 500; assert.ok(Math.abs(n - want) < 0.06, `${c}: ${n}`); }
  for (const id of ids(200)) {
    const { at, plan, look, b } = home(id, 'aus'); if (!at) continue; assert.ok(at.q.nz > 0.99, 'it looks at the street'); assert.ok(Math.abs(at.y - plan.floor) < 1e-9 && at.y > 2.8 && at.y < 3.7); assert.ok(Math.abs(at.w - (6 - 2 * D.LACE.end)) < 1e-6);
    const T = newTrim(), L = D.terrace(T, at, look, b, { ground: 2 }); assert.equal(L.length, 6); assert.ok(Math.abs(L.reduce((s, q) => s + q.w, 0) - at.w) < 1e-9); L.sort((p, q) => p.x - q.x); for (let i = 1; i < L.length; i++) assert.ok(Math.abs(L[i].x - L[i - 1].x - L[i].w) < 1e-9, 'no gap and no overlap');
    for (const q of L) { assert.ok(Math.abs(q.y - 2 - at.y) < 1e-9 && Math.abs(q.yaw) < 1e-9 && q.of === L[0].of && q.dark === L[0].dark); } for (let i = 0; i < T.pos.length; i += 3) { assert.ok(T.pos[i + 1] >= 2 + 2.2, 'nothing of it where you ride'); assert.ok(T.pos[i + 2] < -(4 + 2.2) - 1, 'and it ends before the sidewalk'); }
  }
  const none = (over) => assert.equal(ids(200).filter((id) => home(id, 'aus', over).at).length, 0, JSON.stringify(over)); none({ h: 3.4 }); none({ kind: 'garage' }); none({ kind: 'shop', shops: ['x'] }); none({ pts: rect(0, -14, 2.6, 10) }); none({ pts: rect(0, -14, 14, 10) }); none({ works: { nx: 0, nz: 1, a: [0, 0] } });
});

test('between two of a row stands a wall, at an open end a post and a rail', () => {
  const { at, look, b } = ids(50).map((id) => home(id, 'aus')).find((q) => q.at), run = (shut) => { const T = newTrim(); D.terrace(T, at, look, b, { shut }); return T; }, own = (T) => { let n = 0; for (let i = 0; i < T.col.length; i += 3) if (Math.abs(T.col[i] - look.col.r) + Math.abs(T.col[i + 1] - look.col.g) + Math.abs(T.col[i + 2] - look.col.b) < 1e-6) n++; return n; };
  const none = own(run(() => false)), one = own(run((k) => k === 0)), both = own(run(() => true)); assert.equal(none, 0); assert.ok(one > 0 && both === 2 * one);
});

test('a length of lace is a meter wide, joins on to the next, and is light enough for a street of them', () => {
  for (const dark of [false, true]) for (const lite of [false, true]) {
    const T = D.laceShape(dark, lite), at = (k) => T.pos.filter((_, i) => i % 3 === k); assert.ok(Math.abs(Math.max(...at(0)) - 0.5) < 0.01 && Math.abs(Math.min(...at(0)) + 0.5) < 0.012); assert.ok(Math.min(...at(2)) > D.LACE.deep - 0.1 && Math.max(...at(2)) <= D.LACE.deep);
    assert.ok(Math.max(...at(1)) <= D.LACE.beam && Math.min(...at(1)) >= -0.4); assert.ok(T.idx.length / 3 < (lite ? 85 : 110), `${T.idx.length / 3} triangles`); for (let i = 0; i < T.nor.length; i += 3) assert.ok(Math.abs(Math.hypot(...T.nor.slice(i, i + 3)) - 1) < 1e-6);
  }
  assert.ok(D.LACE.wall < D.LACE.floor, 'its roof ends under the ceiling of its storey');
});

test('awnings over the sidewalk: room to ride under, clear of the curb, none where there is no room', () => {
  assert.ok(Math.abs(D.shelfOut(2.2) - 1.5) < 1e-9); assert.equal(D.shelfOut(9), D.SHELF.most); assert.equal(D.shelfOut(1.5), 0); let n = 0;
  for (const id of ids(150)) for (const back of [2.2, 4]) {
    const b = { id, h: 9, kind: 'shop', shops: [{ name: 'A' }], pts: rect(0, -(4 + back + 6), 16, 12) }, look = F.buildingLook(b, 'aus'), plan = F.planWalls(b, look, { street }), T = newTrim(), S = D.shelves(T, plan, b, street, { climate: 'aus', roof: 9 }); assert.equal(D.shelves(newTrim(), plan, b, street, { climate: 'dry', roof: 9 }).length, 0);
    for (const s of S) { n++; assert.ok(s.y >= D.SHELF.low - 1e-9 && s.y < 3.2); for (const p of s.pts) assert.ok(p.z <= -4 - D.SHELF.curb + 1e-6, `${p.z}`); } for (let i = 1; i < T.pos.length; i += 3) assert.ok(T.pos[i] >= D.SHELF.low - 1e-9 && T.pos[i] < 9);
  } assert.ok(n > 200 * BUILT.aus.shelf, `${n} of 300`);
  // up a hill it goes in steps, never lower over any shop
  const b = { id: ids(150).find((id) => F.pick(id, 282) < 0.5), h: 10, kind: 'shop', shops: [{ name: 'A' }], pts: rect(0, -13, 24, 12) }, plan = F.planWalls(b, F.buildingLook(b, 'aus'), { street, level: (x) => 0.1 * (x + 12) }); for (const s of D.shelves(newTrim(), plan, b, street, { climate: 'aus', roof: 12 })) for (let i = s.from; i < s.to; i++) assert.ok(s.y - F.shopFloor(s.u, i) >= D.SHELF.low - 1e-9);
});

test('low houses have the veranda along the whole front, no house has both, and the wires hang from wooden poles', () => {
  const buildings = Array.from({ length: 60 }, (_, i) => ({ id: i * 7919 + 3, h: i % 2 ? 6.8 : 4.2, kind: 'house', pts: rect(i * 14 - 420, -(4 + 2.2 + 5 + 5), 9, 10) })), roads = [{ ...road, pts: [{ x: -500, z: 0 }, { x: 500, z: 0 }], id: 1 }], S = F.streetSide(roads);
  const P = frontYards({ buildings, roads, climate: 'aus', reach: 600 }).filter((q) => q.t === 'porch'); assert.ok(P.length > 18, `${P.length}`); assert.ok(P.every((q) => Math.abs(q.w - 8.7) < 1e-6 && q.iron)); const laced = P.filter((q) => q.lace).length / P.length; assert.ok(laced > 0.35 && laced < 0.85, `${laced}`);
  for (const b of buildings) { const look = F.buildingLook(b, 'aus'), at = D.terraceOf(F.planWalls(b, look, { street: S }), look, b, 'aus'), mine = P.some((q) => Math.abs(q.x - (b.pts[0].x + b.pts[1].x) / 2) < 5); assert.ok(!(at && mine), 'one or the other'); }
  const other = frontYards({ buildings: buildings.map((b) => ({ ...b })), roads, climate: 'dry', reach: 600 }).filter((q) => q.t === 'porch'); assert.ok(other.length && other.every((q) => !q.lace && !q.iron && q.w < 6.6));
  const lamps = Array.from({ length: 12 }, (_, i) => ({ x: i * 30 - 180, z: -5, ax: 0, az: 1, r: 0, s: i * 30 })), poles = powerPoles({ lamps, buildings, roads, climate: 'aus', region: 'world' }); assert.ok(poles.length === 12 && poles.every((p) => !p.stone)); assert.ok(powerPoles({ lamps, buildings, roads, climate: 'japan', region: 'world' }).every((p) => p.stone));
});

test('what hangs on a building is told in every kind render.js asks for, also on a tower that stands on a base', () => {
  const src = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8'), kinds = src.match(/hung = \{([^}]*)\}/)[1].match(/\w+(?=:)/g); assert.ok(kinds.includes('laces'));
  for (const kind of ['house', 'apartments', 'office']) for (const h of [5, 20, 80]) { const b = { id: 11, h, kind, pts: rect(0, 0, 16, 12) }, look = F.buildingLook(b, 'nz'), H = hangings(F.planWalls(b, look, {}), look, b, { climate: 'nz' }); for (const k of kinds) assert.ok(Array.isArray(H[k]), `${kind} ${h}: ${k}`); }
});

test('round Bondi and in Auckland many houses have one, and the shops their awnings', () => {
  for (const [id, climate, houses, shops] of [['bondi', 'aus', 25, 3], ['vicpark', 'nz', 35, 15]]) {
    const R = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))), P = parkPlace(R.park, R.lat, R.lon); assert.equal(climateOf(P.center.lat, P.center.lon), climate);
    const lv = assembleLevel({ id: 'x', name: id, lat: P.center.lat, lon: P.center.lon, ring: P.ring, parkTags: {}, around: R.around, terrain: null, lidar: null, radius: 400 }), S = F.streetSide(lv.roads), against = F.neighbours(lv.buildings.filter((b) => !b.far)); let t = 0, s = 0;
    for (const b of lv.buildings) { if (b.far) continue; const look = F.buildingLook(b, climate), plan = F.planWalls(b, look, { blank: against(b), street: S }); if (D.terraceOf(plan, look, b, climate)) t++; if (D.shelves(newTrim(), plan, b, S, { climate, roof: b.h }).length) s++; } assert.ok(t >= houses && s >= shops, `${id}: ${t} verandas, ${s} with awnings`);
  }
});
