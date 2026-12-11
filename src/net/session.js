// A skate session: who's in it, their live skaters, and a shared feed of landed combos.
import { encodeState, decodeState, Interp } from './state.js';

export const SEND_HZ = 12;
export const MAX_PLAYERS = 8;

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
    this.room = roomFor({ parkKey: this.parkKey, invite: this.invite });
    this.peers = new Map();          // id → { id, name, color, interp, last }
    this.feed = [];                  // { name, text, pts, at }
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
    for (const id of [...this.peers.keys()]) if (!ids.has(id)) this.peers.delete(id);
    for (const p of list) {
      if (!this.peers.has(p.id)) this.peers.set(p.id, { ...p, interp: new Interp() });
      else Object.assign(this.peers.get(p.id), { name: p.name, color: p.color });
    }
    this.onChange('peers');
  }
  receive(m, from) {
    if (m.type === 's') {
      let p = this.peers.get(from);
      if (!p) { p = { id: from, name: '…', interp: new Interp() }; this.peers.set(from, p); }
      p.interp.push(decodeState(m.d));
    } else if (m.type === 'combo') {
      const p = this.peers.get(from);
      this.addFeed({ name: p ? p.name : 'Someone', text: m.text, pts: m.pts });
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
  combo(text, pts) { this.addFeed({ name: this.me.name, text, pts, self: true }); if (this.joined) this.t.send({ type: 'combo', text, pts }); }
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
      if (st) out.push({ id: p.id, name: p.name, color: p.color, s: st });
    }
    return out;
  }
  get count() { return this.peers.size + 1; }
}
