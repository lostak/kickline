// Buildings that look like where they are (src/region.js): which part of the world a park is in, and that its walls,
// windows, balconies, roofs and heights are that place's own, not New York's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import * as F from '../src/facade.js';
import * as T from '../src/trim.js';
import { climateOf, guessHeight, BUILT, CLIMATE_PALETTES } from '../src/region.js';
import { surroundFromTiles } from '../src/surround.js';

const rect = (x, z, w, d) => [{ x: x - w / 2, z: z - d / 2 }, { x: x + w / 2, z: z - d / 2 }, { x: x + w / 2, z: z + d / 2 }, { x: x - w / 2, z: z + d / 2 }];
const L_SHAPE = [{ x: 0, z: 0 }, { x: 30, z: 0 }, { x: 30, z: 12 }, { x: 12, z: 12 }, { x: 12, z: 30 }, { x: 0, z: 30 }];
const many = (n, f) => [...Array(n)].map((_, i) => f((i + 1) * 104729));
// every face of a shape turns the way its normal says, so nothing is seen from its inside
const facesOut = (M, what) => {
  for (let i = 0; i < M.idx.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => M.pos.slice(M.idx[i + k] * 3, M.idx[i + k] * 3 + 3)), n = M.nor.slice(M.idx[i] * 3, M.idx[i] * 3 + 3);
    const u = b.map((v, k) => v - a[k]), v = c.map((w, k) => w - a[k]), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    assert.ok(x[0] * n[0] + x[1] * n[1] + x[2] * n[2] > 0, `${what}: face ${i / 3} is turned the wrong way, normal ${n}`);
  }
};

test('every featured city is in the part of the world it should be', () => {
  const at = { japan: [[35.6, 139.7], [43.06, 141.35], [33.59, 130.4]], asia: [[37.57, 126.98], [31.2, 121.5]], luso: [[38.75, -9.1], [41.15, -8.61], [37.02, -7.93]], med: [[43.26, 5.37], [41.9, 12.5]], iberia: [[41.38, 2.17], [37.39, -5.99], [40.4, -3.7], [39.57, 2.65], [43.36, -5.85], [42.6, -5.57], [39.47, -0.37], [36.72, -4.42]], paris: [[48.84, 2.38], [44.86, -0.55], [45.76, 4.84]], euro: [[50.63, 3.06], [48.58, 7.75], [50.09, 14.44], [52.49, 13.4]],
    london: [[51.51, -0.12], [51.38, -0.1], [51.6, 0.05]], oldbrick: [[53.48, -2.24], [51.45, -2.6], [55.9, -3.5]], danish: [[55.7, 12.56], [55.6, 13], [53.55, 10]], dutch: [[51.92, 4.47], [52.4, 4.89], [53.22, 6.57], [51.44, 5.47]], brick: [[40.71, -74], [39.95, -75.17], [41.87, -87.62], [45.55, -73.6]],
    bayarea: [[37.8, -122.4], [37.87, -122.27]], dry: [[34.0, -118.5], [36.74, -119.78], [25.2, 55.27], [31.96, 35.9], [30.54, -9.7]], aus: [[-33.9, 151.27], [-37.8, 145], [-31.95, 115.86], [-27.47, 153.03], [-42.88, 147.33], [-12.46, 130.84]], nz: [[-36.85, 174.8], [-41.29, 174.78], [-45.87, 170.5]], tropic: [[-23.5, -46.6], [-22.87, -43.3], [6.24, -75.6], [28.6, 77.2], [13.75, 100.5], [19.3, -81.3]], africa: [[9.0, 38.75], [-33.9, 18.42], [0.32, 32.58], [6.5, 3.4]], bali: [[-8.65, 115.1], [-8.51, 115.26]], isles: [[-8.65, 116.1], [-6.2, 106.8], [3.14, 101.7]], nordic: [[59.91, 10.76], [60.19, 24.97], [59.33, 18.07], [57.7, 11.97], [64.15, -21.94], [69.65, 18.96]], mixed: [[39.76, -105], [40.76, -111.89]], cascadia: [[45.5, -122.7], [49.3, -123], [47.6, -122.33]] };
  for (const [k, list] of Object.entries(at)) for (const [la, lo] of list) assert.equal(climateOf(la, lo), k, `${la}, ${lo}`);
});

