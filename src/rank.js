// Where you stand on a park's board, for the "Last session" recap card (Dec 18 2026).
// rows = parkBoard() output: best first, one row per skater, `you` marks yours (top 10 online).
// myBest = your best banked line at this park (this device), 0 if none.
import { fmt } from './tricks.js';

const ordinal = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };

// A park's board has two lists: this week's and all time. The week is the same for everybody: from Monday 00:00 UTC.
const DAY = 86400000;
export function weekStart(now = Date.now()) { const d = Math.floor(now / DAY); return (d - (d + 3) % 7) * DAY; }      // (day 0 was a Thursday)
/** "new week in 3 days" / "... in 5 hours": whole days and hours, never more than is left */
export function weekLeft(now = Date.now()) {
  const h = (weekStart(now) + 7 * DAY - now) / 3600000, n = h >= 24 ? Math.floor(h / 24) : Math.floor(h), w = h >= 24 ? 'day' : 'hour';
  return n < 1 ? 'A new week starts within the hour' : `A new week starts in ${n} ${w}${n === 1 ? '' : 's'}`;
}
/** What it takes to lead this week */
export function weekText(rows, now = Date.now()) {
  const top = rows[0], lead = !top ? 'Nobody has posted here this week: first place is free.' : top.you ? 'First place is yours so far.' : `${fmt(top.value + 1)} takes first place.`;
  return `${lead} ${weekLeft(now)}.`;
}

export function parkRank(rows, myBest = 0, size = 10) {
  if (!Array.isArray(rows) || !rows.length) return null;
  const i = rows.findIndex((r) => r.you);
  if (i >= 0) {
    if (rows.length < 2) return null; // only you on the board (or kept on this device): nothing to compare
    if (i === 0) return { rank: 1, text: `1st of ${rows.length} on the park board` };
    return { rank: i + 1, text: `${ordinal(i + 1)} of ${rows.length} on the park board · ${fmt(rows[i - 1].value - rows[i].value + 1)} to pass ${rows[i - 1].name}` };
  }
  if (myBest > 0 && rows.length >= size) {
    const need = rows[size - 1].value - myBest + 1;
    if (need > 0) return { rank: 0, text: `${fmt(need)} off the top ${size} here` };
  }
  return null;
}
