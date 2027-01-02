// Your trick on the cover of a magazine: which moments of a clip are worth a picture, where the photographer may stand, what the editor makes of
// it, and what this month's cover is to show. Plain numbers and words, no DOM, no three (tests/covers.accuracy.test.js). coverpage.js paints the
// page, coverroom.js is the panel, main.js gives it the replay.
import { clearView } from './replay.js';
import { actsOf, frameAt } from './tape.js';

export const PAGE = { w: 1080, h: 1440, k: 3 / 4 };      // px: a cover, upright
export const COVER = { hint: 150, pass: 6, when: 1.6, most: 30, near: 0.45, nudge: 0.5 };      // points a trick has to be worth to be told of it; the editor's least for the cover, and for its moment; covers kept on the device; s a trick's name may come after it; s you can move the picture off the trick
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), DEG = Math.PI / 180;

// ---- what this month's cover is to show: one a month, the same for everybody, the next year in another order
const has = (re) => (m) => re.test(m.name);
export const BRIEFS = [
  { id: 'grab', ask: 'A grab, well off the ground', how: 'Hold a grab while you are at least 0.8 m up', ok: (m) => m.grab && m.high >= 0.8 },
  { id: 'rail', ask: 'Metal: a grind, locked in', how: 'Any grind counts, the longer the better', ok: (m) => m.kind === 'grind' && /grind|crook|smith|feeble|hurricane/i.test(m.name) },
  { id: 'flip', ask: 'A flip, caught mid-turn', how: 'Any flip trick, with the board still turning in the picture', ok: (m) => m.kind === 'air' && m.flip },
  { id: 'big', ask: 'The biggest air you can find', how: 'At least 2 m above where you took off', ok: (m) => m.kind === 'air' && m.high >= 2 },
  { id: 'balance', ask: 'Balance: a manual', how: 'Any manual, for a second or more', ok: (m) => m.kind === 'manual' && m.b - m.a >= 1 },
  { id: 'spin', ask: 'A spin of 360 or more', how: 'Turn all the way round before you land', ok: has(/(^|\s)(360|540|720|900|1080|1260|Full Cab)(\s|$)(?!Shove|Flip|Hard|Inward)/) },
  { id: 'slide', ask: 'A slide, board across the edge', how: 'Boardslide, lipslide, noseslide, tailslide or bluntslide', ok: (m) => m.kind === 'grind' && /slide/i.test(m.name) },
  { id: 'line', ask: 'Out of a line of three', how: 'The picture is from a combo of three tricks or more', ok: (m) => m.line >= 3 },
  { id: 'stance', ask: 'The other way round', how: 'A trick in switch, fakie or nollie', ok: has(/^(Switch|Fakie|Nollie)|Half Cab|Full Cab/) },
  { id: 'heavy', ask: 'Something heavy', how: 'One trick worth 700 points or more', ok: (m) => m.points >= 700 },
  { id: 'kickflip', ask: 'A kickflip. Just a good one', how: 'A plain kickflip, in any stance', ok: has(/^((Switch|Fakie|Nollie) )?Kickflip$/) },
  { id: 'tweak', ask: 'Flip it and grab it', how: 'A flip and a grab in one air', ok: (m) => m.flip && m.grab },
];
/** The brief of a month: { ...of BRIEFS, key: '2027-01', name: 'January 2027' } */
export function briefOf(now = new Date()) {
  const y = now.getFullYear(), m = now.getMonth(), step = [1, 5, 7, 11][((y % 4) + 4) % 4]; const b = BRIEFS[(((m * step + (y - 2027) * 5) % 12) + 12) % 12];
  return { ...b, key: `${y}-${String(m + 1).padStart(2, '0')}`, name: now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) };
}

