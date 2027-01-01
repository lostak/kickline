// Building fronts. Pure planning (which walls get which windows, tested in tests/facade.accuracy.test.js) and the
// one material that draws them all. A wall is one flat quad; the shader sets the windows back into it, hangs
// blinds and curtains, puts a room behind the glass and stock behind a shop window, and lays brick, boards or
// stone on what's left. Windows are whole: a wall gets as many bays as fit its length and as many floors as fit
// its height, so none is cut by a corner or the roof line.
import { NOISE2, withNoise } from './noise.js';
import * as THREE from '../vendor/three.module.min.js';
import { skyFog } from './skyfog.js';
import { LAMPS } from './nightlight.js';
import { BLANK, SHOPS, madeUp, stockOf } from './shops.js';
import { CITY_SIGNS } from './citynames.js';
import { CLIMATE_PALETTES, builtIn } from './region.js';
import { AGE, ageOf, rowFor } from './built.js';
import { glassOdds, MASONRY } from './skyline.js';
import { spare } from './spare.js';
import { cells, more, packed, corners } from './bag.js';

// wall colours by what the building is (OSM building=*); a building:colour tag always wins
const FACADE_PALETTE = ['#d9d3c6', '#c9b9a4', '#b9a18b', '#aaa9a4', '#e3dccf', '#a2826c', '#c3c8cd', '#cfc7b8', '#b5b0a6', '#9da6ad'];
const PALETTES = {
  house: ['#e8e0cf', '#d8c3a5', '#f0ebe0', '#c9b79c', '#b8c4c9', '#e3d3b8', '#a8705a', '#d9cbb0', '#c7a98a', '#eae4d6'],
  apartments: ['#b8836a', '#c9b39a', '#d6cbb8', '#e4dccb', '#cfc4b0', '#b9a48d', '#d9cfc0', '#9b6a55', '#c8c2b4'],
  shop: ['#e6e1d6', '#d4c8b2', '#c9c3b8', '#b7a48c', '#e9e2d0', '#a9b2b8'],
  office: ['#c9ccd0', '#b9bfc6', '#d5d2cb', '#aeb6bf'],
  civic: ['#b07a5c', '#c4a07e', '#d8cfbd', '#a86b52', '#cbbfa6'],
  industrial: ['#a9adb0', '#8f9aa3', '#b8b2a3', '#9fa59a', '#c2c0b8', '#7d8a96'],
  garage: ['#b5b0a6', '#c9c3b6', '#a9a49a'],
};
export const LOBBY_H = 5.2;                               // the ground floor of a tall building: a glass hall as high as a floor and a half
export const BAY = 3.2, SHOP_H = 4.2, SHOP_BAY = 5.2;
export const LOFT = 2.1, TRANSOM = 4.9;                  // m: no storey is lower; a shop with a ceiling this high has small windows over its sign, not a blank wall
// A row of shops on a steep street steps down with it. m: a front with less than `flat` between its ends has one doorstep, a step holds the shops
// within `in` of each other, one buried deeper than `deep` (no room for it under the roof) is walled up
export const STEP = { flat: 0.7, in: 0.6, deep: 0.9, tall: 0.75 };
export const HEAD = 0.45;                                 // wall kept clear of windows under the roof line
const CORNER = Math.cos((25 * Math.PI) / 180);            // walls that turn less than this read as one front

// What a front looks like. One row per kind; a wall's row number goes to the shader, which reads the same table.
//   hw/hh: half the opening's width and height, as a share of the bay and floor, and at most in metres
//   nx/ny: panes across and up; bar: half the width of the bars between them; set: how far the glass sits back
//   ledge: stone lintel and sill; trim: how light the frames can be (0 dark metal .. 1 painted white); shut: wooden shutters (2: only for show, always open)
//   rail: a window that swings: how high its leaves reach, as a share of the opening, with a light over them (0.985: they fill it); post: it has two leaves
//   that meet in the middle (ny then counts the panes of a leaf, nx is not read). Without a rail it is an English or American one, or a plain grid of panes
export const ROWS = [
  { name: 'house-sash', kind: 0, hw: [0.27, 0.52], hh: [0.28, 0.74], nx: 2, ny: 2, bar: 0.022, set: 0.10, ledge: 1, trim: 1 },
  { name: 'house-wide', kind: 0, hw: [0.35, 0.9], hh: [0.25, 0.66], nx: 3, ny: 1, bar: 0.03, set: 0.10, ledge: 1, trim: 1 },
  { name: 'pair', kind: 0, hw: [0.33, 0.95], hh: [0.3, 0.92], nx: 2, ny: 2, bar: 0.035, set: 0.18, ledge: 1, trim: 0.7 },
  { name: 'tall', kind: 0, hw: [0.2, 0.5], hh: [0.33, 1.02], nx: 1, ny: 2, bar: 0.03, set: 0.2, ledge: 1, trim: 0.6 },
  { name: 'ribbon', kind: 0, hw: [0.46, 9], hh: [0.27, 0.85], nx: 3, ny: 1, bar: 0.03, set: 0.14, ledge: 0, trim: 0 },
  { name: 'factory', kind: 0, hw: [0.4, 1.5], hh: [0.35, 1.2], nx: 5, ny: 4, bar: 0.018, set: 0.22, ledge: 1, trim: 0 },
  { name: 'french', kind: 0, hw: [0.21, 0.56], hh: [0.37, 1.15], nx: 2, ny: 3, bar: 0.016, set: 0.2, ledge: 0, trim: 0.8, rail: 0.985, post: 1 },
  { name: 'curtain', kind: 1, hw: [0.485, 9], hh: [0.4, 9], nx: 2, ny: 1, bar: 0.03, set: 0.04, ledge: 0, trim: 0.25 },
  { name: 'bands', kind: 1, hw: [0.52, 9], hh: [0.3, 9], nx: 2, ny: 1, bar: 0.025, set: 0.1, ledge: 0, trim: 0.1 },
  { name: 'fins', kind: 1, hw: [0.36, 9], hh: [0.52, 9], nx: 1, ny: 2, bar: 0.03, set: 0.28, ledge: 0, trim: 0.1 },
  { name: 'shop', kind: 2, hw: [0.45, 9], hh: [0.29, 9], nx: 3, ny: 1, bar: 0.035, set: 0.3, ledge: 0, trim: 0 },
  { name: 'industrial', kind: 3, hw: [0.4, 1.3], hh: [0.16, 0.5], nx: 4, ny: 1, bar: 0.025, set: 0.08, ledge: 0, trim: 0.1 },
  { name: 'garage', kind: 4, hw: [0.42, 2.4], hh: [0.4, 1.1], nx: 1, ny: 4, bar: 0.012, set: 0.12, ledge: 0, trim: 1 },
  { name: 'casement', kind: 0, hw: [0.23, 0.6], hh: [0.33, 1.02], nx: 2, ny: 3, bar: 0.015, set: 0.16, ledge: 1, trim: 1, rail: 0.985, post: 1 },
  { name: 'small-panes', kind: 0, hw: [0.21, 0.52], hh: [0.32, 0.98], nx: 3, ny: 4, bar: 0.014, set: 0.12, ledge: 1, trim: 1 },
  { name: 'shutters', kind: 0, hw: [0.17, 0.52], hh: [0.35, 1.1], nx: 2, ny: 3, bar: 0.016, set: 0.2, ledge: 0, trim: 0.7, shut: 1, rail: 0.985, post: 1 },
  { name: 'lobby', kind: 1, hw: [0.47, 9], hh: [0.46, 9], nx: 3, ny: 1, bar: 0.035, set: 0.3, ledge: 0, trim: 0 },
  { name: 'sliding', kind: 0, hw: [0.4, 1.3], hh: [0.34, 1.05], nx: 2, ny: 1, bar: 0.028, set: 0.09, ledge: 0, trim: 0.35 },
  { name: 'dressed', kind: 0, hw: [0.21, 0.48], hh: [0.28, 0.74], nx: 2, ny: 2, bar: 0.022, set: 0.10, ledge: 1, trim: 1, shut: 2 },      // a sash window between painted shutters nobody ever closes
  { name: 'cross', kind: 0, hw: [0.22, 0.58], hh: [0.33, 1.02], nx: 2, ny: 1, bar: 0.015, set: 0.14, ledge: 1, trim: 1, rail: 0.67, post: 1 },       // a post and a beam: two leaves, two small lights over them
  { name: 'toplight', kind: 0, hw: [0.29, 0.8], hh: [0.33, 1.02], nx: 1, ny: 1, bar: 0.015, set: 0.12, ledge: 1, trim: 1, rail: 0.74 },              // the Low Countries: one big pane, a light over it
];
export const swings = (row) => !!ROWS[row].rail;
export const ROW = Object.fromEntries(ROWS.map((r, i) => [r.name, i]));
// what the wall is made of: a layer of the wall texture each
export const MATS = ['brick', 'stucco', 'boards', 'concrete', 'stone', 'metal', 'tile'], WALL_LAYERS = 6;      // tile: glazed squares with a painted pattern, drawn by the shader alone
// A tiled front: the side of a tile (m; the pattern repeats every two), the glazes, and how much of each of the four patterns is ink
export const TILE = { side: 0.14, colors: ['#8fa6bd', '#a9bccb', '#c3cdd0', '#8fae9b', '#afc2aa', '#d8c795', '#d3cfb8', '#b98d72', '#9fb5b8'], ink: [0.28, 0.24, 0.40, 0] };
export const MAT = Object.fromEntries(MATS.map((m, i) => [m, i]));
export const FLAG = { blank: 1, ground: 2, door: 4, stoop: 8, back: 16, low: 32 };      // back: the wall with the way out at the back, `door` says in which bay (nobody plants or paves in front of that one). low: a wall partly in the ground, lowWindow()
// How the stone of a wall is cut, the two top bits of its flags. fine: smooth blocks with hardly a joint to see; grooved: a ground floor with deep
// grooves right across; quoins: plaster, with dressed stone up the corners. (0: the big blocks of the wall texture.) Sizes in m: a course, a
// block, half a joint, and for the corners how far a long and a short stone reach
export const CUT = { fine: 1, grooved: 2, quoins: 3, bit: 64, course: 0.36, block: 0.82, joint: 0.0035, deep: 0.42, groove: 0.02, reach: [0.62, 0.38] };
// The way in through a grooved ground floor: two tall leaves of wood under an arch with a fanlight, wide enough for a carriage once, and a band of
// smooth stone round it with a key at the top. Sizes in m: half as wide, half as high, how far the arch bends down to its sides, the band, how
// deep it sits, how high the fanlight is; side, over: wall that is left beside it in its bay, and over it under the next floor;
// low: never less than this (over a stoop its key goes behind the molding)
export const GATE = { half: 1.2, tall: 1.42, rise: 0.5, band: 0.24, set: 0.42, fan: 0.78, side: 0.42, over: 0.46, low: 1 };
export const gateSize = (bay, floor, step = 0) => ({ hw: Math.min(GATE.half, bay / 2 - GATE.side), hh: Math.max(GATE.low, Math.min(GATE.tall, (floor - step - GATE.over) / 2)) });
const LIME = ['#cdc5b3', '#c6beab', '#d5cebd', '#bcb5a4'], FOOT_STONE = ['#cfc6b2', '#c4bba8', '#bdb7aa', '#d6cfbf'];
export const STOOP_H = 0.51;                             // a door with steps up to it (gardens.js) is drawn this much higher

const scramble = (id) => { let h = ((Number(id) || 0) * 2246822519) >>> 0; h ^= h >>> 13; h = Math.imul(h, 3266489917) >>> 0; return (h ^ (h >>> 16)) >>> 0; };
export const pick = (id, n) => scramble((Number(id) || 0) + n * 7919) / 4294967296;      // the n-th fixed random number of a building

// which color of its list a building has. (Math.imul: a plain product of a real map's number, a billion or so, has no room for its last
// digits, and of eight colors every house got the first)
export const colorHash = (id) => Math.imul(id || 0, 0x9e3779b1) >>> 0;

// What the map says a wall is painted. People write one plain word for it ("aqua", "red"), and on a screen that word is a pure light nobody
// ever painted a house with: it stands for what a wall of that word looks like. A number is taken as it is, up to VIVID (how far the strongest
// of red, green and blue may be from the weakest: the brightest fronts there are, in Burano or La Boca, come to about that).
export const VIVID = 0.62, WORDS = {
  red: '#a8453b', darkred: '#7d342d', firebrick: '#8f4a3a', brick: '#8f4a3a', redbrick: '#8f4a3a', brickred: '#8f4a3a', crimson: '#9c3d3f', maroon: '#6b3330', brown: '#7c5b47', saddlebrown: '#7a5238', sienna: '#95583c', chocolate: '#8d5a3a',
  orange: '#cc8450', darkorange: '#c27643', coral: '#d48d76', salmon: '#d9a08c', tomato: '#c0614d', pink: '#dcb3ab', lightpink: '#e6c6bf', hotpink: '#cf7f95', magenta: '#a85a82', purple: '#7e6788', violet: '#a18fb0',
  yellow: '#dfc473', lightyellow: '#ebdfb4', gold: '#cfa951', cream: '#eae0c6', sand: '#d8c7a2', ochre: '#c79b55', lime: '#a5b878', green: '#77906f', lightgreen: '#a9bf9e', darkgreen: '#465b48', seagreen: '#5f8673', olive: '#7d7b54',
  aqua: '#8ab7b8', cyan: '#8ab7b8', turquoise: '#7fb3ac', teal: '#4f7f80', blue: '#6c8cab', lightblue: '#a9c2d2', skyblue: '#9dbdd1', darkblue: '#3f536f', navy: '#3a4861', black: '#37373a', white: '#eeece6', redwhite: '#b98a80' };
export function mapColor(text) {
  let s = text ? String(text).split(/[;,/]/)[0].trim().toLowerCase().replace(/[\s_-]+/g, '') : ''; if (!s) return null;
  if (/^([0-9a-f]{3}|[0-9a-f]{6})$/.test(s)) s = `#${s}`; if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/.test(s)) { if (Object.hasOwn(WORDS, s)) s = WORDS[s]; else if (!Object.hasOwn(THREE.Color.NAMES, s)) return null; }
  const c = new THREE.Color().setStyle(s), h = {}; c.getRGB(h, THREE.SRGBColorSpace); const hi = Math.max(h.r, h.g, h.b), lo = Math.min(h.r, h.g, h.b);
  if (hi - lo > VIVID) { const k = VIVID / (hi - lo), m = h.r * 0.3 + h.g * 0.59 + h.b * 0.11; c.setRGB(...[h.r, h.g, h.b].map((v) => Math.min(1, m + (v - m) * k)), THREE.SRGBColorSpace); } return c;
}

// How a building looks: wall style, colour, shop front, pitched roof. Stable per building id.
export const styleOf = (h) => (h <= 9 ? 'house' : h >= 45 ? 'tower' : 'mid');
const GLASS = new THREE.Color('#c4d2df');
/** Is this tower one of glass? Else it is stone, brick or concrete (skyline.js) */
export const glassTower = (id, style, kind, climate) => style === 'tower' && pick(id, 129) < glassOdds(kind, climate);
// own: the color is the map's, not our pick
export function tintFor(style, hex, b = null, climate = 'mixed', own = false) {
  const c = hex && hex.isColor ? hex.clone() : new THREE.Color(hex); if (style !== 'tower') return c;
  if (b && !(b.glass ?? glassTower(b.id, style, b.kind || 'yes', climate))) return own ? c : new THREE.Color(MASONRY[Math.floor(pick(b.id, 131) * MASONRY.length)]);
  return c.lerp(GLASS, 0.45);
}
const paletteOf = (kind, h, climate) => { const pk = kind === 'yes' ? (h <= 9 ? 'house' : 'apartments') : kind; return (CLIMATE_PALETTES[climate] && CLIMATE_PALETTES[climate][pk]) || PALETTES[pk] || FACADE_PALETTE; };
// the color of a building the map says nothing about, here
export const wallColor = (id, h, climate) => { const pal = paletteOf('yes', h, climate); return pal[colorHash(id) % pal.length]; };
// (asked for by everyone who puts something on or round a building: worked out once, until what it goes by changes. Not to be written to.)
const looks = new WeakMap();
export function buildingLook(b, climate = 'mixed') {
  const shops = !!(b.shops && b.shops.length), was = looks.get(b);
  if (was && was.climate === climate && was.h === b.h && was.id === b.id && was.kind === b.kind && was.colour === b.colour && was.roof === b.roof && was.shops === shops && was.built === b.built) return was.look;
  const look = lookOf(b, climate); looks.set(b, { climate, h: b.h, id: b.id, kind: b.kind, colour: b.colour, roof: b.roof, shops, built: b.built, look }); return look;
}
// A low shop, office or school of some size is no house: no walls of boards, no windows with sashes and frames, and no flower beds (gardens.js)
export const WORK = { least: 400, brick: ['#8a4a38', '#7c4435', '#9a5a44', '#a8765a', '#6f4438'], pale: ['#d9d2c3', '#c9c4b8', '#e4dfd3', '#b9b2a4', '#cfc3ae'] };
// Nobody puts rafters and house tiles over a hall: what is this large and the map says nothing of its roof has a flat one (m2)
export const WIDE = 1500;
const around = (P) => { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += P[j].x * P[i].z - P[i].x * P[j].z; return Math.abs(a) / 2; };
function bigWork(b, kind, style) {
  if (style !== 'house' || !/^(shop|office|civic)$/.test(kind) || !b.pts) return false;
  return around(b.pts) >= WORK.least;
}
function lookOf(b, climate) {
  const kind = b.kind || 'yes', h = b.h, hash = colorHash(b.id);
  let style = styleOf(h); const age = ageOf(b.built), late = age === 'new' || age === 'mid', work = kind === 'office' || kind === 'civic', glazed = b.wall === 'glass' && kind !== 'house' && kind !== 'garage';      // (built.js)
  if (kind === 'industrial' && h < 45) style = 'industrial';
  else if ((kind === 'house' || kind === 'garage') && h < 14) style = 'house';
  const pal = paletteOf(kind, h, climate);
  let col = mapColor(b.colour);
  const own = !!col; if (!col) col = new THREE.Color(pal[hash % pal.length]);
  col = tintFor(style, col, { id: b.id, kind, glass: glazed || (age === 'old' ? false : undefined) }, climate, own); const paint = col.clone();
  const shopfront = ((kind === 'shop' || (kind === 'office' && h < 45)) && style !== 'tower') || !!(b.shops && b.shops.length && kind !== 'garage');
  const pitchedTag = /^(gabled|hipped|half-hipped|pyramidal|gambrel|mansard|saltbox)$/.test(b.roof || ''), flat = b.roof === 'flat' || (!pitchedTag && /^(yes|civic|office|shop)$/.test(kind) && !!b.pts && around(b.pts) >= WIDE);
  const box = b.built >= AGE.box && style === 'house' && pick(b.id, 281) < 0.55, pitched = !flat && (pitchedTag || (!box && style === 'house' && kind !== 'garage' && kind !== 'shop' && kind !== 'office' && pick(b.id, 213) >= (builtIn(climate).flat || 0)));
  const big = !b.wall && bigWork(b, kind, style); let mat = wallMat(b.id, style, kind, paint, climate);
  if (b.wall && !glazed && MAT[b.wall] !== undefined && style !== 'industrial') { if (mat !== MAT[b.wall] && b.wall === 'brick' && !own) col = new THREE.Color(WORK.brick[Math.floor(pick(b.id, 271) * 5)]); mat = MAT[b.wall]; }
  else if (glazed) mat = MAT.concrete;
  else if (age === 'old' && mat === MAT.concrete) { mat = pick(b.id, 282) < 0.6 ? MAT.brick : MAT.stone; if (!own) col = new THREE.Color((mat === MAT.brick ? WORK.brick : WORK.pale)[Math.floor(pick(b.id, 271) * 5)]); }
  else if (age === 'new' && style === 'mid' && mat === MAT.stone) mat = pick(b.id, 282) < 0.5 ? MAT.stucco : MAT.concrete;
  if (big && mat === MAT.boards) { const q = pick(b.id, 270); mat = q < 0.45 ? MAT.stucco : q < 0.75 ? MAT.brick : MAT.concrete; if (!own) col = new THREE.Color((mat === MAT.brick ? WORK.brick : WORK.pale)[Math.floor(pick(b.id, 271) * 5)]); }
  if (mat === MAT.tile && !own) col = tintFor(style, new THREE.Color(TILE.colors[Math.floor(pick(b.id, 27) * TILE.colors.length)]));
  const gabled = pitched || (!flat && age !== 'new' && style === 'mid' && h < 14 && kind !== 'office' && kind !== 'civic' && pick(b.id, 24) < builtIn(climate).gabled);
  const mansard = !flat && !gabled && !(late && b.roof !== 'mansard') && style === 'mid' && kind !== 'office' && h >= 9.5 && h < 32 && pick(b.id, 19) < builtIn(climate).mansard;
  const white = !shopfront && !late && !b.wall && mat === MAT.brick && h >= 5.4 && /^(house|apartments|yes)$/.test(kind) && (style === 'house' || style === 'mid') && pick(b.id, 137) < (builtIn(climate).white || 0) ? { mat: pick(b.id, 138) < 0.45 ? MAT.stone : MAT.stucco, cut: pick(b.id, 248) < 0.7 ? CUT.grooved : pick(b.id, 138) < 0.45 ? CUT.fine : 0, col: new THREE.Color(CREAM[Math.floor(pick(b.id, 139) * CREAM.length)]) } : null;      // (its ground floor)
  const two = !white && !shopfront && style === 'house' && kind !== 'garage' && h >= 5.4 && pick(b.id, 137) < (builtIn(climate).two || 0) ? twoTone(b.id, mat, col) : null;
  // An old front of dressed stone or plaster, as in the towns of Europe: a grooved ground floor, moldings, heads over the windows (stonefronts.js)
  const grand = !white && !late && !glazed && style === 'mid' && h >= 7.5 && h < 34 && kind !== 'garage' && (mat === MAT.stone || mat === MAT.stucco) && pick(b.id, 240) < (builtIn(climate).fronts || 0);
  const old = grand ? { base: !shopfront && pick(b.id, 241) < 0.8 ? { mat, cut: CUT.grooved, col: mat === MAT.stone ? col.clone().multiplyScalar(0.97) : pick(b.id, 243) < 0.6 ? col.clone().lerp(new THREE.Color(FOOT_STONE[Math.floor(pick(b.id, 244) * FOOT_STONE.length)]), 0.75) : col.clone().multiplyScalar(0.94) } : null, heads: pick(b.id, 242) < 0.7, both: pick(b.id, 245) < 0.4, gables: pick(b.id, 252) < 0.4 ? (pick(b.id, 253) < 0.5 ? 'point' : 'turns') : null } : null;
  // An apartment house of before the war, as in New York: brick, on a ground floor of pale limestone, with a molding of the same over it
  const prewar = !white && !late && style === 'mid' && mat === MAT.brick && h >= 11 && h < 45 && /^(apartments|yes|shop)$/.test(kind) && pick(b.id, 240) < (builtIn(climate).prewar || 0);
  const front = grand ? old : prewar ? { base: shopfront ? null : { mat: MAT.stone, cut: pick(b.id, 241) < 0.5 ? CUT.grooved : CUT.fine, col: new THREE.Color(LIME[Math.floor(pick(b.id, 244) * LIME.length)]) }, trim: LIME[1], heads: pick(b.id, 242) < 0.55, both: false } : null;
  const cut = mat === MAT.stone ? (style !== 'house' && (grand || pick(b.id, 246) < 0.7) ? CUT.fine : 0) : grand && pick(b.id, 247) < 0.45 ? CUT.quoins : 0;
  // what finishes a flat top where few have a cornice of their own (trim.js lipEdge): tiles that stick out over the street on the old ones, the roof's own slab on blocks from the sixties
  const lips = builtIn(climate).lips || 0, lip = !lips || gabled || mansard || front || h < 5 || h >= 45 || (style !== 'mid' && style !== 'house') || kind === 'garage' ? null : h < 24 && mat !== MAT.concrete && !late && pick(b.id, 260) < lips ? 'tiles' : h >= 11 && pick(b.id, 261) < lips ? 'slab' : null;
  const hip = gabled && hippedRoof(b, climate), gablet = hip && style === 'house' && !/^pyramidal$/.test(b.roof || '') && pick(b.id, 211) < (builtIn(climate).gablet || 0);      // (211: what coverOf goes by, so such a roof is always of tiles)
  let row = big && mat !== MAT.stone ? ROW[['pair', 'ribbon', 'tall'][Math.floor(pick(b.id, 2) * 3)]] : rowOf(b.id, style, kind, mat, climate);
  if (glazed) row = ROW.curtain; else if (kind !== 'garage' && style !== 'industrial' && (style !== 'tower' || age === 'old')) { const r = rowFor(age, style, work, pick(b.id, 283), ROWS[row].name, builtIn(climate).rows && !work); if (r) row = ROW[r]; }
  return { style, white: white || two, front, cut, col, shopfront, pitched: gabled, hip, gablet, plain: !!builtIn(climate).plain, mansard, lip, kind, big, mat, row, pressed: builtIn(climate).shed >= 0.75 };      // (pressed: cornices of painted sheet metal, as in North America; elsewhere they are stone)
}
/** Does a pitched roof slope down at its ends too? The map's word first, else as many as in this part of the world (region.js hipped) */
/** Japan's houses in two colors: the ground floor in siding, plaster or small tiles, darker than what is over it, or paler under a dark one */
function twoTone(id, mat, col) {
  const l = 0.3 * col.r + 0.6 * col.g + 0.1 * col.b, t = pick(id, 138), low = t < 0.4 ? MAT.stucco : t < 0.75 ? MAT.boards : MAT.brick, tone = pick(id, 139);
  return { mat: low, cut: 0, col: l < 0.25 ? new THREE.Color(0.62, 0.6, 0.55) : tone < 0.4 ? new THREE.Color(0.1, 0.085, 0.075) : tone < 0.7 ? col.clone().multiplyScalar(0.55) : new THREE.Color(0.3, 0.24, 0.18) };
}
export const hippedRoof = (b, climate) => (/^(hipped|half-hipped|pyramidal)$/.test(b.roof || '') ? true : b.roof ? false : pick(b.id, 262) < (builtIn(climate).hipped || 0));
const CREAM = ['#efebe0', '#e8e2d2', '#f2efe7', '#e3dac4', '#dedbd2'];
// brick is a colour before it is anything else: red-brown walls are brick, pale ones what the region builds with
export function wallMat(id, style, kind, col, climate = 'mixed') {
  const q = pick(id, 1), c = {}, B = builtIn(climate); col.getHSL(c, THREE.SRGBColorSpace);
  if (style === 'industrial') return q < 0.65 ? MAT.metal : q < 0.85 ? MAT.concrete : MAT.stucco;
  if (style === 'tower') return glassTower(id, style, kind, climate) ? MAT.concrete : c.s > 0.17 && c.l < 0.62 ? MAT.brick : q < 0.7 ? MAT.stone : MAT.concrete;
  if (B.red && (c.h < 0.09 || c.h > 0.96) && c.s > 0.17 && c.l < 0.62) return MAT.brick;
  if (B.walls) { const w = B.walls[kind === 'office' || kind === 'civic' ? 'work' : style === 'house' ? 'house' : 'mid']; const m = MAT[w.find(([, to]) => q < to)[0]]; return m === MAT.stone && c.s > 0.25 && c.l < 0.55 ? MAT.brick : m === MAT.stone && c.s > 0.45 && c.l < 0.68 ? MAT.stucco : m; }   // (nobody cuts stone blocks that are red or bright yellow)
  const local = builtIn(climate).rows; if (local && kind !== 'office') return from(...local[style === 'house' ? 'house' : 'mid']);
  if (style === 'house') return kind === 'shop' || kind === 'office' ? (q < 0.45 ? MAT.stucco : MAT.brick) : q < 0.6 ? MAT.boards : q < 0.85 ? MAT.stucco : MAT.brick;
  if (kind === 'office' || kind === 'civic') return q < 0.5 ? MAT.stone : MAT.concrete;
  return q < 0.35 ? MAT.stone : q < 0.7 ? MAT.stucco : MAT.brick;                       // (painted brick)
}
export function rowOf(id, style, kind, mat, climate = 'mixed') {
  const q = pick(id, 2), from = (...rows) => ROW[rows[Math.floor(q * rows.length)]];
  if (kind === 'garage') return ROW.garage;
  if (style === 'industrial') return ROW.industrial;
  if (style === 'tower') return glassTower(id, style, kind, climate) ? from('curtain', 'curtain', 'bands', 'fins') : mat === MAT.concrete ? from('ribbon', 'pair') : from('pair', 'house-wide', 'pair');      // (wide ones: a window half a meter across is gone at 300 m, and the wall with it looks bare)
  const local = builtIn(climate).rows; if (local && kind !== 'office') return from(...local[style === 'house' ? 'house' : 'mid']);
  if (style === 'house') return kind === 'shop' || kind === 'office' ? from('pair', 'tall') : from('house-sash', mat === MAT.boards || mat === MAT.brick || climate === 'brick' ? 'dressed' : 'house-sash', 'house-wide');
  if (kind === 'office') return mat === MAT.concrete ? ROW.ribbon : from('tall', 'pair', 'ribbon');
  if (mat === MAT.brick) return from('pair', 'tall', 'tall', 'pair', 'factory');
  if (mat === MAT.stucco) return from('french', 'pair', 'ribbon');
  return mat === MAT.concrete ? ROW.ribbon : from('tall', 'french', 'pair');
}

