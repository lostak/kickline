// A skate session: who's in it, their live skaters, and a shared feed of landed combos.
import { encodeState, decodeState, Interp } from './state.js';

export const SEND_HZ = 12;
export const MAX_PLAYERS = 8;
export const JAM_MS = 120000;        // a jam: most points in two minutes
export const JAM_LEAD = 5000;        // countdown before it starts
export const REACTIONS = ['🔥', '🤙', '👏', '😮', '💀', '🙌'];

export function makeInvite(rng = Math.random) {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += A[Math.floor(rng() * A.length)];
  return s;
}
// Public rooms are per park; private rooms are per invite code. Same park + same code = same room.
export const roomFor = ({ parkKey, invite }) => (invite ? `p-${invite}` : `pub-${String(parkKey).replace(/[^a-zA-Z0-9]/g, '_')}`);

export class Session {
  constructor(transport, me, opts = {}) {
    this.t = transport; this.me = me;
    this.parkKey = opts.parkKey; this.invite = opts.invite || null;
    this.room = opts.room || roomFor({ parkKey: this.parkKey, invite: this.invite });   // parties pass their own park room
    this.peers = new Map();          // id → { id, name, color, interp, last }
    this.feed = [];                  // { name, text, pts, at }
    this.board = new Map();          // id → { name, best, total } for this session
    this.jam = null;                 // { start, end, by, scores: Map id → { name, pts }, over }
    this.now = opts.now || (() => Date.now());
    this.onChange = opts.onChange || (() => {});
    this.lastSend = 0;
    this.clock = opts.clock || (() => performance.now());
    transport.onMessage((m, from) => this.receive(m, from));
    transport.onPeers((list) => this.syncPeers(list));
  }
  async join() { await this.t.join(this.room, this.me); this.joined = true; this.onChange('joined'); }
  leave() { if (this.joined) this.t.leave(); this.joined = false; this.peers.clear(); this.onChange('left'); }

  syncPeers(list) {
    const ids = new Set(list.map((p) => p.id));
    let changed = false;
    for (const id of [...this.peers.keys()]) if (!ids.has(id)) { this.peers.delete(id); changed = true; }
    for (const p of list) {
      const cur = this.peers.get(p.id);
      if (!cur) { this.peers.set(p.id, { ...p, interp: new Interp() }); changed = true; }
      else if (cur.name !== p.name || cur.color !== p.color || cur.look !== p.look) { Object.assign(cur, { name: p.name, color: p.color, look: p.look }); changed = true; }
    }
    // transports repeat the peer list as a heartbeat: only tell the UI when it actually changed
    if (changed) this.onChange('peers');
  }
  receive(m, from) {
    if (m.type === 's') {
      let p = this.peers.get(from);
      if (!p) { p = { id: from, name: '…', interp: new Interp() }; this.peers.set(from, p); }
      p.interp.push(decodeState(m.d));
    } else if (m.type === 'combo') {
      const p = this.peers.get(from);
      const name = p ? p.name : 'Someone';
      this.score(from, name, Number(m.pts) || 0);
      this.addFeed({ name, text: m.text, pts: m.pts });
    } else if (m.type === 'jam') {
      const p = this.peers.get(from);
      this.setJam(Number(m.start), Number(m.end), p ? p.name : 'Someone');
    } else if (m.type === 'react') {
      const p = this.peers.get(from);
      if (REACTIONS.includes(m.e)) this.addFeed({ name: p ? p.name : 'Someone', text: m.e, react: true });
    } else if (m.type === 'chat') {
      const p = this.peers.get(from);
      this.addFeed({ name: p ? p.name : 'Someone', text: String(m.text).slice(0, 140), chat: true });
    }
  }
  addFeed(item) { this.feed.unshift({ ...item, at: Date.now() }); this.feed.length = Math.min(this.feed.length, 30); this.onChange('feed'); }

  // Call every frame with the local skater; sends at SEND_HZ.
  tick(s) {
    if (!this.joined) return;
    const now = this.clock();
    if (now - this.lastSend < 1000 / SEND_HZ) return;
    this.lastSend = now;
    this.t.send({ type: 's', d: encodeState(s, now) });
  }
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
  chat(text) { this.addFeed({ name: this.me.name, text, chat: true, self: true }); if (this.joined) this.t.send({ type: 'chat', text }); }

  // Remote skaters posed for drawing at time `now` (clocks differ per peer, so each peer's
  // timeline is shifted so its newest snapshot lines up with when we received it).
  ghosts(now = this.clock()) {
    const out = [];
    for (const p of this.peers.values()) {
      const b = p.interp.buf;
      if (!b.length) continue;
      if (p.offset === undefined || Math.abs(b[b.length - 1].t + p.offset - now) > 500) p.offset = now - b[b.length - 1].t;
      const st = p.interp.sample(now - p.offset);
      if (st) out.push({ id: p.id, name: p.name, color: p.color, look: typeof p.look === 'string' ? p.look : '', s: st });
    }
    return out;
  }
  get count() { return this.peers.size + 1; }
}
