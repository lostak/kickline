// The towers you know a city by, standing where they really stand: the Burj Khalifa nine kilometers down the coast from
// Dubai's park, the Eiffel Tower over the roofs of Bercy, the Skytree across Tokyo. The map gives a park the houses within a
// mile or so; what rises over them from farther off was missing, and with it the skyline. Each is built from a few turned
// or stacked pieces to its real measures, all in one mesh (landmarkview.js draws it, with the air in front of it).
// Pure; tests/landmarks.accuracy.test.js.
import { sunk } from './hills.js';

export const LAND = {
  reach: 40000,       // m: from farther than this you see none
  least: 0.0065,      // how high it must stand over the horizon (a part of its distance) to be worth drawing
  most: 14,           // at one place
  thin: 0.0005,       // nothing is drawn thinner than that part of its distance: about half a pixel
};

/** The other tall ones round a hand-picked park (data/skylines/, scripts/bake-skylines.mjs): from near to reach m off, least m high at least and that part of their distance; most of them past the wide view's own houses, and close nearer by, where a phone's end sooner */
export const TALL = { near: 800, wide: 1300, reach: 6500, least: 45, rise: 0.0125, most: 200, close: 90 };
/** The hand-picked parks with nothing tall round them: they have no file (scripts/bake-skylines.mjs) */
export const LOW = new Set(['blackpearl', 'canggu', 'cunningham', 'derby', 'encinitas', 'etnies', 'kona', 'lincoln', 'livi', 'taghazout', 'wanaka']);

// what they are made of (linear light): [r, g, b], share of its windows lit at night, floodlight
const M = {
  glass: [[0.2, 0.27, 0.34], 0.5, 0], dark: [[0.055, 0.06, 0.07], 0.5, 0], stone: [[0.5, 0.45, 0.37], 0.45, 0.12], brick: [[0.3, 0.17, 0.11], 0.45, 0], pale: [[0.62, 0.62, 0.6], 0.4, 0], white: [[0.75, 0.75, 0.73], 0.2, 0.35],
  steel: [[0.42, 0.45, 0.48], 0.25, 0], mast: [[0.4, 0.4, 0.4], 0, 0], grey: [[0.36, 0.35, 0.33], 0, 0.12], old: [[0.33, 0.28, 0.21], 0, 0.5], iron: [[0.14, 0.095, 0.06], 0, 1.1], red: [[0.62, 0.09, 0.025], 0, 0.9], gold: [[0.55, 0.36, 0.1], 0.4, 0.5], tan: [[0.4, 0.3, 0.2], 0, 0.15],
  copper: [[0.2, 0.34, 0.28], 0, 0.5], spray: [[0.8, 0.84, 0.88], 0, 1.2],
};

// Pieces: { n: corners all round (4: a block, its r half as wide as it is), at: [x, z], turn, m: material, r: [[height, r or [rx, rz], turn?], ...] from the foot up }
const P = (m, n, r, o = {}) => ({ m, n, r, ...o });
const box = (m, w, d, y0, y1, o) => P(m, 4, [[y0, [w / 2, d / 2]], [y1, [w / 2, d / 2]]], o);
const pin = (y0, y1, r = 1.5, m = 'mast') => P(m, 5, [[y0, r], [y1, r * 0.35]]);
// blocks one on the other, each narrower: [[top, w, d], ...]
const steps = (m, L, o) => L.map(([y, w, d = w], i) => box(m, w, d, i ? L[i - 1][0] : 0, y, o));
const tower = (m, w, d, h, o = {}) => () => [box(m, w, d, 0, h, o), ...(o.pin ? [pin(h, o.pin)] : [])];
const taper = (m, a, b, h, o = {}) => () => [P(m, o.n || 4, [[0, a], [h, b]], o), ...(o.pin ? [pin(h, o.pin)] : [])];
// four legs of iron that meet: the Eiffel Tower and those after it
const lattice = (m, h, foot, H = [0.17, 0.35], bands = null) => () => {
  const k = foot / 62.5, out = []; for (const x of [-1, 1]) for (const z of [-1, 1]) out.push({ m, n: 4, r: [[0, 12.5 * k, 0, x * 50 * k, z * 50 * k], [h * H[0], 8 * k, 0, x * 27 * k, z * 27 * k], [h * H[1], 5.5 * k, 0, x * 13.5 * k, z * 13.5 * k]] });
  out.push(P(m, 4, [[h * H[0] - 0.012 * h, 36 * k], [h * H[0] + 0.012 * h, 37 * k]]), P(m, 4, [[h * H[1] - 0.01 * h, 20 * k], [h * H[1] + 0.012 * h, 21 * k]]));
  const up = [[h * H[1], 18 * k], [h * 0.55, 9 * k], [h * 0.84, 5 * k]]; if (!bands) out.push(P(m, 4, up)); else for (let i = 0; i < 6; i++) { const at = (t) => { const y = h * (H[1] + (0.84 - H[1]) * t), j = y < up[1][0] ? 0 : 1, f = (y - up[j][0]) / (up[j + 1][0] - up[j][0]); return [y, up[j][1] + (up[j + 1][1] - up[j][1]) * f]; }; out.push(P(i % 2 ? bands : m, 4, [at(i / 6), at((i + 1) / 6)])); }
  out.push(P(m, 4, [[h * 0.83, 8 * k], [h * 0.86, 8 * k]]), pin(h * 0.86, h, 2.2, m)); return out;
};
const ball = (m, y, r, n = 10) => P(m, n, [-1, -0.8, -0.4, 0, 0.4, 0.8, 1].map((t) => [y + r * t, Math.max(0.3, r * Math.sqrt(1 - t * t))]));