test('each place is described in full: shares add up, windows and walls exist, colors are colors', () => {
  for (const [k, B] of Object.entries(BUILT)) {
    if (B.walls) for (const [w, list] of Object.entries(B.walls)) { assert.equal(list[list.length - 1][1], 1, `${k} ${w} ends at 1`); list.forEach(([m, to], i) => { assert.ok(m in F.MAT, m); assert.ok(to > (i ? list[i - 1][1] : 0)); }); }
    if (B.rows) for (const n of [...B.rows.house, ...B.rows.mid]) assert.ok(n in F.ROW, n);
    for (const s of ['escapes', 'hung', 'bands', 'mansard', 'chimneys']) assert.ok(B[s] >= 0 && B[s] <= 1, `${k}.${s}`);
  }
  for (const P of Object.values(CLIMATE_PALETTES)) for (const list of Object.values(P)) for (const c of list) assert.match(c, /^#[0-9a-f]{6}$/);
});

test('fire escapes and window air conditioners are a North American thing', () => {
  const n = {};
  for (const climate of Object.keys(BUILT)) {
    const s = n[climate] = { esc: 0, ac: 0, bands: 0, shut: 0, brick: 0, mansard: 0 };
    for (const id of many(250, (i) => i)) {
      const b = { id, h: 14, pts: rect(0, 0, 18, 11), kind: 'apartments' }, look = F.buildingLook(b, climate), p = F.planWalls(b, look, {}), H = T.hangings(p, look, b, { climate });
      s.esc += H.escapes.length ? 1 : 0; s.ac += H.ac.length ? 1 : 0; s.bands += T.bandBalconies(T.newTrim(), p, look, b, { climate }).length ? 1 : 0; s.shut += look.row === F.ROW.shutters ? 1 : 0; s.mansard += look.mansard ? 1 : 0;
      const hsl = {}; look.col.getHSL(hsl); s.brick += look.mat === F.MAT.brick && hsl.h < 0.08 && hsl.s > 0.3 && hsl.l < 0.55 ? 1 : 0;
      if (s.bands && T.hasBands(p, look, b, climate)) assert.equal(H.balconies.length, 0, 'one kind of balcony at a time');
    }
  }
  for (const k of ['med', 'euro', 'oldbrick', 'asia', 'tropic', 'dry', 'nordic', 'africa', 'isles']) assert.equal(n[k].esc, 0, k); assert.ok(n.brick.esc > 80 && n.city.esc > 60);
  assert.equal(n.euro.ac, 0); assert.equal(n.oldbrick.ac, 0); assert.ok(n.asia.ac > 30 && n.med.ac > 60 && n.brick.ac > 60);
  assert.ok(n.asia.bands > 170, `Tokyo's blocks have a balcony on every floor: ${n.asia.bands}`); assert.equal(n.brick.bands, 0); assert.equal(n.city.bands, 0);
  assert.ok(n.med.shut > 110, `shutters round the Mediterranean: ${n.med.shut}`); for (const k of ['brick', 'city', 'mixed', 'dry', 'asia', 'oldbrick']) assert.equal(n[k].shut, 0, k);
  assert.ok(n.oldbrick.brick > 90, `Bristol is brick: ${n.oldbrick.brick}`); assert.ok(n.london.brick > 25 && n.london.brick < 90, `some of London is red: ${n.london.brick}`); for (const k of ['asia', 'med', 'euro', 'tropic', 'dry']) assert.equal(n[k].brick, 0, `red brick in ${k}`);
  assert.ok(n.euro.mansard > 110); assert.ok(n.paris.mansard > 190 && n.paris.shut === 0 && n.paris.ac === 0 && n.paris.brick === 0, JSON.stringify(n.paris)); assert.equal(Object.entries(n).filter(([k, v]) => k !== 'euro' && k !== 'paris' && k !== 'nordic' && v.mansard).length, 0);
});

test('America keeps its own windows and walls; its houses of boards and brick may have shutters for show', () => {
  for (const id of many(300, (i) => i)) for (const [style, kind, mat, rows] of [['mid', 'apartments', F.MAT.brick, ['pair', 'tall', 'factory']], ['mid', 'apartments', F.MAT.stucco, ['french', 'pair', 'ribbon']], ['house', 'house', F.MAT.boards, ['house-sash', 'dressed', 'house-wide']], ['house', 'house', F.MAT.stucco, ['house-sash', 'house-wide', 'dressed']]])
    for (const climate of ['mixed', 'brick', 'city', 'dry']) assert.ok(rows.includes(F.ROWS[F.rowOf(id, style, kind, mat, climate)].name));
  const share = (mat, climate) => many(300, (i) => i).filter((id) => F.rowOf(id, 'house', 'house', mat, climate) === F.ROW.dressed).length / 300; assert.ok(Math.abs(share(F.MAT.boards, 'mixed') - 1 / 3) < 0.09); assert.equal(share(F.MAT.stucco, 'dry'), 0); assert.equal(share(F.MAT.stucco, 'mixed'), 0); assert.equal(share(F.MAT.boards, 'euro'), 0);
});

test('shutters have room: folded back they fit between one window and the next', () => {
  for (const id of many(400, (i) => i)) { const { bay, floor } = F.facadeRhythm(id), o = F.opening(F.ROW.shutters, bay, floor); assert.ok(2 * o.hw * 0.96 + 0.06 + o.hw * 1.0 <= bay / 2 + o.hw, `bay ${bay}, half window ${o.hw}`); assert.ok(o.hw + 0.03 + 0.96 * o.hw < bay / 2, 'never over the next bay'); }
});

test('shutters for show have room too, beside a window as tall as its neighbors\'', () => {
  for (const id of many(400, (i) => i)) { const { bay, floor } = F.facadeRhythm(id), o = F.opening(F.ROW.dressed, bay, floor), s = F.opening(F.ROW['house-sash'], bay, floor); assert.ok(o.hw + 0.03 + 0.96 * o.hw < bay / 2 - 0.04, `bay ${bay}, half window ${o.hw}`); assert.equal(o.hh, s.hh); }
});

test('a balcony along every floor: level with the floors, off the street, on open walls only, clear of each other in a corner', () => {
  let seen = 0;
  for (const id of many(120, (i) => i)) for (const pts of [rect(0, 0, 24, 12), L_SHAPE]) {
    const b = { id, h: 16, pts, kind: 'apartments' }, look = F.buildingLook(b, 'asia'), p = F.planWalls(b, look, { ground: 2, blank: (m, e) => e.nz > 0.9 }), M = T.newTrim(), out = T.bandBalconies(M, p, look, b, { ground: 2, climate: 'asia' });
    if (!T.hasBands(p, look, b, 'asia')) { assert.equal(out.length, 0); assert.equal(M.pos.length, 0); continue; }
    if (out.length) seen++; facesOut(M, 'balcony');
    for (const o of out) {
      assert.ok(o.e.nz < 0.9, 'not into the neighbor'); assert.ok(o.y - 0.18 > 2 + 2.4, `${o.y - 2} m up: over head height`); const f = (o.y - 2 - p.base) / p.floor; assert.ok(Math.abs(f - Math.round(f)) < 1e-9 && f < p.floors);
      assert.ok(o.s0 >= 0.1 && o.s1 <= o.e.l - 0.1);
    }
    // the slabs of one floor never run through each other
    const box = (o) => { const c = [[o.s0, 0], [o.s1, 0], [o.s1, 1.25], [o.s0, 1.25]].map(([s, d]) => [o.e.a.x + o.e.tx * s + o.e.nx * d, o.e.a.z + o.e.tz * s + o.e.nz * d]); return [Math.min(...c.map((q) => q[0])), Math.max(...c.map((q) => q[0])), Math.min(...c.map((q) => q[1])), Math.max(...c.map((q) => q[1]))]; };
    for (const o of out) for (const q of out) if (o !== q && o.y === q.y) { const A = box(o), B = box(q); assert.ok(A[1] < B[0] + 1e-6 || B[1] < A[0] + 1e-6 || A[3] < B[2] + 1e-6 || B[3] < A[2] + 1e-6, 'two balconies meet in a corner'); }
  }
  assert.ok(seen > 100, `${seen}`);
});

test('a Paris roof: steep sides that end at the building\'s height, a window in line with the ones below', () => {
  let n = 0;
  for (const id of many(80, (i) => i)) {
    const b = { id, h: 18, pts: rect(0, 0, 22, 13), kind: 'apartments' }, look = F.buildingLook(b, 'euro'), ring = F.wallRing(b.pts); if (!look.mansard) continue; n++;
    assert.ok(T.mansardFits(ring)); const p = F.planWalls(b, look, { roof: b.h - T.MANSARD }), M = T.newTrim(), R = T.mansardRoof(M, p, look, b.h - T.MANSARD); facesOut(M, 'mansard');
    assert.equal(R.capY, 18); assert.ok(R.cap.every((q) => Math.abs(q.x) < 11 && Math.abs(q.z) < 6.5)); assert.ok(Math.max(...M.pos.filter((_, i) => i % 3 === 1)) <= 18 + 1e-9);
    assert.ok(R.dormers.length >= 4 && R.dormers.length <= 16);
    for (const d of R.dormers) assert.ok(p.quads.some((q) => q.row === look.row && Math.abs((d.x - q.a.x) * q.nx + (d.z - q.a.z) * q.nz) < 0.1 && Math.abs(((((q.u0 + Math.hypot(d.x - q.a.x, d.z - q.a.z) / q.bay) % 1) + 1) % 1) - 0.5) < 0.02), 'over a window');
  }
  assert.ok(n > 30); assert.ok(!T.mansardFits(F.wallRing(rect(0, 0, 2, 12))), 'no room on a sliver');
  assert.ok(many(200, (id) => F.buildingLook({ id, h: 18, kind: 'apartments', roof: 'flat' }, 'euro').mansard).every((v) => !v), 'the map says flat: flat');
});

test('chimneys stand on the ridge, over the roof, inside the walls', () => {
  let n = 0;
  for (const id of many(100, (i) => i)) {
    const b = { id, h: 7, pts: rect(0, 0, 12, 8), kind: 'house' }, slope = T.pitchedRoof(F.wallRing(b.pts), 7), M = T.newTrim(), C = T.chimneys(M, slope, b, 'oldbrick'); if (C.length) { n++; facesOut(M, 'chimney'); }
    for (const c of C) { assert.ok(Math.abs(c.z) < 0.01 && Math.abs(c.x) < 6 - 0.3, `${c.x}, ${c.z}`); assert.ok(c.y > slope.ridge && c.y < slope.ridge + 1.5); }
    assert.equal(T.chimneys(T.newTrim(), slope, b, 'asia').length, 0);
  }
  assert.ok(n > 80, `${n} of 100 in London`); assert.equal(T.chimneys(T.newTrim(), null, { id: 1 }, 'oldbrick').length, 0);
});

test('a terrace: the ridge runs on from house to house, a lone house has it the long way', () => {
  const ring = F.wallRing(rect(0, 0, 5, 9)), b = { id: 7, h: 7, pts: ring }, l = { id: 8, h: 7, pts: rect(-5.1, 0, 5, 9) }, r = { id: 9, h: 7, pts: rect(5.1, 0, 5, 9) };
  const E = F.planWalls(b, F.buildingLook(b), {}).edges, against = F.neighbours([b, l, r])(b), party = E.map((e) => against({ x: (e.a.x + e.c.x) / 2, z: (e.a.z + e.c.z) / 2 }, e));
  assert.equal(party.filter(Boolean).length, 2);
  const row = T.pitchedRoof(ring, 7, 0.32, party), alone = T.pitchedRoof(ring, 7, 0.32, party.map(() => false));
  for (const g of row.gables) assert.ok(Math.abs(Math.abs(g.apex.x) - 2.5) < 1e-9 && Math.abs(g.apex.z) < 1e-9, 'gables on the shared walls'); for (const g of alone.gables) assert.ok(Math.abs(Math.abs(g.apex.z) - 4.5) < 1e-9);
  const n = (c) => many(300, (id) => F.buildingLook({ id, h: 10, kind: 'yes' }, c).pitched).filter(Boolean).length;
  assert.ok(n('oldbrick') > 220 && n('med') > 90 && n('med') < 180); for (const c of ['brick', 'city', 'mixed', 'dry']) assert.equal(n(c), 0, c);
});

test('an L-shaped house: a roof over the house, a lower one over its wing running into it, nothing left open', () => {
  const inside = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i].z > z) !== (P[j].z > z) && x < ((P[j].x - P[i].x) * (z - P[i].z)) / (P[j].z - P[i].z) + P[i].x) c = !c; return c; };
  // the roof's height over a point: the highest slope there
  const over = (R, x, z) => Math.max(-Infinity, ...R.tris.map(([a, b, c]) => { const k = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z), u = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / k, v = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / k; return u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9 ? -Infinity : a.y + u * (b.y - a.y) + v * (c.y - a.y); }));
  let n = 0;
  for (const [W, D, w, d] of [[12, 8, 5, 6], [6, 8, 3, 5], [14, 9, 8, 3], [5, 9, 2.5, 4]]) for (const flip of [1, -1]) for (const turn of [0, 0.4, 2]) {
    const c = Math.cos(turn), s = Math.sin(turn), pts = [[0, 0], [W, 0], [W, D], [w, D], [w, D + d], [0, D + d]].map(([x, z]) => ({ x: (x * c - z * s) * flip, z: x * s + z * c })), ring = F.wallRing(pts), cut = T.splitL(ring), R = T.pitchedRoof(ring, 6);
    assert.ok(cut, `${W}x${D}`); const area = (q) => Math.abs(q.reduce((t, p, i) => { const r = q[(i + 1) % q.length]; return t + p.x * r.z - r.x * p.z; }, 0)) / 2; assert.ok(Math.abs(area(cut.main) + area(cut.wing) - area(ring)) < 1e-6, 'the two make the whole'); assert.ok(area(cut.main) >= area(cut.wing));
    if (!R.gables.length) continue; n++; assert.equal(R.gables.length, 3); assert.ok(R.gables.every((g) => g.apex.y <= R.ridge + 1e-9));
    for (let i = 0; i < 400; i++) { const x = (((i * 7.31) % 1) * 30 - 15), z = (((i * 3.77) % 1) * 30 - 15); if (inside(x, z, ring)) assert.ok(over(R, x, z) > 5.95, `open to the sky at ${x}, ${z}`); }
    for (const p of R.tris.flat()) assert.ok(inside(p.x, p.z, ring) || Math.min(...ring.map((q, i) => { const r = ring[(i + 1) % 6], l = Math.hypot(r.x - q.x, r.z - q.z), t = Math.max(0, Math.min(1, ((p.x - q.x) * (r.x - q.x) + (p.z - q.z) * (r.z - q.z)) / (l * l))); return Math.hypot(q.x + (r.x - q.x) * t - p.x, q.z + (r.z - q.z) * t - p.z); })) < 0.5, 'no further out than its overhang');
  }
  assert.ok(n >= 18, `${n}`); assert.equal(T.splitL([...Array(6)].map((_, i) => ({ x: Math.cos(i), z: -Math.sin(i) }))), null, 'a hexagon is no L');
});

