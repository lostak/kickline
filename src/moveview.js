// The trick list and the controls list, drawn so every word can be read on any screen.
// Bradley, Dec 27 2026, on his phone: "Can't actually read the tricks instructions" (one line each, cut with "…").
// Text here always wraps: nothing in these two lists may be cut. tests/moveview.accuracy.test.js and
// tests/browser/readable.smoke.mjs hold that on phones, sideways phones and desktops.
import { fmt } from './tricks.js';
import { KEY_ROWS, TOUCH_ROWS, inputParts, touchInput } from './controls.js';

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
  return [...new Set(book.map((r) => r.group))].map((group) => `<h3>${esc(touch ? touchInput(group) : group)}</h3><ul class="mvs">${book.filter((r) => r.group === group).map((r) => {
    const { name, note } = splitName(r.name), id = show(r);
    return `<li${r.key && landed[r.key] ? ' class="got"' : ''}><div class="nm"><b>${esc(name)}</b>${note ? `<small>${esc(note)}</small>` : ''}</div><div class="how">${howHTML(r.input, touch)}</div><span class="pts">${r.pts ? fmt(r.pts) : ''}</span>${id ? `<button type="button" class="see" data-see="${esc(id)}" aria-label="Show me: ${esc(name)}" title="Show me"></button>` : ''}</li>`;
  }).join('')}</ul>`).join('');
}

export const keyListHTML = (touch) => (touch ? TOUCH_ROWS : KEY_ROWS).map(([k, v]) => `<div><kbd>${esc(k)}</kbd><span>${esc(v)}</span></div>`).join('');
