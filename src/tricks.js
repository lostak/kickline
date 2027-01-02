// Trick book, naming, scoring and combos. Pure module.
//
// Input model (original to Kickline): a trick key plus the direction held when you press it.
//   J flip · K grab (air) / manual (ground) · L shove family · I special (air) / lip trick (at the coping)
//   Direction: none, W (up), S (down), A (left), D (right). Tap the same input again mid-air to double it.
// On rails the direction held as you lock on picks the grind or slide; press K + a direction to switch mid-grind.
import { BERT, COFFIN } from './lowdown.js';

export const DIRS = ['n', 'u', 'd', 'l', 'r'];
export const DIR_KEYS = { n: '', u: 'W', d: 'S', l: 'A', r: 'D' };

// roll = flips around the board's long axis, yaw = board spins (half turns), pitch = end-over-end wraps,
// all in whole turns of the board. arc: turns the board goes OUT and comes BACK by the catch (peaks mid-
// air): a hardflip stands up vertical between the legs, a hospital flip half-flips and is flipped back.
// Every trick must finish right side up (tests/flipcatch.accuracy.test.js): roll whole turns, pitch
// whole turns, any yaw (a half-turn yaw leaves the deck nose-for-tail, which render.js keeps).
const T = (name, pts, dur, anim) => ({ name, pts, dur, anim });
// the board's rotation (radians, applied 'YXZ' like render.js) at flip progress p (0..1, eased)
export function flipAngles(anim, p) {
  const a = anim.arc || {}, out = Math.sin(Math.PI * Math.max(0, Math.min(1, p)));
  const t = (k) => ((anim[k] || 0) * p + (a[k] || 0) * out) * Math.PI * 2;
  return { pitch: t('pitch'), yaw: t('yaw'), roll: t('roll') };
}
export const FLIPS = {
  flip: {
    n: T('Kickflip', 500, 0.42, { roll: 1 }),
    u: T('Heelflip', 500, 0.42, { roll: -1 }),
    d: T('Hardflip', 900, 0.48, { roll: 1, yaw: -0.5, arc: { pitch: 0.22 } }),
    l: T('Varial Kickflip', 750, 0.46, { roll: 1, yaw: 0.5 }),
    r: T('Varial Heelflip', 750, 0.46, { roll: -1, yaw: -0.5 }),
  },
  shove: {
    n: T('Pop Shove-it', 300, 0.34, { yaw: 0.5 }),
    u: T('360 Shove-it', 650, 0.42, { yaw: 1 }),
    d: T('Frontside Shove-it', 350, 0.34, { yaw: -0.5 }),
    l: T('Tre Flip', 1100, 0.5, { roll: 1, yaw: 1 }),          // a.k.a. 360 flip
    r: T('Laser Flip', 1250, 0.52, { roll: -1, yaw: -1 }),
  },
  special: {
    n: T('Impossible', 1000, 0.5, { pitch: 1 }),
    u: T('Inward Heelflip', 1050, 0.5, { roll: -1, yaw: 0.5 }),
    d: T('Nightmare Flip', 1400, 0.56, { roll: 2, yaw: 0.5 }),
    l: T('Ghetto Bird', 1350, 0.56, { roll: -1, yaw: 0.5, arc: { pitch: 0.22 } }),
    r: T('Hospital Flip', 1200, 0.54, { yaw: 1, arc: { roll: 0.5 } }),
  },
};

