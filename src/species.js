// What kind of tree stands where. Every tree used to be the same round green crown, on Venice Beach and
// in Oslo alike. OpenStreetMap often says what a tree is (leaf_type, genus, species); for the rest,
// and for the ones read from the photo, it goes by what grows in streets and parks in that part of the
// world. Pure data and shapes; render.js buildTrees draws them.
import * as THREE from '../vendor/three.module.min.js';
import { localTrees, shaped, SKIRT } from './habits.js';

// (a hornbeam, Carpinus, is no Pinus, and a Japanese maple, Acer palmatum, no palm)
const PALM = /palm(?!at)|phoenix|washingtonia|cocos|syagrus|roystonea|sabal|trachycarpus|chamaerops|livistona|butia|arecaceae|howea|archontophoenix|dypsis/i;
const PINE = /\bpinus|picea|\babies|cedrus|sequoia|pseudotsuga|thuja|cupress|larix|taxus|tsuga|juniperus|taxodium|araucaria|cryptomeria|chamaecyparis|\b(pine|spruce|fir|cedar|cypress|larch|yew|redwood)\b/i;
export function speciesOf(tags) {
  if (!tags) return null;
  const n = [tags.genus, tags.species, tags.taxon, tags['species:en'], tags['genus:en'], tags['taxon:en'], tags.type].filter(Boolean).join(' ');
  if (PALM.test(n) || tags.leaf_type === 'palm') return 'palm';
  if (PINE.test(n) || tags.leaf_type === 'needleleaved') return 'pine';
  return n || tags.leaf_type === 'broadleaved' ? 'broad' : null;
}
// mapped height in metres, when it is a believable one
export function treeHeight(tags) { const h = parseFloat(tags && tags.height); return h >= 2 && h <= 60 ? h : null; }
/** ... and its crown's half-width and its trunk's (m), from diameter_crown and circumference (meters, though some write centimeters) */
export function treeCrown(tags) { const d = parseFloat(tags && tags.diameter_crown); return d >= 1 && d <= 30 ? d / 2 : null; }
export function treeGirth(tags) { let c = parseFloat(tags && tags.circumference); if (c > 12) c /= 100; return c >= 0.1 && c <= 9 ? c / (2 * Math.PI) : null; }
// Four stable 0..1 numbers for a tree at (x, z), so a tree looks the same on every visit.
export function treeHash(x, z) {
  let a = (Math.round(x * 10) * 73856093) ^ (Math.round(z * 10) * 19349663);
  const out = [];
  for (let i = 0; i < 4; i++) { a = Math.imul(a ^ (a >>> 15), 0x2c1b3c6d); a = Math.imul(a ^ (a >>> 12), 0x297a2d39); a ^= a >>> 15; out.push((a >>> 0) / 4294967296); }
  return out;
}
/** How wide a tree's crown is, to each side: measured (t.r: the map's or the photo's), or as wide as trees that tall are, or one of a street's, no two alike */
export const crownRadius = (t, h) => t.r || (t.h ? Math.min(7, Math.max(1, t.h * (0.24 + h[2] * 0.07))) : 1.95 + h[3] * 0.9);

