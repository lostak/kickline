// The high walls round yards in Rio, Accra or Mumbai: closed at the path and at the drive by iron gates, joined to the neighbor's, nothing across the way
import test from 'node:test';
import assert from 'node:assert/strict';
import { frontYards, YARDS } from '../src/gardens.js';
import { KIT, corners, dressSolids } from '../src/dressing.js';
import { dressMeshes } from '../src/dressview.js';
import { SIDEWALK_W } from '../src/streets.js';

const HW = 3.5, road = { pts: [{ x: -90, z: 0 }, { x: 90, z: 0 }], hw: HW, tags: { highway: 'residential' }, walk: { left: true, right: true } };
// houses 11 m wide, 4 m apart; every third has a drive in front of its last 3 m
const row = (climate, { drives = false, back = 8, seed = 7919 } = {}) => {
  const buildings = [], cuts = [[]]; let id = 1;
  for (let x = -80; x < 68; x += 15) for (const s of [-1, 1]) {
    const z0 = s * (HW + back), z1 = z0 + s * 9; if (drives && id % 3 === 0) cuts[0].push([x + 90 + 7.6, x + 90 + 10.6, s]);
    buildings.push({ id: id++ * seed, h: 3.6, kind: 'house', pts: [{ x, z: Math.min(z0, z1) }, { x: x + 11, z: Math.min(z0, z1) }, { x: x + 11, z: Math.max(z0, z1) }, { x, z: Math.max(z0, z1) }] });
  }
  return { buildings, cuts, yards: frontYards({ buildings, roads: [road], cuts, climate }) };
};
const span = (q) => { const X = corners(q).map((p) => p.x); return [Math.min(...X), Math.max(...X)]; };
const HOT = ['tropic', 'africa', 'isles'];

test('hot cities have them, most in Rio; nowhere else', () => {
  const share = (c) => { let n = 0, all = 0; for (let seed = 7919; seed < 9000; seed += 37) { const { yards, buildings } = row(c, { seed }); all += buildings.length; n += new Set(yards.filter((q) => q.t === 'muro').map((q) => `${Math.floor((q.x + 82) / 15)},${Math.sign(q.z)}`)).size; } return n / all; };
  assert.ok(share('tropic') > 0.4 && share('tropic') < 0.8, `${share('tropic')}`); assert.ok(share('africa') > 0.3, `${share('africa')}`); assert.ok(share('isles') > 0.1 && share('isles') < share('tropic'), `${share('isles')}`);
  for (const c of Object.keys(YARDS)) if (!HOT.includes(c)) assert.ok(!row(c).yards.some((q) => q.t === 'muro' || q.t === 'portao'), c);
});

test('a walled front is closed from end to end: wall, gate at the path, gate at the drive, and nothing overlaps', () => {
  let fronts = 0, wide = 0;
  for (const climate of HOT) for (const drives of [false, true]) {
    const { yards, buildings, cuts } = row(climate, { drives });
    for (const b of buildings) {
      const s = Math.sign(b.pts[0].z), x0 = b.pts[0].x, mine = yards.filter((q) => !q.side && ['muro', 'portao'].includes(q.t) && Math.sign(q.z) === s && q.x > x0 - 2.1 && q.x < x0 + 13.1).map((q) => [q, ...span(q)]).sort((p, q) => p[1] - q[1]); if (!mine.some(([q]) => q.t === 'muro')) continue; fronts++;
      for (let i = 1; i < mine.length; i++) { const gap = mine[i][1] - mine[i - 1][2]; assert.ok(gap > -0.001 && gap < 0.03, `${climate}: ${gap.toFixed(3)} m between ${mine[i - 1][0].t} and ${mine[i][0].t}`); }
      // it meets the neighbor's halfway
      assert.ok(Math.abs(mine[0][1] - (x0 - 2)) < 0.1 || x0 < -79, `begins at ${mine[0][1] - x0}`); assert.ok(Math.abs(mine[mine.length - 1][2] - (x0 + 13)) < 0.1 || x0 > 65, `ends at ${mine[mine.length - 1][2] - x0}`);
      // and turns the corner to the front of the house, once between two yards
      if (!drives && x0 > -79 && x0 < 65) for (const x of [mine[0][1], mine[mine.length - 1][2]]) { const back = yards.filter((q) => q.side && Math.sign(q.z) === s && Math.abs(q.x - x) < 0.25); assert.ok(back.length >= 1, `${climate}: an open corner at ${x - x0}`); const Z = back.flatMap((q) => corners(q).map((p) => Math.abs(p.z))); assert.ok(Math.max(...Z) <= HW + 8 + 0.05 && Math.max(...Z) > HW + 7.8, `back to ${Math.max(...Z)}`); assert.ok(back.reduce((l, q) => l + q.w, 0) < 8, 'once'); }
      const gates = mine.filter(([q]) => q.t === 'portao'); assert.ok(gates.length >= 1, 'a gate');
      for (const [c0, c1, sd] of cuts[0]) if (sd === s && c0 - 90 > x0 && c1 - 90 < x0 + 11) { const g = gates.find(([, a, c]) => a < c0 - 90 && c > c1 - 90); assert.ok(g, 'a gate as wide as the drive'); wide++; assert.ok(!mine.some(([q, a, c]) => q.t === 'muro' && c > c0 - 90 && a < c1 - 90), 'no wall across the drive'); }
      for (const [q] of mine) for (const p of corners(q)) assert.ok(Math.abs(p.z) > HW + SIDEWALK_W - 0.01, `${q.t} on the sidewalk`);
    }
  }
  assert.ok(fronts > 40 && wide >= 6, `${fronts} fronts, ${wide} drives`);
});

test('drawn inside what you bump into, taller than you, no light through the joints, and solid', () => {
  for (const t of ['muro', 'portao']) for (const w of [0.6, 1.588, 2.9, 4.2]) for (const k of [0.05, 0.2, 0.4, 0.6, 0.9]) {
    const q = { t, x: 0, z: 0, yaw: 0, k, w, col: [0.5, 0.4, 0.3] }; let hi = 0, wide = 0, n = 0;
    for (const m of [dressMeshes([q], () => 0)].flat()) { const g = m.geometry || m, P = g.attributes ? g.attributes.position.array : g.pos; if (!P) continue; for (let i = 0; i < P.length; i += 3) { n++; hi = Math.max(hi, P[i + 1]); wide = Math.max(wide, Math.abs(P[i])); assert.ok(Math.abs(P[i + 2]) <= KIT[t].d / 2 + 0.001 && P[i + 1] > -0.05, `${t} ${P[i + 2]}`); } }
    assert.ok(n > 30 && hi > 1.95 && hi <= KIT[t].h + 0.001, `${t}: ${hi} m`); assert.ok(wide >= w / 2 - 0.001 && wide <= w / 2 + 0.02, `${t}: ${wide * 2} for ${w}`); if (t === 'muro') assert.ok(wide * 2 >= w + 0.012);
    assert.ok(dressSolids([q]).features.length >= 1, `${t} can be ridden through`);
  }
});
