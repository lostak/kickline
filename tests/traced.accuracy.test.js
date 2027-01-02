// The famous parks traced from above (src/traced.js, src/tracings.js): everything where the photo has it, whichever way
// the park's own frame is turned, as high and as deep as it says, drawn the way it rides, and with a good place to start.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { capOf } from '../src/soup.js';
import { PLACES } from '../src/tracings.js';
import { smooth, pairs, tracedAt, buildTraced, groundOf, inset, paintOf, roomRound, toneOf, RISE, ROUND } from '../src/traced.js';
import { featureBox, featureHeight, polySdf, poolSdf, rim, rimSide, World } from '../src/world.js';
import { rampFaces, isRamp, RAMP } from '../src/rampshape.js';
import { makeFrame, pointInPoly, polyArea, poured, pouredFloor, POURED } from '../src/geo.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';
import { assembleLevel } from '../src/place.js';
import { UNDER_PARK, underOf } from '../src/landpaint.js';
import { goodStart } from '../src/startspot.js';

const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg}: ${a}, not ${b}`), levels = new Map();
const level = (id) => {
  if (levels.has(id)) return levels.get(id);
  const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))), l = assembleLevel({ id: `${d.park.type}/${d.park.id}`, name: id, lat: d.lat, lon: d.lon, ring: ringOf(d.park), parkTags: d.park.tags, around: d.around, terrain: null, lidar: null, radius: d.radius });
  levels.set(id, l); return l;
};

const ringPoly = (id) => { const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))), L = level(id); return ringOf(d.park).map((p) => L.frame.toLocal(p.lat, p.lon)); };
const edgeTo = (P, p) => Math.min(...P.map((a, i) => { const b = P[(i + 1) % P.length], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz); }));

test('a smooth curve goes through every point it was given, in short steps, closed or not', () => {
  const P = pairs('0,0 4,1 6,5 2,7');
  for (const loop of [true, false]) {
    const c = smooth(P, loop); for (const p of P) assert.ok(c.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1e-6), 'a point left out');
    for (let i = loop ? 0 : 1; i < c.length; i++) { const a = c[(i + c.length - 1) % c.length]; assert.ok(Math.hypot(c[i].x - a.x, c[i].z - a.z) < 1.1, 'a long step'); }
  }
});

test('a quarter pipe along a curve: flat ground at its foot, its height at the lip, the deck on the left going along it', () => {
  // (going east: north is left)
  const f = rim(pairs('-5,0 0,0 5,0'), { H: 1.5, R: 2, deck: 1 }); near(f.L, Math.sqrt(4 - 0.25), 1e-9, 'its run');
  near(featureHeight(f, 0, 0.001), 1.5, 0.01, 'the lip'); near(featureHeight(f, 1, -0.9), 1.5, 1e-9, 'the deck'); near(featureHeight(f, 0, f.L - 0.001), 0, 1e-3, 'the foot'); near(featureHeight(f, -2, f.L - 1), 2 - Math.sqrt(3), 1e-6, 'a meter up it');
  for (const [x, z] of [[0, -1.01], [0, f.L + 0.01], [5.2, 0.5], [-5.2, 0.5]]) assert.equal(featureHeight(f, x, z), null, `nothing at ${x}, ${z}`);
  const b = rim(pairs('-5,0 5,0'), { H: 1, run: 2, deck: 0.5 }); near(featureHeight(b, 0, 1), 0.5, 1e-9, 'halfway up a bank');
  // round a bend the lip is where it was drawn, on both sides of it
  const c = rim(smooth(pairs('0,0 4,-1 7,-4 8,-8')), { H: 1.2, R: 1.8, deck: 1 }); for (const p of c.pts.slice(1, -1)) near(featureHeight(c, p.x, p.z), 1.2, 0.02, 'the lip in the bend');
  assert.ok(rimSide(c, 3, -3) > 0 && rimSide(c, 7, -1) < 0, 'the deck inside the bend, left of the way it goes');
});

test('what is drawn of them is what you ride', () => {
  let n = 0;
  for (const T of PLACES) for (const f of buildTraced(T).features) {
    if (!isRamp(f) || f.type !== 'rim') continue;
    const mid = (a, b, k) => a + (b - a) * k, c = [0, 0]; f.pts.forEach((p) => { c[0] += p.x / f.pts.length; c[1] += p.z / f.pts.length; });
    for (const F of rampFaces(f)) { if (F.wall) continue; for (let i = 0; i < F.idx.length; i += 3) {
      const t = [0, 1, 2].map((k) => F.pts[F.idx[i + k]]), m = [0, 1, 2].map((k) => (t[0][k] + t[1][k] + t[2][k]) / 3), h = featureHeight(f, m[0], m[2]); if (h === null) continue; near(m[1] - RAMP.up, h, 0.07, `${T.id}: a face of it`); n++;
    } }
  }
  assert.ok(n > 1500, `${n} faces looked at`);
});

test('the same spot on the earth, whichever way the frame is turned', () => {
  const T = PLACES.find((p) => p.id === 'venice'), q = pairs(T.parts[0].pool)[0];
  for (const [dx, dz, rot] of [[0, 0, 0], [12, -7, 0.9], [-20, 4, -1.9]]) {
    const f0 = makeFrame(T.at[0], T.at[1], 0), g = f0.toGeo(dx, dz), f = makeFrame(g.lat, g.lon, rot), t = tracedAt(f); assert.equal(t.id, 'venice');
    const at = f.toGeo(t.put(q.x, q.z).x, t.put(q.x, q.z).z), want = f0.toGeo(q.x, (q.z * 110540) / 111320); near(at.lat, want.lat, 2e-7, 'how far north'); near(at.lon, want.lon, 2e-7, 'how far east');
    const built = buildTraced(t).features.find((k) => k.type === 'pool'), P = built.parts[0].pts[0]; near(Math.hypot(P.x - t.put(q.x, q.z).x, P.z - t.put(q.x, q.z).z), 0, 1e-6, 'its coping');
    // and straight things turn with it
    const plain = buildTraced({ ...T, put: undefined, turn: undefined }), turned = buildTraced(t); plain.rails.forEach((r, i) => r.pts.forEach((p, k) => { const w = t.put(p[0], p[2]), o = turned.rails[i].pts[k]; near(Math.hypot(o[0] - w.x, o[2] - w.z), 0, 0.12, `rail ${i}`); near(o[1], p[1], 1e-9, 'its height'); }));
  }
  assert.equal(tracedAt(makeFrame(34.2, -118.4, 0)), null, 'nowhere near one');
});

test('pools are as deep as traced, never run into one another, and the floor is smooth', () => {
  for (const T of PLACES) {
    const t = buildTraced(T), pools = t.features.filter((f) => f.type === 'pool'), w = new World([{ id: 's', features: t.features, rails: t.rails }], { size: 120 });
    pools.forEach((f, i) => {
      let most = 0; for (let x = f.bx0; x < f.bx1; x += 0.5) for (let z = f.bz0; z < f.bz1; z += 0.5) most = Math.max(most, -(featureHeight(f, x, z) ?? 0)); const want = Math.max(...f.nodes.map((n) => n.D)); near(most, want, 0.35, `${T.id} pool ${i}: how deep`);
      for (const n of f.nodes) assert.ok(poolSdf(f, n.x, n.z) < -0.8, `${T.id} pool ${i}: a depth marked outside it at ${n.x}, ${n.z}`);
      for (const g of pools) if (g !== f) for (const p of f.parts[0].pts) assert.ok(poolSdf(g, p.x, p.z) > 0.6, `${T.id}: pool ${i} runs into another at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
      // (nothing but the pool in the pool)
      for (const g of t.features) if (g.type !== 'pool') { const b = featureBox(g); for (const p of g.pts || [{ x: (b[0] + b[1]) / 2, z: (b[2] + b[3]) / 2 }]) assert.ok(poolSdf(f, p.x, p.z) > 0, `${T.id}: a ${g.type} ${g.kind || ''} stands in pool ${i} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`); }
    });
    // steps are an ollie high, each of them
    for (const q of T.parts) if (q.steps && !q.h) near(RISE, 0.155, 0.03, 'a step');
    assert.ok(w.rails.length >= Math.min(2, T.parts.length), T.id);      // (the oldest ones are one long run and nothing else)
  }
});

