// Chapter Nine, The Filmer (src/story/chapter9.js, reel.js, screen.js): what you skate is what the sheet shows, the last
// tape stays a surprise, what Sal asks for are the tricks it says, and everybody and everything stands where there is room.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCity } from '../src/citystreets.js';
import { Run, StoryLog, inZone, meets, offLot, rivalTime, lineOf, zoneAt, medalFor } from '../src/story/engine.js';
import { BOOK, CAST, CHAPTERS } from '../src/story/book.js';
import { easeOf, tuned } from '../src/story/tune.js';
import { Reel, REEL, framed } from '../src/story/reel.js';
import { SHEET } from '../src/story/screen.js';
import { FLATS, PIVOT } from '../src/tricks.js';
import { FLAT_POSE } from '../src/flatland.js';
import { followRide, reach, heights, ride, solidHeights } from './storybot.js';

const { world, town } = createCity(), C = CHAPTERS[8], H = (x, z) => world.height(x, z), M = (id) => [...C.missions, ...C.jobs].find((m) => m.id === id), h = solidHeights(world), order = C.missions.map((m) => m.id);
const film = (reel, tag, secs, dt = 1 / 60) => { let n = 0; for (let t = 0; t < secs; t += dt) reel.roll(tag, t, () => `${tag}${n++}@${t.toFixed(1)}`); };
const when = (p) => +p.split('@')[1];

test('a take is spread over the whole of it, however long, and never more pictures than there is room for', () => {
  for (const secs of [3, 12, 40, 190]) {
    const r = new Reel(); film(r, 'dess', secs); const P = r.pics('dess').map(when); assert.ok(P.length <= REEL.max && P.length >= Math.min(REEL.max / 2, secs / REEL.every - 1), `${secs} s: ${P.length}`);
    assert.equal(P[0], 0); const gaps = P.slice(1).map((t, i) => t - P[i]), big = Math.max(...gaps); assert.ok(big < Math.min(...gaps) * 2.3 + 0.1, `${secs}: ${gaps}`); assert.ok(secs - P.at(-1) < big * 2 + 0.1, 'to the end');
  }
});

test('a step begun again is a new take, and the old one stays until there is something on the new one', () => {
  const r = new Reel(); film(r, 'dess', 8); const old = r.pics('dess').length; r.roll('dess', 0, () => null); assert.equal(r.pics('dess').length, old, 'nothing in front of the lens yet');
  r.roll('dess', 0.1, () => 'new@0'); assert.deepEqual(r.pics('dess'), ['new@0']); r.stop(); film(r, 'pim', 1); assert.equal(r.pics('dess').length, 1); assert.equal(r.count, 1 + r.pics('pim').length);
});

test('the sheet: 3, 2, 1, then everything in the order it was filmed, once, and never a word about the last tape', () => {
  const r = new Reel(); for (const t of ['dess', 'sal', 'pim', 'you']) film(r, t, 4); const all = r.pics('all'); assert.ok(!all.some((p) => p.startsWith('pim')), 'a surprise'); assert.deepEqual([...new Set(all.map((p) => p.split(/\d/)[0]))], ['dess', 'sal', 'you']);
  assert.deepEqual([0.1, REEL.leader / 2, REEL.leader - 0.1].map((t) => r.at('all', t).count), [3, 2, 1]);
  const seen = []; for (let t = REEL.leader + 0.01; t < 40; t += 0.05) { const p = r.at('all', t).pic; if (p !== seen.at(-1)) seen.push(p); } assert.deepEqual(seen, all); assert.equal(r.at('all', 99).pic, all.at(-1), 'and stays on the last');
  assert.equal(r.at('all', REEL.leader + all.length / REEL.fps + 0.01, true).pic, all[0], 'on the lot it goes round'); assert.equal(r.at('pim', 0).pic, r.pics('pim')[0], 'no countdown'); assert.equal(r.at('end', 5).pic, r.pics('pim').at(-1));
  assert.deepEqual(new Reel().at('all', 5), { card: true }); assert.deepEqual(new Reel().at('pim', 0), { card: true }, 'a save from another day has nothing on tape');
});

