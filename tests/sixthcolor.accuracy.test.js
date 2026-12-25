// Chapter Eight, The Sixth Color (src/story/chapter8.js, sky.js): the lot can be reached, everybody has room on it whatever
// you build, a piece put down is kept, what is asked for can be done with the pieces given, and the rain stops when it should.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCity } from '../src/citystreets.js';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { Flight } from '../src/over.js';
import { Run, StoryLog, cleanSave, inZone, meets, offLot, rivalTime, lineOf, zoneAt, LOT_EDGE } from '../src/story/engine.js';
import { BOOK, CAST, CHAPTERS } from '../src/story/book.js';
import { storySky } from '../src/story/sky.js';
import { easeOf, tuned } from '../src/story/tune.js';
import { atPiece, inPiece, kitById, offPiece, read, snap, solidOf, whyNot, write, Yard, KIT } from '../src/pieces.js';
import { LOT_DRAIN } from '../src/pocketspots.js';
import { followRide, ride, solidHeights } from './storybot.js';

const { world, town } = createCity(), C = CHAPTERS[7], H = (x, z) => world.height(x, z), M = (id) => [...C.missions, ...C.jobs].find((m) => m.id === id), LOT = zoneAt(world, 'empty-lot'), B = LOT.bounds, h = solidHeights(world);
const builds = C.missions.flatMap((m) => m.stages.filter((st) => st.type === 'build').map((st) => [m, st]));
const pseudo = (n) => { let s = n; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

test('five pieces, each one there is, each on the lot; the drain is where the water goes', () => {
  assert.equal(C.id, 'ch8'); assert.deepEqual(builds.map(([, st]) => st.k), ['ledge', 'ramp', 'bar', 'bench', 'rainbow']);
  for (const [, st] of builds) { assert.ok(kitById(st.k)); assert.equal(st.zone, 'empty-lot'); }
  const [dx, dz] = LOT.at(LOT_DRAIN, 0), end = M('down-the-drain').stages[0].pts.at(-1); assert.ok(Math.hypot(end[0] - dx, end[1] - dz) < end[2], 'the last light is at the drain');
  for (const id of ['down-the-drain', 'job-on-the-line']) { const st = M(id).stages[0], r = ride(world, h, st.start, st.pts); assert.ok(r && r.slams === 0, id); if (st.time) assert.ok(r.t < M(id).medals[0] * 1.35 && r.t < st.time * 0.8, `${id}: ${r.t}`); }
});

test('people stand clear of the walls, of each other, and of anything you could build', () => {
  const at = []; for (const m of C.missions) for (const q of [m.place, m.meet, ...m.stages.map((s) => s.place)]) if (q) for (const [id, a] of Object.entries(q)) at.push([m.id, id, a]);
  for (const [id, a] of Object.entries(C.ending.place)) at.push(['ending', id, a]); at.push(['home', 'lou', CAST.lou.at]);
  for (const [m, id, [x, z]] of at) {
    assert.ok(CAST[id], id); assert.ok(H(x, z) < 0.15, `${m}: ${id} stands on something`); for (const [a, b] of [[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]) assert.ok(H(x + a, z + b) < 0.2, `${m}: ${id} against a wall`);
    if (inZone(world, 'empty-lot', { x, z }) && x > B[0] && x < B[1]) assert.ok(x - B[0] < LOT_EDGE - 0.5 || B[1] - x < LOT_EDGE - 0.5, `${m}: ${id} is in the way`);
  }
  const E = Object.values(C.ending.place); E.forEach((a, i) => E.forEach((b, j) => { if (i < j) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 1.8); }));
  // four hundred tries at each: wherever it lets you, nobody has a ramp in their back
  const r = pseudo(77); let some = 0; for (const [, st] of builds) { let n = 0; for (let i = 0; i < 400; i++) { const p = snap({ k: st.k, x: B[0] - 2 + r() * (B[1] - B[0] + 4), z: B[2] - 2 + r() * (B[3] - B[2] + 4), yaw: r() * 6.28 }); if (offLot(world, 'empty-lot', p) || whyNot(world, p)) continue; n++; for (const [, id, [x, z]] of at) assert.ok(offPiece(p, x, z) > 0.4, `${st.k} on ${id}`); } assert.ok(n > 100, `${st.k}: ${n} places of 400`); some += n; } assert.ok(some > 700);
  assert.ok(offLot(world, 'empty-lot', { k: 'ledge', x: B[0], z: LOT.center[1], yaw: 0 })); assert.equal(offLot(world, 'empty-lot', { k: 'ledge', x: LOT.center[0], z: LOT.center[1], yaw: 0 }), '');
});

test('a piece put down is that step done, and it is kept; another piece is not, and rubbish in a save is dropped', () => {
  const m = M('something-that-stays'), r = new Run(m, 1); assert.equal(r.st.type, 'build'); assert.equal(r.built('bar'), null); assert.equal(r.built('ledge'), 'step'); assert.equal(r.st.type, 'trick'); assert.equal(r.built('ledge'), null, 'once');
  const mid = LOT.center; assert.equal(r.trick({ name: '50-50 Grind' }, world, { x: 0, z: 0 }), null, 'not on the lot'); assert.equal(r.trick({ name: '50-50 Grind' }, world, { x: mid[0], z: mid[1] }), 'step');
  const go = new Run(m, 1).target({ x: 0, z: 0 }, null, world); assert.deepEqual([go.x, go.z], mid, 'the arrow points at the lot');
  const text = write([{ k: 'ledge', x: mid[0], z: mid[1], yaw: 0 }, { k: 'ramp', x: mid[0], z: mid[1] + 9, yaw: Math.PI / 2 }]); const back = (yard) => cleanSave({ yard }, BOOK).yard;
  assert.equal(back(text), text); assert.equal(back(text + '!!!'), text); assert.equal(back(42), undefined); assert.equal(back(''), undefined); assert.equal(read(back(text)).length, 2);
});

test('what is asked for can be done with the pieces given: a slide, over the bench, and the air', () => {
  const [x, z] = LOT.center, yard = new Yard(world), put = { bench: { k: 'bench', x, z, yaw: 0 }, ramp: { k: 'ramp', x, z: z + 12, yaw: 0 } }; yard.set(Object.values(put));
  // straight at one from `from` m before it, and an ollie as you get to `pop` along it
  const go = (k, from, speed, pop) => {
    const p = put[k], [sx, sz] = atPiece(p, -from, 0), s = createSkater(world, { x: sx, z: sz, yaw: 0, speed }), f = new Flight(), out = { over: [], up: 0, bail: 0 };
    for (let i = 0; i < 360; i++) {
      const u = inPiece(p, s.pos.x, s.pos.z)[0], inp = { ...emptyInput(), ollie: u > pop - 3 && u < pop };
      for (const e of step(world, s, inp, 1 / 120)) { if (e.type === 'pop' || e.type === 'launch') f.start(s.pos); if (e.type === 'land') { out.up = Math.max(out.up, e.height || 0); out.over.push(...f.land(s.pos, world, { popped: true, unit: 'm' }).map((t) => t.name)); } if (e.type === 'bail') out.bail++; }
      f.move(s.pos, 1 / 120);
    }
    return out;
  };
  const a = go('bench', 6, 6.5, -1.7), b = go('ramp', 7, 7, 1.2), c = go('ramp', 7, 6, 1.2), flat = go('bench', 26, 7, -22).up; yard.set([]);
  assert.ok(a.over.some((n) => meets({ name: n }, '@bench')) && !a.bail, 'over the bench ' + JSON.stringify(a)); const want = M('it-goes').stages[1].h; assert.ok(b.up > want + 0.15 && !b.bail, `off the ramp ${JSON.stringify(b)}`);
  assert.ok(c.up > want, `at a slower roll too: ${c.up}`); assert.ok(flat > 1 && flat < want - 0.1, `an ollie on the flat is not enough: ${flat}`);
  assert.ok(meets({ name: 'Over a bench' }, '@bench') && !meets({ name: 'Over a barrier' }, '@bench'));
});

test('Lou can be kept up with, Ines can be beaten in the wet, and the puddles are a fair ride', () => {
  const f = tuned(M('four-inches'), easeOf('four-inches')).stages[0], q = followRide(world, h, new Run({ stages: [f] })); assert.equal(q.why, 'done', JSON.stringify(q)); assert.equal(q.slams, 0);
  const st = tuned(M('wet-race'), easeOf('wet-race')).stages[0], r = ride(world, h, { ...st.start, x: st.start.x + 1.8 }, st.pts), them = rivalTime(lineOf(st), st.rival.v); assert.ok(r && r.slams === 0); assert.ok(r.t < them - 0.8 && r.t > them * 0.7, `you ${r.t.toFixed(1)}, Ines ${them.toFixed(1)}`);
  const p = M('job-puddles'), g = ride(world, h, { ...{ x: 47, z: 58 }, yaw: Math.PI, speed: 0 }, p.stages[0].items.map((i) => [...i, 2.2])); assert.ok(g && g.slams === 0 && g.t < p.medals[1] && g.t > p.medals[0] * 0.6, `${g && g.t}`);
  for (const [x, z] of [...M('something-that-stays').stages[0].items, ...p.stages[0].items]) { assert.ok(H(x, z) < 0.2, `in something at ${x},${z}`); assert.ok(town.cars.every((c) => Math.hypot(c.x - x, c.z - z) > 1.6), `a parked car on ${x},${z}`); }
});

test('it rains until the last step of the last mission, then the sun comes out; Settings still has its say', () => {
  const log = new StoryLog(BOOK, null); for (const c of CHAPTERS.slice(0, 7)) for (const m of c.missions) log.finish(m.id);
  assert.equal(storySky({ next: CHAPTERS[6].missions[0] }).rain, 0); let n = 0;
  for (const m of C.missions) { assert.equal(log.next(), m); assert.ok(storySky({ next: m }).rain > 0.4, m.id); m.stages.forEach((st, i) => { const w = storySky({ run: new Run(m, i), next: m }), last = m.finale && i === m.stages.length - 1; assert.equal(w.rain > 0, !last); assert.equal(w.grey, last ? 0.1 : 1); assert.equal(w.bow, last ? 1 : 0); n++; }); log.finish(m.id); }
  assert.ok(n > 15 && log.next() === CHAPTERS[8].missions[0]); assert.deepEqual(storySky({ next: log.next() }), { rain: 0, grey: 0, bow: 0 }, 'and dry after');
  assert.equal(storySky({ run: new Run(M('job-puddles')), next: null }).rain, 0.8); assert.equal(storySky({ run: new Run(M('job-on-the-line')), next: C.missions[5] }).rain, 0);
  assert.equal(storySky({ next: C.missions[0], how: 'clear' }).rain, 0); assert.equal(storySky({ next: null, how: 'rain' }).rain, 0.85); assert.equal(storySky({ shot: { rain: true }, how: 'clear' }).rain, 0.85, 'a picture is as it was drawn'); for (const s of C.ending.shots) assert.ok(s.mood === 'golden' && s.bow > 0.5, 'low sun, or there is no rainbow');
});

test('Lou is nowhere before you follow them, and the deck has the six colors', () => {
  const order = C.missions.map((m) => m.id), met = order.indexOf('four-inches'); assert.ok(CAST.lou.hidden);
  C.missions.forEach((m, i) => { if (i < met) assert.ok(!JSON.stringify([m.intro, m.stages, m.outro]).includes('"lou"'), m.id); }); for (const j of C.jobs) if (j.giver === 'lou') assert.ok(order.indexOf(j.after) >= met);
  assert.equal(new Set(KIT.map((k) => k.id)).size, KIT.length); assert.ok(solidOf(world, { k: 'rainbow', x: LOT.center[0], z: LOT.center[1], yaw: 0 }).rails.length === 1);
});
