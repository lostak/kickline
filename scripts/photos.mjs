#!/usr/bin/env node
// Featured parks' baked photos for portal builds (src/bakedphoto.js), published as the "photos"
// release by .github/workflows/photos.yml (not committed) and unpacked into data/imagery for a build. The imagery itself comes from
// Dirtline's shared bake (lostak/dirtline scripts/bake-imagery.mjs + scripts/imagery/sources.json:
// commercially clean sources only); this script says what to bake and keeps only photos Kickline can use.
//   node scripts/photos.mjs spots [id ...] > spots.json   jobs for bake-imagery.mjs --spots
//   node scripts/photos.mjs keep data/imagery              drop photos too coarse for a skatepark floor
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { FEATURED } from '../src/featured.js';
import '../src/tracings.js';
import { RADIUS } from '../src/place.js';
import { unpackPlace } from '../src/baked.js';
import { parkPlace } from '../src/geodata.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// the roamable square (RADIUS + 10 m) at any turn of the park, plus the local frame's 0.7% latitude
// scale and room for the park centre to sit off the pin: tests/photos.accuracy checks it covers
export const BAKE_HALF = 600;
if ((RADIUS + 10) * Math.SQRT2 * 1.01 > BAKE_HALF) throw new Error('BAKE_HALF no longer covers RADIUS at every turn');
export const BAKE_MPP = 0.5;      // Kickline's floor wants ~0.3-0.6 m; the bake clamps to the best source
export const MAX_MPP = 1.0;       // coarser than this (Sentinel-2's 10 m) is no better than drawn ground

// where each park really is: the centre of its baked OpenStreetMap outline (what loadPlace centres the
// level on) when there is one, else the featured pin
export function spotsFor(ids = [], { root = ROOT, featured = FEATURED } = {}) {
  return featured.filter((f) => !ids.length || ids.includes(f.id)).map((f) => {
    let lat = f.lat, lon = f.lon;
    try {
      const b = unpackPlace(JSON.parse(fs.readFileSync(path.join(root, 'data/places', f.id + '.json'), 'utf8')));
      if (b) { const c = parkPlace(b.park, b.lat, b.lon).center; if (Number.isFinite(c.lat) && Number.isFinite(c.lon)) ({ lat, lon } = c); }
    } catch { /* not baked yet */ }
    const r6 = (v) => Math.round(v * 1e6) / 1e6;
    return { id: f.id, lat: r6(lat), lon: r6(lon), halfSize: BAKE_HALF, mpp: BAKE_MPP };
  });
}
// which baked photos to keep: a valid sidecar, fine enough, and the image next to it
// COARSE: sources too blurry for skate-park ground (a photo any of them filled is upsampled, whatever its mpp says)
export const COARSE = ['sentinel-2'];
export function keepPhoto(meta, hasJpg) {
  const used = String(meta?.source || '').split(/;\s*/);
  return !!meta && meta.v === 1 && meta.crs === 'EPSG:3857' && Number.isFinite(meta.mpp) && meta.mpp <= MAX_MPP && !!meta.attribution && hasJpg
    && !used.some((s) => COARSE.includes(s));
}
export function prune(dir) {
  const kept = [], dropped = [];
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.json') && n !== 'index.json')) {
    const id = f.slice(0, -5);
    let meta = null; try { meta = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { /* broken */ }
    if (keepPhoto(meta, fs.existsSync(path.join(dir, id + '.jpg')))) kept.push(id);
    else { dropped.push(`${id} (${meta ? meta.mpp + ' m/px from ' + meta.source : 'no sidecar'})`); for (const x of [f, id + '.jpg']) fs.rmSync(path.join(dir, x), { force: true }); }
  }
  fs.rmSync(path.join(dir, 'index.json'), { force: true });     // Kickline reads <id>.json directly
  return { kept, dropped };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === 'spots') process.stdout.write(JSON.stringify(spotsFor(rest), null, 1) + '\n');
  else if (cmd === 'keep') { const r = prune(rest[0] || path.join(ROOT, 'data/imagery')); console.log(`kept ${r.kept.length}: ${r.kept.join(' ')}\ndropped ${r.dropped.length}: ${r.dropped.join(', ')}`); }
  else { console.error('usage: photos.mjs spots [id ...] | keep [dir]'); process.exit(2); }
}
