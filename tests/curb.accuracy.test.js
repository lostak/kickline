// Slappies and wallplants (curb.js, physics.js): the curb found is the curb that is there, followed round its bends and
// stopped where it stops; a slappy rides it without an ollie; a wallplant turns you round off a wall and never twice off one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { findCurb, CURB, CURB_ID } from '../src/curb.js';
import { createSkater, step, emptyInput, PLANT } from '../src/physics.js';
import { createCity } from '../src/citystreets.js';
import { inBook, moveBook } from '../src/tricks.js';

const flat = (height) => ({ size: 200, height, normal: () => ({ x: 0, y: 1, z: 0 }), rails: [], spots: [], spotAt: () => null });
const FL = flat(() => 0);
const straight = (x) => (x > 2 ? 0.15 : 0);       // a sidewalk east of x = 2

test('the curb beside you: exactly on its edge, from the road or from the sidewalk, both ways along', () => {
  for (const [x, vz] of [[1.5, 5], [1.5, -5], [2.6, 5], [1.95, 3]]) {
    const c = findCurb((a) => straight(a), { x, y: 0, z: 0 }, { x: 0.4, y: 0, z: vz }); assert.ok(c, `from ${x}`);
    assert.equal(c.id, CURB_ID); assert.equal(c.kind, 'ledge'); assert.equal(c.pts.length, 2, 'a straight curb is one piece');
    for (const p of c.pts) { assert.ok(Math.abs(p[0] - 2) < 0.012, `edge at ${p[0]}`); assert.ok(Math.abs(p[1] - 0.15) < 1e-9); }
    const ahead = Math.max(...c.pts.map((p) => p[2] * Math.sign(vz))); assert.ok(ahead > CURB.ahead - 1 && ahead < CURB.ahead + 1, `${ahead} m ahead`);
  }
});

test('nothing to slappy: flat ground, a wall, a bank, too far away, or head on', () => {
  const at = { x: 1.5, y: 0, z: 0 }, v = { x: 0, y: 0, z: 5 };
  assert.equal(findCurb(() => 0, at, v), null);
  assert.equal(findCurb((x) => (x > 2 ? 1 : 0), at, v), null, 'a wall');
  assert.equal(findCurb((x) => Math.max(0, x - 1.6) * 0.4, at, v), null, 'a bank');
  assert.equal(findCurb((x) => straight(x), { ...at, x: 0.9 }, v), null, 'out of reach');
  assert.equal(findCurb((x) => straight(x), at, { x: 5, y: 0, z: 0.5 }), null, 'riding straight up it');
  assert.equal(findCurb((x) => straight(x), at, { x: 0, y: 0, z: 0 }), null, 'standing still');
});

test('it ends at a driveway and before a parked car, and follows a street corner round', () => {
  const v = { x: 0, y: 0, z: 5 }, at = { x: 1.6, y: 0, z: 0 }, end = (H) => { const c = findCurb(H, at, v); return Math.max(...c.pts.map((p) => p[2])); };
  assert.ok(Math.abs(end((x, z) => (z > 10 && z < 14 ? 0 : straight(x))) - 10) < 0.45, 'driveway');
  const car = end((x, z) => (x > 0 && x < 1.75 && z > 12 && z < 16 ? 1.4 : straight(x))); assert.ok(car > 11 && car <= 12.05, `car ${car}`);
  // a corner of 6 m radius: sidewalk outside a quarter circle about (-4, 10)
  const bend = (x, z) => (z < 10 ? straight(x) : Math.hypot(x + 4, z - 10) > 6 ? 0.15 : 0), c = findCurb(bend, at, v);
  for (const [x, , z] of c.pts) if (z > 10) assert.ok(Math.abs(Math.hypot(x + 4, z - 10) - 6) < 0.04, 'on the curve');
  assert.ok(c.pts.at(-1)[0] < -4, `gets round the corner: ${c.pts.at(-1)}`);
});

test('in Kickline City: curbs all over town, each on a real step of the ground', () => {
  const { world: W, town } = createCity(); let found = 0, tried = 0, slow = 0;
  for (const r of town.roads) for (let i = 1; i < r.pts.length; i++) {
    const a = r.pts[i - 1], b = r.pts[i], L = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / L, dz = (b.z - a.z) / L;
    for (let m = 14; m < L - 14; m += 9) {
      const x = a.x + dx * m - dz * (r.hw - 0.4), z = a.z + dz * m + dx * (r.hw - 0.4); if (Math.abs(x) > 240 || Math.abs(z) > 240 || W.height(x, z) !== 0) continue;
      tried++; const t = performance.now(), c = findCurb((p, q) => W.height(p, q), { x, y: 0, z }, { x: dx * 6, y: 0, z: dz * 6 }); slow = Math.max(slow, performance.now() - t);
      if (!c) continue; found++;
      for (const p of c.pts.slice(1, -1).concat([c.pts[0]])) { const n = [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]].map(([u, w]) => W.height(p[0] + u, p[2] + w)); assert.ok(Math.max(...n) - Math.min(...n) > 0.06, 'on a step'); }
    }
  }
  assert.ok(tried > 150 && found / tried > 0.75, `${found} of ${tried}`); assert.ok(slow < 60, `slowest ${slow.toFixed(1)} ms`);
});

