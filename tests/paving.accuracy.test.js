// Where a town is paved from the curb to the walls, and the ground kept under its streets (src/paving.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SIDEWALK_W } from '../src/streets.js';
import { drawnLand } from '../src/surface.js';
import { pavingPlan, pavingMask, roadbed, alongRoads, PAVE, UNDER_ROAD, ROAD_BEND, LAND_BEND, followLand, SLAB } from '../src/paving.js';

const box = (x0, z0, x1, z1, o = {}) => ({ pts: [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }], ...o });
const street = { hw: 4, pts: [{ x: 0, z: -100 }, { x: 0, z: 100 }] };
const R = 120, N = 960;                                  // 0.25 m a point
const map = (o) => { const px = pavingMask(pavingPlan({ R, ...o }), R, N); return (x, z) => px[Math.floor((z + R) * N / (2 * R)) * N + Math.floor((x + R) * N / (2 * R))] >= 128; };

test('a shop front: paved from the curb to the wall, no further, and nothing on the other side', () => {
  const at = map({ roads: [street], buildings: [box(11, -60, 30, 60)] });
  for (const z of [-55, -20, 0, 33, 55]) {
    for (const x of [4.2, 6, 8, 10.8]) assert.ok(at(x, z), `paved at ${x}, ${z}`);
    assert.ok(!at(12.6, z), 'not across the inside of the building');
    for (const x of [-5, -8, -12]) assert.ok(!at(x, z), 'a side with nothing on it stays as the photo has it');
  }
  assert.ok(!at(0, 0) && !at(3, 0), 'the street itself is not paved over');
});

test('a shop further back is paved up to as well, and the houses in one row with it; a block of flats that far back keeps its lawn', () => {
  const shops = map({ roads: [street], buildings: [box(17, -60, 30, -10, { shop: true }), box(17, -10, 30, 20), box(17, 20, 30, 60, { shop: true })] }); for (const z of [-50, 0, 50]) for (const x of [4.2, 9, 14, 16.8]) assert.ok(shops(x, z), `${x}, ${z}`);
  const flats = map({ roads: [street], buildings: [box(17, -60, 30, 60)] }); for (const z of [-50, 0, 50]) for (const x of [9, 14]) assert.ok(!flats(x, z), `${x}, ${z}`);
  const far = map({ roads: [street], buildings: [box(4 + PAVE.shop + 1.5, -60, 40, 60, { shop: true })] }); assert.ok(!far(12, 0), 'a car park away');
  const behind = map({ roads: [street], buildings: [box(17, -60, 30, 60, { shop: true })], poly: [{ x: 6, z: -90 }, { x: 14, z: -90 }, { x: 14, z: 90 }, { x: 6, z: 90 }] }); assert.ok(!behind(10, 0), 'not through a park');
});

test('an alley between two fronts is paved, a wide gap is left, and the corner lot goes on to the corner', () => {
  const at = map({ roads: [street], buildings: [box(10, -60, 30, -10), box(10, -4, 30, 20), box(10, 55, 30, 97)] });
  assert.ok(at(8, -7), 'the alley'); assert.ok(!at(8, 38), 'a 35 m gap is a lot, not an alley');
  assert.ok(at(8, 98.6), 'the end of the street, past the last wall');
});

test('a corner is paved all the way or not at all: no patch of concrete in the middle of a lawn', () => {
  let paved = 0, lawn = 0;
  for (let lot = 2; lot <= 30; lot += 1.5) for (const end of [1, -1]) {
    const wall = [-60, 100 - lot].map((z) => z * end).sort((p, q) => p - q), at = map({ roads: [street], buildings: [box(10, wall[0], 30, wall[1])] }), on = [];
    for (let z = 100 - lot + 2; z < 98.5; z += 0.5) on.push(at(8, z * end));
    assert.ok(on.every((v) => v === on[0]), `a lot of ${lot} m: ${on.map(Number).join('')}`); if (on[0]) paved++; else if (on.length) lawn++;
  }
  assert.ok(paved > 6 && lawn > 10, `${paved} paved, ${lawn} left`);
});

test('houses keep their front yards; one right at the sidewalk is paved up to', () => {
  const far = map({ roads: [street], buildings: [box(11, -60, 22, 60, { house: true })] }), close = map({ roads: [street], buildings: [box(4 + PAVE.yard - 0.7, -60, 22, 60, { house: true })] });
  assert.ok(!far(8, 0) && !far(10, 20)); assert.ok(close(7, 0) && close(6, 30));
});

test('a sliver between the curb and a mapped footpath is paved in town, left as grass out of it', () => {
  const paths = [{ hw: 1.1, pts: [{ x: 8.5, z: -100 }, { x: 8.5, z: 100 }] }], row = [box(11, -100, 30, 30)];
  assert.ok(map({ roads: [street], buildings: row, paths })(6.5, 60), 'past the last building, still a town street');
  assert.ok(!map({ roads: [street], buildings: [], paths })(6.5, 60));
  assert.ok(!map({ roads: [street], buildings: [box(11, -100, 30, -60)], paths })(6.5, 60), 'one building does not make a town');
  assert.ok(!map({ roads: [street], buildings: row, paths: [{ ...paths[0], soft: true }] })(7.5, 60), 'a trodden path is no sidewalk');
});