test('looking only at the legs of an outline that can be nearest changes no number', () => {
  let n = 0; for (const T of PLACES) for (const f of buildTraced(T).features) {
    if (f.type === 'pool') { for (let i = 0; i < 400; i++) { const x = f.bx0 + ((i * 0.754877) % 1) * (f.bx1 - f.bx0), z = f.bz0 + ((i * 0.56984) % 1) * (f.bz1 - f.bz0); near(poolSdf(f, x, z), polySdf(f.parts[0].pts, x, z), 1e-9, `${T.id}: from the coping at ${x}, ${z}`); n++; } }
    if (f.type === 'rim') for (let i = 0; i < 200; i++) { const x = f.bx0 + ((i * 0.754877) % 1) * (f.bx1 - f.bx0), z = f.bz0 + ((i * 0.56984) % 1) * (f.bz1 - f.bz0), d = rimSide(f, x, z); if (d === null) continue; let least = Infinity; const P = f.pts, m = f.loop ? P.length : P.length - 1; for (let k = 0; k < m; k++) { const a = P[k], b = P[(k + 1) % P.length], ex = b.x - a.x, ez = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez))); least = Math.min(least, Math.hypot(x - a.x - ex * t, z - a.z - ez * t)); } near(Math.abs(d), least, 1e-9, `${T.id}: from a lip`); n++; }
  }
  assert.ok(n > 10000, `${n} looked at`);
});

