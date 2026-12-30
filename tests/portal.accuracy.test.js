// Game-portal builds (src/portal.js, src/crazysdk.js, build.mjs --portal): what a portal build may
// reach, the CrazyGames SDK wrapper's rules, and the build's size and path budgets.
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, normalize } from 'node:path';
import { LANDING, portalName, isPortal, policyFor, WEB_POLICY, PORTAL_POLICY, isSaveKey, portalSkaterName, linkFor, setLinkMaker, inviteHash, WEB_HOME } from '../src/portal.js';
import { CrazySDK, AD_GAP, HAPPY_GAP, DATA_LIMIT, INDEX_KEY, AD_MAX_MS } from '../src/crazysdk.js';
import * as geo from '../src/geodata.js';
import { makeFrame } from '../src/geo.js';
import { openSources, openLayers, photoCorners, OPEN_CREDIT } from '../src/openmap.js';
import { FEATURED } from '../src/featured.js';
import { createWorld } from '../src/world.js';
import { createSkater, placeSkater, step, emptyInput } from '../src/physics.js';
import { msg } from '../src/controls.js';
import { bare, portalHtml, buildPortal, listFiles, SDK_TAG, readable } from '../build.mjs';
import { rude, cleanName, cleanMap, cleanIn, filterWords } from '../src/wordfilter.js';
import { Session, chatRule, mayChat, QUICK } from '../src/net/session.js';
import { guestName as GUEST } from '../src/net/online.js';

const loc = (search = '', href = 'https://lostak.github.io/kickline/' + search) => ({ search, href, protocol: 'https:' });

test('portal detection: the build flag or ?portal=crazygames, nothing else', () => {
  assert.equal(portalName(loc(''), {}), null);
  assert.equal(portalName(loc('?portal=crazygames'), {}), 'crazygames');
  assert.equal(portalName(loc('?x=1&portal=crazygames'), {}), 'crazygames');
  assert.equal(portalName(loc('?portal=poki'), {}), null, 'unknown portals are the web game');
  assert.equal(portalName(loc(''), { KL_PORTAL: 'crazygames' }), 'crazygames');
  assert.equal(portalName(loc(''), { KL_PORTAL: 'nope' }), null);
  assert.equal(isPortal(loc(''), { KL_PORTAL: 'crazygames' }), true);
  assert.equal(policyFor(null), WEB_POLICY);
  assert.equal(policyFor('crazygames'), PORTAL_POLICY);
  assert.deepEqual([PORTAL_POLICY.overpass, PORTAL_POLICY.nominatim, PORTAL_POLICY.esri, PORTAL_POLICY.world, PORTAL_POLICY.accounts, PORTAL_POLICY.serviceWorker], [false, false, false, false, false, false]);
  assert.deepEqual([PORTAL_POLICY.land, WEB_POLICY.land], [LANDING, null], 'a portal opens skating, the web game on the globe');
  assert.deepEqual([WEB_POLICY.overpass, WEB_POLICY.nominatim, WEB_POLICY.esri, WEB_POLICY.world], [true, true, true, true]);
});

test('save keys that follow the player: progress yes, device settings no', () => {
  for (const k of ['kickline.progress', 'kickline.stats', 'kickline.tutorial', 'kl-profile', 'kl-lines', 'kickline.locker']) assert.equal(isSaveKey(k), true, k);
  for (const k of ['kickline.settings', 'kickline.sw', 'kickline.gpuLost', 'kickline.gpuLosses', 'kickline.gpu', 'kickline.mesh', 'kickline.openRegion', 'other', 'sb-auth', '', null]) assert.equal(isSaveKey(k), false, String(k));
});

test('portal usernames become valid skater names', () => {
  assert.equal(portalSkaterName('Sk8 Boi!'), 'Sk8_Boi');
  assert.equal(portalSkaterName('Zoë.Martín'), 'ZoeMartin');
  assert.equal(portalSkaterName('a'), 'a__');
  assert.equal(portalSkaterName('ThisNameIsWayTooLongForUs'), 'ThisNameIsWayToo');
  assert.equal(portalSkaterName('😀😀'), null);
  assert.equal(portalSkaterName(null), null);
  for (const n of ['Sk8 Boi!', 'Zoë.Martín', 'a', 'x-y_z 12']) assert.match(portalSkaterName(n), /^[A-Za-z0-9_-]{3,16}$/);
});

