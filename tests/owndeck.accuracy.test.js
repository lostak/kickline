// Your own deck (src/owndeck.js): what is kept is safe and small, a finger gets the piece it is on, two fingers do what they do on a table, and nobody else is shown your picture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SIZE, TALL, MOST, COLORS, FONTS, FONT_NAMES, ART, ART_NAMES, clean, fresh, boxOf, hit, pinch, likest, paint, OwnDeck } from '../src/owndeck.js';
import { filling, pictureOf } from '../src/deckroom.js';
import { Progress, GEAR, gearById, DEFAULT_LOOK } from '../src/progress.js';
import { DECK } from '../src/board.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`), pic = 'data:image/webp;base64,UklGRg==', at = { x: 0.5, y: 0.5, s: 1, r: 0 };

test('what is kept: only pieces, in their bounds, and no address but a picture\'s own bytes', () => {
  assert.equal(clean(null), null); assert.equal(clean('x'), null); assert.equal(clean({}), null); assert.deepEqual(clean(fresh()), fresh());
  const d = clean({ base: 'red;}', fade: '#FFffFF', items: [{ k: 'p', src: 'https://a.b/c.png' }, { k: 'p', src: 'data:image/svg+xml;base64,AAAA' }, { k: 'p', src: pic + '" onload="x' }, { k: 'p', src: pic, ar: 1e9, x: 99, y: -99, s: NaN }, { k: 'a', a: 'constructor' }, { k: 'a', a: 'bolt', c: 'url(x)' }, { k: 't', t: '  ' }, { k: 't', t: 'A'.repeat(99), f: 77 }, { k: 'z' }, null] });
  assert.equal(d.base, COLORS[0]); assert.equal(d.fade, '#ffffff'); assert.deepEqual(d.items.map((q) => q.k), ['p', 'a', 't']); assert.deepEqual(d.items[0], { k: 'p', src: pic, ar: 10, x: 1.2, y: -0.05, s: 0.8, r: 0 }); assert.equal(d.items[1].c, '#ffffff'); assert.equal(d.items[2].t.length, MOST.text); assert.equal(d.items[2].f, 0);
  assert.equal(clean({ items: Array.from({ length: 50 }, () => ({ k: 'a', a: 'star' })) }).items.length, MOST.items); assert.equal(clean({ items: Array.from({ length: 9 }, () => ({ k: 'p', src: pic })) }).items.length, MOST.photos); assert.deepEqual(clean(clean(d)), d, 'twice is the same');
  assert.ok(!clean({ items: [{ k: 'p', src: 'data:image/webp;base64,' + 'A'.repeat(MOST.src * 2) }] }).items.length);
});
test('the picture has the shape of the wood under the board', () => { near(TALL, DECK.L / DECK.W, 0.01); assert.equal(SIZE.h, Math.round(SIZE.w * TALL)); });
test('a finger gets the piece on top that it is on, turned ones too, and a small one without aiming', () => {
  const d = { items: [{ k: 'p', src: pic, ar: 2, ...at }, { k: 'a', a: 'star', c: '#fff', x: 0.5, y: 0.2, s: 0.4, r: 0 }, { k: 't', t: 'ABCD', f: 0, c: '#fff', x: 0.5, y: 0.5, s: 1, r: Math.PI / 2 }] }, wide = () => 2;
  assert.deepEqual(boxOf(d.items[0]), [1, 0.5]); assert.deepEqual(boxOf(d.items[2], wide), [0.6, 0.3]); assert.deepEqual(boxOf({ ...d.items[0], ar: 0.5 }), [0.5, 1]);
  assert.equal(hit(d, 0.5, 0.5, wide), 2); assert.equal(hit(d, 0.5, 0.5 + 0.28 / TALL, wide), 2, 'along the words, which stand upright'); assert.equal(hit(d, 0.9, 0.5, wide), 0); assert.equal(hit(d, 0.5, 0.2, wide), 1); assert.equal(hit(d, 0.05, 0.9, wide), -1);
  const tiny = { items: [{ k: 'a', a: 'star', c: '#fff', x: 0.5, y: 0.5, s: 0.1, r: 0 }] }; assert.equal(hit(tiny, 0.6, 0.5, wide), 0); assert.equal(hit(tiny, 0.65, 0.5, wide), -1);
});
test('two fingers: twice as far apart is twice as big, a quarter turn is a quarter turn, and it goes along', () => {
  const q = { k: 'a', a: 'star', ...at }, a = [0.3, 1], b = [0.7, 1]; const big = pinch(q, [a, b], [[0.1, 1], [0.9, 1]]); near(big.s, 2); near(big.r, 0); near(big.x, 0.5); near(big.y, 0.5);
  const turn = pinch(q, [a, b], [[0.5, 0.8], [0.5, 1.2]]); near(turn.s, 1); near(turn.r, Math.PI / 2); const gone = pinch(q, [a, b], [[0.4, 1 + TALL / 10], [0.8, 1 + TALL / 10]]); near(gone.x, 0.6); near(gone.y, 0.6); near(gone.s, 1);
  near(pinch({ ...q, r: 3 }, [a, b], [[0.5, 0.8], [0.5, 1.2]]).r, 3 + Math.PI / 2 - Math.PI * 2); assert.equal(pinch(q, [a, a], [a, b]), q, 'fingers on one spot: nothing'); assert.ok(pinch(q, [a, b], [[-90, 1], [90, 1]]).s <= 6);
});
test('filling the deck: no corner of the board is left bare, whatever shape the photo has', () => {
  for (const ar of [0.1, 0.27, 0.5, 0.75, 1, 1.33, 1.78, 3.6, 9]) { const q = filling({ k: 'p', src: pic, ar, ...at, x: 0.1 }), [w, h] = boxOf(q), [across, along] = Math.abs(q.r) > 1 ? [h, w] : [w, h]; assert.ok(across >= 1 && along >= TALL || q.s === 6, `${ar}: ${across} ${along}`); assert.equal(q.x, 0.5); if (ar >= 0.27 && ar <= 3.6) assert.ok(across >= 1 && along >= TALL); }
});
test('others see a plain deck of a color like yours, and your picture is only ever on your own board', () => {
  const DECKS = Object.fromEntries(GEAR.filter((g) => g.slot === 'deck' && g.unlock.level && g.id !== 'deck-own').map((g) => [g.id, g.color])); assert.equal(likest('#ccff33', DECKS), 'deck-lime'); assert.equal(likest('#000000', DECKS), 'deck-void'); assert.equal(likest('#ff4422', DECKS), 'deck-hot');
  const own = gearById('deck-own'); assert.ok(own && !own.pattern, 'what others\' looks are made of has no picture'); const p = new Progress(null); assert.ok(p.equip('deck-own')); assert.equal(p.look().deck.id, DEFAULT_LOOK.deck, 'none made on this device yet: the plain one'); p.ownBase = '#123456'; assert.deepEqual([p.look().deck.id, p.look().deck.pattern, p.look().deck.color], ['deck-own', 'own', '#123456']); assert.ok(!gearById('deck-own').pattern);
  assert.match(readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), /lookIds = \(\) =>[^\n]*'deck-own' \? likest\(/);
});
test('kept on the device and read back; no room means it stays as it was', () => {
  const box = new Map(), store = { getItem: (k) => box.get(k) ?? null, setItem(k, v) { if (v.length > 2000) throw new Error('full'); box.set(k, v); } }, A = new OwnDeck(store, {}); let n = 0; A.on(() => n++); assert.equal(A.design, null); const d = { base: '#58c4ff', fade: '', items: [{ k: 'a', a: 'skull', c: '#121218', ...at }] };
  assert.equal(A.keep(d), true); assert.equal(n, 1); assert.deepEqual(new OwnDeck(store, {}).design, d); assert.equal(A.keep({ ...d, items: [{ k: 'p', src: 'data:image/webp;base64,' + 'A'.repeat(4000), ar: 1, ...at }] }), false); assert.deepEqual(A.design, d); assert.equal(A.keep(null), false); box.set('kickline.owndeck', '{'); assert.equal(new OwnDeck(store, {}).design, null);
});
test('every sticker has a name and stays in its box; every kind of letter has one too', () => {
  assert.deepEqual(Object.keys(ART), Object.keys(ART_NAMES)); assert.equal(FONTS.length, FONT_NAMES.length); for (const c of COLORS) assert.match(c, /^#[0-9a-f]{6}$/);
  const did = []; globalThis.Path2D ??= class { constructor(d) { this.d = d; } }; const g = new Proxy({}, { get: (_, k) => (k === 'measureText' ? (t) => ({ width: t.length * 60 }) : (...a) => did.push([k, ...a])), set: () => true });
  paint(g, 280, 1018, { base: '#000000', fade: '', items: [{ k: 'p', src: pic, ar: 1, ...at }, { k: 't', t: 'HI', f: 0, c: '#ffffff', ...at }, { k: 'a', a: 'bolt', c: '#ffffff', ...at }] }); assert.ok(!did.some(([k]) => k === 'drawImage'), 'a photo that has not come is left out'); assert.ok(did.some(([k, t]) => k === 'fillText' && t === 'HI')); assert.equal(did.filter(([k]) => k === 'save').length, did.filter(([k]) => k === 'restore').length);
  paint(g, 280, 1018, { base: '#000000', fade: '', items: [{ k: 'p', src: pic, ar: 1, ...at }] }, new Map([[pic, {}]])); const im = did.find(([k]) => k === 'drawImage'); assert.deepEqual(im.slice(2), [-140, -140, 280, 280]);
});

test('a photo that is not handed over at once is asked for again, with its bytes; what is no picture is said so', async () => {
  const warn = console.warn; console.warn = () => {}; try {
    let tries = 0, read = 0; const file = (bad = false) => Object.assign(new Blob(['x'], { type: 'image/png' }), { arrayBuffer: async () => { read++; if (bad) throw new Error('gone'); return new ArrayBuffer(4); } });
    const img = (ok) => () => { const q = { naturalWidth: 0, naturalHeight: 0 }; Object.defineProperty(q, 'src', { set(v) { assert.match(v, /^blob:/); const n = tries++; queueMicrotask(() => (ok(n) ? (q.naturalWidth = 8, q.naturalHeight = 6, q.onload()) : q.onerror())); } }); return q; };
    const o = { wait: 1, long: 5 }; assert.equal((await pictureOf(file(), { ...o, img: img(() => true) })).naturalWidth, 8); assert.deepEqual([tries, read], [1, 0]);
    tries = 0; assert.ok(await pictureOf(file(), { ...o, img: img((n) => n === 2) })); assert.deepEqual([tries, read], [3, 2]); tries = read = 0; assert.equal(await pictureOf(file(), { ...o, img: img(() => false) }), null); assert.equal(tries, 3);
    tries = read = 0; assert.equal(await pictureOf(file(true), { ...o, img: img(() => false) }), null); assert.deepEqual([tries, read], [1, 2]); assert.equal(await pictureOf(file(), { ...o, img: () => ({}) }), null, 'one that never comes');
  } finally { console.warn = warn; }
});
