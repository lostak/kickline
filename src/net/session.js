// A skate session: who's in it, their live skaters, and a shared feed of landed combos.
import { StreetShare } from './street.js';
import { encodeState, decodeState, Interp, poseKey, isActive } from './state.js';
import { scoreOf } from '../spotbest.js';
import { Doubles } from './doubles.js';
import { linkTone, linkLabel, roomTone } from './mesh.js';
import { cleanIn } from '../wordfilter.js';

export const SEND_HZ = 12;           // moving, over the relay with one other rider
export const DIRECT_HZ = 20;         // moving, peer to peer (costs the relay nothing)
export const IDLE_MS = 1000;         // standing still: one keep-alive a second
export const EVENT_GAP = 35;
export const SLACK = 4;              // ms: a send this close to due goes on this frame, not the next         // a trick starting or a landing goes out at once, at most this often
// The free relay (Supabase Realtime) counts a broadcast once per receiver and allows 100 messages
// a second for the whole project, 2 million a month. A room of n riders sending h times a second
// costs n·n·h, so the rate comes down as the room fills (peer-to-peer links don't count).
export const RELAY_BUDGET = 50;
export const relayHz = (n) => Math.max(1, Math.min(SEND_HZ, RELAY_BUDGET / Math.max(1, n * n)));
// With the peer-to-peer mesh only some riders use the relay. One relay message costs n (sent once,
// received by the n-1 others); about k+1 riders are sending there (me and the k I can only reach
// that way), so each of us gets BUDGET / ((k+1)·n). Everyone on the relay (k = n-1) is relayHz(n).
export const relayHzMesh = (n, k) => (k <= 0 ? 0 : Math.max(1, Math.min(SEND_HZ, RELAY_BUDGET / Math.max(1, (k + 1) * n))));
export const MAX_PLAYERS = 8;
export const JAM_MS = 120000;        // a jam: most points in two minutes
export const JAM_LEAD = 5000;        // countdown before it starts
export const REACTIONS = ['🔥', '🤙', '👏', '😮', '💀', '🙌'];
// one-tap phrases (phones have no keyboard up while skating)
export const QUICK = ['Nice!', 'Again!', 'Follow me', 'Watch this', 'Race you', 'gg'];
// set: only the set phrases go between players (game portals: free text can't be moderated here); off: not even those
export const chatRule = { set: false, off: false };
export const mayChat = (text) => !chatRule.set || (!chatRule.off && QUICK.includes(text));
export const BUBBLE_MS = 4000;       // a reaction or chat line floats over the rider this long
export const BUBBLE_CHARS = 48;

export function makeInvite(rng = Math.random) {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += A[Math.floor(rng() * A.length)];
  return s;
}
// Public rooms are per park; private rooms are per invite code. Same park + same code = same room.
export const roomFor = ({ parkKey, invite }) => (invite ? `p-${invite}` : `pub-${String(parkKey).replace(/[^a-zA-Z0-9]/g, '_')}`);

export const BUILD_AGAIN = 20000;  // ms between two times of saying the same
export const GONE_MS = 10000;      // a rider who left: their late states are ignored this long
export class Session {
  constructor(transport, me, opts = {}) {
    this.t = transport; this.me = me;
    this.parkKey = opts.parkKey; this.invite = opts.invite || null; this.friends = !!(opts.friends || this.invite);
    this.room = opts.room || roomFor({ parkKey: this.parkKey, invite: this.invite });   // parties pass their own park room
    this.peers = new Map();          // id → { id, name, color, interp, last }
    this.gone = new Map();           // id → when they left the list (late states from them are dropped)
    this.feed = [];                  // { name, text, pts, at }
    this.board = new Map();          // id → { name, best, total } for this session
    this.street = new StreetShare({ id: me.id, clock: () => this.clock() });   // the cars and people everybody sees
    this.builds = new Map(); this.buildText = ''; this.buildAt = 0; this.buildV = 0; this.bests = new Map(); this.buildBest = 0; this.lines = new Map(); this.lineV = 0; this.lineAt = 0; this.lineText = '';      // what the others have built here (pieces.js text), and mine
    this.doubles = new Doubles(me.id); this.onDoubles = opts.onDoubles || (() => {}); this.onFive = opts.onFive || (() => {});      // tricks landed side by side
    this.jam = null;                 // { start, end, by, scores: Map id → { name, pts }, over }
    this.now = opts.now || (() => Date.now());
    this.onChange = opts.onChange || (() => {});
    this.lastSend = 0;
    this.lastRelay = 0;
    this.clock = opts.clock || (() => performance.now());
    this.status = 'live';            // the relay connection: live, or reconnecting (direct links carry on)
    transport.onMessage((m, from) => this.receive(m, from));
    transport.onPeers((list) => this.syncPeers(list));
    if (transport.onStatus) transport.onStatus((st) => this.setStatus(st));
    if (transport.onLinks) transport.onLinks(() => this.onChange('links'));
  }
  setStatus(st) {
    if (st === this.status) return;
    const was = this.status; this.status = st;
    if (st === 'live' && was !== 'live') { this.lastKey = null; this.downFor = this.clock() - (this.downAt || this.clock()); }   // back: say where we are at once
    if (st !== 'live' && was === 'live') this.downAt = this.clock();
    this.onChange('status');
  }
  // how each other rider is reached and how well: { route: direct|relay, rtt, loss, linking, stale, tone, label }
  link(id, now = this.clock()) {
    const p = this.peers.get(id);
    const l = this.t.link ? this.t.link(id) : { route: this.t.direct && this.t.direct() ? 'direct' : 'relay', rtt: null, loss: 0 };
    const stale = !!(p && p.interp.buf.length && p.interp.stale(now));
    const out = { ...l, stale };
    return { ...out, tone: linkTone(out), label: linkLabel(out) };
  }
  links(now = this.clock()) { return [...this.peers.keys()].map((id) => ({ id, ...this.link(id, now) })); }
  // the whole room in one word for the HUD dot: good / ok / weak / bad
  tone(now = this.clock()) { return roomTone(this.status, this.links(now)); }
  async join() { await this.t.join(this.room, this.me); this.joined = true; this.onChange('joined'); }
  leave() { if (this.joined) this.t.leave(); this.joined = false; this.peers.clear(); this.onChange('left'); }

