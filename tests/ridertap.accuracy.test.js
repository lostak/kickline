// Tap a friend's skater to watch them or skate over (spectate.js pickRider/isTap/popAt, render.js
// screenOf/ghostSpots): the right rider under a fingertip, taps told from drags, the card on screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const ctx2d = new Proxy({}, { get: (t, k) => (k === 'measureText' ? (s) => ({ width: s.length * 15 }) : k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = globalThis.document || { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }) };
const { pickRider, isTap, popAt, TAP_R } = await import('../src/spectate.js');
const { Scene3D } = await import('../src/render.js');
const THREE = await import('../vendor/three.module.min.js');

// a phone-sized view (412 x 915 css px) looking down -z from 2 m up
function view(w = 412, h = 915) {
  const camera = new THREE.PerspectiveCamera(70, w / h, 0.1, 2000);
  camera.position.set(0, 2, 0); camera.lookAt(0, 2, -10); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  const sc = { camera, renderer: { domElement: { clientWidth: w, clientHeight: h } } };
  return { sc, screenOf: (p) => Scene3D.prototype.screenOf.call(sc, p) };
}

test('screenOf: straight ahead is the middle of the screen, left is left, behind is off', () => {
  const { screenOf } = view();
  const mid = screenOf({ x: 0, y: 2, z: -10 });
  assert.ok(Math.abs(mid.x - 206) < 0.01 && Math.abs(mid.y - 457.5) < 0.01 && mid.on, JSON.stringify(mid));
  const left = screenOf({ x: -3, y: 2, z: -10 });
  assert.ok(left.x < 206 && left.on);
  // 70 deg vertical fov: a point 1 m above the eye line 10 m out sits tan^-1(0.1)/35deg of the half height up
  const up = screenOf({ x: 0, y: 3, z: -10 });
  const want = 457.5 - 0.1 / Math.tan(35 * Math.PI / 180) * 457.5;
  assert.ok(Math.abs(up.y - want) < 0.5, `${up.y} vs ${want}`);
  assert.equal(screenOf({ x: 0, y: 2, z: 10 }).on, false, 'behind the camera');
});

test('pickRider: the nearest rider within a fingertip wins; none when the tap misses or they are behind you', () => {
  const { screenOf } = view();
  const spots = [
    { id: 'ana', name: 'Ana', pos: { x: 0, y: 2, z: -10 } },
    { id: 'bo', name: 'Bo', pos: { x: 0.6, y: 2, z: -10 } },     // close by on screen
    { id: 'cy', name: 'Cy', pos: { x: 0, y: 2, z: 10 } },        // behind: projects near the middle too
  ];
  const a = screenOf(spots[0].pos), b = screenOf(spots[1].pos);
  assert.equal(pickRider(spots, screenOf, a.x + 2, a.y), 'ana');
  assert.equal(pickRider(spots, screenOf, b.x - 2, b.y), 'bo');
  assert.equal(pickRider(spots, screenOf, a.x + TAP_R + 1, a.y + 200), null, 'a tap far away picks nobody');
  assert.equal(pickRider([spots[2]], screenOf, 206, 457), null, 'a rider behind the camera is never picked');
  assert.equal(pickRider([], screenOf, 1, 1), null);
  // the name tag counts too: a far rider is a speck, their tag is what you aim at
  const far = { id: 'dee', pos: { x: 0, y: 2, z: -80 }, tag: { x: 0, y: 3.3, z: -80 } }, t = screenOf(far.tag);
  assert.equal(pickRider([far], screenOf, t.x, t.y - 20), 'dee');
  // exactly TAP_R away still counts, a pixel further does not
  assert.equal(pickRider([spots[0]], () => ({ x: 100, y: 100, on: true }), 100 + TAP_R, 100), 'ana');
  assert.equal(pickRider([spots[0]], () => ({ x: 100, y: 100, on: true }), 101 + TAP_R, 100), null);
});

test('isTap: quick and still is a tap; a drag, a long press or a missing press is not', () => {
  const d = { x: 100, y: 100, t: 1000 };
  assert.equal(isTap(d, { x: 105, y: 104, t: 1200 }), true);
  assert.equal(isTap(d, { x: 100, y: 100, t: 1350 }), true, '350 ms is still a tap');
  assert.equal(isTap(d, { x: 100, y: 100, t: 1351 }), false, 'long press');
  assert.equal(isTap(d, { x: 113, y: 100, t: 1100 }), false, 'a 13 px drag');
  assert.equal(isTap(null, { x: 100, y: 100, t: 1100 }), false);
  assert.equal(isTap(d, { x: 100, y: 100, t: 900 }), false, 'up before down');
});

test('popAt: the card sits centred above the rider, stays on screen and flips below at the top', () => {
  const W = 412, H = 915, w = 200, h = 90;
  assert.deepEqual(popAt({ x: 206, y: 500 }, w, h, W, H), { x: 106, y: 500 - 90 - 14 });
  const edge = popAt({ x: 10, y: 500 }, w, h, W, H);
  assert.equal(edge.x, 8, 'kept off the left edge');
  assert.equal(popAt({ x: 405, y: 500 }, w, h, W, H).x, W - 8 - w, 'kept off the right edge');
  const top = popAt({ x: 206, y: 40 }, w, h, W, H);
  assert.equal(top.y, 64, 'no room above: below the rider');
  const bottom = popAt({ x: 206, y: 2000 }, w, h, W, H);
  assert.equal(bottom.y, H - 8 - h, 'never under the bottom edge');
  for (const q of [{ x: -50, y: -50 }, { x: 900, y: 1200 }, { x: 206, y: 457 }]) {
    const p = popAt(q, w, h, W, H);
    assert.ok(p.x >= 8 && p.x + w <= W - 8 && p.y >= 8 && p.y + h <= H - 8, JSON.stringify(p));
  }
});

