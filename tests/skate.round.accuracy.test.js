// The skating round of Dec 25 2026: every trick pays what the book says, handplants, foot jumps, frontside and
// backside, and the trick book that ticks itself off.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import * as T from '../src/tricks.js';
import { createWorld } from '../src/world.js';
import { createSkater, step, emptyInput, G, grindSide, SIDE_MIN } from '../src/physics.js';
import { buildSkater } from '../src/render.js';
import { Progress, ACHIEVEMENTS, GEAR, mergeProgress, freshProgress } from '../src/progress.js';
import { trickKey } from '../src/net/skate.js';
import { trickMatches } from '../src/daily.js';

const DT = 1 / 120, air = (o) => ({ t: 0.5, spin: 0, flips: [], grabs: [], popped: true, vert: false, ...o });

test('every flip in the book pays its price, the twelve big ones too (they all paid 400)', () => {
  const book = T.moveBook(), specs = [...Object.values(T.FLIPS), ...Object.values(T.FLIPS_DIAG)].flatMap((g) => Object.values(g)); assert.equal(specs.length, 27);
  for (const f of specs) { assert.equal(T.scoreAir(air({ flips: [f.name] }), 0.5).points, f.pts, f.name); assert.equal(book.find((r) => r.name === f.name).pts, f.pts); }
  assert.equal(T.scoreAir(air({ flips: ['Gazelle Flip', 'Gazelle Flip'] }), 0.5).points, 1750 + 1750 * 1.6);
});

// up the quarter pipe of Harbor Plaza until the lip trick starts, hold it, let go
function lip(dir, diag, hold = 1) {
  const w = createWorld(), s = createSkater(w, { x: 8, z: 0, yaw: Math.PI / 2, speed: 11.5 }), ev = []; let from = 0, yaw = null, up = null;
  for (let t = 0; t < 6 && !ev.some((e) => e.type === 'lipEnd'); t += DT) {
    const go = s.air && s.air.vert && s.vel.y < 2, i = { ...emptyInput(), dir, diag, special: !!s.lip ? t - from < hold : go, press: go && !s.lip ? 'special' : null }, was = s.yaw, had = !!s.lip;
    ev.push(...step(w, s, i, DT)); if (s.lip && !had) { from = t; yaw = was; up = s.yaw; }
  }
  return { w, s, ev, yaw, up, start: ev.find((e) => e.type === 'lipStart'), end: ev.find((e) => e.type === 'lipEnd') };
}
test('two directions and I at the coping: the four handplants, held as long as you hold; one direction keeps the old stalls', () => {
  for (const k of T.DIAGS) {
    const r = lip('u', k); assert.ok(r.start, `${k}: got to the lip`); assert.equal(r.start.name, T.PLANTS[k].name); assert.ok(Math.abs(r.end.time - 1) < 0.05, `${r.end.time}`); assert.equal(r.end.pts, T.PLANTS[k].pts);
    assert.ok(T.isPlant(r.start.name)); assert.ok(Math.abs(Math.abs(Math.atan2(Math.sin(r.up - r.yaw), Math.cos(r.up - r.yaw))) - Math.PI) < 1e-6, 'turned back toward the ramp');
  }
  assert.equal(lip('n', null).start.name, 'Rock to Fakie'); assert.equal(lip('d', null).start.name, 'Tail Stall'); assert.equal(lip('r', null).start.name, 'Blunt to Fakie');
  // and you roll away from it: down the ramp, on your board
  const { w, s } = lip('u', 'ul', 0.5); let bail = false; for (let t = 0; t < 2; t += DT) bail = step(w, s, emptyInput(), DT).some((e) => e.type === 'bail') || bail;
  assert.ok(!bail && s.grounded && Math.hypot(s.vel.x, s.vel.z) > 1, 'rides out');
});

