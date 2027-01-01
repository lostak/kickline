// Game of S.K.A.T.E. for a party. One skater sets a trick; everybody else gets one go at the same trick,
// all at the same time (so nobody stands around on a phone waiting for seven others). Miss it and you
// take a letter; spell S.K.A.T.E. and you're out. The setter keeps the set until they miss. Last one in wins.
//
// Pure rules on plain data, so the whole game travels in the party's state message and any member can
// carry on as leader. party.js owns the clocks and the wire; nothing here knows the time.
export const WORD = 'SKATE';
export const SET_MS = 45000, MATCH_MS = 45000, SHOW_MS = 3500;
export const MIN_PLAYERS = 2;
export const phaseMs = (g) => ({ set: SET_MS, match: MATCH_MS, show: SHOW_MS }[g.phase] || null);
export const letters = (n) => WORD.slice(0, n).split('').join('.') + (n ? '.' : '');

// What makes two tricks the same: flips, spin and grab or grind. Stance and which way you spun don't
// matter (a Half Cab is a 180), so the trick can be matched from either side of the obstacle.
export function trickKey(name) {
  return String(name || '').replace(/\bHalf Cab\b/g, '180').replace(/\bFull Cab\b/g, '360')
    .replace(/\b(Switch|Nollie|Fakie|FS|BS|Frontside|Backside)\s+(?=\S)/g, '').replace(/^Air (?=\d)/, '').replace(/(\S) (?:Grab|Air)$/i, (m, c, i, all) => (/Christ Air$/.test(all) ? m : c)).replace(/\s+/g, ' ').trim().toLowerCase();
}
// What a trick landed ('land') or a slam ('miss') is in this game for the one who did it: { kind, name } to report,
// { used } for a trick that was set before, or null when it is nothing. approach: the flip into a grind, which can
// match a flip but never counts against you; tried: the slam was in a trick, not a trip over a kerb; fresh: the trick
// was under way already when the set came through, so it isn't your go.
export function judge(g, me, kind, name, { approach = false, tried = true, fresh = false } = {}) {
  if (!g || (g.phase !== 'set' && g.phase !== 'match') || !canGo(g, me)) return null;
  const late = fresh && g.phase === 'match';
  if (kind === 'miss') return tried && !late ? { kind: 'miss' } : null;
  if (!counts(name)) return null;
  if (g.phase === 'set') return approach ? null : g.used.includes(trickKey(name)) ? { used: name } : { kind: 'land', name };
  return trickKey(name) === trickKey(g.trick) ? { kind: 'land', name } : approach || late ? null : { kind: 'miss' };
}
// tricks that count: not a plain hop, a roll or something you do without trying
const PLAIN = new Set(['', 'ollie', 'nollie', 'drop', 'air', 'revert', 'powerslide', 'slide save', 'manual', 'nose manual', 'pivot', 'boneless', 'skitch', 'coffin']);
export const counts = (name) => !PLAIN.has(trickKey(name));

export function newGame(players) {
  return { v: 1, n: 1, phase: 'set', turn: 0, trick: null, used: [], res: {}, tries: {}, msg: null, players: players.map((p) => ({ id: p.id, name: p.name, l: 0, out: 0 })) };
}
const copy = (g) => ({ ...g, used: g.used.slice(), res: { ...g.res }, tries: { ...g.tries }, players: g.players.map((p) => ({ ...p })) });
export const alive = (g) => g.players.filter((p) => !p.out);
export const setter = (g) => g.players[g.turn] || null;
export const player = (g, id) => g.players.find((p) => p.id === id) || null;
const said = (m) => ({ kind: null, by: null, late: false, trick: '', hit: [], miss: [], out: [], ...m });
const step = (g, phase) => { g.n++; g.phase = phase; g.res = {}; g.tries = {}; };
function passSet(g) {
  for (let k = 1; k <= g.players.length; k++) { const i = (g.turn + k) % g.players.length; if (!g.players[i].out) { g.turn = i; return; } }
}
function finish(g) { if (alive(g).length > 1) return false; step(g, 'over'); return true; }