test('ghostSpots: each shown ghost at chest height and at its name tag; hidden ghosts are left out', () => {
  const mk = (x, vis = true) => ({ sk: { root: { position: { x, y: 1, z: 3 }, visible: vis } }, name: 'N' + x, color: '#f0a' });
  const sc = { ghosts: new Map([['a', mk(1)], ['b', mk(2, false)]]) };
  assert.deepEqual(Scene3D.prototype.ghostSpots.call(sc), [{ id: 'a', name: 'N1', color: '#f0a', pos: { x: 1, y: 2, z: 3 }, tag: { x: 1, y: 3.3, z: 3 } }]);
  assert.deepEqual(Scene3D.prototype.ghostSpots.call({}), []);
});

const { edgeSpot, farText } = await import('../src/spectate.js');

test('edgeSpot: no marker while a rider is on screen; off to the side it sits on that edge of the open box, pointing at them', () => {
  const W = 412, H = 915, box = { l: 70, t: 280, r: 280, b: 680 };
  assert.equal(edgeSpot({ x: 0.2, y: -0.3, z: 0.98 }, W, H, box), null, 'on screen');
  assert.equal(edgeSpot(null, W, H, box), null);
  assert.equal(edgeSpot({ x: NaN, y: 0, z: 0.5 }, W, H, box), null);
  const cx = 175, cy = 480;
  // far off to the right at the box's middle height: right edge, pointing right
  const yMid = 1 - 2 * cy / H;
  const r = edgeSpot({ x: 3, y: yMid, z: 0.99 }, W, H, box);
  assert.ok(Math.abs(r.x - box.r) < 1e-6 && Math.abs(r.y - cy) < 1e-6 && Math.abs(r.angle) < 1e-6, JSON.stringify(r));
  // up and left: on the box's outline, in the same direction as the rider from the box centre
  const n = { x: -2, y: 2.5, z: 0.99 }, e = edgeSpot(n, W, H, box);
  const tx = n.x * W / 2 + W / 2 - cx, ty = -n.y * H / 2 + H / 2 - cy;
  assert.ok(Math.abs(Math.atan2(e.y - cy, e.x - cx) - Math.atan2(ty, tx)) < 1e-9, 'same direction');
  const onEdge = Math.abs(e.x - box.l) < 1e-6 || Math.abs(e.x - box.r) < 1e-6 || Math.abs(e.y - box.t) < 1e-6 || Math.abs(e.y - box.b) < 1e-6;
  assert.ok(onEdge && e.x >= box.l - 1e-6 && e.x <= box.r + 1e-6 && e.y >= box.t - 1e-6 && e.y <= box.b + 1e-6, JSON.stringify(e));
});

test('edgeSpot: a rider behind the camera shows on the lower edge, on the side they really are', () => {
  const W = 412, H = 915, box = { l: 70, t: 280, r: 280, b: 680 };
  // behind and to the LEFT of the camera projects (flipped) to the right in NDC with z > 1
  const { screenOf } = view(W, H);
  const q = screenOf({ x: -6, y: 2, z: 10 });
  assert.ok(q.n.z > 1, 'behind the camera');
  const e = edgeSpot(q.n, W, H, box);
  assert.ok(e && e.behind, JSON.stringify(e));
  assert.ok(e.x < (box.l + box.r) / 2, `left side (${e.x})`);
  assert.equal(e.y, box.b, 'on the bottom edge');
  assert.ok(e.angle > Math.PI / 2 && e.angle <= Math.PI, `arrow down and to the left (${e.angle})`);
  // dead behind: bottom middle
  const d = edgeSpot(screenOf({ x: 0, y: 2, z: 10 }).n, W, H, box);
  assert.ok(Math.abs(d.y - box.b) < 1e-6 && Math.abs(d.x - 175) < 1e-6 && Math.abs(d.angle - Math.PI / 2) < 1e-6, JSON.stringify(d));
  // every marker stays inside the box, whatever the direction
  for (let a = 0; a < 360; a += 15) {
    const p = { x: 40 * Math.cos(a * Math.PI / 180), y: 2, z: 40 * Math.sin(a * Math.PI / 180) };
    const m = edgeSpot(screenOf(p).n, W, H, box);
    if (m) assert.ok(m.x >= box.l - 1e-6 && m.x <= box.r + 1e-6 && m.y >= box.t - 1e-6 && m.y <= box.b + 1e-6, `${a}: ${JSON.stringify(m)}`);
  }
});

test('farText: metres under a kilometre, then km with one decimal, none for nonsense', () => {
  assert.equal(farText(0), '0 m');
  assert.equal(farText(12.4), '12 m');
  assert.equal(farText(999.4), '999 m');
  assert.equal(farText(1234), '1.2 km');
  assert.equal(farText(15400), '15 km');
  assert.equal(farText(-1), '');
  assert.equal(farText(NaN), '');
});
