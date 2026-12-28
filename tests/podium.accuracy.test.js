// Towers on their base (src/podium.js): nothing is drawn twice in one place, no tower hangs in the air or loses its height, and real cities
// come out with the towers they have.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PODIUM, drawnIn, liesIn, onPodiums } from '../src/podium.js';
import { makeFrame } from '../src/geo.js';

const box = (x, z, w, d = w) => [{ x: x - w / 2, z: z - d / 2 }, { x: x + w / 2, z: z - d / 2 }, { x: x + w / 2, z: z + d / 2 }, { x: x - w / 2, z: z + d / 2 }];
const area = (p) => Math.abs(p.reduce((a, q, i) => { const b = p[(i + 1) % p.length]; return a + q.x * b.z - b.x * q.z; }, 0)) / 2;
let id = 0; const b = (pts, h, more = {}) => ({ id: ++id, pts, h, kind: 'apartments', ...more });

test('a tower inside a lower house begins on its roof and stands back from its edge', () => {
  const base = b(box(0, 0, 50), 15), tower = b(box(-10, 0, 30, 20), 90), out = onPodiums([tower, base]); assert.deepEqual(out, [tower, base]); assert.equal(tower.h0, 15); assert.equal(tower.on, base); assert.equal(tower.h, 90, 'as high as it was'); assert.equal(base.h0, undefined);
  assert.ok(Math.abs(area(tower.pts) - (30 - 2 * PODIUM.back) * (20 - 2 * PODIUM.back)) < 1e-6); assert.ok(Math.min(...tower.pts.map((p) => p.x)) > -25 + PODIUM.back - 1e-9, 'not in the plane of the wall below');
});
test('on a slope it still begins exactly at the roof of its base', () => {
  const g = (x) => x * 0.1, base = b(box(0, 0, 50), 15), tower = b(box(10, 0, 20), 60); onPodiums([base, tower], g); assert.ok(Math.abs(g(0) + tower.h0 - (g(-25) + 15)) < 1e-9);
});
test('what ends inside a bigger house is left out, and a house that is there twice stands once', () => {
  const big = b(box(0, 0, 50), 15), hut = b(box(5, 5, 8), 4), level = b(box(-5, 5, 8), 16); assert.deepEqual(onPodiums([big, hut, level]), [big]); assert.equal(big.h, 15);
  const low = b(box(0, 0, 20), 9), high = b(box(0.1, 0, 20), 30); assert.deepEqual(onPodiums([low, high]), [high]); assert.equal(high.h0, undefined); const x = b(box(0, 0, 20), 9), y = b(box(0, 0, 20), 9); assert.equal(onPodiums([x, y]).length, 1);
});
test('three steps of a tower stand one on the other; neighbors, yards and parts that begin higher up are left alone', () => {
  const s = [b(box(0, 0, 60), 10), b(box(0, 0, 40), 30), b(box(0, 0, 20), 80)]; onPodiums(s); assert.deepEqual(s.map((q) => q.h0), [undefined, 10, 30]);
  const beside = [b(box(0, 0, 20), 10), b(box(20, 0, 20), 50), b(box(12, 14, 20), 50)], was = JSON.stringify(beside); assert.equal(onPodiums(beside), beside); assert.equal(JSON.stringify(beside), was);
  const U = b([[0, 0], [40, 0], [40, 40], [30, 40], [30, 10], [10, 10], [10, 40], [0, 40]].map(([x, z]) => ({ x, z })), 12), inYard = b(box(20, 25, 16), 40); assert.ok(!liesIn(inYard.pts, U.pts)); onPodiums([U, inYard]); assert.equal(inYard.h0, undefined);
  const up = b(box(0, 0, 10), 40, { h0: 20 }); onPodiums([b(box(0, 0, 30), 12), up]); assert.equal(up.h0, 20);
});
test('an outline that can not be drawn in stays as it was', () => { const thin = box(0, 0, 0.5, 30); assert.equal(drawnIn(thin), thin); const back = drawnIn(box(0, 0, 10).reverse()); assert.ok(area(back) < 100 && area(back) > 80); });

test('Chicago: the towers by the park stand on their bases, and nobody else moved', () => {
  const d = JSON.parse(readFileSync(new URL('../data/places/grant.json', import.meta.url), 'utf8')), F = makeFrame(d.lat, d.lon, 0), L = d.around.filter((e) => e[0] === 'w' && e[2] && e[2].building && e[2].building !== 'no').map((e) => { const pts = []; for (let i = 0; i + 1 < e[3].length; i += 2) pts.push(F.toLocal(e[3][i], e[3][i + 1])); pts.pop(); return { id: e[1], pts, h: +e[2].height || (+e[2]['building:levels'] || 4) * 3.2, kind: 'apartments' }; }).filter((q) => q.pts.length > 2);
  const was = new Map(L.map((q) => [q.id, JSON.stringify(q)])), t0 = performance.now(), out = onPodiums(L), ms = performance.now() - t0, on = out.filter((q) => q.on); assert.ok(on.length >= 5 && on.length <= 9, `${on.length}`); assert.ok(on.some((q) => q.id === 149372396) && on.some((q) => q.id === 151544480)); assert.ok(ms < 100, `${ms} ms`);
  for (const q of out) if (!q.on) assert.equal(JSON.stringify(q), was.get(q.id)); else assert.ok(q.h0 > 5 && q.h0 < q.h - PODIUM.over + 1e-9);
});
