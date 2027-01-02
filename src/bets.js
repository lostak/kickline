// Bets with the locals (locals.js): roll up to the skaters at a real park and they bet you that you can't land something. Three bets a park, three tries each: a trick, two
// tricks in one line, and a long line. Win all three and the city's sticker is yours, for a deck of your own (owndeck.js). Losing costs nothing: they bet again.
// Fetched once the locals stand there, or when you open the page of it. Every bet was made by a rider on the real physics at its park (tests/bets.accuracy.test.js).
import { trickMatches } from './daily.js';
import { STOPS, stopOf } from './tour.js';
import { stickerSVG } from './tourui.js';

export const TRIES = 3, LONG = 5, EACH = 3, DAY = 3;      // (DAY: the bet of the day, after the three)
// the first bet | both in one line
const TABLE = {
  venice: 'Kickflip|Varial Kickflip|Manual',
  stoner: 'Hardflip|Tre Flip|Stalefish Grab',
  garvanza: 'Heelflip|Pop Shove-it|Melon Grab',
  vanshb: '180 Kickflip|Tre Flip|Indy Grab',
  etnies: '50-50 Grind|Varial Kickflip|Stalefish Grab',
  encinitas: 'Nosegrind|Pop Shove-it|Manual',
  cunningham: 'Kickflip|Heelflip|Indy Grab',
  derby: 'Kickflip|Heelflip|Melon Grab',
  potrero: '50-50 Grind|Hardflip|Nose Manual',
  lincoln: 'Impossible|Varial Kickflip|Melon Grab',
  ballard: '180 Kickflip|Stalefish Grab|Manual',
  hastings: 'Impossible|Tre Flip|Manual',
  seylynn: 'Impossible|Varial Kickflip|Indy Grab',
  denver: 'Method Air|Double Kickflip|Melon Grab',
  jamail: '5-0 Grind|Pop Shove-it|50-50 Grind',
  louisville: 'Smith Grind|Hardflip|Stalefish Grab',
  lauridsen: 'Kickflip|Heelflip|50-50 Grind',
  kona: '5-0 Grind|180 Kickflip|Indy Grab',
  pier62: 'Impossible|Hardflip|Manual',
  livi: 'Method Air|Double Kickflip|Stalefish Grab',
  saughton: 'Method Air|Double Kickflip|Indy Grab',
  stockwell: '180 Kickflip|Impossible|Melon Grab',
  rom: 'Method Air|Tre Flip|Melon Grab',
  petrusse: 'Nosegrind|Pop Shove-it|Stalefish Grab',
  plainpalais: 'Hardflip|Double Kickflip|Boardslide',
  bordeaux: 'Pop Shove-it|Kickflip|50-50 Grind',
  prado: 'Method Air|Hardflip|Indy Grab',
  madridrio: '5-0 Grind|Nosegrind|Melon Grab',
  marbella: 'Smith Grind|Kickflip|Manual',
  faelled: 'Smith Grind|Varial Kickflip|50-50 Grind',
  mellow: 'Smith Grind|Heelflip|Stalefish Grab',
  malmo: 'Nosegrind|Hardflip|Melon Grab',
  suvilahti: '180 Kickflip|Pop Shove-it|Indy Grab',
  taghazout: 'Nosegrind|Impossible|Manual',
  maloof: '5-0 Grind|Impossible|50-50 Grind',
  '7hills': 'Double Kickflip|Nose Manual|Melon Grab',
  eastcoast: 'Double Kickflip|Impossible|Stalefish Grab',
  komazawa: 'Tre Flip|Heelflip|Manual',
  monster: 'Smith Grind|Double Kickflip|Manual',
  bondi: '180 Kickflip|Kickflip|Indy Grab',
  maroubra: 'Method Air|180 Kickflip|Stalefish Grab',
  riverslide: 'Nosegrind|Impossible|Indy Grab',
  vicpark: '180 Kickflip|Kickflip|Stalefish Grab',
  wanaka: 'Tre Flip|Manual|Indy Grab',
  reyes: 'Smith Grind|Melon Grab|Manual',
};
const an = (t) => `${/^[AEIO]/.test(t) ? 'an' : 'a'} ${t}`;
/** The three bets of a park: [{ say: what they bet you can't do, short: on the screen while it is on, won(line) }]; null when it has none. line: a banked one (tricks.js) */
export function betsOf(id) {
  const q = Object.hasOwn(TABLE, id) && TABLE[id].split('|'); if (!q) return null; const [a, b, c] = q, has = (L, t) => L.names.findIndex((n) => trickMatches(n, t));
  return [
    { say: `land ${an(a)}`, short: a, won: (L) => has(L, a) >= 0 },
    { say: `land ${an(b)} and ${an(c)} in one line`, short: `${b} + ${c} in one line`, won: (L) => both(L.names, b, c) },
    { say: `land ${LONG} tricks in one line`, short: `${LONG} tricks in one line`, won: (L) => L.count >= LONG },
  ];
}
/** With the sticker yours they bet on, once a day: one trick, another one the day after. n: number of the day (daily.js) */
let TRICKS = {};      // (everyday.js has them, in the first download; lent, so that it stays one file there)
export const lend = (T) => { TRICKS = T; };
const NEVER = { lincoln: '14', pier62: '1', plainpalais: '1', riverslide: '2', louisville: '123', livi: '1', malmo: '014', maroubra: '2', saughton: '02', hastings: '2', monster: '0', potrero: '3', cunningham: '0', denver: '2', bondi: '2', wanaka: '0', derby: '0' };      // (which of everyday.js TRICKS the rider never banked there)
export const daysOf = (id) => TRICKS[id].filter((t, i) => !(NEVER[id] || '').includes(i));
export function dayBet(id, n) { const L = daysOf(id), t = L[(n + STOPS.findIndex((q) => q.id === id)) % L.length]; return { say: `land ${an(t)} today`, short: t, won: (l) => l.names.some((m) => trickMatches(m, t)) }; }
// one trick of the line for each of the two
function both(names, b, c) { return names.some((n, i) => trickMatches(n, b) && names.some((m, j) => j !== i && trickMatches(m, c))); }

