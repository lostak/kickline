// Lines kept from one visit to the next (src/album.js): what comes off the shelf is the line that was put there, to the millimeter, small enough to keep,
// and only where the ground is still the same. The shelf itself: tests/browser/part.smoke.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { snapRide } from '../src/replay.js';
import { CallSheet } from '../src/clip.js';
import { Takes, cutPart } from '../src/part.js';
import { ALBUM, Album, openFrames, openTake, packFrames, packTake, stillThere } from '../src/album.js';

const flat = { size: 1000, round: false, rails: [], height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }) };
function ride(x = 0, keys = ['flip', 'shove'], t = 100) {
  const s = createSkater(flat, { x, z: 0, yaw: 0, speed: 5 }), f = []; for (let i = 0; i < 540; i++) { const at = i / 60, I = emptyInput(); I.push = at < 1; const k = [1.5, 3.6].findIndex((q) => at > q && at < q + (q < 2 ? 0.25 : 0.1)), air = [1.5, 3.6].findIndex((q) => at > q + 0.3 && at < q + 0.34); I.ollie = k >= 0; if (air >= 0 && !s.grounded) I.press = keys[air]; I.grab = at > 4.1 && at < 4.3 && !s.grounded ? 'indy' : I.grab; for (let j = 0; j < 2; j++) step(flat, s, j ? { ...I, press: null } : I, 1 / 120); f.push(snapRide(s, t + at)); } return f;
}
const same = (a, b, path = '') => { if (typeof a === 'number' && typeof b === 'number') return assert.ok(Math.abs(a - b) <= 1e-4 * Math.max(1, Math.abs(a) / 100), `${path}: ${a} ${b}`); if (a === null || typeof a !== 'object') return assert.equal(b, a, path); assert.deepEqual(Object.keys(b).sort(), Object.keys(a).filter((k) => a[k] !== undefined).sort(), path); for (const k in a) if (a[k] !== undefined) same(a[k], b[k], `${path}.${k}`); };
const takeOf = (frames, value, names) => { const T = new Takes(), sheet = new CallSheet(Infinity); sheet.c = [...names.map((name, i) => ({ t: frames[0].t + 2.4 + i * 2, name, points: 100 })), { t: frames[0].t + 6, bank: value }]; assert.equal(T.add({ frames, street: { live: true }, sheet, from: frames[0].t + 1.2, at: frames[0].t + 6, value, names }), true); return T.list[0]; };

test('a line comes back as it was: every value of every frame, its flips, its times', () => {
  const f = ride(), b = openFrames(structuredClone(packFrames(f))); assert.ok(f.some((q) => q.flip) && f.some((q) => !q.grounded), 'there are tricks in it'); assert.equal(b.length, f.length); f.forEach((q, i) => { assert.equal(b[i].t, q.t); same(q, b[i], `frame ${i}`); });
  const specs = new Set(b.filter((q) => q.flip).map((q) => q.flip.spec)); assert.equal(specs.size, new Set(f.filter((q) => q.flip).map((q) => q.flip.spec)).size, 'one and the same all through a trick');
  // things that are there now and then, empty ones, words, and numbers that never change
  const odd = [{ t: 1, a: null, c: {}, k: 2, w: 'x' }, { t: 2, a: { u: 1.5, on: true, b: { z: 3 } }, c: null, k: 2, w: 'x' }, { t: 3, a: null, c: null, k: 2 }, { t: 4, a: { u: 2, on: false, b: { z: 4 } }, c: {}, k: 2, w: 'y' }]; assert.deepEqual(openFrames(structuredClone(packFrames(odd))), odd);
});

test('a take off the shelf is as good as it was: the same tricks, the same place, a part is cut from it; and it is a tenth of the size', () => {
  const t = takeOf(ride(), 4200, ['Kickflip', 'Pop Shove-it']), p = structuredClone(packTake(t, 1234)), T = new Takes(); assert.equal(T.add(openTake(p, CallSheet)), true); const b = T.list[0];
  assert.deepEqual([b.key, b.value, b.names, b.acts.length, b.when], [t.key, t.value, t.names, t.acts.length, 1234]); assert.ok(Math.hypot(b.pos.x - t.pos.x, b.pos.z - t.pos.z) < 0.01); assert.equal(b.street, null); assert.deepEqual(b.sheet.at(b.at + 0.1), t.sheet.at(t.at + 0.1));
  const A = cutPart([t], { beat: 0.6 }), B = cutPart([b], { beat: 0.6 }); assert.ok(Math.abs(A.long - B.long) < 1e-6); assert.ok(Math.abs(A.scenes[0].hit - B.scenes[0].hit) < 1e-3);
  const size = p.frames.t.byteLength + p.frames.cols.reduce((n, [k, a, w]) => n + k.length + (w ? a.length * 2 + w.join('').length : a.byteLength), 0), was = JSON.stringify(t.frames).length; assert.ok(size < 130e3 && size < was / 3, `${size} of ${was}`);
  assert.equal(packTake(b, 99).when, 1234, 'the day it was landed stays');
});

test('kept lines and new ones are one list: the better of two that are the same, the best dozen', () => {
  const T = new Takes(); T.add(openTake(packTake(takeOf(ride(), 4200, ['Kickflip', 'Pop Shove-it'])), CallSheet)); assert.equal(T.add({ ...takeOf(ride(1, ['flip', 'shove'], 500), 3000, ['Kickflip', 'Pop Shove-it']) }), false); assert.equal(T.add({ ...takeOf(ride(1, ['flip', 'shove'], 500), 5200, ['Kickflip', 'Pop Shove-it']) }), true); assert.deepEqual(T.list.map((q) => q.value), [5200]);
});

test('a line is only shown where the ground is still the one it was skated on', () => {
  const f = ride(); assert.ok(stillThere(f, () => 0)); assert.ok(stillThere(f, () => 0.2)); assert.ok(!stillThere(f, () => 1)); assert.ok(!stillThere(f, (x, z) => (z > 12 ? 1.5 : 0)), 'a box stands there now'); assert.ok(!stillThere(f, () => NaN)); assert.ok(ALBUM.most < 0.2);
});

test('no shelf (a private window, a full disk): nothing is kept, and nothing breaks', async () => {
  const A = new Album(null); assert.deepEqual(await A.get('x'), []); assert.equal(await A.put('x', []), false); const B = new Album({ open() { throw new Error('blocked'); } }); assert.deepEqual(await B.get('x'), []); assert.equal(await B.put('x', [1]), false);
});
