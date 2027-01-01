// The line a viaduct takes (deckline.js): long gentle curves over uneven ground, level with what it meets.
import test from 'node:test';
import assert from 'node:assert/strict';
import { easeDeck, easeNet, SAG, CREST, CUT } from '../src/deckline.js';
import { buildBridges, CLEAR, DECK_T, GRADE, ABUT } from '../src/bridges.js';

const near = (a, b, e, m = '') => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} vs ${b}`);
const S = Array.from({ length: 101 }, (_, i) => i * 4), R = { sag: 1500, crest: 300 };
const bend = (h, i) => (h[i - 1] - 2 * h[i] + h[i + 1]) / 16;

test('a wave under it is bridged: no dip sharper than its radius, no top sharper than the other, nothing below what was asked for', () => {
  const h = S.map((s) => 8 + 2 * Math.cos((s / 120) * 2 * Math.PI)), e = easeDeck(S, h, R);
  for (let i = 1; i < S.length - 1; i++) { assert.ok(bend(e, i) <= 1 / R.sag + 1e-9, `a dip at ${S[i]}: ${1 / bend(e, i)} m`); assert.ok(bend(e, i) >= -1 / 180 - 1e-3, `a top at ${S[i]}: ${1 / bend(e, i)} m`); assert.ok(e[i] >= h[i] - CUT - 1e-9); }
  assert.equal(e[0], h[0]); assert.equal(e[100], h[100]);
  const mid = S.map((s, i) => (s >= 120 && s <= 360 ? e[i] : null)).filter((v) => v !== null); assert.ok(Math.max(...mid) - Math.min(...mid) < 1.3, `${Math.max(...mid) - Math.min(...mid)} m up and down instead of 4`);
});

test('a dip is worked out to the centimeter, and what is gentle already is left alone', () => {
  // two tops 200 m apart with a deep hole between: the line between them hangs by a parabola of the radius
  const h = S.map((s) => (s <= 100 || s >= 300 ? 10 : 0)), e = easeDeck(S, h, { sag: 1500, crest: 1e-3, cut: 0 }); near(e[50], 10 - 100 ** 2 / (2 * 1500), 1e-6, 'the middle'); near(e[30], 10 - (100 ** 2 - 80 ** 2) / 3000, 1e-6, 'and on the way');
  const soft = S.map((s) => 10 + (s - 200) ** 2 / (2 * 4000)), round = S.map((s) => 10 - (s - 200) ** 2 / (2 * 900)); easeDeck(S, soft, R).forEach((v, i) => near(v, soft[i], 1e-9, 'soft')); easeDeck(S, round, R).forEach((v, i) => near(v, round[i], 1e-9, 'round'));
  const up = S.map((s) => 4 + 0.05 * s); easeDeck(S, up, R).forEach((v, i) => near(v, up[i], 1e-9, 'a plain slope'));
  assert.deepEqual(easeDeck([0, 3], [1, 2], R), [1, 2]);
});

const way = (id, line, top, hw, a, b, more = {}) => { const s = []; let len = 0; line.forEach((p, i) => { if (i) len += Math.hypot(p.x - line[i - 1].x, p.z - line[i - 1].z); s.push(len); }); const w = { id, line, top, hw, a, b, s, len, kind: 'road', ...more }; a.ways.push(w); b.ways.push(w); return w; };
const node = () => ({ ways: [] }), row = (x0, x1, z = () => 0) => { const n = Math.round(Math.abs(x1 - x0) / 4); return Array.from({ length: n + 1 }, (_, i) => { const x = x0 + ((x1 - x0) * i) / n; return { x, z: z(x) }; }); };

test('a bridge the map drew in pieces is one line through all of them, whichever way each was drawn', () => {
  const A = node(), B = node(), C = node(), f = (x) => 8 + 2 * Math.cos((x / 120) * 2 * Math.PI), l1 = row(0, 200), l2 = row(400, 200), net = [way(1, l1, l1.map((p) => f(p.x)), 7, A, B), way(2, l2, l2.map((p) => f(p.x)), 7, C, B)];
  easeNet(net); const whole = easeDeck(S, S.map(f), { sag: SAG.road, crest: CREST.road }), all = [...net[0].top, ...net[1].top.slice().reverse().slice(1)]; all.forEach((v, i) => near(v, whole[i], 1e-9, `at ${S[i]}`));
});

test('a ramp leaves the highway level with it, and keeps that for as long as they are side by side', () => {
  const A = node(), B = node(), C = node(), D = node(), f = (x) => 8 + 2 * Math.cos((x / 120) * 2 * Math.PI), l1 = row(0, 200), l2 = row(200, 400), l3 = row(200, 400, (x) => ((x - 200) / 200) ** 2 * 60);
  const net = [way(3, l3, l3.map((p) => f(p.x)), 3.8, B, D), way(1, l1, l1.map((p) => f(p.x)), 7, A, B), way(2, l2, l2.map((p) => f(p.x)), 7, B, C)]; easeNet(net);
  const main = (x) => { const w = net[2], i = (x - 200) / 4; return w.top[i]; }; let n = 0;
  net[0].line.forEach((p, i) => { if (p.z < 10.8) { n++; near(net[0].top[i], main(p.x), 0.05, `beside it at ${p.x}`); } }); assert.ok(n > 15, `${n}`); assert.equal(net[0].top[0], net[1].top[net[1].top.length - 1]);
  for (let i = 1; i < net[0].top.length; i++) assert.ok(Math.abs(net[0].top[i] - net[0].top[i - 1]) < 4 * 0.13, `no step at ${i}`);
});

test('stairs start where the deck is', () => {
  const A = node(), B = node(), C = node(), l = row(0, 200), st = [{ x: 200, z: 0 }, { x: 212, z: 0 }], net = [way(1, l, l.map((p) => 6 + Math.sin(p.x / 15)), 1.6, A, B, { kind: 'foot' }), way(2, st, [99, 0], 1.6, B, C, { kind: 'foot', stairs: true })]; easeNet(net); assert.equal(net[1].top[0], net[0].top[net[0].top.length - 1]); assert.equal(net[1].top[1], 0);
});

// a highway along a river bank, as I-25 by Denver's park
const local = (el) => el.pts, el = (id, tags, pts) => ({ type: 'way', id, tags, pts: pts.map(([x, z]) => ({ x, z })) });
test('over rolling ground: the clearance is kept, and the deck no longer rolls with it', () => {
  const base = (x) => 2 * Math.cos((x / 110) * 2 * Math.PI), street = { pts: [{ x: 0, z: -150 }, { x: 0, z: 150 }], hw: 5 };
  const B = buildBridges({ around: [el(1, { highway: 'motorway', bridge: 'yes', lanes: '4' }, [[-300, 0], [300, 0]])], local, base: (x) => base(x), roads: [street], radius: 250 }), d = B.decks.find((q) => !q.ramp), need = CLEAR(1) + DECK_T.road;
  let worst = 0; for (let s = 60; s < d.len - 60; s += 4) { const a = d.at(s), b = d.at(s - 4).top - 2 * a.top + d.at(s + 4).top; worst = Math.max(worst, b / 16); assert.ok(a.top >= base(a.x) + need - CUT - 0.05, `clear at ${a.x}: ${a.top - base(a.x)}`); } assert.ok(worst < 1 / 1400, `a dip of ${1 / worst} m`);
});
test('from a high bank it runs out level, then over the low ground; no hop over the bank first', () => {
  const base = (x) => (x > 60 ? 9 : 0), B = buildBridges({ around: [el(1, { highway: 'primary', bridge: 'yes', layer: '3' }, [[100, 0], [-400, 0]])], local, base: (x) => base(x), roads: [{ pts: [{ x: 0, z: -150 }, { x: 0, z: 150 }], hw: 5 }], radius: 200 }), d = B.decks.find((q) => !q.ramp);
  for (let s = 0; s <= 40; s += 4) near(d.at(s).top, 9, 0.5, `${s} m in`); assert.ok(GRADE * 40 > 3 && ABUT > 3);
  // ... but where a street goes under it up there, it still has to clear that
  const two = buildBridges({ around: [el(1, { highway: 'primary', bridge: 'yes' }, [[200, 0], [-400, 0]])], local, base: (x) => (x > 60 ? 9 : 0), roads: [{ pts: [{ x: 100, z: -150 }, { x: 100, z: 150 }], hw: 5 }], radius: 400 }).decks.find((q) => !q.ramp); assert.ok(two.at(100).top > 9 + CLEAR(1), `over the street up there: ${two.at(100).top}`);
});
