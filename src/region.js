// What buildings are like around here: which part of the world a park is in (climateOf), and for each part the colours,
// walls, windows and balconies its streets are known for. Broad boxes on a map and a fair guess: a building whose
// map data says its color keeps it. Used by facade.js (walls), trim.js (what hangs on them) and render.js.
//   dry      stucco in light colors: US Southwest, Mexico, the Middle East, North Africa
//   aus      Australia: red, brown and cream brick, boards, roofs of terracotta and of iron sheets, verandas with iron lace, awnings over the sidewalk
//   nz       New Zealand: as aus, and most houses of white boards under iron
//   med      Mediterranean Europe: painted plaster, tall windows with shutters, iron balconies, tiled roofs
//   iberia   Spain: as med, a little iron balcony at every window of the old blocks, sun blinds of canvas over those of the flats
//   luso     Portugal: as med, and half the fronts are covered in glazed tiles with a pattern
//   euro     the rest of mainland Europe: cream stone and plaster, casement windows, zinc roofs with dormers
//   paris    Paris, Bordeaux, Lyon: cut limestone, tall windows behind iron rails, running balconies, zinc roofs
//   oldbrick Britain and Ireland: brick, sash windows with white bars, chimneys
//   dutch    the Netherlands: as oldbrick, with stepped gables on the narrow houses, and big panes with a light over them
//   danish   Denmark, the south of Sweden, north Germany: brick and warm plaster, windows with a post and a beam in white
//   london   London: yellow stock brick gone gray, white ground floors, public buildings of pale Portland stone
//   brick    US Northeast and Midwest: red and brown brick, fire escapes, air conditioners in the windows
//   japan    Japan: as asia, and its small houses: siding in two colors, a balcony upstairs, dark tiles, a little gable on top of a hipped roof
//   asia     Korea, China: pale tile and concrete, sliding windows, a balcony along every floor
//   nordic   Norway, Sweden, Finland, Iceland: painted boards in deep red, ocher, white and gray-blue; plaster blocks in warm colors, no shutters
//   tropic   Latin America, South Asia, the Caribbean: plaster in strong and faded colors, balconies
//   africa   Africa south of the Sahara: plain and faded plaster, bare cement, roofs of iron sheets
//   isles    Indonesia and Malaysia: white and gray walls and bare brick under big roofs of clay tile
//   bayarea  San Francisco and its bay: painted wood and stucco in light colors, bay windows
//   cascadia Seattle, Portland, Vancouver: craftsman bungalows of shingles and boards in the colors of the woods, wide eaves on brackets, porches on piers of stone
//   mixed    anywhere else; city: the app's own town
const BOXES = [
  ['london', 51.25, 51.72, -0.55, 0.35], ['paris', 48.7, 49.05, 2.1, 2.65], ['paris', 44.7, 45, -0.75, -0.45], ['paris', 45.65, 45.85, 4.7, 5],
  ['luso', 36.9, 42.2, -9.6, -6.6],
  ['iberia', 35.95, 43.85, -9.4, -1.8], ['iberia', 36.5, 42.7, -1.8, 0.7], ['iberia', 40, 42.45, 0.7, 3.4], ['iberia', 38.6, 40.2, 1, 4.4],
  ['bayarea', 37.4, 38.05, -122.6, -122.0], ['dry', 22, 38, -125, -95], ['dry', 14, 32, -118, -86],
  ['med', 34.5, 44, -10, 30], ['dry', 12, 38, 30, 60], ['dry', 14, 34.5, -18, 30], ['aus', -44, -10.6, 112, 155], ['nz', -47.6, -34, 166, 179],
  ['brick', 38, 48, -95, -66], ['cascadia', 42.5, 50.5, -125.5, -121.3],
  ['nordic', 58.6, 71.5, 4, 32], ['nordic', 57.5, 58.6, 5, 24], ['nordic', 63, 67, -25, -13],
  ['euro', 52.2, 52.8, 12.8, 14], ['oldbrick', 50, 59.5, -11, 2], ['dutch', 51, 53.7, 3.2, 7.1], ['danish', 51, 57.5, 2, 15], ['euro', 42, 71.5, -5, 32],
  ['japan', 30.9, 45.6, 129.4, 146], ['asia', 18, 46, 105, 146],
  ['tropic', -35, 23, -118, -34], ['africa', -36, 14, -18, 52], ['bali', -8.95, -8, 114.42, 115.75], ['isles', -11, 7.6, 95, 128], ['tropic', -11, 30, 60, 128],
];
export function climateOf(lat, lon) {
  for (const [k, a, b, c, d] of BOXES) if (lat >= a && lat <= b && lon >= c && lon <= d) return k;
  return 'mixed';
}

