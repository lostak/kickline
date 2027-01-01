// Game of S.K.A.T.E. against the locals: ten skaters, each at home on one built-in map, each with tricks of their
// own and something they can't do. Beat one and the next wants to play. No network and no clock, so it works on a
// plane. This file is who they are, how hard a trick is, how likely each of them lands it, and what you have won;
// duel.js plays the game. Pure. Every trick in a bag was landed on that map by a rider on the real physics
// (rivaltakes.js, tests/rivals.accuracy.test.js), so you can land it there too.
import { moveBook, flipPoints, spinPoints } from './tricks.js';
import { trickKey } from './net/skate.js';

// level: a trick worth about this much they land every other time. sure: how often they land their own set.
// good / bad: the kind of trick that is easier, or a lot harder, for them. look: gear ids (progress.js).
export const RIVALS = [
  { id: 'pip', name: 'Pip', map: 'harbor-plaza', mapName: 'Harbor Plaza', level: 480, sure: 0.62, good: 'grab', bad: 'flip', color: '#8cf27a', look: 'deck-mint,wheels-mint,hoodie-teal,pants-dark,hat-none,shoes-white,skin-2,hair-curly,dye-auburn',
    line: 'Got a board last summer.', bag: ['Pop Shove-it', '180', 'Indy Grab', 'Kickflip', 'Melon Grab', '50-50 Grind', 'Heelflip', 'Boardslide', 'Method Grab'] },
  { id: 'moss', name: 'Moss', map: 'spillway', mapName: 'Spillway', level: 580, sure: 0.66, good: 'spin', bad: 'grind', color: '#58c4ff', look: 'deck-lime,wheels-white,hoodie-black,pants-dark,hat-beanie,shoes-black,skin-6,hair-long,dye-black',
    line: 'Lives in the ditch. Never saw a rail.', bag: ['180', 'Stalefish Grab', 'Kickflip', '360 Shove-it', 'Japan Grab', '360', 'Varial Kickflip', 'Heelflip', 'Hardflip'] },
  { id: 'dot', name: 'Dot', map: 'mini-ramp', mapName: 'Backyard Mini', level: 700, sure: 0.68, good: 'lip', bad: 'flip', color: '#ff7ab8', look: 'deck-stars,wheels-chrome,hoodie-red,pants-white,hat-none,shoes-red,skin-1,hair-tail,dye-blond',
    line: 'It is Dot\'s ramp. You are a guest.', bag: ['Rock to Fakie', 'Disaster', 'Tail Stall', 'Blunt to Fakie', 'Kickflip', 'Andrecht', 'Invert', '180', 'Eggplant'] },
  { id: 'rook', name: 'Rook', map: 'dryfork', mapName: 'Dry Fork', level: 760, sure: 0.7, good: 'flip', bad: 'spin', color: '#ffb057', look: 'deck-racing,wheels-white,hoodie-ember,pants-dark,hat-red,shoes-black,skin-5,hair-buzz,dye-brown',
    line: 'Flips anything. Gets dizzy.', bag: ['Heelflip', 'Varial Heelflip', 'Impossible', '360 Shove-it', 'Tre Flip', 'Hardflip', 'Pressure Flip', 'Laser Flip', 'Japan Grab'] },
  { id: 'jet', name: 'Jet', map: 'kicker-canyon', mapName: 'Kicker Canyon', level: 900, sure: 0.72, good: 'grab', bad: 'lip', color: '#ff5d4a', look: 'deck-sunset,wheels-chrome,hoodie-ember,pants-white,hat-none,shoes-neon,skin-4,hair-afro,dye-black',
    line: 'Only happy above ten feet.', bag: ['Method Grab', '360', '180 Kickflip', 'Stalefish Grab', 'Christ Air Grab', '540', 'Double Kickflip', '360 Heelflip', 'Tre Flip'] },
  { id: 'marlo', name: 'Marlo', map: 'moon-bowl', mapName: 'Moon Pools', level: 1060, sure: 0.74, good: 'lip', bad: 'grind', color: '#c39bff', look: 'deck-legend,wheels-star,hoodie-black,pants-plum,hat-none,shoes-white,skin-7,hair-long,dye-grey',
    line: 'Drained these pools himself, he says.', bag: ['Invert', 'Blunt to Fakie', 'Andrecht', 'Disaster', 'Ho-Ho', 'Eggplant', 'Rock to Fakie', '360', 'Nightmare Flip'] },
  { id: 'vex', name: 'Vex', map: 'rooftops', mapName: 'Rooftop Run', level: 960, sure: 0.76, good: 'flip', bad: 'grab', color: '#3fe0c5', look: 'deck-book,wheels-mint,hoodie-black,pants-ink,hat-beanie,shoes-neon,skin-3,hair-bun,dye-espresso',
    line: 'Hands are for carrying the board.', bag: ['Laser Flip', 'Tre Flip', '360 Kickflip', 'Dolphin Flip', 'Nightmare Flip', 'Hospital Flip', 'Double Heelflip', 'Bigspin Heelflip', 'Ghetto Bird'] },
  { id: 'halo', name: 'Halo', map: 'vert-yard', mapName: 'Vert Yard', level: 1560, sure: 0.8, good: 'lip', bad: 'flip', color: '#fff4b0', look: 'deck-sunset,wheels-star,hoodie-star,pants-white,hat-halo,shoes-white,skin-8,hair-none,dye-black',
    line: 'Upside down more than upright.', bag: ['Invert', 'Ho-Ho', 'Eggplant', 'Andrecht', 'Method Air', '360', 'Disaster', 'Indy Air', 'Impossible'] },
  { id: 'slab', name: 'Slab', map: 'mega-ramp', mapName: 'Skyline Mega', level: 1180, sure: 0.82, good: 'spin', bad: 'lip', color: '#ff3b6b', look: 'deck-legend,wheels-chrome,hoodie-red,pants-dark,hat-red,shoes-red,skin-4,hair-buzz,dye-black',
    line: 'Built like a wall. Spins like a top.', bag: ['360', '360 Kickflip', 'Rocket Impossible', '360 Heelflip', '540', 'Tre Flip 540', 'Double Kickflip', 'Gazelle Flip', 'Laser Flip'] },
  { id: 'mayor', name: 'The Mayor', map: 'harbor-plaza', mapName: 'Harbor Plaza', level: 1400, sure: 0.86, good: 'grind', bad: 'lip', color: '#ffcc33', look: 'deck-podium,wheels-star,hoodie-black,pants-ink,hat-none,shoes-gold,skin-2,hair-short,dye-white',
    line: 'Nobody has ever spelled it on the plaza steps.', bag: ['Crooked Grind', 'Tre Flip 540', 'Lipslide', 'Double Heelflip', '5-0 Grind', '360 Hardflip', 'Tailslide', 'Gazelle Flip', 'Mullet Flip', 'Double Tre Flip'] },
];
export const KINDS = { flip: 'flips', grab: 'grabs', spin: 'spins', grind: 'grinds', lip: 'lip tricks' };
export const rivalAt = (n) => (Number.isInteger(n) ? RIVALS[n - 1] || null : null);
export const rivalById = (id) => RIVALS.find((r) => r.id === id) || null;
export const MOST = RIVALS.length * 3;

