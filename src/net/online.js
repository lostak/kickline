// Accounts, friends and session lists. Two backends with the same methods:
//   LocalBackend  - everything in this browser (guest profile, sessions announced between tabs)
//   CloudBackend  - Supabase, once config.js has the project URL and anon key
import { SUPABASE_URL, SUPABASE_ANON_KEY, online } from './config.js';
import { weekStart } from '../rank.js';
import { makeInvite } from './session.js';
import { cleanName } from '../wordfilter.js';

export const NAME_RE = /^[A-Za-z0-9_-]{3,16}$/;
export const COLORS = ['#c8ff2e', '#58c4ff', '#ff5a36', '#ffb36b', '#b78cff', '#ff6fb5', '#3ee6b0', '#f4f1e8'];
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'g-' + Math.random().toString(36).slice(2) + Date.now().toString(36));
const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } } };

export function guestName(rng = Math.random) {
  const a = ['Kick', 'Grind', 'Ollie', 'Bowl', 'Coping', 'Rail', 'Vert', 'Ledge', 'Pivot', 'Bank'], b = ['Rat', 'Fox', 'Wolf', 'Owl', 'Cat', 'Moth', 'Crow', 'Eel'];
  return a[Math.floor(rng() * a.length)] + b[Math.floor(rng() * b.length)] + Math.floor(rng() * 90 + 10);
}

export class LocalBackend {
  constructor() {
    this.kind = 'local';
    this.profile = ls.get('kl-profile', null) || { id: uid(), skater_name: guestName(), board_color: COLORS[Math.floor(Math.random() * COLORS.length)], guest: true };
    ls.set('kl-profile', this.profile);
    this.lobby = new Map();               // sessions other tabs are hosting
    try {
      this.bc = new BroadcastChannel('kickline-lobby');
      this.bc.onmessage = (e) => { const m = e.data; if (m.type === 'session') this.lobby.set(m.s.id, { ...m.s, seen: Date.now() }); if (m.type === 'end') this.lobby.delete(m.id); };
    } catch { this.bc = null; }
    this.mine = null;
  }
  get signedIn() { return false; }
  me() { return this.profile; }
  async ensureProfile() {
    if (await this.loadProfile()) return this.cloudProfile;
    const guest = this.profile;
    const base = (guest.skater_name || 'Skater').slice(0, 12);
    for (let i = 0; i < 5; i++) {
      const name = i ? `${base}${Math.floor(Math.random() * 9000 + 1000)}`.slice(0, 16) : guest.skater_name;
      try { return await this.saveProfile({ skater_name: name, board_color: guest.board_color }); } catch (e) { if (!/taken/.test(e.message)) throw e; }
    }
    return null;
  }
  async saveProfile(p) {
    if (p.skater_name && !NAME_RE.test(p.skater_name)) throw new Error('Names are 3 to 16 letters, numbers, - or _');
    this.profile = { ...this.profile, ...p }; ls.set('kl-profile', this.profile); return this.profile;
  }
  async friends() { return []; }
  async createSession({ parkKey, parkName, lat, lon, visibility }) {
    const s = { id: uid(), park_key: parkKey, park_name: parkName, lat, lon, host: this.profile.id, host_name: this.profile.skater_name, visibility, invite_code: visibility === 'private' ? makeInvite() : null };
    this.mine = s;
    if (this.bc && visibility === 'public') { this.bc.postMessage({ type: 'session', s }); this.ann = setInterval(() => this.bc.postMessage({ type: 'session', s }), 3000); }
    return s;
  }
  async loadProgress() {
    if (!this.user) return null;
    const { data, error } = await this.client.from('progress').select('data').eq('user_id', this.user.id).maybeSingle();
    if (error) throw error;
    return data ? data.data : null;
  }
  async saveProgress(d) {
    if (!this.user) return;
    const { error } = await this.client.from('progress').upsert({ user_id: this.user.id, data: d, updated_at: new Date().toISOString() });
    if (error) throw error;
  }
  async endSession() { if (this.mine && this.bc) this.bc.postMessage({ type: 'end', id: this.mine.id }); clearInterval(this.ann); this.mine = null; }
  async publicSessions(parkKey) {
    const now = Date.now();
    return [...this.lobby.values()].filter((s) => now - s.seen < 8000 && (!parkKey || s.park_key === parkKey));
  }
  async sessionByInvite(code) { return { id: 'invite-' + code, invite_code: code.toUpperCase(), visibility: 'private' }; }
  async submitScore() { /* kept on this device only */ }
  // best single line (banked combo) per park: on this device for guests
  localLines() { return ls.get('kl-lines', {}); }
  keepLine(parkKey, value) {
    const b = this.localLines();
    if (value > (b[parkKey] || 0)) { b[parkKey] = value; ls.set('kl-lines', b); }
    const w = this.weekLines(); if (value > (w[parkKey] || 0)) { w[parkKey] = value; ls.set('kl-week', { from: weekStart(), best: w }); }
  }
  weekLines() {
    const w = ls.get('kl-week', null); return w && w.from === weekStart() && w.best ? w.best : {};
  }
  async postLine(parkKey, value) { this.keepLine(parkKey, value); }
  async parkBoard(parkKey, { week = false } = {}) {
    const v = (week ? this.weekLines() : this.localLines())[parkKey];
    return v ? [{ user: this.profile.id, name: this.profile.skater_name, color: this.profile.board_color, value: v, you: true }] : [];
  }
}