// Share of palms and conifers among street and park trees, by region: [lat, lat, lon, lon, palm, pine].
// First box that fits wins; rough on purpose.
const MIX = [
  [32.4, 34.7, -121, -116, 0.5, 0.08],     // Los Angeles, San Diego
  [36.5, 39.2, -123.6, -121.4, 0.06, 0.25],  // San Francisco Bay
  [42, 60, -130, -117, 0, 0.55],              // Pacific Northwest
  [35, 55, -117, -104, 0, 0.5],               // Rockies
  [31, 37, -117, -109, 0.3, 0.15],            // desert Southwest
  [24, 28.8, -83.2, -79.5, 0.55, 0.05],       // south Florida
  [28.8, 31, -88, -80, 0.3, 0.3],             // north Florida
  [25.5, 30.5, -98, -88, 0.14, 0.25],         // Gulf coast
  [10, 24, -90, -58, 0.7, 0],                 // Caribbean
  [18, 23, -161, -154, 0.7, 0.05],            // Hawaii
  [-26, 5, -52, -34, 0.32, 0.02],             // Brazil's coast
  [27, 37, -19, 0, 0.4, 0.12],                // Canaries, Morocco, Andalusia
  [38.9, 43, -6.8, -1.2, 0, 0.35], [43, 47, 5.6, 12, 0, 0.3],   // the middle of Spain and the Alps with the plain under them: it freezes
  [36, 44.2, -10, 20, 0.12, 0.3],             // western Mediterranean
  [12, 32.6, 25, 60, 0.6, 0.06],              // Middle East
  [-11, 20, 92, 155, 0.55, 0],                // Southeast Asia
  [5, 25, 68, 92, 0.3, 0],                    // India
  [-29, -10, 140, 155, 0.35, 0.05],           // Queensland
  [-36, -29, 140, 155, 0.12, 0.15],           // Sydney
  [-48, -41.6, 165, 175, 0, 0.35],            // New Zealand's south, with its frosts
  [-48, -34, 165, 180, 0.08, 0.25],           // New Zealand
  [-39.5, -36, 138, 150, 0.03, 0.08], [-35.5, -31, 115, 139.5, 0.1, 0.15],   // Melbourne; Perth and Adelaide
  [-35, -29, -72, -70, 0.1, 0.1], [-36, -29, -61, -52, 0.1, 0.06],           // Santiago, the River Plate
  [18, 26, 105, 123, 0.3, 0.05], [15, 23.5, -107, -92, 0.3, 0.1],            // southern China and Taiwan, Mexico
  [-35, -28, 15, 33, 0.1, 0.3],               // South Africa
  [57, 71, 4, 42, 0, 0.45], [55.5, 59, -8, -1, 0, 0.35], [45.5, 48, 6, 14, 0, 0.4],   // Nordics, Scotland, Alps
  [30, 46, 129, 146, 0.02, 0.3],              // Japan
  [42.5, 55, -95, -60, 0, 0.3],               // New England, eastern Canada
];
// leafy: which builds the rest of them have there (habits.js)
export function treeMix(lat, lon) { return { ...share(lat, lon), leafy: localTrees(lat, lon) }; }
function share(lat, lon) {
  for (const [a, b, c, d, palm, pine] of MIX) if (lat >= a && lat <= b && lon >= c && lon <= d) return { palm, pine };
  return Math.abs(lat) < 15 ? { palm: 0.3, pine: 0 } : { palm: 0, pine: 0.08 };
}
// The kind of one tree: what the map says, else by region (u: 0..1, fixed per tree). A palm's crown is
// small, so only small crowns in the photo can be palms, and the widest are never conifers. street: it stands along a
// road, where cities plant broad crowns you can walk under (STREET_PINE: the share of the conifers that is left there).
export const STREET_PINE = 0.15, STREET_TREE = 5;      // STREET_TREE: m from the edge of the road
export function treeKind(t, mix, u, street = false) {
  if (t.sp) return t.sp;
  if (!mix) return 'broad';
  const r = t.r || 2.4;
  if (r <= 3.2 && u < mix.palm) return 'palm';
  return !t.row && r <= 4.2 && u > 1 - mix.pine * (street ? STREET_PINE : 1) ? 'pine' : 'broad';      // (row: at the curb itself, where no branches may hang down to the ground)
}

