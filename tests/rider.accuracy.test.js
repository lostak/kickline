// The rider's body (src/rider.js): every shape is closed and the right way out, the joints overlap at every bend, no
// bald patch and no hair through a hat, the hat in the Locker is the hat on the head, the shoes stand on their soles,
// and the face looks where the rider is going without the head ever snapping round. All for the draws it had before.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { buildSkater, HEAD_V, HEAD_A } from '../src/render.js';
import { riderGeo as G, SKULL, along, hatKind, lookYaw, NECK, HAIRLINE, SHOE } from '../src/rider.js';
import { fuse } from '../src/fuse.js';
import { gearById, Progress, SELF, BODY, SLOTS, GEAR, DEFAULT_LOOK, mergeProgress, freshProgress } from '../src/progress.js';
import { lookOf, cardFrom } from '../src/profilepage.js';
import { HAIR, TONE } from '../src/rider.js';

const world = { height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }), rails: [], solids: [] };
const state = (o = {}) => ({ pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 6 }, yaw: 0, grounded: true, time: 1, push: 0, air: null, bail: 0, ...o });
const pts = (g) => { const p = g.attributes.position; return Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i)); };
const volume = (g) => { const p = pts(g), x = g.index.array; let v = 0; for (let i = 0; i < x.length; i += 3) v += p[x[i]].dot(p[x[i + 1]].clone().cross(p[x[i + 2]])) / 6; return v; };
// edges that belong to one triangle only: a closed shape has none
const holes = (g) => { const p = pts(g).map((v) => v.toArray().map((c) => c.toFixed(5)).join()), n = new Map(), x = g.index.array; for (let i = 0; i < x.length; i += 3) for (let k = 0; k < 3; k++) { const a = p[x[i + k]], b = p[x[i + (k + 1) % 3]]; if (a === b) continue; const key = a < b ? a + '|' + b : b + '|' + a; n.set(key, (n.get(key) || 0) + 1); } return [...n.values()].filter((c) => c % 2).length; };

test('closed shapes, the right way out, with a person\'s measures', () => {
  const litres = { skull: [4, 7.5], upperArm: [2, 5], foreArm: [1.5, 4], hand: [0.12, 0.4], thigh: [6, 11], shin: [4, 8], shoe: [0.7, 1.6], seat: [7, 14] };
  for (const [k, [lo, hi]] of Object.entries(litres)) {
    const g = G[k](1), v = volume(g) * 1000; assert.ok(v > lo && v < hi, `${k}: ${v.toFixed(2)} l`); assert.equal(holes(g), 0, `${k} has a hole`);
  }
  assert.ok(volume(G.hand(-1)) > 0, 'the other hand is not inside out');
  for (const h of ['beanie', 'cap', 'helmet', 'crown', 'halo']) assert.ok(volume(G.hat(h)) > 0, h);
  for (const k of ['skull', 'nose', 'whites', 'dark', 'brows', 'beard', 'neck', 'hoodie', 'strings', 'upperArm', 'foreArm', 'seat', 'thigh', 'shin', 'shoe', 'sole', 'straps']) {
    const n = G[k]().attributes.normal; for (let i = 0; i < n.count; i++) { const l = Math.hypot(n.getX(i), n.getY(i), n.getZ(i)); assert.ok(l > 0.98 && l < 1.02, `${k}: normal ${i} is ${l}`); }
  }
});