test('links: this page on the web, the portal invite link on a portal, the web game as a fallback', () => {
  setLinkMaker(null);
  assert.equal(linkFor('party/ABC', loc('', 'https://lostak.github.io/kickline/#x')), 'https://lostak.github.io/kickline/#party/ABC');
  assert.equal(linkFor('', loc('', 'https://lostak.github.io/kickline/?q=low#x')), 'https://lostak.github.io/kickline/?q=low');
  setLinkMaker((h) => `https://www.crazygames.com/game/kickline?kl=${encodeURIComponent(h)}`);
  assert.equal(linkFor('#daily', loc()), 'https://www.crazygames.com/game/kickline?kl=daily');
  setLinkMaker(() => null);                       // the SDK had no link: never the portal's iframe address
  assert.equal(linkFor('macba', loc('', 'https://games.crazygames.com/en_US/kickline/index.html')), WEB_HOME + '#macba');
  setLinkMaker(() => { throw new Error('sdk'); });
  assert.equal(linkFor('city', loc()), WEB_HOME + '#city');
  setLinkMaker(null);
  assert.equal(inviteHash({ kl: 'party/K7Q2' }), 'party/K7Q2');
  assert.equal(inviteHash({ kl: '#join/abc/40.1,-73.2/macba' }), 'join/abc/40.1,-73.2/macba');
  assert.equal(inviteHash({ kl: '<script>' }), null);
  assert.equal(inviteHash({ roomName: 'x' }), null);
  assert.equal(inviteHash(null), null);
});

// ---- the SDK wrapper, against a fake SDK that records every call ----
function fakeSDK({ env = 'crazygames', data = {}, user = { username: 'Sk8 Boi!' }, inviteParams = null, ad = 'finish' } = {}) {
  const log = [], store = { ...data }, set = { muteAudio: false, disableChat: false };
  let settingsFn = null, joinFn = null;
  const SDK = {
    environment: 'uninitialized',
    async init() { SDK.environment = env; },
    game: {
      gameplayStart: () => log.push('start'), gameplayStop: () => log.push('stop'),
      loadingStart: () => log.push('loadStart'), loadingStop: () => log.push('loadStop'),
      happytime: () => log.push('happy'),
      inviteLink: (p) => `https://www.crazygames.com/game/kickline?kl=${p.kl}`,
      inviteParams, settings: set, isInstantMultiplayer: false,
      addSettingsChangeListener: (f) => { settingsFn = f; }, addJoinRoomListener: (f) => { joinFn = f; },
    },
    ad: { requestAd: (kind, cb) => { log.push('ad:' + kind); if (ad === 'finish') { cb.adStarted(); cb.adFinished(); } else if (ad === 'error') cb.adError({ code: 'unfilled', message: 'x' }); else if (ad === 'hang') cb.adStarted(); } },
    data: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; }, clear: () => { for (const k in store) delete store[k]; } },
    user: { isUserAccountAvailable: true, getUser: async () => user },
  };
  return { win: { CrazyGames: { SDK } }, SDK, log, store, set, fire: (st) => settingsFn && settingsFn(st), join: (p) => joinFn && joinFn(p) };
}
class FakeStorage {
  constructor(o = {}) { this.m = new Map(Object.entries(o)); }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(String(k), String(v)); }
  removeItem(k) { this.m.delete(k); }
}

test('SDK init: on the portal, locally, and off (no script, unknown domain, hung init)', async () => {
  const f = fakeSDK();
  const a = new CrazySDK({ win: f.win, load: () => { throw new Error('script tag already loaded it'); } });
  assert.equal(await a.init(), 'crazygames'); assert.equal(a.on, true);
  const l = fakeSDK({ env: 'local' }); const b = new CrazySDK({ win: l.win });
  assert.equal(await b.init(), 'local'); assert.equal(b.on, true);
  const d = fakeSDK({ env: 'disabled' }); const c = new CrazySDK({ win: d.win });
  assert.equal(await c.init(), 'off'); assert.equal(c.on, false);
  const none = new CrazySDK({ win: {}, load: async () => { throw new Error('blocked'); } });
  assert.equal(await none.init(), 'off');
  const hung = fakeSDK(); hung.SDK.init = () => new Promise(() => {});
  const t0 = Date.now(); const h = new CrazySDK({ win: hung.win });
  assert.equal(await h.init(50), 'off'); assert.ok(Date.now() - t0 < 1000, 'gives up after the timeout');
  // off: every call is a safe no-op
  assert.equal(none.setPlaying(true), false); assert.equal(none.happytime(), false);
  assert.equal(await none.midgame(), 'skipped'); assert.equal(none.mirror(new FakeStorage({ 'kickline.stats': '{}' })), 0);
  assert.equal(await none.username(), null); assert.equal(none.inviteLinkSync({ kl: 'x' }), null); assert.equal(none.inviteParams(), null);
});

