// A replay as a video (clip.js): the format, the size, the words over it and its sounds, checked against what was skated.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TYPES, clipType, clipSize, clipBits, clipName, CallSheet, HOLD, fitNames, clipSounds } from '../src/clip.js';
import { mediaOut } from '../src/clipper.js';
import { ComboTracker, scoreHold } from '../src/tricks.js';
import { createWorld } from '../src/world.js';
import { createSkater, emptyInput, step } from '../src/physics.js';
import { snapRide } from '../src/replay.js';

test('the best format the device has: MP4 before WebM, nothing at all when it can do neither', () => {
  assert.equal(clipType(() => true), TYPES[0]); assert.match(clipType((t) => /webm/.test(t)), /^video\/webm;codecs=vp9/); assert.equal(clipType((t) => t === 'video/mp4'), 'video/mp4'); assert.equal(clipType(() => false), null); assert.equal(clipType((t) => { if (/mp4/.test(t)) throw new Error('what?'); return t === 'video/webm'; }), 'video/webm');
});

test('at most 1280 long, even sides, the shape of the screen, and a sensible size of file', () => {
  for (const [w, h] of [[1236, 2769], [2769, 1236], [412, 915], [1280, 720], [801, 333], [3, 3]]) { const s = clipSize(w, h); assert.ok(s.w % 2 === 0 && s.h % 2 === 0 && Math.max(s.w, s.h) <= 1280, JSON.stringify(s)); if (w > 100) assert.ok(Math.abs(s.w / s.h / (w / h) - 1) < 0.01, `${w}x${h} ${JSON.stringify(s)}`); }
  assert.deepEqual(clipSize(412, 915), { w: 412, h: 916 }); const mb = (clipBits(572, 1280) * 15) / 8e6; assert.ok(mb > 4 && mb < 17, `${mb} MB for 15 s`);
  const d = new Date(2026, 11, 25, 9, 5, 7); assert.equal(clipName('Harbor Plaza, Kickline City', 'video/mp4;codecs=x', d), 'kickline-harbor-plaza-20261225-090507.mp4'); assert.equal(clipName('Sø/ndre  "Park"', 'video/webm', d), 'kickline-sndre-park-20261225-090507.webm'); assert.equal(clipName('', 'image/jpeg', d), 'kickline-20261225-090507.jpg');
});

test('what it says is what the game said: the tricks as they land, their worth, the total when it is banked, nothing after a fall', () => {
  let now = 0; const c = new ComboTracker(), sheet = new CallSheet(); sheet.follow(c, () => now);
  const add = (t, name, pts) => { now = t; const a = c.add(scoreHold(name, 0, pts)); sheet.push(t, { name, points: a.points }); }, bank = (t) => { now = t; const r = c.bank(); sheet.push(t, { bank: r.value }); return r.value; };
  add(1, 'Kickflip', 500); add(2, '50-50 Grind', 400); assert.equal(sheet.at(0.9), null); assert.deepEqual(sheet.at(1.5).names, ['Kickflip']); assert.equal(sheet.at(1.5).text, '500'); assert.equal(sheet.at(2.2).text, '900 × 2'); assert.equal(sheet.at(2.2).value, c.value); assert.ok(Math.abs(sheet.at(2.2).fresh - 0.2) < 1e-9);
  const v = bank(4); assert.equal(sheet.at(3.9).done, false); assert.deepEqual([sheet.at(4.1).value, sheet.at(4.1).text, sheet.at(4.1).done], [v, '1,800', true]); assert.equal(sheet.at(4.01 + HOLD), null); assert.ok(sheet.at(4 + HOLD - 0.1).fade < 0.5);
  add(6, 'Indy', 300); add(6.2, 'Indy', 300); assert.equal(sheet.at(6.3).value, c.value, 'a repeat is worth half here too'); now = 7; c.bail(); assert.equal(sheet.at(7.1), null); add(8, 'Manual', 200); assert.deepEqual(sheet.at(8.1).names, ['Manual']);
  // a clip that stops before the game banks the line still ends on its total
  assert.equal(sheet.at(8.6, 9.5).done, false); assert.deepEqual([sheet.at(8.8, 9.5).done, sheet.at(8.8, 9.5).value], [true, 200]); assert.equal(sheet.at(8.8, 30).done, false); for (let i = 0; i < 500; i++) sheet.push(100 + i, { bank: 1 }); assert.ok(sheet.c.length <= 62);
});