export const TRUNK = 0.135;       // m: how thick the unit trunk is at chest height, to each side (render.js, leaves.js)
// How a tree of a kind stands: stem (m to the crown's middle), crown half-width and half-height, trunk
// thickness (x the unit trunk) and lean. h: four per-tree numbers 0..1; tall: mapped height or null; girth: its trunk's mapped half-width.
export function treeShape(kind, cr, h, tall = null, habit = 'round', girth = null) {
  if (kind === 'palm') {
    const top = tall || 6.5 + h[2] * h[2] * 9, r = Math.min(3, Math.max(2, cr));
    return { stem: top, w: r, hh: r, trunk: 1.1 + h[0] * 0.5, lean: 0.02 + h[3] * 0.07 };
  }
  if (kind === 'pine') {
    const H = tall || Math.max(5, cr * (2.6 + h[2] * 1.5)), bare = Math.min(2.2, H * 0.14);
    return { stem: bare + (H - bare) / 2, w: Math.min(cr, H * 0.32), hh: (H - bare) / 2, trunk: cr * 0.45 + 0.5, lean: 0 };
  }
  const bare = 1.6 + cr * 0.22 + h[0] * 0.8, hh = cr * (0.88 + h[2] * 0.34);
  const S = shaped({ stem: bare + hh * SKIRT, w: cr, hh, trunk: cr * 0.4 + 0.25, lean: 0 }, cr, habit, tall); if (girth) S.trunk = Math.min(cr, Math.max(0.5, girth / TRUNK)); return S;
}

// A palm's crown, 1 m fronds round the origin: some rising, some level, old ones hanging. Each frond is a
// roof-shaped strip (two halves folded along the rib); the shader cuts the leaflets. uv: across, along.
export function palmGeometry(low = false) {
  const pos = [], uv = [], col = [], seg = low ? 2 : 4, n = low ? 9 : 21;
  for (let f = 0; f < n; f++) {
    const ring = f % 3, a = f * 2.39996, up = [0.95, 0.42, -0.35][ring] + ((f * 0.37) % 0.25), len = [0.85, 1, 0.8][ring] * (low ? 1 : 0.9 + ((f * 0.61) % 0.2));
    const c = Math.cos(a), s = Math.sin(a), rib = [];
    let x = 0.03, y = 0, e = up;
    for (let i = 0; i <= seg; i++) { rib.push([x, y]); x += Math.cos(e) * (len / seg); y += Math.sin(e) * (len / seg); e -= (ring === 2 ? 1.1 : 1.75) / seg; }
    const wid = (t) => (low ? 0.17 : 0.2) * Math.sin(Math.min(1, t * 1.6 + 0.14) * Math.PI * 0.5) * (1 - 0.72 * t * t);
    const old = ring === 2 && f % 2 === 0, tint = old ? [0.95, 0.72, 0.42] : ring === 0 ? [0.85, 1, 0.62] : [0.62, 0.8, 0.5];
    const at = (i, side) => { const w = wid(i / seg), [rx, ry] = rib[i]; return [rx * c - side * w * s, ry - Math.abs(side) * w * 0.55, rx * s + side * w * c]; };
    for (let i = 0; i < seg; i++) for (const side of [-1, 1]) {
      const q = [[i, 0], [i + 1, 0], [i + 1, side], [i, 0], [i + 1, side], [i, side]];
      for (const [k, sd] of side > 0 ? q : [q[0], q[2], q[1], q[3], q[5], q[4]]) { pos.push(...at(k, sd)); uv.push(sd, k / seg); col.push(...tint); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// A conifer, 1 wide and from -1 to 1 tall: overlapping skirts of branches with ragged, drooping hems.
export function pineGeometry(low = false) {
  const pos = [], tiers = low ? 5 : 6, seg = low ? 8 : 11;
  for (let k = 0; k < tiers; k++) {
    const t0 = k / tiers, top = 1 - t0 * 1.55, hem = 1 - ((k + 1) / tiers) * 1.86 - 0.12, r = 0.24 + 0.76 * Math.pow((k + 1) / tiers, 0.85), tw = k * 0.7;
    const rim = [...Array(seg)].map((_, i) => { const a = (i / seg) * Math.PI * 2 + tw, j = 0.5 + 0.5 * Math.sin(i * 2.4 + k * 1.7), rr = r * (i % 2 ? 0.78 : 1) * (0.88 + 0.16 * j); return [Math.cos(a) * rr, Math.max(-1, hem + (i % 2 ? 0.1 : 0) - 0.05 * j), Math.sin(a) * rr]; });
    for (let i = 0; i < seg; i++) pos.push(0, Math.min(1, top + 0.12), 0, ...rim[(i + 1) % seg], ...rim[i]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
