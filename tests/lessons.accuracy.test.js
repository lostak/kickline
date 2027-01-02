// "Show me" (lessons.js): every trick of the list is done, on the real physics, by the very keys the list names, and
// nobody falls; the film, the keys under it and the words beside it tell the same story; the phone's say it in its words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { film, lessons, heldAt, saidAt, rowsOf, slowAt, lineOf, Hands, STAGES, LS } from '../src/lessons.js';
import { moveBook, inBook, idOf, bookNames } from '../src/tricks.js';
import { inputParts, touchInput } from '../src/controls.js';
import { createSkater, step } from '../src/physics.js';
import { moveListHTML } from '../src/moveview.js';

const ALL = lessons();

test('there is one for every trick in the book, and for the rows that are more of a way than a trick', () => {
  assert.deepEqual(bookNames().filter((n) => !ALL.some((l) => l.id === n)), []); assert.deepEqual(moveBook().filter((r) => !idOf(r)).map((r) => r.name), ['Hill Bomb', 'High Five', 'Doubles']);
  assert.equal(new Set(ALL.map((l) => l.id)).size, ALL.length); assert.equal(ALL.length, bookNames().length + 4);
});

test('each one lands the trick it is called, and nobody falls', () => {
  for (const l of ALL) { const f = film(l.id); assert.equal(f.fell, '', l.id); assert.ok(f.done, `${l.id}: ${f.names.join(', ')}`); assert.ok(f.end > 2 && f.end < 6, `${l.id}: ${f.end} s`); assert.ok(f.frames.at(-1).grounded && !f.frames.at(-1).walk, `${l.id} rides away`); assert.equal(f.frames.length, Math.round(f.end / LS.dt) + 1); }
});

// what the list says to press, read from the list itself
const asked = (input) => { const m = input.replace(/Space|W\+A|W\+D|S\+A|S\+D/g, (q) => (q === 'Space' ? '' : q.replace('+', ' '))); return [...new Set(m.match(/\b[WASDJLIKF]\b/g) || [])]; };
test('the keys it presses are the keys the list names, together and while the trick is made', () => {
  for (const l of ALL) {
    const f = film(l.id), want = asked(l.input).filter((k) => !/ or | \/ /.test(l.input) || 'JLIKF'.includes(k)), used = new Set(f.keys.map((k) => k[0])); for (const k of want) assert.ok(used.has(k), `${l.id}: ${k} of "${l.input}" in ${[...used]}`);
    // no other trick key than that one (a manual comes first for flatland, a run for what is done on foot)
    const extra = [...used].filter((k) => 'JLI'.includes(k) && !want.includes(k)); if (want.length) assert.deepEqual(extra, [], `${l.id}: "${l.input}"`);
    if (/^([WASD]|[WS]\+[AD]) \+ [JLIK]$/.test(l.input)) assert.ok(f.keys.some(([k, a]) => k === want.at(-1) && want.every((q) => heldAt(f, a + 0.01).includes(q))), `${l.id}: held together`);
  }
});

test('the film is what the physics makes of those keys: played again from the keys alone, it goes the same way', () => {
  for (const id of ['Tre Flip', 'Rocket Impossible', 'Boardslide', 'Invert', 'Wallplant', 'Natas Spin', 'Bertslide', 'Coffin']) {
    const f = film(id), S = STAGES[f.stage], s = createSkater(S.make(), { ...S.at, speed: Math.hypot(f.frames[0].vel.x, f.frames[0].vel.z) }), W = S.make(), h = new Hands();
    for (let i = 0; i + 1 < f.frames.length; i++) { step(W, s, h.read(f.keys.filter(([, a, b]) => f.frames[i].t >= a - 1e-6 && f.frames[i].t < b - 1e-6).map((k) => k[0]), s, LS.dt), LS.dt); }
    const e = f.frames.at(-1).pos; assert.ok(Math.hypot(s.pos.x - e.x, s.pos.y - e.y, s.pos.z - e.z) < 0.02, `${id}: ${JSON.stringify(s.pos)} and ${JSON.stringify(e)}`);
  }
});

