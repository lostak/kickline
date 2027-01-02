// Kickline: game shell (globe, loading, HUD, input, loop).
import { spare } from './spare.js';
import { growSplatEarly } from './splat.js';
import { paveOf } from './localpave.js';
import { busPaint } from './buslanes.js';
import { platesOf } from './plates.js';
import { Fives, FIVE } from './highfive.js';
import { HILL } from './hill.js';
import { Dynamo } from './dynamo.js';
import { cleanMix, markOf, mixNow, mixOf, pictureOf, sameWorld, tier } from './graphics.js';
import { GraphicsPanel } from './graphicspanel.js';
import { Fit, rungs, startRung, sameRung, shouldDraw, Busy, FrameCap, AutoCap, capOf, beatOf, SAVER, saverCap, saverStart, Drain, batteryLine } from './perf.js';
import { ChaseCam } from './camera.js';
import { shareOrCopy, shareLabel, canShare } from './share.js';
import { Spectator, riderOf, wantsRide, pickRider, isTap, popAt, edgeSpot, farText } from './spectate.js';
import { rampSteer, PoseSmoother, FixedClock, PressQueue, blendPose, jointsCrossed, WHEELBASE } from './feel.js';
import { Tutorial } from './tutorial.js';
import { Progress, GEAR, levelFor, mergeProgress } from './progress.js';
import { ownDeck, likest } from './owndeck.js';
import { deckWear } from './deckwear.js';
import { createWorld, buildSpots } from './world.js';
import { MADE, madePlace } from './made.js';
import { createCity } from './citystreets.js';
import { createSkater, step, emptyInput, placeSkater, knock, forward, wrapAngle, MOON } from './physics.js';
import { treeMix } from './species.js';
import { inWater, floodWorld } from './water.js';
import { bridgeRoads, thinPiers } from './bridges.js';
import { canStepOff, startWalk, endWalk, walkStep } from './walk.js';
import { GoalCard, goalLine, comboTail, KEEP_OPEN } from './phonehud.js';
import { Buzz, motor } from './buzz.js';
import { setKeys, theKeys, cleanKeys, gameKey, setPad } from './keymap.js';
import { msg, dress as sayPage, blurbFor, said, UNITS, unitsOf } from './controls.js';
import { moveListHTML, keyListHTML, pathHTML, learnHTML, splitName } from './moveview.js';
import { NEEDS, PART_XP, stageFor, isHere, standing as partsOf, nextOf, finished } from './path.js';
import { Thumb, StickFlick, pressOf, withPress } from './flick.js';
import { Names } from './flickui.js';
import { ComboTracker, scoreAir, scoreGrind, scoreHold, fmt, moveBook, REVERT, diagOf, sided, bookNames, inBook, idOf } from './tricks.js';
import { Flight } from './over.js';
import { stopAt, standing as circuitStanding, offlineDaily } from './circuit.js';
import { lightFor, pickLight } from './maplight.js';
import { TRICKS, everyDaily } from './everyday.js';
import { tourAt as tourJump, stopOf, standing as tourStanding } from './tour.js';
import { GAPS, GAP_MAPS, CITY_GAPS, cleared as gapsOver, gapAt, standing as gapStanding } from './gaps.js';
import { gapCard, gapList, gapSays, gapsOnMap } from './gapui.js';
import { Overtime, standing as overStanding, nameOf as overName, MAPS as OVER_MAPS, clockText, CAP } from './overtime.js';
import { overCard, overList, overResult, clockFace, runLines, runMini } from './overtimeui.js';
import { Open, isCity, isOpen, RUNS, Runs, SECS, nameOf as openName, standing as openStanding } from './contest.js';
import { openCard, openClock, openLines, openList, openMini, openResult, rankTable } from './contestui.js';
import { Final, climbed, finalAt, finalNow, rankOf } from './ranking.js';
import { cardHTML, listHTML, resultText, starRow, goalsHTML } from './circuitui.js';
import { RIVALS, rivalAt, standing as rivalStanding } from './rivals.js';
import { rivalCard, rivalList, rivalResult, rivalTitle, rivalScore, howTo } from './rivalui.js';
import { skateBar } from './skatebar.js';
import { dailyChallenge, parkGoals, checkGoals, shareText, streak, dayKey, dayNumber, daysDone, weekHTML, SESSION_SECONDS } from './daily.js';
import { Scene3D } from './render.js';
import { Sound } from './sound.js';
import { Globe } from './globe.js';
import { startSW } from './swclient.js';
import { FEATURED, REGIONS, featured, pinnedNear } from './featured.js';
import { Space } from './space.js';
import { OwnView } from './ownview.js';
import { RaceView, turnTo } from './raceview.js';
import { raceFront, wetRace } from './outrun.js';
import { RiverRun } from './riverrun.js';
import { TagView } from './tagview.js';
import { TAG, nearest, safe } from './net/tag.js';
import { leftOf, mmss } from './net/keep.js';
import { LINES as BINGO_LINES, SQUARES, newCard } from './net/bingo.js';
import { cardHtml, wants } from './bingoview.js';
import { isLoop, planRace, raceRead, raceTime, slot } from './net/race.js';
import { planDownhill } from './net/downhill.js';
import { edgeKey } from './net/own.js';
import { Crew, parseJoin } from './crew.js';
import { parsePartyHash } from './net/party.js';
import { Birds, birdMax, BIRDS } from './birds.js';
import { footNet, pavement, People, bump } from './people.js';
import { Hangout, HANG, STANDS_FULL, sitters } from './hangout.js';
import { makeBlocker } from './canopy.js';
import { corners as footprint, dressSolids } from './dressing.js';
import { seedFor, mixAt } from './carkinds.js';
import { dueAt, solidCars, trainClock, tramCabs } from './trains.js';
import { GATE, TRAM, gateAt, stopsOf } from './trainlines.js';
import { HORN, RailEar } from './railsound.js';
import { at as laneAt, roadNet, Traffic, drivesLeft, hitCar, bumper, towStep, pushOff, stillNear, softly, loudness } from './drive.js';
import { HEIGHTS } from './hills.js';
import { seaside } from './clothes.js';
import { loadPlace, warmPlace, QUALITY, RADIUS, RADIUS_LITE, regionOf, climateOf } from './place.js';
import { setNetPolicy, attributionHTML, loadLand } from './geodata.js';
import { PARKS as PACKED, packed } from './packlist.js';
import { hasPic, picURL } from './pics.js';
import { RAIN, wanted, fetchWeather } from './rain.js';
import { Lineup } from './lineup.js';
import { portalName, policyFor, setLinkMaker, linkFor, inviteHash, portalSkaterName } from './portal.js';
import { photoCredit } from './bakedphoto.js';
import { CrazySDK } from './crazysdk.js';
import { filterWords } from './wordfilter.js';
import { chatRule } from './net/session.js';
import { route, submitFor, isEditing } from './keys.js';
import { keepTaps } from './taps.js';
import { landing, facing } from './teleport.js';
import { AreaMap } from './areamap.js';
import { Maker } from './make.js';
import { offPiece } from './pieces.js';
import { beatText } from './spotbest.js';
import { PocketTour } from './pocketspots.js';
import { ownSigns, useSigns } from './facade.js';
import { standing } from './spotbest.js';
import { ReplayBuffer, Playback, FilmCam, snapRide } from './replay.js';
import { PART, Takes } from './takes.js';
import { frameAt, runUp } from './tape.js';
import { Coach, needleOf, sayFall, tipFor } from './fall.js';
import { StreetTape } from './streettape.js';
import { CallSheet, clipSounds } from './clip.js';
import { parkRank, weekText } from './rank.js';
import { LineQueue, waitingText } from './linequeue.js';
import { updateView, readUpdate } from './appupdate.js';
import { isApp, stepDown, urlQuality, keepPrograms, lossLog, appStartQuality, APP_Q, crashStep, gpuName, shyGPU, shyStart } from './appmode.js';
import { regain } from './regain.js';
import { cardFrom, parseSkaterHash, skaterLink, titleFor, tourCard, wholeName } from './skatercard.js';
import { CARD, CardTurns } from './cardturns.js';

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('kickline.' + k); if (!v) return d; const q = JSON.parse(v); return q === null || typeof q === 'object' ? { ...d, ...q } : q; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('kickline.' + k, JSON.stringify(v)); } catch { /* storage off */ } },
};

// Game portals (portal.js): a portal build reaches no public map servers and no Esri imagery, opens
// skating on a fun map (LAND), has a globe with only the featured parks, and talks to the portal's SDK (crazysdk.js).
const PORTAL = portalName();
const NET = setNetPolicy(policyFor(PORTAL));
const cg = new CrazySDK();
let adMute = false;                                  // a portal ad is playing: sound off
if (PORTAL) {
  document.body.classList.add('portal'); filterWords(true);
  await cg.init();
  try { cg.mirror(localStorage); } catch { /* storage off */ }   // the portal's cloud save first, before any save is read
  setLinkMaker((h) => cg.inviteLinkSync({ kl: h }));
  const ih = inviteHash(cg.inviteParams());            // opened from a friend's invite: that party / session / park
  if (ih && !location.hash) try { history.replaceState(null, '', '#' + ih); } catch { /* sandboxed */ }
  cg.onJoin((p) => { const h = inviteHash(p); if (h) location.hash = h; });
  cg.setLoading(true);
}

// Kickline Offline (the Android app): Kickline City only, no globe (appmode.js)
const APP = isApp();
const coarse = matchMedia('(pointer:coarse)').matches;
// the website on a phone whose graphics driver is known to crash; its chip is asked for once (another browser version asks again)
const SHY = !APP && coarse && shyGPU((() => {
  const had = store.get('gpu', null); if (had && had.ua === navigator.userAgent) return had.name;
  const name = gpuName(); if (name) store.set('gpu', { ua: navigator.userAgent, name }); return name;
})());
const keptGL = APP || SHY ? keepPrograms() : null;     // Pixel 10 GPU driver workaround (appmode.keepPrograms)
if (APP) window.__klKept = keptGL;
// the app's menu shows its version and the last graphics reset, if any (so a crash report is one glance)
let appFoot = '';
function appInfo() {
  if (!APP) return;
  let v = ''; try { v = window.KicklineApp ? 'Version ' + window.KicklineApp.version() : ''; } catch { /* no bridge */ }
  let lost = null; try { lost = JSON.parse(localStorage.getItem('kickline.gpuLost') || 'null'); } catch { /* none */ }
  const when = lost ? new Date(lost.at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
  appFoot = `Offline: every place here works with no signal.${v ? ` ${v}.` : ''}${lost ? ` Graphics reset ${when}, now on ${lost.to}.` : ''}`;
  drawUpdate();
}
// home screen: "Check for updates" / "Install x" (appupdate.js); polls the app while something runs
let updTimer = 0;
function drawUpdate() {
  const box = $('appUpd'), info = readUpdate();
  if (!box || !info) return;
  const u = updateView(info);
  const html = `<small>${esc(u.line)}</small>` + (u.button ? ` <button class="btn${u.button.id === 'install' ? ' go' : ''}" data-upd="${u.button.id}">${esc(u.button.label)}</button>` : '');
  if (box.dataset.html === html) { if (u.busy) pollUpdate(); return; }   // unchanged: keep the button (a rebuilt one can eat the tap)
  box.innerHTML = html; box.dataset.html = html;
  const b = box.querySelector('[data-upd]');
  if (b) b.onclick = () => {
    try { if (b.dataset.upd === 'install') window.KicklineApp.installNow(); else window.KicklineApp.checkNow(); } catch { /* no bridge */ }
    pollUpdate();
  };
  if (u.busy) pollUpdate();
}
// a phone that was started on Medium is asked, once, if it wants High now that High fits itself to it
function drawOffer() {
  const box = $('highOffer'); if (!box) return;
  box.classList.toggle('hide', !(APP && settings.offer));
  if (!APP || !settings.offer || box.firstChild) return;
  box.innerHTML = '<small>High graphics now adjust themselves to your phone.</small> <button class="btn go" data-offer="high">Turn on High</button> <button class="btn" data-offer="medium">Keep Medium</button>';
  box.querySelectorAll('[data-offer]').forEach((b) => { b.onclick = () => { $('sQuality').value = b.dataset.offer; $('sQuality').dispatchEvent(new Event('input')); }; });
}
function pollUpdate() { clearTimeout(updTimer); updTimer = setTimeout(drawUpdate, 700); }
// the app's own update banner lies along the bottom of the screen, over the Ollie button: the app only
// shows it while you are choosing a spot
function appPlaying(on) { stillDrawing(on); try { window.KicklineApp?.playing?.(on); } catch { /* an older app */ } }
// the app leaves a note while it draws a park: still there at the next start, the app died drawing (crashStep)
const wasDrawing = APP && (localStorage.getItem('kickline.drawing') || 'null') !== 'null';
let playingNow = false;
function stillDrawing(on = playingNow) { playingNow = on; if (APP) try { localStorage.setItem('kickline.drawing', JSON.stringify(on && !document.hidden ? Date.now() : null)); } catch { /* storage off */ } }
if (APP) { document.addEventListener('visibilitychange', () => stillDrawing()); addEventListener('pagehide', () => stillDrawing(false)); }
appPlaying(false);
if (APP) {
  document.body.classList.add('appmode'); document.title = 'Kickline Offline';
  $('tMap').firstChild.textContent = 'Menu'; $('tMap').title = 'Back to the spot list';
  const skip = document.querySelector('#welcome [data-close]'); if (skip) skip.textContent = 'Skip, show me the parks';
  $('wWhat').textContent = `${PACKED.length} real skateparks as they are, a city, whole towns and a story, all without a signal.`;
}
const settings = store.get('settings', { units: unitsOf(navigator.language), quality: 'high', steer: 1, fov: 72, beacons: true, sound: true });
UNITS.feet = settings.units === 'mph';
// the app (WebView on phone GPUs): the kept sun shadows are copied by drawing, not by depth blits (shadowcache.js;
// a test can ask for &sc=blit or &sc=off), and the graphics are asked for few changes while you skate (steadyGL)
if (APP) {
  delete settings.noShadowCache;
  settings.shadowCopy = (/[?&]sc=(blit|off)\b/.exec(location.search) || [0, 'draw'])[1]; settings.steadyGL = true;
  // GPU checks on the emulator phone switch single effects off: &ns=1 shadows, &ne=1 reflections, &pr=1 resolution 1x
  settings.noShadows = /[?&]ns=1\b/.test(location.search); settings.noEnv = /[?&]ne=1\b/.test(location.search);
  settings.prMax = /[?&]pr=1\b/.test(location.search) ? 1 : 0;
  // the last run ended in a graphics crash: one step lower, for good (appmode.crashStep)
  const fresh = localStorage.getItem('kickline.settings') === null, recovered = /[?&]recovered=/.test(location.search);
  let exit = ''; try { exit = window.KicklineApp?.lastExit?.() || ''; } catch { /* an older app */ }
  // (no settings saved yet and a crash all the same: it came before the phone had written them down)
  const crash = crashStep({ exit, drawing: wasDrawing, recovered, url: urlQuality(), quality: settings.quality });
  if (crash) { settings.quality = crash.to; settings.mix = null; delete settings.offer; store.set('gpuLost', { at: Date.now(), ...crash }); console.error(`Kickline: graphics crash (${crash.why}) at ${crash.from}, starting at ${crash.to}`); }
  // where the app starts (appmode.appStartQuality), once
  let lostQ = null; try { lostQ = JSON.parse(localStorage.getItem('kickline.gpuLost') || 'null'); } catch { /* none */ }
  if ((settings.appQ || 0) < APP_Q) Object.assign(settings, appStartQuality(settings, lostQ, { fresh, gpu: gpuName() }));
  store.set('settings', settings);
  if (urlQuality() && !recovered) { settings.quality = urlQuality(); settings.mix = null; }       // (the emulator check asks for one)
}
if (SHY) { settings.shadowCopy = 'draw'; settings.steadyGL = true; Object.assign(settings, shyStart(settings)); store.set('settings', settings); }
if (settings.mix) settings.mix = cleanMix(settings.mix, settings.quality);       // (your own graphics: graphics.js)
if (settings.realSun === undefined) settings.realSun = true;
if (settings.seasons === undefined) settings.seasons = true;
if (!settings.weather) settings.weather = 'live';
if (settings.traffic === undefined) settings.traffic = true;
if (settings.saver === undefined) settings.saver = false;
if (settings.buzz === undefined) settings.buzz = true; if (settings.flick === undefined) settings.flick = true; if (settings.stickFlick === undefined) settings.stickFlick = false;
// ---- your own keys (keymap.js): a key is turned into the game's own before anybody hears it. Not while you type, nor with Ctrl; and a menu's Space stays Space
setKeys(cleanKeys(settings.keys)); const heardAs = {};
for (const type of ['keydown', 'keyup']) window.addEventListener(type, (e) => {
  if (!e.isTrusted) return;                                  // (a gamepad's button is the game's own key already)
  const real = e.code, to = theKeys(); let k = type === 'keyup' ? heardAs[real] || real : gameKey(to, real); if (type === 'keyup') delete heardAs[real]; else if (k === real) return;
  if (type === 'keydown') { if (isEditing(e.target) || e.ctrlKey || e.metaKey || e.altKey || ((real === 'Space' || k === 'Space') && (anyModal() || (studio && studio.play) || (room && room.play)))) return; heardAs[real] = k; if (real === 'Space') e.preventDefault(); }
  if (k !== real) { e.real = real; Object.defineProperty(e, 'code', { value: k, configurable: true }); }
}, true);
const buzz = new Buzz((p) => (padOn ? GPM.rumble(thePad(), p) : motor()(p)), () => (isTouch || padOn) && settings.buzz, () => !!settings.saver);         // what you feel in your hands (buzz.js)
if (!settings.cityMood) settings.cityMood = APP ? 'golden' : 'dusk';   // Kickline City's light (render.setMood)      // real sun over real places (Dec 2026)
if (settings.autoRes === undefined) settings.autoRes = true;
// High is for every device now that it fits itself to them (perf.js Fit). Phone browsers used to be started
// on Medium: they get High once, and whatever the player picks after that stays. (The app has its own start.)
if (!APP && !settings.highV) { if (coarse && settings.quality === 'medium') settings.quality = 'high'; settings.highV = 1; store.set('settings', settings); }
// frame-rate cap: 'auto' = full screen rate while frames keep up, an even 60 when they don't or the
// battery is low / the device is hot (perf.AutoCap). v2 replaced the fixed 60 phones got briefly.
if (settings.fpsCapV !== 2) { settings.fpsCap = 'auto'; settings.fpsCapV = 2; }
let tut = null;               // first-time tutorial (tutorial.js) while it runs
// story mode (src/story/): the app only, so the web page never loads it; its gear joins the Locker first
const storyMod = APP ? await import('./story/game.js') : null;
if (storyMod) storyMod.registerGear();
const home = APP ? new (await import('./home.js')).Home(document) : null;      // (the app's first page: home.js)
const prog = new Progress(store.get('progress', null));   // XP, achievements, gear (progress.js)
const playedDays = () => daysDone(prog.d.days);
const DECKS = Object.fromEntries(GEAR.filter((g) => g.slot === 'deck' && g.unlock.level && g.id !== 'deck-own').map((g) => [g.id, g.color])), ownColor = () => { prog.ownBase = ownDeck().design ? ownDeck().design.base : ''; }; ownColor();
const stats = store.get('stats', { best: {}, lines: {}, daily: {}, visited: {} });
for (const [key, v] of Object.entries(stats.daily || {})) if (v) prog.day(key, v.done);      // (the days played before your progress kept them, for the streak)
stats.visited = stats.visited || {};
$('loadbar').style.width = '35%';

// a link straight into a featured park: start its downloads (bake, photo, terrain) now, before the
// scene, shaders and menus are built (~1 s on a phone); skatePlace's load then finds them in the caches
const placeOpts = () => { const lite = coarse || tier(settings, 'ground') === 'low'; return { imageryZoom: tier(settings, 'ground') === 'low' ? 18 : 19, radius: lite ? RADIUS_LITE : RADIUS, maxTexture: lite ? 2048 : 4096 }; };
// where a portal player starts, unless a link says otherwise; the web game starts on the globe
const LAND = NET.land && !location.hash.slice(1) ? NET.land : null;
{ const f = featured(location.hash.slice(1)); if (f && !APP) warmPlace({ id: f.osmId || null, lat: f.lat, lon: f.lon }, { ...placeOpts(), bake: f.id, far: true }); }

// no picture: a note over everything, for as long as it lasts (regain.js)
let gone = null;
const goneNote = (w) => {
  $('gone').classList.toggle('hide', !w); if (!w) return;
  $('gone').querySelector('h2').textContent = w.title; $('gone').querySelector('p').textContent = w.text;
  const b = $('gone').querySelector('button'); b.classList.toggle('hide', !w.button); b.textContent = w.button || ''; b.onclick = () => location.reload(); $('gone').querySelector('.bar').classList.toggle('hide', !!w.button);
};
let scene;
// (a page opened while the browser refuses 3D: it waits, and starts anew as soon as it may)
try { scene = new Scene3D($('c'), settings); } catch (e) {
  console.error('Kickline: no graphics at the start', e && e.message || e);
  regain({ show: goneNote, reload: () => location.reload(), phone: coarse, start: true }); await new Promise(() => {});
}
// the app: a lost GPU context reloads into the same spot one quality step lower (appmode.stepDown)
if (APP) $('c').addEventListener('webglcontextlost', (e) => {
  e.preventDefault(); stillDrawing(false);
  const from = settings.quality, to = stepDown(from);
  settings.quality = to; settings.mix = null; store.set('settings', settings);
  let prev = []; try { prev = JSON.parse(localStorage.getItem('kickline.gpuLosses') || '[]'); } catch { /* fresh */ }
  const L = lossLog(prev);
  try {
    localStorage.setItem('kickline.gpuLosses', JSON.stringify(L.list));
    localStorage.setItem('kickline.gpuLost', JSON.stringify({ at: Date.now(), from, to, spot: level && level.spot ? level.spot.id : null, kept: keptGL }));
  } catch { /* storage off */ }
  console.error('Kickline: WebGL context lost at quality ' + from + ', reloading at ' + to);
  if (L.giveUp) { toast('The phone\'s graphics keep resetting. Close Kickline and open it again.', 'bad', 60000); return; }
  toast('Graphics reset, reopening this spot…', '', 3000);
  setTimeout(() => location.reload(), 600);
});

// the website: a browser gives the graphics back after such a loss, but not what was drawn for them: it empties every
// canvas of the page, so textures made from one come back black (Dec 28 2026, the floor of Harbor Plaza). So the page
// opens the same place anew, on a phone one step lower, as the app does: at once, or once it may again (regain.js)
if (!APP) {
  const lower = () => {
    const from = settings.quality, to = stepDown(from); if (!coarse || to === from) return;
    settings.quality = to; settings.mix = null; $('sQuality').value = to; store.set('settings', settings); store.set('gpuLost', { at: Date.now(), from, to, spot: location.hash.slice(1) || null, kept: keptGL });
  };
  $('c').addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); if (gone && !gone.over) return;
    const L = lossLog(store.get('gpuLosses', [])); store.set('gpuLosses', L.list);
    gone = regain({ show: goneNote, reload: () => { lower(); location.reload(); }, phone: coarse, again: L.giveUp });
  });
  $('c').addEventListener('webglcontextrestored', () => { if (gone && !gone.over && !gone.again) { gone.stop(); lower(); location.reload(); } });
}

