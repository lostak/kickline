// The real skyline: each landmark at its place, as high as it is, closed and facing out, in the right direction from a park, and never where the town's own houses stand
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { LAND, LANDMARKS, LOW, TALL, blockShape, inSight, raise, skylineOf, tallInSight } from '../src/landmarks.js';
import { VIEW, landmarksMesh } from '../src/landmarkview.js';
import { DEPTH_GLSL, HILLS, TOWN_EDGE, sunk } from '../src/hills.js';
import { makeFrame } from '../src/geo.js';
import { FEATURED, featured } from '../src/featured.js';

const from = (id, near = 1300, rot = 0) => { const f = featured(id); return inSight(makeFrame(f.lat, f.lon, rot).toLocal, near); };
const bearing = (q) => ((Math.atan2(q.x, -q.z) * 180) / Math.PI + 360) % 360;      // (x east, z south)

test('every landmark is as high as it is, of finite numbers, and no wider than a real one', () => {
  assert.ok(LANDMARKS.length >= 100); assert.equal(new Set(LANDMARKS.map((q) => q.name + q.lat)).size, LANDMARKS.length);
  for (const q of LANDMARKS) {
    const o = raise({ ...q, x: 0, z: 0, y: 0, d: 3000 }), n = o.pos.length / 3; let hi = 0, lo = 0, wide = 0;
    for (let i = 0; i < n; i++) { hi = Math.max(hi, o.pos[i * 3 + 1]); lo = Math.min(lo, o.pos[i * 3 + 1]); wide = Math.max(wide, Math.hypot(o.pos[i * 3], o.pos[i * 3 + 2])); assert.ok(Math.abs(Math.hypot(...o.nor.slice(i * 3, i * 3 + 3)) - 1) < 1e-6, q.name); }
    assert.ok(Math.abs(hi - q.h) < 1.5, `${q.name}: ${hi} m for ${q.h}`); assert.ok(lo >= -6.01 && lo <= 0, `${q.name}: foot at ${lo}`); assert.ok(wide > 1.5 && wide < Math.max(175, q.h * 0.5), `${q.name}: ${wide} m`); assert.ok(o.idx.length / 3 < 1100 && o.idx.length / 3 >= 10, `${q.name}: ${o.idx.length / 3} triangles`);
    assert.ok(o.idx.every((v) => v >= 0 && v < n) && o.col.length === n * 3 && o.lit.length === n * 3);
  }
});

test('walls face out: on a plain tower every one of them, and the roof looks up', () => {
  for (const name of ['Republic Plaza', 'The Gherkin', 'One World Trade Center', 'Burj Al Arab', 'Turning Torso']) {
    const o = raise({ ...LANDMARKS.find((q) => q.name === name), x: 0, z: 0, y: 0, d: 2000 }); let out = 0, all = 0;
    for (let i = 0; i < o.idx.length; i += 3) { const v = [0, 1, 2].map((k) => o.pos.slice(o.idx[i + k] * 3, o.idx[i + k] * 3 + 3)), m = o.nor.slice(o.idx[i] * 3, o.idx[i] * 3 + 3), e = v[1].map((q, k) => q - v[0][k]), f = v[2].map((q, k) => q - v[0][k]), c = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; assert.ok(c[0] * m[0] + c[1] * m[1] + c[2] * m[2] > -1e-6, `${name}: a face the wrong way round`); if (Math.abs(m[1]) < 0.7) { all++; const x = (v[0][0] + v[1][0] + v[2][0]) / 3, z = (v[0][2] + v[1][2] + v[2][2]) / 3; if (x * m[0] + z * m[2] > 0) out++; } }
    assert.ok(out / all > (name === 'Burj Al Arab' ? 0.75 : 0.95), `${name}: ${out} of ${all} face out`);
  }
});

