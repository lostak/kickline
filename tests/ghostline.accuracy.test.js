// A line to skate behind (src/ghostline.js): a real ride cut out of the tape, written into a link and read again
// comes out where it was, doing what it did; nonsense from outside is turned away; and beating it is counted right.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GL, LineTape, writeLine, readLine, Behind, verdict, keepBest } from '../src/ghostline.js';
import { createSkater, step, emptyInput, placeSkater } from '../src/physics.js';
import { snapRide } from '../src/replay.js';
import { Interp } from '../src/net/state.js';
import { createCity } from '../src/citystreets.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const HILL = { size: 400, features: [], rails: [], spots: [], spotAt: () => null, height: (x, z) => 0.8 * Math.sin(z / 9) + 0.02 * x, normal(x, z) { const a = -0.02, b = -0.8 / 9 * Math.cos(z / 9), l = Math.hypot(a, 1, b); return { x: a / l, y: 1 / l, z: b / l }; } };
// a ride: does(t, s) -> input; tricks counted as they land, as main.js does
function skate(W, at, does, secs) {
  const s = createSkater(W, at), tape = new LineTape(), all = []; let n = 0, prevAir = null;
  for (let i = 0; i < secs * 120; i++) {
    const t = i / 120; for (const e of step(W, s, { ...emptyInput(), ...does(t, s) }, 1 / 120)) if (e.type === 'land' && prevAir && prevAir.flips.length) n++; else if (e.type === 'grindEnd' || e.type === 'manualEnd') n++;
    prevAir = s.air || prevAir; if (i % 2 === 0) { const f = snapRide(s, t); all.push(f); tape.push(f, n); }
  }
  return { s, tape, all, n };
}
const tricks = (t) => { const k = t % 2.2; return { push: t < 1.5 || k > 1.6, steer: Math.sin(t * 0.9) * 0.45, ollie: t > 2 && k > 0.2 && k < 0.75, press: t > 2 && k >= 0.8 && k < 0.8 + 1 / 120 ? 'flip' : null, dir: 'l' }; };
const ride = skate(HILL, { x: 0, z: 0, yaw: 0.2, speed: 3 }, tricks, 12.5), cut = ride.tape.cut();
const meta = { value: 12840, name: 'Sam', color: '#ff8800', look: 'a,b,c', ground: HILL.height(cut[0].pos.x, cut[0].pos.z), count: 5 };

test('the cut starts rolling, before the first trick, and ends as the last one is ridden away', () => {
  assert.ok(ride.n >= 4, `${ride.n} tricks in it`); assert.equal(cut[0].t, 0); assert.ok(cut[0].grounded && !cut[0].flip && Math.hypot(cut[0].vel.x, cut[0].vel.z) > 2);
  const t0 = ride.tape.f.find((f) => f.pos.x === cut[0].pos.x && f.pos.z === cut[0].pos.z).t; assert.ok(ride.tape.first - t0 >= GL.lead && ride.tape.first - t0 < GL.lead + 1.5, `${ride.tape.first - t0} s before`);
  assert.ok(Math.abs(t0 + cut.at(-1).t - ride.tape.last - GL.tail) < 0.06); assert.ok(cut.at(-1).grounded);
});

test('written and read again, it is where it was to a hand, facing the same way, in the same trick', () => {
  const text = writeLine(cut, meta), L = readLine(text); assert.ok(text.length < 1100, `${text.length} letters for ${cut.at(-1).t.toFixed(1)} s`); assert.match(text, /^[\w-]+$/);
  assert.deepEqual([L.value, L.count, L.name, L.color, L.look], [12840, 5, 'Sam', '#ff8800', 'a,b,c']); assert.ok(Math.abs(L.dur - cut.at(-1).t) < 0.01);
  const I = new Interp(); I.buf = L.frames; let far = 0, turn = 0, flips = 0, wrong = 0, off = 0, n = 0;
  const t0 = ride.tape.f.find((f) => f.pos.x === cut[0].pos.x && f.pos.z === cut[0].pos.z).t;
  for (const f of ride.all) { const t = f.t - t0; if (t < 0 || t > L.dur) continue; n++; const g = I.raw(t * 1000); far = Math.max(far, Math.hypot(g.pos.x - f.pos.x, g.pos.y - f.pos.y, g.pos.z - f.pos.z)); turn = Math.max(turn, Math.abs(wrap(g.yaw - f.yaw))); if (!!g.flip !== !!f.flip || g.grounded !== f.grounded) wrong++; if (g.flip && f.flip) { flips++; assert.equal(g.flip.spec.name, f.flip.spec.name); off = Math.max(off, Math.abs(g.flip.t / g.flip.dur - f.flip.t / f.flip.dur)); } }
  assert.ok(n > 500 && flips > 60, `${n} frames, ${flips} in a flip`); assert.ok(far < 0.12, `${far.toFixed(3)} m off at worst`); assert.ok(turn < 0.16, `${turn.toFixed(3)} rad`); assert.ok(off < 0.06, `flip ${off}`); assert.ok(wrong / n < 0.03, `${wrong} of ${n} frames in another state`);
});

