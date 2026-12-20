// Kickline Offline: the Android app (android/) runs this same game from files inside the APK, with
// no network needed. It loads index.html?app=android; the app's WebView also adds "KicklineAndroid"
// to its user agent. In app mode the menu skips the globe and real-world parks (they need map
// downloads) and lists the hand-built Kickline City spots: normal parks first, then the fun maps.

export function isApp(loc = globalThis.location, nav = globalThis.navigator) {
  try {
    if (loc && /[?&]app=android\b/.test(loc.search || '')) return true;
    return !!(nav && /KicklineAndroid/.test(nav.userAgent || ''));
  } catch { return false; }
}

// mega ramps, the superpipe, rooftop gaps, jump lines and hill bombs are the "fun" maps;
// plazas, bowls, minis, vert and the ditch are the normal parks
const FUN_KINDS = new Set(['Mega ramp', 'Halfpipe', 'Rooftops', 'Jump line', 'Hill bomb']);
export const isFun = (spot) => !!spot && (!!spot.special || FUN_KINDS.has(spot.kind));

// split Kickline City into the two offline menu groups, keeping the world's own order in each
export function offlineGroups(spots) {
  const parks = [], fun = [];
  for (const s of spots || []) (isFun(s) ? fun : parks).push(s);
  // the big specials (Titan Mega, Superpipe...) lead the fun list
  fun.sort((a, b) => (b.special ? 1 : 0) - (a.special ? 1 : 0));
  return { parks, fun };
}

// GPU safety for the app: if the phone's GPU drops the WebGL context (a GPU reset or out of graphics
// memory), the page reloads into the same spot one quality step lower, and remembers that, instead
// of leaving a frozen white screen. stepDown: high -> medium -> low (low stays low).
export function stepDown(q) { return q === 'high' ? 'medium' : 'low'; }

// ?q=low|medium|high in the app URL (the emulator check uses it to try each quality)
export function urlQuality(loc = globalThis.location) {
  const m = /[?&]q=(low|medium|high)\b/.exec((loc && loc.search) || '');
  return m ? m[1] : null;
}

// Pixel 10's PowerVR GPU driver is known to crash while destroying Vulkan pipelines, which is what
// ANGLE (WebGL under the Android WebView) does when a WebGL program is deleted. The app keeps every
// program and shader it ever compiled instead (a few dozen, a few MB at most): deleteProgram and
// deleteShader become no-ops. Returns how many deletions it has swallowed, for the diagnostics line.
export function keepPrograms(protos = [globalThis.WebGL2RenderingContext, globalThis.WebGLRenderingContext]) {
  const kept = { programs: 0, shaders: 0 };
  for (const C of protos) {
    if (!C || !C.prototype || C.prototype.__klKeep) continue;
    C.prototype.deleteProgram = function () { kept.programs++; };
    C.prototype.deleteShader = function () { kept.shaders++; };
    C.prototype.__klKeep = true;
  }
  return kept;
}

// GPU losses in a row: the third within 3 minutes stops the reload loop (the page shows a note)
export function lossLog(prev, now = Date.now()) {
  const list = (Array.isArray(prev) ? prev : []).filter((t) => now - t < 180000).concat(now);
  return { list, giveUp: list.length >= 3 };
}

// The app's starting quality. 1.0.2 forced Low on every phone because the emulator "crashed" on
// Medium/High; that turned out to be the emulator's own GPU mode (CI now uses swangle_indirect and
// plays Medium and High), and Bradley's Pixel 10 crash was the driver bug keepPrograms() works around.
// So from appQ 3 the app starts on Medium (real shadows and sky reflections), once: a phone that
// already lost its graphics (gpuLost) or a quality the player picked is left alone, and a later
// graphics reset still steps down (stepDown) and stays down.
export const APP_Q = 3;
export function appStartQuality(settings, lost) {
  const s = settings || {};
  if ((s.appQ || 0) >= APP_Q) return { quality: s.quality, appQ: s.appQ };
  if (lost) return { quality: s.quality || 'low', appQ: APP_Q };
  if (!s.appQ || (s.appQ === 2 && s.quality === 'low')) return { quality: 'medium', appQ: APP_Q };
  return { quality: s.quality, appQ: APP_Q };
}
