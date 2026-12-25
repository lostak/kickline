// Flatland (flatland.js) and jumping onto the board (walk.js caveman): what every button does in a manual, how
// long a person can keep it up, what it pays, and how the rider really stands for each trick.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { buildSkater } from '../src/render.js';
import { createWorld } from '../src/world.js';
import { createSkater, emptyInput, step } from '../src/physics.js';
import { walkStep, startWalk, endWalk } from '../src/walk.js';
import { FLAT, FLAT_POSE, flatMove, poseNamed } from '../src/flatland.js';
import { FLATS, MANUALS, PIVOT, CAVEMAN, ACID_DROP, scoreAir, scoreHold, ComboTracker, inBook } from '../src/tricks.js';

const W = createWorld(), DT = 1 / 120;
const rand = Math.random; const seeded = (n) => { Math.random = () => { n = (n * 16807) % 2147483647; return n / 2147483647; }; };
// skate a script on the open flat: what is held and pressed at each time; `hands`: somebody keeping their balance
function run(script, { secs = 6, speed = 6, hands = true, seed = 7 } = {}) {
  seeded(seed); const s = createSkater(W, { x: 0, z: 60, yaw: 0, speed }), evs = []; let trail = [];
  try {
    for (let i = 0; i < secs * 120; i++) {
      const t = i * DT, inp = { ...emptyInput(), ...script(t, s, (at) => Math.abs(t - at) < DT / 2) };
      // (they see the balance bar a tenth of a second late, which is about what a person does)
      trail.push(s.manual ? s.manual.bal : 0); const seen = trail[Math.max(0, trail.length - 13)];
      if (hands && s.manual) { inp.push = seen > 0.06; inp.brake = seen < -0.06; }
      for (const e of step(W, s, inp, DT)) evs.push({ ...e, at: t });
      if (s.bail > 0) break;
    }
  } finally { Math.random = rand; }
  return { s, evs, names: evs.filter((e) => e.type === 'manualStart').map((e) => e.name), ends: evs.filter((e) => e.type === 'manualEnd') };
}
const manual = (t, on) => ({ grab: t > 0.1, press: on(0.108333) ? 'grab' : null });

test('every direction with SPECIAL is its own trick, FLIP swaps ends, GRAB goes back, and nothing changes into itself', () => {
  for (const [dir, p] of Object.entries(FLATS)) {
    const r = run((t, s, on) => { const m = manual(t, on); if (on(1)) Object.assign(m, { press: 'special', dir }); if (t > 1.9) m.grab = false; return m; }, { secs: 2.5 });
    assert.deepEqual(r.names, ['Manual', p.name]); assert.deepEqual(r.ends.map((e) => [e.name, e.clean, e.flat, e.link]), [['Manual', true, false, 0], [p.name, true, true, 1]]); assert.ok(Math.abs(r.ends[1].time - 0.9) < 0.03, `${p.name} held ${r.ends[1].time}`); assert.ok(FLAT_POSE[p.name], `${p.name} is drawn`); assert.deepEqual(inBook(p.name), [p.name]);
    assert.equal(flatMove(p.name, 'special', dir), null);
  }
  assert.equal(flatMove('Manual', 'flip', 'n').to, MANUALS.u); assert.equal(flatMove('Nose Manual', 'flip', 'n').to, MANUALS.n); assert.equal(flatMove('Casper', 'grab', 'n').to, MANUALS.n); assert.equal(flatMove('Casper', 'grab', 'u').to, MANUALS.u); assert.equal(flatMove('Manual', 'grab', 'n'), null); assert.equal(flatMove('Manual', 'shove', 'n').pivot, PIVOT);
  assert.equal(poseNamed('Manual'), null); assert.equal(poseNamed('Casper'), FLATS.u);
});

test('a press that comes too soon waits its turn; buttons in a manual never leave a flip waiting for the next ollie', () => {
  const r = run((t, s, on) => { const m = manual(t, on); if (on(0.2)) m.press = 'special'; if (on(0.6)) m.press = 'shove'; return m; }, { secs: 1.5 }), st = r.evs.filter((e) => e.type === 'manualStart');
  assert.ok(Math.abs(st[1].at - st[0].at - FLAT.gap) < 0.02, `${st[1].at - st[0].at}`); assert.ok(!r.s.flipBuf);
  // ...but loading the ollie first and then pressing FLIP is still a flip out of the manual
  const o = run((t, s, on) => ({ ...manual(t, on), ollie: t > 0.8 && t < 1.1, press: on(0.108333) ? 'grab' : on(1) ? 'flip' : null }), { secs: 2.2 });
  assert.deepEqual(o.names, ['Manual']); assert.deepEqual(o.evs.find((e) => e.type === 'land').air.flips, ['Kickflip']);
});

