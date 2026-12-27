// The sections of long apartment blocks (blockfronts.js): in step with the windows they hide, over everybody's head, whole from every side, and only on blocks that are built like that.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SECTION, divided, inkOf, sectionTrim, sectionWalls, sectionsOf } from '../src/blockfronts.js';
import { FLAG, buildingLook, planWalls } from '../src/facade.js';
import { hangings, newTrim } from '../src/trim.js';
import { BUILT } from '../src/region.js';

const block = (id, w = 48, h = 18, o = {}) => ({ id, h, kind: 'apartments', pts: [{ x: 0, z: 0 }, { x: w, z: 0 }, { x: w, z: 16 }, { x: 0, z: 16 }], ...o });
const make = (b, climate = 'mixed', o = {}) => { const look = buildingLook(b, climate), plan = planWalls(b, look, { ground: 0, roof: b.h, para: 0.8 }); return { b, look, plan, list: sectionsOf(plan, look, b, { climate, roof: b.h, para: 0.8, flat: !look.pitched && !look.mansard, ...o }) }; };
const many = (climate, w, h, o) => Array.from({ length: 300 }, (_, i) => make(block(1000 + i * 7919, w, h, o), climate));

test('bays are divided evenly, the same from both ends, with wall at the ends', () => {
  for (let n = 1; n < 60; n++) for (const bay of [2.6, 3, 3.4, 3.8]) {
    const D = divided(n, bay); if (n * bay > 26) assert.ok(D.length, `${n}`); let last = 0; for (const [k, w] of D) { assert.ok(k > last || (k >= 1 && last === 0), `${n} ${bay}`); assert.ok(w * bay > 5 && w * bay < 12); last = k + w; } assert.ok(last < n || !D.length);
    if (D.length) assert.ok(Math.abs(D[0][0] - (n - last)) <= 1, 'as much wall at one end as at the other');
  }
});

test('its windows are those of the wall behind, floor for floor, and it is closed all round', () => {
  let n = 0; for (const { b, plan, look, list } of many('mixed', 52, 19)) { if (!list.length) continue; const W = sectionWalls(list), T = newTrim(), ink = inkOf(look, b.id, 'mixed'); assert.equal(W.length, list.length * 3); assert.equal(sectionTrim(T, list, ink, b.h), list.length); assert.ok(T.pos.every(Number.isFinite));
    list.forEach((w, i) => { n++;
      const f = W[i * 3], q = w.q, l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z), s = (p) => ((p.x - q.a.x) * (q.c.x - q.a.x) + (p.z - q.a.z) * (q.c.z - q.a.z)) / l, off = (p) => (p.x - q.a.x) * q.nx + (p.z - q.a.z) * q.nz;
      assert.ok(Number.isInteger(f.u0) && Number.isInteger(f.u1)); assert.ok(Math.abs(q.u0 * q.bay + s(f.a) - f.u0 * q.bay) < 1e-6 && Math.abs(q.u0 * q.bay + s(f.c) - f.u1 * q.bay) < 1e-6, 'bay before bay'); assert.ok(Math.abs(off(f.a) - SECTION.out) < 1e-9);
      assert.ok(Math.abs((f.y0 - q.y0) / q.floor - (f.v0 - q.v0)) < 1e-6, 'floor before floor'); assert.ok(s(f.a) > 0.3 && s(f.c) < l - 0.3); assert.ok(f.y0 >= SECTION.high - 1e-6, 'over everybody\'s head'); assert.ok(f.y1 > b.h + 0.8 + SECTION.rise[0] - 1e-6);
      for (const k of [1, 2]) { const v = W[i * 3 + k]; assert.ok(v.flags & FLAG.blank); assert.ok(Math.abs(v.nx * q.nx + v.nz * q.nz) < 1e-9); assert.ok(off(v.a) * off(v.c) < 0, 'from inside the wall to its front'); const mid = s({ x: (v.a.x + v.c.x) / 2 + v.nx, z: (v.a.z + v.c.z) / 2 + v.nz }); assert.ok(Math.abs(mid - w.m) > w.half + 0.9, 'faces away from it'); }
      for (const o of list) if (o !== w && o.q === q) assert.ok(Math.abs(o.m - w.m) > o.half + w.half + 2, 'wall between two');
    });
    // the trim's triangles face the way they say
    for (let i = 0; i < T.idx.length; i += 3) { const [a, c, d] = [0, 1, 2].map((k) => T.idx[i + k] * 3), P = (o) => T.pos.slice(o, o + 3), [A, C, D] = [P(a), P(c), P(d)], u = C.map((v, k) => v - A[k]), v = D.map((g, k) => g - A[k]), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; assert.ok(x[0] * T.nor[a] + x[1] * T.nor[a + 1] + x[2] * T.nor[a + 2] > 0, `triangle ${i / 3}`); }
  } assert.ok(n > 300, `${n}`);
});

