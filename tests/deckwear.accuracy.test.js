// The underside of a board (src/deckwear.js, src/deckface.js): a slide wears the part of the board it is done on and no other, wear only ever grows until there is a new board, and what
// is under the board you ride is what hangs on the wall.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ZONES, POP, wornBy, linesOf, line, lines, clean, DeckWear } from '../src/deckwear.js';
import { PATTERNS, plainOf, deckFace, FACE } from '../src/deckface.js';
import { SLIDES, GRINDS, FEEBLE, OVERCROOK, GRIND_SPECIALS, LIPS } from '../src/tricks.js';
import { GEAR, Progress } from '../src/progress.js';
import { DECK, TRUCK } from '../src/board.js';
import { DEVICE_KEYS, isSaveKey } from '../src/portal.js';
import { buildSkater } from '../src/render.js';

const store = () => { const m = new Map(); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test('every slide wears the wood it is done on; what stands on its trucks or its edge wears none', () => {
  const at = { Boardslide: 'mid', Lipslide: 'mid', Noseslide: 'nose', Tailslide: 'tail', Bluntslide: 'tail' }; for (const t of Object.values(SLIDES)) assert.equal(wornBy(t.name), at[t.name], t.name);
  for (const n of ['50-50 Grind', '5-0 Grind', 'Nosegrind', 'Darkslide', 'Primo Slide', 'Natas Spin', 'Invert', '', undefined, 'constructor']) assert.equal(wornBy(n) || '', '', String(n));
  assert.equal(wornBy(GRINDS.l.name), 'crook'); assert.equal(wornBy(OVERCROOK.name), 'crook'); assert.equal(wornBy(FEEBLE.name), 'edge'); assert.equal(wornBy(GRIND_SPECIALS.d.name), 'edge');
  assert.equal(wornBy('Coping Boardslide'), 'mid'); assert.equal(wornBy('Slappy Crooked Grind'), 'crook'); for (const t of Object.values(LIPS)) assert.ok(ZONES[wornBy(t.name)], t.name);
});
test('a slide on the nose stays before the front truck, one on the tail behind the other, a boardslide between them, and no line leaves the board', () => {
  const front = (1 - (TRUCK.Z + TRUCK.R) / DECK.L) / 2, back = 1 - front; assert.ok(ZONES.nose.to <= front + 1e-9 && ZONES.tail.at >= back - 1e-9 && ZONES.mid.at > 1 - back && ZONES.mid.to < 1 - front);
  for (const [k, z] of Object.entries(ZONES)) for (let i = 0; i < z.most; i++) {
    const q = line(k, i); for (const v of Object.values(q)) assert.ok(typeof v === 'boolean' || Number.isFinite(v)); assert.deepEqual(line(k, i), q, 'the same every time');
    assert.ok(Math.min(q.y0, q.y1) >= z.at - 1e-9 && Math.max(q.y0, q.y1) <= z.to + 1e-9, `${k} ${i} lies in its place`); assert.ok(q.x0 > -0.05 && q.x1 < 1.05 && q.w > 0 && q.w < 0.05 && q.deep >= 0 && q.deep <= 1);
    const dx = Math.abs(q.x1 - q.x0) * DECK.W, dy = Math.abs(q.y1 - q.y0) * DECK.L; assert.ok(z.along ? dy > dx : dx > dy, `${k} ${i} runs the way the board went`);
  }
});
test('the first slide leaves a mark, half the lines are there after `half` seconds, and more never takes one away', () => {
  for (const [k, z] of Object.entries(ZONES)) { assert.equal(linesOf(k, 0), 0); assert.equal(linesOf(k, undefined), 0); assert.ok(linesOf(k, 0.4) >= 1); assert.equal(linesOf(k, z.half), z.most / 2); assert.equal(linesOf(k, 3600), z.most); let n = 0; for (let s = 0; s < 400; s += 0.7) { const m = linesOf(k, s); assert.ok(m >= n); n = m; } }
  const a = lines({ mid: 10 }), b = lines({ mid: 20 }); assert.ok(b.length > a.length); assert.deepEqual(b.slice(0, a.length), a, 'the old ones stay where they are'); const deep = (l) => l.reduce((s, q) => s + q.deep, 0) / l.length; assert.ok(deep(lines({ mid: 300 }).slice(-20)) > deep(a) + 0.4, 'first the paint, then the wood');
});
test('it is kept for each deck, on this device only, and a new board is clean', () => {
  const S = store(), W = new DeckWear(S), told = []; W.on((id) => told.push(id)); let asked = 0; const A = () => { asked++; return 'deck-sky'; };
  assert.equal(W.event({ type: 'land' }, A), false); assert.equal(W.event({ type: 'grindEnd', name: '50-50 Grind', time: 3 }, A), false); assert.equal(asked, 0);
  assert.ok(W.event({ type: 'grindEnd', name: 'Boardslide', time: 2.5, clean: false }, A)); assert.ok(W.event({ type: 'lipEnd', name: 'Tail Stall', time: 1 }, A)); W.event({ type: 'pop' }, A);
  assert.deepEqual(W.of('deck-sky'), { mid: 2.5, tail: 1, pop: POP }); assert.equal(W.secs('deck-sky'), 3.5, 'ollies are no slides'); assert.equal(W.of('deck-hot'), null); assert.ok(told.length >= 2 && told.every((id) => id === 'deck-sky'));
  W.event({ type: 'grindEnd', name: 'Noseslide', time: 4 }, () => 'deck-hot'); const again = new DeckWear(S); assert.deepEqual(again.of('deck-sky'), W.of('deck-sky')); assert.equal(again.of('deck-hot').nose, 4);
  W.fresh('deck-sky'); assert.equal(W.secs('deck-sky'), 0); assert.equal(new DeckWear(S).of('deck-sky'), null); assert.equal(new DeckWear(S).of('deck-hot').nose, 4);
  assert.ok(DEVICE_KEYS.has('kickline.deckwear') && !isSaveKey('kickline.deckwear'));
  const full = new DeckWear({ getItem: () => '{broken', setItem() { throw new Error('full'); } }); assert.ok(full.add('deck-sky', 'mid', 9)); assert.equal(full.of('deck-sky').mid, 9);
  assert.deepEqual(clean({ 'deck-sky': { mid: 1e9, nose: -1, tail: 'x', own: 3 }, '<img>': { mid: 1 }, 'deck-hot': {}, 'deck-x': 5 }), { 'deck-sky': { mid: 3600 } }); for (const bad of [null, 5, 'x', [1]]) assert.deepEqual(clean(bad), {});
});
test('every pattern a deck has can be painted, and the plain ones are not all drawn alike', () => {
  const decks = GEAR.filter((g) => g.slot === 'deck'); for (const d of decks) if (d.pattern) assert.ok(PATTERNS.includes(d.pattern), d.id); for (const p of ['six', 'film', 'wave']) assert.ok(PATTERNS.includes(p));
  const n = [0, 0, 0]; for (const d of decks) if (!d.pattern && !d.holo && d.id !== 'deck-own') n[plainOf(d.color)]++; assert.ok(Math.min(...n) >= 2, n.join()); assert.ok(Math.abs(FACE.h / FACE.w - DECK.L / DECK.W) < 0.5);
});
test('only your own board is worn, and where nothing can be drawn it is its plain color', () => {
  const p = new Progress(null); assert.equal(p.look().deck.mine, true); assert.ok(GEAR.every((g) => !g.mine), 'what others wear is made of gear that is nobody\'s');
  assert.equal(deckFace(p.look().deck), null); const k = buildSkater(); k.setGear(p.look()); const m = k.parts.board.getObjectByProperty('isMesh', true); assert.ok(m); let under = null; k.root.traverse((o) => { if (Array.isArray(o.material) && o.material.length === 3) under = o.material[2]; });
  assert.equal(under.map, null); assert.equal('#' + under.color.getHexString(), p.look().deck.color);
  const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'); assert.match(src('garage.js'), /faceOn\(g, w, h, gr\)/); assert.match(src('render.js'), /bottomMat\.map = deckFace\(look\.deck\)/);
});