test('a thumb has time to get from GRAB to POSE, and none of that time counts', () => {
  const hop = (gap) => run((t, s, on) => ({ grab: t > 0.1 && t < 1, press: on(0.108333) ? 'grab' : on(Math.round((1 + gap) * 120) / 120) ? 'special' : null, special: t >= 1 + gap && t < 2 }), { secs: 2.6 });
  const a = hop(0.2); assert.deepEqual(a.names, ['Manual', 'One-Foot Manual']); assert.ok(Math.abs(a.ends[0].time - 0.9) < 0.03, `${a.ends[0].time}`); assert.ok(a.s.bail <= 0);
  const b = hop(FLAT.grace + 0.1); assert.deepEqual(b.names, ['Manual']); assert.equal(b.ends.length, 1); assert.ok(Math.abs(b.ends[0].time - 0.9) < 0.03);
  // tapping PIVOT with the same thumb: there and back again
  const c = run((t, s, on) => ({ grab: (t > 0.1 && t < 1) || t > 1.6, press: on(0.108333) || on(1.608333) ? 'grab' : on(1.15) ? 'shove' : null }), { secs: 2.4 });
  assert.equal(c.evs.filter((e) => e.type === 'pivot').length, 1); assert.equal(c.ends.length, 0); assert.equal(c.s.manual.name, 'Manual');
});

test('a pivot turns you round and you roll on at the same speed, switch; two bring you back', () => {
  const one = run((t, s, on) => { const m = manual(t, on); if (on(1)) m.press = 'shove'; return m; }, { secs: 1.2 }), none = run((t, s, on) => manual(t, on), { secs: 1.2 });
  assert.ok(Math.abs(Math.abs(one.s.yaw) - Math.PI) < 1e-6); assert.equal(one.s.switchStance, true); assert.equal(none.s.switchStance, false); const v = (r) => Math.hypot(r.s.vel.x, r.s.vel.z); assert.ok(Math.abs(v(one) - v(none)) < 0.02, `${v(one)} ${v(none)}`); assert.ok(one.s.vel.z > 4, 'still going the way you were');
  const two = run((t, s, on) => { const m = manual(t, on); if (on(0.7) || on(1)) m.press = 'shove'; return m; }, { secs: 1.2 }); assert.ok(Math.abs(two.s.yaw) < 1e-6); assert.equal(two.s.switchStance, false);
});

test('poses that scrape slow you down, to a walk and no further; the others roll', () => {
  const at = (dir, secs) => { const r = run((t, s, on) => { const m = manual(t, on); if (on(0.6)) Object.assign(m, { press: 'special', dir }); return m; }, { secs, speed: 4 }); return Math.hypot(r.s.vel.x, r.s.vel.z); };
  assert.ok(at('u', 1.6) < at('n', 1.6) - 1.2); assert.ok(Math.abs(at('l', 1.6) - at('n', 1.6)) < 0.05); const slow = at('d', 3.2); assert.ok(slow > 0.9 && slow <= FLAT.slow + 0.05, `${slow}`);
});

test('a person can hold any of them for a good while; without balance they all end in a fall; a long run gets harder', () => {
  for (const [dir, p] of Object.entries(FLATS)) {
    const does = (t, s, on) => { const m = manual(t, on); if (on(0.6)) Object.assign(m, { press: 'special', dir }); return m; };
    for (const seed of [3, 11, 29]) { const r = run(does, { secs: 3.1, seed }); assert.ok(r.s.bail <= 0 && r.s.manual && r.s.manual.t > 2.4, `${p.name}, seed ${seed}: ${JSON.stringify(r.s.manual)}`); const f = run(does, { secs: 9, seed, hands: false }); assert.ok(f.s.bail > 0, `${p.name} needs balancing`); if (f.names.length > 1) assert.match(f.evs.find((e) => e.type === 'bail').reason, new RegExp(p.name, 'i')); }
  }
  // the same hands, changing trick every half second, against only holding one
  const long = (every) => run((t, s, on) => { const m = manual(t, on), k = Math.round((t - 0.6) / every); if (t > 0.5 && k >= 0 && on(Math.round((0.6 + k * every) * 120) / 120)) Object.assign(m, { press: 'special', dir: 'nudlr'[k % 5] }); return m; }, { secs: 40 }).evs.find((e) => e.type === 'bail');
  const busy = long(0.5), calm = long(1e6); assert.ok(busy, 'going round and round ends'); assert.ok(busy.at > 3, `but not at once: ${busy.at}`); assert.ok(!calm || calm.at > busy.at + 1, `${calm && calm.at} against ${busy.at}`);
});