// Wall colors by what the building is, where the map data has none: stucco country isn't brick red.
export const CLIMATE_PALETTES = {
  dry: {
    house: ['#ece6d8', '#f2eee4', '#e3d6bd', '#d9c7a6', '#eadfca', '#cfd5d2', '#e8d2bd', '#f4f1ea', '#d6cdb8', '#e2c9a8', '#dcc5a0', '#b7c2b2', '#a9bac0'],
    apartments: ['#d6bf99', '#b4c0b6', '#e9e3d4', '#ded2bb', '#d4c6ac', '#efe9dc', '#cdc5b4', '#e3d9c4', '#d8cbb2', '#c9cfcc'],
    shop: ['#efe9dd', '#e0d6c2', '#d6ccb8', '#c8bfae', '#ebe3d1'],
    civic: ['#e4dac6', '#d6c4a4', '#cdbb9a', '#efe7d6'],
  },
  med: {
    house: ['#f0e8d6', '#ead9b8', '#e6c998', '#dfb98a', '#f3efe4', '#e2c4a4', '#e9d8c0', '#d8c6a4'],
    apartments: ['#e3cfa4', '#d9bb8a', '#e8dcc2', '#d8a982', '#cfc3a8', '#e6d2b4', '#c9b48e', '#dfc4a0', '#efe6d2', '#c8ccc0', '#dcb998'],
    shop: ['#e6d6b6', '#dcc49c', '#efe6d4', '#d2bf9c', '#e0cba8'],
    office: ['#d8cfba', '#c9c3b4', '#e4dcc8', '#bdb9ae'],
    civic: ['#dcc8a0', '#cfb98e', '#e6dabe', '#d3c4a2'],
  },
  euro: {
    house: ['#efe8d6', '#e6dcc0', '#dccfae', '#f2efe6', '#d9d6cc', '#e4d0ac', '#cfd2cc', '#e8d8c0'],
    apartments: ['#e2d8c0', '#d8ccb0', '#e9e2d0', '#cfc4aa', '#dcd4c2', '#d4c39c', '#e6d9b6', '#c9c2b0', '#d9cdb9', '#cbb996'],
    shop: ['#e0d6c0', '#d2c6ac', '#e8e1d2', '#c8bda6', '#d9cfb8'],
    office: ['#d6d0c2', '#c4c2ba', '#e0dac8', '#b4b6b4'],
    civic: ['#d8ccae', '#cbbd9c', '#e2d8c2', '#c4b594'],
  },
  oldbrick: {
    house: ['#9a5a46', '#a56a52', '#8c5040', '#ad7a60', '#e6e0d2', '#b98f6e', '#7f4c3e', '#c0a27e', '#d9d2c2'],
    apartments: ['#94584a', '#86503f', '#a06850', '#7c4a3c', '#ab7a5e', '#b99a74', '#8e6250', '#c6b08c', '#a4866a', '#e0d8c6'],
    shop: ['#9c6450', '#8a5646', '#ddd4c2', '#b48a6c', '#d2c6b0', '#7a4c40'],
    office: ['#c8c0b0', '#a9785e', '#b8b6ae', '#d8d0be'],
    civic: ['#96604a', '#a5745a', '#d2c6ac', '#c0a886'],
  },
  asia: {
    house: ['#eae7de', '#dcd7ca', '#cfc9ba', '#e4ddce', '#c3bfb4', '#d8cdb8', '#b9b2a4', '#ecebe6', '#a8a294', '#d2d4d2'],
    apartments: ['#dfd8ca', '#cfc6b4', '#e8e5dc', '#c4b8a2', '#d6d3cb', '#b8ab94', '#e2dccf', '#cbc8c0', '#a8a196', '#d9cdb8', '#ecebe7'],
    shop: ['#dcd8cc', '#c8c4ba', '#e6e3da', '#b6b2a8', '#d0c6b2'],
    office: ['#c6c9ca', '#b4b9bc', '#d8d6cf', '#a4a9ac', '#cbc6ba'],
    civic: ['#d6d0c2', '#c8c0ae', '#e2ded2', '#b8b2a4'],
  },
  tropic: {
    house: ['#f0ead8', '#e8cf98', '#e4b47c', '#9fc0b8', '#d99a7c', '#f2eee2', '#b8c890', '#a4bccc', '#e6c4b0', '#dfd6c0'],
    apartments: ['#e6dec8', '#d8c8a4', '#e8d4a8', '#c4d0c4', '#d8b898', '#efeadc', '#c8bca4', '#b8c4c8', '#e2c8ac', '#d0d0c4'],
    shop: ['#e8d8a8', '#d4a878', '#a8c4bc', '#ece4d0', '#dcb890', '#bcc8d0'],
    office: ['#d4d0c4', '#c0c4c4', '#e0dccf', '#b0b8bc'],
    civic: ['#e4d8b8', '#d4c49c', '#ece4d0', '#c8b890'],
  },
  brick: {
    house: ['#9e5a45', '#a8674f', '#8f4f3e', '#b07a62', '#e8e3d8', '#c9c2b2', '#7f4a3c', '#b8866c', '#dcd6c8'],
    apartments: ['#9a573f', '#8a4a38', '#a5644c', '#7d4537', '#b0735a', '#94634f', '#c4a68c'],
    shop: ['#a0614a', '#8d5442', '#c9bba5', '#b9876d', '#dcd3c2'],
    civic: ['#9a5b44', '#a86b52', '#8d5240', '#c4a07e'],
  },
  // Kickline City: an old downtown, no two neighbours alike
  city: {
    shop: ['#8f6455', '#d9cdb4', '#75524a', '#c2a988', '#93a19f', '#9d6a58', '#e2dac9', '#7a858e', '#a48c71', '#80584e', '#c9beab', '#68746a'],
    apartments: ['#8d6152', '#c4b096', '#775248', '#9a7160', '#d2c6b0', '#8a7060', '#b08d70', '#6a4b43', '#a9a091', '#a47a66'],
    office: ['#b9b4a8', '#8f979e', '#cfc6b4', '#a3988a', '#7d868d', '#c2b8a4'],
  },
};