// crew: profile, live sessions and ghost riders
const crew = new Crew({
  scene,
  toast: (t, c, ms) => toast(t, c, ms),
  getPlace: () => !level ? null : level.key === 'city' ? { key: 'city:' + level.spot.id, name: level.spot.name, lat: 0, lon: 0 } : { key: level.key, name: level.spot.name || level.name, lat: level.lat || 0, lon: level.lon || 0 },
  onFeed: (it) => {
    const f = $('feed');
    f.insertAdjacentHTML('afterbegin', `<div class="them"><b>${esc(it.name)}</b> ${esc(it.text)}${it.pts ? ` +${fmt(it.pts)}` : ''}</div>`);
    while (f.children.length > 4) f.lastChild.remove();
  },
  // skate over to a friend: drop in a couple of metres behind them, facing the same way
  onWatch: (id) => startWatch(id),
  onGoto: (g2) => {
    if (!s || !level) return;
    const yaw = g2.yaw || 0;
    placeSkater(level.world, s, { x: g2.pos.x - Math.sin(yaw) * 2.5, y: g2.pos.y, z: g2.pos.z - Math.cos(yaw) * 2.5, yaw, speed: 0 });
    chase.reset(); combo.bail(); prevPose = stillView = null;
  },
  // parties: a member follows the leader's park; the leader goes to the globe to pick one
  onFollow: (pl) => followParty(pl),
  onPick: () => showGlobe(),
  onParty: () => setHash(g.hash || ''),
  // Own the spot: the edges somebody owns, in their colour
  onOwned: () => paintOwned(),
  // Bingo: nine squares this place can give
  onCard: () => { if (g.view !== 'play' || !level) return null; const R = level.world.rails, cope = R.filter((r) => r.kind === 'coping').length; return newCard({ rail: R.length > cope, coping: cope > 0 }); },
  // (where there is a hill, down its streets more often than not; a phone's map of a real place ends sooner than a computer's)
  onRace: () => {
    if (g.view !== 'play' || !level || !s) return null; const W = level.world, own = level.geo && level.geo.course; const way = own && Math.random() < 0.75 && own.plan(); if (way) return way;
    const down = level.made || Math.random() < 0.65 ? planDownhill(W, level.town ? level.town.roads : level.geo ? level.geo.roads : [], { near: s.pos, size: level.made ? W.size : Math.min(W.size, RADIUS_LITE) }) : null;
    return down || planRace(W, s.pos);
  },
  // "Skating now" on the globe: load that park and join its open session
  onJoinOpen: (r) => {
    const here = crew.getPlace();
    if (g.view === 'play' && here && here.key === r.key) return crew.join();
    return skateKey(r.key, r.lat, r.lon, r.name, () => crew.join());
  },
  inPark: () => g.view === 'play',
});
const ownView = new OwnView(scene.scene);
function paintOwned() {
  const c = g.view === 'play' && level ? crew.ownColors() : new Map(), list = [];
  if (c.size) for (const r of level.world.rails) { const key = edgeKey(r), color = c.get(key); if (color) list.push({ key, color, pts: r.pts }); }
  ownView.set(list);
}
// A race (net/race.js): everyone on the line through the countdown, then the next ring, and which way it is
const raceView = new RaceView(scene.scene), raceHud = $('raceHud'), race = { id: null, txt: '' };
function raceTick() {
  const p = crew.party, r = p && p.round, on = !!r && r.mode === 'race' && !!r.route && !r.ended && g.view === 'play' && level && p.place && p.at === p.place.seq, h = (x, z) => level.world.height(x, z);
  race.wet = null; if (!on) { if (race.id) { race.id = null; raceView.set(null); raceHud.classList.add('hide'); } return; }
  const wait = r.start - p.now(), fresh = race.id !== r.id;
  if (fresh) { race.id = r.id; race.txt = ''; race.said = 0; raceHud.classList.remove('hide'); if (g.replay) stopReplay(); }
  // (a phone that was busy all through the countdown, or came in late, still starts from the line)
  if (wait > 0 || (fresh && !raceRead(p.mine.race).n)) {
    const at = slot(r.route, Math.max(0, p.members().findIndex((m) => m.you))), y = h(...r.route[0]), to = Math.abs(h(at.x, at.z) - y) < 0.3 ? at : { ...at, x: r.route[0][0], z: r.route[0][1] };
    if (fresh || Math.hypot(s.pos.x - to.x, s.pos.z - to.z) > 0.5) { combo.bail(); s.walk = null; s.powerslide = null; placeSkater(level.world, s, { ...to, speed: 0 }); chase.reset(); prevPose = stillView = null; }
    if (wait > 0) { s.vel.x = s.vel.z = 0; const n = Math.ceil(wait / 1000); if (n !== race.said && n <= 3) sound.gate(); race.said = n; }
  }
  const last = r.route.length - 1, down = !isLoop(r.route), end = down ? 'Finish' : 'Home', out = race.out === r.id, n = out ? 0 : p.ride(s.pos); if (n) { sound.gate(); if (n === last) { const res = p.results('race'), me = res.find((x) => x.you); toast(`${down ? 'Down' : 'Home'} in ${raceTime(raceRead(me.value).ms)}${me.place === 1 ? '. First!' : ''}`, 'good', 3000); } }
  const done = raceRead(p.mine.race).n, wet = wetRace(p.place, r.route); raceView.set(r.route, out ? last : done, h);
  if (wet) race.wet = { front: raceFront(-wait), racing: wait <= 0 && done < last && !out };
  let txt; if (wait > 0) txt = `<b>${Math.ceil(wait / 1000)}</b><span>${last} rings, ${wet ? 'and the river right behind you' : !down ? 'back to here' : (level.geo && level.geo.course && level.geo.course.words) || 'all the way down the hill'}</span>`; else if (done >= last) txt = `<b>${end}</b><span>Waiting for the others</span>`; else if (out) txt = `<span>The river got you at ring ${done + 1}. Watch the others</span>`; else {
    const t = r.route[done + 1], d = scene.camera.getWorldDirection(race.dir || (race.dir = scene.camera.position.clone())), a = Math.round(turnTo(s.pos, d.x, d.z, t) * 180 / Math.PI / 5) * 5; txt = `<i style="transform:rotate(${a}deg)">↑</i><span>${done + 1 === last ? end : `Ring ${done + 1} of ${last}`} · ${Math.round(Math.hypot(t[0] - s.pos.x, t[1] - s.pos.z))} m</span>${wet ? `<span>The river is ${Math.max(0, Math.round((s.pos.z - race.wet.front) / 2) * 2)} m behind you</span>` : ''}`;
  }
  if (txt !== race.txt) raceHud.innerHTML = race.txt = txt;
}
// Tag (net/tag.js): who is it, how far, and which way
const tagView = new TagView(scene.scene), tagS = { id: null, n: -1, txt: '' };
const tagOn = () => { const p = crew.party, r = p && p.round; return !!r && r.mode === 'tag' && !!r.tag && !r.ended && g.view === 'play' && !!level && !!p.place && p.at === p.place.seq; };
function tagTick() {
  const p = crew.party; if (!tagOn()) { if (tagS.id) { tagS.id = null; tagView.set(null); raceHud.classList.add('hide'); } return; }
  const r = p.round, wait = r.start - p.now(), el = -wait, others = crew.liveGhosts(level.world), name = (id) => (p.members().find((m) => m.id === id) || { name: 'Somebody' }).name;
  if (tagS.id !== r.id) { tagS.id = r.id; tagS.n = -1; tagS.txt = ''; tagS.said = 0; raceHud.classList.remove('hide'); if (g.replay) stopReplay(); }
  if (wait > 0) { const n = Math.ceil(wait / 1000); if (n !== tagS.said && n <= 3) sound.gate(); tagS.said = n; } else p.tagTick(s.pos, others);
  const t = r.tag, me = t.it === p.me.id, live = wait <= 0 && (r.end == null || p.now() < r.end);
  if (live && t.n !== tagS.n) {
    if (me) { crew.toast(t.from ? `${name(t.from)} got you. You're it` : 'You\'re it. Touch somebody', 'bad', 2200); sound.gate(); buzz.now(60, g.time); } else if (t.from === p.me.id) { crew.toast(`Got ${name(t.it)}. Go!`, 'good', 2000); sound.gate(); }
    else if (tagS.n < 0 || !t.from) crew.toast(`${name(t.it)} is it`, '', 1600);
    tagS.n = t.n;
  }
  const o = me ? null : others.find((x) => x.id === t.it), at = me ? s.pos : o && o.s && o.s.pos; tagView.set(at || null, at ? level.world.height(at.x, at.z, false, at.y) : 0, me, g.time);
  const near = me ? nearest(s.pos, others) : null, to = near ? near.pos : at, head = TAG.head - (el - t.at); let txt;
  if (!live) txt = wait > 0 ? `<b>${Math.ceil(wait / 1000)}</b><span>${me ? 'You\'re it first' : `${esc(name(t.it))} is it first`}</span>` : ''; else if (me && head > 0) txt = `<b class="it">${Math.ceil(head / 1000)}</b><span>You're it. Give them a head start</span>`; else {
    const d = scene.camera.getWorldDirection(race.dir || (race.dir = scene.camera.position.clone())), a = to ? Math.round(turnTo(s.pos, d.x, d.z, [to.x, to.z]) * 180 / Math.PI / 5) * 5 : 0, m = to ? ` · ${Math.round(Math.hypot(to.x - s.pos.x, to.z - s.pos.z))} m` : '';
    txt = `${to ? `<i class="it" style="transform:rotate(${a}deg)">↑</i>` : ''}<span>${me ? (near ? `You're it · ${esc(name(near.id))}${near.safe ? ' is on a rail' : m}` : 'You\'re it') : safe(s) ? 'Safe on the rail' : `${esc(name(t.it))} is it${m}`}</span>`;
  }
  if (txt !== tagS.txt) raceHud.innerHTML = tagS.txt = txt;
}
// Keep it alive (net/keep.js): the one clock you all have, big, and what just moved it
const keepS = { id: null, txt: '', said: 0, last: null, until: 0 };
function keepTick() {
  const p = crew.party, r = p && p.round, on = !!r && !!r.keep && !r.ended && g.view === 'play' && !!level && !!p.place && p.at === p.place.seq;
  if (!on) { if (keepS.id) { keepS.id = null; raceHud.classList.add('hide'); } return; }
  p.keepTick();
  if (keepS.id !== r.id) { Object.assign(keepS, { id: r.id, txt: '', said: 0, last: null, until: 0 }); raceHud.classList.remove('hide'); if (g.replay) stopReplay(); }
  const now = p.now(), wait = r.start - now, k = r.keep, left = leftOf(k, -wait), n = Math.ceil((wait > 0 ? wait : left) / 1000), low = wait <= 0 && n <= 5;
  if (n !== keepS.said) { if (wait > 0 ? n <= 3 : n <= 5 && n < keepS.said) sound.gate(); keepS.said = n; }
  if (k.last && k.last !== keepS.last && JSON.stringify(k.last) + k.due !== keepS.key) { keepS.key = JSON.stringify(k.last) + k.due; keepS.until = now + 1800; } keepS.last = k.last;
  const who = k.last && now < keepS.until ? (k.last.id === p.me.id ? 'You' : (p.members().find((m) => m.id === k.last.id) || { name: 'Somebody' }).name) : null;
  const txt = wait > 0 ? `<b>${n}</b><span>Bank lines to keep the clock up</span>` : `<b${low ? ' class="it"' : ''}>${n}</b><span${who && k.last.ms < 0 ? ' class="it"' : ''}>${who ? `${esc(who)} ${k.last.ms < 0 ? '−' : '+'}${Math.abs(k.last.ms / 1000).toFixed(1)} s` : left > 0 ? `Alive for ${mmss(-wait)}` : 'Out of time'}</span>`;
  if (txt !== keepS.txt) raceHud.innerHTML = keepS.txt = txt;
}
// Bingo (net/bingo.js): the card, up from the countdown on so you can plan, and what you have just marked
const bingoS = { id: null, html: '', had: 0, fresh: [], until: 0, said: 0 }, bingoBox = $('bingo');
function bingoTick() {
  const p = crew.party, r = p && p.round, on = !!r && !!r.card && !r.ended && g.view === 'play' && !!level && !!p.place && p.at === p.place.seq && !g.replay;
  if (!on) { if (bingoS.id) { bingoS.id = null; bingoBox.classList.add('hide'); raceHud.classList.add('hide'); } return; }
  const now = p.now(), wait = r.start - now, mine = p.mine.marks, n = mine.filter(Boolean).length; p.bingoBeat(now);
  if (bingoS.id !== r.id) { Object.assign(bingoS, { id: r.id, html: '', had: n, fresh: [], until: 0, said: 0 }); bingoBox.classList.remove('hide'); }
  const c = Math.ceil(wait / 1000); if (c !== bingoS.said) { bingoS.said = c; if (c > 0 && c <= 3) sound.gate(); raceHud.classList.toggle('hide', !(c > 0)); if (c > 0) raceHud.innerHTML = `<b>${c}</b><span>First to three in a row</span>`; }
  if (n > bingoS.had) { const last = Math.max(...mine); bingoS.fresh = mine.flatMap((v, i) => (v === last ? [i] : [])); bingoS.until = now + 1600; bingoS.had = n; sound.gate(); crew.toast(bingoS.fresh.length > 1 ? `${bingoS.fresh.length} squares marked` : `Marked: ${SQUARES[r.card[bingoS.fresh[0]]].text}`, 'good', 1800); }
  const html = cardHtml(r.card, p.results('bingo'), { fresh: now < bingoS.until ? bingoS.fresh : [], near: wants(mine, BINGO_LINES) }); if (html !== bingoS.html) bingoBox.innerHTML = bingoS.html = html;
}
crew.onKept = (sec) => { const best = sec > (prog.stat('keptAlive') || 0); prog.best('keptAlive', sec); saveProgress(); return best; };
crew.ready.then((b) => { scene.setGear(prog.look()); syncProgress(true); });
crew.lookIds = () => Object.values(prog.look()).map((g) => (g.id === 'deck-own' ? likest(g.color, DECKS) : g.id)).join(',');      // (your own deck stays on this device: others see one of a color like it)
// a trick landed right next to somebody landing theirs: it goes into your line, if you are still on your board
crew.onDoubles = (h) => {
  prog.add('doubles'); if (!s || s.bail) return;
  const t = combo.add({ name: h.name, points: h.points }); if (t) sheet.push(g.time, { name: h.name, points: t.points });
  toast(h.same ? `${h.name} with ${h.who}: the same trick! +${fmt(t.points)}` : `${h.name} with ${h.who} +${fmt(t.points)}`, 'good', 2200); sound.goal();
};
// high fives (highfive.js): with whoever is in the session, and in story mode with the people standing about
const fives = new Fives();
function fiveTick(dt, view) {
  const all = crew.liveGhosts(level.world), them = all.map((o) => ({ id: o.id, s: o.s })); if (story && story.on && !story.frozen) them.push(...story.standing());
  for (const id of fives.tick(s, them, g.time, dt)) { if (id[0] !== '@') crew.session.five(id); gotFive(id); }
  view.five = fives.mine();
}
function gotFive(id) {
  sound.slap(); buzz.now(25, g.time);
  if (id[0] === '@') return; prog.add('fives'); if (s.bail > 0) return;
  const p = crew.session && crew.session.peers.get(id), t = combo.add({ name: 'High Five', points: FIVE.points }); if (t) sheet.push(g.time, { name: 'High Five', points: t.points });
  toast(`High five with ${p ? p.name : 'a friend'}! +${fmt(t ? t.points : FIVE.points)}`, 'good', 1800);
}
crew.five = (id) => fives.pose(id);
crew.onFive = (id) => { const o = g.view === 'play' && s && level && crew.liveGhosts(level.world).find((q) => q.id === id); if (o && fives.told(id, s, o.s, g.time)) gotFive(id); };
crew.onEvent = (k) => { if (k === 'session') prog.add('sessions'); if (k === 'jamWon') prog.add('jamsWon'); };
const sound = new Sound().bindPage();
if (PORTAL) {
  // the portal's mute (its settings, or an ad playing) wins over our own sound switch
  const wake = sound.wake.bind(sound), en = sound.enabled.bind(sound), quiet = () => cg.muteAudio || adMute;
  sound.wake = (v) => wake(v && !quiet()); sound.enabled = (v) => en(v && !quiet());
  cg.onSettings(() => {
    sound.enabled(settings.sound);
    chatRule.off = cg.disableChat; if (crew.portal) { crew.portal.chatOff = cg.disableChat; const bar = $('reactBar'); if (bar) delete bar.dataset.bound; crew.renderReactBar(); }
  });
  // featured parks (baked map data) and Kickline City are all a portal build can load
  crew.spotOk = (key) => !!key && (key.startsWith('city:') || !!featured(key));
  crew.portal = { user: null, chatOff: cg.disableChat }; chatRule.set = true; chatRule.off = cg.disableChat;
  const named = () => cg.username().then(async (u) => {
    const n = portalSkaterName(u), b = await crew.ready;
    crew.portal.user = n;
    if (n && b.me().skater_name !== n) await b.saveProfile({ skater_name: n }).catch(() => {});
    crew.renderCard();
  });
  crew.ready.then(named);
  cg.onAuth(named);
}
// a natural break (a result card, leaving a park): the portal may show an ad, game muted meanwhile
function portalBreak() {
  if (!PORTAL) return Promise.resolve('skipped');
  return cg.midgame({ pause: () => { adMute = true; sound.enabled(settings.sound); }, resume: () => { adMute = false; sound.enabled(settings.sound); } });
}
// the portal hears "playing" only while a park is really being skated: drawn, no menu or card open
function portalTick() {
  const loading = !$('loading').classList.contains('hide');
  cg.setLoading(loading);
  cg.setPlaying(g.view === 'play' && !loading && !g.onDrawn && !adMute && !anyModal());
}
const DAILY_POOL = FEATURED.map((f) => ({ ...f, target: 8000 }));
const dailyOf = (key) => everyDaily(key) || (APP ? offlineDaily(key) : dailyChallenge(key, DAILY_POOL));      // (the same for everybody: everyday.js)
let daily = dailyOf(dayKey());
// A phone keeps the app for days, and a tab stays open: a new day brings its own Daily. One you are on, or whose place is loading, stays yours
const newDay = () => { const key = dayKey(); if (key === daily.key || (g.view === 'play' && g.daily && !g.daily.stop && !g.daily.over) || !$('loading').classList.contains('hide')) return false; daily = dailyOf(key); return true; };
const dayTurned = () => { if (!document.hidden && g.view !== 'play' && newDay()) renderPanel(); };
const dailyAt = (ch = daily) => featured(ch.spotId) || { name: ch.spotName, city: '' };
const isTouch = coarse || 'ontouchstart' in window;
document.body.classList.toggle('touch', isTouch);
keepTaps(document);   // a tap with the other thumb while you steer, or right after a drag, still presses the button
const CTL = { touch: isTouch, app: APP };            // how hints name controls (controls.js)
sayPage(document, CTL);
$('attrib').innerHTML = attributionHTML(); // constant markup (credit links), no user text

let opened = null;              // how to open the place you are in again: { again() }
let level = null;               // { world, spot, geo?, quality, notes, name, key }
let city = null;                // the fictional city, built on demand
const fallen = new Coach(store.get('fallTips', {}));      // (why you fell, and what to do about it: fall.js)
const combo = new ComboTracker(), sheet = new CallSheet(); sheet.follow(combo, () => g.time);     // (what a video of a replay says and when: clip.js)
let s = null;
const g = {
  view: 'globe', mode: 'free', camMode: 0,
  line: { next: 0, t: 0, running: false, done: false, off: false }, sessionT: 0, check: null,
  daily: null, live: null, time: 0, loadCtrl: null,
};
// the app checks by itself on every open: show what it found while the menu is up. (Down here because it asks for `g`: this file
// waits for the story near its top, on a slow phone for longer than these 3 seconds, and `g` doesn't exist until then.)
if (APP) setInterval(() => { if (g.view !== 'play') drawUpdate(); }, 3000);
const CAMS = ['Chase', 'Far', 'Filmer', 'First person'];
let story = null;               // story mode (story/game.js), made at the end of this file, in the app

// ---------------- globe + panel ----------------
// a link into a park skates first and builds the globe only when it's needed (see Globe lazy)
const mapCredits = new Set();    // what the open globe shows beyond the usual credits: its map, each park photo
const credit = () => { if (g.view === 'globe') $('attrib').innerHTML = [...[...mapCredits].reverse().map(esc), attributionHTML()].join(' · '); };
const globe = new Globe($('globe'), { onSkate: (p) => { g.hunt = null; return skatePlace(p, 'free'); }, onStatus: (t) => { if (!APP) $('gStatus').textContent = t; }, open: !NET.world, onCredit: (c) => { mapCredits.add(c); credit(); }, touch: isTouch, lazy: APP || !!LAND || !!location.hash.slice(1) });
const globeUp = () => APP ? Promise.resolve($('gStatus').textContent = 'Offline: every spot below works with no signal.') : globe.start().then(() => { if (!globe.ok) $('gStatus').textContent = 'The globe needs a network connection. ' + (NET.world ? 'Kickline City works offline.' : 'Every park in the list still works.'); if (g.view === 'globe') { sw.check(); sw.atGlobe(); } });
// instant repeat visits: the game's files and map tiles come from the service worker's cache
const sw = APP || !NET.serviceWorker ? { pending: false, ready: false, check() {}, atGlobe() {} } : startSW({ canReload: () => g.view === 'globe' && !document.querySelector('.modal:not(.hide)') && $('loading').classList.contains('hide'), waiting: () => { if (g.view === 'play') toast('New version ready: go back to the map', '', 3500); } });
const space = new Space($('space'));
globe.onView = (v) => space.set(v);

const playDaily = () => { newDay(); g.stop = 0; return !featured(daily.spotId) ? openCity(daily.spotId, 'daily') : skatePlace(trip(featured(daily.spotId)), 'daily'); };
// the Circuit (circuit.js): a stop is a daily run with goals of its own, and a goal reached there is a star for good
const circuitNow = () => circuitStanding(prog.d.circuit);
function playStop(n) { const S = circuitNow(), c = stopAt(Math.min(n, S.open)); if (!c) return; closeAll(); g.stop = c.stop; return openCity(c.spotId, 'daily'); }
function showStops() { $('stopList').innerHTML = listHTML(circuitNow(), (n) => stats.best['stop-' + n]); open('stops'); }
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-stop],[data-stops],[data-rival],[data-rivals]'); if (!b) return; const d = b.dataset; if (d.rival) playRival(+d.rival); else if ('rivals' in d) showRivals(); else if (d.stop) playStop(+d.stop); else showStops(); });
// The gap hunt (gaps.js): named jumps of the built-in maps. A gap of the book that you tap is drawn in the air, and you start at the run-up
const gapsNow = () => gapStanding(prog.d.gaps), mapName = (id) => { const sp = [...MADE, ...buildSpots()].find((c) => c.id === id); return sp ? esc(sp.name) : ''; };
function showGaps() { $('gapList').innerHTML = gapList(gapsNow(), mapName); open('gaps'); }
async function playGap(map, id) {
  const q = gapAt(map, id); if (!q) return; closeAll();
  try { const [v, l] = await Promise.all([import('./gapview.js'), import('./gaplines.js')]); g.hunt = { map, id, q, line: l.LINES[map][id], from: l.RUNUPS[map][id], marks: v.gapMarks }; } catch { return toast('That did not load. Try again', 'bad'); }
  return openCity(map, 'free');
}
function gapped(a, grind) {
  if (!a || duel || (story && story.on)) return;
  for (const q of gapsOver(level.key === 'city' ? CITY_GAPS : level.made ? [level.made] : [], a, s.pos, grind)) {
    const fresh = prog.gap(q.map, q.id); addTrick({ name: q.name, points: q.points }, { ground: true }); toast(gapSays(q, gapsNow(), fresh), 'good', fresh ? 3200 : 1800);
    if (fresh) { sound.goal(); saveProgress(); syncProgress(); } if (g.hunt && g.hunt.map === q.map && g.hunt.id === q.id) { g.hunt = null; scene.setGap(null); }
  }
}
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-gap],[data-gaps]'); if (!b) return; if (b.dataset.gap) playGap(...b.dataset.gap.split('/')); else showGaps(); });
// The World Tour (tour.js): a jump of its own at every real park, and a stamp in your passport for it. It counts whenever you ride there; from the passport you start at its run-up
const tourNow = () => tourStanding(prog.d.tour);
const tourPages = () => import('./tourui.js');      // (the passport and the stamps)
async function showPassport() { let M; try { M = await tourPages(); } catch { return toast('That did not load. Try again', 'bad'); } $('passList').innerHTML = M.passHTML(tourNow(), (id) => esc(featured(id).name), (id) => prog.starsAt(id).length); open('passport'); }
async function playTour(id) {
  const q = stopOf(id), no = g.view === 'play' && notNow(); if (!q) return; if (no) return toast(no); closeAll();
  try { const [v, l] = await Promise.all([import('./gapview.js'), import('./tourlines.js')]); g.hunt = { tour: id, map: id, id, q, L: l.LINES[id], marks: v.gapMarks }; } catch { return toast('That did not load. Try again', 'bad'); }
  return skatePlace(trip(featured(id)), 'free');
}
function toured(a) {
  const T = a && !duel && !(story && story.on) && tourHere(); if (!T || !T.hit(a, s.pos)) return;
  const fresh = prog.stamp(T.q.id, dayKey()), S = tourNow(); addTrick({ name: T.q.name, points: 1000 }, { ground: true }); toast(T.q.name, 'good', fresh ? 2400 : 1800); if (fresh) tourPages().then((M) => stampPop(M.stampSlip(T.q, S, dayKey()))).catch(() => {}), g.hunt && g.hunt.tour && ($('hMode').textContent = `World Tour · ${S.got} of ${S.total} stamps`);
  if (fresh) { sound.goal(); cg.happytime(); renderGoals(); saveProgress(); syncProgress(); } if (g.hunt && g.hunt.tour === T.q.id) { g.hunt = null; scene.setGap(null); }
}
// (the slip with the new stamp: gone by itself, when it is tapped, or when you go anywhere)
let slipT = 0, slipUp = false;      // (while it is up the goals fold away: on a phone both have the same place)
function stampPop(html) { const el = $('stampPop'); clearTimeout(slipT); slipUp = !!html; el.classList.toggle('hide', !html); el.innerHTML = html || ''; if (html) slipT = setTimeout(stampPop, 9000); }
$('stampPop').onclick = () => setTimeout(stampPop, 0);
// Bets with the locals (bets.js): roll up to them at a real park. Fetched when they stand there, or for its card and page
let bets = null, betsAt = null;
const betting = () => (betsAt = betsAt || import('./bets.js').then((m) => (m.lend(TRICKS), bets = new m.Bets({
  have: () => prog.d.bets, pop: stampPop, say: (t) => toast(t, 'bad', 2200), line: () => { if (g.view === 'play') renderGoals(); }, nameOf: (id) => featured(id).name, deck: () => openLocker('deck'),
  day: () => dayNumber(dayKey()), dayDone: (id) => (prog.d.again[id] || 0) >= dayNumber(dayKey()),
  win: (id, k, day) => { if (k === 3 ? prog.againWon(id, day) : prog.betWon(id, k)) { saveProgress(); syncProgress(); } sound.goal(); cg.happytime(); if (locals && locals.out) { const t = trainClock(); for (let i = 0; i < locals.n; i++) locals.says(i, 2, t + i * 0.35, id.length + k); sound.tails(locals.n); } },
  page: (html) => { $('betList').innerHTML = html; open('betPage'); }, go: (id) => { const no = g.view === 'play' && notNow(); if (no) return toast(no); closeAll(); if (betPlace() !== id) return skatePlace(trip(featured(id)), 'free'); },
}))).catch((e) => { betsAt = null; throw e; }));
function betPlace() { return g.view === 'play' && g.mode === 'free' && level && !byHand() && !tut && !duel && !maker.on && !g.hunt && !g.over && !g.open && !(story && story.on) && stopOf(level.key) ? level.key : ''; }
function betTick(dt, list) { if (!dt) return; if (!bets) { if (list && betPlace()) betting().catch(() => { /* later, then */ }); return; } const q = bets.tick(dt, betPlace(), list, s); if (q && locals) locals.said.set(list.indexOf(q), { n: locals.count = (locals.count || 0) + 1, text: 'Bet you can\'t!', at: trainClock() }); }
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-bet],[data-bets]'); if (b) betting().then((B) => { if ('bets' in b.dataset) { toolSheet(false); B.page(); } else B.tap(b.dataset.bet, betPlace()); }).catch(() => toast('That did not load. Try again', 'bad')); });
$('tTour').onclick = () => { toolSheet(false); showPassport(); };
// the jump of the park you are in, if it is one of the tour's
function tourHere() { if (!level || byHand()) return null; if (level.tour === undefined) level.tour = tourJump(level.key, level.geo && level.geo.frame); return level.tour; }
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-stamp],[data-pass]'); if (!b) return; if (b.dataset.stamp) playTour(b.dataset.stamp); else showPassport(); });
// Overtime (overtime.js): a clock that only your tricks wind back up, on any map
const overNow = () => overStanding(prog.d.overtime), placeKey = () => (byHand() ? level.spot.id : level.key);
function playOver(map) { closeAll(); g.hunt = null; return openCity(OVER_MAPS.includes(map) ? map : OVER_MAPS[0], 'over'); }
function showOvers() { $('overList').innerHTML = overList(overNow()); open('overs'); }
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-over],[data-overs]'); if (!b) return; if (b.dataset.over) playOver(b.dataset.over); else showOvers(); });
$('tOver').onclick = () => { const no = notNow(); if (g.view !== 'play' || !level || no) return no ? toast(no) : undefined; toolSheet(false); if (watch.on) endWatch(); startSpot(level.spot, 'over'); };
// what you can't be interrupted in, in words, or ''
const notNow = () => (story && story.on ? 'Not during the story' : { daily: 'Not during the daily session', duel: 'Not during a game of S.K.A.T.E.', over: 'Not during Overtime', open: g.open && g.open.done ? '' : 'Not during a contest' }[g.mode] || (tut && !tut.done ? 'Finish the tutorial first' : ''));
function overTick(dt) {
  const R = g.over.run; if (R.over) return;
  const sec = Math.ceil(R.left), what = R.tick(dt, combo.tricks.length > 0 || !s.grounded || !!s.grind || !!s.lip || !!s.manual);
  if (what === 'over') return endOver();
  if (what === 'star') { toast(`${'★'.repeat(R.stars)} ${clockText(R.t)}`, 'good', 2400); sound.goal(); }
  else if (what === 'faster') toast(`Clock speed ×${R.speed.toFixed(2).replace(/0$/, '')}`, '', 1600);
  else if (what === 'buzzer') { toast('Time! Land it', 'bad', 2400); sound.count(true); }
  else if (R.left > 0 && R.left < 5 && Math.ceil(R.left) < sec) sound.count(false);
  overHUD();
}
// seconds won, next to the clock
function overPop(secs, saved) {
  if (!(secs >= 0.05)) return; const el = $('otPop'); el.textContent = `+${secs.toFixed(1)} s`; el.className = ''; void el.offsetWidth; el.className = 'go';
  if (saved) { toast('Saved! Keep going', 'good', 1800); sound.goal(); }
}
function overHUD() {
  const o = g.over, f = clockFace(o.run), t = $('timer'), set = (el, k, v) => { if (o[k] !== v) { o[k] = v; el.innerHTML = v; } };
  if (o.cls !== f.cls) { o.cls = f.cls; t.className = `num ${f.cls}`; } set($('hMini'), 'mini', runMini(o.run)); set($('dgoals'), 'lines', runLines(o.run, o.had));
}
function endOver() {
  const R = g.over.run, key = placeKey(), map = OVER_MAPS.includes(key) ? key : ''; banked(combo.bank()); sound.count(true);
  const got = prog.lasted(key, R.t); saveProgress(); syncProgress(); progTick(0);
  $('rTitle').textContent = `Overtime · ${map ? overName(map) : level.spot.name || level.name}`; $('rScore').textContent = clockText(R.t);
  $('rBody').innerHTML = overResult({ run: R, ...got }); $('rShare').classList.add('hide'); $('rCopy').classList.add('hide');
  const S = overNow(), to = map && got.stars && S.next && S.next !== map ? S.next : ''; resultNext('over', to, to && `Play ${overName(to)}`);
  if (got.stars === 3 && got.hadStars < 3) cg.happytime();
  open('result'); portalBreak();
}
// The Opens (contest.js): three judged runs against seven rivals, at the parks of the World Tour
const openNow = () => openStanding(prog.d.opens), finalIs = () => finalNow(prog.d.opens, prog.d.finals, dayKey());
function playOpen(id, month = '') { const no = g.view === 'play' && notNow(); if (!isOpen(id)) return; if (no) return toast(no); closeAll(); g.hunt = null; g.finale = month; if (isCity(id)) return cityOpen(id); if (g.view === 'play' && level && level.key === id) return startSpot(level.spot, 'open'); return skatePlace(trip(featured(id)), 'open'); }
// (in the city already: it stands as it is, and a slow phone need not build all of it again)
function cityOpen(id) {
  if (g.view !== 'play' || !city || level !== city) return openCity(id, 'open'); const sp = city.world.spot(id), other = sp.id !== level.spot.id; opened = { again: () => openCity(level.spot.id, 'open') }; startSpot(sp, 'open');
  if (other) { prog.visit('city:' + id); crew.arrived({ key: 'city:' + id, name: sp.name, lat: 0, lon: 0, spot: id }, 'open'); }
}
// The Final of the month (ranking.js): in its city, for the best eight of the ranking
function playFinal() { const F = finalIs(); if (!F.month || !F.in) return showOpens(); playOpen(F.park, F.month); }
function showOpens() { $('openList').innerHTML = rankTable(finalIs()) + openList(openNow()); open('opens'); }
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-open],[data-opens],[data-final]'); if (!b) return; if ('final' in b.dataset) playFinal(); else if (b.dataset.open) playOpen(b.dataset.open); else showOpens(); });
$('tOpen').onclick = () => { toolSheet(false); if (watch.on) endWatch(); if (g.view === 'play' && (tourHere() || (level.key === 'city' && isCity(level.spot.id)))) playOpen(placeKey()); else showOpens(); };
function openTick(dt) {
  const O = g.open, R = O.run; if (R.over) return; const sec = Math.ceil(R.left), what = R.tick(dt, combo.tricks.length > 0 || !s.grounded || !!s.grind || !!s.lip || !!s.manual);
  if (what === 'over') return endRun(); if (what === 'horn') { toast('Time! Land it', 'bad', 2400); sound.count(true); } else if (R.left > 0 && R.left < 5 && Math.ceil(R.left) < sec) sound.count(false);
  openHUD();
}
// Judged runs, with the party: the same judges, one run after another until the round's clock is out
let judged = null; crew.onLast = () => judgedTick(0);
function judgedTick(dt) {
  const p = crew.party, on = p && p.round && p.round.mode === 'judged' ? p.roundState() : null, mine = on && judged && judged.id === on.id;
  if (!on || !(on.phase === 'live' || (mine && (on.phase === 'scoring' || judged.run)))) { judged = null; crew.runSays = ''; return; }      // (no frame while the last run was counted: the judges say it now; the others have it as it stood, party.js hold)
  if (!mine) judged = new Runs(on.id); const out = on.phase === 'over' ? judged.close() : judged.beat(on, dt, combo.tricks.length > 0 || !s.grounded || !!s.grind || !!s.lip || !!s.manual); crew.runSays = judged.says; if (!out) { if (judged.run) crew.hold(judged.run.score); return; }
  crew.note('judged', out.score); sound.count(true); wowed(out.score * 30, true); crew.toast(`Run ${out.n}: ${out.score.toFixed(1)}${out.best ? ', your best yet' : ''}. ${out.say}`, out.best ? 'good' : '', 4200);
}
function openHUD() {
  const O = g.open, f = openClock(O.run), set = (el, k, v) => { if (O[k] !== v) { O[k] = v; el.innerHTML = v; } };
  if (O.cls !== f.cls) { O.cls = f.cls; $('timer').className = `num ${f.cls}`; } set($('hMini'), 'mini', openMini(O)); set($('dgoals'), 'lines', openLines(O));
}
function endRun() {
  const O = g.open, had = O.month ? finalIs().mine : openNow().at(O.id), was = rankOf(prog.d.opens); banked(combo.bank()); O.close(); sound.count(true);
  if (O.done) { const first = O.month ? prog.finaled(O.month, O.place, O.best) : prog.opened(O.id, O.place, O.best); saveProgress(); syncProgress(); progTick(0); if (O.place === 1) sound.goal(); if (first && O.place <= 3) cg.happytime(); }
  const rose = O.done && !O.month ? climbed(was, rankOf(prog.d.opens)) : ''; $('rTitle').textContent = `${O.title} · ${O.done ? (O.month ? stopOf(O.id).place : 'final') : `run ${O.n} of ${RUNS}`}`; $('rScore').textContent = O.run.score.toFixed(1); $('rBody').innerHTML = openResult(O, had, rose); $('rShare').classList.add('hide'); $('rCopy').classList.add('hide');
  if (fans) { const k = Math.min(1, O.run.score / 80); if (k > 0.15) { fans.cheer(k, s.pos); sound.crowd(k); } }
  const all = openNow(), S = isCity(O.id) ? all.city : all, to = O.done && O.place <= 3 && S.next !== O.id ? S.next : ''; resultNext('open', to, to && openName(to)); if (!O.done) { $('rAgain').textContent = `Start run ${O.n + 1}`; $('rAgain').classList.add('go'); } open('result'); if (O.done) portalBreak();
}
// the button to what comes next on the card after a run. kind: 'stop' | 'rival' | 'over' | 'open'; to: which, or nothing to hide it
function resultNext(kind, to, text) { const b = $('rNext'); for (const k of ['stop', 'rival', 'over', 'open']) delete b.dataset[k]; $('rAgain').textContent = 'Skate again'; $('rAgain').classList.remove('go'); b.classList.toggle('hide', !to); if (to) { b.dataset[kind] = to; b.textContent = text; } }
// Game of S.K.A.T.E. against a rival (rivals.js who they are, duel.js the game, loaded with what they skate when you first play)
let duel = null, duelMod = null, duelTold = ''; const duelCam = { cam: new ChaseCam(), on: false, free: false, off: false };
const rivalsNow = () => rivalStanding(prog.d.rivals);
async function playRival(n) {
  const r = rivalAt(Math.min(n, rivalsNow().open)); if (!r) return; closeAll();
  try { duelMod = duelMod || await Promise.all([import('./duel.js'), import('./rivaltakes.js')]).then(([d, t]) => ({ ...d, TAKES: t.TAKES })); } catch { return toast('That did not load. Try again', 'bad'); }
  g.rival = r; return openCity(r.map, 'duel');
}
function showRivals() { $('rivalList').innerHTML = rivalList(rivalsNow()); open('rivals'); }
function startDuel(sp) { duelOff(); if (g.mode !== 'duel') return; duelCam.on = duelCam.off = false; duelTold = ''; duel = new duelMod.Duel({ rival: g.rival, world: level.world, takes: duelMod.TAKES, start: sp.start, say: (m) => { toast(m.text, m.kind, 2400); if (m.sound === 'goal') sound.goal(); else if (m.sound === 'letter') sound.stall(); } }); crew.dueling = true; }
function duelOff() { if (!duel) return; duel = null; crew.dueling = false; $('hCenter').classList.remove('skgame'); duelTold = ''; if (crew.skHTML) crew.skHTML = ''; }
// their go: you watch it and your board rolls to a stop. Let go of everything once, and the next touch takes the view back
function duelInput(inp) {
  const watch = !!duel && duel.filming && (!s.air || duelCam.on);
  if (!watch) { if (duelCam.on) { duelCam.on = false; chase.reset(); } if (!(duel && duel.filming)) duelCam.off = false; return inp; }
  if (duelCam.off) return inp;
  if (!duelCam.on) { duelCam.on = true; duelCam.free = false; duelCam.cam.reset(duel.pose().yaw || 0); }
  const rides = wantsRide(inp); if (!rides) duelCam.free = true; else if (duelCam.free) { duelCam.off = true; duelCam.on = false; chase.reset(); return inp; }
  edges.clear(); return { ...emptyInput(), brake: !!s.grounded };
}
function duelBar() {
  const d = duel.says(), how = duel.how(), html = skateBar(duel.g, 'me', d, { more: how && !duel.filming ? `<div class="sk-m">${howTo(how, CTL.touch)}<button class="btn sk-b" type="button" id="skAgain">Show me</button></div>` : '' });
  if (html === duelTold) return; duelTold = html; $('hCenter').classList.add('skgame'); $('skBar').innerHTML = html; crew.skHTML = '';
  const b = $('skAgain'); if (b) b.onclick = () => { if (duel && duel.again()) { b.blur(); duelCam.off = false; } };
}
function endDuel() {
  const D = duel, r = D.rival, n = RIVALS.indexOf(r) + 1, had = prog.d.rivals[r.id] || 0, mine = D.g.players[0].l, theirs = D.g.players[1].l;
  D.shown = true; if (D.won) { prog.beat(r.id, D.stars); saveProgress(); syncProgress(); }
  const S = rivalsNow(), has = S.at(n), next = D.won && rivalAt(n + 1) && n + 1 <= S.open ? n + 1 : 0;
  $('rTitle').textContent = rivalTitle(r, D.won); $('rScore').textContent = rivalScore(mine);
  $('rBody').innerHTML = rivalResult({ rival: r, won: D.won, mine, theirs, had, has, next: next ? rivalAt(next) : null });
  $('rShare').classList.add('hide'); $('rCopy').classList.add('hide');
  resultNext('rival', next, next && `Play ${rivalAt(next).name}`);
  if (D.won && !had) cg.happytime();
  open('result'); portalBreak();
}
const APP_CREDIT = 'Laid out from the real ones. Map data © OpenStreetMap contributors (ODbL), Overture Maps, tiles OpenFreeMap. Terrain: Mapzen/AWS.';
function renderPanel() {
  newDay(); appInfo();
  crew.renderCard();
  const played = playedDays(), st = streak(played, daily.key);
  const prev = played[daily.key], best = (stats.daily[daily.key] || {}).score || 0;
  const dp = dailyAt();
  $('circuitCard').innerHTML = cardHTML(circuitNow(), (n) => prog.d.circuit[n]);
  $('rivalCard').innerHTML = rivalCard(rivalsNow()); $('gapCard').innerHTML = gapCard(gapsNow()); $('tourCard').innerHTML = tourCard(tourNow()); $('overCard').innerHTML = overCard(overNow()); $('openCard').innerHTML = openCard(openNow(), finalIs()); soon(() => { magazine().then((D) => D.card()).catch(() => { /* no card, then */ }); betting().then((B) => { $('betCard').innerHTML = B.card(); }).catch(() => {}); });
  $('dailyCard').innerHTML = `
    <h2>Daily #${daily.number}</h2>
    <div class="meta">${esc(dp.name)}${dp.city ? `, ${esc(dp.city)}` : ''} · ${SESSION_SECONDS} s${st ? ` · ${st}-day streak` : ''}</div>
    <ul class="goals">${daily.goals.map((gl) => `<li class="${prev && prev.done[gl.id] ? 'ok' : ''}"><span title="${esc(gl.label)}">${esc(gl.label)}</span></li>`).join('')}</ul>
    ${best ? `<div class="meta" style="margin-top:-4px">Today's best: <b>${fmt(best)}</b></div>` : ''}${weekHTML(played, daily.key)}
    <button class="btn go" id="playDaily" style="width:100%">${prev ? 'Play again' : 'Play the daily'}</button>`;
  $('playDaily').onclick = playDaily;
  // featured parks, grouped by region (open the region you last used)
  const openR = store.get('openRegion', REGIONS[0]);
  const realBtn = (f) => {
    const v = stats.visited[f.id], best = stats.best[f.id], k = packed(f.id) ? ['mapped', 'Real layout'] : v && v.quality ? [v.quality, QUALITY[v.quality].label] : null;
    return `<button class="spot" data-id="${f.id}"><h3>${esc(f.name)}</h3>${k ? `<span class="q q-${k[0]}">${k[1]}</span>` : ''}<p>${esc(f.city)}${best ? ` · best ${fmt(best)}` : ''}</p></button>`;
  };
  $('spotList').innerHTML = REGIONS.map((r) => {
    const list = FEATURED.filter((f) => f.region === r);
    return `<details class="reg" data-r="${esc(r)}"${r === openR ? ' open' : ''}><summary>${esc(r)} <span>${list.length}</span></summary><div class="regl">${list.map(realBtn).join('')}</div></details>`;
  }).join('');
  // special maps and the rest of Kickline City: hand-built, original, work offline
  const cityList = [...MADE, ...buildSpots()];
  const cityBtn = (c) => {
    const best = stats.best[c.id];
    return `<button class="spot${PORTAL ? '' : ' thumb'}" data-city="${esc(c.id)}">${PORTAL ? '' : `<img src="${picURL(c.id)}" alt="" loading="lazy" decoding="async">`}<h3>${esc(c.name)}</h3><span class="q q-generated">${esc(c.kind)}</span><p>${esc(blurbFor(c.blurb, CTL))}${best ? ` · best ${fmt(best)}` : ''}</p></button>`;
  };
  if (home) {
    const c = stopAt(circuitNow().next), r = rivalAt(rivalsNow().next), o = overNow(), G = gapsNow();
    home.draw({ real: FEATURED.filter((f) => packed(f.id)), city: cityList, best: stats.best, been: prog.d.parks, stamp: tourNow().day, last: store.get('last', ''), day: Math.floor(Date.now() / 86400000), text: (b) => blurbFor(b, CTL), credit: APP_CREDIT, foot: appFoot,
      next: { dailyCard: daily.spotId, circuitCard: c && c.spotId, rivalCard: r && r.map, tourCard: (tourNow().next || {}).id, overCard: o.next || o.where, openCard: openNow().offer, gapCard: GAP_MAPS.find((m) => G.at(m).length < GAPS[m].length) } });
  } else $('specialList').innerHTML = `<div class="cts">${cityList.filter((c) => c.special).concat(cityList.filter((c) => !c.special)).map(cityBtn).join('')}</div>`;
  storyCard(); drawSaver(); builtList();
  document.querySelectorAll('[data-city]').forEach((b) => { b.onclick = () => { g.hunt = null; openCity(b.dataset.city); }; });
  document.querySelectorAll('details.reg').forEach((d) => d.addEventListener('toggle', () => { if (d.open) store.set('openRegion', d.dataset.r); }));
  document.querySelectorAll('.spot[data-id], .hero[data-id]').forEach((b) => {
    b.onclick = () => { g.hunt = null; return (b.dataset.id === 'city' ? openCity() : globe.ok ? globe.showPark({ ...featured(b.dataset.id), featured: true }) : skatePlace(trip(featured(b.dataset.id)), 'free')); };
  });
}

function showGlobe() {
  stopReplay(); replays.clear(); street.clear(); takes.at(level); hideRiderPop();
  const played = g.view === 'play' && g.recap && performance.now() - g.recap.t0 > 60000;
  if (g.view === 'play') { recap(); saveBest(); }
  if (story) story.leave();
  crew.leave(true); crew.departed();
  if (tut) { tut = null; renderTut(); }
  tipOff();
  duelOff(); g.view = 'globe'; g.mode = 'free'; appPlaying(false);
  $('map').classList.remove('hide'); $('hud').classList.add('hide'); $('touch').classList.add('hide'); $('loading').classList.add('hide');
  $('globe').classList.remove('hide'); $('space').classList.remove('hide'); space.set(space.view);
  renderPanel();
  setHash('');
  credit();
  sound.idle();
  if (played) portalBreak();
  const back = level;
  globeUp().then(() => {
    if (g.view !== 'globe') return;
    globe.resize();
    passport();
    if (back && back.lat !== undefined) globe.fly(back.lat, back.lon, 16.5);
  });
}
// a one-line summary when you leave a park after a real session
function recap() {
  const R = g.recap; if (!R || g.mode !== 'free') return;
  const secs = (performance.now() - R.t0) / 1000; if (secs < 30) return;
  const parts = [`${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')} at ${R.name}`];
  if (combo.bestCombo) parts.push(`best line ${fmt(combo.bestCombo.value)}`);
  const xp = prog.xp - R.xp; if (xp > 0) parts.push(`+${fmt(xp)} XP`);
  const st = prog.stat('stars') - R.stars; if (st > 0) parts.push(`+${st} ★`);
  const el = $('recapCard'); el.innerHTML = `<b>Last session</b> ${esc(parts.join(' · '))}`; el.classList.remove('hide');
  // then where that leaves you on this park's board ("3rd of 10 on the park board · 501 to pass Bo")
  const pk = parkKeyNow(), b = crew.b, t0 = R.t0;
  if (!pk || !b || !b.parkBoard) return;
  (async () => {
    if (lineQ.has(pk, lineUser())) { lineT = 0; await flushLines(); }
    const r = parkRank(await b.parkBoard(pk), (b.localLines ? b.localLines()[pk] : 0) || 0);
    if (r && g.recap && g.recap.t0 === t0) el.innerHTML += `<span class="rank${r.rank === 1 ? ' top' : ''}"> · ${esc(r.text)}</span>`;
  })().catch(() => {});
}
// parks you've skated: gold on the globe, stars on the featured pins and in the park popup
function passport() { globe.setVisited(prog.d.parks, (k) => prog.starsAt(k).length); }
globe.parkInfo = (p) => {
  const k = p.id;
  if (!k || !prog.d.parks.includes(k)) return '';
  const n = prog.starsAt(k).length, best = (crew.b && crew.b.localLines ? crew.b.localLines()[k] : 0) || 0;
  return `<p class="pp">You've skated here · <b>${'★'.repeat(n)}${'☆'.repeat(3 - n)}</b>${best ? ` · best line ${fmt(best)}` : ''}</p>`;
};
setTimeout(passport, 4000);

