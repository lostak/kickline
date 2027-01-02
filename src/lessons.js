// "Show me": every trick in the list, done for you. A lesson is a little place to do it at and somebody's hands on the
// keys; the film of it is the game's own physics answering those keys, 120 times a second, the same as it answers yours.
// So what you see is what the keys do, and which keys, and when: nothing in it is drawn by hand.
// Pure: no DOM, no three (tests/lessons.accuracy.test.js films every one of them). lessonview.js shows it.
import { createSkater, step, emptyInput, wrapAngle } from './physics.js';
import { World, box, quarter, polyFeature } from './world.js';
import { startWalk, walkStep } from './walk.js';
import { rampSteer } from './feel.js';
import { snapRide } from './replay.js';
import { diagOf, moveBook, scoreAir, scoreHold, sided, inBook, idOf, REVERT } from './tricks.js';

export const LS = { dt: 1 / 120, lead: 0.9, tail: 1.1, most: 14, tap: 0.1, least: 0.07 };
const spot = (features, rails = []) => ({ features, rails });

// ---------------- where ----------------
// Each one: the place itself, where you start, and where a camera stands to see it (side: metres off to the side of
// the rider's line, + = the side they face; up, back: likewise).
const RAIL = { z0: 9, z1: 19, h: 0.5 }, RAMP = { at: 8, R: 2.6, H: 2.6 }, WALL = 11, CURB = 0.55, DROP = { z: 6, h: 1.5 }, HILL = 0.17;
const post = (x, z, r, h) => Object.assign(polyFeature([{ x: x - r, z: z - r }, { x: x + r, z: z - r }, { x: x + r, z: z + r }, { x: x - r, z: z + r }], h, 'furniture'));
export const STAGES = {
  flat: { make: () => new World([]), at: { x: 0, z: 0, yaw: 0 }, cam: { side: 3.5, up: 1.15, ahead: 0.5 } },
  rail: { make: () => new World([spot([], [{ kind: 'rail', pts: [[0, RAIL.h, RAIL.z0], [0, RAIL.h, RAIL.z1]] }])]), at: { x: 0, z: 0, yaw: 0 }, cam: { side: 3.7, up: 1.35, ahead: 0.7 } },
  ramp: { make: () => { const q = quarter(RAMP.at, '+z', -6, 6, RAMP.R, RAMP.H, 4); return new World([spot(q.features, q.rails)]); }, at: { x: 0, z: -2, yaw: 0 }, cam: { side: 6.2, up: 2.1, ahead: -2.2, still: [0, RAMP.H * 0.62, RAMP.at + 1.2] }, round: 1.1 },
  wall: { make: () => new World([spot([box(-1.15 - 1, -1.15, -20, 60, 3.2)])]), at: { x: 1.7, z: 0, yaw: -0.3 }, cam: { side: 4.4, up: 1.5, ahead: 0.4 }, round: 1 },
  face: { make: () => new World([spot([box(-8, 8, WALL, WALL + 1, 3.2)])]), at: { x: 0, z: 0, yaw: 0 }, cam: { side: 4.6, up: 1.5, ahead: -0.6 }, round: 1 },
  curb: { make: () => new World([spot([box(CURB, 9, -20, 13, 0.15)])]), at: { x: 0.05, z: 0, yaw: 0 }, cam: { side: -3.6, up: 1.1, ahead: 0.6 } },
  post: { make: () => new World([spot([post(0, 9, 0.16, 0.8)])]), at: { x: 0, z: 0, yaw: 0 }, cam: { side: 3.9, up: 1.5, ahead: 0.3 } },
  drop: { make: () => new World([spot([box(-4, 4, -12, DROP.z, DROP.h)])]), at: { x: 0, z: 0, yaw: 0 }, cam: { side: 4.8, up: 1.1, ahead: 0.8, lift: 0.8 } },
  hill: { make: () => new World([], { base: (x, z) => -HILL * Math.max(0, Math.min(z, 400)), size: 900 }), at: { x: 0, z: 6, yaw: 0 }, cam: { side: 3.6, up: 1.0, ahead: 0.9, lift: 1 } },
};

