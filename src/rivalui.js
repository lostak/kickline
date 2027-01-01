// The rivals (rivals.js) as you see them: the card on the menu, the list, how a trick you have to match is done, and the
// card after a game. HTML from the game's own words only; main.js puts it in the page. Styles: index.html (.daily, .cstops, .rv).
import { RIVALS, KINDS, rivalAt, MOST } from './rivals.js';
import { starRow } from './circuitui.js';
import { howHTML } from './moveview.js';
import { WORD, letters } from './net/skate.js';

const face = (r) => `<i class="rv" style="--c:${r.color}" aria-hidden="true">${r.name.replace('The ', '')[0]}</i>`;
const taste = (r) => `Good at ${KINDS[r.good]}, hates ${KINDS[r.bad]}`;
// S: standing(what you have won)
export function rivalCard(S) {
  const r = rivalAt(S.next), all = `${S.stars} of ${S.max} ★`;
  if (!r) return `<h2>S.K.A.T.E.</h2><div class="meta">You beat them all without a letter: ${all}</div><div class="row"><button class="btn" data-rivals>All rivals</button></div>`;
  return `<h2>S.K.A.T.E.</h2><div class="rvh">${face(r)}<div><b>${r.name}</b><span>Rival ${S.next} of ${RIVALS.length} · ${r.mapName}</span></div></div><div class="meta">${taste(r)}.${S.stars ? ` ${all}` : ''}</div><div class="row"><button class="btn go" data-rival="${S.next}">Play ${r.name}</button><button class="btn" data-rivals>All rivals</button></div>`;
}
export function rivalList(S) {
  return `<div class="cstops">${RIVALS.map((r, i) => { const n = i + 1, open = n <= S.open;
    return `<button class="spot" data-rival="${n}"${open ? '' : ' disabled'}><h3>${face(r)} ${r.name}</h3>${open ? starRow(S.at(n)) : '<span class="cstar">Locked</span>'}<p>${r.mapName} · ${r.line}<br>${taste(r)}</p></button>`; }).join('')}</div>`;
}
// how the trick you have to match is done. p: partsOf(name) (rivals.js)
const WHERE = { flip: 'In the air', grab: 'In the air, hold', grind: 'On a rail', lip: 'At the coping, hold' };
export function howTo(p, touch) {
  if (!p) return ''; const out = [];
  if (p.spin) out.push(`Turn ${p.spin}° in the air`);
  for (const r of p.rows) if (WHERE[r.kind]) out.push(`${WHERE[r.kind]}: ${howHTML(r.input, touch)}${r.kind === 'flip' && p.times > 1 ? ` ${['', '', 'twice', 'three times', 'four times'][p.times]}` : ''}`);
  return out.length ? `<div class="sk-w">${out.join(' · ')}</div>` : '';
}
/** After a game. had / has: your stars against them before and after; mine, theirs: letters; next: the rival that is open now, or null. */
export function rivalResult({ rival, won, mine, theirs, had, has, next }) {
  const row = (who, n) => `<div><em>${who}</em><span aria-label="${n} letters">${[...WORD].map((c, i) => `<i class="${i < n ? 'on' : ''}">${c}</i>`).join('')}</span></div>`;
  const text = !won ? `${rival.name} got you this time. They still hate ${KINDS[rival.bad]}.`
    : has > had ? `${has === 3 ? 'Not one letter. All three stars are yours.' : had ? 'Better than last time.' : `Win with ${mine > 2 ? 'two letters or fewer for two stars' : 'no letters at all for the third star'}.`}${!had && next ? ` ${next.name} wants to play now.` : ''}` : has === 3 ? 'All three stars are already yours.' : 'Same as last time. Fewer letters, more stars.';
  return `<div class="cbig">${starRow(has)}</div><div class="sk-p rvr">${row('You', mine)}${row(rival.name, theirs)}</div><p style="color:var(--dim);margin:8px 0 10px">${text}</p>`;
}
export const rivalTitle = (rival, won) => (won ? `You beat ${rival.name}` : `${rival.name} wins`);
export const rivalScore = (mine) => (mine ? letters(mine) : 'Clean');
export { MOST };
