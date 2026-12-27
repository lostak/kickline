import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildStreets, openStairs } from '../src/streets.js';
import { unpackPlace } from '../src/baked.js';
import { makeFrame } from '../src/geo.js';

test('stairs out in the open are told from those of a station, a footbridge or a building', () => {
  for (const t of [{}, { layer: '0' }, { level: '0' }, { covered: 'yes' }, { tunnel: 'no', indoor: 'no' }]) assert.ok(openStairs(t), JSON.stringify(t));
  for (const t of [{ tunnel: 'yes' }, { tunnel: 'building_passage' }, { bridge: 'yes' }, { indoor: 'yes' }, { layer: '-1' }, { layer: '1' }, { level: '0;-1' }, { level: '-1' }, { level: '1;2' }, { location: 'underground' }]) assert.ok(!openStairs(t), JSON.stringify(t));
});

test('no handrail of a mapped stair stands in a street of Shibuya or Rotterdam, and the open ones keep theirs', () => {
  for (const [id, least] of [['miyashita', 1], ['westblaak', 4]]) {
    const d = unpackPlace(JSON.parse(readFileSync(new URL(`../data/places/${id}.json`, import.meta.url)))), frame = makeFrame(d.lat, d.lon, 0), S = buildStreets({ around: d.around, frame, radius: 300 });
    const rails = S.rails.filter((r) => r.kind === 'rail' && r.street && r.pts.every((p) => Math.abs(p[1] - 0.85) < 1e-9)); assert.ok(rails.length >= least, `${id}: ${rails.length} handrails`);
    for (const r of rails) for (let i = 1; i < r.pts.length; i++) {
      const x = (r.pts[i][0] + r.pts[i - 1][0]) / 2, z = (r.pts[i][2] + r.pts[i - 1][2]) / 2;
      for (const q of S.roads) for (let k = 1; k < q.pts.length; k++) { const a = q.pts[k - 1], b = q.pts[k], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))); assert.ok(Math.hypot(x - a.x - dx * t, z - a.z - dz * t) > q.hw - 1.6, `${id}: a handrail in the street at ${x.toFixed(1)}, ${z.toFixed(1)}`); }
    }
  }
});
