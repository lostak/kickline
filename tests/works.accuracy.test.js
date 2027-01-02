// Works on the buildings (works.js) and the crane over an unfinished one (crane.js): they stand on real sidewalks, out of
// everyone's way, are as solid as they are drawn, and you and the camera stay under the deck.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WORKS, chooseWorks, worksPosts, worksAt, worksDeep, worksCeiling, drawWorks } from '../src/works.js';
import { CRANE, chooseCranes, cranesIn, swing, armAt, armShape, unfinished, mastInto, mastTop, deck, DECK } from '../src/crane.js';
import { newTrim, offsetRing, hangings, awnings, behindWorks } from '../src/trim.js';
import { buildingLook, planWalls, wallRing } from '../src/facade.js';
import { clear } from '../src/tanks.js';
import { BUILT, climateOf } from '../src/region.js';
import { CLEAR, KIT, corners, streetNear } from '../src/dressing.js';
import { LANE } from '../src/people.js';
import { createCity } from '../src/citystreets.js';
import { createSkater, step, emptyInput, HEAD_ROOM } from '../src/physics.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';

const place = (id) => {
  const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url))));
  const L = assembleLevel({ id: `way/${d.park ? d.park.id : 0}`, name: id, lat: d.lat, lon: d.lon, ring: d.park ? ringOf(d.park) : [], parkTags: d.park ? d.park.tags : {}, around: d.around, terrain: null, lidar: null, radius: d.radius || undefined });
  L.items = L.dress([], []); L.climate = climateOf(d.lat, d.lon); return L;
};
const C = createCity(), CITY = { world: C.world, buildings: C.blocks.near, roads: C.town.roads, lamps: C.town.lamps, trees: [], items: C.town.dressing, cars: C.town.cars };
const PLACES = [['city', CITY], ...['coleman', 'macba', 'oslo', 'komazawa', 'miyashita', 'deanlane'].map((id) => [id, place(id)])];
const works = (L) => L.buildings.filter((b) => b.works);
const inRing = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a.z > p.z) !== (b.z > p.z) && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) c = !c; } return c; };
const local = (w, p) => ({ s: (p.x - w.a[0]) * w.tx + (p.z - w.a[1]) * w.tz, d: (p.x - w.a[0]) * w.nx + (p.z - w.a[1]) * w.nz });

test('a few buildings in every city have works on, the same ones on every phone, covered as that part of the world does it', () => {
  for (const [id, L] of PLACES) { const n = works(L).length; assert.ok(n >= 1 && n <= 6, `${id}: ${n}`); for (const b of works(L)) assert.ok(b.h >= WORKS.high[0] && b.h <= WORKS.high[1] && !b.mural, id); }
  assert.ok(PLACES.filter(([, L]) => works(L).length >= 3).length >= 5);
  const again = place('macba'); assert.deepEqual(works(again).map((b) => [b.id, b.works]), works(PLACES[2][1]).map((b) => [b.id, b.works]));
  for (const k of Object.keys(BUILT)) assert.ok(BUILT[k].shed > 0 && BUILT[k].shed < 1, k); assert.ok(BUILT.brick.shed > 2 * BUILT.euro.shed);
  const all = PLACES.flatMap(([, L]) => works(L).map((b) => b.works)); for (const f of ['shed', 'scaffold', 'net']) assert.ok(all.some((w) => w[f]) && all.some((w) => !w[f]), f); assert.ok(all.every((w) => w.shed || w.scaffold));
  assert.ok(all.every((w) => w.scaffold === false || w.h <= WORKS.net), 'no scaffolding up a tower');
});

test('the posts stand on the sidewalk: clear of the curb, of where people walk, of walls, lamps, cars and what the shops put out', () => {
  for (const [id, L] of PLACES) {
    const near = streetNear(L.roads);
    for (const b of works(L)) {
      const w = b.works; assert.ok(w.l >= WORKS.long[0] - 0.01 && w.l <= WORKS.long[1] + 0.51, `${id}: ${w.l} m`);
      for (const [s, d] of worksPosts(w)) {
        const [x, z] = worksAt(w, s, d), q = near(x, z), curb = q.d - q.r.hw; assert.ok(curb > WORKS.curb - 0.12, `${id}: a post ${curb.toFixed(2)} m from the curb`);
        assert.ok(Math.abs(curb - LANE) > CLEAR - 0.02, `${id}: a post ${Math.abs(curb - LANE).toFixed(2)} m from where people walk`);
        for (const o of L.buildings) if (Math.abs(o.pts[0].x - x) < 90 && Math.abs(o.pts[0].z - z) < 90) assert.ok(!inRing({ x, z }, o.pts), `${id}: a post indoors`);
        for (const c of L.cars) assert.ok(Math.hypot(c.x - x, c.z - z) > c.wid / 2 + 0.05, `${id}: a post in a car`);
        assert.ok(L.world.height(x, z) > w.lo + WORKS.deck - 0.6, `${id}: a post you can ride through`);
        for (const i of L.items) if (!KIT[i.t].flat) assert.ok(!inRing({ x, z }, corners(i)), `${id}: a post through a ${i.t}`);
      }
      for (const l of L.lamps) { const p = local(w, l); assert.ok(!(p.s > -0.2 && p.s < w.l + 0.2 && p.d > 0 && p.d < worksDeep(w) + 0.2), `${id}: a lamp through the deck`); }
    }
  }
});