$('search').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = $('q').value.trim();
  if (q) globe.search(q);
});

// ---------------- loading real places ----------------
// A featured park, pointed at its OpenStreetMap park once the index has snapped it.
const trip = (f) => (f.osmId ? { ...f, id: f.osmId, osm: true, featuredId: f.id, featured: true } : { ...f, featuredId: f.id, featured: true });
// what you are on your way to, in a picture (the portal build has none)
function loadPic(id) { const has = !PORTAL && hasPic(id); $('loading').classList.toggle('pic', has); if (has) for (const i of $('loading').querySelectorAll('img')) i.src = picURL(id); }
async function skatePlace(p, mode) {
  opened = { again: () => skatePlace(p, mode) };
  if (g.loadCtrl) g.loadCtrl.abort();
  const ctrl = new AbortController(); g.loadCtrl = ctrl;
  globe.quiet();                                     // no fly-in drawing tiles behind the loading screen
  loadPic(p.featuredId || p.id); $('loading').classList.remove('hide');
  $('lTitle').textContent = p.name || 'Street spot';
  $('lStep').textContent = 'Starting';
  $('lBar').style.width = '5%';
  let k = 0;
  const steps = ['Finding the park in OpenStreetMap', 'Loading buildings and mapped features', 'Shaping the ground', 'Satellite imagery', 'Building the neighbourhood'];
  const progress = (t) => {
    $('lStep').textContent = t + '…';
    const i = steps.findIndex((x) => t.startsWith(x)); if (i >= 0) k = Math.max(k, i);
    const m = /(\d+)%/.exec(t);
    $('lBar').style.width = (8 + (k / steps.length) * 80 + (m ? Number(m[1]) * 0.16 : 0)) + '%';
  };
  try {
    const lite = coarse || tier(settings, 'ground') === 'low', fromPack = APP ? import('./packs.js').then((m) => m.loadPack(p.featuredId, { signal: ctrl.signal })).then((k) => { if (!k) throw new Error('not in the app'); return k; }) : null;
    let drawn; const firstFrame = new Promise((r) => { drawn = r; });
    scene.warm();
    const lv = await loadPlace({ id: p.osm ? p.id : null, name: p.name, lat: p.lat, lon: p.lon }, {
      signal: ctrl.signal, progress, ...placeOpts(), surroundR: lite ? 800 : 1300,
      treesAfter: firstFrame,                        // photo-read trees after the first frame, not before it
      pack: fromPack,                                // (the app's real parks: the map, the heights and a painted ground out of a file, no signal needed: packs.js)
      bake: p.featuredId || null,                    // featured parks load their baked map data, no Overpass
    });
    if (ctrl.signal.aborted) return;
    const fid = p.featuredId || (featured(p.id) ? p.id : null);
    const key = fid || lv.osmId || `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`;
    prog.visit(key);
    level = { world: lv.world, spot: lv.spot, geo: { treeMix: treeMix(lv.lat, lv.lon), verge: lv.verge, pave: paveOf(lv.lat, lv.lon), plates: platesOf(lv.lat, lv.lon), busPaint: busPaint(lv.lat, lv.lon, regionOf(lv.lat, lv.lon) === 'na'), imagery: lv.imagery, surround: lv.surround, buildings: lv.buildings, sites: lv.sites, open: lv.open, trees: lv.trees, greens: lv.greens, squares: lv.squares, carparks: lv.carparks, pitches: lv.pitches, poly: lv.poly, beds: lv.beds, tone: lv.tone, streets: lv.streets, stairs: lv.stairs, rot: lv.frame.rot, frame: lv.frame, roads: lv.roads, gores: lv.gores, middles: lv.middles, bridges: lv.bridges, rails: lv.rails, junctions: lv.junctions, lamps: lv.lamps, trains: lv.trains, sconces: lv.sconces, floods: lv.floods, cars: lv.cars, traffic: lv.traffic, furniture: lv.furniture, nameplates: { ...lv.nameplates, after: lv.signs.length }, dressing: lv.dressing, region: regionOf(lv.lat, lv.lon), left: drivesLeft(lv.lat, lv.lon), climate: climateOf(lv.lat, lv.lon) }, quality: lv.quality, notes: lv.notes, name: lv.name || p.name, key, lat: lv.lat, lon: lv.lon, city: p.city };
    level.spot.name = p.featured || p.improvised ? p.name : level.name;
    // a baked photo names its own source (USGS NAIP, a national mapping agency...)
    if (fromPack) level.geo.pack = await fromPack;
    $('attrib').innerHTML = attributionHTML() + (lv.imagery && lv.imagery.baked ? ' · ' + esc(photoCredit(lv.imagery.baked.attribution)) : '');
    if (fid) { stats.visited[fid] = { quality: lv.quality }; store.set('stats', stats); }
    $('lStep').textContent = 'Pouring concrete…'; $('lBar').style.width = '96%';
    await new Promise((r) => setTimeout(r, 30));
    useSigns(lv.signs, afterwards(firstFrame), lv.nameplates.names);      // the real shops' names, painted a few at a time once you are in
    scene.setLevel(level);
    await new Promise((r) => setTimeout(r));         // (building the park and its shaders are two waits, not one long one)
    if (ctrl.signal.aborted) return;
    await scene.prepare();                           // shaders compile behind the loading screen
    if (ctrl.signal.aborted) return;
    startSpot(level.spot, mode);
    g.onDrawn = drawn; const into = level; firstFrame.then(() => new Promise((r) => setTimeout(r, 900))).then(() => level === into && scene.setBoard(into)).catch(() => {});      // (the board with the park's name, once you are in)
    crew.arrived({ key: level.key, name: level.spot.name || level.name, lat: level.lat, lon: level.lon, id: p.id, osm: p.osm, featuredId: fid || undefined, city: p.city, improvised: p.improvised }, mode);
    sw.check(6000);                                  // look for a game update once the park is up
    // started on the quick photo, or the photo-read trees were left for after the first frame: they
    // come in when they land, after the sharp photo if this was the quick one
    if (lv.later) {
      const mine = level, quickCanvas = lv.imagery.canvas;
      if (lv.sharpP) lv.sharpP.then((photo) => { if (!photo || level !== mine || ctrl.signal.aborted) return; mine.geo.imagery = photo; scene.sharpen(quickCanvas, photo.canvas); });
      lv.later.then((L) => {
        if (!L || level !== mine || ctrl.signal.aborted) return;
        scene.addTrees(L.trees);
        mine.geo.trees = (mine.geo.trees || []).concat(L.trees);
      });
    }
    // the neighbourhood arrives after you've started skating
    if (!lv.surroundP) { level.geo.settled = true; if (lv.surround) { farHills(level, lv.surround, ctrl.signal); layBeach(level, lv.surround); } }
    if (lv.surroundP) {
      const mine = level;
      lv.surroundP.then((S) => { mine.geo.settled = true; if (S && level === mine && !ctrl.signal.aborted) { mine.geo.surround = S; if (S.water) { floodWorld(mine.world, S.water); thinPiers(mine, S.water); } scene.addSurround(S); farHills(mine, S, ctrl.signal); layBeach(mine, S); } });
    }
  } catch (e) {
    if (ctrl.signal.aborted) return;
    console.error('Kickline: could not load', p && p.name, e && e.stack || e);
    $('lStep').textContent = 'Could not load this place (' + (e.message || 'network') + '). Try again, or pick another park.';
    globeUp();
    return;
  }
  $('loading').classList.add('hide');
}
$('lCancel').onclick = () => { if (g.loadCtrl) g.loadCtrl.abort(); $('loading').classList.add('hide'); if (g.view !== 'play') globeUp(); };

// The tall buildings round the hand-picked park you are at, if it is one (landmarks.js): a small file of its own
async function loadTall(F, signal) {
  const f = pinnedNear(F); if (!f) return null;
  try { if ((await import('./landmarks.js')).LOW.has(f.id)) return null; const r = await fetch(new URL(`../data/skylines/${f.id}.json`, import.meta.url), { signal }); const blocks = r.ok ? await r.json() : null; return Array.isArray(blocks) && blocks.length ? { from: f, blocks } : null; } catch { return null; }
}
// The hills and mountains round a real place (hills.js), last of all: nothing waits for them
async function farHills(mine, S, signal) {
  const F = mine.geo.frame; if (!F) return; const tall = loadTall(F, signal), marks = async (grids) => { const T = await tall; if (level === mine && !signal.aborted) await scene.addLandmarks(S, F, grids, T).catch((e) => console.warn('landmarks', e)); };
  if (!S.land) return marks([]); const far = mine.geo.pack ? HEIGHTS.slice(1).map((_, i) => mine.geo.pack.land(i + 1, F)) : await Promise.all(HEIGHTS.slice(1).map((l) => loadLand(F, l.R, { ...l, signal }).catch(() => null)));
  if (level === mine && !signal.aborted) await scene.addHills(S, far, new Date().getMonth() + 1).catch((e) => console.warn('hills', e));
  await marks(far);
}

// (a town of its own, made.js, takes a moment: then this returns a promise)
// For work nobody waits for: after `first`, in a tenth of each frame's time (so a slow machine gets it done as well)
function afterwards(first) {
  let till = 0, last = 0;
  return async () => {
    if (first) { await first; first = null; }
    if (performance.now() < till) return;
    const at = await new Promise((r) => requestAnimationFrame(r)); till = performance.now() + Math.min(60, last ? (at - last) / 10 : 1); last = at;
  };
}
function openCity(spotId = 'harbor-plaza', mode = 'free') {
  const town = madePlace(spotId); if (town) return openMade(town, mode);
  if (g.loadCtrl) g.loadCtrl.abort();
  opened = { again: () => openCity(level.spot.id, mode) };
  sw.check(6000);
  if (!city) city = { ...createCity(), quality: 'generated', notes: ['Hand-built fictional spots'], name: 'Kickline City', key: 'city' };
  level = city;
  prog.visit('city:' + spotId); ownSigns();
  scene.setLevel(level);
  const sp = city.world.spot(spotId) || city.world.spots[0];
  startSpot(sp, mode);
  crew.arrived({ key: 'city:' + sp.id, name: sp.name, lat: 0, lon: 0, spot: sp.id }, mode);
}
const byHand = () => level.key === 'city' || !!level.made;       // (not a real place: a name to go by, no spot on the globe)
async function openMade(town, mode) {
  opened = { again: () => openMade(town, mode) };
  if (g.loadCtrl) g.loadCtrl.abort();
  const ctrl = new AbortController(), off = () => ctrl.signal.aborted, turn = (ms = 30) => new Promise((r) => setTimeout(r, ms)); g.loadCtrl = ctrl;
  globe.quiet();
  const say = (t, w) => { $('lStep').textContent = t; $('lBar').style.width = w + '%'; };
  loadPic(town.id); $('loading').classList.remove('hide'); $('lTitle').textContent = town.name; say('Laying out the streets…', 12);
  try {
    const build = await town.load(); await turn(); if (off()) return;
    const lite = coarse || tier(settings, 'ground') === 'low', lv = build({ far: lite ? 800 : undefined, canvas: (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }) });
    const key = 'city:' + town.id, { world, spot, frame, lat, lon, ...geo } = lv; prog.visit(key);
    const next = { world, spot, made: town.id, name: town.name, key, quality: 'generated', notes: lv.notes, geo: { ...geo, rot: 0, treeMix: treeMix(frame.lat0, frame.lon0), climate: climateOf(frame.lat0, frame.lon0), region: regionOf(frame.lat0, frame.lon0), settled: true, made: true } };
    say('Pouring concrete…', 70); await turn();
    let drawn; useSigns(lv.signs, afterwards(new Promise((r) => { drawn = r; })), lv.nameplates.names); level = next; scene.setLevel(level); say(town.last || 'Letting the fog in…', 92);      // (in one go: the game goes on behind the loading screen)
    await scene.prepare(); if (off()) return;
    startSpot(level.spot, mode); g.onDrawn = drawn;
    crew.arrived({ key, name: town.name, lat: 0, lon: 0, spot: town.id }, mode); sw.check(6000);
  } catch (e) {
    if (off()) return; console.error('Kickline: could not load', town.name, e && e.stack || e);
    $('lStep').textContent = 'Could not open this map (' + (e.message || 'error') + '). Try again, or pick another.'; globeUp(); return;
  }
  $('loading').classList.add('hide');
}
// a party member goes where the leader went
function followParty(pl) {
  closeAll();
  if (tut) { tut = null; renderTut(); }
  if (pl.spot) return openCity(pl.spot, 'free');
  const f = pl.featuredId && featured(pl.featuredId);
  return skatePlace({ id: pl.id, osm: pl.osm, name: pl.name, lat: pl.lat, lon: pl.lon, city: pl.city, improvised: pl.improvised, ...(f ? { featuredId: f.id, featured: true } : {}) }, 'free');
}

// ---------------- play ----------------
function startSpot(sp, mode) {
  saveBest();
  if (story && story.on) story.leave();
  stopReplay(); replays.clear(); street.clear(); if (takes.at(level)) shelved = fromBefore(level); liner.stop(); liner.tape.clear(); bestHere = 0; $('clipChip').classList.add('hide');
  if (g.hunt && (mode !== 'free' || (g.hunt.tour ? byHand() || g.hunt.tour !== level.key || !tourHere() : g.hunt.map !== sp.id))) g.hunt = null; const hunt = g.hunt;
  if (hunt && hunt.tour) { const T = tourHere(); hunt.line = T.line(hunt.L.line); hunt.from = T.from(hunt.L.from); }
  if (hunt) sp = { ...sp, start: hunt.from };
  level.spot = sp;
  g.mode = mode;
  if (!s) s = createSkater(level.world, sp.start);
  placeSkater(level.world, s, sp.start);
  chase.reset(sp.start.yaw);
  if (watch.on) endWatch();                         // a new spot: back to riding
  hideRiderPop();
  combo.reset();
  g.line = { next: 0, t: 0, running: false, done: !sp.gates.length, off: false };
  g.sessionT = 0; g.check = null; g.live = null;
  if (mode !== 'daily') g.stop = 0;
  const stop = g.stop ? stopAt(g.stop) : null, got = stop ? prog.d.circuit[stop.stop] || [] : [];
  g.daily = mode === 'daily' ? { ch: stop || daily, stop, had: got.length, done: Object.fromEntries(got.map((id) => [id, true])), t: SESSION_SECONDS, over: false } : null;
  g.over = mode === 'over' ? { run: new Overtime(), had: prog.d.overtime[placeKey()] || 0 } : null; if (mode === 'open') { if (g.open && g.open.id === placeKey() && !g.open.done && g.open.run.over) g.open.next(); else g.open = g.finale && finalAt(g.finale) === level.key ? new Final(g.finale, prog.d.opens) : new Open(placeKey()); if (!g.open.month) g.finale = ''; g.open.cls = g.open.lines = g.open.mini = null; } else g.open = null;
  $('timer').className = 'num'; $('otPop').className = ''; $('hCenter').classList.toggle('ot', !!g.over || !!g.open);
  g.recap = { t0: performance.now(), xp: prog.xp, stars: prog.stat('stars'), name: sp.name || level.name };
  g.park = null;
  if (mode === 'free') {
    const pk = level.key === 'city' ? 'city:' + sp.id : level.key; if (home) store.set('last', pk.replace(/^city:/, ''));
    const ch = parkGoals(pk, sp.target || 6000, level.key === 'city' ? sp.id : pk);
    const done = {}; for (const id of prog.starsAt(pk)) done[id] = true;
    g.park = { key: pk, ch, done };
  }
  scene.setGates(sp.id, mode === 'free' && !hunt ? 0 : 999); scene.setGap(hunt ? hunt.marks(hunt.line) : null); startDuel(sp);
  const q = level.quality;
  $('hMode').innerHTML = mode === 'daily' ? (stop ? `Circuit · stop ${stop.stop}` : `Daily #${g.daily.ch.number}`) : hunt && hunt.tour ? `World Tour · ${tourNow().got} of ${tourNow().total} stamps` : hunt ? `Gap hunt · ${gapsNow().at(sp.id).length} found here` : mode === 'duel' ? `S.K.A.T.E. · ${esc(g.rival.name)}` : mode === 'over' ? 'Overtime' : mode === 'open' ? g.open.title : byHand() ? `<span class="q q-${q}">${esc(sp.kind || 'Kickline City')}</span>` : `<span class="q q-${q}">${esc(QUALITY[q].label)}</span>`;
  $('hSpot').textContent = byHand() ? sp.name : level.spot.name;
  $('hNotes').textContent = byHand() ? blurbFor(sp.blurb, CTL) : (level.notes || []).join(' · ');
  drawLearn();
  $('dgoals').classList.toggle('hide', !g.daily && !g.park && !g.over && !g.open);
  goalCard.start(performance.now());
  renderGoals();
  toolSheet(false);
  $('feed').innerHTML = '';
  g.view = 'play'; appPlaying(true); river.open(mode === 'free' ? level : null);
  $('map').classList.add('hide'); $('globe').classList.add('hide'); $('space').classList.add('hide'); $('hud').classList.remove('hide'); $('loading').classList.add('hide');
  $('touch').classList.toggle('hide', !isTouch); if (padRoom) padRoom.lay();
  chase.reset(); edges.clear(); stepClock.reset(); prevPose = stillView = null;
  sound.wake(settings.sound);
  setHash(stop ? 'stop-' + stop.stop : mode === 'duel' ? 'vs-' + g.rival.id : mode === 'over' && OVER_MAPS.includes(placeKey()) ? 'overtime-' + placeKey() : mode === 'open' ? (g.open.month ? 'final' : 'open-' + placeKey()) : mode === 'daily' || mode === 'story' ? mode : byHand() ? sp.id : featured(level.key) ? level.key : '');
  if (mode === 'duel') toast('Your set: land any trick', 'good', 2600); else if (mode === 'over') toast('Every trick winds the clock up. New ones are worth the most', 'good', 3200); else if (mode === 'open') toast(`${g.open.month ? `${g.open.title} · ` : ''}Run ${g.open.n + 1} of ${RUNS} · ${SECS} seconds`, 'good', 2400); else if (hunt) toast(hunt.tour ? `${hunt.q.name}: ${hunt.q.hint.charAt(0).toLowerCase()}${hunt.q.hint.slice(1)}` : said(hunt.q.hint), 'good', 3600); else if (mode !== 'story') toast(mode === 'daily' ? `${SESSION_SECONDS} seconds. Go.` : sp.gates.length ? 'Run the line: hit the beacons' : 'Session on', 'good');
}

function restart() { if (story && story.on) return story.restart(); if (liner.run) return liner.again(); if (river.again()) return; if (duel && !duel.over) return putAt(level.spot.start); if (level) startSpot(level.spot, g.mode); }

function saveBest() {
  if (!level || !level.spot || g.mode === 'daily' || g.mode === 'story' || !combo) return;
  combo.bank();
  const id = byHand() ? level.spot.id : level.key;
  if (combo.score > (stats.best[id] || 0)) { stats.best[id] = combo.score; store.set('stats', stats); }
}

const goalCard = new GoalCard();
function renderGoals(show = true) {
  if (show) goalCard.show(performance.now());
  if (g.over) return overHUD(); if (g.open) return openHUD();
  // a place with something built on it has one more line: the score to beat there
  const t = maker && maker.count && !maker.hidden() ? beatText(maker.target(), fmt) : null, li = t ? `<li class="${t.ok ? 'ok' : ''}" id="spotBeat"><span title="${esc(t.text)}">${esc(t.text)}</span></li>` : '';
  $('hMini').innerHTML = (g.daily ? goalLine({ kind: 'daily', done: Object.keys(g.daily.done).length, total: g.daily.ch.goals.length })
    : g.park ? goalLine({ kind: 'stars', done: Object.keys(g.park.done).length, total: 3 }) : '').replace(/★+/, '<i>$&</i>') + (bets && bets.on ? ` · Bet: ${bets.tries}` : t && t.short ? ` ${esc(t.short)}` : '');
  if (g.daily) { $('dgoals').innerHTML = g.daily.ch.goals.map((gl) => `<li class="${g.daily.done[gl.id] ? 'ok' : ''}"><span title="${esc(gl.label)}">${esc(gl.label)}</span></li>`).join(''); return; }
  if (!g.park) return;
  const n = Object.keys(g.park.done).length, tq = tourHere(), day = tq && tourNow().day(tq.q.id), stamp = tq ? `<li class="${day ? 'ok' : ''}" id="tourGoal"><span title="${tq.q.hint}">Stamp: ${tq.q.hint.charAt(0).toLowerCase()}${tq.q.hint.slice(1)}</span></li>` : '';
  $('dgoals').innerHTML = `<li class="stars-h">Park stars ${'★'.repeat(n)}${'☆'.repeat(3 - n)}</li>` + g.park.ch.goals.map((gl) => `<li class="star ${g.park.done[gl.id] ? 'ok' : ''}"><span title="${esc(gl.label)}">${esc(gl.label)}</span></li>`).join('') + stamp + (bets && bets.on ? `<li id="betGoal"><span title="${esc(bets.text)}">${esc(bets.text)}</span></li>` : '') + li;
}
// park goals (free skate): each goal is a star, kept forever
function parkGoal(ev) {
  const P = g.park; if (!P) return;
  for (const id of checkGoals(P.ch, P.done, ev, combo.score)) {
    if (!prog.star(P.key, id)) continue;
    const n = prog.starsAt(P.key).length;
    toast(n === 3 ? 'All three park stars ★★★' : `Park star ${'★'.repeat(n)}`, 'good'); sound.goal();
    if (n === 3) cg.happytime();
    renderGoals(); saveProgress(); syncProgress();
  }
}

// a goal of the run you are on (the daily, or a stop of the Circuit, where it is a star of yours from then on)
function runGoal(ev) {
  const d = g.daily; if (!d || d.over) return;
  const won = checkGoals(d.ch, d.done, ev, combo.score); if (!won.length) return;
  if (d.stop) { for (const id of won) prog.circuit(d.stop.stop, id); saveProgress(); syncProgress(); }
  renderGoals(); toast(d.stop ? `Circuit star ${'★'.repeat(Object.keys(d.done).length)}` : 'Goal done', 'good'); sound.goal();
}

