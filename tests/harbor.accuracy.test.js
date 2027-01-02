// The first park's plaza (src/harbor.js): inside the ground that is skated there is nothing new to bump into, so every line and record there is what it was; what is drawn to be solid is solid;
// the paint lies on free ground; and the benches look over the plaza.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HARBOR, harborPlaza } from '../src/harbor.js';
import { World, buildSpots } from '../src/world.js';
import { createCity } from '../src/citystreets.js';
import { spotGeometry, SURF } from '../src/spotview.js';
import { KIT, corners } from '../src/dressing.js';

const SIZE = 250, bare = new World(buildSpots(), { size: SIZE }), H = harborPlaza((x, z) => bare.height(x, z)), C = createCity(), spot = buildSpots().find((s) => s.id === 'harbor-plaza'), [x0, x1, z0, z1] = spot.bounds;

test('the ground that is skated is as it was, to the millimetre, and nothing solid stands in it', () => {
  assert.deepEqual(HARBOR.bounds, spot.bounds); let n = 0; for (let x = x0; x <= x1; x += 0.4) for (let z = z0; z <= z1; z += 0.4) { assert.ok(Math.abs(C.world.height(x, z) - bare.height(x, z)) < 1e-3, `${x} ${z}`); n++; } assert.ok(n > 20000);
  for (const f of H.features) for (const p of f.pts) assert.ok(p.x < x0 - 0.5 || p.x > x1 || p.z < z0 - 0.5 || p.z > z1 + 0.5); for (const q of H.items) for (const p of corners(q)) assert.ok(Math.abs(p.z) > z1 + 1 && Math.abs(p.z) < HARBOR.brick[1] + 0.3, q.t);
  const inside = (r) => r.pts.some(([x, , z]) => x > x0 && x < x1 && z > z0 && z < z1); assert.equal(C.world.rails.filter(inside).length, bare.rails.filter(inside).length, 'no rail more, none less');
});
test('the anchor\'s stone is where it is drawn, as high as it is drawn, and its edge takes a board all the way round', () => {
  const A = HARBOR.anchor; assert.ok(Math.abs(C.world.height(A.x + 1.2, A.z) - A.h) < 0.05); assert.ok(C.world.height(A.x + A.r + 0.4, A.z) < 0.05); assert.ok(C.world.height(A.x, A.z) > 2, 'you do not roll through the shank');
  const L = C.world.rails.find((r) => r.loop && r.pts.every(([x, , z]) => Math.abs(Math.hypot(x - A.x, z - A.z) - A.r) < 1e-6)); assert.ok(L && L.pts.length === 16 && L.pts.every((p) => p[1] === A.h)); assert.notDeepEqual(L.pts[0], L.pts.at(-1), 'a loop says its first point once');
  assert.ok(C.town.trees.every((t) => Math.hypot(t.x - A.x, t.z - A.z) > 8), 'nothing grows behind it');
});
test('the paint lies on free ground and the compass is whole: north is red', () => {
  const marks = H.look.filter((q) => q.t === 'mark'); assert.ok(marks.length > 100); for (const q of marks) for (const [x, z] of q.pts) assert.ok(Math.abs(bare.height(x, z)) < 1e-3, `${x} ${z}`);
  const red = marks.filter((q) => q.mat === 'red'); assert.equal(red.length, 1); const tip = red[0].pts.reduce((a, b) => (Math.hypot(a[0] - HARBOR.compass.x, a[1] - HARBOR.compass.z) > Math.hypot(b[0] - HARBOR.compass.x, b[1] - HARBOR.compass.z) ? a : b)); assert.ok(Math.abs(tip[0] - HARBOR.compass.x) < 1e-9 && tip[1] < HARBOR.compass.z - 3);
});
test('the benches look over the plaza, trees stand clear of them, and the flags hang over your head', () => {
  const B = H.items.filter((q) => q.t === 'bench'); assert.equal(B.length, 8); for (const b of B) { assert.ok(Math.cos(b.yaw) * b.z < 0); for (const t of H.trees) assert.ok(Math.hypot(t.x - b.x, t.z - b.z) > KIT.bench.w / 2 + 0.6); }
  for (const q of H.look.filter((v) => v.t === 'flag')) for (const [, y] of q.pts) assert.ok(y > 3.1 && y <= HARBOR.tall); assert.ok(H.look.every((q) => SURF[q.mat] || q.t === 'green'));
});
test('everything drawn is a real shape that faces out, and cheap enough for every phone', () => {
  const g = spotGeometry([H]), n = g.pos.length / 9; assert.ok(n > 800 && n < 6000, String(n)); assert.ok(g.pos.every(Number.isFinite) && g.nor.every(Number.isFinite)); assert.equal(g.col.length, g.pos.length); assert.equal(g.pat.length * 3, g.pos.length);
  const face = (look) => { const q = spotGeometry([{ x: 0, z: 0, rails: [], look: [look] }]); return q; }, up = face({ t: 'mark', pts: [[0, 0], [1, 0], [1, 1], [0, 1]], mat: 'line' }), down = face({ t: 'mark', pts: [[0, 1], [1, 1], [1, 0], [0, 0]], mat: 'line' }); assert.ok(up.nor.every((v, i) => (i % 3 === 1 ? v > 0.99 : Math.abs(v) < 0.01))); assert.ok(down.nor.every((v, i) => i % 3 !== 1 || v > 0.99), 'from above, whichever way round');
  for (const q of H.look.filter((v) => v.t === 'plate' || v.t === 'drum')) { const s = face(q), m = [0, 1, 2].map((k) => { let sum = 0, c = 0; for (let i = k; i < s.pos.length; i += 3) { sum += s.pos[i]; c++; } return sum / c; }); let out = 0, all = 0; for (let i = 0; i < s.pos.length; i += 9) { const c = [0, 1, 2].map((k) => (s.pos[i + k] + s.pos[i + 3 + k] + s.pos[i + 6 + k]) / 3 - m[k]); all++; if (c[0] * s.nor[i] + c[1] * s.nor[i + 1] + c[2] * s.nor[i + 2] > -1e-3) out++; } assert.ok(out / all > 0.95, `${q.t} ${out}/${all}`); }
});