const flat = { size: 1000, rails: [], height: () => -3, normal: () => ({ x: 0, y: 1, z: 0 }) };
function pose(name, secs, after = 0) {
  const k = buildSkater(), s = { pos: { x: 3, y: 2, z: 5 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0.7, grounded: false, time: 0, crouch: 0.5, bail: 0, air: { t: 1, spin: 0, flips: [], grabs: [] } }, P = [];
  const run = (n) => { for (let i = 0; i < n * 60; i++) { s.time += 1 / 60; k.update(s, 1 / 60, flat); k.root.updateMatrixWorld(true); P.push(k.parts.board.getWorldPosition(new THREE.Vector3())); } };
  run(0.3); s.air = null; s.lip = { name }; s.yaw += T.TURNED.has(name) ? Math.PI : 0; run(secs); if (after) { s.lip = null; s.air = { t: 0, spin: 0, flips: [], grabs: [] }; run(after); }
  const at = (o) => o.getWorldPosition(new THREE.Vector3()).sub(new THREE.Vector3(3, 2, 5)); return { k, P, at, hands: k.parts.arms.map((a) => at(a.userData.hand)), board: at(k.parts.board), hips: at(k.parts.legs[0].hip) };
}
test('handplants: the hand is on the coping, the feet and the board above the head, the other hand by the board; and all smooth', () => {
  for (const { name } of Object.values(T.PLANTS)) {
    const r = pose(name, 1.2), d = r.hands.map((h) => Math.hypot(h.x, h.y - 0.04, h.z)).sort((a, b) => a - b);
    if (name === 'Ho-Ho') assert.ok(d[1] < 0.3 && Math.abs(r.hands[0].y - r.hands[1].y) < 0.12, `both hands down: ${d}`); else assert.ok(d[0] < 0.02, `${name}: hand ${d[0]} m from the lip`);
    assert.ok(r.board.y > r.hips.y + 0.05 && r.board.y > 0.8, `${name}: board at ${r.board.y}, hips at ${r.hips.y}`);
    if (name !== 'Ho-Ho') assert.ok(Math.min(...r.hands.map((h) => h.distanceTo(r.board))) < 0.62, `${name}: a hand by the board`);
    const e = pose(name, 0.8, 0.6); assert.ok(e.hips.y > e.board.y + 0.3, `${name}: right way up again`); assert.ok(Math.hypot(e.k.parts.tilt.position.x, e.k.parts.tilt.position.y, e.k.parts.tilt.position.z) < 1e-6);
    for (let i = 1; i < e.P.length; i++) assert.ok(e.P[i].distanceTo(e.P[i - 1]) < 0.34, `${name}: the board jumps ${e.P[i].distanceTo(e.P[i - 1])} m in a frame`);
  }
  // the stalls are told apart by how the board sits
  const sit = (n) => pose(n, 1).k.parts.board.rotation.x; assert.ok(sit('Blunt to Fakie') < -0.9); assert.ok(sit('Tail Stall') < -0.05 && sit('Nose Stall') > 0.05);
});

const ground = { size: 1000, rails: [], height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }) };
function jump(dir) {
  const s = createSkater(ground, { x: 0, z: 0, yaw: 0, speed: 5 }); let vy = null, land = null;
  for (let i = 0; i < 260 && !land; i++) { const ev = step(ground, s, { ...emptyInput(), dir: dir || 'n', brake: dir === 'd', ollie: i < 40, grab: !!dir && i >= 10 && i < 42, press: dir && i === 10 ? 'grab' : null }, DT); if (!s.grounded && vy === null) vy = s.vel.y + G * DT; land = ev.find((e) => e.type === 'land') || land; }
  return { vy, name: T.scoreAir(land.air, 0.8).name };
}
test('the three foot jumps: the direction picks the foot, each pops as much more as it says, named and paid', () => {
  const base = jump(null).vy; for (const [d, name] of [['n', 'Boneless'], ['u', 'No Comply'], ['d', 'Fastplant']]) { const j = jump(d); assert.equal(j.name, name); assert.equal(T.scoreAir(air({ boneless: true, plant: d }), 0.5).points, T.FOOTJUMPS[d].pts); assert.ok(Math.abs(j.vy - base - T.FOOTJUMPS[d].pop) < 1e-9, `${name}: ${j.vy - base}`); }
  assert.equal(T.scoreAir(air({ boneless: true, plant: 'u', spin: Math.PI }), 0.5).name, 'No Comply FS 180');
});

