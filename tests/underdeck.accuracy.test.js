// The ground under bridges (src/underdeck.js): bare there, and only there
import test from 'node:test'; import assert from 'node:assert/strict';
import { underDecks, underColor, UNDER } from '../src/underdeck.js';
const deck = (line, hw, under) => ({ line: line.map(([x, z]) => ({ x, z })), hw, under }), area = (T) => T.reduce((m, [a, b, c]) => m + Math.abs((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)) / 2, 0), D = deck([[-40, 0], [0, 0], [40, 0]], 6, [6, 7, 6]);

test('all of what the deck hides and a little beside it, each piece once, its top up', () => {
  const T = underDecks([D]); assert.ok(Math.abs(area(T) - 80 * 2 * (6 + UNDER.past)) < 1, `${area(T)} m²`); for (const t of T) { const [a, b, c] = t; assert.ok((b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z) > 0, 'seen from above'); for (const p of t) assert.ok(Math.abs(p.z) <= 6 + UNDER.past + 1e-6 && Math.abs(p.x) <= 40 + 1e-6); }
});
test('not where the deck lies on its bank, not under a narrow footbridge, not far out', () => {
  const T = underDecks([deck([[-40, 0], [-20, 0], [0, 0], [40, 0]], 6, [0.2, 0.5, 5, 6])]); assert.ok(T.length); assert.ok(T.flat().every((p) => p.x >= -20 - 1e-6), 'the solid end left as it is'); assert.equal(underDecks([deck([[-40, 0], [40, 0]], 1.2, [6, 6])]).length, 0); assert.equal(underDecks([]).length, 0); assert.equal(underDecks(undefined).length, 0);
  assert.ok(underDecks([D], undefined, 20).every(([a, b, c]) => Math.hypot((a.x + b.x + c.x) / 3, (a.z + b.z + c.z) / 3) <= 20));
});
test('the floor of a park and the river stay clear, and the edge is a line', () => {
  const out = (x, z) => x > 3 && x < 21 && z > -4 && z < 30, T = underDecks([D], out); let over = 0; for (const t of T) { const x = (t[0].x + t[1].x + t[2].x) / 3, z = (t[0].z + t[1].z + t[2].z) / 3; assert.ok(!out(x, z)); for (const p of t) over = Math.max(over, Math.min(p.x - 3, 21 - p.x, p.z + 4)); } assert.ok(over < 0.01, `${over} m over the edge`);
  const want = 80 * 13.6 - 18 * 10.8; assert.ok(Math.abs(area(T) - want) < 2, `${area(T)} of ${want}`);
});
test('whoever answers with null or 0 for no is understood too', () => { const o = (x) => (x > 3 && x < 21 ? 1 : null); assert.deepEqual(underDecks([D], o), underDecks([D], (x) => x > 3 && x < 21)); });
test('dust and earth, never white and never black', () => { const L = []; for (let i = 0; i < 400; i++) L.push(underColor(i * 1.37 - 200, i * 0.73)[0]); assert.ok(Math.min(...L) >= UNDER.color[0] - 1e-9 && Math.max(...L) <= UNDER.dust[0] + 1e-9); assert.ok(Math.max(...L) - Math.min(...L) > 0.03, 'not all the same'); });