// Two directions held together (W+A, W+D, S+A, S+D) with a flip key: the harder variations.
export const DIAGS = ['ul', 'ur', 'dl', 'dr'];
export const DIAG_KEYS = { ul: 'W+A', ur: 'W+D', dl: 'S+A', dr: 'S+D' };
export const FLIPS_DIAG = {
  flip: {
    ul: T('Casper Flip', 1150, 0.52, { yaw: 0.5, arc: { roll: 0.5, pitch: 0.12 } }),
    ur: T('Dolphin Flip', 1250, 0.52, { pitch: -1 }),
    dl: T('360 Hardflip', 1600, 0.58, { roll: 1, yaw: -1, arc: { pitch: 0.22 } }),
    dr: T('Gazelle Flip', 1750, 0.6, { roll: 1, yaw: 1.5 }),
  },
  shove: {
    ul: T('540 Shove-it', 1000, 0.5, { yaw: 1.5 }),
    ur: T('Bigspin Heelflip', 1300, 0.52, { roll: -1, yaw: 1 }),
    dl: T('Tre Flip 540', 1800, 0.6, { roll: 1, yaw: 1.5 }),
    dr: T('Double Tre Flip', 2100, 0.64, { roll: 2, yaw: 1 }),
  },
  special: {
    ul: T('Pressure Flip', 1200, 0.52, { roll: 1, yaw: -0.5 }),
    ur: T('360 Inward Heelflip', 1550, 0.56, { roll: -1, yaw: 1 }),
    dl: T('Mullet Flip', 1800, 0.6, { pitch: 1, yaw: 1 }),
    dr: T('Rocket Impossible', 2000, 0.62, { pitch: 2 }),
  },
};
// the flip for a key and the direction(s) held: a diagonal picks its own trick when it has one
export function flipFor(key, dir, diag) {
  return (diag && FLIPS_DIAG[key] && FLIPS_DIAG[key][diag]) || (FLIPS[key] && (FLIPS[key][dir] || FLIPS[key].n)) || null;
}
// up/down + left/right held together → 'ul' | 'ur' | 'dl' | 'dr', else null
export function diagOf(up, down, left, right) {
  const v = up && !down ? 'u' : down && !up ? 'd' : '';
  const h = left && !right ? 'l' : right && !left ? 'r' : '';
  return v && h ? v + h : null;
}

export const GRABS = {
  n: { name: 'Indy', pts: 250 }, u: { name: 'Melon', pts: 250 }, d: { name: 'Stalefish', pts: 300 },
  l: { name: 'Method', pts: 350 }, r: { name: 'Japan', pts: 350 },
};
export const GRAB_SPECIAL = { name: 'Christ Air', pts: 900 };          // grab tapped twice

export const GRINDS = {
  n: { name: '50-50 Grind', pts: 250 }, u: { name: 'Nosegrind', pts: 350 }, d: { name: '5-0 Grind', pts: 300 },
  l: { name: 'Crooked Grind', pts: 450 }, r: { name: 'Smith Grind', pts: 450 },
};
export const SLIDES = {
  n: { name: 'Boardslide', pts: 300 }, u: { name: 'Noseslide', pts: 350 }, d: { name: 'Tailslide', pts: 350 },
  l: { name: 'Lipslide', pts: 450 }, r: { name: 'Bluntslide', pts: 500 },
};
export const FEEBLE = { name: 'Feeble Grind', pts: 500 };              // K+W while grinding straight
export const OVERCROOK = { name: 'Overcrook', pts: 550 };               // K+S while grinding straight
export const GRIND_SPECIALS = {
  n: { name: 'Darkslide', pts: 900 }, u: { name: 'Primo Slide', pts: 800 }, d: { name: 'Hurricane', pts: 850 },
  l: { name: 'Salad Grind', pts: 700 }, r: { name: 'Willy Grind', pts: 700 },
};
export const MANUALS = { n: { name: 'Manual', pts: 200 }, u: { name: 'Nose Manual', pts: 250 } };
// Flatland: what a manual can turn into (flatland.js). wob: how much harder it is to hold than a manual; drag: m/s² the board scrapes off
export const FLATS = {
  n: { name: 'One-Foot Manual', pts: 350, wob: 1.15, drag: 0 }, u: { name: 'Casper', pts: 700, wob: 0.95, drag: 1.5 },
  d: { name: 'Railstand', pts: 600, wob: 0.85, drag: 1.5 }, l: { name: 'Handstand', pts: 900, wob: 1.3, drag: 0 },
  r: { name: 'Space Walk', pts: 550, wob: 1.2, drag: 0.4 },
};
export const PIVOT = { name: 'Pivot', pts: 200 };                    // round on two wheels without putting the others down
export const CAVEMAN = { name: 'Caveman', pts: 300 }, ACID_DROP = { name: 'Acid Drop', pts: 450, from: 1.2 };   // off your feet onto the board in mid-air; `from`: m you have to drop for the second
export const LIPS = {
  n: { name: 'Rock to Fakie', pts: 400 }, u: { name: 'Nose Stall', pts: 350 }, d: { name: 'Tail Stall', pts: 300 },
  l: { name: 'Disaster', pts: 500 }, r: { name: 'Blunt to Fakie', pts: 600 },
};
// Handplants (two directions held + I at the coping): one hand on the lip, the other on the board, feet over your head
export const PLANTS = {
  ul: { name: 'Invert', pts: 800 }, ur: { name: 'Andrecht', pts: 900 }, dl: { name: 'Eggplant', pts: 950 }, dr: { name: 'Ho-Ho', pts: 1200 },
};
export const isPlant = (name) => Object.values(PLANTS).some((p) => p.name === name);
export const TURNED = new Set(['Tail Stall', 'Disaster', ...Object.values(PLANTS).map((p) => p.name)]);      // you turn back toward the ramp for these
export function lipFor(dir, diag) { return (diag && PLANTS[diag]) || LIPS[dir] || LIPS.n; }
export const REVERT = { name: 'Revert', pts: 150 };
export const WALLRIDE = { name: 'Wallride', pts: 400 };
export const WALLPLANT = { name: 'Wallplant', pts: 450 };            // a foot on the wall, round, and off it
export const SLAPPY = { name: 'Slappy', pts: 100 };                  // on top of the grind's own points: no ollie, straight up the curb
export const NATAS_SPIN = { name: 'Natas Spin', pts: 600 };           // round and round on top of a hydrant (natas.js)
export const BONELESS = { name: 'Boneless', pts: 200 };   // front foot planted, jump off it (K while loading the ollie)
export const NO_COMPLY = { name: 'No Comply', pts: 250 };   // front foot steps off, the back foot pops the tail (W + K while loading)
export const FASTPLANT = { name: 'Fastplant', pts: 300 };  // off the back foot, higher still (S + K while loading)
// which foot jump a direction picks, and how much more than an ollie it pops (m/s)
export const HIPPIE = { name: 'Hippie Jump', pts: 250 };  // you jump, the board rolls on along the ground under you (A or D + K while loading)
export const HIPPIE_OVER = { name: 'Over a rail, board under it', pts: 600 };
export const FOOTJUMPS = { n: { ...BONELESS, pop: 1 }, u: { ...NO_COMPLY, pop: 0.4 }, d: { ...FASTPLANT, pop: 1.3 }, l: { ...HIPPIE, pop: 0.2 }, r: { ...HIPPIE, pop: 0.2 } };
export const POWERSLIDE = { name: 'Powerslide', pts: 150 };
export const SLIDE_SAVE = { name: 'Slide Save', pts: 100 };