  syncPeers(list) {
    list = cleanIn(list, 'Skater');
    const ids = new Set(list.map((p) => p.id));
    let changed = false;
    for (const id of [...this.peers.keys()]) if (!ids.has(id)) { this.peers.delete(id); this.street.drop(id); this.doubles.drop(id); if (this.builds.delete(id)) this.buildV++; if (this.bests.delete(id)) this.buildV++; if (this.lines.delete(id)) this.lineV++; this.gone.set(id, this.clock()); changed = true; }
    for (const p of list) {
      this.gone.delete(p.id);
      const cur = this.peers.get(p.id);
      if (!cur) { this.peers.set(p.id, { ...p, interp: new Interp() }); changed = true; this.buildAt = 0; this.lineAt = 0; }
      else if (cur.name !== p.name || cur.color !== p.color || cur.look !== p.look) { Object.assign(cur, { name: p.name, color: p.color, look: p.look }); changed = true; }
    }
    // transports repeat the peer list as a heartbeat: only tell the UI when it actually changed
    if (changed) this.onChange('peers');
  }
  receive(m, from) {
    if (m && m.type !== 's') m = cleanIn(m, 'Skater');
    if (m.type === 's') {
      if (!Array.isArray(m.d)) return;
      let p = this.peers.get(from);
      if (!p) {
        // a rider who just left: a state that was still on its way must not bring back a frozen,
        // nameless ghost (it stood there until it went stale); they come back with their hello
        const g = this.gone.get(from);
        if (g != null && this.clock() - g < GONE_MS) return;
        p = { id: from, name: '…', interp: new Interp() }; this.peers.set(from, p);
      }
      p.interp.push(decodeState(m.d), this.clock());
    } else if (m.type === 'st') {
      this.street.receive(m, from);
    } else if (m.type === 'build') {
      // (only among friends: nobody in an open session can put a wall in your way)
      if (!this.friends || typeof m.p !== 'string' || m.p.length > 210 || !/^[\w-]*$/.test(m.p)) return; const b = scoreOf(m.b);
      if (b !== (this.bests.get(from) || 0)) { if (b) this.bests.set(from, b); else this.bests.delete(from); this.buildV++; }
      if ((this.builds.get(from) || '') === m.p) return;
      if (m.p) this.builds.set(from, m.p); else this.builds.delete(from); this.buildV++;
    } else if (m.type === 'line') {
      // a friend's best line where they are (ghostline.js reads it, and turns away what it can't)
      if (!this.friends || typeof m.t !== 'string' || !/^[\w-]{40,1500}$/.test(m.t) || !/^[\w-]{0,210}$/.test(m.p ?? '') || typeof m.k !== 'string' || m.k.length > 80 || !scoreOf(m.v)) return;
      this.lines.set(from, [m.v, m.t, m.p || '', m.k]); this.lineV++;
    } else if (m.type === 'five') {
      if (m.w === this.me.id && this.peers.has(from)) this.onFive(from);        // they got my hand (highfive.js)
    } else if (m.type === 'land') {
      if (this.peers.has(from)) this.together(this.doubles.hear(from, m, this.clock()));
    } else if (m.type === 'combo') {
      const p = this.peers.get(from);
      const name = p ? p.name : 'Someone';
      const pts = scoreOf(m.pts);
      this.score(from, name, pts);
      this.addFeed({ name, text: m.text, pts });
    } else if (m.type === 'jam') {
      const p = this.peers.get(from);
      this.setJam(Number(m.start), Number(m.end), p ? p.name : 'Someone');
    } else if (m.type === 'react') {
      const p = this.peers.get(from);
      if (REACTIONS.includes(m.e)) { this.addFeed({ name: p ? p.name : 'Someone', text: m.e, react: true }); this.bubble(p, m.e, true); }
    } else if (m.type === 'chat') {
      const p = this.peers.get(from);
      const text = String(m.text).slice(0, 140); if (!mayChat(text)) return;
      this.addFeed({ name: p ? p.name : 'Someone', text, chat: true });
      this.bubble(p, text, false);
    }
  }
  // what floats over a rider's head (the newest replaces the last)
  bubble(p, text, react) {
    if (!p) return;
    const t = String(text).replace(/\s+/g, ' ').trim();
    if (!t) return;
    p.bubble = { text: t.length > BUBBLE_CHARS ? t.slice(0, BUBBLE_CHARS - 1) + '…' : t, react, at: this.clock(), n: (p.bubble ? p.bubble.n : 0) + 1 };
  }
  addFeed(item) { this.feed.unshift({ ...item, at: Date.now() }); this.feed.length = Math.min(this.feed.length, 30); this.onChange('feed'); }

