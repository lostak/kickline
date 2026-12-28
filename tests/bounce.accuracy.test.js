// Light that bounces (src/bounce.js): as much as the sun, the ground and the walls give, in their colors, where it can get to.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BOUNCE, BOUNCE_GLSL, GROUND, SHADY_GLSL, SUNNY, bounce, bounceAt, cellsOf, wallCells } from '../src/bounce.js';
import { LAMPS, setBounce, setLightField, sunBounce } from '../src/nightlight.js';

const all = (g) => { let r, n = 0; do { r = g.next(); n++; } while (!r.done); all.steps = n; return r.value; }, sum = (a) => a[0] + a[1] + a[2];
// a street 24 m wide between two rows of houses 12 m high that run with z: red ones on the left (x < -12), white ones on the right
const RED = [0.4, 0.06, 0.04], WHITE = [0.7, 0.7, 0.68], H = 60, rows = [{ pts: [{ x: -30, z: -50 }, { x: -30, z: 50 }, { x: -12, z: 50 }, { x: -12, z: -50 }], rgb: RED }, { pts: [{ x: 12, z: -50 }, { x: 12, z: 50 }, { x: 30, z: 50 }, { x: 30, z: -50 }], rgb: WHITE }];
const street = (x, z) => (Math.abs(z) < 50 && Math.abs(x) > 12 && Math.abs(x) < 30 ? 12 : 0), made = (sun, o = {}) => all(bounce({ height: street, bare: () => 0, half: H, sun, buildings: rows, ...o }));
test('a wall before wide sunny ground gets half of what the ground gives back, and what bounces on', () => {
  const f = all(bounce({ height: () => 0, bare: () => 0, half: H, sun: { x: 0.3, y: 0.8, z: 0 } })), up = 0.8 / Math.hypot(0.3, 0.8), e = bounceAt(f, [0, 3, 0], [1, 0, 0]);
  e.forEach((v, q) => assert.ok(Math.abs(v - 0.5 * GROUND[q] * up * BOUNCE.AGAIN) < 0.02, `${q}: ${v}`)); assert.ok(sum(bounceAt(f, [0, 0, 0], [0, 1, 0])) < 0.01, 'level ground gets none from level ground'); assert.ok(sum(bounceAt(f, [0, 3, 0], [0, -1, 0])) > 1.9 * sum(e), 'what looks down gets the most');
});
test('the sunny wall colors the street before it: red beside the red one, and hardly beside the white one in its own shade', () => {
  const f = made({ x: 1, y: 0.9, z: 0 }), red = bounceAt(f, [-9, 0, 0], [0, 1, 0]), far = bounceAt(f, [9, 0, 0], [0, 1, 0]);      // (the sun stands over the right row: it shines on the left one)
  assert.ok(red[0] > 0.03 && red[0] > 1.6 * red[1], red.join()); assert.ok(far[0] < red[0] * 0.75, far.join());
  const back = made({ x: -1, y: 0.9, z: 0 }), white = bounceAt(back, [9, 0, 0], [0, 1, 0]); assert.ok(Math.abs(white[0] / white[1] - 1) < 0.15, white.join());
});
test('low sun, the street in shade: only the top of the wall shines, so there is less; no sun, no light', () => {
  const low = bounceAt(made({ x: 1, y: 0.2, z: 0 }), [-9, 0, 0], [0, 1, 0]), high = bounceAt(made({ x: 1, y: 0.9, z: 0 }), [-9, 0, 0], [0, 1, 0]); assert.ok(sum(low) < sum(high) * 0.6, `${low} ${high}`);
  assert.ok(sum(bounceAt(made({ x: 1, y: -0.2, z: 0 }), [0, 1, 0], [1, 0, 0])) < 0.01);
});
test('nothing comes through a house: behind the row it is as if the wall in front were not there', () => {
  const f = made({ x: 1, y: 0.9, z: 0 }), none = made({ x: 1, y: 0.9, z: 0 }, { buildings: rows.map((b) => ({ ...b, rgb: [0.0001, 0.0001, 0.0001] })) }), a = bounceAt(f, [-44, 0, 0], [0, 1, 0]), b = bounceAt(none, [-44, 0, 0], [0, 1, 0]); assert.ok(sum(a) - sum(b) < 0.02, `${a} ${b}`);
});
test('it is worked out in small steps, on a grid of a sensible size, with nothing at its rim', () => {
  const f = made({ x: 1, y: 0.9, z: 0 }); assert.ok(all.steps > 60); assert.equal(f.n, 60); assert.equal(cellsOf(900), BOUNCE.MOST); for (let i = 0; i < f.n; i++) assert.equal(f.px[i * 4] + f.px[(f.n * f.n - 1 - i) * 4], 0);
});
test('a wall has the color of its own house, turned ones too', () => {
  const d = Math.SQRT1_2 * 20, w = all(wallCells([{ pts: [{ x: 0, z: -d }, { x: -d, z: 0 }, { x: 0, z: d }, { x: d, z: 0 }], rgb: RED }, { pts: [{ x: 9, z: 9 }, { x: 9, z: 20 }, { x: 20, z: 20 }, { x: 20, z: 9 }], rgb: WHITE }], 60, 60)), at = (x, z) => w[(Math.floor((z + 60) / 2) * 60 + Math.floor((x + 60) / 2)) * 3];
  assert.ok(Math.abs(at(1, 1) - 0.4) < 1e-6 && Math.abs(at(13, 13) - 0.7) < 1e-6 && at(-40, 0) === 0);
});
test('the lamps have the texture by night, the sun by day, and each has its own again after the other', () => {
  const lamps = { px: new Uint8Array(16), N: 2, half: 50, y0: 3, span: 4 }, sun = { px: new Uint8Array(64), n: 4, half: 80 }; LAMPS.k.value = 0; setLightField(lamps); const night = LAMPS.tex.value; setBounce(sun);
  assert.notEqual(LAMPS.tex.value, night); assert.equal(LAMPS.box.value.x, 80); assert.ok(sunBounce(2, 1, 1)); assert.equal(LAMPS.sun.value.r, 2);
  LAMPS.k.value = 0.7; assert.ok(!sunBounce(2, 1, 1)); assert.equal(LAMPS.sun.value.r, 0, 'never both'); assert.equal(LAMPS.tex.value, night); assert.deepEqual(LAMPS.box.value.toArray(), [50, 0.01, 3, 4]);
  LAMPS.k.value = 0; sunBounce(1, 1, 1); assert.equal(LAMPS.box.value.x, 80); setBounce(null); assert.equal(LAMPS.tex.value, night); setLightField(null);
});
test('the shader does what bounceAt does, only not in full sun', () => { assert.ok(SHADY_GLSL.includes(`* ${SUNNY.toFixed(2)})`) && BOUNCE_GLSL.includes('kShady')); assert.ok(BOUNCE_GLSL.includes(`* ${BOUNCE.OUT.toFixed(2)} +`) && BOUNCE_GLSL.includes(`(${BOUNCE.AGAIN.toFixed(2)} * kShady`) && BOUNCE_GLSL.includes('mix(1.0 - kLn, 1.0 - 0.4 * abs(kLn), kGi.a)')); });
