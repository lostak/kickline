// Parties: a group of friends that skates together from park to park.
// One member is the leader. The leader picks the park (everyone follows) and the session options:
// a game mode and a length (no time limit by default, or a timed round such as 2 minutes).
// The party lives in its own room ("party-CODE"), separate from the park room where the riders'
// ghosts travel, so it survives park changes and the globe. Pure logic: no DOM, injectable clock.
//
// Wire messages on the party room (all carry `from` via the transport):
//   state  { st: { v, leader, place, opts, round } }   leader only; round times are RELATIVE
//          (startIn / endIn ms from when it was sent), so device clocks never need to agree;
//          members go by the copy whose sender's clock they knew best (errorOf), and before they
//          know it both ways by the earliest (the quickest delivery is the truest)
//   hi     { at, score? }                             everyone, on change and every beat
//   score  { round, pts, best, n, own?, race?, falls? }      cumulative totals for this round (idempotent); own: my line on each edge (own.js)
//   skate  { round, n, k, kind, trick }                a go in a Game of S.K.A.T.E. (skate.js), to the leader, who keeps the game
import { makeInvite } from './session.js';
import { cleanIn } from '../wordfilter.js';
import { claim, mergeClaims, owners, spotsOf } from './own.js';
import { RACE_DRY, wetRace } from '../outrun.js';
import { newKeep, heard, cleanKeep, leftOf } from './keep.js';
import { bingo, bingoValue, cleanCard, cleanMarks, mark, mergeMarks, noMarks } from './bingo.js';
import { TAG, TAG_MIN, newTag, passTag, laterTag, cleanTag, canTag, freeFor, nearest } from './tag.js';
import { RACE, cleanRoute, cleanScore, raceRead, raceScore, through } from './race.js';
import { newGame, report, expire, drop, standings, cleanGame, phaseMs, canGo, MIN_PLAYERS } from './skate.js';

export const PARTY_MAX = 8;
export const LENGTHS = [0, 1, 2, 3, 5, 10];          // minutes; 0 = no time limit
export const MODES = {
  free: { name: 'Free skate', short: 'Free skate', desc: 'Just skate together. Points are tallied for fun, and tricks landed side by side pay Doubles.', unit: 'pts' },
  points: { name: 'Most points', short: 'Points', desc: 'Every banked combo adds up. Highest total wins.', unit: 'pts' },
  line: { name: 'Best line', short: 'Best line', desc: 'Only your single best banked combo counts.', unit: 'pts' },
  tricks: { name: 'Trick hunt', short: 'Trick hunt', desc: 'Most different tricks landed in banked combos.', unit: 'tricks' },
  air: { name: 'Big air', short: 'Big air', desc: 'Your highest single air, in meters above where you took off.', unit: 'm' },
  judged: { name: 'Judged runs', short: 'Judged', desc: 'The five judges of the Opens watch all of you. A run is 45 seconds from your first trick. Skate as many as you like: your best one counts.', unit: 'of 100' },
  skate: { name: 'Game of S.K.A.T.E.', short: 'S.K.A.T.E.', desc: 'One sets a trick, everyone else has to land the same one. Miss and take a letter. Last one in wins.', unit: 'letters' },
  own: { name: 'Own the spot', short: 'Own the spot', desc: 'Grind something in a line and bank it: it turns your color. Somebody banks a bigger line on it, and it\'s theirs. Most spots wins.', unit: 'spots' },
  race: { name: 'Race', short: 'Race', desc: 'Everyone from one line, through the rings around the park and home again, or straight down the streets where there is a hill. First one through them all wins. A new way every time. Down the river in Dry Fork, the water comes too.', unit: 'rings' },
  tag: { name: 'Tag', short: 'Tag', desc: 'One of you is it, and pushes a little faster. Touch somebody and it\'s them. Nobody can be tagged on a rail. Longest free wins.', unit: 's' },
  keep: { name: 'Keep it alive', short: 'Keep it alive', desc: 'All of you against one clock. Every line anybody banks puts time back on it, a slam takes 2 seconds off, and it gets harder. How long can you last?', unit: 's' },
  bingo: { name: 'Bingo', short: 'Bingo', desc: 'The same card of nine for everybody. Bank a line with one of them in it and it\'s marked on yours. First to three in a row wins.', unit: 'marks' },
  slam: { name: 'Slam contest', short: 'Slams', desc: 'Bail on purpose. The hardest slam (fastest when it went wrong) wins.', unit: 'km/h' },
};
export const DEFAULT_OPTS = { mode: 'free', minutes: 0, moon: false };
export const ROUND_LEAD = 5000;      // countdown before a round starts
export const GRACE = 1500;           // late scores still count this long after the clock runs out
export const JOIN_WAIT = 6000;       // nobody answers a code in this long: the earliest one here leads
export const BEAT_MS = 2000;
// Members say where they are when it changes, and repeat it this often in case one was lost.
// (The free relay counts every message once per receiver: 8 members saying hi every 2 s was
// a third of the whole project's 100 a second.) Presence already tells who is still here.
export const HI_EVERY = 6000;
// a leader we can't see in the room and haven't heard a word from in this long is taken as gone
// (a phone or a busy tab can stall for several seconds without having left)
export const LEADER_GONE = 12000;
export const CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;
// Clock links: every message carries the sender's clock (ts). For each sender a member keeps the
// smallest (my clock - ts) seen: their clock offset plus the quickest trip. A round time sent as
// "ends in X ms" is then placed at ts + X + that offset, so a copy that sat in a busy tab or a slow
// link lands where the quickest one would have. The smallest creeps up by SKEW_AGE ms a second
// (0.3 s a minute), so one freak sample can't stick for ever; a fresh quick trip wins at once, and a
// sample SKEW_STEP above it means the sender's clock was stepped back, so it starts over from there.
// Two-way (Dec 20): each member also sends the smallest offsets it holds for the others (`sk`). With
// both directions, half the difference is the clock offset alone (NTP's trick), so a link that is slow
// both ways (a starved tab, a phone on a bad network) no longer makes every time land that much late.
// An answer older than BACK_FRESH is not used (one-way, as before).
export const SKEW_AGE = 0.005;
export const BACK_FRESH = 60000;
export const SKEW_STEP = 10000;
export const STEER_MIN = 60;         // a round that is on is moved at least this much a copy, ms (Party.steer)
export function skewSample(cur, sample, now) {
  if (!Number.isFinite(sample)) return cur;
  if (!cur) return { min: sample, at: now };
  const aged = cur.min + Math.max(0, now - cur.at) * SKEW_AGE;
  return sample <= aged || sample > aged + SKEW_STEP ? { min: sample, at: now } : { min: aged, at: now };
}

