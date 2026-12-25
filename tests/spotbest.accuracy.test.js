// The best line at a spot somebody built (src/spotbest.js, make.js, net/session.js): which lines count, how long a
// best stands, what there is to beat, and what goes in a link and to a party.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world.js';
import { Yard, kitById, atPiece, write, read, writeOne, KIT } from '../src/pieces.js';
import { SpotLine, onPieces, standing, scoreOf, toBeat, beatText, BEFORE, MOST } from '../src/spotbest.js';
import { Maker } from '../src/make.js';
import { Session } from '../src/net/session.js';

const P = (k, x = 0, z = 0, turn = 0) => ({ k, x, z, yaw: (turn * Math.PI) / 12 });
const spot = { id: 'x', name: 'Test Spot', features: [], rails: [], gates: [], bounds: [-9, 9, -9, 9], center: [0, 0], start: { x: 0, z: 0, yaw: 0, speed: 0 } };
const flat = () => new World([spot], { size: 200 });
const yard = (...list) => { const y = new Yard(flat()); y.set(list); return y.up; };

test('on a piece: every kind, from end to end at any angle, and not a step past it', () => {
  for (const k of KIT) for (const turn of [0, 5, 13]) {
    const p = P(k.id, 12, -7, turn), up = yard(p), [a, b, c, d] = k.size, key = [writeOne(p)], on = (u, v) => { const [x, z] = atPiece(p, u, v); return onPieces(up, { x, z }); };
    for (const [u, v] of [[a, c], [b, d], [(a + b) / 2, (c + d) / 2]]) assert.deepEqual(on(u, v), key, k.id);
    for (const [u, v] of [[a - 0.6, 0], [b + 0.6, 0], [(a + b) / 2, d + 0.6]]) assert.deepEqual(on(u, v), [], `${k.id} past it`);
  }
});

test('which lines count: on it during the line, or just before its first trick; and no other', () => {
  const run = (f) => { const L = new SpotLine(); for (let t = 0; t <= 10; t += 1 / 60) { const [keys, going] = f(t); L.tick(t, keys, going); } return L.bank(1234.4); };
  assert.deepEqual(run((t) => [t > 5 && t < 5.1 ? ['BBBBBBB'] : [], t > 4]), { v: 1234, p: 'BBBBBBB' }, 'during');
  assert.deepEqual(run((t) => [t > 3 && t < 3.5 ? ['BBBBBBB'] : [], t > 4]), { v: 1234, p: 'BBBBBBB' }, 'off a kicker, then the trick');
  assert.equal(run((t) => [t < 4 - BEFORE - 0.1 ? ['BBBBBBB'] : [], t > 4]), null, 'long before');
  assert.equal(run((t) => [[], t > 4]), null, 'never');
  assert.deepEqual(run((t) => [t > 5 && t < 6 ? ['CCCCCCC'] : t > 7 && t < 8 ? ['AAAAAAA'] : [], t > 4]).p, 'AAAAAAACCCCCCC', 'both, always in the same order');
  // the next line starts afresh
  const L = new SpotLine(); L.tick(0, ['AAAAAAA'], true); assert.equal(L.bank(500).p, 'AAAAAAA'); L.tick(9, [], false); L.tick(10, [], true); assert.equal(L.bank(900), null);
  // one that was lost (the board flew) leaves nothing behind for the next
  L.tick(20, ['AAAAAAA'], true); L.tick(20.1, [], false); L.tick(30, ['BBBBBBB'], true); assert.equal(L.bank(100).p, 'BBBBBBB');
  L.tick(40, ['AAAAAAA'], true); assert.equal(L.bank(0), null); L.tick(50, ['AAAAAAA'], true); assert.equal(L.bank(9e9).v, MOST);
});

