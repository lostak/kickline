// The Opens as you see them: the card on the menu, the list of contests with your medals, the judges' marks while you skate, and the card after
// each run. HTML from our own names and numbers only; main.js puts it in the page. Styles: index.html (.op-).
import { CITY, FIELD, JUDGES, RUNS, SECS, dropped, fieldOf, nameOf, nth, verdict } from './contest.js';
import { COUNT, POINTS } from './ranking.js';
import { STOPS } from './tour.js';

const one = (n) => n.toFixed(1), medal = (p, none = '') => (p >= 1 && p <= 3 ? `<span class="op-m op-m${p}" role="img" aria-label="${['Gold', 'Silver', 'Bronze'][p - 1]}">${p}</span>` : none);
/** The card on the menu. S: standing(...); F: finalNow(...) (ranking.js) */
export function openCard(S, F = null) {
  const C = S.city, town = C.medals ? `City Series ${C.medals} of ${C.total}${C.golds ? `, ${C.golds} gold` : ''}` : '', have = town && !S.medals ? `${town}. The World Tour is waiting` : S.medals ? `${S.medals} of ${S.total} medals${S.golds ? `, ${S.golds} gold` : ''}${F ? ` · ${nth(F.place)} in the world` : ''}${town ? ` · ${town}` : ''}` : `Five judges, ${RUNS} runs of ${SECS} seconds, seven rivals`;
  const fin = F && F.in && !F.mine; return `<h2>The Opens</h2><div class="meta">${have}${fin ? `. You are in the ${F.name}, in ${F.city}` : ''}</div><div class="row">${fin ? `<button class="btn go" data-final>Skate the Final</button>` : S.offer ? `<button class="btn go" data-open="${S.offer}">${nameOf(S.offer)}</button>` : ''}<button class="btn" data-opens>All contests</button></div>`;
}
/** The world ranking, and the Final under it. F: finalNow(...) */
export function rankTable(F) {
  const rows = F.rows.map((q) => `<li class="${q.you ? 'you' : ''}${q.place === FIELD ? ' cut' : ''}"><em>${q.place}</em><span>${q.name}</span><small>${q.points}</small></li>`).join('');
  const how = F.in ? (F.mine ? `You came ${nth(F.mine[0])} with ${one(F.mine[1])}. Skate it again until the month is over.` : `You are ${nth(F.place)}, so you are in.`) : `The best eight skate it. ${F.points ? `You need ${F.need} more point${F.need === 1 ? '' : 's'}.` : 'Skate an Open of the World Tour to get on the board.'}`;
  return `${F.month ? `<div class="op-fin"><div><h3>${F.name}</h3><p>In ${F.city}. ${how}</p></div>${F.in ? `<button class="btn go" data-final>Skate the Final</button>` : ''}</div>` : ''}<details class="op-box"><summary><b>World ranking</b><span>${nth(F.place)} of ${F.rows.length} · ${F.points} points</span></summary><p class="meta">Points by place at every Open: ${POINTS[0]} for a win, ${POINTS[FIELD - 1]} for ${nth(FIELD)}. Your best ${COUNT} count.</p><ol class="op-table op-rank">${rows}</ol></details>`;
}
const stops = (S, ids) => `<div class="cstops">${ids.map((id) => { const v = S.at(id), F = fieldOf(id); return `<button class="spot" data-open="${id}"><h3>${nameOf(id)}</h3>${v ? medal(v[0], `<span class="op-p">${nth(v[0])}</span>`) : ''}<p>${v ? `Best run ${one(v[1])}` : 'Not skated yet'} · to beat: ${F[0].name}, ${F[1].name}</p></button>`; }).join('')}</div>`;
const part = (name, S, says, list) => `<div class="op-part"><h3>${name}</h3><span>${S.medals} of ${S.total} medals</span><p class="meta">${says}</p></div>${list}`;
export function openList(S) {
  return part('City Series', S.city, 'The eleven parks of Kickline City. The field is easier here, so it is the place to start.', stops(S, CITY)) + part('World Tour', S, 'The real parks. These count for the world ranking.', stops(S, STOPS.map((q) => q.id)));
}
/** The timer at the top: { text, cls } */
export function openClock(R) { return R.left <= 0 ? { text: R.over ? '0.0' : 'Land it!', cls: 'ot-zero' } : { text: (Math.ceil(R.left * 10 - 1e-6) / 10).toFixed(1), cls: R.left < 5 ? 'ot-low' : '' }; }
const bar = (j, m) => `<li class="op-j"><span>${j.eye}</span><i><b style="width:${Math.round(m)}%"></b></i><em>${Math.round(m)}</em></li>`;
/** The lines under it while you skate */
export function openLines(O) {
  const L = O.lead, mine = O.best; return `<li class="stars-h">Run ${Math.min(RUNS, O.n + 1)} of ${RUNS}${mine ? ` · your best ${one(mine)}` : ''}</li>${O.n ? `<li class="op-l"><span>To beat: ${L.name}, ${one(L.best)}</span></li>` : ''}${JUDGES.map((j, i) => bar(j, O.run.marks[i])).join('')}`;
}
export const openMini = (O) => `Run ${Math.min(RUNS, O.n + 1)}/${RUNS} <i>${one(O.run.score)}</i>`;
/** The card after a run: what each judge gave, what they say, and how the eight stand. had: [place, score] before this contest, or null; rose: what it did to your place in the world */
export function openResult(O, had = null, rose = '') {
  const run = O.run, M = run.marks, off = dropped(M), T = O.table, p = O.place, last = O.done;
  const head = last ? `<div class="op-end">${medal(p)}<b>${p === 1 ? `You won the ${O.title}` : p <= 3 ? `${nth(p)} place, and a medal` : `${nth(p)} of ${T.length}`}</b></div>` : '';
  const judges = `<ul class="op-judges">${JUDGES.map((j, i) => `<li class="${off.includes(i) ? 'off' : ''}"><b>${one(M[i])}</b><span>${j.name}</span><small>${j.eye}</small></li>`).join('')}</ul>`;
  const rows = `<ol class="op-table">${T.map((q) => `<li class="${q.you ? 'you' : ''}"><em>${q.place}</em><span>${q.you ? 'You' : q.name}</span><small>${q.runs.map((v) => (v === q.best ? `<b>${one(v)}</b>` : one(v))).join('<i></i>')}</small></li>`).join('')}</ol>`;
  const more = last && had && had[0] < p ? ` Your ${nth(had[0])} place here stays yours.` : last && had && p < had[0] ? ` ${nth(had[0])} place before, ${nth(p)} now.` : '';
  return `${head}${judges}<p class="ot-say">${verdict(run)}${more}${rose ? ` ${rose}` : ''}</p>${rows}`;
}