  // riders reached over the relay right now (all of them without the mesh)
  relayCount() {
    if (this.t.relayPeers) return Math.min(this.peers.size, this.t.relayPeers());
    return this.t.direct && this.t.direct() ? 0 : this.peers.size;
  }
  // how often to send while moving: full rate peer to peer, a share of the relay budget otherwise
  sendHz() {
    const k = this.relayCount();
    return k === 0 ? DIRECT_HZ : relayHzMesh(this.peers.size + 1, k);
  }
  // Call every frame with the local skater. Nobody else here: nothing is sent at all. Standing
  // still: a keep-alive a second. Moving: DIRECT_HZ over direct links, and the relay's share for
  // riders only the relay reaches (paced separately). A trick starting, a landing or a bail: at once.
  tick(s) {
    if (!this.joined || !this.peers.size) return false;
    const now = this.clock();
    const key = poseKey(s), active = isActive(s), event = key !== this.lastKey;
    const k = this.relayCount(), direct = this.peers.size - k;
    // (SLACK: frames land a few ms either side of the interval; without it 20/s at 60 fps
    // comes out as 15/s, every 4th frame, and 12/s as 10/s)
    const due = (last, hz) => (event ? now - last >= EVENT_GAP : now - last >= (active ? 1000 / hz : IDLE_MS) - SLACK);
    const dDirect = direct > 0 && due(this.lastSend, DIRECT_HZ);
    const dRelay = k > 0 && due(this.lastRelay, relayHzMesh(this.peers.size + 1, k));
    if (!dDirect && !dRelay) return false;
    this.lastKey = key;
    if (dDirect || !direct) this.lastSend = now;
    if (dRelay) this.lastRelay = now;
    this.t.send({ type: 's', d: encodeState(s, now) }, { direct: dDirect, relay: dRelay });
    this.sent = (this.sent || 0) + 1;
    return true;
  }
  // What I've built here, said when it changes, to anybody new, and again now and then in case it got lost.
  // best: my best line on what stands here.
  shareBuild(text, best = 0, now = this.clock()) {
    if (!this.friends || !this.joined || !this.peers.size) return false;
    if (text === this.buildText && best === this.buildBest ? (!text && !best) || (this.buildAt && now - this.buildAt < BUILD_AGAIN) : now - this.buildAt < 400) return false;
    this.buildText = text; this.buildBest = best; this.buildAt = now; this.t.send({ type: 'build', p: text, ...(best ? { b: best } : {}) }); return true;
  }
  // My best line here, for friends to skate behind: said when it changes and to anybody new. e = [value, text, pieces, park]
  shareLine(e, now = this.clock()) {
    if (!e || !this.friends || !this.joined || !this.peers.size || (e[1] === this.lineText && this.lineAt) || now - this.lineAt < 2000) return false;
    this.lineText = e[1]; this.lineAt = now; this.t.send({ type: 'line', v: e[0], t: e[1], ...(e[2] ? { p: e[2] } : {}), k: e[3] }); return true;
  }
  // Where the cars and people are, for riders with a direct link (the relay's budget is for riders).
  shareStreet(cars, folk, seeds, since, now = this.clock()) {
    if (!this.joined || !this.peers.size || !this.street.due(now) || ![...this.peers.keys()].some((id) => this.link(id, now).route === 'direct')) return false;
    this.t.send(this.street.pack(cars, folk, seeds, now, since), { relay: false }); return true;
  }
  // I landed a trick with somebody near: say so, and see who landed one with me
  land(name, x, z) {
    if (!this.joined || !this.peers.size) return [];
    const { hits, msg } = this.doubles.land(name, this.clock(), x, z); if (msg) this.t.send(msg); for (const h of hits) this.together(h); return hits;
  }
  five(id) { if (this.joined && this.peers.has(id)) this.t.send({ type: 'five', w: id }); }
  together(h) { const p = h && this.peers.get(h.id); if (!p) return; this.bubble(p, h.same ? `${h.name}! ${h.trick}` : `${h.name}!`, false); this.onDoubles({ ...h, who: p.name }); }
  combo(text, pts) { this.score(this.me.id, this.me.name, pts); this.addFeed({ name: this.me.name, text, pts, self: true }); if (this.joined) this.t.send({ type: 'combo', text, pts }); }
  react(e) { if (!REACTIONS.includes(e)) return; this.addFeed({ name: this.me.name, text: e, react: true, self: true }); if (this.joined) this.t.send({ type: 'react', e }); }

