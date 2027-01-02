// Why you fell (src/fall.js): what the line says is what happened on the real physics, and a tip, done as it says, lands the same jump.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSkater, step, emptyInput, wrapAngle } from '../src/physics.js';
import { COACH, Coach, needleOf, sayFall, spinMiss, tipFor } from '../src/fall.js';
import { msg } from '../src/controls.js';

const flat = { size: 1000, round: false, rails: [], height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }) }, D = 1 / 120, DEG = 180 / Math.PI;
// one ollie: o.hold s on the button; then turning from o.turn[0] to o.turn[1] s after the pop, a flip at o.flip. -> the first landing or fall
function jump({ hold = 0.45, turn = null, side = 1, flip = null, key = 'flip', dir = 'n' }) {
  const s = createSkater(flat, { x: 0, z: 0, yaw: 0, speed: 6 }); let popped = -1, pressed = false;
  for (let i = 0; i < 480; i++) { const at = i * D, I = emptyInput(); I.ollie = at > 0.2 && at < 0.2 + hold; const up = popped < 0 ? -1 : at - popped; if (turn && up >= turn[0] && up < turn[1]) I.steer = side; if (flip !== null && up >= flip && !pressed) { I.press = key; I.dir = dir; pressed = true; } for (const e of step(flat, s, I, D) || []) { if (e.type === 'pop') popped = at; if (e.type === 'bail' || (e.type === 'land' && popped >= 0)) return { e, s, air: at - popped }; } }
  return null;
}
const AIR = jump({}).air;

