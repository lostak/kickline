// What scripts/photos.mjs asks Dirtline's shared imagery bake for, and which photos it keeps.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spotsFor, keepPhoto, prune, BAKE_HALF, BAKE_MPP, MAX_MPP } from '../scripts/photos.mjs';
import { FEATURED } from '../src/featured.js';
import '../src/tracings.js';
import { RADIUS } from '../src/place.js';
import { covers } from '../src/bakedphoto.js';
import { makeFrame, mercX, mercY } from '../src/geo.js';

// the sidecar bake-imagery.mjs writes for a job (bbox = 2*halfSize/cos(lat) mercator metres around the spot)
const sidecarFor = (j) => { const k = 1 / Math.cos((j.lat * Math.PI) / 180), cx = mercX(j.lon), cy = mercY(j.lat), h = j.halfSize * k; return { v: 1, crs: 'EPSG:3857', bbox: [cx - h, cy - h, cx + h, cy + h], w: 2400, h: 2400, mpp: j.mpp, attribution: 'x', licence: 'x' }; };
const dist = (a, b) => Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180)) * 111320;

test('one job per featured park, centred on its baked outline, close to its pin', () => {
  const jobs = spotsFor();
  assert.equal(jobs.length, FEATURED.length);
  assert.deepEqual(jobs.map((j) => j.id), FEATURED.map((f) => f.id));
  for (const j of jobs) {
    const f = FEATURED.find((x) => x.id === j.id);
    assert.equal(j.halfSize, BAKE_HALF); assert.equal(j.mpp, BAKE_MPP);
    assert.ok(dist(j, f) < 3000, `${j.id} centre ${dist(j, f).toFixed(0)} m from its pin`);   // the index snaps some pins to the real park
  }
  assert.deepEqual(spotsFor(['fdr', 'macba']).map((j) => j.id), ['fdr', 'macba']);
});

test('every park\'s photo covers its whole roamable square at any turn', () => {
  for (const j of spotsFor()) {
    const m = sidecarFor(j);
    for (let k = 0; k < 8; k++) assert.equal(covers(m, makeFrame(j.lat, j.lon, (k * Math.PI) / 16), RADIUS + 10), true, `${j.id} turn ${k}`);
  }
});

test('keep only fine, complete photos; drop Sentinel-2 10 m ones and the index', () => {
  const ok = { v: 1, crs: 'EPSG:3857', mpp: 0.6, attribution: 'Imagery: USGS The National Map, USDA NAIP' };
  assert.equal(keepPhoto(ok, true), true);
  assert.equal(keepPhoto(ok, false), false, 'sidecar without its image');
  assert.equal(keepPhoto({ ...ok, mpp: 10 }, true), false, 'Sentinel-2');
  assert.equal(keepPhoto({ ...ok, mpp: MAX_MPP }, true), true);
  assert.equal(keepPhoto({ ...ok, attribution: '' }, true), false);
  assert.equal(keepPhoto(null, true), false);
  // Vancouver/Montreal: inside the NAIP box but NAIP had nothing, Sentinel filled it and the sidecar still said 0.6 m
  assert.equal(keepPhoto({ ...ok, source: 'sentinel-2', mpp: 0.6 }, true), false, 'upsampled Sentinel-2');
  assert.equal(keepPhoto({ ...ok, source: 'usgs-naip-plus; sentinel-2', mpp: 0.6 }, true), false, 'partly Sentinel-2');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kl-photos-'));
  const put = (id, meta, jpg = true) => { fs.writeFileSync(path.join(dir, id + '.json'), JSON.stringify(meta)); if (jpg) fs.writeFileSync(path.join(dir, id + '.jpg'), 'x'); };
  put('fdr', ok); put('taghazout', { ...ok, mpp: 10, source: 'sentinel-2' }); put('macba', ok, false);
  fs.writeFileSync(path.join(dir, 'index.json'), '[]');
  const r = prune(dir);
  assert.deepEqual(r.kept, ['fdr']);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['fdr.jpg', 'fdr.json']);
});