const SHAPES = {
  // three wings round a core, whose steps go up in a spiral
  burjKhalifa() {
    const out = [P('steel', 6, [[0, 17], [585, 11]]), P('steel', 6, [[585, 8], [700, 4.5], [760, 2.2], [828, 0.8]])];
    for (let i = 0; i < 8; i++) for (let k = 0; k < 3; k++) { const a = (k * 2 * Math.PI) / 3 + 0.3, far = 58 - i * 5.4, top = 95 + (i * 3 + k) * 21; out.push(box('steel', 21 - i * 0.7, far, 0, top, { at: [Math.sin(a) * far / 2, Math.cos(a) * far / 2], turn: a })); }
    return out;
  },
  // a sail between two masts that meet at the back
  burjAlArab() {
    const S = [[0, 1], [0.2, 0.99], [0.4, 0.93], [0.6, 0.8], [0.75, 0.63], [0.9, 0.36], [1, 0.05]].map(([t, w]) => ({ y: 270 * t, p: [[0, -32], [38 * w, 24 * w - 6], [0, 38 * w - 6], [-38 * w, 24 * w - 6]] }));
    return [{ m: 'white', loft: S, at: [0, 0], turn: -0.8 }, { m: 'white', n: 5, turn: -0.8, r: [[0, 4, 0, -34 * 0.7, -32 * 0.7], [321, 1.2, 0, -30 * 0.7, -26 * 0.7]] }, P('white', 10, [[206, 4], [210, 13], [212, 13]], { at: [24, -20] })];
  },
  eiffel: lattice('iron', 330, 62.5), tokyoTower: lattice('red', 333, 47, [0.2, 0.42], 'white'),
  spaceNeedle: () => [P('white', 3, [[0, 20], [60, 9], [115, 5.5], [150, 11]]), P('white', 14, [[148, 9], [156, 21], [160, 20], [168, 9]]), pin(168, 184, 1.6)],
  cnTower: () => [P('grey', 6, [[0, 33], [40, 19], [140, 12], [335, 8]]), P('pale', 14, [[333, 9], [340, 22], [352, 22], [365, 12]]), P('grey', 8, [[365, 6], [446, 5]]), P('pale', 10, [[443, 5], [447, 8.5], [452, 5]]), pin(452, 553, 3)],
  willis() { const H = [[0, 0, 442], [1, 0, 442], [-1, 0, 368], [0, 1, 368], [0, -1, 368], [1, 1, 270], [-1, -1, 270], [-1, 1, 205], [1, -1, 205]]; return [...H.map(([x, z, h]) => box('dark', 23, 23, 0, h, { at: [x * 22.9, z * 22.9] })), P('mast', 5, [[442, 2], [527, 0.8]], { at: [2, 6] }), P('mast', 5, [[442, 2], [520, 0.8]], { at: [22, -4] })]; },
  hancock: () => [P('dark', 4, [[0, [40, 25]], [344, [24, 15]]]), P('mast', 5, [[344, 2], [457, 0.8]], { at: [11, 0] }), P('mast', 5, [[344, 2], [450, 0.8]], { at: [-11, 0] })],
  empireState: () => [...steps('stone', [[25, 129, 57], [90, 78, 50], [260, 62, 41], [300, 52, 34], [320, 40, 27]]), P('steel', 8, [[320, 9], [365, 6], [381, 2]]), pin(381, 443, 1.8)],
  chrysler: () => [...steps('pale', [[65, 60], [120, 46], [215, 33]]), P('steel', 8, [[215, 18], [240, 14], [262, 8], [282, 3.5], [319, 0.5]])],
  // a square that turns by an eighth on its way up
  oneWorldTrade: () => [box('glass', 62, 62, 0, 57), { m: 'glass', loft: [0, 0.25, 0.5, 0.75, 1].map((t) => ({ y: 57 + 360 * t, p: Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4 + Math.PI / 4, r = i % 2 ? 31 * (1 - t) + 31 * t : 43.8 * (1 - t) + 21.9 * t; return [Math.sin(a) * r, Math.cos(a) * r]; }) })) }, pin(417, 541, 2.6)],
  steinway: () => steps('pale', [[190, 18, 24], [280, 18, 19], [350, 18, 13], [405, 18, 8], [435, 18, 3]]),
  shard: () => [P('glass', 7, [[0, 38], [245, 11.5], [306, 2.2]]), P('glass', 4, [[0, 22], [310, 1]], { at: [4, 3], turn: 0.5 })],
  gherkin: () => [P('glass', 14, [[0, 24.5], [35, 27], [70, 28.2], [110, 26], [145, 18], [168, 8.5], [180, 0.6]])],
  canary: () => [box('steel', 54, 54, 0, 205), P('steel', 4, [[205, 27], [235, 0.6]])],
  btTower: () => [P('glass', 12, [[0, 8.5], [108, 8.5]]), P('grey', 12, [[108, 6], [150, 6]]), P('glass', 12, [[150, 10], [170, 10], [177, 6]]), pin(177, 191, 1.2)],
  dome: (h = 111, m = 'stone') => [box(m, h * 0.42, h * 0.9, 0, h * 0.36), P(m, 14, [[h * 0.36, h * 0.17], [h * 0.58, h * 0.16], [h * 0.68, h * 0.14], [h * 0.76, h * 0.075], [h * 0.8, h * 0.03], [h * 0.95, h * 0.018], [h, 0.4]])],
  sagrada() { const out = [box('tan', 45, 90, 0, 45), P('tan', 8, [[45, 14], [110, 9], [150, 4], [172, 0.8]])]; for (const [x, z, h] of [[0, -20, 138], [12, 8, 135], [-12, 8, 135], [12, -8, 135], [-12, -8, 135], [-34, 4, 107], [-34, -4, 107], [-34, 11, 98], [-34, -11, 98], [34, 4, 112], [34, -4, 112], [34, 11, 100], [34, -11, 100]]) out.push(P('tan', 7, [[0, 5], [h * 0.5, 4.4], [h * 0.85, 2.2], [h, 0.5]], { at: [x, z] })); return out; },
  collserola: () => [P('mast', 6, [[0, 2.6], [205, 2.2], [288, 0.8]]), P('steel', 3, [[84, 15], [152, 15]]), ...[0, 1, 2].map((k) => { const a = (k * 2 * Math.PI) / 3; return { m: 'mast', n: 4, r: [[0, 1.2, 0, Math.sin(a) * 60, Math.cos(a) * 60], [84, 1.2, 0, Math.sin(a) * 12, Math.cos(a) * 12]] }; })],
  bullet: (h = 144, r = 19.5) => [P('gold', 14, [[0, r], [h * 0.55, r], [h * 0.75, r * 0.9], [h * 0.9, r * 0.6], [h * 0.98, r * 0.25], [h, 0.5]])],
  skytree: () => [P('white', 3, [[0, 39], [60, 27]]), P('white', 8, [[60, 24], [180, 16], [300, 11.5], [345, 11]]), P('steel', 12, [[340, 12], [350, 25], [375, 21], [378, 9]]), P('white', 8, [[378, 9], [443, 8]]), P('steel', 12, [[440, 9], [446, 14], [458, 12], [462, 6]]), P('white', 6, [[462, 5], [540, 3.6], [634, 1.6]])],
  docomo: () => [...steps('stone', [[130, 56], [165, 44], [195, 32], [215, 20]]), P('stone', 4, [[215, 8], [240, 1]])],
  tocho: () => [box('grey', 100, 42, 0, 150), box('grey', 30, 30, 150, 243, { at: [-34, 0] }), box('grey', 30, 30, 150, 243, { at: [34, 0] })],
  redeemer: () => [box('stone', 8, 8, 0, 8), P('white', 6, [[8, 3.6], [30, 3], [34.5, 2]]), ball('white', 36, 2, 7), box('white', 28, 3, 27.5, 31)],
  sydneyTower: () => [P('gold', 8, [[0, 3.4], [250, 3.4]]), P('gold', 12, [[238, 4], [250, 13], [275, 15], [280, 9]]), pin(280, 309, 1.8)],
  fernsehturm: () => [P('pale', 10, [[0, 16], [25, 8], [120, 6.5], [200, 4.6]]), ball('steel', 216, 16, 14), P('pale', 8, [[232, 3], [250, 3]]), ...[0, 1, 2, 3].map((i) => P(i % 2 ? 'white' : 'red', 5, [[250 + i * 29.5, 2.4 - i * 0.5], [279.5 + i * 29.5, 1.9 - i * 0.5]]))],
  turningTorso: () => [P('white', 5, Array.from({ length: 10 }, (_, i) => [i * 21.1, 16, (i / 9) * 1.571]))],
  shanghaiTower: () => [P('glass', 9, Array.from({ length: 13 }, (_, i) => [i * 52.67, 41 - 22 * Math.pow(i / 12, 0.9), (i / 12) * 2.09]))],
  // a wedge with a gap at the top, the bottle opener
  wfc: () => { const at = (y) => 29 * (1 - 0.72 * Math.max(0, (y - 60) / 432)); return [P('glass', 4, [[0, [29, 29]], [60, [29, 29]], [425, [at(425), 34]]], { turn: 0.78 }), ...[-1, 1].map((s) => ({ m: 'glass', n: 4, turn: 0.78, r: [[425, [at(425), 7], 0, 0, s * 27], [478, [at(478), 7], 0, 0, s * 29]] })), P('glass', 4, [[478, [at(478), 36]], [492, [at(492), 36]]], { turn: 0.78 })]; },
  jinMao: () => [...steps('steel', [[130, 53], [200, 50], [250, 47], [290, 44], [320, 40], [345, 35], [362, 29], [375, 21]], { turn: 0.78 }), P('steel', 6, [[375, 8], [421, 0.6]])],
  orientalPearl: () => [...[0, 1, 2].map((k) => P('pale', 8, [[0, 4.5], [240, 4.5]], { at: [Math.sin(k * 2.094) * 9, Math.cos(k * 2.094) * 9] })), ball('red', 93, 25, 12), ball('red', 272, 22.5, 12), P('pale', 8, [[285, 6], [340, 4]]), ball('red', 342, 8), pin(350, 468, 3)],
  taipei101() { const out = [P('steel', 4, [[0, 31], [113, 22]])]; for (let i = 0; i < 8; i++) out.push(P('steel', 4, [[113 + i * 34, 20], [147 + i * 34, 25.5]])); out.push(box('steel', 28, 28, 385, 415), P('steel', 4, [[415, 9], [449, 7]]), pin(449, 508, 3)); return out; },
  petronas: () => [-1, 1].flatMap((s) => [P('steel', 12, [[0, 23], [245, 22]], { at: [s * 29, 0] }), P('steel', 12, [[245, 19], [310, 18]], { at: [s * 29, 0] }), P('steel', 12, [[310, 14], [345, 12]], { at: [s * 29, 0] }), P('steel', 8, [[345, 8], [380, 4], [452, 0.7]], { at: [s * 29, 0] })]).concat(box('steel', 58, 5, 170, 178)),
  merdeka: () => [P('glass', 6, [[0, 40], [250, 36], [420, 28], [519, 13]]), pin(519, 679, 5)],
  skyTower: () => [P('pale', 8, [[0, 12], [12, 6], [180, 6]]), P('steel', 14, [[178, 6], [188, 17], [205, 16], [222, 8], [228, 5]]), pin(228, 328, 3.2)],
  obelisk: () => [P('white', 4, [[0, 8.4], [152, 5.2], [169, 0.3]])],
  arch() { const out = [], at = (t) => { const x = 91 * (1 - 2 * t), y = 187.3 * (1 - (Math.cosh(3.0022 * x / 91.2) - 1) / (Math.cosh(3.0022 * 91 / 91.2) - 1)); return [x, y]; }; for (let i = 0; i < 18; i++) out.push({ m: 'steel', beam: [at(i / 18), at((i + 1) / 18)], w: 8.2 - 3 * Math.min((i + 0.5) / 9, 2 - (i + 0.5) / 9) }); return out; },
  pyramid: (h = 139, half = 115) => [P('tan', 4, [[0, half], [h, 0.8]])],
  spires: (h = 157) => [box('old', h * 0.55, h * 0.3, 0, h * 0.3, { at: [h * 0.35, 0] }), ...[-1, 1].flatMap((s) => [box('old', h * 0.14, h * 0.14, 0, h * 0.6, { at: [-h * 0.06, s * h * 0.1] }), P('old', 8, [[h * 0.6, h * 0.065], [h, 0.6]], { at: [-h * 0.06, s * h * 0.1] })])],
  tvTower: (h = 540, pod = 0.64, r = 0.055) => [P('pale', 10, [[0, h * r], [h * 0.12, h * r * 0.4], [h * pod, h * r * 0.24]]), P('steel', 12, [[h * pod - h * 0.02, h * 0.018], [h * pod, h * 0.034], [h * pod + h * 0.05, h * 0.032], [h * pod + h * 0.06, h * 0.014]]), pin(h * pod + h * 0.06, h, h * 0.007)],
  atomium() { const out = [], V = []; for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) V.push([a, b, c]); const rot = ([x, y, z]) => { const u = [(x - z) / Math.SQRT2, (x - 2 * y + z) / Math.sqrt(6), (x + y + z) / Math.sqrt(3)]; return [u[0] * 24, 51 + u[2] * 24, u[1] * 24]; }; for (const v of [...V, [0, 0, 0]]) { const [x, y, z] = rot(v); out.push({ ...ball('steel', y, 9, 8), at: [x, z] }); } out.push(P('steel', 6, [[0, 1.7], [93, 1.7]])); return out; },
  kingdom: () => [box('glass', 64, 34, 0, 180), ...[-1, 1].map((s) => ({ m: 'glass', n: 4, r: [[180, [13, 16], 0, s * 19, 0], [302, [4, 14], 0, s * 27, 0]] })), box('glass', 62, 28, 290, 302)],
};

