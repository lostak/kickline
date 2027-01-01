// Arenas and stadiums (src/arena.js): which buildings are one, by the real map; that one is as high as the map says and stands over its own outline;
// foyer, shell and roof close on each other with every face turned outward; only the open ones have a hole, with stands and grass in it.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { ARENA, drawArena, outlineOf, paneled, starred } from '../src/arena.js'; import { drawStructure, shapeOf, structureOf } from '../src/structures.js'; import { newTrim } from '../src/trim.js'; import { unpackPlace } from '../src/baked.js'; import { ringOf } from '../src/geodata.js'; import { makeFrame } from '../src/geo.js';
const oval = (a, b, n = 48) => Array.from({ length: n }, (_, i) => ({ x: 40 + Math.cos((i / n) * 2 * Math.PI) * a, z: -25 + Math.sin((i / n) * 2 * Math.PI) * b })), box = (l, w) => [[-l / 2, -w / 2], [l / 2, -w / 2], [l / 2, w / 2], [-l / 2, w / 2]].map(([x, z]) => ({ x, z })), HALL = { building: 'stadium' };
const draw = (t, pts, o = {}) => { const form = structureOf(t, pts), T = newTrim(); assert.equal(form.form, 'arena'); drawStructure(T, { pts, form, h: form.h, id: o.id ?? 7 }, { y0: 3, ...o }); return { T, form, s: shapeOf(pts) }; };

test('what is one: big round halls, by their tags and their outline', () => {
  const at = (t, p = oval(50, 40)) => { const f = structureOf(t, p); return f && [f.form, f.open]; };
  for (const t of [HALL, { building: 'yes', leisure: 'stadium' }, { building: 'sports_hall' }, { building: 'yes', leisure: 'sports_centre' }, { building: 'yes', leisure: 'ice_rink' }]) assert.deepEqual(at(t), ['arena', false], JSON.stringify(t));
  for (const t of [{ building: 'yes' }, { building: 'retail', leisure: 'stadium' }, { building: 'grandstand' }, { building: 'yes', leisure: 'sports_centre', amenity: 'community_centre' }, { building: 'school' }]) assert.equal(at(t), null, JSON.stringify(t));
  assert.equal(at(HALL, oval(20, 20)), null, 'a small one'); assert.equal(at({ building: 'yes', leisure: 'sports_centre' }, oval(35, 35)), null, 'a gym'); assert.equal(at(HALL, box(300, 20)), null, 'a stand'); assert.deepEqual(at(HALL, oval(130, 100)), ['arena', true]); assert.deepEqual(at({ ...HALL, name: 'Big Arena' }, oval(130, 100)), ['arena', false]); assert.deepEqual(at({ ...HALL, 'roof:shape': 'dome' }, oval(130, 100)), ['arena', false]);
  const hole = oval(150, 130).concat(oval(70, 58).reverse()); assert.deepEqual(at(HALL, hole), ['arena', true], 'with its hole cut in'); const notch = oval(50, 50); notch.splice(3, 2, { x: 75, z: -12 }, { x: 74, z: -4 }, { x: 77, z: -6 }); assert.ok(outlineOf(shapeOf(notch))); assert.equal(outlineOf(shapeOf([[0, 0], [90, 0], [90, 30], [30, 30], [30, 90], [0, 90]].map(([x, z]) => ({ x, z })))), null, 'an L is none');
});

