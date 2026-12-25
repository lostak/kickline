// Natas spins (natas.js, physics.js): what there is to spin on is what stands there, landing on it from any side
// starts one, the turning is counted right, and you leave the way you face when you pop. Never two goes in one air.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NATAS, POST_ID, postsIn, postNear, postPull, startRate, startSide, natasName, isNatas } from '../src/natas.js';
import { createSkater, step, emptyInput, forward, wrapAngle, GRIND } from '../src/physics.js';
import { polyFeature } from '../src/world.js';
import { createCity } from '../src/citystreets.js';
import { inBook, moveBook, scoreGrind, NATAS_SPIN } from '../src/tricks.js';
import { ChaseCam } from '../src/camera.js';
import { ComboTracker } from '../src/tricks.js';

const square = (x, z, r, h, kind = 'furniture', more = {}) => Object.assign(polyFeature([{ x: x - r, z: z - r }, { x: x + r, z: z - r }, { x: x + r, z: z + r }, { x: x - r, z: z + r }], h, kind), more);
const place = (features) => ({ size: 200, features, rails: [], spots: [], spotAt: () => null, normal: () => ({ x: 0, y: 1, z: 0 }), height: (x, z) => Math.max(0, ...features.filter((f) => x > f.bx0 && x < f.bx1 && z > f.bz0 && z < f.bz1).map((f) => f.h)) });
const hydrant = place([square(0, 0, 0.16, 0.8)]);
// roll at it from `back` metres off, on the bearing yaw, `side` metres to one side; ollie so you come down on it
function goAt(W, { yaw = 0, side = 0, speed = 6, steer = () => 0, pop = 0.86, n = 900, off = 1e9, spin = 0 } = {}) {
  const f = forward(yaw), s = createSkater(W, { x: -f.x * 10 + f.z * side, z: -f.z * 10 - f.x * side, yaw, speed }), ev = []; let on = null, left = null, most = 0;
  for (let i = 0; i < n; i++) {
    const d = -(s.pos.x * f.x + s.pos.z * f.z), g = s.grind && s.grind.post ? s.grind : null; if (g) { on = on || { ...g, yaw: s.yaw, i }; most = Math.max(most, g.turn); }
    const hold = on ? !!g && g.time > off - 0.1 && g.time < off : d > pop * Math.hypot(s.vel.x, s.vel.z), was = s.yaw, e = step(W, s, { ...emptyInput(), ollie: hold, steer: g ? steer(g) : s.grounded ? 0 : spin }, 1 / 120);
    for (const q of e) ev.push({ ...q, i }); if (on && !left && !s.grind) left = { i, yaw: was, vel: { ...s.vel }, popped: !!(s.air && s.air.popped) };
    if (left && (s.grounded || s.bail > 0) && i > left.i + 200) break;
  }
  return { s, ev, on, left, most };
}
const keep = (g) => Math.max(-1, Math.min(1, g.bal * 6));                         // somebody who can balance

test('what there is to spin on: hydrants and trash cans of the city, not poles, cars, tubs, benches or walls', () => {
  const W = place([square(0, 0, 0.16, 0.8), square(5, 5, 0.3, 0.95), square(10, 0, 0.14, 6, 'pole'), square(20, 0, 0.9, 0.9), square(30, 0, 0.3, 0.62, 'furniture', { thing: 'tub' }), square(40, 0, 0.3, 0.9, 'building'), square(50, 0, 0.2, 0.2), square(60, 0, 0.2, 1.6)]);
  assert.deepEqual([...postsIn(W).values()].flat().map((p) => p.x).sort((a, b) => a - b), [0, 5]); assert.equal(postNear(W, 0.3, 0.3).x, 0); assert.equal(postNear(W, 0.6, 0.6), null); assert.equal(postNear(W, 5.2, 4.8).x, 5); assert.equal(postNear(place([]), 0, 0), null);
  // on the border between two squares of the list as well
  const B = place([square(7.95, -0.05, 0.16, 0.8)]); for (const [x, z] of [[8.3, 0.2], [7.7, 0.3], [8.2, -0.3]]) assert.ok(postNear(B, x, z), `${x},${z}`);
  const L = createCity(), P = [...postsIn(L.world).values()].flat(), H = L.town.furniture.hydrants; assert.ok(H.length > 10 && P.length >= H.length); for (const h of H) { const p = postNear(L.world, h.x + 0.2, h.z - 0.2); assert.ok(p && Math.hypot(p.x - h.x, p.z - h.z) < 1e-6); assert.ok(L.world.height(p.x, p.z) > 0.6); }
});

