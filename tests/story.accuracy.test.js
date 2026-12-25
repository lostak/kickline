// Story mode (src/story/): the rules of a mission, the save, and that every chapter can really be skated in
// Kickline City: everyone and everything reachable, clocks beatable (measured with the game's own physics).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCity } from '../src/citystreets.js';
import { polyFeature } from '../src/world.js';
import { track } from '../src/drive.js';
import { GEAR, Progress, gearById } from '../src/progress.js';
import { MESSAGES, msg } from '../src/controls.js';
import { scoreAir, scoreGrind, scoreHold, fmt } from '../src/tricks.js';
import { Run, StoryLog, Trail, cleanSave, freshSave, medalFor, meets, rivalAt, rivalTime, GROUP_LABEL, inZone, zoneAt } from '../src/story/engine.js';
import { BOOK, CAST, CHAPTERS, JOB_GEAR, PROPS, STORY_GEAR, STREETS, chapterOf } from '../src/story/book.js';
import { EASIER, TUNE, easeOf, tuned } from '../src/story/tune.js';
import { TOWNS, townOf } from '../src/story/towns.js';
import { heights, reach } from './storybot.js';

const { world, town } = createCity();
// (what is in Fogline Heights is measured there: tests/sevencorners.accuracy.test.js)
const ALL = [...BOOK.missions, ...BOOK.jobs], CITY = ALL.filter((m) => townOf(m) === 'city'), [CHAPTER] = CHAPTERS, P = { x: 0, y: 0, z: 0 }, FAR = { x: 200, y: 0, z: 200 };
const trick = (name, spin = 0, flips = []) => ({ name, spin, flips });

