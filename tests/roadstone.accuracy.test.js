// Streets of setts, brick, blocks and concrete (roadstone.js): laid with what the map says, one street running on where two cross, and no hole in the road.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LAID_AS as A, YIELD, STONE, laidAs, painted, yields, cutLine, coversOf, without, roadGLSL } from '../src/roadstone.js';
import { PAVES, paveOf } from '../src/localpave.js';
import { Scene3D } from '../src/render.js';

const road = (tags, hw, pts) => ({ tags, hw, pts: pts.map(([x, z]) => ({ x, z })) });
function build(roads, pave = null, base = () => 0) {
  const L = { kids: [], add(...o) { this.kids.push(...o); } };
  Scene3D.prototype.buildRoads.call({ world: { size: 200, base }, L }, { roads, region: 'world', pave }); return L.kids;
}
// what a street is made of at a point, seen from above: the topmost triangle's kind (null: a hole)
function topAt(mesh, x, z) {
  const p = mesh.geometry.attributes.position, g = mesh.geometry.attributes.gutter, idx = mesh.geometry.index.array; let best = -1, kind = null;
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]], ax = p.getX(a), az = p.getZ(a), bx = p.getX(b), bz = p.getZ(b), cx = p.getX(c), cz = p.getZ(c), D = (bx - ax) * (cz - az) - (cx - ax) * (bz - az); if (Math.abs(D) < 1e-9) continue;
    const u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / D, v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / D; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
    const y = p.getY(a) + u * (p.getY(b) - p.getY(a)) + v * (p.getY(c) - p.getY(a)); if (y > best) { best = y; kind = Math.floor(g.getX(a) * 0.01 + 0.0005); }
  }
  return kind;
}

test('what the map calls a surface is what the street is laid with; Holland paves with brick', () => {
  for (const [s, k] of [['asphalt', 0], [undefined, 0], ['paved', 0], ['unpaved', 0], ['gravel', 0], ['concrete', 1], ['concrete:plates', 1], ['concrete:lanes', 1], ['sett', 2], ['cobblestone', 2], ['cobblestone:flattened', 2], ['unhewn_cobblestone', 2], ['bricks', 3], ['brick', 3], ['paving_stones', 4], ['paving_stones:30', 4]]) assert.equal(laidAs({ surface: s }), k, s);
  assert.equal(laidAs({ surface: 'paving_stones' }, paveOf(51.92, 4.47)), A.bricks, 'Rotterdam'); assert.equal(laidAs({ surface: 'paving_stones' }, paveOf(41.38, 2.17)), A.blocks, 'Barcelona'); assert.equal(laidAs({ surface: 'sett' }, 'tegels'), A.setts); assert.equal(laidAs(null), 0);
  assert.deepEqual(Object.values(A).map(painted), [true, true, false, false, false]);
});

test('a side street of brick ends at the edge of the asphalt it meets, and there is road everywhere', () => {
  const main = road({ highway: 'secondary', surface: 'asphalt' }, 5, [[-60, 0], [0, 0], [60, 0]]), side = road({ highway: 'residential', surface: 'paving_stones' }, 3, [[0, 0], [0, 40]]);
  for (const roads of [[main, side], [side, main]]) {
    const kinds = roads.map((r) => laidAs(r.tags, 'tegels')), y = yields(roads, kinds), k = roads.indexOf(side); assert.equal(y[1 - k], null); assert.equal(y[k].length, 1);
    assert.ok(y[k][0][0] === 0 && Math.abs(y[k][0][1] - (5 - YIELD.seam)) <= YIELD.step, `cut to ${y[k][0]}`);
    const m = build(roads, 'tegels')[0]; for (let z = -4.8; z < 39; z += 0.83) for (const x of [-2.9, -1.3, 0.1, 2.2, 2.9]) assert.equal(topAt(m, x, z), z < 4.86 ? A.asphalt : z > 5 ? A.bricks : topAt(m, x, z), `${x},${z}`);
  }
});

test('one that crosses at an angle is left out only where the bigger one covers all of it; stone over stone too', () => {
  for (const deg of [35, 60, 90, 130]) for (const [s, t] of [['sett', 'sett'], ['asphalt', 'sett'], ['sett', 'asphalt'], ['concrete', 'asphalt']]) {
    const a = deg * Math.PI / 180, main = road({ highway: 'primary', surface: t }, 6, [[-80, 0], [80, 0]]), cross = road({ highway: 'residential', surface: s }, 3.5, [[-70 * Math.cos(a), -70 * Math.sin(a)], [70 * Math.cos(a), 70 * Math.sin(a)]]), roads = [cross, main], kinds = roads.map((r) => laidAs(r.tags));
    const y = yields(roads, kinds); assert.equal(y[1], null); assert.equal(y[0].length, 1); const len = y[0][0][1] - y[0][0][0], all = 2 * (6 - YIELD.seam - 3.5 * Math.abs(Math.cos(a))) / Math.sin(a); assert.ok(Math.abs(len - all) <= 2 * YIELD.step, `${deg}: ${len} of ${all}`);
    const m = build(roads)[0]; for (let s0 = -40; s0 < 40; s0 += 1.7) for (const o of [-3.4, 0, 3.4]) { const x = Math.cos(a) * s0 - Math.sin(a) * o, z = Math.sin(a) * s0 + Math.cos(a) * o, top = topAt(m, x, z); assert.notEqual(top, null, `a hole at ${x},${z}`); if (Math.abs(z) < 5.9) assert.equal(top, kinds[1], 'the bigger one is on top'); }
  }
});