test('a height nobody mapped is guessed for the place and the size, whole storeys, always the same for a building', () => {
  const list = (kind, area, c) => many(400, (id) => guessHeight(kind, area, id, c)), avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  assert.ok(avg(list('yes', 300, 'med')) > avg(list('yes', 300, 'tropic')) + 6, 'Barcelona stands taller than Bali');
  const bali = list('yes', 90, 'isles'); assert.ok(bali.every((h) => h > 3.8 && h < 8), 'one or two storeys'); assert.ok(new Set(bali.map((h) => h > 6)).size === 2);
  assert.ok(list('apartments', 100, 'mixed').every((h) => h > 10)); assert.ok(list('garage', 20, 'brick').every((h) => h < 4)); assert.ok(list('house', 500, 'med').every((h) => h < 8)); assert.ok(list('warehouse', 2000, 'asia').every((h) => h < 8));
  for (const c of Object.keys(BUILT)) for (const area of [50, 300, 3000]) { const a = list('yes', area, c); assert.deepEqual(a, list('yes', area, c)); assert.ok(Math.min(...a) > 3.8 && Math.max(...a) < 28, `${c} ${area}`); const shares = a.filter((h) => h < avg(a)).length / a.length; assert.ok(shares > 0.2 && shares < 0.8, `${c} ${area}: a street is not all one height`); }
});