// How it is built there. Shares are of buildings, 0..1.
//   walls: { house, mid, work }: what pale walls are made of, as [material, share] (work: offices and public buildings)
//   red:   red-brown walls are brick; without it they are painted plaster
//   rows:  { house, mid }: the kinds of window (facade.js ROWS) to pick from
//   escapes: fire escapes on brick blocks; hung: single balconies under tall windows; bands: a balcony along every floor; runs: a balcony right across the second floor and the top one
//   irons: a little balcony of iron at every tall window of a block; toldos: blocks with sun blinds of canvas over their windows (toldos.js)
//   ac: 'window' in the opening, 'wall' the outdoor half of one under it, or null; mansard: steep zinc roofs with dormers
//   oriels: bay windows upstairs, on houses and blocks (oriels.js)
//   prewar: blocks of brick on a ground floor of limestone, with moldings (stonefronts.js)
//   steps: narrow brick houses with a stepped gable on the street (stepgables.js)
//   blocks: long blocks of flats with sections that stand out, in colors of their own (blockfronts.js)
//   white: homes of brick whose ground floor is painted white or cream on the street side, with a molding over it
//   bars: houses with iron bars before the windows of the ground floor
//   flat: houses with a flat roof; tanks: flat roofs with a water tank on them (watertanks.js)
//   fronts: old fronts of stone or plaster with a grooved ground floor, moldings and heads over the windows (stonefronts.js)
//   lace: houses of two storeys with a veranda upstairs; shelf: shops with a flat awning over the sidewalk (downunder.js)
//   gabled: pitched roofs on blocks of up to four storeys (houses have them everywhere); chimneys: on pitched roofs
const NORTH_AMERICA = { shed: 0.75, red: true, escapes: 0.7, hung: 0.5, bands: 0, ac: 'window', mansard: 0, gabled: 0 };
export const BUILT = {
  mixed: { ...NORTH_AMERICA, prewar: 0.25, chimneys: 0.35, oriels: 0.18, blocks: 0.7 },
  brick: { ...NORTH_AMERICA, prewar: 0.45, chimneys: 0.5, oriels: 0.35, blocks: 0.55 },
  city: { ...NORTH_AMERICA, prewar: 0.45, chimneys: 0.5, oriels: 0.35, blocks: 0.45 },
  dry: { ...NORTH_AMERICA, flat: 0.22, bars: 0.2, red: false, escapes: 0, hung: 0.75, chimneys: 0, blocks: 0.55, walls: { house: [['stucco', 1]], mid: [['stucco', 0.88], ['concrete', 1]], work: [['stucco', 0.88], ['concrete', 1]] } },
  med: { fronts: 0.55, lips: 0.65, flat: 0.12, bars: 0.35, shed: 0.1, red: false, escapes: 0, hung: 0.8, bands: 0.12, ac: 'wall', mansard: 0, gabled: 0.45, chimneys: 0.3,
    walls: { house: [['stucco', 0.9], ['stone', 1]], mid: [['stucco', 0.85], ['stone', 1]], work: [['stone', 0.6], ['stucco', 1]] },
    rows: { house: ['shutters', 'shutters', 'casement'], mid: ['shutters', 'french', 'shutters', 'french', 'shutters'] } },
  euro: { fronts: 0.6, shed: 0.15, red: true, escapes: 0, hung: 0.45, bands: 0, ac: null, mansard: 0.6, gabled: 0.5, chimneys: 0.6, oriels: 0.18, blocks: 0.3,
    walls: { house: [['stucco', 0.9], ['stone', 1]], mid: [['stucco', 0.6], ['stone', 1]], work: [['stone', 0.7], ['concrete', 1]] },
    rows: { house: ['casement', 'shutters', 'cross'], mid: ['cross', 'french', 'casement', 'cross'] } },
  oldbrick: { prewar: 0.25, shed: 0.35, red: true, escapes: 0, hung: 0, bands: 0.12, ac: null, mansard: 0, gabled: 0.85, chimneys: 0.9, oriels: 0.35, blocks: 0.35,
    walls: { house: [['brick', 0.5], ['stucco', 1]], mid: [['brick', 0.6], ['stucco', 0.85], ['stone', 1]], work: [['stone', 0.6], ['concrete', 1]] },
    rows: { house: ['small-panes', 'house-sash'], mid: ['small-panes', 'small-panes', 'tall', 'house-sash', 'pair'] } },
  asia: { flat: 0.15, shed: 0.3, red: true, escapes: 0, hung: 0, bands: 0.8, ac: 'wall', mansard: 0, gabled: 0.1, chimneys: 0,
    walls: { house: [['stucco', 0.75], ['metal', 0.85], ['brick', 1]], mid: [['brick', 0.55], ['concrete', 0.8], ['stucco', 1]], work: [['brick', 0.4], ['concrete', 1]] },   // (brick in a pale color is tile)
    rows: { house: ['sliding', 'house-wide'], mid: ['sliding', 'sliding', 'ribbon'] } },
  tropic: { flat: 0.55, tanks: 0.75, bars: 0.7, shed: 0.2, red: false, escapes: 0, hung: 0.35, bands: 0.4, ac: 'wall', mansard: 0, gabled: 0.15, chimneys: 0,
    walls: { house: [['stucco', 0.92], ['brick', 1]], mid: [['stucco', 0.75], ['concrete', 1]], work: [['concrete', 0.6], ['stucco', 1]] },
    rows: { house: ['pair', 'shutters', 'sliding'], mid: ['sliding', 'pair', 'sliding', 'shutters'] } },
};
// The limestone cities of France: one stone, one height, and iron
const cream = ['#e6dcc4', '#ded2b6', '#ebe3cf', '#d8cbac', '#e2d8c2', '#d3c6a8'];
CLIMATE_PALETTES.paris = { ...CLIMATE_PALETTES.euro, house: [...cream, '#efe8d6', '#d9d6cc'], apartments: cream, shop: cream.slice(0, 4), civic: cream.slice(1) };
BUILT.paris = { ...BUILT.euro, runs: true, fronts: 0.92, oriels: 0, blocks: 0.12, hung: 0.85, mansard: 0.85, gabled: 0.15, chimneys: 0.8, walls: { house: [['stucco', 0.6], ['stone', 1]], mid: [['stone', 0.82], ['stucco', 1]], work: [['stone', 0.8], ['concrete', 1]] },
  rows: { house: ['shutters', 'casement'], mid: ['french', 'french', 'french', 'french', 'casement'] } };