test('streets that only go on, one piece after another, or end at a corner, keep their whole length', () => {
  const T = { highway: 'residential', surface: 'sett' };
  const on = [road(T, 3, [[-40, 0], [0, 0]]), road(T, 3, [[0, 0], [40, 4]])], m = build(on)[0]; for (let x = -39; x < 39; x += 0.9) assert.equal(topAt(m, x, x > 0 ? x / 10 : 0), A.setts);
  const corner = [road(T, 3, [[-40, 0], [0, 0]]), road(T, 3, [[0, 0], [0, 40]])], c = build(corner)[0]; for (let s = 0.1; s < 39; s += 0.7) { assert.equal(topAt(c, -s, 0), A.setts); assert.equal(topAt(c, 0, s), A.setts); for (const o of [-2.8, 2.8]) if (s > 3) { assert.equal(topAt(c, -s, o), A.setts); assert.equal(topAt(c, o, s), A.setts); } }
  // both of asphalt: as ever
  assert.deepEqual(yields([road({ highway: 'primary' }, 6, [[-9, 0], [9, 0]]), road({ highway: 'service' }, 2, [[0, -9], [0, 9]])], [0, 0]), [null, null]);
});

test('two streets that meet at a bend leave a gap in the shape of a wedge, and the one that lies under it stays there', () => {
  for (const bend of [15, 30, 45, 60]) { const a = bend * Math.PI / 180, T = (s) => ({ highway: 'secondary', surface: s }), roads = [road(T('sett'), 5, [[-40, 0], [0, 0]]), road(T('sett'), 5, [[0, 0], [40 * Math.cos(a), 40 * Math.sin(a)]]), road({ highway: 'residential', surface: 'sett' }, 3.5, [[0, 0], [0, -40]]), road({ highway: 'residential', surface: 'asphalt' }, 3.5, [[-20, -30], [-3, 6], [2, 30]])];
    const all = build(roads)[0], plain = build(roads.map((r) => ({ ...r, tags: { ...r.tags, surface: 'asphalt' } })))[0]; let n = 0;
    for (let x = -9; x < 9; x += 0.21) for (let z = -9; z < 9; z += 0.23) if (topAt(plain, x, z) !== null) { n++; assert.notEqual(topAt(all, x, z), null, `${bend} degrees: a hole at ${x.toFixed(2)},${z.toFixed(2)}`); } assert.ok(n > 2000);
  }
});

test('the line keeps its way and its length, with a point at each stop', () => {
  const line = [[0, 0], [10, 0], [10, 8], [30, 8]].map(([x, z]) => ({ x, z })), { pts, skip } = cutLine(line, [[4, 12.5], [30, 38]]), len = (p) => p.slice(1).reduce((n, b, i) => n + Math.hypot(b.x - p[i].x, b.z - p[i].z), 0);
  assert.equal(skip.length, pts.length - 1); assert.ok(Math.abs(len(pts) - len(line)) < 1e-9); let out = 0; skip.forEach((s, i) => { if (s) out += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z); }); assert.ok(Math.abs(out - 16.5) < 1e-9); for (const p of line) assert.ok(pts.some((q) => q.x === p.x && q.z === p.z));
  assert.deepEqual(cutLine(line, null), { pts: line, skip: null });
});

test('no paint on stone; and a place of asphalt only gets the plain shader', () => {
  const paint = (s) => build([road({ highway: 'tertiary', surface: s }, 4.5, [[-60, 0], [60, 0]])]).length - 1; assert.equal(paint('asphalt'), 1); assert.equal(paint('concrete'), 1); assert.equal(paint('sett'), 0); assert.equal(paint('paving_stones'), 0);
  const text = (roads, pave) => { const mat = build(roads, pave)[0].material, sh = { vertexShader: '#include <begin_vertex>', fragmentShader: '#include <common>\n#include <map_fragment>', uniforms: {} }; mat.onBeforeCompile(sh); return { f: sh.fragmentShader, key: mat.customProgramCacheKey() }; };
  const plain = text([road({ highway: 'tertiary' }, 4.5, [[-60, 0], [60, 0]])]), stone = text([road({ highway: 'tertiary', surface: 'sett' }, 4.5, [[-60, 0], [60, 0]])], 'prague'), other = text([road({ highway: 'tertiary', surface: 'sett' }, 4.5, [[-60, 0], [60, 0]])], 'calcada');
  assert.doesNotMatch(plain.f, /kRoadway/); assert.match(stone.f, /c = kRoadway\(kind, vRd, p\)/); assert.equal(new Set([plain.key, stone.key, other.key]).size, 3); assert.notEqual(stone.f, other.f);
  for (const k of [null, ...PAVES]) { const g = roadGLSL(k); assert.doesNotMatch(g, /undefined|NaN/); assert.equal((g.match(/[({[]/g) || []).length, (g.match(/[)}\]]/g) || []).length); }
});