// Per-building facade rhythm: window bays 2.6-3.8 m wide and floors 3.0-3.6 m tall, stable per building,
// so a street of same-style buildings doesn't repeat one window grid. The walls round it to whole windows.
export function facadeRhythm(id) {
  const h = scramble(id);
  return { bay: 2.6 + ((h & 1023) / 1023) * 1.2, floor: 3.0 + (((h >>> 10) & 1023) / 1023) * 0.6 };
}
// whole floors between `base` and the roof line
export function fitFloors(h, base, floor) {
  const room = h - base - HEAD;
  if (room < LOFT) return { n: 0, floor };
  const n = Math.max(1, Math.round(room / floor));
  return { n, floor: room / n };
}
// The gates of a works: a group of them on each front that looks onto a street, now and then one round the back. A bit a bay,
// over again every eight; 255: a wall without. (shedtrim.js hangs a canopy over them, so the shader doesn't roll dice for it)
export function gatesOf(id, wall, bays, street) {
  if (bays < 3 || (!street && pick(id * 5 + wall, 81) > 0.25)) return 255;
  const n = Math.min(8, bays), some = street ? Math.min(n - 2, 1 + Math.floor(pick(id * 5 + wall, 82) * 3)) : 1, from = 1 + Math.floor(pick(id * 5 + wall, 83) * (n - 1 - some)); let m = 0;
  for (let i = 0; i < some; i++) m |= 1 << (from + i); return m;
}
export const gateAt = (q, k) => q.row === ROW.industrial && !!(q.flags & FLAG.ground) && !(q.flags & FLAG.blank) && q.door !== 255 && !!(q.door >> (((k % 8) + 8) % 8) & 1);
// The way out at the back of a building: a steel door in one of the bays in from the corners, where the ground is level with the floor, by a lamp, the gas meter and a
// downpipe. at: metres from the wall's start (seen from outside, its left end)
// A front door, m: half the opening of a house and of a block (two leaves), half as high; how high the leaf is, its frame, the middle and half the height of the light over it;
// the band round it and how far the ledge over that stands out; the handle, the letter slot; six panels as [middle, half] from the floor; makes: up to which share
// glass over a panel, six panels, boards, a tall narrow pane (what is left); steel: of blocks, from which share on all glass
export const DOOR = { half: 0.5, wide: 0.85, tall: 1.18, leaf: 2.03, jamb: 0.055, light: [2.185, 0.115], band: 0.13, led: 0.18, handle: 1.03, slot: 0.87, panels: [[0.46, 0.24], [1.23, 0.31], [1.79, 0.105]], makes: [0.27, 0.62, 0.82], steel: 0.62 };
export const BACK = { share: 0.86, half: 0.5, h: 2.2, least: 5.5, up: 0.1, down: 0.22, lamp: 0.3, meter: 1.02, pipe: 0.055 };
export const backBay = (id, bays) => (bays < 3 ? 0 : 1 + Math.floor(pick(id, 91) * (bays - 2)));
export const backDoorAt = (id, L) => { const bays = Math.max(1, Math.round(L / facadeRhythm(id).bay)); return (backBay(id, bays) + 0.5) * L / bays; };
export const hasBack = (b, look) => !b.far && look.style !== 'industrial' && look.style !== 'tower' && look.kind !== 'garage' && pick(b.id, 92) < BACK.share;
// half the opening of row r in a bay x floor cell, metres
export function opening(row, bay, floor) {
  const r = ROWS[row];
  return { hw: Math.min(r.hw[0] * bay, r.hw[1]), hh: Math.min(r.hh[0] * floor, r.hh[1]) };
}
export function glassShare(row, bay = BAY, floor = BAY) {
  const o = opening(row, bay, floor);
  return Math.min(1, (2 * o.hw) / bay) * Math.min(1, (2 * o.hh) / floor);
}

// The footprint as a ring of corners going the way that puts the outside on the left of travel seen from above
// with x right and z up (so a wall's outward side is (-dz, dx)), no repeated points.
export function wallRing(pts) {
  const out = [];
  for (const p of pts) { const q = out[out.length - 1]; if (!q || Math.hypot(p.x - q.x, p.z - q.z) > 0.02) out.push({ x: p.x, z: p.z }); }
  while (out.length > 1 && Math.hypot(out[0].x - out[out.length - 1].x, out[0].z - out[out.length - 1].z) <= 0.02) out.pop();
  let a = 0; for (let i = 0; i < out.length; i++) { const p = out[i], q = out[(i + 1) % out.length]; a += p.x * q.z - q.x * p.z; }
  if (a > 0) out.reverse();
  return out;
}

// One building -> its wall quads. ground, roof: metres. opts: blank(mid, out) says a neighbour stands against that
// wall, street(mid, out) that it looks onto a street; base: the wall's foot, below the ground so slopes don't show under it.
// lift(mid, out): how far the ground there is above `ground`: on a slope a shop front stands on its own street.
// level(x, z): how far the ground there is above `ground`, or below it: a way out at the back needs some to step onto.
// para: how far the walls run on above the roof. Each quad: { a, c, y0, y1, u0, u1, v0, v1, nx, nz, row, bay, floor, bays, floors, flags, door }
// (u counts bays along the wall and v floors up it, from the foot of the quad's own storey grid).
export function planWalls(b, look, { ground = 0, roof = ground + b.h, para = 0, foot = 1, blank = null, street = null, lift = null, level = null } = {}) {
  const ring = wallRing(b.pts), n = ring.length, quads = [], units = [];
  if (n < 3) return { ring, quads, units, floors: 0, floor: 0, base: 0 };
  const rh = facadeRhythm(b.id), h = roof - ground, top = roof + para;
  const E = ring.map((a, i) => {
    const c = ring[(i + 1) % n], dx = c.x - a.x, dz = c.z - a.z, l = Math.hypot(dx, dz) || 1;
    const e = { a, c, l, tx: dx / l, tz: dz / l, nx: -dz / l, nz: dx / l }, mid = { x: (a.x + c.x) / 2, z: (a.z + c.z) / 2 };
    e.paint = !!(b.mural && b.mural.i === i); e.blank = e.paint || !!b.pier || !!(blank && blank(mid, e)); e.street = !street || street(mid, e);      // (a painted wall has no windows: murals.js)
    return e;
  });
  // a garage has its door in one wall, the one the drive comes to: the one that looks at b.face (where its drive meets the street) if that is known, else toward the nearest street, the narrow side rather than the long one
  if (look.kind === 'garage' && street && street.deep) { let best = null, at = Infinity; for (const e of E) { if (e.blank && !b.face) continue; const x = (e.a.x + e.c.x) / 2, z = (e.a.z + e.c.z) / 2, d = b.face ? -((b.face.x - x) * e.nx + (b.face.z - z) * e.nz) / Math.hypot(b.face.x - x, b.face.z - z) : street.deep({ x, z }, e) + (e.l > 7 ? 8 : e.l > 4.6 ? 4 : 0); if (d < at) { at = d; best = e; } } if (best) for (const e of E) { e.blank = e !== best; e.street = !e.blank; } }
  // Set back from the street, behind a front yard or its parking lot: the front is still the side toward it. (Its door used to go in the longest
  // wall, whichever way that looked: two of three houses in Los Angeles turned their side to the street)
  if (!E.some((e) => e.street && !e.blank)) {
    const c = centreOf(ring), to = street && street.nearest ? street.nearest(c) : null, open = E.filter((e) => !e.blank); let face = 0.6;
    const look2 = (e) => { const x = to.x - (e.a.x + e.c.x) / 2, z = to.z - (e.a.z + e.c.z) / 2; return (x * e.nx + z * e.nz) / (Math.hypot(x, z) || 1); };
    if (to && open.length) { const best = Math.max(...open.map(look2)); if (best <= 0) face = null; else face = Math.min(face, best - 1e-6); } else face = null;
    for (const e of E) e.street = face === null || (!e.blank && look2(e) >= face);       // (nowhere near one: its door is where it can be)
  }
  // fronts: runs of walls with no real corner between them share one row of bays (a round tower has windows too)
  let first = 0; while (first < n && E[(first + n - 1) % n].tx * E[first].tx + E[(first + n - 1) % n].tz * E[first].tz > CORNER) first++;
  const chains = [];
  for (let k = 0; k < n; k++) {
    const i = (first + k) % n, e = E[i], p = E[(i + n - 1) % n];
    if (k && p.tx * e.tx + p.tz * e.tz > CORNER) chains[chains.length - 1].push(e); else chains.push([e]);
  }
  const shop = look.shopfront && h >= 3.8, split = shop && h > SHOP_H + HEAD + LOFT, lobby = !shop && !b.far && look.style === 'tower' && look.kind !== 'garage', base = split ? SHOP_H : lobby ? LOBBY_H : 0;
  const up = shop && !split ? { n: 1, floor: Math.max(SHOP_H, h - HEAD) } : fitFloors(h, base, rh.floor);
  // the shops the map says are here (shops.js), each to the free bay nearest its dot, on the front nearest to it
  const named = b.shops && b.shops.length ? new Map() : null;
  if (shop && named) for (const s of b.shops) {
    let best = null;
    for (const ch of chains) {
      let at = 0; const L = ch.reduce((n, e) => n + e.l, 0);
      for (const e of ch) { if (e.street && !e.blank && L >= 2.6) { const t = Math.max(0, Math.min(e.l, (s.x - e.a.x) * e.tx + (s.z - e.a.z) * e.tz)), d = Math.hypot(s.x - e.a.x - e.tx * t, s.z - e.a.z - e.tz * t); if (!best || d < best.d - 1e-6) best = { ch, L, d, at: at + t }; } at += e.l; }
    }
    if (!best) continue;
    const m = Math.max(1, Math.round(best.L / SHOP_BAY)), row = named.get(best.ch) || Array(m).fill(null), i = Math.min(m - 1, Math.floor(best.at / best.L * m));
    for (let k = 0; k < m; k++) { const j = [i - k, i + k].find((q) => q >= 0 && q < m && !row[q]); if (j !== undefined) { row[j] = s; break; } }
    named.set(best.ch, row);
  }
  const trade = b.kind === 'shop' || !(named && named.size);              // (only the fronts with a shop on them, unless it is all shops)
  // one front door, in the middle of the longest front on a street (shops have their own)
  let doorOf = null;
  // (where that is too narrow for one: the widest of the other sides)
  if (!shop && look.style !== 'industrial' && look.kind !== 'garage') for (const any of [false, true]) if (!doorOf) for (const ch of chains) {
    const l = ch.reduce((s, e) => s + e.l, 0), on = ch.some((e) => (any || e.street) && !e.blank);
    if (on && l > (any ? 2.2 : 3) && (!doorOf || l > doorOf.l)) doorOf = { ch, l };
  }
  // and one way out, on the longest wall that looks onto no street and has a bay in it where the ground meets the floor
  let backOf = null, exitAt = 255;
  if (street && hasBack(b, look)) for (const [e] of chains.filter((ch) => ch.length === 1 && !(doorOf && doorOf.ch === ch) && !ch[0].street && !ch[0].blank && ch[0].l >= BACK.least).sort((p, q) => q[0].l - p[0].l)) {
    const m = Math.max(1, Math.round(e.l / rh.bay)), want = backBay(b.id, m), s = (k) => (k + 0.5) * e.l / m;
    const k = Array.from({ length: Math.max(1, m - 2) }, (_, i) => (m < 3 ? 0 : i + 1)).sort((p, q) => Math.abs(p - want) - Math.abs(q - want) || p - q).find((i) => { if (!level) return true; const y = level(e.a.x + e.tx * s(i) + e.nx * 0.6, e.a.z + e.tz * s(i) + e.nz * 0.6); return y < BACK.up && y > -BACK.down; });
    if (k !== undefined) { backOf = e; exitAt = k; break; }
  }
  for (const ch of chains) {
    const L = ch.reduce((s, e) => s + e.l, 0), narrow = L < 1.8;
    const bays = Math.max(1, Math.round(L / rh.bay)), bay = L / bays, sbays = Math.max(1, Math.round(L / SHOP_BAY)), sbay = L / sbays;
    const door = doorOf && doorOf.ch === ch ? bays >> 1 : look.row === ROW.industrial && !shop ? gatesOf(b.id || 0, chains.indexOf(ch), bays, ch.some((e) => e.street && !e.blank)) : 255;
    const back = backOf === ch[0], exit = back ? exitAt : 255, rear = back ? FLAG.back : 0;
    let at = 0, up_ = 0, wide = 0; const row = shop && !b.shops ? madeUp((b.id || 0) * 8 + chains.indexOf(ch), sbays, SIGNS) : (named && named.get(ch)) || null;
    // one doorstep for the whole front, however many corners the map gives it; on a steep street, steps
    if (lift && shop) { for (const e of ch) if (e.street) { up_ += e.l * lift({ x: (e.a.x + e.c.x) / 2, z: (e.a.z + e.c.z) / 2 }, e); wide += e.l; } up_ = wide ? up_ / wide : 0; }
    const least = SHOP_H + (split ? 0.3 : -0.4), steps = lift && shop && wide ? stepsOf(ch, sbay, sbays, lift, roof - ground - least) : null;
    for (const e of ch) {
      const on = (s) => (s < 1e-6 ? e.a : s > e.l - 1e-6 ? e.c : { x: e.a.x + e.tx * s, z: e.a.z + e.tz * s });
      const put = (y0, y1, zero, row, by, fl, nb, nf, flags, dr = 255, s0 = 0, s1 = e.l) => quads.push({ a: on(s0), c: on(s1), y0, y1, u0: (at + s0) / by, u1: (at + s1) / by, v0: (y0 - zero) / fl, v1: (y1 - zero) / fl, nx: e.nx, nz: e.nz, row, bay: by, floor: fl, bays: Math.min(254, nb), floors: Math.min(255, nf), flags, door: dr, ...(e.paint ? { paint: true } : null) });
      const no = narrow || e.blank ? FLAG.blank : 0, front = shop && e.street && !no && (trade || !!row);
      if (front && steps) {
        // each step: plain wall down to the street, its shops, and over them the floors all the steps share, from the first one clear of
        // the shop. What is left between is glass over the sign, as shops on a hill have it
        const list = [], z = ground + SHOP_H, hh = opening(look.row, bay, up.floor).hh;
        for (let i = Math.floor(at / sbay + 1e-6), j; i < sbays && i * sbay < at + e.l - 0.01; i = j) {
          j = i + 1; while (j < sbays && steps[j] === steps[i] && j * sbay < at + e.l - 0.01) j++;
          const s0 = Math.max(0, i * sbay - at), s1 = Math.min(e.l, j * sbay - at);
          if (steps[i] === null) { list.push({ y: top, none: true }); put(ground - foot, top, ground, look.row, bay, SHOP_H, bays, 1, FLAG.blank, 255, s0, s1); continue; }
          const g0 = ground + steps[i], k = split ? Math.max(0, Math.ceil((steps[i] + 0.12 - up.floor / 2 + hh) / up.floor)) : 0, over = split && k < up.n, y = over ? Math.max(g0 + SHOP_H, z + k * up.floor) : top, tall = over ? y - g0 - SHOP_H >= STEP.tall : true;
          const high = !tall ? SHOP_H : over ? y - g0 : Math.max(SHOP_H, roof - g0 - HEAD), y1 = tall ? y : g0 + SHOP_H, f0 = steps[i] ? 0 : foot;
          if (!f0) put(ground - foot, g0, ground, look.row, bay, SHOP_H, bays, 1, FLAG.blank, 255, s0, s1);
          for (let q = i; q < j; q++) { const p0 = Math.max(0, q * sbay - at), p1 = Math.min(e.l, (q + 1) * sbay - at); quads.push({ a: on(p0), c: on(p1), y0: g0 - f0, y1, u0: (at + p0) / sbay, u1: (at + p1) / sbay, v0: -f0 / high, v1: (y1 - g0) / high, nx: e.nx, nz: e.nz, row: ROW.shop, bay: sbay, floor: high, bays: Math.min(254, sbays), floors: 1, flags: FLAG.ground, door: row && row[q] ? row[q].slot : b.shops ? BLANK : 255 }); }
          if (y > y1) put(y1, y, z, look.row, bay, up.floor, bays, up.n, FLAG.blank, 255, s0, s1);
          list.push({ y, s0, s1 });
        }
        units.push({ e, at, bay: sbay, bays: sbays, shops: row || [], y: ground + Math.max(0, ...steps.filter((v) => v !== null)), ys: steps.map((v) => (v === null ? null : ground + v)) });
        if (split) {
          const all = list.filter((q) => !q.none).reduce((m, q) => Math.max(m, q.y), -Infinity);
          for (const q of list) if (!q.none && q.y < all - 1e-6) {               // (a window the next step cuts is not built)
            const w0 = Math.ceil((at + q.s0) / bay - 1e-6) * bay - at, w1 = Math.floor((at + q.s1) / bay + 1e-6) * bay - at, y1 = Math.min(all, top), bare = (s0, s1) => { if (s1 - s0 > 0.01) put(q.y, y1, z, look.row, bay, up.floor, bays, up.n, FLAG.blank, 255, s0, s1); };
            if (w1 - w0 < bay - 0.01) bare(q.s0, q.s1); else { bare(q.s0, Math.max(q.s0, w0)); put(q.y, y1, z, look.row, bay, up.floor, bays, up.n, no, 255, Math.max(0, w0), Math.min(e.l, w1)); bare(Math.min(q.s1, w1), q.s1); }
          }
          const run = list.filter((q) => !q.none); if (all < top - 1e-6 && run.length) for (const q of run.length === list.length ? [{ s0: 0, s1: e.l }] : run) put(all, top, z, look.row, bay, up.floor, bays, up.n, no, 255, q.s0, q.s1);
        }
        at += e.l; continue;
      }
      if (front) {
        const g0 = up_ > 0.4 && roof - ground - up_ > least ? ground + up_ : ground, two = split && roof - g0 > SHOP_H + HEAD + LOFT, y1 = two ? g0 + SHOP_H : top;      // (two: there is room for a floor over this shop, as high as the street is here)
        if (g0 > ground) put(ground - foot, g0, ground, look.row, bay, SHOP_H, bays, 1, FLAG.blank);
        const f0 = g0 > ground ? 0 : foot, high = two ? SHOP_H : Math.max(SHOP_H, roof - g0 - HEAD);
        // a wall quad a bay: `door` says which name (a shop's own door is drawn by the shader)
        for (let i = Math.floor(at / sbay + 1e-6); i < sbays && i * sbay < at + e.l - 0.01; i++) {
          const s0 = Math.max(0, i * sbay - at), s1 = Math.min(e.l, (i + 1) * sbay - at), p = (s) => ({ x: e.a.x + e.tx * s, z: e.a.z + e.tz * s });
          quads.push({ a: s0 < 1e-6 ? e.a : p(s0), c: s1 > e.l - 1e-6 ? e.c : p(s1), y0: g0 - f0, y1, u0: (at + s0) / sbay, u1: (at + s1) / sbay, v0: -f0 / high, v1: (y1 - g0) / high, nx: e.nx, nz: e.nz, row: ROW.shop, bay: sbay, floor: high, bays: Math.min(254, sbays), floors: 1, flags: FLAG.ground, door: row && row[i] ? row[i].slot : b.shops ? BLANK : 255 });
        }
        units.push({ e, at, bay: sbay, bays: sbays, shops: row || [], y: g0 });
        // the floors above keep step with the other walls: the first one whose windows are clear of the shop, and plain wall up to it.
        // Is that far up, or is there none, they are fitted into what is left: a row of shops on a slope had a blank wall over it
        if (split && !two) { at += e.l; continue; }
        if (split && g0 > ground) {
          const z = ground + SHOP_H, y0 = g0 + SHOP_H, k = Math.max(0, Math.ceil((g0 - ground + 0.12 - up.floor / 2 + opening(look.row, bay, up.floor).hh) / up.floor)), y = Math.max(y0, z + k * up.floor);
          if (k < up.n && y - y0 < 0.9) { if (y > y0) put(y0, y, z, look.row, bay, up.floor, bays, up.n, FLAG.blank); put(y, top, z, look.row, bay, up.floor, bays, up.n, no); }
          else { const own = fitFloors(roof - g0, SHOP_H, rh.floor); put(y0, top, y0, look.row, bay, own.floor, bays, own.n, no); }
          at += e.l; continue;
        }
      } else if (split) put(ground - foot, ground + SHOP_H, ground, look.row, bay, SHOP_H, bays, 1, no | FLAG.ground | rear, exit);
      if (lobby) {                                                            // glass all round, two bays of the floors above to a pane
        const n = Math.max(1, Math.round(bays / 2)), by = L / n;
        put(ground - foot, ground + LOBBY_H, ground, ROW.lobby, by, LOBBY_H, n, 1, no | FLAG.ground | (door !== 255 ? FLAG.door : 0), door !== 255 ? n >> 1 : 255);
        put(ground + LOBBY_H, top, ground + LOBBY_H, look.row, bay, up.floor, bays, up.n, no);
      } else if (split) put(ground + SHOP_H, top, ground + SHOP_H, look.row, bay, up.floor, bays, up.n, no | rear, exit);
      else if (!front) {
        // (on a slope the floors start at the front door, gradeOf: under them is plain wall)
        const low = foot > 1.2 ? 0 : foot; if (!low) { put(ground - foot, ground, ground, look.row, bay, up.floor, bays, 0, FLAG.blank | FLAG.low); if (no || look.row === ROW.industrial) quads[quads.length - 1].bare = true; else if (door !== 255 || back) quads[quads.length - 1].keep = back ? exit : door; }
        // (a white ground floor: the same wall in two pieces, told apart by `white`)
        const over = (look.white || (look.front && look.front.base)) && e.street && !no && up.n > 1 ? ground + up.floor : top; if (over < top) put(over, top, ground, look.row, bay, up.floor, bays, up.n, 0);
        put(ground - low, over, ground, look.row, bay, up.floor, bays, shop ? 1 : up.n, no | FLAG.ground | (door !== 255 && look.row !== ROW.industrial ? FLAG.door | (b.stoop ? FLAG.stoop : 0) : 0) | rear, back ? exit : door); if (over < top) quads[quads.length - 1].white = true;
      }
      at += e.l;
    }
  }
  return { ring, edges: E, quads, units, floors: up.n, floor: up.floor, base };
}

