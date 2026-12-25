// Chapter Eleven, High Water (src/story/chapter11.js and towns.js, src/flood.js and river.js): a third town on the 24. Everybody in Dry
// Fork stands where there is room, every ride there can be done by a plain rider with the game's own physics and isn't given
// away, the river that comes after you is where it is drawn, reaches as far up the banks as it is deep, and can be outrun.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDry, DRY, riverD, riverX, rivers, toBank } from '../src/drytown.js';
import { washHeight } from '../src/world.js';
import { createSkater, step, emptyInput, wrapAngle } from '../src/physics.js';
import { HILL } from '../src/hill.js';
import { Run, StoryLog, cleanSave, inZone, lineOf, medalFor, rivalTime, zoneAt } from '../src/story/engine.js';
import { BOOK, CAST, CHAPTERS, chapterOf } from '../src/story/book.js';
import { BORE, RUSH, depthAt, floodOn, reach, roarAt } from '../src/flood.js';
import { EASIER, tuned } from '../src/story/tune.js';
import { COACH, DRY_SPOTS, OVER, TOWNS, dryAt, dryMap, stopsFrom, townOf } from '../src/story/towns.js';
import { Been } from '../src/story/been.js';
import { roomAt, landing, facing } from '../src/teleport.js';
import { BUS } from '../src/bus.js';

const L = buildDry(), W = L.world; W.storySpots = DRY_SPOTS;
const C = CHAPTERS[10], order = C.missions.map((m) => m.id), ALL = [...C.missions, ...C.jobs], HERE = ALL.filter((m) => townOf(m) === 'dryfork'), M = (id) => ALL.find((m) => m.id === id), river = rivers()[0];
const H = (x, z) => W.height(x, z), onBus = (x, z, pad) => Math.abs(x - COACH.x) < BUS.wid / 2 + pad && Math.abs(z - COACH.z) < BUS.len / 2 + pad;

// Down the river through the rings: pushes, and slows for a bend on the street. { t, slams, z: [z every tenth of a second] } or null
function roll(start, pts, { max = 140 } = {}) {
  const s = createSkater(W, start), out = { t: 0, slams: 0, z: [] }; let k = 0, slide = false, n = 0;
  while (k < pts.length) {
    const [x, z, r = 4.5] = pts[k], d = Math.hypot(x - s.pos.x, z - s.pos.z), v = Math.hypot(s.vel.x, s.vel.z); if (d < r) { k++; continue; }
    const off = wrapAngle(Math.atan2(x - s.pos.x, z - s.pos.z) - (v > 0.8 ? Math.atan2(s.vel.x, s.vel.z) : s.yaw)), q = pts[k + 1], turn = q ? Math.abs(wrapAngle(Math.atan2(q[0] - x, q[1] - z) - Math.atan2(x - s.pos.x, z - s.pos.z))) : 0;
    const cap = turn > 0.9 && d < 14 ? 5.5 : 99, wob = s.hill ? s.hill.wob : 0; slide = wob > HILL.warn || (slide && wob > 0.03);
    const inp = { ...emptyInput(), steer: s.grounded ? Math.max(-1, Math.min(1, -off * 2.2)) : 0, ...(slide ? { slide: true } : v > cap ? { brake: true } : { push: Math.abs(off) < 0.7 || v < 2.5 }) };
    if (n++ % 12 === 0) out.z.push([out.t, s.pos.z]); for (const e of step(W, s, inp, 1 / 120)) if (e.type === 'bail') out.slams++; out.t += 1 / 120; if (out.t > max) return null;
  }
  return out;
}
const rides = new Map(), ride = (st) => { if (!rides.has(st)) rides.set(st, roll(st.start, st.pts)); return rides.get(st); };

