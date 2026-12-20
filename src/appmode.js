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
