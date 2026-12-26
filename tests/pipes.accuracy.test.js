// Rails and copings (pipes.js): closed at the ends, round a pool as smooth as the pool.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PIPE, pipe } from '../src/pipes.js';
import { poolCoping, poolSdf, poolShape } from '../src/world.js';

test('a rail is a pipe with a lid on both ends, facing out', () => {
  for (const pts of [[[0, 1, 0], [6, 1, 0]], [[2, 1.4, -3], [2, 0.6, 1], [2, 0.6, 4]]]) {
    const [tube, ...lids] = pipe({ kind: 'rail', pts }); assert.equal(lids.length, 2); tube.computeBoundingBox();
    lids.forEach((g, i) => {
      const end = i ? pts[pts.length - 1] : pts[0], next = i ? pts[pts.length - 2] : pts[1], d = end.map((v, k) => v - next[k]), l = Math.hypot(...d), P = g.attributes.position, N = g.attributes.normal;
      for (let k = 0; k < P.count; k++) { const o = [P.getX(k) - end[0], P.getY(k) - end[1], P.getZ(k) - end[2]]; assert.ok(Math.hypot(...o) < PIPE.rail + 1e-6 && Math.abs(o.reduce((s, v, j) => s + v * d[j], 0)) < 1e-6 * l); assert.ok((N.getX(k) * d[0] + N.getY(k) * d[1] + N.getZ(k) * d[2]) / l > 0.999); }
    });
  }
});

test('a coping goes all the way round and stays on the edge of its pool', () => {
  for (const kind of ['kidney', 'clover', 'keyhole', 'deathbox', 'round']) {
    const f = poolShape(kind, 0, 0, 6), parts = pipe(poolCoping(f)); assert.equal(parts.length, 1); const P = parts[0].attributes.position, ring = 9; let worst = 0;
    // halfway along each piece of it, where it cuts the corner
    for (let i = 0; i + ring < P.count; i += ring) { const mid = [0, 0]; for (const o of [i, i + ring]) for (let k = 0; k < 8; k++) { mid[0] += P.getX(o + k) / 16; mid[1] += P.getZ(o + k) / 16; } worst = Math.max(worst, Math.abs(poolSdf(f, mid[0], mid[1]))); }
    assert.ok(worst < 0.03, `${kind}: ${(worst * 100).toFixed(1)} cm off the edge`); assert.ok(P.count / ring <= 201);
  }
});