export const COMBO_WINDOW = 1.6;     // seconds on the ground before a combo banks
const MULTS = ['', '', 'Double ', 'Triple ', 'Quad '];

export function flipSpec(key, dir) { return (FLIPS[key] || {})[dir] || null; }

// Name a sequence of flip names: consecutive repeats collapse into Double/Triple.
export function flipName(flips) {
  const out = [];
  for (const f of flips) {
    const last = out[out.length - 1];
    if (last && last.name === f) last.n++; else out.push({ name: f, n: 1 });
  }
  return out.map((o) => (o.n > 1 ? MULTS[o.n] || o.n + 'x ' : '') + o.name).join(' + ');
}

export function flipPoints(flips) {
  let pts = 0, prev = null, streak = 0;
  for (const f of flips) {
    const spec = lookupFlip(f);
    streak = f === prev ? streak + 1 : 0;
    pts += (spec ? spec.pts : 400) * (1 + streak * 0.6);
    prev = f;
  }
  return Math.round(pts);
}
const ALL_FLIPS = [...Object.values(FLIPS), ...Object.values(FLIPS_DIAG)].flatMap((t) => Object.values(t));
const lookupFlip = (name) => ALL_FLIPS.find((t) => t.name === name);

// Round a spin (radians) to the nearest landed 180.
export function spinDegrees(rad) {
  const d = Math.abs(rad) * 180 / Math.PI;
  return Math.floor((d + 40) / 180) * 180;
}
export function spinPoints(deg) { return deg <= 0 ? 0 : Math.round(300 * Math.pow(deg / 180, 1.6)); }