test('it pays like the rest of the book, and a combo takes each of them once', () => {
  const c = new ComboTracker(), add = (n) => c.add(scoreHold(n, 1, 500), { once: true }); assert.ok(add('Casper')); assert.ok(add('Handstand')); assert.equal(add('Casper'), null); assert.equal(c.mult, 2); assert.equal(c.value, 1800 * 2); c.bank(); assert.ok(add('Casper'), 'the next combo takes it again');
  const p = Object.values(FLATS).map((f) => f.pts); assert.ok(Math.min(...p) > MANUALS.u.pts && FLATS.l.pts === Math.max(...p), 'worth more than a manual, the handstand most');
});

// ---- on foot
function hopOn({ from = { x: 0, z: 60, yaw: 0 }, again = 0.2, by = 'space', world = W, press = () => ({}) } = {}) {
  const s = createSkater(world, { ...from, speed: 3 }), evs = []; assert.ok(startWalk(world, s)); let t = 0, hop = null;
  for (let i = 0; i < 600; i++, t += DT) {
    const up = s.walk && s.walk.air; if (up && hop === null) hop = t;
    const go = hop !== null && t - hop > again && s.walk && s.walk.air, inp = { ...emptyInput(), push: !!s.walk, slide: !!s.walk, ollie: s.walk ? (hop === null ? !!from.hop && t > 0.8 : by === 'space' && go) : false, ...(s.walk ? {} : press(s)) };
    if (go && by === 'ride') { assert.ok(endWalk(world, s)); evs.push({ type: 'caveman' }); }
    evs.push(...(s.walk ? walkStep(world, s, inp, DT) : step(world, s, inp, DT))); if (evs.some((e) => e.type === 'land' || e.type === 'bail' || e.type === 'grindStart')) break;
  }
  return { s, evs, land: evs.find((e) => e.type === 'land') };
}

test('caveman: hop, then hop again in the air, and you land rolling on your board; RIDE does the same', () => {
  for (const by of ['space', 'ride']) {
    const r = hopOn({ from: { x: 0, z: 60, yaw: 0, hop: true }, by }); assert.equal(r.evs.filter((e) => e.type === 'caveman').length, 1); assert.ok(r.land && !r.s.walk && r.s.grounded && r.s.bail <= 0, JSON.stringify(r.evs.map((e) => e.type)));
    assert.ok(Math.hypot(r.s.vel.x, r.s.vel.z) > 2.5); const k = scoreAir(r.land.air, r.land.height, ''); assert.equal(k.name, 'Caveman'); assert.ok(k.points >= CAVEMAN.pts && k.points < CAVEMAN.pts + 60, `${k.points}`);
  }
  const f = hopOn({ from: { x: 0, z: 60, yaw: 0, hop: true }, again: 0.02, press: (s) => ({ press: s.air && !s.flip && !s.air.flips.length ? 'shove' : null }) }); assert.equal(scoreAir(f.land.air, f.land.height, '').name, 'Caveman Pop Shove-it'); assert.deepEqual(inBook('Caveman Pop Shove-it').sort(), ['Caveman', 'Pop Shove-it']);
});

test('off something high it is an acid drop; hopping on foot and landing on foot is neither', () => {
  const ledge = { ...W, height: (x, z) => (z < 62 ? 2 : 0), normal: () => ({ x: 0, y: 1, z: 0 }), rails: [], size: 400, near: undefined };
  const r = hopOn({ world: Object.assign(Object.create(W), ledge), from: { x: 0, z: 58, yaw: 0 }, again: 0.05 }); assert.ok(r.land, JSON.stringify(r.evs.map((e) => e.type))); assert.ok(r.land.air.startY - r.land.air.endY > 1.9); const k = scoreAir(r.land.air, r.land.height, ''); assert.equal(k.name, 'Acid Drop'); assert.ok(k.points >= ACID_DROP.pts);
  const n = hopOn({ from: { x: 0, z: 60, yaw: 0, hop: true }, again: 99 }); assert.ok(n.s.walk && !n.land && !n.evs.some((e) => e.type === 'caveman'));
});

