// The shops, cafés and bars that are really there: the map's `poi` layer (OpenFreeMap, in the same tiles as the far
// buildings, so nothing more to download) says what is where and what it is called. Each is given to the building it
// is in, and facade.js puts its shop front and its name on the street side. Pure (tests/shops.accuracy.test.js).
import { pxToLon, pxToLat } from './geo.js';

export const SHOPS = {
  REACH: 9,                 // metres: how far outside a building its dot on the map may lie
  NAMES: 178, KNOWN: 5,               // different names painted at most, those nearest the park first (facade.js signSheet)
  LETTERS: 26,              // the longest name on a board
};
export const OWN = 32;      // the first slots of the sheet are the game's own names (facade.js SIGNS)
export const BLANK = 254;   // a board with nothing on it

// what kind of place it is (which decides what stands outside, dressing.js), or null: not a shop with a front
const KIND = [
  ['food', /^(restaurant|fast_food|cafe|bar|beer|pub|biergarten|ice_cream|bakery|food_court|nightclub|coffee|tea)$/], ['bike', /^bicycle/],
  ['grocer', /^(grocery|supermarket|convenience|greengrocer|deli|butcher|seafood|marketplace|farm|florist|garden_centre|general)$/],
  ['shop', /^(shop|clothing_store|alcohol_shop|bank|hairdresser|laundry|pharmacy|music|art_gallery|post|office|books|clothes|shoes|hardware|optician|beauty|jewelry|electronics|gift|toys|tattoo|dentist|doctors|veterinary|theatre|cinema|lodging|gym|dry_cleaning)$/],
];
const NOT = /^(bicycle_parking|bicycle_rental|camp_site|caravan_site|shelter|artwork|ticket|vending_machine|charging_station|post_box|parking|atm|telephone|playground|pitch|vacant|no)$/;
export function shopKind(cls, sub) {
  if (NOT.test(sub || '') || NOT.test(cls || '')) return null;
  for (const v of [sub, cls]) { const k = KIND.find((q) => q[1].test(v || '')); if (k) return k[0]; }
  return null;
}

// a name as it is painted on a board: no legal tail, no address, cut at a word if it is too long. Any script
export function signName(p) {
  let n = [p.name, p['name:latin'], p.name_en].find((v) => typeof v === 'string' && v.trim()); if (!n) return null;
  n = n.replace(/[\u0000-\u001f\u200b-\u200f\u2028-\u202e\ufeff]/g, ' ').replace(/\s+/g, ' ').trim();
  n = n.replace(/^(.{2,}?)\s*[([|].*$/, '$1').replace(/^(.{2,}?)\s[-–—]\s.*$/, '$1').replace(/[,\s]+(GmbH|Ltd\.?|Limited|Inc\.?|LLC|Corp\.?|S\.?r\.?l\.?|S\.A\.?|B\.V\.?)$/i, '').trim();
  const L = [...n]; if (L.length < 2 || !/[\p{L}\p{N}]/u.test(n)) return null;
  if (L.length <= SHOPS.LETTERS) return n;
  const cut = L.slice(0, SHOPS.LETTERS + 1).join(''), k = cut.lastIndexOf(' '); return k > 3 ? cut.slice(0, k).replace(/[\s,&+-]+$/, '') : null;
}

// decoded tiles -> [{ x, z, kind, name }], each dot once (tiles repeat what lies in their margins)
export function shopsFromTiles(tiles, frame, R = 420) {
  const out = [];
  for (const t of tiles || []) {
    const L = t.layers && t.layers.poi; if (!L) continue; const E = L.extent;
    for (const f of L.features) {
      const p = f.type === 1 && f.rings[0] && f.rings[0][0]; if (!p || p[0] < 0 || p[1] < 0 || p[0] >= E || p[1] >= E) continue;
      const kind = shopKind(f.props.class, f.props.subclass), name = kind && signName(f.props); if (!name) continue;
      const q = frame.toLocal(pxToLat((t.y + p[1] / E) * 256, t.z), pxToLon((t.x + p[0] / E) * 256, t.z)); if (Math.hypot(q.x, q.z) < R) out.push({ x: q.x, z: q.z, kind, name });
    }
  }
  return out;
}

const inRing = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) c = !c; } return c; };
const offRing = (x, z, r) => { let d = Infinity; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[j], b = r[i], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(x - a.x - dx * t, z - a.z - dz * t)); } return d; };

// Gives each building its shops: b.shops = [{ name, kind, x, z, slot }] (empty: none that we know of; null: this map knows no shops). slot: where its name is on the sheet of signs.
// Returns the names in the order of their slots, from OWN on.
export function giveShops(buildings, shops) {
  const cell = 32, grid = new Map();
  for (const b of buildings) {
    b.shops = null; if (b.far || b.h < 2.5) continue; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const p of b.pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    const q = { b, x0: x0 - SHOPS.REACH, x1: x1 + SHOPS.REACH, z0: z0 - SHOPS.REACH, z1: z1 + SHOPS.REACH };
    for (let i = Math.floor(q.x0 / cell); i <= Math.floor(q.x1 / cell); i++) for (let j = Math.floor(q.z0 / cell); j <= Math.floor(q.z1 / cell); j++) { const k = i * 65536 + j; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(q); }
  }
  // (sorted, so that it doesn't matter which tile came first)
  const list = shops.slice().sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z) || a.x - b.x || (a.name < b.name ? -1 : 1)), names = [], slots = new Map();
  for (const s of list) {
    let best = null, d = SHOPS.REACH;
    for (const q of grid.get(Math.floor(s.x / cell) * 65536 + Math.floor(s.z / cell)) || []) { if (s.x < q.x0 || s.x > q.x1 || s.z < q.z0 || s.z > q.z1) continue; const e = inRing(s.x, s.z, q.b.pts) ? 0 : offRing(s.x, s.z, q.b.pts); if (e < d) { d = e; best = q.b; } }
    if (!best) continue; const key = s.name.toLowerCase(), had = best.shops || (best.shops = []); if (had.some((o) => o.name.toLowerCase() === key)) continue;
    if (!slots.has(key) && names.length < SHOPS.NAMES) { slots.set(key, OWN + names.length); names.push(s.name); }
    had.push({ ...s, slot: slots.has(key) ? slots.get(key) : BLANK });
  }
  // a street whose shops are on the map gets no made-up ones among them: the rest keep a plain board
  if (names.length >= SHOPS.KNOWN) for (const b of buildings) if (!b.shops && !b.far) b.shops = [];
  return names;
}
