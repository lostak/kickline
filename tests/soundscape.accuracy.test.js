// The sound of a place (src/soundscape.js, soundstage.js): left is left, a car that goes by drops in pitch as much as a real one, who gets a voice, where
// the surf comes from, which birds sing when, how fast crickets chirp, where it echoes; and that all of it dies away when the game stops.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeCtx, installGlobals } from './fakeaudio.js';
import { CALLS, SCAPE, Soundscape, birdsOf, chirps, chorus, heard, rustle, seaFrom, shutIn, swell, voicesFor } from '../src/soundscape.js';
import { rng } from '../src/daily.js';
import { STOPS } from '../src/tour.js';
installGlobals();
const { Sound, LEASE } = await import('../src/sound.js'), { Stage } = await import('../src/soundstage.js');
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} not ${b}`), ear = (q = {}) => ({ x: 0, y: 0, z: 0, fx: 0, fz: -1, vx: 0, vz: 0, ...q });

test('where it is: right is right whichever way you look, nothing beside you is all in one ear, and behind you it is duller', () => {
  assert.ok(heard(ear(), { x: 20, z: 0 }, 5, 100).pan > 0.85); assert.ok(heard(ear(), { x: -20, z: 0 }, 5, 100).pan < -0.85); near(heard(ear(), { x: 0, z: -20 }, 5, 100).pan, 0, 1e-9);
  for (let a = 0; a < 6.28; a += 0.3) { const fx = Math.sin(a), fz = -Math.cos(a), rx = -fz, rz = fx, h = heard(ear({ fx, fz }), { x: rx * 30, z: rz * 30 }, 5, 100); near(h.pan, SCAPE.turn, 1e-9, `turned ${a}`); }
  assert.ok(Math.abs(heard(ear(), { x: 1, z: 0 }, 5, 100).pan) < 0.2, 'a board next to your foot is in the middle'); assert.ok(heard(ear(), { x: 0, z: 30 }, 5, 100).cut < heard(ear(), { x: 0, z: -30 }, 5, 100).cut * 0.75);
});
test('how loud: as loud as it gets up to `near`, half at twice the way, gone at `far`, never louder farther off', () => {
  assert.equal(heard(ear(), { x: 3, z: 0 }, 5, 1e6).gain.toFixed(6), '1.000000'); near(heard(ear(), { x: 10, z: 0 }, 5, 1e6).gain, 0.5, 1e-6); near(heard(ear(), { x: 20, z: 0 }, 5, 1e6).gain, 0.25, 1e-6); assert.equal(heard(ear(), { x: 100, z: 0 }, 5, 100).gain, 0);
  let was = 2; for (let d = 0.5; d < 130; d += 0.5) { const h = heard(ear(), { x: d, z: 0 }, 5.5, 130); assert.ok(h.gain <= was + 1e-9 && Number.isFinite(h.cut) && h.cut >= 300); was = h.gain; }
});
test('going by: the pitch of a car at 50 km/h drops by what Doppler says, and standing beside it changes nothing', () => {
  const v = 50 / 3.6, to = heard(ear(), { x: -200, z: -1, vx: v, vz: 0 }, 5, 1e4).pitch, from = heard(ear(), { x: 200, z: -1, vx: v, vz: 0 }, 5, 1e4).pitch; near(to, 343 / (343 - v), 1e-3); near(from, 343 / (343 + v), 1e-3); near(12 * Math.log2(to / from), 1.4, 0.02, 'semitones');
  near(heard(ear(), { x: 0, z: -4, vx: v, vz: 0 }, 5, 100).pitch, 1, 1e-9); near(heard(ear({ vx: v }), { x: 30, z: 0, vx: v }, 5, 100).pitch, 1, 1e-9, 'you ride along with it');
});
test('voices: the loudest get one, each keeps its own while it lasts, and two nearly as loud do not swap', () => {
  const slots = Array(2).fill(null), q = (of, gain) => ({ of, gain }); let v = voicesFor([q('a', 0.5), q('b', 0.3), q('c', 0.2)], slots, 2); assert.deepEqual(v.map((e) => e.of), ['a', 'b']);
  v = voicesFor([q('a', 0.5), q('b', 0.3), q('c', 0.35)], slots, 2); assert.deepEqual(v.map((e) => e.of), ['a', 'b'], 'not for so little'); v = voicesFor([q('a', 0.1), q('b', 0.3), q('c', 0.9)], slots, 2); assert.deepEqual(v.map((e) => e && e.of), ['c', 'b'], 'b stays where it was'); assert.deepEqual(voicesFor([], slots, 2), [null, null]);
});
test('the sea: found where it is, and a pond or a river is none', () => {
  const s = seaFrom(0, 0, (x) => x > 90); near(s.d, 90, 9); assert.ok(s.x > 80 && Math.abs(s.z) < 30); assert.equal(seaFrom(0, 0, (x, z) => Math.hypot(x - 60, z) < 25), null, 'a pond'); assert.equal(seaFrom(0, 0, (x) => x > 50 && x < 130), null, 'a river across'); assert.equal(seaFrom(0, 0, () => false), null);
  let top = 0, low = 1; for (let t = 0; t < 200; t += 0.1) { const w = swell(t); assert.ok(w >= 0 && w <= 1); top = Math.max(top, w); low = Math.min(low, w); near(swell(t + 0.02), w, 0.03, 'no jump'); } assert.ok(top > 0.9 && low < 0.05);
});
test('birds: of that part of the world, at sunrise most, none at night, fewer in rain and frost; gulls by the sea', () => {
  const has = (q, n) => q.some((e) => e[0] === n); assert.ok(has(birdsOf(39.8, -105), 'robin') && !has(birdsOf(39.8, -105), 'blackbird')); assert.ok(has(birdsOf(48.9, 2.3), 'blackbird')); assert.ok(has(birdsOf(-33.9, 151.2), 'magpie')); assert.ok(has(birdsOf(34, -118.5, true), 'gull') && !has(birdsOf(39.8, -105), 'gull'));
  for (const q of STOPS) assert.ok(birdsOf(q.lat ?? 40, q.lon ?? 0).every(([n, w]) => CALLS[n] && w > 0)); assert.ok(chorus(2) > chorus(40) && chorus(40) > 0.3); assert.equal(chorus(-20), 0); assert.ok(chorus(20, 0.8) < chorus(20) * 0.25); assert.ok(chorus(20, 0, -6) < chorus(20, 0, 15) * 0.2);
  const r = rng(5); for (const [name, call] of Object.entries(CALLS)) for (let k = 0; k < 20; k++) for (const n of call(r)) assert.ok(n.a > 200 && n.a < 8000 && n.b > 200 && n.b < 8000 && n.dur > 0.02 && n.dur < 1 && n.at >= 0 && n.at < 4, name);
});
test('crickets: Dolbear\'s law, and silent when it is cold', () => { assert.equal(chirps(20), 112); assert.equal(chirps(25), 148); assert.equal(chirps(10), 0); assert.equal(chirps(45), 0); });
test('an echo down in a pool and under a bridge, none on open ground or by one wall', () => {
  const pool = (x, z) => (Math.hypot(x, z) < 3 ? 0 : 2.6); assert.ok(shutIn(0, 0, 0, pool) > 0.9); assert.equal(shutIn(0, 0, 0, () => 0), 0); assert.equal(shutIn(0, 0, 0, (x) => (x > 2 ? 3 : 0)), 0); assert.ok(shutIn(0, 0, 0, () => 0, 5) > 0.7); assert.equal(shutIn(0, 0, 0, () => 0, 0.5), 0); assert.ok(rustle(9, 9, 0) > rustle(9, 2, 0) && rustle(0, 9, 0) === 0);
});

const CAR = (q = {}) => ({ x: -40, z: -6, dx: 1, dz: 0, v: 12, ...q }), park = (q = {}) => new Soundscape({ lat: 48.9, lon: 2.3, trees: Array.from({ length: 20 }, (_, i) => ({ x: 10 + i, z: 8 })), lanes: 1, rnd: rng(3), ...q });
test('a minute in a park: a car goes from left to right in one voice, birds sing by day, crickets by night, the hour is rung once', () => {
  const S = park({ churches: [{ x: 200, z: 0 }] }), c = CAR(), pans = [], dt = SCAPE.step; let songs = 0, bells = 0; for (let t = 0; t < 60; t += dt) { const o = S.step(dt, { t: 3600 * 9 - 30 + t, ear: ear(), cars: [c], riders: [], sun: 25, rain: 0, temp: 18, height: () => 0 }); c.x += 12 * dt; const v = o.cars.find(Boolean); if (v) pans.push(v.pan); songs += o.calls.length; bells += o.bell ? 1 : 0; assert.equal(o.cricket.gain, 0); assert.equal(o.room, 0); }
  assert.ok(pans[0] < -0.8 && pans[pans.length - 1] > 0.8); for (let i = 1; i < pans.length; i++) assert.ok(pans[i] >= pans[i - 1] - 1e-9, 'never back'); assert.ok(songs >= 5 && songs <= 40, `${songs} songs`); assert.equal(bells, 1);
  const N = park(); let late = 0, loud = 0; for (let t = 0; t < 60; t += dt) { const o = N.step(dt, { t, ear: ear(), sun: -20, temp: 20, rain: 0 }); late += o.calls.filter((q) => q.name !== 'owl').length; loud = Math.max(loud, o.cricket.gain); near(o.cricket.rate, 112 / 60, 1e-9); } assert.equal(late, 0); assert.ok(loud > 0);
});
test('another skater: rolls where they are, and every take-off and landing is heard once', () => {
  const S = park(), at = (up) => S.step(0.07, { t: 1, ear: ear(), sun: 20, temp: 15, riders: [{ id: 'a', x: 6, y: 0, z: 0, vx: 0, vz: 5, v: 5, up }] }); assert.ok(at(false).riders.some((q) => q && q.pan > 0.5 && q.gain > 0)); const pop = at(true); assert.deepEqual(pop.hits.map((h) => h.kind), ['pop']); assert.ok(pop.riders.every((q) => !q || q.gain === 0) || pop.riders.every((q) => !q)); assert.equal(at(true).hits.length, 0); assert.deepEqual(at(false).hits.map((h) => h.kind), ['land']);
});
test('played: panned and pitched as heard, nothing louder than you, and silent soon after the game stops', () => {
  globalThis.document.hidden = false; const s = new Sound(); s.wake(true); const c = FakeCtx.last, T = new Stage(s), S = park({ wet: (x) => x > 60 }), car = CAR({ x: 6, v: 12 }); let out; const q = (t) => ({ t, ear: ear(), cars: [car], riders: [{ id: 'a', x: -4, y: 0, z: 0, v: 6, vx: 0, vz: 0 }], sun: -20, temp: 22, height: (x, z) => (Math.hypot(x, z) > 3 ? 3 : 0) });
  for (let t = 0; t < 3; t += 1 / 15) { out = S.step(1 / 15, q(t)); assert.equal(T.play(out), true); c.currentTime += 1 / 15; } const v = T.cars.find((e) => e.of === car), at = c.currentTime; near(v.p.pan.at(at), out.cars.find(Boolean).pan, 0.02); near(v.n.playbackRate.at(at), out.cars.find(Boolean).pitch, 0.01); assert.ok(v.g.gain.at(at) > 0.05 && v.g.gain.at(at) < 0.35); assert.ok(T.riders.some((e) => e.g.gain.at(at) > 0.03 && e.p.pan.at(at) < -0.5)); assert.ok(T.surf.g.gain.at(at) > 0.01 && T.surf.p.pan.at(at) > 0.5); assert.ok(T.echo.gain.at(at) > 0.3, 'down in a pool');
  for (const g of [...T.cars, ...T.riders, T.surf, T.leaves, T.hum].map((e) => e.g.gain).concat(T.echo.gain, T.cars.map((e) => e.og.gain))) assert.ok(g.at(at + LEASE + 1) < 0.005, 'dies away');
  const calls = c.calls.length; s.enabled(false); assert.equal(T.play(out), false); assert.equal(c.calls.filter((e) => e === 'osc').length, c.calls.slice(0, calls).filter((e) => e === 'osc').length, 'nothing with the sound off');
});
test('from a side: one-shots go through a place of their own, your own through the echo, and the way out is put back', () => {
  const s = new Sound(); s.wake(true); let to; s.from({ pan: -0.7 }, () => { to = s.out; s.burst(900, 'bandpass', 0.05, 0.2); }); assert.equal(to.pan.value, -0.7); assert.equal(s.out, null); assert.throws(() => s.from({ pan: 0 }, () => { throw new Error('x'); })); assert.equal(s.out, null); const was = s.you; let seen; const burst = s.burst; s.burst = function (...a) { seen = s.out; return burst.apply(s, a); }; s.pop(); assert.equal(seen, was); s.goal(); assert.equal(s.out, null);
});