// The doorsteps of a row of shops on a steep street: how far over the lowest corner each bay of the front has its floor (null: no room for a shop
// there), or null where one doorstep will do. most: the highest there can be one
function stepsOf(ch, bay, bays, lift, most) {
  const land = []; let k = 0, at = 0;
  for (let i = 0; i < bays; i++) {
    const s = (i + 0.5) * bay; while (k < ch.length - 1 && s > at + ch[k].l) at += ch[k++].l;
    const e = ch[k], t = Math.min(e.l, s - at); land.push(lift({ x: e.a.x + e.tx * t, z: e.a.z + e.tz * t }, e));
  }
  if (Math.max(...land) - Math.min(...land) < STEP.flat) return null;
  const out = [];
  for (let i = 0, j; i < bays; i = j) {
    let lo = land[i], hi = land[i], sum = land[i]; j = i + 1; while (j < bays && Math.max(hi, land[j]) - Math.min(lo, land[j]) <= STEP.in) { lo = Math.min(lo, land[j]); hi = Math.max(hi, land[j]); sum += land[j++]; }
    const mean = sum / (j - i), up = Math.min(mean, most); for (let q = i; q < j; q++) out.push(mean - up > STEP.deep || most < 0 ? null : up > 0.1 ? Math.round(up * 1000) / 1000 : 0);
  }
  return out;
}
/** The height of the floor of shop i in a row (null: there is none) */
export const shopFloor = (u, i) => (u.ys ? u.ys[i] : u.y);

// How far over its lowest corner a house on a slope has its ground floor: level with the sidewalk before its front wall,
// or the lower windows and the door would be under the street. Never so far that less than STOREY is left standing over it.
export const STOREY = 3.4;
export function gradeOf(ring, h, street, base) {
  let low = Infinity, sum = 0, wide = 0; for (const p of ring) low = Math.min(low, base(p.x, p.z));
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], c = ring[(i + 1) % ring.length], dx = c.x - a.x, dz = c.z - a.z, l = Math.hypot(dx, dz) || 1, mid = { x: (a.x + c.x) / 2, z: (a.z + c.z) / 2 }, e = { nx: -dz / l, nz: dx / l };
    if (street(mid, e)) { sum += l * base(mid.x + e.nx * 1.2, mid.z + e.nz * 1.2); wide += l; }
  }
  const up = wide ? Math.min(sum / wide - low, h - STOREY) : 0; return up > 0.45 ? up : 0;
}

// The height of a building's ground floor: its lowest corner, and on a slope as far up as gradeOf says. h: its own height, up to the roof
export function floorOf(b, look, ring, h, street, base) {
  let low = Infinity; for (const p of ring) low = Math.min(low, base ? base(p.x, p.z) : 0);
  return low + (base && street && !b.far && !look.shopfront && !b.mural ? gradeOf(ring, h, street, base) : 0);
}

// Which walls stand against a neighbour (no windows there), and which look onto a street. Both answer (mid, wall).
export function neighbours(buildings, cell = 24) {
  const grid = new Map(), key = (i, j) => i * 73856093 ^ j * 19349663;
  const rings = buildings.map((b) => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const p of b.pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); } return { b, pts: b.pts, x0, x1, z0, z1 }; });
  for (const r of rings) for (let i = Math.floor(r.x0 / cell); i <= Math.floor(r.x1 / cell); i++) for (let j = Math.floor(r.z0 / cell); j <= Math.floor(r.z1 / cell); j++) { const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(r); }
  const taken = (x, z, own) => (grid.get(key(Math.floor(x / cell), Math.floor(z / cell))) || []).some((r) => r.b !== own && r.b.h > own.h * 0.45 && x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1 && insideRing(x, z, r.pts));
  // (two of three points a stride out from the wall are inside someone else about as tall; towers have windows all round)
  return (own, reach = 1.1) => (mid, e) => own.h < 40 && [-0.3, 0, 0.3].filter((k) => taken(mid.x + e.tx * e.l * k + e.nx * reach, mid.z + e.tz * e.l * k + e.nz * reach, own)).length >= 2;
}
function insideRing(x, z, pts) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) c = !c; }
  return c;
}
const centreOf = (ring) => { let x = 0, z = 0; for (const p of ring) { x += p.x; z += p.z; } return { x: x / ring.length, z: z / ring.length }; };
export const SET_BACK = 60;       // m: from no farther off than this does a house look at a street
export function streetSide(roads, reach = 9) {
  const segs = (roads || []).flatMap((r) => r.pts.slice(1).map((q, i) => { const p = r.pts[i]; return { p, q, hw: r.hw || 3, x0: Math.min(p.x, q.x), x1: Math.max(p.x, q.x), z0: Math.min(p.z, q.z), z1: Math.max(p.z, q.z) }; }));
  if (!segs.length) return null;
  // by 32 m squares: a town has thousands of streets and tens of thousands of walls
  const C = 32, grid = new Map(), none = [], key = (i, j) => i * 65536 + j;
  for (const s of segs) { const far = s.hw + reach; for (let i = Math.floor((s.x0 - far) / C); i <= Math.floor((s.x1 + far) / C); i++) for (let j = Math.floor((s.z0 - far) / C); j <= Math.floor((s.z1 + far) / C); j++) { const k = key(i, j), l = grid.get(k); if (l) l.push(s); else grid.set(k, [s]); } }
  const on = (mid, e) => (grid.get(key(Math.floor(mid.x / C), Math.floor(mid.z / C))) || none).some(({ p, q, hw, x0, x1, z0, z1 }) => {
    const far = hw + reach; if (mid.x < x0 - far || mid.x > x1 + far || mid.z < z0 - far || mid.z > z1 + far) return false;
    const dx = q.x - p.x, dz = q.z - p.z, t = Math.max(0, Math.min(1, ((mid.x - p.x) * dx + (mid.z - p.z) * dz) / (dx * dx + dz * dz || 1))), vx = p.x + dx * t - mid.x, vz = p.z + dz * t - mid.z, d = Math.hypot(vx, vz);
    return d < far && vx * e.nx + vz * e.nz > d * 0.6;
  });
  // the nearest point of a street, for what stands back from them all
  let wide = null; const D = 64;
  on.nearest = ({ x, z }) => {
    if (!wide) { wide = new Map(); for (const s of segs) for (let i = Math.floor((s.x0 - SET_BACK) / D); i <= Math.floor((s.x1 + SET_BACK) / D); i++) for (let j = Math.floor((s.z0 - SET_BACK) / D); j <= Math.floor((s.z1 + SET_BACK) / D); j++) { const k = key(i, j), l = wide.get(k); if (l) l.push(s); else wide.set(k, [s]); } }
    let best = null, d = SET_BACK; for (const { p, q, hw } of wide.get(key(Math.floor(x / D), Math.floor(z / D))) || none) { const dx = q.x - p.x, dz = q.z - p.z, t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz || 1))), X = p.x + dx * t, Z = p.z + dz * t, l = Math.hypot(X - x, Z - z) - hw; if (l < d) { d = l; best = { x: X, z: Z, d: l }; } }
    return best;
  };
  // how far it is to a street in front of that wall, up to 26 m from the curb (garages only: there are few)
  on.deep = (mid, e) => segs.reduce((best, { p, q, hw, x0, x1, z0, z1 }) => { const far = Math.min(best, 26) + hw; if (mid.x < x0 - far || mid.x > x1 + far || mid.z < z0 - far || mid.z > z1 + far) return best; const dx = q.x - p.x, dz = q.z - p.z, t = Math.max(0, Math.min(1, ((mid.x - p.x) * dx + (mid.z - p.z) * dz) / (dx * dx + dz * dz || 1))), vx = p.x + dx * t - mid.x, vz = p.z + dz * t - mid.z, d = Math.hypot(vx, vz); return d < far && vx * e.nx + vz * e.nz > d * 0.6 ? d - hw : best; }, Infinity);
  return on;
}

// ---- on a slope the ground climbs along a wall. A window it would run into is not built: plain wall there, as on any hill ----
export const SUNK = { clear: 0.06, off: 0.5 };      // m: a sill at least this far above the ground; how far out from the wall the ground is looked at
// The first floor of bay i (counted from the foot of q's own grid) whose window is clear of the ground. ground(x, z): its height there
export function clearFloor(q, i, ground) {
  const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z) || 1, tx = (q.c.x - q.a.x) / l, tz = (q.c.z - q.a.z) / l, o = opening(q.row, q.bay, q.floor), zero = q.y0 - q.v0 * q.floor;
  let y = -Infinity; for (const k of [-1, 0, 1]) { const s = Math.max(0, Math.min(l, (i + 0.5 - q.u0) * q.bay + k * o.hw)); y = Math.max(y, ground(q.a.x + tx * s + q.nx * SUNK.off, q.a.z + tz * s + q.nz * SUNK.off)); }
  return Math.max(0, Math.ceil((y + SUNK.clear - zero + o.hh) / q.floor - 0.5));
}
// A window the ground comes up to is not walled up: it is made shorter from below, under the same head as its neighbours, and so is that of a
// basement which comes out of the ground on the low side of a hill. How tall it is in bay i under floor k, in tenths of a metre; 0: no room for one
export const LOW = { clear: 0.12, least: 0.4, step: 0.2 };      // m: sill over the ground; the lowest window there is; sizes go by steps, so that neighbours match
export function lowWindow(q, i, k, ground) {
  const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z) || 1, tx = (q.c.x - q.a.x) / l, tz = (q.c.z - q.a.z) / l, o = opening(q.row, q.bay, q.floor), head = q.y0 - q.v0 * q.floor + (k - 0.5) * q.floor + o.hh;
  let y = -Infinity; for (const j of [-1, 0, 1]) { const s = Math.max(0, Math.min(l, (i + 0.5 - q.u0) * q.bay + j * o.hw)); y = Math.max(y, ground(q.a.x + tx * s + q.nx * SUNK.off, q.a.z + tz * s + q.nz * SUNK.off)); }
  const room = Math.min(2 * o.hh, head - y - LOW.clear); return room < LOW.least ? 0 : Math.round((LOW.least + Math.floor((room - LOW.least) / LOW.step + 1e-6) * LOW.step) * 10);
}
// The quads as they are drawn: cut where windows go, everything else as it was (the plan itself stays whole, for what is hung on it)
export function unsunk(quads, ground) {
  if (!ground) return quads;
  const out = [];
  for (const q of quads) {
    const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z), zero = q.y0 - q.v0 * q.floor;
    if (q.flags & FLAG.low && !q.bare && l >= 0.5) {                      // a basement
      const n = Math.max(1, Math.ceil(q.u1 - 1e-6) - Math.floor(q.u0 + 1e-6)), first = Math.floor(q.u0 + 1e-6);
      runs(q, Array.from({ length: n }, (_, i) => (first + i === q.keep ? 0 : lowWindow(q, first + i, 0, ground)))).forEach(([part, h]) => out.push({ ...part, door: h || 255 })); continue;
    }
    if (q.flags & FLAG.blank || q.row === ROW.shop || q.row === ROW.lobby || q.row === ROW.industrial || q.paint || l < 0.5) { out.push(q); continue; }
    const from = Math.floor(q.u0 + 1e-6), to = Math.max(from, Math.ceil(q.u1 - 1e-6) - 1), low = Math.max(0, Math.round(q.v0)), K = [];
    // (a bay with a door in it stays: the floor was put level with that)
    for (let i = from; i <= to; i++) K.push(q.flags & (FLAG.door | FLAG.back) && i === q.door ? 0 : clearFloor(q, i, ground));
    if (K.every((k) => k <= low)) { out.push(q); continue; }
    // (k floors walled up, and the window in the last of them: 100 k + its height)
    for (const [part, n] of runs(q, K.map((k, i) => (k <= low ? 0 : k * 100 + (zero + k * q.floor <= q.y1 + 1e-6 ? lowWindow(q, from + i, k, ground) : 0))))) {
      const k = Math.floor(n / 100), h = n % 100, y = Math.min(q.y1, zero + k * q.floor);
      if (!n) { out.push(part); continue; }
      out.push({ ...part, y1: y, v1: (y - zero) / q.floor, floors: k, flags: FLAG.blank | (h ? FLAG.low : 0), door: h || 255 }); if (y < q.y1 - 1e-6) out.push({ ...part, y0: y, v0: k });
    }
  }
  return out;
}
// A quad cut into stretches of bays that have the same number in K (one a bay): [[quad, number]]
function runs(q, K) {
  const from = Math.floor(q.u0 + 1e-6), to = from + K.length - 1, out = [];
  const at = (u) => (u <= q.u0 + 1e-6 ? q.a : u >= q.u1 - 1e-6 ? q.c : { x: q.a.x + (q.c.x - q.a.x) * (u - q.u0) / (q.u1 - q.u0), z: q.a.z + (q.c.z - q.a.z) * (u - q.u0) / (q.u1 - q.u0) });
  for (let i = from, j; i <= to; i = j + 1) {
    j = i; while (j < to && K[j + 1 - from] === K[i - from]) j++;
    const u0 = Math.max(q.u0, i), u1 = j === to ? q.u1 : j + 1; out.push([{ ...q, a: at(u0), c: at(u1), u0, u1 }, K[i - from]]);
  }
  return out;
}

// ---- wall quads as buffers: four corners a quad, everything but the position in bytes ----
export const newWalls = () => ({ pos: [], uv: [], nor: [], a: [], b: [], c: [], idx: [] });
/** The walls from y up, window for window where they were: what is under it is left out, and the floor it cuts through has no windows */
export function cutBelow(quads, y) {
  const out = [];
  for (const q of quads) {
    if (q.y1 <= y + 0.05) continue; q.flags &= ~(FLAG.ground | FLAG.door | FLAG.back); q.door = 255; const zero = q.y0 - q.v0 * q.floor, k = Math.max(q.v0, Math.ceil((y - zero) / q.floor - 0.02)), line = zero + k * q.floor;
    if (q.y0 >= y || q.flags & FLAG.blank) { if (q.y0 < y) out.push({ ...q, y0: y, v0: (y - zero) / q.floor }); else out.push(q); continue; }
    if (line > y + 0.05) out.push({ ...q, y0: y, y1: Math.min(line, q.y1), v0: (y - zero) / q.floor, v1: (Math.min(line, q.y1) - zero) / q.floor, flags: q.flags | FLAG.blank });
    if (line < q.y1 - 0.05) out.push({ ...q, y0: line, v0: k });
  }
  return out;
}
/** Walls that begin m above the street: their floors are counted from down there. Counted from their own foot, the glass of a tower's top steps gave back the walls across the street, a hundred meters up */
export function aloft(quads, m) {
  for (const q of quads) { const k = Math.round(m / q.floor); q.v0 += k; q.v1 += k; q.floors = Math.min(255, q.floors + k); q.flags &= ~FLAG.ground; } return quads;
}
export function pushPlan(W, quads, look, id) {
  const seed = scramble(id) & 255, c8 = (v) => Math.max(0, Math.min(255, Math.round(Math.sqrt(Math.max(0, v)) * 255)));
  const r = c8(look.col.r), g = c8(look.col.g), b = c8(look.col.b), i8 = (v) => Math.max(0, Math.min(255, Math.round(v)));
  const cut = look.cut && (look.mat === MAT.stone || look.mat === MAT.stucco) ? look.cut * CUT.bit : 0;
  for (const q of quads) {
    let p = more(W.pos, 12), t = more(W.uv, 8), n = more(W.nor, 16), k = n, i = more(W.idx, 6); more(W.a, 16); more(W.b, 16); more(W.c, 16);
    const P = cells(W.pos), U = cells(W.uv), N = cells(W.nor), A = cells(W.a), B = cells(W.b), C = cells(W.c), I = cells(W.idx), o = p / 3;
    for (let j = 0; j < 4; j++) {
      const far = j === 1 || j === 2, e = far ? q.c : q.a; P[p++] = e.x; P[p++] = j > 1 ? q.y1 : q.y0; P[p++] = e.z; U[t++] = far ? q.u1 : q.u0; U[t++] = j > 1 ? q.v1 : q.v0;
    }
    const nx = Math.round(q.nx * 127), nz = Math.round(q.nz * 127), bay = i8(q.bay * 32), floor = i8(q.floor * 32), flags = q.flags + cut;
    for (let j = 0; j < 4; j++, k += 4) {
      N[k] = nx; N[k + 1] = 0; N[k + 2] = nz; N[k + 3] = 0; A[k] = q.row; A[k + 1] = look.mat; A[k + 2] = flags; A[k + 3] = q.door;
      B[k] = bay; B[k + 1] = floor; B[k + 2] = q.bays; B[k + 3] = q.floors; C[k] = r; C[k + 1] = g; C[k + 2] = b; C[k + 3] = seed;
    }
    // seen from outside, front faces
    I[i] = o; I[i + 1] = o + 1; I[i + 2] = o + 2; I[i + 3] = o; I[i + 4] = o + 2; I[i + 5] = o + 3;
  }
}
// the triangle of wall under a gabled roof
export function pushGable(W, g, look, id) {
  const l = Math.hypot(g.c.x - g.a.x, g.c.z - g.a.z) || 1, rh = facadeRhythm(id);
  pushPlan(W, [{ a: g.a, c: g.c, y0: g.y0, y1: g.y0, u0: 0, u1: l / rh.bay, v0: 0, v1: 0, nx: -(g.c.z - g.a.z) / l, nz: (g.c.x - g.a.x) / l, row: look.row, bay: rh.bay, floor: rh.floor, bays: 1, floors: 0, flags: FLAG.blank, door: 255 }], look.cut === CUT.quoins ? { ...look, cut: 0 } : look, id);
  const n = W.pos.length, m = W.uv.length;                                 // top corners meet at the ridge
  const P = cells(W.pos), U = cells(W.uv);
  for (const k of [n - 6, n - 3]) { P[k] = g.apex.x; P[k + 1] = g.apex.y; P[k + 2] = g.apex.z; }
  for (const k of [m - 4, m - 2]) { U[k] = l / rh.bay / 2; U[k + 1] = (g.apex.y - g.y0) / rh.floor; }
  W.idx.length -= 3;
}
export function wallGeometry(W) {
  const g = new THREE.BufferGeometry(), put = (name, q, Kind, n, norm = false) => g.setAttribute(name, new THREE.BufferAttribute(packed(q, Kind), n, norm));
  put('position', W.pos, Float32Array, 3); put('uv', W.uv, Float32Array, 2); put('normal', W.nor, Int8Array, 4, true);
  put('aFa', W.a, Uint8Array, 4); put('aFb', W.b, Uint8Array, 4); put('aFc', W.c, Uint8Array, 4, true);
  g.setIndex(new THREE.BufferAttribute(corners(W.idx, W.pos.length / 3), 1));
  return g;
}

// ---- the wall texture: six materials, 2 m x 2 m each, as layers. R: light and dark (128 = the wall's colour),
// GB: which way the surface leans, A: how rough ----
const WT = 256;
export const STUCCO = { grain: 0.17, trowel: 0.3 };
// Close to a wall that texture is 8 mm a pixel: the grain of the plaster goes over it once more, much smaller. at: how many times to a meter; seen: m a pixel, all of it and none of it
export const GRAIN = { at: 2.6, seen: [0.0025, 0.006], deep: 0.8, tone: 0.55 };
export function wallTexels() { const g = wallLayers(); for (;;) { const r = g.next(); if (r.done) return r.value; } }
function* wallLayers() {                                 // (a layer at a time, so loading can do it in the gaps)
  const N = WT, px = new Uint8Array(N * N * 4 * WALL_LAYERS), H = new Float32Array(N * N), A = new Float32Array(N * N), R = new Float32Array(N * N);
  let s = 7; const grain = new Float32Array(4096); for (let i = 0; i < 4096; i++) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; grain[i] = (s >>> 8) / 16777216; }
  const g = (i, j) => grain[(i * 61 + j * 127) & 4095];
  // soft noise that repeats with the tile
  const soft = (x, y, f) => { const u = (x / N) * f, v = (y / N) * f, i = u | 0, j = v | 0; let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const p = (m, n) => g(m % f, (n % f) + f * 3); return (p(i, j) * (1 - a) + p(i + 1, j) * a) * (1 - b) + (p(i, j + 1) * (1 - a) + p(i + 1, j + 1) * a) * b; };
  const edge = (f, w) => Math.min(1, Math.min(f, 1 - f) / w);
  const LAY = [
    (x, y) => {                                                               // brick: 25 cm x 8.3 cm, running bond
      const v = (y / N) * 24, r = v | 0, u = (x / N) * 8 + (r % 2) * 0.5, c = (u | 0) % 8, m = Math.min(edge(u - (u | 0), 0.04), edge(v - r, 0.12)), t = g(c + 11, r + 5);
      return m < 0.5 ? [1.22 + 0.1 * g(x, y), 0, 1] : [0.80 + 0.36 * t + 0.09 * g(x, y) - (t > 0.93 ? 0.25 : 0), 0.7 + 0.3 * t, 0.9];
    },
    (x, y) => { const n = soft(x, y, 128), t = soft(x, y, 28), m = soft(x, y, 8); return [0.93 + 0.07 * n + 0.03 * t + 0.06 * m, STUCCO.grain * n + STUCCO.trowel * t, 0.95]; },   // stucco: sandy, and not quite even where the trowel went (lumps of 3 cm looked like crumpled paper)
    (x, y) => { const v = (y / N) * 14, f = v - (v | 0), t = g(v | 0, 40); return [(0.95 + 0.08 * t + 0.03 * soft(x, y, 32)) * (f > 0.9 ? 0.62 : 1), 1.5 * (1 - f), 0.7]; },   // boards, each lapped over the next
    (x, y) => {                                                               // concrete: panel joints and tie holes
      const e = Math.min(edge(x / N, 0.012), edge(y / N, 0.012)), hx = ((x / N) * 2) % 1 - 0.5, hy = ((y / N) * 2) % 1 - 0.5, tie = hx * hx + hy * hy < 0.0012;
      return [(0.92 + 0.1 * soft(x, y, 6) + 0.06 * soft(x, y, 48)) * (e < 1 || tie ? 0.62 : 1), e < 1 || tie ? 0 : 0.8, 0.88];
    },
    (x, y) => {                                                               // cut stone: 1 m x 50 cm
      const v = (y / N) * 4, r = v | 0, u = (x / N) * 2 + (r % 2) * 0.5, m = Math.min(edge(u - (u | 0), 0.014), edge(v - r, 0.028)), t = g((u | 0) % 2 + 7, r + 60);
      return m < 1 ? [0.66, 0, 1] : [0.92 + 0.1 * t + 0.07 * soft(x, y, 40), 1, 0.85];
    },
    (x, y) => { const f = ((x / N) * 16) % 1, w = Math.min(1, Math.max(0, 0.5 + 1.6 * Math.sin(f * 6.2832))); return [0.88 + 0.14 * w + 0.05 * soft(x, y, 4), 1.1 * w, 0.55]; },   // ribbed metal
  ];
  for (let L = 0; L < LAY.length; L++) {
    const f = LAY[L];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = y * N + x, q = f(x, y); A[o] = q[0]; H[o] = q[1]; R[o] = q[2]; }
    let mean = 0; for (let o = 0; o < N * N; o++) mean += A[o]; mean /= N * N;                    // from far off a wall is just its colour
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const o = y * N + x, p = (L * N * N + o) * 4, dx = H[y * N + ((x + N - 1) & (N - 1))] - H[y * N + ((x + 1) & (N - 1))], dy = H[((y + N - 1) & (N - 1)) * N + x] - H[((y + 1) & (N - 1)) * N + x];
      px[p] = Math.min(255, (A[o] / mean) * 128); px[p + 1] = 128 + Math.max(-1, Math.min(1, dx * 0.8)) * 127; px[p + 2] = 128 + Math.max(-1, Math.min(1, dy * 0.8)) * 127; px[p + 3] = R[o] * 255;
    }
    yield L;
  }
  return px;
}
let wallTex = null, making = null;
// Gets the textures ready while a map is still downloading, a slice at a time; whoever needs them sooner finishes the job
export function warmFacade(later = spare) {
  if (wallTex) return;
  making = making || wallLayers();
  const r = making.next(); if (r.done) wallTexture(r.value);
  later(() => warmFacade(later));
}
export function wallTexture(texels = null) {
  if (wallTex) return wallTex;
  for (let r; !texels; ) { making = making || wallLayers(); r = making.next(); if (r.done) texels = r.value; }
  const t = new THREE.DataArrayTexture(texels, WT, WT, WALL_LAYERS);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return (wallTex = t);
}

