// The bar of a game of S.K.A.T.E. on the HUD, where the goals usually are: what to do, the trick, the clock if there
// is one, everybody's letters. The same one in a party (crew.js) and against a rival (duel.js). Styles: index.html (.sk-*).
import { WORD } from './net/skate.js';
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** g: the game; me: my id; d: describe(g, me); due: ms left, or null; more: HTML under the note (written here, not by players). */
export function skateBar(g, me, d, { due = null, more = '' } = {}) {
  const rows = g.players.slice().sort((a, b) => (b.id === me) - (a.id === me));
  return `<div class="sk-h${d.go ? ' go' : ''}"><b>${esc(d.head)}</b>${due != null ? `<span class="${due < 10000 ? 'low' : ''}">${clock(due)}</span>` : ''}</div>${d.trick ? `<div class="sk-t">${esc(d.trick)}</div>` : ''}<div class="sk-n">${esc(d.note)}</div>${more}
      <div class="sk-p">${rows.map((q) => `<div class="${q.out ? 'out' : ''}${g.players[g.turn] === q ? ' set' : ''}"><em>${q.id === me ? 'You' : esc(q.name)}</em><span aria-label="${q.l} letters">${[...WORD].map((c, i) => `<i class="${i < q.l ? 'on' : ''}">${c}</i>`).join('')}</span>${g.res[q.id] ? `<u class="${g.res[q.id]}">${g.res[q.id] === 'land' ? '✓' : '✕'}</u>` : ''}</div>`).join('')}</div>`;
}