test('everybody there has room, on level ground, clear of the bus and of each other', () => {
  const at = []; for (const [id, c] of Object.entries(CAST)) for (const [, p] of (c.there && c.there.dryfork) || []) if (!c.bus) at.push(['home', id, p]);
  for (const m of HERE) for (const q of [m.meet, m.place, ...m.stages.map((s) => s.place)]) for (const [id, p] of Object.entries(q || {})) at.push([m.id, id, p]); for (const [id, p] of Object.entries(C.ending.place)) at.push(['end', id, p]);
  assert.ok(at.length > 22);
  for (const [m, id, [x, z]] of at) { assert.ok(CAST[id], id); assert.ok(roomAt(W, x, z), `${m}: ${id} at ${x},${z}`); assert.ok(Math.abs(H(x, z) - dryAt(x, z)) < 0.3, `${m}: ${id} stands on something`); assert.ok(!onBus(x, z, 0.5), `${m}: ${id} in the bus`); for (const [a, b] of [[0.6, 0], [0, 0.6]]) assert.ok(Math.abs(H(x + a, z + b) - H(x - a, z - b)) < 0.25, `${m}: ${id} on a slope`); assert.ok((L.cars || []).every((c) => Math.hypot(c.x - x, c.z - z) > 1.6), `${m}: ${id} by a car`); }
  const alone = (o, w) => { const E = Object.entries(o); E.forEach(([a, p], i) => E.forEach(([b, q], j) => { if (i < j) assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) > 1.3, `${w}: ${a} on ${b}`); })); }; alone(C.ending.place, 'end'); alone(M('high-water').place, 'along');
  for (const id of ['odell', 'sol', 'juno', 'teo', 'bev']) { const [, [x, z]] = CAST[id].there.dryfork[0]; assert.ok(landing(W, x, z + 2.1, { reach: 3 }), id); }
  // nobody waits for the river inside it
  for (const [id, [x, z]] of Object.entries(M('high-water').place)) assert.ok(toBank(x, z) > 0.8, id);
});

test('the bus stands at the curb outside the hotel, and lets you off on the sidewalk by Bev', () => {
  for (let u = -1; u <= 1; u += 0.1) for (const v of [-1, 1]) assert.ok(Math.abs(H(COACH.x + v * BUS.wid / 2, COACH.z + u * BUS.len / 2)) < 0.05, 'all on the road');
  assert.ok(COACH.x - BUS.wid / 2 > -130 + 1.7 + 0.95, 'clear of the lane'); assert.ok((L.cars || []).every((c) => !onBus(c.x, c.z, 2)), 'nobody parked there');
  const o = TOWNS.dryfork.off, [bx, bz] = CAST.bev.there.dryfork[0][1]; assert.ok(roomAt(W, o.x, o.z) && !onBus(o.x, o.z, 1)); assert.ok(Math.hypot(o.x - bx, o.z - bz) < 7 && Math.hypot(o.x - bx, o.z - bz) > 4.4, 'near Bev, but not talking yet'); assert.equal(facing(W, o.x, o.z, o.yaw), o.yaw, 'room behind you for the camera');
});

test('the cameras are out in the open, all the way, and over the water', () => {
  for (const q of [...OVER.dryfork, ...C.ending.shots]) for (let i = 0; i <= 20; i++) { const v = q.a.map((c, k) => c + (q.b[k] - c) * i / 20), wet = q.water ? -riverD(v[2]) + q.water : -99; assert.ok(v[1] > Math.max(H(v[0], v[2]), wet) + 0.3, `${q.text} ${v}`); }
  for (const q of C.ending.shots) if (q.you) assert.ok(roomAt(W, q.you[0], q.you[1]) && toBank(q.you[0], q.you[1]) > 1, 'you are out of the river: ' + q.text);
});

test('every ring and everything to read is on open ground or up on the Spur, and nothing stands between one ring and the next', () => {
  for (const m of HERE) for (const st of m.stages) {
    for (const [x, z, , y] of [...(st.pts || []), ...(st.start ? [[st.start.x, st.start.z]] : [])]) { if (y !== undefined) assert.ok(Math.abs(W.height(x, z, false, y) - (y - 1)) < 0.1, `${m.id}: ring at ${x} on the deck`); else assert.ok(Math.abs(H(x, z) - dryAt(x, z)) < 0.3 || Math.abs(z - DRY.spur.z) < 5, `${m.id} ${x},${z}`); assert.ok(Math.hypot(x, z) < DRY.radius - 4); }
    for (const [x, z, y] of st.items || []) assert.ok(Math.abs(W.height(x, z, false, (y ?? -99) + 1) - (y ?? dryAt(x, z))) < 0.1, `${m.id}: to read at ${x},${z}`);
    if (!st.pts) continue; const p = [[st.start.x, st.start.z], ...st.pts]; let eye = H(...p[0]) + 1; for (let i = 1; i < p.length; i++) for (let k = 0; k <= 80; k++) { const x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k / 80, z = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k / 80, h = W.height(x, z, false, eye); assert.ok(h - eye + 1 < 2.2, `${m.id} ring ${i}: something at ${x.toFixed(1)},${z.toFixed(1)}`); eye = h + 1; }
  }
  assert.equal(new Set(M('three-zeros').stages[0].items.map(([x, z]) => zoneName(x, z))).size, 3, 'three different places');
});
const zoneName = (x, z) => TOWNS.dryfork.spotAt(W, { x, z }).id;