test('as high as the map says, over its own outline, all faces outward', () => {
  for (const [t, pts] of [[HALL, oval(50, 40)], [{ ...HALL, height: '30' }, oval(60, 60, 17)], [HALL, box(90, 60)], [{ ...HALL, height: '58' }, oval(150, 130)], [HALL, oval(50, 40).reverse()]]) for (const lite of [false, true]) {
    const { T, form, s } = draw(t, pts, { lite }), P = T.pos, N = T.nor; assert.ok(P.every(Number.isFinite) && N.every(Number.isFinite) && T.idx.every((i) => i < P.length / 3)); let top = -9, low = 9, far = 0; const reach = Math.max(...pts.map((p) => Math.hypot(p.x - s.x, p.z - s.z)));
    for (let i = 0; i < P.length; i += 3) { top = Math.max(top, P[i + 1]); low = Math.min(low, P[i + 1]); far = Math.max(far, Math.hypot(P[i] - s.x, P[i + 2] - s.z)); assert.ok(Math.abs(Math.hypot(N[i], N[i + 1], N[i + 2]) - 1) < 1e-3); }
    if (t.height) assert.equal(form.h, Number(t.height)); assert.ok(Math.abs(top - 3 - form.h) < 0.7, `${top - 3} of ${form.h}`); assert.ok(low < 3 && low > 1); assert.ok(far > reach && far < reach + ARENA.out * 1.6, `${far} ${reach}`);
    // the walls look away from the middle, the roof looks up
    for (let i = 0; i < T.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => T.idx[i + k] * 3), m = [0, 1, 2].map((k) => (P[a + k] + P[b + k] + P[c + k]) / 3), r = Math.hypot(m[0] - s.x, m[2] - s.z), out = ((m[0] - s.x) * N[a] + (m[2] - s.z) * N[a + 2]) / (r || 1); if (form.open && r < reach * 0.8) { assert.ok(N[a + 1] > -0.2 || r > reach * 0.5, 'stands and grass are seen from above'); continue; } if (Math.abs(N[a + 1]) < 0.5) assert.ok(out > 0.3, `a wall that looks in, ${m.map((v) => v.toFixed(1))}`); else if (m[1] > 3 + form.h * 0.8) assert.ok(N[a + 1] > 0, 'a roof upside down'); }
    assert.ok(T.idx.length / 3 < (lite ? 3200 : 6000), `${T.idx.length / 3} triangles`);
  }
});

test('the open ones have grass in the middle and a hole over it; the same one always looks the same', () => {
  const a = draw(HALL, oval(150, 120)), b = draw({ ...HALL, name: 'Dome' }, oval(150, 120)), over = ({ T, s }) => { let y = -9; for (let i = 0; i < T.pos.length; i += 3) if (Math.hypot(T.pos[i] - s.x, T.pos[i + 2] - s.z) < 40) y = Math.max(y, T.pos[i + 1]); return y - 3; }; assert.ok(a.form.open && over(a) < 3, `${over(a)}`); assert.ok(!b.form.open && over(b) > b.form.h - 1);
  let green = 0; for (let i = 0; i < a.T.col.length; i += 3) green += a.T.col[i + 1] > a.T.col[i] * 1.5 && a.T.col[i + 1] > a.T.col[i + 2] * 1.5 && a.T.nor[i + 1] > 0.9; assert.ok(green > 100); assert.deepEqual(draw(HALL, oval(50, 40)).T.col, draw(HALL, oval(50, 40)).T.col);
  assert.ok(starred(shapeOf(oval(50, 40)))); const R = paneled(box(90, 60)); assert.equal(R.length, 84); for (const c of box(90, 60)) assert.ok(R.some((p) => Math.hypot(p.x - c.x, p.z - c.z) < 1e-9), 'keeps its corners');
});

test('the real ones', () => {
  const at = (id) => { const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))), F = makeFrame(d.lat, d.lon), out = {}; for (const el of d.around) { const t = el.tags || {}; if (!t.building) continue; const P = ringOf(el).map((p) => F.toLocal(p.lat, p.lon)); if (P.length < 3) continue; const f = structureOf(t, P); if (f && f.form === 'arena') out[t.name || ''] = f; } return out; };
  const S = at('monster'), M = at('riverslide'), V = at('hastings'), L = at('lisbon'), K = at('komazawa'); assert.ok(S['Afterpay Arena'] && !S['Afterpay Arena'].open && S['The Dome'] && S[''].open && S[''].h === 58, 'Sydney: the arena has a roof, the stadium beside it none'); assert.equal(M['Rod Laver Arena'].h, 30); assert.ok(M['Margaret Court Arena'] && M['ANZ Arena']);
  assert.ok(V['Pacific Coliseum'] && V.Agrodome && V['PNE Forum']); assert.equal(L['MEO Arena'].h, 20); assert.equal(Object.keys(K).length, 2); for (const id of ['venice', 'denver', 'southbank', 'kona']) assert.deepEqual(at(id), {}, id);
});
