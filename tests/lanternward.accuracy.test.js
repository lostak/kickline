// Lantern Ward (src/lanternward.js, matsuri.js, wardview.js): a town laid out the same every time, with nothing standing in
// a street, on the tracks, in the canal or on the shrine's hill; steps you can ride down to the street of lanterns; a canal as
// deep as it says; shops with names and the lanterns over their heads; and none of it needs a network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WARD, buildWard, canal, canalZ, farWard, floorPlan, landAt, toCanal, wardDress, wardPlan, wardShops } from '../src/lanternward.js';
import { HALL, PAINT, Shape, TORO, bonbori, chochin, hall, rgb, stringOf, torii, toriiSize, toro } from '../src/matsuri.js';
import { MADE, madePlace } from '../src/made.js';
import { washWide } from '../src/world.js';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { offlineGroups } from '../src/appmode.js';
import { buildSpots } from '../src/world.js';
import { SHOPS, STOCK } from '../src/shops.js';
import { lightField } from '../src/nightlight.js';

let made; const ward = () => made || (made = buildWard()), box = (b) => { const x = b.pts.map((p) => p.x), z = b.pts.map((p) => p.z); return [Math.min(...x), Math.max(...x), Math.min(...z), Math.max(...z)]; }, near = (a, b, e, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} is not ${b}`);

test('the plan: every time the same, and no house in a street, on the tracks, in the canal, on the hill or in another house', () => {
  const p = wardPlan(); assert.deepEqual(wardPlan(), p); const kinds = {}; for (const b of p.buildings) kinds[b.tags.building] = (kinds[b.tags.building] || 0) + 1; assert.ok(kinds.retail > 120 && kinds.house > 300 && kinds.office > 8 && kinds.apartments > 25, JSON.stringify(kinds));
  const B = p.buildings.map(box).sort((a, b) => a[0] - b[0]); for (const [i, q] of B.entries()) for (let j = i + 1; j < B.length && B[j][0] < q[1] - 0.1; j++) assert.ok(B[j][2] >= q[3] - 0.1 || B[j][3] <= q[2] + 0.1, `house ${i} stands in ${j}`);
  for (const q of B) { for (const [x, z] of [[q[0], q[2]], [q[1], q[2]], [q[0], q[3]], [q[1], q[3]], [(q[0] + q[1]) / 2, (q[2] + q[3]) / 2]]) { assert.ok(toCanal(x, z) > 2.5, 'in the canal'); assert.ok(landAt(x, z) < 0.06, 'on the hill'); assert.ok(Math.hypot(x, z) < WARD.radius); } assert.ok(q[2] > WARD.tracks.z + 5 || q[3] < WARD.tracks.z - 5, 'under the tracks'); }
  for (const r of [...p.roads, ...p.bridges]) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], c = r.pts[i], l = Math.hypot(c.x - a.x, c.z - a.z); assert.ok(l > 0.5, 'no street of no length'); for (let t = 0; t <= 1; t += 1 / Math.ceil(l / 4)) { const x = a.x + (c.x - a.x) * t, z = a.z + (c.z - a.z) * t, w = r.width / 2; for (const q of B) { if (q[0] > x + 9) break; assert.ok(x < q[0] - w + 0.05 || x > q[1] + w - 0.05 || z < q[2] - w + 0.05 || z > q[3] + w - 0.05, `a house in ${r.name || 'an alley'} at ${x | 0}, ${z | 0}`); } } }
  for (const r of p.roads) for (const q of r.pts) assert.ok(toCanal(q.x, q.z) > 0.5, `${r.name} falls into the canal`); for (const t of p.trees) assert.ok(toCanal(t.x, t.z) > 0.5 && !B.some((q) => t.x > q[0] && t.x < q[1] && t.z > q[2] && t.z < q[3]));
});

test('the hill: level where the shrine stands, down to the street, and the steps go all the way', () => {
  const H = WARD.hill, S = WARD.steps, w = ward().world; near(landAt(H.x, H.z), H.h, 1e-9); assert.equal(landAt(0, 0), 0); near(w.height(WARD.lane, S.z0 - 4), H.h, 0.05); near(w.height(WARD.lane, S.z1 + 2), 0, 0.35); assert.ok(ward().stairs.length === 3);
  let last = Infinity; for (let z = S.z0; z < S.z1; z += 1) { const h = w.height(WARD.lane + 1.5, z); assert.ok(h <= last + 0.02, `up again at ${z}`); last = h; }
});

test('the canal: as deep as it says from end to end, banks you can ride, a bridge for every street, and things to grind on its floor', () => {
  const w = ward().world, over = [...WARD.avenues.map((v) => v.x), WARD.lane]; for (let x = -230; x <= 230; x += 9) if (!over.some((u) => Math.abs(u - x) < 9)) { const h = w.height(x, canalZ(x), true); assert.ok(h < -WARD.canal.D + 0.7 && h > -WARD.canal.D - 0.05, `${h} at ${x}`); near(w.height(x, canalZ(x) + washWide(canal()[0], WARD.canal.D) + 1), 0, 0.1); }
  const on = ward().bridges.decks.filter((d) => d.kind !== 'rail'); assert.equal(on.length, 6); for (const x of over) { near(w.as(2, () => w.height(x, canalZ(x))), 0.05, 0.4, `the bridge at ${x}`); assert.ok(w.as(-2, () => w.height(x, canalZ(x))) < -WARD.canal.D + 0.7, 'and the floor under it'); }
  const F = floorPlan(); assert.ok(F.boxes.length >= 5 && F.rails.length >= 3); for (const b of F.boxes) for (const x of [b.x0, b.x1]) assert.ok(Math.abs(b.z0 - canalZ(x)) < WARD.canal.half && Math.abs(b.z1 - canalZ(x)) < WARD.canal.half + 0.3);
});

test('the start: you stand still under the shrine, and a few pushes carry you through the gate, down the steps and into the street of lanterns', () => {
  const { world: w, spot } = ward(), st = spot.start, idle = createSkater(w, st); for (let i = 0; i < 600; i++) step(w, idle, emptyInput(), 1 / 120); assert.ok(Math.hypot(idle.pos.x - st.x, idle.pos.z - st.z) < 1); near(idle.pos.y, WARD.hill.h, 0.1);
  const s = createSkater(w, { ...st, x: st.x + 1.4 }); let bails = 0; for (let i = 0; i < 120 * 16 && s.pos.z < -140; i++) { const ev = step(w, s, { ...emptyInput(), push: s.pos.z < -212 }, 1 / 120); bails += ev.filter((e) => e.type === 'bail').length; } assert.ok(s.pos.z >= -140, `stopped at ${s.pos.x}, ${s.pos.z}`); assert.equal(bails, 0); assert.ok(Math.abs(s.pos.x - WARD.lane) < 5); near(s.pos.y, 0, 0.4);
});

test('what stands at the shrine is solid: the legs of its gates, the stone lanterns, the hall; and its floor can be skated', () => {
  const w = ward().world, D = wardDress(); for (const g of D.gates) for (const s of [-1, 1]) assert.ok(w.height(g.x + (s * g.w) / 2, g.z) > landAt(g.x, g.z) + 3); for (const g of D.gates) near(w.height(g.x, g.z), landAt(g.x, g.z), 0.4, 'nothing in the way'); for (const q of D.toro) near(w.height(q.x, q.z) - landAt(q.x, q.z), TORO.h, 0.01);
  near(w.height(D.hall.x + 5.9, D.hall.z + HALL.d / 2 - 0.5), WARD.hill.h + HALL.base, 0.01); assert.ok(w.rails.some((r) => r.kind === 'ledge' && Math.abs(r.pts[0][1] - WARD.hill.h - HALL.base) < 0.01));
  assert.ok(D.gates[0].w / 2 > WARD.steps.w / 2, 'the steps go through the gate'); for (const q of D.toro) assert.ok(Math.abs(q.x - WARD.lane) > WARD.steps.w / 2 + 0.7, 'not on the steps');
});

test('the shapes: torii, hall, lanterns in their sizes, faces that look outward, and few enough triangles', () => {
  const size = (S, k) => { let a = Infinity, b = -Infinity; for (let i = k; i < S.P.length; i += 3) { a = Math.min(a, S.P[i]); b = Math.max(b, S.P[i]); } return [a, b]; };
  for (const w of [3, 6.4, 7.8]) { const T = torii(w), { h } = toriiSize(w); near(size(T, 1)[1], h * 1.05, 0.06 * h); assert.ok(size(T, 0)[1] > w * 0.68 && size(T, 0)[1] < w * 0.75, 'its top beam sticks out'); assert.ok(w < 6 || h * 0.73 > 3.5, 'room to jump under those of the shrine'); assert.ok(T.tris < 600); }
  const H = hall(); near(size(H.solid, 1)[1], HALL.ridge, 2); assert.ok(size(H.solid, 0)[1] >= HALL.w / 2 + HALL.out - 0.01); assert.ok(H.solid.tris < 2200, `${H.solid.tris}`); near(size(toro().solid, 1)[1], TORO.h, 0.1); assert.ok(toro().solid.tris < 260 && bonbori().solid.tris < 160 && chochin().lit.tris < 220);
  // a box's faces look away from its middle, and so does a lathe's
  for (const S of [new Shape().box(-1, 1, -1, 1, -1, 1, '#ffffff', { bottom: true }), new Shape().lathe([[0, -1, '#ffffff'], [1, -0.5, '#ffffff'], [1, 0.5, '#ffffff'], [0, 1, '#ffffff']], 9)]) for (let i = 0; i < S.I.length; i += 3) { const v = (k) => S.P.slice(S.I[i + k] * 3, S.I[i + k] * 3 + 3), [a, b, c] = [v(0), v(1), v(2)], u = b.map((q, k) => q - a[k]), t = c.map((q, k) => q - a[k]), n = [u[1] * t[2] - u[2] * t[1], u[2] * t[0] - u[0] * t[2], u[0] * t[1] - u[1] * t[0]]; assert.ok(n[0] * (a[0] + b[0] + c[0]) + n[1] * (a[1] + b[1] + c[1]) + n[2] * (a[2] + b[2] + c[2]) > -1e-9); }
  assert.deepEqual(rgb('#ffffff'), [1, 1, 1]); assert.ok(rgb(PAINT.red)[0] > 5 * rgb(PAINT.red)[2]);
});

test('the paper lanterns hang over the street of shops, over everybody\'s heads, clear of the houses and of the tracks', () => {
  const D = wardDress(), B = ward().buildings.map(box); assert.ok(D.strings.length > 20); for (const s of D.strings) { const { hang, line } = stringOf(s.a, s.b, { n: s.n }); assert.equal(hang.length, s.n); assert.deepEqual(line[0], s.a); assert.ok(Math.hypot(...line.at(-1).map((v, i) => v - s.b[i])) < 1e-9); for (const q of hang) { assert.ok(q.y - 0.66 > 3.9, 'over your head, also in the air'); assert.ok(!B.some((b) => q.x > b[0] && q.x < b[1] && q.z > b[2] && q.z < b[3])); assert.ok(Math.abs(q.z - WARD.tracks.z) > 6); } }
  // and they light the street under them, redder than a street lamp does, and nothing far away
  const f = lightField({ lamps: D.glows, half: 312, N: 512 }), at = (x, z) => { const i = Math.round(((x + 312) / 624) * 512), j = Math.round(((z + 312) / 624) * 512), o = (j * 512 + i) * 4; return [...f.px.slice(o, o + 3)].map((v) => (v / 255) ** 2); }; const c = at(WARD.lane, -100), far = at(150, 200); assert.ok(c[0] > 0.2 && c[0] > 1.6 * c[1] && c[1] > c[2], `${c}`); assert.deepEqual(far, [0, 0, 0]);
});

test('every shop has a name, in Japanese but for a few, and its window shows what it sells', () => {
  const L = ward(), named = L.buildings.filter((b) => b.shops && b.shops.length); assert.ok(named.length > 100, `${named.length}`); assert.ok(L.signs.length >= 45 && L.signs.length <= SHOPS.NAMES); assert.equal(L.signs.stock.length, L.signs.length); const jp = L.signs.filter((n) => /[\u3040-\u30ff\u4e00-\u9fff]/.test(n)); assert.ok(jp.length >= L.signs.length - 2);
  for (const n of L.signs) assert.ok([...n].length <= 16 && [...n].length >= 3, n); const at = (n) => L.signs.stock[L.signs.indexOf(n)]; assert.equal(at('麺屋つき'), STOCK.tables); assert.equal(at('花屋すみれ'), STOCK.flowers); assert.equal(at('古本いろは'), STOCK.books); assert.equal(at('スケート工房 輪'), STOCK.decks); assert.equal(at('鮮魚うしお'), STOCK.fish); assert.equal(at('みどり薬局'), STOCK.pharmacy); assert.equal(at('コインランドリー泡'), STOCK.washers);
  assert.deepEqual(wardShops(L.buildings), wardShops(L.buildings));
});

test('past the edge: a city with its towers on one side, and room for the railway', () => {
  const F = farWard(); assert.ok(F.buildings.length > 1500 && F.buildings.length < 6000, `${F.buildings.length}`); for (const b of F.buildings) { const q = box(b); assert.ok(Math.hypot((q[0] + q[1]) / 2, (q[2] + q[3]) / 2) > WARD.radius); assert.ok(q[2] > WARD.tracks.z + 5 || q[3] < WARD.tracks.z - 5); } const tall = F.buildings.filter((b) => b.h > 90); assert.ok(tall.length > 8 && tall.every((b) => b.pts[0].x > 250)); assert.ok(Math.max(...F.buildings.map((b) => b.h)) < 260);
});

test('it is on the menu, offline too, in its own light', () => {
  const m = madePlace('lanternward'); assert.ok(MADE.includes(m) && m.special); assert.ok(JSON.stringify(offlineGroups([...MADE, ...buildSpots()])).includes('lanternward')); const L = ward(); assert.equal(L.mood, 'night'); assert.ok(L.hush > 0 && L.hush < 1 && L.damp > 0.5 && L.damp <= 1); assert.equal(L.name, m.name); assert.equal(L.view, 'ward'); assert.ok(L.cars.length > 30);
});
