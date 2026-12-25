// Chapter Ten, Seven Corners (src/story/chapter10.js, towns.js): two towns and a bus between them. Everybody in Fogline Heights
// stands where there is room, every ride there can be done by a plain rider with the game's own physics and isn't given away,
// the hill really does throw you three times, and a save knows which town you are in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTown, TOWN } from '../src/hilltown.js';
import { createCity } from '../src/citystreets.js';
import { createSkater, step, emptyInput, wrapAngle } from '../src/physics.js';
import { HILL } from '../src/hill.js';
import { Run, StoryLog, cleanSave, inZone, lineOf, medalFor, rivalAt, rivalTime, zoneAt } from '../src/story/engine.js';
import { BOOK, CAST, CHAPTERS } from '../src/story/book.js';
import { BRIDGE_OPEN, FOG_SPOTS, FRONT, OVER, TOWNS, foglinePlan, hillAt, townOf } from '../src/story/towns.js';
import { Been } from '../src/story/been.js';
import { roomAt, landing, facing } from '../src/teleport.js';
import { BUS } from '../src/bus.js';

const L = buildTown(), W = L.world; W.storySpots = FOG_SPOTS;
const C = CHAPTERS[9], order = C.missions.map((m) => m.id), ALL = [...C.missions, ...C.jobs], FOG = ALL.filter((m) => townOf(m) === 'fogline'), M = (id) => ALL.find((m) => m.id === id);
const H = (x, z) => W.height(x, z), onBus = (x, z, pad) => Math.abs(x - FRONT.x) < BUS.len / 2 + pad && Math.abs(z - FRONT.z) < BUS.wid / 2 + pad;

// Down the streets through the rings: pushes and tucks, slows for a bend, slides when it shakes. { t, slams, hops } or null
function roll(start, pts, { top = 99, max = 90 } = {}) {
  const s = createSkater(W, start), out = { t: 0, slams: 0, hops: [], top: 0 }; let k = 0, slide = false;
  while (k < pts.length) {
    const [x, z, r = 4.5] = pts[k], d = Math.hypot(x - s.pos.x, z - s.pos.z), v = Math.hypot(s.vel.x, s.vel.z); if (d < r) { k++; continue; }
    const off = wrapAngle(Math.atan2(x - s.pos.x, z - s.pos.z) - (v > 0.8 ? Math.atan2(s.vel.x, s.vel.z) : s.yaw)), n = pts[k + 1], turn = n ? Math.abs(wrapAngle(Math.atan2(n[0] - x, n[1] - z) - Math.atan2(x - s.pos.x, z - s.pos.z))) : 0;
    const cap = Math.min(top, turn > 0.5 && d < 22 ? 6 : 99), wob = s.hill ? s.hill.wob : 0; slide = wob > HILL.warn || (slide && wob > 0.03);
    const inp = { ...emptyInput(), steer: s.grounded ? Math.max(-1, Math.min(1, -off * 2.2)) : 0, ...(slide ? { slide: true } : v > cap ? { brake: true } : { push: Math.abs(off) < 0.6 || v < 2.5 }) };
    for (const e of step(W, s, inp, 1 / 120)) { if (e.type === 'bail') out.slams++; if (e.type === 'land') out.hops.push(e); } out.t += 1 / 120; out.top = Math.max(out.top, v); if (out.t > max) return null;
  }
  return out;
}

