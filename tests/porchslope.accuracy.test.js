// A porch on a slope (Dec 28 2026): 12 cm between its corners was enough for a house to get none, so towns on hills had less than half of theirs.
// It stands level on its base now, with as many steps as it takes down to the ground, and is as solid as it looks (gardens.js stepsDown).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frontYards, stepsDown, LEVEL } from '../src/gardens.js';
import { KIT, PORCH, corners, dressSolids, porchParts } from '../src/dressing.js';
import { dressTiles } from '../src/dressview.js';
import { STOOP_H } from '../src/facade.js';
import { World, featureHeight } from '../src/world.js';

const RISE = STOOP_H / 3, roads = [{ id: 1, pts: [{ x: -500, z: 0 }, { x: 500, z: 0 }], hw: 4, tags: { highway: 'residential' }, walk: { left: true, right: true } }];
const row = (base) => { const buildings = Array.from({ length: 60 }, (_, i) => { const x = i * 14 - 420, z = -(4 + 2.2 + 6 + 5); return { id: i * 7919 + 3, h: 4.6, kind: 'house', pts: [{ x: x - 5, z: z - 5 }, { x: x + 5, z: z - 5 }, { x: x + 5, z: z + 5 }, { x: x - 5, z: z + 5 }] }; }); return { buildings, yards: frontYards({ buildings, roads, climate: 'mixed', base, reach: 600 }) }; };
const porches = (base) => row(base).yards.filter((q) => q.t === 'porch'), at = (q, a, b) => { const c = Math.cos(q.yaw), s = Math.sin(q.yaw); return [q.x + a * c + b * s, q.z - a * s + b * c]; };
const SLOPES = { 'down to the street': (x, z) => -0.09 * z, 'up to the street': (x, z) => 0.025 * z, 'along the street': (x) => 0.035 * x, 'both': (x, z) => 0.03 * x - 0.03 * z };

test('on a gentle slope as many houses have a porch as on flat ground, on a steep one none', () => {
  const flat = porches(null).length; assert.ok(flat > 12, `${flat}`); for (const [k, base] of Object.entries(SLOPES)) { const n = porches(base).length; assert.ok(n >= flat * 0.8 && n <= flat, `${k}: ${n} of ${flat}`); }
  assert.equal(porches((x) => 0.35 * x).length, 0); assert.ok(porches(null).every((q) => q.y === undefined && q.steps === undefined), 'flat ones are as they were'); assert.deepEqual(porches(() => 0).map((q) => q.x), porches(null).map((q) => q.x));
});

test('the last step is an ordinary step above the ground, wherever the ground is; and it reaches down to it', () => {
  let many = 0; for (const [k, base] of Object.entries(SLOPES)) for (const q of porches(base)) {
    if (q.y === undefined) continue; const P = porchParts(q), S = P.filter((p) => p.what === 'step').sort((a, b) => b.h - a.h); assert.equal(S.length, q.steps); assert.ok(q.steps >= 2 && q.steps <= LEVEL.most); if (q.steps > 2) many++;
    S.forEach((p, i) => assert.ok(Math.abs(p.h - (STOOP_H - (i + 1) * RISE)) < 1e-9, 'even steps')); for (let i = 1; i < S.length; i++) assert.ok(Math.abs(S[i].box[2] - S[i - 1].box[3]) < 1e-9, 'one after the other');
    const last = S.at(-1), [x, z] = at(q, q.door, last.box[3]), down = q.y + last.h - base(x, z); assert.ok(down < RISE + 0.13, `${k}: ${down.toFixed(2)} m down from the last step`);
    const G = corners(q).map((p) => base(p.x, p.z)); assert.ok(Math.max(...G) < q.y + STOOP_H - 0.1, 'the deck is not in the hill'); assert.ok(q.y - q.drop <= Math.min(...G) + 1e-9);
  } assert.ok(many > 8, `${many} with more steps than two`);
  const q = { t: 'porch', x: 0, z: 0, yaw: 0, w: 4, door: 0 }; assert.equal(stepsDown(q, [0, 0, 0, 0], 0, () => 0), 2); assert.equal(stepsDown(q, [0, 0, -0.3, -0.3], 0, () => -0.34), 4); assert.equal(stepsDown(q, [0, 0, -0.9, -0.9], 0, () => -0.9), 0); assert.equal(stepsDown(q, [0.45, 0.45, 0, 0], 0, () => 0), 0);
});

test('solid as drawn: the deck is level, the steps too, its edge grinds, and nothing hangs in the air', () => {
  for (const base of Object.values(SLOPES)) for (const q of porches(base).slice(0, 8)) {
    if (q.y === undefined) continue; const { features, rails } = dressSolids([q], { base }), spots = porchParts(q); assert.equal(features.length, spots.length);
    spots.forEach((p, i) => { const [x, z] = at(q, (p.box[0] + p.box[1]) / 2, (p.box[2] + p.box[3]) / 2), h = featureHeight(features[i], x, z); assert.ok(Math.abs(base(x, z) + h - Math.max(base(x, z), q.y + p.h)) < 1e-9, p.what); assert.ok(features[i].h >= h - 1e-9); });
    for (const r of rails) assert.ok(r.pts.every((p) => Math.abs(p[1] - r.pts[0][1]) < 1e-9), 'level');
    const w = new World([], { base, size: 520, extra: features }), deck = spots[0].box, [x0, z0] = at(q, deck[0] + 0.4, deck[3] - 0.7), [x1, z1] = at(q, deck[1] - 0.4, deck[3] - 0.7); assert.ok(Math.abs(w.height(x0, z0) - q.y - STOOP_H) < 1e-6 && Math.abs(w.height(x1, z1) - q.y - STOOP_H) < 1e-6, 'you stand on it, level');
    const [{ T }] = dressTiles([{ ...q, up: 0 }], base); let low = Infinity, top = -Infinity; for (let i = 1; i < T.pos.length; i += 3) { low = Math.min(low, T.pos[i]); top = Math.max(top, T.pos[i]); } assert.ok(low <= Math.min(...corners(q).map((p) => base(p.x, p.z))), 'its base goes down into the ground'); assert.ok(Math.abs(top - q.y - q.top) < 0.15);
  }
});
