// The World Tour: the real parks that are laid out as they are (tracings.js), in the order you would fly them. Each has one jump of its own,
// over or between parts of the real park; clear it once and the park's stamp is in your passport, with the day on it. A jump is told by what
// it goes over and where it ends, not by spots on the ground, so there is no one way to do it. Pure: main.js feeds it, tourui.js draws it
// (tests/tour.accuracy.test.js rides every one on the real physics).
import { buildTraced, tracedAt } from './traced.js';
import { featureHeight } from './world.js';

// over: you leave before that part and land past it, with `min` m of it under you · from, to: you leave one part and land in another, `min` m
// away · high: you leave at least so high up. Parts are a tracing's, by kind, in its order.
const S = (id, place, name, hint, rule) => ({ id, place, name, hint, min: 2, ...rule });
export const STOPS = [
  S('venice', 'Venice Beach', 'High Tide', 'Up the bank behind it and straight into the deep bowl', { from: 'bank0', to: 'pool0', min: 4 }),
  S('stoner', 'West LA', 'Over the Top', 'Up the big bank and off the back of it', { over: 'bank0' }),
  S('garvanza', 'Highland Park', 'Arroyo Seco', 'Jump across an arm of the bowl', { over: 'pool0', min: 3 }),
  S('vanshb', 'Huntington Beach', 'The Surf Six', 'Down the six stairs, not one of them touched', { from: 'deck0', to: 'flat', over: 'steps0' }),
  S('etnies', 'Lake Forest', 'El Toro Was Here', 'Down the six stairs, not one of them touched', { from: 'deck0', to: 'flat', over: 'steps0' }),
  S('encinitas', 'Encinitas', 'Swami\'s', 'Down the wide stairs, not one of them touched', { from: 'deck0', to: 'flat', over: 'steps1' }),
  S('cunningham', 'San Jose', 'Silicon Gap', 'Jump across the long channel that ends in the big bowl', { over: 'pool3', min: 3 }),
  S('derby', 'Santa Cruz', 'Steamer Lane', 'Fly out of the old snake run and back in round the bend', { from: 'pool0', to: 'pool0', over: 'flat', min: 1.2 }),
  S('potrero', 'San Francisco', 'The Mission', 'Jump across an arm of the big bowl', { over: 'pool0', min: 3 }),
  S('lincoln', 'Lincoln City', 'Logger\'s Drop', 'Roll off the tallest wall and land six meters out', { from: 'rim0', to: 'flat', min: 6, high: 2 }),
  S('ballard', 'Seattle', 'The Ballard Bridge', 'Jump across an arm of the bowl', { over: 'pool0', min: 3 }),
  S('hastings', 'Vancouver', 'Lions Gate', 'Out of one bowl and into the next', { from: 'pool0', to: 'pool1', min: 4 }),
  S('seylynn', 'North Vancouver', 'Suspension Bridge', 'Fly out of the snake run and back in round the bend', { from: 'pool0', to: 'pool0', over: 'flat', min: 1.2 }),
  S('denver', 'Denver', 'Mile High', 'Jump across an arm of a bowl', { over: 'pool3', min: 3 }),
  S('jamail', 'Houston', 'Across the Bayou', 'Jump across an arm of the big bowl', { over: 'pool1', min: 3 }),
  S('louisville', 'Louisville', 'Falls of the Ohio', 'Off the top of a three-meter wall and land six meters out', { from: 'rim4', to: 'flat', min: 6, high: 2.5 }),
  S('lauridsen', 'Des Moines', 'Capitol Steps', 'Down the wide stairs, not one of them touched', { from: 'deck0', to: 'flat', over: 'steps0' }),
  S('kona', 'Jacksonville', 'Snake Bite', 'Jump clean across the snake run', { over: 'pool1', min: 3 }),
  S('pier62', 'New York', 'Hudson Crossing', 'Jump across a corner of the east bowl', { over: 'pool2', min: 3 }),
  S('livi', 'Livingston', 'The Livi Hop', 'Jump over the long block', { over: 'block0', min: 0.3 }),
  S('saughton', 'Edinburgh', 'Forth Bridge', 'Jump across a corner of the biggest bowl', { over: 'pool0', min: 3 }),
  S('stockwell', 'Brixton', 'Electric Avenue', 'Clear the small hill in the middle', { over: 'bank1' }),
  S('rom', 'London', 'Listed Landmark', 'Jump across the old snake run', { over: 'pool3', min: 3 }),
  S('petrusse', 'Luxembourg', 'Pont Adolphe', 'Jump across an arm of the bowl', { over: 'pool1', min: 3 }),
  S('plainpalais', 'Geneva', 'Jet d\'Eau', 'Jump across the bowl at the south end', { over: 'pool2', min: 3 }),
  S('bordeaux', 'Bordeaux', 'Pont de Pierre', 'Jump across a lobe of the bowl', { over: 'pool0', min: 3 }),
  S('prado', 'Marseille', 'Le Mistral', 'Jump across an arm of the big bowl', { over: 'pool0', min: 3 }),
  S('madridrio', 'Madrid', 'Manzanares', 'Jump across the waist of the bowl', { over: 'pool0', min: 3 }),
  S('marbella', 'Barcelona', 'La Barceloneta', 'Jump across the long channel on the north side', { over: 'pool0', min: 3 }),
  S('faelled', 'Copenhagen', 'The Bicycle Snake', 'Jump across the long bowl on the north side', { over: 'pool0', min: 3 }),
  S('mellow', 'Berlin', 'Over the Spine', 'Up one side of the spine and down the other', { from: 'rim1', to: 'rim2', min: 1.5 }),
  S('malmo', 'Malmö', 'Dry Dock', 'Jump across the long south bowl', { over: 'pool4', min: 3 }),
  S('suvilahti', 'Helsinki', 'Gasworks Drop', 'Off the top of the middle and past its ramp', { from: 'block1', to: 'flat', over: 'ramp3', min: 0.5 }),
  S('taghazout', 'Taghazout', 'First Swell', 'Over the small quarter in the middle', { over: 'rim2', min: 0.8 }),
  S('maloof', 'Kimberley', 'The Big Hole', 'Jump across a corner of the deep bowl', { over: 'pool0', min: 3 }),
  S('7hills', 'Amman', 'The Eighth Hill', 'Jump over the pad in the middle', { over: 'deck0' }),
  S('eastcoast', 'Singapore', 'Changi Departure', 'Jump across a corner of the deep bowl', { over: 'pool0', min: 3 }),
  S('komazawa', 'Tokyo', 'Sixty-Four', 'Jump over the long bank', { over: 'ramp3' }),
  S('monster', 'Sydney', 'Monster Hip', 'Off the top, over the ramp and onto the quarter', { from: 'block1', to: 'rim0', over: 'ramp3', min: 0.5 }),
  S('bondi', 'Bondi Beach', 'Icebergs', 'Out of the waves and into the deep bowl', { from: 'pool1', to: 'pool0', min: 4 }),
  S('maroubra', 'Maroubra', 'Mahon Pool', 'Jump across the waist of the bowl', { over: 'pool0', min: 3 }),
  S('riverslide', 'Melbourne', 'Yarra Crossing', 'Jump over the long ledge', { over: 'block8', min: 0.3 }),
  S('vicpark', 'Auckland', 'Harbour Bridge', 'Jump across an arm of the bowls', { over: 'pool1', min: 3 }),
  S('wanaka', 'Wanaka', 'That Wanaka Tree', 'Jump across the waist of the clover bowl', { over: 'pool0', min: 3 }),
  S('reyes', 'Santiago', 'Mapocho', 'Jump clean across the snake run', { over: 'pool0', min: 3 }),
];
export const TOTAL = STOPS.length;
export const stopOf = (id) => STOPS.find((q) => q.id === id) || null;

