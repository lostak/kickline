// Tricks off the end of your thumb (flick.js): every flick there is, done by a thumb and by a stick, lands the trick its name says on the game's own physics.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FLICK, STICK, StickFlick, Thumb, around, footOf, nearWay, pressOf, trickOf, wayOf, withPress } from '../src/flick.js';
import { roundThumb } from '../src/flickui.js';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { World } from '../src/world.js';
import { scoreAir, FLIPS } from '../src/tricks.js';

const DT = 1 / 120, FEET = ['', 'dl', 'dr', 'u'], TO = { r: [1, 0], ur: [1, 1], u: [0, 1], ul: [-1, 1], l: [-1, 0], dl: [-1, -1], d: [0, -1], dr: [1, -1] }, unit = (w) => { const l = Math.hypot(...TO[w]); return TO[w].map((c) => c / l); };
// rides at 6 m/s; hands(t, s) -> { ollie, flick } once a frame of `fps`, as main.js does it
function ride(hands, fps = 60, secs = 2.6) {
  const w = new World([]), s = createSkater(w, { x: 0, z: 0, yaw: 0, speed: 6 }); const line = []; let t = 0, acc = 0, land = null, bails = 0, pops = 0;
  for (let f = 0; f < secs * fps; f++) {
    const h = hands(f / fps, s), inp = emptyInput(); inp.ollie = h.ollie; if (h.flick) { const p = pressOf(h.flick, h.air); if (p) line.push(p); }
    for (acc += 1 / fps; acc >= DT; acc -= DT) { for (const e of step(w, s, withPress(inp, line.shift() || null), DT) || []) { if (e.type === 'pop') pops++; if (e.type === 'bail') bails++; if (e.type === 'land' && !land) land = e; } t += DT; }
  }
  return { land, bails, pops, name: land && scoreAir(land.air).name, nollie: land && !!land.air.nollie };
}
// a thumb: down, pulled to the foot's side, held, flicked that way; shake: px it trembles
function thumb(foot, way, { k = 1, ms = 90, len = 75, shake = 1.5, fps = 60, start = 0.3, hold = 0.42, lift = true } = {}) {
  let had = '';
  const T = new Thumb(k), P = foot ? unit(foot).map((c) => c * 42 * k) : [0, 0], D = unit(way); let was = false, ollie = false, seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2 * shake;
  return (t) => {
    const a = t - start, x0 = 300, y0 = 600; if (a < 0) return { ollie: false }; const pull = Math.min(1, a / 0.14), g = Math.max(0, (a - hold) * 1000 / ms), x = x0 + P[0] * pull + D[0] * len * k * Math.min(1, g) + r(), y = y0 - P[1] * pull - D[1] * len * k * Math.min(1, g) + r();
    if (!was) { was = ollie = true; T.down(x, y, t * 1000); return { ollie }; } const over = lift && g > 1.05, same = `${x} ${y}` === had; had = `${x} ${y}`; if (same && !over) return { ollie };          // (no news from a thumb that lies still)
    const f = T.on ? (over ? T.up(x, y, t * 1000) : T.move(x, y, t * 1000)) : null; if (f || over) ollie = false; return { ollie, flick: f };
  };
}
const want = (foot, way) => trickOf(foot, way).name.replace('Nollie ', '');

