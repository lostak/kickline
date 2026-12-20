// The CrazyGames SDK (v3, HTML5), wrapped so the game never has to care whether it is there.
// Off the portal (the web game, the Android app, tests) every call is a no-op. On the portal:
//   - gameplayStart/Stop follow one boolean (setPlaying), so a frame loop can report its state every
//     frame and the SDK only hears changes. Their rules: start on play/resume, stop on every break
//     (menus, results, loading, ads); the portal itself handles tab switches.
//   - a midgame ad only at a natural break (a result card, leaving a park), at most one per AD_GAP
//     (their usual 3 minute interval, counted from our own request too), with the game paused and
//     muted between adStarted and adFinished/adError.
//   - happytime (their confetti) sparingly: personal bests and level-ups, one per HAPPY_GAP.
//   - their settings: muteAudio overrides our sound switch; disableChat hides quick phrases.
//   - their Data module (cloud save for signed-in players) mirrors our save keys (portal.isSaveKey):
//     the cloud copy wins at launch, then every write to one of those keys also goes to the cloud.
//   - their username stands in for our skater name; invite links and invite params for parties.
// Docs: docs.crazygames.com/sdk (game, video-ads, data, user), requirements/technical + multiplayer.
import { isSaveKey } from './portal.js';

export const SDK_URL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
export const INIT_MS = 4000;          // their init waits 7 s on unknown domains; we never stall that long
export const AD_GAP = 180000;         // 3 minutes between midgame ads
export const AD_MAX_MS = 90000;       // an ad that never reports back stops blocking the game after this
export const HAPPY_GAP = 120000;
export const DATA_LIMIT = 1000000;    // their cloud save stops backing up past 1 MB (as JSON)
export const INDEX_KEY = 'kl.keys';   // which of our keys the cloud save holds (the module can't list keys)

const timeout = (p, ms) => new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('timeout')), ms);
  Promise.resolve(p).then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); });
});
export function injectScript(url, win = globalThis) {
  return new Promise((res, rej) => {
    const d = win.document; if (!d) return rej(new Error('no document'));
    const s = d.createElement('script'); s.src = url; s.async = true;
    s.onload = () => res(); s.onerror = () => rej(new Error('could not load ' + url));
    d.head.appendChild(s);
  });
}

export class CrazySDK {
  constructor({ win = globalThis, now = () => Date.now(), load = injectScript, setTimer = (f, ms) => setTimeout(f, ms) } = {}) {
    this.win = win; this.now = now; this.load = load; this.setTimer = setTimer;
    this.sdk = null; this.env = 'off';
    this.playing = false; this.loading = false; this.inAd = false;
    this.lastAd = -Infinity; this.lastHappy = -Infinity;
    this.settingsFns = []; this.saved = new Map(); this.full = false;
  }
  get on() { return !!this.sdk; }

  // Load (unless the page's own <script> already did) and init. Resolves to the environment:
  // 'crazygames' (live on the portal), 'local' (localhost / ?useLocalSdk=true: demo ads), or 'off'.
  async init(ms = INIT_MS) {
    try {
      if (!(this.win.CrazyGames && this.win.CrazyGames.SDK)) await timeout(this.load(SDK_URL, this.win), ms);
      const S = this.win.CrazyGames && this.win.CrazyGames.SDK;
      if (!S) return (this.env = 'off');
      await timeout(S.init(), ms);
      if (S.environment !== 'crazygames' && S.environment !== 'local') return (this.env = 'off');
      this.sdk = S; this.env = S.environment;
      try { S.game.addSettingsChangeListener((st) => { for (const f of this.settingsFns) f(st || {}); }); } catch { /* older SDK */ }
    } catch { this.sdk = null; this.env = 'off'; }
    return this.env;
  }

  // ---- game events ----
  setPlaying(on) {
    on = !!on;
    if (!this.sdk || this.inAd || on === this.playing) return false;
    this.playing = on;
    try { if (on) this.sdk.game.gameplayStart(); else this.sdk.game.gameplayStop(); } catch { /* never break the game */ }
    return true;
  }
  setLoading(on) {
    on = !!on;
    if (!this.sdk || on === this.loading) return false;
    this.loading = on;
    try { if (on) this.sdk.game.loadingStart(); else this.sdk.game.loadingStop(); } catch { /* optional events */ }
    return true;
  }
  happytime() {
    if (!this.sdk || this.now() - this.lastHappy < HAPPY_GAP) return false;
    this.lastHappy = this.now();
    try { this.sdk.game.happytime(); } catch { /* cosmetic */ }
    return true;
  }

