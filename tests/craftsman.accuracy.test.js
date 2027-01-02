// Seattle, Portland and Vancouver have houses of their own (Dec 28 2026): craftsman bungalows (src/craftsman.js), with a wide roof on wooden brackets,
// the ends of the rafters showing, and a porch on tapered posts that stand on piers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../src/craftsman.js';
import * as F from '../src/facade.js';
import { newTrim, pitchedRoof } from '../src/trim.js';
import { houseTrim } from '../src/housetrim.js';
import { eaveOf } from '../src/eaves.js';
import { BUILT, climateOf } from '../src/region.js';
import { porchParts, PORCH, KIT } from '../src/dressing.js';
import { frontYards } from '../src/gardens.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { unpackPlace } from '../src/baked.js';
import { parkPlace } from '../src/geodata.js';

const rect = (x, z, w, d) => [{ x: x - w / 2, z: z - d / 2 }, { x: x + w / 2, z: z - d / 2 }, { x: x + w / 2, z: z + d / 2 }, { x: x - w / 2, z: z + d / 2 }], ids = (n) => Array.from({ length: n }, (_, i) => i * 7919 + 3);
const house = (id, climate = 'cascadia', w = 9, d = 12) => { const b = { id, h: 5.4, kind: 'house', pts: rect(0, 0, w, d) }, look = F.buildingLook(b, climate), plan = F.planWalls(b, look, {}); return { b, look, plan }; };
// every face looks where its normal says, and every number is one
const sound = (T, what) => { assert.ok(T.pos.every(Number.isFinite), what); for (let i = 0; i < T.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => T.pos.slice(T.idx[i + k] * 3, T.idx[i + k] * 3 + 3)), n = T.nor.slice(T.idx[i] * 3, T.idx[i] * 3 + 3), u = b.map((v, k) => v - a[k]), v = c.map((q, k) => q - a[k]), g = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; assert.ok(g[0] * n[0] + g[1] * n[1] + g[2] * n[2] >= -1e-9, `${what}: a face looks the wrong way`); } };

test('which towns: Seattle, Portland, Vancouver and the coast, not San Francisco, Denver or Tokyo', () => {
  for (const [lat, lon] of [[47.67, -122.39], [45.52, -122.66], [49.28, -123.04], [44.98, -124]]) assert.equal(climateOf(lat, lon), 'cascadia'); for (const [lat, lon, c] of [[37.77, -122.42, 'bayarea'], [39.76, -105, 'mixed'], [41.88, -87.63, 'brick'], [35.6, 139.7, 'japan']]) assert.equal(climateOf(lat, lon), c);
  const n = ids(800).filter((id) => { const { b, look } = house(id); return C.craftOf(b, look, 'cascadia'); }).length / 800; assert.ok(Math.abs(n - BUILT.cascadia.craft) < 0.05, `${n}`); for (const c of ['mixed', 'bayarea', 'city', 'aus']) assert.ok(ids(200).every((id) => { const { b, look } = house(id, c); return !C.craftOf(b, look, c); }), c);
  const boards = ids(500).filter((id) => house(id).look.mat === F.MAT.boards).length / 500; assert.ok(boards > 0.85, `${boards} of wood`);
});

test('brackets: under the roof, on the wall, within the overhang; more of them in a wide gable', () => {
  const g = { a: { x: -3, z: 2 }, c: { x: 3, z: 2 }, y0: 3, apex: { x: 0, y: 5, z: 2 } }, list = C.bracketsAt(g, 0.6); assert.equal(list.length, 3); assert.equal(C.bracketsAt({ ...g, a: { x: -4, z: 2 }, c: { x: 4, z: 2 } }, 0.6).length, 5); assert.equal(C.bracketsAt(g, 0.2).length, 0, 'none where the roof hardly reaches out');
  for (const q of list) {
    assert.ok(Math.abs(q.nz - 1) < 1e-9, 'outward'); const roof = 3 + 2 * (1 - Math.abs(q.x) / 3); assert.ok(q.y < roof && q.y > roof - 0.15); const T = newTrim(); C.bracket(T, q, 0.6, [0.5, 0.5, 0.5]); sound(T, 'bracket');
    for (let i = 0; i < T.pos.length; i += 3) { assert.ok(T.pos[i + 2] >= 2 - 1e-9 && T.pos[i + 2] <= 2.6, `${T.pos[i + 2]}`); assert.ok(T.pos[i + 1] <= roof && T.pos[i + 1] > roof - 1.1); }
  }
});