test('grinds, manuals and grabs keep their names and their balance', () => {
  const f = (t, o) => ({ t, pos: { x: t * 5, y: 0.5, z: 0 }, vel: { x: 5, y: 0, z: 0 }, yaw: Math.PI / 2, grounded: false, bail: 0, switchStance: true, crouch: 0.4, pushPhase: 0, flip: null, grind: null, manual: null, grab: null, lip: null, powerslide: null, walk: null, air: null, ...o });
  const L = readLine(writeLine([f(0, { grounded: true, pushPhase: 0.5 }), f(0.5, { grind: { name: 'Smith Grind', kind: 'straight', bal: -0.4 } }), f(1, { grind: { name: 'Tailslide', kind: 'slide', bal: 0.3 } }), f(1.5, { grounded: true, manual: { name: 'Nose Manual', bal: 0.15 } }), f(2, { grab: { name: 'Melon' } }), f(2.5, { lip: { name: 'Axle Stall' } }), f(3, { grounded: true, powerslide: { side: -1, save: true, time: 0.4 } })], meta)), F = L.frames;
  assert.deepEqual(F[1].grind, { name: 'Smith Grind', kind: 'straight', bal: -0.4 }); assert.deepEqual(F[2].grind, { name: 'Tailslide', kind: 'slide', bal: 0.3 }); assert.deepEqual(F[3].manual, { name: 'Nose Manual', bal: 0.15 }); assert.equal(F[4].grab.name, 'Melon'); assert.equal(F[5].lip.name, 'Axle Stall'); assert.deepEqual(F[6].powerslide, { side: -1, save: true, time: 0.4 });
  assert.ok(F.every((q) => q.switchStance && Math.abs(q.yaw - Math.PI / 2) < 0.01 && Math.abs(q.crouch - 0.4) < 0.04)); assert.ok(Math.abs(F[0].pushPhase - 0.5) < 0.04);
});

