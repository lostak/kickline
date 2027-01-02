// Kickline on game portals (CrazyGames first). A portal build (node build.mjs --portal, dist-portal/)
// sets window.KL_PORTAL in its index.html; ?portal=crazygames does the same on the normal site, for
// tests and previews. A portal build differs from the web game in what it may reach over the network:
//   - no public Overpass or Nominatim servers (they're volunteer-run; a portal's traffic would swamp
//     them): only the featured parks, whose OpenStreetMap data is baked next to the game, and Kickline
//     City. The globe shows those parks' pins; no worldwide index, no street spots, no place search.
//   - no Esri World Imagery (its terms for commercial use are unclear): a park's photo comes from a
//     commercially clean source baked next to the game (US public-domain NAIP, open national
//     orthophotos), or there is no photo and the ground is drawn (the Kickline City look). The globe
//     is painted from open data too (openmap.js).
//   - it opens already skating, on a fun map (LANDING); the web game opens on the globe. CrazyGames:
//     "Games should land new users in gameplay immediately."
//   - no free text between players, only the set phrases (they can't be moderated here), and other players' names
//     and words pass through src/wordfilter.js.
//   - no Google or email sign-in (portals allow only their own login); progress goes in the portal's
//     save (crazysdk.js mirrors our localStorage keys into it).
// Open data that allows it stays: AWS Terrarium terrain, OpenFreeMap vector tiles (OSM, ODbL), USGS
// 3DEP LiDAR (public domain), and multiplayer on our own backend.

export const PORTALS = ['crazygames'];

export function portalName(loc = globalThis.location, win = globalThis) {
  try {
    if (win && typeof win.KL_PORTAL === 'string' && PORTALS.includes(win.KL_PORTAL)) return win.KL_PORTAL;
    const m = /[?&]portal=([a-z]+)\b/.exec((loc && loc.search) || '');
    return m && PORTALS.includes(m[1]) ? m[1] : null;
  } catch { return null; }
}
export const isPortal = (loc, win) => !!portalName(loc, win);

// The fun map a portal player starts on (Bradley, Dec 23 2026: "make the starting map for both games one
// of the fun maps"): Kicker Canyon rolls you down four growing kickers with no input at all, so a
// first-time player is in the air within seconds and any trick key does something.
export const LANDING = 'kicker-canyon';

// What a build may reach. geodata.setNetPolicy takes one of these.
export const WEB_POLICY = Object.freeze({ overpass: true, nominatim: true, esri: true, world: true, land: null, accounts: true, serviceWorker: true, lidar: true, houses: true, weather: true });
export const PORTAL_POLICY = Object.freeze({ overpass: false, nominatim: false, esri: false, world: false, land: LANDING, accounts: false, serviceWorker: false, lidar: true, houses: false, weather: false });
export const policyFor = (portal) => (portal ? PORTAL_POLICY : WEB_POLICY);

// Portal names shown in-game (CrazyGames usernames can hold spaces, dots and other characters our
// 3-16 letters/digits/-/_ rule doesn't): keep what's allowed, spaces become _, cut to 16, pad short ones.
export function portalSkaterName(username) {
  let n = String(username || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '_').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 16);
  if (!n) return null;
  while (n.length < 3) n += '_';
  return n;
}

// Our saves that follow the player between devices through the portal's cloud save. Device-only
// keys stay out: graphics settings, GPU crash notes, service worker and mesh switches, open menus.
export const SAVE_PREFIXES = ['kickline.', 'kl-'];
export const DEVICE_KEYS = new Set(['kickline.settings', 'kickline.sw', 'kickline.gpuLost', 'kickline.gpuLosses', 'kickline.gpu', 'kickline.mesh', 'kickline.openRegion', 'kickline.owndeck', 'kickline.deckwear']);
export const isSaveKey = (k) => typeof k === 'string' && SAVE_PREFIXES.some((p) => k.startsWith(p)) && !DEVICE_KEYS.has(k);

// Links we hand out (party, invite, park, profile). On the web: this page plus a #hash. On a portal the
// page address is the portal's iframe, so main.js sets a maker that asks the portal for an invite link
// carrying the hash (crazysdk inviteLinkSync, param `kl`); with no maker or no answer, the web link.
export const WEB_HOME = 'https://lostak.github.io/kickline/';
let maker = null;
export function setLinkMaker(fn) { maker = typeof fn === 'function' ? fn : null; }
export function linkFor(hash = '', loc = globalThis.location) {
  const h = String(hash || '').replace(/^#/, '');
  if (maker) { try { const u = maker(h); if (typeof u === 'string' && /^https:\/\//.test(u)) return u; } catch { /* fall back */ } }
  const base = loc && /^https?:/.test(loc.protocol || '') && !maker ? loc.href.split('#')[0] : WEB_HOME;
  return base + (h ? '#' + h : '');
}
// the #hash an invite link carries back in (crazysdk inviteParams().kl), or null
export function inviteHash(params) {
  const h = params && typeof params.kl === 'string' ? params.kl.replace(/^#/, '') : '';
  return /^[A-Za-z0-9/_.,:%@-]{1,480}$/.test(h) ? h : null;
}
