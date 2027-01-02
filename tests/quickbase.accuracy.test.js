// Quicker answers, the same ground: the height of the land round a park (place.js base) and of a rail on a bridge
// (rails.js deckRails) skip work they don't need. Checked against the long way round, point by point.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/tracings.js';
import { assembleLevel } from '../src/place.js';
import { deckRails } from '../src/rails.js';

const lat = 40.7, lon = -74, kx = 111320 * Math.cos(lat * Math.PI / 180), geo = ([x, z]) => ({ lat: lat - z / 111320, lon: lon + x / kx });
const slow = (P, x, z) => { let d = Infinity, inside = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[j], b = P[i], u = b.x - a.x, v = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * u + (z - a.z) * v) / (u * u + v * v || 1))); d = Math.min(d, Math.hypot(x - a.x - u * t, z - a.z - v * t)); if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside; } return inside ? 0 : d; };

test('the land round a park: level inside, evened out over 12 m, the real hill past that, to the millimetre', () => {
  const terrain = { sample: (x, z) => 30 + 6 * Math.sin(x / 37) + 5 * Math.cos(z / 23) + x * 0.02 };
  for (const shape of [[[-40, -25], [45, -25], [45, 30], [-40, 30]], [[-50, -30], [0, -45], [55, -20], [10, 0], [48, 38], [-30, 35]]]) {
    const lv = assembleLevel({ id: 'way/7', name: 'T', lat, lon, ring: shape.map(geo), parkTags: {}, around: [], terrain, lidar: null, radius: 200 }), P = lv.poly, base = lv.world.base, L0 = terrain.sample(0, 0); let edge = 0, far = 0, inside = 0;
    for (let x = -190; x <= 190; x += 3.7) for (let z = -190; z <= 190; z += 3.3) {
      const d = slow(P, x, z), t = Math.min(1, d / 12), want = (terrain.sample(x, z) - L0) * t * t * (3 - 2 * t); assert.ok(Math.abs(base(x, z) - want) < 1e-9, `${x},${z}: ${base(x, z)} not ${want}`); if (!d) inside++; else if (t < 1) edge++; else far++;
    }
    assert.ok(inside > 100 && edge > 100 && far > 1000, `${inside} ${edge} ${far}`);
  }
});
test('a rail on a bridge lies on the deck: the nearest piece of the line, wherever you ask', () => {
  const line = Array.from({ length: 60 }, (_, i) => ({ x: i * 5 - 150, z: 30 * Math.sin(i / 9) })), s = [0]; for (let i = 1; i < line.length; i++) s.push(s[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z));
  const [r] = deckRails([{ kind: 'rail', line, s, hw: 3, at: (q) => ({ top: q }) }]);
  for (let k = 0; k < 400; k++) { const x = -160 + (k * 37) % 320, z = -45 + (k * 17) % 90; let best = Infinity, bs = 0; for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], u = b.x - a.x, v = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * u + (z - a.z) * v) / (u * u + v * v))), e = Math.hypot(a.x + u * t - x, a.z + v * t - z); if (e < best) { best = e; bs = s[i - 1] + t * (s[i] - s[i - 1]); } } assert.ok(Math.abs(r.ground(x, z) - bs) < 1e-9); }
});