test('gameplay start/stop: the SDK hears only changes', async () => {
  const f = fakeSDK(); const c = new CrazySDK({ win: f.win }); await c.init();
  for (const on of [false, true, true, true, false, false, true]) c.setPlaying(on);
  assert.deepEqual(f.log, ['start', 'stop', 'start']);
  f.log.length = 0;
  for (const on of [true, true, false]) c.setLoading(on);
  assert.deepEqual(f.log, ['loadStart', 'loadStop']);
});

test('midgame ads: only every 3 minutes, game paused + muted while one plays, errors passed on', async () => {
  let t = 1e6; const timers = [];
  const f = fakeSDK(); const c = new CrazySDK({ win: f.win, now: () => t, setTimer: (fn, ms) => timers.push({ fn, ms }) }); await c.init();
  c.setPlaying(true);
  const seen = [];
  assert.equal(await c.midgame({ pause: () => seen.push('pause'), resume: () => seen.push('resume') }), 'shown');
  assert.deepEqual(seen, ['pause', 'resume']);
  assert.deepEqual(f.log, ['start', 'stop', 'ad:midgame'], 'an ad is a break: gameplayStop first');
  assert.equal(c.inAd, false);
  t += AD_GAP - 1;
  assert.equal(await c.midgame(), 'skipped', 'too soon');
  t += 1;
  f.SDK.ad.requestAd = (k, cb) => { f.log.push('ad:' + k); cb.adError({ code: 'adblock' }); };
  seen.length = 0;
  assert.equal(await c.midgame({ pause: () => seen.push('pause'), resume: () => seen.push('resume') }), 'adblock');
  assert.deepEqual(seen, [], 'no ad started: nothing to pause or resume');
  assert.equal(await c.midgame(), 'skipped', 'a failed request still counts for the cooldown');
  // an ad that starts and never reports back stops blocking the game after AD_MAX_MS
  t += AD_GAP;
  f.SDK.ad.requestAd = (k, cb) => cb.adStarted();
  seen.length = 0;
  const p = c.midgame({ pause: () => seen.push('pause'), resume: () => seen.push('resume') });
  assert.equal(c.inAd, true); assert.equal(c.setPlaying(true), false, 'no gameplay events during an ad');
  const guard = timers.at(-1); assert.equal(guard.ms, AD_MAX_MS); guard.fn();
  assert.equal(await p, 'timeout'); assert.deepEqual(seen, ['pause', 'resume']); assert.equal(c.inAd, false);
  // the SDK throwing never breaks the game
  t += AD_GAP; f.SDK.ad.requestAd = () => { throw new Error('boom'); };
  assert.equal(await c.midgame(), 'other');
});

test('happytime: rare by design', async () => {
  let t = 0; const f = fakeSDK(); const c = new CrazySDK({ win: f.win, now: () => t }); await c.init();
  t = HAPPY_GAP; assert.equal(c.happytime(), true);
  t += HAPPY_GAP - 1; assert.equal(c.happytime(), false);
  t += 1; assert.equal(c.happytime(), true);
  assert.deepEqual(f.log, ['happy', 'happy']);
});

test('settings: muteAudio and disableChat read live, listeners hear changes', async () => {
  const f = fakeSDK(); const c = new CrazySDK({ win: f.win }); await c.init();
  const heard = []; c.onSettings((s) => heard.push(s.muteAudio));
  assert.equal(c.muteAudio, false); f.set.muteAudio = true; assert.equal(c.muteAudio, true);
  f.fire({ muteAudio: true }); assert.deepEqual(heard, [true]);
  f.set.disableChat = true; assert.equal(c.disableChat, true);
});

