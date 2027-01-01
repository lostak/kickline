// Where the jump of each stop of the World Tour goes: replays the takes (tests/fixtures/tourtakes.js) on the real physics and writes
// src/tourlines.js, in the meters of the park's tracing.   node scripts/tour-lines.mjs
import { writeFileSync } from 'node:fs';
import { STOPS } from '../src/tour.js';
import { tracedAt } from '../src/traced.js';
import { parkOf, ride } from '../tests/tourbot.js';
import { TAKES } from '../tests/fixtures/tourtakes.js';
const r1 = (v) => Math.round(v * 10) / 10 + 0, rows = STOPS.map(({ id }) => {
  const k = TAKES[id], j = ride(id, k); if (!j) throw new Error(`${id}: the take does not clear it`);
  const T = tracedAt(parkOf(id).level.frame), o = T.put(0, 0), e = T.put(1, 0), s = T.put(0, 1), d = (e.x - o.x) * (s.z - o.z) - (s.x - o.x) * (e.z - o.z), back = (p) => [((p.x - o.x) * (s.z - o.z) - (p.z - o.z) * (s.x - o.x)) / d, ((e.x - o.x) * (p.z - o.z) - (e.z - o.z) * (p.x - o.x)) / d], a = back(j.a), b = back(j.b);
  return `  '${id}': { line: ${JSON.stringify([a[0], j.a.y, a[1], b[0], j.b.y, b[1], j.top].map(r1))}, from: { x: ${k[0]}, z: ${k[1]}, yaw: ${k[2]}, speed: ${k[3]} } },`;
});
writeFileSync(new URL('../src/tourlines.js', import.meta.url), `// A jump that clears each stop of the World Tour (tour.js), as it was ridden, in the meters of the park's tracing: line: [x, y, z] you leave,\n// [x, y, z] you land, the highest y between; from: where its run-up starts. Written by scripts/tour-lines.mjs; tests/tour.accuracy.test.js holds it to the takes.\nexport const LINES = {\n${rows.join('\n')}\n};\n`);