// ---- shop names, one alpha sheet: 4 across, 16 down ----
export const SIGNS = ['CORNER DELI', 'PRESS FLIP CAFE', 'TAILOR & SON', 'NINE LIVES RECORDS', 'PIZZA', 'COPING COFFEE', 'KEY & LOCK', 'BARBER', 'NOODLE BAR', 'THE PAWN ROOM', 'FLOWERS', 'LAUNDROMAT', 'GOOD BOOKS', 'BAKERY', 'WAX & WHEELS', 'TACOS',
  'HARDWARE', 'OPTICIAN', 'LUCKY GROCERY', 'TATTOO', 'BAGELS', 'PHARMACY', 'BIKE REPAIR', 'THRIFT', 'RAMEN', 'GYM', 'CAFE LUNA', 'PRINT SHOP', 'ICE CREAM', 'PET SUPPLY', 'NAILS', 'SEVENTH ST. DINER',
  'MOON DUMPLINGS', 'THE OWL BOOKSHOP', 'CITY CYCLES', 'GREEN MARKET', 'STAR SALON', 'RIVET JEANS', 'BLUE DOOR CAFE', 'TOY BOX', 'RIVER ST. GRILL', 'PLANT PARLOR', 'SEVEN PLY SKATE SHOP', 'DONUT CLUB', 'VINYL CORNER', 'SUNDAY SHOES',
  'BURGER STOP', 'DENTIST', 'COMICS & GAMES', 'FISH MARKET', 'HILLSIDE BUTCHER', 'CURRY LEAF', 'ANTIQUES', 'DAILY ESPRESSO', 'EAST SIDE SUSHI', 'CAMERA SHOP', 'SPOKE BIKES',
  'ART GALLERY', 'GOLDEN CRUST BAKERY', 'FURNITURE', 'MIDTOWN BODEGA', 'JEWELER', 'SECOND ACT VINTAGE', 'CURB DECKS'];