export const partyRoom = (code) => `party-${code}`;
// the park room a party skates in: one per place the leader picked (seq), so a member who wandered
// off to another park never shows up as a ghost in the wrong place
export const partyParkRoom = (code, seq) => `pt-${code}-${seq}`;
export const lengthLabel = (m) => (m ? `${m} min` : 'No time limit');
export const cleanOpts = (o = {}) => ({
  mode: MODES[o.mode] ? o.mode : DEFAULT_OPTS.mode,
  minutes: LENGTHS.includes(Number(o.minutes)) ? Number(o.minutes) : DEFAULT_OPTS.minutes,
  moon: o.moon === true,                              // everyone skates in moon gravity
});
// Someone out of the room this long during a Game of S.K.A.T.E. has left it (a phone can drop out for a moment).
export const SKATE_GONE = 15000;
// a free skate with no time limit needs no round: you just skate
export const needsRound = (o) => o.mode !== 'free' || o.minutes > 0;

// "#party/CODE" (also accepts lower case) → CODE, else null
export function parsePartyHash(h) {
  const m = /^party\/([A-Za-z2-9]{6})$/.exec(String(h || ''));
  if (!m) return null;
  const c = m[1].toUpperCase();
  return CODE_RE.test(c) ? c : null;
}
export const newPartyCode = makeInvite;

// what a place looks like on the wire: only what's needed to load it again, nothing else
export function cleanPlace(p) {
  if (!p) return null;
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const str = (v, n = 120) => (v == null ? undefined : String(v).slice(0, n));
  return {
    key: str(p.key, 200), name: str(p.name) || 'Skatepark', lat: num(p.lat), lon: num(p.lon),
    id: str(p.id, 200), osm: !!p.osm, featuredId: str(p.featuredId, 80), city: str(p.city), spot: str(p.spot, 80),
    improvised: !!p.improvised, seq: Math.max(0, Math.floor(num(p.seq))),
  };
}

// standard competition ranking (1, 1, 3) on the mode's number; ties keep a stable name order
// (air is kept in centimetres and slams in km/h, both whole numbers)
export function rankRows(rows, mode) {
  const val = (r) => (mode === 'skate' ? r.sk : mode === 'bingo' ? r.marked : mode === 'own' ? r.spots : mode === 'race' ? r.race : mode === 'tag' ? r.free : mode === 'keep' ? r.on : mode === 'line' ? r.best : mode === 'tricks' ? r.n : mode === 'air' ? r.air : mode === 'slam' ? r.slam : mode === 'judged' ? Math.max(r.jd || 0, r.run || 0) : r.pts);
  const out = rows.map((r) => ({ ...r, value: val(r) || 0 })).sort((a, b) => b.value - a.value || String(a.name).localeCompare(String(b.name)) || String(a.id).localeCompare(String(b.id)));
  out.forEach((r, i) => { r.place = i && r.value === out[i - 1].value ? out[i - 1].place : i + 1; });
  return out;
}

// who leads when the leader is gone (or nobody has said yet): the earliest to join, then lowest id
export function successor(members) {
  return [...members].sort((a, b) => (a.since || 0) - (b.since || 0) || String(a.id).localeCompare(String(b.id)))[0] || null;
}

// how long a round went on, ms, as whoever leads it counted: two screens that each worked it out from when the news came
// were a few ms apart, and now and then a whole second in the table
const lenOf = (r) => r.len ?? r.end - r.start;
const cleanLen = (w) => (w.endIn != null && Number.isFinite(w.len) && w.len >= 0 ? w.len : null);
export class Party {
  constructor(transport, me, opts = {}) {
    this.t = transport;
    this.now = opts.now || (() => Date.now()); this.rnd = opts.rnd || Math.random;
    this.code = opts.code || newPartyCode();
    this.me = { ...me, since: me.since || this.now() };
    this.onChange = opts.onChange || (() => {});
    this.creating = !!opts.create;
    this.peers = new Map();          // id → { id, name, color, since, at }
    this.state = null;               // { v, leader, place, opts, round }
    this.round = null;               // local: { id, start, end|null, by, mode, minutes, ended }
    this.scores = new Map();         // id → { name, pts, best, n } for this.round
    this.mine = { pts: 0, best: 0, names: new Set(), air: 0, slam: 0, jd: 0, run: 0, own: {}, race: 0, marks: noMarks(), since: null, falls: 0 };
    this.at = null;                  // seq of the party place I'm at (null = not there)
    this.skews = new Map();          // sender id → { min, at }: their clock + quickest trip (skewSample)
    this.backs = new Map();          // sender id → { min, at }: the same, as they measure MY clock (their sk)
    this.timers = opts.timers !== false;
    this.full = false;
    this.seen = new Set();           // everyone who has been here, so "gone" means really gone
    this.heard = 0;                  // when the leader last spoke
    this.lastFrom = new Map();       // id → when we last heard anything from them
    transport.onMessage((m, from) => this.receive(m, from));
    transport.onPeers((list) => this.syncPeers(list));
    this.status = 'live';
    if (transport.onStatus) transport.onStatus((st) => this.setStatus(st));
  }
  // the relay dropped and came back: whatever we said meanwhile was lost, so say it again now
  // (the leader's state first, so nobody who stayed connected takes over a leader who was only away)
  setStatus(st) {
    if (st === this.status) return;
    const was = this.status; this.status = st;
    if (st === 'live' && was !== 'live' && this.joined) {
      if (this.isLeader) this.broadcast();
      this.sendHi();
    }
    this.onChange('status');
  }

  // ---- membership ----
  async join() {
    this.joinedAt = this.now();
    await this.t.join(partyRoom(this.code), this.me);
    this.joined = true;
    if (this.creating) this.lead({ v: 1, leader: this.me.id, place: null, opts: { ...DEFAULT_OPTS }, round: null });
    else this.sendHi();
    if (this.timers) this.timer = setInterval(() => this.beat(), BEAT_MS / 2);
    this.onChange('joined');
  }
  leave() {
    if (this.timer) clearInterval(this.timer);
    if (this.joined) this.t.leave();
    this.joined = false; this.peers.clear();
    this.onChange('left');
  }
  members() {
    const list = [{ ...this.me, at: this.at, you: true }, ...[...this.peers.values()].map((p) => ({ ...p }))];
    return list.sort((a, b) => (a.since || 0) - (b.since || 0) || String(a.id).localeCompare(String(b.id)));
  }
  get count() { return this.peers.size + 1; }
  get leaderId() { return this.state ? this.state.leader : null; }
  get isLeader() { return !!this.state && this.state.leader === this.me.id; }
  get leader() { const id = this.leaderId; return id === this.me.id ? { ...this.me, you: true } : this.peers.get(id) || null; }
  get place() { return this.state ? this.state.place : null; }
  get opts() { return this.state ? this.state.opts : { ...DEFAULT_OPTS }; }