// ---- the moments
/** What there is to take a picture of: [{ kind, a, b, t: the best moment of it, high: m up, name, points, grab, flip, line: tricks in its combo }]. frames: one stretch of tape; calls: what was named (clip.js CallSheet.c) */
export function momentsOf(frames, calls = []) {
  const out = [], line = (e) => { const i = calls.indexOf(e); let a = i, b = i; while (a > 0 && calls[a - 1].name) a--; while (b + 1 < calls.length && calls[b + 1].name) b++; return b - a + 1; };
  for (const e of actsOf(frames)) {
    if (e.kind === 'bail') continue; const mine = frames.filter((f) => f.t >= e.a - 1e-6 && f.t <= e.b + 1e-6), named = calls.filter((c) => c.name && c.t >= e.a - 0.05 && c.t <= e.b + COVER.near).sort((p, q) => q.points - p.points)[0]; if (!named) continue;      // (nothing landed: no picture of it)
    const top = Math.max(...mine.map((f) => f.pos.y)), low = Math.min(mine[0].pos.y, mine.at(-1).pos.y), rise = (f) => (top - low > 0.05 ? (f.pos.y - low) / (top - low) : 1), best = (L) => L.reduce((p, f) => (rise(f) > rise(p) + 1e-6 ? f : p)).t, held = mine.filter((f) => f.grab), turning = mine.filter((f) => f.flip && f.flip.t / f.flip.dur > 0.3 && f.flip.t / f.flip.dur < 0.7);
    const t = e.kind === 'air' ? best(held.length ? held : turning.length ? turning : mine) : e.a + (e.b - e.a) * 0.45;
    out.push({ kind: e.kind, a: e.a, b: e.b, t, high: e.high, name: named.name, points: named.points || 0, grab: held.length > 0, flip: mine.some((f) => f.flip) || (named.name !== undefined && /flip|shove|impossible/i.test(named.name)), line: line(named) });
  }
  return out;
}
/** Which of them to open on: one the brief asks for, the best of those; else the best there is */
export const pickOf = (moments, brief) => { const by = (L) => L.reduce((p, m) => (!p || m.points > p.points ? m : p), null); return by(moments.filter((m) => brief.ok(m))) || by(moments); };

// ---- where the photographer stands: ahead of you (+) or behind, to the side, over your board; the lens: how high the page is, in degrees; what it looks at over your board
export const LENSES = [
  { id: 'low', name: 'Low', go: 1.7, side: 1.9, up: -0.5, look: 0.72, fov: 58 },
  { id: 'fisheye', name: 'Fisheye', go: 0.75, side: 1.25, up: 0.2, look: 0.72, fov: 92 },
  { id: 'long', name: 'Long lens', go: 4, side: 11, up: 0.9, look: 0.72, fov: 15.5 },
  { id: 'high', name: 'From above', go: 2.2, side: 3.2, up: 4.2, look: 0.5, fov: 34 },
];
const LEAST = 0.28;      // m a lens is over the ground
/** The way you go at t: { x, z } */
function wayAt(frames, t) { const a = frameAt(frames, t - 0.3).frame.pos, q = frameAt(frames, t + 0.3).frame, b = q.pos, l = Math.hypot(b.x - a.x, b.z - a.z); return l > 0.25 ? { x: (b.x - a.x) / l, z: (b.z - a.z) / l } : { x: Math.sin(q.yaw), z: Math.cos(q.yaw) }; }
/** The picture: { pos, look, fov: degrees the page is high, clear: nothing between you, tries: how often it had to move }. turn: degrees round you from where the lens stands, near: 1 as the lens has it, less: nearer. Comes closer, then higher, where something is in the way */
export function stillAt(world, frames, t, lens, turn = 0, near = 1) {
  const L = LENSES.find((q) => q.id === lens) || LENSES[0], p = frameAt(frames, t).frame.pos, d = wayAt(frames, t), c = Math.cos(turn * DEG), s = Math.sin(turn * DEG), look = { x: p.x, y: p.y + L.look, z: p.z }, chest = { x: p.x, y: p.y + 0.9, z: p.z }, go = L.go * c - L.side * s, side = L.side * c + L.go * s, was = Math.hypot(L.go, L.side, L.up - L.look) * near; let last = null, tries = 0;
  for (const [k, lift] of [[1, 0], [0.85, 0], [1, 0.8], [0.7, 0], [0.7, 0.8], [0.55, 0.3], [0.55, 1.4], [0.4, 0.6]]) {
    const r = k * near, x = p.x + (d.x * go + d.z * side) * r, z = p.z + (d.z * go - d.x * side) * r, g = world.height(x, z, false, p.y + 1), pos = { x, y: Math.max(g + LEAST, p.y + L.up * r + lift), z }, clear = g < p.y + 2.2 && clearView(world, pos, chest) && clearView(world, pos, { ...look, y: p.y + 0.35 });
    // (nearer than the lens wants to be: a wider one, so that you are as big)
    last = { pos, look, fov: clamp(2 * Math.atan(Math.tan((L.fov * DEG) / 2) * clamp(was / Math.max(0.3, Math.hypot(x - look.x, pos.y - look.y, z - look.z)), 0.8, 1.7)) / DEG, 8, 104), clear, tries: tries++ }; if (clear) return last;
  }
  return last;
}
/** The side to stand on for a start: where nothing is in the way, and the sun on the side of you that is seen. sun: { x, z } where it is, or null */
export function turnFor(world, frames, t, lens, sun = null) {
  const p = frameAt(frames, t).frame.pos, l = sun ? Math.hypot(sun.x, sun.z) || 1 : 1; let best = 0, top = -Infinity;
  for (const turn of [0, 97, 30, -45, 140, 180, -90]) { const q = stillAt(world, frames, t, lens, turn), r = Math.hypot(q.pos.x - p.x, q.pos.z - p.z) || 1, lit = sun ? ((q.pos.x - p.x) * sun.x + (q.pos.z - p.z) * sun.z) / (r * l) : 0, v = (q.clear ? 4 : 0) - q.tries * 0.35 + 0.8 * Math.min(0.5, lit) - Math.abs(turn) / 400; if (v > top + 1e-9) { top = v; best = turn; } }
  return best;
}
/** How much of the page's height you take up, standing (1.8 m with the board) */
export const sizeOn = (shot) => 1.8 / (2 * Math.hypot(shot.pos.x - shot.look.x, shot.pos.y - shot.look.y, shot.pos.z - shot.look.z) * Math.tan((shot.fov * DEG) / 2));
/** The camera's own angle for a screen H px high on which the page is h px */
export const screenFov = (fov, H, h) => (2 * Math.atan((Math.tan((fov * DEG) / 2) * H) / h)) / DEG;

