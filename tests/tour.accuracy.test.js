// The World Tour (src/tour.js): every real park of the game is a stop, its jump can be made on the real physics from where the tour starts you,
// only by making it, whichever way the park's frame is turned; and the passport keeps every stamp with its first day, on every device.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { STOPS, TOTAL, cleared, joined, partsOf, standing, stopOf, tourAt, under } from '../src/tour.js';
import { LINES } from '../src/tourlines.js'; import { TAKES } from './fixtures/tourtakes.js'; import { parkOf, ride } from './tourbot.js';
import { PLACES } from '../src/tracings.js'; import { tracedAt } from '../src/traced.js'; import { PARKS } from '../src/packlist.js'; import { featured } from '../src/featured.js'; import { makeFrame } from '../src/geo.js';
import { passHTML, stampDay, stampSVG, stampSlip, tourCard } from '../src/tourui.js'; import { ACHIEVEMENTS, GEAR, Progress, freshProgress, mergeProgress } from '../src/progress.js';
const ids = STOPS.map((q) => q.id), traced = (id) => PLACES.find((p) => p.id === id), spot = (l, i) => ({ x: l[i], y: l[i + 1], z: l[i + 2] });

test('every real park is a stop, once, with a name and a hint of its own, and its parts are parts of that park', () => {
  assert.deepEqual([...ids].sort(), [...PARKS].sort()); assert.deepEqual([...ids].sort(), PLACES.map((p) => p.id).sort()); assert.equal(TOTAL, PARKS.length); assert.ok(TOTAL >= 38);
  assert.equal(new Set(STOPS.map((q) => q.name)).size, TOTAL); assert.equal(new Set(STOPS.map((q) => q.place)).size, TOTAL);
  for (const q of STOPS) {
    assert.ok(featured(q.id), q.id); assert.ok(!/[<>&"]/.test(q.name + q.hint + q.place), q.id); assert.ok(q.hint.length <= 60, `${q.id}: a hint fits its line`); assert.ok(q.over || (q.from && q.to), q.id);
    const P = partsOf(traced(q.id)); for (const n of [q.over, q.from, q.to]) if (n && n !== 'flat') assert.ok(P.has(n), `${q.id} has no ${n}`);
  }
});
test('every jump has been made on the real physics in the real park, from where the tour starts you, and the line drawn is that jump', () => {
  for (const q of STOPS) {
    const j = ride(q.id, TAKES[q.id]); assert.ok(j, `${q.id}: nobody can make it`);
    const T = parkOf(q.id).T, L = LINES[q.id], l = T.line(L.line); assert.deepEqual([L.from.x, L.from.z, L.from.yaw, L.from.speed], TAKES[q.id].slice(0, 4));
    for (const [v, w] of [[l[0], j.a.x], [l[1], j.a.y], [l[2], j.a.z], [l[3], j.b.x], [l[4], j.b.y], [l[5], j.b.z], [l[6], j.top]]) assert.ok(Math.abs(v - w) < 0.12, `${q.id}: the line drawn is the jump (node scripts/tour-lines.mjs): ${v}, ${w}`);
    assert.ok(Math.hypot(l[3] - l[0], l[5] - l[2]) >= q.min, q.id);
  }
});
test('a jump counts the same whichever way the park is turned, and not in another park', () => {
  for (const q of STOPS) {
    const p = traced(q.id), L = LINES[q.id].line; for (const rot of [0, 0.9, -2.3]) {
      const f = makeFrame(p.at[0] + 0.0001, p.at[1] - 0.0002, rot), T = tourAt(q.id, f); assert.ok(T, q.id); const l = T.line(L); assert.ok(T.hit(spot(l, 0), spot(l, 3)), `${q.id} at ${rot}`);
      const a = T.from({ x: 3, z: -4, yaw: 0.5, speed: 2 }), at = tracedAt(f).put(3, -4), to = tracedAt(f).put(3 + Math.sin(0.5), -4 + Math.cos(0.5)); assert.ok(Math.hypot(a.x - at.x, a.z - at.z) < 1e-9); assert.ok(Math.hypot(Math.sin(a.yaw) - (to.x - at.x), Math.cos(a.yaw) - (to.z - at.z)) < 0.02, `${q.id}: the run-up looks the same way`);
    }
    assert.equal(tourAt(q.id, makeFrame(0, 0, 0)), null); assert.equal(tourAt(q.id === 'venice' ? 'kona' : 'venice', makeFrame(p.at[0], p.at[1], 0)), null);
  }
  assert.equal(tourAt('burnside', makeFrame(45.5, -122.6, 0)), null); assert.equal(tourAt('venice', null), null);
});
test('a hop, half of it, or the same height from the ground is not the jump', () => {
  for (const q of STOPS) {
    const P = partsOf(traced(q.id)), l = LINES[q.id].line, a = spot(l, 0), b = spot(l, 3), part = (u) => ({ x: a.x + (b.x - a.x) * u, y: a.y, z: a.z + (b.z - a.z) * u });
    assert.ok(cleared(q, P, a, b), q.id); assert.ok(!cleared(q, P, a, { ...a, x: a.x + 0.3 }), `${q.id}: a hop`); assert.ok(!cleared(q, P, b, b), `${q.id}: standing there`);
    if (q.over) { const u = [...Array(99)].map((_, i) => (i + 1) / 100).find((v) => P.at(part(v).x, part(v).z) === q.over); assert.ok(u, q.id); assert.ok(!cleared(q, P, a, part(u)), `${q.id}: landed on it`); if (!q.from) assert.ok(!cleared(q, P, part(u), b), `${q.id}: left from it`); assert.ok(under(P, q.over, a, b) >= q.min); }
    if (q.high) assert.ok(!cleared(q, P, { ...a, y: q.high - 0.1 }, b) && a.y >= q.high, `${q.id}: from the top`);
    if (q.from && q.from !== q.to) assert.ok(!cleared(q, P, b, a), `${q.id}: the other way`);
  }
  // how much of a part is under you: a deck of Amman's, straight across it
  const P = partsOf(traced('7hills')), xs = []; for (let x = -12; x < 16; x += 0.05) if (P.at(x, 2) === 'deck0') xs.push(x); const wide = xs[xs.length - 1] - xs[0]; assert.ok(Math.abs(under(P, 'deck0', { x: -12, z: 2 }, { x: 16, z: 2 }) - wide) < 0.15); assert.equal(under(P, 'deck0', { x: -12, z: 40 }, { x: 16, z: 40 }), 0);
});
test('the passport: a stamp once, with its first day, joined with the one on your other device; rubbish stays out', () => {
  const p = new Progress(), xp = p.xp; assert.equal(p.stat('stamps'), 0); assert.equal(p.stamp('venice', '2027-01-02'), true); assert.equal(p.xp, xp + 150); assert.equal(p.stamp('venice', '2027-01-05'), false); assert.equal(p.xp, xp + 150); assert.equal(p.d.tour.venice, '2027-01-02');
  for (const [id, d] of [['burnside', '2027-01-02'], ['denver', 'today'], ['denver', undefined]]) assert.equal(p.stamp(id, d), false); assert.equal(p.stat('stamps'), 1);
  const o = new Progress(); o.stamp('venice', '2026-12-30'); o.stamp('bondi', '2027-01-03'); const m = mergeProgress(p.d, { ...o.d, tour: { ...o.d.tour, moon: '2027-01-01', kona: 7, livi: '<b>' } }); assert.deepEqual(m.tour, { venice: '2026-12-30', bondi: '2027-01-03' }); assert.deepEqual(mergeProgress(o.d, p.d).tour, m.tour, 'either way round');
  const old = freshProgress(); delete old.tour; assert.deepEqual(mergeProgress(old, m).tour, m.tour, 'progress saved before there was a tour'); assert.deepEqual(joined(null, undefined), {});
  let S = standing(m.tour); assert.deepEqual([S.got, S.total, S.next.id, S.day('bondi'), S.day('kona')], [2, TOTAL, 'stoner', '2027-01-03', '']);
  for (const id of ids) p.stamp(id, '2027-02-01'); S = standing(p.d.tour); assert.deepEqual([S.got, S.next], [TOTAL, null]);
  const A = ACHIEVEMENTS.filter((a) => a.id.startsWith('tour-')); assert.equal(A.length, 3); p.check(); for (const a of A) assert.ok(p.has(a.id), a.id); for (const g of ['deck-passport', 'wheels-jetlag']) { assert.ok(p.unlocked(GEAR.find((x) => x.id === g)), g); assert.ok(!new Progress().unlocked(GEAR.find((x) => x.id === g))); }
});
test('what you read: the next stop, a stamp with its day for what you have, a hint for what you have not', () => {
  const S = standing({ venice: '2027-01-02', bondi: '2026-12-09' }), html = passHTML(S, (id) => featured(id).name, (id) => (id === 'venice' ? 2 : 0)); assert.equal(html.split('data-stamp=').length - 1, TOTAL); assert.equal(html.split('<svg').length - 1, 2); assert.ok(html.includes('02 JAN 2027') && html.includes('09 DEC 2026') && html.includes('★★☆')); assert.equal(html.split(' next"').length - 1, 1);
  assert.ok(html.includes(stopOf('kona').hint) && !html.includes(stopOf('venice').hint)); assert.ok(tourCard(S).includes('West LA') && tourCard(S).includes(`2 of ${TOTAL}`) && tourCard(S).includes('data-stamp="stoner"')); assert.ok(tourCard(standing()).includes('Start the tour')); assert.ok(!tourCard(standing(Object.fromEntries(ids.map((id) => [id, '2027-01-02'])))).includes('data-stamp'));
  assert.equal(stampDay('2027-11-30'), '30 NOV 2027'); assert.equal(stampDay('x'), ''); assert.equal(stampSVG('moon', '2027-01-01'), ''); for (const id of ids) { const v = stampSVG(id, '2027-01-02'); assert.ok(v.split('<path').length > 2 && !/NaN|undefined/.test(v), id); }
  const slip = stampSlip(stopOf('venice'), S, '2027-01-02'); assert.match(slip, new RegExp(`Venice Beach · 2 of ${TOTAL}`)); assert.ok(slip.includes('02 JAN 2027') && slip.includes(`data-stamp="${S.next.id}">Next stop: ${S.next.place}<`), slip.slice(-200)); assert.match(stampSlip(stopOf('venice'), { got: TOTAL }, '2027-01-02'), new RegExp(`All ${TOTAL} stamps.*data-pass`));
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8'); for (const id of ['tourCard', 'passport', 'passList', 'tTour']) assert.ok(page.includes(`id="${id}"`), id);
});