  syncPeers(list) {
    list = cleanIn(list, 'Skater');
    const ids = new Set(list.map((p) => p.id));
    let changed = false;
    for (const id of [...this.peers.keys()]) if (!ids.has(id)) { this.peers.delete(id); changed = true; }
    for (const p of list) {
      if (!p || !p.id || p.id === this.me.id) continue;
      const cur = this.peers.get(p.id);
      this.seen.add(p.id);
      if (!cur) { this.peers.set(p.id, { id: p.id, user: p.user, name: p.name, color: p.color, since: Number(p.since) || 0, at: null }); changed = true; }
      else if (cur.name !== p.name || cur.color !== p.color) { Object.assign(cur, { name: p.name, color: p.color }); changed = true; }
    }
    // the 9th to arrive (by join time) is turned away
    const rank = this.members().findIndex((m) => m.you);
    if (rank >= PARTY_MAX && !this.isLeader) { this.full = true; this.onChange('full'); return; }
    if (changed) {
      this.checkLeader();
      if (this.isLeader) this.broadcast();         // newcomers get the state right away
      this.onChange('peers');
    }
  }

  // the leader left: the earliest-joined member takes over, keeping the place, options and round
  // (a leader we've never seen in the room yet may just be slow to show up: wait for `force`)
  checkLeader(force = false) {
    if (!this.state) return;
    if (this.state.leader === this.me.id || this.peers.has(this.state.leader)) return;
    if (!force && !this.seen.has(this.state.leader)) return;
    const next = successor(this.members());
    if (!next) return;
    // `took` marks a takeover (not a handover): if the old leader was only stalled, it takes the lead back
    if (next.id === this.me.id) this.lead({ ...this.state, v: this.state.v + 1, leader: this.me.id, took: this.state.leader }, true);
    else { this.state = { ...this.state, leader: next.id }; this.onChange('leader'); }
  }

  // per second (timer) or by hand in tests
  beat() {
    if (!this.joined) return;
    const now = this.now();
    if (!this.state && now - this.joinedAt >= JOIN_WAIT) {
      // nobody leads this code: the earliest one here starts it up
      const next = successor(this.members());
      if (next && next.id === this.me.id) this.lead({ v: 1, leader: this.me.id, place: null, opts: { ...DEFAULT_OPTS }, round: null });
    }
    // the leader went quiet and never showed up in the room: treat as gone
    if (this.state && !this.isLeader && !this.peers.has(this.state.leader)
      && now - Math.max(this.heard, this.lastFrom.get(this.state.leader) || 0) > LEADER_GONE) this.checkLeader(true);
    this.skateBeat(now); this.raceBeat(now); this.tagBeat(now); this.keepTick(now); this.bingoBeat(now);
    this.roundState();                               // fires 'roundEnd' when the clock runs out
    if (now - (this.lastBeat || 0) >= BEAT_MS) {
      this.lastBeat = now;
      if (this.peers.size) {                         // nobody else here: nothing to tell anyone
        if (this.isLeader) this.broadcast();
        // handed the lead on: repeat the handover until the new leader speaks (a lost one heals)
        else if (this.handoff && this.state && this.state.leader === this.handoff.id && this.handoff.n-- > 0) this.broadcast(true);
        if (now - (this.lastHi || -Infinity) >= HI_EVERY) this.sendHi();
      }
    }
  }

  // ---- leader actions ----
  lead(st, announce = true) {
    this.state = { ...st, opts: cleanOpts(st.opts) };
    if (announce) this.broadcast(true);
    this.onChange('state');
  }
  bump(patch) {
    if (!this.isLeader) return false;
    this.lead({ ...this.state, ...patch, v: this.state.v + 1 });
    return true;
  }
  // the leader loaded a park: everyone follows (a round in progress is called off)
  setPlace(place) {
    if (!this.isLeader) return false;
    const seq = ((this.state.place && this.state.place.seq) || 0) + 1;
    this.at = seq;
    this.clearRound();
    return this.bump({ place: cleanPlace({ ...place, seq }), round: null });
  }
  setOpts(o) {
    if (!this.isLeader) return false;
    const next = cleanOpts({ ...this.state.opts, ...o });
    const ph = this.roundState();
    if (ph && (ph.phase === 'countdown' || ph.phase === 'live')) return false;   // not mid-round
    return this.bump({ opts: next });
  }
  // card: nine squares, for Bingo (bingo.js newCard, the same)
  // route: the way round, for a race (race.js planRace, by whoever has the park loaded)
  startRound({ route = null, card = null } = {}) {
    if (!this.isLeader || !this.state.place) return false;
    if (this.state.opts.mode === 'race' && !(route = cleanRoute(route))) return false;
    if (this.state.opts.mode === 'bingo' && !(card = cleanCard(card))) return false;
    const ph = this.roundState();
    if (ph && ph.phase !== 'over') return false;
    const o = this.state.opts, now = this.now();
    let players = null;
    if (o.mode === 'skate') {
      // whoever is at the park plays, in the order they joined the party, starting with a different one each time
      players = this.members().filter((m) => m.at === this.state.place.seq);
      if (players.length < MIN_PLAYERS) return false;
      const k = (this.games = (this.games || 0) + 1) - 1;
      players = players.map((_, i) => players[(i + k) % players.length]);
    }
    // Tag: whoever is at the park, a different one is it each time
    let tag = null; if (o.mode === 'tag') { const here = this.members().filter((m) => m.at === this.state.place.seq); if (here.length < TAG_MIN) return false; this.tags = (this.tags ?? Math.floor(this.rnd() * here.length)) + 1; tag = newTag(here[this.tags % here.length].id); }
    const id = `${this.me.id.slice(0, 6)}-${now.toString(36)}`;
    const start = now + ROUND_LEAD;
    const mins = players || o.mode === 'keep' ? 0 : o.minutes;            // S.K.A.T.E. runs until there's a winner, Keep it alive until its own clock is out
    const keep = o.mode === 'keep' ? newKeep(this.members().filter((m) => m.at === this.state.place.seq).length) : null;
    this.setRound({ id, start, end: mins ? start + mins * 60000 : null, by: this.me.name, mode: o.mode, minutes: mins, ...(o.mode === 'race' && { route }), ...(o.mode === 'bingo' && { card }), ...(tag && { tag }), ...(keep && { keep }) });
    if (players) { this.round.game = newGame(players); this.round.due = start + phaseMs(this.round.game); }
    return this.bump({ round: this.wireRound() });
  }
  // stops the clock now (a no-limit round needs this; a timed one can be cut short)
  endRound() {
    if (!this.isLeader || !this.round || this.round.ended) return false;
    const now = this.now();
    if (now < this.round.start) { this.clearRound(); return this.bump({ round: null }); }   // called off in the countdown
    this.round.end = Math.min(this.round.end || Infinity, now); this.round.len = null;
    return this.bump({ round: this.wireRound() });
  }
  promote(id) {
    if (!this.isLeader || !this.peers.has(id)) return false;
    this.handoff = { id, n: 5 };
    return this.bump({ leader: id, took: null });
  }

