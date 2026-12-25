// Chapter Six, Round and Round (src/story/chapter6.js): the hydrants it sends you to are there and take a spin, the blue
// lines are on ground you can skate, clear of parked cars, and nobody meets Ro before they should.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCity } from '../src/citystreets.js';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { postNear, natasName } from '../src/natas.js';
import { DOODLES, linesNow, rounded, strip } from '../src/story/chalk.js';
import { track, at } from '../src/drive.js';
import { StoryLog, meets, GROUP_LABEL } from '../src/story/engine.js';
import { BOOK, CAST, CHAPTERS, chapterOf } from '../src/story/book.js';
import { LAST } from '../src/story/chapter6.js';
import { msg } from '../src/controls.js';

const { world, town } = createCity(), C = CHAPTERS[5], H = (x, z) => world.height(x, z), M = (id) => C.missions.find((m) => m.id === id);

test('the blue lines lie on the ground, clear of parked cars, and the drawings beside them are flat', () => {
  const lines = C.missions.filter((m) => m.chalk).map((m) => [m.id, m.chalk]); assert.equal(lines.length, 3);
  for (const [id, l] of lines) {
    const s = strip(l, H), tr = track(rounded(l)); for (let i = 1; i < s.pos.length; i += 3) assert.ok(s.pos[i] < 0.35, `${id} climbs a wall`);
    for (let d = 0; d <= tr.len; d += 0.5) { const p = at(tr, d); for (const c of town.cars) { const a = (p.x - c.x) * c.dx + (p.z - c.z) * c.dz, b = (p.x - c.x) * c.dz - (p.z - c.z) * c.dx; assert.ok(Math.abs(a) > c.len / 2 || Math.abs(b) > c.wid / 2 + 0.1, `${id} runs under a car at ${p.x.toFixed(1)},${p.z.toFixed(1)}`); } }
  }
  for (const m of C.missions) for (const [kind, x, z] of m.doodles || []) { assert.ok(DOODLES.includes(kind), kind); for (const [a, b] of [[1.2, 1.2], [-1.2, 1.2], [1.2, -1.2], [-1.2, -1.2]]) assert.ok(Math.abs(H(x + a, z + b) - H(x, z)) < 0.2, `${m.id}: ${kind} at ${x},${z}`); }
});

test('Somebody Blue: the line leads to a hydrant, and following it you can get up there and go round', () => {
  const l = M('somebody-blue').chalk, end = l.at(-1), p = postNear(world, end[0], end[1], 2); assert.ok(p, 'no hydrant at the end of the line'); let best = null;
  const a = l[0], yaw = Math.atan2(p.x - a[0], p.z - a[1]);
  for (let pop = 0.6; pop < 1.1 && !best; pop += 0.06) {
    const s = createSkater(world, { x: a[0], z: a[1], yaw, speed: 6 }); let up = false;
    for (let i = 0; i < 1400 && !best; i++) {
      const inp = emptyInput(), d = Math.hypot(p.x - s.pos.x, p.z - s.pos.z), g = s.grind && s.grind.post ? s.grind : null; if (g) up = true;
      if (g) { inp.steer = Math.max(-1, Math.min(1, g.bal * 6)); inp.ollie = g.turn > Math.PI * 4 && g.turn < Math.PI * 4 + 0.6; } else if (!up) inp.ollie = d > pop * Math.hypot(s.vel.x, s.vel.z) && d < 14;
      for (const e of step(world, s, inp, 1 / 120)) if (e.type === 'grindEnd' && e.clean) best = e.name; if (s.bail > 0) break;
    }
  }
  assert.ok(best, 'no spin'); assert.ok(meets({ name: best }, '@natas') && meets({ name: best }, '@natas720'), best);
});

test('the tags are at hydrants, the last hydrant is where the round ends, and the goals read the real names', () => {
  for (const [x, z] of M('brass-tags').stages[0].items) assert.ok(postNear(world, x, z, 3.2), `nothing to read at ${x},${z}`);
  assert.ok(postNear(world, LAST[0], LAST[1], 0.1)); const g = M('round-and-round').stages[0].pts.at(-1); assert.ok(Math.hypot(g[0] - LAST[0], g[1] - LAST[1]) < 8);
  assert.ok(meets({ name: natasName(0) }, '@natas') && !meets({ name: natasName(6.3) }, '@natas720') && meets({ name: natasName(12.6) }, '@natas720') && meets({ name: natasName(20) }, '@natas720') && !meets({ name: '50-50 Grind' }, '@natas')); assert.ok(GROUP_LABEL['@natas'] && GROUP_LABEL['@natas720']);
  assert.match(msg('storyNatas', { touch: true }), /OLLIE/); assert.ok(!/Space/.test(msg('storyNatas', { touch: true })) && !/OLLIE/.test(msg('storyNatas', {})));
});

test('Ro is nowhere before you catch up, and the blue goes on and is gone in its turn', () => {
  assert.ok(CAST.ro.hidden); assert.deepEqual(CAST.ro.when.map((w) => w[0]), ['a-turn-and-a-half']); const order = C.missions.map((m) => m.id), met = order.indexOf('a-turn-and-a-half');
  C.missions.forEach((m, i) => { const said = JSON.stringify([m.intro, m.stages, m.outro]).includes('"ro"'); if (i < met) assert.ok(!said, `${m.id} has Ro in it too early`); });
  for (const j of C.jobs) if (j.giver === 'ro') assert.ok(order.indexOf(j.after) >= met, j.id);
  const log = new StoryLog(BOOK, null); for (const c of CHAPTERS.slice(0, 5)) for (const m of c.missions) log.finish(m.id); let want = 0;
  for (const m of C.missions) { want += m.chalk ? 1 : 0; const on = linesNow(log, BOOK.missions); assert.equal(on.length, want, m.id); assert.ok(on.every((q) => chapterOf(q.id).ink === '#5ab8ff')); log.finish(m.id); }
  assert.ok(linesNow(log, BOOK.missions).every((q) => chapterOf(q.id) === CHAPTERS[6]), 'the blue is gone, and the next chapter\'s has begun');
});
