// Chapter Five, In Green (src/story/chapter5.js): the lines are where they say, on ground you can skate; the curb and the
// wall they lead to really take a slappy and a wallplant; it is night when the story says so and never after.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCity } from '../src/citystreets.js';
import { createSkater, step, emptyInput, PLANT } from '../src/physics.js';
import { DOODLES, linesNow, rounded, strip } from '../src/story/chalk.js';
import { track, at } from '../src/drive.js';
import { StoryLog, meets, GROUP_LABEL } from '../src/story/engine.js';
import { BOOK, CHAPTERS, chapterOf } from '../src/story/book.js';
import { msg } from '../src/controls.js';

const { world, town } = createCity(), C = CHAPTERS[4], H = (x, z) => world.height(x, z), M = (id) => C.missions.find((m) => m.id === id);
const lines = C.missions.flatMap((m) => (m.chalk ? [m.chalk, ...(m.also || [])] : []).map((l) => [m.id, l]));

test('the green lines lie on the ground, clear of parked cars, and the ground drawings are flat', () => {
  assert.ok(lines.length >= 7);
  for (const [id, l] of lines) {
    const s = strip(l, H), tr = track(rounded(l)); for (let i = 1; i < s.pos.length; i += 3) assert.ok(s.pos[i] < 0.35, `${id} climbs a wall`);
    for (let d = 0; d <= tr.len; d += 0.5) { const p = at(tr, d); for (const c of town.cars) { const a = (p.x - c.x) * c.dx + (p.z - c.z) * c.dz, b = (p.x - c.x) * c.dz - (p.z - c.z) * c.dx; assert.ok(Math.abs(a) > c.len / 2 || Math.abs(b) > c.wid / 2 + 0.1, `${id} runs under a car at ${p.x.toFixed(1)},${p.z.toFixed(1)}`); } }
  }
  for (const m of C.missions) for (const [kind, x, z, yaw, up] of m.doodles || []) {
    assert.ok(DOODLES.includes(kind), kind); const y = H(x, z);
    if (up) { const nx = Math.sin(yaw), nz = Math.cos(yaw); assert.ok(y < 0.3 && H(x - nx * 0.2, z - nz * 0.2) > up + 1, `${m.id}: ${kind} is on a wall`); for (const k of [-0.3, 0.3]) assert.ok(H(x - nx * 0.2 + nz * k, z - nz * 0.2 - nx * k) > up + 1, 'the wall is wide enough'); }
    else for (const [a, b] of [[1.2, 1.2], [-1.2, 1.2], [1.2, -1.2], [-1.2, -1.2]]) assert.ok(Math.abs(H(x + a, z + b) - y) < 0.2, `${m.id}: ${kind} at ${x},${z}`);
  }
});

// rolling along the first line, SPECIAL where it climbs: the board is on that curb
test('The Green One: the line leads you onto a curb that takes a slappy', () => {
  const l = M('green-one').chalk, edge = l[2][0], s = createSkater(world, { x: 44.7, z: 26, yaw: Math.PI, speed: 5 }); let name = null, z = 0;
  assert.ok(Math.abs(H(edge - 0.2, 16) - H(edge + 0.2, 16)) > 0.07, 'it is drawn on the edge');
  for (let i = 0; i < 300 && !name; i++) { const inp = emptyInput(); inp.steer = 0; if (s.pos.z < l[2][1]) { inp.press = i % 20 ? null : 'special'; } for (const e of step(world, s, inp, 1 / 120)) if (e.type === 'grindStart') { name = e.name; z = s.pos.z; } }
  assert.ok(name, 'no grind'); assert.ok(meets({ name }, '@slappy'), name); assert.ok(z < l[2][1] + 1 && z > l[3][1] - 3, `at ${z}`); assert.ok(Math.abs(s.pos.x - edge) < 0.25);
});

