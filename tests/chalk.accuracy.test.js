// Chapter Four's own rules (src/story/chalk.js, the follow step in engine.js): the chalk lies on the ground and goes
// where the board goes, it's gone after the rain, and whoever leads can be followed but not forgotten about.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCity } from '../src/citystreets.js';
import { CHALK, DOODLES, linesNow, rounded, strip } from '../src/story/chalk.js';
import { AHEAD, EASE_OFF, Run, StoryLog, meets } from '../src/story/engine.js';
import { BOOK, CAST, CHAPTERS } from '../src/story/book.js';
import { tuned } from '../src/story/tune.js';
import { Flight } from '../src/over.js';
import { followRide, solidHeights } from './storybot.js';

const { world } = createCity(), C = CHAPTERS[3], H = (x, z) => world.height(x, z);
test('a line starts and ends where it says, passes near every point, and never turns on the spot', () => {
  const pts = [[0, 0], [20, 0], [20, 20], [40, 20]], r = rounded(pts); assert.deepEqual(r[0], { x: 0, z: 0 }); assert.deepEqual(r.at(-1), { x: 40, z: 20 });
  for (const p of pts) assert.ok(Math.min(...r.map((q) => Math.hypot(q.x - p[0], q.z - p[1]))) < CHALK.round * 0.5);
  for (let i = 2; i < r.length; i++) { const a = Math.atan2(r[i - 1].x - r[i - 2].x, r[i - 1].z - r[i - 2].z), b = Math.atan2(r[i].x - r[i - 1].x, r[i].z - r[i - 1].z), d = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))); assert.ok(d < 0.45, String(d)); }
});
test('the strip lies on the ground, as wide as chalk, and stops at a wall instead of hanging down it', () => {
  const step = (x) => (x > 10 ? 1 : 0), s = strip([[0, 0], [20, 0]], step); let tris = 0;
  for (let i = 0; i < s.pos.length; i += 3) assert.ok(Math.abs(s.pos[i + 1] - step(s.pos[i]) - CHALK.lift) < 1e-9);
  assert.ok(Math.abs(Math.abs(s.pos[2] - s.pos[5]) - CHALK.width) < 1e-9); assert.equal(s.uv.at(-2), 20, 'u is metres');
  for (let i = 0; i < s.idx.length; i += 3) { const y = [0, 1, 2].map((k) => s.pos[s.idx[i + k] * 3 + 1]); assert.ok(Math.max(...y) - Math.min(...y) < CHALK.jump); tris++; }
  assert.equal(tris, 2 * (Math.ceil(20 / CHALK.step) - 1), 'one piece left out');
  for (let i = 0; i < s.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => s.idx[i + k] * 3), P = s.pos, up = (P[b + 2] - P[a + 2]) * (P[c] - P[a]) - (P[b] - P[a]) * (P[c + 2] - P[a + 2]); assert.ok(up > 0, 'it faces up'); }
});
test('chalk appears with its mission, stays, and the rain takes all of it', () => {
  const log = new StoryLog(BOOK, null), M = BOOK.missions, n = () => linesNow(log, M).length; assert.equal(n(), 0, 'none in Chapter One'); for (const c of CHAPTERS.slice(0, 3)) for (const m of c.missions) log.finish(m.id);
  let want = 0; for (const m of C.missions) { want += m.chalk ? 1 : 0; assert.equal(n(), want, 'there before ' + m.id); assert.equal(linesNow(log, M, m.id).length, want); if (!m.washed) log.finish(m.id); }
  log.finish('chalk'); assert.deepEqual(linesNow(log, M).map((m) => m.id), ['green-one'], 'Juno\'s are washed off, a green one is there'); const again = linesNow(log, M, 'chalk'); assert.equal(again.length, want, 'drawn again to skate it again'); assert.ok(again.every((m) => C.missions.includes(m)));
});
test('the lines are drawn on real ground: on streets and squares, the drawings flat, none inside a wall', () => {
  for (const m of C.missions) for (const [kind, x, z] of m.doodles || []) {
    assert.ok(DOODLES.includes(kind), kind); const y = [[0, 0], [1.2, 1.2], [-1.2, 1.2], [1.2, -1.2], [-1.2, -1.2]].map(([a, b]) => H(x + a, z + b)); assert.ok(Math.max(...y) - Math.min(...y) < 0.2, `${m.id}: ${kind} at ${x},${z} ${y}`);
  }
  for (const m of C.missions) if (m.chalk) { let high = 0; const s = strip(m.chalk, H); for (let i = 1; i < s.pos.length; i += 3) if (s.pos[i] > 1.6) high++; if (m.id !== 'the-rude-bit') assert.equal(high, 0, m.id); }
});
test('whoever leads: steady, waits for you, and is lost only after a while out of reach', () => {
  const st = { type: 'follow', start: { x: 0, z: 0, yaw: 0 }, pts: [[0, 100]], lead: { who: 'juno', v: 5 }, r: 16, lose: 4 }, mk = () => { const r = new Run({ stages: [st] }); r.live = true; return r; }, dt = 1 / 60;
  let r = mk(); assert.ok(Math.abs(r.rider().z - AHEAD) < 1e-9); let t = 0, out = null; while (!out && t < 60) { const q = r.rider(); out = r.tick(dt, { x: 0, y: 0, z: q.z - 4 }, world); t += dt; }
  assert.equal(out, 'done'); assert.ok(Math.abs(t - ((100 - AHEAD) / 5 + 5 / 6)) < 0.3, 'at their own pace ' + t); assert.equal(r.progress(), '100%');
  r = mk(); t = 0; out = null; let slow = 9, seen = null; while (!out && t < 60) { out = r.tick(dt, { x: 0, y: 0, z: 0 }, world); t += dt; if (t > 2) slow = Math.min(slow, r.v); if (r.losing !== null && seen === null) seen = r.losing; }
  assert.equal(out, 'fail'); assert.equal(r.why, 'lost'); assert.ok(slow >= 5 * EASE_OFF - 1e-6 && slow < 4.2, 'eases off ' + slow); assert.ok(seen > 3.9 && t > 4 + 2, String(t));
  // a slam: out of reach for three seconds, then back beside them: nothing lost
  r = mk(); for (let i = 0; i < 60 * 9; i++) { const q = r.rider(); assert.notEqual(r.tick(dt, { x: 0, y: 0, z: i > 120 && i < 300 ? q.z - 18 : q.z - 3 }, world), 'fail'); } assert.equal(r.losing, null);
  const e = tuned({ id: 'x', stages: [st] }, 1.25).stages[0]; assert.equal(e.lead.v, 4); assert.equal(e.lose, 5); assert.equal(e.lead.who, 'juno');
});
test('every ride behind somebody can be ridden by a plain rider, without cutting across a wall', () => {
  const h = solidHeights(world); let n = 0;
  for (const m of [...BOOK.missions, ...BOOK.jobs]) for (const st of m.stages) if (st.type === 'follow') { const q = followRide(world, h, new Run({ stages: [st] })); assert.equal(q.why, 'done', `${m.id} ${JSON.stringify(q)}`); assert.ok(q.far < st.lose * 0.6, `${m.id}: never far behind for long (${q.far.toFixed(1)} s)`); n++; }
  assert.equal(n, 3);
});
test('the new goals read the names the game really gives', () => {
  for (const [g, yes, no] of [['@stairs', ['Down 5 stairs', 'Up 3 stairs'], ['5 m gap', 'Over a bench']], ['@table', ['Over a lunch table'], ['Over a bench', 'Over a café table']], ['@gap', ['4 m gap', '13 ft gap'], ['3 m drop']], ['@plant', ['Invert', 'Eggplant', 'Fakie Andrecht', 'Ho-Ho'], ['Axle Stall', 'Fastplant']]]) { for (const t of yes) assert.ok(meets({ name: t }, g), t); for (const t of no) assert.ok(!meets({ name: t }, g), t); }
  // the lunch tables at Picnic Corner, jumped from the little ramp
  const f = new Flight(), a = { x: 145, z: 14 }, b = { x: 149, z: 14 }; f.start(a); for (let i = 0; i <= 40; i++) f.move({ x: a.x + (b.x - a.x) * i / 40, y: 1.4, z: 14 }, 0.0125); assert.deepEqual(f.land({ ...b, y: 0 }, world, { popped: true }).map((q) => q.name), ['Over a lunch table']);
  assert.equal(CAST.juno.size, 0.8);
});
