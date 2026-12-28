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

// The app's starting quality. Since appQ 4 a fresh install starts on High, which fits itself to the phone
// (perf.js Fit), except on a graphics chip whose driver is known to crash (riskyGPU) or that won't say what it
// is: those start on Medium, as every phone did before. Nothing here ever moves a phone up that had a graphics
// crash (gpuLost). Phones already on Medium stay there, because nobody wrote down whether that was the player's
// own pick: they are asked once instead (offer), and picks are written down from now on (settings.picked).
export const APP_Q = 4;
// Imagination PowerVR (the Pixel 10's Tensor G5 and others): the driver crashes while taking down Vulkan
// pipelines, still so in summer 2026, and it takes the whole app with it.
export const riskyGPU = (name) => !name || /powervr|imagination|\bimg\b/i.test(name);
// The website on such a phone (Dec 28 2026, a Pixel 10 in Chrome: white after 8 seconds at Dean Lane): it takes the
// app's precautions. A browser that hides the name of its chip is left alone, unlike in the app.
export const shyGPU = (name) => !!name && riskyGPU(name);
// ... and starts it on Medium, once, unless the player picked High
export function shyStart(settings) {
  const s = settings || {}; if (s.shy) return {};
  return { shy: 1, highV: 1, ...(s.quality === 'high' && !s.picked ? { quality: 'medium', mix: null } : {}) };
}
export function gpuName(doc = globalThis.document) {
  try {
    const gl = doc.createElement('canvas').getContext('webgl2'); if (!gl) return '';
    const x = gl.getExtension('WEBGL_debug_renderer_info'), n = gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '';
    gl.getExtension('WEBGL_lose_context')?.loseContext(); return String(n);
  } catch { return ''; }
}
export function appStartQuality(settings, lost, { fresh = false, gpu = '' } = {}) {
  const s = settings || {}, had = s.appQ || 0;
  if (had >= APP_Q) return { quality: s.quality, appQ: s.appQ };
  if (lost) return { quality: s.quality || 'low', appQ: APP_Q };
  if (fresh) return { quality: riskyGPU(gpu) ? 'medium' : 'high', appQ: APP_Q };
  // (1.0.2 to 1.0.49 forced Low on every phone: that was never a pick)
  const quality = !had || (had === 2 && s.quality === 'low') ? 'medium' : s.quality;
  return { quality, appQ: APP_Q, ...(quality === 'medium' && !riskyGPU(gpu) ? { offer: true } : {}) };
}

// Did the last run end in a graphics crash? Three kinds: the page is told (webglcontextlost, main.js); the page's
// own process dies and the app builds a new one (recovered=); or the driver takes the whole app down and nobody
// is told. For the last, Android 11 and up says how the app ended (exit: 'native' or 'other', told once); an
// older phone only has the note the page leaves while it is drawing. Returns the step down, or null.
export function crashStep({ exit = '', drawing = null, recovered = false, url = null, quality = 'medium' } = {}) {
  const why = recovered ? 'renderer' : exit === 'native' ? 'driver' : exit === 'other' ? null : drawing ? 'died' : null;
  if (!why) return null;
  let to = stepDown(quality); if (recovered && url === 'low') to = 'low';
  return { from: quality, to, why };
}