test('the rides: a plain rider makes them all with room, and none is given away', () => {
  for (const m of HERE) for (const st of m.stages) if ((st.type === 'gates' && st.time) || st.rival) {
    const r = ride(st), limit = st.time || rivalTime(lineOf(st), st.rival.v); assert.ok(r, m.id + ' got there'); const t = r.t + r.slams * (st.slip || 0); if (process.env.TIMES) console.log(m.id, t.toFixed(1), r.slams, limit.toFixed(1));
    assert.ok(t < limit * 0.94, `${m.id}: ${t.toFixed(1)} s of ${limit.toFixed(1)}`); assert.ok(t > limit * 0.25, `${m.id}: ${t.toFixed(1)} s of ${limit.toFixed(1)}`);
    if (m.medals) { assert.equal(m.medals[2], st.time); assert.notEqual(medalFor(m, t), 'bronze', `${m.id}: silver by plain riding (${t.toFixed(1)})`); assert.notEqual(medalFor(m, t), 'gold', `${m.id}: gold takes more (${t.toFixed(1)})`); assert.ok(m.medals[0] > r.t * 0.7, `${m.id}: gold within reach (${r.t.toFixed(1)})`); }
  }
});

test('the river comes after you: a plain rider stays in front of it, whoever stops does not, and it can be slowed down', () => {
  for (const id of ['high-water', 'job-topgate']) {
    const st = M(id).stages[0], r = ride(st); assert.ok(r && !r.slams, id); let front = st.flood.z0; const gap = r.z.map(([, z]) => { const g = z - front; front = floodOn(st.flood, front, z, 0.1); return g; }), least = Math.min(...gap), last = gap.at(-1); if (process.env.TIMES) console.log(id, 'least', least.toFixed(1), 'last', last.toFixed(1), 't', r.t.toFixed(1));
    assert.ok(least > 12, `${id}: ${least.toFixed(1)} m`); assert.ok(Math.max(...gap) < st.flood.near + 12, `${id}: always close enough to see (${Math.max(...gap).toFixed(1)} m)`); assert.ok(gap[0] < 40, 'close at the start');
    const q = new Run(M(id)); q.live = true; let got = null, t = 0; while (!got && t < 60) { got = q.tick(0.1, { x: st.start.x, y: -5, z: st.start.z }, W); t += 0.1; } assert.equal(got, 'fail'); assert.equal(q.why, 'wet'); assert.ok(Math.abs(t - (st.start.z - st.flood.z0) / st.flood.v) < 0.25);
    const soft = tuned(M(id), EASIER.max).stages[0]; assert.ok(soft.flood.v < st.flood.v * 0.6 && soft.flood.z0 === st.flood.z0); assert.ok(st.flood.z0 < st.start.z - 20);
  }
  assert.ok(M('job-topgate').stages[0].flood.v > M('high-water').stages[0].flood.v, 'quicker the second time');
});

test('the water: full behind the front, nothing before it, and up the banks exactly as far as it is deep', () => {
  assert.equal(depthAt(10, 10, 2), 0); assert.equal(depthAt(11, 10, 2), 0); assert.equal(depthAt(10 - BORE.rise, 10, 2), 2); assert.equal(depthAt(-900, 10, 2), 2); assert.ok(depthAt(10 - BORE.rise / 4, 10, 2) === 1, 'steep at first'); assert.equal(depthAt(0, Infinity, 2), 2);
  for (const z of [-150, 40, 200]) for (const deep of [0.3, 0.87, 1.5, 2.9]) { let u = 0; const X = riverX(z); while (washHeight(river, X + u, z) + riverD(z) < deep) u += 0.02; const r = reach(river, deep); assert.ok(Math.abs(u - r) < 0.7, `${deep} m deep at ${z}: ${u.toFixed(2)} and ${r.toFixed(2)}`); }      // (the river bends, so across it is a little more than square to it)
  assert.ok(Math.max(...C.ending.shots.map((q) => q.water || 0)) < DRY.fork.D, 'it stays below the ditch and the feet on the bank');
  assert.equal(floodOn({ v: 6, near: 40 }, 0, 40, 0.5), 3); assert.equal(floodOn({ v: 6, near: 40 }, 0, 41, 0.5), 3 * RUSH); assert.equal(roarAt(0), 1); assert.equal(roarAt(-20), 1); assert.equal(roarAt(200), 0); assert.ok(roarAt(30) > roarAt(60));
});

