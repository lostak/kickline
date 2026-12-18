// Transports carry session messages. All share one shape:
//   join(room, me) → Promise; send(msg); onMessage(fn(msg, from)); onPeers(fn(list)); leave()
// LocalTransport works between tabs of one browser (BroadcastChannel), so sessions can be built
// and tested before the online backend exists. SupabaseTransport is used when config.js has keys.

export class LocalTransport {
  constructor() { this.kind = 'local'; this.handlers = []; this.peerHandlers = []; this.peers = new Map(); this.ch = null; }
  // opts.listen: hear who's here without being listed yourself (update(me) to show up later)
  async join(room, me, opts = {}) {
    this.me = me; this.silent = !!opts.listen;
    this.ch = new BroadcastChannel('kickline-' + room);
    this.ch.onmessage = (e) => this.receive(e.data);
    if (!this.silent) this.post({ type: 'hello', me });
    this.beat = setInterval(() => { if (!this.silent) this.post({ type: 'hello', me: this.me, quiet: true }); this.reap(); }, 1500);
  }
  // change what the others see of me (null: stop being listed, keep listening)
  update(me) {
    if (!me) { if (!this.silent) this.post({ type: 'bye' }); this.silent = true; return; }
    const was = this.silent; this.silent = false; this.me = { ...me, id: this.me.id };
    this.post({ type: 'hello', me: this.me, quiet: !was });
  }
  post(msg) { if (this.ch) this.ch.postMessage({ ...msg, from: this.me.id }); }
  // (a listener answers nobody's hello: it isn't in the room as far as the others know)
  send(msg) { this.post(msg); }
  receive(m) {
    if (!m || m.from === this.me.id) return;
    if (m.to && m.to !== this.me.id) return;
    if (m.type === 'hello' || m.type === 'bye') {
      const had = this.peers.has(m.from);
      if (m.type === 'bye') this.peers.delete(m.from);
      else { this.peers.set(m.from, { ...m.me, seen: Date.now() }); if (!had && !m.quiet && !this.silent) this.post({ type: 'hello', me: this.me, to: m.from }); }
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
  leave() { if (!this.silent) this.post({ type: 'bye' }); clearInterval(this.beat); if (this.ch) this.ch.close(); this.ch = null; this.peers.clear(); }
}

// Supabase Realtime: presence for who's here, broadcast for messages. In park rooms MeshTransport
// (mesh.js) wraps this one, so riders' states go peer to peer and this is the fallback + signalling.
// Loaded only when configured.
//
// Staying connected: supabase-js rejoins a channel by itself after a network blip; we report that
// as status 'reconnecting' → 'live' (onStatus) and track our presence again on every rejoin. If the
// channel is still not back after HEAL_MS (a phone that slept, Wi-Fi that changed, a socket the
// library gave up on), the channel is thrown away and joined fresh. Coming back online or to the
// tab heals at once.
export const HEAL_MS = 12000;
export class SupabaseTransport {
  constructor(client, opts = {}) {
    this.kind = 'online'; this.client = client; this.handlers = []; this.peerHandlers = []; this.statusHandlers = [];
    this.status = 'connecting'; this.heals = 0;
    this.now = opts.now || (() => Date.now());
    this.auto = opts.auto !== false;
  }
  async join(room, me, opts = {}) {
    this.me = me; this.room = room; this.leaving = false; this.listen = !!opts.listen;
    await this.open();
    if (this.auto) {
      this.healT = setInterval(() => this.check(), 3000);
      if (typeof window !== 'undefined' && window.addEventListener) {
        this.wake = () => { if (this.status !== 'live') this.heal(); };
        this.vis = () => { if (document.visibilityState === 'visible' && this.status !== 'live') this.heal(); };
        window.addEventListener('online', this.wake);
        document.addEventListener('visibilitychange', this.vis);
      }
    }
  }
  open() {
    const me = this.me;
    const ch = this.client.channel('session:' + this.room, { config: { presence: { key: me.id }, broadcast: { self: false } } });
    this.ch = ch;
    ch.on('broadcast', { event: 'm' }, ({ payload }) => { if (ch === this.ch && (!payload.to || payload.to === me.id)) for (const h of this.handlers) h(payload, payload.from); });
    ch.on('presence', { event: 'sync' }, () => {
      if (ch !== this.ch) return;
      const st = ch.presenceState();
      const list = Object.values(st).map((v) => v[0]).filter((p) => p && p.id !== me.id);
      for (const h of this.peerHandlers) h(list);
    });
    let first = true;
    return new Promise((res, rej) => ch.subscribe((s) => {
      if (ch !== this.ch || this.leaving) return;
      if (s === 'SUBSCRIBED') { if (!this.listen) ch.track(this.me); this.setStatus('live'); if (first) { first = false; res(); } }
      else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' || s === 'CLOSED') {
        if (first) { first = false; this.setStatus('offline'); rej(new Error(s)); } else this.setStatus('reconnecting');
      }
    }));
  }
  setStatus(s) {
    if (s === this.status) return;
    this.status = s;
    if (s === 'live') this.downAt = null; else if (this.downAt == null) this.downAt = this.now();
    for (const h of this.statusHandlers) h(s);
  }
  // every few seconds: a channel down for HEAL_MS is rebuilt
  check() { if (this.ch && this.status !== 'live' && this.downAt != null && this.now() - this.downAt >= HEAL_MS) this.heal(); }
  heal() {
    if (this.leaving || !this.me) return;
    const old = this.ch; this.ch = null;
    if (old) { try { this.client.removeChannel(old); } catch { /* gone already */ } }
    this.heals++; this.downAt = this.now();
    this.setStatus('reconnecting');
    this.open().catch(() => { /* still down: check() tries again after HEAL_MS */ this.setStatus('reconnecting'); });
  }
  // change what the others see of me (null: stop being listed, keep listening)
  update(me) {
    const was = this.listen;
    this.listen = !me;
    if (me) this.me = { ...me, id: this.me.id };
    if (!this.ch || this.status !== 'live') return;     // the next (re)join tracks the right thing
    if (me) this.ch.track(this.me); else if (!was) this.ch.untrack();
  }
  send(msg) { if (this.ch && this.status === 'live') this.ch.send({ type: 'broadcast', event: 'm', payload: { ...msg, from: this.me.id } }); }
  onMessage(fn) { this.handlers.push(fn); }
  onPeers(fn) { this.peerHandlers.push(fn); }
  onStatus(fn) { this.statusHandlers.push(fn); }
  leave() {
    this.leaving = true;
    if (this.healT) clearInterval(this.healT);
    if (this.wake) { window.removeEventListener('online', this.wake); document.removeEventListener('visibilitychange', this.vis); this.wake = null; }
    if (this.ch) { const ch = this.ch; this.ch = null; if (!this.listen) ch.untrack(); this.client.removeChannel(ch); }
  }
}
