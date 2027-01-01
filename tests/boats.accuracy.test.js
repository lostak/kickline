// The boats on the water of real places: that they have water under them all the way, keep to the right and clear of the
// banks, the piers and each other, go only where they fit under the bridges, and show the lamps the rules ask for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BOATS, HORNS, WATERWAY as C, hornAt, boatLine, boatsAt, clearWater, fairway } from '../src/boats.js';
import { waterField } from '../src/water.js';
import { WET, thinPiers, wetPiers } from '../src/bridges.js';
import { World } from '../src/world.js';
import { along } from '../src/trains.js';

const field = (rings, half = 1300) => waterField({ polys: rings.map((pts) => ({ rings: [{ pts: pts.map(([x, z]) => ({ x, z })), cut: pts.map(() => false) }], kind: 0.6 })) }, { half, N: half > 1000 ? 1024 : 640, base: () => 0, roam: 400 });
// a river that winds past the park, `w` m wide, its middle at mid(x)
const mid = (x) => 190 + 90 * Math.sin(x / 260), river = (w) => { const up = [], down = []; for (let x = -1300; x <= 1300; x += 20) { up.push([x, mid(x) - w / 2]); down.push([x, mid(x) + w / 2]); } return field([[...up, ...down.reverse()]]); };
const wide = river(110), small = river(38), broad = river(170), sea = field([[[-1300, 160], [1300, 160], [1300, 1300], [-1300, 1300]]]);
const ring = (r, x = 0, z = 0, n = 60) => Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 6.2832), z + r * Math.sin((i / n) * 6.2832)]), lake = field([ring(170, 0, 300)]);
const walk = (line, f) => { for (const [way, l] of line.lanes.entries()) for (let s = 0; s <= l.len; s += 4) f(along(l, s), way, s, l); };

test('the clear water round a spot is as wide as it is', () => {
  const G = clearWater(wide); for (const x of [-800, -300, 0, 420, 900]) { const c = G.clear(x, mid(x)); assert.ok(c > 42 && c < 58, `${c} m in the middle of 110`); } assert.equal(G.clear(0, 0), 0, 'dry land'); assert.equal(G.clear(0, mid(0) - 54), 0, 'at the bank');
  const P = clearWater(wide, { piers: [{ x: 0, z: mid(0), r: 0.7 }] }); assert.equal(P.clear(0, mid(0)), 0); const d = P.clear(0, mid(0) + 24); assert.ok(d > 14 && d < 26, `${d} m from a pier 24 m off`);
});

test('a river is followed from one edge of the map to the other, in its middle', () => {
  for (const [w, W] of [[wide, 110], [small, 38]]) { const F = fairway(w); assert.equal(F.kind, 'river'); assert.equal(F.closed, false); const a = F.pts[0], b = F.pts.at(-1); assert.ok(Math.abs(a.x) > 1150 && Math.abs(b.x) > 1150 && a.x * b.x < 0, 'end to end'); for (const p of F.pts.slice(4, -4)) assert.ok(Math.abs(p.z - mid(p.x)) < W * 0.22 + 6, `${(p.z - mid(p.x)).toFixed(1)} m off the middle at ${p.x | 0}`); assert.ok(F.close < 260); }
});

test('off a coast they come by the park, over a lake they go round', () => {
  const S = fairway(sea); assert.equal(S.kind, 'sea'); assert.ok(S.close > 190 && S.close < 420, `${S.close} m`); const L = fairway(lake); assert.ok(L.closed); assert.equal(L.kind, 'lake'); const a = L.pts[0], b = L.pts.at(-1); assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 1e-6, 'closed'); let turn = 0; for (let i = 2; i < L.pts.length; i++) { const [p, q, r] = [L.pts[i - 2], L.pts[i - 1], L.pts[i]], t = Math.atan2(r.x - q.x, r.z - q.z) - Math.atan2(q.x - p.x, q.z - p.z); turn += Math.atan2(Math.sin(t), Math.cos(t)); } assert.ok(Math.abs(Math.abs(turn) - 2 * Math.PI) < 0.4, 'once round');
});

test('no boats where there is no room for any, or none in sight', () => {
  assert.equal(boatLine(field([ring(30, 0, 120)])), null, 'a pond'); assert.equal(boatLine(field([[[-1300, 900], [1300, 900], [1300, 1000], [-1300, 1000]]])), null, 'a river far off'); assert.equal(boatLine(field([ring(9, 60, 60)])), null);
});