  // ---- what everyone sends ----
  // (force: the leader's own change, sent even when it hands the lead to someone else)
  broadcast(force = false) {
    if (!this.joined || !(force || this.isLeader)) return;
    this.t.send({ type: 'state', st: { ...this.state, round: this.wireRound() }, ts: this.now(), sk: this.skewTable() });
  }
  wireRound() {
    const r = this.round; if (!r) return null;
    const now = this.now();
    return { id: r.id, startIn: r.start - now, endIn: r.end == null ? null : r.end - now, ...(r.end != null && { len: lenOf(r) }), by: r.by, mode: r.mode, minutes: r.minutes, ...(r.route && { route: r.route }), ...(r.card && { card: r.card }), ...(r.tag && { tag: r.tag }), ...(r.keep && { keep: r.keep }), ...(r.game ? { game: r.game, dueIn: r.due == null ? null : r.due - now } : {}) };
  }
  sendHi() {
    if (!this.joined) return;
    this.lastHi = this.now();
    this.t.send({ type: 'hi', at: this.at, ts: this.now(), sk: this.skewTable() });
    if (this.round && this.round.scored) this.sendScore();
  }
  // what I measure of each sender's clock (whole ms), so they can measure the other direction; only
  // links I've heard on lately (an old, aged-up value would skew their estimate)
  skewTable(now = this.now()) {
    const out = {};
    for (const [id, k] of this.skews) if (now - k.at <= BACK_FRESH) out[id] = Math.round(k.min);
    return out;
  }
  sendScore() {
    if (!this.joined || !this.round) return;
    const s = this.scores.get(this.me.id); if (!s) return;
    this.t.send({ type: 'score', round: this.round.id, pts: s.pts, best: s.best, n: s.n, air: s.air || 0, slam: s.slam || 0, ...(this.round.mode === 'judged' && { jd: s.jd || 0, run: s.run || 0 }), ...(this.round.mode === 'own' && { own: s.own }), ...(this.round.mode === 'race' && { race: s.race }), ...(this.round.card && { marks: s.marks }), ...(this.round.mode === 'tag' && { since: s.since }), ...(this.round.mode === 'keep' && { falls: s.falls }) });
  }
  // I loaded the party's place (seq), or left it (null)
  arrive(seq) { this.at = seq; this.sendHi(); this.onChange('at'); }