// Score one air from its landing data. air: {t, spin, flips:[names], grabs:[{name,pts,t}], popped, vert}
// landing: 'perfect' (bolts, lined up) adds 15%, 'sloppy' (crooked or a slide save) takes 15% off.
// Only for real tricks: a plain ollie or drop scores the same however it lands.
export const LANDING = { perfect: 1.15, sloppy: 0.85 };
export const FAKIE_BONUS = 1.1;     // tricks popped riding fakie are harder: +10%
export const STANCE_BONUS = { Fakie: FAKIE_BONUS, Nollie: 1.1, Switch: 1.2 };
// 'FS' or 'BS' for an air spin (rad, + = yaw decreasing = steering right). The rider's chest faces
// the board's +x side, so riding forward a + spin turns the chest toward the way you roll (frontside);
// riding fakie the way you roll is behind the board, so it's the other way round.
export function spinSide(spin, fakie = false) { return (spin >= 0) !== !!fakie ? 'FS' : 'BS'; }
export function scoreAir(air, height, landing = '') {
  const deg = spinDegrees(air.spin);
  const flips = flipName(air.flips || []);
  const grabs = (air.grabs || []).filter((g) => g.t > 0.12);
  let pts = flipPoints(air.flips || []) + spinPoints(deg);
  for (const g of grabs) pts += g.pts + Math.round(g.t * 500);
  if (air.t > 0.6) pts += Math.round((air.t - 0.6) * 200);
  if (height > 2) pts += Math.round((height - 2) * 120);
  const grabName = grabs.map((g) => g.name).join(' + ');
  // stance and spin direction, named the way skaters say them: frontside when your chest turns toward
  // where you're rolling, backside when your back does; fakie backside 180 / 360 are the Half / Full Cab
  const street = air.popped && !air.vert, fakie = !!air.fakie && street, nollie = !!air.nollie && street;
  // stance: rolling tail-first = Fakie, popping off the nose = Nollie, both = Switch
  const stance = fakie && nollie ? 'Switch' : nollie ? 'Nollie' : fakie ? 'Fakie' : '';
  let spinName = '';
  if (deg) {
    if (air.vert) spinName = (flips ? '' : 'Air ') + deg;
    else {
      const side = spinSide(air.spin, fakie);
      spinName = stance === 'Fakie' && side === 'BS' && (deg === 180 || deg === 360) ? (deg === 180 ? 'Half Cab' : 'Full Cab') : `${side} ${deg}`;
    }
  }
  const bone = !!air.boneless && street, jump = FOOTJUMPS[air.plant] || FOOTJUMPS.n;
  let name = [spinName, flips].filter(Boolean).join(' ');
  if (grabName) name = name ? `${name} ${grabName}` : air.vert ? `${grabName} Air` : bone ? grabName : `${grabName} Grab`;
  if (bone) { name = name ? `${jump.name} ${name}` : jump.name; pts += jump.pts; }
  const cave = air.cave ? (air.startY - (air.endY ?? air.startY) >= ACID_DROP.from ? ACID_DROP : CAVEMAN) : null;
  if (cave) { name = name ? `${cave.name} ${name}` : cave.name; pts += cave.pts; }
  if (!name) name = air.vert ? 'Air' : air.popped ? (stance === 'Nollie' ? 'Nollie' : stance ? stance + ' Ollie' : 'Ollie') : 'Drop';
  else if (stance && !/Cab/.test(name)) name = stance + ' ' + name;
  const trick = !!(deg || flips || grabName || bone || cave);
  if (stance && trick) pts *= STANCE_BONUS[stance];
  if (!pts && !air.popped && air.t < 0.5) return null;   // tiny drops are not tricks
  // a plain ollie is worth at least 100 (a drop 60): the air-time bonus only ever adds to that,
  // so a bigger ollie never scores less than a small one
  if (!trick) pts = Math.max(pts, air.popped ? 100 : 60);
  const land = trick && LANDING[landing] ? landing : '';
  if (land) pts *= LANDING[land];
  return { name, points: Math.round(pts), spin: deg, flips: (air.flips || []).slice(), height, landing: land };
}

export function scoreGrind(name, time, basePts = 250) {
  return { name, points: Math.round(basePts * 0.8 + time * 650), time };
}
// Frontside: the rail was in front of you as you came at it; backside: behind you. side: 'FS' | 'BS' | ''
export const sided = (name, side) => (side && !/^Coping /.test(name) ? `${side} ${name}` : name);
export function scoreHold(name, time, basePts) { return { name, points: Math.round(basePts + time * 400), time }; }