test('cloud save: first launch uploads local progress; later launches restore it; writes follow', async () => {
  // first launch on the portal: local progress goes up, device keys stay home
  const f = fakeSDK(); const c = new CrazySDK({ win: f.win }); await c.init();
  const ls = new FakeStorage({ 'kickline.progress': '{"xp":120}', 'kickline.settings': '{"quality":"low"}', 'kl-profile': '{"skater_name":"Bo"}', 'other': 'x' });
  assert.equal(c.mirror(ls), -2);
  assert.equal(f.store['kickline.progress'], '{"xp":120}'); assert.equal(f.store['kl-profile'], '{"skater_name":"Bo"}');
  assert.equal(f.store['kickline.settings'], undefined); assert.equal(f.store.other, undefined);
  assert.deepEqual(JSON.parse(f.store[INDEX_KEY]).sort(), ['kickline.progress', 'kl-profile']);
  // later writes and removals follow (through the Storage prototype, not an item named "setItem")
  ls.setItem('kickline.stats', '{"best":{}}'); ls.setItem('kickline.settings', '{"quality":"high"}');
  assert.equal(f.store['kickline.stats'], '{"best":{}}'); assert.equal(f.store['kickline.settings'], undefined);
  assert.equal(ls.getItem('setItem'), null);
  assert.ok(JSON.parse(f.store[INDEX_KEY]).includes('kickline.stats'));
  ls.removeItem('kl-profile'); assert.equal(f.store['kl-profile'], undefined);
  assert.ok(!JSON.parse(f.store[INDEX_KEY]).includes('kl-profile'));
  // another device: the cloud copy wins over what this browser had
  const g2 = fakeSDK({ data: { ...f.store } }); const c2 = new CrazySDK({ win: g2.win }); await c2.init();
  class Other extends FakeStorage {}
  const ls2 = new Other({ 'kickline.progress': '{"xp":5}', 'kickline.settings': '{"quality":"medium"}' });
  assert.equal(c2.mirror(ls2), 2);
  assert.equal(ls2.getItem('kickline.progress'), '{"xp":120}'); assert.equal(ls2.getItem('kickline.stats'), '{"best":{}}');
  assert.equal(ls2.getItem('kickline.settings'), '{"quality":"medium"}', 'device settings are not touched');
});

test('cloud save: never past the 1 MB the portal backs up', async () => {
  const f = fakeSDK(); const c = new CrazySDK({ win: f.win }); await c.init();
  class S3 extends FakeStorage {}
  const ls = new S3(); c.mirror(ls);
  ls.setItem('kickline.big', 'x'.repeat(DATA_LIMIT - 5000));
  assert.equal(f.store['kickline.big'].length, DATA_LIMIT - 5000);
  ls.setItem('kickline.more', 'y'.repeat(6000));
  assert.equal(f.store['kickline.more'], undefined); assert.equal(c.full, true);
  assert.equal(ls.getItem('kickline.more').length, 6000, 'the local save still happens');
  ls.setItem('kickline.big', 'small');           // replacing a key frees its old size
  ls.setItem('kickline.more', 'y'.repeat(6000));
  assert.equal(f.store['kickline.more'].length, 6000);
  assert.ok(c.used() <= DATA_LIMIT);
});

test('username, invite links and invite params', async () => {
  const f = fakeSDK({ inviteParams: { kl: 'party/K7Q2' } }); const c = new CrazySDK({ win: f.win }); await c.init();
  assert.equal(await c.username(), 'Sk8 Boi!');
  assert.equal(c.inviteLinkSync({ kl: 'daily' }), 'https://www.crazygames.com/game/kickline?kl=daily');
  assert.equal(await c.inviteLink({ kl: 'daily' }), 'https://www.crazygames.com/game/kickline?kl=daily');
  assert.equal(inviteHash(c.inviteParams()), 'party/K7Q2');
  const got = []; c.onJoin((p) => got.push(inviteHash(p))); f.join({ kl: 'join/abc/1,2/macba' });
  assert.deepEqual(got, ['join/abc/1,2/macba']);
  const guest = fakeSDK({ user: null }); const g2 = new CrazySDK({ win: guest.win }); await g2.init();
  assert.equal(await g2.username(), null);
});