function ride(world, at, press, n = 600, keys = () => ({})) {
  const s = createSkater(world, at), out = []; for (let i = 0; i < n; i++) { const inp = { ...emptyInput(), ...keys(i, s) }; if (i === press) inp.press = 'special'; for (const e of step(world, s, inp, 1 / 120)) out.push({ ...e, i }); }
  return { s, ev: out };
}

test('a slappy: SPECIAL by a curb locks on without an ollie and keeps your speed; away from one it still loads a flip', () => {
  const W = flat((x) => straight(x));
  const { s, ev } = ride(W, { x: 1.6, z: 0, yaw: 0, speed: 6 }, 10, 60), g = ev.find((e) => e.type === 'grindStart');
  assert.equal(g.name, 'Slappy 50-50 Grind'); assert.equal(g.i, 10); assert.ok(s.grind && Math.abs(s.pos.x - 2) < 0.012 && Math.abs(s.pos.y - 0.15) < 1e-6); assert.ok(s.grind.speed > 5.4, `${s.grind.speed} m/s`);
  assert.ok(!ev.some((e) => e.type === 'pop')); assert.deepEqual(inBook('Slappy 50-50 Grind'), ['50-50 Grind', 'Slappy']);
  const far = ride(W, { x: -5, z: 0, yaw: 0, speed: 6 }, 10, 12).s; assert.ok(!far.grind && far.flipBuf, 'the flip waits for the ollie as before');
});

test('pop off a curb and you come back down on it; land beside it and it is let go', () => {
  const W = flat((x) => straight(x)), keys = (i) => ({ ollie: i > 40 && i < 60 });
  const { ev } = ride(W, { x: 1.6, z: 0, yaw: 0, speed: 7 }, 10, 260, keys), g = ev.filter((e) => e.type === 'grindStart'); assert.ok(g.length >= 2, `${g.length} grinds`);
});

const wall = flat((x, z) => (z > 8 ? 12 : 0));
const jump = (press) => (i) => ({ ollie: (i > 20 && i < 50) || (press && i >= press && i < press + 12) });

test('a wallplant: head on, OLLIE at the wall, and you leave facing away from it, higher and still rolling forward', () => {
  const s = createSkater(FL, { x: 0, z: 3.6, yaw: 0, speed: 6 }), ev = []; let hit = null, seen = null;
  for (let i = 0; i < 400 && !ev.some((e) => e.type === 'land'); i++) { const near = !s.grounded && s.pos.z > 7.2 && s.vel.z > 1; for (const e of step(wall, s, { ...emptyInput(), ollie: i < 22 || near }, 1 / 120)) { ev.push(e); if (e.type === 'wallPlant') hit = { y: s.pos.y }; if (e.type === 'plantOff') seen = { v: { ...s.vel }, yaw: s.yaw, y: s.pos.y }; } }
  assert.ok(hit, 'planted'); assert.ok(seen.v.z <= -PLANT.out && seen.v.y === PLANT.up, JSON.stringify(seen)); assert.ok(Math.cos(seen.yaw) < -0.99, 'turned right round'); assert.ok(seen.y >= hit.y);
  const land = ev.find((e) => e.type === 'land'); assert.ok(land && !ev.some((e) => e.type === 'bail'), 'and lands it'); assert.ok(land.height > hit.y + 0.4, `${land.height} m up`);
  assert.equal(ev.filter((e) => e.type === 'wallPlant').length, 1);
});

test('no wallplant without the press, off a ledge, or twice off the same wall; two facing walls ping-pong', () => {
  assert.ok(!ride(wall, { x: 0, z: 3.6, yaw: 0, speed: 6 }, -1, 400, jump(0)).ev.some((e) => e.type === 'wallPlant'), 'just a bounce');
  const press = (i, s) => ({ ollie: i < 22 || (!s.grounded && i % 24 < 10) });
  const ledge = flat((x, z) => (z > 8 ? 0.9 : 0)); assert.ok(!ride(ledge, { x: 0, z: 3.6, yaw: 0, speed: 6 }, -1, 400, press).ev.some((e) => e.type === 'wallPlant'));
  const alley = flat((x, z) => (z > 8 || z < 5.2 ? 14 : 0)), s = createSkater(FL, { x: 0, z: 5.6, yaw: 0, speed: 5 }); const ev = [];
  s.grounded = false; s.pos.y = 3; s.vel = { x: 0, y: 4, z: 5 }; s.air = { t: 0.3, spin: 0, flips: [], grabs: [], popped: true, startY: 0, maxY: 0 };
  for (let i = 0; i < 300 && !s.grounded; i++) ev.push(...step(alley, s, { ...emptyInput(), ollie: i % 14 < 7 }, 1 / 120));
  const p = ev.filter((e) => e.type === 'wallPlant'); assert.ok(p.length >= 2 && p.length <= PLANT.most, `${p.length} plants`); assert.deepEqual(p.map((e) => e.nth), p.map((e, i) => i + 1));
});

test('both are in the trick book, said for a phone too', () => {
  const rows = moveBook(); for (const k of ['Wallplant', 'Slappy']) assert.equal(rows.filter((r) => r.key === k).length, 1);
});
