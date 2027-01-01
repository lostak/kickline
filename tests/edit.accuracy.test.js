// The edit of a replay (src/edit.js): cuts, ends and speeds do what they say, its length is right, and every camera is a plain
// sum of the time: the same picture whichever way you got to a moment, never in the ground, never hopping within a shot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSkater, step, emptyInput } from '../src/physics.js';
import { snapRide, clearView } from '../src/replay.js';
import { CAMS, EDIT, Edit, EditPlay, SHAPES, actsOf, cropOf, cutForYou, frameAt, wholeTape } from '../src/edit.js';

const flat = { size: 1000, round: false, rails: [], height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }) };
// a park with a wall along the line and a ledge across it
const walled = { ...flat, height: (x, z) => (x > 2.6 && x < 3.2 && z > 6 && z < 22 ? 3 : z > 26 && z < 27 && x < -1.2 ? 0.5 : 0) };
function ride(world = flat, secs = 8) {
  const s = createSkater(flat, { x: 0, z: 0, yaw: 0, speed: 5 }), f = []; let t = 100, was = false; const pops = [1.5, 4.2];
  for (let n = 0; n < secs * 60; n++) { const at = n / 60, i = emptyInput(); i.push = at < 1; i.ollie = pops.some((p) => at > p && at < p + 0.25); const air = !s.grounded; if (air && !was && at > 1) i.press = 'flip'; was = air; step(flat, s, i, 1 / 120); step(flat, s, { ...i, press: null }, 1 / 120); t += 1 / 60; f.push(snapRide(s, t)); }
  return f;
}
const F = ride(), A = F[0].t, B = F.at(-1).t, fresh = () => new Edit(F);

test('a moment of it is found, and blended between two frames', () => {
  for (const t of [A, A + 0.5, A + 3.333, B]) { const { frame, i } = frameAt(F, t); assert.ok(F[i].t <= t + 1e-9); const q = F.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)); assert.ok(Math.hypot(frame.pos.x - q.pos.x, frame.pos.z - q.pos.z) < 0.15); }
  const jump = [...F.slice(0, 50), ...F.slice(50).map((f) => ({ ...f, pos: { ...f.pos, x: f.pos.x + 30 } }))]; assert.equal(wholeTape(jump).length, F.length - 50, 'nothing from before you were put somewhere else'); assert.equal(wholeTape(F).length, F.length);
  assert.deepEqual([wholeTape(jump, F[20].t).length, wholeTape(jump, F[60].t).length], [50, F.length - 50], 'the stretch the clip is on, also when you were moved since');
});

test('cutting, joining, trimming', () => {
  const e = fresh(); assert.equal(e.cut(A + 0.1), false, 'too short'); assert.ok(e.cut(A + 3)); assert.ok(e.cut(A + 5)); assert.equal(e.cut(A + 5.1), false); assert.deepEqual(e.shots.map((s) => +(s.t - A).toFixed(3)), [0, 3, 5]); assert.equal(e.shotAt(A + 2.99), 0); assert.equal(e.shotAt(A + 3), 1); assert.equal(e.shotAt(B), 2);
  e.set(1, { cam: 'drone', speed: 0.5 }); assert.ok(e.cut(A + 4)); assert.equal(e.shots[2].cam, 'drone', 'a piece of a shot is as the shot was'); assert.equal(e.shots[3].cam, 'filmer'); e.join(2); assert.equal(e.shots.length, 3); e.join(0); assert.equal(e.shots[0].cam, 'drone'); assert.equal(e.shots[0].t, e.a);
  const q = fresh(); q.cut(A + 2); q.set(1, { cam: 'nose' }); q.cut(A + 5); q.set(2, { cam: 'orbit' }); q.trim(A + 3, B - 1); assert.deepEqual(q.shots.map((s) => s.cam), ['nose', 'orbit']); assert.equal(q.shots[0].t, A + 3); q.trim(A + 3, A + 4.9); assert.deepEqual(q.shots.map((s) => s.cam), ['nose']); q.trim(B, B + 5); assert.ok(q.b - q.a >= EDIT.clip - 1e-9 && q.b <= B + 1e-9); q.trim(A - 9, B + 9); assert.ok(q.a === A && q.b === B);
  const r = fresh(); for (let t = A; t < B; t += 0.05) r.cut(t); assert.ok(r.shots.length <= EDIT.most); r.shots.forEach((s, i) => assert.ok(r.endOf(i) - s.t >= EDIT.shot - 1e-9)); for (let k = 0; k < 40; k++) { r.trim(A + Math.random() * 7, A + Math.random() * 8); r.shots.forEach((s, i) => assert.ok(r.endOf(i) - s.t > 0.05 && s.t >= r.a - 1e-9, JSON.stringify(r.shots))); }
});

