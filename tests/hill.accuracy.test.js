// Hills (src/hill.js in physics.js): a tuck is faster and only that, the shakes come from speed and can be ridden out, a way
// down is worth how far and how fast it was, once, and nothing of it happens on the flat, on a ramp or in the air.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { HILL, hillPoints, hillStep, tucks } from '../src/hill.js';
import { encodeState, decodeState } from '../src/net/state.js';
import { snapRide } from '../src/replay.js';
import { createCity } from '../src/citystreets.js';
import { ACHIEVEMENTS, Progress } from '../src/progress.js';
import { msg } from '../src/controls.js';

// a straight hill: `grade` down a meter for `L` m, flat before and after
const hill = (grade, L = 600) => ({ size: 3000, round: true, features: [], rails: [], cellAt: () => null, height: (x, z) => (z < 0 ? 0 : -grade * Math.min(z, L)), normal: (x, z) => { const g = z > 0 && z < L ? grade : 0, n = Math.hypot(g, 1); return { x: 0, y: 1 / n, z: g / n }; } });
function go(w, ride, { secs = 60, speed = 9, z = -4, fps = 120, end = 1e9 } = {}) {
  const s = createSkater(w, { x: 0, z, yaw: 0, speed }), ev = [], o = { top: 0, tuck: 0, wob: 0 }; let t = 0;
  for (; t < secs && s.pos.z < end; t += 1 / fps) { ev.push(...step(w, s, { ...emptyInput(), ...ride(s, t) }, 1 / fps)); o.top = Math.max(o.top, Math.hypot(s.vel.x, s.vel.z)); if (s.tuck) o.tuck++; if (s.hill) o.wob = Math.max(o.wob, s.hill.wob); if (s.bail > 0) break; }
  return { ...o, s, t, bail: ev.find((e) => e.type === 'bail'), hills: ev.filter((e) => e.type === 'hill') };
}
const stand = () => ({}), tuck = () => ({ push: true });
// what a careful rider does: a slide when it shakes, until it stops
const careful = () => { let on = false; return (s) => { const w = s.hill ? s.hill.wob : 0; on = w > HILL.warn || (on && w > 0.03); return on ? { slide: true } : { push: true }; }; };

test('a tuck is faster down any hill, and changes nothing on the flat', () => {
  for (const g of [0.05, 0.08, 0.12]) { const a = go(hill(g, 170), stand, { end: 165 }), b = go(hill(g, 170), tuck, { end: 165 }); assert.ok(b.top > a.top + 0.6 && b.t < a.t, `${g}: ${a.top.toFixed(1)} and ${b.top.toFixed(1)} m/s`); assert.ok(b.s.crouch > 0.7 && a.s.crouch < 0.1); }
  const f = go(hill(0), tuck, { secs: 20 }); assert.ok(f.top < 9.2 && f.s.hill == null, `${f.top}`); assert.equal(f.hills.length, 0); assert.ok(tucks({ hill: {} }, { push: true }, 12, 1) && !tucks({}, { push: true }, 12, 1) && !tucks({ hill: {}, manual: {} }, { push: true }, 12, 1) && !tucks({ hill: {} }, { push: true, ollie: true }, 12, 1) && !tucks({ hill: {} }, { push: true }, 8, 1) && !tucks({ hill: {} }, { push: true }, 12, 0.8));
});

test('the shakes: none under 50 km/h, sooner standing up or steering hard, and it does throw you in the end', () => {
  assert.equal(go(hill(0.06, 900), stand, { secs: 40 }).wob, 0); const at = (r) => { const q = go(hill(0.14, 900), r); assert.ok(q.bail && q.bail.reason === 'Speed wobble'); assert.ok(q.top > HILL.shake && q.top * 3.6 > 52, 'never at a stroll'); return q.t; };
  const up = at(stand), low = at((s) => ({ push: s.time > 3 })); assert.ok(low > 6 && up > 6, 'time to do something about it');
  // at one and the same speed, steering hard brings it on; but carving all the way down keeps you slower, and on your feet far longer
  const shaky = (steer) => { const s = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: -1.7, z: 17 }, grounded: true, bail: 0 }; let t = 0; for (; t < 60; t += 0.01) { s.pos.y -= 0.017; if (hillStep(s, { steer }, 0.01, [])) break; } return t; }; assert.ok(shaky(1) < shaky(0) * 0.6, `${shaky(1)} and ${shaky(0)}`);
  assert.ok(at((s, t) => ({ steer: Math.sin(t * 6) })) > up * 1.5);
  const hold = go(hill(0.14, 900), tuck, { end: 150 }), tall = go(hill(0.14, 900), stand, { end: 150 }); assert.ok(hold.wob < 0.7 && !hold.bail && !tall.bail);
});