test('every boat has water under all of it, and keeps to the right', () => {
  for (const [w, kind] of [[wide, 'big'], [small, 'small'], [sea, 'sea'], [lake, 'lake']]) {
    const L = boatLine(w, { id: 4711 }); assert.ok(L, kind); const mine = new Set(L.kinds); assert.ok(mine.size >= 2);
    for (let t = 0; t < 1500; t += 7) for (const b of boatsAt(L, 1.8e9 + t)) {
      const T = BOATS[b.kind], d = [Math.sin(b.yaw), Math.cos(b.yaw)]; if (Math.hypot(b.x, b.z) > 1180) continue; for (const [a, s] of [[0.5, 0], [-0.5, 0], [0.3, 0.5], [0.3, -0.5], [-0.4, 0.5], [-0.4, -0.5]]) { const x = b.x + d[0] * T.len * a + d[1] * T.wide * s, z = b.z + d[1] * T.len * a - d[0] * T.wide * s; assert.ok(w.depth(x, z) > 1.5, `${kind}: a ${b.kind} ${w.depth(x, z).toFixed(1)} m off the bank at ${x | 0}, ${z | 0}`); }
      // (to the right of the middle: where the river runs east, z grows to the right of who goes east)
      if (kind === 'big' && Math.abs(b.x) < 1000) assert.ok((b.z - mid(b.x)) * Math.sign(d[0]) > 2, `on the wrong side at ${b.x | 0}`);
    }
  }
});

test('boats never run into one another', () => {
  for (const w of [wide, sea, lake]) { const L = boatLine(w, { id: 99 }); let least = Infinity; for (let t = 0; t < 900; t += 2) { const all = boatsAt(L, 5e8 + t); for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) { const a = all[i], b = all[j], d = Math.hypot(a.x - b.x, a.z - b.z); if (a.way === b.way) assert.ok(d > (BOATS[a.kind].len + BOATS[b.kind].len) / 2 + 20, `${a.kind} on ${b.kind}`); else { const ux = Math.sin(a.yaw), uz = Math.cos(a.yaw), v = Math.abs((b.x - a.x) * uz - (b.z - a.z) * ux), u = Math.abs((b.x - a.x) * ux + (b.z - a.z) * uz); if (u < (BOATS[a.kind].len + BOATS[b.kind].len) / 2) least = Math.min(least, v - (BOATS[a.kind].wide + BOATS[b.kind].wide) / 2); } } } assert.ok(least > 3, `${least} m between two that meet`); }
});

test('it is all by the clock: the same for everybody, and smooth', () => {
  const L = boatLine(wide, { id: 12 }), M = boatLine(wide, { id: 12 }); assert.deepEqual(boatsAt(L, 1.7e9 + 33.25), boatsAt(M, 1.7e9 + 33.25)); assert.notDeepEqual(boatsAt(boatLine(wide, { id: 13 }), 1.7e9).map((b) => b.x), boatsAt(L, 1.7e9).map((b) => b.x));
  let had = null, n = 0; for (let t = 0; t < 400; t += 0.5) { const now = new Map(boatsAt(L, 1.7e9 + t).map((b) => [`${b.way}:${b.n}:${b.kind}`, b])); if (had) for (const [k, b] of now) { const a = had.get(k); if (!a) { assert.ok(b.k < 0.2, 'comes in small, far off'); continue; } const v = Math.hypot(b.x - a.x, b.z - a.z) / 0.5; assert.ok(Math.abs(v - C.speed) < 0.8, `${v} m/s`); let turn = Math.abs(b.yaw - a.yaw); turn = Math.min(turn, 2 * Math.PI - turn); assert.ok(turn < 0.1, `turned ${turn} in half a second`); n++; } had = now; } assert.ok(n > 1000);
});

test('only what fits under the lowest bridge goes there', () => {
  const at = (h) => ({ piers: [], ceiling: (x) => (Math.abs(x) < 8 ? h : Infinity) }), y = boatLine(broad, { id: 1 }).y; assert.ok(boatLine(broad, { id: 1 }).kinds.includes('sail') && boatLine(broad, { id: 1 }).kinds.includes('ferry'));
  for (const h of [1.5, 2.6, 4.4, 6, 9]) { const L = boatLine(broad, { id: 1, bridges: at(y + h) }); if (!L) { assert.ok(h < 1.7); continue; } assert.ok(Math.abs(L.over - h) < 1e-6); for (const k of L.kinds) assert.ok(BOATS[k].tall + 0.5 <= h, `${k} under ${h} m`); }
});

test('a big boat sounds its horn once, as it comes up to the park', () => {
  const L = boatLine(broad, { id: 21 }); let n = 0; for (let t = 1e9; t < 1e9 + 2400; t += 0.25) { const h = hornAt(L, t, t + 0.25); if (!h) continue; n++; assert.deepEqual(h.hz, HORNS[h.kind]); const b = boatsAt(L, t + 0.25).find((q) => q.kind === h.kind && Math.hypot(q.x - h.x, q.z - h.z) < 3); assert.ok(b, `no ${h.kind} there`); assert.ok(Math.hypot(h.x, h.z) < L.close + 170); }
  let big = 0; for (const way of [0, 1]) { const seen = new Set(); for (let t = 1e9; t < 1e9 + 2400; t += 2) for (const b of boatsAt(L, t)) if (b.way === way && HORNS[b.kind] && Math.hypot(b.x, b.z) < L.close + 60) seen.add(`${b.n} ${Math.round((t - ((b.x * Math.sin(b.yaw) + b.z * Math.cos(b.yaw)) / C.speed)) / C.every)}`); big += seen.size; } assert.ok(n > 8 && Math.abs(n - big) <= 6, `${n} blasts, ${big} big boats`); assert.equal(hornAt(L, 5, 5), null); assert.equal(hornAt(L, 5, 500), null, 'not after a pause');
});