test('far off: a building nobody measured (5 m in the tiles) gets a guess, a measured one its own height, a mapped color stays', () => {
  const frame = { toGeo: () => ({ lat: 35.6, lon: 139.7 }), toLocal: (lat, lon) => ({ x: (lon - 139.7) * 90000, z: (lat - 35.6) * -111000 }) }, E = 4096, z = 14, n = 2 ** z;
  const X = ((139.7 + 180) / 360) * n, Y = ((1 - Math.asinh(Math.tan((35.6 * Math.PI) / 180)) / Math.PI) / 2) * n, x = Math.floor(X), y = Math.floor(Y), ox = Math.round((X - x) * E), oy = Math.round((Y - y) * E);
  const sq = (i) => { const a = ox + (i - 10) * 60, b = oy, s = 30; return [[[a, b], [a + s, b], [a + s, b + s], [a, b + s], [a, b]]]; };
  const f = (i, props) => ({ type: 3, props, rings: sq(i) }), out = surroundFromTiles([{ x, y, z, layers: { building: { extent: E, features: [...Array(20)].map((_, i) => f(i, i % 2 ? { render_height: 5 } : { render_height: 23, colour: '#aa3311' })) } } }], frame, { R: 3000 });
  assert.ok(out.length > 8); const known = out.filter((b) => b.own), rest = out.filter((b) => !b.own); assert.ok(known.length && rest.length); assert.ok(known.every((b) => b.h === 23 && b.colour === '#aa3311')); assert.ok(rest.every((b) => b.h !== 5 && b.h > 6)); assert.ok(new Set(rest.map((b) => b.h)).size > 1);
  assert.ok(CLIMATE_PALETTES.asia.apartments.includes(F.wallColor(rest[0].id, 14, 'asia')));
});

