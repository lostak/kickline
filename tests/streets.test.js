import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildStreets, roadHalfWidth } from '../src/streets.js';
import { makeFrame } from '../src/geo.js';
import { World, featureHeight, featureBox, createWorld } from '../src/world.js';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { planetScreen, PLANETS, wrap180 } from '../src/space.js';
import { FEATURED, snapFeatured, REGIONS } from '../src/featured.js';

const frame = makeFrame(40, -105, 0);
const way = (id, tags, pts) => ({ type: 'way', id, tags, geometry: pts.map(([x, z]) => frame.toGeo(x, z)) });

test('curbs line real roads and stop where another road crosses', () => {
  const around = [way(1, { highway: 'residential' }, [[-150, 0], [150, 0]]), way(2, { highway: 'residential' }, [[0, -150], [0, 150]])];
  const st = buildStreets({ around, frame, radius: 200 });
  assert.ok(st.count.curb >= 6, `curbs ${st.count.curb}`);
  const hw = roadHalfWidth({ highway: 'residential' });
  for (const s of st.solids) for (const p of s.pts) assert.ok(!(Math.abs(p.x) < hw - 0.1 && Math.abs(p.z) < hw - 0.1), 'curb inside the crossing');
  assert.ok(st.rails.every((r) => r.hidden && r.kind === 'curb'));
});

test('nothing goes inside the park, indoors or past the edge', () => {
  const around = [way(1, { highway: 'tertiary' }, [[-300, 20], [300, 20]]), way(3, { barrier: 'retaining_wall', height: '0.6' }, [[-5, 30], [5, 30]]),
    { type: 'node', id: 4, ...frame.toGeo(40, 40), tags: { amenity: 'bench' } }, way(5, { highway: 'steps' }, [[60, 60], [60, 70]])];
  const inPark = (x, z) => Math.abs(x) < 30 && Math.abs(z - 20) < 15;
  const st = buildStreets({ around, frame, radius: 120, inPark, indoors: (x, z) => x > 35 && x < 45 && z > 35 && z < 45 });
  for (const s of st.solids) for (const p of s.pts) { assert.ok(Math.hypot(p.x, p.z) < 120); }
  assert.equal(st.count.ledge, 0, 'wall inside the park was skipped');
  assert.equal(st.count.bench, 0, 'bench indoors was skipped');
  assert.equal(st.count.rail, 2, 'stairs get two handrails');
});

test('the height grid gives the same answer as checking every feature', () => {
  const w = createWorld();
  const brute = (x, z) => {
    let h = 0;
    for (const f of w.surf) { const v = featureHeight(f, x, z); if (v !== null) { h = v; break; } }
    for (const f of w.neg) { const v = featureHeight(f, x, z); if (v !== null && v < h) h = v; }
    for (const f of w.pos) { const v = featureHeight(f, x, z); if (v !== null && v > h) h = v; }
    return h;
  };
  for (let i = 0; i < 4000; i++) {
    const x = Math.sin(i * 12.9898) * 240, z = Math.cos(i * 78.233) * 240;
    assert.equal(w.height(x, z), brute(x, z), `at ${x},${z}`);
  }
  for (const f of w.features) { const b = featureBox(f); assert.ok(b.every(Number.isFinite), f.type); }
});

test('the edge of a round world turns you back without a wall', () => {
  const w = new World([{ id: 'a', features: [], rails: [], bounds: [-1, 1, -1, 1], gates: [], start: { x: 0, z: 0, yaw: 0 } }], { size: 100, round: true });
  const s = createSkater(w, { x: 70, z: 0, yaw: Math.PI / 2, speed: 8 });
  let maxR = 0, evs = [];
  for (let t = 0; t < 8; t += 1 / 120) { evs.push(...step(w, s, emptyInput(), 1 / 120)); maxR = Math.max(maxR, Math.hypot(s.pos.x, s.pos.z)); }
  assert.ok(maxR <= 100.001, `max r ${maxR}`);
  assert.ok(Math.hypot(s.pos.x, s.pos.z) < maxR - 3, 'heading back in');
  assert.ok(evs.some((e) => e.type === 'edge'));
  assert.ok(!evs.some((e) => e.type === 'bail'));
});

test('planets drift as the globe spins and fade when zoomed in', () => {
  const v = { lng: 0, lat: 0, zoom: 1.6, bearing: 0, pitch: 0 };
  const a = planetScreen(PLANETS[0], v, 1400, 900), b = planetScreen(PLANETS[0], { ...v, lng: 30 }, 1400, 900);
  assert.notEqual(Math.round(a.x), Math.round(b.x));
  assert.equal(planetScreen(PLANETS[0], { ...v, zoom: 9 }, 1400, 900).alpha, 0);
  assert.equal(wrap180(350), -10);
});

test('featured parks: many, every region used, snapped to the nearest indexed park', () => {
  assert.ok(FEATURED.length >= 40);
  assert.equal(new Set(FEATURED.map((f) => f.id)).size, FEATURED.length);
  for (const r of REGIONS) assert.ok(FEATURED.some((f) => f.region === r), r);
  const list = [{ id: 'x', lat: 10, lon: 10 }];
  snapFeatured(list, [{ id: 'way/1', lat: 10.005, lon: 10.004 }, { id: 'way/2', lat: 10.05, lon: 10 }]);
  assert.equal(list[0].osmId, 'way/1');
});

test('featured parks sit on a park in the real worldwide index', async () => {
  const { readFileSync, existsSync } = await import('node:fs');
  if (!existsSync('data/parks.json')) return;
  const idx = JSON.parse(readFileSync('data/parks.json', 'utf8')).parks;
  // the parks added from the index must match an indexed park within 300 m
  for (const id of ['seylynn', 'ballard', 'marginal', 'lauridsen', 'vanshb', 'livi', 'suvilahti', '7hills', 'blackpearl']) {
    const f = FEATURED.find((x) => x.id === id);
    assert.ok(f, id);
    let best = Infinity;
    for (const [lo, la] of idx) {
      const d = Math.hypot(la / 1e5 - f.lat, (lo / 1e5 - f.lon) * Math.cos(f.lat * Math.PI / 180)) * 111000;
      if (d < best) best = d;
    }
    assert.ok(best < 300, `${id} is ${Math.round(best)} m from the nearest indexed park`);
  }
});