test('land on it from any side and any way round: on its middle, on its top, turning, with a push from the way you came', () => {
  for (let k = 0; k < 12; k++) for (const [side, speed] of [[0, 6], [0.35, 6], [-0.35, 5], [0.2, 7.5]]) {
    const yaw = k * Math.PI / 6, r = goAt(hydrant, { yaw, side, speed, n: 40 + Math.round(10 / speed * 130), steer: keep }); assert.ok(r.on, `bearing ${k * 30}, ${side} m aside at ${speed}: ${JSON.stringify(r.ev.map((e) => e.type))}`);
    assert.ok(Math.abs(r.on.rate) > NATAS.rate && Math.abs(r.on.rate) <= NATAS.top); assert.equal(r.on.rail.id, POST_ID); const st = r.ev.find((e) => e.type === 'grindStart'); assert.equal(st.name, 'Natas Spin'); assert.ok(st.air.popped);
    if (r.s.grind) assert.deepEqual([r.s.pos.x, r.s.pos.y, r.s.pos.z].map((v) => +v.toFixed(6)), [0, 0.8, 0]);
  }
  // a bit early or a bit late is helped onto it, and never by more than it says; far off is left alone
  for (const pop of [0.72, 0.78, 0.86, 0.94, 1.02]) assert.ok(goAt(hydrant, { pop, steer: keep, n: 260 }).on, `popped ${pop} s before`); for (const pop of [0.4, 1.4]) assert.ok(!goAt(hydrant, { pop }).ev.some((e) => e.type === 'grindStart'), `${pop}`);
  { const m = postPull(hydrant, { x: 0.4, y: 1.2, z: -1.5 }, { x: 0, y: 0, z: 6 }, 12.5, 0.01), h = Math.hypot(m.x, m.z); assert.ok(m.x < 0 && Math.abs(h - NATAS.pull * 0.01) < 1e-9); assert.equal(postPull(hydrant, { x: 0, y: 1.2, z: -4 }, { x: 0, y: 0, z: 6 }, 12.5, 0.01), null); assert.equal(postPull(hydrant, { x: 0, y: 0.4, z: -1 }, { x: 0, y: 0, z: 6 }, 12.5, 0.01), null); }
  // too far aside, or too low: no spin
  assert.ok(!goAt(hydrant, { side: 1.4, steer: keep }).on); const low = goAt(hydrant, { pop: 0.12 }); assert.ok(!low.on || low.s.bail > 0 || low.on.i > 0);
  // the way round: as you were turning, else to the side it is on
  assert.equal(startSide(1, { x: 0, z: 0 }, { x: 0, z: 5 }, { x: 0, z: 1 }), -1); assert.equal(startSide(-1, { x: 0, z: 0 }, { x: 0, z: 5 }, { x: 0, z: 1 }), 1); assert.equal(startSide(0, { x: 0, z: 0 }, { x: 0, z: 5 }, { x: 0.3, z: 1 }), 1); assert.equal(startSide(0, { x: 0, z: 0 }, { x: 0, z: 5 }, { x: -0.3, z: 1 }), -1); assert.equal(startRate(0), NATAS.rate); assert.equal(startRate(99), NATAS.top);
  const R = goAt(hydrant, { spin: 0.5, steer: keep }), Lf = goAt(hydrant, { spin: -0.5, steer: keep }); assert.ok(R.on.rate < 0 && Lf.on.rate > 0, 'it carries on the way you were turning');
});

