import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeCtx, fakePage, installGlobals } from './fakeaudio.js';
installGlobals();
const { Sound, LEASE } = await import('../src/sound.js');

function playing() {
  globalThis.document.hidden = false;
  const s = new Sound(); s.wake(true);
  return { s, c: FakeCtx.last };
}
const frames = (s, c, secs, each = () => {}) => { for (let i = 0; i < secs * 60; i++) { c.currentTime += 1 / 60; each(); s.tick(); } };

test('rolling sound fades by itself when frames stop (hidden tab, hung page, closing browser)', () => {
  const { s, c } = playing();
  frames(s, c, 1, () => s.roll(12));
  assert.ok(s.rollG.gain.at(c.currentTime) > 0.3, 'audible while riding');
  // no more frames: nothing on the main thread runs again
  assert.ok(s.rollG.gain.at(c.currentTime + LEASE + 1) < 0.01, 'silent a second later');
  assert.ok(s.rollG.gain.at(c.currentTime + 3600) < 1e-6, 'still silent an hour later');
});

test('a long grind keeps sounding while frames run, and fades once they stop', () => {
  const { s, c } = playing();
  s.grind(true);
  frames(s, c, 3);
  assert.ok(s.grindG.gain.at(c.currentTime) > 0.1, 'grind held through 3 s of frames');
  assert.ok(s.grindG.gain.at(c.currentTime + LEASE + 1) < 0.005);
  s.grind(false); frames(s, c, 0.5);
  assert.ok(s.grindG.gain.at(c.currentTime) < 0.005);
});

test('every loop is on a lease, wind and slide included', () => {
  const { s, c } = playing();
  s.roll(20); s.grind(true); s.scrape(true); s.wind(40);
  for (const k of ['rollG', 'grindG', 'scrapeG', 'windG']) assert.ok(s[k].gain.at(c.currentTime + LEASE + 1) < 0.01, k);
});

test('hidden page suspends audio, coming back resumes it', () => {
  const { s, c } = playing(); const { win, doc, fire } = fakePage(); s.bindPage(win, doc);
  s.roll(15);
  doc.hidden = true; fire(doc, 'visibilitychange');
  assert.equal(c.state, 'suspended'); assert.ok(s.asleep);
  const n = c.calls.length; s.pop(); assert.equal(c.calls.length, n, 'no one-shots scheduled while asleep');
  doc.hidden = false; fire(doc, 'visibilitychange');
  assert.equal(c.state, 'running');
});

test('closing the tab or browser closes the AudioContext', () => {
  const { s, c } = playing(); const { win, doc, fire } = fakePage(); s.bindPage(win, doc);
  fire(win, 'pagehide', { persisted: false });
  assert.equal(c.state, 'closed'); assert.equal(s.ctx, null);
  s.roll(10); s.tick(); s.pop();   // late calls are harmless
});

test('back/forward cache suspends instead of closing, and resumes on return', () => {
  const { s, c } = playing(); const { win, doc, fire } = fakePage(); s.bindPage(win, doc);
  fire(win, 'pagehide', { persisted: true });
  assert.equal(c.state, 'suspended');
  fire(win, 'pageshow', { persisted: true });
  assert.equal(c.state, 'running');
});

test('losing focus or being frozen suspends; focus resumes', () => {
  const { s, c } = playing(); const { win, doc, fire } = fakePage(); s.bindPage(win, doc);
  fire(win, 'blur'); assert.equal(c.state, 'suspended');
  fire(win, 'focus'); assert.equal(c.state, 'running');
  fire(doc, 'freeze'); assert.equal(c.state, 'suspended');
});

test('a key press while the page is hidden does not wake audio', () => {
  const { s, c } = playing(); const { win, doc, fire } = fakePage(); s.bindPage(win, doc);
  doc.hidden = true; globalThis.document.hidden = true; fire(doc, 'visibilitychange');
  s.wake(true);
  assert.equal(c.state, 'suspended');
  globalThis.document.hidden = false;
});

test('turning sound off suspends the context', () => {
  const { s, c } = playing();
  s.enabled(false); assert.equal(c.state, 'suspended');
  s.enabled(true); assert.equal(c.state, 'running');
});