function endDaily() {
  const d = g.daily; if (!d || d.over) return;
  banked(combo.bank()); runGoal(null);
  d.over = true;
  if (d.stop) return endStop(d);
  const prev = stats.daily[d.ch.key];      // (the day it began on, also when midnight came meanwhile)
  if (!prev && Object.keys(d.done).length) prog.add('dailies');
  stats.daily[d.ch.key] = { score: Math.max(combo.score, prev ? prev.score : 0), done: { ...(prev ? prev.done : {}), ...d.done } };
  store.set('stats', stats); if (prog.day(d.ch.key, d.done)) { saveProgress(); syncProgress(); }
  const played = playedDays(), st = streak(played, d.ch.key);
  const dp = dailyAt(d.ch);
  resultNext('stop', circuitNow().next || 1, 'The Circuit'); $('rShare').classList.remove('hide'); $('rCopy').classList.remove('hide');
  $('rTitle').textContent = `Daily #${d.ch.number} · ${dp.name}`;
  $('rScore').textContent = fmt(combo.score);
  $('rBody').innerHTML = `${goalsHTML(d.ch.goals, d.done)}
    <p style="color:var(--dim);margin:0 0 10px">${combo.bestCombo ? `Best combo: ${esc(combo.bestCombo.label)} (${fmt(combo.bestCombo.value)})` : 'No combos landed this time.'}${prev && prev.score > combo.score ? ` · Today's best stays ${fmt(prev.score)}` : ''}</p>${weekHTML(played, d.ch.key)}`;
  $('rShare').textContent = shareText({ ...d.ch, spotName: dp.name }, { score: combo.score, done: d.done, bestCombo: combo.bestCombo, streak: st, app: APP && !d.ch.shared }) + '\n' + (PORTAL ? linkFor('daily') : 'lostak.github.io/kickline');
  open('result');
  portalBreak();
}
function endStop(d) {
  const n = d.stop.stop, key = 'stop-' + n, best = stats.best[key] || 0, S = circuitNow(), has = S.at(n), next = n + 1 <= S.open && stopAt(n + 1) ? n + 1 : 0;
  if (combo.score > best) { stats.best[key] = combo.score; store.set('stats', stats); }
  $('rTitle').textContent = `Stop ${n} · ${d.stop.spotName}`; $('rScore').textContent = fmt(combo.score);
  $('rBody').innerHTML = `<div class="cbig">${starRow(has)}</div>${goalsHTML(d.ch.goals, d.done)}<p style="color:var(--dim);margin:0 0 10px">${resultText({ had: d.had, has, next })}${best > combo.score ? ` Your best here stays ${fmt(best)}.` : ''}</p>`;
  $('rShare').classList.add('hide'); $('rCopy').classList.add('hide');
  resultNext('stop', next, 'Next stop');
  if (has === 3 && d.had < 3) cg.happytime();
  open('result'); portalBreak();
}

// ---------------- street spots (pocketspots.js): find them, make them yours ----------------
let tour = null;
function tourAt() {
  const list = level.world.pockets; if (!list || g.mode === 'daily' || g.mode === 'duel' || g.mode === 'over' || g.mode === 'open') { tour = null; return; }
  if (!tour || tour.list !== list || tour.prog !== prog) tour = new PocketTour(list, prog);
  const c = tour.at(s.pos.x, s.pos.z); if (!c) return;
  const p = c.here;
  if (!(story && story.on)) $('hSpot').textContent = p ? p.name : level.spot.name;
  if (!p) return;
  const n = prog.stat('pockets'), all = list.length;
  if (c.found) { toast(`Found ${p.name} · ${n} of ${all} street spots`, 'good', 2600); sound.goal(); saveProgress(); syncProgress(); }
  if (prog.d.pockets[p.id] !== 2 && !(story && story.run)) { clearTimeout(tourTip); tourTip = setTimeout(() => { if (tour && tour.here === p && prog.d.pockets[p.id] !== 2) toast(`Make it yours: ${p.goal.label.toLowerCase()}`, '', 3600); }, c.found ? 2700 : 300); }
}
let tourTip = 0;
function owned(p) {
  if (!p) return;
  const n = prog.stat('owned'); toast(`${p.name} is yours · ${n} of ${tour.list.length}`, 'good', 3000); sound.goal(); saveProgress(); syncProgress();
}

// ---------------- events → score ----------------
const flight = new Flight();                          // what you're jumping right now (over.js)
const streetCars = () => (live && live.st ? live.st.cars : cars && cars.cars) || null;
function cleared(ev) {
  for (const t of flight.land(s.pos, level.world, { vert: ev.air && ev.air.vert, popped: !!(ev.air && ev.air.popped), unit: settings.units === 'mph' ? 'ft' : 'm' })) if (addTrick(t, { ground: true })) { prog.over(t.name); if (g.time - learnT > 0.5) toast(`${t.name} +${fmt(t.points)}`, 'good', 1500); }
}
function handle(evs) {
  for (const ev of evs) {
    buzz.event(ev, g.time);
    if (tour && tour.here) owned(tour.event(ev, { rail: s.grind && s.grind.rail, y: s.pos.y }));
    if (tut && tut.event(ev)) tutDone();
    if (firstTip && ev.type === 'land' && ev.air && (ev.air.flips.length || ev.air.grabs.length)) tipOff();
    prog.event(ev);
    if (story && story.on) story.event(ev);
    if (!s.walk) deckWear().event(ev, () => prog.look().deck.id);
    switch (ev.type) {
      case 'pop': sound.pop(); if (!s.walk && !s.grounded && ev.late == null) flight.start(s.pos); break;
      case 'launch': if (!s.walk) flight.start(s.pos); break;
      case 'flip': sound.flick(); break;
      case 'land': fallen.landed(); sound.land(ev.impact, ev.sloppy); chase.kick(ev.impact); if (ev.air && ev.air.popped) crew.note('air', ev.height); addTrick(scoreAir(ev.air, ev.height, ev.perfect ? 'perfect' : ev.sloppy ? 'sloppy' : '')); { const from = flight.on && flight.path[0]; cleared(ev); gapped(from, false); toured(from); } break;
      case 'grindStart': { const from = flight.on && flight.path[0]; flight.stop(); gapped(from, true); }
        if (ev.air && (ev.air.popped || ev.air.flips.length)) addTrick(scoreAir({ ...ev.air, t: 0, endY: s.pos.y }, ev.height), { approach: true });
        if (s.grind && s.grind.rail.id >= 0) crew.onEdge(s.grind.rail); g.live = sided(ev.name, ev.side); sound.grind(true, ev.rail); sound.clack(); break;
      case 'grindEnd': sound.grind(false); g.live = null; if (ev.clean) { addTrick(scoreGrind(sided(ev.name, ev.side), ev.time, ev.pts)); if (ev.on >= 0) combo.onRail(ev.on); } break;
      case 'wallStart': flight.stop();
        if (ev.air && (ev.air.popped || ev.air.flips.length)) addTrick(scoreAir({ ...ev.air, t: 0, endY: s.pos.y }, ev.height), { approach: true });
        g.live = ev.name; sound.clack(); break;
      case 'wallEnd': g.live = null; if (ev.time > 0.15) addTrick(scoreHold(ev.name, ev.time, ev.pts)); break;
      case 'wallPlant': addTrick({ name: ev.name, points: Math.round(ev.pts * (1 + 0.5 * (ev.nth - 1))) }); sound.stall(); chase.kick(3); break;
      case 'plantOff': sound.pop(); break;
      case 'over': addTrick({ name: ev.name, points: ev.pts }); break;
      case 'manualStart': g.live = ev.name; combo.hold = true;
        if (ev.link) sound.clack(); else flatTip(); break;
      case 'pivot': addTrick({ name: ev.name, points: ev.pts }, { once: true }); sound.clack(); break;
      case 'caveman': sound.pop(); break;
      case 'manualEnd': g.live = null; combo.hold = false; if (ev.clean && ev.time > 0.3) addTrick(scoreHold(ev.name, ev.time, ev.pts), ev.flat || ev.link ? { once: true } : undefined); break;
      case 'lipStart': g.live = ev.name; combo.hold = true; sound.stall(); break;
      case 'lipEnd': g.live = null; combo.hold = false; addTrick(scoreHold(ev.name, ev.time, ev.pts)); break;
      case 'revert': addTrick({ name: REVERT.name, points: REVERT.pts }); sound.pop(); break;
      case 'slideStart': g.live = ev.name; sound.scrape(true); break;
      case 'coffinStart': g.live = ev.name; break;
      case 'coffinEnd': g.live = null; if (ev.clean && ev.time > 0.4) addTrick(scoreHold(ev.name, ev.time, ev.pts), { ground: true }); break;
      case 'slideEnd': g.live = null; sound.scrape(false); if (ev.clean) addTrick(scoreHold(ev.name, ev.time, ev.pts), { ground: true }); break;
      case 'pump': sound.pump(); break;
      case 'hill': addTrick({ name: ev.name, points: ev.pts }); prog.best('hillDrop', Math.round(ev.drop * 10) / 10); prog.best('hillTop', Math.round(ev.top * 36) / 10); toast(`Hill Bomb · ${distText(ev.drop)} down, ${speedText(ev.top)} · +${fmt(ev.pts)}`, 'good', 2600); break;
      case 'push': sound.push(); break;
      case 'edge': sound.edge(); toast(msg('edge', CTL)); break;
      case 'bail': {
        flight.stop();
        crew.note('slam', ev.speed); skated('miss', '', { tried: ev.tried });
        sound.bail(); chase.kick(ev.speed || 0, true); g.live = null; combo.hold = false; sound.grind(false);
        const lost = combo.bail(); if (g.open) g.open.run.fall(); if (judged) judged.fall(); if (bets) bets.fell(lost ? lost.label.split(' + ') : [], ev.tried);
        const tip = fallen.fell(ev.why ? ev.why.kind : '', g.time) && tipFor(ev.why); if (tip) store.set('fallTips', fallen.seen);
        toast(`${sayFall(ev.reason, ev.why, { speed: speedText, dist: distText })}${lost && lost.value ? ` · −${fmt(lost.value)}` : ''}`, 'bad slam', tip ? 3200 : 1800, tip ? msg(tip[0], CTL, tip[1]) : '');
        break;
      }
    }
  }
}

// a game of S.K.A.T.E.: against a rival, or the party's
const skated = (kind, name, o) => (duel ? duel.skate(kind, name, o) : crew.skate(kind, name, o));
let landT = 0;
function landTag(kind) {
  const el = $('landTag');
  el.textContent = kind === 'perfect' ? 'Perfect landing +15%' : 'Sloppy landing −15%';
  el.className = `show ${kind}`;
  clearTimeout(landT); landT = setTimeout(() => { el.className = kind; }, 900);
}
function addTrick(t, opts) {
  if (!t) return;
  const added = combo.add(t, opts); if (added) sheet.push(g.time, { name: t.name, points: added.points });
  if (!(opts && opts.ground)) { skated('land', t.name, opts); if (added && !opts?.once) crew.land(t.name, s.pos); }
  if (t.landing) landTag(t.landing);
  const fresh = prog.learn(t.name); if (taught(t.name, fresh)) { learnT = g.time; renderKeys(); } else learned(fresh);
  runGoal({ kind: 'trick', name: t.name, spin: t.spin }); if (g.over && added) { const w = g.over.run.trick(t.name, added.points); if (w) overPop(w.secs, w.saved); } if (g.open && added) { g.open.run.trick(added, s.pos.x, s.pos.z); wowed(added.points); } if (added) judgedTick(0); if (judged && added) { judged.trick(added, s.pos.x, s.pos.z); if (judged.run) crew.hold(judged.run.score, true); }
  parkGoal({ kind: 'trick', name: t.name, spin: t.spin });
  if (story && story.on) story.trick(t);
  return added;
}

// the first time you land a trick it is ticked off in the trick book
let learnT = -9;
function learned(names) {
  if (!names.length || (tut && !tut.done)) return;
  learnT = g.time;
  if (!(story && story.run)) toast(`New trick: ${names.join(' and ')} · ${prog.stat('book')} of ${bookNames().length}`, 'good', 2000);
  renderKeys();
}

function banked(res) {
  if (!res) return;
  const first = sheet.line(); sheet.push(g.time, { bank: res.value }); if (first && !(story && story.on)) takes.bank(g.time, { value: res.value, names: first.names, first: first.t });
  sound.bank();
  if (locals && locals.out) { const n = locals.cheer(res.value, s.pos, trainClock()); if (n) sound.tails(n); }
  crew.bank(res); if (bets) bets.bank(res);
  prog.combo(res.value, { label: res.label, count: res.count, park: level && (level.spot ? level.spot.name : level.name) });
  const f = $('feed');
  f.insertAdjacentHTML('afterbegin', `<div><b>+${fmt(res.value)}</b> ${esc(res.label)}${res.mult > 1 ? ` ×${res.mult}` : ''}</div>`);
  while (f.children.length > 4) f.lastChild.remove();
  runGoal({ kind: 'bank', count: res.count }); if (g.over) overPop(g.over.run.bank(res.count)); if (g.open) wowed(res.value, true);
  parkGoal({ kind: 'bank', count: res.count });
  noteLine(res); river.bank(res.value); maker.landed(res.value); liner.bank(res);
  if (tour) owned(tour.bank(res));
  if (story && story.on) story.bank(res);
  if (res.mult >= 3) toast(`+${fmt(res.value)}`, 'good');
  if (res.mult >= 3 && worthIt(res.value)) offerReplay(); if (first) magazine().then((D) => D.landed(first.t)).catch(() => { /* not this time */ });
}

// ---------------- lines ----------------
function updateLine(dt) {
  const sp = level.spot, L = g.line;
  if (g.mode !== 'free' || !sp || !sp.gates.length || L.done || L.off) return;
  if (!L.running && Math.hypot(s.vel.x, s.vel.z) > 1.5) L.running = true;
  if (L.running) L.t += dt;
  const gt = sp.gates[L.next];
  const gy = gt[2] !== undefined ? gt[2] : level.world.height(gt[0], gt[1]) + 1.6;
  if (Math.hypot(s.pos.x - gt[0], s.pos.z - gt[1]) < 2.8 && Math.abs(s.pos.y + 1 - gy) < 4) {
    L.next++;
    sound.gate();
    scene.setGates(sp.id, L.next);
    if (L.next >= sp.gates.length) {
      L.done = true;
      const id = byHand() ? sp.id : level.key;
      const best = stats.lines[id];
      if (!best || L.t < best) { stats.lines[id] = L.t; store.set('stats', stats); }
      toast(`Line done ${clock(L.t)}${!best || L.t < best ? ' · new best' : ` · best ${clock(best)}`}`, 'good');
      sound.goal();
    }
  }
}

// ---------------- input ----------------
// Ride: WASD or arrows. Ollie: Space. Tricks: J flip · K grab/manual · L shove · I special/lip.
const keys = new Set();
const edges = new PressQueue();
const replays = new ReplayBuffer(), film = new FilmCam(), street = new StreetTape(), takes = new Takes();   // instant replay (replay.js), and the lines kept for your part (part.js)
const chase = new ChaseCam(), poseSm = new PoseSmoother();
const dirOrder = [];
const DIR_OF = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
const TRICK_OF = { KeyJ: 'flip', KeyK: 'grab', KeyL: 'shove', KeyI: 'special' };
const tState = { steer: 0, push: false, brake: false, ollie: false, grab: false, special: false, slide: false, dir: 'n', diag: null };
function refreshData() {
  // F5 / Ctrl+R: refresh what is on screen in place, never a full reload that drops your session
  if (!$('board').classList.contains('hide')) openBoard();
  else if (!$('locker').classList.contains('hide')) openLocker();
  else if (!$('crew').classList.contains('hide')) crew.open();
  else if (g.view === 'globe') { renderPanel(); passport(); }
  toast('Refreshed');
}
// ---------------- off the board (walk.js) ----------------
// E (or WALK on touch): step off and walk with the board under your arm, E again to ride from there
let walkUI = false;
function toggleWalk() {
  if (g.view !== 'play' || !s || !level || g.replay || anyModal()) return;
  if (s.walk) { const up = s.walk.air; if (endWalk(level.world, s)) { if (up) handle([{ type: 'caveman' }]); else chase.kick(0.6); } return; }
  if (!canStepOff(s)) { toast(s.grounded ? 'Finish the trick first' : 'Land first, then step off'); return; }
  startWalk(level.world, s);
  if (!store.get('walkHint', false)) { store.set('walkHint', true); toast(msg('walkHint', CTL), 'good', 3500); }
}
function setWalkUI(on) {
  walkUI = on;
  document.body.classList.toggle('onfoot', on);
  for (const b of document.querySelectorAll('#tbtns [data-walk]')) b.textContent = on ? b.dataset.walk : b.dataset.ride;
}
// In a manual the trick buttons do other things (flatland.js), so on a phone they say so while it lasts
let flatUI = false;
function setFlatUI(on) {
  flatUI = on;
  for (const b of document.querySelectorAll('#tbtns [data-flat]')) { if (!b.dataset.name) b.dataset.name = b.textContent; b.textContent = on ? b.dataset.flat : b.dataset.name; }
}
// the same for the two down by the ground (lowdown.js): in a slide GRAB is a HAND on it, in a tuck SPECIAL lies you DOWN
let lowUI = '';
function setLowUI(on) {
  if (flatUI) on = ''; if (on === lowUI) return; lowUI = on;
  for (const [k, w, plain, at] of [['grab', 'HAND', 'GRAB', 's'], ['special', 'DOWN', 'SPECIAL', 't']]) if (!(flatUI && k === 'special')) document.querySelector(`#tbtns [data-k=${k}]`).textContent = on === at ? w : plain;
}
// ...and the first few times, what they do
// on a hill (hill.js): the line waits for the bottom; what to do about the speed, the first few times and when it shakes
const distText = (m) => (settings.units === 'mph' ? `${Math.round(m * 3.281)} ft` : `${Math.round(m)} m`), speedText = (v) => (settings.units === 'mph' ? `${Math.round(v * 2.237)} mph` : `${Math.round(v * 3.6)} km/h`);
const bombing = () => !!(s.hill && s.hill.drop > 2);
let shaking = false;
function hillTick() {
  const h = s.hill, on = !!h && h.wob > HILL.warn;
  if (on !== shaking) { shaking = on; if (on) { toast(msg('wobble', CTL), 'bad', 1600); sound.stall(); } }
  if (bombing() && !h.told) { h.told = true; const n = store.get('hillTip', 0); if (n < 3 && !(tut && !tut.done) && !(story && story.run)) { store.set('hillTip', n + 1); toast(msg('hillTip', CTL), 'good', 3600); } }
}
function flatTip() {
  const n = store.get('flatTip', 0); if (n >= 3 || (tut && !tut.done) || (story && story.run)) return;
  store.set('flatTip', n + 1); toast(msg('flatTip', CTL), 'good', 3600);
}
function focusSearch() {
  closeAll();
  const q = $('q'); q.focus(); q.select();
}
addEventListener('keydown', (e) => {
  const r = route(e, { view: g.view, modal: anyModal() });
  if (r.prevent) e.preventDefault();
  if (r.act === 'refresh') { if (!e.repeat) refreshData(); return; }
  if (r.act === 'search') { focusSearch(); return; }
  if (r.act === 'submit') { submitFor(e.target); return; }
  if (r.act === 'close' && r.field) { e.target.blur(); if (anyModal()) closeAll(); return; }
  if (r.act === 'text') return;
  const k = e.code;
  if (maker.on && !anyModal()) { if (k !== 'Tab' && !/^F\d/.test(k)) e.preventDefault(); if (!e.repeat || k === 'KeyJ' || k === 'KeyL') maker.hit(k); keys.add(k); return; }
  if (!e.repeat) {
    if (TRICK_OF[k] && !paused()) edges.push(TRICK_OF[k]);
    if (DIR_OF[k]) { const i = dirOrder.indexOf(k); if (i >= 0) dirOrder.splice(i, 1); dirOrder.push(k); }
    if (k === 'KeyH') toggle('help');
    if (k === 'KeyT') toggle('moves');
    if (k === 'KeyG') { if ($('locker').classList.contains('hide')) openLocker(); else closeAll(); }
    if (k === 'KeyY' && g.view === 'play') { if ($('board').classList.contains('hide')) openBoard(); else closeAll(); }
    if (k === 'KeyX' && g.view === 'play') { if ($('area').classList.contains('hide') && !(story && story.on)) openArea(); else if (!$('area').classList.contains('hide')) closeAll(); else if (!anyModal()) story.openMap(); else closeAll(); }
    if (/^Digit[1-6]$/.test(k) && g.view === 'play' && crew.session) { crew.quickReact(Number(k.slice(5)) - 1); return; }
    if (k === 'KeyN' && g.view === 'play') { if ($('crew').classList.contains('hide')) { closeAll(); crew.open(); } else $('crew').classList.add('hide'); }
    if (g.view === 'play' && !anyModal()) {
      if (k === 'Escape' && g.replay) stopReplay();
      else if (k === 'KeyM' || k === 'Escape') showGlobe();
      if (k === 'KeyZ') startReplay();
      if (k === 'KeyR') restart();
      if (k === 'KeyB') mark();
      if (k === 'KeyV') goBack();
      if (k === 'KeyC') cycleCam();
      if (k === 'KeyP') photo();
      if (k === 'KeyE') { if (g.replay) editReplay(); else toggleWalk(); }
      if (k === 'KeyU') openBuild();
    } else if (k === 'Escape') closeAll();
  }
  if (g.view === 'play' && (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k))) e.preventDefault();
  keys.add(k);
  sound.wake(settings.sound);
});
addEventListener('keyup', (e) => { keys.delete(e.code); const i = dirOrder.indexOf(e.code); if (i >= 0) dirOrder.splice(i, 1); });
addEventListener('blur', () => { keys.clear(); dirOrder.length = 0; edges.clear(); });

const has = (...ks) => ks.some((k) => keys.has(k));
// ---- a gamepad (gamepad.js): looked at once a picture. In the park a button is a key of the game's or a trick; with a card open it moves through the card
let padOn = false, padWas = null, padNow = null, padWait = false, padLook = 0, padAt = 0; const padStep = { d: '', at: 0 }, padRoot = () => [...document.querySelectorAll('.modal:not(.hide)')].at(-1)?.querySelector('.glass') || (studio && studio.play && $('studio')) || (room && room.play && $('partRoom')) || (g.view === 'globe' ? $('map') : null);
let GPM = null, gpmAt = null, padMenu = null;                       // (fetched when there is one)
const thePad = () => (navigator.getGamepads ? [...navigator.getGamepads()].find((p) => p && p.connected !== false && p.buttons.length > 9) : null);
function usePad(p) { if (!!p === padOn) return; padOn = !!p; setPad(p ? GPM.namesOf(GPM.makeOf(p.id)) : null); CTL.touch = isTouch && !padOn; document.body.classList.toggle('pad', padOn); if (tut) tut.touch = CTL.touch; keysChanged(); }
// The phone's own Back (MainActivity.java): one step out of what is open, as Escape does on a keyboard. In the middle of something that would be over, it asks for a second one. 'list': nothing is open, the app may go
let backAt = -1e9; const atStake = () => !!crew.session || g.mode !== 'free';
function stepBack() {
  if (g.view !== 'play') { if (!anyModal()) return home && home.back() ? 'tab' : 'list'; padKey('Escape'); return 'modal'; }
  if ($('tools').classList.contains('more') && !anyModal()) { toolSheet(false); return 'sheet'; }
  if (!anyModal() && !g.replay && !maker.on && atStake()) { const now = performance.now(); if (now - backAt > 2500) { backAt = now; toast('Back again for the menu', '', 2000); return 'ask'; } }
  backAt = -1e9; padKey('Escape'); return 'back';
}
function padKey(code) { for (const type of ['keydown', 'keyup']) document.body.dispatchEvent(new KeyboardEvent(type, { code, key: code === 'Escape' ? code : '', bubbles: true, cancelable: true })); }
for (const n of ['keydown', 'pointerdown']) addEventListener(n, (e) => { if (padOn && e.isTrusted && (n === 'keydown' || e.pointerType === 'touch')) usePad(null); }, true);
function padTick(now, dt) {
  const p = thePad(); if (!p) { padWas = padNow = null; if (padOn) usePad(null); return; }
  if (!GPM) { gpmAt = gpmAt || import('./gamepad.js').then((m) => { GPM = m; padMenu = new m.PadMenu(document, padRoot); }).catch(() => { gpmAt = null; }); return; }
  const { GP, PARK, BUILD, WATCH, readPad, ridePad, stepOf } = GPM, r = readPad(p, padWas); padWas = r; if (r.moved && !padOn) usePad(p); padNow = null; padAt = now / 1000; if (!padOn) return;
  const menu = padRoot(); if (menu) {
    padWait = true; padLook = 0; const d = stepOf(r, padStep, padAt); if (d) padMenu.go(d); if (Math.abs(r.ly) > 0.05) padMenu.scroll(r.ly * dt * 1100); if (home && g.view === 'globe' && !anyModal()) { const q = r.fresh.includes(5) - r.fresh.includes(4); if (q) home.step(q); }
    if (r.fresh.includes(0)) padMenu.press(); else if (r.fresh.includes(1) || r.fresh.includes(9)) { if (g.view !== 'globe' || anyModal()) padKey('Escape'); } return;
  }
  if (padWait) { if (r.down.length) return; padWait = false; }                // (the button that closed a card doesn't ollie too)
  const as = maker.on ? BUILD : g.replay ? WATCH : PARK; for (const i of r.fresh) if (as[i]) padKey(as[i]); if (g.replay || g.view !== 'play') return;
  padNow = r; if (!maker.on && !paused()) edges.push(...ridePad(r).edges); const flung = settings.stickFlick && !maker.on; stickDown = false; if (flung && !paused() && !s.walk) { const q = stickTricks.look(p.axes[2] || 0, -(p.axes[3] || 0), padAt); stickDown = q.ollie; throwIt(q.flick); nameWays(q.ollie && !q.flick && padAt - stickTricks.from.t > 0.3 ? stickTricks.foot : null, innerWidth - 150, innerHeight - 250, q.flick); } padLook += ((flung ? 0 : r.lx) * GP.look - padLook) * Math.min(1, dt * 7); if (Math.abs(padLook) < 0.002) padLook = 0;
}
let steerNow = 0;
function readInput(dt = 0) {
  const inp = emptyInput();
  inp.steer = (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0);
  let analog = false;
  inp.push = has('KeyW', 'ArrowUp'); inp.brake = has('KeyS', 'ArrowDown');
  inp.ollie = has('Space');
  inp.slide = has('KeyF', 'ShiftLeft', 'ShiftRight') || tState.slide;
  inp.grab = has('KeyK'); inp.special = has('KeyI');
  inp.dir = dirOrder.length ? DIR_OF[dirOrder[dirOrder.length - 1]] : 'n';
  inp.diag = diagOf(has('KeyW', 'ArrowUp'), has('KeyS', 'ArrowDown'), has('KeyA', 'ArrowLeft'), has('KeyD', 'ArrowRight'));
  // touch
  if (tState.steer) { inp.steer = tState.steer; analog = true; }
  inp.push = inp.push || tState.push; inp.brake = inp.brake || tState.brake;
  inp.ollie = inp.ollie || tState.ollie; inp.grab = inp.grab || tState.grab; inp.special = inp.special || tState.special;
  if (tState.dir !== 'n') inp.dir = tState.dir;
  if (tState.diag) inp.diag = tState.diag;
  // gamepad (gamepad.js)
  if (padNow) { const r = GPM.ridePad(padNow); if (r.steer) { inp.steer = r.steer; analog = true; } for (const k of ['push', 'brake', 'ollie', 'slide', 'grab', 'special']) inp[k] = inp[k] || r[k]; if (r.dir !== 'n') inp.dir = r.dir; if (r.diag) inp.diag = r.diag; }
  if (padNow && settings.stickFlick) inp.ollie = inp.ollie || stickDown;
  // keys lean into a turn on the ground instead of snapping to full lock (see feel.js)
  steerNow = rampSteer(steerNow, inp.steer, dt, { air: !!(s && !s.grounded), analog });
  inp.steer = steerNow * settings.steer;
  inp.press = null;          // handed out per physics step in frame(), so a frame with no step keeps it
  return inp;
}

// ---- tricks off the end of your thumb (flick.js): on OLLIE, and on a gamepad's right stick if you want that
const thumb = new Thumb(), stickTricks = new StickFlick(); let stickDown = false, wayNames = null, thumbAt = [0, 0];
const FLICK_TIP = 6;            // ollies let go as ever until you are told, once, that there is more to it
function throwIt(f) { const p = f && pressOf(f, !!s && !s.grounded && !s.grind && !s.lip); if (p) edges.push(p); }
// the names of the ways from there, round x, y (foot null: put them away)
function nameWays(foot, x, y, f = null) {
  if (foot === null || !s || (!s.grounded && !s.grind)) { if (wayNames) wayNames.hide(f); return; }
  const c = getComputedStyle(document.documentElement), v = (n) => parseFloat(c.getPropertyValue(n)) || 0; (wayNames = wayNames || new Names()).show(x, y, foot, thumb.k, { w: innerWidth, h: innerHeight, t: v('--sat'), b: v('--sab'), l: v('--sal'), r: v('--sar') });
}
function thumbTick(now) { if (thumb.names(now) && tState.ollie && !paused()) nameWays(thumb.foot, ...thumbAt); else if (thumb.on || wayNames && !padOn) nameWays(null, 0, 0, thumb.last); }

// touch controls
(() => {
  const stick = $('stick'), knob = $('knob');
  let id = null;
  const move = (e) => {
    const r = stick.getBoundingClientRect();
    let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2), dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    knob.style.transform = `translate(${dx * r.width * 0.3}px,${dy * r.width * 0.3}px)`;
    tState.steer = Math.abs(dx) > 0.15 ? dx : 0;
    tState.push = dy < -0.35; tState.brake = dy > 0.45; tState.x = dx; tState.y = -dy;
    tState.dir = Math.hypot(dx, dy) < 0.5 ? 'n' : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : dy < 0 ? 'u' : 'd';
    // the stick pushed toward a corner (both axes past 0.38): a two-direction big flip
    tState.diag = Math.abs(dx) > 0.38 && Math.abs(dy) > 0.38 ? diagOf(dy < 0, dy > 0, dx < 0, dx > 0) : null;
  };
  stick.addEventListener('pointerdown', (e) => { id = e.pointerId; stick.setPointerCapture(id); move(e); sound.wake(settings.sound); });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
  const end = (e) => { if (e.pointerId !== id) return; id = null; knob.style.transform = ''; tState.steer = 0; tState.push = tState.brake = false; tState.dir = 'n'; tState.diag = null; tState.x = tState.y = 0; };
  stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
  document.querySelectorAll('#tbtns button').forEach((b) => {
    const k = b.dataset.k;
    const on = (e) => { e.preventDefault(); if (k === 'walk') { toggleWalk(); sound.wake(settings.sound); return; } b.classList.add('on'); if (k === 'ollie') { tState.ollie = true; thumb.on = false; if (settings.flick !== false && !s.walk && !maker.on) { try { b.setPointerCapture(e.pointerId); } catch { /* already up again */ } thumb.k = b.offsetHeight / 56; thumb.air = !s.grounded && !s.grind; thumbAt = [e.clientX, e.clientY]; thumb.last = null; thumb.down(e.clientX, e.clientY, e.timeStamp); } } else if (k === 'slide') tState.slide = true; else { edges.push(k); if (k === 'grab') tState.grab = true; if (k === 'special') tState.special = true; } sound.wake(settings.sound); };
    const off = () => { b.classList.remove('on'); if (k === 'ollie') tState.ollie = false; if (k === 'slide') tState.slide = false; if (k === 'grab') tState.grab = false; if (k === 'special') tState.special = false; };
    // (the way you flick off it is the trick, and it goes as you flick: the finger may stay)
    if (k === 'ollie') { const by = (e) => { if (!thumb.on) return; thumbAt = [e.clientX, e.clientY]; let f = null; if (e.type === 'pointerup') f = thumb.up(e.clientX, e.clientY, e.timeStamp); else for (const q of e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]) f = f || thumb.move(q.clientX, q.clientY, q.timeStamp); if (f) { thumb.last = f; throwIt(f); off(); store.set('flicked', 99); } else if (e.type === 'pointerup' && !(tut && !tut.done)) { const n = store.get('flicked', 0) + 1; if (n <= FLICK_TIP) store.set('flicked', n); if (n === FLICK_TIP) toast(msg('flickTip', CTL), 'info', 5200); } }; b.addEventListener('pointermove', by); b.addEventListener('pointerup', by); b.addEventListener('pointercancel', () => { thumb.on = false; }); }
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
    // roll your thumb from SLIDE onto GRAB (HAND, while you slide) and the hand goes down: one thumb, both of them
    if (k === 'slide') { const hand = document.querySelector('#tbtns [data-k=grab]'); const by = (e) => { const r = hand.getBoundingClientRect(), in_ = tState.slide && e.clientX > r.left && e.clientX < r.right && e.clientY > r.top - 12 && e.clientY < r.bottom + 12; if (in_ !== b.rolled) { b.rolled = in_; tState.grab = in_; hand.classList.toggle('on', in_); } }; b.addEventListener('pointermove', by); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => { if (b.rolled) { b.rolled = false; tState.grab = false; hand.classList.remove('on'); } }); }
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  });
})();