test('three towns on one line: where the 24 goes by now, and whose turn it is in which town', () => {
  const log = new StoryLog(BOOK, null), stops = (here) => stopsFrom(here, (id) => log.has(id)).map((t) => t.id); assert.deepEqual(stops('city'), []);
  for (const c of CHAPTERS.slice(0, 10)) for (const m of c.missions) log.finish(m.id); assert.deepEqual(stops('city'), ['fogline']); assert.deepEqual(stops('fogline'), ['city']); assert.equal(log.next().id, 'end-of-the-line'); assert.equal(log.home(CAST.odell), null);
  const towns = []; for (const id of order) { const m = log.next(), t = townOf(m); assert.equal(m.id, id); assert.equal(log.mark(m.giver, t), 'main'); for (const o of Object.keys(TOWNS)) if (o !== t) assert.notEqual(log.mark(m.giver, o), 'main'); if (towns.at(-1) !== t) towns.push(t); log.finish(id); assert.deepEqual(stops('city'), ['fogline', 'dryfork']); }
  assert.deepEqual(towns, ['city', 'dryfork']); assert.deepEqual(stops('dryfork'), ['city', 'fogline']); assert.ok(!log.next() || chapterOf(log.next().id) === CHAPTERS[11], 'then the next chapter'); assert.ok(M('end-of-the-line').off && TOWNS.dryfork.open === 'end-of-the-line');
  for (const id of ['juno', 'teo', 'bev']) for (const t of ['city', 'dryfork']) assert.ok(log.home(CAST[id], t), `${id} in ${t}`); assert.ok(log.home(CAST.juno, 'fogline') && log.home(CAST.hollis, 'fogline'), 'nobody over the bridge forgotten');
  const s = cleanSave({ town: 'dryfork', away: { dryfork: { pos: { x: 40, z: -120, yaw: 1 }, been: 'AAAA' }, fogline: { pos: { x: 1, z: 2, yaw: 0 } } }, active: { id: 'three-zeros', stage: 1 } }, BOOK); assert.equal(s.town, 'dryfork'); assert.deepEqual(s.active, { id: 'three-zeros', stage: 1 }); assert.deepEqual(Object.keys(s.away), ['dryfork', 'fogline']); assert.deepEqual(cleanSave(JSON.parse(JSON.stringify(s)), BOOK), s);
});

test('the map: its streets by name, once each, the river, and the places in it', () => {
  const P = dryMap(), T = TOWNS.dryfork, shown = P.roads.filter((r) => !T.unnamed.includes(r.id)).map((r) => r.name); assert.equal(new Set(shown).size, shown.length); for (const q of [...DRY.avenues, ...DRY.streets, DRY.spur]) assert.ok(shown.includes(q.name), q.name); assert.equal(P.rivers.length, 2); assert.ok(P.rivers[0].hw > 14 && P.buildings.every((b) => b.sx > 3 && b.sz > 3));
  const been = new Been('', T.half); T.seen.forEach((p, i) => i && been.line(T.seen[i - 1], p)); assert.ok(been.has(...CAST.bev.there.dryfork[0][1])); assert.ok(!been.has(...CAST.odell.there.dryfork[0][1]), 'the river is for you to find');
  for (const s of DRY_SPOTS) { assert.ok(roomAt(W, s.start.x, s.start.z), s.id); assert.ok(inZone(W, s.id, s.start) && zoneAt(W, s.id) === s, s.id); }
  assert.equal(dryAt(riverX(20), 20), -riverD(20)); assert.equal(dryAt(-130, 0), 0); assert.ok(H(TOWNS.dryfork.props[0].x - 1.2, 72) < -6, 'the gauge has its foot in the river');
});