// ---------------- whose hands ----------------
// c: { s, t, ev: seconds since the newest event of a kind (or -1), v, z }. Each gives the keys held down right now.
const OLLIE = { from: LS.lead, hold: 0.5 };
const crouch = (c, from = OLLIE.from, hold = OLLIE.hold) => (c.t >= from && c.t < from + hold ? ['Space'] : []);
const up = (c) => c.since('pop');                                              // s since you left the ground, -1 before
const within = (x, a, b) => x >= a && x < b;
// a flip key, the direction a moment before it and let go together
const flick = (c, dirs, key, at = 0.05) => { const t = up(c); return within(t, at, at + LS.tap) ? [...dirs, key] : []; };
// keep the needle in the middle: lean against it when it is worth a press, and until it is back (b: > 0 wants `plus`)
const even = (c, b, [plus, minus] = ['D', 'A'], at = 0.24) => { const m = c.mem; if (m.lean && b * m.lean < 0.03) m.lean = 0; if (!m.lean && Math.abs(b) > at) m.lean = Math.sign(b); return m.lean ? [m.lean > 0 ? plus : minus] : []; };

const flip = (dirs, key) => ({ stage: 'flat', v: 6, keys: (c) => [...crouch(c), ...flick(c, dirs, key)], end: 'land',
  say: [['pop', 'Hold Space to crouch, let go to pop'], ['flip', `${[dirs.join('+'), key].filter(Boolean).join(' + ')} in the air`], ['land', 'Ride it out']] });
const grab = (dirs, twice = false) => ({ stage: 'flat', v: 6, end: 'land', keys: (c) => { const t = up(c); return [...crouch(c), ...(twice ? (within(t, 0.12, 0.22) || within(t, 0.3, 0.72) ? ['K'] : []) : within(t, 0.12, 0.72) ? [...(t < 0.24 ? dirs : []), 'K'] : [])]; },
  say: [['pop', 'Hold Space to crouch, let go to pop'], [0.55, twice ? 'K twice in the air, and hold it the second time' : `Hold ${[...dirs, 'K'].join(' + ')} in the air`], ['land', 'Let go of K before you land']] });
// how long until you come down to height h
const fall = (s, h) => { const v = s.vel.y, d = s.pos.y - h; return (v + Math.sqrt(Math.max(0, v * v + 25 * d))) / 12.5; };
const popAt = (c, z) => (c.s.grounded && !c.did('pop') && c.t > 0.5 && c.z < z ? ['Space'] : []);
// dir: held as you come down on it; then: keys once you are on it
const grind = (dir, { across = false, then = null, when = 0.35 } = {}) => ({ stage: 'rail', v: 6.4, end: 'land', after: 'grindEnd',
  keys: (c) => { const g = c.s.grind; if (g) { const t = c.since('grindStart'); if (!then && dir && t < 0.07) return [dir]; return then && within(c.t - c.first('grindStart'), when, when + 0.16) ? then : then && t < when ? [] : even(c, g.bal); }
    if (c.did('grindStart')) { const o = wrapAngle(c.s.yaw); return across && !c.s.grounded && Math.abs(o) > 0.06 ? [o > 0 ? 'D' : 'A'] : []; } const t = up(c); if (t < 0) return popAt(c, RAIL.z0 - 2.9); const left = fall(c.s, RAIL.h), turn = across && Math.abs(wrapAngle(c.s.yaw)) < 1.5;
    const side = dir === 'A' || dir === 'D'; if (across) return turn && left < (side ? 0.245 : 0.5) ? [side ? dir : 'D'] : dir && (!side || turn) && left < 0.24 ? [dir] : [];
    return dir && left < (side ? 0.16 : 0.3) ? [dir] : []; },
  say: [['pop', 'Roll at the rail, lined up, and ollie'], ['grindStart', across ? `Turn the board across it${dir ? `, and hold ${dir} as you come down` : ''}` : dir ? `Hold ${dir} as you come down on it` : 'Come down on it lined up'], ...(then ? [[when + 0.35, `${then.join(' + ')} on the rail`]] : []), ['off', 'A and D keep the needle in the middle'], ['land', across ? 'Turn the board back as you come off' : 'Ride it out']] });