test('a trick list: each once, in any order, only in its zone', () => {
  const r = new Run({ stages: [{ type: 'trick', list: ['@flip', '@rail'], zone: 'harbor-plaza' }] });
  assert.equal(r.trick(trick('Kickflip', 0, ['Kickflip']), world, FAR), null, 'outside the plaza');
  assert.equal(r.trick(trick('50-50 Grind'), world, P), 'tick');
  assert.equal(r.trick(trick('Boardslide'), world, P), null, 'a second grind is not a flip');
  assert.equal(r.progress(), '1/2');
  assert.equal(r.trick(trick('Heelflip', 0, ['Heelflip']), world, P), 'done');
  assert.equal(r.trick(trick('Heelflip', 0, ['Heelflip']), world, P), null, 'over is over');
});
test('goals read the names and spins the game really scores', () => {
  const air = (flips, spin = 0) => scoreAir({ t: 0.6, spin: spin * Math.PI / 180, popped: true, flips, grabs: [], vert: false, fakie: false }, 0.8);
  assert.ok(meets(air(['Kickflip']), '@flip')); assert.ok(!meets(air([]), '@flip'));
  assert.ok(meets(air([], 180), '180')); assert.ok(meets(air([], 360), '360')); assert.ok(!meets(air([], 180), '360'));
  for (const n of ['50-50 Grind', 'Boardslide', 'Nosegrind', 'Tailslide']) assert.ok(meets(scoreGrind(n, 0.8, 100), '@rail'), n);
  assert.ok(meets(scoreHold('Manual', 1, 80), 'Manual'));
  assert.ok(!meets(scoreHold('Manual', 1, 80), '@rail'));
  const src = readFileSync(new URL('../src/physics.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/tricks.js', import.meta.url), 'utf8');
  for (const n of ['Rock to Fakie', 'Axle Stall']) if (src.includes(n)) assert.ok(meets(trick(n), '@coping'), n);
});
test('lines, scores, airs, slips and clocks', () => {
  const line = new Run({ stages: [{ type: 'line', count: 3 }, { type: 'score', n: 2500 }] });
  assert.equal(line.bank({ count: 2, value: 9999 }, world, P), null);
  assert.equal(line.bank({ count: 3, value: 400 }, world, P), 'step');
  assert.equal(line.n, 0, 'the line that finished the first step does not count for the second');
  assert.equal(line.bank({ count: 1, value: 2499 }, world, P), 'tick');
  assert.equal(line.progress(fmt), '2,499 / 2,500');
  assert.equal(line.bank({ count: 1, value: 1 }, world, P), 'done');
  const air = new Run({ stages: [{ type: 'air', h: 1, n: 2 }] });
  assert.equal(air.land(0.99, world, P), null); assert.equal(air.land(1, world, P), 'tick'); assert.equal(air.land(2, world, P), 'done');
  const g = new Run({ stages: [{ type: 'gates', pts: [[10, 0], [20, 0]], time: 10, slip: 4 }] });
  assert.equal(g.tick(1, P, world), null); assert.equal(g.bail(), 'tick'); assert.equal(g.left, 5);
  assert.equal(g.tick(1, { x: 20, y: 0, z: 0 }, world), null, 'gates go in order');
  assert.equal(g.tick(1, { x: 10, y: 0, z: 0 }, world), 'tick');
  assert.equal(g.tick(3, P, world), 'fail'); assert.equal(g.why, 'late');
  g.retry(); assert.equal(g.left, 10); assert.equal(g.n, 0); assert.equal(g.over, false);
});
test('a start line waits for the countdown, and the rival wins if they get there first', () => {
  const st = { type: 'race', start: { x: 0, z: 0, yaw: 0 }, pts: [[0, 30], [0, 60]], rival: { who: 'ines', v: 6 } };
  const r = new Run({ stages: [st] }), T = rivalTime(r.track, 6);
  assert.ok(Math.abs(T - 10.75) < 0.01, String(T));
  assert.equal(r.tick(99, P, world), null, 'no clock before Go'); assert.equal(r.t, 0);
  r.live = true; assert.equal(r.tick(T - 0.05, P, world), null); assert.equal(r.tick(0.1, P, world), 'fail'); assert.equal(r.why, 'beaten');
  let last = -1; for (let t = 0; t < T + 1; t += 0.05) { const a = rivalAt(r.track, 6, t); assert.ok(a.z >= last - 1e-9 && a.z - last < 0.35 + (last < 0 ? 1 : 0), 'smooth at ' + t); last = a.z; }
  assert.ok(Math.abs(last - 60) < 0.01);
});
test('the story goes in order, side jobs open as it goes, and it adds up to 100', () => {
  const log = new StoryLog(CHAPTER, null);
  assert.equal(log.percent(), 0); assert.equal(log.jobs().length, 0);
  for (const m of CHAPTER.missions) {
    assert.equal(log.next().id, m.id); assert.equal(log.mark(m.giver), 'main');
    assert.equal(log.finish(m.id, 10).first, true); assert.equal(log.finish(m.id, 10).first, false);
  }
  assert.ok(log.finished); assert.equal(log.jobs().length, CHAPTER.jobs.length); assert.equal(log.percent(), 60);
  for (const j of CHAPTER.jobs) { const r = log.finish(j.id, j.medals[0]); assert.equal(r.medal, 'gold'); assert.equal(log.medal(j.id), 'gold'); assert.equal(log.finish(j.id, j.medals[0] + 5).best, false); }
  CHAPTER.stickers.forEach((_, i) => { assert.ok(log.sticker(i)); assert.ok(!log.sticker(i)); });
  assert.equal(log.percent(), 100);
  const again = new StoryLog(CHAPTER, JSON.parse(JSON.stringify(log.d))); assert.deepEqual(again.d, log.d);
});
test('a save from Chapter One alone carries straight on into Chapter Two', () => {
  const old = freshSave(); old.intro = true; for (const m of CHAPTER.missions) old.done[m.id] = 1; old.best['job-bolts'] = 23; old.stickers = [0, 5];
  const log = new StoryLog(BOOK, JSON.parse(JSON.stringify(old))), two = CHAPTERS[1];
  assert.equal(log.next().id, two.missions[0].id); assert.equal(chapterOf(log.next().id), two); assert.equal(log.medal('job-bolts'), 'gold'); assert.equal(log.d.stickers.length, 2);
  assert.equal(log.percent(two), 0); const one = log.percent(CHAPTER); assert.equal(one, Math.round(60 + 0 + 1.5));
  for (const m of two.missions) { assert.equal(log.next().id, m.id); log.finish(m.id); } assert.equal(log.percent(two), 70); assert.equal(log.percent(CHAPTER), one);
  for (const j of two.jobs) log.finish(j.id, 1); assert.equal(log.percent(two), 100);
  assert.equal(chapterOf(log.next().id), CHAPTERS[2]); for (const c of CHAPTERS.slice(2)) { assert.equal(chapterOf(log.next().id), c); for (const m of c.missions) log.finish(m.id); assert.equal(log.percent(c), 70); } assert.ok(log.finished);
});
test('an easier try: more time, a slower rival, a lower score, and nothing else changes', () => {
  const m = { id: 'x', medals: [1, 2, 3], stages: [{ type: 'gates', pts: [[1, 1]], time: 50, slip: 4 }, { type: 'race', pts: [[1, 1]], rival: { who: 'ines', v: 7.2 } }, { type: 'score', n: 4000, text: 'Bank 4,000 points here' }, { type: 'talk', who: 'pim' }] }, e = tuned(m, 1.2);
  assert.equal(tuned(m, 1), m); assert.equal(e.stages[0].time, 60); assert.equal(e.stages[0].slip, 4); assert.equal(e.stages[1].rival.v, 6); assert.equal(e.stages[1].rival.who, 'ines');
  assert.equal(e.stages[2].n, 3300); assert.equal(e.stages[2].text, 'Bank 3,300 points here'); assert.deepEqual(e.stages[3], m.stages[3]); assert.deepEqual(e.medals, m.medals); assert.equal(m.stages[0].time, 50, 'the mission itself is untouched');
  for (const id of Object.keys(TUNE.missions)) assert.ok(ALL.some((q) => q.id === id), id);
  assert.equal(easeOf('new-wheels', 1.2), TUNE.all * 1.2); assert.ok(EASIER.step > 1 && EASIER.max < 3);
  for (const q of ALL) for (const st of tuned(q, EASIER.max).stages) if (st.type === 'score') assert.ok(st.text.includes(fmt(st.n)), st.text);
  const d = cleanSave({ ease: { 'hot-bag': 1.44, nope: 2, 'deep-end': 99 } }, BOOK); assert.deepEqual(d.ease, { 'hot-bag': 1.44 });
});
test('friends ride exactly where you rode, that far behind', () => {
  const t = new Trail(30); assert.equal(t.behind(3), null);
  for (let i = 0; i <= 400; i++) t.add(i < 200 ? i * 0.1 : 20, i * 0.01, i < 200 ? 0 : (i - 200) * 0.1);
  assert.ok(Math.abs(t.len - 40) < 0.25, String(t.len)); const a = t.behind(5), b = t.behind(25);
  assert.ok(Math.abs(a.x - 20) < 0.05 && Math.abs(a.z - (t.len - 25)) < 0.3 && Math.abs(a.yaw) < 0.01, JSON.stringify(a));
  assert.ok(Math.abs(b.x - (t.len - 25)) < 0.3 && Math.abs(b.z) < 0.05 && Math.abs(b.yaw - Math.PI / 2) < 0.01, JSON.stringify(b));
  assert.equal(t.behind(39), null, 'only the last 30 m are kept'); const n = t.p.length; for (let i = 0; i < 50; i++) t.add(20, 4, 20); assert.ok(t.p.length <= n + 1, 'standing still adds nothing');
  for (const m of ALL) for (const st of m.stages) for (const [i, [who, from]] of (st.with || []).entries()) { assert.ok(CAST[who] && st.start && from < st.pts.length && i < 9, who); }
});
test('people are in the city from when the story says, and are home when they have a mission for you', () => {
  const log = new StoryLog(BOOK, null); assert.equal(log.home(CAST.finch), null); assert.equal(log.home(CAST.vale), null); assert.deepEqual(log.home(CAST.pim).at, CAST.pim.at);
  for (const m of BOOK.missions) {
    const t = townOf(m); assert.ok(log.home(CAST[m.giver], t) || (m.meet && m.meet[m.giver]), `${m.giver} can give ${m.id}`);
    for (const st of m.stages) if (st.type === 'talk') assert.ok(log.home(CAST[st.who], t) || (st.place && st.place[st.who]), `${st.who} is there in ${m.id}`);
    log.finish(m.id);
    for (const j of log.jobs()) assert.ok(log.home(CAST[j.giver], townOf(j)), `${j.giver} can give ${j.id}`);
  }
  assert.deepEqual(log.home(CAST.finch).at, [187, -164]);
});
test('a broken save is cleaned, never trusted', () => {
  assert.deepEqual(cleanSave(null, CHAPTER), freshSave()); assert.deepEqual(cleanSave('x', CHAPTER), freshSave());
  const d = cleanSave({ done: { 'new-wheels': 1, nope: 1 }, best: { 'job-spin': -4, 'job-bolts': 22 }, stickers: [3, 3, 99, 'a'], seen: 'abc', active: { id: 'deep-end', stage: 44 }, pos: { x: 9999, z: 0, yaw: 0 }, time: NaN }, CHAPTER);
  assert.deepEqual(d.done, { 'new-wheels': 1 }); assert.deepEqual(d.best, { 'job-bolts': 22 }); assert.deepEqual(d.stickers, [3]); assert.deepEqual(d.seen, []);
  assert.deepEqual(d.active, { id: 'deep-end', stage: 2 }); assert.equal(d.pos, null); assert.equal(d.time, 0);
});