// name, latitude, longitude, height (m), its shape: positions and heights as on the map
const T = (name, lat, lon, h, shape) => ({ name, lat, lon, h, shape });
export const LANDMARKS = [
  T('Burj Khalifa', 25.19719, 55.27411, 828, SHAPES.burjKhalifa), T('Burj Al Arab', 25.14122, 55.18526, 321, SHAPES.burjAlArab),
  T('Eiffel Tower', 48.85826, 2.29450, 330, SHAPES.eiffel), T('Tour Montparnasse', 48.84213, 2.32197, 210, tower('dark', 32, 62, 210, { turn: 0.5 })), T('Sacré-Cœur', 48.88671, 2.34309, 83, () => SHAPES.dome(83, 'white')), T('Tour First', 48.88860, 2.25160, 231, tower('glass', 45, 60, 225, { pin: 231 })),
  T('Empire State Building', 40.74844, -73.98566, 443, SHAPES.empireState), T('Chrysler Building', 40.75162, -73.97550, 319, SHAPES.chrysler), T('One World Trade Center', 40.71301, -74.01317, 541, SHAPES.oneWorldTrade), T('432 Park Avenue', 40.76165, -73.97190, 426, tower('pale', 28.5, 28.5, 426)), T('Steinway Tower', 40.76478, -73.97750, 435, SHAPES.steinway), T('Central Park Tower', 40.76637, -73.98090, 472, () => steps('glass', [[95, 60, 50], [300, 40, 32], [472, 32, 28]])), T('One Vanderbilt', 40.75296, -73.97860, 427, taper('glass', 31, 13, 390, { pin: 427 })), T('30 Hudson Yards', 40.75390, -74.00080, 387, taper('glass', 33, 20, 387)),
  T('Space Needle', 47.62051, -122.34930, 184, SHAPES.spaceNeedle), T('Columbia Center', 47.60454, -122.33070, 284, () => steps('dark', [[180, 56, 46], [240, 48, 40], [284, 38, 34]])),
  T('Willis Tower', 41.87888, -87.63592, 527, SHAPES.willis), T('875 North Michigan Avenue', 41.89885, -87.62290, 457, SHAPES.hancock), T('Aon Center', 41.88525, -87.62150, 346, tower('white', 59, 59, 346)), T('Trump International Hotel', 41.88890, -87.62640, 423, () => [...steps('glass', [[70, 70, 48], [130, 60, 42], [220, 50, 38], [357, 40, 32]]), pin(357, 423, 2.2)]), T('St. Regis Chicago', 41.88720, -87.61740, 363, () => [[-29, 363], [0, 290], [29, 220]].map(([x, h]) => P('glass', 4, [[0, 13], [h * 0.25, 16], [h * 0.5, 13], [h * 0.75, 16], [h, 13]], { at: [x, 0] }))),
  T('Salesforce Tower', 37.78977, -122.39690, 326, () => [P('glass', 12, [[0, 27], [180, 26], [260, 22], [305, 16], [326, 12]])]), T('Transamerica Pyramid', 37.79516, -122.40280, 260, taper('white', 24, 1, 260)), T('Sutro Tower', 37.75524, -122.45280, 298, () => [...[0, 1, 2].map((k) => { const a = k * 2.094, x = Math.sin(a), z = Math.cos(a); return { m: 'red', n: 4, r: [[0, 2.5, 0, x * 26, z * 26], [170, 2, 0, x * 10, z * 10], [232, 2, 0, x * 17, z * 17], [298, 1, 0, x * 17, z * 17]] }; }), P('red', 3, [[168, 13], [173, 13]]), P('red', 3, [[228, 19], [233, 19]])]),
  T('US Bank Tower', 34.05104, -118.25430, 310, () => [P('pale', 12, [[0, 28], [190, 28]]), P('pale', 12, [[190, 24], [260, 24]]), P('pale', 12, [[260, 19], [310, 18]])]), T('Wilshire Grand Center', 34.04998, -118.25990, 335, () => [P('glass', 4, [[0, [36, 17]], [270, [32, 15]], [285, [20, 10]]]), pin(285, 335, 2.2)]), T('Aon Center', 34.04900, -118.25670, 262, tower('dark', 48, 38, 262)),
  T('Comcast Technology Center', 39.95480, -75.17040, 342, () => [...steps('glass', [[215, 60, 42], [290, 42, 34], [325, 14, 34]]), pin(325, 342, 2)]), T('Comcast Center', 39.95480, -75.16840, 297, tower('glass', 45, 37, 297)), T('One Liberty Place', 39.95290, -75.16790, 288, () => [box('glass', 45, 45, 0, 200), P('glass', 4, [[200, 22], [245, 5]]), pin(245, 288, 2)]),
  T('JPMorgan Chase Tower', 29.76040, -95.36400, 305, () => [P('steel', 5, [[0, 26], [305, 26]])]), T('Wells Fargo Plaza', 29.75903, -95.36774, 302, tower('glass', 38, 50, 302)), T('Williams Tower', 29.73730, -95.46140, 275, () => [...steps('dark', [[180, 54], [240, 48], [262, 38]]), P('dark', 4, [[262, 14], [275, 2]])]),
  T('Republic Plaza', 39.74340, -104.98850, 218, tower('pale', 38, 45, 218)), T('1801 California', 39.74778, -104.98967, 216, tower('glass', 45, 45, 216)), T('Cash Register', 39.74355, -104.98533, 213, () => [box('brick', 42, 60, 0, 175), P('brick', 10, [[175, 26], [195, 24], [207, 15], [213, 2]])]),
  T('Gateway Arch', 38.62464, -90.18477, 192, SHAPES.arch), T('Washington Monument', 38.88948, -77.03524, 169, SHAPES.obelisk), T('CN Tower', 43.64257, -79.38706, 553, SHAPES.cnTower), T('Montréal Tower', 45.55980, -73.55200, 165, () => [{ m: 'pale', n: 4, r: [[0, [16, 24], 0, -45, 0], [80, [13, 18], 0, -10, 0], [165, [8, 14], 0, 45, 0]] }]),
  T('The Shard', 51.50450, -0.08650, 310, SHAPES.shard), T('22 Bishopsgate', 51.51450, -0.08290, 278, tower('glass', 50, 65, 278)), T('The Gherkin', 51.51447, -0.08032, 180, SHAPES.gherkin), T('The Leadenhall Building', 51.51380, -0.08210, 225, () => [P('glass', 4, [[0, [24, 24]], [225, [24, 4], 0, 0, 18]])]), T('One Canada Square', 51.50495, -0.01950, 235, SHAPES.canary), T('BT Tower', 51.52146, -0.13890, 191, SHAPES.btTower), T('St Paul\'s Cathedral', 51.51377, -0.09840, 111, () => SHAPES.dome(111)), T('Elizabeth Tower', 51.50070, -0.12460, 96, () => [box('old', 12, 12, 0, 62), box('old', 14, 14, 55, 68), P('old', 4, [[68, 7], [80, 3.5], [96, 0.4]])]),
  T('Sagrada Família', 41.40363, 2.17436, 172, SHAPES.sagrada), T('Torre Glòries', 41.40350, 2.18960, 144, () => SHAPES.bullet()), T('Torre de Collserola', 41.41750, 2.11440, 288, SHAPES.collserola), T('W Barcelona', 41.36830, 2.19010, 99, () => [P('glass', 4, [[0, [50, 13]], [70, [42, 12]], [90, [28, 10]], [99, [12, 9]]], { turn: 0.6 })]),
  T('Torre de Cristal', 40.47800, -3.68740, 249, taper('glass', 22, 16, 249)), T('Torre Cepsa', 40.47568, -3.68750, 248, () => [box('steel', 42, 32, 0, 225), box('steel', 6, 34, 225, 248, { at: [-19, 0] }), box('steel', 6, 34, 225, 248, { at: [19, 0] }), box('steel', 44, 34, 243, 248)]), T('Torre PwC', 40.47660, -3.68740, 236, () => [P('glass', 9, [[0, 23], [236, 23]])]), T('Torre Emperador', 40.47930, -3.68740, 224, () => [P('glass', 8, [[0, [28, 18]], [224, [28, 18]]])]), T('Torrespaña', 40.42051, -3.66420, 232, () => SHAPES.tvTower(232, 0.56, 0.05)),
  T('Notre-Dame de la Garde', 43.28400, 5.37120, 60, () => [box('white', 17, 35, 0, 20), box('white', 9, 9, 20, 42, { at: [0, -14] }), P('gold', 6, [[42, 3.5], [58, 1.6], [60, 0.6]], { at: [0, -14] })]), T('Tour CMA CGM', 43.31512, 5.36585, 145, taper('glass', 20, 18, 145)),
  T('Jet d’Eau', 46.20739, 6.15593, 140, () => [P('spray', 6, [[0, 1.2], [60, 2.2], [110, 4.5], [132, 6], [140, 2.5]]), { m: 'spray', n: 5, r: [[138, 3], [118, 7, 0, 9, 3], [70, 8, 0, 17, 6], [25, 6, 0, 22, 8], [0, 3, 0, 24, 9]] }]), T('Cathédrale Saint-Pierre', 46.20105, 6.14865, 64, () => [box('old', 20, 62, 0, 24), box('old', 9, 9, 0, 40, { at: [-11, 16] }), box('old', 9, 9, 0, 40, { at: [11, 16] }), P('copper', 6, [[24, 4], [64, 0.4]])]),
  T('Københavns Rådhus', 55.67570, 12.56950, 106, () => [box('brick', 70, 105, 0, 26), box('brick', 9, 9, 0, 76, { at: [34, -40] }), P('copper', 4, [[76, 5], [106, 0.4]], { at: [34, -40] })]), T('Christiansborg', 55.67600, 12.58010, 106, () => [box('stone', 110, 60, 0, 28), box('stone', 15, 15, 28, 62), P('copper', 8, [[62, 9], [75, 7], [106, 0.4]])]), T('Vor Frelsers Kirke', 55.67280, 12.59420, 90, () => [box('brick', 44, 44, 0, 20), box('brick', 11, 11, 20, 48), P('dark', 8, [[48, 6], [86, 1]]), P('gold', 6, [[86, 1.2], [90, 0.4]])]),
  T('Iowa State Capitol', 41.59110, -93.60370, 84, () => [box('stone', 111, 75, 0, 26), P('stone', 14, [[26, 15], [50, 14]]), P('gold', 14, [[50, 13.5], [60, 11.5], [67, 7], [71, 2.5], [84, 0.5]])]),
  T('Euromast', 51.90540, 4.46660, 185, () => [P('pale', 10, [[0, 4.5], [108, 4.5]]), P('steel', 12, [[90, 6], [96, 13], [104, 13], [107, 5]]), pin(108, 185, 2)]), T('Turning Torso', 55.61330, 12.97620, 190, SHAPES.turningTorso), T('Fernsehturm Berlin', 52.52082, 13.40944, 368, SHAPES.fernsehturm), T('Žižkov Television Tower', 50.08104, 14.45114, 216, () => [...[0, 1, 2].map((k) => P('steel', 6, [[0, 3.2], [k ? 134 : 160, 3.2]], { at: [Math.sin(k * 2.094) * 9, Math.cos(k * 2.094) * 9] })), box('steel', 26, 22, 63, 74), box('steel', 26, 22, 93, 104), pin(134, 216, 3)]), T('Cologne Cathedral', 50.94130, 6.95830, 157, () => SHAPES.spires()), T('Atomium', 50.89493, 4.34153, 102, SHAPES.atomium), T('Ostankino Tower', 55.81970, 37.61170, 540, () => SHAPES.tvTower()), T('Commerzbank Tower', 50.11112, 8.67420, 300, () => [P('pale', 3, [[0, 34], [259, 34]]), pin(259, 300, 2)]), T('Donauturm', 48.24030, 16.41000, 252, () => SHAPES.tvTower(252, 0.6, 0.04)),
  T('Tokyo Skytree', 35.71006, 139.81070, 634, SHAPES.skytree), T('Tokyo Tower', 35.65858, 139.74543, 333, SHAPES.tokyoTower), T('NTT Docomo Yoyogi Building', 35.68440, 139.70320, 240, SHAPES.docomo), T('Tokyo Metropolitan Government Building', 35.68950, 139.69170, 243, SHAPES.tocho), T('Shibuya Scramble Square', 35.65830, 139.70230, 230, tower('glass', 52, 46, 230)), T('Mori JP Tower', 35.66080, 139.74040, 325, () => [P('glass', 8, [[0, 36], [160, 38], [290, 31], [325, 24]])]), T('Carrot Tower', 35.64360, 139.66930, 124, tower('brick', 40, 40, 124)),
  T('Christ the Redeemer', -22.95190, -43.21050, 38, SHAPES.redeemer), T('Edifício Itália', -23.54530, -46.64350, 165, () => [P('brick', 10, [[0, [32, 16]], [165, [32, 16]]])]), T('Farol Santander', -23.54580, -46.63390, 161, () => [...steps('white', [[90, 40], [125, 28], [145, 18]]), pin(145, 161, 1.5)]),
  T('Sydney Tower', -33.87045, 151.20880, 309, SHAPES.sydneyTower), T('Crown Sydney', -33.86207, 151.20102, 271, () => [P('glass', 6, [[0, 32], [120, 28], [220, 20], [271, 13]], { turn: 0.4 })]), T('Eureka Tower', -37.82160, 144.96450, 297, () => [box('glass', 42, 60, 0, 250), box('gold', 34, 40, 250, 297)]), T('Australia 108', -37.82304, 144.96395, 317, () => [P('steel', 8, [[0, 21], [205, 21]]), P('gold', 8, [[205, 23], [235, 25]]), P('steel', 8, [[235, 20], [317, 18]])]), T('Sky Tower', -36.84846, 174.76222, 328, SHAPES.skyTower),
  T('Shanghai Tower', 31.23550, 121.50100, 632, SHAPES.shanghaiTower), T('Shanghai World Financial Center', 31.23470, 121.50280, 492, SHAPES.wfc), T('Jin Mao Tower', 31.23720, 121.50140, 421, SHAPES.jinMao), T('Oriental Pearl Tower', 31.24190, 121.49500, 468, SHAPES.orientalPearl), T('Taipei 101', 25.03364, 121.56450, 508, SHAPES.taipei101), T('International Commerce Centre', 22.30340, 114.16010, 484, () => [P('glass', 4, [[0, 36], [30, 31], [430, 29], [484, 27]])]), T('Two International Finance Centre', 22.28500, 114.15920, 412, () => steps('steel', [[230, 57], [330, 50], [380, 42], [412, 32]])), T('Petronas Towers', 3.15785, 101.71170, 452, SHAPES.petronas), T('Merdeka 118', 3.14170, 101.70050, 679, SHAPES.merdeka), T('Lotte World Tower', 37.51255, 127.10255, 555, taper('glass', 35, 7, 555, { n: 8 })), T('Landmark 81', 10.79500, 106.72180, 461, () => [...steps('glass', [[120, 62], [200, 50], [280, 38], [350, 26], [390, 14]]), pin(390, 461, 2.4)]), T('Marina Bay Sands', 1.28370, 103.86070, 207, () => [...[-1, 0, 1].map((k) => box('glass', 24, 62, 0, 190, { at: [k * 95, 0] })), P('pale', 8, [[190, [160, 18]], [207, [170, 19]]])]),
  T('Pyramid of Khufu', 29.97915, 31.13420, 139, () => SHAPES.pyramid()), T('Pyramid of Khafre', 29.97610, 31.13080, 136, () => SHAPES.pyramid(136, 107)), T('Cairo Tower', 30.04590, 31.22430, 187, () => [P('tan', 10, [[0, 7.5], [150, 6.5], [160, 9], [166, 7]]), pin(166, 187, 1.6)]), T('Kingdom Centre', 24.71140, 46.67440, 302, SHAPES.kingdom), T('Hillbrow Tower', -26.18730, 28.04910, 269, () => SHAPES.tvTower(269, 0.66, 0.035)), T('Commercial Bank of Ethiopia', 9.01654, 38.75426, 209, () => [P('glass', 8, [[0, 21], [160, 20], [195, 16], [209, 9]])]), T('Gran Torre Costanera', -33.41690, -70.60650, 300, taper('glass', 25, 21, 300)), T('Torre Latinoamericana', 19.43390, -99.14060, 204, () => [...steps('glass', [[50, 34], [120, 26], [160, 20]]), pin(160, 204, 2)]),
  T('Gran Torre Santiago', -33.41693, -70.60679, 300, () => [P('glass', 4, [[0, 25], [200, 24], [262, 20], [300, 14]]), ...[-1, 1].map((k) => box('steel', 2, 30, 262, 300, { at: [k * 13, 0] }))]), T('Torre Entel', -33.44465, -70.65608, 127, () => [P('pale', 6, [[0, 9], [88, 7]]), P('steel', 10, [[84, 8], [90, 12], [106, 12], [110, 6]]), pin(110, 127, 2)]),
  T('Marina Bay Sands', 1.28344, 103.86070, 207, () => [...[-1, 0, 1].map((k) => ({ m: 'glass', n: 4, turn: -0.4, r: [[0, [20, 32], 0, 0, k * 86], [100, [12, 31], 0, 0, k * 84], [193, [10, 30], 0, 0, k * 82]] })), box('white', 38, 340, 194, 207, { turn: -0.4 })]), T('Guoco Tower', 1.27716, 103.84568, 290, tower('glass', 46, 46, 290)),
  T('UOB Plaza One', 1.28547, 103.85028, 280, () => [P('pale', 8, [[0, 24], [150, 24]]), P('pale', 8, [[150, 21], [280, 18]], { turn: 0.39 })]), T('One Raffles Place', 1.28473, 103.85107, 280, () => [P('steel', 3, [[0, 33], [280, 31]])]), T('Republic Plaza Singapore', 1.28300, 103.85092, 280, () => [P('dark', 8, [[0, 25], [90, 25], [110, 21], [200, 21], [220, 17], [280, 15]])]),
];