test('a best stands as long as the pieces it used', () => {
  const a = P('ledge'), b = P('bar', 6, 0), c = P('kicker', -6, 0), up = yard(a, b, c), t = write([a, b]);
  assert.ok(standing(t, up)); assert.ok(standing(t, yard(b, a)), 'whatever the order'); assert.ok(!standing(t, yard(a, c)), 'one is gone'); assert.ok(!standing(t, yard(a, P('bar', 6.25, 0))), 'or moved');
  assert.ok(!standing('', up)); assert.ok(!standing(undefined, up)); assert.ok(!standing('AB', up));
});

test('a number from outside is a score or nothing', () => {
  for (const [v, n] of [[4200, 4200], ['4200', 4200], [1.6, 2], [0, 0], [-5, 0], [NaN, 0], [undefined, 0], [Infinity, 0], [MOST, MOST], [MOST + 1, 0], ['x', 0], [{}, 0]]) assert.equal(scoreOf(v), n, String(v));
});

test('what there is to beat: the higher of the link and your friends, and only while it stands', () => {
  const a = P('ledge'), up = yard(a), dare = { v: 4000, p: write([a]) };
  assert.deepEqual(toBeat({ mine: 100, dare, up }), { v: 4000, name: '', won: false }); assert.equal(toBeat({ mine: 4001, dare, up }).won, true); assert.equal(toBeat({ mine: 4000, dare, up }).won, false, 'level is not beaten');
  assert.equal(toBeat({ mine: 5, dare, up: yard(P('bar')) }).v, 0); assert.deepEqual(toBeat({ dare, up, friends: [['Ro', 5000], ['Wen', 4500]] }), { v: 5000, name: 'Ro', won: false }); assert.equal(toBeat({ dare, up, friends: [['Ro', 1e12]] }).name, '');
  const f = (n) => n.toLocaleString('en-US');
  assert.deepEqual(beatText({ mine: 1200, v: 5000, name: 'Ro' }, f), { text: 'Beat 5,000 by Ro · you 1,200', short: 'Beat 5,000', ok: false });
  assert.deepEqual(beatText({ mine: 6200, v: 5000, won: true }, f), { text: 'Best line here 6,200', short: 'Best 6,200', ok: true }); assert.equal(beatText({}).short, '');
});

// the build screen with no page: every element is a stand-in
function maker(o = {}) {
  const els = new Map(), el = () => ({ classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, addEventListener() {}, querySelector: () => el(), children: [], style: {} });
  globalThis.document ||= { body: { classList: { add() {}, remove() {} } } };
  const box = o.box || {}, level = o.level || { key: 'way/7', world: flat(), spot, lat: 39.5, lon: -105.25 }, said = [], beat = [];
  const m = new Maker({ $: (id) => { if (!els.has(id)) els.set(id, el()); return els.get(id); }, fmt: (n) => n.toLocaleString('en-US'), store: { get: (k, d) => (k in box ? structuredClone(box[k]) : d), set: (k, v) => { box[k] = structuredClone(v); } }, scene: () => ({ setPieces() {}, ghostPiece() {} }), toast: (t) => said.push(t), level: () => level, s: () => ({ pos: { x: 50, y: 0, z: 50 } }), me: () => 'me', session: () => o.ses || null, hidden: () => !!o.hide, road: () => null, made() {}, changed() {}, beat: (v, was) => beat.push([v, was]) });
  let now = 0; const tick = () => m.tick((now += 1000)); tick(); m.at = { x: 0, z: 0, yaw: 0 };
  const put = (p) => { m.k = p.k; m.at = { x: p.x, z: p.z, yaw: p.yaw }; m.put(); tick(); return m; };
  const line = (x, z, v, t = now) => { m.ride(t, { pos: { x, z } }, true); m.landed(v); m.ride(t + 9, { pos: { x: 90, z: 90 } }, false); tick(); };
  return { m, box, said, beat, tick, put, line };
}

