// The gap hunt (src/gaps.js): every named gap can be cleared, only by clearing it, and the book keeps what you found
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { CITY_GAPS, GAPS, arcOf, GAP_MAPS, cleared, gapAt, gapTotal, joined, standing } from '../src/gaps.js';
import { LINES, RUNUPS } from '../src/gaplines.js'; import { TAKES } from './fixtures/gaptakes.js'; import { jumps } from './gapbot.js'; import { place } from './circuitbot.js';
import { gapCard, gapList, gapSays } from '../src/gapui.js'; import { Progress, mergeProgress, ACHIEVEMENTS } from '../src/progress.js'; import { MADE } from '../src/made.js'; import { buildSpots } from '../src/world.js';
const all = GAP_MAPS.flatMap((m) => GAPS[m].map((q) => [m, q]));

test('every gap of every built-in map has been cleared on the real physics, from where the hunt starts you', () => {
  assert.deepEqual([...GAP_MAPS].sort(), [...buildSpots(), ...MADE].map((s) => s.id).filter((id) => !id.startsWith('town-')).sort(), 'every map built by hand has gaps, and only those (a made-up town is another one each time)');
  for (const [m, q] of all) {
    const k = TAKES[m][q.id], j = jumps(m, k).find((v) => v.ids.includes(q.id)); assert.ok(j, `${m}/${q.id}: nobody can clear it`); if (q.grind) assert.ok(j.grind, `${m}/${q.id} ends in a grind`);
    const l = LINES[m][q.id]; [j.a.x, j.a.y, j.a.z, j.b.x, j.b.y, j.b.z, j.top].forEach((v, i) => assert.ok(Math.abs(v - l[i]) < 0.06, `${m}/${q.id}: the line drawn is the jump (node scripts/gap-lines.mjs)`));
    const u = RUNUPS[m][q.id]; assert.deepEqual([u.x, u.z, u.yaw, u.speed], k.slice(0, 4)); assert.ok(place(m).world.height(u.x, u.z) > -12 || ['fogline', 'dryfork'].includes(m));
  }
});
test('each has a name of its own on its map, a hint, fair points, and zones that are apart', () => {
  for (const m of GAP_MAPS) { assert.ok(GAPS[m].length >= 2, m); for (const key of ['id', 'name', 'hint']) assert.equal(new Set(GAPS[m].map((q) => q[key])).size, GAPS[m].length, `${m} ${key}`); }
  assert.equal(new Set(all.map(([m, q]) => m + q.name)).size, gapTotal()); assert.ok(gapTotal() >= 55);
  for (const [m, q] of all) { assert.ok(q.points >= 500 && q.points <= 3500 && q.points % 100 === 0, q.name); assert.ok(!/[<>&"]/.test(q.name + q.hint)); for (const z of [q.from, q.to]) assert.ok(z[0] < z[1] && z[2] < z[3] && (z[5] == null || z[4] < z[5]), q.name); const l = LINES[m][q.id]; assert.ok(Math.hypot(l[3] - l[0], l[5] - l[2]) > 0.35 && l[6] >= l[1] - 0.01, q.name); }
});
test('rolling about, or a hop on the spot, clears nothing; the other way round only where it says so', () => {
  for (const [m, q] of all) { const l = LINES[m][q.id], a = { x: l[0], y: l[1], z: l[2] }, b = { x: l[3], y: l[4], z: l[5] }, has = (p, r, g = true) => cleared([m], p, r, g).some((v) => v.id === q.id);
    assert.ok(has(a, b), q.name); if (!q.grind) assert.ok(!has(a, { ...a, x: a.x + 0.3 }), `${m}/${q.name}: a hop`); if (q.grind) assert.ok(!has(a, b, false), `${q.name}: landed beside it`); if (q.back) assert.ok(has(b, a), `${q.name}: backwards`); else if (!q.grind) assert.ok(!has(b, a), `${q.name}: backwards`); assert.deepEqual(cleared([], a, b, true), []); }
  const five = LINES['harbor-plaza'].five, a = { x: five[0], y: five[1], z: five[2] }, b = { x: five[3], y: five[4], z: five[5] }; assert.ok(cleared(CITY_GAPS, a, b).some((q) => q.map === 'harbor-plaza' && q.id === 'five' && q.points === 600)); assert.ok(!CITY_GAPS.includes('fogline') && !CITY_GAPS.includes('lanternward') && CITY_GAPS.length === GAP_MAPS.length - 3);
});
test('the book: found once, kept for good, joined with the one on your other device; rubbish stays out', () => {
  const P = new Progress(); assert.equal(P.stat('gaps'), 0); const xp = P.xp; assert.equal(P.gap('rooftops', 'alley-one'), true); assert.ok(P.xp >= xp + 80); assert.equal(P.gap('rooftops', 'alley-one'), false); assert.equal(P.gap('rooftops', 'nope'), false); assert.equal(P.gap('nowhere', 'five'), false); assert.equal(P.stat('gaps'), 1);
  const o = new Progress(); o.gap('rooftops', 'bank'); o.gap('dryfork', 'wash'); const both = mergeProgress(P.d, { ...o.d, gaps: { ...o.d.gaps, junk: ['x'], spillway: ['no', 'late'] } }); assert.deepEqual(both.gaps, { spillway: ['late'], rooftops: ['alley-one', 'bank'], dryfork: ['wash'] }); assert.deepEqual(mergeProgress({ ...P.d, gaps: undefined }, o.d).gaps, o.d.gaps); assert.deepEqual(joined({ rooftops: 'alley-one' }, null || {}), {});
  for (const [m, q] of all) P.gap(m, q.id); const S = standing(P.d.gaps); assert.equal(S.found, gapTotal()); assert.equal(S.next('rooftops'), null); assert.equal(standing({}).next('rooftops').id, 'alley-one');
  const A = ACHIEVEMENTS.filter((a) => a.id.startsWith('gaps-')); assert.equal(A.length, 3); assert.equal(Math.max(...A.map((a) => a.goal ?? a.n ?? a.need ?? gapTotal())), gapTotal());
});
test('what you read: names only once found, a hint and a way there before', () => {
  const S = standing({ 'harbor-plaza': ['five'] }), html = gapList(S, (m) => m); assert.ok(html.includes('The Five') && !html.includes('Over the Table') && html.includes(gapAt('harbor-plaza', 'table').hint)); assert.equal(html.split('data-gap=').length - 1, gapTotal()); assert.ok(html.includes('harbor-plaza · 1 of 6')); assert.ok(gapCard(S).includes(`1 of ${gapTotal()}`) && gapCard(standing()).includes('to find'));
  const q = { map: 'harbor-plaza', ...gapAt('harbor-plaza', 'five') }; assert.equal(gapSays(q, S, true), 'New gap: The Five · 1 of 6 here'); assert.equal(gapSays(q, S, false), 'The Five +600'); assert.ok(/Every gap on this map/.test(gapSays(q, standing({ 'harbor-plaza': GAPS['harbor-plaza'].map((v) => v.id) }), true))); assert.ok(/last gap/.test(gapSays(q, standing(Object.fromEntries(GAP_MAPS.map((m) => [m, GAPS[m].map((v) => v.id)]))), true)));
  assert.ok(/id="gapCard"/.test(readFileSync(new URL('../index.html', import.meta.url), 'utf8')));
});
test('the line in the air goes from one end to the other, over the top', () => {
  for (const [m, q] of all) { const l = LINES[m][q.id], P = arcOf(l), e = P[P.length - 1]; assert.ok(Math.hypot(P[0][0] - l[0], P[0][2] - l[2]) < 1e-9 && Math.abs(P[0][1] - l[1] - 0.3) < 0.02, q.name); assert.ok(Math.hypot(e[0] - l[3], e[2] - l[5]) < 1e-9 && Math.abs(e[1] - l[4] - 0.3) < 0.02, q.name); assert.ok(P.every((p) => p.every(Number.isFinite)) && Math.max(...P.map((p) => p[1])) <= Math.max(l[6], l[1], l[4]) + 0.56); }
});

test('on the map you tap, every gap of the place lies where its jump was ridden, and only the ones in your book have their name', async () => {
  const { gapsOnMap } = await import('../src/gapui.js'), { LINES: L } = await import('../src/gaplines.js'), M = Object.keys(GAPS), all = gapsOnMap(M, L, { rooftops: ['alley-one'] });
  assert.equal(all.length, gapTotal()); assert.deepEqual(all.filter((q) => q.found).map((q) => q.id), ['alley-one']);
  for (const m of M) { const here = gapsOnMap([m], L); assert.equal(here.length, GAPS[m].length); for (const q of here) { const l = L[m][q.id], far = Math.hypot(q.to[0] - q.from[0], q.to[1] - q.from[1]); assert.deepEqual([...q.from, ...q.to], [l[0], l[2], l[3], l[5]]); assert.ok(far > 1 && far < 60, `${q.id} ${far}`); } }
  assert.deepEqual(gapsOnMap(['nowhere'].filter((m) => GAPS[m]), L), []);
});
