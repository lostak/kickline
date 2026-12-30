// The crew layer: your skater profile, joining public or private sessions, the live feed and
// ghost riders. Works today between tabs of one browser; goes online when net/config.js is set.
import { isApp } from './appmode.js';
import { linkFor } from './portal.js';
import { patch } from './patch.js';
import { backend, COLORS, NAME_RE } from './net/online.js';
import { Session, MAX_PLAYERS, REACTIONS, QUICK, JAM_MS } from './net/session.js';
import { GOOGLE_AUTH } from './net/config.js';
import { LocalTransport, SupabaseTransport } from './net/transport.js';
import { MeshTransport } from './net/mesh.js';
import { Lobby, ridersLine } from './net/lobby.js';
import { roomFor } from './net/session.js';
import { describe, trickKey, counts, letters, WORD, MIN_PLAYERS } from './net/skate.js';
import { edgeKey, tints } from './net/own.js';
import { raceRead, raceTime } from './net/race.js';
import { mmss } from './net/keep.js';
import { readValue } from './net/bingo.js';
import { DOUBLES } from './net/doubles.js';
import { Party, MODES, LENGTHS, lengthLabel, needsRound, partyParkRoom, PARTY_MAX, CODE_RE } from './net/party.js';

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (id) => document.getElementById(id);
const fmtClock = (ms) => { const t = Math.ceil(ms / 1000); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const fmtUp = (ms) => { const t = Math.floor(ms / 1000); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const fmtN = (n) => Math.round(n).toLocaleString('en-US');
// how far along a race: its time once home, else the rings behind it
const raceValue = (r) => { const { n, ms } = raceRead(r.value); return r.of && n >= r.of ? raceTime(ms) : `${n}${r.of ? ` of ${r.of}` : ''} rings`; };
const bingoText = (v) => { const { ms, n } = readValue(v); return ms == null ? `${n} mark${n === 1 ? '' : 's'}` : `three in a row at ${mmss(ms)}`; };
// a ranked row's number in the mode's own unit
export const partyValue = (r, mode) => (mode === 'race' ? raceValue(r) : mode === 'bingo' ? bingoText(r.value) : mode === 'tag' ? `${r.value} s free` : mode === 'keep' ? `+${r.value} s` : mode === 'own' ? `${r.value} spot${r.value === 1 ? '' : 's'}` : mode === 'skate' ? (r.out ? 'out' : r.l ? letters(r.l) : 'no letters') : mode === 'tricks' ? `${r.value} trick${r.value === 1 ? '' : 's'}` : mode === 'air' ? `${(r.value / 100).toFixed(1)} m` : mode === 'slam' ? `${r.value} km/h` : fmtN(r.value));
// it runs until somebody has won, or until its own clock is out: no length to pick
const ownClock = (mode) => mode === 'skate' || mode === 'keep';
const ord = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;

export const LOBBY_PARK_MS = 120000;

export class Crew {
  constructor({ getPlace, onFeed, toast, scene, onGoto, onWatch, onFollow, onPick, onParty, onOwned, inPark, onJoinOpen, onRace, onCard }) {
    this.onJoinOpen = onJoinOpen || (() => {});   // join an open session somewhere else (load the park first)
    this.getPlace = getPlace;      // () => { key, name, lat, lon } of the park you're in, or null
    this.onFeed = onFeed; this.toast = toast; this.scene = scene; this.onGoto = onGoto || (() => {}); this.onWatch = onWatch || (() => {}); this.onEvent = () => {};
    this.onFive = () => {};                  // a friend says you two high fived (highfive.js)
    this.onDoubles = () => {};               // you and a friend landed a trick together (net/doubles.js)
    this.onFollow = onFollow || (() => {});   // load the party's park (a member following the leader)
    this.onPick = onPick || (() => {});       // the leader wants to pick a park: show the globe
    this.onOwned = onOwned || (() => {});     // the edges to paint changed (Own the spot)
    this.onCard = onCard || (() => null);     // nine squares for Bingo, from what is here
    this.onRace = onRace || (() => null);     // the way round a race here, from where you are
    this.onParty = onParty || (() => {});     // joined or left a party (the page link changes)
    this.inPark = inPark || (() => true);
    this.session = null; this.info = null; this.party = null; this.here = null;
    this.portal = null;           // on a game portal: { user: name|null, chatOff } (main.js, crazysdk.js)
    this.spotOk = () => true;     // can this build load that park key? (portal builds: featured parks + Kickline City)
    this.ready = backend().then((b) => { this.b = b; b.onAuth = () => { this.renderCard(); this.listenInbox(); }; this.renderCard(); this.listenInbox(); this.wantLobby(); return b; });
  }

  // one connection per tab (the same account in two tabs is two riders)
  me() { const p = this.b.me(); this.tab = this.tab || Math.random().toString(36).slice(2, 8); return { id: `${p.id}:${this.tab}`, user: p.id, name: p.skater_name, color: p.board_color, look: this.lookIds ? this.lookIds() : '' }; }

  // ---- the skater card on the globe panel ----
  renderCard() {
    const el = $('skaterCard'); if (!el || !this.b) return;
    const p = this.b.me();
    const P = this.portal, tag = P ? (P.user ? 'CrazyGames account' : 'Guest · saved by CrazyGames') : this.b.signedIn ? 'Signed in' : this.b.kind === 'online' && !isApp() ? 'Guest · sign in for friends' : isApp() ? 'Saved on this phone' : 'Guest';
    el.innerHTML = `<button class="sk" id="skBtn"><i style="background:${esc(p.board_color)}"></i><b>${esc(p.skater_name)}</b><span>${tag}</span></button>`;
    $('skBtn').onclick = () => this.openSkater();
    this.renderPartyCard();
  }

  // the party button on the globe panel
  renderPartyCard() {
    const el = $('partyCard'); if (!el) return;
    const p = this.party;
    if (!p) patch(el, '<button class="sk pty" id="ptyBtn" title="Skate with friends: the leader picks the park, everyone follows"><i class="pi">+</i><b>Party up</b><span>Skate with friends</span></button>');
    else {
      const ld = p.leader, pl = p.place;
      const where = pl ? `at ${pl.name}` : p.state ? (p.isLeader ? 'pick a park on the globe' : `${ld ? ld.name : 'The leader'} is picking a park`) : 'connecting…';
      patch(el, `<button class="sk pty on" id="ptyBtn"><i class="pi">${p.count}</i><b>Party ${esc(p.code)}</b><span>${esc(p.isLeader ? 'You lead' : ld ? `${ld.name} leads` : '')} · ${esc(where)}</span></button>`);
    }
    $('ptyBtn').onclick = () => this.open();
  }

  openSkater() {
    const p = this.b.me(), app = isApp(), P = this.portal, online = this.b.kind === 'online' && !app && !P;
    $('skaterBody').innerHTML = `
      <label for="nameIn" style="font-size:14px;color:var(--dim)">Skater name</label>
      ${P ? `<p style="margin:2px 0 6px"><b>${esc(p.skater_name)}</b></p>` : `<div class="invite"><input id="nameIn" maxlength="16" value="${esc(p.skater_name)}" autocomplete="off"><button class="btn" id="nameSave">Save</button></div>`}
      <p id="nameMsg" style="font-size:13px;color:var(--dim);min-height:1.2em;margin:4px 0"></p>
      <div style="font-size:14px;color:var(--dim)">Crew color <span style="font-size:12px">(your name tag for friends; board and outfit are in the Locker)</span></div>
      <div class="swatches">${COLORS.map((c) => `<button data-c="${c}" style="background:${c}" class="${c === p.board_color ? 'on' : ''}" aria-label="Colour ${c}"></button>`).join('')}</div>
      ${online ? (this.b.signedIn
        ? `<div class="row"><button class="btn" id="signOut">Sign out</button></div><div class="sec">Friends</div><div id="friendList" class="crew-list"></div><div class="invite"><input id="friendIn" placeholder="Add a friend by skater name"><button class="btn" id="friendAdd">Add</button></div>`
        : `<div class="sec">Create an account to add friends and keep your name, gear and achievements on every device</div>${GOOGLE_AUTH ? `<div class="row"><button class="btn go gbtn" id="googleGo"><svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Continue with Google</button></div><div class="sec" style="margin-top:10px">Or use email</div>` : ''}<div class="invite"><input id="emailIn" type="email" placeholder="you@example.com"><button class="btn" id="emailGo">Email me a link</button></div>`)
        : P ? `<p style="font-size:13px;color:var(--dim)">${P.user ? 'Your name comes from your CrazyGames account, and your progress is saved to it.' : 'Log in to CrazyGames to skate under your own name and keep your progress on every device. As a guest, it is saved in this browser.'}</p>`
        : app ? `<p style="font-size:13px;color:var(--dim)">Kickline Offline keeps your name, gear and progress on this phone. Accounts, friends and skating together are in Kickline on the web.</p>`
        : `<p style="font-size:13px;color:var(--dim)">Accounts and friends switch on when online play launches. Your name and color are saved on this device until then.</p>`}`;
    const msg = (t) => { $('nameMsg').textContent = t; };
    if ($('nameSave')) $('nameSave').onclick = async () => {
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

  // ---- "Skating now": open sessions with riders in them, anywhere ----
  // The lobby holds a relay connection, and the free plan allows 200 at once for the whole game, so
  // it's only open while it's useful: on the globe (to see where people skate), for the first
  // LOBBY_PARK_MS in a park (to see "3 skating here" and join them), and while you're in an open
  // session (so others see you). Skating alone after that, or a tab in the background, holds none.
  wantLobby() {
    if (!this.b) return;
    const open = this.session && this.info && !this.info.invite && !this.info.party;
    const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
    const fresh = Date.now() - (this.arrivedAt || 0) < LOBBY_PARK_MS;
    const want = open || (!hidden && (!this.inPark() || fresh));
    clearTimeout(this.lobbyT);
    if (want && !open && this.inPark()) this.lobbyT = setTimeout(() => this.wantLobby(), LOBBY_PARK_MS + 50);
    if (want) this.startLobby(); else this.stopLobby();
    if (!this.lobbyVis && typeof document !== 'undefined' && document.addEventListener) {
      this.lobbyVis = () => this.wantLobby();
      document.addEventListener('visibilitychange', this.lobbyVis);
    }
  }
  stopLobby() {
    const lb = this.lobby; if (!lb) return;
    this.lobby = null; lb.stop();
    const el = $('liveCard'); if (el) { el.innerHTML = ''; this.liveCardHTML = ''; }
  }
  startLobby() {
    if (this.lobby || typeof BroadcastChannel === 'undefined' && this.b.kind !== 'online') return;
    const lb = new Lobby(this.transport(false), { onChange: () => this.renderLive() });
    this.lobby = lb;
    lb.start(this.me()).then(() => { if (this.session && this.info && !this.info.invite && !this.info.party) this.lobbySpot(); }).catch(() => { if (this.lobby === lb) this.lobby = null; });
  }
  lobbySpot() {
    if (!this.lobby) return;
    const open = this.session && this.info && !this.info.invite && !this.info.party;
    this.lobby.setSpot(open ? { room: this.session.room, ...this.info.place } : null);
  }
  renderLive() {
    const el = $('liveCard'); if (!el || !this.lobby) return;
    const rooms = this.lobby.rooms().filter((r) => r.here || this.spotOk(r.key));
    const html = rooms.length ? `<div class="sec">Skating now</div><div class="live-list">${rooms.map((r) => `<button class="live${r.here ? ' here' : ''}" data-live="${esc(r.room)}" data-key="${esc(r.room)}" title="${r.here ? 'You\'re skating here' : `Skate ${esc(r.name)} with them`}"><i class="ldot"></i><b>${esc(r.name)}</b><span>${esc(ridersLine(r))}</span><em>${r.here ? 'You\'re here' : `${r.count} · Join`}</em></button>`).join('')}</div>` : '';
    if (html !== this.liveCardHTML) {
      this.liveCardHTML = html; patch(el, html);
      el.querySelectorAll('[data-live]').forEach((bt) => { bt.onclick = () => {
        const r = this.lobby.rooms().find((x) => x.room === bt.dataset.live);
        if (!r) return this.toast('They just left', 'bad');
        if (r.here) return this.open();
        this.toast(`Heading to ${r.name}`, 'good');
        this.onJoinOpen(r);
      }; });
    }
    // the park you're in: how many are already in its open session
    // (only when that number changes: the panel may hold a half-typed party code)
    const n = this.liveHere(this.inPark() ? this.getPlace() : null);
    if (n !== this.lastHere) { this.lastHere = n; if (!this.session && $('crew') && !$('crew').classList.contains('hide')) this.render(); }
  }
  // riders in the open session at this park right now (from the lobby)
  liveHere(place) {
    if (!this.lobby || !place) return 0;
    const r = this.lobby.rooms().find((x) => x.room === roomFor({ parkKey: place.key }));
    return r ? r.count : 0;
  }

  // ---- sessions ----
  // park rooms (mesh = true) get peer-to-peer links between riders, with the relay as fallback;
  // the party room stays on the relay (a few small messages, and it must reach everyone)
  transport(mesh = false) {
    const base = this.b.kind === 'online' && this.b.client ? new SupabaseTransport(this.b.client) : new LocalTransport();
    return mesh && meshAllowed() ? new MeshTransport(base) : base;
  }

  async join({ invite = null, visibility = 'public' } = {}) {
    await this.ready;
    const place = this.getPlace();
    if (!place) return this.toast('Load a park first', 'bad');
    this.leave(true);
    let code = invite;
    if (!code && visibility === 'private') { const s = await this.b.createSession({ parkKey: place.key, parkName: place.name, lat: place.lat, lon: place.lon, visibility: 'private' }); code = s.invite_code; }
    this.counted = false;
    this.session = new Session(this.transport(true), this.me(), { parkKey: place.key, invite: code, onChange: (what) => this.changed(what), onDoubles: (h) => this.onDoubles(h), onFive: (id) => this.onFive(id) });
    this.info = { invite: code, place };
    try { await this.session.join(); } catch (e) { this.session = null; this.toast('Could not join: ' + e.message, 'bad'); return; }
    this.wantLobby(); this.lobbySpot();
    this.toast(code ? 'Private session started' : 'Joined the open session', 'good');
    this.render();
  }

  leave(quiet) {
    if (!this.session) return;
    this.session.leave(); this.session = null; this.info = null;
    this.lobbySpot(); this.wantLobby();
    if (this.b && this.b.mine) this.b.endSession();
    if (this.scene && this.scene.clearGhosts) this.scene.clearGhosts();
    if (!quiet) this.toast('Left the session');
    this.render();
  }

  // ---- parties: friends skate together, the leader picks the park and the options ----
  async startParty() { return this.enterParty(null); }
  async joinParty(code) {
    code = String(code || '').trim().toUpperCase();
    if (!CODE_RE.test(code)) { this.toast('Party codes are 6 letters and numbers', 'bad'); return; }
    return this.enterParty(code);
  }
  async enterParty(code) {
    await this.ready;
    if (this.party && code && this.party.code === code) return this.open();
    this.leaveParty(true);
    const p = new Party(this.transport(), this.me(), { code: code || undefined, create: !code, onChange: (w) => this.partyChanged(p, w) });
    this.party = p; this.partyKnown = false;
    try { await p.join(); } catch (e) { if (this.party === p) this.party = null; this.toast('Could not reach the party: ' + e.message, 'bad'); this.render(); return; }
    if (this.party !== p) return;
    this.toast(code ? `Joined party ${p.code}` : `Party ${p.code} is on. Send your friends the link.`, 'good');
    this.onParty(p.code);
    this.render(); this.renderPartyCard();
  }
  leaveParty(quiet) {
    const p = this.party; if (!p) return;
    this.party = null; this.following = null; this.ownMoved();
    p.leave();
    if (this.info && this.info.party) this.leave(true);
    this.renderSkate();
    if (!quiet) this.toast('Left the party');
    this.onParty(null);
    this.render(); this.renderPartyCard();
  }
  partyLink() { return this.party ? linkFor(`party/${this.party.code}`) : ''; }

  // a park finished loading here (mode 'free' or 'daily'). The leader takes the party along;
  // a member who loaded the party's park is "there" and joins its park room.
  arrived(place, mode = 'free') {
    this.here = place; this.arrivedAt = Date.now();
    this.wantLobby();
    const p = this.party; if (!p || !place) return;
    if (p.isLeader && mode === 'free') {
      if (p.place && p.place.key === place.key) p.arrive(p.place.seq);   // back at the same park: nobody reloads
      else { p.setPlace(place); this.toast('The party follows you here', 'good'); }
      this.joinPartyPark();
    } else if (p.place && mode === 'free' && (place.key === p.place.key || this.following === p.place.seq)) {
      p.arrive(p.place.seq); this.joinPartyPark();
    } else {
      p.arrive(null);
      if (p.state && !p.isLeader) this.toast(p.place ? `You're away from the party (it's at ${p.place.name})` : 'You\'re skating on your own until the leader picks a park');
    }
    this.following = null;
    this.render(); this.renderPartyCard();
  }
  // back to the globe
  departed() {
    setTimeout(() => this.wantLobby(), 0);       // (the view flips to the globe after this call)
    this.here = null; this.following = null;
    if (this.party) { this.party.arrive(null); this.renderPartyCard(); }
  }
  async joinPartyPark() {
    const p = this.party; if (!p || !p.place || p.at !== p.place.seq) return;
    const room = partyParkRoom(p.code, p.place.seq);
    if (this.session && this.session.room === room) return;
    this.leave(true);
    this.counted = false;
    const ses = new Session(this.transport(true), this.me(), { parkKey: p.place.key, room, friends: true, onChange: (what) => this.changed(what), onDoubles: (h) => this.onDoubles(h), onFive: (id) => this.onFive(id) });
    this.session = ses; this.info = { party: true, place: p.place };
    try { await ses.join(); } catch (e) { if (this.session === ses) { this.session = null; this.info = null; } this.toast('Could not connect to the party here: ' + e.message, 'bad'); }
    this.render();
  }
  // a member goes where the leader is
  follow() {
    const p = this.party, pl = p && p.place; if (!pl) return;
    if (this.here && this.here.key === pl.key && this.inPark()) { p.arrive(pl.seq); this.joinPartyPark(); this.render(); return; }
    this.following = pl.seq;
    if ($('crew')) $('crew').classList.add('hide');
    this.toast(`Party is heading to ${pl.name}`, 'good');
    this.onFollow(pl);
  }
  partyChanged(p, w) {
    if (p !== this.party) return;
    if (w === 'status') { this.netNotice(); this.updateTag(); return; }
    if (w === 'full') { this.toast(`That party is full (${PARTY_MAX} skaters)`, 'bad'); this.leaveParty(true); return; }
    const first = !this.partyKnown && w === 'state';
    if (w === 'state') this.partyKnown = true;
    if (w === 'place' && !p.isLeader && p.place) this.follow();
    if (w === 'leader' && this.partyKnown) { const ld = p.leader; this.toast(p.isLeader ? 'You lead the party now: pick the park and the options' : `${ld ? ld.name : 'Someone'} leads the party now`, p.isLeader ? 'good' : ''); }
    if (w === 'round') {
      const r = p.roundState();
      if (r && r.phase === 'countdown') this.toast(`${r.by} started ${MODES[r.mode].name}${r.minutes ? ` · ${r.minutes} min` : ''}. Go in ${Math.ceil(r.left / 1000)}`, 'good');
      else if (!r && this.partyKnown) this.toast('Round called off');
    }
    if (w === 'keep') { if (!$('crew').classList.contains('hide')) this.renderRound(); this.updateTag(); return; }
    if (w === 'skate') { this.skateSaid(); this.renderSkate(); if (!$('crew').classList.contains('hide')) this.renderRound(); this.updateTag(); return; }
    if (w === 'roundEnd') this.roundEnded();
    if (first && p.isLeader && !p.place && this.here) this.arrived(this.here);    // nobody led the code: start it here
    if (w === 'peers' || w === 'state' || w === 'leader' || w === 'at' || w === 'opts' || w === 'place') this.renderPartyCard();
    if (w === 'score' || w === 'round' || w === 'roundEnd') this.ownMoved();
    if (w === 'score') this.renderRound();          // just the standings: chat being typed stays put
    else this.render();
    this.updateTag();
  }
  // ---- Own the spot ----
  // onto something that is somebody else's: what it takes
  onEdge(rail) {
    const p = this.party, r = p && p.roundState(); if (!r || r.mode !== 'own' || r.phase !== 'live') return;
    const o = p.owned().get(edgeKey(rail)), who = o && o.id !== p.me.id && r.results.find((x) => x.id === o.id); if (who) this.toast(`${who.name}'s. Beat ${fmtN(o.pts)}`, '', 1300);
  }
  // who has what changed: say so when it was yours or is now, and paint it
  ownMoved() {
    const p = this.party, now = p ? p.owned() : new Map(), was = p && this.ownRound === (p.round || {}).id ? this.ownWas || new Map() : new Map(), me = p && p.me.id; let got = 0, gone = null;
    for (const [k, o] of now) { const w = was.get(k); if (o.id === me && (!w || w.id !== me)) got++; else if (w && w.id === me && o.id !== me) gone = o; }
    this.ownWas = now; this.ownRound = p && (p.round || {}).id;
    if (got) { this.toast(got === 1 ? 'That spot is yours' : `${got} spots are yours`, 'good', 1600); this.onEvent('own'); }
    if (gone) { const r = p.results('own').find((x) => x.id === gone.id); this.toast(`${r ? r.name : 'Somebody'} took a spot off you with ${fmtN(gone.pts)}`, 'bad', 2200); }
    this.onOwned();
  }
  tints() { return tints(this.party.members(), COLORS); }
  // { key: colour } for the edges to paint: while a round runs, and after it until the next thing starts
  ownColors() { const p = this.party, out = new Map(); if (!p || !p.at || !p.place || p.at !== p.place.seq) return out; const c = this.tints(); for (const [k, o] of p.owned()) out.set(k, c.get(o.id) || '#ffffff'); return out; }
  // ---- Game of S.K.A.T.E. ----
  // a trick landed or a slam while skating (main.js): my go, if it's my turn. approach: the flip into a
  // grind, which can match a flip but never counts against you; tried: the slam was in a trick, not a trip.
  skate(kind, name, { approach = false, tried = true } = {}) {
    const p = this.party, g = p && p.game; if (!g) return false;
    // a trick already under way when the set came through isn't your go
    const fresh = g.phase === 'match' && this.skateAt && performance.now() - this.skateAt < 2000;
    if (kind === 'miss') return tried && !fresh && (g.phase === 'match' || g.phase === 'set') && p.skateGo('miss');
    if (!counts(name)) return false;
    if (g.phase === 'set') {
      if (approach) return false;
      if (g.used.includes(trickKey(name)) && describe(g, p.me.id).go) { this.toast(`${name} is used up. Set something new.`, 'bad'); return false; }
      return p.skateGo('land', name);
    }
    if (g.phase !== 'match') return false;
    const same = trickKey(name) === trickKey(g.trick);
    return same ? p.skateGo('land', name) : approach || fresh ? false : p.skateGo('miss');
  }
  // the moments worth a shout
  skateSaid() {
    const p = this.party, g = p && p.game; if (!g || this.skateN === `${p.round.id}:${g.n}`) return;
    this.skateN = `${p.round.id}:${g.n}`; this.skateAt = performance.now();
    const d = describe(g, p.me.id), mine = g.msg && g.msg.miss && g.msg.miss.includes(p.me.id);
    if (g.phase === 'match') { this.toast(d.go ? `Match it: ${g.trick}` : `${g.trick} is set`, d.go ? 'good' : ''); this.onEvent('skateSet'); }
    else if (g.phase === 'show') { const me = g.players.find((q) => q.id === p.me.id); this.toast(mine && me ? `${letters(me.l)} · ${g.msg.trick}` : d.head, mine ? 'bad' : g.msg && g.msg.hit && g.msg.hit.includes(p.me.id) ? 'good' : ''); }
    else if (g.phase === 'set' && d.go) this.toast('Your set: land any trick', 'good');
    if (this.session && g.phase === 'show' && g.msg && g.msg.kind === 'match') this.session.addFeed({ name: 'S.K.A.T.E.', text: `${g.msg.trick}: ${describe(g, null).head}` });
  }
  // the game on the HUD, where the goals usually are: what to do, the clock, everybody's letters
  renderSkate() {
    const box = $('hCenter'), el = $('skBar'); if (!box || !el) return;
    const p = this.party, r = p && this.inPark() ? p.roundState() : null, on = !!(r && r.game && (r.phase === 'live' || r.phase === 'scoring'));
    if (box.classList.contains('skgame') !== on) box.classList.toggle('skgame', on);
    if (!on) return;
    const g = r.game, d = describe(g, p.me.id), rows = g.players.slice().sort((a, b) => (b.id === p.me.id) - (a.id === p.me.id));
    const html = `<div class="sk-h${d.go ? ' go' : ''}"><b>${esc(d.head)}</b>${r.due != null && g.phase !== 'show' ? `<span class="${r.due < 10000 ? 'low' : ''}">${fmtClock(r.due)}</span>` : ''}</div>${d.trick ? `<div class="sk-t">${esc(d.trick)}</div>` : ''}<div class="sk-n">${esc(d.note)}</div>
      <div class="sk-p">${rows.map((q) => `<div class="${q.out ? 'out' : ''}${g.players[g.turn] === q ? ' set' : ''}"><em>${q.id === p.me.id ? 'You' : esc(q.name)}</em><span aria-label="${q.l} letters">${[...WORD].map((c, i) => `<i class="${i < q.l ? 'on' : ''}">${c}</i>`).join('')}</span>${g.res[q.id] ? `<u class="${g.res[q.id]}">${g.res[q.id] === 'land' ? '✓' : '✕'}</u>` : ''}</div>`).join('')}</div>`;
    if (html !== this.skHTML) { this.skHTML = html; el.innerHTML = html; }
  }
  roundEnded() {
    this.renderSkate();
    const p = this.party, r = p && p.roundState(); if (!r) return;
    const res = r.results, me = res.find((x) => x.you), top = res[0];
    const scored = r.mode !== 'free' && top && top.value > 0;
    if (r.keep) {
      // nobody wins this one: how long, and whether that is your best yet
      const s = Math.floor(r.keep.due / 1000), best = this.onKept(s); this.toast(`You kept it alive for ${mmss(r.keep.due)}${best ? '. Your best yet!' : ''}`, 'good', 4000); if (this.session) this.session.addFeed({ name: 'Round', text: `kept alive for ${mmss(r.keep.due)}` }); if (this.inPark()) this.open(); return;
    }
    if (r.mode === 'free') this.toast(`Session over · you banked ${fmtN(me ? me.pts : 0)}`, 'good', 3500);
    else if (!scored) this.toast('Round over. Nobody landed anything.', '', 3500);
    else if (top.you && (res[1] ? res[1].value < top.value : true)) this.toast(`You won ${MODES[r.mode].name} · ${partyValue(top, r.mode)}`, 'good', 3500);
    else this.toast(`${top.name} won ${MODES[r.mode].name} · ${partyValue(top, r.mode)}. You were ${ord(me ? me.place : res.length)}.`, '', 3500);
    if (scored && top.you && res.length > 1 && (!res[1] || res[1].value < top.value)) this.onEvent('jamWon');
    if (this.session) this.session.addFeed({ name: 'Round', text: scored ? `won by ${top.name} with ${partyValue(top, r.mode)}` : 'over' });
    if (this.inPark()) this.open();          // show the standings
  }

  inviteLink() {
    if (!this.info || !this.info.invite) return '';
    const p = this.info.place;
    return linkFor(`join/${this.info.invite}/${p.lat.toFixed(5)},${p.lon.toFixed(5)}/${encodeURIComponent(p.key)}`);
  }

  changed(what) {
    if (what === 'links') { this.renderLinks(); return; }      // round trips change every second: never rebuild the panel for them
    if (what === 'status') { this.netNotice(); this.renderLinks(); this.updateTag(); return; }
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

  updateTag() {
    const tag = $('crewTag'); if (!tag) return;
    const on = !!(this.session || this.party) && this.inPark();
    tag.classList.toggle('hide', !on);
    this.renderReactBar();
    if (!on) return;
    const n = this.net();
    const html = `<i class="nd ${n.tone}" title="${esc(n.title)}"></i>${esc(n.down ? n.text : this.tagText())}`;
    if (html !== this.tagHTML) { this.tagHTML = html; tag.innerHTML = html; }
  }
  // the react button on the HUD (while there's someone to react to): 6 reactions + quick phrases,
  // the same on phones and desktop (desktop also has keys 1-6)
  renderReactBar() {
    const bar = $('reactBar'); if (!bar) return;
    const on = !!(this.session && this.session.joined && this.session.peers.size) && this.inPark();
    bar.classList.toggle('hide', !on);
    if (!on) { if ($('rbList')) $('rbList').classList.add('hide'); return; }
    if (bar.dataset.bound) return;
    bar.dataset.bound = '1';
    $('rbList').innerHTML = REACTIONS.map((e, i) => `<button class="rb-e" data-rb-react="${e}" aria-label="React ${e}" title="${e} (${i + 1})">${e}</button>`).join('')
      + (this.portal && this.portal.chatOff ? '' : QUICK.map((q) => `<button class="rb-q" data-rb-say="${esc(q)}">${esc(q)}</button>`).join(''));
    $('rbOpen').onclick = () => $('rbList').classList.toggle('hide');
    $('rbList').querySelectorAll('[data-rb-react]').forEach((bt) => { bt.onclick = () => { this.quickReact(REACTIONS.indexOf(bt.dataset.rbReact)); $('rbList').classList.add('hide'); }; });
    $('rbList').querySelectorAll('[data-rb-say]').forEach((bt) => { bt.onclick = () => { this.quickSay(bt.dataset.rbSay); $('rbList').classList.add('hide'); }; });
  }
  // keys 1-6 / the react bar: a reaction, shown over your head for the others
  quickReact(i) {
    const e = REACTIONS[i]; if (!e || !this.session) return false;
    const now = Date.now();
    if (now - (this.lastReact || 0) < 400) return false;     // a held key doesn't spam the room
    this.lastReact = now;
    this.session.react(e);
    this.toast(`You: ${e}`, 'good', 900);
    return true;
  }
  quickSay(text) {
    if (!this.session || !QUICK.includes(text)) return false;
    this.session.chat(text);
    this.toast(`You: ${text}`, 'good', 1200);
    return true;
  }
  // the connection in one look: a dot colour, and while the relay is down, what still works
  net() {
    const ses = this.session, pty = this.party;
    const down = (ses && ses.status !== 'live') || (pty && pty.status !== 'live');
    const links = ses ? ses.links() : [];
    const d = links.filter((l) => l.route === 'direct').length, r = links.length - d;
    const tone = down ? (d ? 'weak' : 'bad') : ses ? ses.tone() : 'good';
    const text = down ? `Reconnecting…${d ? ` · ${d} rider${d === 1 ? '' : 's'} still linked` : ''}` : '';
    const title = down ? 'Lost the connection to the room. Trying again.' : !links.length ? 'Connected' : `${d} direct · ${r} over the relay`;
    return { tone, down, text, title, direct: d, relay: r };
  }
  // the relay went down / came back: say so once it's been down long enough to notice
  netNotice() {
    if (this.net().down) {
      if (!this.netDownT) this.netDownT = setTimeout(() => { this.netDownT = null; this.netToasted = true; this.toast('Connection dropped. Reconnecting…', 'bad'); }, 3000);
    } else {
      if (this.netDownT) { clearTimeout(this.netDownT); this.netDownT = null; }
      if (this.netToasted) { this.netToasted = false; this.toast('Reconnected', 'good'); }
    }
  }
  // just the link labels and the connection line, in place (the panel itself is left alone)
  renderLinks() {
    this.updateTag();
    const ses = this.session; if (!ses || !$('crewBody')) return;
    const now = performance.now();
    if (this.linksAt && now - this.linksAt < 250) { if (!this.linksT) this.linksT = setTimeout(() => { this.linksT = null; this.renderLinks(); }, 260); return; }
    this.linksAt = now;
    document.querySelectorAll('#crewBody [data-link]').forEach((el) => {
      const l = ses.link(el.dataset.link);
      el.textContent = l.label; el.className = `lk ${l.tone}`;
    });
    const line = $('netLine'); if (line) line.innerHTML = this.netLineHTML();
  }
  netLineHTML() {
    const n = this.net();
    if (n.down) return `<i class="nd ${n.tone}"></i>${esc(n.text)}`;
    if (!n.direct && !n.relay) return `<i class="nd good"></i>Connected · waiting for riders`;
    return `<i class="nd ${n.tone}"></i>${[n.direct ? `${n.direct} direct` : '', n.relay ? `${n.relay} over the relay` : ''].filter(Boolean).join(' · ')}`;
  }
  linkSpan(id) {
    if (!this.session || !this.session.peers.has(id)) return '';
    const l = this.session.link(id);
    return `<span class="lk ${l.tone}" data-link="${esc(id)}">${esc(l.label)}</span>`;
  }

  render() {
    this.updateTag();
    const body = $('crewBody'); if (!body || $('crew').classList.contains('hide')) return;
    const party = this.party ? this.partyHTML() : this.partyUpHTML();
    if (!this.session) {
      const place = this.inPark() ? this.getPlace() : null;
      patch(body, party + (this.party ? '' : place ? `
        <div class="sec">Or skate with anyone here</div>
        <p style="color:var(--dim);font-size:14px;margin:0 0 10px">Skate ${esc(place.name)} with other people, live. Everyone sees each other ride and the combos you land.</p>
        <div class="row"><button class="btn${this.liveHere(place) ? ' go' : ''}" id="joinOpen">${this.liveHere(place) ? `Join the ${this.liveHere(place)} skating here` : 'Join the open session here'}</button><button class="btn" id="startPriv">Start a private session</button></div>
        <p style="color:var(--dim);font-size:12px">${this.b && this.b.kind === 'online' ? 'Private sessions are invite-only: share the link with friends.' : 'Online play is switching on soon. For now sessions connect tabs in this browser, which is how it is being tested.'}</p>`
        : ''));
      if ($('joinOpen')) { $('joinOpen').onclick = () => this.join(); $('startPriv').onclick = () => this.join({ visibility: 'private' }); }
      this.bindParty(body);
      return;
    }
    if (this.info.party) {
      patch(body, party + this.liveHTML(false));
      this.bindParty(body); this.bindLive(body);
      return;
    }
    patch(body, party + this.liveHTML(true));
    this.bindParty(body); this.bindLive(body);
  }

  // the park room: who's here, jam (not in a party: rounds replace it), reactions, feed, chat
  liveHTML(full) {
    const me = this.me();
    const people = [{ ...me, you: true }, ...[...this.session.peers.values()]];
    const board = new Map(this.session.standings().map((r) => [r.id, r]));
    return `${full ? '' : `<div class="netline" id="netLine">${this.netLineHTML()}</div>`}${full ? `<div style="font-size:14px;color:var(--dim)">${this.info.invite ? 'Private session' : 'Open session'} at ${esc(this.info.place.name)} · ${people.length} of ${MAX_PLAYERS}</div>
      <div class="netline" id="netLine">${this.netLineHTML()}</div>
      <div class="crew-list">${people.map((p) => { const b = board.get(p.id); return `<div data-key="${esc(p.id)}"><i style="background:${esc(p.color || '#fff')}"></i>${esc(p.name || '…')}${p.you ? ' <span style="color:var(--dim);font-size:12px">(you)</span>' : this.linkSpan(p.id)}<span style="margin-left:auto;font-size:12px;color:var(--dim)">${b ? `${b.total.toLocaleString()} pts · best ${b.best.toLocaleString()}` : ''}</span>${p.you ? '' : `<button class="btn" data-watch="${esc(p.id)}" title="Watch ${esc(p.name || 'them')} skate">Watch</button><button class="btn" data-goto="${esc(p.id)}" title="Skate over to ${esc(p.name || 'them')}">Skate to</button>`}</div>`; }).join('')}</div>
      <div id="jamBox" data-own></div>` : ''}
      <div class="reacts">${REACTIONS.map((e) => `<button class="btn" data-react="${e}" aria-label="React ${e}">${e}</button>`).join('')}</div>
      ${full && this.info.invite ? `<div class="invite"><input id="invIn" readonly value="${esc(this.inviteLink())}" aria-label="Invite link"><button class="btn" id="invCopy" data-label="Copy">Copy</button>${navigator.share ? '<button class="btn" id="invShare">Share</button>' : ''}</div>` : ''}
      <div class="sec">Feed</div>
      <div class="crew-list" style="max-height:180px;overflow:auto">${this.session.feed.slice(0, 12).map((f) => `<div><b>${esc(f.name)}</b> ${esc(f.text)}${f.pts ? ` <span style="margin-left:auto;color:var(--lime)">+${f.pts.toLocaleString()}</span>` : ''}</div>`).join('') || '<p style="font-size:13px;color:var(--dim)">Land something.</p>'}</div>
      ${this.portal ? (this.portal.chatOff ? '' : `<div class="reacts">${QUICK.map((q) => `<button class="btn" data-say="${esc(q)}">${esc(q)}</button>`).join('')}</div>`) : '<div class="invite"><input id="chatIn" maxlength="140" placeholder="Say something"><button class="btn" id="chatGo">Send</button></div>'}
      ${full ? '<div class="row"><button class="btn" id="leaveS">Leave session</button></div>' : ''}`;
  }
  bindLive(body) {
    if ($('leaveS')) $('leaveS').onclick = () => this.leave();
    this.renderJam();
    body.querySelectorAll('[data-react]').forEach((bt) => { bt.onclick = () => { this.session.react(bt.dataset.react); this.render(); }; });
    body.querySelectorAll('[data-goto]').forEach((bt) => { bt.onclick = () => this.goTo(bt.dataset.goto); });
    body.querySelectorAll('[data-watch]').forEach((bt) => { bt.onclick = () => this.watch(bt.dataset.watch); });
    body.querySelectorAll('[data-say]').forEach((bt) => { bt.onclick = () => { this.quickSay(bt.dataset.say); this.render(); }; });
    if ($('chatGo')) $('chatGo').onclick = () => { const v = $('chatIn').value.trim(); if (v) { this.session.chat(v); $('chatIn').value = ''; } };
    if ($('invShare')) $('invShare').onclick = () => navigator.share({ title: 'Kickline', text: this.info.place.name ? `Skate ${this.info.place.name} with me on Kickline` : 'Skate with me on Kickline', url: this.inviteLink() }).catch(() => {});
    if ($('invCopy')) $('invCopy').onclick = async (e) => { try { await navigator.clipboard.writeText(this.inviteLink()); e.target.textContent = 'Copied'; } catch { $('invIn').select(); } };
  }
  watch(id) {
    if (!this.liveGhosts().some((x) => x.id === id)) return this.toast('They haven\'t moved yet', 'bad');
    this.onWatch(id); $('crew').classList.add('hide');
  }
  // the session's riders posed for this frame: worked out once a frame (the camera watching a
  // friend and the ghost meshes read the same poses, and each read moves the interpolation on)
  liveGhosts(world = this.lastWorld) {
    if (!this.session) return [];
    const t = performance.now();
    if (this.gc && t - this.gc.t < 4) return this.gc.list;
    const list = this.session.ghosts(undefined, world && world.height ? (x, z, y) => world.height(x, z, false, y) : null);
    this.gc = { t, list };
    return list;
  }
  goTo(id) {
    const gh = this.session && this.session.ghosts().find((x) => x.id === id);
    if (!gh) return this.toast('They haven\'t moved yet', 'bad');
    this.onGoto(gh.s); $('crew').classList.add('hide');
  }

  // not in a party: start one, or join with a code
  partyUpHTML() {
    return `<div class="party">
      <div class="sec" style="margin-top:0">Party</div>
      <p style="color:var(--dim);font-size:14px;margin:0 0 8px">Skate with friends from park to park. The leader picks the park and the session (free skate, or timed rounds like a 2-minute sesh: points, best line, trick hunt, big air, own the spot, a race, tag, slam contest) and everyone follows. A party of one plays the rounds solo.</p>
      <div class="row"><button class="btn go" id="ptyNew">Start a party</button></div>
      <div class="invite"><input id="ptyCode" maxlength="6" placeholder="Party code" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Party code"><button class="btn" id="ptyJoin">Join</button></div>
    </div>`;
  }
  // in a party: members, where it is, options, the round, invites
  partyHTML() {
    const p = this.party, L = p.isLeader, o = p.opts, pl = p.place, ld = p.leader;
    const members = p.members();
    const status = (m) => (m.id === p.leaderId && !pl ? 'picking a park' : !pl ? '' : m.at === pl.seq ? 'here' : m.you && this.following === pl.seq ? 'on the way' : 'away');
    const r = p.roundState();
    const away = pl && p.at !== pl.seq && this.following !== pl.seq;
    const friends = this.friendsCache || [];
    return `<div class="party">
      <div class="phead"><b>Party ${esc(p.code)}</b><span>${p.count} of ${PARTY_MAX}${p.state ? '' : ' · connecting…'}</span></div>
      <div class="invite"><input id="ptyLink" readonly value="${esc(this.partyLink())}" aria-label="Party link"><button class="btn" id="ptyCopy" data-label="Copy">Copy</button>${navigator.share ? '<button class="btn" id="ptyShare">Share</button>' : ''}</div>
      <div class="crew-list">${members.map((m) => `<div data-key="${esc(m.id)}"><i style="background:${esc((o.mode === 'own' && this.tints().get(m.id)) || m.color || '#fff')}"></i>${m.id === p.leaderId ? '<em class="lead" title="Party leader">★</em>' : ''}${esc(m.name || '…')}${m.you ? ' <span style="color:var(--dim);font-size:12px">(you)</span>' : ''}${m.you ? '' : this.linkSpan(m.id)}<span class="st">${esc(status(m))}</span>${!m.you && L ? `<button class="btn" data-lead="${esc(m.id)}" title="Make ${esc(m.name || 'them')} the leader">Lead</button>` : ''}${!m.you && this.session && this.info.party && m.at === (pl && pl.seq) ? `<button class="btn" data-watch="${esc(m.id)}" title="Watch ${esc(m.name || 'them')} skate">Watch</button><button class="btn" data-goto="${esc(m.id)}" title="Skate over to ${esc(m.name || 'them')}">Skate to</button>` : ''}</div>`).join('')}</div>
      <div class="pwhere">${pl ? `Skating <b>${esc(pl.name)}</b>` : p.state ? (L ? 'Pick a park on the globe and the party follows you.' : `${esc(ld ? ld.name : 'The leader')} is picking a park.`) : 'Finding the party…'}</div>
      ${L ? `<div class="row"><button class="btn" id="ptyPick">${pl ? 'Move the party' : 'Pick a park'}</button></div>` : ''}
      ${away ? `<div class="row"><button class="btn go" id="ptyGo">Go to ${esc(pl.name)}</button></div>` : ''}
      <div class="sec">Session</div>
      ${L ? `<div class="popts"><label>Mode<select id="ptyMode"${r && (r.phase === 'countdown' || r.phase === 'live') ? ' disabled' : ''}>${Object.entries(MODES).map(([k, m]) => `<option value="${k}"${o.mode === k ? ' selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>
        <label${ownClock(o.mode) ? ' class="hide"' : ''}>Length<select id="ptyLen"${r && (r.phase === 'countdown' || r.phase === 'live') ? ' disabled' : ''}>${LENGTHS.map((m) => `<option value="${m}"${o.minutes === m ? ' selected' : ''}>${esc(lengthLabel(m))}</option>`).join('')}</select></label>
        <label class="pmoon"><input type="checkbox" id="ptyMoon"${o.moon ? ' checked' : ''}> Moon gravity for everyone</label></div>`
        : `<div class="popts ro"><span>${esc(MODES[o.mode].name)}</span>${ownClock(o.mode) ? '' : `<span>${esc(lengthLabel(o.minutes))}</span>`}${o.moon ? '<span>Moon gravity</span>' : ''}</div>`}
      <p class="pdesc">${esc(MODES[o.mode].desc)}${o.minutes || ownClock(o.mode) ? '' : o.mode === 'bingo' ? ' No clock: it runs until somebody has a row.' : ' No clock: it runs until the leader ends it.'}</p>
      <div id="roundBox" data-own></div>
      ${this.b && this.b.signedIn && friends.length ? `<div class="sec">Invite friends</div><div class="crew-list">${friends.map((f) => `<div data-key="${esc(f.id)}"><i style="background:${esc(f.color)}"></i>${esc(f.name)}<button class="btn" data-inv="${esc(f.id)}" style="margin-left:auto">Invite</button></div>`).join('')}</div>` : ''}
      <div class="row"><button class="btn" id="ptyLeave">Leave party</button></div>
    </div>`;
  }
  bindParty(body) {
    if ($('ptyNew')) $('ptyNew').onclick = () => this.startParty();
    if ($('ptyJoin')) {
      const go = () => this.joinParty($('ptyCode').value);
      $('ptyJoin').onclick = go;
      $('ptyCode').oninput = (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
    }
    const p = this.party; if (!p) return;
    $('ptyCopy').onclick = async (e) => { try { await navigator.clipboard.writeText(this.partyLink()); e.target.textContent = 'Copied'; } catch { $('ptyLink').select(); } };
    if ($('ptyShare')) $('ptyShare').onclick = () => navigator.share({ title: 'Kickline party', text: `Skate with me on Kickline · party ${p.code}`, url: this.partyLink() }).catch(() => {});
    if ($('ptyPick')) $('ptyPick').onclick = () => { $('crew').classList.add('hide'); this.onPick(); };
    if ($('ptyGo')) $('ptyGo').onclick = () => this.follow();
    if ($('ptyMode')) $('ptyMode').onchange = (e) => { p.setOpts({ mode: e.target.value }); };
    if ($('ptyLen')) $('ptyLen').onchange = (e) => { p.setOpts({ minutes: Number(e.target.value) }); };
    if ($('ptyMoon')) $('ptyMoon').onchange = (e) => { p.setOpts({ moon: e.target.checked }); };
    $('ptyLeave').onclick = () => this.leaveParty();
    body.querySelectorAll('[data-lead]').forEach((bt) => { bt.onclick = () => { p.promote(bt.dataset.lead); }; });
    body.querySelectorAll('[data-inv]').forEach((bt) => { bt.onclick = async () => { bt.disabled = true; try { await this.inviteFriend(bt.dataset.inv); bt.textContent = 'Invited'; } catch { bt.textContent = 'Failed'; bt.disabled = false; } }; });
    if (p.state && this.b && this.b.signedIn && !this.friendsAsked) {
      this.friendsAsked = true;
      this.b.friends().then((f) => { this.friendsCache = f.filter((x) => x.status === 'accepted'); if (this.friendsCache.length) this.render(); }).catch(() => {});
    }
    this.renderRound();
  }
  startRound() {
    const p = this.party, race = p.opts.mode === 'race', route = race ? this.onRace() : null; if (race && !route) { this.toast('No room for a race here. Try another park.', 'bad', 2600); return false; }
    const ok = p.startRound({ route, card: p.opts.mode === 'bingo' ? this.onCard() : null }); if (ok && (race || ['tag', 'keep', 'bingo'].includes(p.opts.mode))) $('crew').classList.add('hide'); this.render(); return ok;       // (you are on the line already)
  }
  // just the round box, so the clock ticking doesn't wipe what you're typing in chat
  renderRound() {
    const box = $('roundBox'), p = this.party; if (!box || !p) return;
    const o = p.opts, r = p.roundState(), L = p.isLeader, pl = p.place;
    const tint = this.tints(), dot = (x, mode) => (mode === 'own' ? `<i style="display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px;align-self:center;background:${esc(tint.get(x.id) || '#fff')}"></i>` : '');
    const rows = (res, mode) => res.map((x) => `<div class="${x.you ? 'you' : ''}">${dot(x, mode)}${x.place}. ${esc(x.name)}${x.you ? ' (you)' : ''}<span>${partyValue(x, mode)}</span></div>`).join('');
    let info = '', btns = '';
    if (r && r.phase !== 'over') {
      const head = r.phase === 'countdown' ? `${MODES[r.mode].name} starts in ${Math.ceil(r.left / 1000)}`
        : r.phase === 'live' ? `${MODES[r.mode].name} · ${r.game ? 'on' : r.keep ? `${mmss(r.clock)} left · ${mmss(r.elapsed)} so far` : r.left == null ? `${fmtUp(r.elapsed)} · no limit` : `${fmtClock(r.left)} left`}` : `${MODES[r.mode].name} · adding up scores`;
      info = `<div class="jam"><b>${esc(head)}</b>${rows(r.results, r.mode)}</div>`;
      if (L) btns = `<div class="row"><button class="btn" id="ptyEnd">${r.phase === 'countdown' ? 'Call it off' : 'End round'}</button></div>`;
    } else {
      if (r) info = `<div class="jam done"><b>${esc(MODES[r.mode].name)} · ${r.keep ? `you lasted ${mmss(r.keep.due)}` : 'final'}</b>${rows(r.results, r.mode)}</div>`;
      const few = (o.mode === 'skate' || o.mode === 'tag') && pl && p.members().filter((m) => m.at === pl.seq).length < MIN_PLAYERS;
      if (few) info += '<p class="pdesc">It takes two: get a friend to the park first.</p>';
      if (few) btns = '';
      else if (L && pl && needsRound(o)) btns = `<div class="row"><button class="btn go" id="ptyStart">${r ? 'Play again' : 'Start'}: ${esc(MODES[o.mode].name)}${o.minutes && !ownClock(o.mode) ? ` · ${o.minutes} min` : ''}</button></div>`;
      else if (L && !pl && needsRound(o)) info += '<p class="pdesc">Pick a park, then start the round.</p>';
      else if (!L && needsRound(o)) info += `<p class="pdesc">Waiting for ${esc(p.leader ? p.leader.name : 'the leader')} to start the round.</p>`;
    }
    // the clock ticks 4 times a second: rebuild the buttons only when they change, so a tap that
    // lands between two ticks still hits the same button
    if (!$('roundInfo')) box.innerHTML = '<div id="roundInfo"></div><div id="roundBtns"></div>';
    patch($('roundInfo'), info);
    const bb = $('roundBtns');
    if (bb.dataset.html !== btns) {
      bb.dataset.html = btns; bb.innerHTML = btns;
      if ($('ptyStart')) $('ptyStart').onclick = () => { this.startRound(); };
      if ($('ptyEnd')) $('ptyEnd').onclick = () => { this.party.endRound(); this.render(); };
    }
  }

  // friend invites: a signed-in skater listens on their own inbox room
  async listenInbox() {
    if (this.inbox || !this.b || !this.b.signedIn || !this.b.user) return;
    const t = this.transport(); this.inbox = t;
    t.onMessage((m) => { if (m && m.type === 'invite' && CODE_RE.test(String(m.code))) this.showInvite(m); });
    try { await t.join('inbox-' + this.b.user.id, { id: this.me().id + ':in', name: this.me().name }); } catch { this.inbox = null; }
  }
  async inviteFriend(userId) {
    if (!this.party) return;
    const t = this.transport();
    await t.join('inbox-' + userId, { id: this.me().id + ':out', name: this.me().name });
    t.send({ type: 'invite', code: this.party.code, name: this.me().name, place: this.party.place ? this.party.place.name : '' });
    setTimeout(() => t.leave(), 2500);
  }
  showInvite(m) {
    const el = $('ptyInvite'); if (!el || (this.party && this.party.code === m.code)) return;
    el.innerHTML = `<span><b>${esc(String(m.name || 'A friend').slice(0, 16))}</b> invited you to a party${m.place ? ` at ${esc(String(m.place).slice(0, 60))}` : ''}</span><button class="btn go" id="ptyInvGo">Join</button><button class="btn" id="ptyInvNo" aria-label="Dismiss">✕</button>`;
    el.classList.remove('hide');
    clearTimeout(this.invT); this.invT = setTimeout(() => el.classList.add('hide'), 45000);
    $('ptyInvGo').onclick = () => { el.classList.add('hide'); this.joinParty(m.code); };
    $('ptyInvNo').onclick = () => el.classList.add('hide');
  }

  open() { $('crew').classList.remove('hide'); this.render(); }
  // the code box on the globe/crew panel: Enter joins
  submitCode() { if ($('ptyCode')) this.joinParty($('ptyCode').value); }

  // just the jam box, so a live clock doesn't wipe what you're typing in chat
  renderJam() {
    const box = $('jamBox'); if (!box || !this.session) return;
    const jam = this.session.jamState();
    patch(box, jam && jam.phase !== 'over'
      ? `<div class="jam"><b>${jam.phase === 'countdown' ? `Jam starts in ${Math.ceil(jam.left / 1000)}` : jam.phase === 'live' ? `Jam · ${fmtClock(jam.left)} left` : 'Jam · adding up scores'}</b>${jam.results.slice(0, 5).map((r, i) => `<div>${i + 1}. ${esc(r.name)}${r.you ? ' (you)' : ''}<span>${r.pts.toLocaleString()}</span></div>`).join('')}</div>`
      : `<div class="row"><button class="btn go" id="jamGo">Start a 2-minute jam</button></div>${jam ? `<p style="font-size:12px;color:var(--dim);margin:4px 0 0">Last jam: ${esc(jam.results[0] && jam.results[0].pts ? `${jam.results[0].name} won with ${jam.results[0].pts.toLocaleString()}` : 'no scores')}</p>` : ''}`);
    if ($('jamGo')) $('jamGo').onclick = () => { this.session.startJam(JAM_MS); this.renderJam(); };
  }

  tagText() {
    const p = this.party;
    if (p) {
      const r = p.roundState(), pl = p.place;
      if (r && r.phase === 'countdown') return `${MODES[r.mode].short} starts in ${Math.ceil(r.left / 1000)}`;
      if (r && r.phase === 'live' && r.game) return `S.K.A.T.E. · ${p.count} in the party`;
      if (r && r.phase === 'live' && r.keep) return `Keep it alive ${mmss(r.elapsed)} · ${mmss(r.clock)} left`;
      if (r && r.phase === 'live') {
        const me = r.results.find((x) => x.you) || { place: 1, value: 0 };
        return `${MODES[r.mode].short} ${r.left == null ? fmtUp(r.elapsed) : fmtClock(r.left)} · you ${ord(me.place)} · ${partyValue(me, r.mode)}`;
      }
      if (r && r.phase === 'scoring') return 'Round over · scoring';
      if (pl && p.at !== pl.seq) return `Party at ${pl.name} · away`;
      if (!pl) return `Party ${p.code} · waiting for a park`;
      return `Party · ${p.count} skating${p.isLeader ? ' · you lead' : ''}`;
    }
    const base = `${this.info.invite ? 'Private' : 'Open'} session · ${this.session.count} skating`;
    const j = this.session.jamState();
    if (!j || j.phase === 'over') return base;
    if (j.phase === 'countdown') return `Jam starts in ${Math.ceil(j.left / 1000)}`;
    const i = j.results.findIndex((r) => r.you);
    return j.phase === 'live' ? `Jam ${fmtClock(j.left)} · you #${i + 1} · ${j.results[i].pts.toLocaleString()}` : 'Jam over · scoring';
  }

  // per frame while playing
  tick(s, dt, world) {
    if (!this.session && !this.party) return;
    if (this.session) this.session.tick(s);
    this.tagT = (this.tagT || 0) + dt;
    if (this.tagT > 0.25) {        // the jam / round clock on the HUD tag, and the open crew panel
      this.tagT = 0;
      this.updateTag(); this.renderSkate();
      const open = !$('crew').classList.contains('hide');
      if (open && this.session && this.session.jam) this.renderJam();
      if (open && this.party && this.party.round) this.renderRound();
    }
    // (a rider coasting through a gap in their updates is kept on top of the ground)
    this.lastWorld = world;
    if (this.session && this.scene && this.scene.updateGhosts) { const L = this.liveGhosts(world); for (const o of L) o.s.five = this.five ? this.five(o.id) : null; this.scene.updateGhosts(this.extra ? [...L, this.extra] : L, dt, world); }
  }
  combo(text, pts) { if (this.session) this.session.combo(text, pts); }
  // a trick landed: said out loud only with somebody close enough to have landed one too (net/doubles.js)
  land(name, pos) { if (this.session && this.session.count > 1 && this.liveGhosts().some((g) => Math.hypot(g.s.pos.x - pos.x, g.s.pos.z - pos.z) < DOUBLES.near)) this.session.land(name, pos.x, pos.z); }
  // a banked combo: to the park feed, and to the party round if one is live
  bank(res) {
    if (!res) return; this.combo(res.label, res.value);
    const p = this.party, W = this.lastWorld; if (!p) return;
    // (the edges ground in it, for Own the spot)
    p.bank(res.rails && W && p.round && p.round.mode === 'own' ? { ...res, edges: res.rails.map((i) => W.rails[i]).filter(Boolean).map(edgeKey) } : res);
  }
  // a landed air's height (m) or a bail's speed (m/s): for the Big air and Slam contest rounds
  note(kind, v) { if (this.party) this.party.note(kind, v); }
}

// peer-to-peer links need WebRTC; localStorage kickline.mesh = "off" keeps everything on the relay
export function meshAllowed(g = globalThis) {
  if (typeof g.RTCPeerConnection !== 'function') return false;
  try { return g.localStorage.getItem('kickline.mesh') !== 'off'; } catch { return true; }
}

// "#join/CODE/lat,lon/parkKey" → { invite, lat, lon, key }
export function parseJoin(hash) {
  const m = /^join\/([A-Z2-9]{6})\/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)\/(.+)$/i.exec(hash);
  if (!m) return null;
  return { invite: m[1].toUpperCase(), lat: Number(m[2]), lon: Number(m[3]), key: decodeURIComponent(m[4]) };
}
