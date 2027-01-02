// Buildings look like what they are (OSM building=*, building:colour, roof:shape).
import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/tracings.js';
import { buildingKind } from '../src/place.js';

// node has no canvas: a stand-in 2D context that accepts every drawing call (textures aren't checked here)
const ctx2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {})), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = globalThis.document || { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }) };
import { buildingLook, Scene3D } from '../src/render.js';

test('buildingKind reads what a building is', () => {
  assert.equal(buildingKind({ building: 'warehouse' }), 'industrial');
  assert.equal(buildingKind({ building: 'yes', industrial: 'factory' }), 'industrial');
  assert.equal(buildingKind({ building: 'retail' }), 'shop');
  assert.equal(buildingKind({ building: 'yes', shop: 'bakery' }), 'shop');
  assert.equal(buildingKind({ building: 'yes', amenity: 'cafe' }), 'shop');
  assert.equal(buildingKind({ building: 'office' }), 'office');
  assert.equal(buildingKind({ building: 'school' }), 'civic');
  assert.equal(buildingKind({ building: 'church' }), 'civic');
  assert.equal(buildingKind({ building: 'house' }), 'house');
  assert.equal(buildingKind({ building: 'apartments' }), 'apartments');
  assert.equal(buildingKind({ building: 'garage' }), 'garage');
  assert.equal(buildingKind({ building: 'yes' }), 'yes');
});

test('looks: shops get a shop front, warehouses metal, houses pitched roofs, towers glass', () => {
  assert.equal(buildingLook({ id: 1, h: 8, kind: 'shop' }).shopfront, true);
  assert.equal(buildingLook({ id: 1, h: 12, kind: 'industrial' }).style, 'industrial');
  const house = buildingLook({ id: 1, h: 6, kind: 'house' });
  assert.equal(house.style, 'house'); assert.equal(house.pitched, true);
  assert.equal(buildingLook({ id: 1, h: 6, kind: 'house', roof: 'flat' }).pitched, false);
  assert.equal(buildingLook({ id: 1, h: 20, kind: 'apartments', roof: 'hipped' }).pitched, true);
  assert.equal(buildingLook({ id: 1, h: 3, kind: 'garage' }).pitched, false);
  const tower = buildingLook({ id: 1, h: 80, kind: 'office' });
  assert.equal(tower.style, 'tower'); assert.equal(tower.shopfront, false);
  // same building, same look; different buildings vary
  assert.equal(buildingLook({ id: 42, h: 6, kind: 'house' }).col.getHex(), buildingLook({ id: 42, h: 6, kind: 'house' }).col.getHex());
  const cols = new Set(); for (let id = 1; id < 40; id++) cols.add(buildingLook({ id, h: 6, kind: 'house' }).col.getHex());
  assert.ok(cols.size >= 6, `${cols.size} house colours`);
});

test('building:colour wins (names and hex), and a bad value falls back to the palette', () => {
  const red = buildingLook({ id: 3, h: 8, kind: 'house', colour: 'Red' }).col;
  assert.ok(red.r > 3 * red.g && red.r > 3 * red.b, red.getHexString());
  const hex = buildingLook({ id: 3, h: 8, kind: 'house', colour: '#336699' }).col;
  assert.equal(hex.getHexString(), '336699');
  const bad = buildingLook({ id: 3, h: 8, kind: 'house', colour: 'not-a-colour' }).col;
  assert.ok(!Number.isNaN(bad.r) && bad.getHex() !== 0);
});

