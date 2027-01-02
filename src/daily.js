// Daily session: one spot, three goals, same for everyone on a given date. Pure module.
import { fmt } from './tricks.js';
import { rng } from './rng.js';
export { rng };

export const EPOCH = Date.UTC(2026, 11, 1);   // Daily #1 = 1 Dec 2026
export const SESSION_SECONDS = 90;

export function dayKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function dayNumber(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - EPOCH) / 86400000) + 1;
}


// Goals any park can give you (every generated park has a ledge or rail and room to flip).
const GENERIC_GOALS = ['Kickflip', 'Heelflip', 'Hardflip', 'Tre Flip', 'Varial Kickflip', 'Pop Shove-it', 'Manual', 'Grind', 'Slide', '180 Kickflip', 'Impossible', 'Melon Grab'];

const LABELS = { Grind: 'Land any grind', Slide: 'Land any slide', Grab: 'Land any grab', 'Hill Bomb': 'Bomb a hill' };
const GRABBED = /\b(indy|melon|stalefish|method|japan|christ air)\b/;
export const trickLabel = (t) => LABELS[t] || `Land ${/^[AEIO]/.test(t) ? 'an' : 'a'} ${t}`;
const TRICK_GOALS = {
  'harbor-plaza': ['Kickflip', 'Heelflip', 'Boardslide', '5-0 Grind', '180 Kickflip', '50-50 Grind', 'Smith Grind'],
  'moon-bowl': ['Coping 50-50', 'Air 180', 'Indy Air', 'Coping Slide'],
  'mega-ramp': ['360 Kickflip', '540', 'Varial Kickflip', 'Double Kickflip', 'Indy Air'],
  'mini-ramp': ['Coping 50-50', 'Coping Slide', 'Air 180', 'Indy Air'],
  'skyway-bomb': ['50-50 Grind', 'Boardslide', '360', 'Kickflip Indy', 'Hill Bomb'],
  'city:fogline': ['Hill Bomb'],
  'spillway': ['180 Heelflip', 'Kickflip', 'Indy Grab', '360 Shove-it', 'Hardflip'],
};

export function dailyChallenge(key, spots) {
  const n = dayNumber(key);
  const r = rng(n * 2654435761);
  const spot = spots[Math.floor(r() * spots.length)];
  const pool = TRICK_GOALS[spot.id] || GENERIC_GOALS;
  const trick = pool[Math.floor(r() * pool.length)];
  const target = Math.round(((spot.target || 8000) * (0.8 + r() * 0.5)) / 500) * 500;
  const combo = 3 + Math.floor(r() * 3);
  return {
    key, number: n, spotId: spot.id, spotName: spot.name,
    goals: [
      { id: 'score', type: 'score', n: target, label: `Score ${fmt(target)}` },
      { id: 'trick', type: 'trick', name: trick, label: trickLabel(trick) },
      { id: 'combo', type: 'combo', n: combo, label: `Land a ${combo}-trick combo` },
    ],
  };
}