test('a strip as narrow as a board between the sidewalk and a paved path is paved on any street, up to the corner', () => {
  const path = (x, o = {}) => [{ hw: 1.1, pts: [{ x, z: -100 }, { x, z: 96.5 }], ...o }], edge = street.hw + SIDEWALK_W;
  for (const gap of [0.2, 0.5, 0.8]) { const at = map({ roads: [street], paths: path(edge + gap + 1.1) }); for (const z of [-90, -31, 0, 42, 93, 98]) assert.ok(at(edge + gap / 2, z), `${gap} at ${z}`); assert.ok(!at(-edge - gap / 2, 0), 'the other side has no path'); assert.ok(!at(edge + 3.4, 0), 'no further than the path'); }
  assert.ok(!map({ roads: [street], paths: path(edge + 1.6 + 1.1) })(edge + 0.8, 0), 'a verge as wide as a stride stays grass');
  assert.ok(!map({ roads: [street], paths: path(edge + 1.6, { soft: true }) })(edge + 0.25, 0), 'beside a trodden path too');
});

test('never in the park, nor over another street', () => {
  const poly = box(5, -20, 60, 20).pts, side = { hw: 3, pts: [{ x: 0, z: 40 }, { x: 80, z: 40 }] };
  const quads = pavingPlan({ roads: [street, side], buildings: [box(11, -100, 30, 34), box(11, 46, 30, 100)], poly, R });
  assert.ok(quads.length > 20);
  const at = map({ roads: [street, side], buildings: [box(11, -100, 30, 34), box(11, 46, 30, 100)], poly });
  for (const x of [7, 9]) assert.ok(!at(x, 0), 'the park'); for (const x of [8, 20, 40]) assert.ok(!at(x, 40), 'the side street');
  assert.ok(at(8, 30), 'and its corner is paved');
});

test('the mask: an edge falls where the quad has it, to a tenth of a metre, whichever way the quad is wound', () => {
  const q = [{ x: -3.3, z: -10 }, { x: 5.7, z: -10 }, { x: 5.7, z: 10 }, { x: -3.3, z: 10 }], n = 256, k = n / 200;
  for (const quad of [q, [...q].reverse()]) {
    const px = pavingMask([quad], 100, n), read = (x) => { const f = (x + 100) * k - 0.5, i = Math.floor(f), j = Math.floor(100 * k); return px[j * n + i] * (1 - f + i) + px[j * n + i + 1] * (f - i); };   // as the graphics card reads between points
    let a = null, b = null; for (let x = -20; x < 20; x += 0.01) { if (a === null && read(x) >= 127.5) a = x; if (a !== null && b === null && read(x) < 127.5) b = x; }
    assert.ok(Math.abs(a + 3.3) < 0.1 && Math.abs(b - 5.7) < 0.1, `${a} to ${b}`);
  }
  assert.ok(pavingMask([], 100, 64).every((v) => v === 0));
});

test('the ground stays under the asphalt on bent land, at every quality', () => {
  // land like Denver's: banks and dips a few metres across
  const base = (x, z) => 1.1 * Math.sin(x / 7) * Math.cos(z / 9) + x * 0.04, T = 10, roads = [{ hw: 4.5, pts: [{ x: -80, z: -33 }, { x: 80, z: 41 }] }], bed = roadbed(roads, base);
  const poke = (want, keep) => { let worst = -9, n = 0;
    for (let i = -8; i < 8; i++) for (let j = -5; j < 5; j++) {
      const x0 = i * T, z0 = j * T, r = keep ? want : bed.res(x0, z0, T, want), low = (x, z) => base(x, z) - (!keep && bed.any(x0, z0, T) && bed.on(x, z) ? UNDER_ROAD : 0);
      for (let x = x0 + 0.21; x < x0 + T; x += 0.7) for (let z = z0 + 0.21; z < z0 + T; z += 0.7) {
        if (!bed.on(x, z)) continue;
        const a = Math.floor((x - x0) / r) * r + x0, c = Math.floor((z - z0) / r) * r + z0, u = (x - a) / r, v = (z - c) / r;
        const y = u + v < 1 ? low(a, c) * (1 - u - v) + low(a + r, c) * u + low(a, c + r) * v : low(a + r, c + r) * (u + v - 1) + low(a, c + r) * (1 - u) + low(a + r, c) * (1 - v);
        worst = Math.max(worst, y - base(x, z)); n++;
      } }
    assert.ok(n > 1000); return worst; };
  assert.ok(poke(5, true) > 0.06, 'as it was, it came through (the asphalt lies 6 cm up)');
  for (const want of [10, 5, 2.5]) assert.ok(poke(want) < 0.045, `from ${want} m: ${poke(want).toFixed(3)}`);
});

