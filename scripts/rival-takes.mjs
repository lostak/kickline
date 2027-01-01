// Films the rivals' tricks (src/rivals.js): a rider with seeded hands skates each rival's map on the real physics until
// every trick in the bag is landed cleanly, and the best go at each is written to src/rivaltakes.js the way a line to
// skate behind is (ghostline.js). Run it again after a change to a bag, to a map or to the physics:
//   node scripts/rival-takes.mjs [seeds] [rival ...]
import { writeFileSync, existsSync } from 'node:fs';
import { run, place } from '../tests/circuitbot.js';
import { RIVALS } from '../src/rivals.js';
import { trickKey } from '../src/net/skate.js';
import { scoreAir, scoreGrind, scoreHold, sided } from '../src/tricks.js';
import { snapRide } from '../src/replay.js';
import { cutTrick } from '../src/duel.js';
import { writeLine } from '../src/ghostline.js';

const SEEDS = +process.argv[2] || 120, only = process.argv.slice(3), OUT = new URL('../src/rivaltakes.js', import.meta.url);
const old = existsSync(OUT) ? (await import(OUT)).TAKES : {}, TAKES = {};
const named = (e) => (e.type === 'land' ? scoreAir(e.air, e.height, e.perfect ? 'perfect' : e.sloppy ? 'sloppy' : '') : e.type === 'grindEnd' && e.clean ? scoreGrind(sided(e.name, e.side), e.time, e.pts) : e.type === 'lipEnd' ? scoreHold(e.name, e.time, e.pts) : null);
// how good a go looks: a straight run-in, rolling, nothing else going on, a clean landing, some speed
function looks(f, at, k) {
  const pop = f.findIndex((x) => !x.grounded || x.grind || x.lip), run = f.slice(0, Math.max(1, pop)); let bend = 0, v = 0;
  for (let i = 1; i < run.length; i++) { let d = run[i].yaw - run[i - 1].yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; bend += Math.abs(d); v = Math.max(v, Math.hypot(run[i].vel.x, run[i].vel.z)); }
  const last = f[f.length - 1], tail = last.t - at, lead = run.length > 1 ? run[run.length - 1].t - run[0].t : 0;
  return Math.min(1.8, lead) * 1.2 + Math.min(1, tail) + (k.landing === 'perfect' ? 0.7 : k.landing === 'sloppy' ? -1.5 : 0) + Math.min(1, v / 7) - bend * 0.8 - Math.abs(f[0].vel.y) * 0.1 - Math.max(0, last.t - f[0].t - 5) * 0.4;
}
for (const r of RIVALS) {
  if (only.length && !only.includes(r.id)) { TAKES[r.id] = old[r.id]; continue; }
  const { spot } = place(r.map), b = spot.bounds, here = ({ pos: p }) => (b && p.x > b[0] - 6 && p.x < b[1] + 6 && p.z > b[2] - 6 && p.z < b[3] + 6) || Math.hypot(p.x - spot.start.x, p.z - spot.start.z) < 45;
  const best = {}; const want = new Map(r.bag.map((n) => [trickKey(n), n]));
  for (const name of r.bag) for (let seed = 1; seed <= SEEDS; seed++) {
    const f = [], lands = []; let next = 0;
    run(r.map, { goals: [{ id: 'score', type: 'score', n: 1e9 }, { id: 'trick', type: 'trick', name: name === 'Christ Air Grab' ? 'Christ Air' : name }, { id: 'combo', type: 'combo', n: 99 }] }, seed * 7919 + r.id.length * 101 + name.length * 31, { secs: 13, sway: 0.35, once: true, tap(s, t, evs) {
      for (const e of evs) { const k = named(e); if (k) lands.push({ t, k }); }
      if (t >= next || evs.length) { f.push(snapRide(s, t)); next = t + 1 / 60; }
    } });
    for (const { t, k } of lands) {
      const id = want.get(trickKey(k.name)); if (!id) continue;
      const c = cutTrick(f, t); if (!c || c[c.length - 1].t - c.at < 0.7 || !here(c[0]) || !here(c[c.length - 1])) continue;       // (on their map, not in the street behind it)
      // one trick in the go, not three
      const from = c.from, n = lands.filter((q) => q.t > from && q.t <= t + 0.9).length, mark = looks(c, c.at, k) - (n - 1) * 0.8;
      if (!best[id] || mark > best[id].mark) best[id] = { mark, c, at: c.at, name: k.name, value: k.points };
    }
  }
  TAKES[r.id] = {};
  for (const n of r.bag) { const b = best[n]; if (!b) { console.log(r.id, 'NO GO AT', n); continue; } const text = writeLine(b.c, { value: Math.max(1, b.value), name: r.name, color: r.color, look: r.look, count: 1, ground: 0 }); TAKES[r.id][n] = [b.name, Math.round(b.at * 100) / 100, text]; console.log(r.id, n, '->', b.name, 'mark', b.mark.toFixed(2), b.c[b.c.length - 1].t.toFixed(1) + ' s', text.length); }
}
const q = (v) => JSON.stringify(v);
writeFileSync(OUT, `// Written by scripts/rival-takes.mjs, never by hand: what each rival's trick looks like on their own map.\n// { rival: { trick in the bag: [the name it was landed with, s in when it is landed, the go (ghostline.js readLine)] } }\nexport const TAKES = {\n${RIVALS.map((r) => `  ${q(r.id)}: {\n${Object.entries(TAKES[r.id] || {}).map(([k, v]) => `    ${q(k)}: ${q(v)},`).join('\n')}\n  },`).join('\n')}\n};\n`);