test('the herringbone: every brick is two cells of one number, one beside or above the other, and none is left over', () => {
  // the shader's own arithmetic
  const of = (x, y) => { const m = (((x - y) % 4) + 4) % 4; return m < 0.5 ? [x, y] : m < 1.5 ? [x - 1, y] : m < 2.5 ? [x, y - 1] : [x, y]; }, n = new Map();
  for (let x = -20; x < 20; x++) for (let y = -20; y < 20; y++) { const k = of(x, y).join(); n.set(k, (n.get(k) || []).concat([[x, y]])); }
  let across = 0, up = 0; for (const [k, c] of n) { const [x, y] = k.split(',').map(Number); if (Math.max(Math.abs(x), Math.abs(y)) > 17) continue; assert.equal(c.length, 2, k); const [p, q] = c; if (p[1] === q[1]) across++; else up++; assert.equal(Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]), 1); }
  assert.ok(Math.abs(across - up) < 0.1 * (across + up)); assert.ok(STONE.brick === 0.1 && STONE.sett[0] < 0.25 && STONE.slab[1] > 3);
  assert.match(roadGLSL(), /i\.x -= 1\.0/); assert.match(roadGLSL(), /i\.y -= 1\.0/);
});

test('on rough ground too the smaller street stays under the bigger one: one straight edge between the two, and no hole', () => {
  const hills = (x, z) => 0.5 * Math.sin(x * 0.7 + z * 0.3) + 0.4 * Math.sin(z * 0.9 - x * 0.2);      // (far rougher than the ground of any place: the two surfaces part by a hand's breadth)
  for (const deg of [0, 25, 50, 90]) for (const [s, t] of [['asphalt', 'sett'], ['sett', 'asphalt']]) {
    const a = deg * Math.PI / 180, main = road({ highway: 'secondary', surface: t }, 4, [[-50, -2], [0, 0], [50, 3]]), side = road({ highway: 'residential', surface: s }, 4.5, deg ? [[-40 * Math.cos(a), -40 * Math.sin(a)], [0, 0], [40 * Math.cos(a), 40 * Math.sin(a)]] : [[-30, 5], [30, 4]]), roads = [side, main], kinds = roads.map((r) => laidAs(r.tags));
    const m = build(roads, null, hills)[0], alone = build([main], null, hills)[0], both = build(roads.map((r) => ({ ...r, tags: { ...r.tags, surface: 'asphalt' } })), null, hills)[0]; let on = 0, off = 0;
    for (let x = -12; x < 12; x += 0.37) for (let z = -12; z < 12; z += 0.41) {
      const top = topAt(m, x, z), was = topAt(both, x, z) !== null; assert.equal(top !== null, was, `${deg}: ${x.toFixed(2)},${z.toFixed(2)}`); if (!was) continue;
      if ([[0, 0], [0, 0.2], [0, -0.2]].every(([i, k]) => topAt(alone, x + i, z + k) !== null)) { on++; assert.equal(top, kinds[1], `${deg}: the smaller one shows through at ${x.toFixed(2)},${z.toFixed(2)}`); } else off++;
    }
    assert.ok(on > 500 && off > 100, `${on} ${off}`);
  }
});

test('a piece with a shape cut out of it: what is left is what lay beside it, with everything its corners carry', () => {
  const area = (P) => Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2, T = [[0, 0, 5], [4, 0, 9], [0, 4, 13]], sum = (l) => l.reduce((s, p) => s + area(p), 0), q = [[1, -1], [2, -1], [2, 9], [1, 9]].map(([x, z]) => ({ x, z }));
  for (const Q of [q, [...q].reverse()]) { const left = without(T, Q); assert.ok(Math.abs(sum(left) - (8 - 2.5)) < 1e-9, `${sum(left)}`); for (const P of left) for (const p of P) { assert.ok(Math.abs(p[2] - (5 + p[0] + 2 * p[1])) < 1e-9); assert.ok(p[0] <= 1 + 1e-9 || p[0] >= 2 - 1e-9); } }
  assert.deepEqual(without(T, q.map((p) => ({ x: p.x + 9, z: p.z }))), [T], 'beside it: untouched'); assert.deepEqual(without(T, [[-9, -9], [9, -9], [9, 9], [-9, 9]].map(([x, z]) => ({ x, z }))), [], 'all of it');
  // two streets laid with the same are left as they are
  const roads = [road({ highway: 'primary' }, 6, [[-9, 0], [9, 0]]), road({ highway: 'service' }, 2, [[0, -9], [0, 9]])], lines = roads.map((r) => cutLine(r.pts, null)); assert.deepEqual(coversOf(roads, [0, 0], lines), [null, null]); assert.deepEqual(coversOf(roads, [2, 2], lines), [null, null]); const c = coversOf(roads, [0, 2], lines); assert.equal(c[0], null); assert.equal(c[1].length, 1);
});