// three decks side by side over the river, with columns every 30, 24 and 18 m
const over = () => { const decks = [], piers = [], solids = []; for (const [id, x, span, r] of [['road', 0, 30, 0.7], ['rail', 14, 24, 0.6], ['foot', 24, 18, 0.3]]) { decks.push({ id, hw: 5, caps: [], line: [{ x, z: 60 }, { x, z: 330 }] }); for (let z = 70; z < 330; z += span) { piers.push({ x, z, r, top: 8, yaw: 0, deck: id }); solids.push({ kind: 'pier', h: 8, pts: [[-r, -r], [r, -r], [r, r], [-r, r]].map(([a, b]) => ({ x: x + a, z: z + b })) }); decks.at(-1).caps.push({ x, z, top: 8, yaw: 0, w: 8 }); } } return { decks, piers, solids, ceiling: () => Infinity }; };
test('a bridge stands on fewer piers in the water, in line across its decks, and boats go through between them', () => {
  const B = over(), { piers, caps } = wetPiers(B, wide.depth), left = B.piers.filter((p) => !piers.has(p)), wet = left.filter((p) => wide.depth(p.x, p.z) > WET.deep), dry = (l) => l.filter((p) => wide.depth(p.x, p.z) <= WET.deep).length; assert.equal(dry(left), dry(B.piers), 'on land all of them stay'); assert.ok(piers.size > 3); assert.equal(caps.size, piers.size, 'their beams go with them');
  const zs = wet.map((p) => p.z).sort((a, b) => a - b); let gap = 0; for (let i = 1; i < zs.length; i++) gap = Math.max(gap, zs[i] - zs[i - 1]); assert.ok(wet.length >= 2 && gap >= WET.span - 2 * WET.off, `${gap} m clear`);
  const L = boatLine(wide, { id: 3, bridges: { ...B, piers: left, ceiling: () => Infinity } }); assert.ok(L); walk(L, (p) => { for (const q of left) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 5, `${Math.hypot(p.x - q.x, p.z - q.z).toFixed(1)} m from a pier`); });
});
test('those that go are gone from the world too, once', () => {
  const B = over(), world = new World([], { size: 400, extra: B.solids.map((q) => ({ type: 'poly', pts: q.pts, h: q.h, kind: 'pier', bx0: Math.min(...q.pts.map((p) => p.x)), bx1: Math.max(...q.pts.map((p) => p.x)), bz0: Math.min(...q.pts.map((p) => p.z)), bz1: Math.max(...q.pts.map((p) => p.z)) })) }), was = B.piers.slice(), top = (p) => world.height(p.x, p.z); for (const p of was) assert.ok(top(p) > 7);
  const n = thinPiers({ bridges: B, world }, wide); assert.equal(B.piers.length, was.length - n); const left = new Set(B.piers); for (const p of was) assert.ok(left.has(p) ? top(p) > 7 : top(p) < 1, `${p.deck} at ${p.z}`); assert.equal(B.solids.length, B.piers.length); assert.equal(thinPiers({ bridges: B, world }, wide), 0, 'not twice');
});

test('what each is made of: its size, its lamps on the right sides, its wake', async () => {
  const { WAKE, boatShape } = await import('../src/boatview.js'); for (const [k, T] of Object.entries(BOATS)) {
    const c = boatShape(k), P = [...c.solid.P, ...(c.glass ? c.glass.P : []), ...(c.oars ? c.oars.P : [])], ax = (i) => P.filter((_, j) => j % 3 === i), span = (i) => [ax(i).reduce((a, b) => Math.min(a, b)), ax(i).reduce((a, b) => Math.max(a, b))]; const [x0, x1] = span(0), [y0, y1] = span(1), [z0, z1] = span(2); assert.ok(P.every(Number.isFinite), k);
    assert.ok(Math.abs(z1 - z0 - T.len) < 0.6, `${k}: ${(z1 - z0).toFixed(1)} m long`); assert.ok(x1 - x0 <= T.wide + 0.35 && x1 - x0 > T.wide * 0.8, `${k}: ${(x1 - x0).toFixed(1)} m wide`); assert.ok(y1 <= T.tall + 0.1 && y0 < -0.3, `${k}: ${y0} to ${y1}`); assert.ok(c.solid.tris < 2600, `${k}: ${c.solid.tris} triangles`);
    // (the bow along z, up is y: its left is at +x)
    const red = c.lamps.find((l) => l[3] === 'red'), green = c.lamps.find((l) => l[3] === 'green'), whites = c.lamps.filter((l) => l[3] === 'white'); assert.ok(red[0] > 0 && green[0] < 0, `${k}: red to port`); assert.ok(whites.some((l) => l[2] < -T.len * 0.3) && whites.some((l) => l[1] > red[1]), `${k}: white behind, and over them`); assert.ok(Math.max(...c.lamps.map((l) => l[1])) <= T.tall + 0.01);
  } assert.ok(Math.abs(WAKE.angle * 180 / Math.PI - 19.47) < 0.01, "Kelvin's angle");
});