test('half of Portugal\'s town houses are tiled, none elsewhere; a color the map gives stays; the pattern keeps the wall\'s mean color', () => {
  const at = (climate, over = {}) => many(600, (id) => F.buildingLook({ id, h: 14, pts: rect(0, 0, 14, 12), ...over }, climate)), tiled = (L) => L.filter((l) => l.mat === F.MAT.tile).length / L.length;
  assert.ok(Math.abs(tiled(at('luso')) - 0.5) < 0.07, `${tiled(at('luso'))}`); assert.ok(Math.abs(tiled(at('luso', { h: 7 })) - 0.3) < 0.07); assert.equal(tiled(at('luso', { kind: 'office' })), 0); assert.equal(tiled(at('luso', { h: 60 })), 0);
  for (const k of Object.keys(BUILT)) if (k !== 'luso') assert.equal(tiled(at(k)), 0, k);
  const red = at('luso', { colour: '#aa3311' }).filter((l) => l.mat === F.MAT.tile); assert.ok(red.length > 100 && red.every((l) => l.col.getHexString() === 'aa3311'));
  assert.ok(new Set(at('luso').filter((l) => l.mat === F.MAT.tile).map((l) => l.col.getHexString())).size === F.TILE.colors.length);
  // the ink's share of each pattern, counted point by point from the shader's own shapes: what a front seen from afar goes by
  const N = 400, L = Math.hypot, on = (d) => d < 0, n = [0, 0, 0];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = (i + 0.5) / N, y = (j + 0.5) / N, r = L(x, y), o = L(1 - x, 1 - y), m = Math.max(x, y), k = Math.min(x, y);
    if (on(Math.abs(r - 0.66) - 0.07) || on(Math.max(k - 0.13 * (1 - m), m - 0.55)) || on(o - 0.2) || on(Math.max(Math.abs(x - y) - 0.06, r - 0.5))) n[0]++;
    if (on(Math.abs(x + y - 0.78) - 0.09) || (on(o - 0.3) && !on(o - 0.16)) || on(Math.max(r - 0.3, 0.1 - r))) n[1]++;
    if (on(Math.abs(L(x - 0.5, y - 0.5) - 0.36) - 0.07) || on(o - 0.26) || on(r - 0.26)) n[2]++;
  }
  n.forEach((v, i) => assert.ok(Math.abs((v / N / N) * 0.95 - F.TILE.ink[i]) < 0.015, `pattern ${i}: ${v / N / N}`));
  // the walls' texture stays six layers: a tile costs no memory
  assert.equal(F.wallTexels().length, 256 * 256 * 4 * F.WALL_LAYERS); assert.equal(F.WALL_LAYERS, 6);
});