  // a combo banked by me: counts only while the round is live
  bank(res) {
    const st = this.roundState();
    if (!st || st.phase !== 'live' || !res || st.mode === 'skate') return false;
    const m = this.mine;
    m.pts += Math.max(0, Math.round(res.value || 0));
    m.best = Math.max(m.best, Math.round(res.value || 0));
    for (const n of res.names || []) m.names.add(n);
    if (st.mode === 'own' && res.edges) claim(m.own, res.edges, res.value);
    if (this.round.card) m.marks = mark(this.round.card, m.marks, res, this.now() - this.round.start) || m.marks;
    return this.mineChanged();
  }
  // ---- Bingo ----
  // leader: somebody has three in a row. Late news of an earlier row still counts, then it's over, at the moment of the first
  bingoBeat(now) {
    const r = this.round; if (!this.isLeader || !r || r.ended || !r.card || r.end != null && r.won) return;
    const rows = [...this.scores.values()].map((s) => s.marks && bingo(s.marks)).filter(Boolean); if (!rows.length) return;
    const end = r.start + Math.min(...rows.map((q) => q.ms)); if (now < end + GRACE || (r.end != null && r.end <= end)) return;
    r.end = end; r.len = null; r.won = true; this.bump({ round: this.wireRound() });
  }
  // ---- Race ----
  // where I am, every frame: through the next ring? -> how many are behind me now, or 0 for nothing new
  ride(pos) {
    const st = this.roundState(), r = this.round, m = this.mine; if (!st || st.mode !== 'race') return 0;
    const was = m.last || pos; m.last = { x: pos.x, z: pos.z }; if (st.phase !== 'live' || this.at !== (this.place || {}).seq) return 0;
    const n = raceRead(m.race).n; if (!through(r.route, n, was, pos)) return 0;
    m.race = raceScore(n + 1, this.now() - r.start); this.mineChanged(); return n + 1;
  }
  // leader: once the first is home the others get a while, and nobody waits for riders who are all home
  raceBeat(now) {
    const r = this.round; if (!this.isLeader || !r || r.ended || r.mode !== 'race' || now < r.start) return;
    const all = this.results('race').filter((x) => !x.gone && (x.value > 0 || (this.members().find((m) => m.id === x.id) || {}).at === (this.place || {}).seq)), home = all.filter((x) => raceRead(x.value).n >= r.route.length - 1);
    // (the river has been all the way down: whoever isn't home is wet)
    if (wetRace(this.place, r.route) && now >= r.start + RACE_DRY && (r.end == null || r.end > now)) { r.end = now; return this.bump({ round: this.wireRound() }); }
    if (!home.length) return;
    const last = Math.max(...home.map((x) => raceRead(x.value).ms)), end = home.length === all.length ? now : r.start + Math.min(...home.map((x) => raceRead(x.value).ms)) + RACE.wait;
    if (r.end == null || end < r.end - 500) { r.end = Math.max(end, r.start + last); this.bump({ round: this.wireRound() }); }
  }
  // ---- Tag ----
  // every frame: me, and the riders I can see. -> who I just tagged, or null
  tagTick(pos, others) {
    const st = this.roundState(), r = this.round; if (!st || st.mode !== 'tag' || !r.tag || st.phase !== 'live' || this.at !== (this.place || {}).seq) return null;
    if (this.mine.since == null) { this.mine.since = st.elapsed < 3000 ? 0 : Math.round(st.elapsed); this.mineChanged(); }
    // (where everybody was when they last really moved, for the leader: tagBeat)
    const now = this.now(), W = this.moved || (this.moved = new Map()), here = new Set(this.members().filter((m) => m.at === this.at).map((m) => m.id));
    for (const o of [{ id: this.me.id, s: { pos } }, ...others]) { const w = W.get(o.id), p = o.s && o.s.pos; if (p && (!w || w.id !== r.id || Math.hypot(w.x - p.x, w.z - p.z) > 1.5)) W.set(o.id, { id: r.id, x: p.x, z: p.z, t: now }); }
    // (beamed in next to somebody, by Go to or a restart: the same wait again)
    const l = this.lastPos; this.lastPos = { x: pos.x, z: pos.z }; if (l && Math.hypot(l.x - pos.x, l.z - pos.z) > 6) this.beamed = now;
    if (!canTag(r.tag, this.me.id, st.elapsed) || now - (this.beamed ?? -Infinity) < TAG.head) return null;
    const n = nearest(pos, others.filter((o) => here.has(o.id))); if (!n || !n.touch) return null;
    this.passed = 4; this.setTag(passTag(r.tag, n.id, st.elapsed)); this.sendTag(); return n.id;
  }
  sendTag() { if (this.joined && this.round && this.round.tag) this.t.send({ type: 'tag', round: this.round.id, tag: this.round.tag }); }
  setTag(t) {
    const r = this.round; if (!r || !t) return false; const b = laterTag(r.tag, t); if (JSON.stringify(b) === JSON.stringify(r.tag)) return false;
    r.tag = b; if (r.ended) { this.onChange('score'); return true; } this.onChange('tag'); return true;
  }
  tagBeat(now) {
    const r = this.round; if (!r || !r.tag || r.ended || now < r.start) return;
    if (this.passed > 0 && r.tag.from === this.me.id) { this.passed--; this.sendTag(); } else this.passed = 0;      // (said again a few times: one may get lost)
    if (!this.isLeader || (r.end != null && now >= r.end)) return;
    const it = r.tag.it, here = this.members().filter((m) => m.at === (this.place || {}).seq), rest = here.filter((m) => m.id !== it), w = (this.moved || new Map()).get(it), dt = this.status === 'live' ? Math.min(BEAT_MS, Math.max(0, now - (this.tagBeatAt ?? now))) : 0; this.tagBeatAt = now;
    this.itGone = here.some((m) => m.id === it) ? 0 : (this.itGone || 0) + dt;
    const still = w && w.id === r.id ? now - Math.max(w.t, r.start + r.tag.at) : 0; if (!rest.length || (this.itGone < TAG.gone && still < TAG.idle)) return;
    this.itGone = 0; this.setTag(passTag(r.tag, rest[r.tag.n % rest.length].id, now - r.start, null)); this.bump({ round: this.wireRound() });
  }
  // ---- Keep it alive ----
  // somebody's totals: what they do to the clock. The leader tells everyone, twice a second at most (keepTick)
  keepHear(id) {
    const r = this.round, s = this.scores.get(id); if (!r || !r.keep || !s || r.ended) return; const el = this.now() - r.start; if (el < 0 || el > r.keep.due + GRACE) return;
    const k = heard(r.keep, id, s.pts, s.falls || 0, el); if (k === r.keep) return;
    r.keep = k; this.keepNew = true; this.onChange('keep');
  }
  // the leader's copy in place of mine, with anything on top that hadn't reached them when they sent it
  keepTake(k) { const r = this.round; if (!k || !r || !r.keep) return; const was = JSON.stringify(r.keep), said = this.keepNew; r.keep = k; for (const id of this.scores.keys()) this.keepHear(id); this.keepNew = said; if (JSON.stringify(r.keep) !== was) this.onChange('keep'); }
  // often: the leader passes on what is new, and calls it once the clock has been out long enough for a late line
  keepTick(now = this.now()) {
    const r = this.round; if (!this.isLeader || !r || !r.keep || r.ended || r.end != null || now < r.start) return;
    if (now - r.start > r.keep.due + GRACE) { r.end = r.start + r.keep.due; this.keepNew = false; this.bump({ round: this.wireRound() }); return; }
    if (this.keepNew && now - (this.keepSent || -Infinity) >= 500) { this.keepNew = false; this.keepSent = now; this.bump({ round: this.wireRound() }); }
  }
  // a landed air (metres above take-off) or a bail (speed in m/s when it went wrong), while live
  note(kind, value) {
    const st = this.roundState();
    if (!st || !(st.phase === 'live' || (kind === 'judged' && st.phase === 'scoring')) || !(value > 0)) return false;      // (the run that was on when the clock ran out counts)
    const m = this.mine;
    if (kind === 'air') m.air = Math.max(m.air, Math.min(10000, Math.round(value * 100)));
    else if (kind === 'slam') { m.falls++; m.slam = Math.max(m.slam, Math.min(1000, Math.round(value * 3.6))); }
    else if (kind === 'judged') { m.jd = Math.max(m.jd, Math.min(1000, Math.round(value * 10))); m.run = 0; }      // (what the judges gave a run, in tenths)
    else return false;
    return this.mineChanged();
  }
  // the judged run I am on, as it stands (0: none): the others see it as it goes, and where a phone stalls, or is put away, just as the clock runs out, this is
  // what it got. It may go down again, with a slam. now: a trick, told at once; in between every other second at most
  hold(value, at = false) {
    const st = this.roundState(), m = this.mine, v = Math.max(0, Math.min(1000, Math.round(value * 10))), now = this.now(); if (!st || st.mode !== 'judged' || st.phase !== 'live' || v === m.run || (!at && now - (this.held || -Infinity) < 2000)) return false;
    this.held = now; m.run = v; return this.mineChanged();
  }
  // ---- Game of S.K.A.T.E. ----
  get game() { return (this.round && this.round.game) || null; }
  // a landed trick or a slam from me, when it's my go. Everyone tells the leader, and says it again every
  // beat until the game shows it got there.
  skateGo(kind, trick = null) {
    const st = this.roundState(), g = this.game;
    if (!st || st.phase !== 'live' || !g || !canGo(g, this.me.id)) return false;
    if (this.myGo()) return false;                                            // the last one is still on its way
    const go = { n: g.n, k: g.tries[this.me.id] || 0, kind, trick };
    if (!report(g, this.me.id, go.n, go.k, kind, trick)) return false;       // wouldn't count (used already, not a trick)
    // kept until the game moves on, the leader's own too: when two of us led for a moment, the copy that wins
    // may be the one that never heard it, and then it's said again
    if (!this.goes || this.goes.n !== g.n) this.goes = { n: g.n, list: [] };
    this.goes.list[go.k] = go;
    if (this.isLeader) return this.takeGo(go, this.me.id);
    this.sendGo();
    return true;
  }
  // the go of mine the game is still missing, if any
  myGo() {
    const g = this.game; if (!g || !this.goes || this.goes.n !== g.n) return null;
    return this.goes.list[g.tries[this.me.id] || 0] || null;
  }
  sendGo() { const go = this.myGo(); if (this.joined && go) this.t.send({ type: 'skate', round: this.round.id, ...go }); }
  takeGo(m, from) {
    const st = this.roundState(); if (!this.isLeader || !st || st.phase !== 'live') return false;
    return this.setGame(report(this.game, from, m.n, m.k, m.kind === 'land' ? 'land' : 'miss', m.trick));
  }
  // leader: the game moved on, everyone hears it
  setGame(g) {
    if (!g) return false;
    const r = this.round, moved = g.n !== r.game.n;
    r.game = g; if (moved) r.due = g.phase === 'over' ? null : this.now() + phaseMs(g);
    if (g.phase === 'over') r.end = this.now();
    this.bump({ round: this.wireRound() });
    this.onChange('skate');
    return true;
  }
  skateBeat(now) {
    const r = this.round, g = this.game; if (!g || r.ended || g.phase === 'over' || now < r.start) return;
    if (!this.isLeader) { this.sendGo(); return; }
    const mine = this.myGo(); if (mine) this.takeGo(mine, this.me.id);      // (said before I took the lead)
    // how long each has been out of the room, counted only while this phone was awake and connected: one
    // that slept wakes to an empty room and would have thrown everybody else out of the game
    const here = new Set(this.members().map((m) => m.id)); this.missing = this.missing || new Map();
    const dt = this.status === 'live' ? Math.min(BEAT_MS, Math.max(0, now - (this.skateBeatAt ?? now))) : 0; this.skateBeatAt = now;
    for (const p of g.players) {
      if (here.has(p.id) || now - (this.lastFrom.get(p.id) ?? -Infinity) < BEAT_MS) { this.missing.delete(p.id); continue; }
      if (p.out) continue;
      const ms = (this.missing.get(p.id) || 0) + dt; this.missing.set(p.id, ms);
      if (ms > SKATE_GONE) { this.setGame(drop(this.game, p.id)); if (this.game.phase === 'over') return; }
    }
    if (r.due != null && now >= r.due) this.setGame(expire(this.game));
  }
  mineChanged() {
    const m = this.mine;
    this.scores.set(this.me.id, { name: this.me.name, pts: m.pts, best: m.best, n: m.names.size, air: m.air, slam: m.slam, jd: m.jd, run: m.run, own: { ...m.own }, race: m.race, marks: m.marks, since: m.since, falls: m.falls });
    this.round.scored = true; this.keepHear(this.me.id);
    this.sendScore();
    this.onChange('score');
    return true;
  }