test('you ride and jump under a deck: no post in the way, your head stops at it, the camera is told', () => {
  let n = 0;
  for (const [id, L] of PLACES) for (const b of works(L).filter((b) => b.works.shed)) {
    const w = b.works, mid = (WORKS.off + w.out) / 2, clearWay = []; for (let s = -1; s < w.l + 1; s += 0.1) { const [x, z] = worksAt(w, s, mid); clearWay.push(L.world.height(x, z)); }
    assert.ok(Math.max(...clearWay) < w.lo + 1.4, `${id}: something stands in the covered walk`);     // (a shop's own table may)
    const [x, z] = worksAt(w, w.l / 2, mid), c = L.world.ceiling(x, z); assert.equal(c, w.y + WORKS.deck); assert.ok(L.world.ceiling(...worksAt(w, w.l / 2, w.out + 0.6)) > c); assert.ok(L.world.ceiling(...worksAt(w, -0.5, mid)) > c);
    const s = createSkater(L.world, { x, z }); s.vel.y = 7.5; s.grounded = false; s.air = { t: 0, popped: true, spin: 0, spinV: 0, maxY: 0, from: s.pos.y, tricks: [], grab: null }; let top = -Infinity; for (let i = 0; i < 60; i++) { step(L.world, s, emptyInput(), 1 / 60); top = Math.max(top, s.pos.y); } assert.ok(top + HEAD_ROOM <= c + 0.06, `${id}: up through the deck: ${(top + HEAD_ROOM).toFixed(2)} over ${c.toFixed(2)}`); n++;
  }
  assert.ok(n >= 6, `${n}`); const other = () => 2; assert.equal(worksCeiling([], other), other); assert.equal(worksCeiling([], null), null);
});

test('what is drawn is where it says: under the deck there is room, scaffolding ends just over the wall, nothing reaches the road', () => {
  let tris = 0, most = 0;
  for (const [id, L] of PLACES) for (const b of works(L)) {
    const w = b.works, T = newTrim(), top = w.lo + b.h; drawWorks(T, w, top); most = Math.max(most, T.idx.length / 3); tris += T.idx.length / 3; let hi = -Infinity;
    for (let i = 0; i < T.pos.length; i += 3) {
      const p = local(w, { x: T.pos[i], z: T.pos[i + 2] }), y = T.pos[i + 1]; hi = Math.max(hi, y); assert.ok(p.s > -0.3 && p.s < w.l + 0.3 && p.d > -0.01 && p.d < worksDeep(w) + 0.2, `${id}: drawn out of its place, ${p.s.toFixed(2)} ${p.d.toFixed(2)}`);
      if (w.shed && p.d > WORKS.off + 0.1 && p.d < w.out - 0.1) assert.ok(y > w.y + 3, `${id}: ${y - w.y} m over the walk`);
    }
    assert.ok(w.scaffold ? hi <= top + 1.2 && (hi > w.y + WORKS.deck + 1.5 || b.h < 10) : hi < w.y + 4.6, `${id}: ${hi - top}`); assert.equal(T.nor.length, T.pos.length); assert.ok(T.pos.every(Number.isFinite) && T.nor.every(Number.isFinite));
    for (let i = 0; i < T.nor.length; i += 3) assert.ok(Math.abs(Math.hypot(T.nor[i], T.nor[i + 1], T.nor[i + 2]) - 1) < 1e-3);
  }
  assert.ok(most < 2600, `${most} triangles for one`);
});

test('nothing else hangs on a wall with scaffolding on it', () => {
  let n = 0;
  for (const [id, L] of PLACES) for (const b of works(L)) {
    const climate = L.climate || 'city', look = buildingLook(b, climate), plan = planWalls(b, look, { ground: 0, roof: b.h, para: 0.5 }), e = plan.edges.filter((q) => behindWorks(b, q)); assert.ok(e.length >= 1, id);
    const on = (o) => Math.abs((o.x - b.works.a[0]) * b.works.nx + (o.z - b.works.a[1]) * b.works.nz) < 0.3 && local(b.works, o).d > -0.02 && local(b.works, o).s > 0.4 && local(b.works, o).s < b.works.l - 0.4; const H = hangings(plan, look, b, { climate }); for (const k in H) assert.ok(!H[k].some(on), `${id}: ${k}`);
    const all = awnings(newTrim(), plan, { ...b, works: null }), left = awnings(newTrim(), plan, b); assert.ok(left <= all); if (left < all) n++;
  }
  assert.ok(n > 0);
});

test('no real place gets a crane of our own making: the map says where somebody builds', () => { assert.equal(cranesIn({ climate: 'city' }), 0); assert.equal(cranesIn({ made: true, climate: 'city' }), 2); assert.equal(cranesIn({ made: true, climate: 'mixed' }), 1); });

