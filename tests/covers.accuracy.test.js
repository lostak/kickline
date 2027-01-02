// A magazine cover: the moments, the photographer, the editor's word and what is printed are true (covers.js, coverpage.js, coverbox.js, tape.js runUp).
import test from 'node:test';
import assert from 'node:assert/strict';
import { BRIEFS, COVER, LENSES, PAGE, briefOf, judge, momentsOf, pickOf, screenFov, sizeOn, stillAt, turnFor, verdict, wordsOf } from '../src/covers.js';
import { fitBlock } from '../src/coverpage.js';
import { frontOf, toDrop } from '../src/coverbox.js';
import { runUp, frameAt } from '../src/tape.js';
import { bookNames } from '../src/tricks.js';
import { Progress, mergeProgress } from '../src/progress.js';

const flat = { height: () => 0 };
/** A line along z at 4 m/s: [{ from, long, high, kind, grab: [from, to] of the air, flip, name, points }] */
function tape(acts, N = 8) {
  const f = [], calls = []; for (let i = 0; i <= N * 60; i++) {
    const t = i / 60, a = acts.find((q) => t > q.from && t < q.from + q.long), k = a ? (t - a.from) / a.long : 0, air = a && !a.kind;
    f.push({ t, pos: { x: 0, y: air ? a.high * 4 * k * (1 - k) : 0, z: 4 * t }, vel: { x: 0, y: 0, z: 4 }, yaw: 0, grounded: !a || a.kind === 'manual', bail: 0, grind: a && a.kind === 'grind' ? { name: a.name } : null, manual: a && a.kind === 'manual' ? {} : null, lip: null, wallride: null, powerslide: null, tow: null, grab: air && a.grab && k >= a.grab[0] && k <= a.grab[1] ? { name: 'Indy', t: 0 } : null, flip: air && a.flip && k < 0.8 ? { t: k / 0.8, dur: 1, spec: {} } : null });
  }
  for (const a of acts) if (a.name) calls.push({ t: a.from + a.long + 0.02, name: a.name, points: a.points }); return { f, calls };
}

test('a month has one brief, the same for everybody, and a year has all twelve', () => {
  for (let y = 2026; y < 2034; y++) { const ids = Array.from({ length: 12 }, (_, m) => briefOf(new Date(y, m, 9)).id); assert.equal(new Set(ids).size, 12, `${y}: ${ids}`); }
  const a = briefOf(new Date(2027, 0, 1)), b = briefOf(new Date(2027, 0, 31, 23, 59)); assert.equal(a.key, '2027-01'); assert.equal(a.name, 'January 2027'); assert.deepEqual([a.id, a.key], [b.id, b.key]); assert.notEqual(briefOf(new Date(2027, 1, 1)).id, a.id); assert.ok(BRIEFS.every((q) => q.ask && q.how));
});

