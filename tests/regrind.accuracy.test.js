// Hop off a rail and land back on it (Bradley, Dec 24 2026: "You should be able to just back onto the rail if
// you do a jump off it"). A rail used to stay shut until you had ground some other one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSkater, step, emptyInput, grindEntryBal, REGRIND, G } from '../src/physics.js';
import { createWorld } from '../src/world.js';

const DT = 1 / 120;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b} (±${tol})`);
const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const flat = (pts, kind = 'rail', loop = false) => ({ size: 1000, round: false, rails: [{ id: 1, kind, pts, loop }], height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }) });
const straight = (kind = 'rail', L = 60, h = 0.6) => flat([[0, h, 0], [0, h, L]], kind);

// put a rider on piece `seg` of a rail, `t` of the way along it
function ride(w, { rail = w.rails[0], seg = 0, t = 0.05, sgn = 1, speed = 6, bal = 0 } = {}) {
  const a = rail.pts[seg], b = rail.pts[(seg + 1) % rail.pts.length], s = createSkater(w, { x: 0, z: 0, yaw: 0, speed: 0 });
  s.grounded = false; s.pos = { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t };
  s.yaw = Math.atan2((b[0] - a[0]) * sgn, (b[2] - a[2]) * sgn);
  s.grind = { rail, seg, t, sgn, speed, bal, time: 0, kind: 'straight', name: '50-50 Grind', pts: 250 };
  return s;
}
// inp(i, s) -> what is held on step i; stops at `until`
function run(w, s, secs, inp, until = () => false) {
  const ev = [];
  for (let i = 0; i < secs * 120; i++) {
    for (const e of step(w, s, { ...emptyInput(), ...inp(i, s) }, DT) || []) ev.push({ ...e, t: i * DT, z: s.pos.z, x: s.pos.x });
    if (until(s, ev)) break;
  }
  return ev;
}
const HOP = (i) => ({ ollie: i >= 5 && i < 20 });
const starts = (ev) => ev.filter((e) => e.type === 'grindStart');

test('hop on a rail, ledge or coping, fast or slow, and you come down back on the same one', () => {
  for (const kind of ['rail', 'ledge', 'coping']) for (const speed of [3, 5, 8]) for (const sgn of [1, -1]) {
    const w = straight(kind), s = ride(w, { speed, sgn, t: 0.5 });
    const ev = run(w, s, 2, HOP, (q, e) => starts(e).length), name = `${kind} ${speed} m/s ${sgn}`;
    assert.equal(starts(ev).length, 1, `${name}: back on`); assert.equal(s.grind.rail.id, 1); assert.equal(s.grind.sgn, sgn, `${name}: same way`);
    assert.ok(!ev.some((e) => e.type === 'land' || e.type === 'bail'), `${name}: never touched the ground`);
    // up at 4.8 m/s and back down to the rail: 2v/g in the air
    const air = starts(ev)[0].t - ev.find((e) => e.type === 'pop').t; near(air, 2 * 4.8 / G, 0.06, `${name}: time in the air`);
  }
});

test('hopping never makes you faster: you land with the speed you left with, on the flat and on a slope', () => {
  for (const drop of [0, 3, 8]) {
    const w = flat([[0, 10, 0], [0, 10 - drop, 40]]), s = ride(w, { speed: 6 }); let left = 0;
    const ev = run(w, s, 3, HOP, (q, e) => { if (q.grind && !starts(e).length) left = q.grind.speed; return starts(e).length; });
    assert.equal(starts(ev).length, 1, `drop ${drop}: back on`); near(s.grind.speed, left, 0.06, `drop ${drop}: speed`);
  }
  // hop after hop down a long rail only ever slows
  const w = straight('rail', 200), s = ride(w, { speed: 7, t: 0.01 }), v = [];
  run(w, s, 12, (i) => ({ ollie: i % 125 < 10 }), (q, e) => { if (starts(e).length > v.length) v.push(q.grind.speed); });
  assert.ok(v.length >= 8, `${v.length} hops in a row`); for (let i = 1; i < v.length; i++) assert.ok(v[i] < v[i - 1], `hop ${i}: ${v[i]} after ${v[i - 1]}`);
});

test('a flip or a 180 on the way counts, then you are back on', () => {
  const w = straight();
  let s = ride(w), ev = run(w, s, 2, (i) => ({ ...HOP(i), press: i === 22 ? 'flip' : null }), (q, e) => starts(e).length);
  assert.equal(starts(ev).length, 1); assert.equal(starts(ev)[0].air.flips.length, 1, 'the flip is in that air');
  s = ride(w); ev = run(w, s, 2, (i, q) => ({ ...HOP(i), steer: q.air && Math.abs(q.air.spin) < Math.PI ? 1 : 0 }), (q, e) => starts(e).length);
  assert.equal(starts(ev).length, 1, 'spin 180 back on'); near(Math.abs(starts(ev)[0].air.spin), Math.PI, 0.1);
  near(Math.abs(Math.cos(s.yaw)), 1, 1e-9, 'lined up with the rail');
});

test('lean hard to one side as you pop and you hop off that side, landing clean beside the rail', () => {
  for (const steer of [1, -1]) for (const speed of [3, 6, 9]) for (const held of [16, 24, 32]) {
    const w = straight(), s = ride(w, { speed });
    const ev = run(w, s, 2, (i) => ({ ollie: i < 40, steer: i >= 40 - held && i <= 40 ? steer : 0 }), (q, e) => e.some((x) => x.type === 'land' || x.type === 'bail') || starts(e).length);
    const end = ev[ev.length - 1], name = `steer ${steer}, ${speed} m/s, ${held} steps`;
    assert.equal(end.type, 'land', name); assert.ok(!end.sloppy, `${name}: clean`);
    // riding +z, the rider's right is -x and steering right is +1
    assert.ok(Math.sign(end.x) === -steer && Math.abs(end.x) > 0.6, `${name}: ${end.x.toFixed(2)} m to the side`);
  }
});

test('a clumsy thumb that is only balancing nearly always stays on its rail', () => {
  const r = dice(5), N = 800; let hops = 0, back = 0;
  for (let k = 0; k < N; k++) {
    const w = straight('rail', 200), s = ride(w, { t: 0.02, bal: grindEntryBal({ x: (r() - 0.5) * 2.6, y: 0, z: 6.5 }, (r() - 0.5) * 0.6, { x: 0, y: 0, z: 1 }, 1, 'straight') }); s.time = r() * 20;
    const pop = 60 + Math.floor(r() * 120), log = []; let st = 0, next = 0;
    const ev = run(w, s, 3, (i, q) => {                       // (sees the needle 0.28 s late, and not exactly)
      if (!q.grind) return {};
      log.push(q.grind.bal); const seen = log[Math.max(0, i - 34)] + (r() - 0.5) * 0.12;
      if (i >= next) { st = Math.abs(seen) > 0.22 ? Math.sign(seen) * (0.6 + 0.4 * r()) : 0; next = i + 10 + r() * 14; }
      return { ollie: i < pop, steer: st };
    }, (q, e) => starts(e).length || e.some((x) => x.type === 'land' || x.type === 'bail'));
    if (ev.some((e) => e.type === 'pop')) { hops++; if (starts(ev).length) back++; }
  }
  assert.ok(hops > N * 0.5 && back / hops > 0.9, `${back}/${hops} back on`);
});

test('running off the end, or hopping near it, never grabs the end again', () => {
  for (const kind of ['rail', 'ledge']) {
    const w = straight(kind, 10); let s = ride(w, { t: 0.6 });
    let ev = run(w, s, 2.5, () => ({}), (q, e) => e.some((x) => x.type === 'land')); assert.equal(starts(ev).length, 0, `${kind}: off the end`); assert.equal(ev[ev.length - 1].type, 'land');
    s = ride(w, { t: 0.7 }); ev = run(w, s, 2.5, HOP, (q, e) => e.some((x) => x.type === 'land')); assert.equal(starts(ev).length, 0, `${kind}: hopped past the end`);
  }
  // coming down with less than `ahead` left clears it; a bit more catches
  const v = 5, w = straight('rail', 60);
  const at = (left) => { const s = ride(w, { speed: v, t: 1 - left / 60 }); s.grind = null; s.lastRail = 1; s.pos.y = 0.7; s.vel = { x: 0, y: -2, z: v }; s.air = { t: 0.5, spin: 0, startY: 0.6, maxY: 1.4, popped: true, flips: [], grabs: [], vert: false }; step(w, s, emptyInput(), DT); return !!s.grind; };
  assert.equal(at(REGRIND.ahead - 0.1), false); assert.equal(at(REGRIND.ahead + 0.2), true);
});

test('stalling on a rail drops you off it, and once you have landed the same rail is open again', () => {
  const w = straight(); let s = ride(w, { speed: 0.9 });
  let ev = run(w, s, 3, () => ({}), (q, e) => e.some((x) => x.type === 'land')); assert.equal(starts(ev).length, 0); assert.ok(ev.some((e) => e.type === 'land'));
  // ride off the end of the only rail, turn round, ollie at it again
  const w2 = straight('rail', 14); s = ride(w2, { t: 0.7 }); run(w2, s, 3, () => ({}), (q) => q.grounded);
  s.pos = { x: 0, y: 0, z: -6 }; s.vel = { x: 0, y: 0, z: 6.5 }; s.yaw = 0;
  ev = run(w2, s, 3, (i, q) => ({ ollie: q.grounded && q.pos.z < -1.6 }), (q, e) => starts(e).length); assert.equal(starts(ev).length, 1, 'second go at the only rail in the park');
});

test('every rail, ledge and coping long enough for it in Kickline City takes you back', () => {
  const w = createWorld(); let tried = 0, back = 0; const kinds = {}, lost = [];
  for (const rail of w.rails) {
    const n = rail.loop ? rail.pts.length : rail.pts.length - 1;
    for (let seg = 0; seg < n; seg++) {
      const a = rail.pts[seg], b = rail.pts[(seg + 1) % rail.pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const v = 4; if (L < v * (0.2 + 2 * 4.8 / G) + 1.5) continue;      // (straight pieces only: a hop goes straight on)
      const s = ride(w, { rail, seg, t: 0.5 / L, speed: v }), ev = run(w, s, 2, HOP, (q, e) => starts(e).length || e.some((x) => x.type === 'land' || x.type === 'bail'));
      tried++; if (s.grind && s.grind.rail.id === rail.id) { back++; kinds[rail.kind || 'rail'] = 1; } else lost.push(`${rail.kind} ${rail.id}:${seg} ${ev.map((e) => e.type)}`);
    }
  }
  assert.ok(tried > 20, `${tried} pieces`); assert.deepEqual(lost, [], `${back}/${tried}`); assert.deepEqual(Object.keys(kinds).sort(), ['coping', 'ledge', 'rail']);
});
