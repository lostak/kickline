// The skyline (src/skyline.js): what towers are built of, the pyramids on top, and the lights after dark.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../src/skyline.js';
import { buildingLook, glassTower, planWalls, aloft, pick, ROW, MAT, FLAG } from '../src/facade.js';
import { cityBlocks, rooftops } from '../src/citylayout.js';
import { createCity } from '../src/citystreets.js';

const KIND = (r) => ['curtain', 'bands', 'fins'].includes(Object.keys(ROW).find((k) => ROW[k] === r));
const ids = [...Array(3000)].map((_, i) => 1000 + i * 7919);

test('offices are mostly glass, homes mostly are not, and a stone tower has stone colors and one window at a time', () => {
  for (const [kind, share] of [['office', S.GLASS.office], ['apartments', S.GLASS.apartments], ['yes', S.GLASS.yes]]) {
    let glass = 0; for (const id of ids) {
      const look = buildingLook({ id, h: 80, kind }, 'euro'), is = glassTower(id, 'tower', kind, 'euro'); assert.equal(KIND(look.row), is, 'window and wall agree'); if (is) { glass++; assert.equal(look.mat, MAT.concrete); assert.ok(look.col.b > look.col.r * 0.8); }
      else { assert.ok([MAT.stone, MAT.brick, MAT.concrete].includes(look.mat)); assert.ok(look.col.r > look.col.b, 'warm, as stone and brick are'); }
    }
    assert.ok(Math.abs(glass / ids.length - share) < 0.03, `${kind}: ${(glass / ids.length).toFixed(2)} of glass`);
  }
  const red = buildingLook({ id: ids.find((id) => !glassTower(id, 'tower', 'apartments', 'euro')), h: 60, kind: 'apartments', colour: '#aa4433' }, 'euro'); assert.equal(red.col.getHexString(), 'aa4433', 'a color the map gives is kept'); assert.equal(red.mat, MAT.brick);
  for (const h of [6, 14, 30, 44]) assert.ok(!glassTower(ids[0], 'mid', 'office', 'city'), `${h} m is no tower`);
});

test("the app's city: both sorts in its skyline, pyramids stand on the top step, and the mast on the tip", () => {
  const { world } = createCity(), B = cityBlocks(world), all = [...B.near, ...B.ring], R = rooftops(all), tall = all.filter((b) => b.h >= 45), glass = tall.filter((b) => glassTower(b.id, 'tower', b.kind, 'city')).length;
  assert.ok(tall.length > 20); assert.ok(glass / tall.length > 0.35 && glass / tall.length < 0.75, `${glass} of ${tall.length}`); assert.ok(R.peaks.length >= 2, `${R.peaks.length} pyramids`);
  assert.deepEqual(rooftops(all).peaks, R.peaks, 'the same every time');
  for (const p of R.peaks) { const c = R.crowns.find((q) => q[0] === p.x && q[2] === p.z && Math.abs(q[1] + q[4] / 2 - p.y) < 1e-6); assert.ok(c, 'on a step'); assert.equal(c[3], p.sx); assert.ok(!glassTower(c[6].id, 'tower', c[6].kind, 'city')); }
  for (const { b, y } of R.tips) { const top = Math.max(...R.crowns.filter((q) => q[6] === b).map((q) => q[1] + q[4] / 2)); assert.ok(y >= top - 1e-6); const m = R.masts.find((q) => q[0] === b.x && q[2] === b.z); if (m) assert.ok(Math.abs(m[1] + m[3] - y) < 1e-6, 'the light is on the end of the mast'); }
});

test('the sides of a pyramid close, and face outwards and up', () => {
  const q = { x: 5, z: -3, y: 100, sx: 12, sz: 9, h: 14 }, F = S.peakSides(q); assert.equal(F.length, 4);
  for (const { p: [a, b, c], n } of F) {
    const u = b.map((v, i) => v - a[i]), v = c.map((w, i) => w - a[i]), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...x);
    assert.ok((x[0] * n[0] + x[1] * n[1] + x[2] * n[2]) / l > 0.999, 'drawn from outside'); assert.ok(n[1] > 0); assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-9); assert.ok((a[0] + b[0] - 2 * q.x) * n[0] + (a[2] + b[2] - 2 * q.z) * n[2] > 0); assert.deepEqual(c, [5, 114, -3]);
  }
});

