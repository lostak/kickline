// Brackets and dentils under old cornices: evenly spaced on the walls that stand free, under the overhang, on the wall.
import test from 'node:test';
import assert from 'node:assert/strict';
import { wallRing, buildingLook, planWalls, MAT } from '../src/facade.js';
import { newTrim, crownEdge, corniceOf, parapetOf, bracketKind, BRACKET } from '../src/trim.js';

const pts = [{ x: 0, z: 0 }, { x: 18, z: 0 }, { x: 18, z: 12 }, { x: 0, z: 12 }], ring = wallRing(pts);
function built(id, { h = 12, blank = null, street = null, works = null } = {}) {
  const b = { id, h, pts, kind: 'apartments', works }, look = { ...buildingLook(b, 'city'), mat: MAT.brick, pitched: false }, para = parapetOf(b, look), plan = planWalls(b, look, { roof: h, para, blank, street });
  const full = newTrim(), bare = newTrim(); crownEdge(full, plan, look, b, h, para); crownEdge(bare, { ...plan, edges: null }, look, b, h, para);
  return { b, look, para, C: corniceOf(look, b, h, para), P: full.pos.slice(bare.pos.length), n: (full.idx.length - bare.idx.length) / 3, from: bare.pos.length, T: full };
}
const ids = Array.from({ length: 160 }, (_, i) => 1000 + i * 37), of = (k) => ids.filter((id) => bracketKind({ id }) === k);

test('every kind turns up, and some cornices stay plain', () => { for (const k of ['single', 'pair', 'dentil', null]) assert.ok(of(k).length > 12, `${k}: ${of(k).length}`); });

test('they stand on the wall, under the overhang and inside the frieze', () => {
  for (const id of [...of('single').slice(0, 6), ...of('pair').slice(0, 6), ...of('dentil').slice(0, 6)]) {
    const { P, C, n } = built(id); assert.ok(n > 40, `${id}: ${n}`);
    for (let i = 0; i < P.length; i += 3) {
      const [x, y, z] = [P[i], P[i + 1], P[i + 2]], out = Math.max(-x, x - 18, -z, z - 12);
      assert.ok(out >= 0.05 && out < C.o, `${id}: ${out} from the wall, the cornice ${C.o}`); assert.ok(y >= C.y && y <= C.top - 0.34, `${id}: ${y} in ${C.y}..${C.top}`);
    }
  }
});

test('evenly spaced, near the gap they ask for, and none past a corner', () => {
  const id = of('single')[0], { P } = built(id), K = BRACKET.single, mid = [];
  for (let i = 0; i < P.length; i += 36) if (Math.abs(P[i + 2] + 0.1) < 0.2 && P[i] > 0 && P[i] < 18) mid.push((P[i] + P[i + 3]) / 2);
  mid.sort((a, b) => a - b); const gaps = mid.slice(1).map((v, i) => v - mid[i]); assert.ok(mid.length > 10, String(mid.length));
  for (const g of gaps) assert.ok(Math.abs(g - gaps[0]) < 1e-6 && Math.abs(g - K.gap) < 0.15, String(g)); assert.ok(mid[0] > 0.2 && mid.at(-1) < 17.8);
});

test('none against a neighbor, dentils only on a street, none behind scaffolding, and never more than a phone can draw', () => {
  const s = of('single')[1], d = of('dentil')[1], all = built(s).n, side = built(s, { blank: (m) => m.z < 1 }).n; assert.ok(side > 0 && side < all * 0.8, `${side} of ${all}`);
  const one = built(d, { street: (m) => m.z < 1 }).n, four = built(d).n; assert.ok(one > 0 && one < four * 0.4, `${one} of ${four}`);
  for (const id of ids) assert.ok(built(id).n <= 1000, `${id}: ${built(id).n}`);
  assert.equal(corniceOf({ mat: MAT.brick }, { id: 1, h: 60 }, 60, 1.4), null); assert.equal(corniceOf({ mat: MAT.brick }, { id: 1, h: 12 }, 12, 0), null);
});
