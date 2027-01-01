// The gap hunt as you see it: its card on the menu, and the book of every named gap. HTML from our own names only; main.js puts it in the page.
import { GAPS, GAP_MAPS } from './gaps.js';
import { fmt } from './tricks.js';
import { said } from './controls.js';

/** The card on the menu. S: standing(...); nameOf(map) */
export function gapCard(S) {
  const done = S.found >= S.total; return `<h2>Gap hunt</h2><div class="meta">${done ? `All ${S.total} named gaps are in your book.` : S.found ? `${S.found} of ${S.total} named gaps found` : `${S.total} named gaps to find on the built-in maps`}</div><div class="row"><button class="btn${done ? '' : ' go'}" data-gaps>Open the book</button></div>`;
}
/** The book: every map, what you found with its name, and the rest with a hint and a way there */
export function gapList(S, nameOf) {
  return GAP_MAPS.map((m) => { const have = S.at(m), all = GAPS[m]; return `<div class="sec">${nameOf(m)} · ${have.length} of ${all.length}</div><div class="cstops">${all.map((q) => { const ok = have.includes(q.id); return `<button class="spot" data-gap="${m}/${q.id}"><h3>${ok ? q.name : 'Not found yet'}</h3><span class="cstar">${ok ? '✓ Found' : 'Show me'}</span><p>${said(q.hint)}${ok ? ` · ${fmt(q.points)}` : ''}</p></button>`; }).join('')}</div>`; }).join('');
}
/** What to say when you clear one. q: a gap of cleared(); S: after it is in the book; fresh: the first time */
export function gapSays(q, S, fresh) {
  if (!fresh) return `${q.name} +${fmt(q.points)}`; const n = S.at(q.map).length, all = GAPS[q.map].length;
  return S.found >= S.total ? `${q.name}. That was the last gap of all ${S.total}!` : n >= all ? `${q.name}. Every gap on this map is yours!` : `New gap: ${q.name} · ${n} of ${all} here`;
}
/** The gaps of these maps for the map you tap on (areamap.js): where each goes from and to. lines: gaplines.js LINES; have: progress `gaps` */
export const gapsOnMap = (maps, lines, have = {}) => maps.flatMap((m) => GAPS[m].filter((q) => lines[m] && lines[m][q.id]).map((q) => { const l = lines[m][q.id]; return { id: q.id, name: q.name, from: [l[0], l[2]], to: [l[3], l[5]], found: (have[m] || []).includes(q.id) }; }));
