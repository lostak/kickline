// The street in an instant replay: cars and people are where they were, to a few centimetres, at any speed of the tape,
// and nobody slides across town because the game put them somewhere else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { StreetTape, TAPE } from '../src/streettape.js';
import { REPLAY_KEEP } from '../src/replay.js';

const near = (a, b, d, m) => assert.ok(Math.abs(a - b) <= d, `${m}: ${a} for ${b}`);
// a car round a corner, one that waits, one that is put somewhere else at 3 s, a walker, somebody on a bench
const car = (id, at) => ({ id, colour: '#a02020', len: 4.5, wid: 1.8, h: 1.4, kind: 'sedan', at, grow: 1, brake: false, v: 0 });
const scene = () => ({ cars: [
  car('bend', (t) => { const a = t * 0.7; return { x: 12 * Math.cos(a), z: 12 * Math.sin(a), dx: -Math.sin(a), dz: Math.cos(a), v: 8.4, brake: t > 2 && t < 4, y: 0.1 * t }; }),
  car('waits', () => ({ x: 40, z: 3, dx: 1, dz: 0, v: 0, brake: true, y: 1 })),
  car('moved', (t) => (t < 3 ? { x: t * 10, z: 30, dx: 1, dz: 0, v: 10, grow: 1, y: 0 } : { x: -90 - (t - 3) * 10, z: -80, dx: -1, dz: 0, v: 10, grow: Math.min(1, (t - 3) * 2), y: 0 }))],
folk: [{ scale: 1, look: {}, at: (t) => ({ x: 5, z: t * 1.35, dx: 0, dz: 1, phase: (t * 6.1) % (Math.PI * 2), amp: 1, alarm: 0 }) }, { scale: 1, look: {}, sit: true, y: 0.4, foot: 0.02, at: () => ({ x: 9, z: 9, dx: 1, dz: 0, phase: 0, amp: 0, alarm: 0 }) }] });
const film = (S, T, secs, fps, each = () => {}) => { for (let k = 0; k <= secs * fps; k++) { const t = 100 + k / fps; for (const q of [...S.cars, ...S.folk]) Object.assign(q, q.at(k / fps)); T.push(t, 1e12 + t * 1000, S.cars, S.folk, [{ x: k / fps, y: 1, z: 2 }]); each(k / fps, t); } };

test('played back at half speed, or a step at a time, everybody is where they were', () => {
  for (const fps of [18, 60, 144]) {
    const S = scene(), T = new StreetTape(); film(S, T, 6, fps); const end = JSON.stringify([...S.cars, ...S.folk]); let n = 0;
    for (let t = 0; t < 6 - TAPE.gap - 1 / fps; t += 0.0071) {
      const R = T.at(100 + t); near(R.now, 1e12 + (100 + t) * 1000, 0.5, 'the clock of the signals'); near(R.balls[0].x, t, 1e-3, 'the ball');
      for (const [i, q] of S.cars.entries()) { const w = q.at(t), g = R.cars[i]; assert.equal(g.colour, q.colour); assert.equal(g.len, 4.5); if (q.id === 'moved' && Math.abs(t - 3) < 0.12) continue; near(g.x, w.x, 0.03, `${q.id} x at ${t}`); near(g.z, w.z, 0.03, `${q.id} z`); near(g.y, w.y, 0.01, 'height'); near(Math.hypot(g.dx, g.dz), 1, 1e-6, 'heading'); near(g.dx * w.dx + g.dz * w.dz, 1, 1e-3, 'the way it points'); if (Math.abs(t - 2) > 0.1 && Math.abs(t - 4) > 0.1) assert.equal(g.brake, !!w.brake); n++; }
      const w = S.folk[0].at(t), g = R.folk[0]; near(g.z, w.z, 0.01, 'the walker'); near(Math.cos(g.phase), Math.cos(w.phase), 0.02, 'the step, over the end of a round too'); near(Math.sin(g.phase), Math.sin(w.phase), 0.02, 'the step'); assert.ok(R.folk[1].sit); assert.equal(R.folk[1].foot, 0.02); near(R.folk[1].y, 0.4, 1e-6, 'the bench');
    }
    assert.ok(n > 1500); assert.equal(JSON.stringify([...S.cars, ...S.folk]), end, 'the street that waits behind the replay is not touched');
  }
});