test('each of them is built at its own park, on the park, with room to push off', () => {
  for (const T of PLACES) {
    const { spot, world, poly } = level(T.id); assert.match(spot.blurb, /traced from above/, T.id); assert.equal(spot.features.length, buildTraced(T).features.length, `${T.id}: nothing made up beside it`);
    const rails = spot.rails.slice(0, buildTraced(T).rails.length), all = rails.flatMap((r) => r.pts), off = all.filter((p) => !pointInPoly(p[0], p[2], poly)).length; assert.ok(off / all.length < 0.12, `${T.id}: ${off} of ${all.length} points of its lips and ledges are off the park`);
    assert.ok(goodStart(world, spot.start), `${T.id}: the start ${JSON.stringify(spot.start)}`); assert.ok(pointInPoly(spot.start.x, spot.start.z, poly), `${T.id}: starts on the park`); if (T.id !== 'ballard') near(world.height(spot.start.x, spot.start.z), 0, 1.1, `${T.id}: up on the deck`);      // (Ballard is one big bowl with a path round it)
    // no house on top of it
    for (const r of rails) { const p = r.pts[r.pts.length >> 1]; assert.ok(world.height(p[0], p[2]) < 3.7, `${T.id}: something ${world.height(p[0], p[2]).toFixed(1)} m high on a ${r.kind}`); }
  }
});

test('the other parks are as they were', () => { for (const id of ['macba', 'southbank', 'fdr']) assert.doesNotMatch(level(id).spot.blurb, /traced/, id); });