// Portugal builds as its neighbours do, but tiles its fronts
CLIMATE_PALETTES.luso = CLIMATE_PALETTES.iberia = CLIMATE_PALETTES.med;
BUILT.iberia = { ...BUILT.med, irons: 0.6, toldos: 0.55 };
BUILT.luso = { ...BUILT.med, ac: 'wall', walls: { house: [['tile', 0.3], ['stucco', 0.94], ['stone', 1]], mid: [['tile', 0.5], ['stucco', 0.94], ['stone', 1]], work: [['stone', 0.7], ['stucco', 1]] } };
// London is built of its own clay, which is yellow, and a hundred years of coal smoke; the roof hides behind the front wall
CLIMATE_PALETTES.london = { ...CLIMATE_PALETTES.oldbrick, house: ['#c2ae8a', '#cbb993', '#b3a180', '#bba98a', '#a89a80', '#d0c09c', '#9a5f4a', '#e9e4d6', '#efeadf', '#beac8e'], apartments: ['#c0ac88', '#c9b791', '#b0a082', '#9c5c47', '#bca98a', '#a69a82', '#e6e0d1', '#a4654e', '#cebd98', '#b4a282'],
  shop: ['#c0ad8a', '#b0a184', '#ddd4c2', '#9c6450', '#cbb994', '#a89a80'], office: ['#d6d2c5', '#c9c4b5', '#b8b6ae', '#dcd8cc', '#bfae8c', '#c2beb2'], civic: ['#d4cfc0', '#cbc5b4', '#dcd8cb', '#c3bca9'] };