  // ---- receiving ----
  receive(m, from) {
    m = cleanIn(m, 'Skater');
    if (!m || !from || from === this.me.id) return;
    const now = this.now();
    this.lastFrom.set(from, now);
    if (m.ts != null) { const k = skewSample(this.skews.get(from), now - Number(m.ts), now); if (k) this.skews.set(from, k); }
    if (m.sk && typeof m.sk === 'object') { const v = Number(m.sk[this.me.id]); if (Number.isFinite(v)) this.backs.set(from, { min: v, at: now }); }
    if (m.type === 'state' && m.st) return this.takeState(m.st, from, this.sentAt(m.ts, from, now));
    if (m.type === 'hi') {
      const p = this.peers.get(from);
      if (p) { const at = Number.isInteger(m.at) ? m.at : null; if (p.at !== at) { p.at = at; this.onChange('at'); } }
      // someone new asked: the leader answers straight away
      if (this.isLeader && (!p || !this.sentTo || !this.sentTo.has(from))) { (this.sentTo = this.sentTo || new Set()).add(from); this.broadcast(); }
      return;
    }
    if (m.type === 'skate') { if (this.isLeader && this.round && m.round === this.round.id && Number.isInteger(m.n) && Number.isInteger(m.k)) this.takeGo(m, from); return; }
    if (m.type === 'tag') { if (this.round && m.round === this.round.id && this.round.tag) this.setTag(cleanTag(m.tag)); return; }
    if (m.type === 'score') {
      if (!this.round || m.round !== this.round.id) return;
      const p = this.peers.get(from);
      const num = (v) => Math.max(0, Math.min(1e8, Math.round(Number(v) || 0)));
      const prev = this.scores.get(from), own = m.own || (prev && prev.own) ? mergeClaims(prev && prev.own, m.own) : null;
      const race = Math.max((prev && prev.race) || 0, cleanScore(m.race, this.round.route));
      const marks = this.round.card ? mergeMarks(prev && prev.marks, cleanMarks(m.marks)) : null;
      const row = { name: p ? p.name : 'Skater', pts: num(m.pts), best: num(m.best), n: Math.min(500, num(m.n)), air: Math.min(10000, num(m.air)), slam: Math.min(1000, num(m.slam)), ...(this.round.mode === 'judged' && { jd: Math.min(1000, num(m.jd)), run: Math.min(1000, num(m.run)) }), ...(own && { own }), ...(race && { race }), ...(marks && { marks }), ...(this.round.mode === 'tag' && { since: Math.min(num(m.since), prev && prev.since != null ? prev.since : Infinity) }), ...(this.round.keep && { falls: Math.max(num(m.falls), (prev && prev.falls) || 0) }) };
      // totals only grow within a round: an older message arriving late can't undo a newer one
      if (prev && (prev.pts > row.pts || (prev.air || 0) > row.air || (prev.slam || 0) > row.slam || (prev.jd || 0) > row.jd)) { if (m.own || marks || race > (prev.race || 0)) { prev.own = own; prev.race = race; if (marks) prev.marks = marks; this.onChange('score'); } return; }
      this.scores.set(from, row); this.keepHear(from);
      this.onChange('score');
    }
  }
  // a state from the leader. Newer versions win; the same version only from the earlier-joined leader
  // (two members who both stepped up at once settle on one)
  // when a message was sent, on my clock: its ts moved by the sender's offset + quickest trip
  // (never later than now; no ts or no offset yet: now, as before)
  sentAt(ts, from, now = this.now()) {
    const k = this.skews.get(from), t = Number(ts);
    if (!k || ts == null || !Number.isFinite(t)) return now;
    return Math.min(now, t + this.offset(from, now));
  }
  // their clock -> mine: one-way it's the smallest (mine - theirs), which still holds the quickest trip;
  // with their answer for the other direction, half the difference (each trip kept >= 0)
  offset(from, now = this.now()) {
    const k = this.skews.get(from); if (!k) return 0;
    const b = this.backs.get(from);
    if (!b || now - b.at > BACK_FRESH || -b.min > k.min) return k.min;   // none, old, or impossible (trips < 0)
    return Math.max(-b.min, Math.min(k.min, (k.min - b.min) / 2));
  }
  // how far off that can be, ms: half of what the quickest trip there and the quickest trip back took
  // together (Infinity while only one direction is known, or their answer is old)
  errorOf(from, now = this.now()) {
    const k = this.skews.get(from), b = this.backs.get(from);
    return !k || !b || now - b.at > BACK_FRESH || -b.min > k.min ? Infinity : (k.min + b.min) / 2;
  }
  takeState(st, from, sent) {
    const cur = this.state;
    // only the leader speaks for the party (or the old leader, handing over)
    if (st.leader !== from && !(cur && cur.leader === from)) return;
    // someone took over because I went quiet (a stall, not a leave) and has changed nothing since:
    // I'm here, so I lead on with the place, options and round I had (everyone takes the higher
    // version). If they already moved the party on, I follow instead.
    if (cur && cur.leader === this.me.id && st.took === this.me.id && st.leader !== this.me.id && this.joined && Number(st.v) === cur.v + 1) {
      if (st.round && this.round && String(st.round.id) === this.round.id) this.takeRound(st.round, sent, false, this.errorOf(from));    // (a game of S.K.A.T.E. went on without me)
      this.state = { ...cur, v: cur.v + 1 }; this.bump({ took: null });
      return;
    }
    if (this.handoff && from === this.handoff.id) this.handoff = null;
    const sinceOf = (id) => (id === this.me.id ? this.me.since : (this.peers.get(id) || {}).since);
    if (cur) {
      if (st.v < cur.v) return;
      if (st.v === cur.v && cur.leader !== from) {
        const a = sinceOf(from), b = sinceOf(cur.leader);
        if (!(a < b || (a === b && from < cur.leader))) return;
      }
    }
    const placeMoved = !cur || (cur.place && cur.place.seq) !== (st.place && st.place.seq);
    const optsChanged = !cur || JSON.stringify(cur.opts) !== JSON.stringify(cleanOpts(st.opts));
    const leaderChanged = !cur || cur.leader !== st.leader;
    const fresh = !cur || st.v !== cur.v || leaderChanged;     // a heartbeat repeats the same version
    this.heard = this.now();
    this.state = { v: Number(st.v) || 1, leader: st.leader, place: cleanPlace(st.place), opts: cleanOpts(st.opts), round: null, took: typeof st.took === 'string' ? st.took : null };
    if (placeMoved && this.at !== null && (!this.state.place || this.at !== this.state.place.seq)) this.at = null;
    this.takeRound(st.round, sent, true, this.errorOf(from));
    if (leaderChanged) this.onChange('leader');
    if (placeMoved) this.onChange('place');
    if (optsChanged) this.onChange('opts');
    if (fresh) this.onChange('state');
  }
  // truth: from the leader I follow, whose game replaces mine whatever it says (counting versions isn't enough:
  // two who led at once can each have counted a different go under the same number)
  takeRound(w, sent, truth = false, err = Infinity) {
    const now = this.now(), base = sent == null ? now : sent;   // base: when the leader sent it, on my clock
    const game = w && w.game ? cleanGame(w.game) : null; let due = game && w.dueIn != null && Number.isFinite(Number(w.dueIn)) ? base + Number(w.dueIn) : null;
    const tag = w && w.mode === 'tag' ? cleanTag(w.tag) : null; if (w && w.mode === 'tag' && !tag) return;
    const keep = w && w.mode === 'keep' ? cleanKeep(w.keep) : null; if (w && w.mode === 'keep' && !keep) return;
    const route = w && w.mode === 'race' ? cleanRoute(w.route) : null; if (w && w.mode === 'race' && !route) return;      // (a race without its way round is none)
    const card = w && w.mode === 'bingo' ? cleanCard(w.card) : null; if (w && w.mode === 'bingo' && !card) return;
    if (!w) { if (this.round && !this.round.ended) { this.clearRound(); this.onChange('round'); } return; }
    const dur = Number(w.minutes) > 0 ? Number(w.minutes) * 60000 : null;
    if (!this.round || this.round.id !== w.id) {
      const start = base + (Number(w.startIn) || 0);
      this.setRound({ id: String(w.id), start, end: w.endIn == null ? null : base + Number(w.endIn), by: String(w.by || 'Leader').slice(0, 16), mode: cleanOpts({ mode: w.mode }).mode, minutes: dur ? dur / 60000 : 0, ...(route && { route }), ...(card && { card }), ...(tag && { tag }), ...(keep && { keep }) });
      this.round.aim = start; this.round.err = err;
      if (game) { this.round.game = game; this.round.due = due; }
      this.round.len = cleanLen(w);
      // joined after a round already finished: show it as over, without announcing a result
      if (this.round.end != null && now > this.round.end + GRACE) this.round.ended = true;
      this.onChange('round');
      return;
    }
    // same round, heard again (the leader repeats it every beat). Each copy says "starts/ends in X
    // ms" as of when it was SENT. The start follows the best copy (steer); the end, and a turn's end,
    // are kept as far from the start as the leader has them, so they are put right along with it.
    const from0 = w.startIn == null ? NaN : Number(w.startIn), tied = Number.isFinite(from0); if (tied) this.steer(base + from0, err, now);
    const r = this.round; if (tied && due != null) due = r.start + Number(w.dueIn) - from0;
    r.len = cleanLen(w) ?? r.len; if (tag && r.tag) this.setTag(tag); if (keep && truth) this.keepTake(keep);
    if (game && r.game) {
      if (truth ? JSON.stringify(game) !== JSON.stringify(cleanGame(r.game)) : game.v > r.game.v) { r.game = game; r.due = due; this.onChange('skate'); }
      else if (game.v === r.game.v && due != null && r.due != null && due < r.due) r.due = due;      // a quicker copy
    }
    if (w.endIn != null) {
      const end = tied ? r.start + Number(w.endIn) - from0 : base + Number(w.endIn);
      if (!Number.isFinite(end)) return;
      if (r.end == null || end < r.end - 1000) { r.end = end; this.onChange('round'); }   // the leader stopped the clock
      else if (end < r.end) r.end = end;                                                   // a quicker copy: a few ms truer
    }
  }
  // A copy puts the start of this round at `st`, give or take `err`. Two clocks are often known badly when
  // a round is called (a busy tab: 0.6 s one way, nothing back, so 0.3 s off, and early as easily as late) and
  // well a few seconds later. So a surer copy wins, whichever way it points; also one that can't be true along
  // with mine (somebody's clock was set). With nothing known both ways: the earliest, until it's on.
  // In the countdown it moves at once. Once it's on, a bit with each copy: the river would jump.
  steer(st, err, now) {
    const r = this.round; if (r.ended) return;
    const aim = r.aim ?? r.start, was = r.err ?? 0, known = err < Infinity;
    if (err < was || (known && Math.abs(st - aim) > err + was + 1000) || (!known && was === Infinity && now < r.start && st < aim)) { r.aim = st; r.err = err; }
    const d = (r.aim ?? r.start) - r.start; if (!d) return;
    const live = now >= r.start, most = live && Math.abs(d) <= 1000 ? Math.max(STEER_MIN, Math.abs(d) / 4) : Infinity;
    let to = r.start + Math.max(-most, Math.min(most, d)); if (live) to = Math.min(to, now);      // (never back into the countdown)
    const by = to - r.start; r.start = to; if (r.end != null) r.end += by; if (r.due != null) r.due += by;
  }
  setRound(r) {
    this.goes = null; this.missing = null;
    this.round = { ...r, ended: false, scored: false };
    this.scores = new Map();
    this.mine = { pts: 0, best: 0, names: new Set(), air: 0, slam: 0, jd: 0, run: 0, own: {}, race: 0, marks: noMarks(), since: null, falls: 0 };
  }
  clearRound() { this.round = null; this.scores = new Map(); this.mine = { pts: 0, best: 0, names: new Set(), air: 0, slam: 0, jd: 0, run: 0, own: {}, race: 0, marks: noMarks(), since: null, falls: 0 }; }

