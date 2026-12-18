// Buildings look like what they are (OSM building=*, building:colour, roof:shape).
import test from 'node:test';
import assert from 'node:assert/strict';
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
  assert.ok(red.r > 0.9 && red.g < 0.05 && red.b < 0.05, red.getHexString());
  const hex = buildingLook({ id: 3, h: 8, kind: 'house', colour: '#336699' }).col;
  assert.equal(hex.getHexString(), '336699');
  const bad = buildingLook({ id: 3, h: 8, kind: 'house', colour: 'not-a-colour' }).col;
  assert.ok(!Number.isNaN(bad.r) && bad.getHex() !== 0);
});

test('a two-storey shop gets a 4.2 m shop front band and ordinary walls above', () => {
  const ctx = { world: { base: () => 0 }, L: { kids: [], add(...o) { this.kids.push(...o); } } };
  const sq = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }, { x: 0, z: 10 }];
  Scene3D.prototype.buildBuildings.call(ctx, { buildings: [{ pts: sq, h: 9, id: 7, kind: 'shop' }], imagery: null });
  const walls = ctx.L.kids.filter((m) => m.material.map && m.geometry.attributes.color);
  assert.equal(walls.length, 2, 'shop front mesh + upper floors mesh');
  const ys = walls.map((m) => { const p = m.geometry.attributes.position; let lo = Infinity, hi = -Infinity; for (let i = 0; i < p.count; i++) { lo = Math.min(lo, p.getY(i)); hi = Math.max(hi, p.getY(i)); } return [Math.round(lo * 100) / 100, Math.round(hi * 100) / 100]; }).sort((a, b) => a[0] - b[0]);
  assert.deepEqual(ys, [[-1, 4.2], [4.2, 9]]);
});

test('facade rhythm: bays 2.6-3.8 m and floors 3.0-3.6 m, stable per building, varied along a street', async () => {
  const { facadeRhythm } = await import('../src/render.js');
  const seen = new Set();
  for (let id = 1; id < 400; id++) {
    const r = facadeRhythm(id * 7919);
    assert.ok(r.bay >= 2.6 && r.bay <= 3.8 + 1e-9, `bay ${r.bay}`);
    assert.ok(r.floor >= 3.0 && r.floor <= 3.6 + 1e-9, `floor ${r.floor}`);
    assert.deepEqual(facadeRhythm(id * 7919), r);
    seen.add(Math.round(r.bay * 10));
  }
  assert.ok(seen.size >= 10, 'many different bay widths');
  // neighbouring OSM ids (mapped one after another along a street) still differ
  const a = facadeRhythm(123456789), b = facadeRhythm(123456790);
  assert.ok(Math.abs(a.bay - b.bay) > 0.05 || Math.abs(a.floor - b.floor) > 0.05);
  // applied to the walls: a 10 m wall spans 10 / (2 bays) texture repeats, 9 m tall = 10 m / (2 floors)
  const ctx = { world: { base: () => 0 }, L: { kids: [], add(...o) { this.kids.push(...o); } } };
  const sq = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }, { x: 0, z: 10 }];
  Scene3D.prototype.buildBuildings.call(ctx, { buildings: [{ pts: sq, h: 9, id: 4242, kind: 'apartments' }], imagery: null });
  const wall = ctx.L.kids.find((m) => m.material.map && m.geometry.attributes.color);
  const uv = wall.geometry.attributes.uv, r = facadeRhythm(4242);
  assert.ok(Math.abs(uv.getX(1) - uv.getX(0) - 10 / (2 * r.bay)) < 1e-5, 'bay width');
  assert.ok(Math.abs(uv.getY(2) - uv.getY(1) - 10 / (2 * r.floor)) < 1e-5, 'floor height');
});

