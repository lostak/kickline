// Doubles (src/net/doubles.js): two riders who land a trick side by side at the same time both get it, or neither does,
// however long the news takes; and nothing a stranger's phone sends can hand out points on its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Doubles, DOUBLES, TOGETHER } from '../src/net/doubles.js';
import { Session } from '../src/net/session.js';
import { ACHIEVEMENTS, Progress } from '../src/progress.js';
import { ComboTracker } from '../src/tricks.js';

// sessions joined by a line that takes `lag` ms, on one clock
function room(ids, lag = 80) {
  let now = 1000; const wire = [], got = Object.fromEntries(ids.map((i) => [i, []])), S = {}, on = {};
  for (const id of ids) {
    const t = { join: async () => {}, onMessage: (f) => { on[id] = f; }, onPeers() {}, leave() {}, send: (m) => { for (const o of ids) if (o !== id) wire.push({ at: now + lag, to: o, from: id, m: JSON.parse(JSON.stringify(m)) }); } };
    S[id] = new Session(t, { id, name: id.toUpperCase() }, { parkKey: 'p', clock: () => now, onDoubles: (h) => got[id].push(h) }); S[id].joined = true;
  }
  for (const id of ids) S[id].syncPeers(ids.filter((o) => o !== id).map((o) => ({ id: o, name: o.toUpperCase() })));
  const to = (t) => { for (;;) { wire.sort((a, b) => a.at - b.at); const w = wire[0]; if (!w || w.at > t) break; wire.shift(); now = Math.max(now, w.at); on[w.to](w.m, w.from); } now = t; };
  return { S, got, to, now: () => now };
}

test('side by side at the same time: both get it, the same trick pays more', () => {
  const r = room(['ana', 'bo']); r.S.ana.land('Kickflip', 0, 0); r.to(1400); r.S.bo.land('Kickflip', 3, 1); r.to(3000);
  for (const [id, who] of [['ana', 'BO'], ['bo', 'ANA']]) { assert.equal(r.got[id].length, 1, id); const h = r.got[id][0]; assert.deepEqual([h.name, h.who, h.same, h.points, h.trick], ['Doubles', who, true, DOUBLES.same, 'Kickflip']); }
  r.S.bo.land('Heelflip', 3, 1); r.to(3100); r.S.ana.land('Tre Flip', 0, 0); r.to(4000); assert.equal(r.got.ana[1].points, DOUBLES.other); assert.equal(r.got.bo[1].same, false);
});

test('too late, too far or on your own: nothing', () => {
  const far = room(['ana', 'bo']); far.S.ana.land('Kickflip', 0, 0); far.S.bo.land('Kickflip', DOUBLES.reach + 0.5, 0); far.to(4000); assert.deepEqual([far.got.ana.length, far.got.bo.length], [0, 0]);
  const late = room(['ana', 'bo']); late.S.ana.land('Kickflip', 0, 0); late.to(1000 + 80 + DOUBLES.ms + 20); late.S.bo.land('Kickflip', 0, 0); late.to(6000); assert.deepEqual([late.got.ana.length, late.got.bo.length], [0, 0]);
  const one = room(['ana']); assert.deepEqual(one.S.ana.land('Kickflip', 0, 0), []);
});

test('whatever the timing, distance and lag: both or neither, and one landing pays once a friend', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let hits = 0, misses = 0;
  for (let k = 0; k < 400; k++) {
    const r = room(['ana', 'bo'], 20 + rnd() * 380), gap = rnd() * 2600, first = rnd() < 0.5 ? 'ana' : 'bo', second = first === 'ana' ? 'bo' : 'ana', d = rnd() * 14;
    r.S[first].land('Kickflip', 0, 0); r.to(1000 + gap); r.S[second].land('Grind', d, 0); r.to(9000);
    const [a, b] = [r.got.ana.length, r.got.bo.length]; assert.equal(a, b, `gap ${gap | 0}, ${d.toFixed(1)} m: ${a} and ${b}`); assert.ok(a < 2); if (a) hits++; else misses++;
    if (Math.abs(d - DOUBLES.reach) > 0.1 && gap < DOUBLES.ms) assert.equal(a, d < DOUBLES.reach ? 1 : 0); if (gap > DOUBLES.ms + 400) assert.equal(a, 0);
  }
  assert.ok(hits > 80 && misses > 80, `${hits} and ${misses}`);
});

test('the message leaves the names the wire itself uses alone', () => { const D = new Doubles('me'), { msg } = D.land('Kickflip', 0, 1, 2); for (const w of ['n', 'to', 'from', 'ek', 'd']) assert.ok(!(w in msg), w); assert.equal(msg.k, 'Kickflip'); });

test('three at once are triples, five are still quads', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'], r = room(ids, 40); ids.forEach((id, i) => { r.to(1000 + i * 60); r.S[id].land('Ollie North', i, 0); }); r.to(5000);
  for (const id of ids) assert.deepEqual(r.got[id].map((h) => h.name).sort(), ['Doubles', 'Quads', 'Quads', 'Triples'], id); assert.equal(TOGETHER.length, 3);
});

test('nonsense from outside: no points without a landing of your own, no markup in a name, nothing from somebody not here', () => {
  const D = new Doubles('me'); assert.equal(D.hear('x', { k: 'Kickflip', x: 0, z: 0, w: ['me'] }, 100), null, 'never landed anything');
  D.land('Kickflip', 1000, 0, 0); for (const m of [null, {}, { k: 5, x: 0, z: 0 }, { k: '<>', x: 0, z: 0 }, { k: 'Kickflip', x: 'far', z: 0 }, { k: 'Kickflip', x: NaN, z: 0 }]) assert.equal(D.hear('x', m, 1100), null);
  assert.equal(D.hear('x', { k: 'Kickflip', x: 0, z: 0, w: ['me'] }, 1000 + DOUBLES.ms + DOUBLES.late + 1), null, 'their word only goes so far');
  const h = D.hear('y', { k: '<img src=x>' + 'a'.repeat(90), x: 1, z: 1 }, 1200); assert.ok(h && h.trick.length <= 40 && !/[<>=]/.test(h.trick)); assert.equal(D.hear('y', { k: 'Kickflip', x: 1, z: 1 }, 1300), null, 'one landing, one friend, once');
  const r = room(['ana', 'bo']); r.S.ana.land('Kickflip', 0, 0); r.S.ana.receive({ type: 'land', k: 'Kickflip', x: 0, z: 0 }, 'ghost'); assert.equal(r.got.ana.length, 0);
});

test('it goes into your line and counts toward its goals', () => {
  const c = new ComboTracker(); c.add({ name: 'Kickflip', points: 500 }); const before = c.value; c.add({ name: 'Doubles', points: DOUBLES.same }); assert.equal(before, 500); assert.equal(c.value, (500 + DOUBLES.same) * 2);
  const p = new Progress(); p.add('doubles'); assert.equal(p.stat('doubles'), 1); assert.ok(ACHIEVEMENTS.filter((a) => a.stat === 'doubles').length === 2);
});
