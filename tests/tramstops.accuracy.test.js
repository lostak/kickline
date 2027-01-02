// Tram stops (trainlines.js waitsOf, dressing.js platforms, trains.js tramCabs, riders.js): a stop by the doors of every tram that
// stops, on the side they open; a platform beside tracks of their own that nothing stands in and nothing is built into; and people who get on and off.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KINDS, railLine, standsAt, tramCabs, noseAt, carsAt } from '../src/trains.js';
import { waitsOf } from '../src/trainlines.js';
import { dressStreets, dressSolids, KIT, streetNear } from '../src/dressing.js';
import { doorAt, poleWay, waitSpots } from '../src/bus.js';
import { makeStops, stepTrip, seat } from '../src/riders.js';
import { World } from '../src/world.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';

const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg}: ${a}, not ${b}`);
const straight = (o = {}) => Object.assign(railLine([{ x: -260, z: 0, y: 0 }, { x: 0, z: 0, y: 0 }, { x: 260, z: 0, y: 0 }]), { T: KINDS.tram, kind: 'tram', halts: [260], ways: [0], id: 1, phase: 0 }, o);
// the moments it stands at its stop
const standing = (l, way = 0) => { for (let t = 0; t < 400; t += 0.25) if (standsAt(l, t, way) > 0) return t; return null; };

test('a tram stands at its stop as long as it says, with its middle car at the stop, and people find its door there', () => {
  for (const ways of [[0], [1], [0, 1]]) for (const left of [false, true]) {
    const l = straight({ ways }); for (const way of ways) {
      const t = standing(l, way); assert.ok(t !== null, 'it stops'); near(standsAt(l, t, way), KINDS.tram.dwell, 0.3, 's it stands'); let s = 0; for (let u = t; standsAt(l, u, way) > 0; u += 0.1) { s += 0.1; near(noseAt(l, u, way), noseAt(l, t, way), 1e-6, 'it stands still'); } near(s, KINDS.tram.dwell, 0.4, 'and for that long');
      const c = tramCabs([l], t).find((q) => Math.sign(q.dx) === (way ? -1 : 1)); near(c.x, 0, 0.2, 'the middle car at the stop'); assert.ok(c.v < 1e-6 && c.dwell > 12); assert.ok(carsAt(l, t, way).some((q) => Math.hypot(q.x - c.x, q.z - c.z) < 0.05), 'one of its cars');
      const w = waitsOf([l], left).find((q) => Math.sign(q.gx) === (way ? -1 : 1)), d = doorAt(c, 0, 0, left); assert.ok((d.x - w.x) * w.ox + (d.z - w.z) * w.oz > 1, 'the door on the side where they wait'); near((d.x - w.x) * w.gx + (d.z - w.z) * w.gz, 1.95, 0.25, 'the front door'); near(w.ox, left ? w.gz : -w.gz, 1e-9, 'to the right, or to the left where they drive there');
    }
  }
  // the same tram is the same thing from one moment to the next, and gone when it has left
  const l = straight(), keep = new Map(), t = standing(l), [a] = tramCabs([l], t, keep), [b] = tramCabs([l], t + 1, keep); assert.equal(a, b); let gone = false; for (let u = t; u < t + 60 && !gone; u += 0.5) { tramCabs([l], u, keep); gone = keep.size === 0; } assert.ok(gone);
  assert.equal(tramCabs([straight({ halts: null })], t).length, 0); assert.equal(standsAt(straight({ halts: [] }), t), 0);
});

test('beside tracks of their own there is a platform: by the track, off the road, with a ramp at either end, and grindable', () => {
  const l = straight(), road = { id: 9, pts: [{ x: -260, z: -9 }, { x: 260, z: -9 }], hw: 3.5, walk: { left: true, right: true }, tags: {}, kind: 'residential' }, items = dressStreets({ roads: [road], stops: waitsOf([l]), reach: 300 }), p = items.find((q) => q.t === 'platform'), pole = items.find((q) => q.t === 'busstop');
  assert.ok(p && pole && pole.tram, 'a platform and its pole'); near(p.z - p.d / 2, 1.33, 1e-6, 'its edge by the tram'); assert.ok(p.z - p.d / 2 > KINDS.tram.wide / 2 + 0.05, 'and clear of it'); assert.equal(p.w, 30); assert.equal(p.d, 3);
  assert.ok(items.some((q) => q.t === 'shelter' && Math.abs(q.x - p.x) < p.w / 2 - 1.7 && Math.abs(q.z - p.z) + 0.4 <= p.d / 2 + 1e-6), 'the shelter stands on it');
  const S = dressSolids(items), W = new World([{ id: 'x', features: S.features, rails: S.rails, bounds: [-300, 300, -300, 300], start: { x: 0, z: 30, yaw: 0, speed: 0 } }]); near(W.height(p.x + 9, p.z), KIT.platform.h, 1e-6, 'as high as it says'); near(W.height(p.x + p.w / 2 + 0.75, p.z), KIT.platform.h / 2, 0.02, 'half way down the ramp'); near(W.height(p.x - p.w / 2 - 0.75, p.z), KIT.platform.h / 2, 0.02, 'and the other'); near(W.height(p.x + p.w / 2 + 1.6, p.z), 0, 1e-6, 'down'); near(W.height(p.x, 1), 0, 1e-6, 'the track is free');
  const edge = S.rails.filter((r) => Math.abs(Math.hypot(r.pts[0][0] - r.pts[1][0], r.pts[0][2] - r.pts[1][2]) - 30) < 1e-6); assert.equal(edge.length, 2); for (const r of edge) near(r.pts[0][1], KIT.platform.h, 1e-6, 'its edges at the top of it');
  // no room: none, and never into a road
  const close = { ...road, pts: [{ x: -260, z: 4.6 }, { x: 260, z: 4.6 }], walk: { left: false, right: false } }; assert.equal(dressStreets({ roads: [close], stops: waitsOf([l]), reach: 300 }).filter((q) => q.t === 'platform').length, 0);
  // in the street itself: a pole at the curb, no platform
  const own = { ...road, pts: [{ x: -260, z: 0 }, { x: 260, z: 0 }], hw: 4 }, curb = dressStreets({ roads: [own], stops: waitsOf([l]), reach: 300 }); assert.ok(!curb.some((q) => q.t === 'platform')); const q = curb.find((o) => o.t === 'busstop'); assert.ok(q && q.tram && q.z > 4 && q.z < 5 && Math.abs(q.x - 1.9) < 1.6, 'at the curb, by the door');
});

test('people wait at a tram stop, get on when it stands there, ride along, and get off at another one', () => {
  const l = straight({ halts: [180, 340] }), items = dressStreets({ roads: [{ id: 9, pts: [{ x: -260, z: -9 }, { x: 260, z: -9 }], hw: 3.5, walk: { left: true, right: true }, tags: {}, kind: 'residential' }], stops: waitsOf([l]), reach: 300 }), poles = items.filter((q) => q.t === 'busstop'); assert.equal(poles.length, 2);
  for (const p of poles) { const w = poleWay(p); near(w.gx, 1, 1e-6, 'the way the tram goes'); assert.ok(waitSpots(p).every((s) => s.z > 1.5 && s.z < 4.4), 'they wait on the platform'); }
  const crowd = { stops: makeStops(poles), focus: { x: 0, z: 0 }, folk: [], rand: () => 0.3, net: { paths: [] } }, w = { id: 1, x: 0, z: 20, dx: 1, dz: 0, v: 0, amp: 0, phase: 0, scale: 1, pace: 1.3, alarm: 0 }; crowd.folk.push(w); for (let i = 0; i < 4; i++) crowd.folk.push({ id: 10 + i, x: 900, z: 0 }); assert.ok(seat(crowd, w, 4, 110));
  const keep = new Map(), from = w.x, seen = new Set(); let t = standing(l) - 30, off = null; for (let i = 0; i < 30 * 130 && !off; i++) { t += 1 / 30; const cars = tramCabs([l], t, keep), was = w.trip.at; const fine = stepTrip(crowd, w, 1 / 30, { cars, riders: [] }); seen.add(was); if (was === 'ride' && w.trip && w.trip.at === 'off') off = { x: w.x, z: w.z }; if (!fine) break; }
  assert.ok(seen.has('wait') && seen.has('board') && seen.has('ride'), [...seen].join()); assert.ok(off, 'they got off'); near(off.x - from, 160, 6, 'one stop further on');
});

test('real places: every platform is off the roads and the tracks, and stands where a tram stops', () => {
  let n = 0; for (const id of ['bordeaux', 'stvanice', 'suvilahti']) {
    const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))), l = assembleLevel({ id: `${d.park.type}/${d.park.id}`, name: id, lat: d.lat, lon: d.lon, ring: ringOf(d.park), parkTags: d.park.tags, around: d.around, terrain: null, lidar: null, radius: d.radius }), D = l.dress([], []), trams = l.trains.lines.filter((q) => q.kind === 'tram'), road = streetNear(l.roads);
    for (const p of D.filter((q) => q.t === 'busstop' && q.tram)) { n++; assert.ok(waitsOf(trams).some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 7.5), `${id}: a tram stops there`); }
    for (const q of D.filter((o) => o.t === 'platform')) for (let u = -q.w / 2; u <= q.w / 2; u += 1) for (const v of [-q.d / 2, 0, q.d / 2]) {
      const x = q.x + u * Math.cos(q.yaw) + v * Math.sin(q.yaw), z = q.z - u * Math.sin(q.yaw) + v * Math.cos(q.yaw), e = road(x, z); assert.ok(!e || e.d > e.r.hw - 0.02, `${id}: in the road`);
      for (const t of trams) for (let i = 1; i < t.pts.length; i++) { const a = t.pts[i - 1], b = t.pts[i], X = b.x - a.x, Z = b.z - a.z, k = Math.max(0, Math.min(1, ((x - a.x) * X + (z - a.z) * Z) / (X * X + Z * Z || 1))); assert.ok(Math.hypot(a.x + X * k - x, a.z + Z * k - z) > KINDS.tram.wide / 2 + 0.03, `${id}: in the way of the tram`); }
    }
  }
  assert.ok(n >= 5, `${n} stops`);
});