/** What you have won: { won: bets, total, stickers, parks, mask(id), full(id), next: where to bet next, or null }. have: progress's { id: mask } */
export function betStanding(have = {}) {
  const mask = (id) => { const m = have && have[id]; return Number.isInteger(m) ? m & 7 : 0; }, n = (id) => [0, 1, 2].filter((k) => mask(id) >> k & 1).length, open = STOPS.filter((q) => mask(q.id) !== 7);
  return { won: STOPS.reduce((s, q) => s + n(q.id), 0), total: STOPS.length * EACH, stickers: STOPS.length - open.length, parks: STOPS.length, mask, n, full: (id) => mask(id) === 7, next: open.find((q) => mask(q.id)) || open[0] || null };
}
/** The next bet of a park that isn't won: 0..2, or -1 */
export const nextBet = (mask) => [0, 1, 2].find((k) => !(mask >> k & 1)) ?? -1;

// what isn't a try: rolling along with a hop or two in it
const IDLE = /^(Fakie |Switch |Nollie )?(Ollie|Nollie|Fakie|Powerslide|Revert|Hill Bomb|Hippy Jump)$/i;
/** One bet that is on. line(res): a banked line; fell(names, tried): a slam, with the tricks so far in its line, and whether one was being done -> 'won' | 'lost' | 'missed' | '' (it didn't count) */
export class Bet {
  constructor(id, k, day = 0) { this.id = id; this.k = k; this.day = day; this.q = k === DAY ? dayBet(id, day) : betsOf(id)[k]; this.left = TRIES; }
  line(L) { if (!this.left || !L) return ''; if (this.q.won(L)) { this.left = 0; return 'won'; } return L.names.every((n) => IDLE.test(n)) ? '' : this.miss(); }
  fell(names, tried) { return this.left && (tried || names.some((n) => !IDLE.test(n))) ? this.miss() : ''; }
  miss() { return --this.left ? 'missed' : 'lost'; }
}
export const tries = (n) => (n === 1 ? 'last try' : `${n} tries`);

