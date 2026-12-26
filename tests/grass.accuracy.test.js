// The lawns (src/grass.js): blades stand where the lawn is and nowhere else, the same ones always, fewer the farther off, and the
// work for a phone has a limit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GRASS, standing, layerOf, grassy, squares, lawnMask, bunch, Grass } from '../src/grass.js';
import * as THREE from '../vendor/three.module.min.js';

const Q = ['high', 'medium', 'low'], P = GRASS.PATCH;
test('how many stand: all of them at your feet, none at the end, never more farther off', () => {
  for (const k of Q) { const q = GRASS[k]; assert.equal(standing(0, q), 1); assert.equal(standing(q.full, q), 1); assert.equal(standing(q.reach, q), 0); let was = 1; for (let d = 0; d <= q.reach; d += 0.1) { const s = standing(d, q); assert.ok(s <= was + 1e-12 && s >= 0, `${k} ${d}`); was = s; } }
  assert.ok(GRASS.high.reach > GRASS.medium.reach && GRASS.medium.reach > GRASS.low.reach);
});
test('a square is drawn with enough blades for its nearest corner, and with no layer more than that takes', () => {
  for (const k of Q) for (let d = 0; d < GRASS[k].reach; d += 0.2) { const q = GRASS[k], s = standing(d, q), i = layerOf(d, q); assert.ok(GRASS.LAYERS[i] >= s, `${k} ${d}: ${GRASS.LAYERS[i]} for ${s}`); if (i < GRASS.LAYERS.length - 1) assert.ok(GRASS.LAYERS[i + 1] < s, `${k} ${d}: too many`); }
});
test('squares: those with lawn in them, all those in view and near enough, none behind you', () => {
  const lawn = (x, z) => (x > 0 && x < 30 && z > 0 && z < 30 ? 1 : 0), all = grassy(lawn, 60); assert.equal(all.size, (30 / P) ** 2, 'a lawn of 30 m by 30 m');
  const eye = { x: 15, y: 1.6, z: 1 }, q = GRASS.high, got = squares(all, eye, { x: 0, z: 1 }, 0.7, q).flat(), has = new Set(got.map(([x, z]) => `${x},${z}`)); assert.equal(has.size, got.length, 'none twice');
  for (let x = 0.2; x < 30; x += 0.7) for (let z = 1.5; z < 30; z += 0.7) { const d = Math.hypot(x - eye.x, z - eye.z), a = Math.abs(Math.atan2(x - eye.x, z - eye.z)); if (d < q.reach - 0.01 && a < 0.69) assert.ok(has.has(`${Math.floor(x / P) * P},${Math.floor(z / P) * P}`), `${x},${z} is missing`); }
  assert.equal(squares(all, { x: 15, y: 1.6, z: -40 }, { x: 0, z: 1 }, 0.7, q).flat().length, 0, 'too far'); assert.equal(squares(all, { x: 15, y: 1.6, z: 36 }, { x: 0, z: 1 }, 0.7, q).flat().length, 0, 'behind you');
  assert.ok(squares(all, { x: 15, y: 1.6, z: 15 }, { x: 0, z: 1 }, 9, q).flat().length > squares(all, { x: 15, y: 1.6, z: 15 }, { x: 0, z: 1 }, 0.7, q).flat().length, 'looking down it is all round');
});
test('the blades: the same every time, inside their square, spread evenly however few are left', () => {
  const n = GRASS.high.blades, a = bunch(n), b = bunch(n); assert.deepEqual(a.root, b.root); assert.deepEqual(a.blade, b.blade); assert.equal(a.idx.length, n * 9); assert.deepEqual([...a.plain.subarray(3, 6)], [5, 6, 9], 'the plain ones: from the foot to the tip'); assert.ok(n * 5 < 65536, 'numbers of 16 bits reach every corner');
  for (let i = 0; i < n; i++) { const [x, z, k] = a.root.subarray(i * 20, i * 20 + 3); assert.ok(x >= 0 && x < 1 && z >= 0 && z < 1); assert.ok(Math.abs(k - i / n) < 1e-6, 'sorted by who goes first'); }
  for (const share of GRASS.LAYERS) { const m = Math.floor(n * share), box = new Array(16).fill(0); for (let i = 0; i < m; i++) box[Math.floor(a.root[i * 20] * 4) * 4 + Math.floor(a.root[i * 20 + 1] * 4)]++; for (const c of box) assert.ok(c > m / 16 * 0.55 - 1 && c < m / 16 * 1.5 + 1, `${share}: ${c} of ${m / 16}`); }
});
test('few blades are worked out for nothing: of those sent to be drawn most stand', () => {
  for (const k of Q) { const q = GRASS[k], all = { has: () => true }, out = squares(all, { x: 0.7, y: 1.6, z: 0.4 }, { x: 0, z: 1 }, 0.9, q); let sent = 0, stands = 0; out.forEach((l, i) => { for (const [x, z] of l) { sent += GRASS.LAYERS[i]; for (let a = 0.25; a < P; a += 0.5) for (let b = 0.25; b < P; b += 0.5) stands += standing(Math.hypot(x + a - 0.7, z + b - 0.4), q) / (P * 2) ** 2; } }); assert.ok(stands / sent > 0.55, `${k}: ${stands / sent}`); assert.ok(Math.abs(q.blades / P ** 2 - { high: 161, medium: 111, low: 66.7 }[k]) < 0.5, 'as many a square metre as ever'); }
});
test('a picture from above: green is lawn, roofs and roads are not, specks and what is built on are left out', () => {
  const n = 40, px = new Uint8Array(n * n * 4), keep = new Uint8Array(n * n).fill(1), put = (i, j, c) => px.set([...c, 255], (j * n + i) * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) put(i, j, i < 20 ? [84, 112, 58] : [128, 126, 124]); put(30, 10, [84, 112, 58]); for (let j = 20; j < 30; j++) for (let i = 5; i < 12; i++) keep[j * n + i] = 0;
  const m = lawnMask(px, keep, n), at = (i, j) => m[j * n + i]; assert.equal(at(8, 10), 255); assert.equal(at(25, 10), 0); assert.ok(at(30, 10) < 128, 'one green speck is no lawn'); assert.equal(at(8, 25), 0, 'nothing under a house'); assert.ok(at(19, 10) > 128 && at(20, 10) < 128, 'the edge is where it is in the picture');
});
test('in the scene: draws only in reach, less on ask, and what it costs has a ceiling', () => {
  for (const k of Q) {
    const into = new THREE.Group(), tex = new THREE.Texture(), G = new Grass(into, { mask: { tex, half: 100 }, at: () => 1, half: 100, quality: k, time: { value: 0 } }), cam = new THREE.PerspectiveCamera(70, 2.2); cam.position.set(0, 1.7, 0); cam.lookAt(0, 1.2, 10); cam.updateMatrixWorld(true);
    G.update(cam); const n = G.blades; assert.ok(n > 1000, `${k}: ${n}`); assert.ok(n <= { high: 38000, medium: 16000, low: 7600 }[k], `${k}: ${n} blades on nothing but lawn`);
    G.update(cam, null, 0.5); assert.ok(G.blades < n * 0.52 && G.blades > n * 0.48); G.on = false; G.update(cam); assert.equal(G.blades, 0); G.on = true; G.update(cam); assert.equal(G.blades, n); G.dispose(); assert.equal(into.children.length, 0);
  }
});

test('no blade comes up through a garden path, a flower bed or a doorstep', async () => {
  const { paintBuilt } = await import('../src/grass.js'), { corners } = await import('../src/dressing.js'), n = 512, half = 64, areas = []; let pts = [];
  const g = { fillRect() {}, beginPath() { pts = []; }, moveTo(x, y) { pts.push([x, y]); }, lineTo(x, y) { pts.push([x, y]); }, closePath() {}, stroke() {}, fill() { areas.push(pts); } };
  const laid = [{ t: 'path', x: 10, z: -4, yaw: 0.6, d: 5 }, { t: 'bed', x: -20, z: 8, yaw: 1.2, w: 4 }, { t: 'stoop', x: 3, z: 30, yaw: 0, w: 2 }, { t: 'bench', x: 0, z: 0, yaw: 0 }, { t: 'cafe', x: 5, z: 5, yaw: 0 }];
  paintBuilt(g, n, half, { laid }); assert.equal(areas.length, 3, 'the furniture stands on the grass');
  areas.forEach((a, i) => corners(laid[i]).forEach((c, j) => { assert.ok(Math.abs(a[j][0] / 4 - half - c.x) < 1e-6 && Math.abs(a[j][1] / 4 - half - c.z) < 1e-6); }));
});
