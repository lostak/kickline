// The lines and sidewalks on a road bridge (deckpaint.js): the right ones for the street, lying on the deck, facing up, and
// none across another bridge that runs into it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildBridges, bridgeDeckGeometry, PARA_W } from '../src/bridges.js';
import { deckGlow, deckLamps, deckLayout, deckPaint, DECK_LAMP, GLOW, PAINT } from '../src/deckpaint.js';
import { ARM, pool, REACH } from '../src/nightlight.js';
import { roadHalfWidth } from '../src/streets.js';

const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} vs ${b}`);
const way = (id, tags, pts) => ({ type: 'way', id, tags: { bridge: 'yes', layer: '1', ...tags }, pts }), local = (el) => el.pts.map(([x, z]) => ({ x, z }));
const bridges = (around, roads = [{ pts: [{ x: 0, z: -150 }, { x: 0, z: 150 }], hw: 4 }]) => buildBridges({ around, local, base: () => 0, roads, radius: 300 }).decks;
const tris = (list) => { const o = []; for (let i = 0; i < list.length; i += 9) o.push([0, 3, 6].map((k) => list.slice(i + k, i + k + 3))); return o; };
const up = ([a, b, c]) => (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), area = (t) => Math.abs(up(t)) / 2;

test('a highway: edge lines all the way, the left one yellow in America, and a dash in three lengths between lanes', () => {
  const t = { highway: 'motorway', lanes: '3', oneway: 'yes' }, hw = 7.5, na = deckLayout(t, hw, true), eu = deckLayout(t, hw);
  assert.deepEqual(na.lines.map((l) => [l.color, !!l.dash]), [['yellow', false], ['white', false], ['white', true], ['white', true]]); assert.ok(eu.lines.every((l) => l.color === 'white'));
  const e = hw - PARA_W - PAINT.in; near(na.lines[0].off, -e, 1e-9, 'left'); near(na.lines[1].off, e, 1e-9, 'right'); near(na.lines[2].off, -e / 3, 1e-9, 'first lane line'); near(na.lines[3].off, e / 3, 1e-9, 'second');
  assert.deepEqual(na.walks, [], 'nobody walks there'); near(deckLayout(t, hw, true, true).lines[0].off, e, 1e-9, 'the other way round');
});

test('a street: its middle and lane lines at its own width, and a sidewalk each side', () => {
  const t = { highway: 'primary', lanes: '4' }, car = roadHalfWidth(t), hw = car + 1.76, L = deckLayout(t, hw, true);
  assert.deepEqual(L.lines.filter((l) => l.color === 'yellow').map((l) => l.off), [-0.18, 0.18]); assert.deepEqual(L.lines.filter((l) => l.dash).map((l) => l.off), [-car / 2, car / 2]);
  assert.deepEqual(L.walks, [[-(hw - PARA_W), -car], [car, hw - PARA_W]]); assert.deepEqual(deckLayout({ ...t, sidewalk: 'no' }, car + 0.6).walks, []);
  assert.deepEqual(deckLayout({ highway: 'residential' }, 5).lines, [], 'a quiet street has none');
});

test('the paint lies on the deck, facing up, as wide and as long as it should be', () => {
  const D = bridges([way(1, { highway: 'primary', lanes: '2' }, [[-70, 0], [70, 0]])]), P = deckPaint(D, true), deck = D.find((d) => !d.ramp); assert.ok(D.some((d) => d.ramp), 'with approaches');
  const all = [...tris(P.yellow), ...tris(P.white)]; assert.ok(all.length > 40); for (const t of all) assert.ok(up(t) > 0, 'faces up');
  const len = D.reduce((s, d) => s + d.line.reduce((q, p, i) => (i ? q + Math.hypot(p.x - d.line[i - 1].x, p.z - d.line[i - 1].z) : 0), 0), 0);
  near(tris(P.yellow).reduce((s, t) => s + area(t), 0), 2 * PAINT.w * len, len * 0.01, 'two yellow lines over the bridge and its approaches');
  for (const t of all) for (const [x, y, z] of t) { const d = D.find((q) => { const a = q.line[0].x, b = q.line[q.line.length - 1].x; return x >= Math.min(a, b) - 1e-6 && x <= Math.max(a, b) + 1e-6; }); let h = null; for (let i = 1; i < d.line.length; i++) { const a = d.line[i - 1].x, b = d.line[i].x, k = (x - a) / (b - a); if (k >= -1e-6 && k <= 1 + 1e-6) h = d.top[i - 1] + (d.top[i] - d.top[i - 1]) * k; } near(y - h, PAINT.up, 1e-4, 'over the deck'); assert.ok(Math.abs(z) < deck.hw - PARA_W + 1e-6); }
});

test('the deck is laid once: roadway and sidewalks side by side, nothing missing and nothing twice', () => {
  const D = bridges([way(1, { highway: 'primary', lanes: '2' }, [[-70, 0], [70, 0]])]), P = deckPaint(D), sum = (l) => tris(l).reduce((s, t) => s + area(t), 0);
  for (const d of D) {
    const a = bridgeDeckGeometry(d, () => 0), b = bridgeDeckGeometry(d, () => 0, false, P.walk.get(d)); assert.ok(b.paved.pos.length, 'a sidewalk'); near(sum(a.top.pos), sum(b.top.pos) + sum(b.paved.pos), 1e-3, 'the same deck');
    assert.equal(b.paved.pos.length / 3, b.paved.uv.length / 2); for (const t of [...tris(b.top.pos), ...tris(b.paved.pos)]) assert.ok(up(t) > 0); const car = P.walk.get(d).car; for (let i = 0; i < b.paved.uv.length; i += 2) assert.ok(Math.abs(b.paved.uv[i]) >= car - 1e-6);
  }
});

test('where a ramp runs into a highway neither paints across the other', () => {
  const t = { highway: 'motorway', lanes: '2', oneway: 'yes' }, main = [way(1, t, [[-90, 0], [30, 0]]), way(3, t, [[30, 0], [90, 0]])], ramp = way(2, { highway: 'motorway_link', lanes: '1', oneway: 'yes' }, [[-90, 30], [0, 4], [30, 0]]), edge = (l) => tris(l).filter((q) => q.every(([, , z]) => z > 2));
  const alone = deckPaint(bridges(main)), both = deckPaint(bridges([...main, ramp])); const at = (P, x0, x1) => edge(P.white).filter((q) => q.every(([x]) => x > x0 && x < x1)).length;
  assert.ok(at(alone, -20, 20) > 0, 'an edge line there by itself'); assert.ok(at(both, 4, 20) < at(alone, 4, 20), 'open where the ramp comes in'); assert.ok(at(both, 50, 85) >= at(alone, 50, 85), 'and there again after it');
});

test('lamps stand on the parapets, in turn on either side, their arms over the road; none on an unlit bridge', () => {
  const D = (t) => bridges([way(1, { highway: 'primary', lanes: '2', ...t }, [[-70, 0], [70, 0]])]), d = D().find((q) => !q.ramp), L = deckLamps(D()); assert.equal(L.length, 8, `${L.length} on 140 m`);
  for (const l of L) { near(Math.abs(l.z), d.hw - PARA_W / 2, 1e-6, 'on the parapet'); near(l.y, d.at(Math.abs(l.x - d.line[0].x)).top, 0.05, 'at the deck'); assert.ok(l.az * l.z < 0 && Math.abs(l.ax) < 1e-6, 'looking in'); }
  const by = [...L].sort((a, b) => a.x - b.x); for (let i = 1; i < by.length; i++) { near(by[i].x - by[i - 1].x, DECK_LAMP.street, 1e-6, 'evenly'); assert.ok(by[i].z * by[i - 1].z < 0, 'the other side'); }
  assert.equal(deckLamps(D({ lit: 'no' })).length, 0); const fast = deckLamps(D({ highway: 'motorway', oneway: 'yes' })); assert.ok(fast.length >= 2 && fast.length <= 3 && fast.every((l) => l.h === DECK_LAMP.mast && l.z * fast[0].z > 0), 'a highway: masts on one side');
});

test('their light: as much as such a lamp throws on a street, on the deck and its walls and nowhere else', () => {
  const D = bridges([way(1, { highway: 'primary', lanes: '2' }, [[-70, 0], [70, 0]])]), d = D.find((q) => !q.ramp), L = deckLamps(D), G = deckGlow(D, L, pool, { reach: REACH, arm: ARM, wall: 0.98 });
  assert.equal(G.pos.length / 3, G.lum.length); assert.equal(G.lum.length % 3, 0); let most = 0;
  for (let i = 0; i < G.lum.length; i++) {
    const [x, y, z] = G.pos.slice(i * 3, i * 3 + 3), on = Math.abs(x) <= 70 ? d.at(x - d.line[0].x) : null; assert.ok(Math.abs(z) < d.hw - PARA_W, 'inside the walls'); if (on) assert.ok(y - on.top > 0.01 && y - on.top < 1.05, `${y - on.top} over the deck`);
    const e = L.reduce((s, l) => s + pool(Math.hypot(x - l.x - l.ax * ARM, z - l.z - l.az * ARM), l.h), 0); assert.ok(G.lum[i] <= e * GLOW.wall + 1e-9 && G.lum[i] >= e * GLOW.road * 0.99 - 1e-6 || Math.abs(x) > 70, `${G.lum[i]} of ${e}`); most = Math.max(most, G.lum[i]);
  }
  assert.ok(most > 0.2, 'bright by a lamp'); assert.equal(deckGlow(D, [], pool, { reach: REACH, arm: ARM, wall: 0.98 }).pos.length, 0, 'no lamp, no light');
});
