// The time of the year in the trees of a real place: when they come into leaf there, when they turn and when they stand bare. All real parks
// were in high summer all year, a street in Denver in January as green as one in June. Pure (tests/season.accuracy.test.js); render.js colors
// the crowns by it, and bare.js draws the bare ones.
//
// The days go by how far from the equator it is (a little under two days a degree), and by the land: away from the west
// coast North America has longer winters than Europe as far north. A rule of thumb, held to within two weeks and a half of when it happens about in a dozen cities.
export const YEAR = 365.25, TROPIC = 23.5;
/** Day of the year, 1 to 366, on a calendar where the seasons are those of the north (half a year off in the south) */
export function seasonDay(date, lat) {
  const day = Math.floor((Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - Date.UTC(date.getUTCFullYear(), 0, 1)) / 864e5) + 1;
  return lat < 0 ? ((day + 182) % 365) + 1 : day;
}
/** When a typical street tree is in full leaf, and when its color is at its best (days as above), or null where trees have no such year. */
export function treeYear(lat, lon) {
  const a = Math.abs(lat); if (a < TROPIC) return null;
  const cold = lat > 33 && lon > -115 && lon < -50 ? 18 : (lat > 44 && lon > 25) || (lat > 36 && lon > 60 && lon < 130) ? 8 : 0;      // (the inside of a continent)
  return { leaf: 80 + (a - 35) * 1.7 + cold, turn: 335 - (a - 35) * 1.9 - cold };
}
export const OPENS = 24, TURNS = 22, FALLS = 13;      // days: from the first leaves to the deep green of summer; from the first yellow to the best color; from there to bare
// how each build of tree keeps its year: days it is late in autumn, and its color then [hue, saturation, lightness]; ever: always green
const OWN = {
  round: { late: 0, to: [[0.035, 0.68, 0.27], [0.085, 0.72, 0.33], [0.005, 0.6, 0.24]] },       // maple, lime, horse chestnut
  oak: { late: 9, to: [[0.055, 0.45, 0.2], [0.03, 0.48, 0.19]], keeps: 0.4 }, vase: { late: 0, to: [[0.105, 0.55, 0.29], [0.06, 0.52, 0.25]] },
  plane: { late: 8, to: [[0.1, 0.45, 0.28], [0.085, 0.42, 0.24]] }, slim: { late: -6, to: [[0.13, 0.7, 0.36]] }, column: { late: 2, to: [[0.137, 0.8, 0.4]] },
  light: { late: -7, to: [[0.128, 0.68, 0.36], [0.115, 0.62, 0.32]] }, small: { late: -3, to: [[0.01, 0.55, 0.22], [0.05, 0.6, 0.28]], flowers: 1 },
  spread: { ever: true }, gum: { ever: true }, olive: { ever: true }, bloom: { ever: true },
};
export const FLOWERS = [-13, 6], JACARANDA = [125, 175];      // days from its leaves: a cherry flowers before it has any; days of the year: a jacaranda's weeks in purple
/**
 * The state of one tree: { at, k, to }. at: 'green', 'fresh' (young leaves, k 1 to 0), 'turn' (k 0 to 1, to: its color), 'bare', 'flower' (k: which color of flowers,
 * 0..1) or 'dead' (brown leaves kept all winter, as many oaks do). y: treeYear; day: seasonDay; u, v: two numbers 0..1 of its own, so that a street doesn't turn in one night
 */
export function treeState(y, day, habit = 'round', u = 0.5, v = 0.5) {
  const own = OWN[habit] || OWN.round; if (habit === 'bloom' && day >= JACARANDA[0] + (u - 0.5) * 16 && day <= JACARANDA[1] + (u - 0.5) * 16) return { at: 'flower', k: v, purple: true };
  if (!y || own.ever) return { at: 'green' };
  const leaf = y.leaf + (u - 0.5) * 12, turn = y.turn + own.late + (u - 0.5) * 20, to = own.to[Math.min(own.to.length - 1, Math.floor(v * own.to.length))];
  const since = day - leaf, late = (day < 60 && turn + FALLS > YEAR ? day + YEAR : day) - turn;      // (in the south of Europe the last leaves fall in January)
  if (own.flowers && since >= FLOWERS[0] && since <= FLOWERS[1]) return { at: 'flower', k: v };
  if (late >= FALLS || since < 0) return late < FALLS && late >= -TURNS ? { at: 'turn', k: Math.min(1, (late + TURNS) / TURNS), to } : own.keeps && v < own.keeps ? { at: 'dead', to } : { at: 'bare' };
  if (late >= -TURNS) return { at: 'turn', k: Math.min(1, (late + TURNS) / TURNS), to };
  return since < OPENS ? { at: 'fresh', k: 1 - since / OPENS } : { at: 'green' };
}
/** The color of its crown: green: [h, s, l] as it is in summer -> [h, s, l] now */
export function crownColor(state, [h, s, l], u = 0.5) {
  const mix = (a, b, k) => a + (b - a) * k, all = (to, k) => [mix(h, to[0], k), mix(s, to[1], k), mix(l, to[2], k)];
  if (state.at === 'fresh') return all([0.225, 0.47, 0.31], state.k * 0.85);
  if (state.at === 'turn') return all([state.to[0] + (u - 0.5) * 0.02, state.to[1], state.to[2] * (0.92 + 0.16 * u)], state.k ** 1.3);
  if (state.at === 'dead') return [0.07 + u * 0.015, 0.34, 0.2 + u * 0.03];
  if (state.at === 'flower') return state.purple ? [0.722 + u * 0.025, 0.42 + state.k * 0.12, 0.31 + u * 0.06] : state.k < 0.5 ? [0.94, 0.5, 0.66 + u * 0.08] : [0.1, 0.18, 0.76 + u * 0.07];
  return [h, s, l];
}
/** How much of a lawn's green is gone: 0 none .. 1 straw. Where the winter freezes hard, and in Japan and Korea, whose lawns sleep till spring; a little in the rest of Europe; on the west coast of America winter is the green season */
export function lawnSleep(date, lat, lon) {
  const y = treeYear(lat, lon); if (!y) return 0; const day = seasonDay(date, lat), hard = lat > 33 && lon > -115 && lon < -50 ? 0.85 : lat > 30 && lon > 100 && lon < 146 ? 0.85 : lat > 25 && lat <= 33 && lon > -115 && lon < -80 ? 0.6 : lat > 46 && lon > -12 && lon < 60 ? 0.25 : 0;
  const ramp = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, d = day < 183 ? day + 365 : day; return hard * ramp(y.turn + 8, y.turn + 40, d) * ramp(y.leaf + 367, y.leaf + 338, d);
}
/** For a place and a moment: (habit, u, v) -> treeState, or null where it is always summer */
export function seasonsAt(date, lat, lon) { const y = treeYear(lat, lon), day = seasonDay(date, lat); return (habit, u, v) => treeState(y, day, habit, u, v); }
