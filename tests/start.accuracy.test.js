// Where you start in a real park (src/startspot.js): room to push off, nothing in your face, over every featured park.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { findStart, goodStart, lookAhead, hasRoom, ROOM } from '../src/startspot.js';
import { World, polyFeature } from '../src/world.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { pointInPoly } from '../src/geo.js';
import { createSkater, step, emptyInput } from '../src/physics.js';

const block = (x, z, w, d, h) => polyFeature([{ x: x - w / 2, z: z - d / 2 }, { x: x + w / 2, z: z - d / 2 }, { x: x + w / 2, z: z + d / 2 }, { x: x - w / 2, z: z + d / 2 }], h);
const flat = (...extra) => new World([{ id: 't', features: [], rails: [], start: { x: 0, z: 0, yaw: 0 }, gates: [] }], { size: 60, extra, round: true });
const park = { bounds: [-20, 20, -15, 15], center: [0, 0] }, start = { x: -18, z: 0, yaw: Math.PI / 2, speed: 2 };

test('what lies ahead is measured to the metre and named', () => {
  assert.deepEqual(lookAhead(flat(block(-7.8, 0, 2, 8, 2)), -18, 0, Math.PI / 2), { clear: 9, meets: 'wall' });
  assert.deepEqual(lookAhead(flat(block(-7.8, 0, 2, 8, 0.45)), -18, 0, Math.PI / 2), { clear: 9, meets: 'up' });
  assert.deepEqual(lookAhead(flat(), -18, 0, Math.PI / 2), { clear: 24, meets: null });
  assert.equal(lookAhead(flat(block(-7.8, 0.75, 2, 0.4, 2)), -18, 0, Math.PI / 2).meets, 'wall', 'a post the edge of the board would catch');
});

test('a good start is left alone; one at a wall, or with a building at your back, moves', () => {
  const open = flat(block(8, 0, 4, 4, 0.5)); assert.equal(findStart(open, start, park), start);
  for (const w of [flat(block(-15, 0, 1, 8, 2)), flat(block(-19, 3.5, 8, 4, 12)), flat(block(-18, 0, 3, 3, 0.45))]) {
    assert.ok(!goodStart(w, start)); const s = findStart(w, start, park);
    assert.notEqual(s, start); assert.ok(goodStart(w, s)); assert.equal(s.speed, 2); assert.ok(Math.abs(s.x) < 20 && Math.abs(s.z) < 15);
    assert.deepEqual(findStart(w, start, park), s, 'the same for everybody in a party');
  }
  // nowhere to go: better the old place than none
  const full = flat(...[...Array(100)].map((_, i) => block(-18 + (i % 10) * 4, -13.5 + Math.floor(i / 10) * 3, 1.2, 1.2, 1.5))); assert.equal(typeof findStart(full, start, park).x, 'number');
});

test('every featured park: you can push off and roll seven metres without a fall, on the park\'s own ground', () => {
  const dir = new URL('../data/places/', import.meta.url), files = readdirSync(dir); assert.ok(files.length > 45);
  for (const f of files) {
    const d = unpackPlace(JSON.parse(readFileSync(new URL(f, dir)))), id = f.slice(0, -5);
    const L = assembleLevel({ id: `way/${d.park ? d.park.id : 0}`, name: id, lat: d.lat, lon: d.lon, ring: d.park ? ringOf(d.park) : [], parkTags: d.park ? d.park.tags : {}, around: d.around, terrain: null, lidar: null, radius: d.radius }), s = L.spot.start;
    assert.ok(hasRoom(L.world, s.x, s.z, s.yaw), `${id}: room round you`); assert.ok(lookAhead(L.world, s.x, s.z, s.yaw).clear >= ROOM, `${id}: ${lookAhead(L.world, s.x, s.z, s.yaw).clear} m ahead`);
    assert.ok(pointInPoly(s.x, s.z, L.poly), `${id}: in the park`);
    const r = createSkater(L.world, s), inp = { ...emptyInput(), push: true }; const rolled = () => Math.hypot(r.pos.x - s.x, r.pos.z - s.z);
    for (let i = 0; i < 240 && rolled() < ROOM; i++) { step(L.world, r, inp, 1 / 60); assert.equal(r.bail, 0, `${id}: no fall`); }
    assert.ok(rolled() >= ROOM, `${id}: rolled ${rolled().toFixed(1)} m`);
  }
});