// a manual first, then something in it
const flat = (then, { first = ['K'], gap = 0.7, hold = 1.1 } = {}) => ({ stage: 'flat', v: 5, end: 'manualEnd', tail: 0.9,
  keys: (c) => { const t = c.since0('manualStart'); if (c.t < LS.lead) return []; if (!c.did('manualStart')) return first; if (c.did('manualEnd') && !c.s.manual) return [];
    const m = c.s.manual, lean = m ? even(c, m.bal, ['W', 'S'], 0.3) : [], K = then && then.at(-1);
    if (!then) return t < hold ? [...first.filter((k) => k === 'K' || t < 0.15), ...(t > 0.3 ? lean : [])] : [];
    if (t < gap) return [...first.filter((k) => k === 'K' || t < 0.15), ...(t > 0.3 && t < gap - 0.12 ? lean : [])];
    if (t < gap + 0.14) return ['K', ...then]; return t < gap + hold ? [...new Set([K === 'I' ? 'I' : 'K', ...lean])] : []; },
  say: [['manualStart', `Hold ${first.join(' + ')} as you roll`], ...(then ? [['press2', `Then ${then.join(' + ')}${then.at(-1) === 'I' ? ', and keep I down' : ''}`]] : []), ['off', 'W and S keep you level; let go to put it down']] });
const lip = (dirs) => ({ stage: 'ramp', v: 7, end: 'land', after: 'lipEnd',
  keys: (c) => { if (c.s.lip) return c.s.lip.t < 1.1 ? [...(c.s.lip.t < 0.12 ? dirs : []), 'I'] : []; if (!c.did('launch')) return c.t < 1 ? ['W'] : []; return !c.did('lipStart') && c.s.air && c.s.vel.y < 1.4 ? [...dirs, 'I'] : []; },
  say: [['launch', 'Push at the ramp and ride straight up it'], [0.6, `${[dirs.join('+'), 'I'].filter(Boolean).join(' + ')} at the top, and keep I down`], ['lipEnd', 'Let go of I to drop back in'], ['land', 'And down you go']] });
const foot = (dirs, text) => ({ stage: 'flat', v: 5.6, end: 'land', keys: (c) => [...crouch(c, LS.lead, 0.7), ...(within(c.t, LS.lead + 0.3, LS.lead + 0.4) ? dirs : []), ...(within(c.t, LS.lead + 0.34, LS.lead + 0.8) ? ['K'] : [])],
  say: [['press', `Hold Space, then press and hold ${[...dirs, 'K'].join(' + ')}`], ['pop', 'Let go of Space'], ['land', text]] });
const walkOn = (stage, go, hopAt) => ({ stage, v: 2, walk: true, end: 'land',
  keys: (c) => { const t = c.hop >= 0 ? c.t - c.hop : -1; if (!c.s.walk) return t < 0.3 ? ['Space'] : []; return [...go, 'W', ...(hopAt && within(c.t, hopAt, hopAt + 0.1) ? ['Space'] : []), ...(t > 0.2 && t < 0.3 ? ['Space'] : [])]; } });

