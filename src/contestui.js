// The Opens as you see them: the card on the menu, the list of contests with your medals, the judges' marks while you skate, and the card after
// each run. HTML from our own names and numbers only; main.js puts it in the page. Styles: index.html (.op-).
import { JUDGES, RUNS, SECS, dropped, fieldOf, nameOf, nth, verdict } from './contest.js';
import { STOPS } from './tour.js';

const one = (n) => n.toFixed(1), medal = (p, none = '') => (p >= 1 && p <= 3 ? `<span class="op-m op-m${p}" role="img" aria-label="${['Gold', 'Silver', 'Bronze'][p - 1]}">${p}</span>` : none);
/** The card on the menu. S: standing(...) */
export function openCard(S) {
  const have = S.medals ? `${S.medals} of ${S.total} medals${S.golds ? `, ${S.golds} gold` : ''}` : `Five judges, ${RUNS} runs of ${SECS} seconds, seven rivals`;
  return `<h2>The Opens</h2><div class="meta">${have}</div><div class="row">${S.next ? `<button class="btn go" data-open="${S.next}">${nameOf(S.next)}</button>` : ''}<button class="btn" data-opens>All contests</button></div>`;
}
export function openList(S) {
  return `<div class="cstops">${STOPS.map((q) => { const v = S.at(q.id), F = fieldOf(q.id); return `<button class="spot" data-open="${q.id}"><h3>${nameOf(q.id)}</h3>${v ? medal(v[0], `<span class="op-p">${nth(v[0])}</span>`) : ''}<p>${v ? `Best run ${one(v[1])}` : 'Not skated yet'} · to beat: ${F[0].name}, ${F[1].name}</p></button>`; }).join('')}</div>`;
}
/** The timer at the top: { text, cls } */
export function openClock(R) { return R.left <= 0 ? { text: R.over ? '0.0' : 'Land it!', cls: 'ot-zero' } : { text: (Math.ceil(R.left * 10 - 1e-6) / 10).toFixed(1), cls: R.left < 5 ? 'ot-low' : '' }; }
const bar = (j, m) => `<li class="op-j"><span>${j.eye}</span><i><b style="width:${Math.round(m)}%"></b></i><em>${Math.round(m)}</em></li>`;
/** The lines under it while you skate */
export function openLines(O) {
  const L = O.lead, mine = O.best; return `<li class="stars-h">Run ${Math.min(RUNS, O.n + 1)} of ${RUNS}${mine ? ` · your best ${one(mine)}` : ''}</li>${O.n ? `<li class="op-l"><span>To beat: ${L.name}, ${one(L.best)}</span></li>` : ''}${JUDGES.map((j, i) => bar(j, O.run.marks[i])).join('')}`;
}
export const openMini = (O) => `Run ${Math.min(RUNS, O.n + 1)}/${RUNS} <i>${one(O.run.score)}</i>`;
/** The card after a run: what each judge gave, what they say, and how the eight stand. had: [place, score] before this contest, or null */
export function openResult(O, had = null) {
  const run = O.run, M = run.marks, off = dropped(M), T = O.table, p = O.place, last = O.done;
  const head = last ? `<div class="op-end">${medal(p)}<b>${p === 1 ? `You won the ${nameOf(O.id)}` : p <= 3 ? `${nth(p)} place, and a medal` : `${nth(p)} of ${T.length}`}</b></div>` : '';
  const judges = `<ul class="op-judges">${JUDGES.map((j, i) => `<li class="${off.includes(i) ? 'off' : ''}"><b>${one(M[i])}</b><span>${j.name}</span><small>${j.eye}</small></li>`).join('')}</ul>`;
  const rows = `<ol class="op-table">${T.map((q) => `<li class="${q.you ? 'you' : ''}"><em>${q.place}</em><span>${q.you ? 'You' : q.name}</span><small>${q.runs.map((v) => (v === q.best ? `<b>${one(v)}</b>` : one(v))).join('<i></i>')}</small></li>`).join('')}</ol>`;
  const more = last && had && had[0] < p ? ` Your ${nth(had[0])} place here stays yours.` : last && had && p < had[0] ? ` ${nth(had[0])} place before, ${nth(p)} now.` : '';
  return `${head}${judges}<p class="ot-say">${verdict(run)}${more}</p>${rows}`;
}