test('known views: which towers, how far and which way', () => {
  const see = (id, name, r) => { const q = from(id, r).find((v) => v.name === name); assert.ok(q, `${name} from ${id}`); return q; }, near = (a, b, by) => assert.ok(Math.abs(a - b) < by, `${a} for ${b}`);
  let q = see('xdubai', 'Burj Khalifa'); near(q.d, 7506, 120); near(bearing(q), 61, 2); q = see('xdubai', 'Burj Al Arab'); near(q.d, 3494, 60); near(bearing(q), 223, 3);
  q = see('plainpalais', 'Jet d’Eau'); near(q.d, 1470, 60); near(bearing(q), 54, 3); q = see('lauridsen', 'Iowa State Capitol', 1000); near(q.d, 1317, 60); near(bearing(q), 102, 3); q = see('faelled', 'Københavns Rådhus'); near(bearing(q), 171, 3);
  q = see('southbank', 'The Shard'); near(q.d, 2100, 60); near(bearing(q), 96, 3); q = see('southbank', 'St Paul\'s Cathedral'); near(bearing(q), 58, 4);
  q = see('bercy', 'Eiffel Tower'); near(q.d, 6750, 120); near(bearing(q), 292, 3); q = see('miyashita', 'Tokyo Skytree'); near(q.d, 11200, 200); near(bearing(q), 61, 3); q = see('pier62', 'Empire State Building'); near(bearing(q), 91, 3);
  assert.deepEqual(from('lincoln'), []); assert.deepEqual(from('livi'), []);
  // a park that lies turned in its own frame sees them the same way round the compass
  for (const rot of [0.7, -1.2]) { const F = makeFrame(25.159, 55.195, rot), p = inSight(F.toLocal, 1300).find((v) => v.name === 'Burj Khalifa'), g = F.toGeo(p.x, p.z); near(g.lat, 25.19719, 1e-4); near(g.lon, 55.27411, 1e-4); }
});

test('never among the houses the map gives, never past the edge of sight, and the highest first', () => {
  for (const near of [800, 1300]) for (const f of FEATURED) { const L = from(f.id, near); assert.ok(L.length <= LAND.most); L.forEach((q, i) => { assert.ok(q.d > near && q.d < LAND.reach); assert.ok(!i || q.up <= L[i - 1].up); assert.ok(q.h - sunk(q.d) > 0, 'over the horizon'); }); }
  // behind a hill's foot it stands on the hill; low ground takes it down
  const F = makeFrame(-22.87, -43.339), up = inSight(F.toLocal, 1300, (x, z) => (Math.hypot(x, z) > 9000 ? 700 : 0)).find((q) => q.name === 'Christ the Redeemer'); assert.ok(up && up.y === 700);
});