test('the camera is on who you follow: all of them in it, in the shape of the sheet, on any screen', () => {
  assert.ok(Math.abs(SHEET.w / SHEET.h - REEL.w / REEL.h) < 0.01);
  for (const [w, hh] of [[824, 1720], [1720, 824], [2560, 1440], [400, 400]]) for (const fx of [0.1, 0.5, 0.95]) for (const tall of [0.05, 0.2, 0.4]) for (const you of [null, 0.3, 0.7]) {
    const y = hh * 0.6, top = y - tall * hh, b = framed(w, hh, { x: fx * w, y }, { x: fx * w, y: top }, you && you * w); assert.ok(Math.abs(b.w / b.h - 16 / 9) < 0.01); assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= w + 0.01 && b.y + b.h <= hh + 0.01);
    assert.ok(fx * w >= b.x && fx * w <= b.x + b.w); if (tall * hh * 1.6 <= w * 9 / 16) assert.ok(top >= b.y - 0.01 && y <= b.y + b.h + 0.01, 'head to feet');
    if (you && you > fx && b.x > 0 && b.x + b.w < w) assert.ok(fx * w >= b.x + b.w / 2 - 0.01, 'and more of what is on their side of you than on yours');
  }
});

test('every step that is filmed has a take of its own, and the ending shows them; Pim comes last', () => {
  const tags = C.missions.flatMap((m) => m.stages.filter((s) => s.reel).map((s) => s.reel)); assert.deepEqual([...new Set(tags)], ['dess', 'sal', 'sal2', 'ines', 'pim', 'you']); assert.equal(M('dont-look-round').stages[0].reel, 'pim'); assert.equal(M('dont-look-round').stages[0].lead.who, 'pim');
  assert.deepEqual(C.ending.shots.filter((s) => s.film).map((s) => s.film), ['all', 'pim', 'end']); const all = C.ending.shots[0]; assert.ok(all.dur > REEL.leader + 5, 'time to see some of it'); assert.ok(C.ending.shots.every((s) => s.mood === 'night'));
  for (const s of C.ending.shots.filter((s) => s.film)) for (const [e, l] of [[s.a, s.la], [s.b, s.lb]]) { assert.ok(e[2] < SHEET.z - 8 && Math.abs(l[0] - SHEET.x) < 1 && l[2] > 180, 'looking at the front of it'); const d = SHEET.z - e[2]; for (const f of [0.25, 0.5, 0.75]) assert.ok(H(e[0] + (l[0] - e[0]) * f, e[2] + d * f) < 1, 'nothing in between'); }
});

test('the sheet hangs where there is room: nothing in it, nothing under it, not in the way of what you build', () => {
  for (let x = -5; x <= 5; x += 0.5) for (const z of [-0.6, 0, 0.6]) assert.ok(H(SHEET.x + x, SHEET.z + z) < 0.3, `something at ${x}`);
  const B = zoneAt(world, 'empty-lot').bounds; assert.ok(SHEET.z > B[3] || offLot(world, 'empty-lot', { k: 'ledge', x: SHEET.x, z: SHEET.z, yaw: 0 }), 'past where a piece can go'); for (const c of town.cars) assert.ok(Math.hypot(c.x - SHEET.x, c.z - SHEET.z) > 5.5);
});

test('everybody has room, in every mission and at the end, facing the sheet', () => {
  const at = [['home', 'sal', CAST.sal.at]]; for (const m of C.missions) for (const q of [m.place, m.meet, ...m.stages.map((s) => s.place)]) if (q) for (const [id, a] of Object.entries(q)) at.push([m.id, id, a]);
  for (const [m, id, [x, z]] of at) { assert.ok(CAST[id], id); assert.ok(H(x, z) < 0.3, `${m}: ${id} stands on something`); for (const [a, b] of [[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]) assert.ok(Math.abs(H(x + a, z + b) - H(x, z)) < 0.2, `${m}: ${id} against a wall`); assert.ok(town.cars.every((c) => Math.hypot(c.x - x, c.z - z) > 1.6), `${m}: ${id} by a car`); }
  const E = Object.values(C.ending.place); assert.equal(E.length, 14); E.forEach((a, i) => E.forEach((b, j) => { if (i < j) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 1.8); }));
  for (const [x, z, yaw] of E) { const d = Math.hypot(SHEET.x - x, SHEET.z - z); assert.ok((Math.sin(yaw) * (SHEET.x - x) + Math.cos(yaw) * (SHEET.z - z)) / d > 0.85, 'looking at the film'); }
  for (const s of C.ending.shots) if (s.you) assert.ok(E.every((a) => Math.hypot(a[0] - s.you[0], a[1] - s.you[1]) > 1.8), 'and so do you');
});

