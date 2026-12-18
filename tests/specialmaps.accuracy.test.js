// Special maps (Bradley, Dec 18 2026: "add special maps", "I want mega ramps"). Each is ridden by a
// bot on the real physics, so a map that can't be cleared, or that dumps you in the soft edge, fails.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, box } from '../src/world.js';
import { World } from '../src/world.js';
import { createSkater, step, emptyInput, placeSkater, EDGE_ZONE } from '../src/physics.js';

const w = createWorld();
const DT = 1 / 120;
const SPECIAL = ['titan-mega', 'superpipe', 'rooftops', 'kicker-canyon'];
function ride(id, secs, inp = () => emptyInput(), stop = () => false) {
  const sp = w.spot(id), s = createSkater(w, sp.start);
  placeSkater(w, s, sp.start);
  const evs = [];
  for (let t = 0; t < secs && !stop(s); t += DT) {
    for (const e of step(w, s, inp(s, t), DT)) evs.push({ ...e, t, z: s.pos.z, x: s.pos.x, y: s.pos.y });
    assert.ok(Math.hypot(s.vel.x, s.vel.y, s.vel.z) < 60, `${id}: speed stays sane (${t.toFixed(2)} s)`);
  }
  return { s, evs, lands: evs.filter((e) => e.type === 'land'), bails: evs.filter((e) => e.type === 'bail'), edges: evs.filter((e) => e.type === 'edge') };
}

test('four special maps, flagged special, inside the playable city (clear of the soft edge)', () => {
  const sp = w.spots.filter((s) => s.special);
  assert.deepEqual(sp.map((s) => s.id), SPECIAL);
  for (const s of sp) {
    const lim = w.size - EDGE_ZONE;
    assert.ok(Math.max(...s.bounds.map(Math.abs)) <= lim, `${s.id} bounds within ±${lim}`);
    assert.ok(s.name && s.kind && s.blurb.length > 20, `${s.id} has a name, kind and blurb`);
  }
});

test('Titan Mega: drop in with no input and you clear the 16 m gap onto the landing', () => {
  const r = ride('titan-mega', 12, () => emptyInput(), (s) => s.pos.z > -95);
  assert.equal(r.bails.length, 0, `no bail: ${r.bails.map((b) => b.reason)}`);
  const big = r.lands.find((l) => l.z > -150);
  assert.ok(big, 'landed after the kicker');
  assert.ok(big.z >= -133 && big.z <= -99, `landed on the knuckle/landing, not in the gap: z=${big.z.toFixed(1)}`);
  assert.ok(big.height >= 2.5, `real air off the kicker: ${big.height.toFixed(1)} m above take-off`);
  // and it is the tallest thing in the city
  const top = Math.max(...w.spots.map((s) => w.height(s.start.x, s.start.z)));
  assert.equal(top, 27);
});

test('Rooftop Run: pushing straight down the roofs clears both alleys', () => {
  const r = ride('rooftops', 14, () => ({ ...emptyInput(), push: true }), (s) => s.pos.z > -110);
  assert.equal(r.bails.length, 0);
  const b = r.lands.find((l) => l.z > -176 && l.z < -144), c = r.lands.find((l) => l.z > -139 && l.z < -100);
  assert.ok(b && Math.abs(b.y - 11) < 0.05, `roof B (11 m): ${b && b.y.toFixed(2)}`);
  assert.ok(c && Math.abs(c.y - 9.5) < 0.05, `roof C (9.5 m): ${c && c.y.toFixed(2)}`);
  assert.ok(!r.lands.some((l) => l.y < 1), 'never in the alley');
});

test('Kicker Canyon: four kickers, four airs, no bail', () => {
  const r = ride('kicker-canyon', 25, () => emptyInput(), (s) => s.pos.z > 217);
  assert.equal(r.bails.length, 0);
  const kickers = [126, 152, 178, 202];
  for (const k of kickers) assert.ok(r.lands.some((l) => l.z > k + 4 && l.z < k + 24), `an air off the kicker at z=${k}`);
  assert.equal(r.edges.length, 0, 'the line ends before the soft edge');
});

test('Superpipe: pumping (W) takes you above the 5.6 m lip', () => {
  const r = ride('superpipe', 35, () => ({ ...emptyInput(), push: true }), (s) => s.pos.y > 5.9);
  assert.ok(r.s.pos.y > 5.9, `got to ${r.s.pos.y.toFixed(2)} m`);
  assert.equal(r.bails.length, 0);
});

test('flying into a tall wall near the ground lands at its foot instead of hanging there', () => {
  const ww = new World([{ id: 't', name: 't', center: [0, 0], bounds: [-20, 20, -20, 20], start: { x: 0, z: 0, yaw: 0, speed: 0 }, gates: [], features: [box(-5, 5, 6, 10, 5)], rails: [] }]);
  const s = createSkater(ww, { x: 0, z: 0, yaw: 0, speed: 0 });
  s.grounded = false; s.air = { t: 1, spin: 0, startY: 1, maxY: 1, popped: true, flips: [], grabs: [] };
  s.pos = { x: 0, y: 0.6, z: 5.6 }; s.vel = { x: 0, y: -1, z: 8 };
  let landed = false;
  for (let i = 0; i < 240 && !landed; i++) landed = step(ww, s, emptyInput(), DT).some((e) => e.type === 'land' || e.type === 'bail');
  assert.ok(landed, 'touched down');
  assert.ok(s.pos.z < 6, 'in front of the wall'); assert.ok(Math.abs(s.vel.y) < 20, 'no runaway fall speed');
});
