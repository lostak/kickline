// A hand on the ground in a slide (Bertslide) and flat on your back down a hill (Coffin): src/lowdown.js in physics.js.
// Worth more, and different to ride, but only where they belong; and friends and replays see them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { BERT, COFFIN, bertDone } from '../src/lowdown.js';
import { encodeState, decodeState } from '../src/net/state.js';
import { snapRide } from '../src/replay.js';
import { buildDry, riverX } from '../src/drytown.js';
import { moveBook, bookNames, inBook } from '../src/tricks.js';
import { TOUCH_ROWS, KEY_ROWS, msg } from '../src/controls.js';

const hill = (grade, L = 900) => ({ size: 3000, round: true, features: [], rails: [], cellAt: () => null, height: (x, z) => (z < 0 ? 0 : -grade * Math.min(z, L)), normal: (x, z) => { const g = z > 0 && z < L ? grade : 0, n = Math.hypot(g, 1); return { x: 0, y: 1 / n, z: g / n }; } });
function go(w, ride, { secs = 8, speed = 9, x = 0, z = -4, yaw = 0, fps = 120, end = 1e9, bend } = {}) {
  const s = createSkater(w, { x, z, yaw, speed }), ev = [], log = []; let was = {}, t = 0; if (bend) bend(s);
  for (; t < secs && s.pos.z < end; t += 1 / fps) {
    const q = { ...emptyInput(), ...ride(s, t) }; q.press = q.grab && !was.grab ? 'grab' : q.special && !was.special ? 'special' : null; was = q;
    ev.push(...step(w, s, q, 1 / fps)); log.push({ t, yaw: s.yaw, v: Math.hypot(s.vel.x, s.vel.z), wob: s.hill ? s.hill.wob : 0, coffin: !!s.coffin, hand: !!(s.powerslide && s.powerslide.hand) }); if (s.bail > 0) break;
  }
  return { s, ev, log, t, names: ev.filter((e) => e.clean && /slideEnd|coffinEnd/.test(e.type)).map((e) => e.name), of: (n) => ev.filter((e) => e.type === n) };
}
const turned = (r) => { let a = 0; for (let i = 1; i < r.log.length; i++) { let d = r.log[i].yaw - r.log[i - 1].yaw; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; a += d; } return a; };
const slide = (from, to, more = {}) => (s, t) => ({ slide: t > from && t < to, ...(typeof more === 'function' ? more(s, t) : more) });
const hand = (from, to, steer = 0) => slide(from, to, (s, t) => ({ grab: t > from + 0.05 && t < to, steer: t > from - 0.1 && t < from + 0.05 ? steer : 0 }));

test('a hand down: the board comes round it, the way the slide went, and keeps more of its speed', () => {
  for (const fps of [30, 60, 120]) for (const side of [1, -1]) {
    const plain = go(hill(0), slide(0.4, 1.4, (s, t) => ({ steer: t > 0.3 && t < 0.45 ? side : 0 })), { secs: 1.38, fps }), bert = go(hill(0), hand(0.4, 1.4, side), { secs: 1.38, fps });
    assert.ok(Math.abs(turned(bert)) > Math.abs(turned(plain)) + 2, `${fps}: ${turned(bert)} and ${turned(plain)}`); assert.equal(Math.sign(turned(bert)), Math.sign(turned(plain)), 'on round the way you were turning');
    assert.ok(bert.log.at(-1).v > plain.log.at(-1).v + 2 && bert.log.at(-1).v < 8.5, `${bert.log.at(-1).v} and ${plain.log.at(-1).v}`); assert.ok(!(bert.s.bail > 0));
  }
});

test('named and paid by how far round, once; a plain slide is still a powerslide', () => {
  assert.deepEqual(go(hill(0), slide(0.4, 1.2)).names, ['Powerslide']);
  const short = go(hill(0), hand(0.4, 0.7)), half = go(hill(0), hand(0.4, 1.7)), full = go(hill(0), hand(0.4, 2.9), { speed: 11 });
  assert.deepEqual([short.names, half.names, full.names], [['Bertslide'], ['Bertslide 180'], ['Bertslide 360']]); const pts = [short, half, full].map((r) => r.of('slideEnd')[0].pts); assert.ok(pts[0] >= BERT.pts && pts[0] < pts[1] && pts[1] < pts[2], pts.join()); assert.ok(pts[2] <= BERT.pts + BERT.max * BERT.quarter);
  assert.ok(Math.abs(turned(half)) > 2.9 && Math.abs(turned(full)) > 5.8, 'as far as it says'); assert.equal(bertDone({ turned: 60 }).pts, BERT.pts + BERT.max * BERT.quarter, 'no more for spinning on the spot');
});

test('the hand alone holds the slide, a slide alone never puts it down, and it needs some speed', () => {
  const roll = go(hill(0), (s, t) => ({ slide: t > 0.4 && t < 0.6, grab: t > 0.5 && t < 1.9 })); assert.deepEqual(roll.names, ['Bertslide 180']); assert.equal(roll.of('manualStart').length, 0, 'no manual out of the same press');
  const slow = go(hill(0), hand(0.05, 1.5), { speed: 3.7, z: -40 }), top = Math.max(0, ...slow.log.filter((q) => q.hand).map((q) => q.v)); assert.ok(top === 0 || top > 2.5, `${top}`); assert.ok(!slow.log.at(-1).hand && !slow.s.powerslide);
  const man = go(hill(0), (s, t) => ({ grab: t > 0.5 && t < 1 })); assert.equal(man.of('manualStart').length, 1, 'grab by itself is a manual, as before'); assert.ok(!man.log.some((q) => q.hand));
});

