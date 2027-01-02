// What stands on the sidewalks (dressing.js): only where there is room for it, never in anyone's way, the same for
// everyone, as solid as it looks, and cheap to draw.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCity } from '../src/citystreets.js';
import { dressStreets, dressSolids, streetNear, corners, KIT } from '../src/dressing.js';
import { dressMeshes, dressTiles, TILE, posterOf } from '../src/dressview.js';
import * as THREE from '../vendor/three.module.min.js';
import { buildingLook, planWalls, neighbours, streetSide, SHOP_BAY } from '../src/facade.js';
import { footNet, pavement, LANE } from '../src/people.js';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { World } from '../src/world.js';

const city = createCity(), { world: W, town: T, blocks } = city, D = T.dressing.filter((q) => !q.back), near = streetNear(T.roads);
const BACK = ['picnic', 'grow', 'dumpster', 'bins', 'pallets', 'swings', 'slide', 'hoop', 'court', 'chips'];      // (what stands behind the buildings, `back`: tests/courtyards)
const inRing = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a.z > p.z) !== (b.z > p.z) && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) c = !c; } return c; };
const edgePts = (q) => { const C = corners(q); return C.flatMap((a, i) => { const b = C[(i + 1) % 4]; return [0, 0.25, 0.5, 0.75].map((k) => ({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k })); }); };
const awayFromLine = (a, b, p) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t); };

test('the streets of the city are dressed, with some of everything', () => {
  const walk = D.filter((q) => !KIT[q.t].yard && !q.park); assert.ok(walk.length > 250 && walk.length <= 420 + 80, `${walk.length} things`);
  // (and a few houses that stand back from their street have a front yard, with a path to the door)
  const yards = D.filter((q) => KIT[q.t].yard && q.t !== 'stoop'); assert.ok(yards.length >= 6 && yards.length < 40 && yards.some((q) => q.t === 'path'), `${yards.length} in front yards`);
  for (const t of Object.keys(KIT).filter((k) => !KIT[k].yard && !KIT[k].sand && !KIT[k].spot && !BACK.includes(k) && k !== 'vend' && k !== 'platform')) assert.ok(D.filter((q) => q.t === t).length >= 12, `${t}: ${D.filter((q) => q.t === t).length}`);
});

test('nothing stands on a road, in a wall, on a park or a street spot, in a crossing or through another thing', () => {
  for (const q of D) for (const p of edgePts(q)) {
    const e = near(p.x, p.z); if (e) assert.ok(e.d > e.r.hw + 0.05, `${q.t} on a road`);
    for (const b of blocks.near) if (Math.hypot(b.x - p.x, b.z - p.z) < 60) assert.ok(!inRing(p, b.pts), `${q.t} in building ${b.id}`);
    for (const s of [...W.spots, ...W.pockets]) { const b = s.bounds; assert.ok(!(p.x > b[0] && p.x < b[1] && p.z > b[2] && p.z < b[3]), `${q.t} on ${s.id}`); }
  }
  for (const q of D) for (const j of T.junctions) assert.ok(Math.hypot(j.x - q.x, j.z - q.z) >= 11, 'clear of the corners');
  const others = [...T.lamps, ...T.traffic.signals, ...T.traffic.signs, ...T.furniture.hydrants, ...T.furniture.bins];
  for (const q of D) { const C = corners(q); for (const o of others) assert.ok(!inRing(o, C), `${q.t} round a pole`); for (const o of D) if (o !== q && Math.hypot(o.x - q.x, o.z - q.z) < 3) for (const p of edgePts(q)) assert.ok(!inRing(p, corners(o)), `${q.t} through ${o.t}`); }
});

