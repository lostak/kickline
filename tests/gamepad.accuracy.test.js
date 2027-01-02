// A gamepad (src/gamepad.js): what each button does, sticks without play, the next button of a menu, the names in the hints, and what you feel.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { GP, PARK, BUILD, WATCH, stickOf, readPad, ridePad, stepOf, nextIn, makeOf, namesOf, rumbleOf } from '../src/gamepad.js';
import { CODES, setPad, setKeys, keyed, keyName, choose } from '../src/keymap.js';
import { msg, MESSAGES, inputParts } from '../src/controls.js';
import { keyListHTML, learnHTML } from '../src/moveview.js';
import { moveBook } from '../src/tricks.js';
import { BUZZ } from '../src/buzz.js';

afterEach(() => { setPad(null); setKeys({}, null); });
const pad = (down = [], axes = [0, 0, 0, 0]) => ({ axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 })) });
test('a stick at rest is at rest, a full push is full, and it grows all the way', () => {
  for (const [x, y] of [[0, 0], [0.1, 0.1], [-0.15, 0]]) assert.deepEqual(stickOf(x, y), [0, 0]); assert.deepEqual(stickOf(undefined, undefined), [0, 0]);
  assert.ok(Math.abs(stickOf(1, 0)[0] - 1) < 1e-9); assert.ok(Math.abs(stickOf(-1, 0)[0] + 1) < 1e-9); let was = 0; for (let x = 0.17; x <= 1; x += 0.01) { const v = stickOf(x, 0)[0]; assert.ok(v > was && v <= x, `${x}: ${v}`); was = v; }
  const [a, b] = stickOf(0.9, 0.9); assert.ok(Math.abs(Math.hypot(a, b) - 1) < 1e-9 && Math.abs(a - b) < 1e-9);
});
test('each button rides as it says', () => {
  const ride = (d, ax) => ridePad(readPad(pad(d, ax), readPad(pad()))); assert.ok(ride([0]).ollie && ride([4]).slide && ride([6]).slide && ride([5]).grab && ride([7]).grab && ride([3]).special);
  assert.deepEqual([[2], [1], [3], [5], [7]].map((d) => ride(d).edges[0]), ['flip', 'shove', 'special', 'grab', 'grab']); assert.deepEqual(ride([0, 4]).edges, []);
  assert.equal(ride([], [0, -1]).push, true); assert.equal(ride([], [0, 1]).brake, true); assert.deepEqual([[0, -1], [0, 1], [-1, 0], [1, 0], [0.2, 0.1]].map((a) => ride([], a).dir), ['u', 'd', 'l', 'r', 'n']); assert.deepEqual([[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7], [1, 0.1]].map((a) => ride([], a).diag), ['ul', 'ur', 'dl', 'dr', null]);
  // held is one press, and the first look gives none (a button that was down already)
  const one = readPad(pad([2]), readPad(pad())); assert.deepEqual(one.fresh, [2]); assert.deepEqual(readPad(pad([2]), one).fresh, []); assert.deepEqual(readPad(pad([2])).fresh, []); assert.ok(readPad(pad([], [0.1, 0.1])).moved === false && readPad(pad([], [0, 0.6])).moved);
  const half = pad(); half.buttons[7] = { pressed: false, value: 0.6 }; assert.ok(ridePad(readPad(half)).grab, 'a trigger half down');
});
test('every other button is a key of the game, and none is also a trick', () => { for (const c of Object.values(PARK)) assert.ok(CODES.includes(c), c); for (const b of [0, 1, 2, 3, 4, 5, 6, 7]) assert.equal(PARK[b], undefined); assert.equal(new Set(Object.values(PARK)).size, Object.keys(PARK).length); assert.ok(BUILD[9] === 'Escape' && WATCH[1] === 'Escape'); });
test('a menu: once at first, then again and again while it is held', () => {
  const st = { d: '', at: 0 }, hit = []; for (let t = 0; t < 1; t += 1 / 60) if (stepOf(readPad(pad([13])), st, t) === 'd') hit.push(t); assert.equal(hit[0], 0); assert.ok(Math.abs(hit[1] - GP.first) < 0.02 && Math.abs(hit[2] - hit[1] - GP.again) < 0.02); assert.equal(stepOf(readPad(pad()), st, 1), ''); assert.equal(stepOf(readPad(pad([], [-1, 0])), st, 1.01), 'l');
});
test('the next button that way: straight on before aside, and back again', () => {
  // three rows of a card: one wide, three small, two
  const R = [[0, 0, 300, 40], [0, 50, 90, 40], [100, 50, 90, 40], [200, 50, 90, 40], [0, 100, 90, 40], [200, 100, 90, 40]].map(([x, y, w, h]) => ({ x, y, w, h })), go = (from, ...d) => d.reduce((i, k) => { const n = nextIn(R, i, k); return n < 0 ? i : n; }, from);
  assert.equal(go(0, 'd'), 1); assert.equal(go(1, 'r'), 2); assert.equal(go(1, 'r', 'r'), 3); assert.equal(go(3, 'd'), 5); assert.equal(go(5, 'l'), 4); assert.equal(go(4, 'u', 'u'), 0); assert.equal(go(5, 'd'), 5); assert.equal(go(3, 'r'), 3); assert.equal(nextIn(R, -1, 'd'), 0); assert.equal(nextIn([], -1, 'd'), -1);
  // you come to every one of them
  const seen = new Set([0]), q = [0]; while (q.length) { const i = q.pop(); for (const d of 'udlr') { const n = nextIn(R, i, d); if (n >= 0 && !seen.has(n)) { seen.add(n); q.push(n); } } } assert.equal(seen.size, R.length);
});
test('called as it is printed on yours', () => {
  assert.deepEqual(['Xbox 360 Controller (XInput STANDARD GAMEPAD)', 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', 'Wireless Controller', 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)', '8BitDo'].map(makeOf), ['xbox', 'sony', 'sony', 'nintendo', 'xbox']);
  setPad(namesOf('xbox')); assert.equal(msg('edge', {}), 'Edge of the map. Turn back toward the park, or press D-pad up to return.'); assert.equal(keyed('W+A + L'), 'stick up-left + B'); assert.equal(inputParts('S + J').map((p) => p.text).join(''), 'stick down + X'); setPad(namesOf('sony')); assert.equal(inputParts('J')[0].text, '□'); assert.equal(msg('hillTip', {}), 'Hold stick up to tuck, and △ to lie down. If the board shakes, hold L1 to slide'); setPad(namesOf('nintendo')); assert.equal(keyName('Space'), 'B');
  // a name that reads like another key is not turned again, and your own keys don't show through
  setKeys(choose({}, 'KeyJ', 'KeyU')); setPad(namesOf('xbox')); assert.equal(keyed('J, then I, then K'), 'X, then Y, then RB'); assert.equal(keyName('U'), 'J'); assert.equal(keyName('P'), 'P');
});
test('no hint for riding names a key while you hold a gamepad', () => {
  setPad(namesOf('sony')); const KEY = /(?<![A-Za-z'’-])[WASDJKLIEFRVBCXH](?![A-Za-z0-9'’-])|\bSpace\b|\bEsc\b/, bad = []; const look = (k, t) => { const q = String(t).replace(/<[^>]+>/g, ' ').replace(/(^|[.:] )A (?=[a-z])/g, '$1'); if (KEY.test(q)) bad.push(`${k}: ${q}`); };
  for (const id of MESSAGES) look(id, msg(id, {}, 1)); for (const r of moveBook()) { look(r.name, inputParts(r.input).map((p) => p.text).join('')); look(r.name, learnHTML(r, false).replace(/<b>.*?<\/b>/, '')); } for (const l of keyListHTML(false).split('</div>')) look('controls', l); assert.deepEqual(bad, []); assert.match(keyListHTML(false), /<kbd>stick left or stick right<\/kbd>/);
});
test('what you feel: a landing is the heavy motor, a tick only the light one, and never nothing', () => {
  const pop = rumbleOf(BUZZ.pop), hard = rumbleOf(BUZZ.hard), tick = rumbleOf(5), slam = rumbleOf([70, 40, 35]); assert.ok(hard.strongMagnitude === 1 && pop.strongMagnitude < 0.2 && tick.strongMagnitude === 0 && tick.weakMagnitude > 0.1); assert.ok(slam.duration > hard.duration && hard.duration > tick.duration); for (const r of [pop, hard, tick, slam]) assert.ok(r.strongMagnitude <= 1 && r.weakMagnitude <= 1 && r.duration >= 30);
});