const SCRIPT = {
  'Kickflip': flip([], 'J'), 'Impossible': flip([], 'I'), 'Pop Shove-it': flip([], 'L'), 'Christ Air': grab([], true),
  'Manual': flat(null), 'Nose Manual': flat(null, { first: ['W', 'K'] }), 'Pivot': flat(['L'], { hold: 0.9 }), 'Swap ends': flat(['J'], { hold: 0.9 }),
  'Revert': { stage: 'ramp', v: 7.2, end: 'revert', tail: 1.2, keys: (c) => { if (!c.did('launch')) return c.t < 1 ? ['W'] : []; return within(c.since('land'), 0.06, 0.18) ? ['L'] : []; }, say: [['launch', 'Ride straight up the ramp and out'], ['land', 'Come back down on it'], ['press', 'L right after you land']] },
  'Nollie': { stage: 'flat', v: 6, end: 'land', keys: (c) => [...crouch(c), ...(within(c.t, OLLIE.from + 0.2, OLLIE.from + OLLIE.hold + 0.06) ? ['S'] : [])], say: [['press', 'Hold Space, and S with it'], ['pop', 'Let go of Space while S is down: off the nose'], ['land', 'Any trick you do from here is worth 10% more']] },
  'Wallride': { stage: 'wall', v: 7, end: 'land', after: 'wallEnd', keys: (c) => { if (c.s.wallride) return within(c.s.wallride.t, 0.3, 0.62) ? ['Space'] : []; return c.did('wallStart') ? [] : c.s.grounded && !c.did('pop') && within(c.t, 0.35, 0.8) ? ['Space'] : []; }, say: [['wallStart', 'Roll at the wall at a shallow angle, and ollie into it'], [0.3, 'The wheels catch it, and you ride along'], ['wallEnd', 'Space again to pop off it'], ['land', 'Ride it out']] },
  'Wallplant': { stage: 'face', v: 6, end: 'land', after: 'wallPlant', keys: (c) => { if (c.did('wallPlant')) return []; if (up(c) >= 0) return WALL - c.z < 1.1 ? ['Space'] : []; return c.z > WALL - 6 && c.z < WALL - 3.1 ? ['Space'] : []; }, say: [['pop', 'Ollie straight at the wall'], ['wallPlant', 'Space again as you reach it: a foot goes on the wall'], ['land', 'You come off it the other way round']] },
  'Slappy': { stage: 'curb', v: 5.6, end: 'land', after: 'grindEnd', keys: (c) => { const g = c.s.grind; return within(c.t, 1, 1.1) ? ['I'] : g ? even(c, g.bal) : []; }, say: [['press', 'Roll along a curb, close to it'], [0.7, 'I: the trucks climb straight up onto it'], ['grindEnd', 'Ride it as far as it goes: A and D keep the needle in the middle'], ['land', 'No ollie needed']] },
  'Natas Spin': { stage: 'post', v: 5.6, end: 'land', after: 'grindEnd', keys: (c) => { const g = c.s.grind; if (!g) return c.did('grindStart') ? [] : popAt(c, 9 - 4.6); const t = c.since('grindStart'); return t < 1.15 ? even(c, g.bal) : t < 3 && !(Math.abs(wrapAngle(c.s.yaw)) < 0.3 && t > 1.3) ? ['Space'] : []; }, say: [['pop', 'Roll straight at it and ollie'], ['grindStart', 'Come down on top, and round you go'], ['grindEnd', 'A and D keep you up; Space pops you off the way you face'], ['land', 'Ride it out']] },
  'Boneless': foot([], 'Off your front foot: it jumps higher than an ollie'), 'No Comply': foot(['W'], 'The front foot steps off, the back foot pops it'), 'Fastplant': foot(['S'], 'Off your back foot: the highest of them'), 'Hippie Jump': foot(['D'], 'You jump, the board rolls on under you'),
  'Caveman': { ...walkOn('flat', ['F'], 1.2), say: [['caveman', 'Run with the board in your hand and hop with Space'], ['land', 'Space again in the air: onto the board']] },
  'Acid Drop': { ...walkOn('drop', ['F'], 0), say: [['caveman', 'Run off something high, and press Space in the air'], ['land', 'You land on the board, rolling']] },
  'Powerslide': { stage: 'flat', v: 7.5, end: 'slideEnd', keys: (c) => (within(c.t, 0.9, 1.45) ? ['F'] : []), say: [['press', 'Get some speed'], ['slideEnd', 'Press F: the board goes sideways and slows you down']] },
  'Bertslide': { stage: 'flat', v: 9.5, end: 'slideEnd', keys: (c) => [...(within(c.t, 0.9, 1.1) ? ['F'] : []), ...(within(c.t, 1, 2.15) ? ['K'] : [])], say: [['press', 'Get some speed, then F for a slide'], ['slideEnd', 'Hold K: a hand down, and round it you go'], ['after', 'The longer you hold it, the more quarter turns']] },
  'Slide Save': { stage: 'flat', v: 6, end: 'slideEnd', keys: (c) => [...crouch(c), ...(within(up(c), 0.12, 0.27) ? ['D'] : [])], say: [['pop', 'Ollie, and turn a little in the air'], ['land', 'Land crooked, but not sideways'], ['slideEnd', 'The wheels skid it straight']] },
  'Coffin': { stage: 'hill', v: 9.4, end: 'coffinEnd', keys: (c) => [...(c.t > 0.5 && c.t < 4 ? ['W'] : []), ...(within(c.t, 1.5, 3.9) ? ['I'] : [])], say: [['tuck', 'Hold W down a hill for a tuck'], ['coffinEnd', 'Then hold I: flat on your back, and faster than anything'], ['after', 'Let go to stand up again']] },
  'Tuck': { stage: 'hill', v: 9.4, end: 'time', long: 3.6, keys: (c) => (c.t > 0.8 && c.t < 3.2 ? ['W'] : []), say: [['tuck', 'On a hill, faster than you can push'], ['after', 'Hold W: down out of the wind, and the board shakes less']] },
  'Spin': { stage: 'flat', v: 6, end: 'land', keys: (c) => [...crouch(c, LS.lead, 0.55), ...(within(up(c), 0.0, 0.952) ? ['D'] : [])], say: [['pop', 'Hold Space to crouch, let go to pop'], [0.6, 'Hold D (or A) in the air'], ['land', 'Let go when the board points along your way: this is a 360']] },
  'Double': { stage: 'flat', v: 6, end: 'land', keys: (c) => [...crouch(c, LS.lead, 0.55), ...(within(up(c), 0.03, 0.12) || within(up(c), 0.25, 0.36) ? ['J'] : [])], say: [['pop', 'Hold Space to crouch, let go to pop'], ['flip', 'J in the air, and J again before the first one is round'], ['land', 'The second flip follows the first']] },
  'Darkslide': grind('', { then: ['I'] }),
};
// what the list itself says to press fills in the rest: every flip, grab, grind, slide and lip trick is one of a kind
const dirsOf = (input) => (/^([WASD](?:\+[WASD])?)\b/.exec(input) || ['', ''])[1].split('+').filter(Boolean);
function scriptOf(row) {
  const id = idOf(row); if (!id) return null; if (SCRIPT[id]) return SCRIPT[id];
  const d = dirsOf(row.input), g = row.group; let m = null;
  if (/^(Flips|Shove-its|Specials|Big flips)/.test(g)) m = flip(d, row.input.at(-1));
  else if (/^Grabs/.test(g)) m = grab(d);
  else if (/^Grinds/.test(g)) m = /while grinding/.test(row.input) ? grind('', { then: [...d, 'K'] }) : grind(d[0] || '');
  else if (/^Rail specials/.test(g)) m = grind('', { then: [...d, 'I'] });
  else if (/^Slides/.test(g)) m = grind(d[0] || '', { across: true });
  else if (/^Flatland/.test(g)) m = flat([...d, 'I']);
  else if (/^(Lip tricks|Handplants)/.test(g)) m = lip(d);
  return (SCRIPT[id] = m);
}
let rows = null;
/** Every lesson there is, in the order of the list */
export function lessons() { return (rows = rows || moveBook().filter((r) => idOf(r) && scriptOf(r)).map((r) => ({ id: idOf(r), group: r.group, name: r.name, input: r.input, pts: r.pts }))); }
export const hasLesson = (id) => lessons().some((l) => l.id === id);