// Every trick in the game, for the move book and tests.
export function moveBook() {
  const d = (k) => (DIR_KEYS[k] ? DIR_KEYS[k] + ' + ' : '');
  const rows = [];
  // key: what the trick is called when you land it (most rows are named just that)
  const add = (group, input, t, key = t.name) => rows.push({ group, input, name: t.name, pts: t.pts, key });
  for (const k of DIRS) add('Flips (in the air)', d(k) + 'J', FLIPS.flip[k]);
  for (const k of DIRS) add('Shove-its and 360 flips (in the air)', d(k) + 'L', FLIPS.shove[k]);
  for (const k of DIRS) add('Specials (in the air)', d(k) + 'I', FLIPS.special[k]);
  const KEY = { flip: 'J', shove: 'L', special: 'I' };
  for (const key of ['flip', 'shove', 'special']) for (const k of DIAGS) add('Big flips (hold two directions)', `${DIAG_KEYS[k]} + ${KEY[key]}`, FLIPS_DIAG[key][k]);
  for (const k of DIRS) add('Grabs (hold in the air)', d(k) + 'K', GRABS[k]);
  add('Grabs (hold in the air)', 'K, K', GRAB_SPECIAL);
  for (const k of DIRS) add('Grinds (land on a rail lined up)', d(k) + 'land', GRINDS[k]);
  add('Grinds (land on a rail lined up)', 'W + K while grinding', FEEBLE);
  add('Grinds (land on a rail lined up)', 'S + K while grinding', OVERCROOK);
  for (const k of DIRS) add('Rail specials (press I while grinding)', d(k) + 'I', GRIND_SPECIALS[k]);
  for (const k of DIRS) add('Slides (land across a rail)', d(k) + 'land', SLIDES[k]);
  add('Manuals (on the ground)', 'hold K', MANUALS.n);
  add('Manuals (on the ground)', 'W + hold K', MANUALS.u);
  for (const k of DIRS) add('Flatland (hold a manual, then press)', d(k) + 'I', FLATS[k]);
  add('Flatland (hold a manual, then press)', 'L', PIVOT);
  rows.push({ group: 'Flatland (hold a manual, then press)', input: 'J', name: 'Swap ends: manual to nose manual and back', pts: 0 });
  for (const k of DIRS) add('Lip tricks (hold I at the coping)', d(k) + 'I', LIPS[k]);
  for (const k of DIAGS) add('Handplants (hold two directions and I at the coping)', `${DIAG_KEYS[k]} + I`, PLANTS[k]);
  add('Reverts', 'L right after a vert landing', REVERT);
  add('Stance', 'hold S as you pop', { name: 'Nollie (+10%; Switch riding fakie, +20%)', pts: 100 }, 'Nollie');
  add('Wallrides', 'ollie into a wall at a shallow angle; Space again to wallie off', WALLRIDE);
  add('Wallrides', 'ollie straight at a wall; Space again as you reach it', WALLPLANT);
  add('Curbs', 'I while rolling along a curb (add a direction for the other grinds)', { name: 'Slappy (any curb, no ollie)', pts: GRINDS.n.pts + SLAPPY.pts }, 'Slappy');
  add('Hydrants and trash cans', 'ollie onto one; steer to stay up, Space to pop off the way you face', NATAS_SPIN);
  add('Foot jumps (hold Space, press and hold K, let go of Space)', 'Space, then K', { name: 'Boneless (front foot planted; jumps higher)', pts: BONELESS.pts }, 'Boneless');
  add('Foot jumps (hold Space, press and hold K, let go of Space)', 'Space, then W + K', NO_COMPLY);
  add('Foot jumps (hold Space, press and hold K, let go of Space)', 'Space, then S + K', FASTPLANT);
  add('Foot jumps (hold Space, press and hold K, let go of Space)', 'Space, then A or D + K', HIPPIE);
  add('On foot', 'hop, then Space or E in the air: jump on the board', CAVEMAN);
  add('On foot', 'the same off something high', ACID_DROP);
  add('Powerslides', 'press F while rolling (once per combo)', POWERSLIDE);
  add('Powerslides', 'land a little crooked', SLIDE_SAVE);
  add('Powerslides', 'hold K while you slide: a hand down, and round it you go', { name: 'Bertslide (90, 180, 360: more for every quarter turn)', pts: BERT.pts }, 'Bertslide');
  add('Hills', 'hold I in a tuck', { name: 'Coffin (flat on your back: fastest of all, and it hardly shakes)', pts: COFFIN.pts }, 'Coffin');
  rows.push({ group: 'Hills', input: 'W above 31 km/h', name: 'Tuck: faster, and steadier', pts: 0 }, { group: 'Hills', input: 'a long way down, fast; slide if the board shakes', name: 'Hill Bomb', pts: 560 });
  rows.push({ group: 'With a friend', input: 'roll past each other, close', name: 'High Five', pts: 250 }, { group: 'With a friend', input: 'land a trick at the same time, side by side', name: 'Doubles', pts: 450 });
  rows.push({ group: 'Spins', input: 'A / D in the air', name: '180, 360, 540, 720…', pts: spinPoints(360) });
  rows.push({ group: 'Doubles', input: 'same flip input twice in one air', name: 'Double / Triple …', pts: 0 });
  return rows;
}