BUILT.london = { ...BUILT.oldbrick, fronts: 0.6, gabled: 0.4, chimneys: 0.95, oriels: 0.3, white: 0.55, walls: { house: [['brick', 0.72], ['stucco', 1]], mid: [['brick', 0.82], ['stucco', 0.94], ['stone', 1]], work: [['stone', 0.75], ['concrete', 1]] } };
CLIMATE_PALETTES.dutch = CLIMATE_PALETTES.oldbrick; BUILT.dutch = { ...BUILT.oldbrick, steps: 0.65, rows: { house: ['toplight', 'small-panes', 'toplight'], mid: ['toplight', 'small-panes', 'toplight', 'cross'] } };
// Denmark and its neighbours: red and yellow brick, plaster in ocher and rust; the window is white, with a post and a beam that make a cross
CLIMATE_PALETTES.danish = { ...CLIMATE_PALETTES.oldbrick, apartments: [...CLIMATE_PALETTES.oldbrick.apartments, '#d9b56c', '#c98e5a', '#dcc48e', '#c7ae78', '#b5614a'] };
BUILT.danish = { ...BUILT.oldbrick, oriels: 0.3, rows: { house: ['cross', 'casement', 'cross'], mid: ['cross', 'cross', 'casement', 'cross', 'house-wide'] } };
// The north of Europe builds with wood and paints it: the deep red of the copper mines, ocher, white. Its towns are plaster in warm colors
CLIMATE_PALETTES.nordic = {
  house: ['#8a3a2c', '#7e3428', '#93432f', '#e9e6dc', '#f0eee6', '#d9b466', '#cfa65a', '#b9c2c4', '#8d9ca3', '#dcd3b8', '#6f7f78', '#e6dcc0'],
  apartments: ['#dcbf86', '#d3ad72', '#e3cda0', '#cf9f7c', '#e2d8c4', '#c2c4b0', '#d8b494', '#e8e2d2', '#b98a68', '#c9c6bc', '#a4604a', '#d6c49a'],
  shop: ['#dcc698', '#e2dacb', '#c8c2b4', '#cfa67c', '#b8bcb4'], office: ['#d2cec4', '#b8bcbc', '#e0dacb', '#c6b89e', '#9fa5a8'], civic: ['#dcc48c', '#d0b27a', '#e4dac2', '#b8705a'],
};
BUILT.nordic = { ...BUILT.euro, fronts: 0.5, red: false, hung: 0.55, mansard: 0.12, gabled: 0.7, chimneys: 0.75, oriels: 0.12, blocks: 0.45,
  walls: { house: [['boards', 0.86], ['stucco', 1]], mid: [['stucco', 0.78], ['brick', 0.92], ['stone', 1]], work: [['stucco', 0.4], ['stone', 0.7], ['concrete', 1]] },
  rows: { house: ['casement', 'cross', 'casement'], mid: ['cross', 'cross', 'casement', 'house-wide'] } };
// Three parts of the hot countries: what they share is in `tropic`
CLIMATE_PALETTES.africa = {
  house: ['#e8dcc0', '#d9c39a', '#cdb48c', '#b8b2a4', '#c9c0ae', '#a9c0bc', '#e2c08c', '#d2a884', '#efe8d8', '#bcb49c', '#9fb0b8', '#d8cbb0'],
  apartments: ['#e0d4bc', '#d2c3a4', '#c4bba8', '#dcc8a0', '#b8b0a0', '#cfd0c4', '#e6dcc8', '#c8a888', '#bcc4c4'],
  shop: ['#d8c49c', '#a8bcb8', '#e2d6bc', '#c89c74', '#b4b0a4', '#dcb878'], office: ['#cfcabc', '#b8bcbc', '#dcd6c6', '#a8b0b4'], civic: ['#dccba4', '#ccb88c', '#e6dcc4'],
};
BUILT.africa = { ...BUILT.tropic, flat: 0.2, tanks: 0.55, bars: 0.75, hung: 0.25, bands: 0.4, gabled: 0.35,
  walls: { house: [['stucco', 0.86], ['concrete', 0.94], ['brick', 1]], mid: [['stucco', 0.66], ['concrete', 1]], work: [['concrete', 0.55], ['stucco', 1]] }, rows: { house: ['pair', 'sliding', 'pair'], mid: ['sliding', 'pair', 'sliding'] } };
