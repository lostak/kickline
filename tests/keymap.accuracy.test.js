// Your own keys (src/keymap.js): choosing one swaps two, every key does one thing, none is one the computer takes, and every
// line of the game that names a key names yours.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { ACTIONS, CODES, MIRROR, gameKey, realKey, cleanKeys, choose, mirrored, nameOf, setKeys, keyName, keyed, doesWhat } from '../src/keymap.js';
import { refused } from '../src/keyroom.js';
import { msg, MESSAGES, KEY_ROWS, inputParts, titled, blurbFor } from '../src/controls.js';
import { moveListHTML, keyListHTML } from '../src/moveview.js';
import { moveBook } from '../src/tricks.js';
import { STEPS, Tutorial } from '../src/tutorial.js';
import { lessons, film } from '../src/lessons.js';
import { createWorld } from '../src/world.js';
import { readFileSync } from 'node:fs';
import { takenBy } from './takenkeys.mjs';

afterEach(() => setKeys({}, null));
const rnd = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
test('every key the game listens for while you skate can be chosen, once', () => {
  assert.equal(new Set(CODES).size, CODES.length); const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const heard = new Set([...main.matchAll(/k === '(Key[A-Z]|Space)'/g), ...main.matchAll(/\b(Key[A-Z]): '(?:flip|grab|shove|special|u|d|l|r)'/g), ...main.matchAll(/has\('(Key[A-Z]|Space)'/g)].map((m) => m[1]));
  assert.deepEqual([...heard].sort(), [...CODES].sort()); for (const c of CODES) assert.ok(doesWhat(c));
});
test('choosing a key swaps the two, whatever you choose after whatever', () => {
  const to = choose({}, 'KeyJ', 'KeyU'); assert.deepEqual(to, { KeyU: 'KeyJ', KeyJ: 'KeyU' }); assert.equal(realKey(to, 'KeyJ'), 'KeyU'); assert.equal(gameKey(to, 'KeyJ'), 'KeyU'); assert.deepEqual(choose(to, 'KeyJ', 'KeyJ'), {});
  // a key that did nothing: now it does, and the old one does nothing
  const semi = choose({}, 'KeyK', 'Semicolon'); assert.equal(gameKey(semi, 'Semicolon'), 'KeyK'); assert.equal(gameKey(semi, 'KeyK'), 'Semicolon'); assert.equal(doesWhat('Semicolon'), '');
  const R = rnd(7), all = [...CODES, 'Semicolon', 'Comma', 'KeyQ', 'KeyO', 'Numpad4', 'Digit0']; let m = {};
  for (let i = 0; i < 3000; i++) {
    const g = CODES[Math.floor(R() * CODES.length)], k = all[Math.floor(R() * all.length)]; m = choose(m, g, k); assert.equal(realKey(m, g), k);
    if (i % 50 === 0) { assert.equal(new Set(CODES.map((c) => realKey(m, c))).size, CODES.length); assert.deepEqual(cleanKeys(JSON.parse(JSON.stringify(m))), m); for (const c of CODES) assert.equal(gameKey(m, realKey(m, c)), c); }
  }
});
test('what was kept wrong is thrown out, never half used', () => {
  for (const bad of [null, 'x', [], { KeyJ: 'KeyU' }, { KeyJ: 'KeyU', KeyK: 'KeyU' }, { Tab: 'KeyJ', KeyJ: 'Tab' }, { KeyJ: 5 }, { ShiftLeft: 'KeyF', KeyF: 'ShiftLeft' }]) assert.deepEqual(cleanKeys(bad), {}, JSON.stringify(bad)); assert.deepEqual(cleanKeys({ KeyJ: 'KeyJ' }), {});
});
test('a key the computer or the browser takes is refused, with the reason', () => {
  for (const k of ['ShiftLeft', 'ShiftRight', 'ControlLeft', 'AltRight', 'MetaLeft', 'CapsLock', 'Tab', 'F5', 'F12', 'Backspace', 'Slash', 'Quote', 'Backquote', 'NumLock', 'PrintScreen']) assert.match(refused(k), /^Your computer uses /, k);
  for (const k of ['ArrowUp', 'Digit3', 'Escape', 'Enter', 'PageUp', 'MediaPlayPause', '']) assert.ok(refused(k), k); assert.match(refused('ShiftLeft'), /Sticky Keys/);
  for (const k of [...CODES, 'KeyQ', 'Semicolon', 'Numpad5', 'Digit8', 'BracketLeft']) { assert.equal(refused(k), '', k); assert.equal(takenBy(nameOf(k)), null, k); }
});
test('swapped hands: every pair once, and steering and tricks change sides', () => {
  const m = mirrored(); assert.deepEqual(cleanKeys(m), m); assert.equal(new Set(MIRROR.flat()).size, 12); setKeys(m); assert.equal(keyed('A + L'), 'J + D'); assert.equal(keyed('W+A + I'), 'I+J + W'); assert.equal(keyed('WASD walk'), 'IJKL walk');
});
test('called what is printed on it: a French and a German keyboard', () => {
  const fr = new Map([['KeyW', 'z'], ['KeyA', 'q'], ['KeyQ', 'a'], ['KeyZ', 'w'], ['KeyM', ','], ['Semicolon', 'm'], ['KeyJ', 'j'], ['Space', ' ']]); setKeys({}, fr);
  assert.equal(msg('walkHint', {}), 'On foot: Z to walk, F to run, Space to hop, E to ride again'); assert.equal(keyed('WASD walk'), 'ZQSD walk'); assert.equal(keyName('M'), ','); assert.equal(nameOf('Semicolon', fr), 'M'); setKeys({}, new Map([['KeyZ', 'y'], ['KeyY', 'z']])); assert.equal(titled('Replay (Z)', {}), 'Replay (Y)'); assert.equal(nameOf('Numpad4', fr), 'Num 4');
});

// every key of the game put somewhere no sentence of ours can mention: then no old name may be left, and nothing else may change
const ODD = ['Numpad0', 'Numpad1', 'Numpad2', 'Numpad3', 'Numpad4', 'Numpad5', 'Numpad6', 'Numpad7', 'Numpad8', 'Numpad9', 'NumpadAdd', 'NumpadSubtract', 'NumpadMultiply', 'NumpadDivide', 'NumpadDecimal', 'Comma', 'Period', 'Semicolon', 'BracketLeft', 'BracketRight', 'Minus', 'Equal', 'Backslash', 'Digit0', 'Digit7', 'Digit8', 'Digit9'];
const away = () => { let m = {}; CODES.forEach((c, i) => { m = choose(m, c, ODD[i]); }); return m; };
const words = (t) => String(t).replace(/<[^>]+>/g, ' ');
test('every sentence that names a key names yours, and its other words stay', () => {
  const was = {}, add = (k, t) => { (was[k] = was[k] || []).push(words(t)); }, all = () => {
    for (const app of [true, false]) for (const id of MESSAGES) add(`msg ${id}`, msg(id, { app }, 1)); for (const sp of createWorld().spots) add(`blurb ${sp.id}`, blurbFor(sp.blurb, {})); KEY_ROWS.forEach((r, i) => add(`row ${i}`, keyListHTML(false).split('</div>')[i]));
    for (const st of STEPS) { const t = new Tutorial(false); t.i = STEPS.indexOf(st); add(`tutorial ${st.id}`, t.text); } for (const r of moveBook()) { add(`input ${r.name}`, inputParts(r.input).map((p) => p.text).join('')); add(`group ${r.group}`, keyed(r.group)); }
    for (const l of lessons()) film(l.id).says.forEach((q, i) => add(`lesson ${l.id} ${i}`, inputParts(q.text).map((p) => p.text).join('')));
  };
  all(); setKeys(away()); all(); let named = 0;
  const ART = /(^|[.:] )A [a-z]/, ART_ALL = /(^\s*|[.:] )A (?!or |and |to )[a-z]/g, KEY = /\bWASD\b|(?<![A-Za-z'’])[A-Z](?![A-Za-z'’])|\bSpace\b/g;
  for (const [k, l] of Object.entries(was)) for (let i = 0; i < l.length / 2; i++) {
    const a = l[i], b = l[i + l.length / 2], left = [...b.matchAll(KEY)].filter((m) => !ART.test(b.slice(Math.max(0, m.index - 2), m.index + 4)) && !/^O\b/.test(m[0])); assert.deepEqual(left.map((m) => m[0]), [], `${k}: "${a}" became "${b}"`); if (a !== b) named++;
    // the words that are no keys, in their order
    const plain = (t) => t.replace(/Num .|WASD|\bSpace\b|[^A-Za-z ]/g, ' ').split(/\s+/).filter((w) => w.length > 1).join(' '); assert.equal(plain(b), plain(a), k);
    assert.equal((b.match(/\bA [a-z]/g) || []).length, (a.match(ART_ALL) || []).length, `${k}: "${a}" became "${b}"`);
  }
  assert.ok(named > 200, `${named}`);
});
test('the trick list is drawn with your keys, its words untouched', () => { const a = moveListHTML(moveBook(), {}); setKeys(choose({}, 'KeyJ', 'KeyU')); const b = moveListHTML(moveBook(), {}); assert.match(b, /<kbd>U<\/kbd>/); assert.doesNotMatch(b, /<kbd>J<\/kbd>/); setKeys({}); assert.equal(moveListHTML(moveBook(), {}), a); assert.ok(ACTIONS.length === 4); });