/** The parts of a traced park where they lie in its frame: at(x, z): the name of the highest one there, or 'flat'; grinds(rail): whose rail it is. */
export function partsOf(T) {
  const n = {}, all = T.parts.map((q) => { const k = Object.keys(q)[0], i = (n[k] = (n[k] ?? -1) + 1), b = buildTraced({ ...T, paint: [], parts: [q] }); return { name: k + i, features: b.features, rails: b.rails }; });
  const at = (x, z) => { let name = 'flat', top = -Infinity; for (const p of all) for (const f of p.features) { const h = featureHeight(f, x, z); if (Number.isFinite(h) && Math.abs(h) > 0.02 && h > top) { top = h; name = p.name; } } return name; };
  return { at, all, has: (name) => all.some((p) => p.name === name) };
}
const STEP = 0.1;
/** How much of a part lies under the straight way from a to b, in meters */
export function under(P, name, a, b) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(d / STEP)); let k = 0; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; if (P.at(a.x + (b.x - a.x) * u, a.z + (b.z - a.z) * u) === name) k++; } return (k / n) * d; }
// on that part, or within a board's length of it: you pop at its very edge
const PAD = 0.35, on = (P, name, p) => [[0, 0], [PAD, 0], [-PAD, 0], [0, PAD], [0, -PAD]].some(([x, z]) => P.at(p.x + x, p.z + z) === name);
/** Was that jump, from a to b ({ x, y, z }), the one this stop asks for? */
export function cleared(q, P, a, b) {
  if (q.high && !(a.y >= q.high)) return false;
  const d = Math.hypot(b.x - a.x, b.z - a.z); if (d < q.min || (q.from && !(on(P, q.from, a) && on(P, q.to, b)))) return false;
  return !q.over || (P.at(b.x, b.z) !== q.over && (!!q.from || P.at(a.x, a.z) !== q.over) && under(P, q.over, a, b) >= q.min);
}
/** The jump to make in the park you are at, or null: { q, hit(a, b), line(L), from(R) }; line and run-up are in the tracing's meters */
export function tourAt(id, frame) {
  const q = stopOf(id), T = q && frame && tracedAt(frame); if (!T || T.id !== id) return null; let P = null;
  const put = ([x, y, z]) => { const p = T.put(x, z); return [p.x, y, p.z]; };
  return { q, hit: (a, b) => cleared(q, P || (P = partsOf(T)), a, b), line: (l) => [...put(l), ...put(l.slice(3, 6)), l[6]], from: (r) => ({ ...T.put(r.x, r.z), yaw: r.yaw - T.turn, speed: r.speed }) };
}

const DAY = /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
/** Two passports are one: every stamp either has, with its first day */
export function joined(a = {}, b = {}) { const out = {}, ok = (d) => (typeof d === 'string' && DAY.test(d) ? d : ''); for (const { id } of STOPS) { const x = ok((a || {})[id]), y = ok((b || {})[id]); if (x || y) out[id] = !x ? y : !y ? x : x < y ? x : y; } return out; }
/** What is in the passport: { got, total, next: the first stop without a stamp, or null, day(id) } */
export function standing(have) { const d = joined(have); return { got: Object.keys(d).length, total: TOTAL, next: STOPS.find((q) => !d[q.id]) || null, day: (id) => d[id] || '' }; }