test('a whole house: it has them on the side of the street only, and the rafters end under the roof', () => {
  let some = 0; for (const id of ids(60)) for (const [w, d] of [[9, 12], [12, 8]]) {
    const { b, look, plan } = house(id, 'cascadia', w, d); if (!C.craftOf(b, look, 'cascadia')) continue; const over = eaveOf('cascadia', 9), slope = pitchedRoof(plan.ring, 5.4, over, null, false); if (!slope) continue; assert.ok(over > 0.55, 'a wide roof');
    const all = newTrim(), did = houseTrim(all, slope, plan, look, b, { climate: 'cascadia' }), S2 = pitchedRoof(plan.ring, 5.4, over, null, false), front = houseTrim(newTrim(), S2, plan, look, b, { climate: 'cascadia', street: (m, n) => n.nz > 0.9 }); some++;
    assert.ok(did.brackets >= 6 && did.rafters >= 16 && did.rakes >= 4, JSON.stringify(did)); assert.ok((front.brackets || 0) + (front.rafters || 0) > 0 && (front.brackets || 0) <= did.brackets / 2 && (front.rafters || 0) <= did.rafters / 2);
    const near = houseTrim(newTrim(), pitchedRoof(plan.ring, 5.4, over, null, false), plan, look, b, { climate: 'cascadia', round: true, street: (m, n) => n.nz > 0.9 }); assert.deepEqual([near.brackets, near.rafters], [did.brackets, did.rafters], 'round the park on every side');
    const plain = houseTrim(newTrim(), pitchedRoof(plan.ring, 5.4, over, null, false), plan, look, b, { climate: 'mixed' }); assert.ok(!plain.brackets && !plain.rafters);
  } assert.ok(some > 30, `${some}`);
  const T = newTrim(), n = C.rafters(T, { A: { x: 0, y: 3, z: 0 }, ux: 1, uz: 0, nx: 0, nz: 1, t0: 0, t1: 9, over: 0.6, k: 0.7 }, [0.5, 0.5, 0.5]); assert.equal(n, 12); sound(T, 'rafters'); for (let i = 0; i < T.pos.length; i += 3) { const z = T.pos[i + 2]; assert.ok(z > -0.6 && z < 0, 'between the wall and the edge of the roof'); assert.ok(T.pos[i + 1] < 3 - z * 0.7, 'under the roof'); }
});

test('the porch: piers as thick as what you bump into, a post that gets thinner, up to the beam', () => {
  const q = { x: 0, z: 0, yaw: 0, w: 6, door: 0, craft: C.stoneOf(3) }, posts = porchParts(q).filter((p) => p.what === 'post'); assert.ok(posts.length >= 2); for (const p of posts) assert.ok(Math.abs(p.box[1] - p.box[0] - C.PIER.w) < 1e-9); for (const p of porchParts({ ...q, craft: undefined }).filter((p) => p.what === 'post')) assert.ok(Math.abs(p.box[1] - p.box[0] - PORCH.post) < 1e-9);
  const D = PORCH.steps / 2; for (const p of posts) assert.ok(p.box[1] <= -D + 1e-9 || p.box[0] >= D - 1e-9, 'the way up the steps stays free'); assert.ok(posts.every((p) => p.box[0] >= -3 && p.box[1] <= 3 && p.box[3] <= KIT.porch.d / 2));
  const seen = []; C.pier({ box: (x, y, z, w, h, d) => seen.push([y, y + h, w]), face: (P) => seen.push([Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[1])), 0]) }, posts[0].box, 0.5, 2.6, q.craft, [0.7, 0.7, 0.7]); assert.equal(Math.min(...seen.map((s) => s[0])), 0.5); assert.ok(Math.abs(Math.max(...seen.map((s) => s[1])) - 2.6) < 1e-9); assert.ok(C.PIER.top < C.PIER.foot && C.PIER.foot < C.PIER.w);
});

test('in the parks: porches on piers in Portland, Seattle and Vancouver', () => {
  let porches = 0, craft = 0; for (const id of ['burnside', 'ballard', 'hastings', 'seylynn']) { const D = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))), P = parkPlace(D.park, D.lat, D.lon), L = assembleLevel({ id: 'x', name: id, lat: P.center.lat, lon: P.center.lon, ring: P.ring, parkTags: {}, around: D.around, terrain: null, lidar: null, radius: 400 }); assert.equal(climateOf(D.lat, D.lon), 'cascadia'); for (const q of frontYards({ buildings: L.buildings, roads: L.roads, climate: 'cascadia' })) if (q.t === 'porch') { porches++; if (q.craft) craft++; } }
  assert.ok(porches > 30, `${porches}`); assert.ok(craft / porches > 0.35 && craft / porches < 0.75, `${craft} of ${porches}`);
});
