// Small physics-adjacent helpers and the shortcut router's remaining branches (round 2, Dec 18 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrapAngle, grindName, EDGE_ZONE } from '../src/physics.js';
import { route, isEditing, isTextField } from '../src/keys.js';

const close = (a, b, eps = 1e-12) => assert.ok(Math.abs(a - b) <= eps, `${a} vs ${b}`);

test('wrapAngle folds any angle into (−π, π]', () => {
  close(wrapAngle(0), 0);
  close(wrapAngle(Math.PI / 2 + 2 * Math.PI), Math.PI / 2);
  close(wrapAngle(-Math.PI / 2 - 6 * Math.PI), -Math.PI / 2);
  close(wrapAngle(3 * Math.PI / 2), -Math.PI / 2);
  close(Math.abs(wrapAngle(Math.PI)), Math.PI);
  for (let a = -20; a <= 20; a += 0.37) {
    const w = wrapAngle(a);
    assert.ok(w > -Math.PI - 1e-12 && w <= Math.PI + 1e-12, `${a} → ${w}`);
    close(Math.cos(w), Math.cos(a), 1e-9); close(Math.sin(w), Math.sin(a), 1e-9);
  }
  assert.equal(EDGE_ZONE, 25);
});

test('grindName: coping, ledge and rail, straight vs across', () => {
  assert.deepEqual([['coping', 'straight'], ['coping', 'slide'], ['ledge', 'straight'], ['ledge', 'slide'], ['rail', 'straight'], ['rail', 'slide'], [undefined, 'straight']].map(([r, k]) => grindName(r, k)),
    ['Coping 50-50', 'Coping Slide', '5-0 Grind', 'Noseslide', '50-50 Grind', 'Boardslide', '50-50 Grind']);
});

test('focused sliders, checkboxes and selects keep their keys; buttons do not', () => {
  const ev = (code, target) => ({ code, key: code, target, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false });
  for (const t of [{ tagName: 'INPUT', type: 'range' }, { tagName: 'INPUT', type: 'checkbox' }, { tagName: 'SELECT' }]) {
    assert.equal(isEditing(t), true, t.type || t.tagName);
    assert.equal(route(ev('ArrowLeft', t), { view: 'play' }).act, 'text');
  }
  assert.equal(isTextField({ tagName: 'input', type: 'TEXT' }), true, 'case-insensitive tag and type');
  assert.equal(isEditing({ tagName: 'BUTTON' }), false);
  assert.equal(route(ev('KeyJ', { tagName: 'BUTTON' }), { view: 'play' }).act, 'game');
  assert.equal(isEditing(null), false);
  assert.equal(route({ code: 'KeyJ', key: 'j', altKey: true, target: null }, { view: 'play' }).act, 'text', 'Alt combos go to the browser');
});
