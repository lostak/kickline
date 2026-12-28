// Everybody stands on the ground as it is drawn (src/surface.js): on a street, a path, a railway's bed, which lie a little over the land
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { SKIN, Skin, standOn } from '../src/surface.js'; import { carHeight, wheelHeight } from '../src/bridges.js'; import { LIFT } from '../src/trafficview.js'; import { stepSlam } from '../src/render.js';
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} is not ${b} (to ${e})`), land = (x, z) => 0.2 * x - 0.05 * z;
// a street 7 m wide along z, 6 cm over sloping land
const street = (lift = 0.06, half = Infinity) => { const pos = [], idx = []; for (let j = 0; j <= 40; j++) for (const x of [-3.5, 0, 3.5]) { const z = -50 + j * 2.5; pos.push(x, land(x, z) + lift, z); } for (let j = 0; j < 40; j++) for (let i = 0; i < 2; i++) { const a = j * 3 + i; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); } return new Skin().add(pos, idx, half); };
const world = (skin) => ({ height: land, skin });

test('the street is found where it lies, on a slope too, and nowhere else', () => {
  const S = street(); for (let x = -3.4; x < 3.5; x += 0.37) for (let z = -49; z < 50; z += 1.7) near(S.over(x, z, land(x, z)), 0.06, 1e-9, `${x},${z}`); assert.equal(S.over(3.6, 0, land(3.6, 0)), 0); assert.equal(S.over(0, 51, land(0, 51)), 0);
  assert.equal(S.over(0, 0, land(0, 0) - 5), 0, 'a street on a bridge overhead is not under your feet'); assert.equal(S.over(0, 0, land(0, 0) + 0.14), 0, 'a curb is higher than the street'); assert.ok(street(0.06, 20).n < S.n);
  const flat = new Skin().add([0, 0.05, 0, 0, 0.05, 4, 4, 0.05, 0, 0, 0.12, 0, 0, 0.12, 4, 4, 0.12, 0]); near(flat.over(1, 1, 0), 0.12, 1e-9, 'the higher of two');
});
test('rolling: as high as the street, and over its edge without a jump', () => {
  const st = { up: 0, x: NaN, z: NaN }, W = world(street()), s = { grounded: true, pos: { x: 0, y: land(0, 0), z: 0 } }; near(standOn(st, s, 1 / 60, W), 0.06, 1e-9, 'put there: at once');
  let was = st.up; for (let i = 0; i < 80; i++) { s.pos.x += 6 / 60; s.pos.y = land(s.pos.x, 0); const up = standOn(st, s, 1 / 60, W); assert.ok(Math.abs(up - was) <= SKIN.RATE / 60 + 1e-9); was = up; } assert.equal(was, 0, 'off it');
});
test('a jump, a rail and a wall: where they really are', () => {
  const W = world(street()), up = (o, y = 0) => { const st = { up: 0, x: NaN, z: NaN }; return standOn(st, { grounded: false, ...o, pos: { x: 0, y: land(0, 0) + y, z: 0 } }, 1 / 60, W); };
  near(up({}, 0), 0.06, 1e-9); near(up({}, SKIN.HIGH / 2), 0.03, 1e-9); assert.equal(up({}, SKIN.HIGH), 0); assert.equal(up({ grind: {} }, 0.1), 0); assert.equal(up({ wallride: {} }, 0), 0); assert.equal(standOn({ up: 0, x: 0, z: 0 }, { grounded: true, pos: { x: 0, y: 0, z: 0 } }, 1 / 60, { height: land }), 0, 'before it is known: none');
});
test('a board that flew off comes to lie on the street, not in it', () => {
  const lie = (skin) => { const sl = { v: { x: 0.2, y: 0, z: 0 }, p: { x: 0, y: 0.5, z: 0 }, rx: 0, ry: 0, wx: 0, wy: 0 }; for (let i = 0; i < 240; i++) stepSlam(sl, 1 / 60, { height: () => 0, skin }); return sl.p.y; }; near(lie({ over: () => 0.06 }) - lie(null), 0.06, 1e-6);
});
test('cars: on the street\'s surface, on a bridge\'s deck and not over it, and no step where it begins', () => {
  const W = { tops: (x) => (x < 0 ? null : Math.min(5, x * 0.1)), height: (x, z, bare) => (bare ? 0 : Math.max(0, Math.min(5, x * 0.1))) }, at = (x) => wheelHeight(W, x, 0, { up: true, y: Math.max(0, Math.min(5, x * 0.1)) }, LIFT) + LIFT; near(at(-3), LIFT, 1e-9); near(at(80), 5, 1e-9); let was = at(-1); for (let x = -1; x < 60; x += 0.1) { const y = at(x); assert.ok(y - was < 0.0101 && y - was > -1e-9); was = y; } assert.equal(wheelHeight({ height: () => 2 }, 0, 0, null, LIFT), carHeight({ height: () => 2 }, 0, 0));
});
test('parked cars stand as high as those that drive; streets, paths and railways are told to it', () => {
  const src = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8'); assert.equal((src.match(/S\.y \+ LIFT, c\.z/g) || []).length, 1); assert.match(src, /const ROAD_LIFT = 0\.06/); assert.equal(LIFT, 0.06); assert.equal((src.match(/\(this\.skins \|\| \(this\.skins = \[\]\)\)\.push\(m\)/g) || []).length, 3);
});
test('fast: a question costs next to nothing', () => { const S = street(), t = performance.now(); let n = 0; for (let i = 0; i < 100000; i++) n += S.over((i % 70) * 0.1 - 3.5, (i % 90) - 45, 0); const us = (performance.now() - t) / 100; assert.ok(us < 5 && n > 0, `${us.toFixed(2)} us`); });