test('everybody over there has room, on level ground, clear of the bus and of each other', () => {
  const at = []; for (const [id, c] of Object.entries(CAST)) for (const [, p] of (c.there && c.there.fogline) || []) if (!c.bus) at.push(['home', id, p]);
  for (const m of FOG) for (const q of [m.meet, m.place, ...m.stages.map((s) => s.place)]) for (const [id, p] of Object.entries(q || {})) at.push([m.id, id, p]); for (const [id, p] of Object.entries(C.ending.place)) at.push(['end', id, p]);
  assert.ok(at.length > 25);
  for (const [m, id, [x, z]] of at) { assert.ok(CAST[id], id); assert.ok(roomAt(W, x, z), `${m}: ${id} at ${x},${z}`); assert.ok(Math.abs(H(x, z) - hillAt(x, z)) < 0.3); assert.ok(!onBus(x, z, 0.5), `${m}: ${id} in the bus`); for (const [a, b] of [[0.6, 0], [0, 0.6]]) assert.ok(Math.abs(H(x + a, z + b) - H(x - a, z - b)) < 0.25, `${m}: ${id} on a slope`); assert.ok((L.cars || []).every((c) => Math.hypot(c.x - x, c.z - z) > 1.6), `${m}: ${id} by a car`); }
  const alone = (o, w) => { const E = Object.entries(o); E.forEach(([a, p], i) => E.forEach(([b, q], j) => { if (i < j) assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) > 1.3, `${w}: ${a} on ${b}`); })); }; alone(C.ending.place, 'end'); alone(M('seven-corners').meet, 'meet');
  // where you talk to them there is room for you too
  for (const id of ['hollis', 'mags', 'bev', 'juno', 'ines']) { const [, [x, z]] = CAST[id].there.fogline[0]; assert.ok(landing(W, x, z + 2.1, { reach: 3 }), id); }
});

test('the bus stands at the curb out of the way of the cars, and lets you off on the sidewalk', () => {
  for (let u = -1; u <= 1; u += 0.1) for (const v of [-1, 1]) assert.ok(Math.abs(H(FRONT.x + u * BUS.len / 2, FRONT.z + v * BUS.wid / 2) - H(FRONT.x, FRONT.z)) < 0.05, 'all on the road');
  assert.ok(FRONT.z - BUS.wid / 2 > TOWN.streets.at(-1) + 1.7 + 0.95, 'clear of the lane'); assert.ok((L.cars || []).every((c) => !onBus(c.x, c.z, 2)));
  const o = TOWNS.fogline.off; assert.ok(roomAt(W, o.x, o.z) && !onBus(o.x, o.z, 1)); const [bx, bz] = CAST.bev.there.fogline[0][1]; assert.ok(Math.hypot(o.x - bx, o.z - bz) < 7 && Math.hypot(o.x - bx, o.z - bz) > 4.4, 'near Bev, but not talking yet');
  const city = createCity().world, c = TOWNS.city.off; const far = Math.hypot(c.x - CAST.bev.at[0], c.z - CAST.bev.at[1]); assert.ok(far > 4.6 && far < 8 && roomAt(city, c.x, c.z));
  for (const [w, q] of [[W, o], [city, c]]) assert.equal(facing(w, q.x, q.z, q.yaw), q.yaw, 'room behind you for the camera');
});

test('the cameras are out in the open, all the way', () => {
  for (const q of [...OVER.fogline, ...C.ending.shots]) for (let i = 0; i <= 20; i++) { const v = q.a.map((c, k) => c + (q.b[k] - c) * i / 20); assert.ok(v[1] > H(Math.max(-290, v[0]), Math.min(v[2], 290)) + 0.3, `${q.text} ${v}`); }
});

test('every ring and everything to fetch is on open ground, and nothing stands between one ring and the next', () => {
  for (const m of FOG) for (const st of m.stages) {
    for (const [x, z] of [...(st.pts || []), ...(st.items || []), ...(st.start ? [[st.start.x, st.start.z]] : []), ...(st.cut ? [[st.cut.x, st.cut.z]] : [])]) { assert.ok(Math.abs(H(x, z) - hillAt(x, z)) < 0.3, `${m.id} ${x},${z}`); assert.ok(Math.hypot(x, z) < TOWN.radius - 4); }
    if (!st.pts) continue; const p = [[st.start.x, st.start.z], ...st.pts]; for (let i = 1; i < p.length; i++) for (let k = 0; k <= 60; k++) { const x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k / 60, z = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k / 60; assert.ok(H(x, z) - hillAt(x, z) < 1, `${m.id} ring ${i}: something at ${x.toFixed(1)},${z.toFixed(1)}`); }
  }
  // a whistle on every corner but Third, on the way down
  const w = M('on-a-nail').stages.find((s) => s.type === 'get').items; assert.deepEqual(w.map(([, z]) => TOWN.streets.findIndex((s) => Math.abs(s - z) < 7)), [1, 2, 4, 5, 6, 7]); assert.ok(w.every(([x]) => Math.abs(x - TOWN.main) < 7.5));
});

