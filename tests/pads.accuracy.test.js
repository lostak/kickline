// The stick and the buttons where you put them (pads.js): never cut off, never on top of each other, whatever was kept
// and whatever phone it is opened on; the ones you left alone stay exactly where they were.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PIECES, PADS, PAD, PLAIN, cleanPads, isPlain, mostSize, settle, placeAll, areaOf, under } from '../src/pads.js';
import { rng } from '../src/daily.js';

// as the page lays them out (index.html): the stick at one corner, three rows of buttons at the other
function base(v, u = 1, side = 0) {
  const S = 128 * u, B = 56 * u, g = 8, x1 = v.w - v.r - 14 - side, y1 = v.h - v.b - 26, x = (i) => x1 - 3 * B - 2 * g + i * (B + g), y = (r) => y1 - 3 * B - 2 * g + r * (B + g), at = (i, r, w = B) => ({ x: x(i), y: y(r), w, h: B });
  return { stick: { x: v.l + 16, y: v.h - v.b - 30 - S, w: S, h: S }, flip: at(0, 0), shove: at(1, 0), special: at(2, 0), grab: at(0, 1), slide: at(1, 1), walk: at(2, 1), ollie: at(0, 2, 3 * B + 2 * g) };
}
const PHONES = [{ w: 412, h: 915, t: 48, b: 24, l: 0, r: 0 }, { w: 360, h: 640, t: 24, b: 0, l: 0, r: 0 }, { w: 915, h: 412, t: 0, b: 21, l: 48, r: 0 }, { w: 667, h: 375, t: 0, b: 0, l: 0, r: 0 }];
const over = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.5 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.5;

test('nobody moved anything: everything is exactly where it was', () => {
  for (const v of PHONES) assert.deepEqual(placeAll(base(v), {}, areaOf(v)), Object.fromEntries(PIECES.map((k) => [k, [0, 0]])));
  assert.ok(isPlain(cleanPads(null)) && isPlain(cleanPads(PLAIN)) && !isPlain(cleanPads({ lefty: true })) && !isPlain(cleanPads({ up: { flip: [4, 0] } })));
});

test('wherever they are dragged, on any phone: all of each on the screen, none on another, clear of the tools', () => {
  const r = rng(7); let went = 0;
  for (let n = 0; n < 1500; n++) {
    const v = PHONES[n % PHONES.length], side = v.w > v.h ? 62 : 0, tools = v.w > v.h ? [{ x: v.w - v.r - 60, y: 90, w: 54, h: v.h - 100 }] : [{ x: v.w - 60, y: v.h * 0.3, w: 54, h: 200 }], B = base(v, mostSize(v.w - v.l - v.r, 312, side + 46) < 1.1 ? 1 : 1.1, side), moved = {};
    for (const k of PIECES) if (r() < 0.4) moved[k] = [(r() - 0.5) * v.w * 1.6, (r() - 0.5) * v.h * 1.4]; const out = placeAll(B, moved, areaOf(v), tools), at = PIECES.map((k) => ({ k, ...B[k], x: B[k].x + out[k][0], y: B[k].y + out[k][1] }));
    for (const q of at) { assert.ok(q.x >= v.l && q.y >= v.t && q.x + q.w <= v.w - v.r + 0.01 && q.y + q.h <= v.h - v.b + 0.01, `${n} ${q.k} ${JSON.stringify(q)}`); if (moved[q.k]) { for (const t of tools) assert.ok(!over(q, t), `${n}: ${q.k} on the tools`); went++; } else assert.deepEqual(out[q.k], [0, 0]); }
    for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) assert.ok(!over(at[i], at[j]), `${n}: ${at[i].k} on ${at[j].k}`);
  }
  assert.ok(went > 3000);
});

test('a place that is free is taken as it is, and one that is not goes no further than it must', () => {
  const area = { x: 0, y: 0, w: 400, h: 400 }, box = { x: 100, y: 100, w: 100, h: 100 }; assert.deepEqual(settle({ x: 250, y: 30, w: 50, h: 50 }, area, [box]), { x: 250, y: 30, w: 50, h: 50 });
  const q = settle({ x: 110, y: 180, w: 50, h: 50 }, area, [box]); assert.ok(Math.abs(q.x - 110) < 0.1 && Math.abs(q.y - (200 + PAD.gap)) < 0.1, JSON.stringify(q)); assert.equal(settle({ x: 0, y: 0, w: 50, h: 50 }, { x: 0, y: 0, w: 60, h: 60 }, [{ x: 0, y: 0, w: 60, h: 60 }]), null);
  // checked against looking everywhere
  const r = rng(3); for (let n = 0; n < 60; n++) { const S = Array.from({ length: 4 }, () => ({ x: r() * 300, y: r() * 300, w: 60, h: 60 })), w = { x: r() * 340, y: r() * 340, w: 50, h: 50 }, got = settle(w, area, S); let best = Infinity; for (let x = 0; x <= 350; x += 2) for (let y = 0; y <= 350; y += 2) if (!S.some((s) => x < s.x + 66 && x + 56 > s.x && y < s.y + 66 && y + 56 > s.y)) best = Math.min(best, Math.hypot(x - w.x, y - w.y)); assert.ok(Math.hypot(got.x - w.x, got.y - w.y) <= best + 0.1, `${n}`); }
});

test('kept from one visit to the next, and rubbish does no harm', () => {
  const p = { size: 1.2, see: 0.6, lefty: true, float: true, up: { flip: [-20, 31] }, side: { stick: [5, -9] } }; assert.deepEqual(cleanPads(JSON.parse(JSON.stringify(p))), p);
  assert.deepEqual(cleanPads({ size: 'x', see: 9, lefty: 1, up: { flip: [NaN, 2], nose: [1, 2], ollie: [1e9, 0], grab: 'a' }, side: 4 }), { size: 1, see: 1, lefty: false, float: false, up: { ollie: [2000, 0] }, side: {} });
});

test('no bigger than there is room for', () => {
  assert.equal(mostSize(412, 312, 40), 1.19); assert.ok(mostSize(360, 312, 40) >= 1); assert.equal(mostSize(915, 312, 100), PAD.most);
  for (const v of PHONES.filter((q) => q.h > q.w)) { const u = mostSize(v.w, 296, 62), B = base(v, u); assert.ok(!PADS.some((k) => over(B.stick, B[k])), `${v.w}: ${u}`); }
});

test('a stick that comes to the thumb is under it, and whole at the edge', () => {
  const v = PHONES[0]; assert.deepEqual(under(150, 700, 128, v), [150, 700]); const [x, y] = under(3, 912, 128, v); assert.ok(x - 64 >= 0 && y + 64 <= v.h - v.b);
});