CLIMATE_PALETTES.isles = {
  house: ['#f0ede4', '#e8e3d6', '#f3f1ea', '#d6d2c6', '#c4c0b4', '#e6d9bc', '#b46a4c', '#a8604a', '#a9a498', '#dfe0da', '#d9c8a4', '#bcc8bc'],
  apartments: ['#ebe6da', '#dcd6c8', '#c8c3b6', '#e6d8ba', '#d4d2ca', '#b8b2a4', '#efece4'],
  shop: ['#e8e2d2', '#cfc6b2', '#b4aea0', '#dcc8a0', '#a8604a', '#c0c8c0'], office: ['#d2cfc4', '#bcbeba', '#e2ddd0'], civic: ['#b4664a', '#c4785a', '#dcd2bc', '#c8bfa8'],
};
BUILT.isles = { ...BUILT.tropic, flat: 0.16, tanks: 0.5, bars: 0.4, hung: 0.35, bands: 0.4, gabled: 0.8,
  walls: { house: [['stucco', 0.86], ['stone', 1]], mid: [['stucco', 0.85], ['concrete', 1]], work: [['stucco', 0.6], ['stone', 0.8], ['concrete', 1]] }, rows: { house: ['pair', 'french', 'sliding'], mid: ['sliding', 'pair', 'french', 'sliding'] } };
// Bali: villas and family compounds, plaster and red brick with gray stone, under deep roofs of clay tiles or thatch
CLIMATE_PALETTES.bali = {
  house: ['#efe9dc', '#e6dfce', '#f2efe6', '#d8d2c4', '#b8b2a6', '#a8553c', '#9c4f3a', '#e8dcc0', '#cfc6b4', '#f0ece2'], apartments: ['#ece6d8', '#ddd5c4', '#c6beb0', '#efe8da', '#b9b2a4'],
  shop: ['#e8e0ce', '#cfc4ae', '#a8553c', '#dcd2bc', '#b4aa9a'], office: ['#ddd6c8', '#c4bfb4', '#e8e2d4'], civic: ['#a8553c', '#b0603f', '#c9bfa8', '#dcd2bc'],
};
BUILT.bali = { ...BUILT.isles, red: true, flat: 0.08, tanks: 0.35, bars: 0.12, bands: 0.2, gabled: 0.92, walls: { house: [['stucco', 0.82], ['stone', 1]], mid: [['stucco', 0.9], ['stone', 1]], work: [['stucco', 0.6], ['stone', 1]] }, rows: { house: ['french', 'pair', 'french'], mid: ['french', 'pair', 'sliding'] } };
// Japan: siding in quiet colors and now and then a dark one, the ground floor in another; a blue-gray tile or a flat slate on top. plain: no old cornice on a flat top; two: houses in two colors;
// gablet: of all houses, those with a small gable up on the hipped roof (irimoya); veranda: houses with a balcony upstairs on the street (verandas.js)
CLIMATE_PALETTES.japan = { ...CLIMATE_PALETTES.asia, house: ['#eae7de', '#dcd7ca', '#cfc6b2', '#e4ddce', '#c3bfb4', '#d8cdb8', '#a99a84', '#ecebe6', '#8f8474', '#d2d4d2', '#6b6a68', '#7d6a58', '#b7b9b8', '#54585c'] };
BUILT.asia.plain = true;
BUILT.japan = { ...BUILT.asia, flat: 0.12, two: 0.42, gablet: 0.3, veranda: 0.6, walls: { ...BUILT.asia.walls, house: [['boards', 0.46], ['stucco', 0.88], ['metal', 0.94], ['brick', 1]] } };
// San Francisco paints its wood
CLIMATE_PALETTES.bayarea = { ...CLIMATE_PALETTES.dry, house: ['#ece6d8', '#f2eee4', '#cfd8d6', '#b9cbd0', '#e8d9b0', '#d9c0b0', '#c4d0ba', '#e3d6bd', '#a9bac0', '#dcc5a0', '#c9b6c4', '#8fa39c'], apartments: ['#e9e3d4', '#d6c8ac', '#c2cdca', '#e3d2b0', '#cdbfae', '#b4c0b6', '#dcc3b0', '#efe9dc', '#a8b4ba'] };
BUILT.bayarea = { ...NORTH_AMERICA, chimneys: 0.2, oriels: 0.62, blocks: 0.5, walls: { house: [['boards', 0.6], ['stucco', 1]], mid: [['stucco', 0.55], ['boards', 1]], work: [['stucco', 0.5], ['concrete', 1]] },
  rows: { house: ['house-sash', 'house-wide', 'house-sash', 'pair'], mid: ['pair', 'tall', 'house-sash', 'pair', 'ribbon'] } };      // (no shutters: hardly a house there has them)
