// Building sites (src/buildsite.js): found where the map says so, as solid as the finished building, as high as what you can stand on, and
// drawn so that every face is turned the way its normal says.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SITE, isSite, floorsOf, seatOf, drawSite } from '../src/buildsite.js';
import { CRANE } from '../src/crane.js';
import { clear } from '../src/tanks.js';
import { wallRing } from '../src/facade.js';
import { newTrim } from '../src/trim.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';

const place = (id) => { const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))); return assembleLevel({ id: 'way/1', name: id, lat: d.lat, lon: d.lon, ring: d.park ? ringOf(d.park) : [], parkTags: d.park ? d.park.tags : {}, around: d.around, terrain: null, lidar: null, radius: d.radius || undefined }); };
const PLACES = ['malmo', 'westblaak', 'ndsm', '7hills'].map((id) => [id, place(id)]), SITES = PLACES.flatMap(([id, L]) => L.sites.map((b) => ({ id, L, b })));
const L_SHAPE = [{ x: 0, z: 0 }, { x: 40, z: 0 }, { x: 40, z: 16 }, { x: 16, z: 16 }, { x: 16, z: 40 }, { x: 0, z: 40 }];

test('what the map calls being built is a site, and nothing else is', () => {
  assert.ok(isSite({ building: 'construction' }) && isSite({ building: 'yes', construction: 'apartments' })); for (const t of [{ building: 'yes' }, { building: 'apartments' }, { building: 'house', construction: 'no' }]) assert.equal(isSite(t), false);
  assert.ok(SITES.length >= 10, `${SITES.length}`); for (const { L, b } of SITES) assert.ok(!L.buildings.some((q) => q.id === b.id), 'not a finished house as well');
  assert.equal(PLACES.find(([id]) => id === 'malmo')[1].sites.length, 1);
});

test('it is as solid and as high as it looks: the top floor is where you stand, the fence is where you stop', () => {
  let looked = 0; for (const { L, b } of SITES) {
    const s = seatOf(b); if (!s) continue; const d = drawSite(newTrim(), b, { y0: 0 }); assert.ok(Math.abs(d.top - b.h) < 1e-9 && Math.abs(d.slabs.at(-1) - b.h) < 1e-9);
    if (Math.hypot(s.x, s.z) < 380) { looked++; assert.ok(Math.abs(L.world.height(s.x, s.z) - b.h) < 1e-6, `${b.id}: ${L.world.height(s.x, s.z)} and ${b.h}`); }
  }
  assert.ok(looked >= 6, `${looked}`);
  for (const h of [3, 4.4, 7.3, 10.6, 17, 31, 90]) { const f = floorsOf(h); assert.ok(Math.abs(f.floors * f.storey - h) < 1e-9); assert.ok(f.floors <= SITE.most); if (h < 45) assert.ok(f.storey > 2.4 && f.storey < 5.3, `${h}: ${f.storey}`); }
});

test('nobody parks, plants a tree or puts a lamp in one', () => {
  const inside = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a.z > p.z) !== (b.z > p.z) && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) c = !c; } return c; };
  for (const { L, b, id } of SITES) for (const k of ['trees', 'cars', 'lamps']) assert.equal(L[k].filter((q) => inside(q, b.pts)).length, 0, `${id} ${k}`);
});

test('its shape: floors, netting, fence and core, every face turned outward, all of it within its walls, and not too much of it', () => {
  for (const b of [...SITES.map((q) => q.b), { id: 77, h: 24, pts: L_SHAPE }]) {
    const T = newTrim(), hill = (x, z) => 0.03 * x + 0.02 * z, y0 = Math.min(...b.pts.map((p) => hill(p.x, p.z))), S = drawSite(T, b, { y0, ground: hill }), n = T.pos.length / 3; assert.equal(T.nor.length, T.pos.length); assert.equal(T.col.length, T.pos.length); assert.ok(T.pos.every(Number.isFinite)); assert.ok(T.idx.every((i) => i < n));
    assert.ok(S.hides < y0 + SITE.fence && S.hides > y0 + 2, 'what stands behind it is drawn: it is seen between the floors');
    assert.equal(S.slabs.length, floorsOf(b.h).floors); S.slabs.forEach((y, i) => assert.ok(Math.abs(y - S.under[i] - SITE.slab) < 1e-9));
    let wrong = 0; for (let i = 0; i < T.idx.length; i += 3) { if (T.col[T.idx[i] * 3] === 0.23) continue; /* (the steel rods: strips seen from both sides) */ const [a, c, d] = [0, 1, 2].map((k) => T.pos.slice(T.idx[i + k] * 3, T.idx[i + k] * 3 + 3)), m = T.nor.slice(T.idx[i] * 3, T.idx[i] * 3 + 3), u = c.map((v, k) => v - a[k]), v = d.map((w, k) => w - a[k]), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (Math.hypot(...x) > 1e-4 && x[0] * m[0] + x[1] * m[1] + x[2] * m[2] <= 0) wrong++; }
    assert.equal(wrong, 0, `${b.id}: ${wrong} of ${T.idx.length / 3} turned the wrong way`);
    const xs = b.pts.map((p) => p.x), zs = b.pts.map((p) => p.z); for (let i = 0; i < T.pos.length; i += 3) assert.ok(T.pos[i] > Math.min(...xs) - 0.2 && T.pos[i] < Math.max(...xs) + 0.2 && T.pos[i + 2] > Math.min(...zs) - 0.2 && T.pos[i + 2] < Math.max(...zs) + 0.2, 'nothing over the sidewalk');
    assert.ok(T.idx.length / 3 < 16000, `${T.idx.length / 3}`); const again = newTrim(); drawSite(again, b, { y0, ground: hill }); assert.deepEqual(again, T, 'the same on every phone');
  }
});

test('a crane only over one tall and roomy enough, its mast clear of the edge', () => {
  let cranes = 0; for (const { b } of SITES) { const s = seatOf(b); if (!s) continue; assert.ok(clear(wallRing(b.pts), s.x, s.z, SITE.core)); if (s.crane) { cranes++; assert.ok(b.h >= SITE.crane && clear(wallRing(b.pts), s.x, s.z, CRANE.room)); } } assert.ok(cranes >= 4, `${cranes}`);
  assert.equal(seatOf({ id: 1, h: 20, pts: [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 30 }, { x: 0, z: 30 }] }), null, 'too narrow for a core'); assert.equal(seatOf({ id: 2, h: 6, pts: [{ x: 0, z: 0 }, { x: 30, z: 0 }, { x: 30, z: 30 }, { x: 0, z: 30 }] }).crane, false, 'too low for a crane');
});