test('on the banks of the concrete river, both sides', () => {
  const { world } = buildDry(); for (const z of [-150, -100, 60]) for (const [side, yaw] of [[1, 0.5], [-1, -0.5]]) { const r = go(world, hand(0.5, 1.6, side), { x: riverX(z), z, yaw, secs: 3 }); assert.ok(r.names.some((n) => /^Bertslide/.test(n)), `${z} ${side}: ${r.names} ${r.s.bail > 0 ? r.of('bail')[0].reason : ''}`); }
});

const lie = (from = 3, to = 1e9) => (s, t) => ({ push: true, special: t > from && t < to });
test('a coffin: only out of a tuck on a hill, faster than the tuck, hardly shaking, and harder to steer', () => {
  const tuck = go(hill(0.09), () => ({ push: true }), { secs: 40, end: 420 }), low = go(hill(0.09), lie(), { secs: 40, end: 420 }); assert.ok(low.log.some((q) => q.coffin) && low.log.at(-1).v > tuck.log.at(-1).v + 0.7 && low.t < tuck.t, `${low.log.at(-1).v} and ${tuck.log.at(-1).v}`);
  const wob = (r) => Math.max(...r.log.map((q) => q.wob)), a = go(hill(0.14), () => ({ push: true }), { secs: 14 }), b = go(hill(0.14), lie(), { secs: 14 }); assert.ok(wob(b) < wob(a) * 0.4, `${wob(b)} and ${wob(a)}`); assert.ok(!(b.s.bail > 0));
  const bend = (r) => (s, t) => ({ ...r(s, t), steer: t > 4 && t < 4.6 ? 1 : 0 }), x = go(hill(0.09), bend(() => ({ push: true })), { secs: 4.6 }), y = go(hill(0.09), bend(lie()), { secs: 4.6 }); assert.ok(Math.abs(turned(y)) < Math.abs(turned(x)) * 0.55 && Math.abs(turned(y)) > 0.03, `${turned(y)} and ${turned(x)}`);
  for (const [what, w, ride] of [['on the flat', hill(0), lie(1)], ['standing up', hill(0.09), (s, t) => ({ special: t > 3 })], ['on a ramp', hill(0.6, 30), lie(0.2)]]) assert.equal(go(w, ride, { secs: 6 }).of('coffinStart').length, 0, what);
});

test('up again when you let go, slide, brake, ollie or run out of hill; paid each time, but not for a bail', () => {
  const ends = { release: lie(3, 5), slide: (s, t) => ({ ...lie()(s, t), slide: t > 5 }), brake: (s, t) => ({ ...lie()(s, t), brake: t > 5 }), ollie: (s, t) => ({ ...lie()(s, t), ollie: t > 5 && t < 5.2 }) };
  for (const [k, r] of Object.entries(ends)) { const q = go(hill(0.09), r, { secs: 6 }), e = q.of('coffinEnd'); assert.equal(e.length, 1, k); assert.ok(e[0].clean && Math.abs(e[0].time - 2) < 0.1 && e[0].pts === COFFIN.pts, `${k} ${e[0].time}`); assert.ok(!q.s.coffin); }
  const out = go(hill(0.09, 90), lie(), { secs: 60 }); assert.ok(out.of('coffinEnd').length === 1 && !out.s.coffin && out.of('manualStart').length === 0);
});

test('friends and replays see both, in the same number of bytes, and old phones still read the rest', () => {
  const s = createSkater(hill(0), { x: 1, z: 2, yaw: 0.5, speed: 6 }), len = encodeState(s, 5).length, read = () => { const d = decodeState(encodeState(s, 5)); return d.s || d; };
  assert.ok(!read().coffin); s.tuck = true; s.coffin = { t: 1.2 }; assert.ok(read().coffin && read().tuck); assert.equal(encodeState(s, 5).length, len); assert.ok(snapRide(s, 1).coffin); s.coffin = null; s.tuck = false;
  s.powerslide = { time: 0.3, side: -1, hand: 1 }; assert.ok(read().powerslide.hand && read().powerslide.side === -1); assert.ok(snapRide(s, 1).powerslide.hand); s.powerslide.hand = 0; assert.ok(!read().powerslide.hand);
});

test('both are in the trick book and in the controls, for keys and for thumbs', () => {
  for (const n of ['Bertslide', 'Coffin']) assert.ok(bookNames().includes(n), n); assert.deepEqual(inBook('Bertslide 360'), ['Bertslide']); assert.equal(moveBook().filter((r) => /^(Bertslide|Coffin)/.test(r.name)).length, 2);
  for (const rows of [TOUCH_ROWS, KEY_ROWS]) for (const w of ['Bertslide', 'Coffin']) assert.equal(rows.filter((r) => r[1].startsWith(w)).length, 1, w); assert.match(msg('hillTip', { touch: true }), /DOWN/); assert.doesNotMatch(msg('hillTip', { touch: true }), /\bI\b/);
});