test('every brief can be met with what the game calls its tricks, and is not met by something else', () => {
  const m = (o) => ({ kind: 'air', a: 0, b: 1, high: 1, name: 'Ollie', points: 100, grab: false, flip: false, line: 1, ...o }), ok = (id, o) => BRIEFS.find((q) => q.id === id).ok(m(o));
  const YES = { grab: { grab: true, high: 0.8 }, rail: { kind: 'grind', name: '50-50 Grind' }, flip: { flip: true }, big: { high: 2.1 }, balance: { kind: 'manual', b: 1.2 }, spin: { name: 'FS 360' }, slide: { kind: 'grind', name: 'Boardslide' }, line: { line: 3 }, stance: { name: 'Fakie Kickflip' }, heavy: { points: 700 }, kickflip: { name: 'Kickflip' }, tweak: { flip: true, grab: true } };
  const NO = { grab: { grab: true, high: 0.5 }, rail: { kind: 'grind', name: 'Boardslide' }, flip: {}, big: { high: 1.9 }, balance: { kind: 'manual', b: 0.8 }, spin: { name: '360 Shove-it' }, slide: { kind: 'grind', name: 'Smith Grind' }, line: { line: 2 }, stance: { name: 'Kickflip' }, heavy: { points: 699 }, kickflip: { name: 'Varial Kickflip' }, tweak: { flip: true } };
  for (const b of BRIEFS) { assert.equal(!!ok(b.id, YES[b.id]), true, b.id); assert.equal(!!ok(b.id, NO[b.id]), false, b.id); }
  for (const n of ['BS 540 Kickflip', 'Full Cab', 'Air 720', 'FS 360 Indy Grab']) assert.ok(ok('spin', { name: n }), n); for (const n of ['360 Hardflip', '360 Inward Heelflip', '360 Shove-it', 'FS 180 Kickflip', 'Half Cab']) assert.ok(!ok('spin', { name: n }), n); for (const n of ['Nollie Kickflip', 'Kickflip']) assert.ok(ok('kickflip', { name: n }), n); assert.ok(!ok('kickflip', { name: 'FS 180 Kickflip' }));
  const rails = bookNames().filter((n) => /grind$/i.test(n)); assert.ok(rails.length > 5); for (const n of rails) assert.ok(ok('rail', { kind: 'grind', name: n }), n); for (const n of ['Boardslide', 'Lipslide', 'Noseslide', 'Tailslide', 'Bluntslide']) assert.ok(ok('slide', { kind: 'grind', name: n }), n);
});

test('the moments: a trick that was landed, at its height, with the grab held or the board turning; a fall is none', () => {
  const { f, calls } = tape([{ from: 1, long: 0.8, high: 0.6, flip: true, name: 'Kickflip', points: 200 }, { from: 2.5, long: 1.2, high: 1.8, grab: [0.55, 0.9], name: 'Indy Grab', points: 500 }, { from: 4.5, long: 1, kind: 'grind', name: 'Smith Grind', points: 400 }, { from: 6.2, long: 0.6, high: 0.5 }]), M = momentsOf(f, calls);
  assert.deepEqual(M.map((m) => m.name), ['Kickflip', 'Indy Grab', 'Smith Grind']); assert.ok(Math.abs(M[0].t - 1.4) < 0.04, `${M[0].t}`); assert.equal(M[0].flip, true); assert.equal(M[0].grab, false); assert.ok(Math.abs(M[0].high - 0.6) < 0.02); assert.ok(Math.abs(M[1].t - (2.5 + 1.2 * 0.55)) < 0.04, 'the highest one with the hand on the board'); assert.equal(M[1].grab, true); assert.ok(M[2].t > 4.6 && M[2].t < 5.4); assert.ok(M.every((m) => m.line === 3));
  assert.equal(momentsOf(f, []).length, 0); const two = momentsOf(f, [calls[0], { t: 2, bank: 900 }, calls[1], calls[2]]); assert.deepEqual(two.map((m) => m.line), [1, 2, 2]);
  const grab = BRIEFS.find((b) => b.id === 'grab'), kick = BRIEFS.find((b) => b.id === 'kickflip'), big = BRIEFS.find((b) => b.id === 'big'); assert.equal(pickOf(M, grab).name, 'Indy Grab'); assert.equal(pickOf(M, kick).name, 'Kickflip'); assert.equal(pickOf(M, big).name, 'Indy Grab', 'none fits: the best'); assert.equal(pickOf([], big), null);
});

