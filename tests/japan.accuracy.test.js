// Japan: hipped roofs with a small gable on top, houses in two colors, a balcony upstairs on the street, pots and air conditioners along the walls, and "stop" written on the street
import test from 'node:test';
import assert from 'node:assert/strict';
import { climateOf, builtIn, BUILT } from '../src/region.js';
import { pitchedRoof, newTrim, corniceOf, parapetOf, HIP } from '../src/trim.js';
import { wallRing, buildingLook, planWalls } from '../src/facade.js';
import { houseTrim, slopesOf } from '../src/housetrim.js';
import { coverOf } from '../src/rooftiles.js';
import { veranda, VERANDA } from '../src/verandas.js';
import { frontYards, YARDS } from '../src/gardens.js';
import { KIT, corners } from '../src/dressing.js';
import { dressMeshes } from '../src/dressview.js';
import { stopsOf, tomareStrokes, TOMARE, LENGTH } from '../src/tomare.js';
import { signTriangles } from '../src/bikelanes.js';
import { junctions } from '../src/streetscape.js';
import { roadNet } from '../src/drive.js';

const rect = (w, d, turn = 0) => [[0, 0], [w, 0], [w, d], [0, d]].map(([a, b]) => ({ x: a * Math.cos(turn) - b * Math.sin(turn), z: a * Math.sin(turn) + b * Math.cos(turn) }));
function over(tris, x, z) { let y = null; for (const [a, b, c] of tris) { const k = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z); if (Math.abs(k) < 1e-9) continue; const u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / k, v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / k, w = 1 - u - v; if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue; const h = u * a.y + v * b.y + w * c.y; if (y === null || h > y) y = h; } return y; }
const houses = (n, f = (b) => b) => Array.from({ length: n }, (_, i) => f({ id: (i + 1) * 7919, h: 6.8, kind: 'house', pts: rect(10, 7) }));

test('Tokyo, Osaka and Sapporo are Japan; Seoul and Shanghai are not', () => {
  for (const [a, b] of [[35.63, 139.66], [34.69, 135.5], [43.06, 141.35], [33.59, 130.4]]) assert.equal(climateOf(a, b), 'japan'); for (const [a, b] of [[37.57, 126.98], [31.2, 121.5], [35.18, 129.07], [22.3, 114.2]]) assert.equal(climateOf(a, b), 'asia');
});

test('a small gable on each hip: the same roof up to there, no hole, the ridge longer, the gable standing on the slope under it', () => {
  for (const [w, d, turn] of [[12, 8, 0], [8, 12, 0.7], [9, 9, 0.2], [14, 7, 2.1]]) for (const out of [0, 0.5]) {
    const pts = rect(w, d, turn), ring = wallRing(pts), H = pitchedRoof(ring, 6, out, null, true), R = pitchedRoof(ring, 6, out, null, 'gablet'); assert.equal(R.gables.length, 2); assert.equal(R.ridge, H.ridge); assert.equal(R.pitch, H.pitch);
    for (let i = 0; i < 400; i++) { const u = ((i * 37) % 101) / 101, v = ((i * 53) % 97) / 97, x = pts[0].x + (pts[1].x - pts[0].x) * u + (pts[3].x - pts[0].x) * v, z = pts[0].z + (pts[1].z - pts[0].z) * u + (pts[3].z - pts[0].z) * v, y = over(R.tris, x, z), y0 = over(H.tris, x, z); assert.ok(y !== null, 'no hole'); assert.ok(y > y0 - 0.001, 'never lower than the hipped one'); if (y0 < R.gables[0].y0 - HIP.fly * R.pitch - 0.001) assert.ok(Math.abs(y - y0) < 0.01, 'the same below the gables'); }
    const l = (T) => Math.hypot(T[1].x - T[0].x, T[1].z - T[0].z); assert.ok(l(R.tops) > l(H.tops) + 1.5, `${l(R.tops)} ${l(H.tops)}`); assert.ok(l(R.tops) < Math.max(w, d));
    for (const g of R.gables) { assert.ok(g.y0 > 6 + 0.2 && g.apex.y > g.y0 + 0.5); assert.ok(Math.abs(g.a.y - g.c.y) < 1e-9); const m = { x: (g.a.x + g.c.x) / 2, z: (g.a.z + g.c.z) / 2 }; assert.ok(Math.abs(over(R.tris, g.a.x, g.a.z) - g.y0) < 0.35); assert.ok(over(R.tris, m.x, m.z) >= g.apex.y - 0.02, 'covered by the ridge'); }
    const S = slopesOf(R), up = S.filter((s) => s.up); assert.equal(up.length, 2); for (const s of up) { assert.ok(s.gA >= 0 && s.gB >= 0 && s.gA !== s.gB); }
  }
  const party = pitchedRoof(wallRing(rect(12, 8)), 6, 0.4, [false, true, false, false], 'gablet'); assert.equal(party.gables.length, 2); assert.ok(party.gables.some((g) => g.y0 === 6), 'a whole gable against the neighbor');
});

