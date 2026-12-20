// Share buttons (src/share.js): phones open the share sheet with the right title/text/link,
// desktops (and phones without one) copy; closing the sheet does nothing; a refused share copies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shareOrCopy, shareLabel, canShare } from '../src/share.js';

function fakeNav({ share = true, shareErr = null, clipErr = false } = {}) {
  const log = { shared: [], copied: [] };
  const nav = { clipboard: { writeText: async (t) => { if (clipErr) throw new Error('denied'); log.copied.push(t); } } };
  if (share) nav.share = async (d) => { if (shareErr) { const e = new Error(shareErr); e.name = shareErr; throw e; } log.shared.push(d); };
  return { nav, log };
}
const link = { title: 'Kickline', text: 'Skate Burnside with me on Kickline', url: 'https://lostak.github.io/kickline/#burnside' };

test('a phone with a share sheet shares title, text and link (and copies nothing)', async () => {
  const { nav, log } = fakeNav();
  assert.equal(await shareOrCopy(link, { nav, touch: true }), 'shared');
  assert.deepEqual(log.shared, [link]);
  assert.deepEqual(log.copied, []);
  assert.equal(shareLabel('shared'), 'Sent');
});

test('a desktop copies the link even when the browser has a share API', async () => {
  const { nav, log } = fakeNav();
  assert.equal(canShare(nav, false), false);
  assert.equal(await shareOrCopy(link, { nav, touch: false }), 'copied');
  assert.deepEqual(log.copied, [link.url]);
  assert.deepEqual(log.shared, []);
  assert.equal(shareLabel('copied'), 'Copied');
});

test('closing the share sheet does nothing; a refused share falls back to copying', async () => {
  let f = fakeNav({ shareErr: 'AbortError' });
  assert.equal(await shareOrCopy(link, { nav: f.nav, touch: true }), 'cancelled');
  assert.deepEqual(f.log.copied, []);
  assert.equal(shareLabel('cancelled'), null, 'the button keeps its label');
  f = fakeNav({ shareErr: 'NotAllowedError' });
  assert.equal(await shareOrCopy(link, { nav: f.nav, touch: true }), 'copied');
  assert.deepEqual(f.log.copied, [link.url]);
});

test('copy text: an explicit copy wins, then the link, then the text; empty fields never reach the sheet', async () => {
  let f = fakeNav({ share: false });
  await shareOrCopy({ text: 'Score 12,500', copy: 'Kickline · Score 12,500' }, { nav: f.nav, touch: true });
  assert.deepEqual(f.log.copied, ['Kickline · Score 12,500']);
  f = fakeNav({ share: false });
  await shareOrCopy({ text: 'just text' }, { nav: f.nav, touch: true });
  assert.deepEqual(f.log.copied, ['just text']);
  f = fakeNav();
  await shareOrCopy({ text: 'Result', copy: 'Result', url: '' }, { nav: f.nav, touch: true });
  assert.deepEqual(f.log.shared, [{ text: 'Result' }]);
  f = fakeNav({ share: false, clipErr: true });
  assert.equal(await shareOrCopy(link, { nav: f.nav, touch: true }), 'failed');
  assert.equal(shareLabel('failed'), 'Copy blocked');
});
