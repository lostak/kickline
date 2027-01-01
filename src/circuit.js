// The Circuit: a contest at every built-in map, three laps, each lap harder than the last, and an encore. A stop is one 90-second
// run with three goals, and a goal reached once is a star for good. One star opens the next stop. It needs no
// network, so there is always something to go for on a plane. The Android app's daily comes from the same maps.
// Pure module. Every goal here has been reached by a rider on the real physics (tests/circuit.accuracy.test.js).
import { fmt } from './tricks.js';
import { dayNumber, rng, trickLabel } from './daily.js';

// each map's three laps: [trick, tricks in one combo, points]
export const STOPS = {
  'harbor-plaza': ['Harbor Plaza', ['Kickflip', 2, 4000], ['Slide', 3, 14000], ['Smith Grind', 5, 35000]],
  'mini-ramp': ['Backyard Mini', ['Rock to Fakie', 2, 3000], ['Tail Stall', 3, 11000], ['Blunt to Fakie', 5, 28000]],
  spillway: ['Spillway', ['Pop Shove-it', 2, 4000], ['Varial Kickflip', 3, 13000], ['Hardflip', 5, 32000]],
  'kicker-canyon': ['Kicker Canyon', ['Grab', 2, 5000], ['Tre Flip', 3, 15000], ['360 Kickflip', 5, 38000]],
  'skyway-bomb': ['Skyway Bomb', ['Grind', 2, 4000], ['Boardslide', 3, 13000], ['Smith Grind', 5, 32000]],
  'moon-bowl': ['Moon Pools', ['180', 2, 4000], ['Rock to Fakie', 3, 13000], ['360', 5, 32000]],
  dryfork: ['Dry Fork', ['Manual', 2, 4000], ['Heelflip', 3, 14000], ['Laser Flip', 5, 35000]],
  rooftops: ['Rooftop Run', ['Heelflip', 2, 5000], ['360 Shove-it', 3, 15000], ['Nightmare Flip', 5, 38000]],
  superpipe: ['Superpipe', ['180', 2, 6000], ['Indy Air', 3, 18000], ['540', 5, 45000]],
  'mega-ramp': ['Skyline Mega', ['Kickflip', 2, 6000], ['Double Kickflip', 3, 18000], ['540', 5, 45000]],
  'vert-yard': ['Vert Yard', ['Indy Air', 2, 5000], ['Invert', 3, 16000], ['Air 540', 5, 42000]],
  fogline: ['Fogline Heights', ['Hill Bomb', 2, 5000], ['Impossible', 3, 15000], ['Double Heelflip', 5, 38000]],
  'titan-mega': ['Titan Mega', ['360', 2, 8000], ['Christ Air', 3, 22000], ['720', 5, 55000]],
  lanternward: ['Lantern Ward', ['Varial Heelflip', 2, 4000], ['Manual', 3, 14000], ['Tre Flip', 5, 35000]],
};
// The stops go by number in what you have saved, so the first 13 maps keep theirs for ever: a map that came later has its
// three stops one after the other at the end (the encore).
export const MAPS = Object.keys(STOPS);
const ROUND = 13;
export const LAPS = 3, LAPPED = ROUND * LAPS, TOTAL = MAPS.length * LAPS;

export const goalsOf = ([trick, combo, score]) => [
  { id: 'score', type: 'score', n: score, label: `Score ${fmt(score)}` },
  { id: 'trick', type: 'trick', name: trick, label: trickLabel(trick) },
  { id: 'combo', type: 'combo', n: combo, label: `Land a ${combo}-trick combo` },
];
// stop 1 .. TOTAL
export function stopAt(n) {
  if (!(Number.isInteger(n) && n >= 1 && n <= TOTAL)) return null;
  const late = n - LAPPED - 1, spotId = late < 0 ? MAPS[(n - 1) % ROUND] : MAPS[ROUND + Math.floor(late / LAPS)], lap = late < 0 ? Math.floor((n - 1) / ROUND) + 1 : (late % LAPS) + 1;
  return { stop: n, lap, spotId, spotName: STOPS[spotId][0], goals: goalsOf(STOPS[spotId][lap]) };
}

// have: what is saved with the rest of your progress (progress.js): { 7: ['score', 'trick'] }. next: the stop to skate now: the first one without a star, or once every stop has
// one the first that still misses some (0 when there is nothing left). open: the last stop you may pick.
export function standing(have) {
  const at = (n) => Math.min(3, ((have || {})[n] || []).length);
  let total = 0, first = 0, short = 0;
  for (let n = 1; n <= TOTAL; n++) { const k = at(n); total += k; if (!k && !first) first = n; if (k < 3 && !short) short = n; }
  return { stars: total, max: TOTAL * 3, next: first || short, open: first || TOTAL, at };
}

// The offline app's daily: every map once before one comes back, in a new order each time round, the same for
// everybody that day. The trick is one of that map's own, the score and the combo anything from easy to hard.
export function offlineDaily(key) {
  const n = dayNumber(key), L = MAPS.length, round = Math.floor((n - 1) / L), order = deal(round);
  // (never the same map two days running where one round ends and the next begins)
  if (order[0] === deal(round - 1)[L - 1]) [order[0], order[1]] = [order[1], order[0]];
  return { key, number: n, spotId: order[n - 1 - round * L], ...dayGoals(order[n - 1 - round * L], rng(n * 2654435761)) };
}
/** A day's goals on a built-in map: { spotName, goals } */
export function dayGoals(spotId, r) { const [name, ...laps] = STOPS[spotId], lap = laps[Math.floor(r() * LAPS)]; return { spotName: name, goals: goalsOf([lap[0], 3 + Math.floor(r() * 3), Math.round(laps[1][2] * (0.7 + r() * 0.8) / 500) * 500]) }; }
function deal(round) {
  const r = rng((round + 1000) * 40503), a = [...MAPS];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