// ---- network policy (geodata.setNetPolicy) ----
test('portal policy: no Overpass, no Nominatim, no Esri photo, no Esri credit; web unchanged', async () => {
  const realFetch = globalThis.fetch; const asked = [];
  globalThis.fetch = async (u) => { asked.push(String(u)); throw new Error('network off in tests'); };
  try {
    geo.setNetPolicy(PORTAL_POLICY);
    await assert.rejects(geo.overpass('[out:json];node(1);out;', null), (e) => e.name === 'OffInThisBuild');
    await assert.rejects(geo.searchPlace('Paris', null), (e) => e.name === 'OffInThisBuild');
    assert.equal(geo.imageryUrl(), null);
    assert.deepEqual(geo.imageryTilesNear(41.39, 2.17, 120, 19), []);
    assert.deepEqual(geo.quickTilesNear(41.39, 2.17, 120, 19), []);
    const frame = makeFrame(41.39, 2.17, 0);
    assert.equal(await geo.loadImagery(frame, 120, 19, null), null);
    assert.equal(await geo.loadImageryQuick(frame, 120, 19, null), null);
    assert.deepEqual(asked, [], 'nothing was fetched');
    assert.doesNotMatch(geo.attributionHTML(), /Esri|Maxar/);
    assert.match(geo.attributionHTML(), /OpenStreetMap/); assert.match(geo.attributionHTML(), /ODbL/);
    geo.setNetPolicy(WEB_POLICY);
    assert.equal(geo.imageryUrl(), geo.IMAGERY_URL);
    assert.ok(geo.quickTilesNear(41.39, 2.17, 130, 19).length > 0);
    assert.ok(geo.quickTilesNear(41.39, 2.17, 130, 19).every((t) => t.url.startsWith('https://server.arcgisonline.com/')));
    assert.match(geo.attributionHTML(), /Esri/);
  } finally { globalThis.fetch = realFetch; geo.setNetPolicy(WEB_POLICY); }
});