test('the rides: a plain rider makes them all with room, and none is given away', () => {
  for (const m of FOG) for (const st of m.stages) if ((st.type === 'gates' && st.time) || st.rival) {
    const r = roll(st.start, st.pts), limit = st.time || rivalTime(lineOf(st), st.rival.v); assert.ok(r, m.id + ' got there'); const t = r.t + r.slams * (st.slip || 0); if (process.env.TIMES) console.log(m.id, t.toFixed(1), r.slams, limit.toFixed(1), r.top.toFixed(1));
    assert.ok(t < limit * 0.94, `${m.id}: ${t.toFixed(1)} s of ${limit.toFixed(1)}`); assert.ok(t > limit * 0.25, `${m.id}: ${t.toFixed(1)} s of ${limit.toFixed(1)}`);
    if (m.medals) { assert.equal(m.medals[2], st.time); assert.notEqual(medalFor(m, t), 'bronze', `${m.id}: silver by plain riding (${t.toFixed(1)})`); assert.ok(m.medals[0] > r.t * 0.7, `${m.id}: gold within reach (${r.t.toFixed(1)})`); }
  }
  // the first time, never above the speed you push at: there is no clock, and no need to be brave
  const st = M('down-is-easy').stages[0], slow = roll(st.start, st.pts, { top: 7, max: 120 }); assert.ok(slow && slow.slams === 0 && slow.hops.length === 0, JSON.stringify(slow)); assert.ok(!st.time);
});

test('Ines goes down the Ribbon on the road, round the flowers', () => {
  const st = M('the-ribbon').stages[0], tr = lineOf(st), roads = foglinePlan().roads, off = (p) => Math.min(...roads.flatMap((r) => r.pts.slice(1).map((b, i) => { const a = r.pts[i], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz))); return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t) - r.hw; })));
  let y = null; for (let t = 0; t < rivalTime(tr, st.rival.v); t += 0.05) { const a = rivalAt(tr, st.rival.v, t), h = H(a.x, a.z); assert.ok(off(a) < 0.6, `off the road at ${a.x.toFixed(1)},${a.z.toFixed(1)}`); if (y !== null) assert.ok(Math.abs(h - y) < 0.4); y = h; }
});

test('off the brow at three corners: the hill does it, an ollie does not count, and neither does a slow ride', () => {
  const st = M('one-for-clear').stages[0], fast = roll(st.start, C.missions.at(-1).stages[0].pts), go = (r) => { const q = new Run({ stages: [st] }); q.live = true; const got = r.hops.map((e) => q.land(e.height, W, { x: 0, y: 0, z: 0 }, e.air)); return [q.n, got.at(-1), got.includes('done')]; };
  assert.equal(fast.slams, 0); assert.ok(go(fast)[2], `${fast.hops.map((e) => e.air.t.toFixed(2))}`); assert.equal(st.n, 3);
  const q = new Run({ stages: [st] }); q.live = true; assert.equal(q.land(1.4, W, { x: 0, y: 0, z: 0 }, { t: 0.9, popped: true }), null); assert.equal(q.land(0, W, { x: 0, y: 0, z: 0 }, { t: 0.1, popped: false }), null); assert.equal(q.land(0, W, { x: 0, y: 0, z: 0 }, { t: 0.5, popped: false }), 'tick');
});