// ---------------- the beach (beach.js) ----------------
// Planned once the sand and the sea of a place are known; then it fills and empties with the month, the weather and the light.
async function layBeach(mine, S) {
  if (!S.water || !S.beaches || !S.beaches.length) return; const [B] = await Promise.all([import('./beach.js'), import('./beachview.js')]), geo = mine.geo, lite = tier(settings, 'life') === 'low'; if (level !== mine) return;
  const plan = B.planBeach(S.beaches, { depth: S.water.depth, free: B.roomOn(makeBlocker, { ...geo, paths: S.paths }), ...(lite && { reach: BEACH_LITE.reach, most: BEACH_LITE.most }) }); if (!plan.length) return;
  const own = geo.dressing || []; for (const f of dressSolids(plan.filter((q) => q.t === 'guardtower'), { base: mine.world.base }).features) mine.world.add(f); geo.beach = { B, plan, own, full: -1, at: 0 };
}
const BEACH_LITE = { reach: 130, most: 40 };
function tendBeach(now) {
  const b = level.geo && level.geo.beach; if (!b || now < b.at) return; b.at = now + 4000; const w = scene.weather || {};
  const full = Math.ceil(b.B.crowd({ lat: level.lat, date: new Date(), temp: settings.weather === 'live' && sky.live ? sky.live.temp : null, rain: Math.max(w.rain || 0, w.snow || 0, w.lie || 0), dark: scene.lampBase > 0.5 }) * 4) / 4; if (full === b.full) return;
  b.full = full; const items = b.B.beachNow(b.plan, full); level.geo.dressing = b.own.concat(items); scene.buildBeach(items);
}

// ---------------- weather (rain.js) ----------------
// What is up there now: Settings, the real place's own weather, or a shower passing through the city.
let sky = { level: null, at: 0, live: null, asked: 0 };
function tickWeather(dt) {
  const L = level; if (!L) return; const how = settings.weather, real = !!L.geo && Number.isFinite(L.lat) && Number.isFinite(L.lon) && NET.weather !== false, now = performance.now();
  tendBeach(now); const fresh = sky.level !== L; if (fresh) sky = { level: L, at: 0, live: null, asked: -1e9 }; sky.at += dt;
  if (how === 'live' && real && now - sky.asked > RAIN.ask && !document.hidden) {
    sky.asked = now; const me = sky; fetchWeather(L.lat, L.lon).then(async (w) => {
      // (nobody can say: then what it was there on this day in a year gone by, usual.js)
      if (!w && (!me.live || me.live.past)) w = await import('./usual.js').then((m) => m.usualAt(L.key, L.lon)).catch(() => null); if (!w) return; me.live = w; const by = w.past ? 'NOAA records' : 'Open-Meteo';
      if (sky === me && g.view === 'play' && !$('attrib').textContent.includes('Weather: ' + by)) $('attrib').insertAdjacentHTML('beforeend', w.past ? ' · Weather: NOAA records' : ' · Weather: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>');
    });
  }
  const tale = story && story.on ? story.weather(how) : null, w = tale || wanted({ how, at: sky.at, live: sky.live, city: !real });
  if (tale && how === 'snow') Object.assign(w, { lie: 1, snow: w.rain ? 0 : 0.6 });
  // how warm it is, for what people have on (clothes.js): as the weather says, or as it usually is there; no weather in particular in a made-up town
  scene.airTemp = how === 'snow' ? -3 : !real ? null : how === 'live' && sky.live && Number.isFinite(sky.live.temp) ? sky.live.temp : seaside(L.lat, new Date());
  // (what it was like before you came shouldn't take long to show)
  scene.stepWeather(sky.at < 14 && sky.live ? dt * 5 : dt, w, fresh || !!(tale && tale.now)); sound.rain(scene.weather.rain);
}

// ---------------- traffic (drive.js) ----------------
// Cars on the real streets, started a moment after you're skating so the load never waits for them.
let cars = null, folk = null, live = null, tow = null, off = null, horn = 0, carHint = false, sorry = 0;
const CARS = { low: 12, medium: 18, high: 28 }, BIKES = { low: 4, medium: 6, high: 8 }, FOLK = { low: 12, medium: 22, high: 36 };
// The story's own bus (story/storybus.js) is one of the cars while it is there. Under way it has the street to itself; parked,
// or with street life off, it is one more car, or the only one.
let coach = null, clear = false, hang = null;
function driveCars(dt, inp) {
  const L = level, geo = L.geo || L.town, want = settings.traffic !== false && !!(geo && geo.roads && geo.roads.length);
  coach = story && story.on ? story.bus(dt) : null;
  if (coach && !(coach.parked && want)) {
    if (!scene.traffic) scene.setTraffic(CARS.high + 1);
    clear = true; if (folk && want) folk.step(dt, { t: Date.now(), riders: [], cars: [coach], focus: s.pos });
    return meetStreet(dt, inp, [coach], folk && want ? folk.folk : []);
  }
  if (clear) { clear = false; if (tow) letGo(); if (cars) for (const c of cars.cars) c.grow = 0; else scene.setTraffic(0); }
  if (cars && (cars.level !== L || !want)) { cars = null; folk = null; live = null; tow = off = null; scene.setTraffic(0); scene.setPeople(0); sound.cars(0); }
  if (!want) return;
  if (!cars) {
    if (g.sessionT < 1.2) return;
    const T = geo.traffic || {}, net = roadNet(geo.bridges ? geo.roads.concat(bridgeRoads(geo.bridges.decks, geo.roads)) : geo.roads, { R: L.world.size - 8, left: drivesLeft(L.lat, L.lon), trams: ((geo.trains && geo.trains.lines) || []).filter((l) => l.kind === 'tram'), signals: T.signals, signs: T.marks ? T.signs.concat(T.marks.map((q) => ({ x: q.x, z: q.z, fx: q.dx, fz: q.dz }))) : T.signs });
    cars = new Traffic(net, { count: CARS[tier(settings, 'life')] || CARS.medium, bikes: BIKES[tier(settings, 'life')] || BIKES.medium, seed: seedFor(L.town ? 'cab' : mixAt(L.lat, L.lon), Math.random(), L.town ? '' : climateOf(L.lat, L.lon)), focus: s.pos, stops: (geo.dressing || []).filter((q) => q.t === 'busstop' && !q.tram && !(story && story.on && storyMod.atBay(q))) }); cars.level = L;
    scene.setTraffic(CARS.high + 1);                 // (one more than drive about: the story's bus)
    return;                                          // (people a frame or two later: never both in one frame)
  }
  // (people wait for the footpaths, which come with the neighbourhood)
  if (!folk || (folk.early && (geo.settled || g.sessionT > 12))) startFolk(L, geo);
  const riders = [{ x: s.pos.x, y: s.pos.y, z: s.pos.z, vx: s.vel.x, vz: s.vel.z, towed: !!tow }];
  for (const o of crew.liveGhosts(L.world)) if (o.s && o.s.pos) riders.push({ x: o.s.pos.x, y: o.s.pos.y, z: o.s.pos.z, vx: o.s.vel ? o.s.vel.x : 0, vz: o.s.vel ? o.s.vel.z : 0, towed: !!o.s.tow });
  const now = Date.now(), ses = crew.session && crew.session.joined ? crew.session : null, tick = performance.now();
  // in a session everybody sees one street: somebody's game runs it, and it may not be this one
  if (!live || tick - live.at > 2000) { if (tow) letGo(); live = { since: tick, at: tick, from: null }; }
  live.at = tick;
  const boss = ses ? ses.street.lead(tick, live.since) : null;
  if (boss !== live.from) {
    // taking over: carry on from where everything was
    if (boss == null && live.st) { if (live.st.cars.length) { cars.adopt(live.st.cars, live.st.seeds[0]); folk.adopt(live.st.folk, live.st.seeds[1]); } live.since = tick; live.st = null; }
    if (tow) letGo();
    live.from = boss;
  }
  if (boss != null) { live.st = ses.street; ses.street.step(dt, tick); return meetStreet(dt, inp, ses.street.cars, ses.street.folk); }
  const shut = gatesShut();
  folk.step(dt, { shut: shut.tracks, t: now, riders: tow ? riders.slice(1) : riders, cars: cars.cars.concat(pieceBlocks(), tramsNow(L)), focus: s.pos });
  // cars give way to whoever is on the crossing
  cars.step(dt, { t: now, riders: riders.concat(folk.crossing().map((w) => ({ x: w.x, z: w.z, vx: w.dx * w.v, vz: w.dz * w.v, walking: true })), shut.stops), focus: s.pos });
  if (ses) ses.shareStreet(cars.cars, folk.folk, [cars.seed, folk.seed], live.since, tick);
  meetStreet(dt, inp, cars.cars, folk.folk);
}
// The trains (trains.js, drawn by render.js): what you hear of them, and what happens if you stand in the way of one
let ear = null;
const trainsHere = () => { const geo = level && (level.geo || level.town), T = geo && geo.trains; return T && settings.traffic !== false ? T : null; };
function gatesShut() {      // (who stops for it, and the tracks nobody walks onto)
  const T = trainsHere(), stops = [], tracks = []; if (T && T.crossings.length) { const t = trainClock(); T.crossings.forEach((c, i) => { const g = gateAt(c, T.lines, t); if (!g.flash || g.in > GATE.stop) return; stops.push(...T.gates[i].flatMap(stopsOf)); for (const q of c.tracks) tracks.push({ x: c.x + c.dx * q.off, z: c.z + c.dz * q.off, nx: c.dx, nz: c.dz }); }); }
  // (where a street crosses a tram's track nothing comes down: they look, and wait for it)
  if (T && T.trams && T.trams.length) { const t = trainClock(); for (const c of T.trams) { const d = c.tracks.map((q) => dueAt(T.lines[q.line], t, q.s)).filter((q) => q.gone > 0), soon = Math.min(Infinity, ...d.map((q) => q.in)); if (soon < TRAM.stop) stops.push(...c.gates.flatMap(stopsOf)); if (soon < TRAM.foot) for (const q of c.tracks) tracks.push({ x: c.x + c.dx * q.off, z: c.z + c.dz * q.off, nx: c.dx, nz: c.dz }); } }
  return { stops, tracks };
}
let boatsHeard = null;      // (until when)
function boatTick() {
  const B = scene.boats, t = trainClock(), was = boatsHeard; boatsHeard = B && settings.traffic !== false && g.view === 'play' ? t : null; if (boatsHeard === null || was === null) return;
  const h = B.horn(was, t); if (h) sound.from(spotOf(h.x, h.z), () => sound.ship(h.hz, Math.max(0, 1 - Math.hypot(h.x - s.pos.x, h.z - s.pos.z) / 700)));
}
function trainTick() {
  const T = trainsHere(); if (!T) { if (ear) { ear = null; sound.train({ roll: 0, knocks: [], bell: 0, horn: 0 }); } return; }
  const t = trainClock(); ear = ear && ear.of === T ? ear : Object.assign(new RailEar(), { of: T });
  sound.train(ear.step({ lines: T.lines, crossings: T.crossings, at: T.crossings.map((c) => gateAt(c, T.lines, t)), t, x: s.pos.x, z: s.pos.z, horns: T.horns }), HORN, (q) => spotOf(0, 0, q));
  if (s.bail > 0 || g.view !== 'play' || tow) return; const h = hitCar(solidCars(T.lines, t, s.pos.x, s.pos.z), s.pos, s.pos.y, (c) => c.y - 0.3); if (h) runInto(h);
}
// Who watches a contest (crowd.js): along the edge of the park, and the judges at their table. They come with the contest and go with it
const boxOf = ([x0, x1, z0, z1]) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];
let fans = null, fansMod = null;
function fansTick(dt) {
  const L = level, geo = L && (L.geo || L.town), want = g.mode === 'open' && g.open && settings.traffic !== false && geo && (geo.poly || (isCity(g.open.id) && boxOf(L.spot.bounds)));
  if (!want) { if (fans) { fans = null; scene.setDesk(null); } return null; }
  if (!fans || fans.of !== L || fans.title !== g.open.title) {
    if (!fansMod) { fansMod = import('./crowd.js').then((m) => { fansMod = m; }).catch(() => {}); return null; } if (fansMod.then) return null;
    const W = L.world, solid = makeBlocker({ polys: [want, ...(geo.outfits ? [...W.spots, ...W.pockets].filter((q) => q !== L.spot).map((q) => boxOf(q.bounds)) : []), ...(geo.buildings || []).concat(geo.sites || []).map((b) => b.pts), ...(geo.dressing || []).filter((q) => q.t !== 'path').map(footprint)], segs: (geo.roads || []).flatMap((r) => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, pad: r.hw + 0.5 }))) }), trees = [...(geo.trees || []), ...(geo.lamps || []), ...(geo.outfits || []).flatMap((o) => o.poles)], rows = (geo.outfits || []).filter((o) => o.id === L.spot.id).flatMap((o) => o.items.filter((q) => q.t === 'stands'));
    const free = (x, z) => !solid(x, z) && !(W.water && W.water(x, z) > -1) && Math.abs(W.height(x + 0.5, z) - W.height(x - 0.5, z)) < 0.3 && Math.abs(W.height(x, z + 0.5) - W.height(x, z - 0.5)) < 0.3 && !trees.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < 0.8);
    fans = new fansMod.Crowd({ id: placeKey(), poly: want, seated: sitters(rows, undefined, STANDS_FULL), start: L.spot.start, free, ground: (x, z) => W.height(x, z), quality: tier(settings, 'life') }); fans.of = L; fans.title = g.open.title;
    if (fans.desk) scene.setDesk({ desk: fans.desk, name: g.open.title, foot: (x, z) => W.height(x, z), tone: fans.all.length });
  }
  return fans.step(dt, s.pos);
}
function wowed(points, line) { if (!fans) return; const k = fansMod.wow(points, line); if (k > 0.05 && fans.cheer(k, s.pos) > 1) sound.crowd(k); }
// The sound of a place (soundscape.js, soundstage.js): where each thing you hear is. A moment after you are in it, and some fifteen times a second
let scape = null, scapeMod = null, scapeT = 0; const SUN = { day: 45, dusk: 1, golden: 6, night: -25 };
function earNow() { const c = scene.camera, d = c.getWorldDirection(hearTick.dir || (hearTick.dir = c.position.clone())), l = Math.hypot(d.x, d.z) || 1; return { x: c.position.x, y: c.position.y, z: c.position.z, fx: d.x / l, fz: d.z / l, vx: s.vel.x, vz: s.vel.z, x0: s.pos.x, y0: s.pos.y, z0: s.pos.z }; }
const spotOf = (x, z, q = null) => scapeMod && !scapeMod.then && scapeMod.heard ? scapeMod.heard(earNow(), q || { x, z }, 8, 1000) : null;
function hearTick(dt, riders) {
  const L = level; if (!L || !settings.sound || !sound.live() || g.view !== 'play') { scape = null; return; } if (g.sessionT < 1.5 && !scape) return;
  if (!scapeMod) { scapeMod = Promise.all([import('./soundscape.js'), import('./soundstage.js')]).then(([a, b]) => { scapeMod = { ...a, stage: new b.Stage(sound) }; }).catch(() => {}); return; } if (scapeMod.then || !scapeMod.stage) return;
  const geo = L.geo || L.town || {}, W = L.world;
  if (!scape || scape.level !== L) {
    const wet = W.water ? (x, z) => W.water(x, z) > -1 : null, B = geo.buildings || [], mid = (b) => { const n = b.pts.length; return { x: b.pts.reduce((m, q) => m + q.x, 0) / n, z: b.pts.reduce((m, q) => m + q.z, 0) / n }; };
    scape = new scapeMod.Soundscape({ lat: Number.isFinite(L.lat) ? L.lat : 38, lon: Number.isFinite(L.lon) ? L.lon : -100, trees: geo.trees || [], wet, churches: B.filter((b) => /^(church|cathedral|chapel)$/.test(b.kind || '')).map(mid), lanes: Math.min(1, (geo.roads || []).length / 60) }); scape.level = L; scapeT = scapeMod.SCAPE.step;
  }
  scapeT += dt; if (scapeT < scapeMod.SCAPE.step) return; const span = scapeT; scapeT = 0; const ear = earNow(), over = W.tops ? W.height(s.pos.x, s.pos.z, false, 1e4) - s.pos.y : 0;
  scapeMod.stage.play(scape.step(span, { t: Date.now() / 1000, ear, cars: streetCars() || [], riders, sun: scene.skyLive ? scene.skyLive.elev : SUN[scene.mood] ?? 20, rain: scene.weather ? scene.weather.rain : 0, temp: scene.airTemp, wind: sky.live && sky.live.wind, height: (x, z) => W.height(x, z, false, s.pos.y + 1), over }));
}
const ridersHeard = (list) => list.filter((o) => o.s && o.s.pos).map(({ id, s: q }) => ({ id, x: q.pos.x, y: q.pos.y, z: q.pos.z, vx: q.vel ? q.vel.x : 0, vz: q.vel ? q.vel.z : 0, v: q.vel ? Math.hypot(q.vel.x, q.vel.z) : 0, up: !q.grounded && !q.grind && !q.lip, rail: !!q.grind, walk: !!q.walk }));
// Draw the street, and what happens between it and you
function meetStreet(dt, inp, C, F) {
  if (coach && !C.includes(coach)) C = [coach, ...C];
  // and those who sit, or shoot hoops (hangout.js); by the clock, so it is the same in everybody's game
  if (folk && !folk.early && settings.traffic !== false) {
    const L = level, geo = L.geo || L.town; if (!hang || hang.level !== L || hang.items !== geo.dressing) { hang = new Hangout(geo.dressing, { ground: L.world.base ? (x, z) => L.world.base(x, z) : undefined, quality: tier(settings, 'life') }); hang.level = L; hang.items = geo.dressing; }
    hang.step(dt, { t: Date.now() / 1000, at: scene.camera.position, riders: [{ x: s.pos.x, z: s.pos.z, vx: s.vel.x, vz: s.vel.z }], rain: scene.weather ? scene.weather.rain : 0 }); F = F.concat(hang.list);
  }
  const crowd = fansTick(dt); if (crowd) F = crowd.concat(F);
  scene.drawTraffic(C, dt); scene.drawPeople(F, hang ? hang.balls : []); street.push(g.time, Date.now(), C, F, hang ? hang.balls : []);
  sound.cars(loudness(C, s.pos) * (scape ? 0.3 : 1));      // (the nearest ones have voices of their own: hearTick)
  horn -= dt;
  if (horn <= 0 && C.some((c) => c.blocked === 'rider' && (c.x - s.pos.x) ** 2 + (c.z - s.pos.z) ** 2 < 150)) { if (cars.wait > 0.9) { if (C.some((c) => c.blocked === 'rider' && !c.bike && (c.x - s.pos.x) ** 2 + (c.z - s.pos.z) ** 2 < 150)) sound.horn(); else sound.bell(); horn = 5; cars.wait = 0; } else cars.wait = (cars.wait || 0) + dt; } else if (horn > 0) cars.wait = 0;
  if (s.bail > 0 || g.view !== 'play' || (story && story.frozen)) return;
  bumpFolk(dt, F);
  if (!tow) {
    const b = s.grounded && !s.walk && !s.grind && bumper(C, s.pos, forward(s.yaw));
    if (b && !carHint) { carHint = true; toast(msg('skitch', CTL)); }
    if (b && inp.grab && !inp.ollie) {
      s.manual = null; s.grab = null; s.charge = 0; s.slide = null; tow = { car: b.car, lat: 0, t: 0 };
      g.live = 'Skitch'; combo.hold = true; sound.stall();
      return;
    }
  }
  if (tow) return;
  off = stillNear(off, s.pos, dt); const h = hitCar(C, s.pos, s.pos.y, (c) => c.y ?? 0);
  if (h) runInto(h);
}
function runInto(h) {
  // out of the car's way, on the side you're on; thrown the way it was going
  const c = h.car, sx = h.lx >= 0 ? 1 : -1, out = c.wid / 2 + 0.32 - Math.abs(h.lx), end = c.len / 2 + 0.32 - Math.abs(h.lz), nose = end < out, k = nose ? (h.lz >= 0 ? 1 : -1) * end : sx * out;
  s.pos.x += nose ? c.dx * k : -c.dz * k; s.pos.z += nose ? c.dz * k : c.dx * k;
  if (s.walk) return;
  const rel = Math.hypot(s.vel.x - c.dx * c.v, s.vel.z - c.dz * c.v), side = nose ? 0 : sx * 2.2;
  if (rel < 1.6 || softly(off, h)) { s.vel.x = c.dx * c.v * 0.8; s.vel.z = c.dz * c.v * 0.8; return; }      // a nudge, not a crash
  const what = c.tram ? 'tram' : c.train ? 'train' : c.bike ? 'bike' : c.moped ? 'scooter' : c.bus ? 'bus' : 'car'; handle(knock(s, c.v > 2 ? `Hit by a ${what}` : `Ran into a ${what}`, { x: c.dx * c.v * 0.7 - c.dz * side, z: c.dz * c.v * 0.7 + c.dx * side }));
}
// the trams as the people at their stops know them: one door each
const cabs = new Map(); let cabsOf = null;
function tramsNow(L) { const T = trainsHere(); if (!T || L !== level) return []; if (cabsOf !== L) { cabs.clear(); cabsOf = L; } return tramCabs(T.lines, trainClock(), cabs); }
// where people wait for a bus, and what stands in the way there
function waiting(geo) {
  const D = geo.dressing || [], poles = D.filter((q) => q.t === 'busstop'), solid = makeBlocker({ polys: D.filter((q) => q.t !== 'shelter' && q.t !== 'busstop' && q.t !== 'platform' && q.t !== 'path').map(footprint) });
  return { poles, free: (x, z) => !solid(x, z) };
}
// Locals (locals.js): a few skaters who hang out at the park, take turns on it and cheer a good line. Filmed a little a frame once you skate
let locals = null, localsMod = null;
function localsTick(dt, at) {
  const L = level, sp = L && L.spot, want = settings.traffic !== false && g.view === 'play' && g.mode === 'free' && sp && sp.bounds && !tut && !duel && !maker.on && !g.hunt && !g.over && !g.open && !(story && story.on) && !(crew.session && crew.session.peers && crew.session.peers.size > 3);
  if (!want) { if (locals) locals.out = 0; return null; }
  const key = `${L.key}:${sp.id || sp.name}|${L.world.rails.length}`;                        // (somebody built something: they skate it again)
  if (!locals || locals.world !== L.world || locals.key !== key) {
    if (g.sessionT < 2.5) return null;
    if (!localsMod) { localsMod = import('./locals.js').then((m) => { localsMod = m; }).catch(() => {}); return null; } if (localsMod.then) return null;
    locals = new localsMod.Locals({ world: L.world, spot: sp, poly: L.geo && L.geo.poly, beds: (L.geo && L.geo.beds) || [], seed: localsMod.Locals.seedOf(sp.id || sp.name), n: tier(settings, 'life') === 'low' ? localsMod.LC.lite : localsMod.LC.n }); locals.key = key; locals.out = 0; locals.since = g.sessionT;
  }
  if (!locals.n) return null;
  if (dt) locals.work(1.6); const t = trainClock(), list = locals.list(t, dt, at.pos);
  // they turn up one by one, where you aren't looking
  const next = list[locals.out]; if (next && g.sessionT - locals.since > locals.out * 0.5) { const p = next.s.pos; if (g.sessionT - locals.since > 25 || Math.hypot(p.x - at.pos.x, p.z - at.pos.z) > 32 || !scene.inPicture(p.x, p.y + 1, p.z)) locals.out++; }
  return locals.out ? list.slice(0, locals.out) : null;
}
// Pigeons: on open ground off the streets, up when somebody rides or drives at them (birds.js)
let birds = null;
function birdTick(dt) {
  const L = level, geo = L.geo || L.town, want = settings.traffic !== false && !!(geo && geo.roads) && (g.sessionT > 3 || !!birds);
  if (birds && (birds.level !== L || !want)) { birds = null; scene.setBirds(0); } if (!want) return;
  if (!birds) {
    const near = { polys: (geo.buildings || []).concat(geo.sites || []).map((b) => b.pts), segs: geo.roads.flatMap((r) => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, pad: r.hw + 0.4 }))) }, solid = makeBlocker(near), wet = L.world.water;
    birds = new Birds(L.world, { blocked: (x, z) => solid(x, z) || (wet ? wet(x, z) > -1 : false), count: BIRDS.flocks[tier(settings, 'life')] || 2, seed: Math.floor(Math.random() * 1e6) + 1, focus: s.pos }); birds.level = L; scene.setBirds(birdMax(tier(settings, 'life'))); return;
  }
  const who = [{ x: s.pos.x, z: s.pos.z, v: Math.hypot(s.vel.x, s.vel.z) }]; for (const o of crew.liveGhosts(L.world)) if (o.s && o.s.pos) who.push({ x: o.s.pos.x, z: o.s.pos.z, v: o.s.vel ? Math.hypot(o.s.vel.x, o.s.vel.z) : 0 }); for (const c of streetCars() || []) who.push({ x: c.x, z: c.z, v: c.v, car: true });
  for (const F of birds.step(dt, s.pos, who)) { const d = Math.hypot(F.x - s.pos.x, F.z - s.pos.z); if (d < 26) sound.from(spotOf(F.x, F.z), () => sound.flutter(1 - d / 26)); }
}
function startFolk(L, geo) {
  if (!geo.settled && g.sessionT <= 12) { folk = new People({ paths: [] }); folk.early = true; scene.setPeople(FOLK.high + HANG.most.high); return; }
  const T = geo.traffic || {}, solid = makeBlocker({ polys: [geo.poly, ...(geo.buildings || []).concat(geo.sites || []).map((b) => b.pts)] });
  const net = footNet(geo.roads, { R: Math.min(210, L.world.size - 10), signals: T.signals, paved: pavement(geo.streets), trails: (geo.surround && geo.surround.paths) || [], blocked: (x, z) => solid(x, z) || (L.world.water ? L.world.water(x, z) > -1 : false) });
  folk = new People(net, { count: FOLK[tier(settings, 'life')] || FOLK.medium, seed: Math.floor(Math.random() * 1e9), focus: s.pos, ...waiting(geo) });
  scene.setPeople(FOLK.high + HANG.most.high);
}
// Into somebody on foot: they jump back, you lose your line (never a slam: they're quicker than cars)
function bumpFolk(dt, F) {
  sorry -= dt;
  const w = !s.walk && s.grounded && bump(F, s.pos); if (!w || sorry > 0 || s.pos.y - level.world.height(w.x, w.z) > 2.5) return;      // (they are under the bridge you're on)
  sorry = 1.5; w.alarm = 1; s.vel.x *= 0.35; s.vel.z *= 0.35; sound.stall(); toast(['Watch it!', 'Hey!', 'Sorry!'][Math.floor(Math.random() * 3)], '');
}
function letGo() {
  const t = tow.t; off = s.bail > 0 ? null : pushOff(s, tow.car); tow = null; g.live = null; combo.hold = false;
  if (t > 0.5) addTrick(scoreHold('Skitch', t, 100));
}

