// The greens of a made town (src/towngreens.js): each has one big thing in a corner of its own, and nothing stands on a path, a street, in a ditch,
// in a house, or in anything else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNew, townPlan } from '../src/newtown.js';
import { bigThing, onIt } from '../src/towngreens.js';
import { KIT } from '../src/dressing.js';

const TOWNS = [22, 24, 30], made = TOWNS.map((n) => { const L = buildNew(n)({}); return { n, L, plan: townPlan(n), out: L.dressing.filter((q) => q.back) }; });
const box = (q, m = 0) => { const K = KIT[q.t], w = q.w || K.w, d = q.d || K.d, [a, b] = Math.round(q.yaw / (Math.PI / 2)) % 2 ? [d, w] : [w, d]; return [q.x - a / 2 - m, q.x + a / 2 + m, q.z - b / 2 - m, q.z + b / 2 + m]; };
const hit = (a, b) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2], corners = (a) => [[a[0], a[2]], [a[1], a[2]], [a[0], a[3]], [a[1], a[3]]];
const toLine = (x, z, pts) => Math.min(...pts.slice(1).map((b, i) => { const a = pts[i], ex = b.x - a.x, ez = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez))); return Math.hypot(x - a.x - ex * t, z - a.z - ez * t); }));

test('greens get a playground, a court and garden beds in turn, each with all that belongs to it', () => {
  assert.deepEqual([0, 1, 2, 3].map((k) => bigThing({ x: 0, z: 0 }, k).what), ['play', 'hoop', 'grow', 'play']);
  for (const { n, plan, out } of made) {
    const greens = plan.squares.filter((q) => q.kind === 'green'), count = (t) => out.filter((q) => q.t === t).length; assert.ok(greens.length >= 5, `town ${n}`);
    const there = greens.filter((g) => out.some((q) => ['chips', 'court', 'shed'].includes(q.t) && onIt(g.big, q.x, q.z))); assert.ok(there.length >= greens.length - 1, `town ${n}: ${there.length} of ${greens.length} greens have their big thing`);
    assert.equal(count('chips'), count('swings')); assert.equal(count('chips'), count('slide')); assert.equal(count('court'), count('hoop')); assert.ok(count('grow') >= 4 && count('picnic') >= 5 && count('bench') >= 5);
    for (const c of out.filter((q) => q.t === 'court')) { const h = out.find((q) => q.t === 'hoop' && q.back === c.back && onIt({ ...c, turn: 0 }, q.x, q.z)); assert.ok(h, 'the hoop stands on its court'); }
  }
});

test('nothing on a path, a street, in a ditch or in a house', () => {
  for (const { n, plan, out } of made) for (const q of out) {
    const flat = KIT[q.t].flat, b = box(q);
    for (const [x, z] of [...corners(b), [q.x, q.z]]) {
      for (const p of plan.paths) assert.ok(toLine(x, z, p.pts) > p.hw, `town ${n}: ${q.t} on a path at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      assert.ok(plan.toRoad(x, z) > 2, `town ${n}: ${q.t} in the street`); assert.ok(plan.toDitch(x, z) > 2, `town ${n}: ${q.t} in the ditch`);
    }
    for (const h of plan.buildings) { const X = h.pts.map((p) => p.x), Z = h.pts.map((p) => p.z); assert.ok(!hit(b, [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)]), `town ${n}: ${q.t} in a house${flat ? '' : '!'}`); }
  }
});

test('things and trees keep out of each other', () => {
  for (const { n, L, out } of made) {
    const solid = out.filter((q) => !KIT[q.t].flat); solid.forEach((a, i) => { for (const b of solid.slice(i + 1)) assert.ok(!hit(box(a), box(b)), `town ${n}: ${a.t} in ${b.t}`); });
    for (const q of out) for (const t of L.trees) { const b = box(q, 0.3); assert.ok(!(t.x > b[0] && t.x < b[1] && t.z > b[2] && t.z < b[3]), `town ${n}: a tree in a ${q.t}`); }
    // what stands there already: fences of the yards next door, benches, bins
    for (const q of out) for (const o of L.dressing) if (!o.back && !KIT[o.t].flat && Math.hypot(o.x - q.x, o.z - q.z) < 8) assert.ok(!hit(box(q), [o.x - 0.2, o.x + 0.2, o.z - 0.2, o.z + 0.2]), `town ${n}: ${q.t} on a ${o.t}`);
  }
});

test('you bump into them: a picnic table is solid, a court is ground', () => {
  const { L, out } = made[1], top = (q) => L.world.height(q.x, q.z); assert.ok(Math.abs(top(out.find((q) => q.t === 'picnic')) - 0.74) < 0.02); assert.ok(top(out.find((q) => q.t === 'court')) < 0.05);
});

test('the same town has the same things for everyone', () => { const again = buildNew(24)({}).dressing.filter((q) => q.back); assert.deepEqual(again.map((q) => [q.t, q.x, q.z]), made[1].out.map((q) => [q.t, q.x, q.z])); });