test('a spin that comes up short or goes too far is measured as it was, both ways round', () => {
  let n = 0; for (const side of [1, -1]) for (const on of [0, 0.05, 0.1]) for (let held = 0.1; held < AIR + 0.1; held += 0.03) {
    const r = jump({ turn: [on, on + held], side }); if (r.e.type !== 'bail') continue; const w = r.e.why; assert.equal(w.kind, 'sideways'); n++; const turned = Math.min(held, r.air - on) * w.rate * DEG, m = spinMiss(w); assert.ok(Math.abs(Math.abs(w.spin) * DEG - turned) < 8, `${w.spin * DEG} for ${turned}`); assert.equal(Math.sign(w.spin), side);
    const off = m.short ?? -m.over; assert.ok(Math.abs(turned + off - m.of) < 9, `${turned} + ${off} = ${m.of}`); assert.ok(m.of % 180 === 0 && (m.short ?? m.over) > 70 && (m.short ?? m.over) < 110, JSON.stringify(m)); if (w.on) assert.ok(m.short, 'still turning: it was short of the next one');
  } assert.ok(n >= 12, `${n} falls`);
});
test('the tip for a spin is true: the same jump with it lands', () => {
  let sooner = 0, stop = 0, high = 0; for (const side of [1, -1]) for (const on of [0, 0.08, 0.16, 0.24, 0.32]) for (let held = 0.1; held < AIR + 0.1; held += 0.02) {
    const r = jump({ turn: [on, on + held], side }); if (r.e.type !== 'bail') continue; const [id, s] = tipFor(r.e.why); if (id === 'fallTurn') { sooner++; const q = jump({ turn: [on - s, on + held], side }); assert.equal(q.e.type, 'land', `start ${s} s sooner than ${on}, held ${held}`); } else if (id === 'fallStop') { stop++; const q = jump({ turn: [on, Math.min(on + held, r.air) - s], side }); assert.equal(q.e.type, 'land', `let go ${s} s sooner`); } else { assert.equal(id, 'fallHigh'); high++; }
  } assert.ok(sooner >= 4 && stop >= 4 && high >= 1, `${sooner} ${stop} ${high}`);
});
test('a flip that is caught too late: by how much, and sooner by that much is landed', () => {
  let n = 0; for (const key of ['flip', 'shove']) for (let at = 0.1; at < AIR; at += 0.03) { const r = jump({ flip: at, key }); if (r.e.type !== 'bail') continue; const w = r.e.why; assert.equal(w.kind, 'flip'); n++; assert.ok(Math.abs(w.began - at) < 0.02, `${w.began} for ${at}`); const [id, s] = tipFor(w); assert.equal(id, 'fallFlip'); assert.equal(jump({ flip: at - s - D, key }).e.type, 'land', `${key} ${s} sooner than ${at}`); assert.equal(sayFall(r.e.reason, w), `${w.name}: ${Math.max(0.05, w.left).toFixed(2)} s too late`); } assert.ok(n >= 4, `${n}`);
  const low = { kind: 'flip', name: 'Tre Flip', left: 0.2, began: 0.01 }; assert.deepEqual(tipFor(low), ['fallHigh', 0.2], 'nothing sooner than the pop: more air');
});
test('on a rail and on two wheels: the needle goes the way you steer, you fall where it went, and the tip is the way back', () => {
  const rail = { ...flat, rails: [{ id: 7, kind: 'rail', pts: [[0, 0.6, 0], [0, 0.6, 400]] }] }, on = () => { const s = createSkater(rail, { x: 0, z: 2, yaw: 0, speed: 0 }); s.grounded = false; s.pos = { x: 0, y: 0.75, z: 4 }; s.vel = { x: 0, y: -1, z: 7 }; s.yaw = 0; s.air = { startY: 0.7, maxY: 0.7, popped: true, flips: [], grabs: [], spin: 0, t: 0, vert: false }; for (let i = 0; i < 60 && !s.grind; i++) step(rail, s, emptyInput(), D); assert.ok(s.grind); return s; };
  for (const side of [1, -1]) {
    const s = on(), was = needleOf(s); for (let i = 0; i < 6; i++) step(rail, s, { ...emptyInput(), steer: side }, D); assert.ok((needleOf(s) - was) * side > 0.05, 'steer right, and it goes right'); let fell = null; for (let i = 0; i < 400 && !fell; i++) fell = (step(rail, s, { ...emptyInput(), steer: side }, D) || []).find((e) => e.type === 'bail'); assert.equal(fell.why.side, side); assert.deepEqual(tipFor(fell.why), ['fallGrind', side]); assert.match(msg('fallGrind', {}, side), side > 0 ? /right: steer left/ : /left: steer right/); assert.match(sayFall(fell.reason, fell.why), /^Tipped off after \d\.\d s$/);
    // and who steers against the needle stays on
    const q = on(); let t = 0; for (; t < 5 && q.grind; t += D) step(rail, q, { ...emptyInput(), steer: Math.max(-1, Math.min(1, -needleOf(q) * 4)) }, D); assert.ok(t > 4.9, `${t} s`);
  }
  for (const side of [1, -1]) { const s = createSkater(flat, { x: 0, z: 0, yaw: 0, speed: 6 }); let fell = null; for (let i = 0; i < 900 && !fell; i++) { const I = { ...emptyInput(), grab: true, press: i ? null : 'grab' }; if (s.manual) { I.push = side < 0; I.brake = side > 0; } fell = (step(flat, s, I, D) || []).find((e) => e.type === 'bail'); } assert.ok(fell, 'fell'); assert.deepEqual(tipFor(fell.why), ['fallManual', side], 'pulling back tips you back'); assert.match(msg('fallManual', { touch: true }, side), side > 0 ? /back: push the stick up/ : /forward: pull the stick down/); }
});
test('words: the players\' units, nothing about a spin where there was none, a reason with no numbers stays as it is', () => {
  const side = (spin, err, on = false) => ({ kind: 'sideways', spin: spin / DEG, err: err / DEG, on, began: 0, rate: 6.6 }); assert.equal(sayFall('Landed sideways', side(280, 80)), '80° short of a 360'); assert.equal(sayFall('Landed sideways', side(-280, -80)), '80° short of a 360'); assert.equal(sayFall('Landed sideways', side(260, -80)), '80° past the 180'); assert.equal(sayFall('Landed sideways', side(260, -80, true)), '100° short of a 360'); assert.equal(sayFall('Landed sideways', side(20, 80)), 'Landed sideways'); assert.deepEqual(tipFor(side(20, 80)), ['fallStraight']);
  assert.equal(sayFall('Slammed into a wall', { kind: 'wall', v: 10 }), 'Slammed into a wall at 36 km/h'); assert.equal(sayFall('Slammed into a wall', { kind: 'wall', v: 10 }, { speed: () => '22 mph' }), 'Slammed into a wall at 22 mph'); assert.equal(sayFall('Too much impact', { kind: 'drop', fell: 31.4 }), '31 m down onto the flat'); assert.equal(sayFall('Hit by a car'), 'Hit by a car'); assert.equal(tipFor(undefined), null);
  for (const [id, v] of [['fallTurn', 0.13], ['fallStop', 0.21], ['fallHigh', 0.05], ['fallFlip', 0.1], ['fallStraight'], ['fallGrind', 1], ['fallManual', -1], ['fallWobble']]) for (const touch of [true, false]) { const t = msg(id, { touch }, v); assert.ok(t.length > 10 && t.length < 64 && !/undefined|NaN/.test(t), t); if (touch) assert.ok(!/Space|\b[AWSDF]\b/.test(t), t); } assert.match(msg('fallTurn', {}, 0.13), /0\.2 s sooner/); assert.match(msg('fallFlip', {}, 0.1), /0\.1 s sooner/);
});
test('tips are given twice for each kind of fall, and again when it keeps happening; never one after another', () => {
  const C = new Coach({}); assert.equal(C.fell('sideways', 0), true); assert.equal(C.fell('flip', 5), false, 'too soon for another'); assert.equal(C.fell('flip', 30), true); C.landed(); assert.equal(C.fell('sideways', 60), true); C.landed(); assert.equal(C.fell('sideways', 90), false, 'told twice'); C.landed(); for (let i = 0; i < 9; i++) { assert.equal(C.fell('sideways', 120 + i * 30), false); C.landed(); }
  assert.equal(C.fell('sideways', 500), false); assert.equal(C.fell('sideways', 503), false); assert.equal(C.fell('sideways', 506), true, `${COACH.row} in a row`); assert.equal(C.fell('', 900), false); assert.equal(new Coach({ sideways: 2 }).fell('sideways', 0), false, 'kept from one visit to the next');
});