// Whose go it is right now: the setter while setting; while matching, everyone still in who hasn't
// landed it or used up their goes.
export function canGo(g, id) {
  const p = player(g, id); if (!p || p.out) return false;
  if (g.phase === 'set') return setter(g).id === id;
  return g.phase === 'match' && setter(g).id !== id && !g.res[id];
}
// goes at a match: one, but two when the next letter would put you out
export const goes = (p) => (p.l === WORD.length - 1 ? 2 : 1);

// One result: id landed `trick`, or missed. k = how many results of theirs this step already has (a
// repeat of a message changes nothing). Returns the new game, or null when it doesn't count.
export function report(g0, id, n, k, kind, trick) {
  if (!g0 || n !== g0.n || !canGo(g0, id) || k !== (g0.tries[id] || 0)) return null;
  const g = copy(g0), p = player(g, id); g.v++;
  if (g.phase === 'set') {
    if (kind === 'land') {
      const key = trickKey(trick); if (!counts(trick) || g.used.includes(key)) return null;
      g.used.push(key); g.trick = String(trick).slice(0, 80); step(g, 'match');
      return g;
    }
    g.msg = said({ kind: 'pass', by: id }); passSet(g); step(g, 'show'); g.trick = null;
    return g;
  }
  g.tries[id] = k + 1;
  if (kind === 'land') { if (trickKey(trick) !== trickKey(g.trick)) return null; g.res[id] = 'land'; } else if (k + 1 >= goes(p)) g.res[id] = 'miss';
  return settle(g);
}
// everyone has had their go: hand out the letters
function settle(g, force = false) {
  const due = alive(g).filter((p) => p.id !== setter(g).id);
  if (!force && due.some((p) => !g.res[p.id])) return g;
  const hit = [], miss = [], out = [];
  for (const p of due) if (g.res[p.id] === 'land') hit.push(p.id); else { p.l++; miss.push(p.id); if (p.l >= WORD.length) { p.out = g.n; out.push(p.id); } }
  g.msg = said({ kind: 'match', by: setter(g).id, trick: g.trick, hit, miss, out });
  if (!finish(g)) step(g, 'show');
  return g;
}
// The clock ran out on this step.
export function expire(g0) {
  if (!g0 || g0.phase === 'over') return null;
  const g = copy(g0); g.v++;
  if (g.phase === 'set') { g.msg = said({ kind: 'pass', by: setter(g).id, late: true }); passSet(g); step(g, 'show'); g.trick = null; return g; }
  if (g.phase === 'match') return settle(g, true);
  g.msg = null; g.trick = null; step(g, 'set'); return g;
}
// Somebody left for good: they're out, and the game moves on without them.
export function drop(g0, id) {
  const p0 = player(g0, id); if (!p0 || p0.out || g0.phase === 'over') return null;
  const g = copy(g0), p = player(g, id), was = setter(g).id === id; g.v++;
  p.out = g.n; p.gone = true;
  if (finish(g)) return g;
  if (was) { g.msg = said({ kind: 'left', by: id }); passSet(g); step(g, 'show'); g.trick = null; return g; }
  return g.phase === 'match' ? settle(g) : g;
}
// Standings: whoever is still in first (fewest letters), then the last to go out.
export function standings(g) {
  const val = (p) => (p.out ? p.out : 1e6 + (WORD.length - p.l) * 1000);
  return g.players.map((p) => ({ id: p.id, name: p.name, l: p.l, out: !!p.out, value: val(p) }));
}
// Off the wire: only the right shapes get in (any member's browser can send anything).
export function cleanGame(w) {
  if (!w || typeof w !== 'object' || !Array.isArray(w.players) || w.players.length < 1 || w.players.length > 8) return null;
  const int = (v, hi) => Math.max(0, Math.min(hi, Math.floor(Number(v) || 0))), str = (v, n) => String(v == null ? '' : v).slice(0, n);
  const ids = new Set(), players = [];
  for (const p of w.players) { const id = str(p && p.id, 80); if (!id || ids.has(id)) return null; ids.add(id); players.push({ id, name: str(p.name, 16) || 'Skater', l: int(p.l, 5), out: int(p.out, 1e6), ...(p.gone ? { gone: true } : {}) }); }
  if (!['set', 'match', 'show', 'over'].includes(w.phase)) return null;
  const res = {}, tries = {};
  for (const id of ids) { const r = (w.res || {})[id]; if (r === 'land' || r === 'miss') res[id] = r; const t = int((w.tries || {})[id], 9); if (t) tries[id] = t; }
  const list = (a) => (Array.isArray(a) ? a.filter((x) => ids.has(x)) : []), m = w.msg;
  const msg = m && ['pass', 'match', 'left'].includes(m.kind) ? { kind: m.kind, by: ids.has(m.by) ? m.by : null, late: !!m.late, trick: str(m.trick, 80), hit: list(m.hit), miss: list(m.miss), out: list(m.out) } : null;
  return { v: int(w.v, 1e9), n: int(w.n, 1e6), phase: w.phase, turn: Math.min(players.length - 1, int(w.turn, 7)), trick: w.trick ? str(w.trick, 80) : null, used: (Array.isArray(w.used) ? w.used : []).slice(-200).map((u) => str(u, 80)), res, tries, msg, players };
}