test('people still have the whole of their walk, and as many streets to walk on', () => {
  for (const q of D) for (const p of edgePts(q)) { const e = near(p.x, p.z); if (e) assert.ok(Math.abs(e.d - e.r.hw - LANE) > 0.55, `${q.t} stands ${Math.abs(e.d - e.r.hw - LANE).toFixed(2)} m from where people walk`); }
  const plain = new World(W.spots, { size: W.size, extra: W.features.filter((f) => !W.spots.some((s) => s.features.includes(f)) && !T.dressing.some((q) => f.kind === 'furniture' && Math.abs((f.bx0 + f.bx1) / 2 - q.x) < 0.01 && Math.abs((f.bz0 + f.bz1) / 2 - q.z) < 0.01)) });
  const net = (w) => footNet(T.roads, { R: 210, signals: T.traffic.signals, paved: pavement(T.streets), blocked: (x, z) => w.height(x, z) > 0.3 }).paths.reduce((a, p) => a + p.tr.len, 0);
  assert.ok(Math.abs(net(W) - net(plain)) < 1, `${net(W).toFixed()} m of sidewalk to walk, ${net(plain).toFixed()} m without`);
});

test('a shop keeps its door free: what stands in front of it stays in the middle of its window', () => {
  const street = streetSide(T.roads), against = neighbours(blocks.near); let seen = 0;
  for (const b of blocks.near) for (const u of planWalls(b, buildingLook(b), { blank: against(b), street }).units) for (const q of D) {
    const s = (q.x - u.e.a.x) * u.e.tx + (q.z - u.e.a.z) * u.e.tz, o = (q.x - u.e.a.x) * u.e.nx + (q.z - u.e.a.z) * u.e.nz; if (o < 0 || o > 0.9 || s < 0 || s > u.e.l) continue;
    seen++; assert.ok(Math.min(...corners(q).map((p) => (p.x - u.e.a.x) * u.e.nx + (p.z - u.e.a.z) * u.e.nz)) > 0.05, 'not into the glass');
    // (the door's near side is at least 0.45 bay - 0.7 - 0.56 from the middle)
    const mid = (Math.floor((s + u.at) / u.bay) + 0.5) * u.bay - u.at, free = 0.45 * u.bay - 1.26;
    for (const p of corners(q)) assert.ok(Math.abs((p.x - u.e.a.x) * u.e.tx + (p.z - u.e.a.z) * u.e.tz - mid) < Math.max(free, 0.96), `${q.t} in front of a door (bay ${u.bay.toFixed(1)})`);
  }
  assert.ok(seen > 120, `${seen} things in front of shops`); assert.ok(SHOP_BAY > 5);
});

test('the same map gives the same things, whoever loads it and in whatever order the buildings come', () => {
  const again = createCity().town.dressing.filter((q) => !q.back); assert.deepEqual(again.map((q) => [q.t, q.x, q.z, q.yaw]), D.map((q) => [q.t, q.x, q.z, q.yaw]));
  const args = { roads: T.roads, js: T.junctions, reach: 200, max: 999 }, a = dressStreets({ ...args, buildings: blocks.near }), b = dressStreets({ ...args, buildings: [...blocks.near].reverse() });
  assert.deepEqual(b.map((q) => `${q.t} ${q.x.toFixed(3)} ${q.z.toFixed(3)}`).sort(), a.map((q) => `${q.t} ${q.x.toFixed(3)} ${q.z.toFixed(3)}`).sort());
});

test('solid as high as it is drawn, on the paving or beside it, on a slope too', () => {
  for (const q of D) if (!KIT[q.t].flat && !KIT[q.t].spot) assert.ok(Math.abs(W.height(q.x, q.z) - q.up - KIT[q.t].h) < 1e-6, `${q.t}: ${W.height(q.x, q.z)}`);
  assert.ok(D.some((q) => q.up > 0.1) && D.some((q) => q.up === 0));
  const base = (x, z) => 3 + x * 0.08 - z * 0.03, one = [{ t: 'bench', x: 4, z: 7, yaw: 0.6, k: 0.3 }], S = dressSolids(one, { base }), w = new World([], { base, size: 50, extra: S.features, rails: S.rails });
  assert.ok(Math.abs(w.height(4, 7) - base(4, 7) - KIT.bench.h) < 1e-9);
  const t = dressTiles(one, base)[0].T; for (let i = 0; i < t.pos.length; i += 3) { const h = t.pos[i + 1] - base(t.pos[i], t.pos[i + 2]); assert.ok(h > -0.001 && h < KIT.bench.h + 0.01, `drawn ${h.toFixed(2)} over the slope`); }
});