test('who has what: the shares of the region, small gables always under tiles, no old cornices, chimneys or dormers', () => {
  const L = houses(2000).map((b) => ({ b, look: buildingLook(b, 'japan') })), n = (f) => L.filter(f).length / L.length, B = builtIn('japan');
  assert.ok(Math.abs(n((q) => q.look.white) - B.two) < 0.05); const g = L.filter((q) => q.look.gablet); assert.ok(g.length > 200, `${g.length}`); assert.ok(g.every((q) => q.look.hip && coverOf(q.b, 'japan').kind === 'tile'));
  for (const q of L.slice(0, 300)) { if (q.look.white) { const lum = (c) => 0.3 * c.r + 0.6 * c.g + 0.1 * c.b; assert.ok(Math.abs(lum(q.look.white.col) - lum(q.look.col)) > 0.02, 'two colors, not one'); } if (!q.look.pitched) assert.equal(corniceOf(q.look, q.b, 6.8, parapetOf(q.b, q.look)), null); }
  for (const c of ['mixed', 'med', 'isles', 'oldbrick']) for (const b of houses(200)) assert.ok(!buildingLook(b, c).gablet, c); assert.ok(BUILT.asia.plain && !BUILT.brick.plain);
  let stacked = 0; for (const { b, look } of L.slice(0, 120)) if (look.pitched) { const T = newTrim(), ring = wallRing(b.pts), S = pitchedRoof(ring, b.h, 0.5, null, look.hip ? (look.gablet ? 'gablet' : true) : false), did = houseTrim(T, S, planWalls(b, look, { ground: 0, roof: b.h }), look, b, { climate: 'japan', cover: coverOf(b, 'japan') }); if (did.stacked) stacked++; assert.equal(did.dormers.length, 0); assert.equal(did.eaves, 4 - (look.hip ? 0 : 2), 'a gutter along every eave, none halfway up'); assert.ok(T.pos.every(Number.isFinite)); } assert.ok(stacked > 20);
});

