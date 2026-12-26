// The night the power went off (src/dynamo.js, src/blackout.js, story Chapter Twelve): wheels that shine as you roll, lamps that
// wake under them and stay awake, the light and the windows that come back with each, and a Round anybody can ride.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCity } from '../src/citystreets.js';
import { DYNAMO, Dynamo, Grid, headOf } from '../src/dynamo.js';
import { LAMPS, SHINE, addLamp, emptyField, lightField, withLamps } from '../src/nightlight.js';
import { facadeMaterial } from '../src/facade.js';
import * as THREE from '../vendor/three.module.min.js';
import { Run, StoryLog, UNDER, cleanSave } from '../src/story/engine.js';
import { BOOK } from '../src/story/book.js';
import { CHAPTER12, ROUND } from '../src/story/chapter12.js';
import { tuned } from '../src/story/tune.js';

const { world, town } = createCity(), find = (id) => BOOK.missions.find((m) => m.id === id) || BOOK.jobs.find((m) => m.id === id), P = (x, z) => ({ x, y: world.height(x, z), z });
const roll = (d, v, t) => { for (let i = 0; i < t * 60; i++) d.tick(1 / 60, v); return d.k; };

test('wheels shine as brightly as you roll, and it goes when you stop', () => {
  const d = new Dynamo(); assert.equal(d.k, 0); assert.ok(d.out && !d.hot);
  assert.ok(roll(d, 1.5, 4) < DYNAMO.wakes, 'walking pace wakes nobody'); assert.ok(!d.out, 'but it is a light');
  assert.ok(roll(d, 6, 2) > 0.9 && d.hot, 'two seconds at a push'); assert.ok(roll(d, 0, 0.5) > DYNAMO.out, 'a slam is no disaster'); roll(d, 0, 4); assert.ok(d.out);
  assert.ok(Math.abs((() => { const a = new Dynamo(), b = new Dynamo(); for (let i = 0; i < 100; i++) a.tick(0.02, 5); for (let i = 0; i < 20; i++) b.tick(0.1, 5); return a.k - b.k; })()) < 1e-9, 'the same on any frame rate');
});
test('a lamp wakes when you are under it, from any lane, and is awake once', () => {
  const g = new Grid(town.lamps); assert.equal(g.lamps.length, 141, 'as the story says'); assert.ok(CHAPTER12.shots[0].text.includes('hundred and forty-one'));
  const l = town.lamps.findIndex((q) => Math.abs(q.x + 59) < 1 && Math.abs(q.z + 46.9) < 1); assert.ok(l >= 0);
  for (const z of [-44, -40, -37.6]) assert.ok(g.under({ x: -59, z }).includes(l), 'at z ' + z); assert.ok(!g.under({ x: -59, z: -30 }).includes(l)); assert.ok(!g.under({ x: -45, z: -40 }).includes(l));
  assert.ok(g.wake(l)); assert.ok(!g.wake(l)); assert.deepEqual(g.on, [l]); assert.ok(!g.under({ x: -59, z: -40 }).includes(l)); assert.ok(!g.wake(9999));
});
test('the lamps you woke are in the save, and only lamps', () => {
  const g = new Grid(town.lamps); for (const i of [0, 3, 77, 140]) g.wake(i); const t = g.toString(); assert.match(t, /^[0-9a-f]+$/); assert.ok(t.length <= 36);
  assert.deepEqual([...new Grid(town.lamps, t).on].sort((a, b) => a - b), [0, 3, 77, 140]); assert.equal(new Grid(town.lamps, '').toString(), ''); assert.ok(new Grid(town.lamps, 'f'.repeat(64)).on.length === 141, 'never more than there are');
  assert.equal(cleanSave({ lamps: t }, BOOK).lamps, t); for (const bad of ['xyz', 5, 'f'.repeat(65), {}]) assert.equal(cleanSave({ lamps: bad }, BOOK).lamps, undefined);
});
test('lamp by lamp adds up to the light all of them give at once', () => {
  const L = town.lamps.slice(0, 40), half = world.size + 12, all = lightField({ lamps: L, half }), f = emptyField({ half }); for (const l of L) addLamp(f, l, DYNAMO.block);
  let worst = 0, lit = 0; for (let i = 0; i < all.px.length; i += 4) for (let c = 0; c < 3; c++) { worst = Math.max(worst, Math.abs(all.px[i + c] - f.px[i + c])); if (all.px[i + c] > 40) lit++; } assert.ok(worst <= 1, `off by ${worst}`); assert.ok(lit > 500);
});
test('windows come back round a lamp that is awake, and nowhere else', () => {
  const half = world.size + 12, f = emptyField({ half }), l = town.lamps[10], h = headOf(l); addLamp(f, l, DYNAMO.block);
  const at = (x, z) => f.px[(Math.floor((z + half) * f.N / (2 * half)) * f.N + Math.floor((x + half) * f.N / (2 * half))) * 4 + 3] / 255;
  assert.ok(at(h.x, h.z) > 0.95); assert.ok(at(h.x + 20, h.z) > 0.5); assert.equal(at(h.x + DYNAMO.block + 2, h.z), 0); assert.equal(at(h.x, h.z + DYNAMO.block + 2), 0);
});
test('with the power on none of it is in the way: no lamp, no window and no program changes', () => {
  assert.equal(LAMPS.dark.value, 0); assert.equal(LAMPS.beam.value.w, 0); assert.ok(SHINE > 10 && SHINE < 25);
  const std = () => ({ uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader });
  const m = withLamps(new THREE.MeshStandardMaterial()), sh = std(); m.onBeforeCompile(sh); assert.equal(sh.uniforms.uBeam, LAMPS.beam); assert.equal(sh.uniforms.uBeamDir, LAMPS.dir); assert.match(sh.fragmentShader, /if \(uBeam\.w > 0\.0\)/);
  globalThis.document ??= { createElement: () => ({ getContext: () => null }) }; let f = std(); try { facadeMaterial().onBeforeCompile(f); } catch (e) { f = null; } if (f) { assert.equal(f.uniforms.uDark, LAMPS.dark); assert.match(f.vertexShader, /uDark > 0\.0 \? smoothstep/); assert.match(f.fragmentShader, /#define uGlow \(uGlow \* vFt\.z\)/); }
});
test('the lamps come on in the order of the Round, near ones before far ones', () => {
  const g = new Grid(town.lamps), o = g.order(ROUND); assert.equal(new Set(o).size, 141); const at = (x, z) => o.indexOf(g.at(x, z));
  assert.ok(at(1, -46.9) < at(-59, -46.9) && at(-59, -46.9) < at(-153.2, -63) && at(-153.2, -63) < at(-153.2, 87)); assert.ok(at(224, -56) > 36, 'off the Round, later');
});
test('a wake step: every one of its lamps, any order, and only while you shine', () => {
  const r = new Run({ stages: [{ type: 'wake', pts: [[-59, -46.9], [1, -46.9]] }] }); assert.equal(r.tick(0.1, P(1, -40), world, false, 0.3), null, 'too slow'); assert.equal(r.tick(0.1, P(1, -40), world, false, 0.9), 'tick'); assert.equal(r.progress(), '1/2');
  assert.equal(r.tick(0.1, P(1, -40), world, false, 0.9), null, 'once'); assert.deepEqual(r.target(P(0, 0)), { x: -59, z: -46.9, y: undefined }); assert.equal(r.tick(0.1, P(-59, -38), world, false, 0.7), 'done');
  for (const m of [...BOOK.missions, ...BOOK.jobs]) for (const st of m.stages) if (st.type === 'wake') for (const [x, z] of st.pts) assert.ok(new Grid(town.lamps).at(x, z) >= 0, `${m.id}: a lamp at ${x}, ${z}`); assert.ok(UNDER > DYNAMO.reach);
});
test('keep: out for too long in a row and it is missed; a push in time and it is not; an easier try gives longer', () => {
  const st = { type: 'gates', pts: [[0, 900]], keep: 2 }, r = new Run({ stages: [st] }); for (let i = 0; i < 18; i++) assert.equal(r.tick(0.1, P(0, 0), world, false, 0), null); assert.equal(r.tick(0.1, P(0, 0), world, false, 0.5), null);
  for (let i = 0; i < 19; i++) assert.equal(r.tick(0.1, P(0, 0), world, false, 0), null, 'from the start again'); let e = null; for (let i = 0; i < 3 && !e; i++) e = r.tick(0.1, P(0, 0), world, false, 0); assert.equal(e, 'fail'); assert.equal(r.why, 'dark');
  assert.equal(tuned({ stages: [st] }, 1.5).stages[0].keep, 3); const n = new Run({ stages: [{ type: 'gates', pts: [[0, 900]] }] }); for (let i = 0; i < 90; i++) assert.equal(n.tick(0.1, P(0, 0), world, false, 0), null, 'no other step asks for light');
});
test('rolling the Round wakes every lamp along it, and everybody who waits is beside it', () => {
  const m = find('the-round'), st = m.stages[0], g = new Grid(town.lamps), way = [[st.start.x, st.start.z], ...st.pts]; for (let i = 1; i < way.length; i++) for (let k = 0; k <= 60; k++) for (const q of g.under({ x: way[i - 1][0] + (way[i][0] - way[i - 1][0]) * k / 60, z: way[i - 1][1] + (way[i][1] - way[i - 1][1]) * k / 60 })) g.wake(q);
  assert.ok(g.on.length >= 34, `${g.on.length} lamps`);
  for (const [id, [x, z]] of Object.entries(m.place)) { let d = Infinity; for (let i = 1; i < way.length; i++) { const [a, b] = [way[i - 1], way[i]], l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l)); d = Math.min(d, Math.hypot(x - a[0] - (b[0] - a[0]) * t, z - a[1] - (b[1] - a[1]) * t)); } assert.ok(d > 3.4 && d < 12, `${id} ${d.toFixed(1)} m from it`); }
  for (const [id] of st.with) assert.ok(m.place[id], id);
});
test('the chapter is dark from its first word to its last, and nothing after it', () => {
  assert.equal(CHAPTER12.mood, 'dark'); for (const m of [...CHAPTER12.missions, ...CHAPTER12.jobs]) assert.equal(m.mood, 'dark', m.id); assert.equal(CHAPTER12.ending.shots.at(-1).mood, 'night');
  const log = new StoryLog(BOOK, null); for (const m of BOOK.missions) { if (m.id === 'nine-oh-four') { assert.equal(log.home({ hidden: true, when: [['nine-oh-four', [0, 0], 0]] }), null, 'Tilda is nobody yet'); } log.finish(m.id); } assert.ok(log.finished);
});

test('a phone that draws a frame every two seconds wakes the same lamps as a fast one', () => {
  const heads = [0, 30, 60, 90].map((x) => ({ x, z: 0 })), roll = (step, r) => { const g = Object.assign(Object.create(Grid.prototype), { heads, has: heads.map(() => false) }), got = new Set(); let was = { x: -20, z: 5 }; for (let x = -20; x < 120; x += step) { const p = { x, z: 5 }; for (const i of g.under(p, r, was)) got.add(i); was = p; } return [...got]; };
  for (const step of [0.1, 3, 12]) assert.deepEqual(roll(step, 5.5), [0, 1, 2, 3], `${step} m a frame`);
  assert.deepEqual(roll(3, 4.9), [], 'and none that is out of reach');
  const g = Object.assign(Object.create(Grid.prototype), { heads, has: heads.map(() => false) });
  assert.deepEqual(g.under({ x: 45, z: 0 }, 8, { x: 15, z: 0 }), [], 'being put somewhere else is not rolling there'); assert.deepEqual(g.under({ x: 30, z: 0 }), [1]);
});