// ---------- how hard is it ----------
let book = null;
function read() {
  book = []; for (const r of moveBook()) if (r.key && r.pts) { const key = r.key.toLowerCase(), g = r.group; book.push({ key, name: r.key, pts: r.pts, input: r.input, group: g, kind: /^(Flips|Shove|Specials|Big)/.test(g) ? 'flip' : /^Grabs/.test(g) ? 'grab' : /^(Grinds|Rail|Slides|Curbs)/.test(g) ? 'grind' : /^(Lip|Handplants)/.test(g) ? 'lip' : 'other' }); }
  book.sort((a, b) => b.key.length - a.key.length); return book;
}
const TIMES = { double: 2, triple: 3, quad: 4 };
/** A trick by name, taken apart: { pts, kinds: Set, rows: the moves of the trick book in it, spin (degrees), times }. */
const taken = new Map();
export function partsOf(name) {
  const had = taken.get(name); if (had) return had; if (taken.size > 300) taken.clear();
  let k = ` ${trickKey(name)} `; const out = { pts: 0, kinds: new Set(), rows: [], spin: 0, times: 1 };
  for (const r of book || read()) {
    const at = k.indexOf(` ${r.key} `); if (at < 0) continue; k = k.slice(0, at + 1) + k.slice(at + 1 + r.key.length);
    const m = /(double|triple|quad) $/.exec(k.slice(0, at + 1)), n = m ? TIMES[m[1]] : 1; if (m) k = k.slice(0, at + 1 - m[0].length) + k.slice(at + 1);
    out.pts += r.kind === 'flip' ? flipPoints(Array(n).fill(r.name)) : r.pts; out.kinds.add(r.kind); out.rows.push(r); out.times = Math.max(out.times, n);
  }
  // what is left in front is the spin
  const sp = / (\d{3,4}) /.exec(k); if (sp && +sp[1] % 180 === 0) { out.spin = +sp[1]; out.pts += spinPoints(out.spin); if (!out.rows.length) out.kinds.add('spin'); else if (out.spin >= 360) out.kinds.add('spin'); }
  taken.set(name, out); return out;
}
/** How likely this rival lands a trick somebody else set. */
export function chance(r, name) {
  const p = partsOf(name); let pts = p.pts || 400;
  if (p.kinds.has(r.bad)) pts *= 1.5; else if (p.kinds.has(r.good)) pts *= 0.75;
  const k = trickKey(name), own = r.bag.some((b) => trickKey(b) === k);       // (one of their own tricks, they can do)
  return Math.max(own ? 0.6 : 0.03, Math.min(0.93, 1 / (1 + Math.exp((pts - r.level) / (r.level * 0.32)))));
}

// ---------- what you have won ----------
/** Stars for a game won with so many letters: a clean sheet is three, one or two letters two, else one. */
export const starsFor = (letters) => (letters <= 0 ? 3 : letters <= 2 ? 2 : 1);
// have: { pip: 3, … } as progress.js keeps it. open: how many want to play; next: who to play now (0: all beaten clean)
export function standing(have) {
  const at = (n) => { const r = rivalAt(n), v = r && (have || {})[r.id]; return Number.isInteger(v) ? Math.max(0, Math.min(3, v)) : 0; };
  let stars = 0, beaten = 0, first = 0, short = 0;
  for (let n = 1; n <= RIVALS.length; n++) { const k = at(n); stars += k; if (k) beaten++; else if (!first) first = n; if (k < 3 && !short) short = n; }
  return { at, stars, beaten, max: MOST, total: RIVALS.length, open: first || RIVALS.length, next: first || short };
}
