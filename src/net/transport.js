// Transports carry session messages. All share one shape:
//   join(room, me) → Promise; send(msg); onMessage(fn(msg, from)); onPeers(fn(list)); leave()
// LocalTransport works between tabs of one browser (BroadcastChannel), so sessions can be built
// and tested before the online backend exists. SupabaseTransport is used when config.js has keys.

export class LocalTransport {
  constructor() { this.kind = 'local'; this.handlers = []; this.peerHandlers = []; this.peers = new Map(); this.ch = null; }
  async join(room, me) {
    this.me = me;
    this.ch = new BroadcastChannel('kickline-' + room);
    this.ch.onmessage = (e) => this.receive(e.data);
    this.post({ type: 'hello', me });
    this.beat = setInterval(() => { this.post({ type: 'hello', me: this.me, quiet: true }); this.reap(); }, 1500);
  }
  post(msg) { if (this.ch) this.ch.postMessage({ ...msg, from: this.me.id }); }
  send(msg) { this.post(msg); }
  receive(m) {
    if (!m || m.from === this.me.id) return;
    if (m.to && m.to !== this.me.id) return;
    if (m.type === 'hello' || m.type === 'bye') {
      const had = this.peers.has(m.from);
      if (m.type === 'bye') this.peers.delete(m.from);
      else { this.peers.set(m.from, { ...m.me, seen: Date.now() }); if (!had && !m.quiet) this.post({ type: 'hello', me: this.me, to: m.from }); }
      if (had !== this.peers.has(m.from) || m.type === 'hello') this.emitPeers();
      return;
    }
    const p = this.peers.get(m.from); if (p) p.seen = Date.now();
    for (const h of this.handlers) h(m, m.from);
  }
  reap() { let ch = false; for (const [id, p] of this.peers) if (Date.now() - p.seen > 5000) { this.peers.delete(id); ch = true; } if (ch) this.emitPeers(); }
  emitPeers() { const list = [...this.peers.values()]; for (const h of this.peerHandlers) h(list); }
  onMessage(fn) { this.handlers.push(fn); }
  onPeers(fn) { this.peerHandlers.push(fn); }
  leave() { this.post({ type: 'bye' }); clearInterval(this.beat); if (this.ch) this.ch.close(); this.ch = null; this.peers.clear(); }
}

// Supabase Realtime: presence for who's here, broadcast for messages. Positions go over this too
// until the WebRTC mesh is wired in (planned; see the multiplayer plan). Loaded only when configured.
export class SupabaseTransport {
  constructor(client) { this.kind = 'online'; this.client = client; this.handlers = []; this.peerHandlers = []; }
  async join(room, me) {
    this.me = me;
    this.ch = this.client.channel('session:' + room, { config: { presence: { key: me.id }, broadcast: { self: false } } });
    this.ch.on('broadcast', { event: 'm' }, ({ payload }) => { if (!payload.to || payload.to === me.id) for (const h of this.handlers) h(payload, payload.from); });
    this.ch.on('presence', { event: 'sync' }, () => {
      const st = this.ch.presenceState();
      const list = Object.values(st).map((v) => v[0]).filter((p) => p && p.id !== me.id);
      for (const h of this.peerHandlers) h(list);
    });
    await new Promise((res, rej) => this.ch.subscribe((s) => { if (s === 'SUBSCRIBED') { this.ch.track(me); res(); } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') rej(new Error(s)); }));
  }
  send(msg) { if (this.ch) this.ch.send({ type: 'broadcast', event: 'm', payload: { ...msg, from: this.me.id } }); }
  onMessage(fn) { this.handlers.push(fn); }
  onPeers(fn) { this.peerHandlers.push(fn); }
  leave() { if (this.ch) { this.ch.untrack(); this.client.removeChannel(this.ch); this.ch = null; } }
}