let lib = null;
function loadLib() {
  if (lib) return lib;
  lib = new Promise((res, rej) => {
    if (window.supabase) return res(window.supabase);
    const sc = document.createElement('script');
    sc.src = new URL('../../vendor/supabase.js', import.meta.url).href;
    sc.onload = () => res(window.supabase); sc.onerror = () => rej(new Error('Could not load the online library'));
    document.head.appendChild(sc);
  });
  return lib;
}

export const realtimeOpts = (g = globalThis) => (typeof g.Worker === 'function' ? { worker: true } : {});

export class CloudBackend extends LocalBackend {
  constructor() { super(); this.kind = 'online'; this.user = null; this.cloudProfile = null; }
  async init() {
    const sb = await loadLib();
    // realtime.worker: the heartbeat runs in a Web Worker, so a tab in the background (timers
    // throttled to once a minute) doesn't miss heartbeats and get dropped from the room
    this.client = sb.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, detectSessionInUrl: true }, realtime: realtimeOpts() });
    const { data } = await this.client.auth.getSession();
    this.user = data.session ? data.session.user : null;
    this.client.auth.onAuthStateChange((_e, sess) => {
      const was = this.user && this.user.id;
      this.user = sess ? sess.user : null;
      if ((this.user && this.user.id) === was) return;
      this.cloudProfile = null;
      // a brand-new account takes the name and colour you already picked as a guest
      (this.user ? this.ensureProfile() : Promise.resolve()).catch(() => {}).finally(() => { if (this.onAuth) this.onAuth(); });
    });
    if (this.user) await this.ensureProfile().catch(() => {});
    return this;
  }
  get signedIn() { return !!this.user; }
  me() { return this.cloudProfile || this.profile; }
  async signInEmail(email) { const { error } = await this.client.auth.signInWithOtp({ email, options: { emailRedirectTo: location.href.split('#')[0] } }); if (error) throw error; }
  async signInWith(provider) { const { error } = await this.client.auth.signInWithOAuth({ provider, options: { redirectTo: location.href.split('#')[0] } }); if (error) throw error; }
  async signOut() { await this.client.auth.signOut(); }
  async loadProfile() {
    const { data } = await this.client.from('profiles').select('*').eq('id', this.user.id).maybeSingle();
    this.cloudProfile = data || null;
    return this.cloudProfile;
  }
  async saveProfile(p) {
    if (!this.user) return super.saveProfile(p);
    if (p.skater_name && !NAME_RE.test(p.skater_name)) throw new Error('Names are 3 to 16 letters, numbers, - or _');
    const row = { id: this.user.id, skater_name: p.skater_name ?? this.me().skater_name, board_color: p.board_color ?? this.me().board_color, home_park: p.home_park ?? null };
    const { data, error } = await this.client.from('profiles').upsert(row).select().single();
    if (error) throw new Error(error.code === '23505' ? 'That name is taken' : error.message);
    this.cloudProfile = data; return data;
  }
  async friends() {
    if (!this.user) return [];
    const { data, error } = await this.client.from('friendships').select('requester, addressee, status, a:requester(skater_name, board_color), b:addressee(skater_name, board_color)');
    if (error) throw error;
    return data.map((f) => { const mine = f.requester === this.user.id; const other = mine ? f.b : f.a; return { id: mine ? f.addressee : f.requester, name: other.skater_name, color: other.board_color, status: f.status, incoming: !mine }; });
  }
  async addFriend(name) {
    const { data: p } = await this.client.from('profiles').select('id').eq('skater_name', name).maybeSingle();
    if (!p) throw new Error('No skater called ' + name);
    const { error } = await this.client.from('friendships').insert({ requester: this.user.id, addressee: p.id });
    if (error) throw error;
  }
  async answerFriend(id, accept) { const { error } = await this.client.from('friendships').update({ status: accept ? 'accepted' : 'blocked' }).eq('requester', id).eq('addressee', this.user.id); if (error) throw error; }
  async createSession({ parkKey, parkName, lat, lon, visibility }) {
    if (!this.user) return super.createSession({ parkKey, parkName, lat, lon, visibility });
    const row = { park_key: parkKey, park_name: parkName, lat, lon, host: this.user.id, visibility, invite_code: visibility === 'private' ? makeInvite() : null };
    const { data, error } = await this.client.from('sessions').insert(row).select().single();
    if (error) throw error;
    await this.client.from('session_members').insert({ session_id: data.id, user_id: this.user.id });
    this.mine = data; return data;
  }
  async endSession() { if (this.mine && this.user) await this.client.from('sessions').update({ ended_at: new Date().toISOString() }).eq('id', this.mine.id); this.mine = null; }
  async publicSessions(parkKey) {
    let q = this.client.from('sessions').select('*, host_profile:host(skater_name)').is('ended_at', null).eq('visibility', 'public').order('created_at', { ascending: false }).limit(30);
    if (parkKey) q = q.eq('park_key', parkKey);
    const { data, error } = await q; if (error) throw error;
    return data.map((s) => ({ ...s, host_name: s.host_profile && s.host_profile.skater_name }));
  }
  async sessionByInvite(code) { const { data, error } = await this.client.rpc('session_by_invite', { code }); if (error) throw error; return data && data[0]; }
  async postLine(parkKey, value, count) {
    await super.postLine(parkKey, value);
    if (!this.user) return;
    const { error } = await this.client.rpc('submit_score', { p_park: parkKey, p_score: value, p_combo: value, p_tricks: Math.min(400, count) });
    if (error) throw error;
  }
  // top lines at a park, one row per skater (their best); week: posted since Monday
  async parkBoard(parkKey, { week = false } = {}) {
    const seen = new Set(), out = [], PAGE = 60;
    // (somebody who skates here every day can fill a page alone: ask again without those already on the list)
    for (let more = true; more && out.length < 10;) {
      let q = this.client.from('scores').select('user_id, score, profiles(skater_name, board_color)').eq('park_key', parkKey);
      if (week) q = q.gte('created_at', new Date(weekStart()).toISOString());
      if (seen.size) q = q.not('user_id', 'in', `(${[...seen].join(',')})`);
      const { data, error } = await q.order('score', { ascending: false }).limit(PAGE);
      if (error) throw error;
      more = (data || []).length >= PAGE;
      for (const r of data || []) {
        if (seen.has(r.user_id)) continue; seen.add(r.user_id);
        out.push({ user: r.user_id, name: r.profiles ? cleanName(r.profiles.skater_name, 'Skater') : 'Skater', color: r.profiles ? r.profiles.board_color : '#ffffff', value: r.score, you: !!this.user && r.user_id === this.user.id });
        if (out.length >= 10) break;
      }
    }
    return out;
  }
  async submitScore(parkKey, score, combo, tricks) { if (this.user) await this.client.rpc('submit_score', { p_park: parkKey, p_score: score, p_combo: combo, p_tricks: tricks }); }
}

export async function backend() {
  if (online()) { try { return await new CloudBackend().init(); } catch (e) { console.warn('online unavailable', e); } }
  return new LocalBackend();
}