test('your best line: goes up, never down, is kept, and goes when its piece does', () => {
  const T = maker(), { m, box, beat } = T; T.put(P('ledge')); T.put(P('bar', 8, 0)); assert.equal(m.count, 2);
  T.line(0, 0, 3000); assert.equal(m.bestV, 3000); T.line(0, 0, 2000); assert.equal(m.bestV, 3000); T.line(30, 30, 9000); assert.equal(m.bestV, 3000, 'a line somewhere else in the park'); T.line(0, 0, 3500); assert.equal(m.bestV, 3500); assert.deepEqual(beat.map((b) => b[0]), [3000, 3500]);
  assert.equal(maker({ box }).m.bestV, 3500, 'there again next time');
  T.put(P('bench', -8, 0)); assert.equal(m.bestV, 3500, 'one more piece changes nothing'); m.at = { x: 8, z: 0, yaw: 0 }; m.take(); T.tick(); assert.equal(m.bestV, 3500, 'nor does one it did not use'); m.at = { x: 0, z: 0, yaw: 0 }; m.take(); T.tick(); assert.equal(m.bestV, 0, 'the ledge is gone'); m.undo(); T.tick(); assert.equal(m.bestV, 3500, 'and back');
  T.line(-8, 0, 40); assert.equal(m.bestV, 3500);
});

test('undo goes back one thing at a time: put down, picked up, cleared', () => {
  const T = maker(), { m, box } = T, a = P('ledge'), b = P('bar', 8, 0); assert.equal(m.past.length, 0); m.undo(); T.put(a); T.put(b); const both = m.text(); m.at = { x: 0, z: 0, yaw: 0 }; m.take(); assert.equal(m.mine.length, 1);
  m.clear(); assert.equal(m.mine.length, 1, 'asks first'); m.clear(); assert.equal(m.mine.length, 0); T.tick(); assert.equal(m.count, 0);
  m.undo(); assert.equal(m.text(), write([b])); m.undo(); assert.equal(m.text(), both); assert.equal(box.built['way/7'], both); T.tick(); assert.equal(m.count, 2); m.undo(); m.undo(); assert.equal(m.text(), ''); assert.equal(m.past.length, 0); clearTimeout(m.sure);
  for (let i = 0; i < 90; i++) m.step1(); assert.ok(m.past.length <= 60);
});

test('copy: the same piece, the same way round, clear of the one it was copied from', () => {
  for (const k of KIT) for (const turn of [0, 3, 7, 18]) { const T = maker(), { m } = T, p = P(k.id, 4, -3, turn); T.put(p); m.k = 'wall'; m.at = { x: 4, z: -3, yaw: 0 }; m.copy(); const q = m.piece(); assert.equal(q.k, k.id); assert.ok(Math.abs(q.yaw - p.yaw) < 1e-9); assert.ok(Math.hypot(q.x - p.x, q.z - p.z) > 0.3, `${k.id} a step on`); assert.equal(m.mine.length, 1, 'nothing is put down yet'); m.look(true); assert.equal(m.why, '', `${k.id} there is room for it`); m.put(); assert.equal(m.mine.length, 2); }
});

test('a link with a score: the pieces, what to beat, and it is kept until it is beaten', () => {
  const text = write([P('ledge'), P('bar', 8, 0)]), T = maker(); T.m.gift = { key: 'way/7', text, to: '4200' }; T.tick(); assert.equal(T.m.count, 2); assert.match(T.said[0], /2 pieces built here\. 4,200 in one line to beat/); assert.equal(T.m.go, 'way/7'); assert.deepEqual([T.m.target().v, T.m.target().won], [4200, false]);
  T.line(0, 0, 4000); assert.equal(T.m.target().won, false); const again = maker({ box: T.box }); assert.equal(again.m.target().v, 4200, 'the next day too'); assert.equal(again.m.places()[0].to, 4200); again.line(8, 0, 4300); assert.equal(again.m.target().won, true); assert.equal(again.beat[0][1].v, 4200); assert.equal(again.beat[0][1].won, false);
  const old = maker(); old.m.gift = { key: 'way/7', text, to: undefined }; old.tick(); assert.equal(old.m.target().v, 0, 'a link from before there were scores'); assert.match(old.said[0], /Have a go/); const bad = maker(); bad.m.gift = { key: 'way/7', text, to: '9999999' }; bad.tick(); assert.equal(bad.m.target().v, 0);
  old.m.undo(); assert.equal(old.m.mine.length, 0, 'and you can take it all back');
});

