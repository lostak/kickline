// Tap a point on the map and you're there (src/teleport.js, src/areamap.js): always somewhere you can stand, near
// the tap. In story mode only where you've been (src/story/been.js). Bradley, Dec 24 2026.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCity } from '../src/citystreets.js';
import { ChaseCam } from '../src/camera.js';
import { World, polyFeature } from '../src/world.js';
import { landing, roomAt, onMap, REACH } from '../src/teleport.js';
import { MapView, photoTransform, scaleBar } from '../src/areamap.js';
import { Been, beenFrom, canJump } from '../src/story/been.js';
import { BOOK } from '../src/story/book.js';
import { Run, StoryLog, freshSave } from '../src/story/engine.js';
import { createSkater, emptyInput, placeSkater, step } from '../src/physics.js';

const { world, town } = createCity(), dist = (a, x, z) => Math.hypot(a.x - x, a.z - z);
const inside = (p, x, z) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i].z > z) !== (p[j].z > z) && x < ((p[j].x - p[i].x) * (z - p[i].z)) / (p[j].z - p[i].z) + p[i].x) k = !k; return k; };

test('open ground: exactly where you tapped', () => {
  const flat = new World([], { size: 100 });
  assert.deepEqual(landing(flat, 12.3, -45.6, { yaw: 1 }), { x: 12.3, z: -45.6, yaw: 1 });
});
test('anywhere on the whole city map puts you close by, on something you can stand on', () => {
  let n = 0, far = 0;
  for (let x = -240; x <= 240; x += 16) for (let z = -240; z <= 240; z += 16) {
    const a = landing(world, x, z); assert.ok(a, `somewhere to stand near ${x}, ${z}`); n++; far = Math.max(far, dist(a, x, z));
    assert.ok(onMap(world, a.x, a.z, 5) && dist(a, x, z) <= REACH);
    assert.ok(!town.buildings.some((b) => inside(b.pts, a.x, a.z)), `not in a building ${x}, ${z}`);
    assert.ok(!town.cars.some((c) => Math.hypot(c.x - a.x, c.z - a.z) < 0.9), 'not in a parked car');
  }
  assert.ok(n > 900 && far < 40, `${n} taps, ${far.toFixed(1)} m at most`);
});
test('you stay there: standing still, nothing throws you off', () => {
  for (const [x, z] of [[-30, 0], [0, 90], [-100, -100], [150, 60], [60, -60], [200, -150]]) {
    const a = landing(world, x, z), s = createSkater(world, { x: 0, z: 0, yaw: 0 }); placeSkater(world, s, { ...a, speed: 0 });
    for (let i = 0; i < 240; i++) step(world, s, emptyInput(), 1 / 120);
    assert.ok(s.bail <= 0 && dist(a, s.pos.x, s.pos.z) < 6, `${x}, ${z}: ${dist(a, s.pos.x, s.pos.z).toFixed(1)} m on`);
  }
});
test('you see where you are: the camera is behind you, not up on the roof of what is behind you', () => {
  let n = 0, up = 0;
  for (let x = -240; x <= 240; x += 20) for (let z = -240; z <= 240; z += 20) for (const yaw of [0, 2, 4]) {
    const a = landing(world, x, z, { yaw }), s = createSkater(world, { x: 0, z: 0, yaw: 0 }); placeSkater(world, s, { ...a, speed: 0 });
    const c = new ChaseCam(a.yaw).update(1 / 60, s, world, {}); n++; if (c.pos.y - s.pos.y > 3.5) up++;
  }
  assert.ok(up / n < 0.01, `${up} of ${n} from above`);
});
test('in a building: out on the nearest side. In the water: the shore. A moving car: beside it', () => {
  const b = polyFeature([{ x: -10, z: -10 }, { x: 10, z: -10 }, { x: 10, z: 10 }, { x: -10, z: 10 }], 20), w = new World([], { size: 100, extra: [b] });
  const a = landing(w, 7, 0); assert.ok(a.x > 10.5 && a.x < 12 && Math.abs(a.z) < 2, JSON.stringify(a));
  assert.ok(Math.sin(a.yaw) > -0.5, 'not facing the wall');
  w.water = (x) => x - 40; const s = landing(w, 60, 0); assert.ok(s.x <= 39 && s.x > 37);
  assert.ok(dist(landing(w, -50, -50, { avoid: [{ x: -50, z: -50, r: 4 }] }), -50, -50) >= 4);
  w.water = () => 5; assert.equal(landing(w, 60, 0), null, 'all water: nowhere, and it says so');
});
test('steps, lips and walls are no place to stand; a hill is', () => {
  const hill = new World([], { size: 100, base: (x) => x * 0.2 }), cliff = new World([], { size: 100, base: (x) => (x > 0 ? 3 : 0) });
  assert.ok(roomAt(hill, 10, 0)); assert.ok(!roomAt(cliff, 0.3, 0)); assert.ok(roomAt(cliff, 5, 0));
  assert.ok(!roomAt(hill, 97, 0), 'past the edge'); const round = new World([], { size: 100, round: true }); assert.ok(!roomAt(round, 80, 80));
});