  // scoreboard and jam scoring: every banked combo counts
  score(id, name, pts) {
    const b = this.board.get(id) || { name, best: 0, total: 0 };
    b.name = name; b.best = Math.max(b.best, pts); b.total += pts;
    this.board.set(id, b);
    const j = this.jam, now = this.now();
    if (j && !j.over && now >= j.start && now <= j.end + 1500) {
      const r = j.scores.get(id) || { name, pts: 0 };
      r.pts += pts; j.scores.set(id, r);
    }
  }
  standings() {
    return [...this.board.entries()].map(([id, b]) => ({ id, ...b, you: id === this.me.id })).sort((a, b) => b.total - a.total);
  }
  // anyone can call a jam; everyone in the room gets the same start and end (wall clock)
  startJam(dur = JAM_MS) {
    const start = this.now() + JAM_LEAD, end = start + dur;
    this.setJam(start, end, this.me.name);
    if (this.joined) this.t.send({ type: 'jam', start, end });
  }
  setJam(start, end, by) {
    if (!(end > start) || end - start > 10 * 60000) return;
    if (this.jam && !this.jam.over && this.now() < this.jam.end) return;   // one at a time
    this.jam = { start, end, by, scores: new Map(), over: false };
    this.onChange('jam');
  }
  // per frame: phase and time left; fires 'jamEnd' once
  jamState() {
    const j = this.jam; if (!j) return null;
    const now = this.now();
    if (!j.over && now > j.end + 1500) { j.over = true; this.onChange('jamEnd'); }
    const phase = j.over ? 'over' : now < j.start ? 'countdown' : now <= j.end ? 'live' : 'scoring';
    return { phase, left: Math.max(0, (now < j.start ? j.start : j.end) - now), by: j.by, results: this.jamResults() };
  }
  jamResults() {
    const j = this.jam; if (!j) return [];
    const rows = [...j.scores.entries()].map(([id, r]) => ({ id, ...r, you: id === this.me.id }));
    if (!j.scores.has(this.me.id)) rows.push({ id: this.me.id, name: this.me.name, pts: 0, you: true });
    return rows.sort((a, b) => b.pts - a.pts);
  }
  chat(text) { if (!mayChat(text)) return; this.addFeed({ name: this.me.name, text, chat: true, self: true }); if (this.joined) this.t.send({ type: 'chat', text }); }

  // Remote skaters posed for drawing at our time `now` (each peer's own clock is mapped onto ours
  // by its Interp, which also sizes the jitter buffer for that link).
  ghosts(now = this.clock(), ground = null) {
    const out = [];
    for (const p of this.peers.values()) {
      const st = p.interp.at(now, ground);
      const b = p.bubble && now - p.bubble.at < BUBBLE_MS ? { text: p.bubble.text, react: p.bubble.react, age: now - p.bubble.at, n: p.bubble.n } : null;
      if (st) out.push({ id: p.id, name: p.name, color: p.color, look: typeof p.look === 'string' ? p.look : '', s: st, lagging: p.interp.stale(now), bubble: b });
    }
    return out;
  }
  get count() { return this.peers.size + 1; }
}