// The Pacific Northwest: boards and shingles in the colors of woods and rain, white or cream trim; low blocks of flats in panels and brick. craft: of all houses, the craftsman bungalows (craftsman.js)
CLIMATE_PALETTES.cascadia = { ...CLIMATE_PALETTES.mixed,
  house: ['#6f7f6a', '#5f6f5c', '#7d8a70', '#5a6b78', '#6d8292', '#8fa0a6', '#7a5a45', '#8c6d52', '#9a8a70', '#c9b48a', '#d9d2c0', '#a8a294', '#7b3f34', '#4e5a60', '#b7b9ae'], apartments: ['#8d5545', '#7f4c3f', '#a3907a', '#8f9a94', '#5d686e', '#c4bba8', '#b98f63', '#7b8a7c', '#d2cdc0'] };
BUILT.cascadia = { ...NORTH_AMERICA, prewar: 0.3, escapes: 0.12, chimneys: 0.45, oriels: 0.2, blocks: 0.6, red: false, craft: 0.55,
  walls: { house: [['boards', 0.92], ['stucco', 0.97], ['brick', 1]], mid: [['brick', 0.42], ['stucco', 0.62], ['boards', 0.84], ['concrete', 1]], work: [['stone', 0.4], ['concrete', 1]] },
  rows: { house: ['house-sash', 'pair', 'house-wide', 'house-sash'], mid: ['pair', 'tall', 'house-wide', 'pair', 'ribbon'] } };
// Australia: brick of every clay, boards in pale paint, sandstone for what is public; low flats of three storeys in brick
CLIMATE_PALETTES.aus = {
  house: ['#9c5b47', '#8a4f3f', '#a86a52', '#cdb58a', '#c4a87c', '#efece2', '#e6e1d3', '#dcd8cc', '#c9ced0', '#b9c3bc', '#d8cdb4', '#8d9497'], apartments: ['#9a5a46', '#8c5040', '#b08363', '#c9b088', '#a9957a', '#e4dfd2', '#d3cdbf', '#b7b2a7', '#7c4a3c'],
  shop: ['#e2dac8', '#cfc3aa', '#a5614c', '#b9c2bd', '#d6c49c', '#8e5243', '#ece7da'], office: ['#d2cec4', '#b8bcbc', '#cfae7a', '#dcd6c6', '#a5aaac'], civic: ['#cfae7a', '#c5a26f', '#d8bc8c', '#a5614c'],
};
BUILT.aus = { shed: 0.3, red: true, escapes: 0, hung: 0.6, bands: 0.35, ac: 'wall', mansard: 0, gabled: 0.4, chimneys: 0.4, oriels: 0.1, blocks: 0.4, flat: 0.08, lace: 0.7, shelf: 0.85,
  walls: { house: [['brick', 0.36], ['boards', 0.76], ['stucco', 1]], mid: [['brick', 0.55], ['stucco', 0.92], ['concrete', 1]], work: [['stone', 0.6], ['concrete', 1]] }, rows: { house: ['casement', 'house-wide', 'house-sash'], mid: ['sliding', 'pair', 'french', 'house-wide', 'sliding'] } };