test('a crane stands over a tall building in a city, never in a village, with room round it; nothing it swings comes near the ground', () => {
  for (const [id, L] of PLACES) {
    const Q = chooseCranes(L.buildings, { max: 2 }), tall = L.buildings.filter((b) => b.h >= CRANE.tall).length; if (tall < CRANE.city) { assert.equal(Q.length, 0, id); continue; }
    for (const q of Q) {
      const T = newTrim(), roof = q.b.h, ring = wallRing(q.b.pts), ys = unfinished(T, q, roof); mastInto(T, q, roof);
      assert.ok(clear(ring, q.x, q.z, CRANE.room) && q.b.h >= CRANE.low && Math.hypot(q.x, q.z) >= CRANE.near, id); assert.equal(ys.length, CRANE.floors); assert.equal(ys.at(-1), roof + CRANE.floors * CRANE.storey);
      for (let i = 0; i < T.pos.length; i += 3) { assert.ok(T.pos[i + 1] >= roof - 0.1, `${id}: below the roof`); assert.ok(inRing({ x: T.pos[i], z: T.pos[i + 2] }, ring), `${id}: over the edge of the roof`); }
      const top = mastTop(q, roof); assert.ok(clear(ring, top.x, top.z, 2)); assert.equal(top.y, roof + armAt());
    }
  }
  assert.ok(chooseCranes(CITY.buildings, { max: 2 }).length === 2); assert.ok(chooseCranes(PLACES[1][1].buildings).length === 1); assert.deepEqual(chooseCranes([{ id: 1, h: 90, pts: [{ x: 50, z: 50 }, { x: 90, z: 50 }, { x: 90, z: 90 }, { x: 50, z: 90 }] }]), []);
  const { T, lamps } = armShape(1), hung = Math.min(...T.pos.filter((_, i) => i % 3 === 1)); assert.ok(CRANE.low + armAt() + hung > 25); assert.ok(Math.max(...T.pos.filter((_, i) => i % 3 === 0)) <= CRANE.arm + 0.2); assert.equal(lamps.length, 3); assert.ok(T.idx.length / 3 < 900);
  // the load clears the core and the floors under it
  assert.ok(armAt() + hung > CRANE.floors * CRANE.storey + 3.2, `${armAt() + hung}`);
  // it swings slowly: a full arm's end at walking pace or so, never a jump
  for (let t = 0; t < CRANE.turn * 4; t += 1) { const v = Math.abs(swing(0.3, t + 1) - swing(0.3, t)) * CRANE.arm; assert.ok(v < 2.3, `${v} m/s`); } assert.ok(Math.abs(swing(0.3, 0) - swing(0.3, CRANE.turn * 4)) < 1e-6);
});

test('a bare floor faces up, whichever way round the building is drawn: it was lit as if it faced down, and black', async () => {
  const { pushSlab } = await import('../src/render.js'), ring = [[0, 0], [20, 0], [20, 12], [9, 12], [9, 6], [0, 6]].map(([x, z]) => ({ x, z }));
  for (const r of [ring, [...ring].reverse()]) {
    const T = { pos: [], nor: [], col: [], idx: [] }; pushSlab(T, r, 7); assert.equal(T.idx.length, 12); let area = 0;
    for (let k = 0; k < T.idx.length; k += 3) { const [a, b, c] = [0, 1, 2].map((q) => T.idx[k + q] * 3), y = (T.pos[b + 2] - T.pos[a + 2]) * (T.pos[c] - T.pos[a]) - (T.pos[b] - T.pos[a]) * (T.pos[c + 2] - T.pos[a + 2]); assert.ok(y > 0, 'faces up'); area += y / 2; }
    assert.equal(area, 20 * 12 - 9 * 6); assert.ok(T.pos.every((v, i) => i % 3 !== 1 || v === 7));
  }
});

test('on the top floor: columns in rows, boards where the next part is poured, material; nothing in the core or through the floor', () => {
  let n = 0;
  for (const [id, L] of PLACES) for (const q of chooseCranes(L.buildings, { max: 2 })) {
    const T = newTrim(), ring = offsetRing(wallRing(q.b.pts), -0.25), y = q.b.h + 7, D = deck(T, q, ring, y), again = newTrim(); deck(again, q, ring, y); n++;
    assert.deepEqual(T.pos, again.pos, 'the same every time'); assert.ok(D.piles <= DECK.stack && D.columns + D.boards > 0, id); assert.ok(T.idx.length / 3 < 12000, `${id}: ${T.idx.length / 3} triangles`);
    const c = Math.cos(q.yaw), s = Math.sin(q.yaw);
    for (let i = 0; i < T.pos.length; i += 3) {
      const [x, h, z] = [T.pos[i], T.pos[i + 1] - y, T.pos[i + 2]], a = (x - q.x) * c - (z - q.z) * s, d = (x - q.x) * s + (z - q.z) * c;
      assert.ok(inRing({ x, z }, ring), `${id}: over the edge`); assert.ok(h >= -1e-6 && h < 4, `${id}: ${h} m`); assert.ok(!(Math.abs(a) < 2.4 && d > -4.6 && d < 2.6), `${id}: in the core or the mast`);
    }
  }
  assert.ok(n > 1, `${n}`);
});