test('nothing is drawn below the ground, or outside what you bump into (a parasol is over your head)', () => {
  for (const t of Object.keys(KIT).filter((q) => !BACK.includes(q) && !KIT[q].sand)) for (const k of [0.02, 0.3, 0.52, 0.7, 0.99]) {
    const K = KIT[t], P = dressTiles([{ t, x: 0, z: 0, yaw: 0, k }])[0].T, n = P.idx.length / 3;
    assert.ok(n > (K.yard ? 3 : 10) && n < 560, `${t}: ${n} triangles`);
    for (let i = 0; i < P.pos.length; i += 3) { const [x, y, z] = P.pos.slice(i, i + 3); assert.ok(y > -0.001, `${t} below the ground`); if (y < 1.85 && !(t === 'parkbench' && y < 0.03)) assert.ok(Math.abs(x) <= K.w / 2 + (t === 'platform' ? 1.5 : 0.09) && Math.abs(z) <= K.d / 2 + 0.09, `${t} sticks out: ${x.toFixed(2)}, ${z.toFixed(2)}`); if (y >= 1.85) assert.ok(['cafe', 'busstop', 'shelter', 'porch', 'shed', 'bgate', 'shrine', 'muro', 'portao', 'volleynet', 'goal', 'smallgoal', 'chainlink', 'parkboard'].includes(t), t); }
    for (let i = 0; i < P.nor.length; i += 3) assert.ok(Math.abs(Math.hypot(...P.nor.slice(i, i + 3)) - 1) < 0.02, `${t}: a normal`);
    // its faces look out: the winding agrees with the normal
    for (let i = 0; i < n; i++) { const v = [0, 1, 2].map((c) => P.pos.slice(P.idx[i * 3 + c] * 3, P.idx[i * 3 + c] * 3 + 3)), e = v[1].map((q, c) => q - v[0][c]), f = v[2].map((q, c) => q - v[0][c]), m = P.nor.slice(P.idx[i * 3] * 3, P.idx[i * 3] * 3 + 3), d = (e[1] * f[2] - e[2] * f[1]) * m[0] + (e[2] * f[0] - e[0] * f[2]) * m[1] + (e[0] * f[1] - e[1] * f[0]) * m[2]; assert.ok(d > -1e-9, `${t} (${k}): triangle ${i} faces in`); }
  }
});

test('a bus shelter: you see through its glass at eye height and through the lower half, not through the printed band; the stops hang different posters', () => {
  const P = dressTiles([{ t: 'shelter', x: 0, z: 0, yaw: 0, k: 0.5 }])[0].T, V = (i) => P.pos.slice(P.idx[i] * 3, P.idx[i] * 3 + 3);
  // how many faces a level look from the street through (x, y) meets, back wall only
  const hits = (x, y) => { let n = 0; for (let i = 0; i < P.idx.length; i += 3) { const [a, b, c] = [V(i), V(i + 1), V(i + 2)], d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(d) < 1e-9) continue; const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / d, v = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / d; if (u >= 0 && v >= 0 && u + v <= 1) n++; } return n; };
  for (const x of [-1.3, -0.7, 0.4, 1.0, 1.4]) { for (const y of [0.75, 1.4, 1.6, 1.9]) assert.equal(hits(x, y), 0, `clear at ${x}, ${y}`); assert.ok(hits(Math.sign(x) * 0.285, 1.07) >= 1, 'the band'); }
  // from inside, the ceiling is pale: under the roof there is a light face that looks down
  let pale = 0; for (let i = 0; i < P.pos.length / 3; i++) if (P.nor[i * 3 + 1] < -0.99 && P.pos[i * 3 + 1] > 2.2 && P.col[i * 3] > 0.5) pale++; assert.ok(pale >= 4);
  const S = D.filter((q) => q.t === 'shelter'), n = [0, 1, 2].map((k) => S.filter((q) => posterOf(q) === k).length); assert.ok(S.length > 9 && n.every((v) => v >= 3), `posters ${n}`);
});