test('knees and elbows stay closed at every bend, trousers meet the shoes, soles are flat on the ground', () => {
  // both halves of a joint are the same ball round it, so any angle between them leaves no gap
  const rAt = (g, y0) => { let best = 9, r = 0; for (const p of pts(g)) { const d = Math.abs(p.y - y0); if (d < best - 1e-6) { best = d; r = Math.hypot(p.x, p.z); } } return r; };
  for (const [a, b, len, name] of [[G.thigh(), G.shin(), 0.4, 'knee'], [G.upperArm(), G.foreArm(), 0.3, 'elbow']]) {
    const up = rAt(a, -len), low = rAt(b, 0); assert.ok(Math.abs(up - low) < 0.004, `${name}: ${up} and ${low}`);
    a.computeBoundingBox(); b.computeBoundingBox();
    assert.ok(a.boundingBox.min.y < -len - low * 0.55, `${name}: the upper half goes on past the joint`); assert.ok(b.boundingBox.max.y > low * 0.55, `${name}: and the lower half too`);
  }
  G.shin().computeBoundingBox(); const hem = 0.38 + G.shin().boundingBox.min.y + 0.045;      // over the ground, foot flat
  assert.ok(hem < along(SHOE, 0, 2) - 0.015 && hem > 0.026, `the hem hangs over the shoe, off the ground: ${hem}`);
  const s = G.sole(); s.computeBoundingBox(); assert.ok(Math.abs(s.boundingBox.min.y) < 1e-6);
  const u = G.shoe(); u.computeBoundingBox(); assert.ok(u.boundingBox.min.y > 0.005 && u.boundingBox.min.y < 0.023, 'the shoe stands in its sole');
});