test('the balcony: on a street wall, upstairs, within the wall, over your head, and never on a house of one floor', () => {
  let n = 0, two = 0; const all = houses(400); for (const b of all) {
    const look = buildingLook(b, 'japan'), plan = planWalls(b, look, { ground: 0, roof: b.h, street: (m, e) => e.nz < -0.9 }), T = newTrim(), v = veranda(T, plan, look, b, { ground: 0, climate: 'japan' }); if (!v) { assert.equal(T.pos.length, 0); continue; } n++;
    assert.ok(v.nz < -0.99 && Math.abs(v.z) < 0.01, 'on the street'); assert.ok(v.x - v.w / 2 > 0.2 && v.x + v.w / 2 < 9.8, 'within the wall'); if (v.w > 3) two++; let lo = Infinity, hi = 0, deep = 0; for (let i = 0; i < T.pos.length; i += 3) { lo = Math.min(lo, T.pos[i + 1]); hi = Math.max(hi, T.pos[i + 1]); deep = Math.max(deep, -T.pos[i + 2]); assert.ok(T.pos[i] > 0.1 && T.pos[i] < 9.9); }
    assert.ok(lo > 2.5, `${lo}`); assert.ok(hi < v.y + 1.2 && hi < b.h); assert.ok(deep < VERANDA.deep + 0.1);
  } assert.ok(Math.abs(n / all.length - builtIn('japan').veranda) < 0.08, `${n}`); assert.ok(two > 40);
  for (const c of ['asia', 'mixed', 'med']) for (const b of houses(60)) assert.equal(veranda(newTrim(), planWalls(b, buildingLook(b, c), { street: () => true }), buildingLook(b, c), b, { climate: c }), null);
  for (const b of houses(60, (b) => ({ ...b, h: 3.6 }))) assert.equal(veranda(newTrim(), planWalls(b, buildingLook(b, 'japan'), { street: () => true }), buildingLook(b, 'japan'), b, { climate: 'japan' }), null);
});

test('pots and air conditioners stand along the walls, clear of doors, streets and each other, and are drawn as big as they are', () => {
  const road = { pts: [{ x: -90, z: 0 }, { x: 90, z: 0 }], hw: 3, tags: { highway: 'residential' }, walk: { left: true, right: true } }, buildings = []; let id = 1; for (let x = -80; x < 78; x += 13) for (const s of [-1, 1]) buildings.push({ id: id++ * 7919, h: 6.6, kind: 'house', pts: [[x, s > 0 ? 8 : -16], [x + 9, s > 0 ? 8 : -16], [x + 9, s > 0 ? 16 : -8], [x, s > 0 ? 16 : -8]].map(([x, z]) => ({ x, z })) });
  const Y = frontYards({ buildings, roads: [road], climate: 'japan' }), of = (t) => Y.filter((q) => q.t === t), A = of('aircon'), P = of('pots'); assert.ok(A.length >= 8 && P.length >= 8, `${A.length} ${P.length}`);
  for (const q of [...A, ...P]) { const C = corners(q); assert.ok(C.every((p) => Math.abs(p.z) > 3.3)); assert.ok(buildings.some((b) => { const x0 = b.pts[0].x, z0 = Math.min(b.pts[0].z, b.pts[2].z); return Math.min(Math.abs(q.x - x0), Math.abs(q.x - x0 - 9), Math.abs(q.z - z0), Math.abs(q.z - z0 - 8)) < KIT[q.t].d / 2 + 0.06; }), 'at a wall'); assert.ok(buildings.every((b) => !C.every((p) => p.x > b.pts[0].x && p.x < b.pts[1].x && Math.abs(p.z) > 8 && Math.abs(p.z) < 16)), 'outside'); }
  for (const a of [...A, ...P]) for (const b of Y) if (a !== b && !['path'].includes(b.t)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.5, `${a.t} in ${b.t}`);
  for (const c of ['asia', 'mixed', 'bali']) assert.ok(!YARDS[c].walls); for (const t of ['pots', 'aircon']) for (const k of [0.05, 0.4, 0.95]) { const M = [dressMeshes([{ t, x: 0, z: 0, yaw: 0, k }], () => 0)].flat(); let w = 0; for (const m of M) { const p = (m.geometry || m).attributes; if (p) for (let i = 0; i < p.position.count; i++) { w = Math.max(w, Math.abs(p.position.getX(i))); assert.ok(p.position.getZ(i) > -KIT[t].d / 2 - 0.12); } } assert.ok(w > KIT[t].w * 0.35 && w < KIT[t].w / 2 + 0.12, `${t} ${w}`); }
});

