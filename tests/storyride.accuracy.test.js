// Every clock in the story, ridden with the game's own physics by a plain rider (push and steer, no tricks;
// tests/storybot.js): you can beat it, with room, and it isn't given away.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCity } from '../src/citystreets.js';
import { lineOf, rivalTime } from '../src/story/engine.js';
import { BOOK, CAST } from '../src/story/book.js';
import { townOf } from '../src/story/towns.js';
import { easeOf, tuned } from '../src/story/tune.js';
import { solidHeights, ride } from './storybot.js';

const { world } = createCity(), h = solidHeights(world);
for (const m of [...BOOK.missions, ...BOOK.jobs].filter((q) => townOf(q) === 'city').map((q) => tuned(q, easeOf(q.id)))) for (const [i, st] of m.stages.entries()) {
  const pts = st.pts || st.items || (st.to && [[...st.to, st.r]]);
  if (!pts || !(st.time || st.rival) || m.id === 'job-roofs') continue;   // (the roofs need ollies)
  test(`${m.name}: ${st.text}`, () => {
    const last = i && m.stages[i - 1], c = CAST[last && last.type === 'talk' ? last.who : m.giver], home = c.when ? c.when.at(-1)[1] : c.at, before = last && last.zone, from = st.start || (before && { ...world.spot(before).start, speed: 0 }) || { x: home[0] + 2, z: home[1] + (m.giver === 'wen' ? 2 : 0), yaw: 0 };
    const r = ride(world, h, from, pts); assert.ok(r, 'got there'); if (process.env.TIMES) console.log(m.id, r.t.toFixed(1), r.slams);
    const limit = st.time || rivalTime(lineOf(st), st.rival.v), t = r.t + r.slams * (st.slip || 0);
    assert.ok(t < limit * 0.94, `${t.toFixed(1)} s of ${limit.toFixed(1)}`);
    assert.ok(t > limit * 0.25, `not given away: ${t.toFixed(1)} s of ${limit.toFixed(1)}`);
    if (m.medals) assert.ok(t < m.medals[1] && m.medals[0] > r.t * 0.7, `silver by plain riding (${t.toFixed(1)}), gold ${m.medals[0]} within reach`);
  });
}
// the ramps with no clock to beat: roll in straight and you come out the other side on your feet
test('the Titan can be ridden out by anyone who stays straight', () => {
  const st = BOOK.missions.find((m) => m.id === 'the-long-wait').stages[0], r = ride(world, h, st.start, st.pts, { max: 30 });
  assert.ok(r && r.slams === 0, JSON.stringify(r));
});
