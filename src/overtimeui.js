// Overtime as you see it: its card on the menu, the list of maps, what stands at the top while you skate, and the card after a run.
// HTML from our own names and numbers only; main.js puts it in the page. Styles: index.html (.ot).
import { MAPS, STARS, nameOf, clockText } from './overtime.js';
import { starRow } from './circuitui.js';

/** The card on the menu. S: standing(...) */
export function overCard(S) {
  const go = S.next || S.where;
  return `<h2>Overtime</h2><div class="meta">${S.best ? `Longest run: <b>${clockText(S.best)}</b> on ${nameOf(S.where)} · ${S.stars} of ${S.max} ★` : 'Thirty seconds on the clock. Every trick you land winds it back up.'}</div><div class="row"><button class="btn go" data-over="${go}">Play ${nameOf(go)}</button><button class="btn" data-overs>All maps</button></div>`;
}
export function overList(S) {
  return `<div class="cstops">${MAPS.map((m) => { const b = S.at(m); return `<button class="spot" data-over="${m}"><h3>${nameOf(m)}</h3>${starRow(S.star(m))}<p>${b ? `Longest run ${clockText(b)}` : 'Not skated yet'}</p></button>`; }).join('')}</div>`;
}
/** The clock at the top: { text, cls }. R: the run (overtime.js) */
export function clockFace(R) {
  return R.left <= 0 ? { text: R.over ? '0.0' : 'Land it!', cls: 'ot-zero' } : { text: (Math.ceil(R.left * 10 - 1e-6) / 10).toFixed(1), cls: R.left < 5 ? 'ot-low' : R.left < 10 ? 'ot-warn' : '' };
}
/** The lines under it. best: your longest run here before this one */
export function runLines(R, best = 0) {
  const next = R.next, out = [`<li class="stars-h">Lasted ${clockText(R.t)} ${'★'.repeat(R.stars)}${'☆'.repeat(3 - R.stars)}</li>`];
  out.push(`<li class="star"><span>${next ? `Next star at ${clockText(next)}` : best && R.t < best ? `Your longest here is ${clockText(best)}` : 'Your longest run here'}</span></li>`);
  out.push(`<li class="star"><span>Clock speed ×${R.speed.toFixed(2).replace(/0$/, '')}</span></li>`);
  return out.join('');
}
export const runMini = (R) => `${clockText(R.t)} <i>${'★'.repeat(R.stars)}</i>${'☆'.repeat(3 - R.stars)}`;
/** After a run. had / has: your longest here before and now, in seconds; hadStars / stars: the same in stars */
export function overResult({ run, had, hadStars, stars }) {
  const n = run.used.size, again = run.tricks - n, best = Math.floor(run.t) > had, next = STARS[stars];
  const text = stars > hadStars ? `${stars === 3 ? 'All three stars are yours.' : `That is ${stars === 1 ? 'a star' : 'two stars'}. Last ${clockText(next)} for the next one.`}` : next ? `Last ${clockText(next)} for the next star.` : 'All three stars are already yours.';
  const tip = !run.tricks ? 'Land a trick, any trick: each one puts seconds on the clock.' : again > n ? 'The same trick again is worth half. Mix in new ones and the clock lasts longer.' : run.longest < 3 ? 'Link tricks with a manual: a longer line adds more seconds.' : '';
  return `<div class="cbig">${starRow(stars)}</div><p class="ot-sum">${n} different trick${n === 1 ? '' : 's'}${again ? `, ${again} done again` : ''} · ${Math.round(run.won)} seconds won${run.longest > 1 ? ` · longest line ${run.longest} tricks` : ''}</p><p class="ot-say">${best && had ? `Your longest run here, ${Math.floor(run.t) - had} s more than before. ` : ''}${text}${had && !best ? ` Your longest here stays ${clockText(had)}.` : ''}${tip ? ` ${tip}` : ''}</p>`;
}