test('everybody and everything is somewhere you can get to', () => {
  const h = heights(world), ok = reach(world, h, -30, 0);
  for (const [id, c] of Object.entries(CAST)) {
    if (c.there && c.hidden && !c.when) continue;
    for (const at of [...(c.hidden ? [] : [c.at]), ...(c.when || []).map((w) => w[1])]) {
      const y = world.height(...at); assert.ok(ok(...at), id);
      for (let a = 0; a < 8; a++) assert.ok(Math.abs(world.height(at[0] + Math.sin(a) * 0.6, at[1] + Math.cos(a) * 0.6) - y) < 0.1, id + ' stands on flat ground');
      for (const p of PROPS) assert.ok(Math.abs(at[0] - p.x) > p.hx + 0.35 || Math.abs(at[1] - p.z) > p.hz + 0.35, id + ' is not inside the ' + p.kind);
    }
  }
  const seen = new Set();
  BOOK.stickers.forEach((q, i) => { assert.ok(ok(...q), `sticker ${i} at ${q}`); seen.add(q.join()); });
  assert.equal(seen.size, 20);
  // (a step with a start line on a roof is jumped, not walked: its things lie on the roofs, not in the alleys)
  for (const m of CITY) for (const st of m.stages) for (const q of st.items || (st.to ? [st.to] : [])) if (st.start) assert.ok(world.height(q[0], q[1]) > 9, m.id + ' on a roof'); else assert.ok(ok(q[0], q[1]), m.id + ' ' + q);
  for (const m of CITY) for (const pl of [m.meet, m.place, ...m.stages.map((st) => st.place), ...CHAPTERS.filter((c) => townOf(c.missions.at(-1)) === 'city').map((c) => c.ending.place)]) for (const [id, q] of Object.entries(pl || {})) { assert.ok(CAST[id]); assert.ok(ok(q[0], q[1]), `${id} in ${m.id}`); }
});
test('a parked van is solid while the story runs and gone after', () => {
  const p = PROPS[0], w = createCity().world, was = w.height(p.x, p.z);
  const f = polyFeature([{ x: p.x - 1, z: p.z - 2 }, { x: p.x - 1, z: p.z + 2 }, { x: p.x + 1, z: p.z + 2 }, { x: p.x + 1, z: p.z - 2 }], p.h, 'car'); w.add(f);
  assert.ok(w.height(p.x, p.z) >= p.h); f.h = 0; assert.equal(w.height(p.x, p.z), was);
});
test('rivals race over open ground, not through walls (a pigeon clears a parked van)', () => {
  for (const m of CITY) for (const st of m.stages) if (st.type === 'race' || st.type === 'follow') {
    const q = new Run({ stages: [st] }), tr = q.track, who = st.rival || st.lead; let y = null;
    for (let t = 0; t < rivalTime(tr, who.v); t += 0.03) { const a = rivalAt(tr, who.v, t), h = world.height(a.x, a.z); if (y !== null) assert.ok(Math.abs(h - y) < (CAST[who.who].bird ? 2.2 : 0.75), `${m.id} at ${a.x.toFixed(1)},${a.z.toFixed(1)}: ${y.toFixed(2)} to ${h.toFixed(2)}`); y = h; }
  }
});
test('from one ring you can skate straight at the next: no building or ramp wall in between', () => {
  // (Hungry Work is three addresses across town: finding the way is the point)
  for (const m of CITY) for (const st of m.stages) if (st.type === 'gates' && m.id !== 'hot-bag') {
    const pts = [...(st.start ? [[st.start.x, st.start.z]] : []), ...st.pts];
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2); if (b[3] !== undefined) continue;   // (a gap to jump)
      for (let k = 1, y = world.height(a[0], a[1]); k <= n; k++) { const h = world.height(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); assert.ok(h - y < 2.6, `${m.id}: ${a.slice(0, 2)} to ${b.slice(0, 2)} meets a ${(h - y).toFixed(1)} m wall`); y = h; }
    }
  }
});
test('the chapter holds together: people, zones, gear, medals, words', () => {
  const ids = new Set(ALL.map((m) => m.id)); assert.equal(ids.size, ALL.length);
  assert.equal(STREETS.length, town.roads.length);
  const speech = [];
  for (const m of ALL) {
    assert.ok(CAST[m.giver], m.id); if (m.after) { assert.ok(ids.has(m.after), m.id); assert.equal(chapterOf(m.after), chapterOf(m.id)); } if (m.gear) assert.ok(STORY_GEAR.some((g) => g.id === m.gear), m.gear);
    if (m.job) { assert.equal(m.medals.length, 3); assert.ok(m.medals[0] < m.medals[1] && m.medals[1] < m.medals[2]); assert.equal(medalFor(m, m.medals[2] + 0.01), null); const lim = m.stages.at(-1).time; if (lim) assert.equal(m.medals[2], lim, m.id + ': bronze is just finishing'); speech.push(m.ask, m.win); }
    for (const st of m.stages) {
      if (st.zone) { const w = { storySpots: townOf(m) === 'city' ? [] : TOWNS[townOf(m)].spots(), spot: (id) => world.spot(id), pockets: world.pockets }, q = w.storySpots.find((s) => s.id === st.zone) || world.spot(st.zone), a = q ? q.start : { x: zoneAt(w, st.zone).center[0], z: zoneAt(w, st.zone).center[1] }; assert.ok(inZone(w, st.zone, a) && !inZone(w, st.zone, { x: a.x + 90, z: a.z + 90 }), st.zone); } if (st.who) assert.ok(CAST[st.who]);
      if (st.tip) for (const touch of [true, false]) assert.ok(MESSAGES.includes(st.tip) && msg(st.tip, { touch }).length < 110, st.tip);
      for (const g of st.list || []) if (g[0] === '@') assert.ok(GROUP_LABEL[g], g);
      speech.push(st.text, st.note || ''); for (const l of st.done || []) { assert.ok(CAST[l.who]); speech.push(l.text); } for (const l of st.lines || []) { assert.ok(CAST[l.who]); speech.push(l.text); }
    }
    for (const l of [...(m.intro || []), ...(m.outro || [])]) { assert.ok(CAST[l.who]); speech.push(l.text); }
  }
  for (const c of CHAPTERS) {
    assert.ok(c.missions.at(-1).finale && c.missions.filter((m) => m.finale).length === 1); assert.ok(STORY_GEAR.some((g) => g.id === JOB_GEAR[c.id]));
    for (const q of [...c.shots, ...c.ending.shots]) { assert.ok([q.a, q.b, q.la, q.lb].every((v) => v.length === 3 && v.every(Number.isFinite)) && q.dur > 2); if (q.show) assert.ok(CAST[q.show]); if (q.at) assert.ok(world.spot(q.at)); speech.push(q.text); for (let i = 0; i <= 20; i++) { const v = q.a.map((c, k) => c + (q.b[k] - c) * i / 20); const y = c.ending.shots.includes(q) && townOf(c.missions.at(-1)) !== 'city' ? TOWNS[townOf(c.missions.at(-1))].ground(v[0], v[2]) : world.height(v[0], v[2]); assert.ok(v[1] > y + 0.3, 'the camera is above ground, all the way: ' + q.text); } }
  }
  for (const c of Object.values(CAST)) speech.push(...c.idle);
  assert.equal(new Set(STORY_GEAR.map((g) => g.id)).size, STORY_GEAR.length);
  for (const t of speech) { assert.ok(t.length <= 200, 'fits the box: ' + t); assert.ok(!/[\u2013\u2014]|\b(tap|click|key|button|press (the|on|a))\b/i.test(t), 'names no control: ' + t); }
});
test('story gear: earned by the story alone, and it stays earned', async () => {
  const n = GEAR.length; globalThis.document ??= undefined;
  const { registerGear } = await import('../src/story/game.js'); registerGear(); registerGear();
  assert.equal(GEAR.length, n + STORY_GEAR.length, 'added once');
  const p = new Progress(null); assert.ok(!p.unlocked(gearById('deck-fivemark')));
  p.best('story-deck-fivemark', 1); p.check(); assert.ok(p.unlocked(gearById('deck-fivemark')));
  const q = new Progress(JSON.parse(JSON.stringify(p.toJSON()))); q.check(); assert.ok(q.unlocked(gearById('deck-fivemark')), 'after a restart');
});