test('paint lies where the photo has it: whole pools, every other tile of a checkerboard, and only on the park', () => {
  const area = (P) => Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p.x * q.z - q.x * p.z; }, 0)) / 2;
  // a board of 8 x 6 m in tiles of 2 m: 12 tiles, half of them; tiles cut off by the edge stay inside it
  const P = paintOf({ parts: [], paint: [{ check: '0,0 8,6', from: '0,0', tile: 2, c: '#000' }] }); assert.equal(P.length, 6); near(P.reduce((s, q) => s + area(q.pts), 0), 24, 1e-9, 'half of it');
  for (const a of P) for (const b of P) if (a !== b) assert.ok(Math.abs(a.pts[0].x - b.pts[0].x) + Math.abs(a.pts[0].z - b.pts[0].z) >= 4 - 1e-9, 'two that touch along a side');
  for (const q of paintOf({ parts: [], paint: [{ check: '-3,-1 4,6', from: '0.5,0.5', tile: 1.7, c: '#000' }] })) for (const p of q.pts) assert.ok(p.x >= -3 && p.x <= 4 && p.z >= -1 && p.z <= 6, 'over the edge');
  near(area(paintOf({ parts: [], paint: [{ disc: '3,4 2', c: '#000' }] })[0].pts), Math.PI * 4, 0.15, 'a round one');
  let n = 0; for (const T of PLACES) {
    if (!T.paint) continue; n++; const { spot } = level(T.id), poly = spot.footprint || spot.poly; assert.equal(spot.paint.length > 0, true, T.id);
    for (const q of T.paint) assert.ok(q.c === null || /^#[0-9a-f]{6}$/.test(q.c), `${T.id}: ${q.c}`);
    // a painted pool is the pool: its paint ends at the lip
    const pools = spot.features.filter((f) => f.type === 'pool'), own = T.parts.filter((q) => q.pool); let i = -1;
    for (const q of T.paint) if (q.pool !== undefined) { i++; const at = spot.paint.filter((s) => s.pts.length > 30)[i], f = pools[own.indexOf(own[q.pool])]; for (const p of at.pts) near(poolSdf(f, p.x, p.z), 0, 0.12, `${T.id}: paint past the lip`); }
    if (poly) { const c = spot.paint.map((q) => ({ x: q.pts.reduce((s, p) => s + p.x, 0) / q.pts.length, z: q.pts.reduce((s, p) => s + p.z, 0) / q.pts.length })); assert.ok(c.filter((p) => pointInPoly(p.x, p.z, poly)).length > c.length * 0.8, `${T.id}: paint off the park`); }
  }
  assert.equal(n, PLACES.filter((T) => T.paint).length); assert.ok(n >= 6); assert.equal(level('venice').spot.paint, undefined, 'bare concrete stays bare');
});
test('a deck you ride on is poured like the ground round it, a ledge is not', () => {
  const S = PLACES.flatMap((T) => buildTraced(T).solids).filter((q) => q.kind !== 'soil'), area = (P) => Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p.x * q.z - q.x * p.z; }, 0)) / 2;
  assert.ok(S.filter((q) => q.floor).length > 20 && S.filter((q) => !q.floor).length > 60); for (const q of S) assert.equal(!!q.floor, area(q.pts) > 5);
});

test('every pool has its deck all round, inside the park, also where the line on the map was drawn through it', () => {
  const cross = (a, b, c, d) => { const o = (p, q, s) => (q.x - p.x) * (s.z - p.z) - (q.z - p.z) * (s.x - p.x); return o(a, b, c) * o(a, b, d) < -1e-9 && o(c, d, a) * o(c, d, b) < -1e-9; }; let grew = 0;
  for (const P of PLACES) {
    const L = level(P.id), T = tracedAt(L.frame), R = L.poly, n = R.length;
    for (const q of P.parts) if (q.pool) for (const p of smooth(pairs(q.pool).map((v) => T.put(v.x, v.z)), true)) {
      assert.ok(pointInPoly(p.x, p.z, R), `${P.id}: the lip at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`); let d = 1e9; for (let i = 0; i < n; i++) { const a = R[i], b = R[(i + 1) % n], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z)); }
      assert.ok(d > ROUND * 0.55, `${P.id}: ${d.toFixed(2)} m of deck at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    }
    for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) if (i || j < n - 1) assert.ok(!cross(R[i], R[i + 1], R[j], R[(j + 1) % n]), `${P.id}: the outline crosses itself`);
    const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${P.id}.json`, import.meta.url)))), was = ringOf(d.park).map((p) => L.frame.toLocal(p.lat, p.lon)), more = polyArea(R) - polyArea(was); assert.ok((P.outline || more > -0.5) && more < (P.outline ? 160 : 60), `${P.id}: ${more} m2 more`); if (more > 1) grew++;
  }
  assert.ok(grew >= 5 && grew <= 20, String(grew)); const sq = [{ x: 0, z: 0 }, { x: 20, z: 0 }, { x: 20, z: 20 }, { x: 0, z: 20 }]; assert.equal(roomRound(sq, { parts: [{ pool: '8,8 12,8 12,12 8,12' }], put: (x, z) => ({ x, z }) }).length, 4);
});
test('what is drawn of a deck is the deck: no slab across a bay of its outline, over a bank you ride', () => {
  const area = (P) => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p.x * q.z - q.x * p.z; }, 0) / 2; let bent = 0;
  for (const T of PLACES) for (const s of buildTraced(T).solids) {
    const P = s.pts, want = Math.abs(area(P)), tris = capOf(P), got = tris.reduce((n, t) => n + Math.abs(area(t.map((i) => P[i]))), 0); assert.ok(Math.abs(got - want) < 0.002 * want + 1e-6, `${T.id} ${s.kind}: ${got.toFixed(1)} m² drawn of ${want.toFixed(1)}`);
    const fan = P.slice(2).reduce((n, _, i) => n + Math.abs(area([P[0], P[i + 1], P[i + 2]])), 0); if (fan > want * 1.02) bent++;
  }
  assert.ok(bent >= 6, `${bent} decks bend in`);
  assert.deepEqual(capOf([{ x: 0, z: 0 }, { x: 2, z: 0 }, { x: 2, z: 1 }, { x: 0, z: 1 }]), [[0, 1, 2], [0, 2, 3]], 'a plain ledge is two triangles');
});

