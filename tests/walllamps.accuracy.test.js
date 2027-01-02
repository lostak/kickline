// Lanterns on house walls (src/walllamps.js): only where a street would stay dark, on a wall, out over the sidewalk; and the light of shop windows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { unpackPlace } from '../src/baked.js';
import { parkPlace } from '../src/geodata.js';
import { headOf } from '../src/dynamo.js';
import { pointInPoly } from '../src/geo.js';
import { SCONCE, LANTERNS, sconceIron, sconceGlass, sconceHead } from '../src/walllamps.js';
import { frontGlow, FRONT, lightField, pool } from '../src/nightlight.js';
import { SHOP_H } from '../src/facade.js';

const level = (id) => { const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))), P = parkPlace(d.park, d.lat, d.lon); return assembleLevel({ id: 'x', name: id, lat: P.center.lat, lon: P.center.lon, ring: P.ring, parkTags: {}, around: d.around, terrain: null, lidar: null, radius: 400 }); };
// the share of the streets round the park that is farther than 28 m from any lamp
const dark = (L, lamps) => { let n = 0, all = 0; for (const r of L.roads) if (r.hw >= 2 && !r.bridge && !r.tunnel) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b.x - a.x, b.z - a.z), k = Math.max(1, Math.round(l / 5)); for (let j = 0; j < k; j++) { const x = a.x + (b.x - a.x) * (j + 0.5) / k, z = a.z + (b.z - a.z) * (j + 0.5) / k; if (Math.hypot(x, z) > 200) continue; all += l / k; if (!lamps.some((q) => Math.hypot(q.x - x, q.z - z) < 28)) n += l / k; } } return n / all; };
const toWall = (q, pts) => Math.min(...pts.map((p, i) => { const c = pts[(i + 1) % pts.length], dx = c.x - p.x, dz = c.z - p.z, t = Math.max(0, Math.min(1, ((q.x - p.x) * dx + (q.z - p.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(p.x + dx * t - q.x, p.z + dz * t - q.z); }));

test('lanes with no room for a pole are lit from the houses', () => {
  for (const [id, least] of [['macba', 40], ['deanlane', 25], ['bordeaux', 8], ['plainpalais', 8]]) {
    const L = level(id), S = L.sconces, before = dark(L, L.lamps), after = dark(L, L.lamps.concat(S)); assert.ok(S.length >= least && S.length <= SCONCE.most, `${id}: ${S.length}`); assert.ok(before > 0.08 && after < before * 0.3 && after < 0.035, `${id}: ${before.toFixed(2)} -> ${after.toFixed(2)}`);
    const poles = L.lamps.map(headOf);
    S.forEach((q, i) => {
      assert.ok(toWall(q, q.house.pts) < 0.02, `${id} ${i}: on the wall`); assert.ok(Math.abs(Math.hypot(q.ax, q.az) - 1) < 1e-6 && q.house.h >= SCONCE.high);
      const h = { x: q.x + q.ax * q.arm, z: q.z + q.az * q.arm }; for (const b of L.buildings) assert.ok(!pointInPoly(h.x, h.z, b.pts), `${id} ${i}: the lantern hangs outside`);
      for (const o of S.slice(0, i)) assert.ok(Math.hypot(o.x - q.x, o.z - q.z) >= SCONCE.apart * 0.7, 'not two on one spot');
      for (const o of poles) assert.ok(Math.hypot(o.x - q.x, o.z - q.z) >= SCONCE.apart * 0.7, 'nor beside a pole');
      const mid = Math.min(...L.roads.map((r) => toWall(h, r.pts.slice().concat(r.pts.slice(1, -1).reverse())) - r.hw)); assert.ok(mid > -1.6, `${id} ${i}: ${mid.toFixed(1)} m, no truck gets it`);
    });
  }
  // America and Japan put up poles
  for (const id of ['denver', 'miyashita', 'soma', 'madureira']) assert.equal(level(id).sconces.length, 0, id); for (const k of ['mixed', 'brick', 'japan', 'tropic', 'bayarea', 'city']) assert.ok(!LANTERNS.has(k), k);
});

test('a lantern: iron from the wall to the glass, the light in the middle of its panes', () => {
  const iron = sconceIron((P) => { const g = new THREE.BufferGeometry(), v = P.flatMap((p) => [...(p.index ? p.toNonIndexed() : p).attributes.position.array]); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return g; }), glass = sconceGlass(); iron.computeBoundingBox(); glass.computeBoundingBox();
  const a = iron.boundingBox, b = glass.boundingBox; assert.ok(a.min.z > -0.01 && a.min.z < 0.02, 'starts at the wall'); assert.ok(a.max.z > SCONCE.arm && a.max.z < SCONCE.arm + 0.2); assert.ok(b.min.y > a.min.y - 0.001 && b.max.y < a.max.y, 'the glass sits between cap and base');
  const h = sconceHead({ x: 5, z: 7, ax: 1, az: 0, at: 4 }); assert.deepEqual([h.x, h.z], [5 + SCONCE.arm, 7]); assert.ok(h.y - 4 < b.max.y && h.y - 4 > b.min.y); assert.ok(iron.attributes.position.count / 3 < 260, `${iron.attributes.position.count / 3} triangles`);
});

test('a lit shop window lights the sidewalk before it, not the road beyond, and not the wall round the corner', () => {
  const f = { a: { x: -6, z: 0 }, c: { x: 6, z: 0 }, nx: 0, nz: 1 }, S = frontGlow([f]); assert.equal(S.length, 12 / FRONT.step); assert.ok(S.every((s) => Math.abs(s.z - FRONT.out) < 1e-9 && Math.abs(s.x) < 6 && s.h < SHOP_H));
  const at = (x, z) => S.reduce((s, q) => s + q.k * pool(Math.hypot(q.x - x, q.z - z), q.h), 0); assert.ok(at(0, 1.5) > 0.6 && at(0, 1.5) < 1.3, `${at(0, 1.5)}`); assert.ok(at(0, 6) < at(0, 1.5) * 0.45); assert.equal(at(0, 12), 0); assert.equal(at(18, 2), 0);
  assert.ok(frontGlow([{ ...f, lobby: true }])[0].k < S[0].k); assert.equal(frontGlow([{ ...f, c: { x: -5.2, z: 0 } }]).length, 0);
  // in the picture every material reads: warm, and brighter than the same street with the shop gone
  const F = lightField({ fronts: [f], half: 40, N: 128 }), o = (Math.floor((1.5 + 40) / 80 * 128) * 128 + 64) * 4; assert.ok(F.px[o] > 180 && F.px[o] >= F.px[o + 2], `${F.px[o]}`); assert.ok(lightField({ half: 40, N: 128 }).px[o] === 0);
});