test('hair covers the head down to its line, and every hat covers the hair under it', () => {
  const out = (p) => Math.hypot((p.x - along(SKULL, p.y, 3)) / along(SKULL, p.y, 1), p.z / along(SKULL, p.y, 2));        // over 1: outside the skull
  const hair = new THREE.Mesh(G.hair('short'), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster(), o = new THREE.Vector3(0, 0.03, 0);
  const hit = (m, d) => { ray.set(o, d); const h = ray.intersectObject(m); return h.length ? h[h.length - 1].point : null; };
  const skull = new THREE.Mesh(G.skull(), hair.material), dir = new THREE.Vector3();
  const hats = Object.fromEntries(['beanie', 'cap', 'helmet'].map((k) => [k, new THREE.Mesh(G.hat(k), hair.material)]));
  let n = 0;
  for (let i = 0; i < 36; i++) for (let e = 0; e < 14; e++) {
    const a = (i / 36) * Math.PI * 2, el = -0.3 + (e / 13) * 1.8; dir.set(Math.cos(el) * Math.cos(a), Math.sin(el), Math.cos(el) * Math.sin(a));
    const s = hit(skull, dir), h = hit(hair, dir), r = Math.min(a, 2 * Math.PI - a);
    if (s.y > along(HAIRLINE, r) + 0.025) { assert.ok(h && h.distanceTo(o) > s.distanceTo(o), `bald at ${a.toFixed(2)}, ${el.toFixed(2)}`); n++; }
    for (const [k, m] of Object.entries(hats)) { if (s.y < (k === 'helmet' ? 0.05 : 0.07)) continue; const c = hit(m, dir); assert.ok(c && c.distanceTo(o) > (h || s).distanceTo(o) + 0.0005, `hair through the ${k} at ${a.toFixed(2)}, ${el.toFixed(2)}`); }
  }
  assert.ok(n > 200, 'really looked');
  assert.ok(pts(G.whites()).some((p) => out(p) > 1), 'the eyes are seen');
});

test('the hat you wear is the hat you picked', () => {
  const sk = buildSkater(), seen = () => { const v = []; sk.root.traverse((o) => { if (!o.isMesh) return; for (let q = o; q; q = q.parent) if (!q.visible) return; v.push(o.geometry.attributes.position); }); return ['beanie', 'cap', 'helmet', 'crown', 'halo'].filter((k) => v.includes(G.hat(k).attributes.position)); };
  assert.deepEqual(seen(), ['beanie'], 'the one everybody starts with');
  for (const [id, kind] of [['hat-cap', 'cap'], ['hat-helmet', 'helmet'], ['hat-crown', 'crown'], ['hat-halo', 'halo'], ['hat-red', 'beanie'], ['hat-beanie', 'beanie']]) {
    const g = gearById(id); assert.ok(g, id); sk.setGear({ hat: g }); assert.deepEqual(seen(), [kind], id); assert.equal(hatKind(g), kind);
  }
  sk.setGear({ hat: gearById('hat-none') }); assert.deepEqual(seen(), [], 'bare headed');
  assert.equal(G.hat('cap'), G.hat('cap'), 'made once');
});

test('every haircut under every hat is the same points in the same order, so it can change on a rider being drawn', () => {
  const a = G.hair('short'), n = a.attributes.position.count;
  for (const cut of Object.keys(HAIR)) for (const hat of [null, 'beanie', 'cap', 'helmet', 'crown']) {
    const g = G.hair(cut, hat); assert.equal(g.attributes.position.count, n, cut); assert.deepEqual([...g.index.array], [...a.index.array], cut);
    assert.ok(pts(g).every((p) => Number.isFinite(p.x + p.y + p.z) && p.length() < 0.3), `${cut} under ${hat}`);
  }
  const top = (cut, hat) => Math.max(...pts(G.hair(cut, hat)).map((p) => p.y));
  assert.ok(top('afro', null) > top('short', null) + 0.04, 'an afro stands up'); for (const cut of Object.keys(HAIR)) assert.ok(top(cut, 'beanie') < 0.148, `${cut} lies flat under a beanie`);
  assert.ok(Math.min(...pts(G.hair('long')).map((p) => p.y)) < -0.15, 'long hair is long');
  for (const g of SELF.filter((x) => x.slot === 'hair')) assert.ok(g.cut === 'none' || HAIR[g.cut], g.id);
});

test('the skin, hair and hair colour you pick are the ones drawn, saved, and sent to friends', () => {
  const p = new Progress(freshProgress());
  for (const slot of BODY) { assert.ok(!SLOTS.includes(slot)); assert.ok(gearById(DEFAULT_LOOK[slot]).slot === slot); for (const g of SELF.filter((x) => x.slot === slot)) assert.ok(p.unlocked(g), `${g.id} is free`); }
  assert.equal(new Set([...GEAR, ...SELF].map((g) => g.id)).size, GEAR.length + SELF.length);
  for (const id of ['skin-7', 'hair-long', 'dye-blond']) assert.ok(p.equip(id));
  const sk = buildSkater(), F = fuse(sk.root); sk.setGear(p.look());
  const T = sk.root.userData.tones, uv = F.caster.geometry.attributes.uv;
  assert.equal(T.get('skin'), 0x6a3f28); assert.equal(T.get('hair'), 0xd9b46a); assert.equal(T.get('ink'), 0x15151a, 'the grip stays black');
  for (const [part, tone] of [['hair', 'hair'], ['skull', 'skin'], ['brows', 'hair'], ['whites', 'pale'], ['sole', 'pale'], ['neck', 'skin']]) { const q = F.parts.find((x) => x.o.geometry === (part === 'hair' ? G.hair('long', 'beanie') : G[part]())); assert.ok(q, part); for (let i = 0; i < q.n; i++) assert.equal(Math.floor(uv.getX(q.at + i) * 4), TONE[tone], part); }
  sk.root.updateMatrixWorld(true); assert.equal(sk.parts.hair.geometry, G.hair('long', 'beanie'));
  sk.setGear({ hair: gearById('hair-none') }); assert.equal(sk.parts.hair.visible, false, 'shaved');
  // your account and your public page keep them; anything unknown is the usual
  const m = mergeProgress(p.d, freshProgress()); assert.equal(m.look.hair, 'hair-long');
  assert.deepEqual(BODY.map((k) => lookOf(cardFrom(p.d))[k].id), ['skin-7', 'hair-long', 'dye-blond']);
  assert.equal(lookOf(cardFrom({ ...p.d, look: { skin: 'deck-lime', hair: 'nope' } })).skin.id, DEFAULT_LOOK.skin);
});

const facing = (sk) => { sk.root.updateMatrixWorld(true); return new THREE.Vector3(1, 0, 0).transformDirection(sk.parts.head.matrixWorld); };
const deg = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.dot(b)))) * 180 / Math.PI;
test('the face looks down the road: rolling, fakie, pushing and on foot; standing still it faces across the board', () => {
  const go = (s, sec = 2) => { const sk = buildSkater(); for (let i = 0; i < sec * 60; i++) { s.time += 1 / 60; sk.update(s, 1 / 60, world); } return facing(sk); };
  const F = new THREE.Vector3(0, 0, 1), B = new THREE.Vector3(0, 0, -1);
  for (const [name, s, to, tol] of [['rolling', state(), F, 25], ['fakie', state({ switchStance: true, vel: { x: 0, y: 0, z: -6 } }), B, 30], ['pushing', state({ pushPhase: 0.2 }), F, 25], ['walking', state({ walk: { v: 2 }, vel: { x: 0, y: 0, z: 2 } }), F, 20], ['crouched', state({ crouch: 1 }), F, 30]]) {
    const d = deg(go(s), to); assert.ok(d < tol, `${name}: ${d.toFixed(0)}° off`);
  }
  assert.ok(deg(go(state({ vel: { x: 0, y: 0, z: 0 } })), new THREE.Vector3(1, 0, 0)) < 15, 'at rest');
  const yawed = go(state({ yaw: 1, vel: { x: 6 * Math.sin(1), y: 0, z: 6 * Math.cos(1) } })); assert.ok(deg(yawed, new THREE.Vector3(Math.sin(1), 0, Math.cos(1))) < 25, 'whichever way you roll');
  assert.ok(go(state({ grounded: false, grab: { name: 'Indy' }, vel: { x: 0, y: 1, z: 6 } })).y < -0.2, 'an eye on the board in a grab');
});

