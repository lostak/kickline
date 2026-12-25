// Chapter Seven, The Last Bus (src/story/chapter7.js, storybus.js): the story's bus keeps to its lane, clear of parked cars and
// walls, you can catch it and hold on, the red lines are on ground you can skate, and nobody meets Bev before they should.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCity } from '../src/citystreets.js';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { track, at, hitCar, bumper, towStep, roadNet, Traffic } from '../src/drive.js';
import { BUS, busLines } from '../src/bus.js';
import { DOODLES, linesNow, rounded, strip } from '../src/story/chalk.js';
import { Run, StoryLog, lineOf, meets, rivalAt, rivalTime } from '../src/story/engine.js';
import { BOOK, CAST, CHAPTERS, chapterOf } from '../src/story/book.js';
import { BAY, LONG, StoryBus, atBay } from '../src/story/storybus.js';
import { easeOf, tuned } from '../src/story/tune.js';
import { followRide, solidHeights } from './storybot.js';
import { msg } from '../src/controls.js';
import * as T from '../src/tricks.js';

const { world, town } = createCity(), C = CHAPTERS[6], H = (x, z) => world.height(x, z), M = (id) => C.missions.find((m) => m.id === id), rides = [...C.missions, ...C.jobs].flatMap((m) => m.stages.filter((st) => (st.rival || st.lead)?.long).map((st) => [m.id, st]));
// the outline of a car: [along, across] in its own axes
const corners = (c, n = 6) => { const out = []; for (let i = 0; i <= n; i++) for (const k of [-1, 1]) { const a = (i / n - 0.5) * c.len, b = k * c.wid / 2; out.push([c.x + c.dx * a - c.dz * b, c.z + c.dz * a + c.dx * b]); } return out; };
const within = (c, [x, z], pad = 0) => { const ex = x - c.x, ez = z - c.z; return Math.abs(ex * c.dx + ez * c.dz) < c.len / 2 + pad && Math.abs(ex * c.dz - ez * c.dx) < c.wid / 2 + pad; };
const meet = (a, b) => corners(a, 24).some((q) => within(b, q)) || corners(b).some((q) => within(a, q));

test('the 24 drives round the city in its lane: no wall, no parked car, no jump, and it turns like a bus', () => {
  assert.equal(rides.length, 4); assert.equal(LONG, BUS.len);
  for (const [id, st] of rides) {
    const tr = lineOf(st), b = new StoryBus(), who = st.rival || st.lead; let last = null;
    for (let t = 0; t < rivalTime(tr, who.v); t += 0.1) {
      const a = rivalAt(tr, who.v, t, LONG), c = b.put(a, false, 0.1); assert.ok(Math.abs(Math.hypot(c.dx, c.dz) - 1) < 1e-9);
      for (const [x, z] of corners(c)) assert.ok(H(x, z) < 0.3, `${id}: a wall at ${x.toFixed(1)},${z.toFixed(1)}`);
      for (const p of town.cars) if (Math.abs(p.x - c.x) < 12 && Math.abs(p.z - c.z) < 12) assert.ok(!meet(c, p), `${id}: through a parked car at ${p.x.toFixed(1)},${p.z.toFixed(1)}`);
      if (last) { const d = Math.hypot(a.x - last.x, a.z - last.z); assert.ok(d < who.v * 0.1 * 1.05 + 0.01, `${id}: ${d} m in a tenth of a second`); const turn = Math.abs(Math.atan2(Math.sin(a.yaw - last.yaw), Math.cos(a.yaw - last.yaw))); assert.ok(turn < 0.14, `${id}: turns ${turn.toFixed(2)} in a tenth of a second`); }
      last = { x: a.x, z: a.z, yaw: a.yaw };
    }
    const end = rivalAt(tr, who.v, rivalTime(tr, who.v) + 1, LONG); assert.ok(end.done && end.v === 0);
  }
  // on foot or by board nobody else got any longer: a person's line is what it was
  const tr = track([{ x: 0, z: 0 }, { x: 0, z: 50 }]); assert.deepEqual(rivalAt(tr, 5, 4).z, at(tr, 5 * 3.25).z);
});

test('in every race with it you start beside it, never under it, and it is on the side of the road it should be', () => {
  for (const [id, st] of rides) {
    const run = new Run({ stages: [st] }), c = new StoryBus().put(run.rider(), false), side = st.lead ? 1.3 : st.side ?? 3.2, a = st.start, you = { x: a.x + Math.cos(a.yaw) * side, z: a.z - Math.sin(a.yaw) * side };
    assert.ok(!hitCar([c], you, 0, () => 0, 0.2), `${id}: you start inside the bus`); assert.ok(Math.hypot(c.x - you.x, c.z - you.z) < 14, id); assert.ok(H(you.x, you.z) < 0.05 && town.cars.every((p) => !within(p, [you.x, you.z], 0.3)), id);
    const f = st.with || []; f.forEach((w, i) => { const o = (i % 2 ? 1 : -1) * (1.5 + Math.floor(i / 2) * 1.6), q = { x: you.x + Math.cos(a.yaw) * o, z: you.z - Math.sin(a.yaw) * o }; assert.ok(!hitCar([c], q, 0, () => 0, 0.1), `${w[0]} starts inside the bus`); });
  }
});