test('the photographer sees you with every lens from every side, as big as a cover wants you, over the ground, round a wall', () => {
  const { f } = tape([{ from: 2, long: 1, high: 1.5, name: 'Ollie', points: 100 }]), hill = { height: (x, z) => 0.3 * x - 0.02 * z };
  for (const L of LENSES) for (const w of [flat, hill]) for (let turn = -180; turn < 180; turn += 45) { const q = stillAt(w, f, 2.5, L.id, turn); assert.ok(q.clear, `${L.id} ${turn}`); assert.ok(q.pos.y >= w.height(q.pos.x, q.pos.z) + 0.27); const s = sizeOn(q); assert.ok(s > 0.4 && s < 0.8, `${L.id} ${turn}: ${s}`); }
  const at = (turn) => { const q = stillAt(flat, f, 2.5, 'low', turn), p = frameAt(f, 2.5).frame.pos; return Math.atan2(q.pos.x - p.x, q.pos.z - p.z); }, off = (((at(90) - at(0)) * 180) / Math.PI + 720) % 360; assert.ok(Math.abs(Math.min(off, 360 - off) - 90) < 0.5, `a quarter round: ${off}`);
  assert.ok(sizeOn(stillAt(flat, f, 2.5, 'long', 0, 0.6)) > sizeOn(stillAt(flat, f, 2.5, 'long')) * 1.4, 'nearer is bigger');
  // a wall 5 m high, 1 m to the side you would stand on: to the other side, or close in front of it
  const sideOf = Math.sign(stillAt(flat, f, 2.5, 'long').pos.x), wall = { height: (x) => (x * sideOf > 1 ? 9 : 0) }, t = turnFor(wall, f, 2.5, 'long'), q = stillAt(wall, f, 2.5, 'long', t); assert.ok(q.clear && q.pos.x * sideOf < 1, JSON.stringify(q)); assert.equal(turnFor(flat, f, 2.5, 'low'), 0);
  const sunny = (sx) => { const k = turnFor(flat, f, 2.5, 'low', { x: sx, z: 0 }); return stillAt(flat, f, 2.5, 'low', k).pos.x; }; assert.ok(sunny(1) > 0 && sunny(-1) < 0, 'the sun is on the side that is seen');
  assert.ok(Math.abs(screenFov(40, 1000, 500) - (2 * Math.atan(2 * Math.tan((20 * Math.PI) / 180)) * 180) / Math.PI) < 1e-9); assert.ok(Math.abs(screenFov(58, 700, 700) - 58) < 1e-9);
});

test('the editor: the top of a good trick that was asked for makes the cover; too early, in the way or another trick does not', () => {
  const { f, calls } = tape([{ from: 1, long: 0.8, high: 0.6, flip: true, name: 'Kickflip', points: 200 }, { from: 3, long: 1.2, high: 1.8, grab: [0.2, 0.8], name: 'Indy Grab', points: 600 }]), [kick, indy] = momentsOf(f, calls), B = { ...BRIEFS.find((b) => b.id === 'grab'), name: 'January 2027' }, shot = stillAt(flat, f, indy.t, 'low'), J = judge(f, indy, indy.t, shot, B);
  assert.ok(J.cover && J.sum >= 8 && J.sum <= 10, JSON.stringify(J)); assert.ok(Math.abs(J.sum - (J.trick + J.moment + J.picture)) < 0.051); assert.equal(verdict(J, B), 'On the cover of January 2027');
  const early = judge(f, indy, indy.a + 0.05, shot, B); assert.ok(early.moment < COVER.when && !early.cover && early.sum < J.sum); assert.match(verdict(early, B), /too early/); const off = judge(f, indy, indy.a - 0.3, shot, B); assert.equal(off.moment, 0); assert.equal(off.brief, false);
  const hid = judge(f, indy, indy.t, { ...shot, clear: false }, B); assert.equal(hid.cover, false); assert.match(verdict(hid, B), /in the way/); const other = judge(f, kick, kick.t, stillAt(flat, f, kick.t, 'low'), B); assert.equal(other.cover, false); assert.match(verdict(other, B), /This month/);
  let was = -1; for (const points of [50, 200, 500, 1000, 3000]) { const k = judge(f, { ...indy, points }, indy.t, shot, B).sum; assert.ok(k > was && k <= 10); was = k; }
});