test('your spots: every place with something on it, the latest first, with where it is', () => {
  const box = {}, A = maker({ box }); A.put(P('ledge')); A.line(0, 0, 1500); const city = { key: 'city', world: flat(), spot: { ...spot, id: 'moon-bowl', name: 'Moon Bowl' } }, B = maker({ box, level: city }); B.put(P('bar')); B.put(P('bar', 6, 0));
  assert.deepEqual(B.m.places(), [{ key: 'city', n: 2, name: 'Kickline City', lat: undefined, lon: undefined, spot: 'moon-bowl', best: 0, to: 0 }, { key: 'way/7', n: 1, name: 'Test Spot', lat: 39.5, lon: -105.25, spot: undefined, best: 1500, to: 0 }]);
  B.m.clear(); B.m.clear(); clearTimeout(B.m.sure); assert.deepEqual(B.m.places().map((p) => p.key), ['way/7']);
  // from before places had names: named the next time you're there
  const old = { built: { 'way/7': write([P('ledge')]) } }; assert.equal(maker({ box: old }).m.places()[0].name, 'Test Spot');
  // a story, or the daily: nothing counts
  const H = maker({ box: structuredClone(box), hide: true }); H.line(0, 0, 9000); assert.equal(H.m.bestV, 0); assert.equal(H.box.builtAt['way/7'].best.v, 1500);
});

test('in a party: my best goes out when it changes, theirs comes in, and nonsense does not', () => {
  const sent = [], t = { send: (m) => sent.push(m), on() {}, onMessage() {}, onPeers() {}, close() {} }; let now = 1e6; const S = Object.create(Session.prototype);
  Object.assign(S, { t, friends: true, joined: true, peers: new Map([['b', { name: 'Ro' }]]), builds: new Map(), bests: new Map(), buildText: '', buildBest: 0, buildAt: 0, buildV: 0, clock: () => now });
  assert.equal(S.shareBuild('', 0), false, 'nothing to say'); assert.ok(S.shareBuild('AAAAAAA', 0)); assert.deepEqual(sent.pop(), { type: 'build', p: 'AAAAAAA' }); now += 500; assert.equal(S.shareBuild('AAAAAAA', 0), false); assert.ok(S.shareBuild('AAAAAAA', 4200)); assert.deepEqual(sent.pop(), { type: 'build', p: 'AAAAAAA', b: 4200 }); now += 100; assert.equal(S.shareBuild('AAAAAAA', 4300), false, 'not twice in a blink'); now += 400; assert.ok(S.shareBuild('AAAAAAA', 4300));
  const got = (m) => S.receive ? S.receive(m, 'b') : S.onMessage(m, 'b'); got({ type: 'build', p: '', b: 5000 }); assert.equal(S.bests.get('b'), 5000); assert.equal(S.buildV, 1); got({ type: 'build', p: '', b: 5000 }); assert.equal(S.buildV, 1, 'said again changes nothing'); got({ type: 'build', p: 'AAAAAAA', b: 5000 }); assert.equal(S.builds.get('b'), 'AAAAAAA'); got({ type: 'build', p: 'AAAAAAA', b: 1e15 }); assert.equal(S.bests.has('b'), false); S.friends = false; got({ type: 'build', p: 'AAAAAAA', b: 77 }); assert.equal(S.bests.has('b'), false, 'strangers');
  // and it is what there is to beat
  S.friends = true; S.bests.set('b', 5000); S.shareBuild = () => false; const T = maker({ ses: S }); T.put(P('ledge')); T.line(0, 0, 3000); assert.deepEqual([T.m.target().v, T.m.target().name, T.m.target().won], [5000, 'Ro', false]); T.line(0, 0, 5001); assert.equal(T.m.target().won, true);
});
