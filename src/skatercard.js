// What the game itself needs of a skater's page from the start: the card (the public part of progress), titles, and links to a skater. The page is profilepage.js, fetched when it is opened.
import { DEFAULT_LOOK } from './progress.js';


// titles by level: a word for where you are on the road to 40
export const TITLES = [[1, 'Grom'], [5, 'Local'], [10, 'Shredder'], [15, 'Ripper'], [20, 'Sponsored'], [28, 'Pro'], [35, 'Legend'], [40, 'Icon']];
export const titleFor = (level) => TITLES.reduce((t, [l, name]) => (level >= l ? name : t), TITLES[0][1]);

// The public part of progress: what a profile shows and what the server hands out for a name.
// Never the list of parks skated (that is where someone skates), only how many.
export function cardFrom(d) {
  d = d || {};
  const stars = d.stars || {};
  return {
    xp: d.xp || 0,
    stats: { ...(d.stats || {}) },
    done: [...(d.done || [])],
    look: { ...DEFAULT_LOOK, ...(d.look || {}) },
    top: (d.top || []).slice(0, 5),
    parks: Array.isArray(d.parks) ? d.parks.length : d.parks || 0,
    stars: typeof stars === 'number' ? stars : Object.values(stars).reduce((n, ids) => n + ids.length, 0),
    fullParks: d.fullParks != null ? d.fullParks : Object.values(stars).filter((ids) => ids.length >= 3).length,
  };
}
// #skater/NAME links (names: 3 to 16 of A-Z a-z 0-9 _ -, as profiles allow)
export const NAME_RE = /^[A-Za-z0-9_-]{3,16}$/;
export function parseSkaterHash(hash) {
  const m = /^#skater\/([^/?#&]+)$/.exec(String(hash || ''));
  if (!m) return null;
  let n; try { n = decodeURIComponent(m[1]); } catch { return null; }
  return NAME_RE.test(n) ? n : null;
}
export const skaterLink = (base, name) => `${String(base).replace(/#.*$/, '')}#skater/${encodeURIComponent(name)}`;

/** A name is never broken in the middle where a little smaller it stays whole (Android's bigger letters, a small screen): down to 15 px, and only then it may break. */
export function wholeName(h, least = 15) {
  h.classList.remove('long'); h.style.fontSize = '';
  let px = parseFloat(getComputedStyle(h).fontSize);
  while (h.scrollWidth > h.clientWidth && px > least) h.style.fontSize = `${px = Math.max(least, px - 1)}px`;
  h.classList.toggle('long', h.scrollWidth > h.clientWidth);
}

// The World Tour on the menu (the passport behind it: tourui.js). S: standing(...) of tour.js
export function tourCard(S) {
  const last = S.got && S.got < S.total ? ` · ${S.got} of ${S.total} stamps` : '';
  return S.next ? `<h2>World Tour</h2><div class="meta">${S.got ? `Next stop: ${S.next.place}${last}` : `${S.total} real parks, one jump at each, and a stamp for every one you make`}</div><div class="row"><button class="btn go" data-stamp="${S.next.id}">${S.got ? 'Next stop' : 'Start the tour'}</button><button class="btn" data-pass>Passport</button></div>`
    : `<h2>World Tour</h2><div class="meta">Round the world: all ${S.total} stamps are in your passport.</div><div class="row"><button class="btn" data-pass>Passport</button></div>`;
}