// ---- what you see of it ----
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]), dots = (m) => [0, 1, 2].map((k) => `<i class="${m >> k & 1 ? 'on' : ''}"></i>`).join('');
// five stickers in a row: yours first, then the next ones you can win, those in gray
const ROW = 5;
export function rowOf(S) { const won = STOPS.filter((q) => S.full(q.id)), left = STOPS.filter((q) => !S.full(q.id)).sort((a, b) => S.n(b.id) - S.n(a.id)), k = Math.min(won.length, left.length ? ROW - 2 : ROW); return [...won.slice(won.length - k), ...left].slice(0, ROW).map((q) => q.id); }
/** The card on the menu */
export function betCard(S) {
  const t = S.next ? (S.won ? `${S.won} of ${S.total} bets won, ${S.stickers} of ${S.parks} stickers. Next: ${stopOf(S.next.id).place}` : 'Roll up to the skaters at a real park: they bet you three things. Win all three and the city\'s sticker is yours, for a deck of your own') : `All ${S.total} bets won. Every city's sticker is yours, and they have a new bet for you every day.`, fan = rowOf(S);
  return `<div class="fan" aria-hidden="true">${fan.map((id) => `<i class="${S.full(id) ? 'got' : ''}">${stickerSVG(id)}</i>`).join('')}</div><h2>Locals' bets</h2><div class="meta">${esc(t)}</div><div class="row">${S.next ? `<button class="btn go" type="button" data-bet="${S.next.id}">${S.won ? 'Next bet' : 'Take a bet'}</button>` : ''}<button class="btn" type="button" data-bets>Stickers</button></div>`;
}
/** The page with every city's sticker. nameOf(id): the park's name */
export function betsHTML(S, nameOf = () => '', day = 0, done = () => false) {
  return `<div class="stk">${STOPS.map((q) => { const m = S.mask(q.id), full = m === 7, k = nextBet(m), B = betsOf(q.id); return `<button type="button" class="${full ? 'got' : ''}" data-bet="${q.id}">${stickerSVG(q.id)}<b>${esc(nameOf(q.id) || q.place)}</b><span class="dots" role="img" aria-label="${S.n(q.id)} of ${EACH} bets won">${dots(m)}</span><small>${full ? (done(q.id) ? 'Today\'s bet won' : `Today: ${esc(dayBet(q.id, day).short)}`) : esc(B[k].short)}</small></button>`; }).join('')}</div>`;
}
/** The slip that says what is on. what: 'on', 'won', 'lost'; who: the local's name */
export function betSlip(what, id, k, who, mask = 0, day = 0) {
  const B = [...betsOf(id), dayBet(id, day)], place = stopOf(id).place, n = esc(who || 'The locals'), b = `bet${who ? 's' : ''}`;
  if (what === 'on') return `<div><p>${n} ${b} you can't ${esc(B[k].say)}. ${TRIES} tries.</p><button class="btn" type="button" data-bet="no">Not now</button></div>`;
  if (what === 'lost') return `<div><p>That was the last try. ${n} won this one.</p><button class="btn" type="button" data-bet="again">Bet again</button></div>`;
  if (k === DAY) return '<div><p>Bet won! Come back tomorrow, they will have another one.</p></div>';
  return mask === 7 ? `${stickerSVG(id)}<div><p>The ${esc(place)} sticker is yours!</p><button class="btn" type="button" data-bet="deck">Put it on a deck</button></div>` : `<div><p>Bet won! ${EACH - [0, 1, 2].filter((i) => mask >> i & 1).length} more for the ${esc(place)} sticker.</p></div>`;
}