test('two towns, one story: who has something for you where, and the bus once there is a reason', () => {
  const log = new StoryLog(BOOK, null); for (const c of CHAPTERS.slice(0, 9)) for (const m of c.missions) log.finish(m.id);
  assert.equal(log.next().id, BRIDGE_OPEN); assert.equal(log.home(CAST.hollis), null); assert.equal(log.home(CAST.mags), null, 'not in the city'); assert.ok(log.home(CAST.bev) && log.home(CAST.bus24), 'Bev has the 24 at the stop');
  assert.ok(M(BRIDGE_OPEN).off && M(BRIDGE_OPEN).stages.at(-1).who === 'bev', 'and drives you there'); const towns = [];
  for (const id of order) { const m = log.next(), t = townOf(m), o = t === 'city' ? 'fogline' : 'city'; assert.equal(m.id, id); assert.equal(log.mark(m.giver, t), 'main'); assert.notEqual(log.mark(m.giver, o), 'main', `${id} is not given in ${o}`); assert.ok(log.home(CAST.bev, o), 'Bev is always at the bus'); if (towns.at(-1) !== t) towns.push(t); log.finish(id); }
  assert.deepEqual(towns, ['city', 'fogline', 'city', 'fogline']); assert.equal(log.next(), CHAPTERS[10].missions[0]); assert.equal(log.home(CAST.dess, 'fogline'), null, 'Dess goes home again');
  for (const m of C.missions) if (m.board) { const i = order.indexOf(m.id); assert.notEqual(townOf(m), townOf(C.missions[i - 1]), `${m.id}: something to say on the bus only when there is one to take`); }
});

test('the save: which town, where you stood in each, and nothing odd', () => {
  const d = { town: 'fogline', away: { fogline: { pos: { x: 40, z: -230, yaw: 1 }, been: 'AAAA' }, atlantis: { pos: { x: 1, z: 1, yaw: 1 } } }, pos: { x: 5, z: 6, yaw: 0 }, active: { id: 'down-is-easy', stage: 1 } };
  const s = cleanSave(d, BOOK); assert.equal(s.town, 'fogline'); assert.deepEqual(s.away, { fogline: d.away.fogline }); assert.deepEqual(s.pos, d.pos); assert.deepEqual(s.active, d.active); assert.deepEqual(cleanSave(JSON.parse(JSON.stringify(s)), BOOK), s);
  assert.equal(cleanSave({ town: 'atlantis' }, BOOK).town, undefined); assert.equal(cleanSave({ town: 'constructor' }, BOOK).town, undefined); assert.equal(cleanSave({ ...d, town: 'city' }, BOOK).active, null, 'a mission from over there is not taken up here'); assert.equal(cleanSave({ away: { fogline: { pos: { x: 400, z: 0, yaw: 0 } } } }, BOOK).away.fogline.pos, undefined);
});

test('the map: every street has a name, and the way the bus came down is on it', () => {
  const P = foglinePlan(); assert.equal(P.roads.length, TOWN.avenues.length + TOWN.streets.length + 1); assert.equal(new Set(P.roads.map((r) => r.name)).size, P.roads.length); assert.ok(P.roads.every((r) => TOWNS.fogline.street(r))); assert.ok(P.buildings.every((b) => b.sx > 3 && b.sz > 3));
  const been = new Been('', TOWNS.fogline.half), way = TOWNS.fogline.seen; way.forEach((p, i) => i && been.line(way[i - 1], p)); for (const id of ['hollis', 'mags', 'bev']) assert.ok(been.has(...CAST[id].there.fogline[0][1]), `${id} can be gone to`); assert.ok(!been.has(-169, 0) && !been.has(CAST.ines.there.fogline[0][1][0], CAST.ines.there.fogline[0][1][1]), 'the rest is for you to find');
  assert.equal(new Been(been.toString(), 300).toString(), been.toString());
  for (const s of FOG_SPOTS) { assert.ok(roomAt(W, s.start.x, s.start.z), s.id); assert.ok(inZone(W, s.id, s.start) && zoneAt(W, s.id) === s); }
});