test('long blocks of flats only, as many as are built like that there, each in one color that stands out from the wall', () => {
  const share = (L) => L.filter((q) => q.list.length).length / L.length;
  assert.ok(share(many('mixed', 48, 18)) > 0.6); assert.equal(share(many('mixed', 14, 18)), 0, 'a narrow house'); assert.equal(share(many('mixed', 48, 60)), 0, 'a tower'); assert.equal(share(many('mixed', 48, 6)), 0, 'low'); for (const kind of ['civic', 'industrial', 'garage', 'house', 'shop']) assert.equal(share(many('mixed', 48, 18, { kind })), 0, kind);
  for (const c of ['med', 'asia', 'tropic', 'luso']) assert.equal(share(many(c, 48, 18)), 0, c); assert.ok(share(many('oldbrick', 48, 18)) < 0.55 && BUILT.oldbrick.blocks > 0); assert.equal(make(block(7919, 48, 18, { far: true })).list.length, 0); assert.equal(make(block(7919, 48, 18, { mural: { i: 0 } })).list.length, 0);
  const light = (c) => Math.sqrt(0.3 * c.r + 0.6 * c.g + 0.1 * c.b), seen = new Set(); for (const c of ['mixed', 'oldbrick', 'dry', 'bayarea', 'euro']) for (const { b, look } of many(c, 48, 18)) { const k = inkOf(look, b.id, c); assert.ok(Math.abs(light(k.col) - light(look.col)) > 0.15); assert.ok(k.mat >= 0); seen.add(k.col.r + ',' + k.mat); assert.deepEqual(inkOf(look, b.id, c), k); } assert.ok(seen.size > 8);
});

test('on a slope it stays over the sidewalk; balconies hang between the sections, not on them', () => {
  const b = many('mixed', 48, 24).find((q) => q.list.length > 2).b, up = make(b, 'mixed', { ground: (x) => x * 0.12 }); assert.ok(up.list.length); for (const w of up.list) for (const s of [-w.half, 0, w.half]) { const q = w.q, l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z), x = q.a.x + (q.c.x - q.a.x) / l * (w.m + s); assert.ok(w.y0 - x * 0.12 > SECTION.high - 1e-6); }
  let n = 0; for (const { b: a, look, plan, list } of many('mixed', 52, 19)) { if (!list.length) continue; a.sections = list; for (const h of hangings(plan, look, a, { climate: 'mixed' }).balconies) { n++; for (const w of list) { const q = w.q, l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z), off = (h.x - q.a.x) * q.nx + (h.z - q.a.z) * q.nz, s = ((h.x - q.a.x) * (q.c.x - q.a.x) + (h.z - q.a.z) * (q.c.z - q.a.z)) / l; if (Math.abs(off) < 0.1) assert.ok(Math.abs(s - w.m) > w.half + 1.15, 'clear of the section'); } } } assert.ok(n > 100, `${n}`);
});
