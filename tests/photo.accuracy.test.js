// Photo mode (src/photo.js): poses use real trick names, light rigs are complete, the orbit camera
// never leaves the room, shots are sharper than the screen with the same framing, and the stamp fits.
import test from 'node:test';
import assert from 'node:assert/strict';
import { POSES, poseById, LIGHTS, lightById, TARGET, targetFor, fitDist, ORBIT, orbitPos, roomReach, clampOrbit, orbitFrom, snapSize, shotFov, photoFree, stampLayout, stampLines, photoName } from '../src/photo.js';
import { ROOM, PLINTH } from '../src/room.js';
import { GRABS, GRAB_SPECIAL } from '../src/tricks.js';

const hex = /^#[0-9a-f]{6}$/i;

test('every pose has a unique id and name; unknown ids fall back to Stand', () => {
  assert.equal(new Set(POSES.map((p) => p.id)).size, POSES.length);
  assert.equal(new Set(POSES.map((p) => p.name)).size, POSES.length);
  assert.equal(poseById('nope').id, 'stand');
  assert.equal(poseById('indy').grab, 'Indy');
});

test('grab poses name grabs the game really has, air poses leave the plinth, flips sit mid-rotation', () => {
  const names = new Set([...Object.values(GRABS).map((g) => g.name), GRAB_SPECIAL.name]);
  for (const p of POSES.filter((x) => x.grab)) {
    assert.ok(p.air > 0.3, p.id);
    assert.ok(names.has(p.grab), `${p.grab} is a game grab`);
  }
  for (const p of POSES.filter((x) => x.flip != null)) { assert.ok(p.air > 0.3); assert.ok(p.flip > 0.2 && p.flip < 0.8, 'caught mid-flip, not on the bolts'); }
  for (const p of POSES.filter((x) => x.manual || x.slide)) assert.ok(!p.air, `${p.id} stays on the ground`);
});

test('light rigs are complete; the Shop rig matches the Locker as built', () => {
  assert.equal(LIGHTS[0].id, 'shop');
  for (const l of LIGHTS) {
    assert.ok(l.exp > 0.8 && l.exp < 1.5, l.id);
    for (const k of ['hemi', 'spot', 'rim', 'rim2']) { assert.match(l[k][0], hex); assert.ok(l[k][1] >= 0); }
    assert.match(l.key[0], hex); assert.equal(l.key[2].length, 3); assert.match(l.bg, hex);
    assert.ok(l.wash >= 0);
  }
  const s = LIGHTS[0];
  assert.deepEqual([s.exp, s.hemi, s.key[0], s.key[1], s.key[2], s.spot, s.rim, s.rim2, s.wash], [1.1, ['#a9b8ff', 0.45], '#fff1dc', 1.6, [2.5, 6, 4], ['#ffe7c2', 28], ['#c8ff2e', 3.5], ['#ff4fa8', 2.4], 1]);
  assert.equal(lightById('x').id, 'shop');
});

test('orbit positions sit at the asked distance from the skater', () => {
  const o = { yaw: 0.7, pitch: 0.3, dist: 3 };
  const p = orbitPos(o);
  assert.ok(Math.abs(Math.hypot(p[0] - TARGET[0], p[1] - TARGET[1], p[2] - TARGET[2]) - 3) < 1e-9);
  assert.ok(Math.abs(TARGET[0] - PLINTH.x) < 1e-9 && Math.abs(TARGET[2] - PLINTH.z) < 1e-9);
});

test('a clamped orbit never puts the camera through a wall, the ceiling or the floor', () => {
  let worst = 0;
  for (let i = 0; i < 2000; i++) {
    const o = clampOrbit({ yaw: (i * 0.731) % (Math.PI * 2) - Math.PI, pitch: -1 + (i * 0.377) % 3, dist: 0.2 + (i * 1.13) % 12 });
    const [x, y, z] = orbitPos(o);
    assert.ok(Math.abs(x) <= ROOM.x - ORBIT.wall + 1e-6 && Math.abs(z) <= ROOM.z - ORBIT.wall + 1e-6, `inside walls ${x} ${z}`);
    assert.ok(y >= 0.15 - 1e-6 && y <= ROOM.h - ORBIT.wall + 1e-6, `between floor and ceiling ${y}`);
    assert.ok(o.pitch >= ORBIT.minPitch && o.pitch <= ORBIT.maxPitch);
    assert.ok(o.dist <= ORBIT.maxDist + 1e-9);
    worst = Math.max(worst, o.dist);
  }
  assert.ok(worst > 4, 'there is room to pull back for a wide shot');
  assert.ok(roomReach(0, 0) > 4, 'toward the roller door the room is deep');
});