// Park goals: three permanent goals for any park, the same for everyone, earned once each (a star).
export function hashKey(k) { let h = 2166136261; for (const c of String(k)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function parkGoals(key, target = 6000, poolKey = key) {
  const r = rng(hashKey(key));
  const pool = TRICK_GOALS[poolKey] || GENERIC_GOALS;
  const trick = pool[Math.floor(r() * pool.length)];
  const score = Math.max(2000, Math.round((target * (1.2 + r() * 0.6)) / 500) * 500);
  const n = 4 + Math.floor(r() * 4);
  return {
    key,
    goals: [
      { id: 'score', type: 'score', n: score, label: `Score ${fmt(score)} in one session` },
      { id: 'trick', type: 'trick', name: trick, label: trickLabel(trick) },
      { id: 'combo', type: 'combo', n, label: `Land a ${n}-trick combo` },
    ],
  };
}

// Update goal completion from a game event. Returns ids newly completed.
export function checkGoals(ch, done, ev, totalScore) {
  const fresh = [];
  for (const g of ch.goals) {
    if (done[g.id]) continue;
    let ok = false;
    if (g.type === 'score') ok = totalScore >= g.n;
    if (g.type === 'trick' && ev && ev.kind === 'trick') ok = trickMatches(ev.name, g.name, ev.spin);
    if (g.type === 'combo' && ev && ev.kind === 'bank') ok = ev.count >= g.n;
    if (ok) { done[g.id] = true; fresh.push(g.id); }
  }
  return fresh;
}

// "360 Kickflip Indy" satisfies "360 Kickflip"; "Kickflip" is satisfied by any trick containing a kickflip.
// spin: the landed trick's spin in degrees, so a Half Cab (a fakie 180) counts for "Land a 180"
export function trickMatches(landed, goal, spin) {
  const a = ' ' + landed.toLowerCase() + ' ', g = goal.toLowerCase();
  const sm = g.match(/^(\d+)\s*(.*)$/);
  if (sm && spin === +sm[1] && (!sm[2] || a.includes(' ' + sm[2]))) return true;
  if (/^\d/.test(g)) return a.includes(' ' + g + ' ') || a.startsWith(' ' + g + ' ');
  if (g === 'grind') return /grind|50-50|5-0/.test(a);
  if (g === 'slide') return /slide/.test(a);
  if (g === 'grab') return GRABBED.test(a);
  return a.includes(' ' + g + ' ') || a.includes(' ' + g);
}

export function shareText(ch, result) {
  const marks = ch.goals.map((g) => (result.done[g.id] ? '■' : '□')).join('');
  const lines = [
    `Kickline ${result.app ? 'Offline ' : ''}Daily #${ch.number} · ${ch.spotName}`,
    `${fmt(result.score)} pts ${marks}`,
  ];
  if (result.bestCombo) lines.push(`Best combo: ${result.bestCombo.label} (${fmt(result.bestCombo.value)})`);
  if (result.streak > 1) lines.push(`${result.streak}-day streak`);
  return lines.join('\n');
}

// Streak = consecutive days with a finished daily, ending today or yesterday.
export function streak(history, todayKey) {
  let n = 0;
  let k = todayKey;
  if (!history[k]) k = shiftKey(k, -1);
  while (history[k]) { n++; k = shiftKey(k, -1); }
  return n;
}

// The days you played, as your progress keeps them and every device of yours has them: { number of the Daily: 8 and the goals done, score 1, trick 2, combo 4 }
const IDS = ['score', 'trick', 'combo'], KEPT = 400;
export const dayMark = (done = {}) => 8 | IDS.reduce((m, id, i) => m | (done[id] ? 1 << i : 0), 0);
/** What either has of each day, the newest 400 */
export function joinedDays(a, b) {
  const all = new Map(); for (const d of [a, b]) for (const [n, m] of Object.entries(d && typeof d === 'object' ? d : {})) if (/^[1-9]\d{0,5}$/.test(n) && Number.isInteger(m) && m >= 8 && m < 16) all.set(+n, all.get(+n) | m);
  return Object.fromEntries([...all].sort((x, y) => y[0] - x[0]).slice(0, KEPT));
}
/** As the streak and the week read them: { '2027-01-04': { done: { score: true } } } */
export const daysDone = (days) => Object.fromEntries(Object.entries(joinedDays(days)).map(([n, m]) => [new Date(EPOCH + (n - 1) * 86400000).toISOString().slice(0, 10), { done: Object.fromEntries(IDS.filter((id, i) => m >> i & 1).map((id) => [id, true])) }]));
/** The most days running there ever were */
export function longestRun(days) { let best = 0, run = 0, last = -9; for (const n of Object.keys(joinedDays(days)).map(Number).sort((x, y) => x - y)) { run = n === last + 1 ? run + 1 : 1; last = n; best = Math.max(best, run); } return best; }

/** The week a day is in, Monday first: [{ key, day: 'M', n: goals done of 3 (null: not played), today, to: still to come }] */
export function weekOf(history, todayKey) {
  const [y, m, d] = todayKey.split('-').map(Number), back = (new Date(y, m - 1, d).getDay() + 6) % 7;
  return [...'MTWTFSS'].map((day, i) => { const key = shiftKey(todayKey, i - back), h = (history || {})[key]; return { key, day, n: h ? Math.min(3, Object.values(h.done || {}).filter(Boolean).length) : null, today: i === back, to: i > back }; });
}
export const weekHTML = (history, todayKey) => {
  const W = weekOf(history, todayKey), n = W.filter((q) => q.n !== null).length;
  return `<div class="wk" role="img" aria-label="This week: ${n} of 7 days played, ${W.reduce((a, q) => a + (q.n || 0), 0)} goals done">${W.map((q) => `<span class="${q.today ? 'now ' : ''}${q.to ? 'to ' : ''}${q.n === null ? '' : 'got'}"><b>${q.day}</b><em>${[0, 1, 2].map((i) => `<i${q.n > i ? ' class="on"' : ''}></i>`).join('')}</em></span>`).join('')}</div>`;
};

export function shiftKey(key, days) {
  const [y, m, d] = key.split('-').map(Number);
  const t = new Date(y, m - 1, d + days);
  return dayKey(t);
}