test('only what is true is printed on it', () => {
  const when = new Date(2027, 0, 2), W = wordsOf({ kind: 'air', a: 1, b: 2, high: 1.84, points: 1234, name: 'Indy Grab', line: 3 }, { who: 'Ana', park: 'Venice Skatepark', city: 'Los Angeles', when, no: 7, credit: '© Maps' });
  assert.deepEqual(W, { name: 'Indy Grab', sub: ['Ana', 'Venice Skatepark, Los Angeles'], lines: ['1.8 m up', '3 tricks in one line', '1,234 points'], credit: '© Maps', issue: 'No. 7  ·  January 2, 2027' });
  const G = wordsOf({ kind: 'grind', a: 1, b: 3.26, high: 0, points: 90, name: 'Smith Grind', line: 1 }, { park: 'Here', when }); assert.deepEqual(G.lines, ['2.3 seconds on it', '90 points']); assert.deepEqual(G.sub, ['Here']);
});

test('a name of any length is on the page whole, as large as it can be', () => {
  const wide = (s) => s.length * 0.62, w = PAGE.w * 0.9, h = PAGE.h * 0.2; const names = [...bookNames(), 'Nollie BS 360 Inward Heelflip Stalefish + Melon Grab', 'Switch Caveman FS 540 Double Tre Flip Christ Air'];
  for (const n of names) { const q = fitBlock(n, wide, w, h, { max: 180, lead: 0.92 }); assert.equal(q.lines.join(' '), n); assert.ok(q.lines.length <= 3); for (const l of q.lines) assert.ok(wide(l) * q.px <= w + 1e-6, n); assert.ok(q.lines.length * q.px * 0.92 <= h + 1e-6, n); assert.ok(q.px > 48, `${n}: ${q.px}`); }
  assert.deepEqual(fitBlock('Kickflip', wide, w, h, { max: 180 }).lines, ['Kickflip']); assert.equal(fitBlock('Kickflip', wide, w, h, { max: 180 }).px, 180);
});

test('what is kept: the covers of a month last, the best of them on the front; a month counts once', () => {
  const L = [{ id: 1, when: 1, cover: true, month: '2027-01', sum: 7 }, { id: 2, when: 2, cover: false, month: '2027-01', sum: 9 }, { id: 3, when: 3, cover: true, month: '2027-01', sum: 8 }, { id: 4, when: 4, cover: false, month: '2027-02', sum: 5 }];
  assert.deepEqual(toDrop(L, 4), []); assert.deepEqual(toDrop(L, 3), [2]); assert.deepEqual(toDrop(L, 1), [2, 4, 1]); assert.equal(frontOf(L, '2027-01').id, 3); assert.equal(frontOf(L, '2027-02'), null);
  const P = new Progress(null); assert.equal(P.stat('covers'), 0); assert.equal(P.cover('2027-01'), true); assert.equal(P.cover('2027-01'), false); assert.equal(P.cover('2026-12'), false); assert.equal(P.cover('2027-02'), true); assert.equal(P.stat('covers'), 2); assert.deepEqual([mergeProgress(P.d, new Progress(null).d).stats.covers, mergeProgress(new Progress(null).d, P.d).stats.coverMonth], [2, 202702], 'another device brings it along'); P.check(); assert.ok(P.has('cover-1') && !P.has('cover-4'));
});

test('a picture that stands still has been led up to: in steps, to the very moment', () => {
  const { f } = tape([]), a = runUp(f, null, 5); assert.ok(Math.abs(a[0][0] - 4.4) < 1e-9 && a[0][1] === 0); assert.equal(a.at(-1)[0], 5); assert.ok(Math.abs(a.reduce((s, q) => s + q[1], 0) - 0.6) < 1e-9); assert.ok(a.every((q) => q[1] <= 1 / 30 + 1e-9));
  assert.deepEqual(runUp(f, 5, 5), []); const b = runUp(f, 5, 5.05); assert.equal(b.length, 2); assert.equal(b.at(-1)[0], 5.05); assert.ok(b[0][0] > 5); assert.ok(runUp(f, 5, 4.9).length > 15, 'backwards: led up to again'); assert.equal(runUp(f, null, 0.01)[0][0], 0); assert.equal(runUp(f, 1, 5)[0][0], 4.4);
});
