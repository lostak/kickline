// The graphics went away (src/regain.js), and phones whose driver is known to crash (src/appmode.js)
import test from 'node:test'; import assert from 'node:assert/strict';
import { regain, words, hasGL, GRACE, EVERY, BLOCK } from '../src/regain.js';
import { shyGPU, shyStart, riskyGPU } from '../src/appmode.js';

// a clock of our own; the browser refuses 3D until `open` (ms)
function run({ open = Infinity, until = 200000, hide = () => false, backAt = null, ...o }) {
  let now = 0, id = 0, q = []; const asked = [], notes = [], opened = [];
  const w = regain({ show: (x) => notes.push([now, x && x.title]), reload: () => opened.push(now), ask: () => { asked.push(now); return now >= open; }, hidden: () => hide(now), later: (f, ms) => { q.push({ f, at: now + ms, id: ++id }); return id; }, stop: (k) => { q = q.filter((x) => x.id !== k); }, ...o });
  while (q.length) { q.sort((a, b) => a.at - b.at); if (backAt !== null && q[0].at > backAt) { now = backAt; backAt = null; w.stop(); continue; } const x = q.shift(); if (x.at > until) break; now = x.at; x.f(); }
  return { asked, notes, opened, w };
}
test('the browser gives the graphics back by itself: no note, and nothing more is asked', () => {
  const r = run({ backAt: 1200, open: 0 }); assert.deepEqual(r.asked, []); assert.deepEqual(r.opened, []); assert.deepEqual(r.notes, []); assert.equal(r.w.over, true);
});
test('it refuses for 118 s: a note after 3 s, and the place opens again within one turn of the end, once', () => {
  const r = run({ open: 118000 }); assert.deepEqual(r.notes, [[GRACE, 'Getting the picture back']]); assert.equal(r.opened.length, 1); assert.ok(r.opened[0] >= 118000 && r.opened[0] <= 118000 + EVERY, `${r.opened}`); assert.equal(r.w.over, true);
});
test('it never comes: after the longest refusal the note says what to do, and it still asks', () => {
  const r = run({ until: 160000 }); assert.deepEqual(r.notes.map((n) => n[1]), ['Getting the picture back', 'Still no picture']); assert.ok(r.notes[1][0] > BLOCK && r.notes[1][0] <= BLOCK + EVERY); assert.ok(r.asked.at(-1) > BLOCK + 3 * EVERY);
});
test('a page nobody looks at does not ask', () => {
  const r = run({ open: 0, hide: (t) => t < 60000 }); assert.ok(r.asked[0] >= 60000); assert.equal(r.opened.length, 1);
});
test('the third time in a row it stops asking and offers a button; a page that opens without graphics says so at once', () => {
  const r = run({ open: 0, again: true }); assert.deepEqual(r.opened, []); assert.deepEqual(r.notes, [[GRACE, 'The graphics keep stopping']]); assert.equal(words({ again: true }).button, 'Try again');
  const s = run({ open: 9000, start: true }); assert.deepEqual(s.notes[0], [0, 'Waiting for the graphics']); assert.equal(s.opened.length, 1);
});
test('the note names the device, says it is not the connection, and only offers a button when there is something to press for', () => {
  assert.match(words({ phone: true }).text, /phone's graphics.*not your connection/); assert.match(words({}).text, /computer's/); assert.equal(words({}).button, null); assert.equal(words({ waited: BLOCK + 1 }).button, 'Try again');
});
test('asking for graphics: none, lost, there', () => {
  const doc = (gl) => ({ createElement: () => ({ getContext: () => gl }) }); let freed = 0; const ext = { loseContext: () => freed++ };
  assert.equal(hasGL(doc(null)), false); assert.equal(hasGL(doc({ isContextLost: () => true })), false); assert.equal(hasGL(doc({ isContextLost: () => false, getExtension: () => ext })), true); assert.equal(freed, 1); assert.equal(hasGL({ createElement() { throw new Error('no'); } }), false);
});
test('which phones the website is careful with', () => {
  assert.equal(shyGPU('ANGLE (Imagination Technologies, Vulkan 1.3 (PowerVR D-Series DXT-48-1536 MC1), driver)'), true); assert.equal(shyGPU('PowerVR D-Series DXT-48-1536'), true);
  for (const n of ['ANGLE (Qualcomm, Adreno (TM) 750, OpenGL ES 3.2)', 'Mali-G715', 'Apple GPU', 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4080)', '', null]) assert.equal(shyGPU(n), false, String(n));
  assert.equal(riskyGPU(''), true, 'the app is careful with a chip that has no name, too');
});
test('such a phone starts on Medium once; the own choice of High stays', () => {
  assert.deepEqual(shyStart({ quality: 'high' }), { shy: 1, highV: 1, quality: 'medium', mix: null }); assert.deepEqual(shyStart({ quality: 'high', picked: true }), { shy: 1, highV: 1 }); assert.deepEqual(shyStart({ quality: 'low' }), { shy: 1, highV: 1 }); assert.deepEqual(shyStart({ quality: 'high', shy: 1 }), {});
});
