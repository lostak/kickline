// Where each named gap goes: replays the takes (tests/fixtures/gaptakes.js) on the real physics and writes src/gaplines.js, the arc the hunt draws.
//   node scripts/gap-lines.mjs
import { writeFileSync } from 'node:fs';
import { GAPS, GAP_MAPS } from '../src/gaps.js';
import { jumps } from '../tests/gapbot.js';
import { TAKES } from '../tests/fixtures/gaptakes.js';
const out = {}, runs = {}; for (const m of GAP_MAPS) { out[m] = {}; runs[m] = {}; for (const q of GAPS[m]) { const j = jumps(m, TAKES[m][q.id]).find((v) => v.ids.includes(q.id)); if (!j) throw new Error(`${m} ${q.id}: the take does not clear it`); out[m][q.id] = [j.a.x, j.a.y, j.a.z, j.b.x, j.b.y, j.b.z, j.top].map((v) => Math.round(v * 10) / 10); const [x, z, yaw, speed] = TAKES[m][q.id]; runs[m][q.id] = { x, z, yaw, speed }; } }
writeFileSync(new URL('../src/gaplines.js', import.meta.url), `// A jump that clears each named gap (gaps.js), as it was ridden: [x, y, z] you leave, [x, y, z] you land, the highest y between.\n// Written by scripts/gap-lines.mjs; tests/gaps.accuracy.test.js holds it to the takes.\nexport const LINES = {\n${GAP_MAPS.map((m) => `  '${m}': { ${Object.entries(out[m]).map(([k, v]) => `'${k}': ${JSON.stringify(v)}`).join(', ')} },`).join('\n')}\n};\n// and where its run-up starts\nexport const RUNUPS = {\n${GAP_MAPS.map((m) => `  '${m}': { ${Object.entries(runs[m]).map(([k, v]) => `'${k}': { x: ${v.x}, z: ${v.z}, yaw: ${v.yaw}, speed: ${v.speed} }`).join(', ')} },`).join('\n')}\n};\n`);