// ---------------- tools ----------------
function mark() { if (!s.grounded || s.bail > 0) return toast('Mark on the ground', 'bad'); g.check = { x: s.pos.x, y: s.pos.y, z: s.pos.z, yaw: s.yaw, speed: 0 }; toast('Checkpoint marked', 'good'); }
function goBack() {
  if (story && story.on) return story.goBack();
  const at = g.check || level.spot.start;
  combo.bail(); placeSkater(level.world, s, { ...at, speed: g.check ? 0 : at.speed }); chase.reset(); prevPose = stillView = null;
}
// ---------------- build your own spot (make.js) ----------------
let maker = null, liner = null;
// outrun the river, in Dry Fork (riverrun.js)
const river = new RiverRun({
  $, store, toast, sound, s: () => s, root: () => scene.scene, air: () => ({ haze: scene.scene.fog && scene.scene.fog.color, clear: scene.mood === 'night' ? 0 : 1 - scene.weather.grey }),
  can: () => { const r = crew.party && crew.party.roundState(); return liner.can() || (liner.run ? 'Finish the line first' : g.replay || watch.on ? 'Not right now' : r && r.phase !== 'over' ? 'Not during a round' : ''); },
  put: (at) => { toolSheet(false); if (tow) letGo(); stopReplay(); firstTip = false; putAt(at); },
  hold: (at) => { if (Math.hypot(s.pos.x - at.x, s.pos.z - at.z) > 0.5) putAt(at); s.vel.x = s.vel.z = 0; },
  soak: () => { sound.splash(); scene.splash(s.pos); chase.kick(4, true); if (s.walk) combo.bail(); else handle(knock(s, 'The river got you', { x: 0, z: 6 })); },
  dry: (at) => { const to = landing(level.world, at.x, at.z, { yaw: at.yaw, reach: 6 }); if (to) putAt(to, !!s.walk); },
  beat: (n) => { prog.best('riverStage', n); saveProgress(); syncProgress(); },
});
// where cars drive: within 1.9 m of the middle of a lane
function carLanes() {
  if (!cars || !cars.net) return null; const G = new Set(), key = (x, z) => Math.floor(x) + ',' + Math.floor(z);
  for (const a of cars.net.arcs) for (let d = 0; d <= a.lane.len; d += 0.8) { const p = laneAt(a.lane, d); if (Math.abs(p.x) < 260 && Math.abs(p.z) < 260) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) G.add(key(p.x + i * 1.2, p.z + j * 1.2)); }
  return (x, z) => G.has(key(x, z));
}
function spotLink() {
  const L = level, t = maker.text(), k = L.key === 'city' ? 'city:' + L.spot.id : L.key;
  return linkFor(`spot/${encodeURIComponent(k)}/${L.key === 'city' ? '' : `${L.lat.toFixed(5)},${L.lon.toFixed(5)}`}/${encodeURIComponent((L.spot.name || '').slice(0, 40))}/${t}${maker.bestV ? '/' + maker.bestV : ''}`);
}
maker = new Maker({
  $, fmt, store, scene: () => scene, toast, level: () => (g.view === 'play' ? level : null), s: () => s, me: () => (crew.session ? crew.session.me.id : 'me'), session: () => (crew.session && crew.session.joined ? crew.session : null),
  tale: () => (story && story.on ? story.pieces() : ''),
  hidden: () => !!((story && story.on) || g.mode === 'daily' || g.mode === 'duel' || g.mode === 'over' || g.mode === 'open' || (tut && !tut.done)), road: carLanes, changed: () => { blocksV = null; if (g.view === 'play') renderGoals(false); },
  beat: (v, was) => { const w = was.v && !was.won && v > was.v; if (w) prog.add('spotBeaten'); toast(w ? `You beat ${was.name || 'it'}: ${fmt(v)}` : `Best line here: ${fmt(v)}`, 'good', 2400); if (w) sound.goal(); },
  made: () => { prog.add('built'); saveProgress(); sound.clack(); if (tour && tour.here) owned(tour.built()); const L = g.line; if (g.mode === 'free' && level.spot.gates.length && !L.done && !L.off) { L.off = true; scene.setGates(level.spot.id, 999); } },
  share: (b) => { const url = spotLink(); b.dataset.label = 'Share'; copy(url, b, { title: 'Kickline', text: `Skate the spot I built at ${level.spot.name || 'this place'}${maker.bestV ? `. ${fmt(maker.bestV)} in one line to beat` : ''}`, url }); },
});
// ---------------- skating behind a line (lineup.js) ----------------
liner = new Lineup({
  $, fmt, esc, store, toast, park: () => (g.view === 'play' ? parkKeyNow() : null), world: () => level.world, s: () => s, grav: () => s.grav || 1, session: () => (crew.session && crew.session.joined ? crew.session : null),
  me: () => { const m = crew.me(); return { name: m.name, color: m.color, look: m.look || '' }; }, card: (won) => { renderTut(won); },
  can: () => (g.view !== 'play' || !s || !level ? 'Skate somewhere first' : notNow() ? notNow() : maker.on ? 'Skate your spot first' : ''),
  pieces: () => maker.text(), up: (t) => !!maker.yard && standing(t, maker.yard.up),
  place: (at) => { toolSheet(false); if (tow) letGo(); if (watch.on) endWatch(); stopReplay(); firstTip = false; putAt(at); },
  won: (l) => { sound.goal(); if (!l.mine) { prog.add('lineBeaten'); saveProgress(); } },
  link: APP ? null : (l) => { const k = parkKeyNow(); return linkFor(`line/${encodeURIComponent(k)}/${byHand() ? '' : `${level.lat.toFixed(5)},${level.lon.toFixed(5)}`}/${encodeURIComponent((level.spot.name || '').slice(0, 40))}/${l.text}${l.pieces ? '/' + l.pieces : ''}`); }, copy: (...a) => copy(...a),
});
let blocksV = null;
const pieceBlocks = () => blocksV || (blocksV = maker.yard ? maker.yard.blocks() : []);
function openBuild() {
  if (g.view !== 'play' || !s || !level || g.replay || anyModal() || maker.on) return;
  if (notNow()) return toast(notNow());
  if (!s.grounded || s.grind || s.bail > 0 || tow) return toast('Stop first, then build');
  toolSheet(false); if (watch.on) endWatch(); banked(combo.tick(0, true)); s.vel.x = s.vel.y = s.vel.z = 0; edges.clear(); dirOrder.length = 0; sound.grind(false); sound.scrape(false);
  $('mkTip').textContent = msg('buildTip', CTL); maker.open(chase.yaw ?? s.yaw);
}
$('tBuild').onclick = openBuild;
// brought here for what is built here, and it's not in front of you: stood next to it, facing it
function toBuilt() {
  if (g.view !== 'play' || !s || !level || maker.go !== maker.key()) return; const up = maker.yard ? maker.yard.up : []; if (!up.length) return; maker.go = '';
  if (maker.hidden() || up.some((u) => offPiece(u.p, s.pos.x, s.pos.z) < 9)) return; const p = up[up.length - 1].p, at = landing(level.world, p.x - Math.sin(p.yaw) * 9, p.z - Math.cos(p.yaw) * 9, { avoid: carSpots(), reach: 30, ok: (x, z) => up.every((u) => offPiece(u.p, x, z) > 3) });
  if (at) putAt({ ...at, yaw: facing(level.world, at.x, at.z, Math.atan2(p.x - at.x, p.z - at.z)) });
}
// your spots, in the menu: back to any of them
function goBuilt(p) { maker.go = p.key; const f = featured(p.key); skateKey(p.key === 'city' ? 'city:' + (p.spot || 'harbor-plaza') : p.key, p.lat, p.lon, p.name || (f && f.name), () => {}); }
function builtList() {
  const L = maker ? maker.places().filter((p) => p.key === 'city' || featured(p.key) || Number.isFinite(p.lat)) : [];
  $('builtList').innerHTML = L.length ? `<details class="reg" ${store.get('openBuilt', true) ? 'open' : ''}><summary>Your spots <span>${L.length}</span></summary><div class="regl">${L.map((p, i) => `<button class="spot" data-built="${i}"><h3>${esc(p.name || (p.key === 'city' ? 'Kickline City' : (featured(p.key) || {}).name || 'A spot of yours'))}</h3><p>${p.n} ${p.n === 1 ? 'piece' : 'pieces'}${p.to > (p.best || 0) ? ` · ${fmt(p.to)} to beat` : p.best ? ` · best line ${fmt(p.best)}` : ''}</p></button>`).join('')}</div></details>` : '';
  const d = $('builtList').querySelector('details'); if (d) d.addEventListener('toggle', () => store.set('openBuilt', d.open)); $('builtList').querySelectorAll('[data-built]').forEach((b) => { b.onclick = () => goBuilt(L[+b.dataset.built]); });
}
// a step of the story: put this down for somebody
function buildFor(job) {
  if (maker.on || !s.grounded || s.grind || s.bail > 0 || tow) return false; banked(combo.tick(0, true)); s.vel.x = s.vel.y = s.vel.z = 0; edges.clear(); dirOrder.length = 0; sound.grind(false); sound.scrape(false);
  $('mkTip').textContent = job.tip || msg('buildTip', CTL); maker.open(chase.yaw ?? s.yaw, { ...job, done: (p) => { prog.add('built'); saveProgress(); sound.clack(); job.done(p); } }); return true;
}
// a drag on the picture looks round, a tap on the ground puts the piece there
{ let d = null; const c = $('c');
  c.addEventListener('pointerdown', (e) => { if (maker.on) d = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp }; });
  c.addEventListener('pointermove', (e) => { if (d && maker.on && e.pointerId === d.id) { maker.orbit(e.clientX - d.x, e.clientY - d.y); d.x = e.clientX; d.y = e.clientY; } });
  c.addEventListener('pointerup', (e) => { if (d && maker.on && e.pointerId === d.id && isTap({ x: d.x0, y: d.y0, t: d.t }, { x: e.clientX, y: e.clientY, t: e.timeStamp })) maker.aim(scene.rayAt(e.clientX, e.clientY)); d = null; });
  c.addEventListener('pointercancel', () => { d = null; });
}
// the stick or the keys, as a push: x right, y away from you
const push2 = () => ({ x: (padNow && padNow.x) || tState.x || (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0), y: (padNow && -padNow.y) || tState.y || (has('KeyW', 'ArrowUp') ? 1 : 0) - (has('KeyS', 'ArrowDown') ? 1 : 0) });
// ---------------- the map (areamap.js): tap a point and you're there ----------------
const carSpots = () => ((live && live.st ? live.st.cars : cars && cars.cars) || []).map((c) => ({ x: c.x, z: c.z, r: 4 }));
const area = new AreaMap($('areaC'), (x, z) => teleportTo(x, z));
function areaNote(t = '') { $('areaNote').textContent = t || msg('areaMap', CTL); $('areaNote').classList.toggle('warn', !!t); }
function openArea() {
  if (g.view !== 'play' || !s || !level || (story && story.on)) return;
  closeAll(); stopReplay(); open('area');
  $('areaTitle').textContent = level.key === 'city' ? 'Kickline City' : level.spot.name || level.name;
  areaNote();
  let hereGaps = [];
  const show = () => area.open({ world: level.world, geo: level.geo, town: level.town, spot: level.spot, city: level.key === 'city', me: { x: s.pos.x, z: s.pos.z, yaw: s.yaw }, riders: crew.session ? scene.ghostSpots() : [], mark: g.check, found: prog.d.pockets, gaps: hereGaps, feet: UNITS.feet });
  show();
  // the named gaps of this map, when the jumps over them are loaded
  const maps = !g.daily && !duel && byHand() ? (level.key === 'city' ? CITY_GAPS : [level.made]).filter((m) => GAPS[m]) : [];
  if (maps.length) import('./gaplines.js').then(({ LINES }) => { hereGaps = gapsOnMap(maps, LINES, prog.d.gaps); if (!$('area').classList.contains('hide')) show(); }).catch(() => {});
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!$('area').classList.contains('hide')) area.soon(); });
}
function teleportTo(x, z) {
  if (g.view !== 'play' || !s || !level) return false;
  const at = landing(level.world, x, z, { yaw: s.yaw, avoid: carSpots() });
  if (!at) { areaNote('No room to stand there. Tap somewhere more open.'); return false; }
  const walking = !!s.walk;
  if (watch.on) endWatch();
  if (tow) letGo();
  putAt(at, walking); closeAll();
  return true;
}
// stood somewhere else in the same place
function putAt(at, walking = false) {
  combo.bail(); s.walk = null; s.powerslide = null; placeSkater(level.world, s, { ...at, speed: 0 }); if (walking) startWalk(level.world, s);
  chase.reset(at.yaw); edges.clear(); stepClock.reset(); prevPose = stillView = null; g.live = null; combo.hold = false; sound.grind(false); sound.scrape(false);
  // the timed line is off: riding on from here would skip half of it
  const L = g.line, had = g.mode === 'free' && level.spot.gates.length && !L.done && !L.off;
  if (had) { L.off = true; scene.setGates(level.spot.id, 999); }
  if (had && L.next) toast(msg('lineOff', CTL), '', 2600);
}
$('tArea').onclick = openArea;
// Into the sea, a river or somebody's pool: a splash, and back to the last dry ground (a few metres before
// the water), standing still. The combo is gone, like any bail.
let dry = null, dryT = 0;
function wade() {
  const w = level.world;
  if (!inWater(w, s.pos, s.grounded)) {
    if (s.grounded && s.bail <= 0 && !s.grind && g.time > dryT && w.water(s.pos.x, s.pos.z) < -3) { dry = { world: w, x: s.pos.x, z: s.pos.z, yaw: s.yaw }; dryT = g.time + 0.3; }
    return false;
  }
  sound.splash(); scene.splash(s.pos); chase.kick(4, true); sound.grind(false); g.live = null; combo.hold = false;
  buzz.now(40, g.time);
  skated('miss');
  const lost = combo.bail(), walking = !!s.walk;
  const at = dry && dry.world === w ? { x: dry.x, z: dry.z, yaw: dry.yaw + Math.PI } : g.check && w.water(g.check.x, g.check.z) < 0 ? g.check : level.spot.start;
  placeSkater(w, s, { ...at, speed: 0 }); if (walking) startWalk(w, s); chase.reset();
  toast(`Splash${lost && lost.value ? ` · −${fmt(lost.value)}` : ''}`, 'bad');
  return true;
}
function cycleCam() {
  if (g.replay && g.replay.camera) return;
  if (g.replay) { film.mode = (film.mode + 1) % 2; film.reset(); return toast(['Filmer', 'Orbit'][film.mode] + ' shot'); }
  g.camMode = (g.camMode + 1) % CAMS.length; toast(CAMS[g.camMode] + ' camera');
}
// ---------------- instant replay (replay.js) ----------------
// The last few seconds ride again from a filmer's spot, trick airs at half speed. Physics waits.
function startReplay() {
  if (g.replay) return stopReplay();
  const clip = replays.clip() || (takes.ready && takes.list[0].frames);      // (nothing skated yet today: your best line from before, and from there your part)
  if (!clip) return toast('Nothing to replay yet: skate a line first');
  $('rPart').textContent = `Your part · ${takes.list.length > PART.lines ? PART.lines : takes.list.length} lines`; $('rPart').classList.toggle('hide', !takes.ready);
  g.replay = new Playback(clip); film.reset(); replayWas = null; videoReady();
  document.body.classList.add('replaying'); $('tReplay').setAttribute('aria-pressed', 'true');
}
function stopReplay(done = false) {
  if (!g.replay) return;
  if (clipper && clipper.on) clipper.stop(done === true);
  if (studio) studio.close();
  if (room && room.on) { room.close(); tuneRadio(); } if (desk) desk.close();
  g.replay = null; scene.ago = 0; film.reset(); sound.grind(false); sound.scrape(false); $('rSave').textContent = 'Save video'; document.body.classList.remove('filming');
  document.body.classList.remove('replaying'); $('tReplay').setAttribute('aria-pressed', 'false');
  edges.clear(); stepClock.reset(); prevPose = stillView = null;
}
function replayFrame(dt) {
  const r = g.replay, { frame, dt: rdt } = r.advance(dt), cam = scene.camera, world = level.world;
  const cut = r.camera ? r.camera(world) : null, c = cut || film.update(world, frame, dt);
  cam.position.set(c.pos.x, c.pos.y, c.pos.z);
  if (cut) { if (Math.abs(cam.fov - c.fov) > 0.02) { cam.fov = c.fov; cam.updateProjectionMatrix(); } cutter().draw(); } else if (Math.abs(cam.fov - c.fov) > 0.1) { cam.fov += (c.fov - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix(); }
  cam.lookAt(c.look.x, c.look.y, c.look.z);
  scene.skater.root.visible = true;
  scene.setHeading && scene.setHeading(0);
  scene.followShadow(frame.pos);
  // the cars and the people, and what the signals showed, as they were then
  if (r.cut) replayWas = null;      // (a part: another line from here on)
  const T = r.scene ? r.scene.take.street : street, st = T ? T.at(r.t) : { now: Date.now(), cars: [], folk: [], balls: [] }; if (st) {      // (a line of another visit: nobody knows who was in the street)
    scene.drawTraffic(st.cars, dt); scene.drawPeople(st.folk, st.balls); scene.ago = Date.now() - st.now; sound.cars(loudness(st.cars, frame.pos)); }
  const hv = r.held ? 0 : Math.hypot(frame.vel.x, frame.vel.z);
  sound.roll((frame.grounded && !frame.grind && !(frame.bail > 0)) || frame.wallride ? hv * r.rate : 0);
  sound.wind(!r.held && !frame.grounded && !frame.grind ? Math.hypot(frame.vel.x, frame.vel.y, frame.vel.z) * r.rate : 0);
  sound.tick();
  if (r.held) { if (replayWas) { sound.grind(false); sound.scrape(false); } replayWas = null; } else if (replayWas && replayWas !== frame) for (const [k, ...a] of clipSounds(replayWas, frame)) sound[k](...a); if (!r.held) replayWas = frame;
  $('rRate').textContent = r.rate < 0.75 ? 'SLOW-MO' : '';
  $('rProg').style.width = (r.progress * 100).toFixed(1) + '%';
  const out = { frame, dt: rdt };
  if (r.done) { if (cut) filmed(); else stopReplay(true); }
  return out;
}
// A line worth seeing again (as good as your best here since you came, or nearly) offers its replay for a few seconds
let chipT = 0, bestHere = 0;
function worthIt(v) { const ok = v >= Math.max(3000, bestHere * 0.8); bestHere = Math.max(bestHere, v); return ok; }
function offerReplay(cover = false) {
  if (g.replay || g.daily || g.over || g.open || watch.on || maker.on || (tut && !tut.done) || (story && story.on)) return;
  const C = $('clipChip'); C.textContent = cover ? 'Cover shot' : 'Replay that'; cover ? (C.dataset.shot = 1) : delete C.dataset.shot; C.classList.remove('hide'); clearTimeout(chipT); chipT = setTimeout(() => $('clipChip').classList.add('hide'), 6000);
}
$('clipChip').onclick = () => { const C = $('clipChip'); C.classList.add('hide'); startReplay(); if (C.dataset.shot) openCover(); };
let hitAt = 0;      // when a knee, a hip or a hand last hit the ground in a fall, g.time
let stood = null;      // where on the tape the rider was shown last: { f: frames, t }
let replayWas = null;                                 // the frame before, for what a replay sounds like
// ---- a replay as a video (clipper.js, fetched with the first replay)
let clipper = null, clipperAt = null;
async function videoReady() {
  if (!clipper) {
    try { const m = await (clipperAt = clipperAt || import('./clipper.js')); clipper = clipper || new m.Clipper({ canvas: () => scene.renderer.domElement, sound, sheet, place: () => (level.key === 'city' ? `${$('hSpot').textContent || level.spot.name}, Kickline City` : level.spot.name || level.name || 'Kickline'), toast, done: videoCard }); }
    catch { clipperAt = null; }
  }
  $('rSave').classList.toggle('hide', !(clipper && clipper.can));
}
// from the top, filmed: at its end the card opens. Pressed again it stops there and keeps what it has.
$('rSave').onclick = () => {
  if (!g.replay || !clipper) return; if (clipper.on) return cutter() ? filmed() : stopReplay(true);
  g.replay = new Playback(g.replay.f); film.reset(); replayWas = null; if (clipper.start()) { $('rSave').textContent = 'Stop'; document.body.classList.add('filming'); }
};
document.addEventListener('visibilitychange', () => { if (document.hidden && clipper && clipper.on) stopReplay(); });
// ---- the same replay cut into shots by you (edit.js, studio.js, fetched then)
let studio = null, studioAt = null;
function lookUp(px) { const c = scene.camera; if (px) c.setViewOffset(innerWidth, innerHeight, 0, Math.round(px), innerWidth, innerHeight); else c.clearViewOffset(); }      // the picture up by so many px, from behind a panel
async function editReplay() {
  if (!g.replay || (clipper && clipper.on) || (studio && studio.on)) return; const clip = g.replay.f;
  try { const m = await (studioAt = studioAt || import('./studio.js')); studio = studio || new m.Studio({
    root: $('hud'), say: (t) => toast(t), stop: () => stopReplay(), touched: () => { replayWas = null; }, size: () => [innerWidth, innerHeight],
    view: lookUp,
    film: async (shape) => { await videoReady(); if (!studio.on) return; if (!clipper || !clipper.can) return toast('This phone can\'t record video', 'bad'); studio.h.view(0); studio.play.seek(studio.edit.a); studio.play.held = false; replayWas = null; if (clipper.start(shape)) { $('rSave').textContent = 'Stop'; document.body.classList.add('filming'); } },
  }); } catch { studioAt = null; return toast('The editor did not load', 'bad'); }
  if (!g.replay || g.replay.f !== clip) return; replayWas = null; g.replay = studio.open(replays.f.slice(), clip[0].t, clip[clip.length - 1].t); g.replay.held = true;
}
// the edit came to its end, filmed or not: the editor stays open, back at the top
function filmed() { if (clipper && clipper.on) { clipper.stop(true); document.body.classList.remove('filming'); $('rSave').textContent = 'Save video'; cutter().layout(); } cutter().ended(); }
$('rEdit').onclick = editReplay;
// ---- the lines of other visits to this park (album.js): off the shelf when you come, back on to it with every one that is kept
let album = null, shelved = null, shelving = 0;
const shelf = () => (album = album || import('./album.js').then((m) => ({ ...m, box: new m.Album() })).catch((e) => { album = null; throw e; }));
async function fromBefore(L) {
  if (!L || !L.key) return;
  try {
    const M = await shelf(), list = await M.box.get(L.key), w = L.world; if (takes.here !== L) return;
    for (const p of list) { const t = M.openTake(p, CallSheet); if (M.stillThere(t.frames, (x, z, y) => w.height(x, z, false, y))) takes.add(t); }
    if (list.length && takes.ready && !store.get('kept', 0) && !(story && story.on)) { store.set('kept', 1); toast('Your best lines from last time are still here. Replay cuts them into a video', 'good', 3600); }
  } catch { /* none kept, then */ }
}
function shelve() {
  const L = level, had = shelved; clearTimeout(shelving); if (!L || !L.key) return;
  shelving = setTimeout(async () => { await had; if (takes.here !== L) return; const list = takes.list.slice(); try { const M = await shelf(); for (const t of list) t.kept = t.kept || M.packTake(t); M.box.put(L.key, list.map((t) => t.kept)); } catch { /* this visit only */ } }, 1200);
}
// ---- your part: the best lines here in one video, on the beat (part.js, partroom.js, fetched then)
let room = null, roomAt = null;
const cutter = () => (room && room.on ? room : studio && studio.on ? studio : desk && desk.on ? desk : null);      // which of the three is open
async function openPart() {
  if (!g.replay || !takes.ready || (clipper && clipper.on) || cutter()) return; const clip = g.replay;
  try { const m = await (roomAt = roomAt || import('./partroom.js')); room = room || new m.PartRoom({
    root: $('hud'), takes: () => takes, sound, station: settings.radio, who: () => ({ name: crew.me().name, place: clipper ? clipper.h.place() : level.name || '' }), radio: async () => ({ ...(await import('./radio/compose.js')), ...(await import('./radio/radio.js')) }),
    say: (t) => toast(t), stop: () => stopReplay(), cut: () => { replayWas = null; }, size: () => [innerWidth, innerHeight], view: lookUp,
    film: (shape) => { if (!clipper || !clipper.can) return toast('This phone can\'t record video', 'bad'); if (clipper.start(shape)) { $('rSave').textContent = 'Stop'; document.body.classList.add('filming'); room.h.view(0); } },
  }); await videoReady(); } catch { roomAt = null; return toast('Your part did not load', 'bad'); }
  if (g.replay !== clip) return; replayWas = null; if (radio) radio.tune(null); g.replay = await room.open();
}
$('rPart').onclick = openPart;
// ---- a trick of it on the cover of a magazine (coverdesk.js, fetched after the start)
let desk = null, deskAt = null;
function soon(f) { (window.requestIdleCallback || ((q) => setTimeout(q, 300)))(f, { timeout: 4000 }); }
const magazine = () => (deskAt = deskAt || import('./coverdesk.js').then((m) => (desk = m.coverDesk({
  g, scene, level: () => level, replays, sheet, takes, toast, open, closeAll, goTo, stop: () => stopReplay(), me: () => crew.me().name, last: () => store.get('last', '') || 'harbor-plaza', offer: () => offerReplay(true), save: savePhoto,
  front: (month) => { prog.cover(month); saveProgress(); }, done: () => prog.d.stats.coverMonth || 0,
}))).catch((e) => { deskAt = null; throw e; }));
async function openCover() {
  if (!g.replay || (clipper && clipper.on) || cutter()) return; const clip = g.replay;
  try { const p = await (await magazine()).edit(clip); if (p) { replayWas = null; g.replay = p; } } catch { toast('The cover did not load', 'bad'); }
}
$('rCover').onclick = openCover;
let clipUrl = null;
function videoCard(v) {
  if (clipUrl) URL.revokeObjectURL(clipUrl); clipUrl = URL.createObjectURL(v.blob); const el = $('clipV'); el.src = clipUrl; el.style.aspectRatio = `${v.w} / ${v.h}`; el.muted = false; closeAll(); open('clip'); el.play().catch(() => { /* its own play button is there */ });
  mediaRow('clip', () => v);
}
new MutationObserver(() => { if ($('clip').classList.contains('hide')) $('clipV').pause(); }).observe($('clip'), { attributes: true, attributeFilter: ['class'] });
// Share and Save under a picture or a video; what() gives { blob, name }
async function mediaRow(id, what) {
  const m = await import('./clipper.js'), f = what(), ways = m.mediaWays(new File([f.blob], f.name, { type: f.blob.type })), box = $(id), share = box.querySelector('[data-out=share]'), save = box.querySelector('[data-out=save]');
  share.classList.toggle('hide', !ways.share); for (const b of [share, save]) b.onclick = async () => { b.disabled = true; try { const r = await m.mediaOut(f.blob, f.name, b.dataset.out); if (r === 'saved') toast(ways.app ? 'Saved to your gallery' : 'Saved', 'good'); if (r === 'failed') toast('Saving didn\'t work', 'bad'); } finally { b.disabled = false; } };
}
const savePhoto = (blob, what) => import('./clip.js').then((c) => mediaRow('photo', () => ({ blob, name: c.clipName(what, 'jpg') })));
function photo() {
  try { const url = scene.snapshot(), P = $('photoImg'); P.src = url; P.alt = 'Snapshot of the skater in the city'; $('photo').querySelector('h2').textContent = 'Photo'; open('photo'); fetch(url).then((r) => r.blob()).then((blob) => savePhoto(blob, level.spot.name || level.name)); } catch { toast('Photo failed', 'bad'); }
}
// share (phone share sheet) or copy (desktop), and say so on the button for a moment
async function copy(text, btn, data = null) {
  const r = await shareOrCopy(data || { copy: text, text }, { touch: isTouch });
  const lb = shareLabel(r);
  if (!lb) return;
  btn.textContent = lb;
  setTimeout(() => { btn.textContent = btn.dataset.label || 'Copy'; }, 1600);
}
function placeLink() {
  if (byHand()) return linkFor(level.spot.id);
  if (featured(level.key)) return linkFor(level.key);
  return `https://www.openstreetmap.org/?mlat=${level.lat.toFixed(5)}&mlon=${level.lon.toFixed(5)}#map=19/${level.lat.toFixed(5)}/${level.lon.toFixed(5)}`;
}
// phones: the More sheet and the folding goals card (phonehud.js)
function toolSheet(on) { $('tools').classList.toggle('more', on); $('tMore').setAttribute('aria-expanded', String(on)); }
$('tMore').onclick = () => toolSheet(!$('tools').classList.contains('more'));
$('toolMore').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !KEEP_OPEN.includes(b.id)) toolSheet(false); });
addEventListener('pointerdown', (e) => { if (!e.target.closest || !e.target.closest('#tools')) toolSheet(false); }, true);
$('hCenter').addEventListener('click', () => { if (isTouch) goalCard.tap(performance.now()); });
// how far down that card comes: what you are landing is written under it, never across it (index.html #combo)
new ResizeObserver(() => $('hud').style.setProperty('--cen', Math.round($('hCenter').getBoundingClientRect().bottom) + 'px')).observe($('hCenter'));
$('tCrew').onclick = () => crew.open(); $('tRiver').onclick = () => { toolSheet(false); river.start(); }; $('riverChip').onclick = () => river.start();
$('tMap').onclick = showGlobe; $('tRestart').onclick = restart; $('tMark').onclick = mark; $('tBack').onclick = goBack;
$('tCam').onclick = cycleCam; $('tPhoto').onclick = photo; $('tReplay').onclick = startReplay; $('tHelp').onclick = () => open('help'); $('tMoves').onclick = () => open('moves');
$('tLink').onclick = (e) => { const b = e.currentTarget; b.dataset.label = 'Link'; const url = placeLink(); copy(url, b, { title: 'Kickline', text: `Skate ${level.spot.name || 'this spot'} with me on Kickline`, url }); };
$('mHelp').onclick = () => open('help'); $('mSet').onclick = $('hSet').onclick = () => { closeAll(); open('settings'); gfx.draw(); drawLight(); }; $('mMoves').onclick = () => open('moves');
const RLABEL = canShare(navigator, isTouch) ? 'Share result' : 'Copy result';   // phones: the share sheet
$('rCopy').textContent = RLABEL;
$('rCopy').onclick = (e) => { e.currentTarget.dataset.label = RLABEL; copy($('rShare').textContent, e.currentTarget); };
$('rAgain').onclick = () => { closeAll(); if (g.daily && !g.daily.stop && (newDay() || g.daily.ch.key !== daily.key)) return playDaily(); startSpot(level.spot, g.mode === 'duel' || g.mode === 'over' || g.mode === 'open' ? g.mode : 'daily'); };
$('rMap').onclick = () => { closeAll(); showGlobe(); };

// ---------------- modals ----------------
// (a sheet opens at its top: focusing the button at the end of a long one used to scroll it there)
function open(id) { const m = $(id); m.classList.remove('hide'); const b = [...m.querySelectorAll('button')].find((q) => q.offsetWidth), g = m.querySelector('.glass'); if (b) b.focus({ preventScroll: true }); if (g) g.scrollTop = 0; }
function closeAll() { document.querySelectorAll('.modal').forEach((m) => m.classList.add('hide')); }
function toggle(id) { $(id).classList.contains('hide') ? (closeAll(), open(id)) : closeAll(); }
// A menu, a map or a card is open: you hang where you are, and carry on at the same speed when it closes
const paused = () => !!gone || anyModal() || $('tools').classList.contains('more');
function anyModal() { return [...document.querySelectorAll('.modal')].some((m) => !m.classList.contains('hide')); }
document.querySelectorAll('.modal').forEach((m) => m.addEventListener('click', (e) => { if (e.target === m || e.target.hasAttribute('data-close')) { m.classList.add('hide'); if (m.id === 'result') showGlobe(); } }));

function renderKeys() {
  $('keyList').innerHTML = keyListHTML(CTL.touch);
  $('moveCount').textContent = `${prog.stat('book')} of ${bookNames().length} landed`;
  $('moveList').innerHTML = moveListHTML(moveBook(), { touch: CTL.touch, landed: prog.d.book, show: idOf }); drawPath();
}
// "Show me": any trick of the list done for you, with its keys (lessons.js, lessonview.js, fetched then)
// The way through it (path.js): the next one for you on top of the list, and the one you are learning under the park's name until you land it
let school = null, schoolAt = null, past = '';
const course = { id: '', on: false, ...store.get('learning', {}) }, rowOf = (id) => moveBook().find((r) => idOf(r) === id);      // on: one after the other, or only this one
const canHere = (id) => isHere(stageFor(id), g.view === 'play' && level ? level.world.rails : null);
const nextUp = () => (course.id && !past ? course.id : nextOf(prog.d.book, { past, can: canHere }));
function learnIt(id, on = true) { course.id = id; course.on = !!id && on; store.set('learning', { id: course.id, on: course.on }); drawLearn(); }
function drawLearn() {
  const row = course.id && rowOf(course.id), b = $('hLearn'); b.classList.toggle('hide', !row || g.mode !== 'free' || !!(story && story.run)); if (row) b.innerHTML = learnHTML(row, CTL.touch); drawPath();
}
function drawPath() { const id = nextUp(), row = rowOf(id); $('pathCard').innerHTML = pathHTML(partsOf(prog.d.book), row, { touch: CTL.touch, on: !!id && id === course.id, need: NEEDS[stageFor(id)] || '' }); }
function taught(name, fresh) {
  const whole = finished(prog.d.book, fresh); for (const p of whole) prog.addXp(PART_XP);
  const said = whole.length ? `${whole[0]}: every trick landed! +${PART_XP} XP` : ''; if (!course.id || !inBook(name).includes(course.id)) { if (said) toast(said, 'good', 3000); return !!said; }
  const next = course.on ? nextOf(prog.d.book, { past: course.id, can: canHere }) : ''; learnIt(next); toast(said || `That's it: ${name}`, 'good', 3000, [!said && fresh.length ? `${prog.stat('book')} of ${bookNames().length}` : '', next ? `Next: ${splitName(rowOf(next).name).name}` : ''].filter(Boolean).join(' · ')); return true;
}
if (window.ResizeObserver) new ResizeObserver(() => $('hud').style.setProperty('--tl', `${document.querySelector('#hud .tl').offsetHeight}px`)).observe(document.querySelector('#hud .tl'));        // (the timer on an upright phone stands below it)
$('hLearn').onclick = () => open('moves');
$('pathCard').onclick = (e) => {
  const q = e.target.closest('button'); if (!q) return; if (q.dataset.see) return showMe(q.dataset.see); if (q.dataset.past) { past = q.dataset.past; const was = course.id === past, to = nextUp(); if (was) { past = ''; learnIt(to); } else drawPath(); const b = document.querySelector('#pathCard [data-past]'); if (b) b.focus({ preventScroll: true }); return; }
  past = ''; learnIt(q.dataset.learn || ''); if (course.id && g.view === 'play') closeAll();
};
async function showMe(id) {
  try { const m = await (schoolAt = schoolAt || import('./lessonview.js')); school = school || new m.LessonRoom({
    get touch() { return CTL.touch; }, look: () => prog.look(), landed: () => prog.d.book, playing: () => g.view === 'play' && !g.replay, closed: () => $('moves').classList.remove('hide'),
    tryIt: (l) => { learnIt(l.id, l.id === course.id ? course.on : false); toast(m.tryLine(l, CTL.touch), 'good', 5000); },
  }); } catch { schoolAt = null; return toast('That did not load', 'bad'); }
  if ($('moves').classList.contains('hide')) return; $('moves').classList.add('hide'); school.open(id);
}
$('moveList').onclick = (e) => { const b = e.target.closest('[data-see]'); if (b) showMe(b.dataset.see); };