// Denver's crescent, the islands at Lincoln City, the grass round the bowls in Livingston: `outline` and `bed` (groundOf)
const GROWN = PLACES.filter((p) => p.bed || p.outline || p.trees), every = (B, step, f) => { const xs = B.map((p) => p.x), zs = B.map((p) => p.z); for (let x = Math.min(...xs); x <= Math.max(...xs); x += step) for (let z = Math.min(...zs); z <= Math.max(...zs); z += step) if (pointInPoly(x, z, B)) f(x, z); };
test('the lawns inside a park hold nothing you ride, and everything you ride stands on concrete', () => {
  assert.ok(GROWN.length >= 10); let lawn = 0;
  for (const P of GROWN) {
    const L = level(P.id), on = poured(L.poly, L.beds), T = tracedAt(L.frame), raw = ringPoly(P.id); assert.equal(L.beds.length, (P.bed || []).length, P.id);
    for (const B of L.beds) { assert.ok(polyArea(B) > 30, `${P.id}: a bed of ${polyArea(B)} m2`); every(B, 0.5, (x, z) => { if (!pointInPoly(x, z, raw)) return; lawn += 0.25; assert.ok(!L.spot.features.some((f) => { const h = featureHeight(f, x, z); return h !== null && Math.abs(h) > 0.02; }), `${P.id}: something to ride on the lawn at ${x.toFixed(1)}, ${z.toFixed(1)}`); }); }
    for (const r of L.spot.rails) for (const [x, , z] of r.pts) if (pointInPoly(x, z, raw)) assert.ok(on(x, z), `${P.id}: a ${r.kind} off the concrete at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    const soil = buildTraced(T).solids.filter((q) => q.kind === 'soil').map((q) => q.pts);
    for (const q of groundOf(T, L.poly).trees) { assert.ok(!on(q.x, q.z) || soil.some((S) => pointInPoly(q.x, q.z, S)) || edgeTo(L.poly, q) < 0.6, `${P.id}: a tree in the concrete at ${q.x.toFixed(1)}, ${q.z.toFixed(1)}`); assert.ok(q.r >= 1 && q.r < 8); }
    const s = L.spot.start; for (const d of [0, 2, 4]) assert.ok(on(s.x + Math.sin(s.yaw) * d, s.z + Math.cos(s.yaw) * d), `${P.id}: you start off the concrete`);
    if (P.outline) { assert.ok(polyArea(L.poly) < polyArea(raw) + 160, `${P.id}: its concrete is about what the map's line takes in, or less`); for (const p of T.outline ? L.poly : []) assert.ok(pointInPoly(p.x, p.z, raw) || edgeTo(raw, p) < 4.5, `${P.id}: concrete beyond the map's line at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`); }
  }
  assert.ok(lawn > 4000, `${lawn} m2 of lawn`);
});

test('the floor is poured up to a bed and not in it, straight along its edge', () => {
  const sq = (a) => [[-a, -a], [a, -a], [a, a], [-a, a]].map(([x, z]) => ({ x, z })), f = pouredFloor(sq(40), [sq(10)]), at = (x, z) => f(Math.floor(x / 5) * 5, Math.floor(z / 5) * 5, 5)(x, z);
  assert.equal(at(0, 0), 0); near(at(10, 3), POURED / 2, 1e-9, 'its edge'); assert.equal(at(25, 0), POURED); assert.ok(at(11, 0) > POURED / 2 && at(9, 0) < POURED / 2); near(at(40, 0), POURED / 2, 1e-9, 'the edge of the park'); assert.equal(at(60, 0), 0);
  const plain = pouredFloor(sq(40)); for (const x of [-50, -39, 0, 39, 41]) assert.equal(pouredFloor(sq(40), [])(x, 0, 2)(x + 1, 1), plain(x, 0, 2)(x + 1, 1));
  const on = poured(sq(40), [sq(10)], 1); assert.ok(on(20, 0) && !on(0, 0) && on(9.5, 0) && !on(8.5, 0) && !on(50, 0));
});

test('the concrete of a park has the color it has in its photo: a hue, not a stain', () => {
  const at = (id) => toneOf(PLACES.find((p) => p.id === id).stone); assert.deepEqual(toneOf(), [1, 1, 1]); for (const v of toneOf('#c3bbaf')) near(v, 1, 0.01, 'the plain one');
  for (const P of PLACES) { assert.match(P.stone || '', /^#[0-9a-f]{6}$/, P.id); const t = toneOf(P.stone); assert.deepEqual(level(P.id).tone, t); for (const v of t) assert.ok(v > 0.5 && v < 1.3, `${P.id}: ${t}`); assert.ok(Math.max(...t) / Math.min(...t) < 1.6 && t[1] <= Math.max(t[0], t[2]), `${P.id}: ${t}`); }
  // Denver's and Singapore's are red and yellow, Kimberley's is brick, Auckland's is gray; Livingston's is old and dark
  for (const id of ['denver', 'eastcoast', 'maloof', 'louisville']) { const [r, g, b] = at(id); assert.ok(r / b > 1.25 && r > g, id); } { const [r, , b] = at('vicpark'); near(r / b, 1, 0.15, 'vicpark'); } assert.ok(at('livi')[1] < 0.8 && at('ballard')[1] > 1);
  // and the ground painted under it is that color too
  const px = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), [r, g, b] = px(underOf(at('denver'))), o = px(UNDER_PARK); assert.equal(underOf([1, 1, 1]), UNDER_PARK); assert.ok(r - o[0] > b - o[2] + 15 && r > g && g > b);
});

test('a planter keeps its rim: the earth in it lies a hand in from every side, something grows in each, and it rides as it did', () => {
  for (const P of [pairs('0,0 10,0 10,6 0,6'), pairs('0,6 10,6 10,0 0,0')]) assert.deepEqual(inset(P, 1).map((p) => [p.x, p.z].map((v) => Math.round(v * 1e6) / 1e6 + 0)).sort(), [[1, 1], [1, 5], [9, 1], [9, 5]]);
  let n = 0; for (const P of PLACES) for (const q of P.parts) if (q.soil) {
    n++; const pts = pairs(q.deck), E = inset(pts, q.soil), T = buildTraced({ ...P, parts: [q], start: null }), was = buildTraced({ ...P, parts: [{ ...q, soil: undefined }], start: null }); assert.ok(E.every((p) => pointInPoly(p.x, p.z, pts) && edgeTo(pts, p) > q.soil - 1e-6), P.id); assert.ok(polyArea(E) > 1, `${P.id}: ${polyArea(E)} m2 of earth`);
    assert.ok(groundOf({ ...P, put: (x, z) => ({ x, z }) }, pts).trees.some((t) => pointInPoly(t.x, t.z, E)), `${P.id}: nothing grows in it`); assert.deepEqual(T.rails, was.rails); assert.equal(T.features.length, was.features.length);
  }
  assert.equal(n, 9);
});
