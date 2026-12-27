// Custom graphics (graphics.js): the three ready mixes are what they always were, each row does its own thing, and what is stored is always made whole.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BRIGHT, GROUPS, ROWS, TIERS, cleanMix, markOf, mixNow, mixOf, pictureOf, sameWorld, tier, tierOf } from '../src/graphics.js';

const want = {                       // what Low, Medium and High drew before there was a Custom, on a screen of 3 pixels a CSS pixel
  low: { cap: 1, pass: false, shadows: false, soft: false, shadowMap: 1024, reflect: false, glow: false, color: false },
  medium: { cap: 1.5, pass: false, shadows: true, soft: false, shadowMap: 1024, reflect: true, glow: false, color: false },
  high: { cap: 2, pass: true, shadows: true, soft: true, shadowMap: 2048, reflect: true, glow: true, color: true },
};

test('Low, Medium and High are what they were, set as such or as a mix of one\'s own', () => {
  for (const q of TIERS) for (const st of [{ quality: q }, { quality: q, mix: null }, { quality: q, mix: mixOf(q) }]) {
    const P = pictureOf(st, 3); for (const [k, v] of Object.entries(want[q])) assert.equal(P[k], v, `${q} ${k}`);
    assert.equal(P.samples, 4); assert.equal(P.fixed, false); assert.equal(P.beams, true); assert.equal(P.bright, 1);
    for (const r of ROWS) if (r.later) assert.equal(tier(st, r.k), q); assert.equal(markOf(st), q); assert.equal(tierOf(mixNow(st)), q);
  }
  assert.equal(pictureOf({ quality: 'high' }, 1).cap, 1, 'never more than the screen has');
});

test('every row has its own setting, options and words, and the ready mixes use only those', () => {
  assert.equal(new Set(ROWS.map((r) => r.k)).size, ROWS.length); assert.ok(ROWS.length >= 18); assert.equal(GROUPS.length, 3);
  for (const r of ROWS) { assert.ok(r.name && r.hint && r.opts.length >= 2 && r.opts.length <= 4, r.k); for (const q of TIERS) assert.ok(r.opts.some(([v]) => v === mixOf(q)[r.k]), `${r.k} in ${q}`); }
});

test('one row changes its own thing and no other', () => {
  const base = mixOf('medium'), P0 = pictureOf({ quality: 'medium', mix: base }, 3), of = (o) => pictureOf({ quality: 'medium', mix: { ...base, ...o } }, 3), diff = (P) => Object.keys(P0).filter((k) => P[k] !== P0[k]).sort();
  assert.deepEqual(diff(of({ res: '75' })), ['cap', 'fixed']); assert.equal(of({ res: '75' }).cap, 2.25); assert.equal(of({ res: '100' }).cap, 3); assert.equal(pictureOf({ mix: { ...base, res: '100' } }, 4).cap, 3, 'not without end');
  assert.deepEqual(diff(of({ smooth: '2' })), ['samples']); assert.deepEqual(diff(of({ bright: 'dark' })), ['bright']); assert.ok(BRIGHT.dark < 1 && BRIGHT.bright > 1);
  assert.deepEqual(diff(of({ shadows: 'off' })), ['shadows']); assert.deepEqual(diff(of({ shadows: 'full' })), ['shadowMap', 'soft']); assert.deepEqual(diff(of({ reflect: '0' })), ['reflect']);
  assert.deepEqual(diff(of({ glow: '1' })), ['glow', 'pass']); assert.deepEqual(diff(of({ color: '1' })), ['color', 'pass']); assert.deepEqual(diff(of({ beams: '0' })), ['beams']);
  for (const r of ROWS) if (r.later) for (const [v] of r.opts) { const st = { quality: 'medium', mix: { ...base, [r.k]: v } }; assert.deepEqual(diff(pictureOf(st, 3)), []); for (const o of ROWS) if (o.later) assert.equal(tier(st, o.k), o.k === r.k ? v : 'medium'); }
});

test('what waits for the next place is known: the picture and light at once, the world later', () => {
  const m = mixOf('high'); for (const r of ROWS) { const other = r.opts.find(([v]) => v !== m[r.k])[0]; assert.equal(sameWorld(m, { ...m, [r.k]: other }), !r.later, r.k); } assert.ok(sameWorld(m, { ...m, base: 'low' }));
});

test('a stored mix is made whole: unknown rows and values go back to the mix it began as', () => {
  assert.deepEqual(cleanMix(null, 'low'), mixOf('low')); assert.deepEqual(cleanMix('x'), mixOf('medium')); assert.deepEqual(cleanMix({ base: 'nope' }, 'high'), mixOf('high'));
  const m = cleanMix({ base: 'high', trees: 'low', shadows: 'soft', glow: 1, houses: 'ultra', junk: 3 }, 'low'); assert.equal(m.base, 'high'); assert.equal(m.trees, 'low'); assert.equal(m.shadows, 'soft'); assert.equal(m.glow, '1'); assert.equal(m.houses, 'high'); assert.ok(!('junk' in m));
  assert.deepEqual(cleanMix(JSON.parse(JSON.stringify(m))), m); assert.equal(tierOf(m), null); assert.notEqual(markOf({ mix: m }), markOf({ mix: { ...m, trees: 'medium' } }));
});

test('nothing in the game goes by the ready mix behind your back', () => {
  // render.js draws, main.js fills the place: both ask graphics.js for the row, never the quality itself
  const R = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8').split('\n').filter((l) => /(settings|st)\.quality/.test(l)); assert.equal(R.length, 1, R.join('\n')); assert.match(R[0], /canvasAA/);
  const M = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8').split('\n').filter((l) => /settings\.quality/.test(l) && !/stepDown|crash|urlQuality|highV|mix/.test(l)); assert.deepEqual(M, []);
  for (const r of ROWS) if (r.later) assert.ok(new RegExp(`tier\\((?:[A-Za-z.]+), '${r.k}'\\)`).test(readFileSync(new URL('../src/render.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/main.js', import.meta.url), 'utf8')), `${r.k} is used`);
});