test('a bench and a planter can be ground: roll along one, pop, and you are on it', () => {
  for (const t of ['bench', 'planter']) {
    const S = dressSolids([{ t, x: 0, z: 0, yaw: Math.PI / 2, k: 0.4 }]), w = new World([], { size: 60, extra: S.features, rails: S.rails }), s = createSkater(w, { x: KIT[t].d / 2 + 0.12, z: -7, yaw: 0, speed: 6.5 }); let on = null;
    assert.equal(S.rails.length, 2);
    for (let i = 0; i < 300 && !on; i++) { const inp = emptyInput(); if (s.pos.z > -5.8 && s.pos.z < -3.7) inp.ollie = true; step(w, s, inp, 1 / 120); on = s.grind && s.grind.rail; }
    assert.ok(on && S.rails.includes(on), `${t}: on its edge`);
  }
});

test('cheap: drawn in squares, each a small mesh; the parts add up to the whole', () => {
  const all = dressTiles(D), n = all.reduce((a, q) => a + q.T.idx.length / 3, 0), sum = (part, of) => dressTiles(D, () => 0, part, of).reduce((a, q) => a + q.T.idx.length / 3, 0);
  assert.ok(n < 91500, `${n} triangles in the city`); assert.ok(Math.max(...all.map((q) => q.T.idx.length / 3)) < 5200);
  assert.equal([0, 1, 2, 3, 4].reduce((a, i) => a + sum(i, 5), 0), n);
  for (const q of all) for (let i = 0; i < q.T.pos.length; i += 3) assert.ok(Math.hypot(q.T.pos[i] - q.x, q.T.pos[i + 2] - q.z) < TILE * 1.45);
});

test('a park in the woods, or a town with no shops, is left alone', () => {
  assert.deepEqual(dressStreets({}), []); assert.deepEqual(dressStreets({ roads: T.roads, js: T.junctions }), []);
  const homes = blocks.near.map((b) => ({ ...b, kind: 'house', h: 6 })); assert.deepEqual(dressStreets({ buildings: homes, roads: T.roads, js: T.junctions }), []);
});

test('a shrub is round: closed, lit from outside, dark at the foot and light on top; its flowers sit on it', () => {
  for (const [t, kw] of [['bed', { w: 4 }], ['planter', {}]]) {
    const [m] = dressMeshes([{ t, x: 0, z: 0, yaw: 0, k: 0.2, ...kw }], () => 0, new THREE.MeshBasicMaterial()), g = m.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, I = g.index.array, v = (i) => new THREE.Vector3().fromBufferAttribute(P, i);
    let green = 0, low = [1e9, 0], high = [-1e9, 0]; for (let i = 0; i < I.length; i += 3) {
      const T = [I[i], I[i + 1], I[i + 2]]; if (!T.every((j) => C.getY(j) > C.getX(j) * 1.6 && C.getY(j) > C.getZ(j) * 2)) continue; green++;
      const [a, b, c] = T.map(v), n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(); for (const j of T) { assert.ok(n.dot(new THREE.Vector3().fromBufferAttribute(N, j)) > 0.3, `${t}: turned inside out`); const y = P.getY(j), lum = C.getY(j); if (y < low[0]) low = [y, lum]; if (y > high[0]) high = [y, lum]; }
    }
    assert.ok(green >= 18, `${t} ${green}`); assert.ok(high[1] > low[1] * 1.8, `${t}: foot ${low[1]}, top ${high[1]}`);
  }
});