test('The Twenty-Four: catch it from behind, hold on for eight seconds, and it is done; let go or miss it and it is not', () => {
  const m = tuned(M('the-twenty-four'), easeOf('the-twenty-four')), st = m.stages[0], h = solidHeights(world);
  const q = followRide(world, h, new Run({ stages: [st] })); assert.equal(q.why, 'done', JSON.stringify(q)); assert.ok(q.t > st.hold + 1 && q.t < 40 && q.slams === 0, JSON.stringify(q));
  // held in two goes; standing behind it is not holding on
  const r = new Run({ stages: [st] }); r.live = true; const DT = 1 / 60, behind = () => { const a = r.rider(); return { x: a.x - Math.sin(a.yaw) * 6.3, y: 0, z: a.z - Math.cos(a.yaw) * 6.3 }; }; let out = null, t = 0;
  for (; t < 5; t += DT) assert.equal(r.tick(DT, behind(), world, true), null); assert.equal(r.progress(), `${Math.floor(r.held)}/8 s`); for (let i = 0; i < 300; i++) assert.equal(r.tick(DT, behind(), world, false), null); assert.ok(Math.abs(r.held - 5) < 0.05);
  for (t = 0; t < 4 && !out; t += DT) out = r.tick(DT, behind(), world, true); assert.equal(out, 'done'); assert.ok(Math.abs(t - 3) < 0.1, `after ${t} s more`);
  const g = new Run({ stages: [st] }); g.live = true; for (out = null, t = 0; t < 200 && !out; t += DT) { const a = g.rider(); out = g.tick(DT, { x: a.x, y: 0, z: a.z }, world, false); } assert.equal(out, 'fail'); assert.equal(g.why, 'gone', 'it got to the end without you');
  const l = new Run({ stages: [st] }); l.live = true; for (out = null, t = 0; t < 60 && !out; t += DT) out = l.tick(DT, { x: st.start.x, y: 0, z: st.start.z }, world, false); assert.equal(l.why, 'lost');
});

test('it is one of the street\'s cars: solid, with a bumper, the same one all the time, and it brakes when it slows', () => {
  const b = new StoryBus(), c = b.put({ x: 0, z: 0, yaw: 0, v: 6 }, false, 0.1); assert.ok(c.bus && c.grow === 1 && !c.brake && !c.parked); assert.ok(hitCar([c], { x: 1, z: 3 }, 0, () => 0)); assert.ok(!hitCar([c], { x: 2, z: 3 }, 0, () => 0));
  const s = createSkater(world, { x: -60, z: -41.4, yaw: -Math.PI / 2, speed: 5 }); b.put({ x: -67, z: -41.4, yaw: -Math.PI / 2, v: 5 }, false, 0.1); const k = bumper([c], s.pos, { x: -1, z: 0 }); assert.equal(k.car === c, true);
  const tow = { car: k.car, lat: 0, t: 0 }; let x = -67; for (let i = 0; i < 240; i++) { x -= 5 / 120; assert.ok(b.put({ x, z: -41.4, yaw: -Math.PI / 2, v: 5 }, false, 1 / 120) === c); assert.ok(towStep(world, s, { ...emptyInput(), grab: true }, tow, 1 / 120)); } assert.ok(Math.abs(s.pos.x - x - (LONG / 2 + 0.62)) < 0.1, `${s.pos.x - x} m behind its middle`);
  assert.ok(b.put({ x: 0, z: 0, yaw: 0, v: 4 }, false, 0.1).brake); assert.ok(b.put({ x: 0, z: 0, yaw: 0, v: 5 }, true).brake && c.v === 0 && c.parked);
});

test('parked, it stands in its bay by the curb: off the sidewalk, touching nothing, and no other bus stops there', () => {
  const end = C.ending.place.bus24; for (const [x, z, yaw] of [[BAY.x, BAY.z, BAY.yaw], end]) {
    const c = { ...new StoryBus().put({ x, z, yaw }, true) }; for (const q of corners(c)) assert.ok(H(...q) < 0.05, `on the sidewalk at ${q}`); for (const p of town.cars) assert.ok(!meet(c, p), 'into a parked car');
    const r = town.roads.find((q) => q.id === 909), mid = r.pts[0].z; assert.ok(Math.abs(z - mid) + BUS.wid / 2 < r.hw && Math.abs(z - mid) - BUS.wid / 2 > 1.9, 'by the curb, and the lane goes by');
    const pole = town.dressing.filter((q) => q.t === 'busstop' && atBay(q)).find((q) => Math.abs(q.x - x) < 7); assert.ok(pole, 'a pole at its door'); assert.ok(Math.abs((pole.x - x) * c.dx - (LONG / 2 - 1.1)) < 1, 'the front door is at the pole');
  }
  const stops = town.dressing.filter((q) => q.t === 'busstop'), left = stops.filter((q) => !atBay(q)); assert.equal(stops.length - left.length, 2);
  const net = roadNet(town.roads, { R: 300 }), n = busLines(net, left, at); assert.ok(n >= left.length * 0.6, `${n} other stops are still served`); assert.ok(new Traffic(roadNet(town.roads, { R: 300 }), { count: 12, seed: 3, focus: { x: 0, z: 0 }, stops: left }).cars.length > 0);
});