// Graphics: one of the three ready mixes, or your own (graphics.js). It is kept when you go back to a ready one
function pickGraphics(mix, quality) {
  settings.mix = mix; settings.quality = mix ? mix.base : quality; if (mix) settings.ownMix = mix; settings.picked = true; delete settings.offer; drawOffer();
  store.set('settings', settings); scene.applySettings(settings); refit(); $('sQuality').value = mix ? 'custom' : quality; gfx.draw();
}
const gfx = new GraphicsPanel($('gfx'), {
  mix: () => mixNow(settings), custom: () => !!settings.mix, set: (m) => pickGraphics(cleanMix(m), m.base),
  // (a story in progress is not begun again for this: the next place you open shows it)
  waits: () => !!scene.builtWith && !sameWorld(scene.builtWith, mixNow(settings)), canApply: () => !!opened && !(story && story.on) && !(maker && maker.on) && g.mode !== 'daily' && g.mode !== 'duel' && g.mode !== 'over' && g.mode !== 'open',
  apply: () => { closeAll(); reopen(); }, fps: () => (g.view === 'play' ? rate.fps : 0),
});
scene.onSwap = (on) => $('sMaking').classList.toggle('hide', !on);
/** The same place once more, built with the graphics you have now, and you where you were */
async function reopen() {
  if (!opened || !s) return; const at = { x: s.pos.x, y: s.pos.y, z: s.pos.z, yaw: s.yaw }, key = level.key; await opened.again();
  if (level.key === key && g.view === 'play') { placeSkater(level.world, s, at); chase.reset(at.yaw); }
}
// a map that was made for one light (maplight.js) has its own: the setting then shows and changes that one alone
const ownLight = () => (level && level.made && level.geo && level.geo.mood) || null;
function drawLight() { const own = ownLight(); $('sCity').value = lightFor(settings, own && level.made, own); $('lCity').firstChild.textContent = own ? `${level.name} light` : 'Kickline City light'; $('lCity').querySelector('small').textContent = own ? 'Time of day on this map.' : 'Time of day at the hand-built parks and fun maps.'; }
const RADIO = [['curb', 'Curb Service'], ['garage', 'Garage Door'], ['nightbus', 'Night Bus'], ['jungle', 'Concrete Jungle']];      // (radio/compose.js STATIONS, by name: that one is fetched later)
function bindSettings() {
  bindRadio();
  const f = { sCity: 'cityMood', sUnits: 'units', sQuality: 'quality', sSteer: 'steer', sFov: 'fov', sBeacons: 'beacons', sSound: 'sound', sAutoRes: 'autoRes', sFps: 'fpsCap', sSaver: 'saver', sMoon: 'moon', sSun: 'realSun', sSeason: 'seasons', sWeather: 'weather', sCars: 'traffic', sBuzz: 'buzz', sFlick: 'flick', sStick: 'stickFlick' };
  for (const [id, key] of Object.entries(f)) {
    const el = $(id);
    if (el.type === 'checkbox') el.checked = settings[key]; else el.value = key === 'quality' && settings.mix ? 'custom' : settings[key];
    el.addEventListener('input', () => {
      if (key === 'quality') { pickGraphics(el.value === 'custom' ? cleanMix(settings.ownMix || mixNow(settings), settings.quality) : null, el.value); return; }
      if (key === 'cityMood') Object.assign(settings, pickLight(settings, el.value, ownLight() && level.made, ownLight()));
      else settings[key] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value;
      store.set('settings', settings);
      scene.applySettings(settings);
      if (key === 'units') { UNITS.feet = settings.units === 'mph'; renderPanel(); }
      if (key === 'buzz') buzz.now(30, g.time);
      if (key === 'autoRes') refit();
      if (key === 'saver') { refit(); drain.reset(); drawSaver(); }
      sound.enabled(settings.sound);
    });
  }
}


// ---------------- tutorial ----------------
function startTutorial() {
  firstTip = false;
  closeAll();
  tut = new Tutorial(CTL.touch);
  openCity('harbor-plaza', 'free');
  renderTut();
}
function renderTut(flash) {
  const el = $('tut'), tip = firstTip && !(tut && !tut.done), run = liner && liner.run ? liner.says() : null;
  el.classList.toggle('slim', !!run && !run.text);
  if (run) {
    // skating behind a line: what there is to beat, or how it went
    $('tutStep').textContent = run.head; $('tutText').textContent = run.text; $('tutGo').textContent = run.go; $('tutSkip').textContent = 'Done'; $('tutDots').innerHTML = ''; $('tutDots').classList.add('hide'); $('tutGo').classList.remove('hide');
    document.querySelectorAll('#touch .tut-hi').forEach((b) => b.classList.remove('tut-hi')); $('hCenter').style.visibility = 'hidden'; el.classList.remove('hide'); if (flash) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); } return;
  }
  $('tutGo').textContent = 'Tutorial';
  $('tutGo').classList.toggle('hide', !tip); $('tutDots').classList.toggle('hide', !!tip); $('tutSkip').textContent = tip ? 'Got it' : 'Skip';
  // light up the touch controls this step uses
  document.querySelectorAll('#touch .tut-hi').forEach((b) => b.classList.remove('tut-hi'));
  $('hCenter').style.visibility = tip || (tut && !tut.done) ? 'hidden' : '';
  if (tip) { $('tutStep').textContent = 'New here?'; $('tutText').innerHTML = msg('firstRide', CTL); el.classList.remove('hide'); return; }   // fixed strings from controls.js
  if (!tut || tut.done) { el.classList.add('hide'); return; }
  for (const k of tut.step.pads) (k === 'stick' ? $('stick') : document.querySelector(`#touch [data-k="${k}"]`))?.classList.add('tut-hi');
  const { at, of } = tut.progress;
  $('tutStep').textContent = `Tutorial · ${at + 1} of ${of} · ${tut.step.goal}`;
  $('tutText').innerHTML = tut.text;   // fixed strings from tutorial.js
  $('tutDots').innerHTML = Array.from({ length: of }, (_, i) => `<i class="${i < at ? 'on' : i === at ? 'now' : ''}"></i>`).join('');
  el.classList.remove('hide');
  if (flash) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
}
// on an upright phone the lesson card reaches down to where the combo is written: the combo moves below it
function comboBelow(card) {
  const b = card && isTouch && innerHeight > innerWidth ? card.getBoundingClientRect().bottom : 0;
  $('combo').style.top = b ? `max(26%, ${Math.round(b + 10)}px)` : '';
}
// (the card is measured whenever it appears or changes size: a longer lesson, the phone turned)
if (isTouch) new ResizeObserver(() => comboBelow(firstTip || (liner && liner.run) || (tut && !tut.done) ? $('tut') : null)).observe($('tut'));
function tutDone() {
  sound.edge();
  if (tut.done) {
    tut = null; renderTut(); if (padRoom) padRoom.lay();
    store.set('tutorial', { v: true });
    prog.best('tutorial', 1);
    toast(msg('tutorialDone', CTL), 'good');
    return;
  }
  toast('Nice', 'good');
  renderTut(true);
}
// A new player who lands straight in a map (LAND) gets the controls on a card over the ride, not a
// welcome screen in front of it. It goes at the first trick landed, a tap on Got it, or after a while.
const TIP_SECS = 30;
let firstTip = false;
function tipOff() { if (!firstTip) return; firstTip = false; renderTut(); }
function tipOn() { firstTip = true; g.tipT = g.time; renderTut(); }
$('tutGo').onclick = () => (liner.run ? liner.press() : startTutorial());
$('tutSkip').onclick = () => { if (liner.run) return liner.stop(); if (firstTip) return tipOff(); tut = null; renderTut(); store.set('tutorial', { v: true }); };
$('wTut').onclick = startTutorial;
$('hTut').onclick = startTutorial;


// ---------------- progress: achievements, levels, gear ----------------
let progT = 0, saveT = 0, syncT = 0;
const cards = new CardTurns(); let cardClock = 0, balOff = true;
// ---------------- park leaderboards: your best single line per park ----------------
const lineQ = new LineQueue(APP || PORTAL ? null : (() => { try { return localStorage; } catch { return null; } })());   // waiting to post (the server takes one a minute)
const lineUser = () => (crew.b && crew.b.user ? crew.b.user.id : null);
crew.ready.then((b) => { if (b.kind === 'online') lineQ.adopt(b.localLines(), lineUser()); });
let lineT = 60;
const parkKeyNow = () => (!level || !level.spot ? null : level.key === 'city' ? 'city:' + level.spot.id : level.key);
function noteLine(res) {
  const pk = parkKeyNow(); if (!pk || g.mode !== 'free' || res.value < 1000 || res.value > 400000) return;
  if (maker && maker.count) return;                // (a spot somebody built isn't the park the others skated)
  if (crew.b && crew.b.keepLine) crew.b.keepLine(pk, Math.round(res.value));
  if (!APP && !PORTAL) lineQ.add(pk, res.value, res.count, lineUser());
}
const flushLines = () => { const b = crew.b; return b && b.signedIn && b.postLine ? lineQ.flush(lineUser(), (pk, v, n) => b.postLine(pk, v, n)) : Promise.resolve(null); };
async function openBoard() {
  closeAll();
  const pk = parkKeyNow();
  $('boardTitle').textContent = pk ? `Best lines · ${level.spot.name || level.name}` : 'Best lines';
  $('boardBody').innerHTML = `${liner.html()}<p>Loading…</p>`; const lines = () => liner.wire($('boardBody'), closeAll); lines();
  open('board');
  if (lineQ.due(lineUser()).length) { lineT = 0; await flushLines(); }
  if (!pk) { $('boardBody').innerHTML = '<p>Skate a park to see its board.</p>'; return; }
  if (APP) { $('boardBody').innerHTML = liner.html(); return lines(); }
  const turn = ++boardTurn; let all, wk;      // (a slow answer for the last park never lands on this one's sheet)
  try { [all, wk] = await Promise.all([crew.b.parkBoard(pk), crew.b.parkBoard(pk, { week: true })]); } catch (e) { if (turn !== boardTurn) return; $('boardBody').innerHTML = `${liner.html()}<p>The board could not load. Try again in a moment.</p>`; return lines(); }
  if (turn !== boardTurn) return;
  const signed = crew.b && crew.b.signedIn, cloud = crew.b && crew.b.kind === 'online';
  const show = (week) => {
    const rows = week ? wk : all;
    $('boardBody').innerHTML = `${liner.html()}<div class="seg" role="group" aria-label="Which lines"><button type="button" data-wk="1" aria-pressed="${week}" class="${week ? 'on' : ''}">This week</button><button type="button" data-wk="0" aria-pressed="${!week}" class="${week ? '' : 'on'}">All time</button></div>
    ${rows.length ? `<ol>${rows.map((r, i) => `<li class="${r.you ? 'you' : ''}"><b>${i + 1}</b><i style="background:${/^#[0-9a-f]{6}$/i.test(r.color) ? r.color : '#ffffff'}"></i>${esc(r.name)}<span>${fmt(r.value)}</span></li>`).join('')}</ol>` : week && all.length ? '' : '<p>No lines yet. Bank a combo of 1,000 or more and it goes up here.</p>'}
    ${week && cloud && all.length ? `<p>${esc(weekText(rows))}</p>` : ''}<p>Your single best banked combo here counts. ${signed ? 'Your lines post automatically.' : cloud ? 'You are a guest: sign in (skater card, top left) to put your lines on the board.' : 'Kept on this device.'} ${cloud ? waitingText(lineQ.waiting(lineUser()), signed) : ''}</p>`;
    $('boardBody').querySelectorAll('[data-wk]').forEach((b) => { b.onclick = () => { boardWeek = b.dataset.wk === '1'; show(boardWeek); }; }); lines();
  };
  // (this week's first, unless nobody has skated here this week; the list you picked stays picked)
  show(boardWeek ?? wk.length > 0);
}
let boardTurn = 0, boardWeek = null;
$('tBoard').onclick = openBoard;

function progTick(dt) {
  progT += dt; saveT += dt; syncT += dt; lineT += dt;
  if (lineT > 65 && lineQ.list.length) { lineT = 0; flushLines(); }
  if (progT > 0.5) { progT = 0; prog.check(); cards.push(...prog.take()); showUnlock(); parkGoal(null); }
  if (saveT > 5 && prog.dirty) { saveT = 0; saveProgress(); }
  if (syncT > 45) { syncT = 0; syncProgress(); }
}
function saveProgress() { store.set('progress', prog.toJSON()); prog.dirty = false; }
// (and the last seconds too, when the page is closed, reloaded or put away)
addEventListener('pagehide', () => { if (prog.dirty) saveProgress(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && prog.dirty) saveProgress(); });
// signed in: merge with the account's copy (nothing is ever lost), then save both
async function syncProgress(first) {
  const b = crew.b; if (!b || !b.signedIn || !b.loadProgress) return;
  try {
    if (first || !g.synced) { const cloud = await b.loadProgress(); if (cloud) { prog.d = mergeProgress(prog.d, cloud); scene.setGear(prog.look()); } g.synced = true; }
    await b.saveProgress(prog.toJSON());
    saveProgress();
  } catch (e) { console.warn('progress sync', e); }
}
function showUnlock() {
  if (cardClock || !cards.busy) return;
  cardClock = setInterval(() => lookAtCards(CARD.tick), CARD.tick * 1000); lookAtCards(CARD.tick);
}
function lookAtCards(dt) {
  const seen = cards.tick(dt, slipUp || (innerWidth <= CARD.narrow && !$('bal').classList.contains('hide')));
  if (seen && seen.up) drawUnlock(seen.card, seen.fresh); else if (seen) $('unlock').className = seen.card.kind;
  if (!cards.busy) { clearInterval(cardClock); cardClock = 0; }
}
function drawUnlock(n, fresh) {
  const el = $('unlock');
  const [tag, title, sub] = n.kind === 'level' ? ['Level up', `Level ${n.level}`, 'New gear may be waiting in your Locker']
    : n.kind === 'ach' ? ['Achievement', n.ach.name, `${said(n.ach.desc)} · +${n.ach.xp} XP`]
    : ['Gear unlocked', n.gear.name, msg('gearEquip', CTL, n.gear.slot)];
  el.innerHTML = `<small>${esc(tag)}</small><b>${esc(title)}</b><span>${esc(sub)}</span>`;
  el.className = 'show ' + n.kind;
  if (!fresh) return;
  if (n.kind !== 'gear') sound.goal();
  if (n.kind === 'level') cg.happytime();
  renderLevelChip();
}
function renderLevelChip() {
  const L = levelFor(prog.xp);
  const el = $('lvlChip'); if (!el) return;
  el.innerHTML = `<b>Lv ${L.level}</b><i><u style="width:${L.need ? Math.round(100 * L.into / L.need) : 100}%"></u></i>`;
}
// ---------------- the Locker (3D, src/garage.js) and the profile page (src/profilepage.js) ----------------
// (it comes once the game is up, or when it is asked for: nobody starts in it)
let garage = null, garageAt = null;
const theGarage = () => (garageAt = garageAt || import('./garage.js').then(({ Garage }) => (garage = new Garage($('locker'), {
  prog, coarse,
  onEquip: (id) => { if (!prog.equip(id)) return false; scene.setGear(prog.look()); saveProgress(); syncProgress(); return true; },
  onChange: () => { scene.setGear(prog.look()); saveProgress(); syncProgress(); },
  design: openDeckRoom,
  who: () => { const b = crew.b, me = b && b.me ? b.me() : null, L = levelFor(prog.xp); return { name: me && !me.guest ? me.skater_name : '', level: L.level, title: titleFor(L.level) }; },
}))).catch((e) => { garageAt = null; console.warn('locker', e); toast('The locker did not load. Check your connection and try again.'); return null; }));
// the page where you make your own deck (deckroom.js), over the Locker
let deckRoom = null, deckRoomAt = null, deckDone = null;
async function openDeckRoom(done) {
  deckDone = done; try { const m = await (deckRoomAt = deckRoomAt || import('./deckroom.js')); deckRoom = deckRoom || new m.DeckRoom({ name: () => { const b = crew.b, me = b && b.me ? b.me() : null; return me && !me.guest ? me.skater_name : ''; }, won: () => Object.entries(prog.d.bets || {}).filter(([id, m]) => m === 7 && stopOf(id)).map(([id]) => ({ id, name: stopOf(id).place })), done: (made) => { ownColor(); scene.setGear(prog.look()); if (deckDone) deckDone(made); } }); deckRoom.open(); }
  catch (e) { deckRoomAt = null; console.warn('deck', e); toast('That page did not load. Try again.'); }
}
async function openLocker(station) { closeAll(); const L = garage || await theGarage(); if (L) L.open(typeof station === 'string' ? station : 'skater'); }
$('gProf').onclick = () => openProfile();
$('mProf').onclick = () => openProfile();
$('pLocker').onclick = () => openLocker();
// your own profile, or (name) someone's public profile from a #skater/NAME link
async function openProfile(name) {
  closeAll(); let P; try { [P] = await Promise.all([import('./profilepage.js'), garage || theGarage()]); } catch { return toast('That did not load. Try again', 'bad'); } const portrait = (look) => (garage ? garage.portrait(look) : null);
  const b = crew.b, me = b && b.me ? b.me() : null;
  const mine = !name || (me && me.skater_name === name);
  $('pShare').classList.toggle('hide', !mine);
  $('pLocker').classList.toggle('hide', !mine);
  $('pFollow').classList.add('hide'); g.profName = mine ? null : name;
  if (mine) {
    const card = cardFrom(prog.d);
    const m = P.profileModel(card, { name: me ? me.skater_name : 'You', color: me ? me.board_color : '#c8ff2e', guest: !(b && b.signedIn) }, settings.units);
    $('profBody').innerHTML = P.profileHTML(m, { portrait: portrait(prog.look()), following: prog.following() });
  } else {
    $('profBody').innerHTML = '<p>Loading…</p>';
    open('profile');
    let row = null;
    try { if (b && b.client) { const { data, error } = await b.client.rpc('skater_card', { p_name: name }); if (error) throw error; row = data; } } catch (e) { console.warn('skater card', e); }
    if (!row) { $('profBody').innerHTML = `<h2>${esc(name)}</h2><p>${b && b.client ? 'No skater by that name yet.' : 'Public profiles need a connection. Try again online.'}</p>`; return; }
    const card = cardFrom(row.progress || {});
    const m = P.profileModel(card, { name: row.skater_name, color: row.board_color, since: row.created_at ? String(row.created_at).slice(0, 7) : null }, settings.units);
    $('profBody').innerHTML = P.profileHTML(m, { portrait: portrait(m.look), compare: P.compareCards(cardFrom(prog.d), card, settings.units) });
    renderFollow();
  }
  open('profile'); wholeName($('profBody').querySelector('h2'));
  $('profile').querySelector('.glass').scrollTop = 0;   // open() focuses the first button, at the bottom
}
function renderFollow() {
  const n = g.profName, el = $('pFollow');
  el.classList.toggle('hide', !n);
  if (!n) return;
  const on = prog.isFollowing(n);
  el.textContent = on ? 'Following ✓' : 'Follow'; el.classList.toggle('go', !on); el.setAttribute('aria-pressed', on);
}
$('pFollow').onclick = () => {
  const n = g.profName; if (!n) return;
  const on = !prog.isFollowing(n);
  if (prog.follow(n, on)) { saveProgress(); syncProgress(); toast(on ? `Following ${n}` : `Unfollowed ${n}`, on ? 'good' : ''); }
  else if (on) toast('You follow as many skaters as you can (100)', '', 2200);
  renderFollow();
};
$('profBody').addEventListener('click', (e) => { const b = e.target.closest('[data-skater]'); if (b) openProfile(b.dataset.skater); });
$('pShare').onclick = async () => {
  const b = crew.b, me = b && b.me ? b.me() : null;
  if (!b || !b.signedIn || !me || me.guest) { toast('Sign in (your skater card on the globe) to get a public profile link', '', 2600); return; }
  const url = skaterLink(location.href, me.skater_name);
  const r = await shareOrCopy({ title: 'Kickline', text: `${me.skater_name} on Kickline`, url }, { touch: isTouch });
  if (r === 'copied') toast('Profile link copied', 'good'); else if (r === 'failed') toast(url, '', 6000);
};
$('tLocker').onclick = openLocker;
renderLevelChip();

// ---------------- HUD ----------------
let toastTimer = 0;
// (two pieces of good news at once, such as a new trick over a new gap: one after the other, so that both can be read)
const NEWS = { each: 1100, wait: 2 }; let toastNext = 0, toastUp = { at: -1e9, good: false, msg: '' }; const toastLater = [];
function toast(msg, cls = '', ms = 1500, sub = '') {
  const now = performance.now(), good = cls === 'good', next = (d) => { clearTimeout(toastNext); toastNext = setTimeout(() => { const q = toastLater.shift(); if (q) toast(...q); }, d); };
  if (good && toastUp.good && now - toastUp.at < NEWS.each) { if (msg !== toastUp.msg && toastLater.length < NEWS.wait) toastLater.push([msg, cls, ms, sub]); return next(toastUp.at + NEWS.each - now + 1); }
  const t = $('toast'); t.textContent = msg; if (sub) { const q = document.createElement('small'); q.textContent = sub; t.append(q); } t.className = cls; t.style.opacity = 1; toastUp = { at: now, good, msg }; if (toastLater.length) next(NEWS.each);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.style.opacity = 0; }, ms);
}
function clock(t) { const m = Math.floor(t / 60), sec = t - m * 60; return `${m}:${sec.toFixed(2).padStart(5, '0')}`; }

function updateHUD() {
  $('score').textContent = fmt(combo.score);
  const v = Math.hypot(s.vel.x, s.vel.y, s.vel.z) * (settings.units === 'mph' ? 2.237 : 3.6);
  $('speed').textContent = `${Math.round(v)} ${settings.units === 'mph' ? 'mph' : 'km/h'} · ${CAMS[g.camMode]}`;
  const sp = level.spot;
  let timer = '', prog = 0;
  if (g.over) { timer = clockFace(g.over.run).text; prog = g.over.run.left / CAP; }
  else if (g.open) { timer = openClock(g.open.run).text; prog = 1 - g.open.run.left / SECS; $('score').textContent = g.open.run.score.toFixed(1); }
  else if (g.daily) { timer = clock(Math.max(0, g.daily.t)); prog = 1 - g.daily.t / SESSION_SECONDS; }
  else if (sp.gates.length && !g.line.done && !g.line.off) { timer = clock(g.line.t); prog = g.line.next / sp.gates.length; }
  else if (sp.gates.length && g.line.done) { timer = clock(g.line.t); prog = 1; }
  else { timer = clock(g.sessionT); prog = 0; }
  $('timer').textContent = timer;
  const mini = isTouch && (!goalCard.open(performance.now()) || slipUp || (!!tut && !tut.done && innerWidth > innerHeight));      // (on its side there is no room for the goals and a lesson, and a combo between them)
  if (mini !== $('hCenter').classList.contains('mini')) $('hCenter').classList.toggle('mini', mini);
  $('prog').style.width = (prog * 100).toFixed(1) + '%';
  let lbl = combo.label, val = combo.tricks.length ? `${fmt(combo.base)} × ${combo.mult}` : '';
  if (bombing()) { lbl = (lbl ? lbl + ' + ' : '') + `Hill Bomb ${distText(s.hill.drop)}`; val = val || ' '; }
  if (g.live) { lbl = (lbl ? lbl + ' + ' : '') + g.live; val = val || ' '; }
  else if (s.air && s.flip) lbl = (lbl ? lbl + ' + ' : '') + s.flip.spec.name;
  else if (s.grab) lbl = (lbl ? lbl + ' + ' : '') + s.grab.name;
  $('cLbl').textContent = isTouch ? comboTail(lbl) : lbl; $('cVal').textContent = val;
  const bal = needleOf(s);
  if ($('bal').classList.toggle('hide', bal === null) !== balOff) { balOff = !balOff; if (!balOff && cards.up) lookAtCards(0); }      // (a card that is up makes room in the same frame, not at its next look)
  if (bal !== null) $('bal').firstElementChild.style.left = (50 + Math.max(-1, Math.min(1, bal)) * 50) + '%';
  $('charge').classList.toggle('hide', !(s.grounded && s.charge > 0));
  $('charge').firstElementChild.style.width = (s.charge * 100) + '%';
}

// ---------------- camera ----------------
// camera.js: every move eased, speed and acceleration capped, so the view never jerks
function updatePlayCamera(dt, s, inp = null) {
  const cam = scene.camera;
  if (maker.on) { maker.frame(dt, push2(), cam); scene.setHeading && scene.setHeading(maker.view.yaw); scene.skater.root.visible = true; scene.followShadow({ x: maker.at.x, y: s.pos.y, z: maker.at.z }); return; }
  // a rival's go (duel.js): the same camera on them
  if (duel && duelCam.on) {
    const at = duel.pose(), c = duelCam.cam.update(dt, riderOf(at), level.world, { mode: 0, fov: settings.fov, touch: isTouch });
    cam.position.set(c.pos.x, c.pos.y, c.pos.z); if (Math.abs(cam.fov - c.fov) > 0.01) { cam.fov = c.fov; cam.updateProjectionMatrix(); }
    cam.lookAt(c.look.x, c.look.y, c.look.z); scene.setHeading && scene.setHeading(c.heading); scene.skater.root.visible = true; scene.followShadow(at.pos);
    return;
  }
  // watching a friend (spectate.js): the same chase camera, on their ghost; riding takes it back
  if (watch.on) {
    const r = watch.update(dt, crew.liveGhosts(level.world), level.world, inp, { fov: settings.fov, touch: isTouch });
    if (r && r.cam) {
      const c = r.cam;
      cam.position.set(c.pos.x, c.pos.y, c.pos.z);
      if (Math.abs(cam.fov - c.fov) > 0.01) { cam.fov = c.fov; cam.updateProjectionMatrix(); }
      cam.lookAt(c.look.x, c.look.y, c.look.z);
      scene.setHeading && scene.setHeading(c.heading);
      scene.skater.root.visible = true;
      scene.followShadow(r.ghost.s.pos);            // the sun's shadows cover where they are
      watchBar(r);
      return;
    }
    if (r && r.hold) return;                      // a missed update or two: hold the view
    endWatch(r && r.stopped);
  }
  const c = chase.update(dt, s, level.world, { mode: g.camMode, fov: settings.fov, touch: isTouch, look: padLook });
  cam.position.set(c.pos.x, c.pos.y, c.pos.z);
  if (Math.abs(cam.fov - c.fov) > 0.01) { cam.fov = c.fov; cam.updateProjectionMatrix(); }
  cam.lookAt(c.look.x, c.look.y, c.look.z);
  scene.setHeading && scene.setHeading(c.heading);
  scene.skater.root.visible = c.rider;
  scene.followShadow(s.pos);
}

// the bar while you watch someone: who, what they're doing, previous / next rider, back to riding
const watch = new Spectator();
function startWatch(id) {
  if (!watch.start(id, crew.liveGhosts(level && level.world))) return toast('They haven\'t moved yet', 'bad');
  $('watchBar').classList.remove('hide');
  document.body.classList.add('watching');
  placeWatchBar();
  watchShown = '';
}
// the bar takes the run clock's place at the top (hidden while you watch): clear of the side
// panels, the tool buttons and the thumb controls on every screen
function placeWatchBar() {
  const b = $('watchBar'), r = $('hCenter').getBoundingClientRect();
  if (!r.width) { b.style.left = b.style.top = b.style.width = b.style.transform = ''; return; }
  const w = Math.min(Math.max(r.width, 260), innerWidth - 24), x = Math.max(12, Math.min(innerWidth - 12 - w, r.left + r.width / 2 - w / 2));
  Object.assign(b.style, { left: x + 'px', top: r.top + 'px', width: w + 'px', transform: 'none' });
}
addEventListener('resize', () => { if (watch.on) placeWatchBar(); });
let watchShown = '';
function watchBar(r) {
  const key = r.name + '|' + r.doing;
  if (key === watchShown) return;                 // only touch the DOM when it changes
  watchShown = key;
  $('wbName').textContent = r.name;
  $('wbDoing').textContent = r.doing;
}
function endWatch(why) {
  watch.stop();
  $('watchBar').classList.add('hide');
  document.body.classList.remove('watching');
  chase.reset();                                   // a clean cut back to you
  if (why === 'gone') toast('They left the session', '', 1800);
}
$('wbPrev').onclick = () => { if (watch.on) { watch.cycle(crew.liveGhosts(level && level.world), -1); watchShown = ''; } };
$('wbNext').onclick = () => { if (watch.on) { watch.cycle(crew.liveGhosts(level && level.world), 1); watchShown = ''; } };
$('wbRide').onclick = () => { if (watch.on) endWatch('ride'); };