/** Those you see from a place: [{ ...landmark, x, z, d }], the one that stands highest first. toLocal: geo.js makeFrame; near: how far the map's own houses reach (m); ground(x, z): how high the land is there */
export function inSight(toLocal, near, ground = () => 0) {
  const out = []; for (const q of LANDMARKS) {
    const { x, z } = toLocal(q.lat, q.lon), d = Math.hypot(x, z); if (!(d > near * 1.03 && d < LAND.reach)) continue;
    const y = ground(x, z), up = (y + q.h - sunk(d) - 2) / d; if (up < LAND.least || q.h / d < LAND.least * 0.3) continue; out.push({ ...q, x, z, d, y, up });
  }
  return out.sort((a, b) => b.up - a.up).slice(0, LAND.most);
}

const dice = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
/** What the map's block of a tall building looks like from miles off: glass, stone or concrete, straight up or narrower at the top. b: [x, z, half as wide, half as deep, turn in degrees, height] */
export function blockShape(b) {
  const [x, z, w, d, , h] = b, k = dice(x, z), m = h > 130 ? (k < 0.55 ? 'glass' : k < 0.7 ? 'dark' : k < 0.85 ? 'pale' : 'stone') : k < 0.22 ? 'glass' : k < 0.5 ? 'pale' : k < 0.72 ? 'stone' : k < 0.88 ? 'brick' : 'grey', q = dice(z, x), box2 = (a, y0, y1) => P(m, 4, [[y0, [w * a, d * a]], [y1, [w * a, d * a]]]);
  return () => (q < 0.45 || h < 70 ? [box2(1, 0, h)] : q < 0.8 ? [box2(1, 0, h * 0.93), box2(0.62, h * 0.93, h)] : [box2(1, 0, h * 0.72), box2(0.78, h * 0.72, h)]);
}
/** The same list as inSight's, of the blocks round a hand-picked park (its file's), seen from a place in or near it. from: { lat, lon } of the park */
export function tallInSight(blocks, from, toLocal, rot, near, ground = () => 0) {
  const o = toLocal(from.lat, from.lon), c = Math.cos(rot), s = Math.sin(rot), out = [];
  for (const b of blocks) { const x = o.x + b[0] * c + b[1] * s, z = o.z - b[0] * s + b[1] * c, d = Math.hypot(x, z), h = b[5], y = ground(x, z); if (d < near * 1.03 || (y + h - sunk(d)) / d < TALL.rise * 0.8) continue; out.push({ name: '', h, x, z, d, y, up: (y + h) / d, turn: (b[4] * Math.PI) / 180, shape: blockShape(b) }); }
  return out;
}
/** One landmark as flat faces: { pos, nor, col, lit: share of windows lit, floodlight, whether it has a name } added to out, in m, x and z from the middle of the park; rot: the park's own turn (geo.js) */
export function raise(q, rot = 0, out = { pos: [], nor: [], col: [], lit: [], idx: [] }) {
  const thin = q.d * LAND.thin, cr = Math.cos(rot), sr = Math.sin(rot), foot = q.y - 6;
  const quad = (b, a, d, c, m) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], w = [c[0] - b[0], c[1] - b[1], c[2] - b[2]], X = (p, r) => [p[1] * r[2] - p[2] * r[1], p[2] * r[0] - p[0] * r[2], p[0] * r[1] - p[1] * r[0]];
    let n = X(u, v), l = Math.hypot(...n); if (l < 1e-6) { n = X(u, w); l = Math.hypot(...n); } if (l < 1e-6) return; const o = out.pos.length / 3, [col, win, flood] = M[m];
    for (const p of [a, b, c, d]) { const x = p[0] * cr + p[2] * sr, z = -p[0] * sr + p[2] * cr; out.pos.push(q.x + x, foot + p[1], q.z + z); out.nor.push((n[0] * cr + n[2] * sr) / l, n[1] / l, (-n[0] * sr + n[2] * cr) / l); out.col.push(...col); out.lit.push(win, flood, q.name ? 1 : 0); }
    out.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  for (const s0 of q.shape()) {
    const s = q.turn ? { ...s0, turn: q.turn } : s0;
    if (s.beam) { const [[x0, y0], [x1, y1]] = s.beam, w = s.w, l = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l, ny = (x1 - x0) / l, C = [[nx * w, ny * w, w], [nx * w, ny * w, -w], [-nx * w, -ny * w, -w], [-nx * w, -ny * w, w]]; for (let i = 0; i < 4; i++) { const a = C[i], b = C[(i + 1) % 4]; const low = (y) => (y > 0 ? y + 6 : 0); quad([x0 + b[0], low(y0 + b[1]), b[2]], [x0 + a[0], low(y0 + a[1]), a[2]], [x1 + a[0], low(y1 + a[1]), a[2]], [x1 + b[0], low(y1 + b[1]), b[2]], s.m); } continue; }
    const [ax, az] = s.at || [0, 0], turn = s.turn || 0, fat = (r) => Math.max(r, thin), rings = s.loft ? s.loft.map(({ y, p }) => ({ y, p: p.map(([x, z]) => [x, z]) })) : s.r.map(([y, r, t = 0, cx = 0, cz = 0]) => {
      const [rx, rz] = Array.isArray(r) ? r : [r, r], p = []; if (s.n === 4) for (const [i, j] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) p.push([i * fat(rx), j * fat(rz)]); else for (let i = 0; i < s.n; i++) { const a = (-i / s.n) * 2 * Math.PI; p.push([Math.sin(a) * fat(rx), Math.cos(a) * fat(rz)]); }
      return { y, p: p.map(([x, z]) => [x * Math.cos(t) + z * Math.sin(t) + cx, -x * Math.sin(t) + z * Math.cos(t) + cz]) };
    });
    for (const R of rings)      // (all the same way round, so that every wall faces out)
      { let a = 0; for (let i = 0, j = R.p.length - 1; i < R.p.length; j = i++) a += R.p[j][0] * R.p[i][1] - R.p[i][0] * R.p[j][1]; if (a > 0) R.p.reverse(); }
    const c = Math.cos(turn), sn = Math.sin(turn), at = (R, i) => { const [x, z] = R.p[i % R.p.length]; return [ax + x * c + z * sn, R.y > 0 ? R.y + 6 : 0, az - x * sn + z * c]; };
    for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < rings[k].p.length; i++) quad(at(rings[k], i + 1), at(rings[k], i), at(rings[k + 1], i), at(rings[k + 1], i + 1), s.m);
    const R = rings[rings.length - 1], n = R.p.length, mid = [0, R.y + 6, 0]; for (let i = 0; i < n; i++) { const a = at(R, i); mid[0] += a[0] / n; mid[2] += a[2] / n; } for (let i = 0; i < n; i++) quad(at(R, i + 1), at(R, i), mid, mid, s.m);
  }
  return out;
}
/** All of them in one, or null. lamps: the red lights on their tips, for after dark */
export function skylineOf(L, rot = 0) { if (!L.length) return null; const out = { pos: [], nor: [], col: [], lit: [], idx: [], lamps: [] }; for (const q of L) { raise(q, rot, out); if (q.h > 100) out.lamps.push([q.x, q.y + q.h, q.z, q.d]); } return out; }
