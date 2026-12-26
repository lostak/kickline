// The little roofs over the front doors of houses (src/trim.js doorHood): over the door, clear of heads and of the windows above,
// every face looking the way its light says, and none where a porch has a roof of its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EAVE, doorHood, flowerBoxes, newTrim } from '../src/trim.js';
import { FLAG, STOOP_H, buildingLook, opening, planWalls } from '../src/facade.js';

const house = (id, more = {}) => ({ id, h: 6.4, kind: 'house', pts: [{ x: -6, z: -4 }, { x: 6, z: -4 }, { x: 6, z: 4 }, { x: -6, z: 4 }], ...more });
function each(more, fn, n = 400) {
  let k = 0; for (let id = 1; id < n; id++) {
    const b = house(id, more), look = buildingLook(b, 'mixed'); if (look.style !== 'house') continue; const plan = planWalls(b, look), T = newTrim(), kind = doorHood(T, plan, look, b), door = plan.quads.find((q) => q.flags & FLAG.door && !(q.flags & (FLAG.back | FLAG.blank)));
    k++; fn({ b, look, plan, T, kind, door });
  } assert.ok(k > 100, `only ${k} houses`);
}
const V = (T, i) => T.pos.slice(i * 3, i * 3 + 3);

test('it hangs over the door: centered, above a tall head, below the floor above, and most houses have one', () => {
  const seen = { gable: 0, shed: 0, null: 0 };
  each({}, ({ T, kind, door, b }) => {
    seen[kind]++; if (!kind) { assert.equal(T.pos.length, 0); return; }
    const l = Math.hypot(door.c.x - door.a.x, door.c.z - door.a.z), tx = (door.c.x - door.a.x) / l, tz = (door.c.z - door.a.z) / l, m = (door.door + 0.5 - door.u0) * door.bay, g = door.y0 - door.v0 * door.floor;
    let lo = Infinity, hi = -Infinity, s0 = Infinity, s1 = -Infinity, far = 0;
    for (let i = 0; i < T.pos.length / 3; i++) { const [x, y, z] = V(T, i), s = (x - door.a.x) * tx + (z - door.a.z) * tz - m, d = (x - door.a.x) * door.nx + (z - door.a.z) * door.nz; s0 = Math.min(s0, s); s1 = Math.max(s1, s); assert.ok(d > -1e-6 && d <= EAVE.out + 1e-6, `${d} m out`); if (d > 0.3) lo = Math.min(lo, y - g); hi = Math.max(hi, y - g); far = Math.max(far, d); }
    assert.ok(Math.abs(s0 + s1) < 1e-6 && s1 >= EAVE.half - 1e-6, 'in the middle of the door'); assert.ok(lo > 2.05, `a head fits under it: ${lo.toFixed(2)}`); assert.ok(hi < Math.min(door.y1 - g, b.h), `under the floor above: ${hi}`); assert.equal(+far.toFixed(3), EAVE.out);
  });
  const all = seen.gable + seen.shed + seen.null; assert.ok(seen.gable > all * 0.2 && seen.shed > all * 0.2 && seen.null > all * 0.1, JSON.stringify(seen));
});

test('every face looks the way its light says', () => {
  each({}, ({ T, b }) => { for (let i = 0; i < T.idx.length; i += 3) {
    const [p, q, r] = [0, 1, 2].map((k) => V(T, T.idx[i + k])), u = q.map((v, k) => v - p[k]), w = r.map((v, k) => v - p[k]), c = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], len = Math.hypot(...c); if (len < 1e-9) continue;
    const n = T.nor.slice(T.idx[i] * 3, T.idx[i] * 3 + 3); assert.ok((c[0] * n[0] + c[1] * n[1] + c[2] * n[2]) / len > 0.9, `house ${b.id}, face ${i / 6}: ${n.map((v) => v.toFixed(2))} against ${c.map((v) => (v / len).toFixed(2))}`);
  } }, 260);
});

test('none under the roof of a porch, on a scaffolded house or on a garage; over a stoop it hangs higher by the steps', () => {
  each({ porch: true, stoop: true }, ({ kind }) => assert.equal(kind, null)); each({ works: { a: [0, 0], nx: 0, nz: 1 } }, ({ kind }) => assert.equal(kind, null));
  const top = (T) => { let y = -Infinity; for (let i = 1; i < T.pos.length; i += 3) y = Math.max(y, T.pos[i]); return y; }; let n = 0;
  each({}, ({ b, kind, T }) => { const s = { ...b, stoop: true }, look = buildingLook(s, 'mixed'), U = newTrim(), k = doorHood(U, planWalls(s, look), look, s); if (kind && k === kind) { n++; assert.ok(Math.abs(top(U) - top(T) - STOOP_H) < 1e-6); } }); assert.ok(n > 20, `${n}`);
});

test('flower boxes: under the windows beside the door, never under the door, at about one house in five, and every one full', () => {
  let some = 0, all = 0; each({}, ({ plan, look, b, door }) => {
    const T = newTrim(), n = flowerBoxes(T, plan, look, b); all++; if (!n) { assert.equal(T.pos.length, 0); return; } some++;
    const l = Math.hypot(door.c.x - door.a.x, door.c.z - door.a.z), tx = (door.c.x - door.a.x) / l, tz = (door.c.z - door.a.z) / l, g = door.y0 - door.v0 * door.floor, o = opening(door.row, door.bay, door.floor), sill = door.floor / 2 - o.hh, bays = new Map();
    for (let i = 0; i < T.pos.length / 3; i++) { const [x, y, z] = V(T, i), s = (x - door.a.x) * tx + (z - door.a.z) * tz, d = (x - door.a.x) * door.nx + (z - door.a.z) * door.nz, k = Math.round(s / door.bay + door.u0 - 0.5), off = s - (k + 0.5 - door.u0) * door.bay;
      assert.notEqual(k, door.door, 'not before the door'); assert.ok(Math.abs(off) <= o.hw + 0.2, `${off} from the middle of its window`); assert.ok(d > -1e-6 && d < 0.4, `${d} m out`); assert.ok(y - g > 0.3 && y - g < sill + 0.2, `${y - g} with the sill at ${sill}`); bays.set(k, (bays.get(k) || 0) + 1); }
    assert.equal(bays.size, n); for (const c of bays.values()) assert.ok(c > 60, `${c} corners in one box`);
  });
  assert.ok(some / all > 0.12 && some / all < 0.32, `${some} of ${all}`);
  each({ porch: true, stoop: true }, ({ plan, look, b }) => assert.equal(flowerBoxes(newTrim(), plan, look, b), 0));
});
