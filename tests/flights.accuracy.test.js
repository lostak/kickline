// The stairs a footbridge ends in where its long slope would run into a house or over a street (src/bridges.js FLIGHT),
// straight on or from a landing to one side, and how their treads are drawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBridges, bridgeDeckGeometry, ABUT, EMB_GRADE, FLIGHT, RISER } from '../src/bridges.js';

const box = (x0, z0, x1, z1) => ({ pts: [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }] });
const inside = (p, b) => p.x > b.pts[0].x && p.x < b.pts[2].x && p.z > b.pts[0].z && p.z < b.pts[2].z;
// a footbridge from x = -60 to 60 over a street through x = 0
const footbridge = (buildings = [], extra = [], tags = { highway: 'footway', bridge: 'yes', layer: '1' }) => buildBridges({
  around: [{ type: 'way', id: 7, tags, pts: [{ x: -60, z: 0 }, { x: 60, z: 0 }] }], local: (el) => el.pts, buildings,
  roads: [{ pts: [{ x: 0, z: -90 }, { x: 0, z: 90 }], hw: 4.5, tags: { highway: 'tertiary' } }, ...extra],
});
const east = (B) => B.decks.filter((d) => d.ramp && d.line[0].x > 0);

test('with room to spare the slope stays long and gentle', () => {
  for (const r of footbridge().decks.filter((d) => d.ramp)) { assert.ok(!r.steps); assert.ok(Math.abs(r.len - ABUT / EMB_GRADE) < 0.5); }
});

test('a house in the way of the slope: stairs straight on, clear of it', () => {
  const house = box(72, -8, 90, 8), B = footbridge([house]), [r, more] = east(B);
  assert.ok(!more && r.steps); assert.ok(Math.abs(r.len - ABUT / FLIGHT) < 0.05, `${r.len}`);
  assert.ok(r.line.every((p) => !inside(p, house))); assert.ok(Math.abs(r.top[0] - ABUT) < 1e-6 && Math.abs(r.top[r.top.length - 1]) < 1e-6, 'from the deck down to the ground');
  assert.ok(!B.decks.find((d) => d.ramp && d.line[0].x < 0).steps, 'the other end has room');
});

test('a street in the way counts like a house', () => {
  const [r] = east(footbridge([], [{ pts: [{ x: 85, z: -90 }, { x: 85, z: 90 }], hw: 4, tags: { highway: 'residential' } }]));
  assert.ok(r.steps && r.line.every((p) => p.x < 81));
});

test('a house close by: a landing, and stairs to the side that is free', () => {
  for (const sd of [1, -1]) {
    const houses = [box(65, -8, 80, 8), sd > 0 ? box(58, -14, 66, -2) : box(58, 2, 66, 14)], B = footbridge(houses), [landing, r] = east(B);
    assert.ok(landing.landing && r.steps); assert.equal(landing.top[0], landing.top[1], 'the landing is level');
    const a = r.line[0], b = r.line[r.line.length - 1];
    assert.ok(Math.abs(a.x - b.x) < 1e-6 && Math.sign(b.z - a.z) === sd, 'at a right angle, to the free side');
    assert.ok(Math.abs(Math.abs(a.z) - landing.hw) < 1e-6, 'from the edge of the landing'); assert.ok(Math.abs(a.x - landing.line[0].x - landing.hw) < 1e-6 && Math.abs(landing.len - 2 * r.hw) < 1e-6, 'as wide as it is');
    for (const o of [-r.hw, r.hw]) for (const p of r.line) assert.ok(!houses.some((h) => inside({ x: p.x + o, z: p.z }, h)));
    // the wall of the landing is left out where the stairs leave, and closed at its end
    const g = bridgeDeckGeometry(landing, () => 0), P = g.shell.pos, up = []; for (let i = 0; i < P.length; i += 3) if (P[i + 1] > ABUT + 0.5) up.push([P[i], P[i + 2]]);
    const z = up.filter(([x]) => x < landing.line[1].x - 0.5).map((p) => p[1] * sd); assert.ok(z.length && z.every((v) => v < 0), 'open to the stairs'); assert.ok(up.some(([x]) => Math.abs(x - landing.line[1].x) < 1e-6));
  }
});

test('nowhere to go: it stays the slope it was; a street\'s or railway\'s bridge never gets stairs', () => {
  const shut = [box(61, -30, 80, 30)]; assert.ok(east(footbridge(shut)).every((r) => !r.steps && !r.landing));
  for (const tags of [{ highway: 'tertiary', bridge: 'yes', layer: '1' }, { railway: 'rail', bridge: 'yes', layer: '1' }]) assert.ok(footbridge([box(72, -8, 90, 8)], [], tags).decks.every((d) => !d.steps && !d.landing));
});

test('treads: level, a hand apart, and never more than half a riser from the slope you ride', () => {
  const [r] = east(footbridge([box(72, -8, 90, 8)])), T = bridgeDeckGeometry(r, () => 0).top.pos, levels = new Set(); let area = 0;
  for (let i = 0; i < T.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = T.slice(i, i + 9); if (Math.abs(ay - by) > 1e-9 || Math.abs(ay - cy) > 1e-9) continue;
    levels.add(+ay.toFixed(4)); area += Math.abs((bx - ax) * (cz - az) - (bz - az) * (cx - ax)) / 2; assert.ok((bz - az) * (cx - ax) - (bx - ax) * (cz - az) > 0, 'faces up');
    for (const [x, y] of [[ax, ay], [bx, by], [cx, cy]]) assert.ok(Math.abs(y - (ABUT - (x - r.line[0].x) * FLIGHT)) <= RISER * 0.6 + 1e-6);
  }
  const s = [...levels].sort((a, b) => a - b); assert.ok(Math.abs(s.length - ABUT / RISER) < 2, `${s.length} steps`);
  for (let i = 1; i < s.length; i++) assert.ok(s[i] - s[i - 1] > 0.12 && s[i] - s[i - 1] < 0.2, `${s[i] - s[i - 1]}`);
  assert.ok(Math.abs(area - r.len * 2 * (r.hw - 0.35)) < 0.1, 'and no gap between them');
});
