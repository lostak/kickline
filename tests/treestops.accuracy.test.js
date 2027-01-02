// Trees read from the photo keep off garden paths, gates, doorsteps and whatever stands on the street (dressing.js treeStops)
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import '../src/tracings.js';
import { treeStops, KIT, IN_FRONT } from '../src/dressing.js'; import { unpackPlace } from '../src/baked.js'; import { ringOf } from '../src/geodata.js'; import { assembleLevel, climateOf } from '../src/place.js';
import { planWalls, buildingLook, neighbours, streetSide, FLAG } from '../src/facade.js';
test('before a gate, in a bench, on a path: turned any way, and free right beside it', () => {
  for (const yaw of [0, 0.7, 2, -1.3, Math.PI]) {
    const s = Math.sin(yaw), c = Math.cos(yaw), at = (q, side, out) => [q.x + s * out + c * side, q.z + c * out - s * side], gate = { t: 'portao', x: 40, z: -25, yaw, w: 3 }, bench = { t: 'bench', x: -30, z: 12, yaw }, no = treeStops({ dressing: [gate, bench] }), d = (KIT.portao.d || 0.5) / 2, K = KIT.bench;
    assert.ok(no(...at(gate, 0, 0)) && no(...at(gate, 1.4, d + IN_FRONT - 0.1)) && no(...at(gate, -1.4, 1))); assert.ok(!no(...at(gate, 0, d + IN_FRONT + 0.1)) && !no(...at(gate, 1.8, 1)) && !no(...at(gate, 0, -d - 0.3)), 'a tree in the yard behind it stays');
    assert.ok(no(...at(bench, 0, 0))); assert.ok(!no(...at(bench, 0, K.d / 2 + 0.3)) && !no(...at(bench, K.w / 2 + 0.3, 0)));
  }
  assert.ok(!treeStops({})(0, 0));
});
test('in real towns: nowhere on a doorstep, and nearly everywhere else', () => {
  for (const id of ['madureira', 'deanlane', 'coleman']) {
    const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))), L = assembleLevel({ id: 'x', name: 'x', lat: d.lat, lon: d.lon, ring: ringOf(d.park), parkTags: d.park.tags, around: d.around, terrain: null, lidar: null, radius: 300 }), climate = climateOf(d.lat, d.lon);
    const no = treeStops({ dressing: L.dress([], []), buildings: L.buildings, roads: L.roads, climate }), near = L.buildings.filter((b) => !b.far), blank = neighbours(near), street = streetSide(L.roads); let doors = 0;
    for (const b of near) if (Math.hypot(b.pts[0].x, b.pts[0].z) < 200) for (const q of planWalls(b, buildingLook(b, climate), { blank: blank(b), street }).quads) if (q.flags & FLAG.door && q.flags & FLAG.ground) {
      const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z), at = (q.door + 0.5 - q.u0) * q.bay, x = q.a.x + (q.c.x - q.a.x) / l * at, z = q.a.z + (q.c.z - q.a.z) / l * at; doors++; for (const o of [0.1, 0.8, 1.6]) assert.ok(no(x + q.nx * o, z + q.nz * o), `${id}: a tree ${o} m before a door`);
    }
    assert.ok(doors > 60, `${id}: ${doors} doors`); let n = 0, all = 0; for (let x = -200; x <= 200; x += 5) for (let z = -200; z <= 200; z += 5) { all++; n += no(x, z); } assert.ok(n / all < 0.06, `${id}: ${n} of ${all} spots taken`);
  }
});