test('the red lines lie on the ground, clear of parked cars, and the drawings beside them are flat', () => {
  const lines = C.missions.filter((m) => m.chalk).map((m) => [m.id, m.chalk]); assert.equal(lines.length, 3);
  for (const [id, l] of lines) {
    const s = strip(l, H), tr = track(rounded(l)); for (let i = 1; i < s.pos.length; i += 3) assert.ok(s.pos[i] < 0.35, `${id} climbs a wall`);
    for (let d = 0; d <= tr.len; d += 0.5) { const p = at(tr, d); for (const c of town.cars) assert.ok(!within(c, [p.x, p.z], 0.1), `${id} runs under a car at ${p.x.toFixed(1)},${p.z.toFixed(1)}`); }
  }
  for (const m of C.missions) for (const [kind, x, z] of m.doodles || []) { assert.ok(DOODLES.includes(kind), kind); for (const [a, b] of [[1.2, 1.2], [-1.2, 1.2], [1.2, -1.2], [-1.2, -1.2]]) { assert.ok(Math.abs(H(x + a, z + b) - H(x, z)) < 0.2, `${m.id}: ${kind} at ${x},${z}`); assert.ok(town.cars.every((c) => !within(c, [x + a, z + b])), `${m.id}: ${kind} at ${x},${z} is under a car`); } }
  // the first one ends at a bus stop, and so does the lap
  for (const q of [M('ten-eleven').chalk.at(-1), M('the-last-bus').chalk.at(-1)]) assert.ok(town.dressing.some((d) => d.t === 'busstop' && Math.hypot(d.x - q[0], d.z - q[1]) < 6)); for (const q of M('lost-property').stages[0].items) assert.ok(town.dressing.some((d) => d.t === 'busstop' && Math.hypot(d.x - q[0], d.z - q[1]) < 2.8), `no stop at ${q}`);
});

test('a hop and a bar count when the game really names them so', () => {
  const s = createSkater({ size: 1000, rails: [{ id: 0, kind: 'rail', pts: [[-3, 0.5, 3.5], [3, 0.5, 3.5]] }], height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }) }, { x: 0, z: 0, yaw: 0, speed: 6 }), ev = [];
  for (let i = 0; i < 300; i++) ev.push(...step({ size: 1000, rails: [{ id: 0, kind: 'rail', pts: [[-3, 0.5, 3.5], [3, 0.5, 3.5]] }], height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }) }, s, { ...emptyInput(), dir: i < 30 ? 'l' : 'n', ollie: i < 30, grab: i < 32, press: i === 3 ? 'grab' : null }, 1 / 120));
  const land = ev.find((e) => e.type === 'land'), over = ev.find((e) => e.type === 'over'), hop = T.scoreAir(land.air, land.height); assert.ok(meets(hop, '@hippie') && !meets(hop, '@bar')); assert.ok(meets(over, '@bar') && !meets(over, '@hippie') && !meets(over, '@rail')); assert.ok(!meets({ name: 'Ollie' }, '@hippie'));
  assert.ok(!/OLLIE/.test(msg('storyHippie', {})) && !/Space/.test(msg('storyHippie', { touch: true })) && /GRAB/.test(msg('storyHold', { touch: true })) && !/GRAB/.test(msg('storyHold', {})));
});

test('Bev is nowhere before you catch the bus, and the red goes on and is gone in its turn', () => {
  assert.ok(CAST.bev.hidden && CAST.bus24.hidden && CAST.bus24.driver === 'bev'); const order = C.missions.map((m) => m.id), met = order.indexOf('the-twenty-four');
  C.missions.forEach((m, i) => { if (i < met) assert.ok(!JSON.stringify([m.intro, m.stages, m.outro]).includes('"bev"'), `${m.id} has Bev in it too early`); }); for (const j of C.jobs) if (j.giver === 'bev') assert.ok(order.indexOf(j.after) >= met, j.id);
  const log = new StoryLog(BOOK, null); for (const c of CHAPTERS.slice(0, 6)) for (const m of c.missions) log.finish(m.id); let want = 0;
  for (const m of C.missions) { want += m.chalk ? 1 : 0; const on = linesNow(log, BOOK.missions); assert.equal(on.length, want, m.id); assert.ok(on.every((q) => chapterOf(q.id).ink === C.ink)); assert.equal(!!log.home(CAST.bus24), order.indexOf(m.id) > met, m.id); log.finish(m.id); }
  assert.equal(linesNow(log, BOOK.missions).length, 0); assert.equal(chapterOf(log.next().id), CHAPTERS[7]);
});
