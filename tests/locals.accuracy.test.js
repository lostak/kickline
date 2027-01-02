// Locals (src/locals.js): what they skate is really skated, they never fall, leave the park or stand in your way, and a
// party sees the same one drop in at the same moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Locals, LC, Go, hangSpot, thingsToSkate, wears } from '../src/locals.js';
import { World, polyFeature, createWorld } from '../src/world.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { pointInPoly } from '../src/geo.js';
import { STOPS } from '../src/tour.js';
import { GEAR, SELF } from '../src/progress.js';

const park = (id) => { const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))); return assembleLevel({ id: `way/${d.park ? d.park.id : 0}`, name: id, lat: d.lat, lon: d.lon, ring: d.park ? ringOf(d.park) : [], parkTags: d.park ? d.park.tags : {}, around: d.around, terrain: null, lidar: null, radius: d.radius }); };
const made = {}, at = (id) => { if (!made[id]) { const L = park(id), q = new Locals({ world: L.world, spot: L.spot, poly: L.poly, seed: Locals.seedOf(id) }); while (q.work(200)); made[id] = { L, q }; } return made[id]; };
const PARKS = ['livi', 'taghazout', 'miyashita', 'millstreet'];

test('they stand on flat ground in the park, an arm apart, off the place you start from, with the park in front of them', () => {
  for (const id of PARKS) {
    const { L, q } = at(id), c = L.spot.center, s = L.spot.start; assert.ok(q.n >= 2, id);
    for (const w of q.who) {
      assert.ok(!L.poly || pointInPoly(w.x, w.z, L.poly), `${id}: in the park`); const h = L.world.height(w.x, w.z); for (let a = 0; a < 6; a++) assert.ok(Math.abs(L.world.height(w.x + 0.4 * Math.sin(a), w.z + 0.4 * Math.cos(a)) - h) < 0.06, `${id}: flat`);
      assert.ok(Math.hypot(w.x - s.x, w.z - s.z) > 2.4, `${id}: not where you start`); assert.ok(Math.sin(w.yaw) * (c[0] - w.x) + Math.cos(w.yaw) * (c[1] - w.z) > 0, `${id}: facing the park`);
    }
    for (let i = 1; i < q.n; i++) assert.ok(Math.hypot(q.who[i].x - q.who[i - 1].x, q.who[i].z - q.who[i - 1].z) > 1.2, 'an arm apart');
  }
});
test('every run is a real one: on the ground or in the air over it, in the park, no jump cuts, something landed, back with the others', () => {
  for (const id of PARKS) {
    const { L, q } = at(id); assert.equal(q.runs.length, LC.runs, `${id}: ${q.runs.length} runs out of ${q.tried} goes`);
    for (const r of q.runs) {
      assert.ok(r.did >= 1 && r.dur >= LC.shortest && r.dur <= LC.longest, `${id}: ${r.did} in ${r.dur}`); let was = r.at(0), air = 0;
      assert.ok(Math.hypot(was.pos.x - q.from.x, was.pos.z - q.from.z) < 0.1, 'it starts in front of them');
      for (let t = 1 / 30; t < r.dur; t += 1 / 30) {
        const s = r.at(t), g = L.world.height(s.pos.x, s.pos.z, false, s.pos.y); assert.equal(s.bail || 0, 0); assert.ok(s.pos.y > g - 0.12, `${id}: never under the ground (${(s.pos.y - g).toFixed(2)})`);
        assert.ok(!L.poly || pointInPoly(s.pos.x, s.pos.z, L.poly), 'in the park'); assert.ok(Math.hypot(s.pos.x - was.pos.x, s.pos.z - was.pos.z) < 0.85, 'no jump (a rail pulls you on by half a metre)'); if (!s.grounded) air++; was = s;
      }
      assert.ok(air > 4, 'off the ground at some time'); const e = r.at(r.dur); const far = Math.hypot(e.pos.x - q.from.x, e.pos.z - q.from.z); assert.ok(far < LC.stroll + 0.5 && Math.hypot(e.vel.x, e.vel.z) < 2, 'back, and slow');
      // (from a little way off they walk: on the flat, and in time for the next turn)
      if (far > LC.home + 0.1) { assert.ok(r.dur + far / LC.walk < LC.slot - 2, 'time to walk'); for (let t = 0; t <= 1; t += 0.05) assert.ok(Math.abs(L.world.height(e.pos.x + (q.from.x - e.pos.x) * t, e.pos.z + (q.from.z - e.pos.z) * t) - L.world.height(q.from.x, q.from.z)) < 0.35, 'nothing in the way'); }
    }
  }
});
test('the clock says whose turn it is: the same for everybody, everyone gets one, one at a time, and nobody skips about', () => {
  const { L, q } = at('livi'), b = new Locals({ world: L.world, spot: L.spot, poly: L.poly, seed: Locals.seedOf('livi') }); while (b.work(200)); const turns = new Set();
  for (let t = 1e9; t < 1e9 + 40 * LC.slot; t += LC.slot / 3) { const x = q.turn(t); assert.deepEqual({ ...x, run: 0 }, { ...b.turn(t), run: 0 }); assert.equal(x.run.dur, b.turn(t).run.dur); turns.add(x.k); for (let k = 0; k < q.n; k++) { const s = q.pose(k, t); assert.equal(!!s.rides && k !== x.k, false); assert.deepEqual(s.pos, b.pose(k, t).pos); } }
  assert.equal(turns.size, q.n);
  // from one frame to the next, over three turns: walked, rolled and flown, never put somewhere else
  for (let k = 0; k < q.n; k++) { let was = null; for (let t = 1e9; t < 1e9 + 3 * LC.slot; t += 1 / 30) { const p = q.pose(k, t).pos; if (was) assert.ok(Math.hypot(p.x - was.x, p.z - was.z) < 0.85, `${k} at ${(t - 1e9).toFixed(2)}: ${Math.hypot(p.x - was.x, p.z - was.z).toFixed(2)} m`); was = p; } }
});
test('filming stops when its time is up, goes on where it was, and comes to an end where nothing can be skated', () => {
  const { L } = at('livi'), q = new Locals({ world: L.world, spot: L.spot, poly: L.poly, seed: 5 }); let clock = 0, calls = 0; while (q.work(1.5, () => (clock += 0.5))) calls++; assert.ok(calls > 50 && q.ready, `${calls} frames`);
  const b = new World([{ id: 't', features: [], rails: [], start: { x: 0, z: 0, yaw: 0 }, gates: [] }], { size: 60, extra: [], round: true }), flat = new Locals({ world: b, spot: { bounds: [-20, 20, -15, 15], center: [0, 0], start: { x: 0, z: 0, yaw: 0 } } }); while (flat.work(100)); assert.ok(flat.runs.length, 'flat ground is enough'); assert.ok(flat.tried <= LC.seeds);
  const wall = polyFeature([{ x: -30, z: -30 }, { x: 30, z: -30 }, { x: 30, z: 30 }, { x: -30, z: 30 }].map((p) => p), 0.4), none = hangSpot(new World([{ id: 't', features: [], rails: [], start: { x: 0, z: 0, yaw: 0 }, gates: [] }], { size: 60, extra: [wall], round: true }), { bounds: [-2.5, 2.5, -2.5, 2.5], center: [0, 0], start: { x: 0, z: 0 } }); assert.equal(none, null, 'too small: nobody there');
  const small = new Locals({ world: b, spot: { bounds: [-2.5, 2.5, -2.5, 2.5], center: [0, 0], start: { x: 0, z: 0 } } }); assert.equal(small.n, 0); assert.equal(small.work(5), false); assert.deepEqual(small.list(1, 0.1, { x: 0, z: 0 }), []); assert.equal(small.cheer(9e9, { x: 0, z: 0 }, 1), 0);
});
test('a ledge is started from either end, what is too high or has no run-up is left alone', () => {
  const W = { rails: [{ kind: 'ledge', pts: [[-3, 0.4, 0], [3, 0.4, 0]] }, { kind: 'rail', pts: [[-3, 1.4, 8], [3, 1.4, 8]] }, { kind: 'ledge', pts: [[14, 0.4, -3], [14, 0.4, 3]] }, { kind: 'ledge', pts: [[0, 0.4, 0], [0.5, 0.4, 0]] }, { kind: 'rail', gone: true, pts: [[-3, 0.4, 2], [3, 0.4, 2]] }], height: () => 0 }, b = [-20, 20, -12, 12];
  const all = thingsToSkate(W, { bounds: b, inside: (x, z) => x > -20 && x < 20 && Math.abs(z) < 12 }); assert.deepEqual(all.map((q) => [q.x, q.z, q.dx, q.dz].map((v) => Math.round(v) + 0)), [[-3, 0, 1, 0], [3, 0, -1, 0], [14, -3, 0, 1], [14, 3, 0, -1]]);
  assert.equal(thingsToSkate(W, { bounds: b, inside: (x, z) => x > -6 && x < 20 && Math.abs(z) < 12 }).filter((q) => q.z === 0 && q.dx > 0).length, 0, 'the run-up would be in the street');
});
test('a good line of yours is cheered by those who stand near, better lines by more of them, never by the one riding', () => {
  const { q } = at('livi'), me = { x: q.hang.x, z: q.hang.z + 4 }; let t = 1e9; const turn = () => q.turn(t); while (!q.pose(turn().k, t).rides) t += 0.5; const rider = turn().k;
  assert.equal(q.cheer(LC.cheer - 1, me, t), 0); assert.equal(q.cheer(5e4, { x: me.x + LC.near + 2, z: me.z }, t), 0);
  q.said.clear(); assert.equal(q.cheer(2000, me, t), 1); q.said.clear(); assert.equal(q.cheer(20000, me, t), Math.min(3, q.n - 1)); assert.ok(!q.said.has(rider));
  const L = q.list(t + 0.9, 0.016, me); assert.equal(L.length, q.n); assert.equal(L.filter((o) => o.bubble).length, q.n - 1); assert.equal(L[rider].bubble, null); for (const o of L) { assert.ok(o.quiet && o.id[0] === '~'); if (o.bubble) assert.ok(o.bubble.age >= 0 && o.bubble.age < 1000 && o.bubble.text); }
  assert.equal(q.list(t + 5.5, 0.016, me).filter((o) => o.bubble).length, 0, 'and it is over after a moment');
});
test('those who stand turn their heads to you when you come by, no further than a body turns; and no two are dressed alike', () => {
  const { q } = at('livi'), w = q.who[0], t = 1e9 + 0.2; for (let i = 0; i < 90; i++) q.list(t, 1 / 30, { x: w.x + 3, z: w.z + 1 }); const a = q.yaws[0], want = Math.atan2(3, 1), d = Math.atan2(Math.sin(want - w.yaw), Math.cos(want - w.yaw)), got = Math.atan2(Math.sin(a - w.yaw), Math.cos(a - w.yaw));
  if (q.turn(t).k !== 0) assert.ok(Math.abs(got - Math.max(-1.1, Math.min(1.1, d))) < 0.05, `${got} ${d}`);
  const ids = new Set([...GEAR, ...SELF].map((g) => g.id)); for (let seed = 1; seed < 60; seed++) { const L = [0, 1, 2].map((k) => wears(seed, k)); for (const o of L) for (const id of o.look.split(',')) assert.ok(ids.has(id), id); for (const i of [2, 8]) assert.equal(new Set(L.map((o) => o.look.split(',')[i])).size >= (i === 2 ? 3 : 2), true); assert.equal(new Set(L.map((o) => o.name)).size, 3); assert.equal(new Set(L.map((o) => o.color)).size, 3); }
  assert.equal(Locals.seedOf('livi'), Locals.seedOf('livi')); assert.notEqual(Locals.seedOf('livi'), Locals.seedOf('fdr'));
});
test('the built-in maps have them too, and a go that fails is never shown', () => {
  const W = createWorld(), fine = []; for (const id of ['harbor-plaza', 'ledge-row', 'the-flats'].filter((q) => W.spot(q) && W.spot(q).id === q)) { const q = new Locals({ world: W, spot: W.spot(id), seed: 3 }); while (q.work(200)); fine.push([id, q.n, q.runs.length]); } assert.ok(fine.length && fine.every((f) => f[1] >= 2 && f[2] >= 1), JSON.stringify(fine));
  const { L, q } = at('livi'); let bad = 0; for (let s = 1; s < 30; s++) { const g = new Go(L.world, q.from, q.things, s, { inside: q.inside }); while (!g.done) g.tick(); if (g.why) { bad++; assert.equal(g.frames, null); } } assert.ok(bad > 3);
});
test('at every park of the World Tour somebody stands there to bet with you: not in a hole, on the ground of the park', () => {
  for (const { id } of STOPS) {
    const L = park(id), q = new Locals({ world: L.world, spot: L.spot, poly: L.poly, beds: L.beds || [], seed: Locals.seedOf(id) }), h = q.hang; assert.ok(q.n >= (['derby', 'seylynn'].includes(id) ? 1 : 3), `${id}: ${q.n}`);
    let walls = 0; for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; walls += [2, 4, 6, 8].some((r) => L.world.height(h.x + Math.sin(a) * r, h.z + Math.cos(a) * r) > h.y + 0.7); } assert.ok(walls < 6, `${id}: walls on ${walls} sides`); assert.ok(h.y > L.world.height(L.spot.start.x, L.spot.start.z) - 1, `${id}: a story down`);
    for (const w of q.who) { assert.ok(q.inside(w.x, w.z), id); assert.ok(Math.abs(L.world.height(w.x, w.z) - h.y) < 0.11, id); }
  }
});
test('at Etnies and Derby, where there was nobody or nobody who could drop in, they skate now', () => { for (const id of ['etnies', 'derby']) { const { q } = at(id); assert.ok(q.runs.length >= 3, `${id}: ${q.runs.length} runs`); } });
