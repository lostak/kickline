// A closed OSM way repeats its first node. The park centre must not count it twice.
import test from 'node:test';
import assert from 'node:assert/strict';
import { centroid, openRing } from '../src/geo.js';
import { ringCenter } from '../src/geodata.js';

test('centroid of a closed 40 x 20 m ring is the true centre, not pulled to the first corner', () => {
  const open = [{ x: 0, z: 0 }, { x: 40, z: 0 }, { x: 40, z: 20 }, { x: 0, z: 20 }];
  const closed = [...open, { x: 0, z: 0 }];
  assert.deepEqual(centroid(open), { x: 20, z: 10 });
  assert.deepEqual(centroid(closed), { x: 20, z: 10 });
  // the old way (all five points) was 4 m off in x and 2 m in z
  const naive = closed.reduce((a, p) => ({ x: a.x + p.x / 5, z: a.z + p.z / 5 }), { x: 0, z: 0 });
  assert.equal(Math.round(Math.hypot(naive.x - 20, naive.z - 10) * 100) / 100, 4.47);
  assert.equal(openRing(closed).length, 4);
  assert.equal(openRing(open).length, 4);
});

test('ringCenter skips the repeated closing node of a lat/lon ring', () => {
  const r = [{ lat: 10, lon: 20 }, { lat: 10, lon: 21 }, { lat: 11, lon: 21 }, { lat: 11, lon: 20 }, { lat: 10, lon: 20 }];
  const c = ringCenter(r);
  assert.ok(Math.abs(c.lat - 10.5) < 1e-12 && Math.abs(c.lon - 20.5) < 1e-12);
  assert.equal(ringCenter([]), null);
});
