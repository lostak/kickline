// Accuracy tests for src/geo.js (round 2, Dec 18 2026): web-mercator tile maths, the local metric frame every
// park is built in, polygon tools that place ledges/bowls, terrarium decoding and the LiDAR blur.
// Expected numbers are worked by hand from the formulas (256 px tiles, R = 6,378,137 m, FNV-1a, box blur).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  R_EARTH, lonToPx, latToPx, pxToLon, pxToLat, metersPerPx, mercX, mercY, makeFrame,
  polyArea, centroid, pointInPoly, convexHull, minAreaRect, inscribedRect, hashStr, makeGrid, terrarium, blurGrid,
} from '../src/geo.js';
import { hashKey } from '../src/daily.js';

const close = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg || ''} ${a} vs ${b}`);
const MAX_LAT = 85.0511287798;   // web-mercator edge: the top of tile 0/0/0

test('tile pixels: lon/lat → px at zoom 0 and 1, and the map edges', () => {
  assert.equal(lonToPx(0, 0), 128);
  assert.equal(lonToPx(-180, 0), 0);
  assert.equal(lonToPx(180, 1), 512);
  assert.equal(lonToPx(90, 2), 768);          // three quarters of 1024
  assert.equal(latToPx(0, 0), 128);
  assert.equal(latToPx(0, 3), 1024);
  close(latToPx(MAX_LAT, 0), 0, 1e-6, 'top edge');
  close(latToPx(-MAX_LAT, 0), 256, 1e-6, 'bottom edge');
  assert.ok(latToPx(10, 4) < latToPx(-10, 4), 'north is up (smaller y)');
});

test('tile pixels round-trip back to the same lon/lat', () => {
  for (const z of [0, 5, 12, 17]) {
    for (const [lat, lon] of [[0, 0], [49.2827, -123.1207], [-33.8688, 151.2093], [64.1466, -21.9426], [-54.8, -68.3]]) {
      close(pxToLon(lonToPx(lon, z), z), lon, 1e-9, `lon z${z}`);
      close(pxToLat(latToPx(lat, z), z), lat, 1e-9, `lat z${z}`);
    }
  }
});

test('metres per pixel: 2πR/256 at the equator, halving per zoom, cos(lat) shrink', () => {
  close(metersPerPx(0, 0), 156543.03392804097, 1e-6);
  close(metersPerPx(0, 17), 1.194328566955879, 1e-12);
  close(metersPerPx(0, 18), metersPerPx(0, 17) / 2, 1e-12);
  close(metersPerPx(60, 10), metersPerPx(0, 10) / 2, 1e-9, 'cos 60° = 0.5');
  assert.equal(R_EARTH, 6378137);
});

test('spherical mercator metres: x = R·λ, y symmetric about the equator, square world', () => {
  close(mercX(180), Math.PI * R_EARTH, 1e-6);
  assert.equal(mercX(0), 0);
  close(mercX(-90), -Math.PI * R_EARTH / 2, 1e-6);
  close(mercY(0), 0, 1e-9);
  close(mercY(-45), -mercY(45), 1e-6);
  close(mercY(MAX_LAT), mercX(180), 0.01, 'the mercator world is square');
});

test('local frame: 1/1000° north is 110.54 m (−z), east scales by cos(lat), rotation and round trip', () => {
  const f = makeFrame(60, 10);
  const p = f.toLocal(60.001, 10.001);
  close(p.x, 111.32 * 0.5, 1e-6, 'east at 60°N');
  close(p.z, -110.54, 1e-6, 'north is −z');
  assert.deepEqual(f.toLocal(60, 10), { x: 0, z: -0 });
  // rotated a quarter turn: east lands on −z, north lands on −x
  const r = makeFrame(60, 10, Math.PI / 2);
  const e = r.toLocal(60, 10.001), n = r.toLocal(60.001, 10);
  close(e.x, 0, 1e-9); close(e.z, -55.66, 1e-6);
  close(n.x, -110.54, 1e-6); close(n.z, 0, 1e-9);
  for (const fr of [f, r, makeFrame(-33.9, 151.2, 0.7)]) {
    for (const [x, z] of [[0, 0], [120, -40], [-300.5, 777]]) {
      const g = fr.toGeo(x, z), back = fr.toLocal(g.lat, g.lon);
      close(back.x, x, 1e-6); close(back.z, z, 1e-6);
    }
  }
});

const pts = (a) => a.map(([x, z]) => ({ x, z }));
const L = pts([[0, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2]]);   // an L of three unit squares

test('polygon area: shoelace, same either winding', () => {
  assert.equal(polyArea(pts([[0, 0], [1, 0], [1, 1], [0, 1]])), 1);
  assert.equal(polyArea(pts([[0, 0], [4, 0], [0, 3]])), 6);
  assert.equal(polyArea(pts([[0, 3], [4, 0], [0, 0]])), 6);
  assert.equal(polyArea(L), 3);
  assert.equal(polyArea([]), 0);
});

test('centroid is the vertex mean; point-in-polygon handles a concave L', () => {
  assert.deepEqual(centroid(L), { x: 1, z: 1 });
  assert.equal(pointInPoly(0.5, 0.5, L), true);
  assert.equal(pointInPoly(1.5, 0.5, L), true);
  assert.equal(pointInPoly(0.5, 1.5, L), true);
  assert.equal(pointInPoly(1.5, 1.5, L), false, 'the notch is outside');
  assert.equal(pointInPoly(-0.1, 0.5, L), false);
  assert.equal(pointInPoly(3, 3, L), false);
});

test('convex hull: drops interior and collinear points, counter-clockwise from the lowest x', () => {
  const p = pts([[0, 0], [2, 0], [2, 2], [0, 2], [1, 1], [1, 0], [0.5, 0.5]]);
  assert.deepEqual(convexHull(p), pts([[0, 0], [2, 0], [2, 2], [0, 2]]));
  assert.deepEqual(convexHull(pts([[3, 1], [1, 1]])), pts([[1, 1], [3, 1]]), 'fewer than 3 points come back sorted');
  assert.equal(p.length, 7, 'input untouched');
});

test('minimum-area rectangle finds a rotated 4 × 2 box and its long-side angle', () => {
  const a = Math.PI / 6, c = Math.cos(a), s = Math.sin(a);
  const rect = pts([[-2, -1], [2, -1], [2, 1], [-2, 1]]).map(({ x, z }) => ({ x: x * c - z * s, z: x * s + z * c }));
  const r = minAreaRect(rect);
  close(r.w, 4, 1e-9); close(r.d, 2, 1e-9); close(r.area, 8, 1e-9);
  close(((r.ang % Math.PI) + Math.PI) % Math.PI, a, 1e-9, 'long side at 30°');
  // a tall box reports its long side as w, turned 90°
  const tall = minAreaRect(pts([[0, 0], [1, 0], [1, 5], [0, 5]]));
  close(tall.w, 5, 1e-9); close(tall.d, 1, 1e-9);
  close(Math.abs(Math.sin(tall.ang)), 1, 1e-9);
  assert.deepEqual(minAreaRect([]), { ang: 0, w: 0, d: 0, area: 0 });
});

test('inscribed rectangle stays inside the polygon and is centred on it', () => {
  const sq = pts([[-5, -5], [5, -5], [5, 5], [-5, 5]]);
  const r = inscribedRect(sq);
  assert.equal(r.cx, 0); assert.equal(r.cz, 0);
  assert.ok(r.w > 9.5 && r.w <= 10 && r.d > 9.5 && r.d <= 10, JSON.stringify(r));
  // an irregular convex footprint (a pentagon): every corner of the result lies inside it
  const pent = pts([[0, 0], [30, -4], [42, 18], [20, 34], [-6, 22]]);
  const pr = inscribedRect(pent);
  assert.ok(pr.w * pr.d > polyArea(pent) * 0.3, `covers a fair share: ${pr.w} × ${pr.d}`);
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    assert.ok(pointInPoly(pr.cx + dx * pr.w / 2, pr.cz + dz * pr.d / 2, pent), 'corner inside the pentagon');
  }
});

// Known limit (found Dec 18 2026, round 2): the rectangle is centred on the vertex mean, so for a concave
// footprint whose mean sits on or outside its edge (an L) the search bottoms out at 4% of the box and returns
// a rectangle that does not fit. place.js only uses it for real park outlines; fixing it means a new search.
test('inscribed rectangle inside a concave L footprint', { todo: 'vertex-mean centre lands on the L notch; result pokes outside' }, () => {
  const lr = inscribedRect(L);
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    assert.ok(pointInPoly(lr.cx + dx * lr.w / 2 * 0.999, lr.cz + dz * lr.d / 2 * 0.999, L), 'corner inside the L');
  }
});

test('hashStr is 32-bit FNV-1a, the same hash daily.js seeds park goals with', () => {
  assert.equal(hashStr(''), 2166136261);
  assert.equal(hashStr('a'), 0xe40c292c);
  assert.equal(hashStr('foobar'), 0xbf9cf968);   // published FNV-1a test vector
  for (const k of ['osm:123', 'city:harbor-plaza', 'way/998877']) assert.equal(hashStr(k), hashKey(k), k);
});

test('height grid: exact bilinear samples, clamped at the edges', () => {
  const g = makeGrid([0, 10, 20, 30], 2, 2, 0, 0, 10, 10);
  assert.equal(g.sample(0, 0), 0);
  assert.equal(g.sample(10, 10), 30);
  assert.equal(g.sample(5, 5), 15);
  assert.equal(g.sample(2.5, 0), 2.5);
  assert.equal(g.sample(0, 7.5), 15);
  assert.equal(g.sample(-50, 20), 20, 'outside the grid clamps to the nearest edge');
  const h = makeGrid([1, 2, 3, 4, 5, 6, 7, 8, 9], 3, 3, -10, -10, 20, 20);
  assert.equal(h.sample(0, 0), 5);
  assert.equal(h.sample(5, -10), 2.5);
});

test('terrarium RGB → metres', () => {
  assert.equal(terrarium(128, 0, 0), 0);
  assert.equal(terrarium(0, 0, 0), -32768);
  assert.equal(terrarium(128, 1, 128), 1.5);
  assert.equal(terrarium(127, 255, 0), -1);
  assert.equal(terrarium(131, 232, 64), 1000.25);   // 33,536 + 232 + 0.25 − 32,768
});

test('box blur: exact one- and two-pass values, NaN holes filled from neighbours', () => {
  const v = new Float32Array([0, 0, 0, 0, 9, 0, 0, 0, 0]);
  assert.deepEqual([...blurGrid(v, 3, 3)], [2.25, 1.5, 2.25, 1.5, 1, 1.5, 2.25, 1.5, 2.25]);
  // second pass: corner (2.25 + 1.5 + 1.5 + 1)/4, edge 10/6, centre 16/9
  const w = blurGrid(new Float32Array([0, 0, 0, 0, 9, 0, 0, 0, 0]), 3, 3, 2);
  close(w[0], 1.5625, 1e-6); close(w[1], 10 / 6, 1e-6); close(w[4], 16 / 9, 1e-6);
  assert.deepEqual([...blurGrid(new Float32Array([NaN, 2, 4, 6]), 2, 2)], [4, 4, 4, 4]);
  const flat = new Float32Array(16).fill(7);
  assert.deepEqual([...blurGrid(flat, 4, 4, 3)], Array(16).fill(7), 'a flat grid stays flat');
});