const SIGN_FACES = ['900 46px "Arial Black", Impact, sans-serif', '700 46px Georgia, serif', '700 44px "Trebuchet MS", sans-serif', 'italic 700 48px Georgia, serif', '600 42px "Courier New", monospace'];
const NONE = new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat); NONE.needsUpdate = true;       // boards with nothing on them yet
export const SIGN_SHEET = { value: NONE }, OWN_SHEET = [4, 20], SIGN_GRID = { value: new THREE.Vector2(...OWN_SHEET) };       // the sheet every wall reads, and how many names across and down
let signTex = null;
// what each name on the sheet sells (shops.js STOCK), a texel a name: 256 of them, since a wall has a byte for its name
export const SIGN_STOCK = { value: null };
export const stockRow = (names, stock = []) => { const px = new Uint8Array(256); [...SIGNS, ...names].forEach((n, i) => { px[i] = i < SIGNS.length ? stockOf(n) : stock[i - SIGNS.length] ?? stockOf(n); }); return px; };
function setStock(names) { const t = SIGN_STOCK.value || (SIGN_STOCK.value = new THREE.DataTexture(new Uint8Array(256), 256, 1, THREE.RedFormat)); t.image.data.set(stockRow(names, names.stock)); t.needsUpdate = true; }
const signData = (px, w, h) => { const t = new THREE.DataTexture(px, w, h, THREE.RedFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
// names -> the sheet's pixels, a row of names a step (each yield is a place to let a frame through). null: an empty place; plain: from
// there on they are the names of streets (streetsigns.js), all in one plain face
const STREET_FACE = '700 46px "Arial Narrow", "Roboto Condensed", Arial, Roboto, sans-serif';
export function* signRows(names, cols, rows, cw = 512, ch = 64, plain = Infinity) {
  const W = cols * cw, H = rows * ch, px = new Uint8Array(W * H), c = document.createElement('canvas'); c.width = W; c.height = ch;
  const x = c.getContext('2d', { willReadFrequently: true }); x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let r = 0; r * cols < names.length; r++) {
    if (!names.slice(r * cols, (r + 1) * cols).some(Boolean)) continue;
    x.fillStyle = '#000'; x.fillRect(0, 0, W, ch); x.fillStyle = '#fff';
    for (let i = 0; i < cols && r * cols + i < names.length; i++) { const k = r * cols + i; if (!names[k]) continue; x.font = (k >= plain ? STREET_FACE : SIGN_FACES[(k * 3) % SIGN_FACES.length]).replace(/\d+px/, (v) => Math.round(parseInt(v, 10) * ch / 64) + 'px'); x.fillText(names[k], (i + 0.5) * cw, ch * 0.53, cw * 0.918); }
    const d = x.getImageData(0, 0, W, ch); if (d && d.data) for (let j = 0, q = 0, from = d.data; j < ch; j++) for (let o = (H - 1 - r * ch - j) * W, end = o + W; o < end; o++, q += 4) px[o] = from[q];
    yield r;
  }
  return px;
}
const ownRows = () => signRows([...SIGNS, ...CITY_SIGNS], ...OWN_SHEET, 512, 64, SIGNS.length);
export function signTexture(px = null) {
  if (signTex) return signTex;
  for (let r, g = ownRows(); !px; ) { r = g.next(); if (r.done) px = r.value; }
  return (signTex = signData(px, OWN_SHEET[0] * 512, OWN_SHEET[1] * 64));
}
// A map's own shop names (shops.js giveShops), after the game's: the sheet for that map. The boards are blank until it is
// painted (the windows know at once what they sell); `later` says when the next row may be, from the first one on, so that
// nobody waits for names: main.js paints them once you are in. No names: the game's own sheet. streets: those of the streets, after the shops'.
export const SHEET = [5, 42, 400, 48];          // names across and down, and the pixels of each
export async function useSigns(names, later = () => new Promise((ok) => setTimeout(ok, 0)), streets = []) {
  const own = !(names && names.length) && !streets.length; names = names || []; if (own && signTex) return ownSigns();
  hangSigns(NONE, OWN_SHEET, names); const mine = hung, all = own ? [] : [...(names.length >= SHOPS.KNOWN ? SIGNS.map(() => null) : SIGNS), ...names, ...streets], sheet = [SHEET[0], Math.max(SHEET[1], Math.ceil(all.length / SHEET[0])), SHEET[2], SHEET[3]];
  // (where the map knows its shops, giveShops leaves none of the game's own on a front: nobody waits for those)
  const g = own ? ownRows() : signRows(all, ...sheet, SIGNS.length + names.length); let r;
  for (;;) { await later(); if (mine !== hung) return; r = g.next(); if (r.done) break; }      // (another place has opened)
  if (own) { signTexture(r.value); return ownSigns(); }
  hangSigns(signData(r.value, sheet[0] * sheet[2], sheet[1] * sheet[3]), sheet, names);
}
let hung = 0;
function hangSigns(next, grid, names) { const old = SIGN_SHEET.value; hung++; setStock(names); SIGN_SHEET.value = next; SIGN_GRID.value.set(grid[0], grid[1]); if (old !== next && old !== signTex && old !== NONE) old.dispose(); }
/** The game's own names, at once: for a place that stands without a loading screen (the app's city) */
export const ownSigns = () => hangSigns(signTexture(), OWN_SHEET, []);

// ---- the material ----
export const WINDOW_GLOW = { value: 0 };
export const FACADE_LITE = { value: false };          // Low quality: rooms behind the glass without furniture, plainer weathering
// Lit windows far away: below FACADE_FAR_PX pixels per window the per-window on/off pick fades into the
// street average (36% of windows on, mean brightness 0.775), so the total light stays the same.
export const FACADE_FAR_PX = 2;
export const FACADE_AVG_BRIGHT = 0.775;
export const LATE = { share: 0.34, on: 2.1, off: 0.433 };   // of a far tower's stretches of floor, how many have their lights on; how bright those are, and the others
// Offices go home: of a glass tower's rooms, how many are lit; its stretches of floor far away, as LATE says it for the rest: a few bright ones, the others nearly dark
export const OFFICE = { on: 0.21, share: 0.22, bright: 3.6, off: 0.267 };
export const FACADE_AVG_ON = 0.36 * FACADE_AVG_BRIGHT;
export const FACADE_ROOM = 0.24;                    // what the bars, blinds, furniture and far corners leave of a lit window's light

export const GLASS_STREET = 13;                     // m to the walls a window gives back, at the least (up to 8 more, by building)
export const GLASS_GIVES = 2.4;                     // the sky's own light is turned well down for the walls it falls on; glass shows the sky itself
export const PORCH = { up: 2.0, off: 0.3, on: 0.72, reach: 3.4 };      // the lamp by a front door: m over its step, m beside the door, how many leave it on after dark, m of wall it lights
export const ARCH = { share: 0.55, rise: 0.17 };       // brick buildings whose windows have an arch over them; m from its springing to its crown
export const BASE = { house: 0.3, other: 0.38 };        // m: the foundation a house shows, and the stone foot of anything bigger
/** Which share of the houses has iron bars before the windows of its ground floor, here (region.js `bars`): for the whole town, as the glow is */
export const WINDOW_BARS = { value: 0 };
export const GUARD = { h: 0.95, gap: 0.11 };              // m: the iron rail before a window that goes down to the floor, and from one bar to the next (no child's head fits)
export const SHUT_CLOSED = 0.24;                    // of the windows with shutters, how many have them closed
const f2 = (v) => v.toFixed(3);
const VERT_HEAD = `
uniform float uDark; uniform sampler2D uPowTex; uniform vec4 uPowBox;      // with the power off (blackout.js): how much of it this wall has back, in vFt.z
attribute vec4 aFa; attribute vec4 aFb; attribute vec4 aFc;
flat varying vec4 vFa; flat varying vec4 vFb; flat varying vec4 vFc; flat varying vec4 vFw; flat varying vec4 vFx; flat varying vec3 vFt;
varying vec3 vFv; varying vec2 vFuv;
const vec4 ROW_A[${ROWS.length}] = vec4[${ROWS.length}](${ROWS.map((r) => `vec4(${[r.hw[0], r.hw[1], r.hh[0], r.hh[1]].map(f2)})`).join(', ')});
const vec4 ROW_B[${ROWS.length}] = vec4[${ROWS.length}](${ROWS.map((r) => `vec4(${[r.nx, r.ny, r.bar, r.set].map(f2)})`).join(', ')});
const vec4 ROW_C[${ROWS.length}] = vec4[${ROWS.length}](${ROWS.map((r) => `vec4(${[r.kind, r.ledge, r.trim, (r.shut || 0) + (r.post ? 4 : 0) + (r.rail || 0) * 0.5].map(f2)})`).join(', ')});
`;
const VERT_BODY = `#include <begin_vertex>
  { int r = int(aFa.x + 0.5); vec2 sz = aFb.xy / 32.0;
    vFa = vec4(ROW_C[r].x + 0.5 * ROW_C[r].y, aFa.yzw); vFb = vec4(sz, aFb.zw); vFc = vec4(aFc.rgb * aFc.rgb, aFc.a);
    vFw = vec4(min(ROW_A[r].x * sz.x, ROW_A[r].y), min(ROW_A[r].z * sz.y, ROW_A[r].w), ROW_B[r].w, ROW_C[r].z); vFx = vec4(ROW_B[r].xyz, ROW_C[r].w);
    vec3 n = mat3(modelMatrix) * normal; vFt = vec3(normalize(vec2(n.z + 1e-6, -n.x)), uDark > 0.0 ? smoothstep(0.02, 0.3, textureLod(uPowTex, ((modelMatrix * vec4(position, 1.0)).xz + uPowBox.x) * uPowBox.y, 0.0).a) : 1.0);
    vFuv = uv; vFv = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition; }`;
const FRAG_HEAD = `
precision highp sampler2DArray;
uniform float uGlow; uniform float uBars; uniform sampler2DArray uWallTex; uniform sampler2D uSigns; uniform sampler2D uStock; uniform vec2 uSignGrid;
flat varying vec4 vFa; flat varying vec4 vFb; flat varying vec4 vFc; flat varying vec4 vFw; flat varying vec4 vFx; flat varying vec3 vFt;
varying vec3 vFv; varying vec2 vFuv;
#define uGlow (uGlow * vFt.z)
`;
const FRAG_FUNCS = NOISE2 + `
float fH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
#define fN kN
// how much of this pixel (w metres across) a box of half size h covers
float fBox(vec2 p, vec2 h, vec2 w) { vec2 d = clamp(0.5 - (abs(p) - h) / w, 0.0, 1.0); return d.x * d.y; }
// bars that split a pane n ways: x runs 0..1 over size metres
float fBars(float x, float n, float size, float half_, float w) { float d = abs(fract(x * n - 0.5) - 0.5) * size / n; return n < 1.5 ? 0.0 : clamp(0.5 - (d - half_) / w, 0.0, 1.0); }
// the room behind the glass at q (metres from the middle of its bay), looking along s: walls, ceiling, floor, back
#ifdef FACADE_LITE
vec3 fRoom(vec2 q, vec2 s, vec2 room, float deep, float seed, float shop) {
  // the same box as below, bare: floor, ceiling, side walls and back, darker the further in
  vec2 t = max((room - q * sign(s + 1e-6)) / (abs(s) + 1e-3), 0.0); float d = min(deep, min(t.x, t.y));
  vec3 wall = mix(vec3(0.86, 0.80, 0.70), vec3(0.62, 0.70, 0.74), seed), c = d == t.y ? (s.y > 0.0 ? vec3(1.15) : vec3(0.42, 0.30, 0.20)) : d == t.x ? wall * 0.8 : wall;
  if (shop > 0.5 && shop < 2.5 && d != t.y && q.y + s.y * d + room.y < 1.1) c = mix(vec3(0.30, 0.18, 0.10), wall * 0.45, step(0.6, seed));      // a counter along the wall
  return c * (1.0 - 0.07 * d) * (0.8 + 0.3 * seed);
}
#else
vec3 fRoom(vec2 q, vec2 s, vec2 room, float deep, float seed, float shop) {
  vec2 t = max((room - q * sign(s + 1e-6)) / (abs(s) + 1e-3), 0.0);
  float d = min(deep, min(t.x, t.y)); vec2 h = q + s * d;
  vec3 wall = mix(vec3(0.86, 0.80, 0.70), vec3(0.62, 0.70, 0.74), fH(vec2(seed, 3.0)));
  vec3 c = d == t.y ? (s.y > 0.0 ? vec3(1.15) : vec3(0.42, 0.30, 0.20)) : d == t.x ? wall * 0.8 : wall;
  if (d != t.y) {
    float along = d == t.x ? d : h.x, up = h.y + room.y;
    if (shop > 2.5) {                                                       // a hall: walls of polished stone in slabs, lifts at the back, a long desk before them
      vec3 slab = seed < 0.35 ? vec3(0.78, 0.74, 0.66) : seed < 0.7 ? vec3(0.42, 0.44, 0.46) : vec3(0.50, 0.33, 0.20);
      vec2 g = fract(vec2(along / 1.3, up / 1.3)); c = slab * (0.9 + 0.25 * fH(floor(vec2(along / 1.3, up / 1.3)) + seed * 40.0)) * (1.0 - 0.35 * step(min(g.x, g.y), 0.02));
      if (d == deep) {
        float lx = (fract(h.x / 2.1) - 0.5) * 2.1, lift = step(abs(lx), 0.55) * step(up, 2.3) * step(abs(h.x), 4.2); c = mix(c, vec3(0.62, 0.63, 0.64) * (0.75 + 0.3 * smoothstep(0.0, 0.5, abs(lx))) * step(0.014, abs(lx)), lift); c += vec3(0.9, 0.6, 0.25) * step(abs(lx), 0.12) * step(abs(up - 2.5), 0.05) * step(abs(h.x), 4.2);
        c = mix(c, seed < 0.5 ? vec3(0.16, 0.09, 0.05) : vec3(0.72, 0.70, 0.66), step(abs(h.x), 1.5) * step(up, 1.12)); }
    } else if (shop > 0.5) {
      float g0 = fH(vec2(seed * 91.0, 2.0));
      if (g0 < 0.55 && shop < 1.5) {                                                   // shelves of stock, in one shop's few colours
        vec2 k = vec2(floor(along * 4.0), floor(up * 2.2)); float g = fH(k + seed * 31.0), f = fract(up * 2.2), a = fract(along * 4.0);
        vec3 own = 0.25 + 0.5 * vec3(fH(vec2(seed, 11.0)), fH(vec2(seed, 12.0)), fH(vec2(seed, 13.0))), item = mix(own, vec3(0.75, 0.70, 0.60), step(0.55, g)) * (0.55 + 0.6 * fH(k + 4.0));
        c = up > 2.3 ? c : f < 0.1 ? vec3(0.34, 0.25, 0.17) : f < 0.35 + 0.5 * g && a > 0.08 ? item : c * 0.42;
      } else if (up < 1.1) c = mix(vec3(0.30, 0.18, 0.10), wall * 0.4, step(0.82, g0)) * (up > 1.02 ? 1.7 : 1.0);     // a counter along the wall
      else c = mix(c, vec3(0.07, 0.09, 0.08), step(abs(fract(along * 0.55 + seed) - 0.5), 0.3) * step(abs(up - 1.95), 0.42));   // boards and pictures over it
    } else if (d != t.x) {                                               // a picture, a dark sofa line
      c = mix(c, vec3(0.2, 0.25, 0.3), step(abs(along - 0.4 * (seed - 0.5)), 0.45) * step(abs(up - 1.75), 0.3));
      c *= up < 0.85 && fH(vec2(floor(along * 0.9), seed * 53.0)) > 0.4 ? 0.45 : 1.0;
    }
  }
  return c * (1.0 - 0.5 * d / deep);
}
#endif
// What a shop has in its window and who is in it, over the room c: flat shapes standing at their own depths, so they move
// against each other as you go by. p: metres across the bay and up from the floor there; w: a pixel. sells: shops.js STOCK
float fDisc(vec2 p, vec2 r, vec2 w) { float l = length(p / r); return clamp(0.5 - (l - 1.0) * min(r.x, r.y) / w.x, 0.0, 1.0); }
float fRod(vec2 p, vec2 a, vec2 b, float r, vec2 w) { p -= a; b -= a; return clamp(0.5 - (length(p - b * clamp(dot(p, b) / dot(b, b), 0.0, 1.0)) - r) / w.x, 0.0, 1.0); }
vec3 fSoft(float h) { return h < 0.2 ? vec3(0.62, 0.20, 0.16) : h < 0.4 ? vec3(0.16, 0.25, 0.42) : h < 0.55 ? vec3(0.72, 0.62, 0.40) : h < 0.7 ? vec3(0.20, 0.36, 0.28) : h < 0.85 ? vec3(0.78, 0.75, 0.68) : vec3(0.10, 0.10, 0.12); }
// somebody standing with their feet at up = low
void fOne(inout vec3 c, vec2 p, float low, float h, vec2 w) {
  p.y -= low; if (abs(p.x) > 0.3 || p.y > 1.85) return;
  c = mix(c, mix(vec3(0.05, 0.06, 0.09), vec3(0.20, 0.17, 0.13), step(0.5, fract(h * 5.0))), fBox(p - vec2(0.0, 0.45), vec2(0.13, 0.46), w));
  c = mix(c, fSoft(fract(h * 7.0)) * 0.8, max(fBox(p - vec2(0.0, 1.13), vec2(0.17, 0.27), w), fDisc(p - vec2(0.0, 1.32), vec2(0.225, 0.13), w)));
  vec3 skin = mix(vec3(0.62, 0.42, 0.30), vec3(0.24, 0.14, 0.09), fract(h * 11.0)); c = mix(c, skin, fDisc(p - vec2(0.0, 1.62), vec2(0.095, 0.125), w));
  c = mix(c, vec3(0.07, 0.045, 0.03) + 0.25 * step(0.75, fract(h * 13.0)), fDisc(p - vec2(0.0, 1.69), vec2(0.105, 0.09), w));
}
vec4 fStock(vec3 c, vec2 q, vec2 s, float half_, float seed, float sells, vec2 w) {
  vec2 p = q + s * 2.7; vec2 wb = w * 1.6; int k = int(sells + 0.5);
  if (abs(p.x) < half_) {
    float a = fH(vec2(seed * 61.0, 5.0)), b = fH(vec2(seed * 67.0, 6.0));
    if (a < 0.7) fOne(c, p - vec2((a / 0.7 - 0.5) * (half_ * 1.5), 0.0), 0.0, a, wb);
    if (b < 0.4) fOne(c, p - vec2((0.5 - b / 0.4) * (half_ * 1.4), 0.0), -0.06, b, wb);
  }
  if (k > 0 && k < 4) {                                        // lamps on cords, lit
    p = q + s * 1.7; float x = (fract(p.x / 1.3 + 0.5) - 0.5) * 1.3;
    if (abs(p.x) < half_) { c = mix(c, vec3(0.05), fBox(vec2(x, p.y - 3.2), vec2(0.008, 0.55), w)); c = mix(c, vec3(0.10, 0.09, 0.08), fDisc(vec2(x, max(p.y - 2.52, -0.0)), vec2(0.2, 0.14), w) * step(2.52, p.y)); c = mix(c, vec3(3.0, 2.6, 2.0), fDisc(vec2(x, p.y - 2.5), vec2(0.13, 0.055), w)); }
  }
  p = q + s * (k == 3 ? 1.0 : 0.55); if (abs(p.x) > half_) return vec4(c, 0.0);
  vec3 was = c; float up = p.y; vec3 wood = mix(vec3(0.34, 0.22, 0.13), vec3(0.70, 0.67, 0.60), step(0.55, seed));
  if (k == 1) {                                                           // dressed forms on stands
    float i = floor(p.x / 1.15), x = (fract(p.x / 1.15) - 0.5) * 1.15, h = fH(vec2(i, seed * 41.0)), y = up - 0.62; vec3 cl = fSoft(h), lo = fSoft(fract(h * 3.7));
    c = mix(c, wood, fBox(vec2(x, up - 0.31), vec2(9.0, 0.24), w));
    c = mix(c, vec3(0.12), fBox(vec2(x, y - 0.3), vec2(0.012, 0.32), w));
    float flare = h < 0.5 ? 0.13 + 0.16 * clamp((0.75 - y) / 0.5, 0.0, 1.0) : 0.13; c = mix(c, lo, fBox(vec2(x, y - 0.52), vec2(flare, 0.27), w));
    c = mix(c, cl, max(fBox(vec2(x, y - 1.0), vec2(0.15, 0.25), w), fDisc(vec2(x, y - 1.18), vec2(0.215, 0.11), w))); c = mix(c, vec3(0.80, 0.76, 0.68), fBox(vec2(x, y - 1.33), vec2(0.035, 0.05), w));
  }
  #ifndef FACADE_LITE      // (Low knows clothes, café tables and fruit, and stacks of boxes: all 23 kinds are most of the shader, and took a second and a half to build before the first picture)
  else if (k == 2) {                                                    // loaves and cakes on two shelves
    c = mix(c, wood * 0.8, fBox(vec2(p.x, up - 0.42), vec2(9.0, 0.36), w)); c = mix(c, vec3(0.75, 0.80, 0.80), fBox(vec2(p.x, up - 1.17), vec2(9.0, 0.012), w));
    for (int r = 0; r < 2; r++) { float st = r == 0 ? 0.36 : 0.27, i = floor(p.x / st), x = (fract(p.x / st) - 0.5) * st, h = fH(vec2(i, seed * 43.0 + float(r))), y = up - (r == 0 ? 0.78 : 1.182);
      vec3 b = h < 0.6 ? mix(vec3(0.55, 0.32, 0.13), vec3(0.78, 0.55, 0.28), h / 0.6) : h < 0.75 ? vec3(0.80, 0.45, 0.48) : h < 0.9 ? vec3(0.86, 0.82, 0.72) : vec3(0.22, 0.11, 0.07);
      float on = h < 0.6 ? fDisc(vec2(x, max(y - 0.01, 0.0)), vec2(st * 0.44, 0.075 + 0.05 * h), w) : max(fBox(vec2(x, y - 0.075), vec2(st * 0.3, 0.075), w), fDisc(vec2(x, y - 0.165), vec2(0.022), w));
      c = mix(c, b * (0.75 + 2.4 * y), on * step(0.0, y) * step(h, 0.95)); }
  }
  #endif
  else if (k == 3) {                                                    // tables by the window, some taken
    float i = floor(p.x / 1.7), x = (fract(p.x / 1.7) - 0.5) * 1.7;
    for (int r = 0; r < 2; r++) { float sd = r == 0 ? -1.0 : 1.0, h = fH(vec2(i + 7.0 * sd, seed * 47.0)), X = x - sd * 0.56;
      c = mix(c, wood * 0.5, max(fBox(vec2(X - sd * 0.17, up - 0.68), vec2(0.02, 0.3), w), fBox(vec2(X, up - 0.45), vec2(0.18, 0.02), w))); if (h < 0.55) fOne(c, vec2(X, up), -0.42, h * 1.7, w); }
    c = mix(c, mix(wood, vec3(0.80, 0.78, 0.74), 0.4), fBox(vec2(x, up - 0.76), vec2(0.36, 0.02), w)); c = mix(c, vec3(0.08), fBox(vec2(x, up - 0.38), vec2(0.02, 0.37), w));
    c = mix(c, vec3(0.70, 0.78, 0.78), max(fBox(vec2(x - 0.12, up - 0.85), vec2(0.03, 0.07), w), fBox(vec2(x + 0.15, up - 0.84), vec2(0.03, 0.06), w))); c = mix(c, vec3(2.4, 1.6, 0.8), fDisc(vec2(x, up - 0.86), vec2(0.03, 0.045), w));
  }
  #ifndef FACADE_LITE
  else if (k == 4) {                                                    // covers, face out
    vec2 g = vec2(0.31, 0.37), i = floor(vec2(p.x, up - 0.55) / g), f = (fract(vec2(p.x, up - 0.55) / g) - 0.5) * g; float h = fH(i + seed * 37.0);
    c = mix(c, wood * 0.75, fBox(vec2(p.x, up - 0.28), vec2(9.0, 0.27), w));
    if (i.y >= 0.0 && i.y < 3.0) { c = mix(c, wood * 0.6, fBox(vec2(f.x, f.y + g.y * 0.5), vec2(9.0, 0.014), w)); if (h < 0.93) { vec3 a = fSoft(h), b = fSoft(fract(h * 5.3)); c = mix(c, mix(a, b, step(0.02, f.y + (h - 0.5) * 0.2) * step(0.3, fract(h * 9.0))) * 1.1, fBox(f, vec2(0.115, 0.15), w)); c = mix(c, vec3(0.85), fBox(f - vec2(0.0, 0.08), vec2(0.07, 0.012), w) * step(0.4, fract(h * 17.0))); } }
  }
  else if (k == 5) {                                                    // buckets of flowers
    for (int r = 1; r >= 0; r--) { float st = 0.4, X = p.x + float(r) * 0.2, i = floor(X / st), x = (fract(X / st) - 0.5) * st, h = fH(vec2(i, seed * 59.0 + float(r))), y = up - (r == 1 ? 0.75 : 0.42);
      c = mix(c, vec3(0.30, 0.33, 0.35), fBox(vec2(x, y - 0.14), vec2(0.11 + 0.1 * y, 0.14), w));
      vec2 d = floor(vec2(x, y) / 0.062); float b = fH(d + i * 3.0 + seed * 23.0), in_ = fDisc(vec2(x, y - 0.44), vec2(0.19, 0.2), w + 0.03);
      vec3 fl = h < 0.3 ? vec3(0.85, 0.22, 0.30) : h < 0.55 ? vec3(0.92, 0.72, 0.18) : h < 0.8 ? vec3(0.88, 0.60, 0.72) : vec3(0.90, 0.88, 0.80);
      c = mix(c, mix(vec3(0.10, 0.22, 0.08), fl, step(0.5, b) * fDisc(fract(vec2(x, y) / 0.062) - 0.5, vec2(0.55), w / 0.062)), in_ * step(0.12, b)); c = mix(c, vec3(0.10, 0.22, 0.08), fBox(vec2(x, y - 0.29), vec2(0.07, 0.06), w)); }
  }
  #endif
  else if (k == 6) {                                                    // crates of fruit, stepped up
    for (int r = 1; r >= 0; r--) { float st = 0.52, X = p.x + float(r) * 0.17, i = floor(X / st), x = (fract(X / st) - 0.5) * st, h = fH(vec2(i, seed * 29.0 + float(r))), y = up - (r == 1 ? 0.82 : 0.45);
      vec3 fr = h < 0.22 ? vec3(0.90, 0.42, 0.08) : h < 0.42 ? vec3(0.30, 0.50, 0.12) : h < 0.6 ? vec3(0.72, 0.10, 0.08) : h < 0.78 ? vec3(0.90, 0.72, 0.16) : vec3(0.34, 0.20, 0.10);
      vec2 g = vec2(0.092, 0.075), z = vec2(x + 0.046 * mod(floor(y / g.y), 2.0), y), d = (fract(z / g) - 0.5) * g;
      c = mix(c, mix(fr * 0.35, fr * (0.75 + 0.5 * fH(floor(z / g) + i)), fDisc(d, vec2(0.046), w)), fBox(vec2(x, y - 0.24), vec2(0.225, 0.13), w));
      c = mix(c, vec3(0.50, 0.36, 0.20) * (0.8 + 0.3 * step(0.5, fract(y * 8.0))), fBox(vec2(x, y - 0.09), vec2(0.24, 0.1), w)); }
    c = mix(c, wood * 0.6, fBox(vec2(p.x, up - 0.22), vec2(9.0, 0.24), w));
  }
  #ifndef FACADE_LITE
  else if (k == 7) {                                                    // a bicycle on the plinth
    float x = p.x - (seed - 0.5) * 0.8, y = up - 0.55; vec3 fr = fSoft(fract(seed * 8.0)) * 1.3; c = mix(c, wood * 0.7, fBox(vec2(x, up - 0.27), vec2(9.0, 0.27), w)); vec2 z = vec2(x, y - 0.36);
    for (int r = 0; r < 2; r++) { float l = length(z - vec2(r == 0 ? -0.52 : 0.52, 0.0)); c = mix(c, vec3(0.03), clamp(0.5 - (abs(l - 0.34) - 0.018) / w.x, 0.0, 1.0)); c = mix(c, vec3(0.55), clamp(0.5 - (abs(l - 0.315) - 0.007) / w.x, 0.0, 1.0) * 0.8); }
    vec2 A = vec2(-0.52, 0.0), B = vec2(-0.05, -0.04), C = vec2(-0.2, 0.44), D = vec2(0.36, 0.46), E = vec2(0.52, 0.0); float t = max(max(fRod(z, A, B, 0.014, w), fRod(z, B, C, 0.018, w)), max(max(fRod(z, C, D, 0.018, w), fRod(z, D, B, 0.02, w)), max(fRod(z, A, C, 0.012, w), fRod(z, E, D, 0.016, w))));
    c = mix(c, fr, t); c = mix(c, vec3(0.04), max(fRod(z, vec2(-0.32, 0.55), vec2(-0.12, 0.56), 0.025, w), max(fRod(z, D, vec2(0.33, 0.6), 0.013, w), fRod(z, vec2(0.33, 0.6), vec2(0.46, 0.57), 0.016, w))));
  } else if (k == 8) {                                                    // big chairs, and a mirror for each
    float i = floor(p.x / 1.5), x = (fract(p.x / 1.5) - 0.5) * 1.5; vec3 lt = fSoft(fract(seed * 6.0)) * 0.6; c = mix(c, vec3(0.85, 0.92, 0.95), fBox(vec2(x, up - 1.75), vec2(0.3, 0.42), w) * 0.5);
    c = mix(c, vec3(0.55), max(fBox(vec2(x, up - 0.3), vec2(0.03, 0.25), w), fBox(vec2(x, up - 0.06), vec2(0.22, 0.03), w))); c = mix(c, lt, max(fBox(vec2(x, up - 0.6), vec2(0.28, 0.075), w), max(fBox(vec2(x + 0.23, up - 0.92), vec2(0.06, 0.32), w), fBox(vec2(x + 0.26, up - 1.32), vec2(0.045, 0.09), w)))); c = mix(c, vec3(0.62), fBox(vec2(x - 0.04, up - 0.82), vec2(0.22, 0.018), w));
  } else if (k == 9) {                                                    // skateboard decks hung in rows
    vec2 g = vec2(0.29, 0.98), z = vec2(p.x, up - 0.58) / g, i = floor(z), f = (fract(z) - 0.5) * g; float h = fH(i + seed * 53.0), art = step(0.0, sin(f.y * (12.0 + 30.0 * h) + f.x * 20.0 * (h - 0.5)));
    c = mix(c, wood * 0.75, fBox(vec2(p.x, up - 0.27), vec2(9.0, 0.27), w)); if (i.y >= 0.0 && i.y < 2.0) c = mix(c, mix(fSoft(h), fSoft(fract(h * 6.1)), art) * 1.25, fRod(f, vec2(0.0, -0.31), vec2(0.0, 0.31), 0.1, w));
  } else if (k == 10) {                                                   // fish on ice, over a tiled counter
    vec2 t = abs(fract(vec2(p.x, up) / 0.15) - 0.5); c = mix(c, vec3(0.70, 0.78, 0.80) * (1.0 - 0.25 * step(0.46, max(t.x, t.y))), fBox(vec2(p.x, up - 0.26), vec2(9.0, 0.26), w));
    c = mix(c, vec3(0.74, 0.82, 0.88) * (0.9 + 0.14 * mix(0.5, fH(floor(vec2(p.x + up * 0.4, up) / 0.016)), clamp(0.016 / w.x - 0.3, 0.0, 1.0))), fBox(vec2(p.x, up - 0.76), vec2(9.0, 0.25), w)); c = mix(c, vec3(0.55, 0.57, 0.58), fBox(vec2(p.x, up - 0.52), vec2(9.0, 0.02), w));
    for (int r = 0; r < 3; r++) { float st = 0.42, X = p.x + float(r) * 0.15, i = floor(X / st), x = (fract(X / st) - 0.5) * st, h = fH(vec2(i, seed * 73.0 + float(r))), y = up - 0.62 - 0.14 * float(r), l = 0.85 + 0.3 * fract(h * 7.0); if (h > 0.88) continue;
      vec3 f = h < 0.4 ? vec3(0.42, 0.48, 0.54) : h < 0.62 ? vec3(0.72, 0.30, 0.22) : h < 0.78 ? vec3(0.26, 0.33, 0.30) : vec3(0.70, 0.62, 0.42);
      float on = max(fDisc(vec2(x, y), vec2(0.14 * l, 0.05), w), step(0.11 * l, x) * step(x, 0.195 * l) * step(abs(y), (x - 0.095 * l) * 0.62));
      c = mix(c, mix(vec3(0.86, 0.86, 0.82), f, smoothstep(-0.032, 0.008, y)) * (0.85 + 3.0 * abs(y)), on); c = mix(c, vec3(0.02), fDisc(vec2(x + 0.105 * l, y - 0.008), vec2(0.01), w)); }
    float lx = (fract(p.x / 0.74) - 0.5) * 0.74; c = mix(c, vec3(0.95, 0.80, 0.14), fDisc(vec2(lx, up - 0.55), vec2(0.032), w)); c = mix(c, vec3(0.95), fBox(vec2(lx + 0.2, up - 1.05), vec2(0.06, 0.045), w));
  } else if (k == 11) {                                                   // two rows of washing machines, some at work
    vec2 g = vec2(0.70, 0.90), z = vec2(p.x, up - 0.06), i = floor(z / g), f = z - (i + 0.5) * g; float h = fH(i + seed * 83.0);
    if (i.y >= 0.0 && i.y < 2.0) { c = mix(c, (seed < 0.5 ? vec3(0.82, 0.83, 0.82) : vec3(0.52, 0.55, 0.57)) * (0.92 + 0.1 * f.y), fBox(f, vec2(0.33, 0.435), w)); c = mix(c, vec3(0.12, 0.14, 0.16), fBox(f - vec2(0.0, 0.34), vec2(0.27, 0.045), w)); c = mix(c, h < 0.5 ? vec3(0.3, 2.0, 0.6) : vec3(0.5, 0.1, 0.06), fDisc(f - vec2(0.2, 0.34), vec2(0.012), w));
      vec2 d = f + vec2(0.0, 0.06); c = mix(c, vec3(0.62, 0.64, 0.66), fDisc(d, vec2(0.215), w)); c = mix(c, h < 0.5 ? mix(vec3(0.05, 0.07, 0.09), fSoft(fract(h * 9.0 + 0.4 * floor(d.x * 9.0 + d.y * 5.0))) * 0.8, step(d.y, 0.03 + 0.25 * d.x)) : vec3(0.05, 0.065, 0.08), fDisc(d, vec2(0.165), w)); c = mix(c, vec3(0.6, 0.7, 0.75), 0.35 * fRod(d, vec2(-0.09, 0.05), vec2(-0.03, 0.115), 0.014, w)); }
  } else if (k == 12) {                                                   // a butcher's: hams and sausages on a rail, trays under it
    c = mix(c, vec3(0.80, 0.80, 0.77), fBox(vec2(p.x, up - 0.36), vec2(9.0, 0.36), w)); c = mix(c, vec3(0.45, 0.06, 0.05), fBox(vec2(p.x, up - 0.30), vec2(9.0, 0.035), w)); c = mix(c, vec3(0.6), fBox(vec2(p.x, up - 2.02), vec2(9.0, 0.014), w));
    float st = 0.34, i = floor(p.x / st), x = (fract(p.x / st) - 0.5) * st, h = fH(vec2(i, seed * 89.0)), y = up - 1.62;
    if (h < 0.45) { float on = max(fDisc(vec2(x, y + 0.08), vec2(0.105, 0.17), w), fDisc(vec2(x, y - 0.14), vec2(0.05, 0.2), w)); c = mix(c, mix(vec3(0.62, 0.30, 0.20), vec3(0.86, 0.74, 0.60), smoothstep(0.0, 0.09, x + 0.25 * y)), on); c = mix(c, vec3(0.5), fBox(vec2(x, y - 0.36), vec2(0.006, 0.05), w)); }
    else if (h < 0.85) for (int r = -1; r < 2; r++) { float sx = x - 0.075 * float(r), sy = fract((y + 0.4) / 0.17) - 0.5; if (y > -0.42 + 0.1 * abs(float(r)) && y < 0.4) c = mix(c, h < 0.65 ? vec3(0.50, 0.17, 0.11) : vec3(0.62, 0.32, 0.22), fDisc(vec2(sx, sy * 0.17), vec2(0.028, 0.08), w)); }
    vec2 g = vec2(0.42, 0.18), z = vec2(p.x, up - 0.72), q2 = (fract(z / g) - 0.5) * g; float m = fH(floor(z / g) + seed * 13.0); if (z.y > 0.0 && z.y < 0.36) { c = mix(c, vec3(0.88), fBox(q2, vec2(0.195, 0.078), w)); c = mix(c, (m < 0.5 ? vec3(0.62, 0.10, 0.09) : m < 0.8 ? vec3(0.78, 0.42, 0.36) : vec3(0.85, 0.66, 0.50)) * (0.8 + 0.4 * fH(floor(q2 / 0.05) + m)), fBox(q2, vec2(0.17, 0.055), w)); }
  } else if (k == 13) {                                                   // dumbbells on their rack
    c = mix(c, vec3(0.62, 0.72, 0.76) * 0.7, 0.5 * fBox(vec2(p.x, up - 1.75), vec2(9.0, 0.45), w));
    vec2 g = vec2(0.42, 0.40), z = vec2(p.x, up - 0.14) / g, i = floor(z), f = (fract(z) - 0.5) * g; float h = fH(i + seed * 97.0), R = 0.115 - 0.022 * i.y;
    if (i.y >= 0.0 && i.y < 3.0) { c = mix(c, vec3(0.30, 0.31, 0.33), fBox(f + vec2(0.0, 0.17), vec2(9.0, 0.022), w)); vec2 d = f + vec2(0.0, 0.148 - R); if (h < 0.92) { c = mix(c, vec3(0.62), fBox(d, vec2(0.13, 0.016), w)); vec3 pl = h < 0.6 ? vec3(0.035) : fSoft(fract(h * 5.0)); c = mix(c, pl, max(fBox(d - vec2(0.115, 0.0), vec2(0.036, R), w), fBox(d + vec2(0.115, 0.0), vec2(0.036, R), w))); } }
  } else if (k == 14) {                                                   // sofas, and a lamp beside each
    float st = 2.3, i = floor(p.x / st), x = (fract(p.x / st) - 0.5) * st, y = up - 0.12; vec3 cl = fSoft(fH(vec2(i, seed * 101.0))) * 1.1; c = mix(c, wood * 0.7, fBox(vec2(p.x, up - 0.05), vec2(9.0, 0.06), w));
    c = mix(c, vec3(0.10, 0.07, 0.05), fBox(vec2(abs(x + 0.2) - 0.72, y - 0.06), vec2(0.025, 0.07), w)); c = mix(c, cl * 0.82, fBox(vec2(x + 0.2, y - 0.56), vec2(0.72, 0.26), w)); c = mix(c, cl * 1.05, fBox(vec2(abs(x + 0.2) - 0.35, y - 0.40), vec2(0.335, 0.10), w)); c = mix(c, cl * 0.7, fBox(vec2(x + 0.2, y - 0.21), vec2(0.76, 0.09), w)); c = mix(c, cl * 0.95, fBox(vec2(abs(x + 0.2) - 0.78, y - 0.38), vec2(0.075, 0.2), w));
    c = mix(c, fSoft(fract(seed * 3.0 + 0.3)), fBox(vec2(x + 0.62, y - 0.6), vec2(0.13), w)); c = mix(c, vec3(0.06), max(fBox(vec2(x - 0.88, y - 0.6), vec2(0.012, 0.6), w), fBox(vec2(x - 0.88, y), vec2(0.13, 0.015), w))); c = mix(c, vec3(2.2, 1.7, 1.05), fBox(vec2(x - 0.88, y - 1.32), vec2(0.17 - 0.25 * (y - 1.32), 0.14), w));
  } else if (k == 15) {                                                   // toys on two shelves: bears, towers of rings, balls, blocks
    c = mix(c, wood * 0.8, max(fBox(vec2(p.x, up - 0.24), vec2(9.0, 0.24), w), fBox(vec2(p.x, up - 1.22), vec2(9.0, 0.018), w)));
    for (int r = 0; r < 2; r++) { float st = 0.5, X = p.x + 0.21 * float(r), i = floor(X / st), x = (fract(X / st) - 0.5) * st, y = up - (r == 0 ? 0.48 : 1.238), h = fH(vec2(i, seed * 103.0 + float(r))); if (y < 0.0 || y > 0.6) continue; vec2 z = vec2(x, y); vec3 cl = fSoft(fract(h * 7.0)) * 1.3;
      if (h < 0.42) { vec3 fur = h < 0.2 ? vec3(0.42, 0.25, 0.12) : h < 0.32 ? vec3(0.72, 0.56, 0.36) : vec3(0.78, 0.76, 0.74); vec2 m = vec2(abs(x), y);
        c = mix(c, fur * 0.8, max(fDisc(m - vec2(0.075, 0.47), vec2(0.04), w), max(fDisc(m - vec2(0.14, 0.24), vec2(0.045, 0.085), w), fDisc(m - vec2(0.1, 0.055), vec2(0.065, 0.055), w)))); c = mix(c, fur, max(fDisc(z - vec2(0.0, 0.17), vec2(0.125, 0.155), w), fDisc(z - vec2(0.0, 0.385), vec2(0.105, 0.098), w)));
        c = mix(c, fur * 0.4 + 0.45, fDisc(z - vec2(0.0, 0.355), vec2(0.045, 0.035), w)); c = mix(c, vec3(0.02), max(fDisc(m - vec2(0.038, 0.405), vec2(0.011), w), fDisc(z - vec2(0.0, 0.37), vec2(0.015, 0.011), w))); c = mix(c, cl, fBox(z - vec2(0.0, 0.29), vec2(0.07, 0.016), w)); }
      else if (h < 0.62) { float l = floor(y / 0.062), a = fract(l * 0.19 + h * 9.0); if (l < 6.0) c = mix(c, clamp(abs(fract(vec3(a, a + 0.667, a + 0.333)) * 6.0 - 3.0) - 1.0, 0.06, 0.85), fDisc(vec2(max(abs(x) - 0.125 + 0.018 * l, 0.0), (fract(y / 0.062) - 0.5) * 0.062), vec2(0.03), w)); else c = mix(c, vec3(0.8, 0.12, 0.08), fDisc(z - vec2(0.0, 0.405), vec2(0.036), w)); }
      else if (h < 0.8) c = mix(c, (abs(y - 0.15 + 0.2 * x) < 0.045 ? vec3(0.86, 0.84, 0.78) : cl) * (0.75 + 1.4 * y), fDisc(z - vec2(0.0, 0.15), vec2(0.15), w));
      else { float l = floor(y / 0.13), n = 2.0 - l, u = x / 0.14 + 0.5 * n, j = floor(u); if (l < 2.0 && j >= 0.0 && j < n) { vec2 e = vec2(fract(u) - 0.5, fract(y / 0.13) - 0.5) * vec2(0.14, 0.13); float a = fH(vec2(j + l * 3.0, h * 31.0)); c = mix(c, fSoft(a) * 1.35, fBox(e, vec2(0.064, 0.06), w)); c = mix(c, vec3(0.88, 0.85, 0.76), fDisc(e, vec2(0.032), w)); } } }
  } else if (k == 16) {                                                   // glasses in rows, on lit shelves
    c = mix(c, wood * 0.8, fBox(vec2(p.x, up - 0.36), vec2(9.0, 0.36), w)); c = mix(c, vec3(0.80, 0.84, 0.86), fBox(vec2(p.x, up - 1.44), vec2(9.0, 0.66), w));
    vec2 g = vec2(0.31, 0.26), z = vec2(p.x, up - 0.80) / g, i = floor(z), f = (fract(z) - 0.5) * g; float h = fH(i + seed * 107.0);
    if (i.y >= 0.0 && i.y < 5.0) { c = mix(c, vec3(0.50, 0.56, 0.58), fBox(f + vec2(0.0, 0.115), vec2(9.0, 0.008), w)); vec2 m = vec2(abs(f.x) - 0.064, f.y + 0.03), sz = h < 0.4 ? vec2(0.052) : vec2(0.058, 0.04); vec3 fr = h < 0.55 ? vec3(0.03) : h < 0.75 ? vec3(0.30, 0.14, 0.05) : fSoft(fract(h * 9.0));
      if (h < 0.94) { c = mix(c, fr, max(fDisc(m, sz, w), fBox(vec2(f.x, m.y - 0.018), vec2(0.018, 0.006), w))); c = mix(c, fract(h * 13.0) < 0.35 ? vec3(0.09, 0.07, 0.06) : vec3(0.66, 0.74, 0.77), fDisc(m, sz - 0.011, w)); } }
  } else if (k == 17) {                                                   // necklaces on busts, rings in their boxes
    vec3 cloth = seed < 0.4 ? vec3(0.05, 0.07, 0.14) : seed < 0.7 ? vec3(0.16, 0.03, 0.05) : vec3(0.03, 0.10, 0.08), gold = vec3(1.25, 0.90, 0.36); c = mix(c, wood * 0.55, fBox(vec2(p.x, up - 0.36), vec2(9.0, 0.36), w)); c = mix(c, cloth * 0.7, fBox(vec2(p.x, up - 0.78), vec2(9.0, 0.07), w));
    float st = 0.62, i = floor(p.x / st), x = (fract(p.x / st) - 0.5) * st, h = fH(vec2(i, seed * 109.0)), y = up - 0.85 - 0.12 * step(0.5, h); vec2 z = vec2(x, y); if (h < 0.4) gold = vec3(1.05, 1.10, 1.15);
    c = mix(c, cloth + 0.05, max(fBox(z - vec2(0.0, -0.05), vec2(0.1, 0.08), w), max(fDisc(z - vec2(0.0, 0.16), vec2(0.165, 0.17), w), fBox(z - vec2(0.0, 0.36), vec2(0.05, 0.1), w)))); c = mix(c, cloth * 1.5 + 0.05, fDisc(z - vec2(-0.05, 0.22), vec2(0.06, 0.09), w) * 0.6);
    float l = length((z - vec2(0.0, 0.31)) / vec2(0.85, 1.25)); if (y < 0.33) { c = mix(c, gold * (0.7 + 0.5 * step(0.5, fract(atan(x, 0.31 - y) * 9.0))), clamp(0.5 - (abs(l - 0.1) - 0.007) / w.x, 0.0, 1.0)); c = mix(c, h < 0.7 ? gold * 1.5 : vec3(0.3, 1.1, 1.3), fDisc(z - vec2(0.0, 0.165), vec2(0.019, 0.026), w)); }
    float s2 = 0.155, X = p.x + 0.04, j = floor(X / s2), e = (fract(X / s2) - 0.5) * s2, a = fH(vec2(j, seed * 113.0)); if (a < 0.8) { c = mix(c, a < 0.4 ? vec3(0.55, 0.05, 0.07) : vec3(0.82, 0.80, 0.76), fBox(vec2(e, up - 0.755), vec2(0.045, 0.035), w)); c = mix(c, gold, clamp(0.5 - (abs(length(vec2(e, up - 0.805)) - 0.019) - 0.0045) / w.x, 0.0, 1.0)); c = mix(c, vec3(1.8, 2.0, 2.1), fDisc(vec2(e, up - 0.83), vec2(0.0085), w)); }
  } else if (k == 18) {                                                   // fish tanks, lit, over sacks of pet food
    float st = 0.4, i = floor(p.x / st), x = (fract(p.x / st) - 0.5) * st, h = fH(vec2(i, seed * 127.0)), y = up - 0.32; c = mix(c, wood * 0.7, max(fBox(vec2(p.x, up - 1.02), vec2(9.0, 0.03), w), fBox(vec2(p.x, up - 0.16), vec2(9.0, 0.16), w)));
    if (h < 0.9 && y > 0.0) { c = mix(c, (fSoft(h) * 1.25) * (0.85 + 0.3 * y), fBox(vec2(x, y - 0.29), vec2(0.165 + 0.012 * sin(y * 30.0), 0.28), w)); c = mix(c, vec3(0.86, 0.84, 0.78), fDisc(vec2(x, y - 0.3), vec2(0.105), w)); c = mix(c, vec3(0.08), max(fDisc(vec2(x, y - 0.275), vec2(0.042, 0.034), w), max(fDisc(vec2(abs(x) - 0.024, y - 0.335), vec2(0.015, 0.02), w), fDisc(vec2(abs(x) - 0.058, y - 0.31), vec2(0.014, 0.018), w)))); }
    st = 1.2; i = floor(p.x / st); x = (fract(p.x / st) - 0.5) * st; y = up - 1.07; float on = fBox(vec2(x, y - 0.3), vec2(0.53, 0.28), w);
    if (on > 0.0) { vec3 t = mix(vec3(0.05, 0.30, 0.46), vec3(0.22, 0.85, 1.05), clamp(y / 0.56, 0.0, 1.0)); float bl = floor(x / 0.07), hb = fH(vec2(bl + i * 17.0, seed * 131.0)), tall = hb < 0.55 ? 0.12 + 0.5 * hb : 0.0; t = mix(t, vec3(0.10, 0.42, 0.12), step(y, 0.06 + tall) * step(abs((fract(x / 0.07) - 0.5) + 0.25 * sin(y * 40.0 + bl)), 0.24)); t = mix(t, vec3(0.62, 0.52, 0.34), step(y, 0.075 + 0.012 * sin(x * 21.0)));
      for (int r = 0; r < 4; r++) { float a = fH(vec2(i * 5.0 + float(r), seed * 137.0)), d = a < 0.5 ? 1.0 : -1.0; vec2 z = vec2((x - (fract(a * 7.0) - 0.5) * 0.86) * d, y - 0.17 - 0.09 * float(r)); t = mix(t, a < 0.3 || a > 0.8 ? vec3(1.5, 0.55, 0.10) : a < 0.55 ? vec3(1.3, 1.15, 0.25) : vec3(0.35, 0.4, 1.3), max(fDisc(z, vec2(0.048, 0.024), w), step(0.036, z.x) * step(z.x, 0.075) * step(abs(z.y), (z.x - 0.026) * 0.6))); }
      c = mix(c, t, on); } c = mix(c, vec3(0.04), max(fBox(vec2(x, y - 0.59), vec2(0.545, 0.03), w), fBox(vec2(x, y - 0.012), vec2(0.545, 0.014), w)));
  } else if (k == 19) {                                                   // screens with pictures on, cameras under them
    c = mix(c, wood * 0.7, max(fBox(vec2(p.x, up - 0.36), vec2(9.0, 0.36), w), fBox(vec2(p.x, up - 1.1), vec2(9.0, 0.015), w)));
    float st = 1.02, i = floor(p.x / st), x = (fract(p.x / st) - 0.5) * st, y = up - 1.44, h = fH(vec2(i, seed * 139.0)); c = mix(c, vec3(0.03), max(fBox(vec2(x, y), vec2(0.46, 0.275), w), fBox(vec2(x, y + 0.29), vec2(0.12, 0.05), w)));
    vec2 z = vec2(x, y); vec3 sky = mix(vec3(1.5, 0.75, 0.35), h < 0.5 ? vec3(0.25, 0.5, 1.3) : vec3(0.7, 0.3, 0.9), smoothstep(-0.1, 0.26, y)); float hill = 0.06 * sin(x * 9.0 + h * 20.0) + 0.03 * sin(x * 23.0 + h * 50.0) - 0.06; vec3 pic = y < hill ? (h < 0.35 ? vec3(0.10, 0.45, 0.16) : vec3(0.10, 0.10, 0.28)) * (1.0 + 2.0 * (hill - y)) : mix(sky, vec3(2.0, 1.8, 1.3), fDisc(z - vec2(0.2 - 0.4 * fract(h * 3.0), 0.06), vec2(0.055), w)); c = mix(c, pic, fBox(z, vec2(0.44, 0.255), w));
    st = 0.36; i = floor(p.x / st); x = (fract(p.x / st) - 0.5) * st; y = up - 0.72; h = fH(vec2(i, seed * 149.0)); vec3 bd = h < 0.6 ? vec3(0.05) : vec3(0.58, 0.59, 0.60); if (h < 0.9) { c = mix(c, bd * 0.7, max(fBox(vec2(x, y - 0.17), vec2(0.04, 0.03), w), fBox(vec2(x + 0.075, y - 0.153), vec2(0.018, 0.012), w))); c = mix(c, bd, fBox(vec2(x, y - 0.075), vec2(0.115, 0.073), w)); c = mix(c, vec3(0.40), fDisc(vec2(x - 0.015, y - 0.075), vec2(0.062), w)); c = mix(c, vec3(0.015, 0.02, 0.04), fDisc(vec2(x - 0.015, y - 0.075), vec2(0.049), w)); c = mix(c, vec3(0.5, 0.6, 0.9), fDisc(vec2(x - 0.033, y - 0.093), vec2(0.012), w)); }
  } else if (k == 20 || k == 21) {                                        // bottles on shelves: a chemist's, white and lit, or wine on wood
    bool med = k == 20; c = mix(c, med ? vec3(0.78, 0.82, 0.82) : wood * 0.45, fBox(vec2(p.x, up - 1.03), vec2(9.0, 1.0), w));
    vec2 g = vec2(med ? 0.125 : 0.115, 0.42), z = vec2(p.x, up - 0.2) / g, i = floor(z), f = vec2((fract(z.x) - 0.5) * g.x, fract(z.y) * g.y); float h = fH(vec2(floor(i.x / 3.0), i.y) + seed * 151.0), a = fH(i + seed * 157.0);
    if (i.y >= 0.0 && i.y < 4.0) { c = mix(c, med ? vec3(0.95) : wood * 0.9, fBox(f - vec2(0.0, 0.012), vec2(9.0, 0.012), w));
      if (a < 0.93) { float tall = med ? 0.05 + 0.05 * fract(h * 7.0) : 0.095; vec3 cl = med ? (h < 0.35 ? vec3(0.90, 0.90, 0.86) : h < 0.55 ? vec3(0.20, 0.45, 0.75) : h < 0.7 ? vec3(0.85, 0.40, 0.10) : h < 0.85 ? vec3(0.18, 0.55, 0.35) : vec3(0.75, 0.25, 0.40)) : (h < 0.5 ? vec3(0.03, 0.09, 0.04) : h < 0.75 ? vec3(0.10, 0.03, 0.03) : vec3(0.55, 0.47, 0.18));
        c = mix(c, cl, max(fBox(f - vec2(0.0, 0.024 + tall), vec2(med ? 0.044 : 0.037, tall), w), med ? 0.0 : max(fDisc(f - vec2(0.0, 0.21), vec2(0.037, 0.04), w), fBox(f - vec2(0.0, 0.27), vec2(0.013, 0.05), w)))); c = mix(c, med ? vec3(0.25, 0.28, 0.32) : fSoft(fract(h * 11.0)), fBox(f - vec2(0.0, med ? 0.04 + 2.0 * tall : 0.31), vec2(med ? 0.026 : 0.014, 0.018), w)); c = mix(c, med && h < 0.35 ? fSoft(fract(h * 23.0)) * 1.2 : vec3(0.88, 0.85, 0.76), fBox(f - vec2(0.0, 0.024 + tall * 0.95), vec2(med ? 0.036 : 0.031, tall * 0.42), w)); } }
    if (med) { vec2 m = abs(vec2(p.x - (seed - 0.5) * half_, up - 2.36)); c = mix(c, vec3(0.15, 2.1, 0.65), max(fBox(m, vec2(0.2, 0.068), w), fBox(m, vec2(0.068, 0.2), w))); }
  } else if (k == 22) {                                                   // tools on a board, tins of paint under it
    vec2 o = abs(fract(vec2(p.x, up) / 0.08) - 0.5); c = mix(c, vec3(0.60, 0.46, 0.29) * (1.0 - 0.45 * step(length(o), 0.11) * clamp(0.05 / w.x - 1.0, 0.0, 1.0)), fBox(vec2(p.x, up - 1.62), vec2(9.0, 0.62), w)); c = mix(c, wood * 0.7, max(fBox(vec2(p.x, up - 0.17), vec2(9.0, 0.17), w), fBox(vec2(p.x, up - 0.94), vec2(9.0, 0.035), w)));
    vec2 g = vec2(0.27, 0.56), z = vec2(p.x, up - 1.06) / g, i = floor(z), f = (fract(z) - 0.5) * g; float h = fH(i + seed * 163.0); vec3 grip = h < 0.3 ? vec3(0.50, 0.30, 0.12) : fSoft(fract(h * 17.0)) * 1.2, steel = vec3(0.50, 0.52, 0.55);
    if (i.y >= 0.0 && i.y < 2.0) { if (h < 0.3) { c = mix(c, grip, fRod(f, vec2(0.0, -0.21), vec2(0.0, 0.14), 0.016, w)); c = mix(c, steel * 0.7, max(fBox(f - vec2(-0.01, 0.17), vec2(0.075, 0.026), w), fDisc(f - vec2(0.07, 0.17), vec2(0.03, 0.035), w))); }
      else if (h < 0.52) { c = mix(c, steel, max(fRod(f, vec2(0.0, -0.15), vec2(0.0, 0.13), 0.016, w), max(fDisc(f - vec2(0.0, 0.17), vec2(0.046), w), fDisc(f + vec2(0.0, 0.18), vec2(0.036), w)))); c = mix(c, vec3(0.60, 0.46, 0.29) * 0.8, max(fBox(f - vec2(0.0, 0.195), vec2(0.019, 0.032), w), fDisc(f + vec2(0.0, 0.18), vec2(0.018), w))); }
      else if (h < 0.76) { c = mix(c, steel, fRod(f, vec2(0.0, -0.2), vec2(0.0, 0.03), 0.009, w)); c = mix(c, grip, fRod(f, vec2(0.0, 0.06), vec2(0.0, 0.16), 0.027, w)); }
      else { float y = f.y + 0.21; c = mix(c, steel * 1.1, step(0.0, y) * step(y, 0.3) * clamp(0.5 - (abs(f.x - 0.02) - 0.03 - 0.1 * y) / w.x, 0.0, 1.0)); c = mix(c, grip, fBox(f - vec2(0.02, 0.15), vec2(0.07, 0.055), w)); c = mix(c, vec3(0.60, 0.46, 0.29) * 0.8, fBox(f - vec2(0.02, 0.15), vec2(0.035, 0.022), w)); } }
    g = vec2(0.27, 0.27); z = vec2(p.x + 0.07, up - 0.34) / g; i = floor(z); f = (fract(z) - 0.5) * g; h = fH(i + seed * 167.0); if (i.y >= 0.0 && i.y < 2.0 && h < 0.92 - 0.25 * i.y) { c = mix(c, vec3(0.60, 0.62, 0.63) * (1.0 - 2.5 * abs(f.x + 0.03)), fBox(f + vec2(0.0, 0.01), vec2(0.108, 0.122), w)); c = mix(c, clamp(abs(fract(vec3(h, h + 0.667, h + 0.333) * 5.0) * 6.0 - 3.0) - 1.0, 0.16, 0.62) * (1.1 - 2.0 * abs(f.x + 0.03)), fBox(f + vec2(0.0, 0.01), vec2(0.108, 0.07), w)); }
  }
  #endif
  else {                                                                  // boxes and tins in stacks
    float st = 0.4, i = floor(p.x / st), x = (fract(p.x / st) - 0.5) * st, h = fH(vec2(i, seed * 19.0)), y = up - 0.58, top = 0.16 + 0.16 * floor(h * 4.0), l = floor(y / 0.16); vec3 own = fSoft(fract(seed * 4.3 + h * 0.35)) * (0.8 + 0.3 * fH(vec2(i, l)));
    c = mix(c, wood * 0.75, fBox(vec2(p.x, up - 0.29), vec2(9.0, 0.29), w)); if (y > 0.0 && y < top) { c = mix(c, own, fBox(vec2(x, (fract(y / 0.16) - 0.5) * 0.16), vec2(0.165, 0.074), w)); c = mix(c, vec3(0.82, 0.79, 0.70), fBox(vec2(x, (fract(y / 0.16) - 0.5) * 0.16), vec2(0.09, 0.03), w)); }
  }
  return vec4(c, min(1.0, 12.0 * dot(abs(c - was), vec3(1.0))));     // a: standing in the window, in the daylight
}
`;
const FRAG_COLOR = `
  float kPane = 1.0;
  vec2 kSz = vFb.xy, kM = vFuv * kSz, kFw = max(fwidth(kM), vec2(1e-4)), kCell = floor(vFuv), kP = (vFuv - kCell - 0.5) * kSz;
  float kSeed = vFc.a, kKind = floor(vFa.x), kLedge = fract(vFa.x) * 2.0, kFlags = vFa.z + 0.5;
  bool kBlank = mod(kFlags, 2.0) >= 1.0, kGround = mod(floor(kFlags / 2.0), 2.0) >= 1.0, kLobby = kGround && kKind == 1.0 && kSz.y > 5.0, kBack = mod(floor(kFlags / 16.0), 2.0) >= 1.0, kLow = mod(floor(kFlags / 32.0), 2.0) >= 1.0; float kStep = mod(floor(kFlags / 8.0), 2.0) >= 1.0 && !kBack ? ${f2(STOOP_H)} : 0.0;
  float kCut = floor(kFlags / ${f2(CUT.bit)}), kQuoin = 0.0;
  #ifdef FACADE_LITE
  vec4 kT = vec4(0.502, 0.502, 0.502, vFa.y > 5.5 ? 0.3 : 0.95); float kPt = max(kFw.x, kFw.y);
  if (kCut > 0.5 || vFa.y > 0.5 && vFa.y < 1.5) { if (kPt < 0.12) kT = textureLod(uWallTex, vec3(kM * 0.5, 1.0), log2(max(kPt * 128.0, 1.0))); }      // (plaster and smooth stone have no lines a slanted look could blur: one plain read does, from far off none)
  else if (vFa.y < 5.5) kT = texture(uWallTex, vec3(kM * 0.5, vFa.y));
  if (kCut > 0.5) {                                                        // cut stone, its joints alone
    bool deep = kCut > 1.5 && kCut < 2.5; float h = deep ? ${f2(CUT.deep)} : ${f2(CUT.course)}, g = deep ? ${f2(CUT.groove)} : ${CUT.joint.toFixed(4)};
    if (kFw.y < h * 0.7) {
      float v = kM.y / h, r = floor(v), d = (0.5 - abs(v - r - 0.5)) * h, on = 1.0, ln = min(1.0, 2.0 * g / kFw.y) * clamp(1.0 + (g - d) / kFw.y, 0.0, 1.0);
      if (!deep && kFw.x < 0.3) {
        float odd = mod(r, 2.0), x = kM.x / ${f2(CUT.block)} + 0.5 * odd, e = (0.5 - abs(fract(x) - 0.5)) * ${f2(CUT.block)};
        if (kCut > 2.5) { float w = mix(${f2(CUT.reach[0])}, ${f2(CUT.reach[1])}, odd), m = min(kM.x, vFb.z * kSz.x - kM.x); on = kQuoin = clamp((w - m) / kFw.x + 0.5, 0.0, 1.0); e = abs(m - w); }
        ln = max(ln, min(1.0, 2.0 * g / kFw.x) * clamp(1.0 + (g - e) / kFw.x, 0.0, 1.0));
      }
      kT.r *= 1.0 - (deep ? 0.6 : 0.42 * on) * ln;
    } else if (deep) kT.r *= ${f2(1 - 0.6 * 2 * 0.02 / 0.42)};
  }
  #else
  vec4 kT = texture(uWallTex, vec3(kM * 0.5, kCut > 0.5 ? 1.0 : min(vFa.y, 5.0))); if (vFa.y > 5.5) kT = vec4(0.502, 0.502, 0.502, 0.3);
  { float px = max(kFw.x, kFw.y), k = 1.0 - smoothstep(${GRAIN.seen[0]}, ${GRAIN.seen[1]}, px);
    if (k > 0.0 && (vFa.y < 1.5 || (vFa.y > 2.5 && vFa.y < 4.5))) {
      vec4 g = textureLod(uWallTex, vec3(kM.yx * vec2(${f2(GRAIN.at)}, -${f2(GRAIN.at)}), 1.0), log2(max(px * ${f2(GRAIN.at * 256)}, 1.0))); k *= vFa.y > 0.5 && vFa.y < 1.5 ? 1.0 : 0.6;
      kT.r *= 1.0 + (g.r * 1.992 - 1.0) * ${f2(GRAIN.tone)} * k; kT.gb += (g.gb - 0.502) * ${f2(GRAIN.deep)} * k;
    } }
  if (kCut > 0.5) {                                                        // cut stone (CUT): its courses, and the joints between them
    bool deep = kCut > 1.5 && kCut < 2.5; float h = deep ? kSz.y / floor(kSz.y / ${f2(CUT.deep)} + 0.5) : ${f2(CUT.course)}, r = floor(kM.y / h), y = kM.y - (r + 0.5) * h, d = 0.5 * h - abs(y), g = deep ? ${f2(CUT.groove)} : ${CUT.joint.toFixed(4)}, on = 1.0, odd = mod(r, 2.0);
    float ln = mix(clamp((g - d) / kFw.y + 0.5, 0.0, 1.0) + clamp((g + d) / kFw.y + 0.5, 0.0, 1.0) - 1.0, 2.0 * g / h, smoothstep(0.35, 0.7, kFw.y / h));
    if (deep) { kT.r *= 1.0 - 0.6 * ln; kT.b += 0.34 * sign(y) * clamp(1.0 - (d - g) / 0.035, 0.0, 1.0) * (1.0 - smoothstep(0.015, 0.05, kFw.y)); }
    else {
      float x = kM.x / ${f2(CUT.block)} + 0.5 * odd, e = (0.5 - abs(fract(x) - 0.5)) * ${f2(CUT.block)}, t = fH(vec2(floor(x), r) + kSeed * 37.0) - 0.5, see = 1.0 - smoothstep(0.12, 0.3, kFw.x);
      if (kCut > 2.5) { float w = mix(${f2(CUT.reach[0])}, ${f2(CUT.reach[1])}, odd), m = min(kM.x, vFb.z * kSz.x - kM.x); on = kQuoin = clamp((w - m) / kFw.x + 0.5, 0.0, 1.0); t = fH(vec2(r, kSeed * 91.0)) - 0.5; e = abs(m - w); }
      ln = max(ln, (clamp((g - e) / kFw.x + 0.5, 0.0, 1.0) + clamp((g + e) / kFw.x + 0.5, 0.0, 1.0) - 1.0) * see);
      kT.r *= 1.0 + on * (0.09 * t * see - 0.42 * ln);
    }
  }
  #endif
  // the wall: its material, uneven weathering, rain streaks, splash and grime at the foot
  #ifdef FACADE_LITE
  float kWea = 0.5, kStr = fN(vec2(kM.x * 1.9, kM.y * 0.14) + kSeed * 57.0);
  #else
  float kWea = fN(kM * vec2(0.31, 0.13) + kSeed * 91.0), kNigh = 1.0 - smoothstep(0.12, 0.25, kFw.x), kStr = 0.5; if (kNigh > 0.0) kStr = mix(0.5, fN(vec2(kM.x * 2.7, kM.y * 0.12) + kSeed * 57.0), kNigh);      // (streaks: none to see from afar)
  #endif
  vec3 kWall = mix(vFc.rgb, vec3(0.60, 0.56, 0.48), 0.75 * kQuoin) * (kT.r * 1.992) * (0.84 + 0.26 * kWea) * (0.95 + 0.09 * kStr);
  if (vFa.y < 0.5) {                                                       // mortar is grey whatever the brick, and no two bricks quite match
    float mort = clamp((kT.a - 0.905) * 11.0, 0.0, 1.0);
    kWall = mix(kWall * vec3(1.0, 0.97 + 0.10 * kStr, 0.95 + 0.14 * kStr), vec3(dot(vFc.rgb, vec3(0.3, 0.5, 0.2))) * 0.75 + vec3(0.13, 0.12, 0.105), mort * 0.8);
  }
  if (vFa.y > 5.5) {                                                       // glazed tiles: four of them make a figure; too small to see, its mean
    vec2 u = kM / ${f2(TILE.side)}, g = abs(fract(u * 0.5) * 2.0 - 1.0), w2 = kFw / ${f2(TILE.side)}; float w = max(w2.x, w2.y), h = fract(kSeed * 9.17), see = 1.0 - smoothstep(0.35, 1.0, w), ink = 0.0, mean = 0.0;
    #define fIn(d) clamp(0.5 - (d) / w, 0.0, 1.0)
    if (see > 0.0) {
      float r = length(g), o = length(1.0 - g), m = max(g.x, g.y), n = min(g.x, g.y);
      if (h < 0.34) ink = max(max(fIn(abs(r - 0.66) - 0.07), fIn(max(n - 0.13 * (1.0 - m), m - 0.55))), max(fIn(o - 0.2), fIn(max(abs(g.x - g.y) - 0.06, r - 0.5))));      // a star in a ring
      else if (h < 0.62) ink = max(fIn(abs(g.x + g.y - 0.78) - 0.09), max(fIn(o - 0.3) - fIn(o - 0.16), fIn(max(r - 0.3, 0.1 - r))));                                           // diamonds and quarter rings
      else if (h < 0.8) ink = max(fIn(abs(length(g - vec2(0.5)) - 0.36) - 0.07), max(fIn(o - 0.26), fIn(r - 0.26)));                                                               // rings that touch
      vec2 t = fract(u); float gr = fIn(min(min(t.x, 1.0 - t.x), min(t.y, 1.0 - t.y)) - 0.018); ink *= 1.0 - gr;
      kWall *= 1.0 - 0.22 * gr * see; kWall *= 1.0 + (0.14 * fH(floor(u) + kSeed * 7.0) - 0.07) * see;      // (no two out of the kiln alike)
      kT.gb = vec2(0.502) + (step(0.5, t) - 0.5) * 0.16 * see * smoothstep(0.34, 0.5, abs(t - 0.5));       // each a little pillowed
    }
    mean = h < 0.34 ? ${f2(TILE.ink[0])} : h < 0.62 ? ${f2(TILE.ink[1])} : h < 0.8 ? ${f2(TILE.ink[2])} : 0.0; ink = mix(mean, ink, see);
    if (h < 0.8) { vec3 pale = mix(kWall, vec3(0.66, 0.66, 0.62) * (0.84 + 0.26 * kWea), 0.48), dark = max(kWall - (1.0 - mean) * (pale - kWall) / max(mean, 0.05), kWall * 0.12); kWall = mix(pale, dark, ink); }
  }
  // what it stands on: a house on its foundation, a bigger building on a foot of stone with a lip along the top
  if ((kGround && kM.y < 0.9 || kLow && vFb.w < 0.5) && (kKind == 0.0 || kKind == 3.0)) {
    float up = vFw.w > 0.9 ? ${f2(BASE.house)} : ${f2(BASE.other)}, on = clamp(0.5 - (kM.y - up) / kFw.y, 0.0, 1.0), lip = clamp(0.5 - (abs(kM.y - up + 0.035) - 0.035) / kFw.y, 0.0, 1.0), fine_ = 1.0 - smoothstep(0.02, 0.06, kFw.x);
    vec3 foot = mix(vFc.rgb * 0.5, vec3(0.40, 0.385, 0.36), vFw.w > 0.9 ? 0.85 : 0.62) * (0.8 + 0.3 * kStr) * (1.0 + 0.24 * lip); if (vFw.w <= 0.9) foot *= 1.0 - 0.3 * fine_ * step(0.982, fract(kM.x * 0.72 + kSeed * 3.0));
    kWall = mix(kWall, foot, on);
  }
  if (kGround) kWall *= mix(0.66, 1.0, smoothstep(-0.1, 1.3, kM.y + kWea * 0.7));
  vec3 kCol = kWall, kGlow = vec3(0.0); float kGlass = 0.0, kRough = kT.a, kMet = 0.0, kShade = 1.0; vec2 kBump = (kT.gb * 2.0 - 1.004) * 0.9;
  vec2 kDir = vec2(dot(vFv.xz, vFt.xy), vFv.y); float kInto = abs(dot(vFv.xz, vec2(-vFt.y, vFt.x)));
  vec2 kS = clamp(kDir / max(kInto, 1e-3), -5.0, 5.0);                    // sideways and up per metre into the wall
  bool kShort = kLow && vFa.w < 250.0 && abs(kCell.y - vFb.w + 1.0) < 0.5;      // (a window cut short by the ground, lowWindow)
  if (!kBlank && kCell.y >= 0.0 && kCell.y < vFb.w || kShort) {
    vec2 kO = vFw.xy; float kCy = 0.0, kSet = vFw.z, kDoor = 0.0; vec2 kNxy = vFx.xy; float kBar = vFx.z; bool kGate = false;
    { vec2 w = kFw / kSz; float q = fH(kCell + kSeed * 53.0); q *= q; kPane = mix(0.02 + 0.98 * q * q, 0.216, smoothstep(0.3, 0.8, max(w.x, w.y))); }      // (no two panes hang quite alike: a low sun blazes in a few of a tower's windows and is missed by the next ones)
    float kR1 = fH(kCell + kSeed * 255.0), kR2 = fH(kCell * 1.7 + kSeed * 311.0 + 9.0), kR3 = fH(kCell + kSeed * 71.0 + 40.0);
    vec3 kTrim = mix(vec3(0.045, 0.05, 0.055), vec3(0.72, 0.70, 0.65), step(1.0 - vFw.w, fract(kSeed * 7.31)));
    if (vFw.w > 0.9) kTrim = vec3(0.80, 0.79, 0.75);
    float kShop = 0.0, kRoll = 0.0, kSells = 0.0;
    if (kShort) { kO.y = min(vFa.w * 0.05, vFw.y); kCy = vFw.y - kO.y; kNxy.y = max(1.0, floor(kNxy.y * kO.y / vFw.y + 0.5)); }
    if (kKind == 2.0) {                                                   // a shop front: pillars, stall riser, glass, door, sign
      kShop = 1.0; kCy = 1.65 - kSz.y * 0.5; kO.y = 1.2;
      float cl = step(vFa.w > 254.5 ? 0.93 : vFa.w > 253.5 ? 0.74 : 2.0, kR1); kRoll = cl;      // shut: some of them, more of those with no name, none we know by name
      vec3 paint = kR2 < 0.2 ? vec3(0.02, 0.05, 0.035) : kR2 < 0.4 ? vec3(0.02, 0.03, 0.07) : kR2 < 0.55 ? vec3(0.11, 0.015, 0.015) : kR2 < 0.75 ? vec3(0.03) : kR2 < 0.88 ? vec3(0.62, 0.58, 0.48) : vec3(0.16, 0.08, 0.035);
      float id = vFa.w > 254.5 ? floor(fH(kCell + kSeed * 177.0) * ${f2(SIGNS.length - 0.01)}) : vFa.w; kSells = texelFetch(uStock, ivec2(int(id + 0.5), 0), 0).r * 255.0;
      kTrim = paint;
      float in_ = fBox(vec2(kP.x, 0.0), vec2(kO.x, 9.0), kFw), y = kM.y;
      float board = in_ * clamp(0.5 - (abs(y - 1.95) - 1.95) / kFw.y, 0.0, 1.0);
      kCol = mix(kCol, paint * (0.85 + 0.3 * kWea), board); kRough = mix(kRough, 0.45, board); kBump *= 1.0 - board;
      if (y > 2.0) {                                                      // the sign
        float sg = in_ * clamp(0.5 - (abs(y - 3.42) - 0.36) / kFw.y, 0.0, 1.0);
        bool lightSign = kR3 > 0.55; vec3 bg = lightSign ? mix(vec3(0.78, 0.74, 0.64), vec3(0.75, 0.52, 0.16), step(0.85, kR3)) : paint * 0.6 + vec3(0.01);
        vec3 ink = lightSign ? paint * 0.7 : mix(vec3(0.80, 0.74, 0.60), vec3(0.85, 0.62, 0.2), step(0.3, kR3));
        float tw = min(kO.x * 0.92, 2.35);
        vec2 tq = vec2(kP.x / tw, (y - 3.42) / (tw * 0.125)) * 0.5 + 0.5, sc = 1.0 / uSignGrid;
        float tx = abs(id - 254.0) > 0.5 && tq.x > 0.01 && tq.x < 0.99 && tq.y > 0.02 && tq.y < 0.98 ? textureGrad(uSigns, (vec2(mod(id, uSignGrid.x), uSignGrid.y - 1.0 - floor(id / uSignGrid.x)) + tq) * sc, dFdx(kM) / vec2(tw * 2.0, tw * 0.25) * sc, dFdy(kM) / vec2(tw * 2.0, tw * 0.25) * sc).r : 0.0;
        kCol = mix(kCol, mix(bg, ink, tx), sg); kGlow += sg * (lightSign ? bg * 0.35 * (1.0 - tx) : ink * tx) * uGlow * 0.7;
        kCol *= 1.0 - 0.45 * in_ * smoothstep(0.35, 0.0, abs(y - 2.85)) * step(y, 2.98);     // under its ledge
      }
      if (kSz.y > ${f2(TRANSOM)} && y > 4.02) { kShop = 0.0; kRoll = 0.0; kO.y = (kSz.y - 4.3) * 0.5; kCy = 4.2 + kO.y - kSz.y * 0.5; kNxy = vec2(6.0, 1.0); kBar = 0.03; kSet = 0.12; }      // a strip of small windows over the sign
      float side = kR3 < 0.5 ? -1.0 : 1.0, dx = kP.x - side * (kO.x - 0.7);
      kDoor = step(abs(dx), 0.56) * step(y, 2.35) * (1.0 - cl);
      if (kDoor > 0.5) { kP.x = dx; kO = vec2(0.5, 1.12); kCy = 1.17 - kSz.y * 0.5; kNxy = vec2(1.0); kSet = 0.55; }
    } else if (kKind == 3.0) {                                            // a works: loading doors below, a strip of windows under the roof
      if (kCell.y < 0.5 && kGround && vFa.w < 254.5 && mod(floor(vFa.w / exp2(mod(kCell.x, 8.0))), 2.0) > 0.5) { kRoll = 1.0; kO = vec2(min(kSz.x * 0.42, 1.7), min(kSz.y * 0.45, 1.7)); kCy = kO.y - kSz.y * 0.5; }
      else if (kCell.y < vFb.w - 1.0) kO = vec2(0.0);
      else kCy = kSz.y * 0.22;
    } else if (kKind == 4.0) { kCy = kO.y - kSz.y * 0.5; kRoll = 2.0; if (kCell.y > 0.5) kO = vec2(0.0); }
    else if (kLobby) { kO.y = 2.44; kCy = -0.12; }
    else if (kGround && kCell.y < 0.5 && abs(kCell.x - vFa.w) < 0.5) { kDoor = 1.0; kO = vec2(kBack || kLedge > 0.5 && vFw.w > 0.9 ? ${f2(DOOR.half)} : ${f2(DOOR.wide)}, kBack ? ${f2(BACK.h / 2)} : ${f2(DOOR.tall)}); kCy = kO.y + kStep - kSz.y * 0.5; kNxy = vec2(1.0); kSet = kBack ? 0.14 : 0.35;
      if (kCut > 1.5 && kCut < 2.5 && !kBack) { kGate = true; kO = min(vec2(${f2(GATE.half)}, ${f2(GATE.tall)}), vec2(kSz.x * 0.5 - ${f2(GATE.side)}, (kSz.y - kStep - ${f2(GATE.over)}) * 0.5)); kO.y = max(kO.y, ${f2(GATE.low)}); kCy = kO.y + kStep - kSz.y * 0.5; kSet = ${f2(GATE.set)}; } }
    vec2 kQ = kP - vec2(0.0, kCy);
    // brick likes an arch: the upper half of the opening, and what is over it, bends down to the sides
    float kArch = kKind == 0.0 && vFa.y < 0.5 && kLedge > 0.5 && vFw.w < 0.9 && kDoor < 0.5 && fract(kSeed * 5.3) < ${f2(ARCH.share)} ? ${f2(ARCH.rise)} : 0.0;
    if (kArch > 0.0) { float x = kQ.x / max(kO.x, 0.1); kQ.y += kArch * min(x * x, 1.7) * smoothstep(-0.3, 0.3, kQ.y); }
    if (kGate) { float x = min(abs(kQ.x) / kO.x, 1.0); kQ.y += ${f2(GATE.rise)} * (1.0 - sqrt(1.0 - x * x * 0.96)) * smoothstep(-0.2, 0.4, kQ.y); }
    float kPx = 2.0 * min(kO.x / kFw.x, kO.y / kFw.y);                     // the window's size on screen, pixels
    float kNear = kO.x < 0.01 ? 0.0 : smoothstep(${f2(FACADE_FAR_PX)}, ${f2(FACADE_FAR_PX * 2.5)}, kPx * (kKind == 1.0 ? 0.6 : 1.0));
    float kShare = min(1.0, 2.0 * kO.x / kSz.x) * min(1.0, 2.0 * kO.y / kSz.y) * step(kRoll, 0.5);
    float kBright = 0.55 + 0.45 * kR2; vec2 kPick = kKind == 1.0 ? vec2(floor(kCell.x / 3.0), kCell.y) : kCell;   // offices light up by the room
    float kLit = kShop > 0.5 || kLobby ? 0.8 : step(kKind == 1.0 ? ${f2(1 - OFFICE.on)} : 0.64, fH(kPick + kSeed * 199.0 + 17.0)) * kBright;
    vec3 kTint = kKind == 1.0 ? (kSeed < 0.3 ? vec3(0.055, 0.085, 0.12) : kSeed < 0.55 ? vec3(0.05, 0.095, 0.095) : kSeed < 0.75 ? vec3(0.11, 0.09, 0.065) : vec3(0.10, 0.11, 0.125)) : vec3(0.045, 0.055, 0.065);
    vec3 kWarm = mix(vec3(1.0, 0.70, 0.40), vec3(0.95, 0.92, 0.82), kKind == 1.0 ? 0.75 : step(0.8, kR3));
    kWarm *= kKind == 1.0 ? 0.42 : 0.62;                                  // (offices keep fewer lamps on than their glass would show)
    // far off: the street's average, still a little brighter here and darker there while blocks of windows are wide enough to see
    float kPatch = mix(1.0, 0.6 + 0.8 * fH(floor(kCell / vec2(5.0, 2.0)) + kSeed * 83.0), smoothstep(2.0, 5.0, kPx * 2.0));
    // (and where its windows are too narrow to tell apart a tower still shows its floors: a stretch of one with the lights on, one gone home)
    if (uGlow > 0.01) {
      float kFl = kSz.y / kFw.y, kAt = floor(kCell.x / 6.0 + 3.0 * fH(vec2(kCell.y, kSeed * 31.0))), kWho = fH(vec2(kAt, kCell.y) + kSeed * 47.0), kOn = step(kKind == 1.0 ? ${f2(1 - OFFICE.share)} : ${f2(1 - LATE.share)}, kWho), kSee = smoothstep(2.2, 4.2, kFl);
      kPatch = mix(kPatch, mix(kKind == 1.0 ? ${f2(OFFICE.off)} : ${f2(LATE.off)}, (kKind == 1.0 ? ${f2(OFFICE.bright)} : ${f2(LATE.on)}) * (0.7 + 0.6 * fH(vec2(kCell.y, kAt) + kSeed * 11.0)), kOn), kSee); kWarm *= mix(vec3(1.0), fract(kWho * 37.0) < 0.6 ? vec3(1.12, 0.97, 0.72) : vec3(0.9, 1.0, 1.12), kSee);
      if (kKind == 1.0) kPatch *= ${f2(OFFICE.on / 0.36)} * mix(1.0, 0.5 + fH(kCell + kSeed * 23.0), smoothstep(1.6, 3.2, kSz.x / kFw.x));      // (and a room is not its neighbor)
      kPatch *= mix(1.0, step(abs(kQ.y), kO.y) * kSz.y / max(0.1, 2.0 * kO.y), smoothstep(3.0, 5.0, kFl) * step(2.0 * kO.y, kSz.y));      // (dark between one floor's windows and the next)
    }
    vec3 kFarGlow = kShare * uGlow * ${f2(FACADE_AVG_ON)} * ${f2(FACADE_ROOM)} * (kShop > 0.5 ? 2.0 : kKind == 1.0 ? 2.2 : 1.0) * kPatch * kWarm;
    vec3 kC = kCol, kG = kGlow; float kGl = 0.0;
    // shutters: folded back against the wall either side, or closed over the glass
    float kShutR = kShop > 0.5 || kDoor > 0.5 || kShort ? 0.0 : min(1.0, mod(floor(vFx.w), 4.0)), kShow = step(1.5, mod(floor(vFx.w), 4.0)), kShutC = ${f2(SHUT_CLOSED)} * (1.0 - kShow), kClosed = kShutR * step(kR2, kShutC); vec3 kLeaf = vec3(0.0);
    if (kShutR > 0.5) {
      float h = fract(kSeed * 13.7); kLeaf = h < 0.3 ? vec3(0.045, 0.11, 0.075) : h < 0.5 ? vec3(0.12, 0.062, 0.03) : h < 0.68 ? vec3(0.13, 0.19, 0.23) : h < 0.84 ? vec3(0.42, 0.41, 0.36) : vec3(0.16, 0.22, 0.17);
      if (kShow > 0.5) kLeaf = h < 0.34 ? vec3(0.018, 0.02, 0.022) : h < 0.56 ? vec3(0.02, 0.055, 0.035) : h < 0.76 ? vec3(0.022, 0.04, 0.085) : h < 0.9 ? vec3(0.14, 0.022, 0.018) : vec3(0.09, 0.12, 0.14);
      kFarGlow *= 1.0 - kShutC;
    }
    if (kNear > 0.0) {
      vec2 kEdge = vec2(abs(kQ.x), kQ.y) - kO - 0.5 * kFw;                  // (how far outside the opening: most of a wall is too far for what follows, and skips it)
      // stone over and under the opening, and the shade it throws
      if (kLedge > 0.5 && kDoor < 0.5 && kEdge.x < 0.2 && kEdge.y < 0.25 && kQ.y > -kO.y - 1.7 - kFw.y) {
        vec3 stone = vFw.w > 0.9 ? kTrim : mix(vFc.rgb, vec3(0.62, 0.58, 0.50), 0.75);
        if (kArch > 0.0 && kQ.y > 0.0) stone = mix(vFc.rgb * 0.62 * (1.0 - 0.4 * step(0.84, fract(kQ.x * 13.0)) * (1.0 - smoothstep(0.012, 0.03, kFw.x))), stone, clamp(0.5 - (abs(kQ.x) - 0.1) / kFw.x, 0.0, 1.0));      // bricks on end, a key of stone in the middle
        float sill = fBox(kQ + vec2(0.0, kO.y + 0.06), vec2(kO.x + 0.11, 0.065), kFw), lint = fBox(kQ - vec2(0.0, kO.y + 0.11), vec2(kO.x + 0.09, 0.12), kFw);
        kC *= 1.0 - 0.38 * fBox(kQ + vec2(0.0, kO.y + 0.22), vec2(kO.x + 0.08, 0.10), kFw + 0.12);
        kC *= 1.0 - 0.16 * fBox(kQ + vec2(0.0, kO.y + 0.75), vec2(kO.x * 0.9, 0.55), vec2(0.35, 0.7)) * kStr;
        kC = mix(kC, stone * (0.92 + 0.12 * kWea), max(sill, lint)); kBump = mix(kBump, vec2(0.0, 0.25 * sill), max(sill, lint)); kRough = mix(kRough, 0.8, max(sill, lint));
        if (vFw.w > 0.9) kC = mix(kC, kTrim, fBox(kQ, kO + 0.09, kFw) * (1.0 - sill));       // a painted surround
      }
      if (kDoor > 0.5 && !kGate && !kBack && kKind == 0.0 && kEdge.x < 0.2 && kEdge.y < 0.36 && kQ.y > -kO.y - kFw.y) {      // a front door has a frame of stone or painted wood round it, and a ledge over that throws its shade
        vec3 stone = (vFw.w > 0.9 ? kTrim : mix(vFc.rgb, vec3(0.62, 0.58, 0.50), 0.75)) * (0.92 + 0.12 * kWea); float y = kQ.y - kO.y, band = fBox(kQ - vec2(0.0, 0.07), kO + vec2(${f2(DOOR.band)}, 0.07), kFw), led = fBox(vec2(kQ.x, y - 0.185), vec2(kO.x + ${f2(DOOR.led)}, 0.045), kFw);
        kC *= 1.0 - 0.3 * fBox(kQ - vec2(0.0, 0.03), kO + vec2(0.17, 0.06), kFw + 0.06); kC = mix(kC, stone * (1.0 - 0.4 * smoothstep(0.05, 0.14, y)), band); kC = mix(kC, stone * 1.05, led); kBump *= 1.0 - max(band, led); kRough = mix(kRough, 0.8, max(band, led));
      }
      if (vFa.y > 5.5 && kShop < 0.5 && kRoll < 0.5 && kEdge.x < 0.2 && kEdge.y < 0.25) { float fr = fBox(kQ, kO + 0.15, kFw); kC = mix(kC, vec3(0.60, 0.57, 0.50) * (0.88 + 0.16 * kStr), fr); kRough = mix(kRough, 0.8, fr); kBump *= 1.0 - fr; }      // tiles stop at a frame of limestone
      if (kGate && kEdge.x < ${f2(GATE.band)} && kEdge.y < 0.34) {               // the band of stone round a street door, and its key
        float band = fBox(kQ + vec2(0.0, 0.5), kO + vec2(${f2(GATE.band)}, 0.5 + ${f2(GATE.band)}), kFw), rim = fBox(kQ + vec2(0.0, 0.5), kO + vec2(${f2(GATE.band - 0.05)}, ${f2(0.5 + GATE.band - 0.05)}), kFw), key = fBox(vec2(kQ.x * (1.0 - 0.5 * (kQ.y - kO.y)), kQ.y - kO.y - 0.16), vec2(0.15, 0.18), kFw), kr = fBox(vec2(kQ.x * (1.0 - 0.5 * (kQ.y - kO.y)), kQ.y - kO.y - 0.16), vec2(0.185, 0.21), kFw);
        vec3 stone = mix(vFc.rgb, vec3(0.62, 0.58, 0.50), 0.7) * (0.9 + 0.14 * kWea); kC = mix(kC, stone * (0.8 + 0.2 * rim), band); kC = mix(kC, stone * mix(0.6, 1.06, key), kr); kBump *= 1.0 - max(band, kr); kRough = mix(kRough, 0.8, max(band, kr));
      }
      float open_ = fBox(kQ, kO, kFw);
      if (kShutR > 0.5 && kEdge.x < kO.x + 0.15 && abs(kQ.y) < kO.y + 0.12 + 0.5 * kFw.y) {
        float lw = kO.x * 0.48, x = kClosed > 0.5 ? abs(kQ.x) - kO.x * 0.5 : abs(kQ.x) - kO.x - lw - 0.03; lw = kClosed > 0.5 ? kO.x * 0.49 : lw;
        float leaf = fBox(vec2(x, kQ.y), vec2(lw, kO.y), kFw), in_ = fBox(vec2(x, abs(kQ.y) - kO.y * 0.5), vec2(lw - 0.05, kO.y * 0.5 - 0.05), kFw), sl = fract(kQ.y * 13.0);
        kC *= 1.0 - 0.35 * fBox(vec2(x, kQ.y) + vec2(-0.03, 0.06), vec2(lw, kO.y) + 0.02, kFw + 0.05);      // its shadow on the wall
        kC = mix(kC, kLeaf * (0.85 + 0.3 * kWea) * (1.0 - in_ * mix(0.22, 0.5 * smoothstep(0.75, 0.2, sl), step(kFw.y, 0.035))), leaf); kBump *= 1.0 - leaf; kRough = mix(kRough, 0.65, leaf);
      }
      if (open_ > 0.0 && kClosed < 0.5) {
        vec2 q = kQ + kS * kSet; vec3 in3; float gl = 0.0; vec3 em = vec3(0.0);
        float seen = fBox(q, kO, kFw);                                     // past the sides of the opening: its reveal
        vec3 rev = (kShop > 0.5 ? kTrim : mix(kWall, vFc.rgb, 0.5)) * (q.y > kO.y ? 0.28 : q.y < -kO.y ? 0.95 : 0.52);
        if (kRoll > 0.5) {
          float rib = kRoll > 1.5 ? abs(fract((q.y / kO.y * 0.5 + 0.5) * 4.0) - 0.5) * 2.0 : abs(fract(q.y * 9.0) - 0.5) * 2.0;
          vec3 pc = kRoll > 1.5 ? kTrim : mix(vec3(0.36, 0.38, 0.40), vec3(0.20, 0.25, 0.30), step(0.5, kR2));
          in3 = pc * (kRoll > 1.5 ? 1.0 - 0.45 * smoothstep(0.9, 1.0, rib) : 0.72 + 0.4 * rib) * (0.85 + 0.25 * kWea); kRough = mix(kRough, 0.5, open_);
        } else {
          vec2 g01 = q / kO * 0.5 + 0.5;
          float bars, kRail = kShop > 0.5 || kDoor > 0.5 || kShort || kLobby ? 0.0 : fract(vFx.w) * 2.0, kMeet = 0.0;
          if (kRail > 0.0) {                                               // leaves that swing: the stiles where they meet, the beam under the light on top, thin bars in the leaves
            float y = q.y - (2.0 * kRail - 1.0) * kO.y; bars = clamp(0.5 - (abs(y) - 0.042) / kFw.y, 0.0, 1.0);
            if (vFx.w > 3.5) { bars = max(bars, clamp(0.5 - (abs(q.x) - 0.05) / kFw.x, 0.0, 1.0)); kMeet = y < 0.0 ? clamp(0.5 - (abs(q.x) - 0.005) / kFw.x, 0.0, 1.0) * min(1.0, 0.01 / kFw.x) : 0.0; }
            if (y < 0.0) bars = max(bars, fBars(g01.y / kRail, kNxy.y, 2.0 * kO.y * kRail, kBar, kFw.y));
          } else bars = max(fBars(g01.x, kNxy.x, 2.0 * kO.x, kBar, kFw.x), fBars(g01.y, kNxy.y, 2.0 * kO.y, kBar, kFw.y));
          bars = max(bars, 1.0 - fBox(q, kO - (kKind == 1.0 ? 0.03 : 0.065), kFw));
          vec3 frame = kTrim * (1.0 - 0.6 * kMeet);
          if (kLobby) {                                                    // a rail right across at door height; at the entrance two pairs of glass doors, their handles bright
            float up = kM.y; bars = max(bars, clamp(0.5 - (abs(up - 2.62) - 0.05) / kFw.y, 0.0, 1.0)); frame = vec3(0.10, 0.105, 0.11);
            if (abs(kCell.x - vFa.w) < 0.5 && up < 2.62) { float x = abs(abs(q.x) - 0.95); bars = max(bars * step(1.86, abs(q.x)), max(clamp(0.5 - (abs(x - 0.9) - 0.04) / kFw.x, 0.0, 1.0), max(clamp(0.5 - (x - 0.022) / kFw.x, 0.0, 1.0), step(up, 0.12)))); float hd = fBox(vec2(x - 0.1, up - 1.1), vec2(0.018, 0.32), kFw); bars = max(bars, hd); frame = mix(frame, vec3(0.6), hd); }
          }
          if (kDoor > 0.5 && kShop < 0.5) {                                // a front door: painted leaf, glass in its upper half
            // its make: glass over two panels, six panels, boards with a little window, flat with a tall narrow pane, and for a block now and then all glass in a steel frame
            float kMake = fract(kSeed * 11.3), up = q.y + kO.y, x = q.x, w = kO.x - ${f2(DOOR.jamb)}; bool two = kO.x > 0.7, glassy = two && kMake > ${f2(DOOR.steel)}; if (two) { x = abs(q.x) - kO.x * 0.5; w = kO.x * 0.5 - 0.03; }
            float ln = 1.0, sh = 1.0, hue = fract(kSeed * 29.7); float side = two ? -x : kR1 < 0.5 ? x : -x;      // (side: from the hinges, less than 0, to the lock; two leaves lock where they meet)
            frame = hue < 0.16 ? vec3(0.17, 0.018, 0.018) : hue < 0.32 ? vec3(0.018, 0.04, 0.09) : hue < 0.46 ? vec3(0.015, 0.06, 0.038) : hue < 0.6 ? vec3(0.15, 0.072, 0.03) : hue < 0.72 ? vec3(0.02, 0.021, 0.023) : hue < 0.82 ? vec3(0.055, 0.13, 0.15) : hue < 0.91 ? vec3(0.52, 0.51, 0.47) : vec3(0.36, 0.2, 0.03);
            bars = 1.0;
            if (glassy) { frame = hue < 0.5 ? vec3(0.035, 0.037, 0.04) : vec3(0.3, 0.31, 0.32); bars = 1.0 - fBox(vec2(x, up - 1.06), vec2(w - 0.075, 0.9), kFw); }
            else if (kMake < ${f2(DOOR.makes[0])}) {
              bars = 1.0 - fBox(vec2(x, up - 1.42), vec2(w - 0.13, 0.46), kFw); vec2 z = vec2(x, up - 0.5), h = vec2(w - 0.13, 0.26);
              ln = fBox(z, h, kFw); sh = fBox(z, h - 0.03, kFw);
            } else if (kMake < ${f2(DOOR.makes[1])}) {
              float row = up < 0.82 ? 0.0 : up < 1.6 ? 1.0 : 2.0; vec2 h = vec2(w * 0.5 - 0.085, row < 0.5 ? ${f2(DOOR.panels[0][1])} : row < 1.5 ? ${f2(DOOR.panels[1][1])} : ${f2(DOOR.panels[2][1])}), z = vec2(abs(x) - w * 0.5 + 0.02, up - (row < 0.5 ? ${f2(DOOR.panels[0][0])} : row < 1.5 ? ${f2(DOOR.panels[1][0])} : ${f2(DOOR.panels[2][0])}));
              ln = fBox(z, h, kFw); sh = fBox(z, h - 0.028, kFw); if (row > 1.5 && kR3 < 0.45) bars = 1.0 - sh;
            } else if (kMake < ${f2(DOOR.makes[2])}) {
              frame *= 1.0 - 0.55 * clamp(0.5 - (abs(fract((x + w) / 0.115) - 0.5) * 0.115 - 0.004) / kFw.x, 0.0, 1.0) * min(1.0, 0.009 / kFw.x); bars = 1.0 - fBox(vec2(x, up - 1.58), vec2(0.13, 0.15), kFw);
            } else bars = 1.0 - fBox(vec2(side + w * 0.28, up - 1.12), vec2(0.065, 0.72), kFw);
            frame *= (1.0 - 0.5 * (ln - sh)) * (0.93 + 0.14 * kWea); frame *= 1.0 - 0.7 * clamp(0.5 - (abs(two ? q.x : 1.0) - 0.006) / kFw.x, 0.0, 1.0) * min(1.0, 0.012 / kFw.x);
            float brass = step(0.45, kR2); vec3 metal = brass > 0.5 ? vec3(0.5, 0.35, 0.11) : vec3(0.42, 0.43, 0.44);
            float hd = max(fBox(vec2(side - w + 0.075, up - ${f2(DOOR.handle)}), vec2(0.02, 0.085), kFw), fBox(vec2(side - w + 0.12, up - 1.05), vec2(0.06, 0.011), kFw)); if (glassy) hd = fBox(vec2(side - w + 0.1, up - 1.1), vec2(0.015, 0.3), kFw);
            if (kMake > ${f2(DOOR.makes[0])} && kMake < ${f2(DOOR.makes[1])}) hd = max(hd, fBox(vec2(x, up - ${f2(DOOR.slot)}), vec2(0.12, 0.022), kFw));      // (the letters go in there)
            frame = mix(frame, metal, hd); bars = max(bars, hd);
            float jamb = 1.0 - fBox(vec2(q.x, up - ${f2(DOOR.leaf / 2)}), vec2(kO.x - ${f2(DOOR.jamb)}, ${f2(DOOR.leaf / 2)}), kFw), top = fBox(vec2(q.x, up - ${f2(DOOR.light[0])}), vec2(kO.x - ${f2(DOOR.jamb)}, ${f2(DOOR.light[1])}), kFw) * step(0.2, fract(kSeed * 5.9));      // the frame it hangs in, and the light over it
            if (two) top *= 1.0 - clamp(0.5 - (abs(q.x) - 0.02) / kFw.x, 0.0, 1.0);
            frame = mix(frame, glassy ? frame : kTrim, jamb); bars = mix(bars, 1.0 - top, jamb); if (up < 0.035) { frame = vec3(0.2, 0.19, 0.175); bars = 1.0; }
            if (kGate) {                                                   // two leaves with three panels each, glass with bars like a fan over them
              float leafy = kO.y * 2.0 - ${f2(GATE.fan)}, up = q.y + kO.y, w = kO.x * 0.5, x = abs(q.x) - w, a = atan(q.x, max(up - leafy, 0.01)); vec2 pw = vec2(w - 0.13, 0.0);
              frame = kR2 < 0.3 ? vec3(0.10, 0.045, 0.018) : kR2 < 0.5 ? vec3(0.018, 0.05, 0.032) : kR2 < 0.68 ? vec3(0.02, 0.045, 0.085) : kR2 < 0.85 ? vec3(0.17, 0.085, 0.035) : vec3(0.13, 0.016, 0.016);
              if (up > leafy) { vec2 f = vec2(q.x, up - leafy); float r = length(f * vec2(0.62, 1.0)); bars = max(clamp(0.5 - (f.y - 0.06) / kFw.y, 0.0, 1.0), max(1.0 - fBox(q, kO - 0.06, kFw), max(clamp(0.5 - (abs(fract(a / 0.52 + 0.5) - 0.5) * 0.52 * length(f) - 0.013) / kFw.x, 0.0, 1.0) * step(0.2, r), clamp(0.5 - (abs(r - 0.2) - 0.014) / kFw.x, 0.0, 1.0)))); }
              else {
                bars = 1.0; vec2 lo = vec2(x, up - 0.42), mi = vec2(x, up - 0.5 * (0.78 + leafy) + 0.06), z = up < 0.75 ? lo : mi, h = vec2(w - 0.13, up < 0.75 ? 0.24 : 0.5 * (leafy - 0.78) - 0.12); float pan = fBox(z, h, kFw), in2 = fBox(z, h - 0.035, kFw), mid = fBox(z, h - 0.1, kFw);
                frame *= (1.0 - 0.5 * (pan - in2)) * (1.0 + 0.3 * (in2 - mid)) * (0.9 + 0.2 * kWea); frame *= 1.0 - 0.75 * clamp(0.5 - (abs(q.x) - 0.008) / kFw.x, 0.0, 1.0) * min(1.0, 0.016 / kFw.x);
                frame = mix(frame, vec3(0.62, 0.45, 0.16), fBox(vec2(abs(q.x) - 0.1, up - 1.08), vec2(0.028, 0.075), kFw));
              }
            }
            if (kBack && vFw.w <= 0.9) {                                   // the back of anything but a home: sheet steel, now and then a pane with wire in it, a kick plate, a lever
              float s = kSeed < 0.5 ? -1.0 : 1.0; bars = kR1 < 0.4 ? 1.0 - fBox(q - vec2(-0.12 * s, 0.5), vec2(0.11, 0.24), kFw) : 1.0;
              frame = (kR2 < 0.35 ? vec3(0.17, 0.18, 0.185) : kR2 < 0.55 ? vec3(0.075, 0.115, 0.10) : kR2 < 0.75 ? vec3(0.17, 0.055, 0.04) : kR2 < 0.9 ? vec3(0.07, 0.10, 0.15) : vec3(0.36, 0.34, 0.29)) * (0.88 + 0.24 * kWea);
              frame = mix(frame, vec3(0.30, 0.305, 0.31), fBox(q + vec2(0.0, 0.92), vec2(0.42, 0.12), kFw)); frame *= 1.0 - 0.45 * (1.0 - fBox(q, kO - vec2(0.045, 0.03), kFw));
              frame = mix(frame, vec3(0.46), max(fBox(q - vec2(0.36 * s, -0.06), vec2(0.02, 0.09), kFw), fBox(q - vec2(0.31 * s, -0.02), vec2(0.065, 0.014), kFw)));
            }
          }
          vec2 rq = q + vec2(kP.x - kQ.x, kCy); if (kDoor > 0.5) rq.x = q.x;
          vec3 room = vec3(0.46, 0.42, 0.36); float kIndoors = kShop > 0.5 || kLobby ? 1.0 : smoothstep(16.0, 24.0, kPx); if (kIndoors * seen * (1.0 - bars) > 0.0) room = mix(room, fRoom(clamp(rq, -kSz * 0.5, kSz * 0.5) + vec2(kLobby ? (kCell.x - vFa.w) * kSz.x : 0.0, 0.0), kS, vec2(kLobby ? 1e4 : kSz.x * 0.5, kSz.y * 0.5), kShop > 0.5 ? 5.0 : kLobby ? 7.0 : 3.6, kLobby ? kSeed : kR1, kLobby ? 3.0 : kShop * (kSells > 0.5 && kSells < 3.5 || kSells > 7.5 ? 2.0 : 1.0)), kIndoors);
          float kDay = 0.17;
          #ifdef FACADE_LITE
          const float kFrom = 48.0;
          #else
          const float kFrom = 26.0;
          #endif
          // (near enough to make them out; on Low that is a few steps away)
          if (kShop > 0.5 && kPx > kFrom && seen * (1.0 - bars) > 0.0) { vec4 st = fStock(room, rq + vec2(0.0, kSz.y * 0.5), kS, kSz.x * 0.5, kR1, kSells, kFw); float k = smoothstep(kFrom, kFrom * 2.3, kPx); room = mix(room, st.rgb, k); kDay = 0.17 + 0.34 * st.a * k; }
          in3 = room * (kShop > 0.5 ? kDay : kLobby ? 0.3 : 0.075); em = room * kWarm * kLit * uGlow * (kShop > 0.5 ? 0.85 : 1.15) + kShop * room * 0.045; gl = 1.0;
          if (kShop < 0.5 && kDoor < 0.5 && !kLobby) {                     // blinds part way down, or curtains drawn back
            vec2 b = q + kS * 0.07; float cover = 0.0; vec3 cl = mix(vec3(0.78, 0.74, 0.65), vec3(0.62, 0.64, 0.66), step(0.5, kR1));
            if (kR3 < (kKind == 1.0 ? 0.3 : 0.42)) { cover = clamp(0.5 + (b.y - kO.y * (0.9 - 2.0 * fract(kR3 * 23.0) * 0.8)) / kFw.y, 0.0, 1.0); cl *= 0.86 + 0.14 * smoothstep(0.2, 0.5, abs(fract(b.y * 14.0) - 0.5)) * step(kFw.y, 0.04); }
            else if (kR3 < 0.72 && kKind == 0.0) { cover = clamp(0.5 + (abs(b.x) - kO.x * (0.45 + 0.4 * fract(kR3 * 17.0))) / kFw.x, 0.0, 1.0); cl *= 0.72 + 0.28 * sin(b.x * 46.0) * step(kFw.x, 0.05); cl = mix(cl, cl * vec3(0.8, 0.45, 0.35), step(0.8, kR2)); }
            in3 = mix(in3, cl * 0.36, cover); em = mix(em, cl * kWarm * kLit * uGlow * 0.75, cover);
          }
          in3 += kTint * (kKind == 1.0 ? 0.55 : 0.12);
          in3 *= 1.0 - 0.55 * smoothstep(0.35, 0.0, kO.y - kQ.y) * step(kKind, 0.5);         // shade under the lintel
          in3 = mix(in3, frame, bars); em *= 1.0 - bars; gl *= 1.0 - bars;
          bool kGrille = kGround && kCell.y < 0.5 && kKind == 0.0 && kShop < 0.5 && !kLobby && fract(kSeed * 7.7) < uBars;      // (against burglars: the whole window)
          if (kDoor < 0.5 && (kGrille || vFx.y > 2.5 && kLedge < 0.5 && kKind == 0.0 && (kCell.y > 0.5 || !kGround) && !kShort)) {      // a window down to the floor has an iron rail before it: bars, a hand rail, a foot rail
            float y = kQ.y + kO.y, gx = abs(fract(kQ.x / ${f2(GUARD.gap)}) - 0.5) * ${f2(GUARD.gap)}, up = kGrille ? 1.0 : clamp((${f2(GUARD.h)} - y) / kFw.y + 0.5, 0.0, 1.0);
            float iron = up * max(clamp((0.008 - gx) / kFw.x + 0.5, 0.0, 1.0) * min(1.0, 0.016 / kFw.x), max(clamp((0.02 - abs(y - ${f2(GUARD.h - 0.02)})) / kFw.y + 0.5, 0.0, 1.0), clamp((0.014 - min(abs(y - 0.1), abs(y - ${f2(GUARD.h - 0.2)}))) / kFw.y + 0.5, 0.0, 1.0)) * min(1.0, 0.03 / kFw.y));
            in3 = mix(in3, kGrille && fract(kSeed * 3.1) < 0.45 ? vec3(0.42, 0.41, 0.38) : vec3(0.022, 0.024, 0.026), iron); em *= 1.0 - iron; gl *= 1.0 - iron;
          }
        }
        kC = mix(kC, mix(rev, in3, seen), open_); kG = mix(kG, em * seen, open_); kGl = gl * seen * open_; kBump *= 1.0 - open_; kRough = mix(kRough, 0.6, open_ * (1.0 - step(0.5, kRoll)));
      }
    }
    if (kKind != 2.0 || kNear > 0.0) {
      vec3 farC = kRoll > 0.5 || kO.x < 0.01 ? kC : mix(kCol, kTint * 0.9 + 0.012, kShare);
      if (kShutR > 0.5) { farC = mix(kCol, kTint * 0.9 + 0.012, kShare * (1.0 - kShutC)); farC += (kLeaf * 0.8 - kCol) * kShare * (kShutC + (1.0 - kShutC) * 0.96); kShare *= 1.0 - kShutC; }
      kCol = mix(farC, kC, kNear); kGlow = mix(kFarGlow, kG, kNear); kGlass = mix(kShare, kGl, kNear);
    } else { kCol = mix(kCol, vec3(0.05), kShare); kGlow = kFarGlow; kGlass = kShare; }
    // the lamp beside a front door, and after dark its light on the wall round it
    if (kGround && kKind == 0.0 && vFa.w < 252.5 && kM.y < 5.4) {
      vec2 q = vec2(kM.x - (vFa.w + 0.5) * kSz.x, kM.y - ${f2(PORCH.up)} - kStep); q.x -= (kSeed < 0.5 ? -1.0 : 1.0) * (kCut > 1.5 && kCut < 2.5 && !kBack ? min(${f2(GATE.half)}, kSz.x * 0.5 - ${f2(GATE.side)}) + ${f2(GATE.band + 0.16)} : (kBack || kLedge > 0.5 && vFw.w > 0.9 ? 0.5 : 0.85) + ${f2(PORCH.off)});
      float d = dot(q, q);
      if (d < (uGlow > 0.01 ? ${f2(PORCH.reach * PORCH.reach)} : 0.05)) {        // (by day only the lamp itself)
        d = sqrt(d);
        float lit = uGlow * step(fract(kSeed * 17.3), ${f2(PORCH.on)}), pane = fBox(q, vec2(0.055, 0.09), kFw), lamp = fBox(q - vec2(0.0, 0.02), vec2(0.085, 0.15), kFw);
        kCol = mix(mix(kCol, vec3(0.02), lamp), vec3(0.55, 0.52, 0.44), pane); kGlass *= 1.0 - lamp;
        kGlow += vec3(1.0, 0.66, 0.34) * lit * (pane * 2.2 + (1.0 - lamp) * kCol * 1.5 * smoothstep(${f2(PORCH.reach)}, 0.4, d) / (1.0 + 2.6 * d * d));
      }
    }
  }
  // the back wall: a downpipe from the roof between two bays, and by the door the meter on its pipe out of the ground
  if (kBack) {
    float s = kSeed < 0.5 ? -1.0 : 1.0, x = kM.x - (vFa.w + 0.5 + 0.5 * s) * kSz.x;
    if (abs(x) < 0.3 + kFw.x) {
      float pipe = fBox(vec2(x, 0.0), vec2(${f2(BACK.pipe)}, 9.0), kFw), r = clamp(x / ${f2(BACK.pipe)}, -1.0, 1.0), clip = fBox(vec2(x, (fract(kM.y / 1.9) - 0.5) * 1.9), vec2(0.085, 0.022), kFw);
      pipe *= min(1.0, 0.16 / kFw.x); clip *= min(1.0, 0.09 / kFw.x);      // (thinner than a pixel: fainter, not wider)
      kCol *= 1.0 - 0.34 * fBox(vec2(x - 0.075, 0.0), vec2(0.05, 9.0), kFw + 0.03);
      kCol = mix(kCol, mix(vFc.rgb * 0.7, vec3(0.20, 0.205, 0.21), 0.6) * (0.6 + 0.55 * sqrt(1.0 - r * r * 0.96)) * (1.0 - 0.25 * clip), max(pipe, clip)); kGlass *= 1.0 - pipe; kGlow *= 1.0 - pipe; kBump *= 1.0 - pipe; kRough = mix(kRough, 0.55, pipe);
    }
    vec2 m = vec2(kM.x - (vFa.w + 0.5) * kSz.x + s * ${f2(BACK.meter)}, kM.y);
    if (kGround && abs(m.x) < 0.4 && m.y < 1.6) {
      float box = fBox(m - vec2(0.0, 1.02), vec2(0.15, 0.17), kFw), riser = max(fBox(m - vec2(-0.08, 0.42), vec2(0.02, 0.44), kFw), fBox(m - vec2(0.09, 1.3), vec2(0.018, 0.12), kFw)), top = fBox(m - vec2(0.0, 1.21), vec2(0.11, 0.03), kFw), on = max(max(box, riser), top);
      kCol *= 1.0 - 0.3 * fBox(m - vec2(0.05, 0.97), vec2(0.16, 0.19), kFw + 0.05); vec3 c = vec3(0.33, 0.34, 0.335) * (0.9 + 0.25 * smoothstep(0.85, 1.2, m.y));
      c = mix(c, vec3(0.05), fBox(m - vec2(0.0, 1.07), vec2(0.085, 0.045), kFw)); c = mix(c, vec3(0.6), fBox(vec2((fract(m.x / 0.034) - 0.5) * 0.034, m.y - 1.07), vec2(0.009, 0.026), kFw) * fBox(m - vec2(0.0, 1.07), vec2(0.075, 0.04), kFw));
      kCol = mix(kCol, c, on); kGlass *= 1.0 - on; kBump *= 1.0 - on; kRough = mix(kRough, 0.5, on);
    }
  }
  diffuseColor.rgb = kCol;`;
const FRAG_SPEC = `#include <lights_physical_fragment>
  // glass gives back the sky, more so the flatter you look along it, and below its roofs the other side of the street:
  // walls with windows of their own, in the sun when this side is in the shade. No two panes hang quite true
  float kSees = 1.0;
  if (kGlass > 0.003) { vec2 kHalf = floor((vFuv - kCell) * 2.0); if (kKind == 0.0 && fract(vFx.w) > 0.0) kHalf = vec2(vFx.w > 3.5 ? kHalf.x : 0.0, step(0.5 + (4.0 * fract(vFx.w) - 1.0) * vFw.y / vFb.y, vFuv.y - kCell.y));      // (a leaf is one pane, the light over it another)
    vec3 kN3 = vec3(-vFt.y, 0.0, vFt.x); kN3 *= -sign(dot(vFv, kN3)); vec3 kV3 = normalize(vFv);
    float kFr = pow(1.0 - clamp(-dot(kV3, kN3), 0.0, 1.0), 5.0);
    #ifdef FACADE_LITE
    // (each sash hangs a little out of true: one shows the sky, the one beside it a roof across the street)
    float kHang = fH(kCell + kHalf * 0.5 + kSeed * 37.0) - 0.5; vec3 kR = reflect(kV3, kN3); bool kSheer = kKind == 1.0 && !kLobby; kHang *= kSheer ? 0.0 : 1.0 - smoothstep(0.10, 0.30, max(kFw.x, kFw.y));      // (not where a pane is a speck)
    kR.y += kHang * 0.09;
    float kAz = atan(kR.z, kR.x) * 7.0 + kHang * 0.3, kRoofs = 0.10 + 0.22 * fH(vec2(floor(kAz), 5.0));
    float kSky = mix(kSheer ? 0.22 : 0.30, 1.0, smoothstep(kRoofs - 0.02, kRoofs + 0.02, kR.y)), kGive = 1.0;
    #else
    vec2 kPane = kCell + kHalf * 0.5 + kSeed * 37.0, kHang = (fract(fH(kPane) * vec2(1.0, 57.0)) - 0.5) * (kKind == 0.0 ? 0.014 : kKind == 1.0 && !kLobby ? 0.01 : 0.004) + vec2(0.0018, 0.0014) * sin(kM.yx * vec2(1.9, 2.6) + kSeed * 40.0);
    vec3 kNg = normalize(kN3 + vec3(vFt.x * kHang.x, kHang.y, vFt.y * kHang.x)), kR = reflect(kV3, kNg);
    float kWide = ${f2(GLASS_STREET)} + 8.0 * fract(kSeed * 5.7), kGo = kWide / max(dot(kR, kN3), 0.04); vec2 kHit = vec2(kM.x + dot(kR.xz, vFt.xy) * kGo, kM.y + kR.y * kGo);
    float kLot = kHit.x / 13.0 + kSeed * 19.0, kNo = fH(vec2(floor(kLot), 3.0 + floor(kSeed * 50.0))), kTop = kKind == 1.0 ? 14.0 + 34.0 * kNo : 7.0 + 3.4 * floor(kNo * 4.0);
    float kSoft = kGo * 0.004 + 0.05, kOver = smoothstep(kTop - kSoft, kTop + kSoft, kHit.y), kSky = mix(0.12, 1.0, kOver), kGive = ${f2(GLASS_GIVES)};
    vec3 kIn = vec3(0.0);
    if (kOver < 1.0) {
    vec3 kOpp = kNo < 0.3 ? vec3(0.36, 0.17, 0.11) : kNo < 0.6 ? vec3(0.52, 0.46, 0.37) : kNo < 0.8 ? vec3(0.42, 0.42, 0.41) : vec3(0.30, 0.20, 0.13);
      vec2 kFl = vec2(kHit.x / 2.9, kHit.y / 3.4), kPx2 = kFw * vec2(2.2 * max(1.0, 1.0 / max(-dot(kV3, kN3), 0.05)) / 2.9, 2.2 / 3.4), kWn = abs(fract(kFl) - vec2(0.5, 0.55)) - vec2(0.21, 0.27);
    float kHole = clamp(0.5 - kWn.x / max(kPx2.x, 0.02), 0.0, 1.0) * clamp(0.5 - kWn.y / max(kPx2.y, 0.02), 0.0, 1.0) * step(kHit.y, kTop - 0.7); kHole = mix(kHole, 0.23, smoothstep(0.3, 0.9, max(kPx2.x, kPx2.y)));
    kOpp = mix(kOpp, vec3(0.05, 0.06, 0.07), kHole); if (kHit.y < 0.0) kOpp = vec3(0.22);
    if (uGlow > 0.01) kIn = vec3(1.0, 0.72, 0.42) * uGlow * kHole * step(0.6, fH(floor(kFl) + 11.0)) * 0.5;
    vec3 kSun = vec3(0.0);
    #if NUM_DIR_LIGHTS > 0
      vec3 kTo = (vec4(directionalLights[0].direction, 0.0) * viewMatrix).xyz; float kFace = max(-dot(kTo, kN3), 0.0);
      kSun = directionalLights[0].color * kFace * smoothstep(-1.5, 1.5, kHit.y - 10.0 + kWide * kTo.y / max(kFace, 0.05)) * 0.3183;
    #endif
    #ifdef USE_FOG
      kIn += kOpp * (kSun + fogColor * 0.42);
    #endif
    }
    #endif
    vec3 kF0 = (kKind == 1.0 && !kLobby ? vec3(0.34) + kTintF * 1.6 : vec3(0.10)) * kSky;
    #ifndef FACADE_LITE
      totalEmissiveRadiance += kIn * kGlass * (1.0 - kOver) * (kKind == 1.0 && !kLobby ? vec3(0.24) + kTintF : vec3(0.10)) * (1.0 + 4.0 * kFr);
    #endif
    material.specularColor = mix(material.specularColor, kF0, kGlass); material.specularColorBlended = mix(material.specularColorBlended, kF0, kGlass); material.specularF90 = mix(material.specularF90, kSky, kGlass); kSees = mix(1.0, kGive, kGlass);
    #ifndef USE_ENVMAP
      #ifdef USE_FOG
        #ifdef FACADE_LITE
          // (a window's sky is pale over the roofs and blue higher up; flat along the wall the reveal hides most of a pane. A glass tower is all sky, so it gets the real one, and
          // below the roofs across the street what stands there, about half as bright)
          vec3 kUpon = kSheer ? kSkyAt(max(kR.y, 0.0), dot(kR, uSkySunDir)) * (kF0 / kSky + (1.0 - kF0) * kFr) * (0.24 + 0.20 * kSky) : fogColor * kSky * mix(vec3(0.90, 0.92, 0.95), vec3(0.48, 0.68, 1.06), smoothstep(0.05, 0.7, kR.y)) * (kF0 + (1.0 - kF0) * kFr * 0.3);
          totalEmissiveRadiance += kUpon * kGlass;
        #else
          totalEmissiveRadiance += fogColor * vec3(0.72, 0.86, 1.05) * kGlass * kSky * (kF0 + (1.0 - kF0) * kFr) * 0.3;
        #endif
      #endif
    #endif
  }`;

export function facadeMaterial(doubleSide = false) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, side: doubleSide ? THREE.DoubleSide : THREE.FrontSide });
  mat.userData.glass = true;
  mat.customProgramCacheKey = () => (FACADE_LITE.value ? 'facade-lite' : 'facade');
  mat.onBeforeCompile = (sh) => {
    withNoise(sh);
    sh.uniforms.uGlow = WINDOW_GLOW; sh.uniforms.uBars = WINDOW_BARS; sh.uniforms.uDark = LAMPS.dark; sh.uniforms.uPowTex = LAMPS.tex; sh.uniforms.uPowBox = LAMPS.box; sh.uniforms.uWallTex = { value: wallTexture() }; sh.uniforms.uSigns = SIGN_SHEET; sh.uniforms.uSignGrid = SIGN_GRID; if (!SIGN_STOCK.value) setStock([]); sh.uniforms.uStock = SIGN_STOCK;
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <begin_vertex>', VERT_BODY);
    sh.fragmentShader = (FACADE_LITE.value ? '#define FACADE_LITE\n' : '') + FRAG_HEAD + sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_FUNCS)
      .replace('#include <color_fragment>', FRAG_COLOR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(kRough, 0.06, kGlass);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 kNw = vec3(vFt.x * kBump.x, kBump.y, vFt.y * kBump.x); normal = normalize(normal + mat3(viewMatrix) * kNw * (1.0 - kGlass)); }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += kGlow;')
      // (the soft light that only stands in for the sky's makes no glint, and the sky's picture shows at full)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', '$& if (UNROLLED_LOOP_INDEX > 0) directLight.color *= 1.0 - kGlass;'))
      .replace('#include <lights_fragment_maps>', `reflectedLight.directSpecular *= mix(1.0, kPane, kGlass);
        #include <lights_fragment_maps>
        #if defined(USE_ENVMAP) && defined(RE_IndirectSpecular)
          radiance *= kSees;
        #endif`)
      .replace('#include <lights_physical_fragment>', FRAG_SPEC.replace(/kTintF/g, '(kSeed < 0.3 ? vec3(0.02, 0.06, 0.12) : kSeed < 0.55 ? vec3(0.0, 0.07, 0.07) : kSeed < 0.75 ? vec3(0.12, 0.08, 0.02) : vec3(0.08))'));
    skyFog(sh, 'kGlow');
  };
  return mat;
}
