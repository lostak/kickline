import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Tutorial } from '../src/tutorial.js';

const sk = (vx, vz, yaw, grounded = true) => ({ vel: { x: vx, y: 0, z: vz }, yaw, grounded });

test('walks through every step from real actions, in order', () => {
  const t = new Tutorial();
  assert.equal(t.step.id, 'push');
  assert.equal(t.event({ type: 'pop' }), false, 'ollie does not count before its step');
  t.tick(sk(0, 2, 0)); assert.equal(t.step.id, 'push');
  t.tick(sk(0, 5, 0)); assert.equal(t.step.id, 'turn');
  for (let i = 0; i <= 40; i++) t.tick(sk(0, 5, (i / 40) * Math.PI));
  assert.equal(t.step.id, 'ollie');
  t.event({ type: 'pop' }); assert.equal(t.step.id, 'flip');
  t.event({ type: 'land', air: { flips: [], grabs: [] } }); assert.equal(t.step.id, 'flip', 'a plain landing is not a kickflip');
  t.event({ type: 'land', air: { flips: ['Kickflip'], grabs: [] } }); assert.equal(t.step.id, 'grab');
  t.event({ type: 'land', air: { flips: [], grabs: [{ name: 'Melon' }] } }); assert.equal(t.step.id, 'grind');
  t.event({ type: 'grindStart' }); assert.equal(t.step.id, 'slide');
  t.event({ type: 'slideStart' });
  assert.ok(t.done);
  assert.equal(t.step, null);
});

test('turning needs real rolling, not spinning in place or in the air', () => {
  const t = new Tutorial(); t.i = 1;
  for (let i = 0; i <= 40; i++) t.tick(sk(0, 0.2, (i / 40) * Math.PI));
  for (let i = 0; i <= 40; i++) t.tick(sk(0, 5, (i / 40) * Math.PI, false));
  assert.equal(t.step.id, 'turn');
});

test('touch players get touch wording', () => {
  assert.match(new Tutorial(true).text, /left pad/);
  assert.match(new Tutorial(false).text, /kbd/);
});