const CSS = `.stk{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:8px;margin:10px 0}.stk button{display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;padding:10px 6px;border-radius:14px;border:1px solid var(--line);background:rgba(255,255,255,.05);color:var(--ink);text-align:center}.stk button:focus-visible{background:rgba(255,255,255,.1)}
.stk svg{width:92px;height:92px;filter:grayscale(1) brightness(.62);opacity:.5}.stk .got svg{filter:drop-shadow(0 3px 5px rgba(0,0,0,.5));opacity:1}.stk b{font-size:14px;line-height:1.2}.stk small{color:var(--dim);font-size:13px;line-height:1.25}.stk .got small{color:var(--lime)}.dots{display:flex;gap:5px;padding:2px 0}.dots i{width:9px;height:9px;border-radius:50%;border:1.5px solid var(--dim)}.dots .on{background:var(--lime);border-color:var(--lime)}.fan{display:flex;justify-content:center;margin:0 0 8px;padding:0 10px}.fan i{flex:0 1 84px;min-width:0;margin:0 -7px}.fan i:nth-child(odd){transform:rotate(-7deg)}.fan i:nth-child(even){transform:translateY(5px) rotate(6deg)}.fan svg{display:block;width:100%;height:auto;filter:grayscale(1) brightness(.75) drop-shadow(0 2px 3px rgba(0,0,0,.5))}.fan .got svg{filter:drop-shadow(0 2px 3px rgba(0,0,0,.5))}#stampPop svg.stick{width:80px;height:74px;flex:none;filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))}`;
export const NEAR = 4.6, SLOW = 3.2, STAY = 0.45, AGAIN = 20;
/** The bets of this device's rider. h: what main.js lends: { have(): progress's bets, win(id, k), pop(html), say(text), line(), page(html), nameOf(id), go(id), deck() } */
export class Bets {
  constructor(h) { this.h = h; this.on = null; this.stay = 0; this.here = 0; this.rest = 0; this.after = null; this.not = ''; this.who = ''; this.want = ''; document.head.append(Object.assign(document.createElement('style'), { textContent: CSS })); }
  get now() { return betStanding(this.h.have()); }
  /** The next bet of a park, the one of the day after its three, or -1 */
  next(id) { const m = this.now.mask(id); return m !== 7 ? nextBet(m) : this.h.dayDone(id) ? -1 : DAY; }
  /** What stands among the goals while a bet is on */
  get text() { return this.on ? `Bet: ${this.on.q.short}, ${tries(this.on.left)}` : ''; }
  get tries() { return this.on ? tries(this.on.left) : ''; }
  drop() { if (!this.on) return; this.on = null; this.h.line(); }
  /** A bet is on, the next one there that isn't won */
  start(id, who = '') { const k = this.next(id), day = this.h.day(); if (k < 0) return false; this.on = new Bet(id, k, day); this.who = who; this.not = ''; this.h.pop(betSlip('on', id, k, who, 0, day)); this.h.line(); return true; }
  /** A frame at the park `id` ('' where there are no bets): L: the locals as they are drawn, or null; s: the rider. Rolling slowly up to one who stands there takes the bet */
  tick(dt, id, L, s) {
    if (this.on && this.on.id !== id) this.drop(); if (this.after && ((this.after.in -= dt) < 0 || this.after.id !== id)) { if (this.after.id === id && this.not !== id) this.want = id; this.after = null; this.here = 0; } if (!id) { this.stay = this.here = 0; return; } if (this.want === id) { if ((this.here += dt) < 1.2) return; this.want = ''; if (!this.on) this.start(id, L && L[0] ? L[0].name : ''); return; }
    this.rest -= dt; if (this.on || this.after || !L || this.rest > 0 || this.not === id || this.next(id) < 0) { this.stay = 0; return; }
    const v = Math.hypot(s.vel.x, s.vel.z), q = s.grounded && v < SLOW && L.find((o) => o.s && o.s.grounded !== false && !(o.s.walk && o.s.walk.v > 0) && o.s.walk && Math.hypot(o.s.pos.x - s.pos.x, o.s.pos.z - s.pos.z) < NEAR);
    this.stay = q ? this.stay + dt : 0; if (this.stay > STAY) { this.stay = 0; this.start(id, q.name); return q; }
  }
  bank(res) { if (this.on) this.end(this.on.line(res)); }
  fell(names, tried) { if (this.on) this.end(this.on.fell(names, tried)); }
  end(how) {
    const b = this.on; if (!how) return; if (how === 'missed') { this.h.say(b.left === 1 ? 'One try left' : `${b.left} tries left`); return this.h.line(); }
    this.on = null; if (how === 'won') { this.h.win(b.id, b.k, b.day); const m = this.now.mask(b.id); this.h.pop(betSlip('won', b.id, b.k, this.who, m)); if (m === 7) this.rest = AGAIN; else { this.after = { id: b.id, in: 2.3 }; } } else { this.rest = AGAIN; this.last = b.id; this.h.pop(betSlip('lost', b.id, b.k, this.who)); }
    this.h.line();
  }
  page() { this.h.page(betsHTML(this.now, this.h.nameOf, this.h.day(), this.h.dayDone)); }
  card() { return betCard(this.now); }
  /** A button with data-bet */
  tap(w, here) { if (w === 'no') { this.not = here; this.drop(); } else if (w === 'again') { if (here && here === this.last) this.start(here, this.who); } else if (w === 'deck') this.h.deck(); else if (stopOf(w)) { this.want = w; this.here = 0; this.h.go(w); } }
}
