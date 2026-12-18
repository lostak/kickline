import { test } from 'node:test';
import assert from 'node:assert/strict';
import { route, isTextField, submitFor } from '../src/keys.js';

const input = (type = 'text', extra = {}) => ({ tagName: 'INPUT', type, ...extra });
const body = { tagName: 'BODY' };
const ev = (code, o = {}) => ({ code, key: o.key || (code.startsWith('Key') ? code.slice(3).toLowerCase() : code), target: o.target || body, ctrlKey: !!o.ctrl, metaKey: !!o.meta, altKey: !!o.alt, shiftKey: !!o.shift });

test('typing in a text field never reaches the game', () => {
  for (const code of ['KeyJ', 'KeyR', 'KeyM', 'KeyC', 'Space', 'ArrowLeft', 'KeyG', 'KeyN']) {
    assert.equal(route(ev(code, { target: input() }), { view: 'play' }).act, 'text', code);
    assert.equal(route(ev(code, { target: { tagName: 'TEXTAREA' } }), { view: 'play' }).act, 'text', code);
    assert.equal(route(ev(code, { target: { tagName: 'DIV', isContentEditable: true } }), { view: 'play' }).act, 'text', code);
  }
});

test('game keys still work when nothing is focused', () => {
  for (const code of ['KeyJ', 'Space', 'KeyR', 'KeyC', 'KeyM']) assert.equal(route(ev(code), { view: 'play' }).act, 'game', code);
});

test('Ctrl/Cmd text keys go to the browser: copy, cut, paste, select all, undo, redo', () => {
  for (const code of ['KeyC', 'KeyX', 'KeyV', 'KeyA', 'KeyZ', 'KeyY']) {
    for (const t of [body, input()]) {
      const r = route(ev(code, { ctrl: true, target: t }), { view: 'play' });
      assert.deepEqual([r.act, r.prevent], ['text', false], `ctrl ${code}`);
      assert.equal(route(ev(code, { meta: true, target: t }), { view: 'globe' }).act, 'text', `cmd ${code}`);
    }
  }
  // Ctrl+C must not also cycle the camera, Ctrl+R must not restart the run
  assert.notEqual(route(ev('KeyC', { ctrl: true }), { view: 'play' }).act, 'game');
});

test('F5 and Ctrl+R refresh data in place (default reload prevented), even from a field', () => {
  for (const e of [ev('F5', { key: 'F5' }), ev('KeyR', { ctrl: true }), ev('KeyR', { meta: true }), ev('F5', { key: 'F5', target: input() })]) {
    assert.deepEqual(route(e, { view: 'play' }), { act: 'refresh', prevent: true });
  }
  // Ctrl+Shift+R stays a hard reload
  assert.equal(route(ev('KeyR', { ctrl: true, shift: true })).act, 'text');
});

test('Ctrl+F focuses the search on the globe, browser find mid-session', () => {
  assert.deepEqual(route(ev('KeyF', { ctrl: true }), { view: 'globe' }), { act: 'search', prevent: true });
  assert.deepEqual(route(ev('KeyF', { ctrl: true }), { view: 'play' }), { act: 'text', prevent: false });
});

test('Esc closes dialogs, from a field too', () => {
  assert.deepEqual(route(ev('Escape', { key: 'Escape' })), { act: 'close', prevent: false, field: false });
  assert.equal(route(ev('Escape', { key: 'Escape', target: input() })).field, true);
});

test('Enter submits single-line text fields only', () => {
  assert.equal(route(ev('Enter', { key: 'Enter', target: input('email') })).act, 'submit');
  assert.equal(route(ev('NumpadEnter', { key: 'Enter', target: input() })).act, 'submit');
  assert.equal(route(ev('Enter', { key: 'Enter', target: { tagName: 'TEXTAREA' } })).act, 'text');
  assert.equal(route(ev('Enter', { key: 'Enter', target: input('checkbox') })).act, 'text');
});

test('isTextField: text-like inputs only', () => {
  assert.equal(isTextField(input('search')), true);
  assert.equal(isTextField(input('range')), false);
  assert.equal(isTextField(input('checkbox')), false);
  assert.equal(isTextField(null), false);
});

test('submitFor submits the form, else clicks the button beside the field', () => {
  let submitted = 0, clicked = 0;
  assert.equal(submitFor({ form: { requestSubmit: () => submitted++ } }), true);
  assert.equal(submitted, 1);
  const btn = { click: () => clicked++ };
  const box = { querySelector: () => btn };
  assert.equal(submitFor({ parentElement: box }), true);
  assert.equal(clicked, 1);
  // a read-only field (the invite link) does not press Copy on Enter
  assert.equal(submitFor({ parentElement: box, readOnly: true }), false);
  assert.equal(clicked, 1);
});
