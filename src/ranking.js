// The world ranking over the Opens (contest.js), and the Final. Every Open gives points by place, and your ten best count, as on a real tour. The ten
// locals skate the whole tour, so you start at the bottom and climb; where you beat them, they lose the points of that place. The best eight skate the
// Final: every month in another city, with the best seven of the others. Needs no network and keeps nothing but your places (progress.js `opens`,
// `finals`). Pure: main.js starts it, contestui.js shows it; tests/ranking.accuracy.test.js.
import { FIELD, Open, dice, fieldOf, nth, rivalRun, standing } from './contest.js';
import { RIVALS } from './rivals.js';
import { STOPS, stopOf } from './tour.js';

export const POINTS = [100, 80, 65, 55, 45, 36, 28, 20], COUNT = 10;      // by place; how many of your Opens count
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// How the seven others came in at a park this year, best first: the same for everybody, every time
const seasons = new Map();
function seasonOf(id) {
  if (!seasons.has(id)) { const d = dice('season ' + id); seasons.set(id, fieldOf(id).map((q) => ({ id: q.id, v: Math.max(rivalRun(q, d), rivalRun(q, d), rivalRun(q, d)) })).sort((a, b) => b.v - a.v).map((q) => q.id)); }
  return seasons.get(id);
}
/** The ranking, best first: [{ id, name, color, you, points, opens, place }]. have: your places ({ park: [place, score] }) */
export function rankingOf(have) {
  const S = standing(have), got = new Map([['you', []], ...RIVALS.map((r) => [r.id, []])]);
  for (const { id } of STOPS) { const mine = S.at(id), p = mine ? mine[0] : 0; let n = 1; if (p) got.get('you').push(POINTS[p - 1]); for (const q of seasonOf(id)) { if (n === p) n++; if (n <= FIELD) got.get(q).push(POINTS[n - 1]); n++; } }
  const sum = (a) => a.sort((x, y) => y - x).slice(0, COUNT).reduce((n, v) => n + v, 0), row = (id, r) => ({ id, name: r ? r.name : 'You', color: r ? r.color : '', you: !r, opens: got.get(id).length, points: sum(got.get(id)) });
  return [row('you'), ...RIVALS.map((r) => row(r.id, r))].sort((a, b) => b.points - a.points || (b.you ? 1 : 0) - (a.you ? 1 : 0)).map((q, i) => ({ ...q, place: i + 1 }));
}
export const rankOf = (have) => rankingOf(have).find((q) => q.you).place;

// ---------- the Final ----------
/** The month a day is in, as the Final keeps it: '2027-01' */
export const monthOf = (day) => (/^\d{4}-(0[1-9]|1[0-2])-\d\d$/.test(day) ? day.slice(0, 7) : '');
/** Where it is that month: every park once before one comes back */
export function finalAt(month) { const [y, m] = month.split('-').map(Number), L = STOPS.length; let k = 11; while (gcd(k, L) > 1) k++; return STOPS[((((y - 2027) * 12 + m - 1) * k + 3) % L + L) % L].id; }
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
export const monthName = (month) => MONTHS[+month.slice(5) - 1] || '';
export const finalName = (month) => `${monthName(month)} Final`;
export const LEAD = 76, DROP = 1.9;      // what the best of the others usually gets there, and each after them so much less: nobody weak is left
/** The seven others: the best of the ranking, without you */
export const finalists = (have) => rankingOf(have).filter((q) => !q.you).slice(0, FIELD - 1).map((q, i) => ({ id: q.id, name: q.name, color: q.color, mean: Math.round((LEAD - DROP * i) * 10) / 10, sure: RIVALS.find((r) => r.id === q.id).sure }));
/** What the cards say. have: your Opens; finals: { month: [place, score] }; day: today. -> { month, park, city, name, rows, place, points, in, need, mine, titles } */
export function finalNow(have, finals, day) {
  const rows = rankingOf(have), me = rows.find((q) => q.you), month = monthOf(day), park = month ? finalAt(month) : '', F = joinedFinals(finals), last = rows[FIELD - 1];
  return { month, park, city: park ? stopOf(park).place : '', name: month ? finalName(month) : '', rows, place: me.place, points: me.points, in: me.place <= FIELD, need: Math.max(0, last.points - me.points), mine: F[month] || null, titles: titlesOf(F) };
}
/** The Final as a contest: an Open with other rivals and another name */
export class Final extends Open {
  constructor(month, have, rnd = Math.random) { super(finalAt(month), rnd); this.month = month; this.title = finalName(month); this.all = [this.all[0], ...finalists(have).map((q) => ({ ...q, runs: [] }))]; }
}
const clean = (v) => (Array.isArray(v) && v[0] >= 1 && v[0] <= FIELD && v[1] >= 0 && v[1] <= 100 ? [Math.round(v[0]), Math.round(v[1] * 10) / 10] : null);
export function joinedFinals(a = {}, b = {}) {
  const out = {}; for (const src of [a || {}, b || {}]) for (const k of Object.keys(src).sort().slice(-240)) { const v = /^\d{4}-(0[1-9]|1[0-2])$/.test(k) && clean(src[k]), w = out[k]; if (v) out[k] = w ? [Math.min(v[0], w[0]), Math.max(v[1], w[1])] : v; } return out;
}
export const titlesOf = (finals) => Object.values(finals || {}).filter((v) => v[0] === 1).length;
/** After an Open: what it did to your place in the world, or '' */
export const climbed = (was, now) => (now < was ? `That makes you ${nth(now)} in the world${now <= FIELD && was > FIELD ? ', and you are in the Final' : ''}.` : '');
