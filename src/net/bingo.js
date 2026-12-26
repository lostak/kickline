// "Bingo": everybody gets the same card of nine things to do. Bank a line with one in it and it's marked on yours; three
// in a row, any way, wins. Pure (tests/bingo.accuracy.test.js). Everyone says only what is marked on their own card and
// when, so messages can come late, twice or in any order; the leader's phone makes the card and sends it with the round.
import { inBook, moveBook } from '../tricks.js';

let groupOf = null;
const groups = () => (groupOf = groupOf || new Map(moveBook().filter((r) => r.key).map((r) => [r.key, r.group.split(' ')[0]])));
// what is in a banked line: everything in the trick book, by name and by group, and each trick's own words
function read(res) {
  const G = groups(), names = (res.names || []).map(String), book = names.flatMap(inBook);
  return { names, book, of: (...g) => new Set(book.filter((k) => g.includes(G.get(k)))), any: (re) => names.some((n) => re.test(n)), count: Number(res.count) || names.length, value: Number(res.value) || 0 };
}
const FLIPS = ['Flips', 'Shove-its', 'Specials', 'Big'];
// each: how it reads on the card, how hard (1, 2, 3), what a map must have for it, and whether a line has it
export const SQUARES = {
  flip: { text: 'A flip trick', hard: 1, has: (r) => r.any(/flip/i) },
  shove: { text: 'A shove-it', hard: 1, has: (r) => r.any(/shove-it/i) },
  spin180: { text: 'A 180', hard: 1, has: (r) => r.any(/^(?!Bertslide).*\b180\b/) },
  manual: { text: 'A manual', hard: 1, has: (r) => r.any(/manual/i) },
  grab: { text: 'A grab', hard: 1, has: (r) => r.of('Grabs').size > 0 },
  slide: { text: 'A powerslide', hard: 1, has: (r) => r.any(/^(Powerslide|Bertslide)/) },
  line3: { text: '3 tricks in a line', hard: 1, has: (r) => r.count >= 3 },
  jump: { text: 'A boneless', hard: 1, has: (r) => r.any(/Boneless/) },
  grind: { text: 'A grind', hard: 1, needs: 'rail', has: (r) => r.of('Grinds', 'Rail').size > 0 },
  heel: { text: 'A heelflip of any kind', hard: 2, has: (r) => r.any(/heelflip/i) },
  spin360: { text: 'A 360 of any kind', hard: 2, has: (r) => r.any(/^(?!Bertslide).*\b360\b/) },
  nose: { text: 'A nose manual', hard: 2, has: (r) => r.any(/Nose Manual/) },
  stance: { text: 'Fakie, switch or nollie', hard: 2, has: (r) => r.any(/^(Fakie|Switch|Nollie)\b/) },
  bert: { text: 'A Bertslide', hard: 2, has: (r) => r.any(/^Bertslide/) },
  feet: { text: 'A No Comply or a Fastplant', hard: 2, has: (r) => r.book.some((k) => /^(No Comply|Fastplant)/.test(k)) },
  pts2: { text: 'A 2,000 point line', hard: 2, has: (r) => r.value >= 2000 },
  board: { text: 'A slide on a rail', hard: 2, needs: 'rail', has: (r) => r.of('Slides').size > 0 },
  ongrind: { text: 'Flip and a rail in a line', hard: 2, needs: 'rail', has: (r) => r.any(/flip/i) && r.of('Grinds', 'Rail', 'Slides').size > 0 },
  lip: { text: 'A lip trick', hard: 2, needs: 'coping', has: (r) => r.of('Lip', 'Handplants').size > 0 },
  line5: { text: '5 tricks in a line', hard: 3, has: (r) => r.count >= 5 },
  pts8: { text: 'An 8,000 point line', hard: 3, has: (r) => r.value >= 8000 },
  flips2: { text: '2 different flips in a line', hard: 3, has: (r) => r.of(...FLIPS).size > 1 },
  flat: { text: 'A flatland trick', hard: 3, has: (r) => r.of('Flatland').size > 0 },
  flipman: { text: 'Flip, grab, manual in a line', hard: 3, has: (r) => r.any(/flip/i) && r.of('Grabs').size > 0 && r.any(/manual/i) },
  grinds2: { text: '2 different rail tricks', hard: 3, needs: 'rail', has: (r) => r.of('Grinds', 'Rail', 'Slides').size > 1 },
};
export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const LAST = 36e5;      // ms: no mark is later than this

/** Nine different squares this map can give: 4 easy, 3 less so, 2 hard, and no row of three easy ones. map: { rail, coping } */
export function newCard(map = {}, rnd = Math.random) {
  const pick = (hard, n) => { const all = Object.keys(SQUARES).filter((k) => SQUARES[k].hard === hard && (!SQUARES[k].needs || map[SQUARES[k].needs])), out = []; while (out.length < n) out.push(all.splice(Math.floor(rnd() * all.length) % all.length, 1)[0]); return out; };
  const card = [...pick(1, 4), ...pick(2, 3), ...pick(3, 2)];
  for (let go = 0; go < 200; go++) {
    for (let i = 8; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)) % (i + 1); [card[i], card[j]] = [card[j], card[i]]; }
    if (LINES.every((l) => l.reduce((s, i) => s + SQUARES[card[i]].hard, 0) > 3)) break;
  }
  return card;
}
export const cleanCard = (c) => (Array.isArray(c) && c.length === 9 && new Set(c).size === 9 && c.every((k) => typeof k === 'string' && Object.hasOwn(SQUARES, k)) ? c.slice() : null);

/** A banked line, at ms into the round, on somebody's marks (nine numbers: when, 0 for not yet) -> new marks, or null for nothing new */
export function mark(card, marks, res, at) {
  const r = read(res), out = marks.slice(); let any = false;
  card.forEach((k, i) => { if (!out[i] && SQUARES[k].has(r)) { out[i] = Math.max(1, Math.min(LAST, Math.round(at))); any = true; } }); return any ? out : null;
}
export const noMarks = () => [0, 0, 0, 0, 0, 0, 0, 0, 0];
export const cleanMarks = (m) => (Array.isArray(m) && m.length === 9 ? m.map((v) => (Number.isFinite(v) && v > 0 ? Math.min(LAST, Math.round(v)) : 0)) : null);
// two copies of one rider's marks: everything either has, the earlier time of the two
export const mergeMarks = (a, b) => (!a ? b : !b ? a : a.map((v, i) => (v && b[i] ? Math.min(v, b[i]) : v || b[i])));
/** The first row of three on a card -> { ms, line } or null */
export function bingo(marks) {
  let best = null; for (const line of LINES) { if (line.some((i) => !marks[i])) continue; const ms = Math.max(...line.map((i) => marks[i])); if (!best || ms < best.ms) best = { ms, line }; } return best;
}
/** One number for the table: a row beats any count of marks, an earlier one a later one */
export const bingoValue = (marks) => { const b = bingo(marks); return b ? 1e8 - b.ms : marks.filter(Boolean).length; };
export const readValue = (v) => (v > 9 ? { ms: 1e8 - v, n: 3 } : { ms: null, n: v });