test('a stretch of it on a tape of its own shows the same street, whatever becomes of the first one', () => {
  const S = scene(), T = new StreetTape(); let t = 100; for (let i = 0; i < 600; i++) { t += 1 / 60; for (const list of [S.cars, S.folk]) for (const q of list) Object.assign(q, q.at(t - 100)); T.push(t, t * 1000, S.cars, S.folk, [{ x: t, y: 1, z: 0 }]); }
  const C = T.cut(103.2, 106.7), say = (X, at) => { const q = X.at(at); return [q.now, ...q.cars.flatMap((c) => [c.x, c.z]), ...q.folk.map((m) => m.z), q.balls[0].x].map((v) => +v.toFixed(6)); }, want = []; for (let at = 103.2; at <= 106.7; at += 0.13) want.push([at, say(T, at)]); assert.ok(C.f.length < T.f.length * 0.5); T.clear(); for (const [at, w] of want) assert.deepEqual(say(C, at), w, `${at}`); assert.equal(new StreetTape().cut(1, 2).at(1.5), null);
});
test('a car that was put somewhere else jumps, it never flies across town', () => {
  const S = scene(), T = new StreetTape(); film(S, T, 5, 60); let was = null, hops = 0;
  for (let t = 2.5; t < 3.5; t += 0.002) { const q = T.at(100 + t).cars[2]; assert.ok(q.z === 30 || q.z === -80, `z ${q.z}`); if (was !== null && was !== q.z) hops++; was = q.z; } assert.equal(hops, 1);
});

test('the same stand-ins all through, back to the start too; cars that come and go; nothing on tape', () => {
  const S = scene(), T = new StreetTape(); assert.equal(T.at(100), null); film(S, T, 3, 60); const a = T.at(101).cars.slice(), b = T.at(102.5).cars, c = T.at(100.2).cars; for (let i = 0; i < 3; i++) { assert.equal(a[i], b[i]); assert.equal(a[i], c[i]); }
  near(c[0].x, S.cars[0].at(0.2).x, 0.03, 'wound back');
  const [x, y, z] = S.cars; T.clear(); assert.equal(T.at(100), null); T.push(10, 0, [x, y], []); T.push(10.1, 100, [z, y], [], []); assert.deepEqual(T.at(10.02).cars.map((q) => q.id), ['bend', 'waits']); assert.deepEqual(T.at(10.09).cars.map((q) => q.id), ['moved', 'waits']);
  T.push(3, 0, [x], []); assert.equal(T.f.length, 1, 'a clock that starts again starts the tape again'); assert.equal(T.at(99).cars.length, 1);
});

test('the tape is as long as a replay can be, no longer, and light', () => {
  const S = scene(), T = new StreetTape(); film(S, T, 40, 60); const f = T.f, long = f[f.length - 1].t - f[0].t; assert.ok(long >= REPLAY_KEEP && long < REPLAY_KEEP + 1, `${long} s`); assert.ok(f.length <= (REPLAY_KEEP + 1) / TAPE.gap, `${f.length} notes`);
  const many = Array.from({ length: 28 }, (_, i) => ({ x: i, z: 0, y: 0, dx: 1, dz: 0, grow: 1, v: 5, brake: false })), t0 = performance.now(); T.clear(); for (let k = 0; k < 400; k++) T.push(k * 0.05, k, many, many.concat(many)); const ms = (performance.now() - t0) / 400; assert.ok(ms < 0.5, `${ms.toFixed(3)} ms a note`);
});

test('the game records the street it draws and plays it back with you', () => {
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), fn = (n) => src.slice(src.indexOf(`function ${n}(`)).split('\n}\n')[0];
  assert.match(fn('meetStreet'), /street\.push\(g\.time, Date\.now\(\), C, F/); assert.match(fn('replayFrame'), /: street, st = T \? T\.at\(r\.t\)[^]*drawTraffic\(st\.cars, dt\)/); assert.match(fn('stopReplay'), /scene\.ago = 0/); assert.equal(src.split('replays.clear();').length, src.split('replays.clear(); street.clear();').length, 'a new place starts a new tape');
});
