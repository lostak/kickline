// The trick list says the whole of every trick: its name, how to do it and its points, in the words of the device.
// Bradley, Dec 27 2026: "Can't actually read the tricks instructions in Kickline".
import test from 'node:test';
import assert from 'node:assert/strict';
import { moveBook, fmt } from '../src/tricks.js';
import { inputParts, touchInput, TOUCH_ROWS, KEY_ROWS, msg } from '../src/controls.js';
import { splitName, howHTML, moveListHTML, keyListHTML } from '../src/moveview.js';

const plain = (h) => h.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const book = moveBook();

test('an input in pieces is the same input, with its keys or buttons marked', () => {
  for (const r of book) { assert.equal(inputParts(r.input).map((p) => p.text).join(''), r.input); assert.equal(inputParts(r.input, true).map((p) => p.text).join(''), touchInput(r.input)); }
  assert.deepEqual(inputParts('S + J', true), [{ cap: true, text: 'stick down' }, { cap: false, text: ' + ' }, { cap: true, text: 'FLIP' }]);
  assert.deepEqual(inputParts('hold K').filter((p) => p.cap).map((p) => p.text), ['K']);
  assert.deepEqual(inputParts('land a little crooked', true), [{ cap: false, text: 'land a little crooked' }]);
  assert.equal(howHTML('W+A + L', true), '<kbd>stick up-left</kbd> + <kbd>SHOVE</kbd>');
});

test('a remark in a name goes under the name, and nothing of it is lost', () => {
  assert.deepEqual(splitName('Kickflip'), { name: 'Kickflip', note: '' });
  assert.deepEqual(splitName('Nollie (+10%; Switch riding fakie, +20%)'), { name: 'Nollie', note: '+10%; Switch riding fakie, +20%' });
  assert.deepEqual(splitName('Tuck: faster, and steadier'), { name: 'Tuck', note: 'Faster, and steadier' });
  const words = (t) => t.toLowerCase().match(/[a-z0-9%+]+/g).join(' ');
  for (const r of book) { const s = splitName(r.name); assert.equal(words(`${s.name} ${s.note}`), words(r.name)); }
});

test('every trick is in the list once, whole, in both wordings', () => {
  for (const touch of [true, false]) {
    const html = moveListHTML(book, { touch, landed: { Kickflip: 1 } }), rows = html.match(/<li.*?<\/li>/g);
    assert.equal(rows.length, book.length);
    book.forEach((r, i) => {
      const part = (c, tag) => plain(new RegExp(`<${tag} class="${c}">(.*?)</${tag}>`).exec(rows[i])[1]);
      assert.equal(part('how', 'div'), touch ? touchInput(r.input) : r.input); assert.equal(part('pts', 'span'), r.pts ? fmt(r.pts) : '');
      assert.ok(part('nm', 'div').startsWith(splitName(r.name).name)); assert.ok(!r.name.includes('(') || !splitName(r.name).name.includes('('));
    });
    assert.deepEqual(rows.filter((r) => r.startsWith('<li class="got"')).map((r) => plain(/<b>(.*?)<\/b>/.exec(r)[1])), ['Kickflip']);
    assert.equal(html.match(/<h3>/g).length, new Set(book.map((r) => r.group)).size);
    const keys = keyListHTML(touch).match(/<div>.*?<\/div>/g); assert.deepEqual(keys.map((k) => plain(k)), (touch ? TOUCH_ROWS : KEY_ROWS).map((r) => r.join('')));
  }
  assert.match(msg('moves', { touch: true }), /stick.*tap the button/); assert.match(msg('moves', {}), /press the key/);
});