test('the other tall buildings round every hand-picked park: real numbers, off the landmarks, each park its own file', () => {
  const files = readdirSync(new URL('../data/skylines/', import.meta.url)); let all = 0, bytes = 0; assert.deepEqual(files.sort(), FEATURED.filter((f) => !LOW.has(f.id)).map((f) => f.id + '.json').sort());
  for (const f of FEATURED) { if (LOW.has(f.id)) continue;
    const text = readFileSync(new URL(`../data/skylines/${f.id}.json`, import.meta.url), 'utf8'), B = JSON.parse(text), F = makeFrame(f.lat, f.lon), marks = LANDMARKS.map((q) => F.toLocal(q.lat, q.lon)); all += B.length; bytes = Math.max(bytes, text.length); assert.ok(B.length <= TALL.most + TALL.close);
    assert.ok(B.length > 0, f.id); for (const b of B) { const d = Math.hypot(b[0], b[1]); assert.ok(b.length === 6 && b.every(Number.isInteger), f.id); assert.ok(d > TALL.near - 2 && d < TALL.reach + 2 && b[5] >= TALL.least && b[5] < 650 && b[2] >= 4 && b[3] >= 4 && b[2] <= 110 && b[3] <= 110, `${f.id} ${b}`); assert.ok(!marks.some((m) => Math.hypot(m.x - b[0], m.z - b[1]) < 73), `${f.id}: ${b} is a landmark`); }
  }
  assert.ok(all > 3500 && bytes < 9000, `${all} blocks, ${bytes} bytes at most`);
  // Manhattan from Pier 62: most of it lies to the east, and nothing stands in the river's middle to the west within a kilometer and a half
  const f = featured('pier62'), B = JSON.parse(readFileSync(new URL('../data/skylines/pier62.json', import.meta.url), 'utf8')); assert.ok(B.filter((b) => b[0] > 0).length > B.length * 0.75, 'to the east'); assert.ok(!B.some((b) => b[0] < 0 && Math.hypot(b[0], b[1]) < 1400 && Math.abs(b[1]) < 400));
  const F = makeFrame(f.lat, f.lon, 0.5), T = tallInSight(B, f, F.toLocal, F.rot, 1300); assert.ok(T.length > 100 && T.every((q) => q.d > 1300)); const b = B.find((v) => Math.hypot(v[0], v[1]) > 1500), q = T.find((v) => v.h === b[5] && Math.abs(v.d - Math.hypot(b[0], b[1])) < 1), G = makeFrame(f.lat, f.lon), one = F.toGeo(q.x, q.z), two = G.toGeo(b[0], b[1]); assert.ok(Math.abs(one.lat - two.lat) < 1e-6 && Math.abs(one.lon - two.lon) < 1e-6, 'turned with the park');
});

test('a block is as high and as wide as the map says, whatever its top', () => {
  for (let i = 0; i < 40; i++) { const b = [1500 + i * 37, -900 - i * 91, 20, 12, 0, 50 + i * 7], o = raise({ name: '', h: b[5], x: 0, z: 0, y: 0, d: 1700, shape: blockShape(b) }), X = o.pos.filter((_, k) => k % 3 === 0), Y = o.pos.filter((_, k) => k % 3 === 1), Z = o.pos.filter((_, k) => k % 3 === 2); assert.ok(Math.abs(Math.max(...Y) - b[5]) < 0.01); assert.ok(Math.abs(Math.max(...X) - 20) < 0.01 && Math.abs(Math.max(...Z) - 12) < 0.01); assert.ok(o.idx.length / 3 <= 36); }
});

test('drawn in one mesh with a lamp on every tall tip, behind the town and with no less air in front of it than the last houses', () => {
  assert.equal(skylineOf([]), null); const Q = from('southbank'), S = skylineOf(Q), glow = { value: 0 }, m = landmarksMesh(S, glow), P = m.geometry.attributes.position.array; assert.equal(S.lamps.length, Q.filter((q) => q.h > 100).length); assert.equal(m.geometry.attributes.aLit.itemSize, 3);
  let hi = 0; for (let i = 0; i < S.pos.length; i += 3) hi = Math.max(hi, P[i + 1]); assert.ok(hi > 300 && hi < 310.5); const shard = Q.find((q) => q.name === 'The Shard'), at = S.lamps.find((l) => Math.abs(l[1] - 310) < 0.5); assert.ok(at && at[0] === shard.x && at[2] === shard.z);
  const sh = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>\n#include <project_vertex>', fragmentShader: '#include <common>\n#include <opaque_fragment>\n#include <fog_fragment>' }; m.material.onBeforeCompile(sh); assert.equal(sh.uniforms.uGlow, glow); assert.equal(sh.uniforms.kTown, TOWN_EDGE); assert.ok(sh.vertexShader.includes(DEPTH_GLSL)); assert.match(sh.fragmentShader, /own \* /); assert.ok(!/fog_fragment/.test(sh.fragmentShader));
  assert.ok(VIEW.last < 0.5 && VIEW.known < 0.75 && VIEW.last * Math.exp(-9000 / (HILLS.CLEAR[1] * VIEW.air)) > 0.2, 'nine kilometers off still there');
});
