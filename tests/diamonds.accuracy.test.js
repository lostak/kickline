// Ball diamonds (src/diamonds.js): home plate found on the photo in whichever corner it is, the sizes of the games, nothing where no dirt shows
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { diamondIn, diamondsOf, dirtOf, infieldOf, chalkOf, standsOf, onDiamond, KINDS, BALL } from '../src/diamonds.js';
import { pointInPoly } from '../src/geo.js';
import { KIT } from '../src/dressing.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { unpackPlace } from '../src/baked.js';
import { parkPlace } from '../src/geodata.js';

const noise = (x, z) => { const s = Math.sin(Math.round(x * 1.3) * 12.9898 + Math.round(z * 1.3) * 78.233) * 43758.5453; return (s - Math.floor(s) - 0.5) * 2; };
// a photo of a field: grass, and the dirt of a diamond with home at x, z, first and third base along a and b
const GRASS = [92, 98, 60], DIRT = [176, 142, 104];
const photo = (d, { dirt = DIRT, grass = GRASS, rough = 14 } = {}) => { const P = d ? dirtOf(d, 72) : []; return (x, z) => { const c = P.some((r) => pointInPoly(x, z, r)) ? dirt : grass, n = noise(x, z) * rough; return c.map((v) => v + n); }; };
const made = (kind, x, z, turn, R, back = 1.5) => ({ kind, x, z, ax: Math.cos(turn), az: Math.sin(turn), bx: -Math.sin(turn), bz: Math.cos(turn), R, back });
const box = (x0, z0, x1, z1) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('home plate is found in any corner of a square field, to within a couple of meters, and the way it looks', () => {
  const Q = Math.PI / 2, ring = box(-32, -30, 32, 30); for (const [x, z, turn] of [[-26, -24, 0], [26, -24, Q], [26, 24, 2 * Q], [-26, 24, 3 * Q]]) {
    const real = made('softball', x, z, turn, 18.3), d = diamondIn({ id: 1, ring }, photo(real)); assert.ok(d, `home at ${x}, ${z}`);
    assert.equal(d.kind, 'softball'); assert.ok(apart(d, real) < 2.2, `${apart(d, real).toFixed(1)} m off`); const A = onDiamond(d, KINDS.softball.base, KINDS.softball.base), B = onDiamond(real, KINDS.softball.base, KINDS.softball.base); assert.ok(apart(A, B) < 2.5, 'second base too'); assert.ok(d.ax * d.bz - d.az * d.bx > 0.99);
  }
  // pale dirt on dark grass, red dirt as dark as the grass is
  for (const c of [{ dirt: [165, 155, 145], grass: [80, 75, 50] }, { dirt: [150, 88, 62], grass: [118, 128, 84], rough: 8 }]) { const real = made('softball', -26, -24, 0, 20.5, 4), d = diamondIn({ id: 1, ring }, photo(real, c)); assert.ok(d && apart(d, real) < 3); }
});
test('a big field is a baseball field, with a lawn in its infield or without', () => {
  const ring = box(-60, -60, 50, 50); for (const kind of ['baseball', 'hardball']) { const real = made(kind, -48, -48, 0, kind === 'baseball' ? 28.96 : 27.5), d = diamondIn({ id: 1, ring }, photo(real)); assert.ok(d, kind); assert.equal(d.kind, kind); assert.ok(apart(d, real) < 2.5, `${kind}: ${apart(d, real).toFixed(1)} m`); }
  const small = made('little', -28, -28, 0, 15.24), d = diamondIn({ id: 1, ring: box(-33, -33, 33, 33) }, photo(small)); assert.equal(d && d.kind, 'little');
});
test('a round patch of dirt: home is where the edge of the field is, or where its corner was cut off for the backstop', () => {
  const real = made('softball', -20, -20, 0, 18.3, 8), ring = box(-27, -27, 60, 60); const d = diamondIn({ id: 1, ring }, photo(real)); assert.ok(d && apart(d, real) < 3, 'the corner behind it');
  const c = made('softball', 0, 0, 0, 13.2, 20), P = photo({ ...c, R: 18.3 }), at = (cut) => diamondIn({ id: 1, ring: cut }, P), sq = [-13, 31.5];      // (the field just round the dirt: all four corners alike but for the cut)
  const [l, r] = sq, a = at([{ x: l + 5, z: l }, { x: r, z: l }, { x: r, z: r }, { x: l, z: r }, { x: l, z: l + 5 }]), b = at([{ x: l, z: l }, { x: r, z: l }, { x: r, z: r - 5 }, { x: r - 5, z: r }, { x: l, z: r }]); assert.ok(a && b); assert.ok(a.x < 6 && a.z < 6, `${a.x}, ${a.z}`); assert.ok(b.x > 12 && b.z > 12, `${b.x}, ${b.z}`);
});
test('no dirt on the photo, no diamond: a lawn, a lawn with worn patches, a parking lot, a field too small, a photo that is missing', () => {
  const ring = box(-32, -30, 32, 30); assert.equal(diamondIn({ ring }, photo(null)), null); assert.equal(diamondIn({ ring }, () => null), null); assert.equal(diamondIn({ ring }, () => [150, 150, 150]), null);
  assert.equal(diamondIn({ ring }, (x, z) => (Math.sin(x / 5) * Math.cos(z / 6) > 0.4 ? DIRT : GRASS)), null, 'patches'); assert.equal(diamondIn({ ring }, (x) => (x > 0 ? DIRT : GRASS)), null, 'half of it dug up'); assert.equal(diamondIn({ ring: box(0, 0, 30, 30) }, photo(made('softball', 4, 4, 0, 18.3))), null);
});
test("the measures are the game's own", () => {
  for (const [kind, base, pitch] of [['softball', 60, 43], ['little', 60, 46], ['hardball', 90, 60.5], ['baseball', 90, 60.5]]) { assert.ok(Math.abs(KINDS[kind].base - base * 0.3048) < 0.01); assert.ok(Math.abs(KINDS[kind].pitch - pitch * 0.3048) < 0.01); }
  for (const kind of Object.keys(KINDS)) {
    const d = { ...made(kind, 10, 20, 0.4, KINDS[kind].reach[1]), ring: box(-90, -90, 130, 130) }, K = KINDS[kind], C = chalkOf(d), mid = (q) => ({ x: q.reduce((s, p) => s + p.x / 4, 0), z: q.reduce((s, p) => s + p.z / 4, 0) }), near = (p, r) => C.some((q) => apart(mid(q), p) < r);
    for (const [x, y] of [[K.base, 0], [0, K.base], [K.base, K.base]]) assert.ok(near(onDiamond(d, x, y), 0.3), `${kind}: a bag at ${x.toFixed(0)}, ${y.toFixed(0)}`); assert.ok(near(onDiamond(d, K.pitch * Math.SQRT1_2, K.pitch * Math.SQRT1_2), 0.2), 'the rubber');
    const far = Math.max(...C.flat().map((p) => apart(p, d))); assert.ok(far > K.base + 20, 'foul lines far into the field'); for (const q of C) for (const p of q) assert.ok(pointInPoly(p.x, p.z, d.ring));
    const inf = infieldOf(d), dirt = dirtOf(d); for (const [x, y] of [[0, 0], [K.base, 0], [0, K.base], [K.base, K.base]]) { const p = onDiamond(d, x * 0.999, y * 0.999); assert.ok(dirt.some((r) => pointInPoly(p.x, p.z, r)), `${kind}: dirt at ${x.toFixed(0)}, ${y.toFixed(0)}`); assert.ok(pointInPoly(p.x, p.z, inf)); }
    const lawn = onDiamond(d, K.base * 0.5, K.base * 0.2); assert.equal(dirt.some((r) => pointInPoly(lawn.x, lawn.z, r)), !K.grass, `${kind}: ${K.grass ? 'a lawn' : 'dirt'} inside the bases`);
  }
});
test('the backstop stands behind home, never in fair ground, and not in a street', () => {
  const d = { ...made('softball', 0, 0, 0, 18.3), ring: box(-10, -10, 60, 60) }, S = standsOf(d); const W = S.filter((q) => q.t === 'chainlink'); assert.ok(W.length >= 8 && S.filter((q) => q.t === 'bench').length === 4); for (const q of S) { assert.ok(KIT[q.t]); assert.ok(q.x < -0.5 || q.z < -0.5, 'foul'); assert.ok(Math.hypot(q.x, q.z) > 5 && Math.hypot(q.x, q.z) < 15); }
  assert.ok(W.every((q) => q.tall === BALL.high)); const dir = (q) => [Math.cos(q.yaw), -Math.sin(q.yaw)]; for (const q of W) { const [x, z] = dir(q); for (const e of [-1, 1]) { const p = { x: q.x + (x * e * q.w) / 2, z: q.z + (z * e * q.w) / 2 }; assert.ok(W.some((o) => o !== q && [-1, 1].some((f) => Math.hypot(o.x + (dir(o)[0] * f * o.w) / 2 - p.x, o.z + (dir(o)[1] * f * o.w) / 2 - p.z) < 0.05)) || Math.max(q.x, q.z) > 5, 'one fence, no gaps but at its ends'); } }
  assert.equal(standsOf(d, () => true).length, 0); assert.ok(standsOf(d, (x) => x < -5).every((q) => q.x > -5.2));
});
test('two fields back to back: each has its backstop, no bench stands on the other side of the other one, and a path between them stays free', () => {
  const A = made('softball', -30, 9, 0, 18.3), B = made('softball', -30 + 0, -9, 0, 18.3); [B.bx, B.bz] = [0, -1]; const fa = { id: 1, ring: box(-38, 1, 26, 62) }, fb = { id: 2, ring: box(-38, -62, 26, -1) }, look = (r) => photo(r === fa.ring ? A : B), walk = (x, z) => Math.abs(z) < 1;
  const L = diamondsOf([fa, fb], look, { walk }); assert.equal(L.length, 2); for (const d of L) { const s = d.id === 1 ? 1 : -1, W = d.stands; assert.ok(W.some((q) => q.t === 'chainlink')); for (const q of W) { assert.ok(!walk(q.x, q.z)); if (q.t === 'bench') assert.ok(q.z * s > 0.5, 'on its own side'); } }
  assert.equal(diamondsOf([fa, fb], look, { stop: (x, z) => Math.hypot(x + 20, z - 20) < 3 }).length, 1, 'a house on the infield: none');
});
test('in a real park: found by its photo, solid, no tree on the infield, and without a photo nothing is made up', () => {
  const D = unpackPlace(JSON.parse(readFileSync(new URL('../data/places/vanshb.json', import.meta.url)))), P = parkPlace(D.park, D.lat, D.lon), level = () => assembleLevel({ id: 'x', name: 'v', lat: P.center.lat, lon: P.center.lon, ring: P.ring, parkTags: {}, around: D.around, terrain: null, lidar: null, radius: 400 });
  const L = level(), F = L.pitches.fields; assert.ok(F.length >= 2); const f = F.find((q) => q.ring.length > 8), items = L.dress([], []), real = { kind: 'softball', x: 14.5, z: 163.5, ax: -1, az: 0, bx: 0, bz: -1, R: 18.3, back: 4 };      // (where it is on the real photo)
  const n = items.length, list = L.sandlots((ring) => (ring === f.ring ? photo(real) : photo(null)), items); assert.equal(list.length, 1); assert.ok(apart(list[0], real) < 3, `${apart(list[0], real).toFixed(1)} m`); assert.ok(items.length > n + 4); const inf = infieldOf(list[0]); assert.ok(L.trees.every((t) => !pointInPoly(t.x, t.z, inf))); assert.ok(L.onLane(inf[0].x * 0.5 + inf[20].x * 0.5, inf[0].z * 0.5 + inf[20].z * 0.5), 'no tree is read from the photo there either');
  const w = L.pitches.wire[0]; assert.ok(L.world.height(w.x, w.z, true) >= L.world.height(w.x + 3, w.z + 3) && L.world.features.some((q) => q.thing === 'chainlink'), 'you cannot roll through it');
  const M = level(), m = M.dress([], []), k = m.length; assert.equal(M.sandlots(() => null, m).length, 0); assert.equal(m.length, k); assert.deepEqual(diamondsOf([], () => null), []);
});
