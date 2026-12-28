// What climbs the walls (climbers.js): it keeps off windows, doors and the ends of a wall, comes out of the ground, is one plant and not a scatter of tufts,
// and stands off the wall by a hand; how much of it there is in each country; and that its shader takes the leaf picture the treetops have.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLIMB, areaOf, climberNet, climberOn, coverAt, newNet, shareOf } from '../src/climbers.js';
import { climberMeshes, lookAt, LEAFY } from '../src/climberview.js';
import { ROWS, buildingLook, opening, planWalls } from '../src/facade.js';
import { hasBands } from '../src/trim.js';
import { BUILT } from '../src/region.js';

const town = (climate, n, { h = 7.5, w = 13, d = 10, kind = 'house' } = {}) => [...Array(n)].map((_, i) => {
  const x = (i % 40) * 30, z = Math.floor(i / 40) * 30, b = { id: 500 + i * 31, h, kind, pts: [{ x, z }, { x: x + w, z }, { x: x + w, z: z + d }, { x, z: z + d }], tags: { building: kind } }, look = buildingLook(b, climate); return { b, look, plan: planWalls(b, look, { ground: 2, roof: 2 + h, para: 0.5, foot: 0, street: () => true }) };
});
const grown = (climate, n, o) => town(climate, n, o).map((t) => ({ ...t, c: climberOn(t.b, t.look, t.plan, { climate }) })).filter((t) => t.c);

test('ivy in the north, flowers in the south, and every region has its share', () => {
  for (const k of Object.keys(BUILT)) { const s = shareOf(k); assert.ok(s.ivy >= 0 && s.flowers >= 0 && s.ivy + s.flowers <= 0.2, k); }
  for (const k of ['london', 'oldbrick', 'dutch', 'euro', 'nordic', 'brick']) assert.equal(shareOf(k).flowers, 0, k); for (const k of ['iberia', 'med', 'luso', 'tropic', 'africa', 'bali']) assert.ok(shareOf(k).flowers >= 0.1, k);
  for (const k of ['oldbrick', 'bali']) { const G = grown(k, 1600), n = G.length / 1600, s = shareOf(k); assert.ok(n > 0.4 * (s.ivy + s.flowers) && n <= 1.3 * (s.ivy + s.flowers), `${k}: ${n.toFixed(3)}`); assert.ok(G.every(({ c }) => !!c.bloom === (s.flowers > 0))); }
});

test('no leaf before a window or a door, none at the ends of the wall nor over its top', () => {
  let seen = 0; for (const climate of ['oldbrick', 'med', 'brick']) for (const { plan, c } of grown(climate, 900)) {
    const { q } = c, o = opening(q.row, q.bay, q.floor), wide = o.hw * (ROWS[q.row].shut ? 1.9 : 1);
    for (let k = Math.ceil(q.u0 - 0.5 - 1e-6); k + 0.5 <= q.u1 + 1e-6; k++) for (let f = 0; f < plan.floors; f++) for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { seen++; assert.ok(coverAt(c, (k + 0.5 - q.u0) * q.bay + i * wide, (f + 0.5) * q.floor + j * o.hh) < -0.05, 'a window'); }
    if (q.flags & 4) for (const y of [0.1, 1, 2]) assert.ok(coverAt(c, (q.door + 0.5 - q.u0) * q.bay + 0.6, y) < 0, 'the door');
    for (let y = 0.1; y < 14; y += 0.5) for (const s of [0.05, c.l - 0.05]) assert.ok(coverAt(c, s, y) < 0); for (let s = 0; s < c.l; s += 0.4) assert.ok(coverAt(c, s, q.y1 - c.y0 - 0.1) < 0, 'its top');
  } assert.ok(seen > 5000, String(seen));
});

test('it comes out of the ground at its root, and is worth looking at', () => {
  for (const { c } of [...grown('oldbrick', 900), ...grown('tropic', 900)]) {
    assert.ok(areaOf(c) >= CLIMB.least); let foot = false; for (let s = 0; s < c.l; s += 0.2) if (coverAt(c, s, 0.15) > 0) foot = true; assert.ok(foot, 'rooted');
    assert.equal(c.y0, 2, 'at the ground of the house'); if (c.bloom) assert.ok(c.high <= CLIMB.bloom);
  }
});

test('its net: on the wall\'s own face, a hand off it at most, every triangle facing out, nothing in open windows', () => {
  let tris = 0, n = 0; for (const { c } of grown('oldbrick', 900)) {
    const N = newNet(), t = climberNet(N, c), { q } = c; tris += t; n++; assert.equal(t, N.idx.length / 3); for (const A of [N.pos, N.nor, N.col, N.bloom]) assert.equal(A.length, N.cov.length * 3); assert.equal(N.uv.length, N.cov.length * 2);
    for (let i = 0; i < N.pos.length; i += 3) { const o = (N.pos[i] - q.a.x) * q.nx + (N.pos[i + 2] - q.a.z) * q.nz; assert.ok(o > 0.04 && o < CLIMB.out + CLIMB.thick + 1e-6); assert.ok(N.nor[i] * q.nx + N.nor[i + 2] * q.nz > 0.5); }
    for (let i = 0; i < N.idx.length; i += 3) { const P = [0, 1, 2].map((k) => N.pos.slice(N.idx[i + k] * 3, N.idx[i + k] * 3 + 3)), u = P[1].map((v, k) => v - P[0][k]), v = P[2].map((w, k) => w - P[0][k]); assert.ok((u[1] * v[2] - u[2] * v[1]) * q.nx + (u[0] * v[1] - u[1] * v[0]) * q.nz > 0); }
  } assert.ok(n > 20 && tris / n < 1500, `${n}: ${(tris / n).toFixed(0)} triangles each`);
});

test('not on shops, offices, building sites, behind long balconies or where something else hangs', () => {
  for (const t of grown('oldbrick', 900)) { assert.equal(climberOn(t.b, t.look, t.plan, { climate: 'oldbrick', busy: true }), null); assert.equal(climberOn({ ...t.b, works: {} }, t.look, t.plan, { climate: 'oldbrick' }), null); assert.equal(climberOn(t.b, { ...t.look, kind: 'office' }, t.plan, { climate: 'oldbrick' }), null); }
  for (const t of town('asia', 600, { h: 14, kind: 'apartments' })) if (hasBands(t.plan, t.look, t.b, 'asia')) assert.equal(climberOn(t.b, t.look, t.plan, { climate: 'asia' }), null);
});

test('drawn in pieces, the near ones only', () => {
  const G = grown('oldbrick', 900).map((t) => t.c), M = climberMeshes(G); assert.ok(M.length > 4 && M.length < G.length + 1); assert.equal(new Set(M.map((m) => m.material)).size, 1);
  lookAt(M, 0, 0); for (const m of M) { const s = m.geometry.boundingSphere, d = Math.hypot(s.center.x, s.center.z) - s.radius; assert.equal(m.visible, d < LEAFY.far); } assert.ok(M.some((m) => !m.visible) && M.some((m) => m.visible));
  const sh = { uniforms: {}, vertexShader: '#include <begin_vertex>', fragmentShader: '#include <color_fragment>\n#include <normal_fragment_begin>' }; M[0].material.onBeforeCompile(sh); assert.ok(sh.uniforms.uIvy.value.isDataTexture); assert.match(sh.fragmentShader, /discard/); assert.equal((sh.fragmentShader.match(/vWall/g) || []).length, 4);
});