test('long lines: two rows at most, the newest trick whole', () => {
  const m = (s) => s.length * 10; assert.deepEqual(fitNames(['Kickflip'], m, 300), ['Kickflip']); assert.deepEqual(fitNames(['Kickflip', 'Manual', 'Casper'], m, 200), ['Kickflip + ', 'Manual + Casper']);
  const l = fitNames(['One', 'Two', 'Kickflip', 'Manual', 'Handstand', 'FS 180 Tre Flip'], m, 200); assert.equal(l.length, 2); assert.match(l[0], /^… /); assert.equal(l[1], 'FS 180 Tre Flip');
});

test('a replay sounds like the ride: one pop, one flick, one landing, the grind on and off', () => {
  const W = createWorld(), s = createSkater(W, { x: 0, z: 60, yaw: 0, speed: 6 }), snaps = [], ev = [];
  for (let i = 0; i < 240; i++) { for (const e of step(W, s, { ...emptyInput(), ollie: i > 20 && i < 70, press: i === 76 ? 'flip' : null }, 1 / 120)) ev.push(e.type); if (i % 2 === 0) snaps.push(snapRide(s, i / 120)); }
  const heard = []; for (let i = 1; i < snaps.length; i++) heard.push(...clipSounds(snaps[i - 1], snaps[i])); assert.ok(ev.includes('pop') && ev.includes('land')); assert.deepEqual(heard.map((h) => h[0]), ['pop', 'flick', 'land']); assert.ok(heard[2][1] > 2 && heard[2][1] < 9, `${heard[2][1]} m/s`);
  const f = (o) => ({ grounded: false, bail: 0, vel: { x: 0, y: 0, z: 5 }, ...o }), g = f({ grind: { name: 'Coping 50-50 Grind', kind: 'straight' } }); assert.deepEqual(clipSounds(f({}), g), [['clack'], ['grind', true, 'coping']]); assert.deepEqual(clipSounds(g, f({ vel: { x: 0, y: 3, z: 5 } })), [['grind', false]]); assert.deepEqual(clipSounds(f({ grounded: true }), f({ grounded: true, bail: 1 })), [['bail']]); assert.deepEqual(clipSounds(g, g), []); assert.deepEqual(clipSounds(null, g), []);
});

test('into the phone\'s gallery: every byte arrives, in order; a refusal anywhere is said to be one', async () => {
  const bytes = new Uint8Array(900001).map((_, i) => (i * 31 + (i >> 8)) & 255), blob = new Blob([bytes], { type: 'video/mp4' }); let got = [], log = [];
  globalThis.FileReader = class { readAsDataURL(b) { b.arrayBuffer().then((a) => { this.result = `data:${b.type};base64,${Buffer.from(a).toString('base64')}`; this.onload(); }); } };
  const app = { mediaBegin: (n, t) => { got = []; log.push([n, t]); return 5; }, mediaChunk: (id, b) => { assert.equal(id, 5); assert.ok(!/=/.test(b.slice(0, -2))); got.push(Buffer.from(b, 'base64')); return true; }, mediaEnd: (id, share) => { log.push([id, share]); return true; } };
  try {
    globalThis.KicklineApp = app; assert.equal(await mediaOut(blob, 'a.mp4', 'share'), 'shared'); assert.ok(Buffer.concat(got).equals(Buffer.from(bytes))); assert.ok(got.length === 3); assert.deepEqual(log, [['a.mp4', 'video/mp4'], [5, true]]); assert.equal(await mediaOut(blob, 'a.mp4', 'save'), 'saved');
    globalThis.KicklineApp = { ...app, mediaBegin: () => 0 }; assert.equal(await mediaOut(blob, 'a.mp4', 'save'), 'failed'); globalThis.KicklineApp = { ...app, mediaChunk: () => false }; assert.equal(await mediaOut(blob, 'a.mp4', 'save'), 'failed'); globalThis.KicklineApp = { ...app, mediaEnd: () => false }; assert.equal(await mediaOut(blob, 'a.mp4', 'share'), 'failed');
  } finally { delete globalThis.KicklineApp; delete globalThis.FileReader; }
});