test('cut off, changed or made up, a link is turned away and never breaks anything', () => {
  const text = writeLine(cut, meta); for (const bad of ['', 'abc', null, 5, text.slice(0, -4), text.slice(0, 200), text + 'AAAA', 'A'.repeat(300), '-'.repeat(900), text.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A')), 'x'.repeat(5000)]) assert.equal(readLine(bad), null, String(bad).slice(0, 20));
  let s = 7, bad = 0; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 3000; i++) { const k = Math.floor(R() * text.length), t = text.slice(0, k) + 'ABCxyz-_09'[Math.floor(R() * 10)] + text.slice(k + 1); if (t !== text && readLine(t)) bad++; } assert.equal(bad, 0, 'one letter wrong is noticed');
  const odd = readLine(writeLine(cut, { ...meta, name: '<b>Sam\u0000é"', look: 'x' })); assert.ok(!/[^\x20-\x7e]/.test(odd.name) && odd.name.length <= 16);
  assert.equal(writeLine(null, meta), ''); assert.equal(writeLine([cut[0]], meta), ''); assert.equal(readLine(writeLine(cut, { ...meta, value: 0 })), null);
});

test('what can\'t be skated behind is not kept: a slam, a walk or a jump across the park in it, or no trick at all', () => {
  const tape = (f) => { const T = new LineTape(); ride.all.forEach((q, i) => T.push(f(q, i) || q, i < 250 ? 0 : 1 + Math.floor(i / 300))); return T.cut(); };
  assert.ok(tape(() => null)); assert.equal(tape((q, i) => (i > 500 && i < 540 ? { ...q, bail: 1 } : null)), null); assert.equal(tape((q, i) => (i > 500 && i < 540 ? { ...q, walk: { v: 1 } } : null)), null); assert.equal(tape((q, i) => (i > 520 ? { ...q, pos: { ...q.pos, x: q.pos.x + 60 } } : null)), null);
  const T = new LineTape(); ride.all.forEach((q) => T.push(q, 0)); assert.equal(T.cut(), null);
  // half a minute of riding about before it isn't kept, and the tape stays small
  const long = skate(HILL, { x: 0, z: 0, yaw: 0, speed: 3 }, (t) => ({ push: true, steer: 0.5 }), 60); assert.ok(long.tape.f.length < 900 && long.tape.f.at(-1).t - long.tape.f[0].t < GL.keep + 4);
});

test('you start where it started, as fast, with its skater just ahead; it plays at the speed it was skated', () => {
  const L = readLine(writeLine(cut, meta)), up = { ...HILL, height: (x, z) => HILL.height(x, z) + 0.3 }, B = new Behind(L, up), s = createSkater(up, { x: 0, z: 0 }); placeSkater(up, s, B.start);
  const aside = Math.hypot(s.pos.x - cut[0].pos.x, s.pos.z - cut[0].pos.z), along = (s.pos.x - cut[0].pos.x) * Math.sin(B.start.yaw) + (s.pos.z - cut[0].pos.z) * Math.cos(B.start.yaw); assert.ok(Math.abs(aside - GL.aside) < 0.02 && Math.abs(along) < 0.02, `beside it, ${aside} m`);
  // a wall on one side: the other; on both: on the line itself
  const wall = (f) => ({ height: (x, z) => HILL.height(x, z) + (f((x - cut[0].pos.x) * Math.cos(B.start.yaw) - (z - cut[0].pos.z) * Math.sin(B.start.yaw)) ? 1 : 0) }), side = (W) => { const a = new Behind(L, W).start; return (a.x - cut[0].pos.x) * Math.cos(a.yaw) - (a.z - cut[0].pos.z) * Math.sin(a.yaw); };
  assert.ok(Math.abs(side(wall((d) => d > 0.8)) + GL.aside) < 0.02); assert.ok(Math.abs(side(wall((d) => d < -0.8)) - GL.aside) < 0.02); assert.ok(Math.abs(side(wall((d) => Math.abs(d) > 0.8))) < 0.02); assert.ok(Math.abs(Math.hypot(s.vel.x, s.vel.z) - Math.hypot(cut[0].vel.x, cut[0].vel.z)) < 0.12); assert.ok(Math.abs(B.off - 0.3) < 0.02, 'on the ground that is there');
  const g = B.at(B.tick(1 / 60, false)); assert.equal(B.t, 0, 'it waits with you'); const d = Math.hypot(g.pos.x - s.pos.x, g.pos.z - s.pos.z), v = Math.hypot(cut[0].vel.x, cut[0].vel.z); assert.ok(d >= GL.gap - 0.05 && d < Math.max(GL.gap, v * GL.ahead) + 1, `${d} m ahead at ${v} m/s`);
  for (let i = 0; i < 120; i++) B.tick(1 / 60, true); assert.ok(Math.abs(B.t - 2) < 1e-9); const p = B.at(2), q = cut.reduce((a, b) => (Math.abs(b.t - 2) < Math.abs(a.t - 2) ? b : a)); assert.ok(Math.hypot(p.pos.x - q.pos.x, p.pos.z - q.pos.z) < 0.35); assert.ok(Math.abs(p.pos.y - q.pos.y - 0.3) < 0.2);
  assert.equal(new Behind(L, { height: () => 40 }).off, 0, 'another place altogether: left as it is');
});

test('beating it: more points in one line, at any moment; short of it, only once it is home and your line is over', () => {
  const L = readLine(writeLine(cut, meta)), go = (B, t) => { for (let i = 0; i < t * 60; i++) B.tick(1 / 60, true); }, fmt = (n) => n.toLocaleString('en-US');
  let B = new Behind(L, HILL); assert.equal(B.banked(20000), null, 'before you have rolled off it counts for nothing'); go(B, 3); assert.equal(B.banked(5000), null, 'a first small line: go on'); assert.deepEqual(B.banked(12841), { won: true, mine: 12841 }); assert.equal(B.settle(true), null, 'told once');
  B = new Behind(L, HILL); go(B, 3); B.banked(12840); assert.equal(B.over, false, 'the same is not more'); go(B, L.dur); assert.equal(B.settle(false, true), null, 'still in a line'); assert.deepEqual(B.settle(true), { won: false, mine: 12840 });
  B = new Behind(L, HILL); go(B, L.dur + 3); assert.deepEqual(B.settle(false), { won: false, mine: 0 });
  assert.equal(verdict(L, 13840, fmt).text, 'You beat Sam\'s line by 1,000'); assert.equal(verdict(L, 12000, fmt).text, '840 short of Sam\'s line'); assert.equal(verdict(L, 0, fmt).text, 'Sam got 12,840'); assert.equal(verdict({ ...L, mine: true }, 13000, fmt).text, 'New best line: 13,000'); assert.equal(verdict({ ...L, mine: true }, 0, fmt).text, 'Your best is 12,840');
});

test('your best at each park: only a better one takes its place, and the oldest park goes first', () => {
  let a = keepBest({}, 'p1', 5000, 'x'); assert.deepEqual(a, { p1: [5000, 'x'] }); assert.equal(keepBest(a, 'p1', 5000, 'y'), null); assert.equal(keepBest(a, 'p2', 900, 'y'), null); assert.equal(keepBest(a, '', 9000, 'y'), null); assert.equal(keepBest(a, 'p1', 6000, ''), null);
  a = keepBest(a, 'p1', 6000, 'y'); assert.deepEqual(a.p1, [6000, 'y']); for (let i = 2; i < 60; i++) a = keepBest(a, 'p' + i, 2000, 'z'); assert.equal(Object.keys(a).length, GL.places); assert.ok(!a.p1 && a.p59);
});

test('from a street of Kickline City as well', () => {
  const W = createCity().world, r = skate(W, { ...W.spots[0].start, speed: 4 }, (t) => ({ ...tricks(t), steer: 0 }), 7), c = r.tape.cut(); if (!c) assert.fail('no line'); const L = readLine(writeLine(c, { ...meta, ground: W.height(c[0].pos.x, c[0].pos.z) })); assert.ok(L && Math.abs(new Behind(L, W).off) < 0.02);
});
