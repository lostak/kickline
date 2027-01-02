// The trick list and the controls list, drawn so every word can be read on any screen.
// Bradley, Dec 27 2026, on his phone: "Can't actually read the tricks instructions" (one line each, cut with "…").
// Text here always wraps: nothing in these two lists may be cut. tests/moveview.accuracy.test.js and
// tests/browser/readable.smoke.mjs hold that on phones, sideways phones and desktops.
import { fmt } from './tricks.js';
import { keyed, onPad } from './keymap.js';
import { padRow, KEY_ROWS, TOUCH_ROWS, inputParts, touchInput } from './controls.js';

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** "Coffin (flat on your back)" or "Tuck: faster, and steadier": the trick, and what is said about it */
export function splitName(name) {
  const m = /^(.+?)(?: \((.+)\)|: (.+))$/.exec(name); if (!m) return { name, note: '' };
  const note = m[2] || m[3]; return { name: m[1], note: note[0].toUpperCase() + note.slice(1) };
}

/** How to do it: each key or button as a cap, the words between them as words */
export const howHTML = (input, touch) => inputParts(input, touch).map((p) => (p.cap ? `<kbd>${esc(p.text)}</kbd>` : esc(p.text))).join('');

/** book: moveBook(); landed: the names in your trick book; show: (row) => what its lesson is called (lessons.js), '' for none */
export function moveListHTML(book, { touch = false, landed = {}, show = () => '' } = {}) {
  return [...new Set(book.map((r) => r.group))].map((group) => `<h3>${esc(touch ? touchInput(group) : keyed(group))}</h3><ul class="mvs">${book.filter((r) => r.group === group).map((r) => {
    const { name, note } = splitName(r.name), id = show(r);
    return `<li${r.key && landed[r.key] ? ' class="got"' : ''}><div class="nm"><b>${esc(name)}</b>${note ? `<small>${esc(note)}</small>` : ''}</div><div class="how">${howHTML(r.input, touch)}</div><span class="pts">${r.pts ? fmt(r.pts) : ''}</span>${id ? `<button type="button" class="see" data-see="${esc(id)}" aria-label="Show me: ${esc(name)}" title="Show me"></button>` : ''}</li>`;
  }).join('')}</ul>`).join('');
}

// where a trick is done, as its heading in the list says it: "Flips (in the air)" -> "in the air"
const whereOf = (row, touch) => { const t = splitName(row.group).note; return t ? esc((touch ? touchInput : keyed)(t[0].toLowerCase() + t.slice(1))) : ''; };
/** The way through the book (path.js) on top of the list. row: the next trick's, null when the book is full; on: it is being learned now */
export function pathHTML(parts, row, { touch = false, on = false, need = '' } = {}) {
  const part = row && parts.find((p) => p.left.some((t) => t === row.key)), bars = `<div class="pp">${parts.map((p) => `<span class="${p === part ? 'at' : ''}${p.left.length ? '' : ' got'}"><i style="width:${Math.round(p.n / p.all * 100)}%"></i><b>${esc(p.name)}</b><small>${p.n} of ${p.all}</small></span>`).join('')}</div>`;
  if (!row) return `<div class="nx"><small>Every trick landed</small><b>There is nothing left to teach you</b></div>${bars}`;
  const { name, note } = splitName(row.name); return `<div class="nx"><small>${on ? 'You are learning' : 'Next for you'}</small><b>${esc(name)}</b><div class="how">${howHTML(row.input, touch)}${whereOf(row, touch) ? ` <small>${whereOf(row, touch)}</small>` : ''}</div>${note || need ? `<p>${[note, need && `Needs ${esc(need)}`].filter(Boolean).map((q) => `${esc(q)}.`).join(' ')}</p>` : ''}<div class="row"><button type="button" class="btn go" data-learn="${on ? '' : esc(row.key)}">${on ? 'Stop' : 'Learn it'}</button><button type="button" class="btn" data-see="${esc(row.key)}">Show me</button><button type="button" class="btn" data-past="${esc(row.key)}">Another one</button></div></div>${bars}`;
}
/** What stands under the park's name while you learn one */
export const learnHTML = (row, touch) => `<b>${esc(splitName(row.name).name)}</b><span>${howHTML(row.input, touch)}${whereOf(row, touch) ? ` <small>${whereOf(row, touch)}</small>` : ''}</span>`;

export const keyListHTML = (touch) => (touch ? TOUCH_ROWS : KEY_ROWS).map((r) => (touch ? r : r.map((t) => keyed(onPad() ? padRow(t) : t)))).map(([k, v]) => `<div><kbd>${esc(k)}</kbd><span>${esc(v)}</span></div>`).join('');