test('flat land costs nothing more, with a street on it or without', () => {
  const roads = [street], flat = roadbed(roads, () => 3), slope = roadbed(roads, (x, z) => x * 0.1 + z * 0.05), wild = roadbed(roads, (x, z) => Math.sin(x) * 2);
  for (const want of [10, 5, 2.5]) { assert.equal(flat.res(0, 0, 10, want), want); assert.equal(slope.res(0, 0, 10, want), want); assert.equal(wild.res(60, 0, 10, want, Infinity), want, 'nothing there to come up through, if the land may bend as it likes'); assert.equal(roadbed(roads, null).res(0, 0, 10, want), want); }
  assert.ok(wild.res(0, 0, 10, 5) <= 1.25 && ROAD_BEND < 0.06);
});

test('away from the streets the ground is drawn where the land is: what lies on it shows, and nobody stands in it to the knees', () => {
  // a hillside with a hollow and a bank in it, as at Riverslide (up to 0.5 m over the footpaths)
  const base = (x, z) => x * 0.25 + 2.2 * Math.sin(x / 7) * Math.cos(z / 9), T = 10, N = 8, bed = roadbed([], base);
  for (const [want, land] of [[10, LAND_BEND.lite], [5, LAND_BEND.near]]) {
    const off = (res) => { const at = drawnLand({ T, N, res, base }); let worst = 0; for (let x = -78; x < 78; x += 0.73) for (let z = -78; z < 78; z += 0.73) worst = Math.max(worst, Math.abs(at(x, z) - base(x, z))); return worst; };
    const before = off(() => want), now = off((i, j) => bed.res(i * T, j * T, T, want, land)); assert.ok(before > 2 * land, `${before.toFixed(2)} as it was`); assert.ok(now < land * 1.3, `${now.toFixed(3)} from ${want} m`);
  }
  assert.ok(roadbed([], null).res(0, 0, T, 10) === 10);
});

test('the ground is drawn with it: the mask in the shader, the finer tiles in the mesh', () => {
  const src = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
  assert.match(src, /texture2D\(uPave, \(vWp\.xz \+ uPaveR\.x\) \* uPaveR\.y\)/); assert.match(src, /laid\.res\(x0, z0, T,/); assert.match(src, /y - UNDER_ROAD/);
});

test('along a road: from its edge out to the pad, either side, past a bend too, and nowhere without roads', () => {
  const by = alongRoads([{ hw: 4, pts: [{ x: 0, z: 0 }, { x: 60, z: 0 }, { x: 60, z: 60 }] }], 5); for (const [x, z, yes] of [[30, 6, 1], [30, -8.5, 1], [30, 12, 0], [68, 30, 1], [50, 30, 0], [62, -6, 1], [-20, 0, 0]]) assert.equal(!!by(x, z), !!yes, `${x},${z}`);
  assert.ok(!alongRoads()(0, 0));
});

test('a long slab of sidewalk follows the land: over a rise it is laid in pieces, on the flat and on an even slope it stays whole', () => {
  const q = { kind: 'sidewalk', h: 0.14, pts: [{ x: 0, z: 0 }, { x: 0, z: 2.2 }, { x: 20, z: 2.2 }, { x: 20, z: 0 }] }, hump = (x) => 0.5 * Math.sin((x / 20) * Math.PI);
  assert.deepEqual(followLand(q, () => 3), [q]); assert.deepEqual(followLand(q, (x, z) => 0.08 * x + 0.02 * z), [q]);
  for (const base of [hump, (x) => -hump(x)]) {
    const P = followLand(q, base); assert.equal(P.length, 8); let area = 0;
    for (const p of P) {
      const [a, b, c, d] = p.pts; area += Math.abs((c.x - a.x) * (d.z - b.z) - (d.x - b.x) * (c.z - a.z)) / 2; assert.equal(p.h, 0.14); assert.equal(p.kind, 'sidewalk'); assert.ok(Math.hypot(b.x - a.x, b.z - a.z) <= SLAB + 1e-9);
      for (const t of [0.25, 0.5, 0.75]) { const x = a.x + (b.x - a.x) * t, y = base(a.x) + (base(b.x) - base(a.x)) * t; assert.ok(Math.abs(y - base(x)) < 0.02, `${y - base(x)} m off the land`); }
    }
    assert.ok(Math.abs(area - 44) < 1e-6, `${area} m2`);
    for (let i = 1; i < P.length; i++) assert.ok(P[i].pts[0].x === P[i - 1].pts[1].x && P[i].pts[3].x === P[i - 1].pts[2].x, 'no gap between two');
  }
  // a ramp keeps its slope, and a shape that isn't a slab is left alone
  const r = followLand({ ...q, hs: [0, 0.14, 0.14, 0] }, hump); assert.ok(r.every((p) => p.hs.length === 4 && p.hs.every((v) => v === 0 || v === 0.14))); assert.equal(followLand({ ...q, pts: q.pts.slice(0, 3) }, hump).length, 1); assert.equal(followLand({ ...q, pts: q.pts.map((p) => ({ x: p.x / 10, z: p.z })) }, (x) => x * x).length, 1);
});
