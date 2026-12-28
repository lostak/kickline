// What a pitched roof is covered with, and in what color: clay tiles round the Mediterranean and in Latin America, slate in Britain, glazed
// tiles in Japan, iron sheets where it is hot, shingles in North America. Every one in the world used to have the same dark shingles.
// The map's word comes first (roof:material, roof:colour), then the region's (climateOf). Pure; roofing.js draws them.
import { colorHash, pick } from './facade.js';

/** The kinds, by the number the shader knows them by */
export const COVER = { shingle: 0, tile: 1, slate: 2, metal: 3 };
// (weathered, not new: a clay roof is brown and pink before it is orange)
const TERRA = ['#a05640', '#94503c', '#ae6248', '#86483a', '#7a5244', '#74483a'], TIN = ['#a3a8a6', '#8f9593', '#b9b8ae', '#7a4038', '#566458', '#53595c', '#8a8f8c', '#9aa19a'], CLAY = ['#a8644a', '#9a5a44', '#b67456', '#8c5240', '#c08466', '#a56e54', '#94604c'], GLAZED = ['#4b5156', '#5b6064', '#3e474d', '#665a50', '#48607a', '#54504e'], SLATE = ['#565b62', '#62666c', '#4a4f57', '#66616a', '#5c6260'], SHINGLE = ['#655f5c', '#5a5450', '#746a60', '#4f4d50', '#6e5f52', '#7d766e'],
  IRON = ['#a3a8a8', '#8f9494', '#b4b4ae', '#8a6450', '#7c5442', '#5c7668', '#547088', '#8c4c40'], CEMENT = ['#9a9890', '#86847c', '#a8a49a', '#77756e'], ZINC = ['#8f979c', '#7e868b', '#9ca2a4'], KAWARA = ['#50565b', '#5d6367', '#454c52', '#5a5854', '#4a5560', '#6a6e70'], FLAT = ['#4b4a49', '#55504a', '#43474c', '#5c5a58', '#4e4640'], THATCH = ['#8d7a58', '#7c6a4c', '#9a8866'], NORTH = ['#3f4447', '#54595c', '#7c4438', '#6d7478', '#4c5f58'];
// region: [[kind, colors, up to which share of the houses]]
export const ROOFED = {
  mixed: [['shingle', SHINGLE, 1]], city: [['shingle', SHINGLE, 1]], brick: [['shingle', SHINGLE, 0.9], ['slate', SLATE, 1]], bayarea: [['shingle', SHINGLE, 1]], cascadia: [['shingle', SHINGLE, 0.94], ['metal', TIN, 1]],
  dry: [['tile', CLAY, 0.42], ['metal', ZINC, 0.55], ['shingle', SHINGLE, 1]],
  med: [['tile', CLAY, 0.97], ['slate', SLATE, 1]], iberia: [['tile', CLAY, 1]], luso: [['tile', CLAY, 1]],
  euro: [['tile', CLAY, 0.6], ['slate', SLATE, 0.85], ['metal', ZINC, 1]], paris: [['slate', SLATE, 0.6], ['tile', CLAY, 0.8], ['metal', ZINC, 1]],
  oldbrick: [['slate', SLATE, 0.5], ['tile', CLAY, 1]], dutch: [['tile', CLAY, 0.75], ['slate', SLATE, 1]], danish: [['tile', CLAY, 0.8], ['slate', SLATE, 1]], london: [['slate', SLATE, 0.8], ['tile', CLAY, 1]],
  asia: [['tile', GLAZED, 0.85], ['metal', ZINC, 1]], japan: [['tile', KAWARA, 0.55], ['slate', FLAT, 0.88], ['metal', ZINC, 1]],
  nordic: [['tile', CLAY, 0.4], ['tile', GLAZED, 0.6], ['metal', NORTH, 1]], africa: [['metal', IRON, 0.72], ['metal', CEMENT, 0.88], ['tile', CLAY, 1]], isles: [['tile', CLAY, 0.92], ['metal', IRON, 1]], bali: [['tile', CLAY, 0.84], ['shingle', THATCH, 1]],
  aus: [['tile', TERRA, 0.5], ['metal', TIN, 0.94], ['slate', SLATE, 1]], nz: [['metal', TIN, 0.82], ['tile', TERRA, 1]],
  tropic: [['tile', CLAY, 0.45], ['metal', CEMENT, 0.7], ['metal', IRON, 1]],
};
const MATERIAL = { roof_tiles: ['tile', CLAY], tile: ['tile', CLAY], tiles: ['tile', CLAY], clay: ['tile', CLAY], slate: ['slate', SLATE], stone: ['slate', SLATE], metal: ['metal', IRON], metal_sheet: ['metal', IRON], tin: ['metal', IRON], zinc: ['metal', ZINC], copper: ['metal', ['#6f9c8a']], eternit: ['metal', CEMENT], asbestos: ['metal', CEMENT], asphalt_shingle: ['shingle', SHINGLE], shingle: ['shingle', SHINGLE], wood: ['shingle', ['#7a6450', '#8a7866']] };
const NAMED = { black: '#3c3c3e', gray: '#77777a', grey: '#77777a', darkgray: '#55575a', darkgrey: '#55575a', slategray: '#5a636c', lightgray: '#a8aaaa', lightgrey: '#a8aaaa', silver: '#a6aaad', white: '#d6d5d0', red: '#96503f', brown: '#7a5745', sienna: '#96593f', maroon: '#6c3a34', orange: '#b8704a', green: '#56705c', blue: '#4c6884', beige: '#c0b294', tan: '#b19a78' };
const lin = (hex) => [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
/** '#rrggbb' of what the map calls a color, or null */
export const colorOf = (s) => { const t = String(s || '').trim().toLowerCase().replace(/[\s_]+/g, ''); if (t in NAMED) return NAMED[t]; if (/^#?[0-9a-f]{6}$/.test(t)) return '#' + t.slice(-6); return /^#[0-9a-f]{3}$/.test(t) ? '#' + [...t.slice(1)].map((c) => c + c).join('') : null; };
/** The roof of building b here: { kind, col: [r, g, b] in light }. cover, roofColor: what the map says of it */
export function coverOf(b, climate) {
  const said = MATERIAL[String(b.cover || '').toLowerCase()], own = colorOf(b.roofColor), at = pick(b.id, 211), here = ROOFED[climate] || ROOFED.mixed, [kind, colors] = said || here.find((r) => at < r[2]) || here[here.length - 1];
  return { kind, col: lin(own || colors[(colorHash(b.id) >>> 7) % colors.length]) };
}
/** layOf's three numbers with the kind put in: the shader takes them apart again */
export const covered = ([c, s, seed], kind) => [c, s, COVER[kind] + 0.02 + 0.96 * seed];