test('the map: what you tap is what you see, moved, zoomed and turned', () => {
  const v = new MapView(); v.fit(400, 800, 260, 0.6); v.move(200, 400, 260, 330, 3);
  for (const p of [[0, 0], [50, -80], [-120, 200]]) { const [x, y] = v.toScreen(...p), q = v.toWorld(x, y); assert.ok(Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-9); }
  const [x, z] = v.toWorld(100, 300); v.move(100, 300, 150, 340, 1.5); const [a, b] = v.toScreen(x, z); assert.ok(Math.hypot(a - 150, b - 340) < 1e-6, 'the point stays under the finger');
});
test('the satellite photo lies on the ground it shows', () => {
  const uv = (x, z) => [0.5 + (x * 0.8 - z * 0.6) / 600, 1 - (0.5 + (x * 0.6 + z * 0.8) / 500)], T = photoTransform(uv, 1200, 1000);
  for (const [x, z] of [[0, 0], [33, -71], [-150, 90]]) { const [u, w] = uv(x, z), p = u * 1200, q = (1 - w) * 1000; assert.ok(Math.hypot(T[0] * p + T[2] * q + T[4] - x, T[1] * p + T[3] * q + T[5] - z) < 1e-6); }
});

test('story: only where you have been, and the save remembers', () => {
  const b = new Been(); assert.ok(b.empty && !b.has(0, 0));
  assert.ok(b.mark(5, 5)); assert.ok(!b.mark(5, 5), 'nothing new'); assert.ok(b.has(5, 5) && b.has(12, 5)); assert.ok(!b.has(40, 5));
  for (let x = -249; x < 250; x += 7) for (const z of [-249, 3, 249]) { const q = new Been(); q.mark(x, z); assert.ok(q.has(x, z), `where you stand counts: ${x}, ${z}`); for (const d of [26, -26]) assert.ok(!q.has(x + d, z)); }
  const text = b.toString(), again = new Been(text); assert.equal(again.toString(), text); assert.ok(again.has(5, 5) && !again.has(40, 5)); assert.ok(text.length < 500);
  for (const bad of ['zz', '%%%', 7, null]) assert.ok(new Been(bad).empty);
  const log = new StoryLog(BOOK, { ...freshSave(), been: text }); assert.equal(log.d.been, text, 'kept by the save');
  // a tap inside a place you know never lands you in one you don't
  const near = new Been(); near.mark(-30, 0); const ok = (x, z) => near.has(x, z);
  for (let x = -45; x <= -15; x += 2.5) { if (!ok(x, 0)) continue; const a = landing(world, x, 0, { ok }); if (a) assert.ok(near.has(a.x, a.z)); }
});
test('an old save: what it proves you have seen is open, the rest is not', () => {
  const none = beenFrom(freshSave(), BOOK, world.spots); assert.ok(none.empty);
  const d = freshSave(); d.seen = ['harbor-plaza']; d.pos = { x: 200, z: -200, yaw: 0 };
  const b = beenFrom(d, BOOK, world.spots); assert.ok(b.has(0, 0) && b.has(200, -200)); const vy = world.spot('moon-bowl').start; assert.ok(!b.has(vy.x, vy.z), 'a spot not found yet stays closed');
  const gates = BOOK.jobs.find((j) => j.stages.some((s) => s.pts)); d.done[gates.id] = 1; const c = beenFrom(d, BOOK, world.spots); for (const s of gates.stages) for (const p of s.pts || []) assert.ok(c.has(p[0], p[1]));
});
test('story: no jumping through a race, gates or a clock; anything else is fine', () => {
  const run = (st) => new Run({ stages: [st] });
  assert.ok(canJump(null)); assert.ok(canJump(run({ type: 'talk', who: 'pim' }))); assert.ok(canJump(run({ type: 'trick', list: ['@flip'] }))); assert.ok(canJump(run({ type: 'go', to: [0, 0], r: 4 })));
  for (const st of [{ type: 'gates', pts: [[0, 0]] }, { type: 'race', start: { x: 0, z: 0, yaw: 0 }, pts: [[0, 0], [9, 0]], rival: { who: 'ines', v: 6 } }, { type: 'get', items: [[0, 0]], time: 30 }]) assert.ok(!canJump(run(st)), st.type);
});

test('the bar in the corner of the map is as long as it says, in meters or in feet, whatever the zoom', () => {
  for (const feet of [false, true]) for (const k of [0.3, 0.9, 1.7, 4, 11]) {
    const b = scaleBar(k, feet), n = parseInt(b.text, 10); assert.ok(Math.abs(b.px / k - n * (feet ? 0.3048 : 1)) < 1e-9, b.text); assert.match(b.text, feet ? / ft$/ : / m$/); assert.ok(b.px > 56, `${b.text} ${b.px}`); assert.ok(b.px < 190 || n === (feet ? 30 : 10), `${b.text} ${b.px}`);
  }
});