// The tricks of the book that a landed trick's name says you did ("FS 180 Varial Kickflip Indy" is two of them)
let bookKeys = null;
/** What a row of the list is called in the lessons (lessons.js), or '' when there is none: it takes a friend, or a whole hill */
export function idOf(row) {
  if (row.key) return row.key; const n = row.name;
  return /^Swap ends/.test(n) ? 'Swap ends' : /^Tuck/.test(n) ? 'Tuck' : /^180/.test(n) ? 'Spin' : /^Double \//.test(n) ? 'Double' : '';
}
export function bookNames() { return (bookKeys = bookKeys || moveBook().filter((r) => r.key).map((r) => r.key).sort((a, b) => b.length - a.length)); }
export function inBook(name) {
  let left = ` ${name} `; const out = [];
  for (const k of bookNames()) { const w = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), re = new RegExp(`(?<![\\w-])${w}(?![\\w-])`); if (re.test(left)) { out.push(k); left = left.replace(re, '|'); } }
  return out;
}

// Tracks the live combo and banks it into the run score.
export class ComboTracker {
  constructor() { this.reset(); }
  reset() { this.score = 0; this.tricks = []; this.rails = new Set(); this.ground = 0; this.feed = []; this.landed = []; this.bestCombo = null; this.hold = false; }
  get base() { return this.tricks.reduce((n, t) => n + t.points, 0); }
  get mult() { return this.tricks.length; }
  get value() { return this.base * this.mult; }
  get label() { return this.tricks.map((t) => t.name).join(' + '); }

  // opts.once: worth something the first time in a combo and nothing after (going round and round a manual)
  // opts.ground: a trick done rolling on the ground (powerslide) links into the combo but doesn't
  // restart the combo clock, so the line still banks COMBO_WINDOW after your last real trick
  // A combo takes one of each ground trick: a second powerslide in the same line adds nothing.
  add(trick, opts = {}) {
    if (!trick) return null;
    if ((opts.ground || opts.once) && this.tricks.some((t) => t.name === trick.name)) return null;
    // repeats inside one combo are worth less
    const reps = this.tricks.filter((t) => t.name === trick.name).length;
    const t = { ...trick, points: Math.round(trick.points * Math.pow(0.5, reps)) };
    this.tricks.push(t);
    if (!opts.ground) this.ground = 0;
    this.landed.push(trick);
    return t;
  }

  // an edge ground clean in this line (its number in world.rails)
  onRail(id) { if (this.tricks.length) this.rails.add(id); }

  // Call every frame with whether the skater is rolling on the ground (manuals pause the clock).
  tick(dt, onGround) {
    if (!this.tricks.length) return null;
    if (onGround && !this.hold) this.ground += dt; else this.ground = 0;
    if (this.ground >= COMBO_WINDOW) return this.bank();
    return null;
  }

  bank() {
    if (!this.tricks.length) return null;
    const res = { label: this.label, base: this.base, mult: this.mult, value: this.value, count: this.tricks.length, names: this.tricks.map((t) => t.name), ...(this.rails.size && { rails: [...this.rails] }) };
    this.score += res.value;
    if (!this.bestCombo || res.value > this.bestCombo.value) this.bestCombo = res;
    this.feed.unshift(res); this.feed.length = Math.min(this.feed.length, 5);
    this.tricks = []; this.rails.clear(); this.ground = 0;
    return res;
  }

  bail() {
    const lost = this.tricks.length ? { label: this.label, value: this.value } : null;
    this.tricks = []; this.rails.clear(); this.ground = 0;
    return lost;
  }
}

// (by hand: the browser's own way of writing a number loads all it knows about languages the first time, 10 ms on a phone that is starting up)
export function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ','); }