test('six tapes and eight posters: on the ground, and you can roll to them all', () => {
  const go = reach(world, heights(world), -20, -5); for (const [x, z] of [...M('four-hundred-hours').stages[0].items, ...M('job-posters').stages[0].pts]) { assert.ok(H(x, z) < 1.2 && go(x, z), `${x},${z}`); assert.ok(town.cars.every((c) => Math.hypot(c.x - x, c.z - z) > 1.6), `a parked car on ${x},${z}`); }
  const g = ride(world, h, M('job-posters').stages[0].start, M('job-posters').stages[0].pts); assert.ok(g && g.slams === 0 && medalFor(M('job-posters'), g.t) === 'gold', `${g && g.t}`);
});

test('Dess and Pim can be kept in the picture, and Ines can be beaten but not by much', () => {
  for (const id of ['hold-it-steady', 'dont-look-round']) { const q = followRide(world, h, new Run({ stages: [tuned(M(id), easeOf(id)).stages[0]] })); assert.equal(q.why, 'done', id + JSON.stringify(q)); assert.equal(q.slams, 0); }
  const st = tuned(M('every-film-needs-one'), easeOf('every-film-needs-one')).stages[0], r = ride(world, h, { ...st.start, x: st.start.x + 1.8 }, st.pts), them = rivalTime(lineOf(st), st.rival.v); assert.ok(r && r.slams === 0); assert.ok(r.t < them - 0.8 && r.t > them * 0.7, `you ${r.t.toFixed(1)}, Ines ${them.toFixed(1)}`);
});

test('what Sal asks for: every flatland trick there is counts, a plain manual does not, and it has to be on the square', () => {
  const flat = Object.values(FLATS).map((f) => f.name); assert.ok(flat.length >= 5); for (const n of flat) { assert.ok(FLAT_POSE[n], n); assert.ok(meets({ name: n }, '@flat'), n); }
  for (const n of ['Manual', 'Nose Manual', 'Kickflip', 'Caveman']) assert.ok(!meets({ name: n }, '@flat'), n); assert.ok(meets({ name: PIVOT.name }, '@pivot'));
  const r = new Run(M('one-square')), home = { x: CAST.sal.at[0], z: CAST.sal.at[1] }; assert.ok(inZone(world, 'elm-square', home), 'Sal is on it'); assert.equal(r.trick({ name: flat[0] }, world, { x: 0, z: 0 }), null, 'elsewhere'); assert.equal(r.trick({ name: flat[0] }, world, home), 'step');
  for (const n of r.st.list) { const t = n === '@pivot' ? PIVOT.name : n; assert.ok(n[0] === '@' || flat.includes(n), n); r.trick({ name: t }, world, home); } assert.equal(r.i, 2, 'the three of them');
  for (const n of M('job-square-four').stages[0].list) assert.ok(flat.includes(n), n);
});

test('Sal is nowhere before you are sent there, Pim is told nothing, and it comes after Chapter Eight', () => {
  const met = order.indexOf('one-square'); assert.ok(CAST.sal.hidden && CAST.sal.when[0][0] === order[met - 2]); C.missions.forEach((m, i) => { if (i < met) assert.ok(!JSON.stringify([m.intro, m.stages, m.outro, m.place]).includes('"sal"'), m.id); }); for (const j of C.jobs) if (j.giver === 'sal') assert.ok(order.indexOf(j.after) >= met);
  const log = new StoryLog(BOOK, null); for (const c of CHAPTERS.slice(0, 8)) for (const m of c.missions) log.finish(m.id); assert.equal(log.next().id, order[0]); for (const id of order) { assert.equal(log.next().id, id); log.finish(id); } assert.equal(log.next(), CHAPTERS[9].missions[0]);
  assert.ok(M('saturday-night').intro.find((l) => l.who === 'pim' && /couldn't find one/.test(l.text)), 'Pim still thinks there is no ending');
});