const R = (pts, highway, hw, tags = {}) => ({ pts: pts.map(([x, z]) => ({ x, z })), hw, tags: { highway, ...tags } });
test('who has to stop: whoever comes out on the bigger street, on the left half, before the junction; nobody at lights, nor where nobody comes from', () => {
  const T = [R([[-60, 0], [60, 0]], 'residential', 2.6), R([[0, 0], [0, 60]], 'residential', 2.4)], js = junctions(T), M = stopsOf(T, js); assert.equal(M.length, 1); const q = M[0]; assert.ok(q.z > 2.6 && q.z < 6.5, `${q.z} m from the middle`);
  // they come from +z toward the junction: their left is at -x … seen going to -z, left is -x
  assert.ok(q.x < -0.3 && q.x > -2.4, `${q.x}`); assert.ok(q.text && q.text.z > q.z + LENGTH && q.text.dz < -0.99 && Math.abs(q.text.x - q.x) < 0.01); assert.ok(Math.abs(q.x) + q.wide / 2 < 2.4, 'on the asphalt');
  assert.ok(stopsOf(T, js, { left: false })[0].x > 0.3); assert.equal(stopsOf(T, js, { signals: [{ jx: js[0].x, jz: js[0].z }] }).length, 0);
  const cross = [R([[-60, 0], [60, 0]], 'tertiary', 4), R([[0, -60], [0, 60]], 'residential', 2.4)], C = stopsOf(cross, junctions(cross)); assert.equal(C.length, 2); assert.ok(C.every((q) => Math.abs(q.x) < 2.4 && Math.abs(q.z) > 4)); assert.ok(C[0].x * C[1].x < 0, 'each on its own left');
  const out = [T[0], R([[0, 0], [0, 60]], 'residential', 2.4, { oneway: 'yes' })], into = [T[0], R([[0, 0], [0, 60]], 'residential', 2.4, { oneway: '-1' })]; assert.equal(stopsOf(out, junctions(out)).length, 0); const w = stopsOf(into, junctions(into)); assert.equal(w.length, 1); assert.ok(Math.abs(w[0].x) < 0.01 && w[0].wide > 4);
  const short = [T[0], R([[0, 0], [0, 11]], 'residential', 2.4)], s = stopsOf(short, junctions(short)); assert.ok(s.length === 1 && s[0].text === null, 'no room for the writing, still a line'); const big = [T[0], R([[0, 0], [0, 60]], 'service', 2)]; assert.equal(stopsOf(big, junctions(big)).length, 0);
  // and the cars do stop there, and nowhere else
  const far = [R([[-500, 0], [500, 0]], 'residential', 2.6), R([[0, 0], [0, 500]], 'residential', 2.4)], arcs = roadNet(far, { left: true, signs: stopsOf(far, junctions(far)).map((q) => ({ x: q.x, z: q.z, fx: q.dx, fz: q.dz })) }).arcs.filter((a) => a.stop); assert.equal(arcs.length, 1); assert.ok(arcs[0].end.dz < -0.99 && arcs[0].end.x < 0);
});

test('the writing: three letters, the first the farthest, in its own width, all facing up', () => {
  for (const k of [1, 0.7]) { const S = tomareStrokes(k), t = signTriangles(S, { x: 0, z: 0 }, 0, -1); let x = 0, near = 0, far = 0; for (const [u, v] of t) { x = Math.max(x, Math.abs(u)); near = Math.max(near, v); far = Math.min(far, v); } assert.ok(x <= TOMARE.wide * k / 2 + TOMARE.stroke && x > TOMARE.wide * k * 0.4); assert.ok(Math.abs(-far - LENGTH) < 0.15 && near < 0.15, `${near} ${far}`);
    for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [t[i], t[i + 1], t[i + 2]]; assert.ok((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > -1e-9); } }
  const S = tomareStrokes(), long = (L) => Math.max(...L.map(([, a, , b]) => Math.max(a, b))) * 1.7; assert.ok(long(S.slice(0, 4)) > long(S.slice(4, 13)) + 1.5 && long(S.slice(4, 13)) > long(S.slice(13)) + 1.5);
});
