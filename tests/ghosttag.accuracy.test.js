// A rider whose updates stopped (Interp.stale, STALE_MS) is marked on their name tag, so a frozen
// ghost reads as "their connection", not as someone standing still; it clears when they're back.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const texts = [];
const ctx2d = new Proxy({}, { get: (t, k) => (k === 'fillText' ? (s) => texts.push(s) : k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = globalThis.document || { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }) };
const { Scene3D, nameTag } = await import('../src/render.js');


const pose = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, grounded: true, crouch: 0, pushPhase: 0 };
const world = { height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }) };

test('name tag: normal, then faded with "· lag" while lagging, then normal again; old tags are freed', () => {
  const added = [], removed = [];
  const fake = { scene: { add: (o) => added.push(o), remove: (o) => removed.push(o) }, world };
  const up = (lagging) => Scene3D.prototype.updateGhosts.call(fake, [{ id: 'b', name: 'Bo', color: '#58c4ff', look: '', s: pose, lagging }], 1 / 60, world);
  texts.length = 0;
  up(false);
  const gh = fake.ghosts.get('b');
  assert.equal(gh.tag.material.opacity, 1);
  assert.deepEqual(texts, ['Bo']);
  const first = gh.tag;
  let freed = 0; first.material.dispose = () => { freed++; };
  up(true);
  assert.notEqual(gh.tag, first, 'a new tag');
  assert.equal(freed, 1, 'the old tag\'s material is disposed (no GPU leak per lag blip)');
  assert.equal(gh.tag.userData.lag, true);
  assert.ok(gh.tag.material.opacity < 0.7, 'faded');
  assert.equal(texts.at(-1), 'Bo · lag');
  const lagTag = gh.tag;
  up(true);
  assert.equal(gh.tag, lagTag, 'no rebuild every frame while still lagging');
  up(false);
  assert.equal(gh.tag.userData.lag, false);
  assert.equal(texts.at(-1), 'Bo');
  assert.equal(gh.tag.parent, gh.sk.root);
  // the rider leaves: removed from the scene
  Scene3D.prototype.updateGhosts.call(fake, [], 1 / 60, world);
  assert.equal(fake.ghosts.size, 0);
  assert.equal(removed.at(-1), gh.sk.root);
});

test('long names are cut so "· lag" still fits', () => {
  texts.length = 0;
  nameTag('Superlongname_16', '#fff', true);
  assert.equal(texts.at(-1), 'Superlongna · lag');

});
