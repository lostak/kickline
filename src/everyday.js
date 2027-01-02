// One Daily for everybody: the same place and the same three goals on the website and in the app, from `SHARED` on. It goes round every built-in map
// and every real park of the World Tour before one comes back, all of them in the app, so nobody needs a signal for it. Every goal it can ask for has
// been reached by a rider on the real physics (tests/everyday.accuracy.test.js). Pure.
import { dayNumber, rng } from './daily.js';
import { MAPS, dayGoals, goalsOf } from './circuit.js';
import { STOPS } from './tour.js';
import { featured } from './featured.js';

export const SHARED = '2027-01-04';
// what a real park's daily can ask for
export const TRICKS = {
  'venice': ['Kickflip', 'Tre Flip', 'Heelflip', 'Manual', 'Impossible'],
  'stoner': ['Hardflip', 'Varial Kickflip', 'Method Air', 'Double Kickflip', 'Stalefish Grab'],
  'vanshb': ['180 Kickflip', '5-0 Grind', 'Pop Shove-it', 'Kickflip', 'Tre Flip'],
  'cunningham': ['Air 180', 'Kickflip', 'Indy Grab', '50-50 Grind', 'Tre Flip'],
  'lincoln': ['Impossible', 'Air 180', 'Nosegrind', 'Smith Grind', 'Boardslide'],
  'ballard': ['360', 'Stalefish Grab', 'Indy Grab', 'Melon Grab', '180 Kickflip'],
  'hastings': ['Tre Flip', 'Heelflip', '50-50 Grind', 'Manual', 'Impossible'],
  'denver': ['Hardflip', 'Varial Kickflip', 'Method Air', 'Double Kickflip', 'Stalefish Grab'],
  'jamail': ['5-0 Grind', 'Pop Shove-it', 'Kickflip', 'Tre Flip', 'Heelflip'],
  'louisville': ['Air 180', 'Nosegrind', 'Smith Grind', 'Boardslide', 'Hardflip'],
  'lauridsen': ['Kickflip', 'Manual', '50-50 Grind', 'Air 180', 'Heelflip'],
  'kona': ['360', 'Indy Grab', 'Melon Grab', '180 Kickflip', '5-0 Grind'],
  'pier62': ['Heelflip', '50-50 Grind', 'Manual', 'Impossible', 'Air 180'],
  'livi': ['Varial Kickflip', 'Method Air', 'Double Kickflip', 'Stalefish Grab', 'Indy Grab'],
  'rom': ['360', 'Melon Grab', 'Method Air', 'Heelflip', 'Manual'],
  'petrusse': ['Nosegrind', '180 Kickflip', 'Impossible', 'Stalefish Grab', 'Smith Grind'],
  'plainpalais': ['Varial Kickflip', '5-0 Grind', 'Hardflip', 'Pop Shove-it', 'Double Kickflip'],
  'bordeaux': ['Pop Shove-it', 'Kickflip', 'Tre Flip', 'Heelflip', '50-50 Grind'],
  'prado': ['360', 'Indy Grab', 'Method Air', 'Impossible', '180 Kickflip'],
  'madridrio': ['Tre Flip', 'Melon Grab', '5-0 Grind', 'Hardflip', 'Pop Shove-it'],
  'faelled': ['Smith Grind', 'Stalefish Grab', 'Varial Kickflip', 'Double Kickflip', 'Nosegrind'],
  'malmo': ['Nosegrind', 'Smith Grind', 'Hardflip', 'Varial Kickflip', 'Method Air'],
  'suvilahti': ['360', 'Melon Grab', '180 Kickflip', 'Pop Shove-it', 'Kickflip'],
  'taghazout': ['50-50 Grind', 'Manual', 'Impossible', 'Air 180', 'Nosegrind'],
  '7hills': ['Method Air', 'Double Kickflip', 'Stalefish Grab', 'Indy Grab', 'Melon Grab'],
  'komazawa': ['Kickflip', 'Tre Flip', 'Heelflip', '50-50 Grind', 'Manual'],
  'monster': ['Smith Grind', 'Hardflip', 'Varial Kickflip', 'Method Air', 'Double Kickflip'],
  'bondi': ['360', '180 Kickflip', '5-0 Grind', 'Pop Shove-it', 'Kickflip'],
  'riverslide': ['Manual', 'Impossible', 'Air 180', 'Nosegrind', 'Smith Grind'],
  'vicpark': ['360', 'Stalefish Grab', 'Indy Grab', 'Melon Grab', '180 Kickflip'],
  'potrero': ['Kickflip', 'Melon Grab', '50-50 Grind', 'Air 180', 'Hardflip'],
  'encinitas': ['Kickflip', 'Tre Flip', 'Manual', 'Nosegrind', 'Heelflip'],
  'marbella': ['360', 'Stalefish Grab', 'Pop Shove-it', 'Smith Grind', 'Kickflip'],
  'maroubra': ['Method Air', '180 Kickflip', '5-0 Grind', 'Varial Kickflip', 'Indy Grab'],
  'eastcoast': ['Impossible', 'Melon Grab', 'Double Kickflip', '50-50 Grind', '360'],
  'wanaka': ['Nosegrind', 'Indy Grab', 'Heelflip', 'Air 180', 'Tre Flip'],
  'reyes': ['Stalefish Grab', 'Hardflip', 'Manual', 'Smith Grind', 'Pop Shove-it'],
  'etnies': ['50-50 Grind', 'Kickflip', 'Varial Kickflip', 'Manual', 'Indy Grab'],
  'garvanza': ['Heelflip', 'Melon Grab', '180 Kickflip', 'Pop Shove-it', 'Tre Flip'],
  'derby': ['Air 180', 'Kickflip', 'Stalefish Grab', 'Heelflip', 'Pop Shove-it'],
  'stockwell': ['Hardflip', '180 Kickflip', 'Indy Grab', 'Impossible', '360'],
  'saughton': ['Method Air', 'Tre Flip', '5-0 Grind', 'Double Kickflip', 'Air 180'],
  'seylynn': ['Kickflip', 'Melon Grab', 'Varial Kickflip', '360', 'Impossible'],
  'mellow': ['Smith Grind', 'Heelflip', 'Method Air', 'Hardflip', 'Pop Shove-it'],
  'maloof': ['Heelflip', '180 Kickflip', 'Impossible', 'Kickflip', '5-0 Grind'],
};
export const SCORE = [6000, 14000], COMBO = [3, 5];
export const PLACES = [...MAPS, ...STOPS.map((q) => q.id)];
const deal = (round) => { const r = rng((round + 165707) * 48271), a = [...PLACES]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** The Daily of a day from SHARED on, or null before it. real: it is at a real park (skatePlace), not a built-in map */
export function everyDaily(key) {
  const number = dayNumber(key), n = number - dayNumber(SHARED), L = PLACES.length; if (!(n >= 0)) return null;
  const round = Math.floor(n / L), order = deal(round); if (round && order[0] === deal(round - 1)[L - 1]) [order[0], order[1]] = [order[1], order[0]];
  const spotId = order[n % L], f = featured(spotId), r = rng(number * 2654435761), out = { key, number, spotId, shared: true, real: !!f };
  if (!f) return { ...out, ...dayGoals(spotId, r) };
  const trick = TRICKS[spotId][Math.floor(r() * TRICKS[spotId].length)], combo = COMBO[0] + Math.floor(r() * (COMBO[1] - COMBO[0] + 1)), score = SCORE[0] + Math.round(r() * (SCORE[1] - SCORE[0]) / 500) * 500;
  return { ...out, spotName: f.name, goals: goalsOf([trick, combo, score]) };
}