// ---- what the editor says
/** { trick 0..4, moment 0..3, picture 0..3, sum 0..10, brief: it is what this month is to show, cover: it goes on the front } */
export function judge(frames, m, t, shot, brief) {
  const f = frameAt(frames, t).frame, tenth = (v) => Math.round(v * 10) / 10, trick = tenth(4 * (1 - Math.exp(-m.points / 420))), on = t >= m.a - 1e-6 && t <= m.b + 1e-6; let when = 0;
  if (on && m.kind === 'air') { const L = frames.filter((q) => q.t >= m.a && q.t <= m.b).map((q) => q.pos.y), top = Math.max(...L), low = Math.min(L[0], L.at(-1)), up = top - low > 0.05 ? clamp((f.pos.y - low) / (top - low), 0, 1) : 1; when = 2.2 * up + (m.grab ? (f.grab ? 0.8 : 0) : m.flip ? (f.flip ? 0.8 : 0) : 0.8 * up); } else if (on) when = 2 + Math.min(1, (m.b - m.a) / 1.2);
  const s = sizeOn(shot), size = s < 0.3 ? s / 0.3 : s > 0.85 ? clamp(1 - (s - 0.85) / 0.5, 0.2, 1) : 1, moment = tenth(when), picture = tenth(shot.clear ? 1 + 2 * size : 0.4), sum = tenth(trick + moment + picture), met = !!brief && on && brief.ok(m);
  return { trick, moment, picture, sum, brief: met, cover: met && sum >= COVER.pass && moment >= COVER.when && picture >= 1 };
}
/** What they say about it, in a few words that tell what would make it better */
export function verdict(J, brief) {
  if (J.cover) return `On the cover of ${brief.name}`;
  if (J.picture < 1) return 'Something is in the way. Try another angle';
  if (J.moment < COVER.when) return 'A moment too early or too late';
  if (!J.brief) return J.sum >= COVER.pass ? 'A good page. This month\'s cover is another trick' : `This month: ${brief.ask.toLowerCase().replace(/\.$/, '')}`;
  return J.picture < 2.4 ? 'The right trick. Get closer' : 'The right trick. Do a bigger one';
}

// ---- what is printed on it: only what is true
/** { name: the trick, sub: who and where, lines: [short ones for the side], credit, issue } */
export function wordsOf(m, { who = '', park = '', city = '', when = new Date(), no = 1, credit = '' }) {
  const lines = []; if (m.kind === 'air' && m.high >= 0.5) lines.push(`${m.high.toFixed(1)} m up`); if (m.kind !== 'air' && m.b - m.a >= 0.6) lines.push(`${(m.b - m.a).toFixed(1)} seconds on it`); if (m.line > 1) lines.push(`${m.line} tricks in one line`); lines.push(`${Math.round(m.points).toLocaleString('en-US')} points`);
  return { name: m.name, sub: [who, [park, city].filter(Boolean).join(', ')].filter(Boolean), lines, credit, issue: `No. ${no}  ·  ${when.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}` };
}