test('London: yellow brick, and about half the homes have a white ground floor; the wall in two pieces is the same wall', () => {
  let white = 0, brick = 0, stone = 0, all = 0; const yellow = (c) => { const h = {}; c.getHSL(h, THREE.SRGBColorSpace); return h.h > 0.09 && h.h < 0.14 && h.s > 0.15 && h.s < 0.45; };
  for (const id of many(300, (i) => i)) for (const [kind, h] of [['house', 8], ['apartments', 13]]) {
    const b = { id, h, pts: rect(0, 0, 14, 9), kind }, look = F.buildingLook(b, 'london'), street = (m, e) => e.nz < -0.5; all++; if (look.mat === F.MAT.brick) { brick++; if (yellow(look.col)) stone++; }
    if (!look.white) continue; white++; assert.equal(look.mat, F.MAT.brick); const c = look.white.col; assert.ok(Math.min(c.r, c.g, c.b) > 0.5, 'white, or nearly');
    const p = F.planWalls(b, look, { street }), q = F.planWalls(b, { ...look, white: null }, { street }), low = p.quads.filter((w) => w.white); assert.equal(low.length, 1, 'on the street only'); assert.equal(p.floors, q.floors);
    const [g] = low, up = p.quads.find((w) => !w.white && w.nz < -0.5 && w.y0 >= g.y1 - 1e-9), one = q.quads.find((w) => w.nz < -0.5 && w.y1 > 1); assert.ok(up); assert.equal(g.y0, one.y0); assert.equal(g.y1, up.y0); assert.equal(up.y1, one.y1); assert.equal(g.v0, one.v0); assert.ok(Math.abs(g.v1 - 1) < 1e-9 && Math.abs(up.v0 - 1) < 1e-9); assert.equal(up.v1, one.v1);
    for (const k of ['row', 'bay', 'floor', 'floors', 'u0', 'u1', 'bays']) { assert.equal(g[k], one[k], k); assert.equal(up[k], one[k], k); } assert.equal(g.flags, one.flags); assert.equal(g.door, one.door, 'the door is in the lower piece'); assert.equal(up.door, 255); assert.equal(up.flags & F.FLAG.door, 0);
    assert.deepEqual(p.quads.filter((w) => w.nz > -0.5), q.quads.filter((w) => w.nz > -0.5), 'the other walls stay whole');
    const M = T.newTrim(); T.whiteBand(M, p, look, 0); facesOut(M, 'molding'); const ys = M.pos.filter((_, i) => i % 3 === 1), zs = M.pos.filter((_, i) => i % 3 === 2); assert.ok(Math.min(...ys) > p.floor - 0.2 && Math.max(...ys) < p.floor + 0.15 && Math.min(...zs) > -4.61 && Math.max(...zs) < -4.49 && M.idx.length <= 30, 'a thin line over the ground floor, on the street');
  }
  assert.ok(brick > all * 0.6, `${brick} of ${all} brick`); assert.ok(stone > brick * 0.7, `${stone} of ${brick} yellow`); assert.ok(white > brick * 0.4 && white < brick * 0.7, `${white} of ${brick} with a white ground floor`);
  for (const climate of Object.keys(BUILT)) if (climate !== 'london' && climate !== 'japan') for (const id of many(60, (i) => i)) assert.equal(F.buildingLook({ id, h: 8, pts: rect(0, 0, 14, 9), kind: 'house' }, climate).white, null, climate);
});