test('the hands read keys as the game does: the newest direction, two at once, one press for each time it goes down', () => {
  const h = new Hands(), s = { grounded: false }, D = 1 / 120; let i = h.read(['W'], s, D); assert.deepEqual([i.dir, i.diag, i.push, i.press], ['u', null, true, null]); i = h.read(['W', 'A', 'J'], s, D); assert.deepEqual([i.dir, i.diag, i.press, i.steer], ['l', 'ul', 'flip', -1]);
  i = h.read(['W', 'A', 'J'], s, D); assert.equal(i.press, null, 'held, not pressed again'); i = h.read(['W'], s, D); assert.deepEqual([i.dir, i.diag, i.steer], ['u', null, 0]); i = h.read(['J'], s, D); assert.deepEqual([i.dir, i.press], ['n', 'flip']);
  const g = new Hands(); assert.ok(Math.abs(g.read(['D'], { grounded: true }, D).steer) < 0.5, 'on the ground a turn is leaned into');
});

test('what is said goes with what is done, and a phone reads its own buttons', () => {
  for (const l of ALL) {
    const f = film(l.id); assert.ok(f.says.length >= 2, l.id); for (let i = 1; i < f.says.length; i++) assert.ok(f.says[i].t - f.says[i - 1].t > 0.24 && f.end - f.says[i].t > 0.4, `${l.id}: ${JSON.stringify(f.says)}`);
    // every line is on long enough to be read at least in slow motion, and the keys a line names go down while it stands or right after
    const shown = f.says.filter((q, i) => saidAt(f, q.t + 1e-4) === q.text); assert.equal(shown.length, f.says.length, `${l.id}: a line nobody sees: ${f.says.filter((q) => !shown.includes(q)).map((q) => q.text)}`);
    for (const q of f.says) { assert.doesNotMatch(touchInput(q.text), /\b(Space|[WASDJLIKEF])\b/, `${l.id}: ${touchInput(q.text)}`); assert.ok(q.text.length < 90, q.text); }
  }
});

test('the rows under it hold every press once, and the stick of a phone is one row that says which way', () => {
  for (const l of ALL) {
    const f = film(l.id), rows = rowsOf(f); assert.ok(rows.length <= 5, `${l.id}: ${rows.map((r) => r.label)}`); assert.equal(rows.reduce((n, r) => n + r.bars.length, 0), f.keys.length); for (const r of rows) for (const [a, b] of r.bars) { assert.ok(b - a >= 0.04, `${l.id}: ${r.label} for ${b - a} s`); assert.ok(a >= 0 && b <= f.end + 1e-6); }
    const T = rowsOf(f, true); for (const r of T) assert.match(r.label, /^(STICK|OLLIE|FLIP|SHOVE|SPECIAL|GRAB|SLIDE)$/); for (const r of T) if (r.label === 'STICK') for (const q of r.bars) assert.match(q[2], /^[↑↓←→↖↗↙↘]$/);
  }
  const t = rowsOf(film('Casper Flip'), true).find((r) => r.label === 'STICK'); assert.deepEqual(t.bars.map((q) => q[2]), ['↖']); assert.equal(rowsOf(film('Tre Flip'), true)[1].bars[0][2], '←');
});

test('slow while it matters, and the line in the air bright where the key is down', () => {
  const f = film('Kickflip'), j = f.keys.find((k) => k[0] === 'J'); assert.equal(slowAt(f, 0.2), 1); assert.ok(slowAt(f, j[1]) < 0.5 && slowAt(f, j[2]) < 0.5); assert.equal(slowAt(f, f.end), 1);
  const L = lineOf(f); assert.equal(L.pts.length, L.on.length); const lit = L.on.filter(Boolean).length / L.on.length; assert.ok(lit > 0.05 && lit < 0.25, `${lit}`); assert.ok(Math.max(...L.pts.map((p) => p[1])) > 1, 'over the top of it');
  for (const l of ALL) { const q = lineOf(film(l.id)); for (let i = 1; i < q.pts.length; i++) assert.ok(Math.hypot(...q.pts[i].map((v, k) => v - q.pts[i - 1][k])) < 0.6, `${l.id}: one line, no jump`); }
});

test('the list offers it on each of those rows and on no other', () => {
  const html = moveListHTML(moveBook(), { show: idOf }), ids = [...html.matchAll(/data-see="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&')); assert.deepEqual(ids, ALL.map((l) => l.id)); assert.ok(!moveListHTML(moveBook()).includes('data-see')); assert.ok(inputParts('A + L').filter((p) => p.cap).length === 2);
});
