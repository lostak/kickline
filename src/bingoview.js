// The Bingo card on the screen (net/bingo.js has the rules): nine squares, yours marked in lime, a dot in somebody's color
// where they have one, and the row that wins. Strings in, a string out: main.js puts it in #bingo.
import { SQUARES, bingo } from './net/bingo.js';
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** One mark short of a row, and which square would make it: [square, ...] */
export const wants = (marks, lines) => [...new Set(lines.filter((l) => l.filter((i) => marks[i]).length === 2).map((l) => l.find((i) => !marks[i])))];
/** card: nine ids; rows: [{ you, name, color, marks }]; fresh: the squares you have just marked; near: the ones that would win it for you */
export function cardHtml(card, rows, { fresh = [], near = [] } = {}) {
  const me = rows.find((r) => r.you), mine = (me && me.marks) || [], win = bingo(mine), others = rows.filter((r) => !r.you && r.marks);
  return card.map((k, i) => {
    const on = !!mine[i], cls = [on && 'on', win && win.line.includes(i) && 'win', fresh.includes(i) && 'new', !on && near.includes(i) && 'near'].filter(Boolean).join(' ');
    const dots = others.filter((r) => r.marks[i]).map((r) => `<i style="background:${/^#[0-9a-f]{3,8}$/i.test(r.color) ? r.color : '#fff'}" title="${esc(r.name)}"></i>`).join('');
    return `<div class="${cls}"><span>${esc(SQUARES[k].text)}</span>${dots ? `<u>${dots}</u>` : ''}</div>`;
  }).join('');
}