// Round 10: facade glass. A roughness map marks the panes: smooth glass reflects the sky, the wall
// colour stays off it, and the panes light up (a share of them, whole windows) when the lamps do.
test('facade glass: every wall style gets the glass map and the shader splices land', async () => {
  const THREE = await import('../vendor/three.module.min.js');
  const { facadeMaterial, WINDOW_GLOW } = await import('../src/render.js');
  for (const st of ['house', 'mid', 'tower', 'shopfront', 'industrial']) {
    const m = facadeMaterial(st);
    assert.ok(m.roughnessMap && m.map && m.roughnessMap !== m.map, `${st}: separate glass map`);
    assert.ok(m.vertexColors && m.userData.glass);
    const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    m.onBeforeCompile(sh);
    assert.equal(sh.uniforms.uGlow, WINDOW_GLOW);
    assert.match(sh.fragmentShader, /float kGlass = 1\.0 - texelRoughness\.g;/);
    assert.match(sh.fragmentShader, /totalEmissiveRadiance \+= kGlass \* kOn \* uGlow/);
    assert.match(sh.fragmentShader, /float kH\(vec2 p\)/);
    // the glass mix comes after the wall colour is applied (else the tint would come back)
    const f = sh.fragmentShader;
    assert.ok(f.indexOf('#include <color_fragment>') < f.indexOf('kGlass = 1.0'), 'after the wall colour');
    assert.ok(f.indexOf('vec3 totalEmissiveRadiance') < f.indexOf('totalEmissiveRadiance += kGlass'), 'after emissive starts');
  }
});

// Round 11: wall colours by region when OSM has none (place.js climateOf + render.js CLIMATE_PALETTES)
test('regional walls: stucco places get light walls, brick places mostly brick, tags still win', async () => {
  const { climateOf } = await import('../src/place.js');
  const THREE = await import('../vendor/three.module.min.js');
  const where = { 'Los Angeles': [34.04, -118.45], Phoenix: [33.45, -112.07], Barcelona: [41.39, 2.17], Sydney: [-33.87, 151.21], Dubai: [25.2, 55.27],
    Boston: [42.36, -71.06], Chicago: [41.88, -87.63], London: [51.51, -0.13], Amsterdam: [52.37, 4.9], Tokyo: [35.68, 139.69], 'São Paulo': [-23.55, -46.63], Seattle: [47.61, -122.33] };
  const want = { 'Los Angeles': 'dry', Phoenix: 'dry', Barcelona: 'dry', Sydney: 'dry', Dubai: 'dry', Boston: 'brick', Chicago: 'brick', London: 'brick', Amsterdam: 'brick', Tokyo: 'mixed', 'São Paulo': 'mixed', Seattle: 'mixed' };
  for (const [k, [la, lo]] of Object.entries(where)) assert.equal(climateOf(la, lo), want[k], k);
  const brickish = (c) => { const hsl = {}; c.getHSL(hsl); return hsl.h < 0.08 && hsl.s > 0.3 && hsl.l < 0.55; };
  const looks = (climate, kind, h) => [...Array(300)].map((_, i) => buildingLook({ id: 1000 + i * 7919, kind, h, pts: [] }, climate).col);
  for (const kind of ['yes', 'house', 'apartments', 'shop', 'civic']) {
    const n = looks('dry', kind, kind === 'apartments' ? 12 : 6).filter(brickish).length;
    assert.equal(n, 0, `no brick-red ${kind} walls in stucco country`);
  }
  assert.ok(looks('mixed', 'apartments', 12).filter(brickish).length > 0, 'the check can see brick in the old palette');
  const bostonFlats = looks('brick', 'apartments', 12).filter(brickish).length;
  assert.ok(bostonFlats > 200, `brick blocks in brick country (${bostonFlats}/300)`);
  // somewhere else: the old mixed palettes, unchanged
  assert.deepEqual(buildingLook({ id: 5, kind: 'house', h: 6 }, 'mixed').col, buildingLook({ id: 5, kind: 'house', h: 6 }).col);
  // building:colour beats the region
  const red = buildingLook({ id: 9, kind: 'house', h: 6, colour: 'darkred' }, 'dry').col;
  assert.ok(red.equals(new THREE.Color('darkred')));
});