test('a board fence: each board has an edge in the shade and a dark foot, so it is no gray wall', () => {
  const [m] = dressMeshes([{ t: 'fence', x: 0, z: 0, yaw: 0, k: 0.5, w: 3.6 }], () => 0, new THREE.MeshBasicMaterial()), P = m.geometry.attributes.position, C = m.geometry.attributes.color, N = m.geometry.attributes.normal, at = new Map();
  for (let i = 0; i < P.count; i++) if (N.getZ(i) > 0.9 && Math.abs(P.getZ(i) - 0.04) < 1e-4) at.set(`${P.getX(i).toFixed(3)} ${P.getY(i) < 0.01 ? 0 : 2}`, C.getY(i));
  const X = [...new Set([...at.keys()].map((k) => +k.split(' ')[0]))].sort((a, b) => a - b); assert.equal(X.length, 24, 'twelve boards');
  for (let i = 0; i < 24; i += 2) { assert.ok(X[i + 1] - X[i] > 0.25); for (const y of [0, 2]) assert.ok(at.get(`${X[i + 1].toFixed(3)} ${y}`) > 1.3 * at.get(`${X[i].toFixed(3)} ${y}`)); assert.ok(at.get(`${X[i].toFixed(3)} 2`) > 2 * at.get(`${X[i].toFixed(3)} 0`)); }
});

test('Tokyo: drinks machines by the street, their backs to a wall, at most a few a block; none anywhere else', async () => {
  const { dressStreets } = await import('../src/dressing.js'), { dressTiles, LIT } = await import('../src/dressview.js'), js = [], b = [], roads = [-60, 0, 60].map((x, i) => ({ id: i + 1, hw: 4, walk: { left: true, right: true }, tags: { highway: 'residential' }, pts: [{ x, z: -180 }, { x, z: 180 }] }));
  for (const x of [-60, 0, 60]) for (let z = -170; z < 170; z += 14) for (const s of [-1, 1]) b.push({ id: 5000 + b.length * 37, h: 11, kind: 'apartments', pts: [{ x: x + s * 13 - 6, z }, { x: x + s * 13 + 6, z }, { x: x + s * 13 + 6, z: z + 12 }, { x: x + s * 13 - 6, z: z + 12 }] });
  const of = (climate) => dressStreets({ buildings: b, roads, js, climate, region: 'world', reach: 200 }).filter((q) => q.t === 'vend'), V = of('asia');
  assert.ok(V.length > 8 && V.length < b.length * 0.5, `${V.length} at ${b.length} houses`); for (const k of ['euro', 'med', 'brick', 'city', 'dry', 'tropic', 'oldbrick']) assert.equal(of(k).length, 0, k);
  const near = streetNear(roads); for (const q of V) {
    const e = near(q.x, q.z); assert.ok(e && e.d - e.r.hw < 5.01 && e.d > e.r.hw, 'by the street, not on it');
    const at = (o) => b.some((h) => inRing({ x: q.x + Math.sin(q.yaw) * o, z: q.z + Math.cos(q.yaw) * o }, h.pts)); assert.ok(at(-0.7), 'a wall behind it'); assert.ok(!at(0) && !at(1.5), 'room before it');
  }
  // what shines is marked by its color: the pane and the cans, on the front only
  const [{ T }] = dressTiles([{ t: 'vend', x: 3, z: 3, yaw: 0, k: 0.3 }]); let lamps = 0; for (let i = 0; i < T.col.length; i += 3) { const on = T.col[i] > 1.5; assert.ok(on ? T.col.slice(i, i + 3).every((v) => v >= LIT && v <= LIT + 1) : T.col.slice(i, i + 3).every((v) => v <= 1)); if (on) { lamps++; assert.ok(T.nor[i + 2] > 0.9); } } assert.ok(lamps > 100); assert.ok(T.idx.length / 3 < 160, `${T.idx.length / 3} triangles`);
});