  // ---- ads ----
  adReady() { return !!this.sdk && !this.inAd && this.now() - this.lastAd >= AD_GAP; }
  // Resolves 'shown', 'skipped' (not ready: off the portal, too soon, one already running) or the
  // SDK's error code ('unfilled', 'adblock', 'adCooldown', 'adsDisabled', 'other'). pause() runs when
  // the ad really starts (mute + freeze), resume() after it, whatever the outcome.
  midgame({ pause = () => {}, resume = () => {} } = {}) {
    if (!this.adReady()) return Promise.resolve('skipped');
    this.lastAd = this.now();
    this.setPlaying(false);                           // an ad request is always a break
    return new Promise((res) => {
      let started = false, done = false;
      const finish = (r) => {
        if (done) return; done = true;
        this.inAd = false; this.lastAd = this.now();
        if (started) { try { resume(); } catch { /* game side */ } }
        res(r);
      };
      this.setTimer(() => finish('timeout'), AD_MAX_MS);
      try {
        this.sdk.ad.requestAd('midgame', {
          adStarted: () => {
            if (done) return;
            started = true;
            this.inAd = true;
            try { pause(); } catch { /* game side */ }
          },
          adFinished: () => finish('shown'),
          adError: (e) => finish((e && e.code) || 'other'),
        });
      } catch { finish('other'); }
    });
  }

  // ---- settings ----
  get muteAudio() { try { return !!(this.sdk && this.sdk.game.settings && this.sdk.game.settings.muteAudio); } catch { return false; } }
  get disableChat() { try { return !!(this.sdk && this.sdk.game.settings && this.sdk.game.settings.disableChat); } catch { return false; } }
  onSettings(fn) { this.settingsFns.push(fn); }

  // ---- cloud save ----
  // Call once, before the game reads its saves. Returns how many keys came down from the cloud (>0)
  // or went up to it (<0, a first launch with local progress); 0 off the portal.
  mirror(storage = this.win.localStorage) {
    const D = this.sdk && this.sdk.data;
    if (!D || !storage) return 0;
    let moved = 0;
    let idx = null;
    try { idx = JSON.parse(D.getItem(INDEX_KEY) || 'null'); } catch { idx = null; }
    if (Array.isArray(idx)) {
      for (const k of idx) {
        if (!isSaveKey(k)) continue;
        let v = null; try { v = D.getItem(k); } catch { /* skip */ }
        if (v == null) continue;
        try { storage.setItem(k, v); moved++; } catch { /* storage off */ }
        this.saved.set(k, k.length + v.length);
      }
    } else {
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (isSaveKey(k)) { this.put(k, storage.getItem(k)); moved--; }
      }
      this.writeIndex();
    }
    this.watch(storage);
    return moved;
  }
  // every later write to a save key also goes to the cloud (the Storage methods live on its prototype:
  // assigning storage.setItem would store an ITEM named "setItem")
  watch(storage) {
    const proto = Object.getPrototypeOf(storage);
    if (!proto) return;
    let map = Object.prototype.hasOwnProperty.call(proto, '__klMirror') ? proto.__klMirror : null;
    if (!map) {
      map = new WeakMap();
      const set = proto.setItem, rm = proto.removeItem;
      Object.defineProperty(proto, '__klMirror', { value: map });
      proto.setItem = function (k, v) { set.call(this, k, v); const m = map.get(this); if (m && isSaveKey(k)) m.put(String(k), String(v), true); };
      proto.removeItem = function (k) { rm.call(this, k); const m = map.get(this); if (m && isSaveKey(k)) m.drop(String(k)); };
    }
    map.set(storage, this);
  }
  used() { let n = 0; for (const v of this.saved.values()) n += v; return n; }
  put(k, v, index = false) {
    const D = this.sdk && this.sdk.data; if (!D || v == null) return false;
    const size = k.length + v.length, before = this.saved.has(k);
    if (this.used() - (this.saved.get(k) || 0) + size > DATA_LIMIT) { this.full = true; return false; }
    try { D.setItem(k, v); } catch { return false; }
    this.saved.set(k, size);
    if (index && !before) this.writeIndex();
    return true;
  }
  drop(k) {
    const D = this.sdk && this.sdk.data; if (!D || !this.saved.has(k)) return;
    try { D.removeItem(k); } catch { /* gone anyway */ }
    this.saved.delete(k); this.writeIndex();
  }
  writeIndex() { try { this.sdk.data.setItem(INDEX_KEY, JSON.stringify([...this.saved.keys()])); } catch { /* best effort */ } }

  // ---- account + multiplayer ----
  async username() {
    if (!this.sdk || !this.sdk.user) return null;
    try { if (this.sdk.user.isUserAccountAvailable === false) return null; const u = await this.sdk.user.getUser(); return (u && u.username) || null; } catch { return null; }
  }
  onAuth(fn) { try { if (this.sdk && this.sdk.user && this.sdk.user.addAuthListener) this.sdk.user.addAuthListener(fn); } catch { /* optional */ } }
  // the same, for code that needs the link right away (v3 returns it synchronously)
  inviteLinkSync(params) { if (!this.sdk) return null; try { const u = this.sdk.game.inviteLink(params); return typeof u === 'string' ? u : null; } catch { return null; } }
  async inviteLink(params) { if (!this.sdk) return null; try { return (await this.sdk.game.inviteLink(params)) || null; } catch { return null; } }
  inviteParams() { try { return (this.sdk && this.sdk.game.inviteParams) || null; } catch { return null; } }
  onJoin(fn) { try { if (this.sdk) this.sdk.game.addJoinRoomListener(fn); } catch { /* optional */ } }
  get instantMultiplayer() { try { return !!(this.sdk && this.sdk.game.isInstantMultiplayer); } catch { return false; } }
}