test("a word on the map is a wall's color, not a lamp's: no neon fronts, a number stays what it is", async () => {
  const { mapColor, VIVID } = await import('../src/facade.js'), THREE = await import('../vendor/three.module.min.js'), rgb = (t) => { const o = {}; mapColor(t).getRGB(o, THREE.SRGBColorSpace); return [o.r, o.g, o.b]; }, strong = (t) => Math.max(...rgb(t)) - Math.min(...rgb(t));
  for (const w of Object.keys(THREE.Color.NAMES)) assert.ok(strong(w) <= VIVID + 1e-3, `${w}: ${strong(w).toFixed(2)}`);
  for (const [w, top] of [['red', 0], ['green', 1], ['blue', 2], ['navy', 2], ['brown', 0], ['yellow', 0], ['Red Brick', 0], ['seagreen', 1]]) { const c = rgb(w); assert.equal(c.indexOf(Math.max(...c)), top, w); assert.ok(strong(w) < 0.58, w); }
  { const [r, g, b] = rgb('aqua'); assert.ok(g > r + 0.1 && b > r + 0.1); }
  for (const h of ['#a0522d', '#336699', '#dcbf84', '#e8e5d4']) assert.equal('#' + mapColor(h).getHexString(), h);
  assert.equal(mapColor('EDEDE9').getHexString(), 'edede9'); assert.equal(mapColor('light_yellow').getHexString(), mapColor('lightyellow').getHexString()); assert.equal(mapColor('white;red').getHexString(), mapColor('white').getHexString());
  { const c = rgb('#e60000'); assert.ok(c[0] > c[1] + 0.55 && c[0] > 0.6 && strong('#e60000') < VIVID + 1e-3); }      // (a red that bright is still the red of a barn)
  for (const w of [null, '', 'not-a-colour', 'constructor', '#12']) assert.equal(mapColor(w), null);
});

// Round 11: wall colours by region when OSM has none (region.js; more in region.accuracy.test.js)
test('regional walls: stucco places get light walls, brick places mostly brick, tags still win', async () => {
  const { climateOf } = await import('../src/place.js');
  const THREE = await import('../vendor/three.module.min.js');
  const where = { 'San Francisco': [37.77, -122.42], 'Los Angeles': [34.04, -118.45], Phoenix: [33.45, -112.07], Barcelona: [41.39, 2.17], Sydney: [-33.87, 151.21], Dubai: [25.2, 55.27],
    Boston: [42.36, -71.06], Chicago: [41.88, -87.63], London: [51.51, -0.13], Amsterdam: [52.37, 4.9], Tokyo: [35.68, 139.69], 'São Paulo': [-23.55, -46.63], Seattle: [47.61, -122.33] };
  const want = { 'San Francisco': 'bayarea', 'Los Angeles': 'dry', Phoenix: 'dry', Barcelona: 'iberia', Sydney: 'aus', Dubai: 'dry', Boston: 'brick', Chicago: 'brick', London: 'london', Amsterdam: 'dutch', Tokyo: 'japan', 'São Paulo': 'tropic', Seattle: 'cascadia' };
  for (const [k, [la, lo]] of Object.entries(where)) assert.equal(climateOf(la, lo), want[k], k);
  const brickish = (c) => { const hsl = {}; c.getHSL(hsl); return hsl.h < 0.08 && hsl.s > 0.3 && hsl.l < 0.55; };
  const redBrick = (c) => { const hsl = {}; c.getHSL(hsl, THREE.SRGBColorSpace); return hsl.h < 0.09 && hsl.s > 0.17 && hsl.l < 0.62; };      // (ochre and apricot plaster is lighter)
  const looks = (climate, kind, h) => [...Array(300)].map((_, i) => buildingLook({ id: 1000 + i * 7919, kind, h, pts: [] }, climate).col);
  for (const kind of ['yes', 'house', 'apartments', 'shop', 'civic']) {
    const n = looks('dry', kind, kind === 'apartments' ? 12 : 6).filter(brickish).length;
    assert.equal(n, 0, `no brick-red ${kind} walls in stucco country`);
    for (const c of ['med', 'euro', 'asia', 'tropic']) assert.equal(looks(c, kind, kind === 'apartments' ? 12 : 6).filter(redBrick).length, 0, `nor in ${c}`);
  }
  assert.ok(looks('mixed', 'apartments', 12).filter(brickish).length > 0, 'the check can see brick in the old palette');
  const bostonFlats = looks('brick', 'apartments', 12).filter(brickish).length;
  assert.ok(bostonFlats > 200, `brick blocks in brick country (${bostonFlats}/300)`);
  // somewhere else: the old mixed palettes, unchanged
  assert.deepEqual(buildingLook({ id: 5, kind: 'house', h: 6 }, 'mixed').col, buildingLook({ id: 5, kind: 'house', h: 6 }).col);
  // building:colour beats the region
  const red = buildingLook({ id: 9, kind: 'house', h: 6, colour: 'darkred' }, 'dry').col;
  assert.ok(red.r > 3 * red.g);
});