// What the HUD says to one member: { you, head, trick, note, go }. go: it's your turn to do something.
export function describe(g, me) {
  const nm = (id) => { const p = player(g, id); return !p ? 'Someone' : p.id === me ? 'You' : p.name; }, list = (ids) => ids.map(nm).join(', ').replace(/, ([^,]*)$/, ' and $1');
  const s = setter(g), mine = s && s.id === me, p = player(g, me), inIt = !!(p && !p.out), v = (id, a, b) => (id === me ? a : b), m = g.msg;
  if (g.phase === 'over') { const w = alive(g)[0]; return { go: false, head: w ? `${nm(w.id)} ${v(w.id, 'win', 'wins')}` : 'Game over', trick: '', note: 'Last one in' }; }
  if (g.phase === 'set') return mine ? { go: true, head: 'Your set', trick: '', note: 'Land a flip, spin, grab or grind' } : { go: false, head: `${nm(s.id)} sets`, trick: '', note: inIt ? 'Get ready to match it' : 'Watching' };
  if (g.phase === 'match') {
    if (mine || !inIt) { const left = alive(g).filter((q) => q.id !== s.id && !g.res[q.id]).length; return { go: false, head: mine ? 'You landed it' : `${nm(s.id)} set`, trick: g.trick, note: `${left} still to match it` }; }
    if (g.res[me]) return { go: false, head: g.res[me] === 'land' ? 'Matched' : 'Missed', trick: g.trick, note: 'Waiting for the others' };
    const left = goes(p) - (g.tries[me] || 0);
    return { go: true, head: 'Match it', trick: g.trick, note: goes(p) > 1 ? (left > 1 ? 'Two goes: next letter puts you out' : 'Last go') : 'One go' };
  }
  if (!m) return { go: false, head: 'Next set', trick: '', note: `${nm(s.id)} up next` };
  if (m.kind !== 'match') return { go: false, head: m.kind === 'left' ? `${nm(m.by)} left` : `${nm(m.by)} missed the set`, trick: '', note: `${s.id === me ? 'Your set' : `${nm(s.id)} sets`} next` };
  return { go: false, head: m.miss.length ? `${list(m.miss)} ${m.miss.length === 1 && m.miss[0] !== me ? 'takes' : 'take'} a letter` : 'Everyone matched', trick: m.trick, note: m.out.length ? `${list(m.out)} out` : `${s.id === me ? 'You keep' : `${nm(s.id)} keeps`} the set` };
}
