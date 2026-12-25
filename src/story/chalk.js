// A line of chalk on the ground: where it runs, the strip it is drawn with, and which lines are on the streets
// just now. Pure (tests/chalk.accuracy.test.js); view.js draws it.
import { track, at } from '../drive.js';

export const CHALK = { step: 0.4, width: 0.26, round: 4.5, lift: 0.06, jump: 0.45, doodle: 2.6, foot: 0.27 };
// the drawings beside a line, by their place in the picture they come from (view.js, chalkTexture)
export const DOODLES = ['arrow', 'sandwich', 'flip', 'star', 'pigeon', 'rain', 'shoe', 'moon', 'wave', 'round', 'bus', 'clock'];

// The points [x, z], joined up, with the corners taken the way a board takes them: [{ x, z }]
export function rounded(pts, r = CHALK.round) {
  const out = [{ x: pts[0][0], z: pts[0][1] }];
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, p, b] = [pts[i - 1], pts[i], pts[i + 1]], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), k = Math.min(r, la / 2, lb / 2);
    const s = [p[0] + (a[0] - p[0]) / la * k, p[1] + (a[1] - p[1]) / la * k], e = [p[0] + (b[0] - p[0]) / lb * k, p[1] + (b[1] - p[1]) / lb * k];
    for (let j = 0; j <= 6; j++) { const t = j / 6, u = 1 - t; out.push({ x: u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], z: u * u * s[1] + 2 * u * t * p[1] + t * t * e[1] }); }
  }
  const l = pts[pts.length - 1]; out.push({ x: l[0], z: l[1] }); return out;
}

// The strip itself, flat on the ground: { pos, uv, idx }. Where the ground is gone or up at once (a wall, a table, the
// edge of a step) it stops and goes on at the new height, as chalk does. u runs along it in metres, v across.
export function strip(pts, height, out = { pos: [], uv: [], idx: [] }) {
  const tr = track(rounded(pts)), n = Math.max(1, Math.ceil(tr.len / CHALK.step)), w = CHALK.width / 2; let last = null;
  for (let i = 0; i <= n; i++) {
    const d = tr.len * i / n, p = at(tr, d), y = height(p.x, p.z), k = out.pos.length / 3;
    out.pos.push(p.x - p.dz * w, y + CHALK.lift, p.z + p.dx * w, p.x + p.dz * w, y + CHALK.lift, p.z - p.dx * w); out.uv.push(d, 0, d, 1);
    if (last !== null && Math.abs(y - last) < CHALK.jump) out.idx.push(k - 2, k, k - 1, k - 1, k, k + 1);
    last = y;
  }
  return out;
}

// The missions whose lines are on the streets by now: the ones done, the one that is up next (it's there before you
// are) and the one being skated. A chapter's lines go when its finale is done (the rain, Teo's brush), and the next
// chapter's begin. Skate an old mission again and its own chapter's lines are back for it.
export function linesNow(log, missions, active = null) {
  const washed = missions.map((m, i) => (m.washed ? i : -1)).filter((i) => i >= 0), on = missions.findIndex((m) => m.id === active && m.chalk);
  const last = washed.filter((i) => log.has(missions[i].id)).pop() ?? -1, from = on >= 0 && on <= last ? (washed.filter((i) => i < on).pop() ?? -1) : last;
  const next = log.next(); return missions.filter((m, i) => m.chalk && i > from && (from === last ? log.has(m.id) || m === next || m.id === active : i <= on));
}