test('every flick of a thumb lands the trick by its name: on small and large phones, 30 to 120 pictures a second, slow flicks and quick ones', () => {
  let n = 0; for (const foot of FEET) for (const { way, name } of around(foot)) for (const o of [{}, { k: 1.3, ms: 60 }, { fps: 30, ms: 130 }, { fps: 120, ms: 110, shake: 3 }, { shake: 0 }, { shake: 0, fps: 30, ms: 70 }]) {
    const r = ride(thumb(foot, way, o), o.fps || 60), at = `${foot || 'straight'} ${way} ${JSON.stringify(o)}: ${r.name}`; assert.equal(r.bails, 0, at); assert.equal(r.pops, 1, at); assert.ok(r.name.includes(want(foot, way)), `${at}, not ${name}`); assert.equal(r.nollie, foot === 'u', at); n++;
  }
  assert.equal(n, 20 * 6);
});
test('the same with the right stick of a gamepad, and letting go of it is an ollie', () => {
  for (const foot of FEET) for (const { way } of around(foot)) for (const fps of [30, 60, 120]) {
    const S = new StickFlick(), from = foot === 'u' ? [0, 1] : foot ? unit(foot) : [0, -1], to = unit(way), r = ride((t) => { const a = t - 0.3, g = Math.min(1, Math.max(0, (a - 0.4) / 0.07)), back = a > 0.56 ? 0 : 1; if (a < 0) return S.look(0, 0, t); return S.look((from[0] + (to[0] - from[0]) * g) * back, (from[1] + (to[1] - from[1]) * g) * back, t); }, fps);
    assert.equal(r.bails, 0, `${foot} ${way} ${fps}`); assert.ok(r.name.includes(want(foot, way)), `${foot} ${way} at ${fps}: ${r.name}`); assert.equal(r.nollie, foot === 'u'); assert.equal(r.pops, 1);
  }
  const S = new StickFlick(), r = ride((t) => S.look(0, t > 0.3 && t < 0.8 ? -1 : 0, t)); assert.equal(r.name, 'Ollie'); assert.equal(r.pops, 1);
  // looking a little to the side with it is no crouch
  const Q = new StickFlick(); for (let t = 0; t < 1; t += 1 / 60) assert.equal(Q.look(0.9, 0.1, t).ollie, false); for (let t = 1; t < 2; t += 1 / 60) assert.equal(Q.look(0, -0.3, t).ollie, false);
});
test('letting go as ever is an ollie as ever: a tap, a long hold, a thumb that rolls as it lifts', () => {
  for (const roll of [0, 8, 20]) for (const hold of [60, 400, 1200]) {
    const T = new Thumb(); T.down(100, 100, 0); let f = null; for (let t = 16; t < hold; t += 16) f = f || T.move(100 + Math.sin(t) * 2, 100, t); for (let k = 1; k <= 3; k++) f = f || T.move(100 - (roll * k) / 3, 100, hold + k * 16); f = f || T.up(100 - roll, 100, hold + 60); assert.equal(f, null, `${roll} px after ${hold} ms`);
  }
  // pulled about slowly: no flick either, and lifted there it is an ollie
  const T = new Thumb(); T.down(0, 0, 0); let f = null; for (let t = 16; t <= 1600; t += 16) f = f || T.move(t * 0.06, -t * 0.03, t); assert.equal(f || T.up(96, -48, 1610), null);
});
test('in the air a flick is a flip at once, one of eight; the same trick is never in two ways of one place', () => {
  const names = around('', true).map((q) => q.name); assert.equal(new Set(names).size, 8); for (const foot of FEET) { const L = around(foot).map((q) => q.name); assert.equal(new Set(L).size, L.length); }
  // every plain flip of the book has a flick
  const all = new Set([...FEET.flatMap((q) => around(q)), ...around('', true)].map((q) => q.name)); for (const key of ['flip', 'shove', 'special']) for (const t of Object.values(FLIPS[key])) assert.ok(all.has(t.name), t.name);
  for (const { way, name } of around('', true)) {
    let T = null, ollie = false; const D = unit(way), r = ride((t, s) => { if (t < 0.3) return { ollie: false }; if (t < 0.9) return { ollie: true }; const a = (t - 0.98) * 1000; if (a < 0) return { ollie: false }; if (!T) { T = new Thumb(); T.down(0, 0, a); return { ollie: false }; } const g = Math.min(1, a / 80), x = D[0] * 70 * g, y = -D[1] * 70 * g, f = T.on ? (g >= 1 ? T.up(x, y, a) : T.move(x, y, a)) : null; return { ollie, flick: f, air: !s.grounded }; });
    assert.ok(r.name.includes(name), `${way}: ${r.name}, not ${name}`); assert.equal(r.bails, 0, name);
  }
});
test('ways, feet and the stick\'s own direction', () => {
  for (const [w, v] of Object.entries(TO)) { assert.equal(wayOf(...v), w); assert.equal(wayOf(v[0] * 40, v[1] * 40), w); } assert.equal(footOf(-5, -5), ''); assert.equal(footOf(0, -60), '', 'straight back is how you stand'); assert.equal(footOf(-40, -40), 'dl'); assert.equal(footOf(40, -5), 'dr'); assert.equal(footOf(0, 40), 'u');
  assert.equal(nearWay('', -0.5, 0.9), 'ul'); assert.equal(nearWay('', 0, -1), null, 'straight down is no trick from there'); assert.equal(pressOf({ foot: 'u', x: 0, y: 1 }), null); assert.equal(pressOf(null), null);
  // the flick's direction is its own: whatever the left stick does goes on, and is not overwritten
  const inp = { ...emptyInput(), dir: 'r', diag: 'dr', steer: 0.7, ollie: true }, q = withPress(inp, pressOf({ foot: '', x: -1, y: 1 })); assert.equal(q.press, 'flip'); assert.equal(q.dir, 'n'); assert.equal(q.diag, null); assert.equal(q.steer, 0.7); assert.equal(inp.dir, 'r'); assert.equal(withPress(inp, 'grab').press, 'grab'); assert.equal(withPress(inp, null).dir, 'r');
  const T = new Thumb(); T.down(0, 0, 0); assert.ok(!T.names(FLICK.names - 20) && T.names(FLICK.names + 10)); assert.ok(STICK.full > STICK.held);
});
test('the names stand round the thumb: none cut, none on another, each to its own side, in any corner of any screen', () => {
  const size = (n) => [18 + n.length * 7.4, 25]; for (const view of [{ w: 390, h: 844, t: 30, r: 0, b: 20, l: 0 }, { w: 844, h: 390, t: 0, r: 30, b: 20, l: 34 }, { w: 320, h: 568, t: 0, r: 0, b: 0, l: 0 }]) for (const foot of FEET) for (const [x, y] of [[view.w - 110, view.h - 55], [view.w - 40, view.h - 40], [60, view.h - 60], [view.w / 2, view.h / 2], [view.w - 30, view.h * 0.45]]) {
    const L = around(foot), S = Object.fromEntries(L.map((q) => [q.way, size(q.name.replace('Frontside', 'FS').replace('Nollie ', 'N. '))])), at = roundThumb(x, y, S, view), B = L.map(({ way, name }) => ({ name, way, x: at[way][0], y: at[way][1], w: S[way][0], h: S[way][1] }));
    for (const [i, a] of B.entries()) { const n = `${a.name} at ${x}, ${y} of ${view.w}`; assert.ok(a.x >= view.l && a.y >= view.t && a.x + a.w <= view.w - view.r && a.y + a.h <= view.h - view.b, `${n} is cut`); for (const b of B.slice(i + 1)) assert.ok(a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y + 0.01 || b.y + b.h <= a.y + 0.01, `${n} on ${b.name}`); }
    const mid = (w) => B.filter((q) => q.way === w).map((q) => q.x + q.w / 2)[0]; if (mid('l') !== undefined && mid('r') !== undefined) assert.ok(mid('l') < mid('r'));
  }
});