test('the turning adds up, slows as it should, and is in the name', () => {
  const r = goAt(hydrant, { steer: keep, off: 2 }), g = r.on, want = (Math.abs(g.rate) / NATAS.fade) * (1 - Math.exp(-NATAS.fade * 2)); assert.ok(Math.abs(r.most - want) < 0.2, `${r.most} rad, ${want} expected`);
  const end = r.ev.find((e) => e.type === 'grindEnd'); assert.ok(end.clean); assert.equal(end.name, natasName(r.most)); assert.match(end.name, /^Natas Spin (720|900)$/); assert.ok(Math.abs(end.time - 2) < 0.03); assert.equal(end.pts, NATAS_SPIN.pts);
  assert.deepEqual([0, 3, Math.PI * 2, Math.PI * 3 - 0.01, Math.PI * 4 + 0.1].map(natasName), ['Natas Spin', 'Natas Spin', 'Natas Spin 360', 'Natas Spin 360', 'Natas Spin 720']);
  assert.ok(scoreGrind(end.name, end.time, end.pts).points > scoreGrind('50-50 Grind', end.time, 250).points); assert.deepEqual(inBook('Natas Spin 720'), ['Natas Spin']); assert.equal(moveBook().filter((q) => q.key === 'Natas Spin').length, 1);
});

test('you pop off the way you face, clear of it, and ride away', () => {
  const ways = new Set();
  for (const off of [0.4, 0.55, 0.7, 0.9, 1.2, 1.6, 2.1]) {
    const r = goAt(hydrant, { steer: keep, off }), L = r.left; assert.ok(L && L.popped, `${off}`); const v = Math.hypot(L.vel.x, L.vel.z); assert.ok(Math.abs(wrapAngle(Math.atan2(L.vel.x, L.vel.z) - L.yaw)) < 0.12, `${off} s: faced ${L.yaw}`); assert.ok(v >= NATAS.least - 1e-6 && v < 6.5);
    assert.ok(r.s.bail <= 0 && r.s.grounded, `${off} s: lands it`); assert.ok(Math.hypot(r.s.pos.x, r.s.pos.z) > 1); assert.equal(r.ev.filter((e) => e.type === 'grindStart').length, 1, 'one go in one air'); ways.add(Math.round(L.yaw));
  }
  assert.ok(ways.size >= 4, 'and it was not always the same way');
});

test('do nothing and you fall; stay up and you run out of spin and step off', () => {
  const lazy = goAt(hydrant); assert.ok(lazy.ev.some((e) => e.type === 'bail' && e.reason === 'Lost balance')); const end = lazy.ev.find((e) => e.type === 'grindEnd'); assert.ok(!end.clean && end.time > 0.7 && end.time < 4, `${end.time} s`);
  const good = goAt(hydrant, { steer: keep, n: 1200 }), e2 = good.ev.find((e) => e.type === 'grindEnd'); assert.ok(e2.clean && good.s.bail <= 0); const t = Math.log(Math.abs(good.on.rate) / NATAS.over) / NATAS.fade; assert.ok(Math.abs(e2.time - t) < 0.05 && t < 5, `${e2.time} s, ${t} expected`); assert.ok(!good.left.popped);
  assert.ok(good.s.grounded && good.s.pos.y < 0.01 && !good.s.grind && good.s.lastPost === null, 'back on the ground, and it is open again');
});

test('the camera holds still while you spin, and the edge you own is never a hydrant', () => {
  const cam = new ChaseCam(0.4), s = { pos: { x: 0, y: 0.8, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, grounded: false, grind: { name: 'Natas Spin', bal: 0, rail: { kind: 'post' } } }; assert.ok(isNatas(s)); assert.ok(!isNatas({ grind: { name: '50-50 Grind' } }) && !isNatas({}) && !isNatas(null));
  for (let i = 0; i < 240; i++) { s.yaw = wrapAngle(s.yaw + 9 / 60); cam.update(1 / 60, s, hydrant, {}); assert.ok(Math.abs(cam.aim.x - 0.4) < 1e-6); }
  assert.ok(POST_ID < 0); const c = new ComboTracker(); c.add({ name: 'Natas Spin 720', points: 1000 }); assert.equal(c.bank().rails, undefined); assert.ok(GRIND.tip > 0);
});