// ---------------- the film of it ----------------
const TRICK = ['J', 'L', 'I', 'K', 'F'], PRESS = { J: 'flip', L: 'shove', I: 'special', K: 'grab' }, DIR = { W: 'u', S: 'd', A: 'l', D: 'r' };
/** The keys held, as the game reads them (main.js readInput does the same with a keyboard) */
export class Hands {
  constructor() { this.held = new Set(); this.order = []; this.steer = 0; }
  read(list, s, dt) {
    const now = new Set(list), i = emptyInput(); let press = null;
    for (const k of now) if (!this.held.has(k)) { if (DIR[k]) this.order.push(k); if (PRESS[k]) press = PRESS[k]; }
    this.order = this.order.filter((k) => now.has(k)); this.held = now; const has = (k) => now.has(k);
    i.push = has('W'); i.brake = has('S'); i.ollie = has('Space'); i.slide = has('F'); i.grab = has('K'); i.special = has('I');
    i.dir = this.order.length ? DIR[this.order.at(-1)] : 'n'; i.diag = diagOf(has('W'), has('S'), has('A'), has('D'));
    this.steer = rampSteer(this.steer, (has('D') ? 1 : 0) - (has('A') ? 1 : 0), dt, { air: !s.grounded }); i.steer = this.steer; i.press = press; return i;
  }
}
/** The name of what an event of the physics means, as the game would call it out; null for nothing */
export function namedBy(ev, s) {
  const air = (a, h) => { const t = scoreAir(a, h, ''); return t && t.name; };
  switch (ev.type) {
    case 'land': return air(ev.air, ev.height);
    case 'grindStart': case 'wallStart': return ev.air && ev.air.flips.length ? air({ ...ev.air, t: 0, endY: s.pos.y }, ev.height) : null;
    case 'grindEnd': return ev.clean ? sided(ev.name, ev.side) : null;
    case 'wallEnd': return ev.time > 0.15 ? ev.name : null;
    case 'manualEnd': return ev.clean && ev.time > 0.3 ? ev.name : null;
    case 'coffinEnd': return ev.clean && ev.time > 0.4 ? ev.name : null;
    case 'slideEnd': return ev.clean ? ev.name : null;
    case 'wallPlant': case 'pivot': case 'lipEnd': case 'over': return ev.name;
    case 'revert': return REVERT.name;
    default: return null;
  }
}
const DONE = { 'Swap ends': (n) => n.includes('Manual') && n.includes('Nose Manual'), Tuck: (n, f) => f.filter((q) => q.tuck).length > 100, Spin: (n) => n.some((q) => / 360$/.test(q)), Double: (n) => n.includes('Double Kickflip') };
const films = new Map();
/** { id, stage, frames, keys: [[key, from, to]], marks: [{ t, type }], says: [{ t, text }], names, fell, start, hit, end } */
export function film(id) {
  if (films.has(id)) return films.get(id);
  const row = lessons().find((l) => l.id === id); if (!row) return null; const L = SCRIPT[id], S = STAGES[L.stage], world = S.make(), s = createSkater(world, { ...S.at, speed: L.v }), hands = new Hands();
  const frames = [], marks = [], names = [], keys = [], open = {}; let t = 0, stop = Infinity, fell = '', hop = -1;
  if (L.walk) startWalk(world, s);
  const c = { s, mem: {}, get t() { return t; }, get z() { return s.pos.z; }, get v() { return Math.hypot(s.vel.x, s.vel.z); }, get hop() { return hop; },
    did: (k) => marks.some((m) => m.type === k), since: (k) => { const m = marks.findLast((q) => q.type === k); return m ? t - m.t : -1; }, first: (k) => { const m = marks.find((q) => q.type === k); return m ? m.t : Infinity; }, since0: (k) => (c.did(k) ? t - c.first(k) : -1) };
  while (t < LS.most && t < stop) {
    const held = t > stop - 0.2 ? [] : L.keys(c); for (const k in open) if (t - open[k] < LS.least && !held.includes(k)) held.push(k); const inp = hands.read(held, s, LS.dt);
    for (const k of new Set([...held, ...Object.keys(open)])) { const on = held.includes(k); if (on && open[k] === undefined) { open[k] = t; if (TRICK.includes(k)) marks.push({ t, type: c.did('press') ? 'press2' : 'press' }); if (/^[SW]$/.test(k) && id === 'Nollie' && !c.did('press')) marks.push({ t, type: 'press' }); } else if (!on && open[k] !== undefined) { keys.push([k, open[k], t]); delete open[k]; } }
    if (frames.length === 0) frames.push(snapRide(s, t));
    const walking = !!s.walk, was = s.grind || s.manual, low = s.tuck, wasUp = walking && s.walk.air, evs = walking ? walkStep(world, s, inp, LS.dt) : step(world, s, inp, LS.dt); t += LS.dt;
    if (walking && s.walk && s.walk.air && !wasUp) hop = t;
    if (was && !s.grind && !s.manual) marks.push({ t, type: 'off' }); if (s.tuck && !low) marks.push({ t, type: 'tuck' });
    for (const e of evs) {
      if (e.type === 'manualStart' && !e.link && !e.caught && s.manual) s.manual.bal = 0;            // (the start of one is a little off level, by chance: not here)
      if (e.type === 'push') continue; marks.push({ t, type: e.type }); const n = namedBy(e, s); if (n) names.push(n); if (e.type === 'bail') { fell = e.reason; stop = Math.min(stop, t + 1); }
      if (e.type === L.end && (!L.after || c.did(L.after)) && !(L.end === 'manualEnd' && s.manual) && stop === Infinity) stop = t + (L.tail || LS.tail);
    }
    if (L.end === 'time' && t > L.long) stop = Math.min(stop, t); if (frames.length % 1 === 0) frames.push(snapRide(s, t));
  }
  for (const k in open) keys.push([k, open[k], t]); keys.sort((a, b) => a[1] - b[1]);
  // what is said, from when: each line until the thing it is about has happened
  const says = []; let from = 0; for (const [until, text] of L.say) { says.push({ t: from, text }); const m = marks.find((q) => q.type === until && q.t >= from); from = until > 0 ? from + until : m ? m.t : t; }
  const out = { ...row, stage: L.stage, world, frames, keys, marks, says, names, fell, end: t, done: DONE[id] ? DONE[id](names, frames) : names.some((n) => inBook(n).includes(id)) };
  films.set(id, out); return out;
}
/** The keys down at a moment of it, in the order they went down */
export const heldAt = (f, t) => f.keys.filter(([, a, b]) => t >= a && t < b).map((k) => k[0]);
export const saidAt = (f, t) => (f.says.findLast((q) => q.t <= t + 1e-6) || f.says[0]).text;

