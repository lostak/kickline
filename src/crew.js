// The crew layer: your skater profile, joining public or private sessions, the live feed and
// ghost riders. Works today between tabs of one browser; goes online when net/config.js is set.
import { backend, COLORS, NAME_RE } from './net/online.js';
import { Session, MAX_PLAYERS, REACTIONS, JAM_MS } from './net/session.js';
import { GOOGLE_AUTH } from './net/config.js';
import { LocalTransport, SupabaseTransport } from './net/transport.js';

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (id) => document.getElementById(id);
const fmtClock = (ms) => { const t = Math.ceil(ms / 1000); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

export class Crew {
  constructor({ getPlace, onFeed, toast, scene, onGoto }) {
    this.getPlace = getPlace;      // () => { key, name, lat, lon } of the park you're in, or null
    this.onFeed = onFeed; this.toast = toast; this.scene = scene; this.onGoto = onGoto || (() => {}); this.onEvent = () => {};
    this.session = null; this.info = null;
    this.ready = backend().then((b) => { this.b = b; b.onAuth = () => this.renderCard(); this.renderCard(); return b; });
  }

  // one connection per tab (the same account in two tabs is two riders)
  me() { const p = this.b.me(); this.tab = this.tab || Math.random().toString(36).slice(2, 8); return { id: `${p.id}:${this.tab}`, user: p.id, name: p.skater_name, color: p.board_color, look: this.lookIds ? this.lookIds() : '' }; }

  // ---- the skater card on the globe panel ----
  renderCard() {
    const el = $('skaterCard'); if (!el || !this.b) return;
    const p = this.b.me();
    const tag = this.b.signedIn ? 'Signed in' : this.b.kind === 'online' ? 'Guest · sign in for friends' : 'Guest';
    el.innerHTML = `<button class="sk" id="skBtn"><i style="background:${esc(p.board_color)}"></i><b>${esc(p.skater_name)}</b><span>${tag}</span></button>`;
    $('skBtn').onclick = () => this.openSkater();
  }

  openSkater() {
    const p = this.b.me(), online = this.b.kind === 'online';
    $('skaterBody').innerHTML = `
      <label for="nameIn" style="font-size:14px;color:var(--dim)">Skater name</label>
      <div class="invite"><input id="nameIn" maxlength="16" value="${esc(p.skater_name)}" autocomplete="off"><button class="btn" id="nameSave">Save</button></div>
      <p id="nameMsg" style="font-size:13px;color:var(--dim);min-height:1.2em;margin:4px 0"></p>
      <div style="font-size:14px;color:var(--dim)">Crew colour <span style="font-size:12px">(your name tag for friends; board and outfit are in the Locker)</span></div>
      <div class="swatches">${COLORS.map((c) => `<button data-c="${c}" style="background:${c}" class="${c === p.board_color ? 'on' : ''}" aria-label="Colour ${c}"></button>`).join('')}</div>
      ${online ? (this.b.signedIn
        ? `<div class="row"><button class="btn" id="signOut">Sign out</button></div><div class="sec">Friends</div><div id="friendList" class="crew-list"></div><div class="invite"><input id="friendIn" placeholder="Add a friend by skater name"><button class="btn" id="friendAdd">Add</button></div>`
        : `<div class="sec">Create an account to add friends and keep your name, gear and achievements on every device</div>${GOOGLE_AUTH ? `<div class="row"><button class="btn go gbtn" id="googleGo"><svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Continue with Google</button></div><div class="sec" style="margin-top:10px">Or use email</div>` : ''}<div class="invite"><input id="emailIn" type="email" placeholder="you@example.com"><button class="btn" id="emailGo">Email me a link</button></div>`)
        : `<p style="font-size:13px;color:var(--dim)">Accounts and friends switch on when online play launches. Your name and colour are saved on this device until then.</p>`}`;
    const msg = (t) => { $('nameMsg').textContent = t; };
    $('nameSave').onclick = async () => {
      const v = $('nameIn').value.trim();
      if (!NAME_RE.test(v)) return msg('3 to 16 letters, numbers, - or _');
      try { await this.b.saveProfile({ skater_name: v }); msg('Saved'); this.renderCard(); } catch (e) { msg(e.message); }
    };
    document.querySelectorAll('#skaterBody .swatches button').forEach((bt) => { bt.onclick = async () => {
      await this.b.saveProfile({ board_color: bt.dataset.c }); document.querySelectorAll('#skaterBody .swatches button').forEach((x) => x.classList.toggle('on', x === bt)); this.renderCard();
    }; });
    if (online && !this.b.signedIn) {
      $('emailGo').onclick = async () => { try { await this.b.signInEmail($('emailIn').value.trim()); msg('Check your email for the sign-in link'); } catch (e) { msg(e.message); } };
      if ($('googleGo')) $('googleGo').onclick = () => this.b.signInWith('google').catch((e) => msg(e.message));
    }
    if (online && this.b.signedIn) {
      $('signOut').onclick = () => this.b.signOut();
      const draw = async () => {
        const fr = await this.b.friends().catch(() => []);
        $('friendList').innerHTML = fr.length ? fr.map((f) => `<div><i style="background:${esc(f.color)}"></i>${esc(f.name)}<span style="margin-left:auto;font-size:12px;color:var(--dim)">${f.status === 'pending' ? (f.incoming ? `<button class="btn" data-acc="${f.id}">Accept</button>` : 'Requested') : 'Friend'}</span></div>`).join('') : '<p style="font-size:13px;color:var(--dim)">No friends yet.</p>';
        document.querySelectorAll('[data-acc]').forEach((bt) => { bt.onclick = async () => { await this.b.answerFriend(bt.dataset.acc, true); draw(); }; });
      };
      draw();
      $('friendAdd').onclick = async () => { try { await this.b.addFriend($('friendIn').value.trim()); draw(); } catch (e) { msg(e.message); } };
    }
    $('skater').classList.remove('hide');
  }

  // ---- sessions ----
  transport() { return this.b.kind === 'online' && this.b.client ? new SupabaseTransport(this.b.client) : new LocalTransport(); }

  async join({ invite = null, visibility = 'public' } = {}) {
    await this.ready;
    const place = this.getPlace();
    if (!place) return this.toast('Load a park first', 'bad');
    this.leave(true);
    let code = invite;
    if (!code && visibility === 'private') { const s = await this.b.createSession({ parkKey: place.key, parkName: place.name, lat: place.lat, lon: place.lon, visibility: 'private' }); code = s.invite_code; }
    this.counted = false;
    this.session = new Session(this.transport(), this.me(), { parkKey: place.key, invite: code, onChange: (what) => this.changed(what) });
    this.info = { invite: code, place };
    try { await this.session.join(); } catch (e) { this.session = null; this.toast('Could not join: ' + e.message, 'bad'); return; }
    this.toast(code ? 'Private session started' : 'Joined the open session', 'good');
    this.render();
  }

  leave(quiet) {
    if (!this.session) return;
    this.session.leave(); this.session = null; this.info = null;
    if (this.b && this.b.mine) this.b.endSession();
    if (this.scene && this.scene.clearGhosts) this.scene.clearGhosts();
    if (!quiet) this.toast('Left the session');
    this.render();
  }

  inviteLink() {
    if (!this.info || !this.info.invite) return '';
    const p = this.info.place;
    return `${location.href.split('#')[0]}#join/${this.info.invite}/${p.lat.toFixed(5)},${p.lon.toFixed(5)}/${encodeURIComponent(p.key)}`;
  }

  changed(what) {
    if (what === 'feed') {
      const it = this.session.feed[0];
      if (it && !it.self) this.onFeed(it);
    }
    if (what === 'jam') {
      const j = this.session.jamState();
      if (j && j.phase === 'countdown') this.toast(`${j.by === this.me().name ? 'You' : j.by} called a 2-minute jam. Most points wins.`, 'good');
    }
    if (what === 'jamEnd') {
      const r = this.session.jamResults();
      const win = r[0];
      const mine = r.findIndex((x) => x.you) + 1;
      this.toast(win && win.pts ? (win.you ? `You won the jam · ${win.pts.toLocaleString()}` : `${win.name} won the jam · ${win.pts.toLocaleString()}. You were #${mine}.`) : 'Jam over. Nobody landed anything.', win && win.you ? 'good' : '');
      if (win && win.pts && win.you) this.onEvent('jamWon');
      if (win && win.pts) this.session.addFeed({ name: 'Jam', text: `won by ${win.name} with ${win.pts.toLocaleString()}` });
    }
    if (what === 'peers') {
      const n = this.session.peers.size;
      if (n > this.lastN) { this.toast('A skater joined', 'good'); if (!this.counted) { this.counted = true; this.onEvent('session'); } }
      this.lastN = n;
    }
    this.render();
  }

  render() {
    const tag = $('crewTag');
    if (tag) { tag.classList.toggle('hide', !this.session); if (this.session) tag.textContent = this.tagText(); }
    const body = $('crewBody'); if (!body || $('crew').classList.contains('hide')) return;
    if (!this.session) {
      const place = this.getPlace();
      body.innerHTML = place ? `
        <p style="color:var(--dim);font-size:14px;margin:0 0 10px">Skate ${esc(place.name)} with other people, live. Everyone sees each other ride and the combos you land.</p>
        <div class="row"><button class="btn go" id="joinOpen">Join the open session here</button><button class="btn" id="startPriv">Start a private session</button></div>
        <p style="color:var(--dim);font-size:12px">${this.b && this.b.kind === 'online' ? 'Private sessions are invite-only: share the link with friends.' : 'Online play is switching on soon. For now sessions connect tabs in this browser, which is how it is being tested.'}</p>`
        : '<p>Load a park first.</p>';
      if (place) { $('joinOpen').onclick = () => this.join(); $('startPriv').onclick = () => this.join({ visibility: 'private' }); }
      return;
    }
    const me = this.me();
    const people = [{ ...me, you: true }, ...[...this.session.peers.values()]];
    const board = new Map(this.session.standings().map((r) => [r.id, r]));
    body.innerHTML = `
      <div style="font-size:14px;color:var(--dim)">${this.info.invite ? 'Private session' : 'Open session'} at ${esc(this.info.place.name)} · ${people.length} of ${MAX_PLAYERS}</div>
      <div class="crew-list">${people.map((p) => { const b = board.get(p.id); return `<div><i style="background:${esc(p.color || '#fff')}"></i>${esc(p.name || '…')}${p.you ? ' <span style="color:var(--dim);font-size:12px">(you)</span>' : ''}<span style="margin-left:auto;font-size:12px;color:var(--dim)">${b ? `${b.total.toLocaleString()} pts · best ${b.best.toLocaleString()}` : ''}</span>${p.you ? '' : `<button class="btn" data-goto="${esc(p.id)}" title="Skate over to ${esc(p.name || 'them')}">Skate to</button>`}</div>`; }).join('')}</div>
      <div id="jamBox"></div>
      <div class="reacts">${REACTIONS.map((e) => `<button class="btn" data-react="${e}" aria-label="React ${e}">${e}</button>`).join('')}</div>
      ${this.info.invite ? `<div class="invite"><input id="invIn" readonly value="${esc(this.inviteLink())}"><button class="btn" id="invCopy" data-label="Copy">Copy</button></div>` : ''}
      <div class="sec">Feed</div>
      <div class="crew-list" style="max-height:180px;overflow:auto">${this.session.feed.slice(0, 12).map((f) => `<div><b>${esc(f.name)}</b> ${esc(f.text)}${f.pts ? ` <span style="margin-left:auto;color:var(--lime)">+${f.pts.toLocaleString()}</span>` : ''}</div>`).join('') || '<p style="font-size:13px;color:var(--dim)">Land something.</p>'}</div>
      <div class="invite"><input id="chatIn" maxlength="140" placeholder="Say something"><button class="btn" id="chatGo">Send</button></div>
      <div class="row"><button class="btn" id="leaveS">Leave session</button></div>`;
    $('leaveS').onclick = () => this.leave();
    this.renderJam();
    body.querySelectorAll('[data-react]').forEach((bt) => { bt.onclick = () => { this.session.react(bt.dataset.react); this.render(); }; });
    body.querySelectorAll('[data-goto]').forEach((bt) => { bt.onclick = () => {
      const gh = this.session.ghosts().find((x) => x.id === bt.dataset.goto);
      if (!gh) return this.toast('They haven\'t moved yet', 'bad');
      this.onGoto(gh.s); $('crew').classList.add('hide');
    }; });
    $('chatGo').onclick = () => { const v = $('chatIn').value.trim(); if (v) { this.session.chat(v); $('chatIn').value = ''; } };
    if (this.info.invite) $('invCopy').onclick = async (e) => { try { await navigator.clipboard.writeText(this.inviteLink()); e.target.textContent = 'Copied'; } catch { $('invIn').select(); } };
  }

  open() { $('crew').classList.remove('hide'); this.render(); }

  // just the jam box, so a live clock doesn't wipe what you're typing in chat
  renderJam() {
    const box = $('jamBox'); if (!box || !this.session) return;
    const jam = this.session.jamState();
    box.innerHTML = jam && jam.phase !== 'over'
      ? `<div class="jam"><b>${jam.phase === 'countdown' ? `Jam starts in ${Math.ceil(jam.left / 1000)}` : jam.phase === 'live' ? `Jam · ${fmtClock(jam.left)} left` : 'Jam · adding up scores'}</b>${jam.results.slice(0, 5).map((r, i) => `<div>${i + 1}. ${esc(r.name)}${r.you ? ' (you)' : ''}<span>${r.pts.toLocaleString()}</span></div>`).join('')}</div>`
      : `<div class="row"><button class="btn go" id="jamGo">Start a 2-minute jam</button></div>${jam ? `<p style="font-size:12px;color:var(--dim);margin:4px 0 0">Last jam: ${esc(jam.results[0] && jam.results[0].pts ? `${jam.results[0].name} won with ${jam.results[0].pts.toLocaleString()}` : 'no scores')}</p>` : ''}`;
    if ($('jamGo')) $('jamGo').onclick = () => { this.session.startJam(JAM_MS); this.renderJam(); };
  }

  tagText() {
    const base = `${this.info.invite ? 'Private' : 'Open'} session · ${this.session.count} skating`;
    const j = this.session.jamState();
    if (!j || j.phase === 'over') return base;
    if (j.phase === 'countdown') return `Jam starts in ${Math.ceil(j.left / 1000)}`;
    const i = j.results.findIndex((r) => r.you);
    return j.phase === 'live' ? `Jam ${fmtClock(j.left)} · you #${i + 1} · ${j.results[i].pts.toLocaleString()}` : 'Jam over · scoring';
  }

  // per frame while playing
  tick(s, dt, world) {
    if (!this.session) return;
    this.session.tick(s);
    this.tagT = (this.tagT || 0) + dt;
    if (this.tagT > 0.25) {        // the jam clock on the HUD tag, and the open crew panel
      this.tagT = 0;
      const tag = $('crewTag'); if (tag) tag.textContent = this.tagText();
      const j = this.session.jam;
      if (j && !$('crew').classList.contains('hide')) this.renderJam();
    }
    if (this.scene && this.scene.updateGhosts) this.scene.updateGhosts(this.session.ghosts(), dt, world);
  }
  combo(text, pts) { if (this.session) this.session.combo(text, pts); }
}

// "#join/CODE/lat,lon/parkKey" → { invite, lat, lon, key }
export function parseJoin(hash) {
  const m = /^join\/([A-Z2-9]{6})\/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)\/(.+)$/i.exec(hash);
  if (!m) return null;
  return { invite: m[1].toUpperCase(), lat: Number(m[2]), lon: Number(m[3]), key: decodeURIComponent(m[4]) };
}