test('a slide settles it: a careful rider gets down anything', () => {
  for (const g of [0.08, 0.12, 0.18, 0.25]) for (const fps of [60, 120]) { const r = go(hill(g, 700), careful(), { secs: 90, fps }); assert.ok(!r.bail, `${g} at ${fps}: ${r.bail && r.bail.reason}`); assert.equal(r.hills.length, 1, `${g}`); assert.ok(Math.abs(r.hills[0].drop - g * 700) < 1, `${r.hills[0].drop}`); assert.ok(Math.abs(r.hills[0].top - r.top) < 0.2); }
});

test('worth more the further and the faster; nothing for a dip, a ramp, or going up', () => {
  assert.ok(hillPoints(20, 12) > hillPoints(10, 12) && hillPoints(10, 16) > hillPoints(10, 12)); assert.ok(hillPoints(300, 40) <= 4000); assert.ok(hillPoints(HILL.min, 9) >= 400);
  assert.equal(go(hill(0.1, 50), tuck, { secs: 20 }).hills.length, 0, '5 m is a dip'); assert.equal(go(hill(0.1, 80), tuck, { secs: 20 }).hills.length, 1); assert.equal(go(hill(-0.05, 300), tuck, { secs: 20 }).hills.length, 0);
  assert.equal(go(hill(0.6, 30), stand, { secs: 8 }).hills.length, 0, 'a roll-in'); const over = go(hill(0.1, 200), (s) => ({ push: s.pos.z < 100, brake: s.pos.z > 120 }), { secs: 30 }); assert.equal(over.hills.length, 1, 'braked to a stop halfway: that far counts'); assert.ok(over.hills[0].drop < 16);
});

test('Skyway Bomb is one, tucked or not, and nobody is thrown on it', () => {
  const { world } = createCity(), st = world.spot('skyway-bomb').start; const ride = (more) => { const s = createSkater(world, st), ev = []; let top = 0; for (let t = 0; t < 14 && !ev.some((e) => e.type === 'hill'); t += 1 / 120) { ev.push(...step(world, s, { ...emptyInput(), push: more || t < 1.5, brake: s.pos.z > -78 }, 1 / 120)); top = Math.max(top, Math.hypot(s.vel.x, s.vel.z)); assert.ok(!(s.bail > 0), 'on your feet'); } return { top, hit: ev.find((e) => e.type === 'hill') }; };
  const a = ride(false), b = ride(true); for (const q of [a, b]) assert.ok(q.hit && q.hit.drop > 12 && q.hit.drop < 14.2, JSON.stringify(q)); assert.ok(b.top > a.top + 1); assert.ok(b.top * 3.6 > 55);
});

test('friends and replays see the tuck, and old phones still read the rest', () => {
  const s = createSkater(hill(0), { x: 1, z: 2, yaw: 0.5, speed: 5 }); s.tuck = true; const w = encodeState(s, 5), d = decodeState(w); assert.equal((d.s || d).tuck, true); s.tuck = false; const e = decodeState(encodeState(s, 5)); assert.equal((e.s || e).tuck, false); assert.equal(encodeState(s, 5).length, w.length);
  s.tuck = true; s.hill = { wob: 0.4 }; const f = snapRide(s, 1); assert.ok(f.tuck && f.hill.wob === 0.4); s.hill.wob = 0.9; assert.equal(f.hill.wob, 0.4, 'a copy');
});

test('goals count the best, and the words fit the controls in your hands', () => {
  const p = new Progress(); p.best('hillDrop', 12.4); p.best('hillTop', 58); p.best('hillDrop', 9); assert.equal(p.stat('hillDrop'), 12.4); assert.equal(ACHIEVEMENTS.filter((a) => /^hill/.test(a.stat)).length, 2);
  for (const id of ['hillTip', 'wobble']) { assert.ok(!/\b(W|F|Shift|key)\b/.test(msg(id, { touch: true })), id); assert.match(msg(id, { touch: true }), /SLIDE/); assert.match(msg(id, {}), /hold F\b/); }
});
