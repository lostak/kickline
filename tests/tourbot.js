// One jump of the World Tour (src/tour.js), ridden on the real physics in the real park as the app has it. A take is [x, z, yaw, speed, when you
// let the ollie go, how long it is held, how you steer, until when], the place and the way in the tracing's own meters, so it holds whichever way
// the park's frame is turned. What tests/tour.accuracy.test.js and scripts/tour-lines.mjs ride.
import { readFileSync } from 'node:fs';
import { createSkater, placeSkater, step, emptyInput } from '../src/physics.js';
import { rng } from '../src/daily.js';
import { unpackPlace } from '../src/baked.js';
import { ringOf } from '../src/geodata.js';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { tourAt } from '../src/tour.js';
const DT = 1 / 120, parks = new Map();
/** -> { level, T: tourAt(...) } of a park, out of its map in the repository */
export function parkOf(id) {
  if (parks.has(id)) return parks.get(id);
  const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))), level = assembleLevel({ id: `${d.park.type}/${d.park.id}`, name: id, lat: d.lat, lon: d.lon, ring: ringOf(d.park), parkTags: d.park.tags, around: d.around, terrain: null, lidar: null, radius: d.radius }), out = { level, T: tourAt(id, level.frame) };
  parks.set(id, out); return out;
}
/** -> { a, b, top, t, start } the jump that clears it, without a fall then or right after, or null */
export function ride(id, k, hit = null) {
  const { level, T } = parkOf(id), at = T.from({ x: k[0], z: k[1], yaw: k[2], speed: k[3] }), w = level.world, s = createSkater(w, at), keep = Math.random; placeSkater(w, s, at); Math.random = rng(7); let from = null, top = 0, got = null;
  try {
    for (let t = 0; t < 7; t += DT) {
      const i = emptyInput(); i.push = s.grounded; if (t >= k[4] - k[5] && t < k[4]) i.ollie = true; if (s.grounded && k[6]) i.steer = t < k[7] ? k[6] : 0;
      for (const e of step(w, s, i, DT)) {
        if (e.type === 'pop' || e.type === 'launch') { from = { ...s.pos }; top = s.pos.y; }
        else if (e.type === 'land' || e.type === 'grindStart') { if (from && !got && e.type === 'land' && (hit || T.hit)(from, s.pos)) got = { a: from, b: { ...s.pos }, top, t, start: at }; from = null; }
        else if (e.type === 'bail') return null;
      }
      if (from) top = Math.max(top, s.pos.y); if (got && t - got.t > 0.8) return got; if (!got && t > 5.5) return null;
    }
    return got;
  } finally { Math.random = keep; }
}
