// Poured slabs in yards (yard.js): on concrete, never on a beach, a lawn or dark asphalt. The colors are measured in the
// aerial pictures of the places named (linear light).
import test from 'node:test';
import assert from 'node:assert/strict';
import { YARD, slabShare, yardGLSL } from '../src/yard.js';

// a color as light as l and as warm as w ((r - b) / (l + 0.02)), its green in the middle
const color = (l, w) => { const d = w * (l + 0.02), b = l - 0.3 * d - 0.59 * d * 0.55; return [b + d, b + d * 0.55, b]; };
test('concrete has slabs, a beach has none', () => {
  for (const [name, l, w] of [['gray concrete', 0.4, 0], ['Amsterdam shipyard', 0.38, 0.22], ['Portland', 0.3, 0.1]]) assert.ok(slabShare(...color(l, w)) > 0.95, name);
  for (const [name, l, w] of [['Venice, dry sand', 0.4, 0.46], ['Venice, its grayest tenth', 0.4, 0.45], ['Bondi in the sun', 0.86, 0.35], ['Bondi, its grayest hundredth', 0.86, 0.27], ['Bondi, the south end', 0.83, 0.38]]) assert.equal(slabShare(...color(l, w)), 0, name);
});
test('no slabs in grass, on asphalt, in shade or on white paint', () => {
  assert.equal(slabShare(0.12, 0.2, 0.08), 0); assert.equal(slabShare(0.3, 0.4, 0.25), 0); assert.equal(slabShare(0.09, 0.09, 0.09), 0); assert.equal(slabShare(0.02, 0.02, 0.02), 0); assert.equal(slabShare(0.95, 0.95, 0.95), 0);
});
test('the shader uses the same numbers, and a joint is as wide as a real one', () => {
  for (const full of [true, false]) for (const v of [...YARD.warm, ...YARD.light, ...YARD.green, ...YARD.slab, YARD.joint]) assert.ok(yardGLSL(full).includes(v.toFixed(4)), String(v));
  assert.ok(YARD.joint >= 0.01 && YARD.joint <= 0.03); assert.ok(YARD.slab.every((v) => v >= 1.5 && v <= 4.5));
});
test('Low does less for every pixel: no smooth noise at all', () => { assert.ok(!yardGLSL(false).includes('kN(')); assert.ok(yardGLSL(true).includes('kN(')); });
