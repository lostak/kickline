// Where you stand on a park's board, for the "Last session" recap card (Dec 18 2026).
// rows = parkBoard() output: best first, one row per skater, `you` marks yours (top 10 online).
// myBest = your best banked line at this park (this device), 0 if none.
import { fmt } from './tricks.js';

const ordinal = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };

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