CLIMATE_PALETTES.nz = { ...CLIMATE_PALETTES.aus, house: ['#f0ede3', '#eae6da', '#f3f1ea', '#dfe0da', '#cfd6d6', '#d9d3bf', '#b9c4bd', '#e6dcc0', '#9aa5a8', '#c9b89a', '#7f8a86', '#9c5b47'], apartments: ['#e4dfd2', '#d3cdbf', '#c4c6c2', '#b7b2a7', '#9a5a46', '#dcd4c0'] };
BUILT.nz = { ...BUILT.aus, lace: 0.45, bands: 0.25, walls: { house: [['brick', 0.06], ['boards', 0.84], ['stucco', 1]], mid: [['brick', 0.2], ['stucco', 0.7], ['concrete', 1]], work: [['stone', 0.4], ['concrete', 1]] }, rows: { house: ['house-sash', 'casement', 'house-wide'], mid: ['pair', 'sliding', 'house-wide'] } };
// hipped: of the pitched roofs, the share that slopes down at its ends too; eave: how far they reach out over the walls (eaves.js), m
for (const [k, [hipped, eave]] of Object.entries({ mixed: [0.28], brick: [0.22], city: [0.2], bayarea: [0.4], dry: [0.45, 0.5], med: [0.4, 0.45], iberia: [0.4, 0.45], luso: [0.55, 0.45], euro: [0.4], paris: [0.3], oldbrick: [0.38], dutch: [0.3], danish: [0.3], london: [0.4],
  nordic: [0.18, 0.4], asia: [0.55, 0.55], japan: [0.62, 0.55], tropic: [0.5, 0.55], africa: [0.5, 0.5], isles: [0.72, 0.75], bali: [0.9, 0.85], aus: [0.62, 0.45], nz: [0.5, 0.4], cascadia: [0.12, 0.6] })) Object.assign(BUILT[k], { hipped, eave });
export const builtIn = (climate) => BUILT[climate] || BUILT.mixed;

// How tall a building is when the map only gives its outline: storeys by the region and the size of its footprint
// (fewer than 140 m2, fewer than 700, more), so a street in Bali isn't as tall as one in Barcelona and no street is all one height.
const STOREYS = {
  dry: [[1, 2], [1, 3], [2, 4]], med: [[3, 5], [4, 6], [4, 7]], iberia: [[3, 5], [4, 6], [4, 7]], luso: [[2, 4], [3, 5], [4, 6]], euro: [[2, 3], [4, 6], [4, 6]], paris: [[3, 5], [5, 6], [5, 6]], london: [[2, 4], [3, 5], [4, 7]], oldbrick: [[2, 3], [2, 4], [3, 5]], dutch: [[2, 3], [2, 4], [3, 5]], danish: [[2, 3], [3, 5], [3, 5]],
  brick: [[2, 3], [3, 5], [3, 6]], asia: [[2, 3], [3, 6], [3, 8]], japan: [[2, 2], [2, 5], [3, 8]], tropic: [[1, 2], [1, 3], [2, 5]], africa: [[1, 1], [1, 3], [2, 6]], isles: [[1, 2], [1, 2], [2, 4]], bali: [[1, 1], [1, 2], [2, 3]], nordic: [[1, 2], [3, 5], [4, 6]], bayarea: [[2, 3], [3, 4], [3, 5]], mixed: [[1, 2], [2, 4], [2, 4]],
};
export function guessHeight(building, area, id, climate = 'mixed') {
  let q = Math.imul((Number(id) || 0) ^ 0x5bd1e995, 0x27d4eb2d) >>> 0; q = ((q ^ (q >>> 15)) >>> 0) / 4294967296;
  if (/^(garages?|carport|shed|hut|kiosk|roof|toilets|air_shaft|container|cabin|boathouse)$/.test(building)) return 2.8 + q;
  if (/^(boat|ship|houseboat|static_caravan)$/.test(building)) return 3.6;
  if (/^(church|cathedral|chapel|mosque|temple|synagogue|stadium|hangar|train_station)$/.test(building)) return 9 + 4 * q;
  let [lo, hi] = (STOREYS[climate] || STOREYS.mixed)[area < 140 ? 0 : area < 700 ? 1 : 2];
  if (/house|detached|bungalow|farm|duplex/.test(building)) { lo = 1; hi = 2; if (/^(terrace|townhouse|semidetached_house|rowhouse)$/.test(building)) lo = 2; }
  else if (/^(apartments|dormitory|hotel)$/.test(building)) { lo = Math.max(3, lo); hi = Math.max(lo + 1, hi); }
  else if (/^(retail|supermarket|commercial|industrial|warehouse|service|kindergarten|pavilion)$/.test(building)) { lo = 1; hi = 2; }
  return +(Math.min(hi, lo + Math.floor(q * (hi - lo + 1))) * 3.2 + 0.7 + 0.8 * ((q * 97) % 1)).toFixed(2);
}

// The bumpy slabs before a crossing: yellow in America and Asia, pale in most of Europe, buff in Britain ([r, g, b], linear)
const PALE = [0.7, 0.69, 0.65], BUFF = [0.62, 0.5, 0.33];
export const PADS = { dutch: PALE, euro: PALE, paris: PALE, med: PALE, iberia: PALE, luso: PALE, nordic: [0.42, 0.42, 0.41], oldbrick: BUFF, danish: PALE, london: BUFF };