const ARROW = { W: '↑', S: '↓', A: '←', D: '→', WA: '↖', WD: '↗', SA: '↙', SD: '↘' }, CAP = { J: 'FLIP', L: 'SHOVE', I: 'SPECIAL', K: 'GRAB', F: 'SLIDE', Space: 'OLLIE' };
/** The keys as rows over time: [{ label, bars: [[from, to, word]] }]. On a phone the stick is one row, and its bars say which way. */
export function rowsOf(f, touch = false) {
  const rows = new Map(), put = (label, bar) => { if (!rows.has(label)) rows.set(label, { label, bars: [] }); rows.get(label).bars.push(bar); };
  if (!touch) { for (const [k, a, b] of f.keys) put(k, [a, b]); return [...rows.values()]; }
  const dirs = f.keys.filter(([k]) => DIR[k]), cuts = [...new Set(dirs.flatMap(([, a, b]) => [a, b]))].sort((a, b) => a - b); let last = null;
  const stick = []; for (let i = 0; i + 1 < cuts.length; i++) { const m = (cuts[i] + cuts[i + 1]) / 2, on = dirs.filter(([, a, b]) => m >= a && m < b).map((q) => q[0]), word = ARROW[['W', 'S', 'A', 'D'].filter((k) => on.includes(k)).join('')]; if (!word) { last = null; continue; } if (last && last[2] === word) last[1] = cuts[i + 1]; else stick.push(last = [cuts[i], cuts[i + 1], word]); }
  for (const [k, a, b] of f.keys) if (DIR[k]) { if (stick.length) for (const q of stick.splice(0)) put('STICK', q); } else put(CAP[k] || k, [a, b]);
  return [...rows.values()];
}
/** How fast to play it at a moment: slower from just before the key that matters until it is done */
export function slowAt(f, t) {
  if (!f.hot) { const main = f.keys.filter(([k]) => 'JLIKF'.includes(k)), own = main.length ? main : f.keys.filter(([k]) => k === 'Space'), a = Math.min(...own.map((q) => q[1])), b = Math.max(...own.map((q) => Math.min(q[2], q[1] + 0.7))); f.hot = f.keys.length ? [a - 0.3, b + 0.25] : [0, 0]; }
  return t >= f.hot[0] && t < f.hot[1] ? 0.35 : 1;
}
/** The line the board takes while it is off the ground, and which bits of it a key is down for */
export function lineOf(f) {
  const up = (q) => !q.grounded && !q.walk && !(q.bail > 0), F = f.frames; let best = [0, 0], a = -1;
  for (let i = 0; i <= F.length; i++) { const on = i < F.length && up(F[i]); if (on && a < 0) a = i; if (!on && a >= 0) { if (i - a > best[1] - best[0]) best = [a, i]; a = -1; } }
  const pts = [], on = []; for (let i = best[0]; i < best[1]; i += 3) { const q = F[i], l = pts.at(-1); if (l && Math.hypot(q.pos.x - l[0], q.pos.y - l[1], q.pos.z - l[2]) < 0.01) { on[on.length - 1] ||= f.keys.some(([k, x, y]) => k !== 'Space' && q.t >= x && q.t < y); continue; } pts.push([q.pos.x, q.pos.y, q.pos.z]); on.push(f.keys.some(([k, x, y]) => k !== 'Space' && q.t >= x && q.t < y)); }
  return { pts, on };
}