// straight along the second line, an ollie and one more: the foot goes where the footprint is
test('One Foot Up: the line leads you to a wall that takes a wallplant, by the footprint', () => {
  const l = M('one-foot-up').chalk, shoe = M('one-foot-up').doodles.find((d) => d[0] === 'shoe'); let best = null;
  for (let go = 1.2; go < 4 && !best; go += 0.2) {
    const s = createSkater(world, { x: l[0][0], z: l[0][1], yaw: -Math.PI / 2, speed: 6 }); let down = 0, popped = -1;
    for (let i = 0; i < 1200 && !best; i++) {
      const inp = emptyInput(); inp.push = s.grounded; const far = s.pos.x - shoe[1];
      if (popped < 0 && far < go + 2.2) inp.ollie = far > go; if (popped >= 0 && far < 1.1 && !down) { inp.ollie = true; down = i; } 
      for (const e of step(world, s, inp, 1 / 120)) { if (e.type === 'pop' && popped < 0) popped = i; if (e.type === 'wallPlant') best = { name: e.name, y: s.pos.y, z: s.pos.z, far }; }
      if (s.bail > 0) break;
    }
  }
  assert.ok(best, 'no wallplant'); assert.ok(meets({ name: best.name }, '@wallplant'), best.name); assert.ok(Math.abs(best.z - shoe[2]) < 0.8, 'beside the footprint'); assert.ok(best.y > 0.2 && best.y < 1.8, `foot at ${best.y}`);
  assert.ok(PLANT.minInto < 6);
});

test('the new goals: which tricks count, a label each, and tips that suit the device', () => {
  assert.ok(meets({ name: 'Slappy 50-50 Grind' }, '@slappy')); assert.ok(!meets({ name: '50-50 Grind' }, '@slappy')); assert.ok(meets({ name: 'Slappy 50-50 Grind' }, '@rail'), 'a slappy is a grind too');
  assert.ok(meets({ name: 'Wallplant' }, '@wallplant')); assert.ok(!meets({ name: 'Wallride' }, '@wallplant')); assert.ok(GROUP_LABEL['@slappy'] && GROUP_LABEL['@wallplant']);
  for (const t of ['storySlappy', 'storyWall', 'storyGreen']) { assert.match(msg(t, { touch: true }), /SPECIAL|OLLIE/); assert.ok(!/Space|\bI\b/.test(msg(t, { touch: true })), t); assert.ok(!/SPECIAL|OLLIE/.test(msg(t, {})), t); }
});

test('Teo is out at night: the light changes with the mission and the lines are green, then gone', () => {
  const night = [...C.missions, ...C.jobs].filter((m) => m.mood).map((m) => m.id); assert.deepEqual(night, ['before-the-birds', 'the-broken-brush', 'in-green', 'job-round', 'job-lights']);
  for (const c of CHAPTERS) for (const m of [...c.missions, ...c.jobs, ...c.shots, ...c.ending.shots]) assert.ok(!m.mood || ['day', 'golden', 'dusk', 'night', 'dark'].includes(m.mood));
  const log = new StoryLog(BOOK, null); for (const c of CHAPTERS.slice(0, 4)) for (const m of c.missions) log.finish(m.id);
  let want = 0; for (const m of C.missions) { want += m.chalk ? 1 : 0; const on = linesNow(log, BOOK.missions); assert.equal(on.length, want, m.id); assert.ok(on.every((q) => chapterOf(q.id).ink === '#7dff8a')); log.finish(m.id); }
  assert.deepEqual(linesNow(log, BOOK.missions).map((m) => m.id), ['somebody-blue'], 'washed off, and a blue one is there');
  // an old mission skated again has its own chapter's lines, up to its own
  const old = linesNow(log, BOOK.missions, 'size-two').map((m) => m.id); assert.deepEqual(old, ['not-ours', 'through-lunch', 'size-two']); assert.equal(chapterOf('size-two').ink, undefined, 'in Juno\'s own purple');
});