test('entering photo mode keeps the view you had', () => {
  const o = { yaw: 0.9, pitch: 0.2, dist: 3.1 };
  const back = orbitFrom(orbitPos(o));
  for (const k of ['yaw', 'pitch', 'dist']) assert.ok(Math.abs(back[k] - o[k]) < 1e-9, k);
});

test('shots: long edge 2560 px, aspect kept, never smaller than the screen', () => {
  const a = snapSize(412, 700); assert.equal(Math.max(a.w, a.h), 2560); assert.ok(Math.abs(a.w / a.h - 412 / 700) < 0.002);
  const b = snapSize(1280, 650); assert.equal(b.w, 2560); assert.equal(b.h, 1300);
  const c = snapSize(3840, 2000); assert.deepEqual([c.w, c.h], [3840, 2000], 'a 4K screen is not shrunk');
});

test('the shot camera frames exactly the free part of the screen', () => {
  assert.ok(Math.abs(shotFov(55, 800, 800) - 55) < 1e-9);
  // half the height visible => tan(half fov) halves
  const f = shotFov(60, 400, 800);
  assert.ok(Math.abs(Math.tan((f * Math.PI) / 360) - Math.tan(Math.PI / 6) / 2) < 1e-9);
});

test('the stamp scales with the photo and stays inside it', () => {
  for (const [w, h] of [[2560, 1300], [1127, 2560], [800, 800]]) {
    const L = stampLayout(w, h);
    assert.ok(L.big > L.small && L.small >= 10, `${w}x${h}`);
    assert.ok(L.x > 0 && L.y < h && L.y - L.big * 2 > 0);
    assert.ok(Math.abs(L.big - Math.min(w, h) * 0.0425) < 2);
  }
  assert.deepEqual(stampLines({ name: 'kp_ace', level: 12, title: 'Shredder' }), { mark: 'KICKLINE', line: 'kp_ace  ·  Lv 12 · Shredder' });
  assert.deepEqual(stampLines(null), { mark: 'KICKLINE', line: '' });
  assert.deepEqual(stampLines({ level: 3 }), { mark: 'KICKLINE', line: 'Lv 3' });
  assert.equal(photoName(new Date('2026-12-18T20:31:05Z')), 'kickline-20261218-203105.jpg');
});

test('the camera looks at the skater where the pose puts them, and every pose orbit stays in the room', () => {
  const st = targetFor(poseById('stand')), ch = targetFor(poseById('christ'));
  assert.ok(Math.abs(st[1] - (PLINTH.h + 0.85)) < 1e-9);
  assert.ok(Math.abs(ch[1] - st[1] - poseById('christ').air * 0.9) < 1e-9, 'raised with the air');
  for (const p of POSES) {
    const t = targetFor(p);
    for (let i = 0; i < 200; i++) {
      const o = clampOrbit({ yaw: i * 0.37, pitch: -0.5 + (i % 9) * 0.25, dist: 8 }, t), [x, y, z] = orbitPos(o, t);
      assert.ok(Math.abs(x) < ROOM.x && Math.abs(z) < ROOM.z && y > 0 && y < ROOM.h, `${p.id} ${i}`);
    }
  }
});

test('the opening shot fits the whole skater on a desktop, a phone and a landscape phone', () => {
  for (const [vfov, aspect] of [[55, 1280 / 800], [62, 412 / 700], [55, 923 / 330]]) {
    const d = fitDist(vfov, aspect), t = Math.tan((vfov * Math.PI) / 360);
    assert.ok(1.2 / d <= t + 1e-9, `height fits (${vfov}, ${aspect.toFixed(2)})`);
    assert.ok(0.65 / d <= t * aspect + 1e-9, 'width fits');
    assert.ok(1.2 / d >= t * 0.5 || 0.65 / d >= t * aspect * 0.5, 'and fills at least half the frame one way');
  }
  assert.ok(fitDist(55, 0.4) > fitDist(55, 1.6), 'a narrow screen stands back further');
});

test('the photo frames the screen above the bar, or beside it when the bar runs down the side', () => {
  assert.deepEqual(photoFree(1280, 800, null), { x: 0, y: 0, w: 1280, h: 800, W: 1280, H: 800 });
  assert.deepEqual(photoFree(412, 923, { left: 8, top: 780, width: 396, height: 135 }), { x: 0, y: 0, w: 412, h: 776, W: 412, H: 923 });
  assert.deepEqual(photoFree(923, 412, { left: 665, top: 8, width: 250, height: 396 }), { x: 0, y: 0, w: 661, h: 412, W: 923, H: 412 });
  assert.equal(photoFree(400, 300, { left: 0, top: 50, width: 400, height: 150 }).h, 120, 'never squeezed below 120 px');
});