test('every color of a palette is used about as often as the others, with the numbers real maps give their buildings', () => {
  for (const [climate, P] of Object.entries(CLIMATE_PALETTES)) for (const [kind, list] of Object.entries(P)) {
    if (new Set(list).size < 2 || !/^(house|apartments)$/.test(kind)) continue; const n = new Map(); for (let i = 0; i < 1200; i++) { const c = F.wallColor(512345678 + i * 37 + (i % 7) * 1311, kind === 'house' ? 7 : 14, climate); n.set(c, (n.get(c) || 0) + 1); }
    assert.equal(n.size, new Set(list).size, `${climate} ${kind}: ${n.size} of ${new Set(list).size} colors`); for (const [c, k] of n) assert.ok(k > 1200 / list.length * 0.5 && k < 1200 / list.length * 2.4, `${climate} ${kind} ${c}: ${k}`);
  }
  // the numbers of the app's own city are small, and give what they always gave
  for (let id = 0; id < 4000; id++) assert.equal(F.colorHash(id), (id * 2654435761) >>> 0);
});

test('a shed the map only calls a building is a shed, not a tower; part of a house, or a small house in Japan, it is not', async () => {
  const { assembleLevel, shedAlone, cornerKey, SHED } = await import('../src/place.js');
  const at = (la, lo) => { const kx = 111320 * Math.cos(la * Math.PI / 180), P = (x, z) => ({ lat: la - z / 111320, lon: lo + x / kx }), box = (id, x, z, w, d, tags) => ({ type: 'way', id, tags: { building: 'yes', ...tags }, geometry: [P(x, z), P(x + w, z), P(x + w, z + d), P(x, z + d), P(x, z)] });
    const around = [box(11, 50, 50, 12, 10), box(12, 62, 50, 4, 5), box(13, 90, 50, 3.4, 4), box(14, 93.4, 50, 3.4, 4), box(15, 120, 50, 4, 4, { height: '9' }), box(16, 50, 90, 4, 5, { amenity: 'cafe' }), box(17, 90, 90, 5, 5)];
    const L = assembleLevel({ id: 'way/1', name: 'x', lat: la, lon: lo, ring: [P(-15, -15), P(15, -15), P(15, 15), P(-15, 15)], parkTags: {}, around, terrain: null, lidar: null, radius: 400 }), B = (L.geo || L).buildings; return Object.fromEntries(B.map((b) => [b.id, b])); };
  const nl = at(52.4, 4.89); for (const id of [13, 14, 17]) { assert.ok(nl[id].h < 3.9, `${id}: ${nl[id].h}`); assert.equal(nl[id].kind, 'garage'); assert.equal(F.buildingLook(nl[id], 'oldbrick').pitched, false); }
  assert.ok(nl[12].h > 6 && nl[12].kind === 'yes', 'part of the house beside it'); assert.equal(nl[15].h, 9); assert.equal(nl[16].kind, 'shop'); assert.ok(nl[11].h > 6);
  const jp = at(35.66, 139.7); assert.equal(jp[17].kind, 'yes'); assert.equal(jp[13].kind, 'garage'); assert.ok(SHED.asia < 25 && SHED.most <= 30);
  assert.equal(shedAlone({ building: 'yes' }, rect(0, 0, 4, 4), 16, 'med', new Set([cornerKey({ x: 2, z: 2 })])), false); assert.equal(shedAlone({ building: 'house' }, rect(0, 0, 4, 4), 16, 'med', new Set()), false);
});

