// Baked park photos (src/bakedphoto.js): the shared sidecar format, where every local point lands on
// the photo, and whether a photo covers the roamable square however the park is turned.
import test from 'node:test';
import assert from 'node:assert/strict';
import { validPhoto, photoUV, covers, photoSize, zoomFor, PHOTO_VERSION, photoCredit } from '../src/bakedphoto.js';
import { makeFrame, mercX, mercY, metersPerPx } from '../src/geo.js';

// a sidecar the way Dirtline's bake-imagery.mjs writes it: half-size in ground metres, mpp at the centre
function sidecar(lat, lon, half, mpp) {
  const k = 1 / Math.cos((lat * Math.PI) / 180), cx = mercX(lon), cy = mercY(lat), hm = half * k;
  const w = Math.round((2 * half) / mpp);
  return { v: PHOTO_VERSION, id: 'fdr', source: 'usgs-naip', licence: 'Public domain', attribution: 'USDA NAIP via USGS The National Map', crs: 'EPSG:3857', bbox: [cx - hm, cy - hm, cx + hm, cy + hm], w, h: w, mpp, date: '2026-12-20' };
}

test('sidecar validation', () => {
  const m = sidecar(39.9, -75.18, 580, 0.6);
  assert.equal(validPhoto(m), true);
  for (const bad of [null, { ...m, v: 2 }, { ...m, crs: 'EPSG:4326' }, { ...m, bbox: [1, 2, 0, 3] }, { ...m, w: 0 }, { ...m, w: 1.5 }, { ...m, attribution: '' }, { ...m, licence: undefined }, { ...m, bbox: [0, 0, 1] }]) assert.equal(validPhoto(bad), false);
});

test('every local point lands on the right pixel (turned frames too)', () => {
  const lat = 39.89873, lon = -75.18008, m = sidecar(lat, lon, 580, 0.6);
  for (const rot of [0, 0.4, -1.1, Math.PI / 2]) {
    const f = makeFrame(lat, lon, rot), uv = photoUV(m, f);
    const [u0, v0] = uv(0, 0);
    assert.ok(Math.abs(u0 - 0.5) < 1e-9 && Math.abs(v0 - 0.5) < 1e-9, 'the park centre is the photo centre');
    // 100 m east and 100 m north on the ground are 100/mpp pixels away (to a pixel)
    for (const [dx, dz] of [[100, 0], [0, -100], [-250, 180], [300, 300]]) {
      const x = dx * Math.cos(rot) + dz * Math.sin(rot), z = -dx * Math.sin(rot) + dz * Math.cos(rot);
      const p = f.toGeo(x, z), [u, v] = uv(x, z);
      const wantU = (mercX(p.lon) - m.bbox[0]) / (m.bbox[2] - m.bbox[0]);
      const rowFromTop = (m.bbox[3] - mercY(p.lat)) / (m.bbox[3] - m.bbox[1]) * m.h;
      assert.ok(Math.abs(u - wantU) < 1e-9);
      assert.ok(Math.abs((1 - v) * m.h - rowFromTop) < 1e-6, 'v counts rows from the top like the tile photo');
    }
    // ground distance -> pixels: 200 m along local x is 200/0.6 px, within 1% (the game's local frame
    // uses 110,540 m per degree of latitude, the sphere 111,320: the tile photo maps the same way)
    const a = uv(-100, 0), b = uv(100, 0);
    const px = Math.hypot((b[0] - a[0]) * m.w, (b[1] - a[1]) * m.h);
    assert.ok(Math.abs(px / (200 / 0.6) - 1) < 0.01, `${px.toFixed(2)} px for 200 m`);
  }
});

test('covers: the whole turned square must be on the photo', () => {
  const lat = 39.9, lon = -75.18, half = 580, m = sidecar(lat, lon, half, 0.6);
  for (const rot of [0, 0.3, Math.PI / 4, 1.2]) {
    const f = makeFrame(lat, lon, rot);
    assert.equal(covers(m, f, Math.floor((half / Math.SQRT2) * 0.99)), true, 'any turn fits half/√2 (less the frame\'s 0.7% latitude scale)');
    assert.equal(covers(m, f, half + 5), false, 'bigger than the photo never fits');
  }
  assert.equal(covers(m, makeFrame(lat, lon, 0), Math.floor(half * 0.99)), true, 'unturned fits up to half');
  assert.equal(covers(m, makeFrame(lat + 0.01, lon, 0), 400), false, 'a photo of somewhere else');
  // Kickline's roamable square (RADIUS 400 + 10) fits a 600 m bake (BAKE_HALF) at every turn
  const big = sidecar(lat, lon, 600, 0.6);
  for (let k = 0; k < 12; k++) assert.equal(covers(big, makeFrame(lat, lon, (k * Math.PI) / 24), 410), true);
});

test('size caps and the equivalent tile zoom', () => {
  const m = sidecar(39.9, -75.18, 580, 0.6);
  assert.deepEqual(photoSize(m, 4096), { W: m.w, H: m.h, k: 1 });
  const s = photoSize(m, 1024); assert.equal(Math.max(s.W, s.H), 1024); assert.ok(s.k < 1);
  assert.ok(Math.abs(zoomFor(metersPerPx(0, 18), 0) - 18) < 1e-9);
  assert.ok(Math.abs(zoomFor(metersPerPx(45, 17), 45) - 17) < 1e-9);
  assert.ok(Math.abs(zoomFor(0.6, 39.9) - 17.6) < 0.1);
});

test('photo credit: one "Imagery:" prefix, whether or not the sidecar already has it', () => {
  assert.equal(photoCredit('Imagery: PNOA cedido por © Instituto Geográfico Nacional'), 'Imagery: PNOA cedido por © Instituto Geográfico Nacional');
  assert.equal(photoCredit('Imagery: USGS The National Map, USDA NAIP; Imagery: contains modified Copernicus Sentinel data'), 'Imagery: USGS The National Map, USDA NAIP; Imagery: contains modified Copernicus Sentinel data');
  assert.equal(photoCredit('Test card (public domain)'), 'Imagery: Test card (public domain)');
  assert.equal(photoCredit(''), ''); assert.equal(photoCredit(undefined), '');
});