test('frontside when the rail is in front of your chest, backside when it is behind you, neither straight along it', () => {
  // rolling +z the chest faces +x. The rail runs along z
  const d = { x: 0, y: 0, z: 1 }, side = (x, yaw = 0, dir = d) => grindSide({ from: { x: 0, z: 0, yaw } }, { x, y: 0, z: 4 }, dir);
  assert.equal(side(1), 'FS'); assert.equal(side(-1), 'BS'); assert.equal(side(SIDE_MIN / 2), ''); assert.equal(side(1, Math.PI), 'BS', 'rolling fakie your chest is the other way');
  assert.equal(side(1, 0, { x: 0, y: 0, z: -1 }), 'FS', 'whichever way the rail was drawn'); assert.equal(grindSide(null, { x: 1, z: 1 }, d), '');
  // for real: ollie at a rail from each side
  for (const [x, want] of [[-1.1, 'FS'], [1.1, 'BS']]) {
    const w = { ...ground, rails: [{ id: 0, kind: 'rail', pts: [[0, 0.5, 0], [0, 0.5, 14]] }] }, a = Math.atan2(-x, 4.5), s = createSkater(w, { x, z: -3, yaw: a, speed: 7 }); let g = null;
    for (let i = 0; i < 200 && !g; i++) g = step(w, s, { ...emptyInput(), ollie: i < 25 }, DT).find((e) => e.type === 'grindStart');
    assert.ok(g, 'on the rail'); assert.equal(g.side, want); assert.equal(T.sided(g.name, g.side), `${want} 50-50 Grind`);
  }
  // goals, S.K.A.T.E. and coping names read as before
  assert.ok(trickMatches('FS 50-50 Grind', '50-50 Grind', 0) && trickMatches('BS Boardslide', 'slide', 0)); assert.equal(trickKey('FS Nosegrind'), trickKey('Nosegrind')); assert.equal(T.sided('Coping 50-50 Grind', 'FS'), 'Coping 50-50 Grind');
});

test('the trick book: every trick in it can be ticked off, by its own name and no other; once each, kept, merged', () => {
  const K = T.bookNames(); assert.equal(K.length, 69); assert.equal(new Set(K).size, 69); for (const k of K) assert.deepEqual(T.inBook(k), [k]);
  const has = (n, ...w) => assert.deepEqual(T.inBook(n).sort(), w.sort(), n);
  has('FS 180 Varial Kickflip Indy', 'Varial Kickflip', 'Indy'); has('Double Kickflip', 'Kickflip'); has('Tre Flip 540', 'Tre Flip 540'); has('Nollie Heelflip', 'Nollie', 'Heelflip'); has('Coping Nosegrind', 'Nosegrind');
  has('No Comply BS 180', 'No Comply'); has('Ollie'); has('Half Cab'); has('BS Nose Manual', 'Nose Manual'); has('Fakie Inward Heelflip', 'Inward Heelflip'); has('360 Inward Heelflip', '360 Inward Heelflip');
  const p = new Progress(null); assert.deepEqual(p.learn('Kickflip Indy').sort(), ['Indy', 'Kickflip']); assert.deepEqual(p.learn('Fakie Kickflip'), []); assert.equal(p.stat('book'), 2); assert.equal(p.xp, 50);
  const q = new Progress(null); q.learn('Heelflip'); assert.deepEqual(Object.keys(mergeProgress(p.d, q.d).book).sort(), ['Heelflip', 'Indy', 'Kickflip']); assert.deepEqual(mergeProgress(freshProgress(), { xp: 5 }).book, {}, 'an old save has none');
  for (const k of K) p.learn(k); p.over('Down 7 stairs'); p.over('Up 3 stairs'); p.over('Over a moving car'); const got = p.check().map((a) => a.id); for (const id of ['book-20', 'book-45', 'book-69', 'stairs-7', 'cars-1']) assert.ok(got.includes(id), id); assert.ok(!got.includes('stairs-12')); assert.equal(p.stat('overs'), 3); assert.equal(p.stat('bestStairs'), 7);
  assert.equal(ACHIEVEMENTS.find((a) => a.id === 'book-69').goal, K.length); for (const a of ACHIEVEMENTS) if (a.gear) assert.equal(GEAR.find((g) => g.id === a.gear)?.unlock.ach, a.id, a.id);
});
