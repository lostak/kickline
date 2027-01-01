// The Circuit as you see it: its card on the menu, the list of every stop, and the card after a run. HTML from
// numbers only; main.js puts it in the page. Styles: index.html (.daily, .goals, .cstops).
import { stopAt, TOTAL, LAPS } from './circuit.js';
import { fmt } from './tricks.js';

export const starRow = (n) => `<span class="cstar" role="img" aria-label="${n} of 3 stars">${'★'.repeat(n)}${'☆'.repeat(3 - n)}</span>`;
export const goalsHTML = (goals, done = {}) => `<ul class="goals">${goals.map((g) => `<li class="${done[g.id] ? 'ok' : ''}"><span title="${g.label}">${g.label}</span></li>`).join('')}</ul>`;
const ticked = (ids) => Object.fromEntries((ids || []).map((id) => [id, true]));

// S: standing(stars) · mine(n): the goals you have at stop n
export function cardHTML(S, mine) {
  const all = `${S.stars} of ${S.max} ★`;
  if (!S.next) return `<h2>The Circuit</h2><div class="meta">Every star is yours: ${all}</div><div class="row"><button class="btn" data-stops>All stops</button></div>`;
  const c = stopAt(S.next);
  return `<h2>The Circuit</h2><div class="meta">Stop ${c.stop} of ${TOTAL}: ${c.spotName}${S.stars ? ` · ${all}` : ''}</div>${goalsHTML(c.goals, ticked(mine(c.stop)))}<div class="row"><button class="btn go" data-stop="${c.stop}">Skate stop ${c.stop}</button><button class="btn" data-stops>All stops</button></div>`;
}
export function listHTML(S, best = () => 0) {
  const per = TOTAL / LAPS; let out = '';
  for (let lap = 1; lap <= LAPS; lap++) {
    const from = (lap - 1) * per + 1; out += `<div class="sec">Lap ${lap}</div><div class="cstops">`;
    for (let n = from; n < from + per; n++) {
      const c = stopAt(n), open = n <= S.open, b = best(n);
      out += `<button class="spot" data-stop="${n}"${open ? '' : ' disabled'}><h3>${n}. ${c.spotName}</h3>${open ? starRow(S.at(n)) : '<span class="cstar">Locked</span>'}<p>${c.goals.map((g) => g.label).join(' · ')}${b ? ` · best ${fmt(b)}` : ''}</p></button>`;
    }
    out += '</div>';
  }
  return out;
}
// after a run. had / has: your stars there before and after; next: the next stop, if it is open
export function resultText({ had, has, next }) {
  const won = has - had;
  if (won > 0) return `${won === 1 ? 'One more star' : `${won} more stars`}${has === 3 ? ': all three are yours' : ''}.${!had && next ? ` Stop ${next} is open.` : ''}`;
  if (has === 3) return 'All three stars are already yours.';
  return has ? 'No new stars this time. The ones you have stay yours.' : 'No stars yet. One is enough to open the next stop.';
}