// ---- the build ----
test('portal index.html: relative paths, SDK + flag in head, no Google Fonts, the globe library not in the page', () => {
  const html = portalHtml(readFileSync(new URL('../index.html', import.meta.url), 'utf8'));
  const head = html.slice(0, html.indexOf('</head>'));
  assert.ok(head.includes(SDK_TAG)); assert.ok(head.includes('window.KL_PORTAL = "crazygames"'));
  assert.ok(head.indexOf('KL_PORTAL') < head.indexOf(SDK_TAG));
  assert.doesNotMatch(html, /fonts\.googleapis|maplibre-gl\.(js|css)"/);
  assert.ok(html.includes('<p>Loading…</p>') && !html.includes('Loading the globe'));
  const refs = [...html.matchAll(/\s(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  for (const r of refs) assert.ok(!r.startsWith('/') && (!/^https?:/.test(r) || r === 'https://sdk.crazygames.com/crazygames-sdk-v3.js'), 'relative or the SDK: ' + r);
  assert.ok(refs.includes('src/main.js'));
  assert.throws(() => portalHtml('<html></html>'), /could not find/);
});

// the static import graph from src/main.js (import ... from / import '...'), in the built folder
function importGraph(dir, entry) {
  const seen = new Set(), todo = [entry];
  while (todo.length) {
    const f = todo.pop(); if (seen.has(f)) continue; seen.add(f);
    const src = readFileSync(join(dir, f), 'utf8');
    for (const m of src.matchAll(/(?:^|\n)\s*(?:import|export)\b\s*[{*\w][^'"\n]*?from\s*['"](\.[^'"]+)['"]|(?:^|\n)\s*import\s*['"](\.[^'"]+)['"]/g)) {
      const rel = m[1] || m[2]; todo.push(normalize(join(dirname(f), rel)).split('\\').join('/'));
    }
  }
  return [...seen];
}

test('portal build: under 250 MB and 1,500 files, every import there, first download well under 20 MB', () => {
  const out = buildPortal(mkdtempSync(join(tmpdir(), 'kl-portal-')));
  const files = listFiles(out), total = files.reduce((n, f) => n + f.size, 0);
  assert.ok(files.length <= 1500, `${files.length} files`);
  assert.ok(total <= 250 * 1048576, `${(total / 1048576).toFixed(1)} MB`);
  const has = new Set(files.map((f) => f.path));
  // the code goes without its comments, and with everything else: each file still reads as JavaScript, and nothing but comments is gone from it
  assert.equal(bare('a(); // goes\n  // goes\n/** goes\n * too */\nconst u = "https://x"; \n    b(6 / 2, /[/*]"\\/\\//g, 1 / 3);      // it\'s going\nc(`x;  // ${"stays" + { k: `\n    ${1} // too` }.k}`); /* goes */ d();\n'), 'a();\nconst u="https://x";\nb(6/2,/[/*]"\\/\\//g,1/3);\nc(`x;  // ${"stays"+{k:`\n    ${1} // too`}.k}`);d();\n');
  assert.equal(bare('let a = b - -c + +d / 2 ;\nreturn  /x y/ .test( s ) in  t ? "a  b" : `c  ${ e  +  1 }  d`\n'), 'let a=b- -c+ +d/2;\nreturn/x y/.test(s)in t?"a  b":`c  ${e+1}  d`\n', 'a blank stays where two signs or two words would become one, and in texts');
  assert.equal(bare('g(`float a;  // a note\n  // more\n  //MARK\n  a = 1.0; // ${b} // stays\n  vec2 c; // last`, `see  // this\n`);\n'), 'g(`float a;\n\n  //MARK\n  a = 1.0; // ${b}\n  vec2 c;`,`see  // this\n`);\n', 'the notes in a shader');
  const code = files.filter((f) => /^src\/.*\.js$/.test(f.path)).map((f) => f.path); assert.ok(code.length > 150);
  // (but for the notes in the shaders' texts, which go out of both) both versions of every file, read by the JavaScript reader that is in node itself: the same program, to the last letter of its texts
  const check = `const { parse } = require('internal/deps/acorn/acorn/dist/acorn'), fs = require('fs'), read = (f) => JSON.stringify(parse(fs.readFileSync(f, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' }), (k, v) => (k === 'start' || k === 'end' ? undefined : typeof v === 'bigint' ? String(v) : typeof v === 'string' && /\\b(float|vec[234]|gl_)/.test(v) ? v.replace(/[ \\t]*\\/\\/ .*$/gm, '') : v));
    for (const [a, b] of JSON.parse(fs.readFileSync(0, 'utf8'))) { try { if (read(a) !== read(b)) console.log(b, 'is another program now'); } catch (e) { console.log(b, e.message); } }`;
  assert.equal(execFileSync(process.execPath, ['--no-warnings', '--expose-internals', '-e', check], { input: JSON.stringify(code.map((f) => [fileURLToPath(new URL('../' + f, import.meta.url)), join(out, f)])), encoding: 'utf8' }), '');
  const bytes = (dir) => code.reduce((n, f) => n + statSync(join(dir, f)).size, 0), mine = bytes(fileURLToPath(new URL('..', import.meta.url))), theirs = bytes(out); assert.ok(theirs < mine * 0.74, `${(theirs / mine).toFixed(2)} of the code goes out`);
  for (const f of ['index.html', 'src/main.js', 'vendor/three.module.min.js', 'vendor/supabase.js', 'vendor/fonts/fonts.css', 'build.json', 'data/parks.json']) assert.ok(has.has(f), f);
  for (const f of ['vendor/maplibre-gl.js', 'vendor/maplibre-gl.css', 'vendor/maplibre-LICENSE.txt']) assert.ok(has.has(f), 'the globe: ' + f);
  assert.ok(!has.has('sw.js'), 'no service worker');
  for (const f of FEATURED) assert.ok(has.has(`data/places/${f.id}.json`), `${f.id}: a pin on the globe, so its map data ships`);
  assert.equal(readFileSync(join(out, 'data/parks.json'), 'utf8'), '[]');
  // every featured park with a bake ships it
  const baked = listFiles(fileURLToPath(new URL('../data/places', import.meta.url))).map((f) => 'data/places/' + f.path);
  for (const b of baked) assert.ok(has.has(b), b);
  // the first download up to skating: the page, every module main.js pulls in, three, supabase, fonts,
  // and the biggest park's bake (+ its photo when baked) = what CrazyGames measures to gameplayStart
  const graph = importGraph(out, 'src/main.js');
  assert.deepEqual([...graph].sort(), importGraph(fileURLToPath(new URL('..', import.meta.url)), 'src/main.js').sort(), 'the same modules as in the code');
  for (const f of graph) assert.ok(existsSync(join(out, f)), 'import resolves in the build: ' + f);
  assert.ok(graph.length > 30, 'walked the real graph');
  const size = (p) => statSync(join(out, p)).size;
  const fonts = files.filter((f) => f.path.startsWith('vendor/fonts/')).reduce((n, f) => n + f.size, 0);
  // (a park's own bake with its own photo. Only the build on main has the photos: elsewhere the biggest is counted in, so a pull request is stopped, not main)
  const name = (f) => f.path.split('/').pop().replace(/\.\w+$/, ''), photos = new Map([['macba', 1778585]]); for (const f of files) if (f.path.startsWith('data/imagery/')) photos.set(name(f), Math.max(f.size, photos.get(name(f)) || 0));
  const park = Math.max(...files.filter((f) => f.path.startsWith('data/places/')).map((f) => f.size + (photos.get(name(f)) || 0)));
  const code1 = new Set([...graph, 'index.html', 'vendor/three.module.min.js', 'vendor/supabase.js']);      // (each file once: three is in the graph as well)
  const first = [...code1].reduce((n, f) => n + size(f), 0) + fonts + park;
  assert.ok(first < 20 * 1048576, `first download ${(first / 1048576).toFixed(2)} MB`);
  assert.ok(first < 5.42 * 1048576, `kept lean: ${(first / 1048576).toFixed(2)} MB (budget 5.42 MB of the 20)`);
});

// ---- where a portal player starts (Bradley, Dec 23 2026: "make the starting map for both games one of the fun maps") ----
test('landing: a fun map that puts a player who touches nothing in the air within seconds, with no fall', () => {
  const w = createWorld(), sp = w.spot(LANDING);
  assert.ok(sp && sp.special, `${LANDING} is one of the fun maps`);
  const s = createSkater(w, sp.start); placeSkater(w, s, sp.start);
  const evs = []; for (let t = 0; t < 25 && s.pos.z < 217; t += 1 / 120) for (const e of step(w, s, emptyInput(), 1 / 120)) evs.push({ ...e, t });
  assert.equal(evs.filter((e) => e.type === 'bail').length, 0);
  const lands = evs.filter((e) => e.type === 'land');
  assert.equal(lands.length, 4, 'an air off each of the four kickers');
  assert.ok(lands[0].t < 8, `first landing at ${lands[0].t.toFixed(1)} s`);
});
test('a new player\'s controls card names the device\'s own controls', () => {
  assert.match(msg('firstRide', { touch: false }), /<kbd>W<\/kbd> push.*<kbd>Space<\/kbd>.*<kbd>J<\/kbd>.*<kbd>K<\/kbd>/);
  assert.doesNotMatch(msg('firstRide', { touch: true }), /<kbd>|Space/); assert.match(msg('firstRide', { touch: true }), /OLLIE.*FLIP.*GRAB/);
});

// ---- the open globe (src/openmap.js) ----
test('open globe: only open data, every layer has its source, the sea over the land', () => {
  const src = openSources(), layers = openLayers('dem');
  const hosts = JSON.stringify(src).match(/https:\/\/[^/"]+/g);
  assert.deepEqual([...new Set(hosts)], ['https://tiles.openfreemap.org']);
  assert.doesNotMatch(JSON.stringify([src, layers]), /arcgis|esri|google/i);
  for (const l of layers) assert.ok(l.type === 'background' || l.source === 'dem' || src[l.source], `${l.id}: source ${l.source}`);
  assert.equal(new Set(layers.map((l) => l.id)).size, layers.length);
  const at = (id) => layers.findIndex((l) => l.id === id);
  assert.ok(at('land') === 0 && at('earth') < at('water') && at('relief') < at('water'), 'Natural Earth paints the sea white: the water goes over it');
  assert.equal(layers[at('water')].minzoom, undefined, 'the sea at every zoom');
  assert.match(OPEN_CREDIT, /OpenMapTiles/);
});
test('open globe: a baked photo lands exactly on its park', () => {
  const lat = 45.5231, lon = -122.6644, half = 600, R = 6378137, k = 1 / Math.cos((lat * Math.PI) / 180);
  const cx = R * lon * Math.PI / 180, cy = R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  const [nw, ne, se, sw] = photoCorners({ bbox: [cx - half * k, cy - half * k, cx + half * k, cy + half * k] });
  assert.ok(nw[1] > sw[1] && ne[0] > nw[0] && nw[0] === sw[0] && ne[1] === nw[1] && se[0] === ne[0] && se[1] === sw[1], 'corner order nw, ne, se, sw');
  assert.ok(Math.abs((nw[0] + ne[0]) / 2 - lon) < 1e-9 && Math.abs((nw[1] + sw[1]) / 2 - lat) < 1e-4);
  const m = 111195;   // metres a degree
  assert.ok(Math.abs((ne[0] - nw[0]) * m * Math.cos((lat * Math.PI) / 180) - 1200) < 3, '1,200 m wide');
  assert.ok(Math.abs((nw[1] - sw[1]) * m - 1200) < 3, '1,200 m tall');
});

// ---- names and words from other players (src/wordfilter.js) ----
test('rude names are caught, also spelled round; names that only hold the letters are not', () => {
  const r13 = (s) => s.replace(/[a-z]/gi, (c) => String.fromCharCode((c.charCodeAt(0) - (c < 'a' ? 65 : 97) + 13) % 26 + (c < 'a' ? 65 : 97)));
  for (const n of ['ShpxLbh', 'fu1gurnq', 'n55ubyr', 's h p x', 'Ovt_Qvpx', 'o1gpu99', 'Shhhpx', 'AnmvObl', 'nff', 'XXX']) assert.equal(rude(r13(n)), true, n);
  for (const n of ['Class', 'Cockpit', 'Dickens', 'Scunthorpe', 'Peacock', 'Saltwater', 'Swank', 'Miyashita Park', 'Pakistan', 'PushIt', 'Shenanigans', 'Titan 717', '1.4666', 'Nigeria', '', null, undefined]) assert.equal(rude(n), false, String(n));
  for (let i = 0; i < 2000; i++) assert.equal(rude(GUEST()), false);
});
test('the filter: off it hands on the very same thing; on it cleans names and lines, and leaves the rest', () => {
  const bad = 'Fuvgurnq'.replace(/[a-z]/gi, (c) => String.fromCharCode((c.charCodeAt(0) - (c < 'a' ? 65 : 97) + 13) % 26 + (c < 'a' ? 65 : 97))), list = [{ id: 'a', name: bad, look: 'x' }, { id: 'b', name: 'Bo' }];
  filterWords(false); assert.equal(cleanIn(list), list); assert.equal(cleanName(bad), bad); assert.equal(cleanMap(bad), bad);
  filterWords(true);
  try {
    assert.deepEqual(cleanIn(list, 'Rider'), [{ id: 'a', name: 'Rider', look: 'x' }, { id: 'b', name: 'Bo' }]); assert.equal(list[0].name, bad, 'what came in is not written on');
    const m = { type: 'combo', text: 'Kickflip', pts: 100 }; assert.equal(cleanIn(m), m, 'nothing to clean: nothing copied');
    assert.deepEqual(cleanIn({ type: 'x', text: bad, players: [{ name: bad }] }, 'Rider'), { type: 'x', text: '***', players: [{ name: 'Rider' }] });
    assert.equal(cleanMap(`${bad} Trail`), 'S*** Trail'); assert.equal(cleanMap('Dyke Trail'), 'Dyke Trail'); assert.equal(cleanMap(''), '');
  } finally { filterWords(false); }
});

test('a portal session: only the set phrases go out and come in, and none at all when the portal says no chat', () => {
  const sent = [], t = { onMessage() {}, onPeers() {}, send: (m) => sent.push(m) }, s = new Session(t, { id: 'me', name: 'Me' }, { parkKey: 'p' }); s.joined = true;
  const lines = () => s.feed.filter((f) => f.chat).map((f) => f.text);
  s.chat('hello there'); s.receive({ type: 'chat', text: 'hi yourself' }, 'x'); assert.deepEqual(lines().sort(), ['hello there', 'hi yourself'], 'the web game: free text');
  try {
    s.feed.length = 0; sent.length = 0; chatRule.set = true;
    s.chat('hello there'); s.receive({ type: 'chat', text: 'call me at 555' }, 'x'); assert.deepEqual([lines(), sent], [[], []]);
    s.chat(QUICK[0]); s.receive({ type: 'chat', text: QUICK[1] }, 'x'); assert.deepEqual(lines().sort(), [QUICK[0], QUICK[1]].sort()); assert.equal(sent.length, 1);
    chatRule.off = true; assert.equal(mayChat(QUICK[0]), false);
  } finally { chatRule.set = chatRule.off = false; }
});
test('a portal page: no text under 11 px, the privacy notice is in the build and linked before the game starts', () => {
  assert.equal(readable('a{font-size:8px}b{font:700 10.5px/1.1 X}c{font-size:clamp(9px,2vw,14px)}d{width:9px;font-size:12px}'), 'a{font-size:11px}b{font:700 11px/1.1 X}c{font-size:clamp(11px,2vw,14px)}d{width:9px;font-size:12px}');
  const html = portalHtml(readFileSync(new URL('../index.html', import.meta.url), 'utf8'));
  const small = [...html.matchAll(/font(?:-size)?:[^;{}"]*?(?<![\d.])(\d+(?:\.\d+)?)px/g)].filter((m) => Number(m[1]) < 11); assert.deepEqual(small.map((m) => m[0]), []);
  const load = html.slice(html.indexOf('<div id="load">'), html.indexOf('<canvas id="space"')); assert.match(load, /href="privacy\.html"/);
  const notice = readFileSync(new URL('../privacy.html', import.meta.url), 'utf8'); for (const w of ['Supabase', 'IP', 'CrazyGames', 'issues']) assert.ok(notice.includes(w), w);
});