  // phase, time left and standings; fires 'roundEnd' once when the clock (plus grace) runs out
  roundState() {
    const r = this.round; if (!r) return null;
    const now = this.now();
    if (!r.ended && r.end != null && now > r.end + GRACE) { r.ended = true; this.onChange('roundEnd'); }
    const phase = r.ended ? 'over' : now < r.start ? 'countdown' : r.end == null || now < r.end ? 'live' : 'scoring';
    const left = phase === 'countdown' ? r.start - now : r.end == null ? null : Math.max(0, r.end - now);
    const elapsed = Math.max(0, Math.min(now, r.end == null ? now : r.end) - r.start);
    return { phase, left, elapsed, id: r.id, ...(r.route && { route: r.route }), ...(r.card && { card: r.card }), ...(r.tag && { tag: r.tag }), ...(r.keep && { keep: r.keep, clock: leftOf(r.keep, now - r.start) }), by: r.by, mode: r.mode, minutes: r.minutes, results: this.results(r.mode), ...(r.game ? { game: r.game, due: r.due == null ? null : Math.max(0, r.due - Math.max(now, r.start)) } : {}) };
  }
  // every edge that belongs to somebody this round: key -> { id, pts }
  owned() { return this.round && this.round.mode === 'own' ? owners([...this.scores].map(([id, s]) => [id, s.own])) : new Map(); }
  results(mode = (this.round || {}).mode) {
    if (mode === 'skate' && this.game) {
      const by = new Map(this.members().map((m) => [m.id, m]));
      return rankRows(standings(this.game).map((p) => ({ id: p.id, name: p.name, color: (by.get(p.id) || {}).color, sk: p.value, l: p.l, out: p.out, you: p.id === this.me.id, gone: !by.has(p.id) })), mode);
    }
    const K = mode === 'keep' && this.round && this.round.keep, on = (id) => (K && K.by[id] ? Math.round(K.by[id][2] / 1000) : 0);
    const T = mode === 'tag' && this.round && this.round.tag, end = T ? Math.max(0, this.round.end != null && this.now() >= this.round.end ? lenOf(this.round) : this.now() - this.round.start) : 0, free = (id, s) => (T && s.since != null ? freeFor(T, id, end, s.since) : 0);
    const rows = [], own = mode === 'own' ? this.owned() : null, spots = (id) => (own ? spotsOf(own, id) : 0);
    for (const m of this.members()) {
      const s = this.scores.get(m.id) || { pts: 0, best: 0, n: 0, air: 0, slam: 0 };
      rows.push({ id: m.id, name: m.name, color: m.color, pts: s.pts, best: s.best, n: s.n, air: s.air || 0, slam: s.slam || 0, jd: s.jd || 0, run: s.run || 0, spots: spots(m.id), race: s.race || 0, ...(this.round && this.round.card && { marks: s.marks || noMarks(), marked: s.marks ? bingoValue(s.marks) : 0 }), ...(T && { free: free(m.id, s), it: T.it === m.id }), ...(K && { on: on(m.id) }), you: !!m.you });
    }
    // someone who scored then left still shows
    for (const [id, s] of this.scores) if (!rows.some((r) => r.id === id)) rows.push({ id, name: s.name, pts: s.pts, best: s.best, n: s.n, air: s.air || 0, slam: s.slam || 0, jd: s.jd || 0, run: s.run || 0, spots: spots(id), race: s.race || 0, ...(s.marks && { marks: s.marks, marked: bingoValue(s.marks) }), ...(T && { free: 0 }), ...(K && { on: on(id) }), you: false, gone: true });
    if (mode === 'race' && this.round && this.round.route) for (const r of rows) r.of = this.round.route.length - 1;
    return rankRows(rows, mode);
  }
}
