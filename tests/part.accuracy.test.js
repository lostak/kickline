// Your part (src/part.js): which lines are kept, that every cut falls on a beat of the song and every line's best trick lands on one,
// that the chorus comes in with the last line, and that the pictures keep time with the music.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { ReplayBuffer, snapRide } from '../src/replay.js';
import { CallSheet } from '../src/clip.js';
import { PART, PartPlay, Takes, cardAt, cellOf, cutPart, ruler, songStart, worthOf } from '../src/part.js';
import { Edit } from '../src/edit.js';
import { STATIONS, song } from '../src/radio/compose.js';

const flat = { size: 1000, round: false, rails: [], height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }) }, near = (a, b, e = 1e-6, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} is not ${b}`);
// an afternoon at a park on the real physics: lines of flip tricks, as many pops in each as it says; what main.js does with a bank is done here
function session(lines, { takes = new Takes(), fps = 60 } = {}) {
  const tape = new ReplayBuffer(), sheet = new CallSheet(); let t = 50; const kept = [];
  for (const { pops, value, names, x = 0, secs = 1.2 + pops.length * 1.9 } of lines) {
    const s = createSkater(flat, { x, z: 0, yaw: 0, speed: 5 }); let was = false, first = 0, n = 0, done = false; t += 1;
    for (let i = 0; i < (secs + 3) * fps; i++) {
      const at = i / fps, I = emptyInput(); I.push = at < 1; const p = pops.find((q) => at > q && at < q + 0.25); I.ollie = p !== undefined; const air = !s.grounded; if (air && !was && at > 1) I.press = 'flip'; for (let k = 0; k < 120 / fps; k++) step(flat, s, k ? { ...I, press: null } : I, 1 / 120); t += 1 / fps; tape.push(snapRide(s, t));
      if (was && s.grounded && at > 1 && n < names.length) { first = first || t; sheet.push(t, { name: names[n], points: 100 }); n++; } was = !s.grounded;
      if (!done && at > secs) { done = true; sheet.push(t, { bank: value }); takes.bank(t, { value, names, first }); } if (takes.tick(t, () => tape.f, (a, b) => ({ a, b }), sheet)) kept.push(takes.n);
    }
  }
  return { takes, kept, sheet, t };
}
const L = [{ pops: [1.5], value: 900, names: ['Kickflip'] }, { pops: [1.5, 3.4], value: 4200, names: ['Kickflip', 'Heelflip'], x: 20 }, { pops: [1.5, 3.4, 5.3], value: 12500, names: ['Kickflip', 'Tre Flip', 'Hardflip'], x: 40 }, { pops: [1.6], value: 1500, names: ['Varial Flip'], x: 60 }, { pops: [1.5, 3.3], value: 6100, names: ['Hardflip', 'Ollie'], x: 80 }];
const { takes, sheet } = session(L), P = cutPart(takes.list, { beat: 0.6 });

test('a line is kept once you have rolled away: from before its first trick to after its bank, with its calls, best first', () => {
  assert.equal(takes.list.length, 5); assert.ok(takes.ready); assert.deepEqual(takes.list.map((q) => q.value), [12500, 6100, 4200, 1500, 900]);
  for (const q of takes.list) {
    const a = q.frames[0].t, b = q.frames.at(-1).t; assert.ok(a < q.from && q.from - a <= PART.lead + 1e-6 && b > q.at + 1 && b < q.at + PART.tail + 0.1, 'its stretch'); assert.deepEqual([q.street.a, q.street.b], [a, b], 'and the street of the same time');
    assert.ok(q.frames.every((f, i) => !i || (f.t - q.frames[i - 1].t >= PART.gap - 1e-9 && f.t - q.frames[i - 1].t < 0.06)), 'no more pictures of it than it takes'); assert.equal(q.acts.length, q.names.length); assert.deepEqual(q.sheet.at(q.at + 0.1, b).names, q.names); assert.equal(q.sheet.at(q.at + 0.1, b).value, q.value);
  }
  sheet.clear(); assert.equal(takes.list[0].sheet.at(takes.list[0].at + 0.1).value, 12500, 'its own calls, whatever becomes of the others');
});
test('no line twice, none with a slam, none of next to no points, none cut by being moved, and only the best dozen', () => {
  const again = session([L[1], { ...L[1], value: 5000 }, { ...L[1], value: 3000 }, { ...L[1], x: 45 }]).takes.list; assert.deepEqual(again.map((q) => [q.value, Math.round(q.pos.x)]), [[5000, 20], [4200, 45]], 'the same tricks at the same place: the better one; elsewhere: another line');
  assert.equal(session([{ ...L[0], value: PART.worth - 1 }]).takes.list.length, 0); const T = new Takes(), t0 = takes.list[0]; assert.equal(T.add({ ...t0, frames: t0.frames.map((f) => (f.t > t0.best.a && f.t < t0.best.a + 0.5 ? { ...f, bail: 1 } : f)) }), false);
  const M = new Takes(); M.at('here'); M.bank(t0.at, { value: 999, names: t0.names, first: t0.best.b }); const jump = t0.frames.map((f) => (f.t < t0.from + 0.2 ? { ...f, pos: { ...f.pos, x: f.pos.x + 50 } } : f)); assert.equal(M.tick(t0.at + 2, () => jump, () => null, new CallSheet()), false); assert.equal(M.due, null); M.add({ ...t0 }); M.at('here'); assert.equal(M.list.length, 1); M.at('there'); assert.equal(M.list.length, 0);
  const many = new Takes(); for (let i = 0; i < 20; i++) many.add({ ...t0, value: 1000 + i * 100, names: [`Trick ${i}`] }); assert.equal(many.list.length, PART.most); assert.equal(many.list.at(-1).value, 1800);
  assert.ok(worthOf({ value: 5000, names: ['Kickflip', 'Heelflip', 'Tre Flip'] }) > worthOf({ value: 5000, names: ['Kickflip', 'Kickflip', 'Kickflip'] }));
});
test('time: how long it takes to see a line, and back', () => {
  const E = new Edit(takes.list[0].frames), R = ruler(E); near(R.out(E.from), 0); E.trim(E.from, E.to); near(R.long, E.seconds, 0.02); assert.ok(R.long > E.to - E.from + 0.3, 'its tricks are slow'); for (let i = 0; i <= 40; i++) { const t = E.from + ((E.to - E.from) * i) / 40; near(R.at(R.out(t)), t, 1e-6); } assert.equal(R.at(-1), E.from); assert.equal(R.at(1e9), E.to);
});
test('every cut falls on a beat, and the best trick of every line lands on one, at every tempo the radio has', () => {
  for (const beat of [60 / 74, 60 / 86, 60 / 98, 60 / 112, 60 / 172, 60 / 190]) for (const turn of [0, 1, 2]) {
    const p = cutPart(takes.list, { beat, turn }), on = (s, m) => near(s / beat, Math.round(s / beat), 1e-6, m); assert.equal(p.scenes.length, 6, 'five lines and the best trick once more'); assert.equal(p.lines, 5); assert.equal(p.total, 25200);
    let at = 0; for (const q of p.scenes) {
      near(q.from, at); on(q.from, 'cut'); on(q.long, 'length'); at += q.long; assert.ok(q.long >= 1.1 && q.long < PART.long + 5, `${q.long} s at ${beat}`); near(q.t(0), q.edit.a, 1e-6); near(q.t(q.long), q.edit.b, 1e-6); assert.ok(q.edit.a >= q.take.frames[0].t - 1e-9 && q.edit.b <= q.take.frames.at(-1).t + 1e-9); assert.ok(q.edit.a < q.take.best.a && q.edit.b > q.take.best.b - 1e-6, 'the trick is in it');
      if (!q.again) { near(q.t(q.hit), q.take.best.b, 1e-4, 'landed'); on(q.hit, 'the landing'); for (const s of q.edit.shots.slice(1)) { let o = 0; const R = ruler(q.edit); o = R.out(s.t) - R.out(q.edit.a); near(o / beat, Math.round(o / beat), 1e-3, 'a cut inside a line'); } } for (let i = 1; i < q.edit.shots.length; i++) assert.ok(q.edit.shots[i].cam !== q.edit.shots[i - 1].cam && q.edit.shots[i].t > q.edit.shots[i - 1].t);
      // it goes forward, never faster than it was
      let was = q.t(0); for (let s = 0.02; s < q.long; s += 0.02) { const t = q.t(s); assert.ok(t >= was - 1e-9 && t - was < 0.0206, `${t - was}`); was = t; }
    } near(at, p.long);
  }
});
test('the order: a good one first, the best one last and its trick again, slower; leave one out and it is out; another turn is another cut', () => {
  const v = P.scenes.map((q) => q.take.value); assert.equal(v[0], 6100); assert.deepEqual(v.slice(-2), [12500, 12500]); assert.ok(P.scenes.at(-1).again && P.scenes.at(-1).rate() < 0.5); assert.deepEqual([...v].sort((a, b) => a - b), [900, 1500, 4200, 6100, 12500, 12500]); assert.notEqual(P.scenes.at(-1).edit.shots[0].cam, P.scenes.at(-2).edit.shots[P.scenes.at(-2).edit.shotAt(P.scenes.at(-2).take.best.a)].cam);
  const out = cutPart(takes.list, { beat: 0.6, without: [takes.list[0].id] }); assert.equal(out.scenes.at(-1).take.value, 6100); assert.equal(out.lines, 4); assert.equal(cutPart([], {}), null); assert.equal(cutPart(takes.list.slice(0, 1)).scenes.length, 2);
  const cams = (p) => p.scenes.map((q) => q.edit.shots.map((s) => s.cam).join()).join(' '); assert.notEqual(cams(cutPart(takes.list, { beat: 0.6, turn: 1 })), cams(P)); assert.equal(cams(cutPart(takes.list, { beat: 0.6 })), cams(P)); assert.ok(new Set(P.scenes.flatMap((q) => q.edit.shots.map((s) => s.cam))).size >= 4, cams(P));
});
test('the chorus comes in with the last line, at every station', () => {
  let n = 0, hit = 0; for (const S of STATIONS) for (let k = 0; k < 6; k++) { const H = song(S.id, k), p = cutPart(takes.list, { beat: H.bar / 4 }), x = songStart(H, p), beat = H.bar / 4; near(x / beat, Math.round(x / beat), 1e-6); assert.ok(x >= 0 && x + p.long < H.long, `${S.id}: the song is long enough`); n++; if (H.parts.some((q) => q.name === 'B' && Math.abs(q.bar * H.bar - x - p.scenes.at(-2).from) < 1e-6)) hit++; } assert.equal(hit, n);
});
test('it plays: with the music where there is some, by itself where there is none, and every scene is a clean cut', () => {
  for (const [fps, music] of [[60, true], [24, true], [60, false]]) {
    let c = 0, cuts = 0, ticks = 0; const p = new PartPlay(P, () => (music ? c : null)); let was = null; while (!p.done && ticks < 9000) { const dt = Math.min(0.05, 1 / fps); c += dt * (music ? 1.001 : 1); const { frame, dt: d } = p.advance(dt); ticks++; if (music && !p.done) assert.ok(Math.abs(p.s - c) < 0.03, `${p.s} at ${c}`); if (p.cut) { cuts++; assert.equal(d, 0); } else assert.ok(d >= 0 && d < 0.06); assert.ok(p.f.length && Number.isFinite(frame.pos.x)); was = frame; }
    assert.ok(was && p.done); assert.equal(cuts, P.scenes.length - 1); near(ticks / fps, P.long, 0.2);
  }
  // after a hiccup it catches up at once, and it never goes back
  let c = 1; const p = new PartPlay(P, () => c); p.seek(1); c = 3; p.advance(0.05); near(p.s, 3); c = 2.5; p.advance(0.02); near(p.s, 3); p.held = true; c = 9; p.advance(0.05); near(p.s, 3); const cam = p.camera({ ...flat, rails: [] }); assert.ok(cam.fov > 10 && Number.isFinite(cam.pos.x + cam.look.y));
});
test('what is written over it: your name and the park at first, the game and the points over black at the end, nothing in between', () => {
  const who = { name: 'Ana', place: 'Denver Skatepark' }, at = (s) => cardAt(P, s, who); near(at(0).dark, 1); assert.deepEqual([at(1.5).big, at(1.5).small, at(1.5).k, at(1.5).dark], ['Ana', 'Denver Skatepark', 1, 0]); assert.equal(at(PART.title + 0.01), null); assert.equal(at(P.long / 2), null);
  near(at(P.long).dark, 1); near(at(P.long).k, 1); assert.equal(at(P.long).small, '5 lines · 25,200 points'); for (let s = 0; s < P.long; s += 1 / 30) { const a = at(s), b = at(s + 1 / 30); assert.ok(Math.abs((a ? a.k : 0) - (b ? b.k : 0)) < 0.2 && Math.abs((a ? a.dark : 0) - (b ? b.dark : 0)) < 0.2, `${s}`); }
  for (const beat of [0.32, 0.55, 0.75]) assert.ok(cellOf(beat) * beat > 1 && cellOf(beat) * beat < 2.2);
});
