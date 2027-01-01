import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { route, isTextField, submitFor } from '../src/keys.js';
import { takenBy } from './takenkeys.mjs';
import { KEY_ROWS, MESSAGES, msg, inputParts } from '../src/controls.js';
import { moveBook } from '../src/tricks.js';
import { STEPS } from '../src/tutorial.js';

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

// Bradley, Jan 1 2027: "for any hotkeys moving forward - in any app - lets make sure they are actually usable and not overridden."
test('no key the game names is one Windows or the browser takes, and every one of them does something', () => {
  const src = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), html = src('index.html'), named = new Map();
  const put = (k, where) => { if (!named.has(k)) named.set(k, where); };
  const caps = (t, where) => { for (const p of inputParts(t)) if (p.cap) for (const k of p.text.split('+')) put(k, where); };
  const words = (t, where) => {
    for (const m of String(t).matchAll(/<kbd>([^<]+)<\/kbd>/g)) put(m[1], where);
    for (const m of String(t).replace(/<[^>]+>/g, '').matchAll(/\b(?:[Pp]ress|[Hh]old|[Ll]et go of|[Tt]ap|then|,|or) (Shift|Ctrl|Alt|Tab|Space|Esc|Enter|F\d+|[B-HJ-Z])\b|\b(Shift|Ctrl|Alt|Tab|Space|F\d+|[B-HJ-Z]) (?:to|for|puts|picks|turns?|undoes|copies)\b/g)) put(m[1] || m[2], where);
  };
  for (const [k, v] of KEY_ROWS) { caps(k, 'controls list'); words(v, 'controls list'); if (/Shift|Ctrl|Alt|Tab/.test(v)) put(/Shift|Ctrl|Alt|Tab/.exec(v)[0], `controls list: ${k}`); }
  for (const id of MESSAGES) { const t = msg(id, {}, 'deck'); words(t, id); const sys = /\b(Shift|Ctrl|Alt|Tab|Caps Lock|F\d+)\b/.exec(t); if (sys) put(sys[0], id); }
  for (const r of moveBook()) { caps(r.input, r.name); caps(r.group.replace(/^[^(]*/, ''), r.group); }
  for (const st of STEPS) words(st.key, `tutorial ${st.id}`);
  for (const m of html.matchAll(/<kbd>([^<]+)<\/kbd>/g)) put(m[1], 'index.html');
  for (const m of html.matchAll(/title="[^"]* \((\w+)\)"/g)) if (/^([A-Z]|Space|Shift|Esc|Ctrl|Alt|Tab|F\d+)$/.test(m[1])) put(m[1], 'index.html title');
  assert.ok(named.size >= 24 && ['F', 'W', 'Space', 'J', 'U', 'X', 'Z'].every((k) => named.has(k)), `the names were found: ${[...named.keys()].join(' ')}`);
  const code = ['src/main.js', 'src/make.js', 'src/studio.js', 'src/keys.js'].map(src).join('\n');
  for (const [k, where] of named) {
    assert.equal(takenBy(k), null, `${k} (${where}) is taken by ${takenBy(k)}`);
    const c = { Space: 'Space', Esc: 'Escape', Enter: 'Enter' }[k] || `Key${k}`;
    assert.match(code, new RegExp(`\\b${c}\\b`), `${k} (${where}) is listened to`);
  }
  for (const k of ['Shift', 'Ctrl', 'Alt', 'Tab', 'F5', 'F12', 'Ctrl+W', 'Ctrl+Shift+N', 'Alt + F4', '/', 'Caps Lock']) assert.ok(takenBy(k), k);
  for (const k of ['F', 'W', 'Space', 'Esc', 'Q', '1']) assert.equal(takenBy(k), null, k);
  // the slide (one a press) and running have a key of their own besides Shift, in the park and in the locker
  assert.match(src('src/main.js'), /inp\.slide = has\('KeyF', 'ShiftLeft', 'ShiftRight'\)/); assert.match(src('src/garage.js'), /k\.has\('KeyF'\) \|\| k\.has\('ShiftLeft'\)/);
  // F is the browser's only with Ctrl; building leaves F1 to F12 to the browser
  assert.equal(route(ev('KeyF'), { view: 'play' }).act, 'game'); assert.equal(route(ev('KeyF', { ctrl: true }), { view: 'play' }).act, 'text');
});