test('aircraft lights: none under 200 ft, one that flashes on top, two steady ones on the corners of the tallest', () => {
  const ring = [{ x: 0, z: 0 }, { x: 0, z: 20 }, { x: 30, z: 20 }, { x: 30, z: 0 }], T = (h) => S.airLamps([{ x: 15, z: 10, h, roof: h, tip: h + 12, ring }]);
  assert.equal(T(60).length, 0); assert.equal(T(61).length, 1); assert.ok(T(61)[0].flash > 0); assert.equal(T(61)[0].y, 73.6);
  const L = T(140); assert.equal(L.length, 3); assert.equal(L.filter((l) => !l.flash).length, 2); const [a, b] = L.slice(1); assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 33, 'the two corners furthest apart'); for (const l of [a, b]) assert.ok(l.x > 0 && l.x < 30 && l.z > 0 && l.z < 20, 'over the roof');
  assert.equal(60 / S.AIR.beat, 30, 'flashes a minute (20 to 40 are allowed)');
  let on = 0; for (let t = 0; t < 2000; t++) { const v = S.lampAt(0.3, t / 100); assert.ok(v >= 0 && v <= 1); if (v > 0.05) on++; } assert.ok(on / 2000 > 0.3 && on / 2000 < 0.5); assert.equal(S.lampAt(0, 3), S.lampAt(0, 9));
  // not all at once
  const many = S.airLamps([...Array(30)].map((_, i) => ({ x: i * 37, z: i * 11, h: 70, roof: 70, tip: 70 }))); assert.ok(new Set(many.map((l) => l.flash.toFixed(1))).size > 5);
  const glsl = readFileSync(new URL('../src/skylights.js', import.meta.url), 'utf8'); assert.match(glsl, /sin\(k \/ \$\{AIR\.on/); assert.match(glsl, /depthWrite: false/);
});

test('light lies just off the wall it falls on, all the way round, and is brightest at the foot', () => {
  const c = [10, 100, 20, 16, 12, 14], F = S.floodQuads(c), L = S.rimQuads(c, [1, 1, 1]); assert.equal(F.length, 4); assert.equal(L.length, 4);
  for (const q of [...F, ...L]) for (const p of q.p) { const out = Math.max(Math.abs(p[0] - 10) - 8, Math.abs(p[2] - 20) - 7); assert.ok(out > 0.05 && out < 0.4, `${out} m off`); }
  assert.ok(F[0].c[0][0] > F[0].c[2][0] * 3); assert.ok(F[0].p[0][1] === 94 && F[0].p[2][1] > 106); assert.ok(L[0].p[2][1] - L[0].p[0][1] < 1);
});

test('the floors of a step count from the street, so its glass mirrors what is up there', () => {
  const b = { id: 12, h: 15, far: true, pts: [{ x: 0, z: 0 }, { x: 0, z: 20 }, { x: 20, z: 20 }, { x: 20, z: 0 }] }, look = { ...buildingLook({ id: 12, h: 90, kind: 'office' }, 'city') }, plan = () => planWalls(b, look, { ground: 90, roof: 105, para: 0.8, foot: 0, street: () => false }).quads, was = plan(), now = aloft(plan(), 90);
  assert.ok(now.length); now.forEach((q, i) => { const o = was[i], up = q.v0 * q.floor; assert.ok(Math.abs(up - 90) <= q.floor / 2 + 1e-6, `${up} m`); assert.ok(Math.abs(q.v1 - q.v0 - (o.v1 - o.v0)) < 1e-9); assert.ok(Number.isInteger(Math.round((q.v0 - o.v0) * 1e6) / 1e6), 'whole floors: the windows stay where they are'); assert.equal(q.floors - o.floors, q.v0 - o.v0); assert.ok(!(q.flags & FLAG.ground)); });
});

test('the made-up houses past the edge are as tall as the ones of the place', () => {
  const town = Array.from({ length: 300 }, (_, i) => ({ h: 5 + (i % 30) / 10 })), f = S.farHeights([...town, { h: 95 }, { h: 60 }]); let was = 0;
  for (let u = 0; u <= 1.001; u += 0.05) { const h = f(u); assert.ok(h >= 5 && h < 8 && h >= was, `${u}: ${h} m`); was = h; } assert.ok(f(1) - f(0) > 2);
  const city = S.farHeights(Array.from({ length: 200 }, (_, i) => ({ h: 20 + i / 2 }))); assert.ok(city(0.5) > 60 && city(1) > 100); for (const none of [undefined, [], [{ h: 90 }], [{ h: NaN }, {}]]) { const g = S.farHeights(none); assert.ok(g(0) >= 4 && g(1) <= 8); }
});
