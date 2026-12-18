// The Locker (src/garage.js): every piece of gear and every trophy has a spot on a wall, nothing
// overlaps, you can't walk through walls or the turntable, and each station's camera shows the whole
// station in the space the HUD leaves free, on a desktop and on a Pixel 10 (portrait and landscape).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { layout, STATIONS, stationBox, fitView, SKATER_VIEW, clampWalk, lockInfo, skaterBlocks, ROOM, PLINTH } from '../src/garage.js';
import { GEAR, ACHIEVEMENTS, Progress, xpToNext } from '../src/progress.js';

const lay = layout();

test('every gear item and every achievement trophy hangs exactly once, at its own station', () => {
  const gear = lay.filter((l) => l.kind === 'gear'), tro = lay.filter((l) => l.kind === 'trophy');
  assert.equal(gear.length, GEAR.length);
  assert.equal(new Set(gear.map((l) => l.id)).size, GEAR.length);
  for (const l of gear) assert.equal(l.station, GEAR.find((g) => g.id === l.id).slot, l.id);
  assert.equal(tro.length, ACHIEVEMENTS.length);
  assert.deepEqual(tro.map((l) => l.id), ACHIEVEMENTS.map((a) => a.id));
});

test('items sit on the walls inside the room, under the ceiling, and never overlap at a station', () => {
  for (const l of lay) {
    const [x, y, z] = l.pos;
    assert.ok(Math.abs(x) <= ROOM.x && Math.abs(z) <= ROOM.z, `${l.id} inside the room`);
    assert.ok(Math.abs(Math.abs(x) - ROOM.x) < 0.1 || Math.abs(Math.abs(z) - ROOM.z) < 0.1, `${l.id} on a wall`);
    const st = STATIONS.find((s) => s.id === l.station);
    assert.ok(y - st.size[1] / 2 > 0.2 && y + st.size[1] / 2 < ROOM.h - 0.3, `${l.id} at y ${y}`);
    // the wall's normal points into the room
    assert.ok(x * l.n[0] + z * l.n[2] < 0, `${l.id} faces the room`);
  }
  for (const st of STATIONS) {
    const its = lay.filter((l) => l.station === st.id);
    for (let i = 0; i < its.length; i++) for (let j = i + 1; j < its.length; j++) {
      const a = its[i].pos, b = its[j].pos;
      const along = Math.hypot(a[0] - b[0], a[2] - b[2]), up = Math.abs(a[1] - b[1]);
      assert.ok(along >= st.du - 1e-9 || up >= st.dy - 1e-9, `${its[i].id} and ${its[j].id} overlap`);
    }
  }
  // stations on the same wall don't overlap each other either
  const boxes = STATIONS.filter((s) => s.wall).map((s) => ({ s, b: stationBox(s.id, lay) }));
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    if (boxes[i].s.wall !== boxes[j].s.wall) continue;
    const A = boxes[i].b, B = boxes[j].b;
    const sep = [0, 1, 2].some((k) => A.max[k] < B.min[k] || B.max[k] < A.min[k]);
    assert.ok(sep, `${boxes[i].s.id} and ${boxes[j].s.id} overlap on the ${boxes[i].s.wall} wall`);
  }
});

test('walking keeps you inside the walls and off the turntable', () => {
  for (let i = 0; i < 2000; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453 % 1) * 20, z = (Math.sin(i * 78.233) * 12345.678 % 1) * 14;
    const p = clampWalk(x, z, 0.3);
    assert.ok(Math.abs(p.x) <= ROOM.x - 0.3 + 1e-9 && Math.abs(p.z) <= ROOM.z - 0.3 + 1e-9);
    assert.ok(Math.hypot(p.x - PLINTH.x, p.z - PLINTH.z) >= PLINTH.r + 0.35 - 1e-9, `on the plinth at ${p.x},${p.z}`);
  }
  assert.deepEqual(clampWalk(PLINTH.x, PLINTH.z), { x: PLINTH.x, z: PLINTH.z + PLINTH.r + 0.35 });
});