test('its speeds, and how long it takes', () => {
  const e = fresh(); e.set(0, { speed: 1 }); assert.ok(Math.abs(e.seconds - (B - A)) < 1e-6); e.set(0, { speed: 0.5 }); assert.ok(Math.abs(e.seconds - 2 * (B - A)) < 1e-6); e.cut(A + 4); e.set(0, { speed: 0.25 }); e.set(1, { speed: 1 }); assert.ok(Math.abs(e.seconds - (16 + B - A - 4)) < 0.05, `${e.seconds}`);
  const a = fresh(), acts = actsOf(F); assert.equal(acts.filter((q) => q.kind === 'air').length, 2); const air = acts[0]; assert.equal(a.rateAt((air.a + air.b) / 2), EDIT.slow, 'a flip in slow motion'); assert.equal(a.rateAt(A + 0.3), 1); let had = a.rateAt(A); for (let t = A; t < B; t += 1 / 240) { const r = a.rateAt(t); assert.ok(Math.abs(r - had) < 0.12, `from ${had} to ${r}`); had = r; }
  // playing it takes as long as it says, at any frame rate
  for (const fps of [24, 60]) { const p = new EditPlay(a); let n = 0, game = 0; while (!p.done && n < 5000) { game += p.advance(1 / fps).dt; n++; } assert.ok(Math.abs(n / fps - a.seconds) < 1.5 / fps + 0.02, `${n / fps} s, ${a.seconds}`); assert.ok(Math.abs(game - (B - A)) < 1e-6); }
  const p = new EditPlay(a); p.held = true; const q = p.advance(0.1); assert.equal(q.dt, 0); assert.equal(p.t, a.a); p.seek(A + 2); assert.equal(p.advance(0.1).frame.t, frameAt(F, A + 2).frame.t);
});

test('every camera: the same picture however you got there, clear of the ground, on you, and smooth', () => {
  for (const world of [flat, walled]) for (const { id } of CAMS) {
    const e = new Edit(F), o = new Edit(F); for (const q of [e, o]) { q.cut(A + 4); q.set(0, { cam: id }); q.set(1, { cam: id }); } const T = []; for (let t = A; t <= B; t += 1 / 60) T.push(t); const there = T.map((t) => e.camera(world, t)), back = T.slice().reverse().map((t) => o.camera(world, t)).reverse(); assert.deepEqual(there, back, `${id} remembers`);
    let hops = 0, blind = 0; there.forEach((c, i) => {
      assert.ok([c.pos.x, c.pos.y, c.pos.z, c.look.x, c.look.y, c.look.z, c.fov].every(Number.isFinite), id); assert.ok(c.fov >= 20 && c.fov <= 100); assert.ok(c.pos.y > world.height(c.pos.x, c.pos.z) + 0.1, `${id} ${(c.pos.y - world.height(c.pos.x, c.pos.z)).toFixed(2)} m over the floor at ${(T[i] - A).toFixed(2)}`); const p = frameAt(F, T[i]).frame.pos; assert.ok(Math.hypot(c.look.x - p.x, c.look.y - p.y - 0.8, c.look.z - p.z) < 0.8, `${id} looks at you`); assert.ok(Math.hypot(c.pos.x - p.x, c.pos.z - p.z) > 0.3 && Math.hypot(c.pos.x - p.x, c.pos.z - p.z) < 24, id); if (!clearView(world, c.pos, { x: p.x, y: p.y + 0.9, z: p.z })) blind++;
      if (i) { const d = Math.hypot(c.pos.x - there[i - 1].pos.x, c.pos.y - there[i - 1].pos.y, c.pos.z - there[i - 1].pos.z); if (d > 0.45) hops++; }
    }); assert.ok(hops <= (id === 'filmer' ? 8 : 1), `${id} hops ${hops} times`); assert.ok(blind < T.length * 0.06, `${id} sees a wall in ${blind} of ${T.length}`);
  }
});

test('the fisheye is close and wide, the drone high, the tripod stands still', () => {
  const at = (id, t) => { const e = fresh(); e.set(0, { cam: id }); return e.camera(flat, t); }, p = (t) => frameAt(F, t).frame.pos, t = A + 3, far = (c) => Math.hypot(c.pos.x - p(t).x, c.pos.y - p(t).y, c.pos.z - p(t).z); const fe = at('fisheye', t), dr = at('drone', t); assert.ok(far(fe) < 2.4 && fe.fov > 90 && fe.pos.y < 0.9); assert.ok(dr.pos.y - p(t).y > 7); assert.deepEqual(at('tripod', A + 1).pos, at('tripod', A + 6).pos); const no = at('nose', t), d = Math.sign(no.pos.z - p(t).z); assert.equal(d, 1, 'ahead of you, looking back');
});

test('a cut made for you: a shot for every trick, none too short, never the same camera twice in a row', () => {
  const seen = new Set(); for (let turn = 0; turn < 6; turn++) { const e = cutForYou(fresh(), turn), acts = actsOf(F); assert.ok(e.shots.length >= 3, `${e.shots.length} shots`); assert.equal(e.shots[0].t, A); e.shots.forEach((s, i) => { assert.ok(CAMS.some((c) => c.id === s.cam)); assert.ok(e.endOf(i) - s.t >= 0.79, `${e.endOf(i) - s.t}`); if (i) assert.notEqual(s.cam, e.shots[i - 1].cam); }); for (const q of acts) { const i = e.shotAt(q.a); assert.equal(e.shotAt(q.a - 0.2), i, 'no cut right at the pop'); } seen.add(e.shots.map((s) => s.cam).join()); } assert.ok(seen.size >= 4, 'another one each time');
  const quiet = new Edit(F.slice(0, 60)); cutForYou(quiet); assert.equal(quiet.shots.length, 1);
});

test('the shape of the picture', () => {
  for (const [W, H] of [[915, 412], [412, 915], [1920, 1080]]) for (const s of SHAPES) { const c = cropOf(W, H, s.id); assert.ok(c.w <= W + 1e-9 && c.h <= H + 1e-9 && (Math.abs(c.w - W) < 1e-9 || Math.abs(c.h - H) < 1e-9)); if (s.k) assert.ok(Math.abs(c.w / c.h - s.k) < 1e-9); }
});