test('a head turns on a neck: never past it, never faster than HEAD_V, never a jerk', () => {
  for (const body of [-2, -1, 0, 1, 2]) for (const dir of [-1, 1]) assert.ok(Math.abs(lookYaw(body, dir, 1)) <= NECK);
  assert.ok(lookYaw(0.4, 1, 0) === 0, 'at rest it looks straight ahead');
  for (const fps of [30, 60, 144]) {
    const sk = buildSkater(), s = state(), q = sk.parts.head.quaternion, was = new THREE.Quaternion(), dt = 1 / fps; let top = 0, v0 = 0, acc = 0;
    for (let i = 0; i < 8 * fps; i++) {
      const t = i / fps; s.time += dt; s.switchStance = t > 2 && t < 4; s.vel.z = s.switchStance ? -6 : t > 6 ? 0 : 6; s.pushPhase = t > 4 && t < 5.2 ? ((t - 4) / 0.62) % 1 : 0;
      sk.update(s, dt, world); if (i > 1) { const v = q.angleTo(was) / dt; top = Math.max(top, v); acc = Math.max(acc, Math.abs(v - v0) / dt); v0 = v; } was.copy(q);
    }
    assert.ok(top > 1 && top < HEAD_V + 2.5, `${fps} fps: ${top.toFixed(1)} rad/s`); assert.ok(acc < HEAD_A * 3.5, `${fps} fps: ${acc.toFixed(0)} rad/s²`);
  }
});

test('no more draws than before, and few enough points to write every frame', () => {
  const sk = buildSkater(), F = fuse(sk.root);
  assert.equal(F.meshes.length, 9, 'skin, hair, eyes, laces and grip in one');
  const shown = F.parts.filter((p) => { for (let o = p.o; o && o !== sk.root; o = o.parent) if (!o.visible) return false; return true; }).reduce((a, p) => a + p.n, 0);
  assert.ok(shown < 10000, `${shown} points`);   // (9,700 take 0.09 ms to write, 4,400 took 0.05)
});