test('the north paints its boards, Indonesia lives under clay, Africa under iron, and no wall is of red or bright yellow stone', async () => {
  const { coverOf } = await import('../src/rooftiles.js'), ids = many(400, (i) => i), hsl = (c) => c.getHSL({}, THREE.SRGBColorSpace);
  const homes = (k) => ids.map((id) => F.buildingLook({ id, h: 6, pts: rect(0, 0, 10, 8), kind: 'house' }, k)), north = homes('nordic'), boards = north.filter((l) => l.mat === F.MAT.boards);
  assert.ok(boards.length > 320, `${boards.length} of 400 of wood`); const red = boards.filter((l) => { const c = hsl(l.col); return c.h < 0.05 && c.s > 0.35 && c.l < 0.45; }); assert.ok(red.length / boards.length > 0.15 && red.length / boards.length < 0.45, `${red.length} red ones`);
  for (const k of ['nordic', 'africa', 'isles']) { const rows = new Set(ids.map((id) => F.ROWS[F.buildingLook({ id, h: 14, pts: rect(0, 0, 18, 11), kind: 'apartments' }, k).row].name)); assert.ok(!rows.has('shutters') && !rows.has('dressed') && rows.size >= 2, `${k}: ${[...rows]}`); }
  const share = (k, kind) => ids.filter((id) => coverOf({ id }, k).kind === kind).length / 400; assert.ok(share('isles', 'tile') > 0.85); assert.ok(share('africa', 'metal') > 0.8); assert.ok(share('nordic', 'metal') > 0.25 && share('nordic', 'tile') > 0.45);
  for (const k of Object.keys(BUILT)) for (const kind of ['house', 'apartments', 'retail', 'office', 'civic']) for (const id of ids) { const l = F.buildingLook({ id, h: kind === 'house' ? 6 : 14, pts: rect(0, 0, 18, 11), kind }, k), c = hsl(l.col); if (BUILT[k].walls && l.mat === F.MAT.stone && l.style !== 'tower') assert.ok(!(c.s > 0.27 && c.l < 0.53), `${k} ${kind} ${id}: ${l.col.getHexString()}`); }
});

test('windows swing on the mainland of Europe and slide up in Britain and America', () => {
  const kinds = (k) => [...new Set([...BUILT[k].rows.house, ...BUILT[k].rows.mid])], sash = ['house-sash', 'dressed', 'tall', 'pair', 'small-panes'];
  for (const k of ['euro', 'nordic', 'danish', 'paris', 'med', 'iberia', 'luso']) for (const w of kinds(k)) assert.ok(F.swings(F.ROW[w]) || w === 'house-wide', `${k}: ${w}`);
  for (const k of ['oldbrick', 'london', 'cascadia', 'bayarea']) for (const w of kinds(k)) assert.ok(!F.swings(F.ROW[w]), `${k}: ${w}`);
  assert.ok(kinds('dutch').includes('toplight') && F.ROWS[F.ROW.toplight].post === undefined); for (const k of Object.keys(BUILT)) if (k !== 'dutch') assert.ok(!BUILT[k].rows || !kinds(k).includes('toplight'), k);
  // a street in Copenhagen: more than half its houses have the window with a post and a beam; none in Bristol, Boston or Tokyo
  const share = (k) => { let n = 0; for (let id = 1; id <= 600; id++) if (F.buildingLook({ id, h: 13, pts: rect(0, 0, 14, 11), kind: 'apartments' }, k).row === F.ROW.cross) n++; return n / 600; };
  assert.ok(share('danish') > 0.5 && share('nordic') > 0.35, `${share('danish')} ${share('nordic')}`); for (const k of ['oldbrick', 'brick', 'japan', 'mixed', 'london']) assert.equal(share(k), 0, k);
  // what the wall's shader is told, read back the way it reads it: shutters, two leaves, how high they reach
  for (const r of F.ROWS) { const w = (r.shut || 0) + (r.post ? 4 : 0) + (r.rail || 0) * 0.5, f = Math.floor(w); assert.equal(f % 4, r.shut || 0, r.name); assert.equal(w > 3.5, !!r.post, r.name); assert.ok(Math.abs((w - f) * 2 - (r.rail || 0)) < 1e-9 && (r.rail || 0) < 1, r.name); }
  // the beam lies over the middle of the opening and the panes under it are taller than wide, as they are there
  for (const n of ['cross', 'casement', 'french', 'shutters', 'toplight']) { const r = F.ROWS[F.ROW[n]], o = F.opening(F.ROW[n], 3.2, 3.3), leaf = r.post ? o.hw : 2 * o.hw; assert.ok(r.rail >= 0.6, n); assert.ok(2 * o.hh * r.rail > leaf * (r.post ? 0.95 : 0.8) && 2 * o.hh > 1.7 && 2 * o.hh < 2.4, n); }
});
