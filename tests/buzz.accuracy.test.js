// What the phone does in your hands (buzz.js): as hard as the landing was, longer as the needle leans, never on top of a
// harder one, and nothing at all when it is switched off.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buzzOf, tickOf, Buzz, BUZZ } from '../src/buzz.js';
import { createSkater, step, emptyInput } from '../src/physics.js';

const long = (p) => [].concat(p).filter((v, i) => i % 2 === 0).reduce((a, b) => a + b, 0), flat = { height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }), rails: [], size: 400 };
test('a harder landing is a harder buzz; a perfect one and a sloppy one feel different', () => {
  const at = (impact, more = {}) => buzzOf({ type: 'land', impact, ...more }); assert.ok(at(3) < at(6) && at(6) < at(10)); assert.equal(at(40), BUZZ.hard); assert.ok(at(0) >= 10, 'a motor needs about 10 ms to be felt');
  assert.equal(at(6, { perfect: true }).length, 3); assert.equal(at(6, { sloppy: true }).length, 5); for (const t of ['push', 'launch', 'edge', 'manualEnd']) assert.equal(buzzOf({ type: t }), 0);
});
test('a tick on a rail, longer the further you lean, in a manual only once it is worth saying', () => {
  const g = (bal) => tickOf({ grind: { bal } }), m = (bal) => tickOf({ manual: { bal } }); assert.ok(g(0).ms <= 6 && g(0.5).ms < g(0.8).ms && g(0.8).ms < g(1).ms); assert.equal(g(-0.8).ms, g(0.8).ms); assert.equal(m(0.2), null); assert.equal(m(0.9).ms, g(0.9).ms); assert.equal(tickOf({}), null); assert.ok(g(1).ms / 1000 < BUZZ.every / 2, 'still a tick, not a hum');
});
test('on a real line: a pop, a catch and a landing, in that order; a fall wins over everything', () => {
  const out = [], b = new Buzz((p) => out.push([t, p])), s = createSkater(flat, { x: 0, z: 0, yaw: 0, speed: 6 }); let t = 0;
  for (let i = 0; i < 300; i++, t += 1 / 120) { for (const e of step(flat, s, { ...emptyInput(), ollie: i > 20 && i < 70, press: i === 75 ? 'flip' : null }, 1 / 120)) b.event(e, t); b.tick(s, t); }
  assert.equal(out.length, 3, JSON.stringify(out)); assert.equal(out[0][1], BUZZ.pop); assert.equal(out[1][1], BUZZ.catch); assert.ok(long(out[2][1]) > 20);
  const c = [], d = new Buzz((p) => c.push(p)); d.now([70, 40, 35], 5); assert.equal(d.now(12, 5.05), false); assert.equal(d.tick({ grind: { bal: 1 } }, 5.05), false); assert.equal(d.tick({ grind: { bal: 1 } }, 5.3), true); assert.equal(c.length, 2);
});
test('no more than about eight ticks a second, none with the saver, nothing switched off', () => {
  const count = (on, quiet) => { let n = 0; const b = new Buzz(() => n++, () => on, () => quiet); for (let t = 0; t < 2; t += 1 / 60) b.tick({ grind: { bal: 0.5 } }, t); b.now(40, 9); return n; }; const n = count(true, false); assert.ok(n >= 14 && n <= 17, `${n}`); assert.equal(count(true, true), 1, 'the one that is no tick'); assert.equal(count(false, false), 0);
  const b = new Buzz(() => {}); b.tick({ grind: { bal: 0 } }, 50); assert.equal(b.tick({ grind: { bal: 0 } }, 1), true, 'a new ride begins at 0 again');
});