// ---- how it looks
const wp = (o) => o.getWorldPosition(new THREE.Vector3());
const flat = { height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }), size: 99 };
function rider(name) { const sk = buildSkater(), s = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 3 }, yaw: 0, grounded: true, time: 0, crouch: 0, bail: 0, manual: null }; const go = (n, each) => { for (let i = 0; i < n; i++) { s.time += 1 / 60; sk.update(s, 1 / 60, flat); sk.root.updateMatrixWorld(true); if (each) each(); } }; go(30); if (name) s.manual = { name, bal: 0 }; return { sk, s, go, P: sk.parts }; }
const lowest = (o) => new THREE.Box3().setFromObject(o, true).min.y;

test('each one is stood right: nothing through the ground, feet and hands where they should be', () => {
  for (const name of Object.keys(FLAT_POSE)) {
    const { go, P } = rider(name); go(70); const up = new THREE.Vector3(0, 1, 0).applyQuaternion(P.board.getWorldQuaternion(new THREE.Quaternion())), low = lowest(P.board), feet = P.legs.map((l) => wp(l.foot)), head = P.head ? wp(P.head) : null, hip = wp(P.legs[0].hip).y;
    assert.ok(low > -0.03 && low < 0.035, `${name}: the board is on the ground, not in it (${low.toFixed(3)})`); for (const f of feet) assert.ok(f.y > 0.03, `${name}: ${f.y}`);
    if (name === 'Casper') { assert.ok(up.y < -0.85, 'upside down'); assert.ok(feet[1].y < wp(P.board).y && feet[1].z > 0.1, 'the front foot under the nose'); }
    if (name === 'Railstand') { assert.ok(Math.abs(up.y) < 0.05, 'on its edge'); for (const f of feet) assert.ok(f.y > 0.2 && f.y < 0.3); }
    if (name === 'One-Foot Manual') { assert.ok(feet[1].y > 0.35 && feet[1].y > feet[0].y + 0.25); assert.ok(up.y > 0.9); }
    if (name === 'Handstand') { for (const a of P.arms) { const h = wp(a.userData.hand); assert.ok(h.y > 0.08 && h.y < 0.24 && Math.abs(h.x) < 0.1 && Math.abs(Math.abs(h.z) - 0.24) < 0.06, `hand on the deck: ${h.x.toFixed(2)} ${h.y.toFixed(2)} ${h.z.toFixed(2)}`); } for (const f of feet) assert.ok(f.y > hip + 0.55, `feet up: ${f.y} over ${hip}`); if (head) assert.ok(head.y > 0.3 && head.y < hip); }
    else assert.ok(hip > 0.6, `${name}: standing (${hip})`);
  }
});

test('from any of them to any other, and out again, it moves and never jumps', () => {
  const N = Object.keys(FLAT_POSE); let worst = 0, who = '';
  for (const a of N) for (const b of [...N.filter((n) => n !== a), null]) {
    const { s, go, P } = rider(a); go(50); const parts = [P.legs[0].foot, P.legs[1].foot, P.legs[0].hip, P.arms[0].userData.hand, P.arms[1].userData.hand, P.board]; let was = parts.map(wp);
    s.manual = b && { name: b, bal: 0 }; go(60, () => { const now = parts.map(wp); now.forEach((p, i) => { const d = p.distanceTo(was[i]); if (d > worst) { worst = d; who = `${a} to ${b}, part ${i}`; } }); was = now; });
    if (!b) { assert.ok(Math.abs(P.board.rotation.z) < 0.01 && Math.abs(P.board.rotation.x) < 0.01, `${a}: the board comes back flat`); assert.ok(P.legs.every((l) => Math.abs(wp(l.foot).y - 0.115) < 0.05), `${a}: feet back on it`); }
  }
  assert.ok(worst < 0.34, `${worst.toFixed(2)} m in a sixtieth (${who})`);
});