// tap a friend's skater (phone) or click them (desktop): a little card with Watch / Skate to.
// While you watch, a tap on another rider just switches to them.
let tapDown = null, popTimer = 0, popId = null;
function hideRiderPop() { clearTimeout(popTimer); popId = null; $('riderPop').classList.add('hide'); }
function riderAt(x, y) {
  if (g.view !== 'play' || g.replay || !crew.session || anyModal() || maker.on) return null;
  crew.liveGhosts(level && level.world);
  return pickRider(scene.ghostSpots(), (p) => scene.screenOf(p), x, y);
}
function showRiderPop(id, x, y) {
  const sp = scene.ghostSpots().find((r) => r.id === id);
  if (!sp) return;
  const pop = $('riderPop');
  $('rpName').textContent = sp.name || 'Skater';
  popId = id;
  pop.classList.remove('hide');
  const q = scene.screenOf(sp.pos), at = popAt(q.on ? q : { x, y }, pop.offsetWidth, pop.offsetHeight, innerWidth, innerHeight, 12);
  pop.style.left = Math.round(at.x) + 'px'; pop.style.top = Math.round(at.y) + 'px';
  clearTimeout(popTimer); popTimer = setTimeout(hideRiderPop, 5000);
}
// (timed by when the finger moved, not when a busy phone got round to it: a hitch turned taps into long presses)
$('c').addEventListener('pointerdown', (e) => { tapDown = { x: e.clientX, y: e.clientY, t: e.timeStamp }; if (popId) hideRiderPop(); });
$('c').addEventListener('pointerup', (e) => {
  const up = { x: e.clientX, y: e.clientY, t: e.timeStamp };
  if (!isTap(tapDown, up)) return;
  tapDown = null;
  const id = riderAt(up.x, up.y);
  if (!id) return;
  if (watch.on) { if (watch.id !== id) { watch.start(id, crew.liveGhosts(level && level.world)); watchShown = ''; } return; }
  showRiderPop(id, up.x, up.y);
});
// friends off screen: a marker on the edge of the open part of the screen points the way (name,
// how far); tap it for the same card. The open part = clear of the HUD cards and thumb controls.
let edgeBox = null, edgeBoxAt = 0, edgeAt = 0;
const edgeEls = new Map();
function openBox() {
  const vw = innerWidth, vh = innerHeight, box = { l: 8, t: 8, r: vw - 8, b: vh - 8 };
  for (const el of document.querySelectorAll('#hud .tl, #hud .tr, #hCenter, #stTop, #tools, #stick, #tbtns')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue;
    if (r.height > vh * 0.4 && r.left > vw * 0.6) box.r = Math.min(box.r, r.left - 8);          // a side column of tools
    else if (r.top < vh * 0.35 && r.bottom < vh * 0.6) box.t = Math.max(box.t, r.bottom + 8);   // cards along the top
    else if (r.top > vh * 0.45) box.b = Math.min(box.b, r.top - 8);                              // thumb controls / tool row
  }
  if (box.b - box.t < 80) { box.t = vh * 0.3; box.b = vh * 0.7; }
  return box;
}
function hideEdges() { for (const el of edgeEls.values()) el.classList.add('hide'); }
function riderEdges(now) {
  const show = g.view === 'play' && !g.replay && !watch.on && crew.session && crew.session.peers && crew.session.peers.size && !anyModal();
  if (!show) { if (edgeEls.size) hideEdges(); return; }
  if (now - edgeAt < 66) return;                   // 15 times a second is plenty for a pointer
  edgeAt = now;
  if (!edgeBox || now - edgeBoxAt > 1000) { edgeBox = openBox(); edgeBoxAt = now; }
  const vw = innerWidth, vh = innerHeight, mw = 62, mh = 24;   // half a marker: it sits inside the box
  const inner = { l: edgeBox.l + mw, t: edgeBox.t + mh, r: Math.max(edgeBox.l + mw, edgeBox.r - mw), b: Math.max(edgeBox.t + mh, edgeBox.b - mh) };
  const seen = new Set(), spots = scene.ghostSpots();
  for (const sp of spots) {
    const q = scene.screenOf(sp.pos), e = q && edgeSpot(q.n, vw, vh, inner);
    let el = edgeEls.get(sp.id);
    if (!e) { if (el) el.classList.add('hide'); continue; }
    seen.add(sp.id);
    if (!el) {
      el = document.createElement('button');
      el.type = 'button'; el.className = 'er hide';
      el.innerHTML = '<i aria-hidden="true"><svg viewBox="0 0 12 12" width="13" height="13"><path d="M2 1.5 11 6 2 10.5 4.6 6z" fill="currentColor"/></svg></i><b></b><span></span>';
      el.onclick = () => { const r = el.getBoundingClientRect(); showRiderPop(sp.id, r.left + r.width / 2, r.top); };
      $('edgeRiders').appendChild(el); edgeEls.set(sp.id, el);
    }
    const d = Math.hypot(sp.pos.x - s.pos.x, sp.pos.z - s.pos.z), far = farText(d < 100 ? Math.round(d) : Math.round(d / 10) * 10);
    const name = sp.name || 'Skater';
    if (el.dataset.k !== name + far) { el.dataset.k = name + far; el.children[1].textContent = name; el.children[2].textContent = far; el.setAttribute('aria-label', `${name}, ${far} away`); }
    el.style.setProperty('--c', sp.color || '#58c4ff');
    el.style.transform = `translate(${Math.round(e.x)}px,${Math.round(e.y)}px) translate(-50%,-50%)`;
    el.children[0].style.transform = `rotate(${e.angle.toFixed(2)}rad)`;
    el.classList.remove('hide');
  }
  for (const [id, el] of edgeEls) if (!seen.has(id)) { if (!spots.some((x) => x.id === id)) { el.remove(); edgeEls.delete(id); } else el.classList.add('hide'); }
}
addEventListener('resize', () => { edgeBox = null; });
$('rpWatch').onclick = () => { const id = popId; hideRiderPop(); if (id) startWatch(id); };
$('rpGo').onclick = () => { const id = popId; hideRiderPop(); if (id) crew.goTo(id); };

// ---------------- hash ----------------
// in a party the page link is the party's, so a reload (or a copied address) brings you back to it
function setHash(h) {
  g.hash = h;
  if (crew.party) h = 'party/' + crew.party.code;
  try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch { /* sandboxed */ }
}
// load a park from its key (a Kickline City spot, a mapped OSM park, a featured park), then `after`
function skateKey(key, lat, lon, name, after) {
  if (key.startsWith('city:')) { const wait = openCity(key.slice(5)); return wait ? wait.then(() => { if (g.view === 'play') after(); }) : after(); }
  const isOsm = /^(way|node|relation)\//.test(key);
  return skatePlace({ id: isOsm ? key : null, osm: isOsm, name: name || 'Session', lat, lon, ...(featured(key) ? trip(featured(key)) : {}) }, 'free').then(() => { if (g.view === 'play') after(); });
}
// (the address the change was to: by the time it is heard of, a place that just finished loading may have put its own there)
function fromHash(e) {
  const h = (e && e.newURL ? new URL(e.newURL).hash : location.hash).slice(1);
  if (!h) return;
  if (h === 'daily') return playDaily();
  if (/^stop-\d{1,2}$/.test(h)) return playStop(+h.slice(5));
  if (/^overtime-[\w-]+$/.test(h)) return playOver(h.slice(9));
  if (h === 'final') return playFinal();
  if (/^open-[\w-]+$/.test(h) && isOpen(h.slice(5))) return playOpen(h.slice(5));
  if (/^vs-[a-z]+$/.test(h)) return playRival(RIVALS.findIndex((r) => r.id === h.slice(3)) + 1 || 1);
  const sk = parseSkaterHash('#' + h);
  if (sk) { crew.ready.then(() => openProfile(sk)); return; }
  const pc = parsePartyHash(h);
  if (pc) { if (!crew.party || crew.party.code !== pc) crew.joinParty(pc).then(() => crew.open()); return; }
  const jn = parseJoin(h);
  if (jn) {
    // an invite link: load the park, then join the private session
    return skateKey(jn.key, jn.lat, jn.lon, 'Session', () => crew.join({ invite: jn.invite }));
  }
  const sp = !APP && /^spot\/([^/]{1,80})\/(-?[\d.]+,-?[\d.]+)?\/([^/]{0,160})\/([\w-]{7,210})(?:\/(\d{1,7}))?$/.exec(h);
  if (sp) {
    // a spot somebody built: the park first, then what they put there
    const un = (t) => { try { return decodeURIComponent(t); } catch { return ''; } }, k = un(sp[1]), [lat, lon] = (sp[2] || '').split(',').map(Number); if (!k || (!k.startsWith('city:') && !(Math.abs(lat) <= 90 && Math.abs(lon) <= 180))) return;
    maker.gift = { key: k.startsWith('city:') && !madePlace(k.slice(5)) ? 'city' : k, text: sp[4], to: sp[5] }; return skateKey(k, lat, lon, un(sp[3]).slice(0, 40), () => {});
  }
  const ln = !APP && /^line\/([^/]{1,80})\/(-?[\d.]+,-?[\d.]+)?\/([^/]{0,160})\/([\w-]{40,1500})(?:\/([\w-]{7,210}))?$/.exec(h);
  if (ln) {
    // a line somebody sent: the park, what it was skated on, and then you're at its start
    const un = (t) => { try { return decodeURIComponent(t); } catch { return ''; } }, k = un(ln[1]), [lat, lon] = (ln[2] || '').split(',').map(Number); if (!k || (!k.startsWith('city:') && !(Math.abs(lat) <= 90 && Math.abs(lon) <= 180))) return;
    if (!liner.sent(k, ln[4], ln[5])) return toast('That line did not come through whole. Ask for the link again', 'bad', 3600);
    if (ln[5]) maker.gift = { key: k.startsWith('city:') && !madePlace(k.slice(5)) ? 'city' : k, text: ln[5] }; return skateKey(k, lat, lon, un(ln[3]).slice(0, 40), () => {});
  }
  if (featured(h)) return skatePlace(trip(featured(h)), 'free');
  if (h === 'story' && storyMod) return openStory();
  if (h === 'city') return openCity();
  const cw = createWorld();
  if (cw.spot(h) || madePlace(h)) return openCity(h);
}
addEventListener('hashchange', fromHash);
/** From the app's icon (home.js quickList): go there, unless that is where you are skating */
function goTo(h) { if (g.view === 'play' && (location.hash === '#' + h || (level && level.key === h))) return false; closeAll(); history.replaceState(null, '', '#' + h); fromHash(); return true; }

// Dynamo wheels shine as you roll (dynamo.js): in the story's dark city, and after dark anywhere once they are on your board
const spark = new Dynamo();
function shine(dt, view) {
  const v = Math.hypot(s.vel.x, s.vel.z), k = spark.tick(dt, s.walk || s.bail > 0 ? 0 : v), on = story && story.on ? story.shines : false, own = !on && scene.lampBase > 0.5 && prog.d.look.wheels === 'wheels-dynamo';
  const yaw = v > 1 ? Math.atan2(s.vel.x, s.vel.z) : view.yaw; scene.setBeam(view.pos.x, view.pos.y + 0.12, view.pos.z, yaw, on ? 1.5 * k : own ? 0.9 * k : 0);
}

// ---------------- story mode (story/game.js; the app only) ----------------
if (storyMod) {
  story = new storyMod.StoryGame({
    five: (id) => fives.pose(id),
    store, prog, sound, settings, toast, scene, chase, combo, CTL, fmt, clock, anyModal, openBox, saveProgress, cars: carSpots, s: () => s, level: () => level, mood: (m) => scene.holdMood(m), build: buildFor, building: () => !!maker && maker.on, travel: () => openStory(), holding: () => tow && tow.car, spark,
    // a clean cut: no blend from the last place, nothing still held
    cut: () => { if (tow) letGo(); edges.clear(); stepClock.reset(); prevPose = stillView = null; g.live = null; combo.hold = false; sound.grind(false); },
  });
}
// (in the town the story is in; the other one takes a moment to load, and can be called off)
async function openStory() { const { place } = story.T; await openCity(place, 'story'); if (g.mode === 'story' && !story.on && (level.made || 'harbor-plaza') === place) story.enter(); }
function storyCard() {
  const box = $('stMenu'); if (!box || !story) return;
  box.innerHTML = story.menuHTML(); $('stStart').onclick = openStory;
}

// ---------------- loop ----------------
// The picture fits itself to the device (perf.js Fit): it starts where this device settled last time and
// steps down or up from there while you skate. Switched off (Settings), everything is always drawn in full.
const dayNo = () => Math.floor(Date.now() / 86400000);
const fit = new Fit();
function refit() {
  const P = pictureOf(settings, devicePixelRatio || 1), save = !!settings.saver; if (!save && (settings.autoRes === false || P.fixed)) { scene.setRung(null); return; }
  const w = innerWidth || 1280, h = innerHeight || 720, q = markOf(settings) + (save ? '+saver' : '');
  const list = rungs({ w, h, dpr: devicePixelRatio || 1, cap: save ? saverCap(P.cap) : P.cap, post: P.pass, steady: !!settings.steadyGL });
  // (turning the phone or resizing the window keeps the sharpness it had)
  const note = store.get('fit', { rung: null }), same = fit.q === q && list.findIndex((r) => sameRung(r, fit.rung));
  let at = same >= 0 && same !== false ? same : startRung(list, { w, h, touch: coarse, note: note.rung ? note : null, day: dayNo(), q });
  if (save && fit.q !== q) { const was = fit.q === markOf(settings) ? fit.rung : note.rung && note.q === markOf(settings) ? note.rung : null; if (was) at = Math.max(at, saverStart(list, was.pr)); }
  fit.set(list, at);
  fit.q = q; scene.setRung(fit.rung);
}
function fitted(rung) {
  scene.setRung(rung);
  if (!settings.saver) store.set('fit', { q: markOf(settings), day: dayNo(), rung });      // (what the phone can do isn't asked while it saves)
}
// ---- the stick and the buttons where you put them (pads.js, padroom.js: fetched once there is something to put)
let padRoom = null, padsAt = null;
function padsRoom() {
  return (padsAt = padsAt || import('./padroom.js').then((m) => (padRoom = new m.PadRoom({ kept: () => settings.pads, keep: (p) => { settings.pads = p; store.set('settings', settings); }, teaching: () => !!tut && !tut.done, still: () => g.view !== 'play' || !!g.replay || paused(), closed: () => { if (padRoom.back) open('settings'); } })))).catch(() => { padsAt = null; return null; });
}
// the page to choose them on, and what is printed on them here (a French W key says Z)
let keyRoom = null, keyRoomAt = null, keyLabels = null;
function keysChanged() { keys.clear(); dirOrder.length = 0; sayPage(document, CTL); renderKeys(); drawLearn(); renderTut(); if (maker.on) $('mkTip').textContent = (maker.job && maker.job.tip) || msg('buildTip', CTL); }
if (!isTouch && navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then((m) => { keyLabels = m; setKeys(theKeys(), m); keysChanged(); }).catch(() => { /* (not told inside another page) */ });
for (const [id, from] of [['sKeys', 'settings'], ['hKeys', 'help']]) $(id).onclick = async () => {
  try { const m = await (keyRoomAt = keyRoomAt || import('./keyroom.js')); keyRoom = keyRoom || new m.KeyRoom({ keys: theKeys, labels: () => keyLabels, keep: (to) => { settings.keys = to; store.set('settings', settings); setKeys(to); keysChanged(); }, closed: () => { if (keyRoom.back) open(keyRoom.back); } }); } catch { keyRoomAt = null; return toast('That did not load', 'bad'); }
  if ($(from).classList.contains('hide')) return; closeAll(); keyRoom.back = from; keyRoom.open();
};
if (isTouch && settings.pads) padsRoom().then((r) => r && r.lay());
for (const [id, from] of [['sPads', 'settings'], ['hPads', 'help']]) $(id).onclick = async () => { const r = await padsRoom(); if (!r) return toast('That did not load', 'bad'); if ($(from).classList.contains('hide')) return; closeAll(); r.back = from === 'settings'; r.open(); };
function resize() { scene.resize(innerWidth, innerHeight); refit(); globe.resize(); }
addEventListener('resize', resize);
if (APP) addEventListener('resize', () => { const e = document.activeElement; if (e && /^(INPUT|TEXTAREA)$/.test(e.tagName)) setTimeout(() => e.scrollIntoView({ block: 'nearest' }), 60); });      // (the keyboard came up: the page is shorter now, MainActivity.java)
resize();

const DT = 1 / 120;
const stepClock = new FixedClock(DT);
let last = performance.now(), prevPose = null, stillView = null, lastDraw = 0, steady = false; const busy = new Busy();
const cap = new FrameCap(), autoCap = new AutoCap();
const rate = { ms: 0, fps: 0 };         // how fast it has been going while you skate, for the settings
let autoFps = 0, hot = false, flat = false, lastBeat = 0;
// low battery (not charging, 20% or less) or a hot, throttling device: hold 60 on fast screens
const drain = new Drain(); let told = false;
if (navigator.getBattery) navigator.getBattery().then((b) => {
  const f = () => {
    flat = !b.charging && b.level <= 0.2; drain.level(b.level, b.charging); drawSaver();
    // (said once, while there is still something to save)
    if (!told && !settings.saver && !b.charging && b.level <= SAVER.LOW && isTouch && g.view === 'play' && !(story && story.on && story.frozen)) { told = true; toast(`Battery at ${Math.round(b.level * 100)}%. Save battery is in the settings`, '', 4200); }
  };
  f(); b.addEventListener('levelchange', f); b.addEventListener('chargingchange', f);
}).catch(() => {});
document.addEventListener('visibilitychange', () => { drain.reset(); if (!document.hidden) drawSaver(); dayTurned(); });
setInterval(() => { dayTurned(); if (!document.hidden && (g.view !== 'play' || !$('settings').classList.contains('hide'))) drawSaver(); }, 10000);
// the offline app's menu and the settings: the time and the battery, which a full-screen app hides, and the saver's switch
function drawSaver() {
  const box = $('saver'), line = batteryLine(drain, APP ? new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''), on = !!settings.saver;
  $('sSaver').checked = on; $('sBatt').textContent = line;
  if (!APP || !box) return;
  box.classList.remove('hide');
  if (!box.firstChild) {
    box.innerHTML = '<small></small> <button class="btn" type="button"></button>';
    box.lastChild.onclick = () => { $('sSaver').checked = !settings.saver; $('sSaver').dispatchEvent(new Event('input')); };
  }
  box.firstChild.textContent = line; const b = box.lastChild; b.textContent = `Save battery: ${on ? 'on' : 'off'}`; b.setAttribute('aria-pressed', on); b.classList.toggle('go', on);
}
if (globalThis.PressureObserver) try { new PressureObserver((recs) => { const st = recs[recs.length - 1].state; hot = st === 'serious' || st === 'critical'; }).observe('cpu'); } catch { /* not allowed here */ }
// ---- the radio (radio/radio.js): fetched when somebody turns it on ----
let radio = null, radioDue = null, onAirAt = 0;
function tuneRadio(say = false) {
  if (!settings.radio) { if (radio) radio.tune(null); return drawOnAir(); }
  if (!radio) { radioDue = radioDue || import('./radio/radio.js').then((m) => { radio = new m.Radio(); radio.stations = m.STATIONS; tuneRadio(say); }).catch(() => { radioDue = null; }); return; }
  radio.volume(settings.radioVol ?? 0.6); if (sound.ctx) radio.tune(settings.radio, sound.ctx, sound.master); drawOnAir(); const p = say && radio.playing(); if (p) toast(`${radio.stations.find((q) => q.id === p.station).name}: ${p.title}`, '', 2200);
}
function radioTick(dt) {
  if (!settings.radio || (room && room.on)) return; if (!radio || radio.station !== settings.radio || radio.ctx !== sound.ctx) { if (sound.ctx) tuneRadio(); return; }
  const play = g.view === 'play' && s && !anyModal() && !paused(); rideAir = play && !s.grounded && !s.grind && !s.walk ? rideAir + dt : 0; radio.tick({ air: rideAir, line: play ? combo.tricks.length : 0, slam: play && s.bail > 0, away: !play && !g.replay });
  if ((onAirAt -= dt) < 0) { onAirAt = 2; if (!$('settings').classList.contains('hide')) drawOnAir(); }
}
let rideAir = 0;
function drawOnAir() { const p = radio && settings.radio ? radio.playing() : null, S = p && radio.stations.find((q) => q.id === p.station); $('onAir').textContent = p ? `On the air: ${p.title}, ${p.bpm} beats a minute. ${S.about[0].toUpperCase()}${S.about.slice(1)}.` : ''; for (const id of ['sRadioVol', 'lRadioVol']) $(id).hidden = !settings.radio; }
function bindRadio() {
  const el = $('sRadio'), vol = $('sRadioVol'); for (const [id, name] of RADIO) el.add(new Option(name, id)); if (!RADIO.some(([id]) => id === settings.radio)) settings.radio = ''; el.value = settings.radio; vol.value = settings.radioVol ?? 0.6; drawOnAir();
  el.addEventListener('input', () => { settings.radio = el.value; if (el.value && !settings.sound) { settings.sound = true; $('sSound').checked = true; } store.set('settings', settings); sound.wake(settings.sound); sound.enabled(settings.sound); tuneRadio(true); });
  vol.addEventListener('input', () => { settings.radioVol = Number(vol.value); store.set('settings', settings); if (radio) radio.volume(settings.radioVol); });
}
function frame(now) {
  const save = !!settings.saver && g.view === 'play';
  // saving battery: nothing at all happens between two pictures
  if (save && !cap.ok(now, SAVER.FPS)) { autoCap.light(now - lastBeat); lastBeat = now; requestAnimationFrame(frame); return; }
  lastBeat = now;
  if (PORTAL) portalTick();
  const raw = now - last; drain.tick(raw / 1000); padTick(now, Math.min(0.05, Math.max(0, raw / 1000))); thumbTick(now);
  // rAF's timestamp is the frame's start, which can be a little BEFORE the performance.now() taken at
  // load: never feed a negative step to the camera (it turned its position into NaN for good)
  const dt = Math.max(0, Math.min(0.05, raw / 1000)); last = Math.max(last, now);
  const modal = g.view === 'play' && anyModal(), still = g.view === 'play' && paused();
  g.time += dt; radioTick(dt);
  if (g.view === 'play' && s && level) {
    let view = s, skDt = dt;
    if (!still && g.replay) {
      const rf = replayFrame(dt);
      view = stillView = rf.frame; skDt = rf.dt;
    } else if (!still) {
      s.grav = settings.moon || (crew.party && crew.party.opts.moon) ? MOON : 1;   // moon gravity fun mode
      s.pace = tagOn() && crew.party.round.tag.it === crew.party.me.id ? TAG.pace : 1;
      // story: a conversation, a countdown or a card holds you still; the city goes on around you
      const held = maker.on || liner.hold || (!!story && story.frozen), inp = held ? emptyInput() : duelInput(readInput(dt));
      if (held) { edges.clear(); inp.push = inp.brake = false; }
      const jx = s.pos.x, jz = s.pos.z;
      // fixed 120 Hz physics; the screen draws a blend of the last two steps (smooth at 60/144/165 Hz)
      for (let n = held ? 0 : stepClock.advance(dt); n > 0; n--) {
        prevPose = { pos: { ...s.pos }, yaw: s.yaw };
        const inn = withPress(inp, edges.take());
        if (tow && s.bail <= 0 && towStep(level.world, s, inn, tow, DT)) continue;
        if (tow) letGo();
        if (s.air) flight.move(s.pos, DT, streetCars());
        handle(s.walk ? walkStep(level.world, s, inn, DT) : step(level.world, s, inn, DT));
        if (level.world.water) wade();
      }
      driveCars(dt, inp); trainTick(); boatTick(); birdTick(dt);
      const bp = held ? s : blendPose(prevPose, s, stepClock.alpha);
      // a snap in the physics (onto a rail, out of a lip trick) is drawn as a quick slide, not a jump
      view = Object.assign(Object.create(s), { pos: poseSm.apply(bp.pos, s.vel, dt), yaw: bp.yaw });
      const snap = snapRide(view, g.time); replays.push(snap); if (takes.due && takes.tick(g.time, () => replays.f, (a, b) => street.cut(a, b), sheet)) { shelve(); if (takes.list.length === PART.least && !store.get('parts', 0)) { store.set('parts', 1); toast(`${PART.least} good lines kept. Replay cuts them into a video`, 'good', 3600); } } if (!held) liner.ride(snap, combo.tricks.length); if (duel) duel.ride(snap);            // the last few seconds, for an instant replay (Z) and a line to skate behind
      maker.ride(g.time, s, combo.tricks.length > 0); hillTick(); banked(combo.tick(dt, s.grounded && !s.grind && s.bail <= 0 && !bombing()));
      if (!maker.on) updateLine(dt); tourAt();
      g.sessionT += dt;
      if (g.daily && !g.daily.over) {
        g.daily.t -= dt;
        runGoal(null);
        if (g.daily.t <= 0) endDaily();
      }
      if (g.over) overTick(dt); if (g.open) openTick(dt); judgedTick(dt);
      if (!held) buzz.tick(s, g.time);
      sound.roll(!held && !s.walk && ((s.grounded && !s.grind && s.bail <= 0) || s.wallride) ? Math.hypot(s.vel.x, s.vel.z) : 0);
      // concrete joints go clack-clack under the wheels on flat ground (feel.js)
      if (!s.walk && s.grounded && !s.grind && s.bail <= 0 && jointsCrossed(jx, jz, s.pos.x, s.pos.z) && level.world.as(s.pos.y, () => level.world.normal(s.pos.x, s.pos.z)).y > 0.95) sound.joint(Math.hypot(s.vel.x, s.vel.z), WHEELBASE);
      sound.wind(!s.grounded && !s.grind ? Math.hypot(s.vel.x, s.vel.y, s.vel.z) : 0);
      sound.tick();                                  // renew the loop leases; they fade if frames stop
      // (put somewhere else by the story: the camera starts from there, not from where you were this frame)
      if (story && story.on && story.tick(dt)) view = Object.assign(Object.create(s), { pos: { ...s.pos }, yaw: s.yaw });
      fiveTick(dt, view);
      if (!(story && story.on && story.camera(dt))) updatePlayCamera(dt, view, inp);
      if (birds) scene.drawBirds(birds);
      updateHUD(); if (duel) { duelBar(); if (duel.over && !duel.shown && duel.t - duel.since > 2.2) endDuel(); }
      if (tut && tut.tick(s)) tutDone();
      if (firstTip && g.time - g.tipT > TIP_SECS) tipOff();
      if (!s.walk && s.grounded && s.bail <= 0) prog.roll(Math.hypot(s.vel.x, s.vel.z) * dt);
      if (!!s.walk !== walkUI) setWalkUI(!!s.walk);
      if (isTouch) setLowUI(s.manual || s.walk ? '' : s.powerslide && !s.powerslide.save ? 's' : s.tuck ? 't' : '');
      if (isTouch && !!s.manual !== flatUI) setFlatUI(!!s.manual);
      progTick(dt);
      stillView = view;
    } else {
      // exactly as you were the moment it opened: the board, the pose, the clock between two physics steps
      skDt = 0; if (stillView) view = stillView;
      if (!modal && !g.replay && !(story && story.on && story.camera(dt))) updatePlayCamera(dt, view);
    }
    const R = g.replay; if (!R || !R.f || still) stood = null; else { if (!stood || stood.f !== R.f) stood = { f: R.f, t: null }; if (R.held) for (const [t, d] of runUp(R.f, stood.t, R.t)) scene.updateSkater(frameAt(R.f, t).frame, d); stood.t = R.t; }      // (a picture that stands still, moved to: they get there as they would have)
    scene.updateSkater(view, skDt); const hit = scene.skater.takeThud(); if (hit > 1.4 && g.time - hitAt > 0.1) { hitAt = g.time; sound.body(Math.min(1, hit / 5)); } shine(still ? 0 : dt, view);
    maker.tick(now); if (maker.go) toBuilt();                                 // (also with a menu open: friends are still building)
    // (friends see you stand still, not coast on and snap back)
    crew.extra = duel ? duel.tick(still ? 0 : dt, s) : liner.tick(still ? 0 : dt, tState.push || tState.ollie || (padNow && (padNow.y < -0.5 || padNow.down.includes(0))) || has('KeyW', 'ArrowUp', 'Space'));
    const also = crew.also = localsTick(still ? 0 : dt, view); betTick(still ? 0 : dt, also);
    if (!crew.session && (crew.extra || also || liner.drawn)) scene.updateGhosts([...(crew.extra ? [crew.extra] : []), ...(also || [])], still ? 0 : dt, level.world); liner.drawn = !!(crew.extra || also); if (!still) hearTick(dt, ridersHeard([...crew.liveGhosts(level.world), ...(crew.extra ? [crew.extra] : []), ...(also || [])]));
    if (crew.session && crew.session.friends && !liner.can()) crew.session.shareLine(liner.mine());
    crew.tick(still ? Object.assign(Object.create(s), { vel: { x: 0, y: 0, z: 0 }, pushPhase: 0 }) : s, dt, level.world);
    raceTick(); tagTick(); keepTick(); bingoTick(); if (river.tick(still ? 0 : dt, race.wet)) { race.out = race.id; toast('The river got you', 'bad', 2600); } riderEdges(now);
    scene.pulse(g.time);
    const alone = !(crew.session && crew.session.peers && crew.session.peers.size);
    const idle = modal && alone && !scene.swap;                                 // (another picture is being made ready: a few programs a frame)
    const auto = !save && settings.fpsCap === 'auto';
    const capFps = save ? SAVER.FPS : auto ? autoFps : Number(settings.fpsCap) || 0;
    busy.tick(raw);
    if (idle ? shouldDraw(now, lastDraw, true, undefined, busy.ms) : save || cap.ok(now, capFps)) {
      // the res scaler reads the time between two drawn play frames (menu frames are cheap on
      // purpose and capped frames skip refreshes: neither says anything about the GPU), in 60 fps terms
      const measured = steady && !modal && !document.hidden && !scene.swap;
      if (measured) { const ms = Math.min(500, now - lastDraw); rate.ms = rate.ms ? rate.ms * 0.96 + ms * 0.04 : ms; rate.fps = 1000 / rate.ms; }
      if (!measured) fit.rest();
      else if (settings.autoRes !== false && !scene.picture.fixed) { const r = fit.sample(capOf(now - lastDraw, capFps), beatOf(autoCap.refresh)); if (r) fitted(r); }
      if (measured && auto) autoFps = autoCap.sample(now - lastDraw, now, hot || flat);
      else autoCap.light(raw);
      tickWeather(Math.min(0.1, (now - (sky.t || now)) / 1000)); sky.t = now; scene.render(); lastDraw = now; steady = !modal; busy.drawn();
      if (story && story.on) story.shoot(scene.renderer.domElement);
      if (clipper && clipper.on && g.replay) clipper.frame(g.replay.t, g.replay.end, room && room.on ? room.words() : null);
      if (g.onDrawn && g.view === 'play') { const f = g.onDrawn; g.onDrawn = null; setTimeout(f, 0); }
    } else autoCap.light(raw);                       // a skipped draw: the refresh interval itself
  } else autoCap.light(raw);
  requestAnimationFrame(frame);
}

renderKeys();
bindSettings();
drawOffer(); drawSaver();
// (a link goes straight to its place: the list of spots waits until that has come up)
const listSpots = () => { if (!$('loading').classList.contains('hide')) { setTimeout(listSpots, 700); return; } spare(renderPanel); };
if (LAND || location.hash.length > 1) setTimeout(listSpots, 200); else { renderPanel(); growSplatEarly(); }      // (a link's own place needs every moment there is)
const readyLocker = () => { if (g.view === 'play' && $('loading').classList.contains('hide')) spare(theGarage); else setTimeout(readyLocker, 2000); };
setTimeout(readyLocker, 4000);
$('load').remove();
$('map').classList.remove('hide');
fromHash();
if (LAND) { openCity(LAND); g.onDrawn = () => {}; }   // (the portal hears "playing" once it is on screen)
if (g.view !== 'play' && !g.loadCtrl) globeUp();    // no link into a park (or one we don't know): the globe now
requestAnimationFrame(frame);
if (!store.get('seen2', { v: false }).v && (LAND || !location.hash)) { if (LAND) tipOn(); else open('welcome'); store.set('seen2', { v: true }); }
window.__kickline = { get bets() { return bets; }, stepBack, goTo, get deckRoom() { return deckRoom; }, openDeckRoom, addTrick, chase, get padOn() { return padOn; }, get keyRoom() { return keyRoom; }, theKeys, get pads() { return padRoom; }, get school() { return school; }, linkFor, get scape() { return scape; }, get stage() { return scapeMod && scapeMod.stage; }, get fans() { return fans; }, get sky() { return sky; }, get locals() { return locals; }, replays, layBeach, get studio() { return studio; }, takes, sheet, get room() { return room; }, get desk() { return desk; }, openCover, get radio() { return radio; }, get duel() { return duel; }, duelCam, river, sound, settings, get birds() { return birds; }, get prog() { return prog; }, get story() { return story; }, get maker() { return maker; }, get liner() { return liner; }, closeAll, openStory, get street() { return live; }, get folk() { return folk; }, get cars() { return cars; }, get tow() { return tow; }, get world() { return level && level.world; }, get s() { return s; }, g, combo, handle, skatePlace, openCity, scene, globe, space, crew, get level() { return level; }, area, teleportTo, openArea, paused, get garage() { return garage; }, lockerReady: theGarage, startWatch, get watch() { return watch; } };