// the free area the HUD leaves (src/garage.js freeRect with index.html's CSS), per screen
// measured in Chromium at each size, with the Pixel 10's system bars (48 px top, 24 px gesture bar;
// 48 px cutout sides in landscape)
const SCREENS = {
  desktop: { W: 1280, H: 800, free: { x: 0, y: 114, w: 932, h: 686 }, vfov: 55 },
  'Pixel 10 portrait': { W: 412, H: 923, free: { x: 0, y: 191, w: 412, h: 388 }, vfov: 62 },
  'Pixel 10 landscape': { W: 923, H: 412, free: { x: 0, y: 96, w: 587, h: 316 }, vfov: 55 },
};
function camFor(v, scr) {
  const cam = new THREE.PerspectiveCamera(scr.vfov, scr.W / scr.H, 0.05, 60);
  const f = scr.free, dx = scr.W / 2 - (f.x + f.w / 2), dy = scr.H / 2 - (f.y + f.h / 2);
  cam.setViewOffset(scr.W, scr.H, dx, dy, scr.W, scr.H);
  cam.position.set(...v.pos); cam.lookAt(...v.look); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  return cam;
}
const toPx = (cam, scr, p) => { const v = new THREE.Vector3(...p).project(cam); return [(v.x + 1) / 2 * scr.W, (1 - v.y) / 2 * scr.H, v.z]; };

for (const [name, scr] of Object.entries(SCREENS)) {
  test(`${name}: each station's view shows all of it inside the free area`, () => {
    const view = { aspect: scr.free.w / scr.free.h, vfov: scr.vfov, frac: scr.free.h / scr.H };
    for (const st of STATIONS.filter((s) => s.wall)) {
      const v = fitView(stationBox(st.id, lay), view);
      // camera stands in the room, off the turntable
      assert.ok(Math.abs(v.pos[0]) < ROOM.x && Math.abs(v.pos[2]) < ROOM.z, `${st.id} camera in the room`);
      const cam = camFor(v, scr);
      const b = stationBox(st.id, lay);
      for (const x of [b.min[0], b.max[0]]) for (const y of [b.min[1], b.max[1]]) for (const z of [b.min[2], b.max[2]]) {
        const [px, py, pz] = toPx(cam, scr, [x, y, z]);
        assert.ok(pz < 1, `${st.id} corner behind the camera`);
        assert.ok(px >= scr.free.x - 1 && px <= scr.free.x + scr.free.w + 1 && py >= scr.free.y - 1 && py <= scr.free.y + scr.free.h + 1,
          `${st.id} corner ${[x, y, z].map((n) => n.toFixed(2))} lands at ${px.toFixed(0)},${py.toFixed(0)} outside ${JSON.stringify(scr.free)}`);
      }
    }
    // the skater view: the skater (board to head) is on screen, inside the free area
    const sv = SKATER_VIEW(view), cam = camFor(sv, scr);
    for (const p of [[PLINTH.x, PLINTH.h, PLINTH.z], [PLINTH.x, PLINTH.h + 1.8, PLINTH.z]]) {
      const [px, py] = toPx(cam, scr, p);
      assert.ok(px > scr.free.x && px < scr.free.x + scr.free.w && py > scr.free.y && py < scr.free.y + scr.free.h, `skater point at ${px.toFixed(0)},${py.toFixed(0)}`);
    }
    assert.ok(Math.abs(sv.pos[0]) <= ROOM.x - 0.3 && Math.abs(sv.pos[2]) <= ROOM.z - 0.3, 'skater view camera inside the walls');
  });
}

test('the skater fades only when standing between you and the wall you look at', () => {
  assert.equal(skaterBlocks([0, 0, 3], [0, 0, -5]), true);          // looking at the decks across the turntable
  assert.equal(skaterBlocks([0, 0, -2], [0, 0, -5]), false);        // turntable behind you
  assert.equal(skaterBlocks([3, 0, 3], [3, 0, -5]), false);         // off to the side
});

test('locked gear says exactly what unlocks it, with your live numbers', () => {
  const p = new Progress(null);
  const gold = GEAR.find((g) => g.id === 'deck-gold');
  assert.deepEqual(lockInfo(gold, p), { locked: true, text: 'Reach level 12', sub: 'You are level 1', pct: 1 / 12 });
  const checker = GEAR.find((g) => g.id === 'deck-checker');
  p.add('flips', 37);
  const li = lockInfo(checker, p);
  assert.equal(li.text, 'Achievement: Flip Machine');
  assert.equal(li.sub, 'Land 100 flip tricks. 37 / 100');
  assert.equal(li.pct, 0.37);
  p.d.xp = xpToNext(1) + xpToNext(2);   // level 3
  assert.equal(lockInfo(GEAR.find((g) => g.id === 'deck-violet'), p).locked, false);
  assert.equal(lockInfo(GEAR.find((g) => g.id === 'deck-lime'), p).text, 'Unlocked');
});
