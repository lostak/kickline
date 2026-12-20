// Phones have no keyboard: every hint said in phone mode names on-screen controls, never keys.
// Bradley, Dec 20 2026 ("There is no keyboard on mobile silly", the edge hint said "press V").
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { msg, MESSAGES, touchInput, TOUCH_ROWS, TOUCH_NAME, blurbFor } from '../src/controls.js';
import { moveBook } from '../src/tricks.js';
import { createWorld } from '../src/world.js';
import { STEPS } from '../src/tutorial.js';

// a keyboard key named in prose: a lone capital key letter, Space/Shift/Esc, or "press X" / "(X)"
const KEYISH = /(^|[^A-Za-z+])(W\+A|W\+D|S\+A|S\+D|Space|Shift|Esc|Ctrl|[WASDJLIKEVMRBGTCPZHNY])(?=$|[^A-Za-z])|<kbd>/;
const keyFree = (t, where) => {
  // allowed capitals that are words, not keys: the button names themselves are spelled out in caps
  const stripped = String(t).replace(/\b(OLLIE|FLIP|SHOVE|SPECIAL|GRAB|SLIDE|WALK|RIDE|RUN|HOP)\b/g, '').replace(/\b[AI](?= [a-z0-9])/g, '');
  assert.ok(!KEYISH.test(stripped), `${where}: names a key on a phone: "${t}"`);
};
const PHONE = [{ touch: true, app: true }, { touch: true, app: false }];

test('every message, in phone mode, names buttons (app and web); on a keyboard it names the key', () => {
  for (const ctx of PHONE) for (const id of MESSAGES) keyFree(msg(id, ctx, 'deck'), `msg ${id}`);
  assert.match(msg('edge', { touch: true }), /tap Return/);
  assert.match(msg('edge', {}), /press V/);
  assert.match(msg('tutorialDone', { touch: true, app: true }), /Tap Menu/);
  assert.doesNotMatch(msg('tutorialDone', { app: true }), /globe/, 'the app has no globe');
});

test('the trick list and the controls list on a phone: stick and buttons only', () => {
  for (const r of moveBook()) keyFree(touchInput(r.input), `move "${r.name}" (${r.input})`);
  for (const g of new Set(moveBook().map((r) => r.group))) keyFree(touchInput(g), `move book heading "${g}"`);   // "Rail specials (press I while grinding)" was missed (Bradley Dec 20)
  assert.match(readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), /<h3>\$\{esc\(isTouch \? touchInput\(gr\) : gr\)\}<\/h3>/, 'move book headings are said for the phone too');
  assert.equal(touchInput('S + J'), 'stick down + FLIP');
  assert.equal(touchInput('W+A + L'), 'stick up-left + SHOVE');
  assert.equal(touchInput('hold K'), 'hold GRAB');
  for (const [k, v] of TOUCH_ROWS) { keyFree(k, 'controls row'); keyFree(v, 'controls row'); }
  for (const name of Object.values(TOUCH_NAME)) assert.ok(name.length > 1);
});

test('tutorial steps and park blurbs said for a phone', () => {
  for (const st of STEPS) keyFree(st.touch, `tutorial ${st.id}`);
  for (const sp of createWorld().spots) keyFree(blurbFor(sp.blurb, { touch: true }), `blurb ${sp.id}`);
});

test('no key hint is written outside controls.js: toasts and hints in the sources go through msg()', () => {
  const bad = [];
  for (const f of readdirSync(new URL('../src/', import.meta.url))) {
    if (!f.endsWith('.js') || f === 'controls.js' || f === 'tricks.js' || f === 'tutorial.js') continue;
    const src = readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
    src.split('\n').forEach((line, i) => {
      if (/^\s*\/\//.test(line)) return;
      const lits = line.match(/(['`])(?:(?!\1).)*\1/g) || [];
      for (const l of lits) if (/\b[Pp]ress (?:[A-Z]|Space|Shift)\b|\b[Hh]old (?:[A-Z]|Space|Shift)\b(?! *\/)|\((?:[A-Z]|Space|Shift)\)/.test(l)) bad.push(`${f}:${i + 1} ${l.slice(0, 80)}`);
    });
  }
  assert.deepEqual(bad, []);
});
