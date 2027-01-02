// three.js scene for Kickline: terrain mesh from the world's height field, props, city, skater.
import { kerbs, tintOf, signTriangles, STRIP, BIKE, ARROW, SHARROW } from './bikelanes.js';
import { TOMARE, tomareStrokes } from './tomare.js';
import { BUSLANE, busPaint, busWords } from './buslanes.js';
import { lawnGLSL } from './treelawn.js';
import { YIELD, laidAs, painted, yields, cutLine, sideways, coversOf, without, roadGLSL } from './roadstone.js';
import './litelight.js';
import { LIFT, TrafficView, UNDER, underCar } from './trafficview.js';
import { HEADS } from './headlights.js';
import { mixNow, pictureOf, tier } from './graphics.js';
import { SQUARES, bankMesh, hasBank } from './shorebank.js';
import { PeopleView } from './peopleview.js';
import { BACK } from './backstreets.js';
import { BikeView } from './bikeview.js';
import { SCOOTER, MOPED } from './scooters.js';
import { astride, withMates } from './moped.js';
import { scooterGeometry, scooterMaterial, scooterAt, ScooterView } from './scooterview.js';
import { RIDES, mounted } from './cyclists.js';
import { pathMesh, besidePaths, LAID_GLSL } from './paths.js';
import { makeBlocker } from './canopy.js';
import { asphalt, linesOf } from './carparks.js';
import { dirtOf, chalkOf, infieldOf, KINDS as BALL_KINDS } from './diamonds.js';
import { courtFloor, courtLines, courtColors, seenOn } from './pitches.js';
import { SQUARE, squareMask, squareEdges, onSquare } from './squares.js';
import { followLand, pavingPlan, pavingMask, roadbed, alongRoads, UNDER_ROAD, LAND_BEND } from './paving.js';
import { fuse, disposeFused } from './fuse.js';
import { riderGeo, hatKind, lookYaw, Tones, TONE } from './rider.js';
import { boardGeo, DECK as WOOD, TRUCK } from './board.js';
import { Dark } from './blackout.js';
import { Closeup } from './closeup.js';
import { WHEELS } from './carwheel.js';
import { Skin, drawnLand, standOn } from './surface.js';
import { LAMPS, LAMP_POWER, ARM, fieldFor, lightField, setLightField, setBounce, sunBounce, lampLight, lampAll, withLamps, lampHalos, pool, REACH, WARM } from './nightlight.js';
import { WATER, setTrace, setWaterField, wetAhead, withWater, LAP } from './water.js';
import { tracePlace } from './watertrace.js';
import { Stir, STIR, SIZE as STIR_SIZE, deepAt } from './stir.js';
import { Mirror, nearestWater } from './mirror.js';
import { HABITS, habitAt } from './habits.js';
import { seasonsAt, lawnSleep, crownColor } from './season.js';
import { bareFar, bareNear, twigTexture } from './bare.js';
import { treeHash, treeKind, crownRadius, STREET_TREE, treeShape, palmGeometry, pineGeometry } from './species.js';
import { gearById } from './progress.js';
import { SparkPool } from './sparks.js';
import { Marks, markMesh } from './marks.js';
import { underDecks, underColor } from './underdeck.js';
import { skatedSteps, skatedMesh, spotRails } from './skated.js';
import { Weather, WET, puddleAt, rainMesh } from './rain.js';
import { SNOW, SNOWY, keepsSnow, snowMesh } from './snow.js';
import { Rainbow, bowOf } from './rainbow.js';
import * as THREE from '../vendor/three.module.min.js';
import './litelight.js';
import { rng } from './daily.js';
import { NOISE2, GRIT, NOISE3, noiseTexture, withNoise } from './noise.js';
import { LOTS_GLSL, TILE, groundTiles, clearConcrete } from './lots.js';
import { shedTrim } from './shedtrim.js';
import { outerLots, outerParked, outerWalks } from './outskirts.js';
import { SPLAT_GLSL, SPLAT_LITE_GLSL, RELIEF_GLSL, withSplat, growSplat } from './splat.js';
import { kindOfRoof, layOf, roofingOn } from './roofing.js';
import { coverOf, covered } from './rooftiles.js';
import { waterTank, waterTankShape } from './watertanks.js';
import { cityBlocks, ridden, rooftops, withBuildings, flatPatches, dropUnused } from './citylayout.js';
import { moveRim, rimPoints } from './poolrim.js';
import { isRamp, layRamps } from './rampshape.js';
import { pipe } from './pipes.js';
import { crownRing, slopeFaces } from './towershape.js';
import { POURED, SIDE_GLSL, boxSides, markSides, rampArt } from './rampside.js';
import { strideOf, gaitFoot, footTip, walkHip } from './walk.js';
import { flipAngles, isPlant } from './tricks.js';
import { needleOf } from './fall.js';
import { PLANT, forward, rideNormal } from './physics.js';
import { featureBox, featureHeight, polyFeature } from './world.js';
import { elbowRoom, easeRoom } from './elbowroom.js';
import { pointInPoly, poured, pouredFloor, POURED as FLOORED, EDGE_REACH } from './geo.js';
import { Post, UPSCALE } from './post.js';
import { lightRows, shineRows } from './ao.js';
import { TOWN_EDGE, edgeFrom, hillsMesh, horizon, landOf, layHills } from './hills.js';
import { landSpec, madeLand, lieOf } from './madeland.js';
import { BANDS, stepTreads } from './landlook.js';
import { SHELTER, shelter, shine } from './shelter.js';
import { realSky, skyVector } from './sun.js';
import { inkOf, sectionTrim, sectionWalls, sectionsOf } from './blockfronts.js';
import { orielsOf, orielWalls, orielTrim, dressOf, ORIEL } from './oriels.js';
import { builtIn } from './region.js';
import { Soup, capOf } from './soup.js';
import { veranda } from './verandas.js';
import { terraceOf, terrace, laceShape, shelves } from './downunder.js';
import { eaveOf, roomRound } from './eaves.js';
import { ROW, FLAG, CUT, MAT, WINDOW_BARS, buildingLook, mapColor, hippedRoof, glassTower, aloft, cutBelow, facadeRhythm, facadeMaterial, warmFacade, glassShare, tintFor, styleOf, rowOf, wallMat, wallColor, planWalls, unsunk, floorOf, pushPlan, pushGable, wallGeometry, wallRing, neighbours, streetSide, pick, FACADE_LITE, WINDOW_GLOW, FACADE_FAR_PX, FACADE_AVG_BRIGHT, FACADE_AVG_ON } from './facade.js';
import { LIVERY, busShape } from './bus.js';
import { drivesLeft, TOW } from './drive.js';
import { footing, streetNear } from './dressing.js';
import { piecesGeometry, Ghost } from './pieceview.js';
const STAIR_PATH = 1.2;      // m: a tread deeper than this is no step any more
import { lightFor } from './maplight.js';
import { CLOCK, trainClock } from './trains.js';
import { gateAt } from './trainlines.js';
import { cut, mixer, layWashes, washEdge } from './washmesh.js';
import { TANK, tankOn, tankShape, isTankTown } from './tanks.js';
import { lampsOfArches } from './archways.js';
import { drawOpenRoof, lampsUnder } from './openroofs.js';
import { drawWorks } from './works.js';
import { shareSky, filmed, HAZE } from './skyfog.js';
import { airTexture } from './airlight.js';
import { BOUNCE, GROUND, LAWN, ROAD, bounce } from './bounce.js';
import { CloudMarch, VOLUME_GLSL } from './cloudmarch.js';
import { CloudShade, SHADE, goodStart, strength as cloudShade } from './cloudshade.js';
import { CLOUD_GLSL, Clouds, DRIFT, SIZE as CLOUDS, due as cloudsDue } from './clouds.js';
import { rayLight } from './rays.js';
import { TOPS, layTops } from './suntops.js';
import { skyProbe, withPlain, paintedShade } from './skyprobe.js';
import { SkyNine } from './skynine.js';
import { MATTER, matter, ofParts } from './matter.js';
import { Sight, makeGlare } from './glare.js';
import { ChimneySmoke, fires } from './chimsmoke.js';
import { Brackets, bracketGroup } from './brackets.js';
import { powerPoles, powerLines, perchRows } from './powerlines.js';
import { poleShape, wiresOf, wireMesh } from './powerview.js';
import { afterSun, lightThrough, skin } from './sss.js';
import { GRAB, grabPose } from './grabs.js';
import { Bend, BEND } from './bend.js';
import { newBends, PIECE, plainInto, WOVEN, wornBy } from './outfit.js';
import { plainShadows } from './penumbra.js';
import { GRASS, Grass, heightTexture, lawnMask, maskTexture, paintBuilt } from './grass.js';
import { SCATTER, airAt, airK, ring, skyColor } from './scatter.js';
import { farHeights, AIR, CITY_AIR, FLOOD, RIM as LINE, airLamps, floodQuads, rimQuads, peakSides } from './skyline.js';
import { skyLights } from './skylights.js';
import { drawSite } from './buildsite.js';
import { chooseCranes, cranesIn, unfinished, mastInto, mastTop, armShape, swing, CRANE } from './crane.js';
import { houseTrim } from './housetrim.js';
import { gearMaterial } from './roofgear.js';
import { LIFE, LIT, lifeOn, drawLife, drawFar, drawGlow } from './rooflife.js';
import { CURB_GLSL, curbGLSL } from './curbstone.js';
import { grain } from './localpave.js';
import { yardGLSL } from './yard.js';
import { DAYLIT_GLSL, SUMMER_GLSL, STRAW_GLSL, STRAW, greensMask } from './daylit.js';
import { InView } from './inview.js';
import { weld } from './weld.js';
import { SCONCE, sconceGlass, sconceHead, sconceIron } from './walllamps.js';
import { streetCorners } from './streetcorners.js';
import { inCurb } from './streets.js';
import { netMesh } from './netting.js';
import { SKIN_GLSL, skinTexture } from './leafskin.js';
import { beginPainting } from './brush.js';
import { bladesOf, drawBlades, meshOf, newBlades } from './blades.js';
import { drawStreetSigns, plaqueHeight } from './streetsigns.js';
import { OWN } from './shops.js';
import { bladeGeometry, bladeMaterial } from './bladeview.js';
import { belts, gables, headsOf, trimOf } from './stonefronts.js';
import { stepWall, stepWalls, stepTrim, drawBack } from './stepgables.js';
import { PADS } from './region.js';
import { hasBands, newTrim, tri, block, parapetOf, crownEdge, whiteBand, shopLedge, entrances, hoods, doorHood, flowerBoxes, awnings, hangings, roofGear, pitchedRoof, mansardRoof, mansardFits, MANSARD, offsetRing, chimneys, bandBalconies, escapeShape, balconyShape, runShape, ironShape, toldoShape, nearest, acShape } from './trim.js';
import { muralQuad, SHEET_W, SHEET_H } from './murals.js';
let muralArt = null, muralAsk = null;      // (muralart.js: fetched once everything else stands)
import { streetWear, wearGeometry, paintWear, WS, WH } from './wear.js';
import { inTown, treePits } from './treepits.js';
import { junctions, crosswalks, crosswalkQuads, junctionClear, tidyEnds, signalPhase, carStand } from './streetscape.js';
import { cells, more, packed, corners, bigWalls, bigTrim, bigRoofs } from './bag.js';
import { bridgeDeckGeometry, wheelHeight, DECK_T, PARAPET, RAIL_COLORS } from './bridges.js';
import { drawStructure } from './structures.js';
import { deckPaint, deckLamps, deckGlow } from './deckpaint.js';
import { railGeometry, crossingTest, bedPixels, deckRails } from './rails.js';
import { dressMeshes } from './dressview.js';
import { Cells } from './cells.js';
import { RIM_OUT, FORM_GLSL, Leaves, NEAR_U, SWAP, BUSH, BUSH_U, broadHull, smallHull, leavesFirst, broadShape, forkedTrunk, pineShape, bushShape, plain, leafTexture, warmLeaves } from './leaves.js';
import { spotMesh, spotMaterial } from './spotview.js';
import { isNatas } from './natas.js';
import { FLAT_POSE, SWING_RATE } from './flatland.js';
import { NearCars, NEAR as CAR_NEAR, FEW, RANGE as CAR_RANGE, MOVING, handOver as carHandOver, carShape, carMaterial, platesHere, LAMP, busMaterials, warmCars, MOVES as CAR_MOVES, indexed, softNormals } from './carview.js';
import { spare } from './spare.js';
import { ShadowCache, castAside, solidShadow, snapShadow, SNAP_TEXELS } from './shadowcache.js';
import { Swap, sameKind } from './swap.js';
import { deckFace } from './deckface.js';
import { BARE, NONE, EDGE_GLSL, curbAt, onOthers } from './roadedge.js';
let falls = null;      // tumble.js, fetched once the place stands (weaveLate): until then you fall the plain way

// Many lists of numbers as one buffer for the graphics card (copied once: push(...big) runs out of stack on a long
// bridge, and growing one plain list number by number took a quarter of a second there)
function joined(lists, size) {
  const all = new Float32Array(lists.reduce((n, l) => n + l.length, 0)); let o = 0;
  for (const l of lists) { all.set(l, o); o += l.length; }
  return new THREE.BufferAttribute(all, size);
}

export const COLORS = {
  lime: 0xc8ff2e, concrete: 0xc9c3b8, park: 0xd8d2c6, asphalt: 0x34323d, deck: 0x2a2c3a,
  hoodie: 0xff5a36, pants: 0x23263a, skin: 0xc58c6b, skyTop: 0x0f1433, horizon: 0xf08a5d, fog: 0x3a2f52,
};

function overlaps(f, x0, z0, T) {
  const b = featureBox(f); if (f.near && !f.near(x0, z0, T)) return false;
  return b[0] <= x0 + T && b[1] >= x0 && b[2] <= z0 + T && b[3] >= z0;
}

// Merge indexed geometries (position/normal/uv) into one, so hundreds of rails are one draw call.
function mergeGeoms(list) {
  const pos = [], nor = [], uv = [], idx = [];
  let off = 0;
  for (const g of list) {
    const p = g.attributes.position.array, n = g.attributes.normal.array, u = g.attributes.uv ? g.attributes.uv.array : null;
    for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
    for (let i = 0; i < p.length / 3; i++) uv.push(u ? u[i * 2] : 0, u ? u[i * 2 + 1] : 0);
    if (g.index) for (const k of g.index.array) idx.push(k + off);
    else for (let i = 0; i < p.length / 3; i++) idx.push(i + off);
    off += p.length / 3;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setIndex(idx);
  return out;
}

function canvasTex(size, draw, repeat = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function speckle(g, s, base, n, spread) {
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  const r = rng(7);
  for (let i = 0; i < n; i++) {
    const v = Math.floor((r() - 0.5) * spread);
    g.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 255})`;
    g.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 2);
  }
}

function concreteTex() {
  return canvasTex(512, (g, s) => {
    speckle(g, s, '#bdb8ae', 9000, 60);
    g.strokeStyle = 'rgba(40,36,50,.35)'; g.lineWidth = 2;
    g.strokeRect(1, 1, s - 2, s - 2);               // expansion joints every tile (4 m)
  });
}
function asphaltTex() {
  return canvasTex(512, (g, s) => {
    speckle(g, s, '#3a3842', 14000, 90);
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3; g.strokeRect(0, 0, s, s);
  });
}
// Poured concrete in the shader: world-space so it never stretches, with trowel mottling, aggregate
// specks, faint stains and joints sawn every 4 m. `mixAttr` blends it over the map per vertex (terrain).
// Lines, screws and specks are as wide as the pixel they fall in, and as faint as that makes them: sharper, they break into dashes far off
// and flicker when you move (tests/finelines.accuracy.test.js). kFine: how much of a pixel w wide is within h of a line d away.
const NOISE_GLSL = NOISE2 + GRIT + `
float kFine(float d, float h, float w) { return clamp((h - d) / w + 0.5, 0.0, min(1.0, 2.0 * h / w)); }
// A wall is poured with the floor it stands in: the shades run on round the bend between them (the noise laid both ways there, and mixed), the bay
// is the same one, and a joint climbs the wall as wide as it ran on the floor. Chosen by which way the vertex faced, each ended at the foot of the wall in teeth as wide as the mesh.
float kSaw(float x, float n, float w) { float g = sqrt(max(1.0 - n * n, 0.0025)), d = (0.5 - abs(fract(x / 4.0) - 0.5)) * 4.0 / g, p = w / g + 0.003; return 0.62 * kFine(d, 0.008, p) + 0.16 * kFine(d, 0.05, p + 0.06); }
vec2 kTrowel(vec2 p) { return vec2(kN(p * 0.09 + 3.1), kN(p * 2.7) * 0.4 + kN(p * 0.6) * 0.45); }
vec3 kConcrete(vec3 base, vec3 wp, vec3 wn) {
  vec3 q = fwidth(wp) + 0.0005, a = abs(wn); float lies = smoothstep(0.45, 0.8, a.y), east = smoothstep(-0.2, 0.2, a.x - a.z);
  vec2 p = lies > 0.5 ? wp.xz : east > 0.5 ? wp.zy : wp.xy, px = lies > 0.5 ? q.xz : east > 0.5 ? q.zy : q.xy, t = vec2(0.0);      // (p: the way most of it is laid)
  if (lies > 0.0) t += lies * kTrowel(wp.xz);
  if (lies < 1.0) { if (east > 0.0) t += (1.0 - lies) * east * kTrowel(wp.zy); if (east < 1.0) t += (1.0 - lies) * (1.0 - east) * kTrowel(wp.xy); }
  float few = kFew(55.0, sqrt(px.x * px.y)), m = t.y + (1.0 - t.x) * 0.15;      // (the widest shades and the stains are one read)
  vec3 c = base * (0.84 + 0.27 * m);
  if (few > 0.0) { vec2 sp = kGrain(p * 55.0); c += (step(sp.x, 0.02) * 0.07 - step(0.95, sp.x) * 0.12) * sp.y * few; }      // (a few steps away there is none of it to see)
  c *= 1.0 - smoothstep(0.55, 0.85, t.x) * 0.10;
  // poured bay by bay, on other days and out of other trucks; one in seven has cracked. (A hand inside the face: one that stands right on a joint belongs to its own bay)
  vec2 at = wp.xz - wn.xz * 0.05, bay = floor(at / 4.0); float pour = kH(bay + 17.0) * 0.6 + kH(floor(at / 12.0) + 5.0) * 0.4; c *= mix(vec3(0.84, 0.85, 0.865), vec3(1.085, 1.07, 1.045), pour);
  if (lies > 0.5 && few > 0.0 && kH(bay + 41.0) > 0.86) c *= 1.0 - 0.5 * few * kFine(abs(kN(p * 0.55 + bay * 3.7) * 0.9 + kN(p * 5.0) * 0.08 + kN(p * 17.0) * 0.025 - 0.5), 0.0028, max(px.x, px.y) * 0.7);
  return c * (1.0 - max(kSaw(wp.x, wn.x, q.x), kSaw(wp.z, wn.z, q.z)));
}
// Skatelite / ramp ply: 4x8 ft sheets (1.22 x 2.44 m) with dark seams, screw rows along the seams,
// a slight tint per sheet, fine grain and lighter wheel wear in the middle of the run.
vec3 kSkatelite(vec3 wp, vec3 wn) {
  vec2 p = abs(wn.y) > 0.6 ? wp.xz : (abs(wn.x) > abs(wn.z) ? wp.zy : wp.xy);
  vec2 sz = vec2(1.22, 2.44);
  vec2 cell = floor(p / sz), f = fract(p / sz);
  vec3 c = vec3(0.215, 0.18, 0.15) * (0.9 + kH(cell) * 0.22);
  vec2 px = fwidth(p) + 0.004;
  c *= 0.9 + 0.16 * mix(kN(p * vec2(1.5, 14.0) + cell * 3.1), 0.5, smoothstep(0.03, 0.09, px.y));
  c += vec3(0.05, 0.045, 0.04) * smoothstep(0.45, 0.85, kN(p * 0.55 + 4.0));
  vec2 e = min(f, 1.0 - f) * sz;
  float seam = max(kFine(e.x, 0.007, px.x), kFine(e.y, 0.007, px.y));
  c *= 1.0 - seam * 0.65;
  vec2 row = abs(fract(p / 0.3) - 0.5) * 0.3;      // screws every 30 cm, 3 cm in from a seam
  float screw = max(kFine(abs(e.x - 0.03), 0.012, px.x) * kFine(row.y, 0.012, px.y), kFine(abs(e.y - 0.03), 0.012, px.y) * kFine(row.x, 0.012, px.x));
  c += screw * 0.18;
  return c;
}
`;
// (the edge as sharp as a pixel, or 10 cm; what is built stands over that)
const POURED_GLSL = `float kPoured = vConc; if (vConc < ${FLOORED.toFixed(3)}) { float kw = max(fwidth(vConc) * 0.7, ${(FLOORED * 0.05 / EDGE_REACH).toFixed(5)}); kPoured = ${FLOORED.toFixed(3)} * smoothstep(${(FLOORED / 2).toFixed(3)} - kw, ${(FLOORED / 2).toFixed(3)} + kw, vConc); }\n`;
// where the floor ends: a smooth rim a hand or two wide, a joint inside it, and earth against its outside. (Until Jan 2027 a bright line lay round every real park)
const PARK_RIM = 0.3, RIM_GLSL = `{ float km = (vConc / ${FLOORED.toFixed(3)} - 0.5) * ${(EDGE_REACH * 2).toFixed(1)}, kw = fwidth(vConc) * ${(EDGE_REACH * 2 / FLOORED).toFixed(2)} + 0.004; if (km > -0.3 && km < 0.6) diffuseColor.rgb *= 1.0 - 0.45 * kFine(abs(km - ${PARK_RIM}), 0.01, kw) + 0.05 * smoothstep(-0.02, 0.02, km) * smoothstep(${(PARK_RIM + 0.02).toFixed(2)}, ${(PARK_RIM - 0.02).toFixed(2)}, km) - 0.4 * kFine(abs(km + 0.05), 0.05, kw + 0.04); }`;
// a painted bowl is painted up to its coping: a wall takes the color that lies this far (m) in front of it. Its own place is on the rim, where the paint ends, in steps
const PAINT_IN = '0.4', PAINT_DOT = '0.08';      // (dot: about one of the picture's, m. At an edge the color is read a dot and a half further in: between paint and nothing it comes out darker than either)
const PARK_FLOOR = [0.6, 0.575, 0.53];      // (years of wheels and rain: darker than what was built on it, which stands out then)
function concreteMaterial(mat, base = [0.74, 0.72, 0.68], mixAttr = null, walk = false, pave = null, verge = null, floor = false, paint = null) {      // (pave: how the sidewalks are laid here, localpave.js; floor: the share of concrete is a park's floor, geo.js pouredFloor)
  const share = floor ? 'kPoured' : 'vConc';
  mat.userData.kBase = base; if (!floor) mat.userData.snow = walk ? SNOW.on.walk : SNOW.on.swept;
  // the tint is written into the shader, so it has to be part of the program's key (piers, parapets and paving differ)
  mat.customProgramCacheKey = () => 'concrete' + base.join() + (mixAttr || '') + (floor ? 'floor' : '') + (paint ? 'paint' : '') + (walk ? 'walk' + (pave || '') + (verge === null ? '' : 'verge' + verge.toFixed(2)) : '');
  mat.onBeforeCompile = (sh) => {
    withNoise(sh);
    sh.vertexShader = (mixAttr ? `attribute float ${mixAttr};\nvarying float vConc;\n` : '') + 'varying vec3 vWp;\nvarying vec3 vWn;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${mixAttr ? `vConc = ${mixAttr};` : ''}\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWn = normalize(mat3(modelMatrix) * objectNormal);`);
    sh.fragmentShader = (mixAttr ? 'varying float vConc;\n' : '') + 'varying vec3 vWp;\nvarying vec3 vWn;\n' + sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE_GLSL + '\n').replace('#include <map_fragment>', `#include <map_fragment>\n${mixAttr ? `if (${share} > 0.001) ` : ''}diffuseColor.rgb = mix(diffuseColor.rgb, kConcrete(vec3(${base.join(', ')}), vWp, vWn), ${mixAttr ? share : '1.0'});${floor ? '\n' + RIM_GLSL : ''}`);
    if (floor) sh.fragmentShader = sh.fragmentShader.replace('void main() {', `void main() {\n${POURED_GLSL}`);
    // what the park is painted (traced.js), worn as the concrete under it is
    if (paint) { sh.uniforms.uPaint = { value: paint.tex }; sh.uniforms.uPaintAt = { value: paint.at }; sh.fragmentShader = 'uniform sampler2D uPaint;\nuniform vec4 uPaintAt;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n//paint').replace(/(\/\/paint[^\n]*\n[^\n]*\n)/, `$1{ vec2 kq = (vWp.xz + vWn.xz * ${PAINT_IN} - uPaintAt.xy) * uPaintAt.zw; if (kPoured > 0.5 && kq.x > 0.0 && kq.y > 0.0 && kq.x < 1.0 && kq.y < 1.0) { vec4 kp = texture2D(uPaint, kq); float ke = clamp((kp.a - 0.5) / clamp(fwidth(kp.a) * 1.5, 0.12, 1.0) + 0.5, 0.0, 1.0); if (ke > 0.01 && kp.a > 0.01) { if (kp.a < 0.98) { vec2 kt = uPaintAt.zw * ${PAINT_DOT}, kg = vec2(textureLod(uPaint, kq + vec2(kt.x, 0.0), 0.0).a - textureLod(uPaint, kq - vec2(kt.x, 0.0), 0.0).a, textureLod(uPaint, kq + vec2(0.0, kt.y), 0.0).a - textureLod(uPaint, kq - vec2(0.0, kt.y), 0.0).a); vec4 kc = textureLod(uPaint, kq + kg / max(length(kg), 0.01) * kt * 1.5, 0.0); if (kc.a > kp.a) kp.rgb = kc.rgb / kc.a * kp.a; } float kw = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)) / 0.56; diffuseColor.rgb = mix(diffuseColor.rgb, kp.rgb / max(kp.a, 0.01) * mix(0.9, kw, 0.75), ke * 0.92); } } }\n`); }
    if (walk) { sh.vertexShader = 'attribute vec3 walk;\nvarying vec3 vWalk;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWalk = walk;'); sh.fragmentShader = 'varying vec3 vWalk;\n' + sh.fragmentShader.replace('diffuseColor.rgb = mix(diffuseColor.rgb, kConcrete(', `if (vWalk.z > 0.5) { diffuseColor.rgb = kSidewalk(vec3(0.72, 0.71, 0.68), vWp, vWalk.xy);${verge === null ? '' : ' if (vWalk.z > 1.5) { vec3 kWas = diffuseColor.rgb; diffuseColor.rgb = kVerge(kWas, vWp.xz, vWalk.xy); kLawn = step(0.004, distance(kWas, diffuseColor.rgb)); }'} } else diffuseColor.rgb = mix(diffuseColor.rgb, kConcrete(`).replace('if (vConc > 0.001) if', 'if').replace('#include <map_fragment>', '#include <map_fragment>').replace('void main() {', curbGLSL(pave) + (verge === null ? '' : 'float kLawn = 0.0;\n' + lawnGLSL(verge)) + '\nvoid main() {'); }
  };
  return mat;
}

// The concrete of a real park in its own color (traced.js toneOf): Denver's is the red of its sandstone. where: GLSL, which of a mesh's concrete is the park's
const PARK_TONE = { value: new THREE.Vector3(1, 1, 1) };
function toned(mat, where = '') {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => { prev(sh, r); sh.uniforms.uTone = PARK_TONE; sh.fragmentShader = 'uniform vec3 uTone;\n' + sh.fragmentShader.replaceAll('kConcrete(vec3(', `kConcrete(${where ? `(${where} ? uTone : vec3(1.0))` : 'uTone'} * vec3(`); };
  mat.customProgramCacheKey = () => key() + 'tone' + where; return mat;
}

// Baked ambient occlusion (ao.js) sampled in world space: darkens ground at ramp bottoms, beside
// ledges and inside bowls. Chains any onBeforeCompile already on the material (concrete). Only
// upward-facing surfaces take it (walls would sample the cell they stand on).
// contact-shadow size/opacity for a rider `up` metres above the ground (tested)
export function blobSize(up) {
  const u = Math.max(0, up);
  return { size: 0.9 + Math.min(1.2, u * 0.25), opacity: Math.max(0.12, 0.6 - u * 0.09) };
}
const UP = new THREE.Vector3(0, 1, 0), BANK = new THREE.Vector3(), TURNED = new THREE.Quaternion();
/** How the ground lies under that shadow: [slope along x, slope along z]. at(x, z): its height. Not over a ledge or a curb, where it is two grounds: 0 there */
export function lieUnder(at, x, z, e = 0.35) {
  const h = at(x, z), way = (a, b) => (Math.abs(a + b - 2 * h) > 0.12 || Math.abs(a - b) > 4 * e ? 0 : (b - a) / (2 * e)); return [way(at(x - e, z), at(x + e, z)), way(at(x, z - e), at(x, z + e))];
}

/** The skirt past the edge of the map, joined to what lies there, or you look under it at the sky. g: a ring of two rows lying flat (RingGeometry), lifted in place.
    sea(x, z): how high the water is there, or null; ground(x, z): the land; flat: how high the far land lies; under: the hills have come, so only its water is wanted, and the rest goes under them */
export function joinSkirt(g, { sea, ground, flat, under = false }) {
  const p = g.attributes.position, n = p.count / 2, wet = Array.from({ length: n }, (_, i) => sea(p.getX(i), p.getZ(i))), seen = wet.filter((l) => l != null), low = seen.length ? Math.min(...seen) : flat;
  for (let i = 0; i < n; i++) { const l = wet[i], [a, b] = l != null ? [l - 0.03, l - 0.03] : under ? [low - 0.5, low - 0.5] : [ground(p.getX(i), p.getZ(i)) - 0.1, flat]; p.setY(i, a); p.setY(i + n, b); }
  p.needsUpdate = true; g.computeBoundingSphere(); return g;
}

// 1 while real shadow maps are off (Low): the baked sun shadows stand in for them
const BAKED_SUN = { value: new THREE.Vector3(1, 1, 1) }, UP_LIGHT = [0, 0, 0], SUN_LIGHT = [0, 0, 0], SHADED = [1, 1, 1];      // what a painted shadow leaves of each color (skyprobe.js paintedShade); 1: there are real ones
const aoUniforms = (ao) => ao.u || (ao.u = { uKAO: { value: ao.tex }, uKAOr: { value: new THREE.Vector3(ao.half, 1 / (ao.half * 2), 1) } });
let noShade = null;      // (nothing in the way of the light, anywhere)
const openGround = (half) => { if (!noShade) { noShade = new THREE.DataTexture(new Uint8Array([255, 255]), 1, 1, THREE.RGFormat); noShade.needsUpdate = true; } return { u: { uKAO: { value: noShade }, uKAOr: { value: new THREE.Vector3(half, 1 / (half * 2), 0) } } }; };
// flat: all of it is ground (a street has no walls). In a real place the picture comes later (shelter.js): ao.u holds what is there now
function withAO(mat, ao, flat = false) {
  if (!ao) return mat;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    Object.assign(sh.uniforms, aoUniforms(ao));
    sh.uniforms.uKSun = BAKED_SUN; if (!flat) sh.uniforms.uTopsTo = TOPS.to;      // (a side that stands up in the ground's shade gets no sun; one that faces away from it has none as it is)
    if (flat) { if (!sh.vertexShader.includes('varying vec3 vWp;')) { sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;'); sh.fragmentShader = 'varying vec3 vWp;\n' + sh.fragmentShader; } }
    else if (!sh.vertexShader.includes('varying vec3 vWp;')) {
      sh.vertexShader = 'varying vec3 vWp;\nvarying vec3 vWn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWn = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = 'varying vec3 vWp;\nvarying vec3 vWn;\n' + sh.fragmentShader;
    }
    sh.fragmentShader = `uniform sampler2D uKAO;\nuniform vec3 uKAOr;\nuniform vec3 uKSun;\nfloat kSunny = 1.0;${flat ? '' : '\nuniform vec3 uTopsTo; float kStands = 1.0;'}\n` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{ vec2 kl = texture2D(uKAO, (vWp.xz + uKAOr.x) * uKAOr.y).rg;
  float up = uKAOr.z${flat ? '' : ' * smoothstep(0.15, 0.6, abs(vWn.y)), side = dot(vWn, uTopsTo) > 0.0 ? uKAOr.z - up : 0.0; kStands = 1.0 - (1.0 - kl.g) * side'};
  diffuseColor.rgb *= mix(1.0, kl.r, up);
  diffuseColor.rgb *= mix(vec3(1.0), uKSun, (1.0 - kl.g) * up); kSunny = mix(1.0, kl.g, up${flat ? '' : ' + side'}); }`)
      // (and no low sun glancing off a street that lies in the shade)
      .replace('#include <lights_fragment_end>', `#ifndef USE_SHADOWMAP\n  reflectedLight.directSpecular *= kSunny;${flat ? '' : ' reflectedLight.directDiffuse *= kStands;'}\n#endif\n#include <lights_fragment_end>`);
  };
  const key = mat.customProgramCacheKey.bind(mat), tag = (flat ? 'kaof|' : 'kao|') + (prev ? prev.toString() : '') + '|' + JSON.stringify(mat.userData.kBase || null);
  mat.customProgramCacheKey = () => key() + tag;
  return mat;
}

// (the sides of ramps, rampside.js, are lit by the way they face)
const sideNormal = (f) => f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (kS > 0.5) normal = normalize((viewMatrix * vec4(kG, 0.0)).xyz);');

// Ramp decks and wooden transitions: skatelite in the shader (kSkatelite), world-space like concrete.
function skateliteMaterial(mat) {
  mat.userData.kBase = 'skatelite'; mat.userData.snow = SNOW.on.swept;
  mat.onBeforeCompile = (sh) => {
    withNoise(sh);
    sh.vertexShader = 'varying float vWood;\nvarying vec3 vWp;\nvarying vec3 vWn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWood = uv.x;\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWn = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = 'varying float vWood;\nvarying vec3 vWp;\nvarying vec3 vWn;\n' + sideNormal(sh.fragmentShader).replace('#include <common>', '#include <common>\n' + NOISE_GLSL + SIDE_GLSL + '\n').replace('#include <map_fragment>', `#include <map_fragment>
vec3 kG = kFacing(vWp); float kS = step(abs(vWn.y), 0.5) * step(vWood, 1.5);
diffuseColor.rgb = kS > 0.5 ? kSide(vWood > 0.5 ? vec3(0.0) : kConcrete(vec3(0.72, 0.70, 0.67), vWp, kG), vWp, kG, vWood) : vWood > 2.5 ? kConcrete(vec3(0.79, 0.76, 0.72), vWp, vWn) : kSkatelite(vWp, vWn);`);
  };
  return mat;
}

// The park's sculpted surface (ramps, bowls, banks): poured concrete, or skatelite where the vertex
// attribute `wood` is 1 (mega ramps, minis, halfpipes, vert ramps).
function parkMaterial(mat, base) {
  mat.userData.snow = SNOW.on.swept;
  mat.userData.kBase = ['park', ...base];
  mat.onBeforeCompile = (sh) => {
    withNoise(sh);
    sh.vertexShader = 'attribute float wood;\nvarying float vWood;\nvarying float vSide;\nvarying vec3 vWp;\nvarying vec3 vWn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWood = wood;\nvSide = uv.x;\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWn = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = 'varying float vWood;\nvarying float vSide;\nvarying vec3 vWp;\nvarying vec3 vWn;\n' + sideNormal(sh.fragmentShader).replace('#include <common>', '#include <common>\n' + NOISE_GLSL + SIDE_GLSL + '\n').replace('#include <map_fragment>', `#include <map_fragment>
vec3 kG = kFacing(vWp); float kS = step(0.5, vSide) * step(abs(kG.y), 0.6);
if (kS > 0.5) diffuseColor.rgb = kSide(vWood > 0.5 ? vec3(0.0) : kConcrete(vec3(${base.join(', ')}), vWp, kG), vWp, kG, vWood);
else if (vWood > 0.999) diffuseColor.rgb = kSkatelite(vWp, vWn);
else { diffuseColor.rgb = kConcrete(vec3(${base.join(', ')}), vWp, vWn); if (vWood > 0.001) diffuseColor.rgb = mix(diffuseColor.rgb, kSkatelite(vWp, vWn), vWood); }`);
  };
  return mat;
}

// kinds of Kickline City spot whose ramps are wood, not concrete (bowls, pools and ditches stay concrete)
export const WOOD_KINDS = new Set(['Mega ramp', 'Mini ramp', 'Halfpipe', 'Vert']);
export function isWoodAt(world, x, z) {
  const sp = world.spotAt && world.spotAt(x, z);
  if (!sp || !WOOD_KINDS.has(sp.kind)) return false;
  for (const f of world.cellAt(x, z).neg) if (featureHeight(f, x, z) !== null) return false;   // a pool dug in
  return true;
}

// A lumpy broadleaf crown: a few overlapping blobs with jittered corners, about 1 m in radius.
export function crownGeometry(detail = 1, blobs = 5) {
  const r = rng(77), parts = [[0, 0, 0, 0.82], [0.42, -0.12, 0.18, 0.6], [-0.36, -0.08, -0.26, 0.62], [0.05, 0.34, -0.1, 0.58], [-0.1, -0.2, 0.42, 0.55]];
  const pos = [];
  for (const [x, y, z, k] of parts.slice(0, blobs)) {
    const g = new THREE.IcosahedronGeometry(k, detail).toNonIndexed(), p = g.attributes.position;
    const jit = new Map();
    for (let i = 0; i < p.count; i++) {
      const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
      if (!jit.has(key)) jit.set(key, 0.82 + r() * 0.32);
      const j = jit.get(key);
      pos.push(x + p.getX(i) * j, y + p.getY(i) * j * 0.9, z + p.getZ(i) * j);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

// One street lamp (8 m, arm toward +z) as a single geometry: plinth, tapered pole, arm. Instances scale y.
export const LAMP_H = 8;
export function lampGeometry(low = false) {
  const sides = low ? 5 : 8;
  const parts = [
    new THREE.CylinderGeometry(0.15, 0.18, 0.55, sides).translate(0, 0.275, 0),
    new THREE.CylinderGeometry(0.055, 0.095, LAMP_H, sides, 1, true).translate(0, LAMP_H / 2, 0),
    new THREE.BoxGeometry(0.07, 0.07, 1.6).rotateX(-0.12).translate(0, LAMP_H - 0.1, 0.8),
  ];
  return mergeParts(parts);
}

// A fire hydrant, 0.8 m tall: flange, barrel, bonnet, two hose nozzles.
export function hydrantGeometry(low = false) {
  const n = low ? 6 : 10;
  return mergeParts([
    new THREE.CylinderGeometry(0.17, 0.17, 0.05, n).translate(0, 0.165, 0),
    new THREE.CylinderGeometry(0.12, 0.13, 0.5, n).translate(0, 0.42, 0),
    new THREE.CylinderGeometry(0.15, 0.15, 0.05, n).translate(0, 0.69, 0),
    new THREE.SphereGeometry(0.12, n, low ? 3 : 5, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.7, 0),
    new THREE.CylinderGeometry(0.05, 0.05, 0.34, low ? 5 : 8).rotateZ(Math.PI / 2).translate(0, 0.5, 0),
  ]);
}

// Traffic light lenses: where the lit one sits on the head, and its colour
const LENS_Y = { red: 0.32, yellow: 0, green: -0.32 };
const LENS_COL = { red: 0xff3b2f, yellow: 0xffc21a, green: 0x3cff8a };

// Geometries merged into one (non-indexed), so a group of parts is one instanced draw.
function mergeParts(parts) {
  const pos = [], nor = [];
  for (const g of parts) {
    const n = g.index ? g.toNonIndexed() : g;
    pos.push(...n.attributes.position.array); nor.push(...n.attributes.normal.array);
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}

// A parked car in unit size (width 1, height 1, length 1, facing +z), scaled per instance to its real
// size. body: the painted shell cut from a side profile (bumpers, sloped hood and boot, wheel arches,
// sides leaning in above the belt line) plus the roof. dark: glasshouse, tyres, hubs and lamps, coloured
// per vertex so it stays one draw call. Wheels are made elliptical here so they come out round on a
// 1.5 m tall, 4.6 m long car. low: the old two-box car.
// The other kinds (carkinds.js) are the same corners elsewhere: how far each moves is kept beside it (carview.js MOVES),
// and carMaterial does the moving.
export function carGeometry(low = false) {
  const make = low ? carBoxes : plainCar, g = make(PLAIN.sedan), away = (a, from) => new THREE.BufferAttribute(a.map((v, i) => v - from[i]), 3);
  for (const [kind, names] of Object.entries(CAR_MOVES)) { const k = make(PLAIN[kind]); for (const part of ['body', 'dark']) ['position', 'normal'].forEach((q, i) => g[part].setAttribute(names[i], away(k[part].attributes[q].array, g[part].attributes[q].array))); }
  g.dark.setAttribute('aPane', plainPanes(g.dark.attributes, PLAIN.sedan, low));
  for (const part of ['body', 'dark']) indexed(g[part]);
  return g;
}
// What the good car's windows know of themselves (carview.js PANES), for the plain one's: m from the middle of the pane, how far up it, 2: two seats
// behind it, 3: and posts painted on it (Low, where posts of their own cost too much). Its glass is what comes first in the dark part, a face at a time.
function plainPanes({ position: p, color: c }, K, low) {
  const out = new Float32Array(p.count * 3), [lo, hi, f, b] = K.cab; let n = 0; while (n < p.count && Math.abs(c.getX(n) - c.getX(0)) + Math.abs(c.getZ(n) - c.getZ(0)) < 1e-6) n++;
  for (let i = 0; i < n; i += 6) { const flat = [...Array(6).keys()].every((k) => Math.abs(p.getY(i + k) - p.getY(i)) < 1e-6); if (flat) continue; let across = false; for (let k = 1; k < 6; k++) if (Math.sign(p.getX(i + k)) !== Math.sign(p.getX(i))) across = true; for (let k = 0; k < 6; k++) out.set([across ? p.getX(i + k) * 1.82 : (p.getZ(i + k) - (f + b) / 2) * 3.68, (p.getY(i + k) - lo) / (hi - lo), low && !across ? 3 : 2], (i + k) * 3); }
  // its lamps and grille, a face at a time, have the good car's lenses and slats (carview.js FACE): m from their inner end, how far up them, which
  const is = (i, hex) => { const q = is[hex] || (is[hex] = new THREE.Color(hex)); return Math.abs(c.getX(i) - q.r) + Math.abs(c.getY(i) - q.g) + Math.abs(c.getZ(i) - q.b) < 1e-4; };
  for (let i = n; i + 6 <= p.count;) {
    const what = is(i, CAR_TRIM.head) || is(i, CAR_TRIM.lens) ? LAMP.head : is(i, CAR_TRIM.tail) ? LAMP.tail : is(i, CAR_TRIM.grille) ? LAMP.grille : 0; if (!what) { i++; continue; }
    const X = [0, 1, 2, 3, 4, 5].map((k) => Math.abs(p.getX(i + k))), Y = X.map((_, k) => p.getY(i + k)), y0 = Math.min(...Y), y1 = Math.max(...Y), x0 = Math.min(...X), wide = Math.max(...X) - x0 > 0.05 || what === LAMP.grille;
    if (y1 - y0 > 0.02 && wide) for (let k = 0; k < 6; k++) out.set([what === LAMP.grille ? p.getX(i + k) * 1.82 : (X[k] - x0) * 1.82, (Y[k] - y0) / (y1 - y0), what], (i + k) * 3);
    i += 6;
  }
  return new THREE.BufferAttribute(out, 3);
}
// the posts between its windows, in the body's color: at the front, in the middle and at the back of each side
function posts(K, w, wide) {
  const [lo, hi, f, b, tf, tb] = K.cab, pos = []; for (const s of [-1, 1]) for (const [t0, t1] of [[-0.01, 0.07], [0.47, 0.53], [0.9, 1.01]]) {
    const at = (t, up) => [s * ((w / 2) * (up ? wide : 1) + 0.006), up ? hi : lo, up ? tf + (tb - tf) * t : f + (b - f) * t], q = [at(t0, 0), at(t1, 0), at(t1, 1), at(t0, 1)]; for (const i of s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) pos.push(...q[i]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
// Each kind in the unit car. wheel: how high its middle, and half of its height; arch: what it turns in; sill, tail and
// nose: the outline under it, up the back and over the front (z, y); cab: the glass, from y to y, front and back at its
// foot (z, z) and at the roof; roof: z to z; lamp: how high its lamps are against a sedan's; panel: a van's metal sides
// (z, z, y, y); bed: a pickup's (z, z, y); box: the lower body on Low (y, y)
const CAB = { tail: [[-0.5, 0.24], [-0.5, 0.5], [-0.48, 0.6], [-0.42, 0.655], [-0.33, 0.67]], nose: [[0.12, 0.68], [0.3, 0.655], [0.43, 0.62], [0.49, 0.56], [0.5, 0.45], [0.5, 0.25]] };
const PLAIN = {
  sedan: { wheel: 0.21, arch: 0.255, sill: 0.17, ...CAB, cab: [0.67, 0.97, 0.12, -0.33, -0.005, -0.235], roof: [-0.005, -0.235], lamp: 1, box: [0.2, 0.66] },
  suv: { wheel: 0.21, arch: 0.255, sill: 0.17, ...CAB, cab: [0.67, 0.97, 0.13, -0.47, 0.012, -0.41], roof: [0.01, -0.41], lamp: 1, box: [0.2, 0.66] },
  pickup: { wheel: 0.194, arch: 0.236, sill: 0.17, tail: [[-0.5, 0.24], [-0.5, 0.5], [-0.497, 0.59], [-0.47, 0.625], [-0.33, 0.63]], nose: [[0.12, 0.635], [0.3, 0.62], [0.43, 0.587], [0.49, 0.55], [0.5, 0.45], [0.5, 0.25]], cab: [0.62, 0.975, 0.17, -0.202, 0.03, -0.182], roof: [0.025, -0.182], lamp: 0.94, bed: [-0.21, -0.478, 0.64], box: [0.18, 0.62] },
  van: { wheel: 0.16, arch: 0.195, sill: 0.14, tail: [[-0.5, 0.2], [-0.5, 0.42], [-0.497, 0.55], [-0.47, 0.575], [-0.33, 0.58]], nose: [[0.283, 0.58], [0.35, 0.558], [0.43, 0.51], [0.49, 0.455], [0.5, 0.38], [0.5, 0.2]], cab: [0.56, 0.975, 0.313, -0.49, 0.1, -0.47], roof: [0.095, -0.472], lamp: 0.83, panel: [0.0, -0.488, 0.57, 0.972], box: [0.15, 0.58] },
};
// what only one kind has: a box, or a speck inside the others
const speck = (g) => { g.attributes.position.array.fill(0); for (let i = 1; i < g.attributes.position.count * 3; i += 3) g.attributes.position.array[i] = 0.4; return g; };
// (a box's faces: +x, -x, top, bottom, +z, -z; the ones nobody can see are left out)
const faces = (g, keep) => { g.setIndex(Array.from(g.index.array).filter((_, i) => keep.includes(Math.floor(i / 6)))); return g; };
const vanSides = (K, wide = 0.835) => { const g = faces(new THREE.BoxGeometry(wide, 1, 1), [0, 1, 5]); if (!K.panel) return speck(g); const [a, b, lo, hi] = K.panel, p = g.attributes.position; g.scale(1, hi - lo, a - b).translate(0, (lo + hi) / 2, (a + b) / 2); for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.9) p.setX(i, p.getX(i) * 0.93); g.computeVertexNormals(); return g; };
const truckBed = (K) => { const g = new THREE.PlaneGeometry(0.76, 1).rotateX(-Math.PI / 2); if (!K.bed) return speck(g); const [a, b, y] = K.bed; return g.scale(1, 1, a - b).translate(0, y, (a + b) / 2); };
// a taxi's sign: a speck over the roof, and where its corners go is kept where the SUV's would be (carview.js OVER)
const cabSign = (K) => { const g = faces(new THREE.BoxGeometry(0.33, 0.075, 0.033), [0, 1, 2, 4, 5]); if (K !== PLAIN.suv) { speck(g); return g.translate(0, 1.01 - 0.4, -0.09); } return g.translate(0, 1.028, -0.09); };
const glassOf = (K, w, wide) => { const [lo, hi, f, b, tf, tb] = K.cab, g = new THREE.BoxGeometry(w, hi - lo, f - b).translate(0, (lo + hi) / 2, (f + b) / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > (lo + hi) / 2) { p.setX(i, p.getX(i) * wide); p.setZ(i, p.getZ(i) > (f + b) / 2 ? tf : tb); } g.computeVertexNormals(); return g; };
// smooth where the real car bends, sharp where it folds: a unit car's corners, normals worked out at real size
function smoothUnit(pos) {
  const size = [1.82, 1.5, 4.6], g = new THREE.BufferGeometry(), soft = softNormals(Float32Array.from(pos, (v, i) => v * size[i % 3])); for (let i = 0; i < soft.length; i += 3) { const v = [0, 1, 2].map((c) => soft[i + c] * size[c]), l = Math.hypot(...v) || 1; for (let c = 0; c < 3; c++) soft[i + c] = v[c] / l; }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(soft, 3)); return g;
}
let sides = null;                                                              // one way of cutting the side up, for all kinds
function plainCar(K) {
  // side profile (z forward, y up), around the outline: under the car rearward, over the top forward
  const prof = [[0.47, K.sill]];
  for (const zc of [0.31, -0.31]) {
    const rz = 0.092, ry = K.arch, wy = K.wheel - 0.01;
    for (let k = 0; k <= 6; k++) { const a = (k / 6) * Math.PI; prof.push([zc + rz * Math.cos(a), wy + ry * Math.sin(a) - (k === 0 || k === 6 ? 0.03 : 0)]); }
  }
  prof.push([-0.47, K.sill], ...K.tail, ...K.nose);
  const halfW = (y) => 0.5 - Math.max(0, y - 0.5) * 0.18;            // sides lean in above the belt line
  const pos = [];
  const tri = (a, b, c, want) => {
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    if (n.dot(want) < 0) [b, c] = [c, b];
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  const V = (x, z, y) => new THREE.Vector3(x, y, z);
  const tris = (sides = sides || THREE.ShapeUtils.triangulateShape(prof.map(([z, y]) => new THREE.Vector2(z, y)), []));
  for (const sd of [-1, 1]) for (const [a, b, c] of tris) {
    const P = [a, b, c].map((i) => V(sd * halfW(prof[i][1]), prof[i][0], prof[i][1]));
    tri(P[0], P[1], P[2], new THREE.Vector3(sd, 0, 0));
  }
  // the skin around the profile; outward = away from the outline's inside
  const area = prof.reduce((s, p, i) => { const q = prof[(i + 1) % prof.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  for (let i = 0; i < prof.length; i++) {
    const [z0, y0] = prof[i], [z1, y1] = prof[(i + 1) % prof.length];
    const out = area > 0 ? new THREE.Vector3(0, -(z1 - z0), y1 - y0) : new THREE.Vector3(0, z1 - z0, -(y1 - y0));
    const a = V(-halfW(y0), z0, y0), b = V(halfW(y0), z0, y0), c = V(halfW(y1), z1, y1), d = V(-halfW(y1), z1, y1);
    tri(a, b, c, out); tri(a, c, d, out);
  }
  const shell = smoothUnit(pos);
  const roof = new THREE.BoxGeometry(0.76, 0.03, K.roof[0] - K.roof[1]).translate(0, 0.982, (K.roof[0] + K.roof[1]) / 2);
  const body = mergeParts([shell, roof, vanSides(K), posts(K, 0.82, 0.92)]);
  // glasshouse: wide at the belt, narrower and shorter at the roof (raked windscreen, rear window)
  const parts = [[glassOf(K, 0.82, 0.92), CAR_TRIM.glass], [truckBed(K), CAR_TRIM.bed], [cabSign(K), CAR_TRIM.sign]];
  for (const [wx, wz] of [[-0.42, 0.31], [0.42, 0.31], [-0.42, -0.31], [0.42, -0.31]]) {
    parts.push([new THREE.CylinderGeometry(1, 1, 0.13, 8).rotateZ(Math.PI / 2).scale(1, K.wheel, 0.068).translate(wx, K.wheel, wz), CAR_TRIM.tyre]);
    parts.push([new THREE.CircleGeometry(0.62, 6).rotateY(Math.sign(wx) * Math.PI / 2).scale(1, K.wheel, 0.068).translate(wx + Math.sign(wx) * 0.067, K.wheel, wz), CAR_TRIM.hub]);
  }
  for (const sx of [-1, 1]) {
    parts.push([faces(new THREE.BoxGeometry(0.2, 0.06, 0.02), [0, 1, 2, 3, 4]).translate(sx * 0.32, 0.5 * K.lamp, 0.497), CAR_TRIM.head]);
    parts.push([faces(new THREE.BoxGeometry(0.17, 0.08, 0.02), [0, 1, 2, 3, 5]).translate(sx * 0.35, 0.53 * K.lamp, -0.497), CAR_TRIM.tail]);
  }
  parts.push([faces(new THREE.BoxGeometry(0.44, 0.07, 0.02), [0, 1, 2, 3, 4]).translate(0, 0.36 * K.lamp, 0.502), CAR_TRIM.grille]);
  return { body, dark: mergeColoured(parts) };
}
const CAR_TRIM = { glass: '#27313b', tyre: '#141414', hub: '#9a9da1', head: '#ece9de', lens: '#aebac3', tail: '#a5151d', grille: '#1e2023', bed: '#17181a', sign: '#f6efcf' };
// Low's car past a few steps: the lower body in five slices from nose to tail (sill, belt, and the edge of the hood), so
// the hood falls to the lamps and the corners are rounded, on about as many triangles as the plain box it once was.
// Its wheels stand a hair out of the sides: a dark round where the good car has its arches.
const hull = (K) => {
  const [lo] = K.box, V = (x, y, z) => new THREE.Vector3(x, y, z), pos = [], quad = (a, b, c, d) => { for (const q of [a, b, c, a, c, d]) pos.push(q.x, q.y, q.z); };
  const S = [[K.nose[4], 0.42], [K.nose[2], 0.49], [K.nose[0], 0.5], [K.tail[3], 0.492], [K.tail[1], 0.44]].map(([[z, y], w]) => [V(w - 0.01, lo, z), V(w, y - 0.1, z), V(w - 0.075, y, z)]), m = (q) => V(-q.x, q.y, q.z);
  for (let i = 1; i < S.length; i++) { const A = S[i - 1], B = S[i]; for (const j of [0, 1]) { quad(A[j], B[j], B[j + 1], A[j + 1]); quad(m(B[j]), m(A[j]), m(A[j + 1]), m(B[j + 1])); } quad(A[2], B[2], m(B[2]), m(A[2])); }
  const [N, T] = [S[0], S[4]]; for (const j of [0, 1]) { quad(m(N[j]), N[j], N[j + 1], m(N[j + 1])); quad(T[j], m(T[j]), m(T[j + 1]), T[j + 1]); }
  return smoothUnit(pos);
};
const LOW_WHEEL = 8;                                                             // corners of its round
function carBoxes(K) {
  const body = mergeParts([hull(K), faces(new THREE.BoxGeometry(0.8, 0.04, K.cab[4] - K.cab[5]), [0, 1, 2, 4, 5]).translate(0, 0.98, (K.cab[4] + K.cab[5]) / 2), vanSides(K, 0.88)]);
  const parts = [[faces(glassOf(K, 0.86, 0.9), [0, 1, 4, 5]), CAR_TRIM.glass], [truckBed(K), CAR_TRIM.bed], [cabSign(K), CAR_TRIM.sign]], at = (i) => (i / LOW_WHEEL + 1 / 16) * Math.PI * 2;
  for (const s of [-1, 1]) for (const z of [0.31, -0.31]) {
    const flat = Math.cos(Math.PI / LOW_WHEEL), P = (i, x) => [s * x, K.wheel * (1 + Math.sin(at(i)) / flat), z + Math.cos(at(i)) * 0.068 / flat], pos = [], tri = (a, b, c) => pos.push(...a, ...(s > 0 ? [...c, ...b] : [...b, ...c]));
    for (let i = 1; i < LOW_WHEEL - 1; i++) tri(P(0, 0.503), P(i, 0.503), P(i + 1, 0.503));
    for (const i of [4, 5, 6]) { tri(P(i, 0.503), P(i, 0.36), P(i + 1, 0.36)); tri(P(i, 0.503), P(i + 1, 0.36), P(i + 1, 0.503)); }      // (its tread, where it shows under the sill)
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); parts.push([g, CAR_TRIM.tyre]);
  }
  // lamps on the slope between the bumper and the hood or the trunk, and a dark grille between the front ones' feet
  const pane = (Q, hex) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((i) => Q[i]), 3)); g.computeVertexNormals(); parts.push([g, hex]); };
  const lamp = (d, [z0, y0], [z1, y1], [x0, x1], [t0, t1], hex) => { const at = (x, t) => [d * x, y0 + (y1 - y0) * t + 0.004, z0 + (z1 - z0) * t + d * 0.003]; pane([at(x0, t0), at(x1, t0), at(x1, t1), at(x0, t1)], hex); };
  for (const x of [[0.16, 0.345], [-0.345, -0.16]]) { lamp(1, K.nose[4], K.nose[2], x, [0.12, 0.55], CAR_TRIM.lens); lamp(-1, K.tail[1], K.tail[3], x, [0.06, 0.55], CAR_TRIM.tail); }
  pane([[-0.24, K.box[0] + 0.06, 0.503], [0.24, K.box[0] + 0.06, 0.503], [0.24, K.nose[4][1] - 0.06, 0.503], [-0.24, K.nose[4][1] - 0.06, 0.503]], CAR_TRIM.grille);
  return { body, dark: mergeColoured(parts) };
}
// mergeParts with a flat colour per part (vertex colours)
function mergeColoured(parts) {
  const out = mergeParts(parts.map(([g]) => g)), n = out.attributes.position.count, col = new Float32Array(n * 3);
  let o = 0;
  const c = new THREE.Color();
  for (const [g, hex] of parts) {
    c.set(hex);
    const k = g.index ? g.index.count : g.attributes.position.count;
    for (let i = 0; i < k; i++, o++) { col[o * 3] = c.r; col[o * 3 + 1] = c.g; col[o * 3 + 2] = c.b; }
  }
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

// Roads sit this far above the ground mesh (which is coarser), so the ground never shows through.
const ROAD_LIFT = 0.06, BIKE_DYE = { red: 0xff8a78, green: 0x7ff0a0, blue: 0x7fb4ff, bus: 0xff9a86 };
// the corners of a place's crossings, worked out once for its sidewalks and its asphalt
const CORNERS = new WeakMap(), NO_CORNERS = { corners: [], gutters: new Map() };
function cornersOf(geo, roads, js, size) {
  if (!roads.some((r) => r.gutter)) return NO_CORNERS; const poly = geo.poly && geo.poly.length > 2 ? geo.poly : null;
  if (!CORNERS.has(geo)) CORNERS.set(geo, streetCorners(roads, js, (x, z) => Math.hypot(x, z) < size - 1 && !(poly && pointInPoly(x, z, poly)))); return CORNERS.get(geo);
}

// Points along a polyline no more than `step` apart, so ribbons follow the terrain.
function densify(pts, step) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / step));
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
  }
  return out;
}

// A painted line `off` metres from a road's centre, `wd` wide; dashed (3 m paint, `dash` m gap) or solid.
const onDecks = new WeakMap(), lampsOn = (geo, size) => { const B = geo.bridges; if (!B || !B.decks) return []; if (!onDecks.has(B)) onDecks.set(B, deckLamps(B.decks, size)); return onDecks.get(B); };
const PAINT_COLOR = { yellow: 0xd9a520, white: 0xe8e6df };
function ribbonLine(out, line, nrm, off, wd, dash, yb, skip = null) {
  let along = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z);
    const s0 = along; along += L;
    const pieces = dash ? [] : [[0, L]];
    if (dash) {
      const per = 3 + dash;
      for (let st = Math.ceil(s0 / per) * per - per; st < along; st += per) {
        const p0 = Math.max(0, st - s0), p1 = Math.min(L, st + 3 - s0);
        if (p1 > p0 + 0.05) pieces.push([p0, p1]);
      }
    }
    for (const [p0, p1] of pieces) {
      const t0 = p0 / L, t1 = p1 / L;
      if (skip) {
        const tm = (t0 + t1) / 2;
        if (skip(a.x + (b.x - a.x) * tm, a.z + (b.z - a.z) * tm)) continue;
      }
      const n0 = [nrm[i][0] + (nrm[i + 1][0] - nrm[i][0]) * t0, nrm[i][1] + (nrm[i + 1][1] - nrm[i][1]) * t0];
      const n1 = [nrm[i][0] + (nrm[i + 1][0] - nrm[i][0]) * t1, nrm[i][1] + (nrm[i + 1][1] - nrm[i][1]) * t1];
      const c0 = { x: a.x + (b.x - a.x) * t0, z: a.z + (b.z - a.z) * t0 }, c1 = { x: a.x + (b.x - a.x) * t1, z: a.z + (b.z - a.z) * t1 };
      const v = (c, n, o) => { const x = c.x + n[0] * o, z = c.z + n[1] * o; return [x, yb(x, z) + ROAD_LIFT + 0.012, z]; };
      const A = v(c0, n0, off - wd / 2), B = v(c0, n0, off + wd / 2), C = v(c1, n1, off + wd / 2), D = v(c1, n1, off - wd / 2);
      out.push(...A, ...B, ...C, ...A, ...C, ...D);     // counter-clockwise seen from above
    }
  }
}

// Bike lanes (bikelanes.js): their line, their color, the bicycles on the ground
// The bus lanes (buslanes.js): a solid line beside them, the asphalt red where a country does that, and what is written there
function paintBuses(geo, line, nrm, { bus }, { js, clear, yb, mk }) {
  if (!bus.length) return; const { words, red } = geo.busPaint || busPaint(99, 0, geo.region === 'na'), strokes = busWords(words), near = js.filter((j) => line.some((p) => Math.hypot(p.x - j.x, p.z - j.z) < j.hw + 30));
  for (const q of bus) {
    for (const x of q.lines) ribbonLine(mk.white, line, nrm, x, BUSLANE.line, 0, yb, clear); if (red) ribbonLine(mk.bus, line, nrm, (q.a + q.b) / 2, q.b - q.a - 0.1, 0, yb, clear);
    alongLine(line, BUSLANE.first, BUSLANE.every, (q.a + q.b) / 2, (x, z, dx, dz) => { if (near.some((j) => Math.hypot(x - j.x, z - j.z) < j.hw + BUSLANE.near)) return false; for (const [u, v] of signTriangles(strokes, { x, z }, dx * q.dir, dz * q.dir)) mk.white.push(u, yb(u, v) + ROAD_LIFT + 0.015, v); return true; });
  }
}
// Japan's stop lines with their writing (tomare.js)
function paintStops(geo, out, yb) {
  const words = new Map(); for (const q of (geo.traffic && geo.traffic.marks) || []) {
    const put = (strokes, p, dx, dz) => { for (const [u, v] of signTriangles(strokes, p, dx, dz)) out.push(u, yb(u, v) + ROAD_LIFT + 0.015, v); }; put([[-q.wide / 2, 0, q.wide / 2, 0, TOMARE.line]], q, -q.dx, -q.dz);
    if (q.text) { if (!words.has(q.k)) words.set(q.k, tomareStrokes(q.k)); put(words.get(q.k), q.text, q.text.dx, q.text.dz); }
  }
}
// Something every so many meters along a line, `off` to its right; put(x, z, dx, dz) says whether there was room, or it tries a meter on
function alongLine(line, first, every, off, put) {
  let along = 0, next = first; for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 1e-6) continue; const dx = (b.x - a.x) / l, dz = (b.z - a.z) / l;
    for (; next <= along + l; next += 1) if (put(a.x + dx * (next - along) - dz * off, a.z + dz * (next - along) + dx * off, dx, dz)) next += every - 1;
    along += l;
  }
}
function paintBikes(geo, rd, line, nrm, side, { js, clear, yb, mk }) {
  const { left, right, shared } = side.lanes, t = rd.tags || {}, ow = t.oneway === 'yes' || t.oneway === '1' ? 1 : t.oneway === '-1' ? -1 : 0, drv = geo.left ? -1 : 1; if (!left && !right && !shared) return;
  const near = js.filter((j) => line.some((p) => Math.hypot(p.x - j.x, p.z - j.z) < j.hw + STRIP.near + 2)), close = (x, z, m) => near.some((j) => Math.hypot(x - j.x, z - j.z) < j.hw + m), signs = [];
  for (const [s, q] of [[-1, left], [1, right]]) if (q) {
    ribbonLine(mk.white, line, nrm, s * q.a, 0.12, q.soft ? 1.5 : 0, yb, clear); if (q.car) ribbonLine(mk.white, line, nrm, s * q.b, 0.1, 0, yb, clear);
    const tint = tintOf(q, geo); if (tint) ribbonLine(mk[tint.color], line, nrm, s * (q.a + q.b) / 2, q.b - q.a - 0.12, 0, yb, (x, z) => clear(x, z) || (!tint.all && !close(x, z, STRIP.near)));
    signs.push([s * (q.a + q.b) / 2, q.dir, geo.region === 'na' ? ARROW : BIKE]);
  }
  if (shared && !signs.length) { const W = 2 * rd.hw - side.left - side.right; if (ow) signs.push([(side.left - side.right) / 2, ow, SHARROW]); else if (W >= 4) for (const k of [-1, 1]) signs.push([(side.left - side.right) / 2 + k * Math.min(3, W / 4), k * drv, SHARROW]); }
  for (const [off, dir, sign] of signs) {
    alongLine(line, STRIP.first, STRIP.every, off, (x, z, dx, dz) => { if (close(x, z, 7)) return false; for (const [u, v] of signTriangles(sign, { x, z }, dx * dir, dz * dir)) mk.white.push(u, yb(u, v) + ROAD_LIFT + 0.013, v); return true; });
  }
}

// Up close the satellite photo is a blur (each pixel is 25-50 cm). Add fine world-space detail on top of
// it, by what the photo shows there: grass blades and clumps where it is green, grit and cracks where it is
// paved. Fades out with distance, so far ground keeps the photo as is. Shader only: no extra geometry.
// pave: where the town is paved from the curb to the walls (paving.js): a mask over the ground, { tex, R }.
function groundDetail(mat, pave, relief = true, own = null, turned = 0) {      // (own: how it is paved here, laid along `turned`)
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.customProgramCacheKey = () => 'ground' + relief + (own ? own + turned : '') + key();
  mat.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    sh.uniforms.uStraw = STRAW; sh.uniforms.uPave = { value: pave.tex }; sh.uniforms.uPaveR = { value: new THREE.Vector2(pave.R, 1 / (pave.R * 2)) }; sh.uniforms.uYard = { value: new THREE.Vector2(Math.cos(turned), Math.sin(turned)) };
    withSplat(sh); if (relief) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + RELIEF_GLSL);
    sh.fragmentShader = 'float kPaved = 0.0;\nuniform sampler2D uPave;\nuniform vec2 uPaveR;\n' + sh.fragmentShader.replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\n' + (own ? curbGLSL(own, turned) : '') + (relief ? SPLAT_GLSL : SPLAT_LITE_GLSL) + DAYLIT_GLSL + SUMMER_GLSL + STRAW_GLSL + yardGLSL(relief)).replace('#include <map_fragment>', `#include <map_fragment>
#ifdef K_WATER
      if (!kUnder(vWp))
#endif
      { vec2 laid = texture2D(uPave, (vWp.xz + uPaveR.x) * uPaveR.y).rg; vec3 c0 = kDaylit(diffuseColor.rgb); if (laid.y > 0.004) c0 = kSummer(c0, laid.y);
        // the photo has its own shadows, near black, from another hour of another day: ours are cast. What lies in them is mostly grass and earth
        c0 = diffuseColor.rgb = kLush(mix(vec3(0.078, 0.094, 0.05) * (0.8 + 0.4 * kN(vWp.xz * 0.45)) + c0 * 0.5, c0, smoothstep(0.012, 0.085, dot(c0, vec3(0.3, 0.59, 0.11)))));
        // (each pixel works out only what it shows: no grain under poured concrete, no grass on paving)
        float near = (1.0 - smoothstep(14.0, 70.0, distance(vWp, cameraPosition))) * (1.0 - kPoured);
        if (near > 0.002) {
          // what it is, by its color: green is grass, brown or yellow is earth, gray is paved. How much of each, by patches of its own
          vec2 p = vWp.xz; float green = smoothstep(0.012, 0.05, c0.g - max(c0.r, c0.b) * 0.92), light = dot(c0, vec3(0.3, 0.59, 0.11)), warm = smoothstep(0.4, 0.66, (c0.r - c0.b) / (light + 0.02)) * (1.0 - green), gray = 1.0 - green - warm;
          vec3 c = c0;
          if (gray < 1.0) {
            float big = kN(p * 0.19 + 7.0), mid = kN(p * 0.83 + 3.0);
            float bare = smoothstep(0.7, 0.93, 0.62 * big + 0.38 * mid) + smoothstep(0.94, 0.8, vWn.y), pale = smoothstep(0.1, 0.24, light);
            vec4 share = vec4(green * (1.0 - 0.8 * min(bare, 1.0)), 0.0, 0.0, 0.0); float earth = 1.0 - share.x, stones = smoothstep(0.5, 0.75, 0.6 * mid + 0.4 * (1.0 - big)) * (1.0 - 0.9 * smoothstep(0.2, 0.32, light));       // (no gravel in the sand of a beach)
            share.yzw = earth * vec3((1.0 - pale) * (1.0 - 0.6 * stones), 0.75 * stones, pale * (1.0 - 0.7 * stones));
            // (bare spots in a lawn are the color of earth, as light as the lawn is)
            c = mix(c0, light * vec3(1.26, 0.98, 0.56), 0.6 * green * min(bare, 1.0)) * kSplat(share, p, 1.0);
            c = mix(c, c * vec3(1.08, 1.0, 0.72), green * smoothstep(0.45, 0.2, big) * 0.6);
          }
          if (gray > 0.0) { c = mix(c, c0 * (0.9 + 0.18 * kGrit(p, 60.0, kWide(p))) * (0.94 + 0.12 * kN(p * 2.3)) * kYard(p, c0, light, kWide(p)), gray); kRelief *= 1.0 - gray; }
          kRelief *= max(0.0, near * 3.0 - 2.0); diffuseColor.rgb = mix(c0, c, near);
        }
        if (uStraw > 0.0) diffuseColor.rgb = kStraw(diffuseColor.rgb);
        // the photo's blur between the sidewalk and the walls gives way to paving like the sidewalk's
        float pv = laid.x, pw = max(fwidth(pv), 0.02);
        pv = kPaved = smoothstep(0.5 - pw, 0.5 + pw, pv) * (1.0 - kPoured);
        if (pv > 0.002) diffuseColor.rgb = mix(diffuseColor.rgb, ${own ? 'kFront(vWp.xz)' : 'kConcrete(vec3(0.53, 0.515, 0.465), vWp, vWn)'}, pv); kRelief *= 1.0 - pv; }`);
  };
  return mat;
}

// The ground between the app city's streets and houses, by its plan (lots.js): lawns, courtyards, car parks.
function lotsMaterial(plan, relief = true) {
  const tex = new THREE.DataTexture(plan.px, plan.n, plan.n, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 2; tex.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  mat.userData.lots = tex; mat.userData.snow = SNOW.on.walk;
  mat.addEventListener('dispose', () => tex.dispose());
  mat.customProgramCacheKey = () => 'lots' + relief;
  mat.onBeforeCompile = (sh) => {
    withNoise(sh); withSplat(sh); if (relief) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + RELIEF_GLSL);
    sh.uniforms.uLots = { value: tex }; sh.uniforms.uLotsR = { value: new THREE.Vector2(plan.half, 1 / (plan.half * 2)) };
    sh.vertexShader = 'varying vec3 vWp;\nvarying vec3 vWn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWn = normal;');
    sh.fragmentShader = 'varying vec3 vWp;\nvarying vec3 vWn;\n' + sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE2 + (relief ? SPLAT_GLSL : SPLAT_LITE_GLSL) + LOTS_GLSL).replace('#include <map_fragment>', 'diffuseColor.rgb = kLots(vWp, distance(vWp, cameraPosition));');
  };
  return mat;
}

// Asphalt in the shader (world space): aggregate grain, darker wheel tracks, patches and wear.
// (stone: the place has streets of stone or concrete too, roadstone.js: each point's gutter.x is half the width + 100 x what it is laid with; pave: localpave.js)
function asphaltMaterial(mat, stone = false, pave = null) {
  mat.userData.snow = SNOW.on.road; if (stone) mat.customProgramCacheKey = () => 'roadstone' + (pave || '');
  mat.onBeforeCompile = (sh) => {
    withNoise(sh);
    sh.vertexShader = 'attribute vec3 gutter;\nvarying vec3 vGut;\nvarying vec3 vWp;\nvarying vec2 vRd;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGut = gutter;\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvRd = uv;');
    sh.fragmentShader = 'varying vec3 vGut;\nvarying vec3 vWp;\nvarying vec2 vRd;\n' + sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE_GLSL + '\n' + CURB_GLSL + '\n' + EDGE_GLSL + '\n' + (stone ? roadGLSL(pave) : '')).replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 p = vWp.xz; float lat = abs(vRd.x); vec3 c;
        ${stone ? 'float kind = floor(vGut.x * 0.01 + 0.0005), hw = vGut.x - kind * 100.0; if (kind > 0.5) c = kRoadway(kind, vRd, p); else {' : '{'}
          float m = kN(p * 3.1) * 0.45 + kN(p * 0.7) * 0.35 + kN(p * 0.11) * 0.2;
          c = vec3(0.235, 0.235, 0.245) * (0.82 + 0.3 * m);
          float few = kFew(70.0, kWide(p)); if (few > 0.0) { vec2 gr = kGrain(p * 70.0); c += (step(0.88, gr.x) * 0.065 - step(gr.x, 0.06) * 0.05) * gr.y * few; }
          float track = smoothstep(0.6, 0.0, abs(lat - 1.6)) * 0.05; c -= track;
          float pch = smoothstep(0.62, 0.7, kN(p * 0.05 + 11.0)); c = mix(c, c * 0.78, pch);
        }
        float side = vRd.x < 0.0 ? vGut.y : vGut.z; if (side > 0.0) c = kGutter(c, p, ${stone ? 'hw' : 'vGut.x'} - lat, vRd.y); else if (kIsBare(side)) c = kBareEdge(c, p, ${stone ? 'hw' : 'vGut.x'} - lat);
        diffuseColor.rgb = c; }`);
  };
  return mat;
}

// Leafy crowns in the shader, for the plain instanced blobs of buildTrees: rounded (normals bent out
// from the crown's centre, so light wraps like it does on a real canopy instead of facets), leaf clumps
// from 3D noise (stable per tree), darker underneath, a slow sway in the wind. FOLIAGE_TIME drives the wind
// (render() moves it). near: the trees close by, in sprays of leaves on branches (leaves.js); the same tree's plain
// crown is left out there. Trunks are drawn by it as well (aFol.z below 0: wood).
const common = (a, b) => (b ? common(b, a % b) : a);
// Where a finely cut tile of ground meets a coarser one its points come down onto the straight line the other one draws between its own:
// with a point of the land's rise between them there was a slit, and the sky shone through it, a white line across the lawn.
// (Cut in 20 and in 8, neither has all points of the other: both keep to the 4 they share. Before, such an edge had no height at all, and was a hole.)
// pos: x, y, z of all points, the tile's n x n from `base` on (row by row along x); beside: points a side of the tiles at -x, +x, -z, +z
export function hemTile(pos, base, n, beside) {
  beside.forEach((m, k) => {
    const c = (n - 1) / common(n - 1, m - 1); if (c === 1) return; const at = (b) => (base + (k === 0 ? b : k === 1 ? (n - 1) * n + b : k === 2 ? b * n : b * n + n - 1)) * 3 + 1;
    for (let b = 1; b < n - 1; b++) { const t = (b % c) / c; if (t) { const b0 = b - b % c; pos[at(b)] = pos[at(b0)] * (1 - t) + pos[at(b0 + c)] * t; } }
  });
}
// how many heights are taken along the town's edge: on a hillside 64, one every 39 m, left the ground outside up to 4 m off
export const RIM_POINTS = 256;
/** The rings of the ground outside: close together at the town's edge, where you see how it meets the streets, and wider farther out. pos: a flat ring's points; r0, r1: its radii */
export function spreadRings(pos, r0, r1) {
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), d = Math.hypot(x, z), t = Math.max(0, Math.min(1, (d - r0) / (r1 - r0))), k = (r0 + (r1 - r0) * t ** 1.4) / d; pos.setX(i, x * k); pos.setZ(i, z * k); }
}
const seenFrom = (S) => Math.min(1950, S.R * 1.45);
export const BARE_THIN = 0.6;      // how much of the sun comes through a crown without leaves
export const RIM_FADE = 220, GROUND_TILE = 10, GROUND_ORDER = 3, SKY_ORDER = 9;
const RIM = new THREE.Vector3(60, 50, 80), SIDE = RIM.clone().normalize().toArray();      // where the soft light from the side stands
/** The soft light from the side, rim: { color, intensity }, as three's light of two halves */
export function sideLight(rim, light) { const to = rim.intensity * (SIDE[1] + 1) / 2, off = rim.intensity * (SIDE[1] - 1) / 2, c = rim.color; light.intensity = 1; light.color.setRGB(c.r * to, c.g * to, c.b * to); light.groundColor.setRGB(c.r * off, c.g * off, c.b * off); }
export const FOLIAGE_TIME = { value: 0 };
// Sky light on leaves: with reflections of the sky on, everything else gets part of its light from those instead
export const SKY_K = { value: 1 };
// (and the sun behind a crown comes through it, green and gold: most at its rim, sss.js)
const FOLIAGE_LIGHTS = afterSun(lightThrough({ thin: '(vFol.z < -0.5 ? 0.0 : 0.95)', tint: 'vec3(1.35, 1.35, 0.45)', dense: '(uNear.x > 0.0 ? 0.75 : mix(0.3, 0.75, smoothstep(40.0, 90.0, kDist)))', radius: '1.5' }), THREE.ShaderChunk.lights_fragment_begin.replace('irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );', 'irradiance += uSkyK * getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );'));
// Bark (vLeaf: where on the trunk, m). Rough kinds have ridges that run up the trunk, part and join again, with dark furrows between them, `deep` m; pale smooth
// ones (birch, plane, gum) flake in patches, and a birch has short dark lines round it. Far off, where a furrow is less than a pixel, it is as dark as all of them together.
export const BARK = { deep: 0.012, even: 0.62, pale: [0.17, 0.25], birch: 1.09 };
// A palm's trunk is known by a color no other bark has, more blue than green: rings all the way up, where its old leaves sat, and fine cracks along it
export const PALM_BARK = new THREE.Color(1, 1, 1.25), RINGS = 8.5;      // rings a meter
const BARK_GLSL = `bool kBirch = diffuseColor.r < diffuseColor.g * ${BARK.birch}; float kPale = smoothstep(${BARK.pale[0]}, ${BARK.pale[1]}, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)));
          float kLow = kN3(vLeaf * vec3(5.0, 0.9, 5.0)), kSee = 1.0 - smoothstep(12.0, 30.0, kDist);
          if (diffuseColor.b > diffuseColor.g) {
            float kTurn = kN3(vLeaf * vec3(6.0, 1.3, 6.0)), kUp = vLeaf.y * ${RINGS.toFixed(1)} + kTurn * 0.55, kAt = abs(fract(kUp) - 0.5) * 2.0, kFib = kSee > 0.0 ? kN3(vec3(vLeaf.x * 46.0, vLeaf.y * 6.0, vLeaf.z * 46.0)) : 0.5;
            kBark = mix(0.72, (1.0 - 0.8 * smoothstep(0.66, 0.96, kAt)) * (0.72 + 0.5 * kFib), kSee);
            diffuseColor.rgb = diffuseColor.rgb * vec3(1.0, 1.0, 0.74) * (0.35 + 0.95 * kBark) * (0.82 + 0.36 * kTurn);
          } else if (kPale < 0.5) {
            // plates: long furrows, and cracks across them
            kBark = ${BARK.even};
            if (kSee > 0.0) {
              float kFur = kN3(vec3(vLeaf.x * 23.0, vLeaf.y * 3.4, vLeaf.z * 23.0) + kLow * 1.3), kCrack = kN3(vec3(vLeaf.x * 12.0 + vLeaf.y * 7.0, vLeaf.y * 15.0 - (vLeaf.x - vLeaf.z) * 9.0, vLeaf.z * 12.0 - vLeaf.y * 6.0) + kFur * 1.6 + 7.0);      // (askew, and pushed about by the furrows: along the axes the cracks were courses of brick)
              float kPlate = smoothstep(0.015, 0.16, abs(kFur - 0.5)) * (0.72 + 0.28 * smoothstep(0.01, 0.10, abs(kCrack - 0.5)));
              if (kRidge > 0.0) kPlate *= mix(1.0, 0.6 + 0.8 * kN3(vLeaf * vec3(90.0, 30.0, 90.0)), kRidge);
              kBark = mix(kBark, kPlate, kSee);
            }
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))) * vec3(1.06, 1.0, 0.9), 0.55) * (0.4 + 1.05 * kBark) * (0.75 + 0.5 * kLow);
          } else {
            float kMid = kN3(vec3(vLeaf.x * 15.0, vLeaf.y * 1.7, vLeaf.z * 15.0) + kLow * 2.5), kFlake = mix(0.6, smoothstep(0.47, 0.51, kMid * 0.5 + kLow * 0.5), kSee), kOld = smoothstep(0.60, 0.64, kLow);
            diffuseColor.rgb *= mix(vec3(0.62, 0.6, 0.55), vec3(1.05), kFlake) * mix(vec3(1.0), vec3(0.8, 0.84, 0.72), kOld);
            if (kBirch && kRidge > 0.0) diffuseColor.rgb *= 1.0 - 0.72 * kRidge * smoothstep(0.66, 0.72, kN3(vec3(vLeaf.x * 5.0, vLeaf.y * 34.0, vLeaf.z * 5.0)));
            kBark = kFlake * 0.25;
          }`;
// A palm's crown, and the plainer one for those further off (inview.js)
export const PALM_POINTS = 24;
export function palmCrown() { const g = palmGeometry(); g.userData.far = palmGeometry(true); g.userData.points = PALM_POINTS; return g; }
// The puffs of a crown: how far apart they are (to the unit of vLeaf); kPuffAt: which way out from the middle of the nearest one this is, and how far
export const PUFFS = 0.95;
const PUFF_GLSL = `
vec4 kPuffAt(vec3 p) {
  vec3 i0 = floor(p - 0.5), best = vec3(0.0); float d = 9.0;
  for (int i = 0; i < 8; i++) {
    vec3 c = i0 + vec3(float(i & 1), float((i >> 1) & 1), float(i >> 2)), h = fract(c * vec3(0.1031, 0.1030, 0.0973)); h += dot(h, h.yxz + 33.33); h = fract((h.xxy + h.yxx) * h.zyx);
    vec3 r = p - c - 0.5 - (h - 0.5) * 0.62; float e = dot(r, r); if (e < d) { d = e; best = r; }
  }
  return vec4(best, sqrt(d));
}
`;
export function foliageMaterial({ near = false, kind = 'broad', color = 0xffffff, side = near ? THREE.DoubleSide : THREE.FrontSide } = {}) {
  // (leaves don't shine: plain matt light, a third of the work of the full one on the most layered thing there is)
  const mat = new THREE.MeshLambertMaterial({ color, side });
  mat.userData.foliage = { near, kind };
  mat.customProgramCacheKey = () => 'foliage' + (near ? 1 : 0);
  mat.onBeforeCompile = (sh) => {
    withNoise(sh);
    sh.uniforms.uFolT = FOLIAGE_TIME; sh.uniforms.uNear = kind === 'bush' ? BUSH_U : NEAR_U; sh.uniforms.uSkyK = SKY_K; sh.uniforms.uForm = { value: kind === 'broad' ? 1 : 0 }; if (near) sh.uniforms.uLeaves = { value: leafTexture() }; sh.uniforms.uSkin = { value: skinTexture() }; sh.uniforms.uNeedles = { value: kind === 'pine' ? 1 : 0 };
    sh.vertexShader = `uniform float uFolT;\nuniform vec2 uNear;\nattribute vec3 aFol;\n${near ? 'attribute vec3 aOff;\nvarying float vGrow;\n' : ''}varying vec3 vFol;\nvarying vec3 vLeaf;\nvarying vec3 vCrown;\nvarying float vRim;\n${FORM_GLSL}` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        #ifdef USE_INSTANCING
          vec3 kIp = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
          vec3 kIp = vec3(0.0);
        #endif
        vec3 kSd = kSeed(kIp.xz);
        // (part of it straight out from the middle: a hollow between two boughs is no edge of the crown, or a thin strand was left beyond it)
        vec3 kSkin = normalize(kFormSkin(normal, position, kSd) + ${RIM_OUT.toFixed(2)} * normalize(position));
        if (aFol.z == 0.0) objectNormal = normalize(mix(objectNormal, normalize(position + vec3(0.0, 0.3, 0.0)), 0.75));
        if (aFol.z > -0.5) objectNormal = kFormLight(objectNormal, position, kSd);       // (each bough catches its own light)`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vFol = aFol; float kAway = distance(kIp.xz, cameraPosition.xz);
        ${near ? `vec2 kIw = vec2(1.0);
        #ifdef USE_INSTANCING
          kIw = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
        #endif
        // leaves grow out of the plain crown, one spray after another, and the crown draws in behind them, as you come closer
        vGrow = 1.0 - smoothstep(uNear.y, uNear.x, kAway); float kBack = smoothstep(0.1, 0.55, vGrow);
        transformed = kAway >= uNear.x ? vec3(0.0) : aFol.z > 0.5 ? kFormed(transformed, kSd) + kSquare(aOff, kIw) * clamp(vGrow * 5.0 - fract(dot(position, vec3(7.1, 3.7, 5.3))) * 2.0, 0.0, 1.0) : aFol.z < -0.5 ? transformed : kPuffed(transformed + aOff * (1.0 - kBack), kSd, 1.0 - kBack);`
          : 'if (aFol.z > -0.5) transformed = kAway < uNear.x ? vec3(0.0) : kPuffed(transformed, kSd, 1.0);       // (or drawn with its leaves on instead)'}
        float kSw = ${near ? '' : 'aFol.z < -0.5 ? 0.0 : '}(position.y + 0.9) * 0.03;
        transformed.x += sin(uFolT * 1.1 + kIp.x * 0.21 + kIp.z * 0.13) * kSw;
        transformed.z += sin(uFolT * 0.83 + kIp.z * 0.17) * kSw * 0.7;
        vLeaf = position * 4.6 + kIp * 0.37; vCrown = position;
        #ifdef USE_INSTANCING
if (aFol.z < -0.5) vLeaf = ${near ? 'vec3(aFol.x * length(instanceMatrix[0].xyz), aFol.y * length(instanceMatrix[1].xyz), 0.0)' : 'position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz))'} + vec3(0.0, fract(kIp.x * 0.37 + kIp.z * 0.71) * 40.0, 0.0);      // (bark in meters; on a bough it runs along it)
        #endif`)
      // how squarely you look at the skin there: 0 at the rim
      .replace('#include <project_vertex>', `#include <project_vertex>
        #ifdef USE_INSTANCING
          { mat3 kIm = mat3(instanceMatrix); kSkin = kIm * (kSkin / vec3(dot(kIm[0], kIm[0]), dot(kIm[1], kIm[1]), dot(kIm[2], kIm[2]))); }
        #endif
        vRim = dot(normalize(normalMatrix * kSkin), normalize(-mvPosition.xyz));`);
    sh.fragmentShader = `varying vec3 vFol;\nvarying vec3 vLeaf;\nvarying vec3 vCrown;\nvarying float vRim;\n${near ? 'uniform sampler2D uLeaves;\nvarying float vGrow;\n' : ''}` + plainShadows(sh.fragmentShader)
      .replace('#include <common>', '#include <common>\nuniform float uSkyK; uniform vec2 uNear;\n' + NOISE3 + SKIN_GLSL + PUFF_GLSL)
      .replace('#include <lights_fragment_begin>', FOLIAGE_LIGHTS)
      .replace('#include <color_fragment>', `#include <color_fragment>
        // detail by distance: past ~110 m the fine leaves are smaller than a pixel, so their noise is skipped
        float kDist = length(vViewPosition), kFine = 1.0 - smoothstep(80.0, 110.0, kDist); vec3 kClump = vec3(0.5), kPuffN = vec3(0.0);
        ${near ? `vec4 kT = texture2D(uLeaves, vFol.xy);
        if (vFol.z > 0.5) {       // (none right in front of the camera, and a spray seen on its edge is let go, or it stands there as a green line)
          vec3 kFace = cross(dFdx(vViewPosition), dFdy(vViewPosition)); if (kDist < 1.3 || kT.a < 1.02 - 0.52 * smoothstep(0.04, 0.2, abs(dot(kFace, vViewPosition)) / max(length(kFace) * kDist, 1e-12))) discard;
        }` : ''}
        float kBark = 0.0, kRidge = 1.0 - smoothstep(9.0, 22.0, kDist);
        if (vFol.z < -0.5) {
          ${near ? 'diffuseColor.rgb = vec3(0.16, 0.12, 0.085);' : ''}
          ${BARK_GLSL}
        }${near ? ` else if (vFol.z > 0.5) {                    // a leaf
          vec3 kC = diffuseColor.rgb * (0.3 + 1.7 * kT.r) * (0.62 + 0.42 * smoothstep(-0.9, 0.7, vCrown.y));
          kC = mix(kC, kC * vec3(1.45, 1.2, 0.6), kT.g * 0.7);
          diffuseColor.rgb = mix(kC, vec3(0.075, 0.05, 0.032), kT.b);
        }` : ''} else {
        // a crown is puffs of leaves the size of an arm's reach, each round and lit from its own side, with the dark between them
        float kLeaf = 0.5, kFar = 1.0 - smoothstep(170.0, 330.0, kDist); if (kFine > 0.0) { kClump.y = kN3(vLeaf * 4.3 + 13.0); kLeaf = mix(0.5, kClump.y, kFine); } kClump.x = kLeaf;
        float kNear = 1.0 - smoothstep(35.0, 70.0, kDist);      // single leaf clusters
        if (kNear > 0.0) { vec2 kOne = kSkinAt(vCrown, vLeaf, kLeaf); kClump.z = mix(kLeaf, kOne.x, kNear); kClump.x = mix(kClump.x, kOne.y, kNear); kLeaf = mix(kLeaf, kLeaf * 0.45 + kOne.x * 0.55, kNear); }
        vec4 kP = vec4(0.0, 0.0, 0.0, 0.6); if (kFar > 0.0) kP = kPuffAt(vLeaf * ${PUFFS.toFixed(2)} + 0.9 * (kLeaf - 0.5) * vec3(0.7, 0.5, -0.7)); float kDeep = smoothstep(0.25, 0.95, kP.w + 0.5 * (0.5 - kLeaf)) * kFar; kPuffN = kP.xyz * kFar * (1.0 - 0.5 * kDeep);
        // the outline is puffs too, and leaves: toward the rim, where you look along the crown, you see through between them
        float kThin = (0.1 + 0.55 * kDeep * kDeep + 0.34 * (1.0 - kLeaf) * kFine) * kFar${near ? ' * min(1.0, 2.0 - 2.0 * vGrow)' : ''}; if (vRim < kThin) discard;
        kLeaf = clamp(kLeaf * 0.7 + 0.5 * (0.72 - kDeep), 0.0, 1.0);
        float kGap = smoothstep(0.26, 0.68, kLeaf);
        diffuseColor.rgb *= (0.4 + 0.96 * kGap) * (0.66 + 0.42 * smoothstep(-0.8, 0.8, vCrown.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.1, 0.8), smoothstep(0.7, 0.95, kLeaf) * 0.5);${near ? '\n        diffuseColor.rgb *= 1.0 - 0.6 * smoothstep(0.3, 1.0, vGrow);' : ''} }`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        // each clump of leaves faces its own way, so light breaks up over the crown
        ${near ? 'if (vFol.z > 0.5) normal = normalize(vNormal); else ' : ''}if (kFine > 0.0 && vFol.z > -0.5) normal = normalize(normal + 0.5 * kFine * (kClump - 0.5));
        if (vFol.z == 0.0) normal = normalize(normal + 1.1 * (viewMatrix * vec4(kPuffN, 0.0)).xyz);
        if (vFol.z < -0.5 && kRidge > 0.0) {      // the furrows are deep (not right before your eyes: the noise comes in steps there)
          vec3 kX = dFdx(-vViewPosition), kY = dFdy(-vViewPosition), kR1 = cross(kY, normal), kR2 = cross(normal, kX); float kDet = dot(kX, kR1);
          normal = normalize(max(abs(kDet), 1e-12) * normal - ${(near ? BARK.deep / 2 : BARK.deep).toFixed(4)} * kRidge * smoothstep(0.4, 1.4, kDist) * sign(kDet) * (dFdx(kBark) * kR1 + dFdy(kBark) * kR2));
        }`);
  };
  return mat;
}
// Palm fronds: leaflets cut along each strip (species.js palmGeometry), light through both faces, and a
// livelier sway than a round crown.
export function palmMaterial() {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, side: THREE.DoubleSide, vertexColors: true });
  mat.userData.foliage = { palm: true };
  mat.customProgramCacheKey = () => 'palm';
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uFolT = FOLIAGE_TIME;
    sh.vertexShader = 'uniform float uFolT;\nvarying vec2 vFr;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(mix(objectNormal, vec3(position.x * 0.5, 1.0, position.z * 0.5), 0.5));')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float kPh = instanceMatrix[3][0] * 0.21 + instanceMatrix[3][2] * 0.17;
        #else
          float kPh = 0.0;
        #endif
        float kOut = dot(position.xz, position.xz);
        transformed.y += sin(uFolT * 1.7 + kPh + position.x * 5.0 + position.z * 3.0) * 0.07 * kOut;
        transformed.x += sin(uFolT * 0.9 + kPh) * 0.04;
        vFr = uv;`);
    sh.fragmentShader = 'varying vec2 vFr;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float kU = abs(vFr.x), kL = fract(vFr.y * 24.0 - kU * 1.6), kPx = fwidth(vFr.y * 24.0);
        if (kPx < 0.7 && kU > 0.1 && kL > 0.9 - 0.62 * kU * kU) discard;            // gaps between leaflets, wider to the tips
        diffuseColor.rgb *= 0.62 + 0.5 * (1.0 - kU) + 0.25 * step(kU, 0.09);`);
  };
  return mat;
}
// Stars (one point at most per cell of a direction grid, a slow twinkle; as in the real sky each step of 2.5 times fainter has two and a half to
// three times as many, so a handful stand out and the rest are dust)
// and the moon's disc, drawn 1.6 degrees across, lit on the side that faces the real sun.
const NIGHT_SKY_GLSL = `
        vec3 kStars(vec3 d){
          if (d.y < 0.03) return vec3(0.0);
          vec3 i = floor(d * 90.0), h = fract(i * 0.1031); h += dot(h, h.zyx + 31.32); float a = fract((h.x + h.y) * h.z) / 0.045;
          if (a > 1.0) return vec3(0.0);
          vec3 p = normalize(i + 0.25 + 0.5 * fract(a * vec3(41.0, 157.0, 319.0)));
          float b = min(1.7, 0.055 * pow(max(a, 0.004), -0.8)), r = length(d - p) / max(length(fwidth(d)) * (0.5 + 0.3 * min(b, 1.0)), 0.0005);
          float tw = 0.8 + 0.2 * sin(time * (1.5 + 3.0 * fract(a * 53.0)) + a * 40.0);
          return mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.85, 0.68), fract(a * 97.0)) * exp(-r * r) * b * tw * smoothstep(0.03, 0.3, d.y);
        }
        vec3 kMoon(vec3 c, vec3 d, vec3 m, vec3 ph){
          float s = max(dot(d, m), 0.0);
          c += vec3(0.75, 0.8, 0.95) * (pow(s, 300.0) * 0.06 + pow(s, 40.0) * 0.02) * ph.x * ph.z;
          vec3 t = normalize(cross(m, vec3(0.0, 1.0, 0.0))), u = cross(t, m);
          vec2 q = vec2(dot(d, t), dot(d, u)) / 0.014; float r = length(q);
          if (r > 1.2 || s < 0.5) return c;
          float z = sqrt(max(0.0, 1.0 - r * r)), ci = 2.0 * ph.x - 1.0, si = sqrt(max(0.0, 1.0 - ci * ci)), e = max(fwidth(r), 0.002);
          float lit = smoothstep(-0.06, 0.06, ph.y * q.x * si + z * ci), seas = 0.62 + 0.38 * smoothstep(0.3, 0.7, kN(q * 2.2 + 7.0));
          return mix(c, mix(c * 0.9, vec3(0.93, 0.94, 1.0) * (0.6 + 0.25 * z) * seas, lit), (1.0 - smoothstep(1.0 - e, 1.0 + e, r)) * ph.z);
        }`;

// A tree without its leaves (bare.js), near you or from farther off: between the two there is a strip where each shows in the dots the other leaves out
export function bareMaterial({ near = false } = {}) {
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }); mat.userData.foliage = { near, kind: 'bare' }; mat.customProgramCacheKey = () => 'bare';
  mat.onBeforeCompile = (sh) => {
    withNoise(sh); Object.assign(sh.uniforms, { uFolT: FOLIAGE_TIME, uNear: NEAR_U, uSkyK: SKY_K, uTwigs: { value: twigTexture() }, uNearby: { value: near ? 1 : 0 } });
    sh.vertexShader = 'uniform float uFolT, uNearby;\nuniform vec2 uNear;\nattribute vec3 aFol;\nattribute vec3 aOff;\nvarying vec3 vFol;\nvarying float vSwap;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 kIp = instanceMatrix[3].xyz;
        #else
          vec3 kIp = vec3(0.0);
        #endif
        vFol = aFol; float kTo = max(uNear.x, 0.02), kAway = distance(kIp.xz, cameraPosition.xz); vSwap = smoothstep(${SWAP_FROM} * kTo, kTo, kAway);
        transformed = (uNearby > 0.5 ? vSwap >= 1.0 : vSwap <= 0.0) ? vec3(0.0) : position + aOff;
        { float kSw = (transformed.y + 0.9) * 0.014; transformed.x += sin(uFolT * 1.1 + kIp.x * 0.21 + kIp.z * 0.13) * kSw; transformed.z += sin(uFolT * 0.83 + kIp.z * 0.17) * kSw * 0.7; }`);
    sh.fragmentShader = 'uniform float uSkyK, uNearby;\nuniform sampler2D uTwigs;\nvarying vec3 vFol;\nvarying float vSwap;\n' + plainShadows(sh.fragmentShader)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );', 'irradiance += uSkyK * getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );'))
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 kT = texture2D(uTwigs, vFol.xy); float kDist = length(vViewPosition);
        float kDot = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
        if (uNearby > 0.5 ? kDot < vSwap : kDot >= vSwap) discard;
        if (vFol.z > 0.5) {
          vec3 kFace = cross(dFdx(vViewPosition), dFdy(vViewPosition)); if (kDist < 0.8 || kT.a < 1.02 - 0.52 * smoothstep(0.04, 0.2, abs(dot(kFace, vViewPosition)) / max(length(kFace) * kDist, 1e-12))) discard;
          diffuseColor.rgb *= 0.25 + 0.85 * kT.r;
        } else diffuseColor.rgb *= 0.5 + 0.3 * kN(vec2(vFol.x * 30.0, vFol.y * 5.0));`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n        normal = normalize(vNormal);')
      .replace('#include <common>', '#include <common>\n' + NOISE_GLSL);
  };
  return mat;
}
const SWAP_FROM = 0.86;
// what its shadow is cut out with (the far one's: the shadows are made from the lists of all trees)
const WIRE_M = 0.24;      // m that one picture of the wire covers: four meshes of 6 cm
const wireTexture = () => madeOnce('wire', () => {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 2.6; g.beginPath(); for (let i = -4; i <= 8; i++) { const a = (i * S) / 4; g.moveTo(a, 0); g.lineTo(a + S, S); g.moveTo(a, 0); g.lineTo(a - S, S); } g.stroke();
  const d = g.getImageData(0, 0, S, S); for (let i = 0; i < d.data.length; i += 4) d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
});
const bareShadow = () => madeOnce('bare shadow', () => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: twigTexture(), alphaTest: 0.5, side: THREE.DoubleSide }));

// What a tree in leaf keeps of the sun: it has the form the crown has, is lacy at the rim, and lets the light through here and there, so there are
// flecks of sun on the ground under it. In meters, whatever the size of the tree. CROWN_SHADE: how much gets through in the middle, and at the rim
export const CROWN_SHADE = { mid: 0.3, rim: 0.8, big: 1.15, small: 3.4 };      // (the last two: bunches of leaves and leaves, to the meter)
export function leafShadow(kind = 'broad') {
  return madeOnce('leaf shadow ' + kind, () => {
    const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.BackSide }); m.customProgramCacheKey = () => 'leaf shadow'; m.onBeforeCompile = (sh) => {
      sh.uniforms.uForm = { value: kind === 'broad' ? 1 : 0 };
      sh.vertexShader = `varying vec3 vInM;\nvarying float vEdge;\n${FORM_GLSL}` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 kIp = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]), kBig = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vec3 kOut = mat3(instanceMatrix) * (normal / (kBig * kBig));
        #else
          vec3 kIp = vec3(0.0), kBig = vec3(1.0), kOut = normal;
        #endif
        transformed = kFormed(transformed, kSeed(kIp.xz)); vInM = transformed * kBig + kIp; vEdge = 1.0 - abs(normalize(normalMatrix * kOut).z);`);
      sh.fragmentShader = `varying vec3 vInM;\nvarying float vEdge;
float kDice(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float kClot(vec3 p) { vec3 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(kDice(i), kDice(i + vec3(1, 0, 0)), f.x), mix(kDice(i + vec3(0, 1, 0)), kDice(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(kDice(i + vec3(0, 0, 1)), kDice(i + vec3(1, 0, 1)), f.x), mix(kDice(i + vec3(0, 1, 1)), kDice(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
` + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float kOpen = 0.5 * kClot(vInM * ${CROWN_SHADE.big.toFixed(2)}) + 0.5 * kClot(vInM * ${CROWN_SHADE.small.toFixed(2)} + 17.0);
        if (kOpen < mix(${(0.5 - 0.42 * (0.5 - CROWN_SHADE.mid)).toFixed(3)}, ${(0.5 + 0.42 * (CROWN_SHADE.rim - 0.5)).toFixed(3)}, smoothstep(0.45, 1.0, vEdge))) discard;`);
    }; return m;
  });
}

// a tree's plain crown, and the one with leaves on: made once
const crownsMade = {}, madeOnce = (k, f) => crownsMade[k] || (crownsMade[k] = f());
// the green of a tree, by its kind and its number
// (now: the state of that tree at this time of the year, season.js, or null where it is always summer)
const leafColor = (col, kind, h, habit = 'round', now = null, H = HABITS[habit]) => {
  if (!now || kind !== 'broad') return greenOf(col, kind, h, habit, H); if (now.at === 'bare') return col.setHex(H.bark).multiplyScalar(0.9 + 0.3 * h[0]);
  return col.setHSL(...crownColor(now, [0.24 + h[3] * 0.07 + H.hue, (0.34 + h[0] * 0.16) * H.sat, (0.2 + h[2] * 0.09) * H.light], h[2]));
};
const greenOf = (col, kind, h, habit, H) => (kind === 'broad' && H.bloom ? col.setHSL(H.bloom + h[3] * 0.025, 0.15 + h[0] * 0.09, 0.33 + h[2] * 0.08) : kind === 'palm' ? col.setHSL(0.24 + h[3] * 0.04, 0.42, 0.3 + h[2] * 0.08) : kind === 'pine' ? col.setHSL(0.265 + h[3] * 0.075, 0.24 + h[0] * 0.12, 0.12 + h[2] * 0.05) : col.setHSL(0.24 + h[3] * 0.07 + H.hue, (0.34 + h[0] * 0.16) * H.sat, (0.2 + h[2] * 0.09) * H.light));
const crownSkin = (kind) => madeOnce('skin ' + kind, () => { if (kind === 'pine') return plain(pineGeometry(true)); const g = plain(broadHull(crownGeometry(0, 3))); g.userData.far = plain(smallHull(g, broadHull(crownGeometry(0, 3), 0))); return g; });      // (far: the one of 20 triangles for treetops a few points wide, inview.js)
const farCrown = (kind) => madeOnce(kind, () => (kind === 'bare' ? weld(bareFar()) : weld(crownSkin(kind))));
const leavesMade = () => !!crownsMade['near broad'] && !!crownsMade['near pine'];
const nearCrown = (kind) => madeOnce('near ' + kind, () => (kind === 'bare' ? leavesFirst(weld(bareNear())) : leavesFirst(weld(kind === 'bush' ? bushShape() : kind === 'pine' ? pineShape(crownSkin(kind)) : broadShape(crownGeometry(0, 3), crownSkin(kind))))));
const wearLeaves = (S) => {
  const kit = (kind) => ({ shape: nearCrown(kind), material: kind === 'bare' ? bareMaterial({ near: true }) : foliageMaterial({ near: true, kind }) });
  const L = S.L; return (S.leaves = new Leaves(S.L, SWAP[tier(S.settings, 'trees')], { broad: kit('broad'), pine: kit('pine'), ...(S.hasBare && { bare: kit('bare') }) }, (kind) => treesIn(S.L).filter((o) => o.name === 'crowns' && o.material.userData.foliage.kind === kind), { ...kit('bush'), swap: BUSH[tier(S.settings, 'trees')], list: () => L.userData.bushes || [] }));
};
// every drawn set of trees, whole or cut into pieces (cells.js)
// what is drawn through a list of only those in the picture (inview.js): the trees, and the parked cars
const listed = (L) => { const out = treesIn(L); for (const o of L.children) if (o.isInstancedMesh && o.name === 'parkedCars') out.push(o); return out; };
const treesIn = (L) => { const out = []; for (const o of L.children) if (o.isInstancedMesh && (o.name === 'trunks' || o.name === 'crowns')) out.push(o); return out; };

// With reflections of the sky on, the plain sky light gives up this much for them.
/** The soft light from the side opposite the sun is that side of the sky: half its color, half the white of clouds and walls, as bright whatever the hour */
export const SOFT = 0.3;
export function softHue(sky, out) { const k = SOFT / Math.max(1e-4, 0.2126 * sky.r + 0.7152 * sky.g + 0.0722 * sky.b); return out.setRGB((sky.r * k + SOFT) / 2, (sky.g * k + SOFT) / 2, (sky.b * k + SOFT) / 2); }
const ENV_HEMI = 0.8, ENV_SKY = 1.6;
// Has the real sky changed enough since it was last baked into reflections? The sun by 2 degrees, or a
// colour by 3%. (a: the sky baked last, or none)
export function skyMoved(a, b) {
  if (!a) return true;
  const p = a.sunDir, q = b.sunDir, l = Math.hypot(p.x, p.y, p.z) * Math.hypot(q.x, q.y, q.z) || 1;
  if ((p.x * q.x + p.y * q.y + p.z * q.z) / l < Math.cos(2 * Math.PI / 180)) return true;
  const c = new THREE.Color(), d = new THREE.Color();
  return ['top', 'mid', 'hor'].some((k) => { c.set(a[k]); d.set(b[k]); return Math.max(Math.abs(c.r - d.r), Math.abs(c.g - d.g), Math.abs(c.b - d.b)) > 0.03; }) || Math.abs((a.stars || 0) - (b.stars || 0)) > 0.05;
}

// how lit Kickline City's street lamps are in each of its lights
// the air of a made place's hours: how high the sun is for it (degrees), how hazy, how much of the sky it colors; and how bright the sky is beside the light it was made for
const AIR_MOOD = { day: [48, 0.8, 1], golden: [6, 0.9, 0.9], dusk: [-2, 0.8, 0.35], night: [-9, 1, 0], dark: [-9, 1, 0] }, AIR_GAIN = 0.95, AIR_COLOR = 0.3;
const tmpC = new THREE.Color(), lumOf = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const lampHead = () => new THREE.BoxGeometry(0.34, 0.12, 0.62).translate(0, LAMP_H - 0.24, 1.78);
export const cityLamps = (mood) => ({ day: 0, golden: 0, night: 1, dark: 0 }[mood] ?? 0.7);

// can this device draw into the brighter-than-white picture High needs? Asked on a canvas of its own, before the real one is made
function floatProbe() {
  try { const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return false; const ok = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); gl.getExtension('WEBGL_lose_context')?.loseContext(); return ok; } catch (e) { return false; }
}

export class Scene3D {
  constructor(canvas, settings) {
    this.settings = settings;
    // High smooths its edges in its own picture (post.js): smoothing the canvas as well would only cost time.
    // (it can't be changed later, so Medium and Low chosen in a session that began on High go through post.js too)
    const P = pictureOf(settings); this.canvasAA = !(settings.mix ? P.pass || P.samples !== 4 : settings.quality === 'high') || !!settings.steadyGL || !floatProbe();
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.canvasAA, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.expose(1.05);
    this.renderer.shadowMap.type = THREE.PCFShadowMap;             // (three r187 took PCFSoft out: asking for it builds every shader twice)
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(COLORS.fog, 90, 520);
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 2000);
    this.weather = new Weather(); this.lampBase = 0; this.figure = null; this.newFigure = null; this.wearing = {};      // (figure: get skater(); wearing: what it is to put on)
    this.build();
    this.L = null;
    this.cells = new Cells(); this.closeup = new Closeup();
    if (!beginPainting()) setTimeout(() => spare(() => warmFacade()), 60);
    castAside(this.sun); this.shadowCache = new ShadowCache(this.renderer, this.scene, this.camera, this.sun, () => this.L);
    // depth-texture copies (the cache's blits) are a risk on some phone GPU drivers: the Android app copies by drawing
    if (settings && settings.shadowCopy) { this.shadowCache.byDraw = settings.shadowCopy === 'draw'; this.shadowCache.enabled = settings.shadowCopy !== 'off'; }
    this.applySettings(settings);
  }

  // how light the picture is at this hour, and how much brighter or darker you want it
  expose(k) { this.light = k; this.renderer.toneMappingExposure = k * (this.picture ? this.picture.bright : 1); }
  // What nearly every graphics program depends on: a shadow map, the sky in it, the last pass, plainer fronts. this.pic: as it is drawn now.
  // (noShadows, noEnv, prMax: the Android app's checks of what a graphics card can take)
  kindFor(st, P) { return { shadows: P.shadows && !st.noShadows, env: P.reflect && !st.noEnv, post: this.wantsPost(st, P), lite: tier(st, 'houses') === 'low' }; }
  wantsPost(st, P) { return P.pass || !this.canvasAA || (!!st.mix && P.samples !== 4); }
  dress(k) {
    this.renderer.shadowMap.enabled = this.sun.castShadow = k.shadows; FACADE_LITE.value = k.lite; if (!this.sky) return;
    this.scene.environment = k.env && this.envRT ? this.envRT.texture : null; this.hemi.visible = this.side.visible = k.env;
  }
  // Whatever can be changed at once is. Another kind of picture is made ready beside this one while you skate (swap.js). fresh: the place is new
  applySettings(st, fresh = false) {
    const light = this.heldMood || (st.cityMood && this.lightNow(st)); if (this.byHand && light && this.mood !== light) { this.settings = st; this.setMood(light); }
    const P = pictureOf(st, window.devicePixelRatio || 1), to = this.kindFor(st, P); this.picture = P; this.settings = st; this.prCap = Math.min(P.cap, st.prMax || 9);
    const ms = P.shadowMap;
    if (this.sun.shadow.mapSize.x !== ms) { this.sun.shadow.mapSize.set(ms, ms); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    if (!this.pic || fresh || !this.L || this.opening) this.wear(to, true);
    else if (!(this.swap && sameKind(this.swap.to, to))) { this.dropSwap(); if (!sameKind(this.pic, to)) this.startSwap(to); }
    this.paintShade(); this.fitPost(); this.expose(this.light || 1.05);
    if (this.sky && this.realPlace !== undefined) this.updateSky(true);
    this.camera.fov = st.fov; this.camera.updateProjectionMatrix();
    this.softEdges();
    if (this.gateGroup) this.gateGroup.visible = st.beacons;
  }
  startSwap(to) {
    let post = this.post; if (to.post && !post) { try { post = new Post(this.renderer); this.tunePost(post); } catch (e) { post = null; } }
    const as = (f) => { this.dress(to); try { f(); } finally { this.dress(this.pic); } }, mine = to.post && post;
    this.swap = new Swap(this.renderer, { as, scene: this.scene, camera: this.camera, target: mine ? post.main : null, sun: to.shadows && !this.pic.shadows ? this.sun : null, more: mine && post !== this.post ? post.makers() : [] });
    this.swap.to = to; this.swap.post = mine && post !== this.post ? post : null; if (this.onSwap) this.onSwap(true);
  }
  dropSwap() {
    const S = this.swap; if (!S) return; this.swap = null; if (S.post) S.post.dispose(); if (!this.pic.shadows && this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } if (this.onSwap) this.onSwap(false);
  }
  // once a frame, before it is drawn
  tendSwap() {
    const S = this.swap; if (S.to.env && !(this.envRT && this.envGood) && S.sky !== 'done') {        // the picture of the sky it reflects, first: its largest program on the side too, then all of it in a frame of its own
      try { if (!S.sky) { S.sky = this.skyProgram(); return; } if (!S.sky.isReady()) return; this.paintEnvironment(); } catch (e) { /* (then without) */ } S.sky = 'done'; return;
    }
    if (!S.step()) return; const post = S.post; S.post = null; this.dropSwap();
    if (post) { this.post = post; } this.wear(S.to); this.paintShade(); this.fitPost(); this.expose(this.light || 1.05); this.softEdges();
  }
  // from now on the picture is of this kind. all: look at every program again, whatever has changed
  wear(k, all = false) {
    const was = this.pic; if (this.swap) this.dropSwap(); this.pic = k; const bake = this.sky && k.env !== !!this.scene.environment; this.dress(k); if (bake) this.envDue = true;      // (if it has been painted since the sky last changed, it is as good as new)
   
    if (k.shadows && !(was && was.shadows) && this.shadowCache) this.shadowCache.invalidate();
    if (all || !sameKind(was, k)) this.scene.traverse((o) => { if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.needsUpdate = true; });
  }

  resize(w, h) {
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  // Swap in a new level. level = { world, geo?: { imagery, buildings, trees, poly } } (no geo = the fictional city)
  setLevel(level) {
    void this.skater;
    if (this.L) {
      this.scene.remove(this.L);
      this.L.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of ms) { if (m.map) m.map.dispose(); if (m.emissiveMap) m.emissiveMap.dispose(); m.dispose(); }
      });
    }
    if (this.texCache) this.texCache.clear(); this.builtWith = mixNow(this.settings);      // (what of the graphics waits for the next place)
    if (this.grass) this.grass.dispose(); this.grass = this.grassSteps = null; this.grassDue = true; this.geoNow = level.geo || null; PARK_TONE.value.set(...((level.geo && level.geo.tone) || [1, 1, 1])); platesHere.value = (level.geo && level.geo.plates) || 0; if (this.shade) this.shade.tex.dispose(); this.shade = this.shadeWork = null; this.shadeDue = false; this.reach = 0; this.hills = this.landWork = this.hillAt = this.solid = this.nets = this.stacks = this.smoke = this.wires = this.perched = this.ledges = this.brackets = null; this.solids = []; this.cells.solid([]); this.landDue = level.made ? level.made : level.town ? 'city' : ''; if (!landSpec(this.landDue)) this.landDue = '';
    this.cranes = []; this.leaves = null; this.leafSteps = null; NEAR_U.value.set(0, 0); BUSH_U.value.set(0, 0);
    this.world = level.world; this.rimYs = null; this.treeMix = (level.geo && level.geo.treeMix) || null;
    this.townSteps = null; this.townDue = false; this.townMust = 0; this.opening = true; this.skins = []; if (level.world) level.world.skin = null; this.trains = null; this.boats = this.boatWork = null; this.boatsDue = !!(level.geo && level.geo.surround && level.geo.surround.water && Number.isFinite(level.lat)); this.trainClock = CLOCK; this.trainsDue = (level.geo && level.geo.view !== 'ward' && level.geo.trains) || null; this.signsLate = this.airDue = this.tv = this.roofsDue = this.muralsDue = this.wearDue = this.pave = null; this.skatedDue = true; this.paveKind = (level.geo && level.geo.pave) || null;
    if (this.sky) this.flatClouds();
    this.skyline = this.skyLit = null; this.view = null; this.pieces = null; this.dressed = this.beach = null; this.walkY = null; this.farRing = null; this.ao = null; this.cityMat = null; this.halos = null; this.deckLit = this.glowDue = null; this.lampField = null; this.lampList = null; if (this.dark) { this.dark.dispose(); this.dark = null; } this.urban = 0; this.traffic = null; this.nearCars = this.carList = this.scootList = null; this.carsDue = false; carHandOver(CAR_RANGE, 0); carHandOver(MOVING, 0); this.people = null; this.carParts = null; this.aside = null; this.planted = [];
    this.hasBare = false; const real = level.geo && !level.made && Number.isFinite(level.lat) && Number.isFinite(level.lon), now = new Date(this.skyNow ? this.skyNow() : Date.now()); this.season = real ? this.seasonOf(level, now) : null; STRAW.value = this.season ? lawnSleep(now, level.lat, level.lon) : 0;
    setLightField(null); setWaterField(level.world.water && level.geo && level.geo.surround ? level.geo.surround.water : null); this.groundMesh = null;
    this.L = new THREE.Group();
    this.scene.add(this.L);
    this.isCity = !level.geo; this.byHand = !level.geo || !!level.made; this.climate = level.geo ? level.geo.climate : 'city'; this.tankTown = !!level.geo && isTankTown(level.lat, level.lon);
    this.clearAir = this.isCity ? CITY_AIR : (level.made && level.geo.clear) || 1; this.ownLight = (level.made && level.geo.mood) || null; this.mapId = level.made || 'city'; this.hush = (level.made && level.geo.hush) || 0; this.damp = (level.made && level.geo.damp) || 0; this.setMood(!this.byHand ? 'day' : this.lightNow());
    if (level.geo) {
      this.ao = openGround(level.world.size); this.shade = null; this.crowned = []; this.shadeDue = true;
      this.buildGeoGround(level.geo); this.buildPlaza();
      const dress = this.buildBuildings(this.tankTown ? { ...level.geo, tanks: true } : level.geo, true);
      this.buildLamps(level.geo); this.buildSconces(level.geo);
      this.buildLampLight(level.geo);
      this.buildCars(level.geo);
      this.buildTraffic(level.geo);
      this.buildFurniture(level.geo);
      // the small things on the sidewalks go up a share a frame once you are in (raiseTown): no wait for them
      if (level.geo.dressing && level.geo.dressing.length) this.townSteps = [0, 1, 2, 3].map((i) => () => this.buildDressing(level.geo, i, 4));
      // All of this is there before the first picture, but in turns (prepare, or one after the other right before that picture):
      // in one go it was the longest the loading screen ever stood still, and no street is ever seen without its sidewalks
      const must = [() => this.buildTrees(level.geo), dress, level.geo.surround && (() => this.buildSurround(level.geo.surround)), () => this.buildRoads(level.geo), () => { this.buildBridges(level.geo); this.buildRailways(level.geo); this.buildRails(); }, () => this.buildStreetBits(level.geo)].filter(Boolean);
      this.townSteps = [...must, ...(this.townSteps || [])]; this.townMust = must.length; this.townDue = true;
      if (this.byHand) this.townSteps.push(() => this.setLamps(this.lampBase));        // (the light of a made map was set before its lamps stood, and no sun goes down to ask for theirs)
      if (level.geo.surround) this.buildPaths(level.geo.surround.paths, level.geo.pave);
      this.land = null; if (level.geo.surround) { this.lieOfLand(level.geo.surround); this.reach = seenFrom(level.geo.surround); } else this.buildSkyline(level.geo);      // (how far you see is part of the light, which is set before the houses out there stand)
      this.buildEdge();
      if (level.made) this.buildView(level);
    } else {
      this.blocks = level.blocks || cityBlocks(level.world); this.crowned = [];
      this.ao = this.cityAO(level.world);
      this.townLit = !!level.town; this.townWays = level.town ? level.town.roads : null; this.townOpen = level.town ? level.town.open : null; this.townNames = level.town ? level.town.nameplates : null;
      this.buildGround();
      this.buildCity();
      if (level.town) this.buildTown(level.town);
      this.buildSpotMarks();
    }
    this.buildBoxes();
    if (!level.geo) this.buildRails();
    this.buildGates();
    this.gateGroup.visible = this.settings.beacons;
    if (level.geo || level.town) lampAll(this.L);
    // real places get the real sun (sun.js) for where and when you are, unless Settings says always day
    this.realPlace = level.geo && Number.isFinite(level.lat) && Number.isFinite(level.lon) ? { lat: level.lat, lon: level.lon, rot: level.geo.rot || 0 } : null;
    this.applySettings(this.settings, true);
    this.opening = false;
  }

  // Sky, light and shadows from the real sun over the real place; refreshed once a minute while you play.
  // (skyNow: a fixed clock for tests, for every caller: re-applied settings once lit a test's June noon with
  // whatever the sun was doing outside, and the check failed at sunset)
  updateSky(force = false, now = this.skyNow ? this.skyNow() : Date.now()) {
    const on = this.realPlace && this.settings && this.settings.realSun !== false;
    if (!on) {
      if (this.skyLive) { this.skyLive = null; this.setMood(this.realPlace ? 'day' : 'dusk'); }
      return null;
    }
    if (!force && this.skyLive && now - this.skyLive.t < 60000) return null;
    const k = realSky(new Date(now), this.realPlace.lat, this.realPlace.lon, this.realPlace.rot);
    this.applySky(k);
    this.skyLive = { t: now, elev: k.elev };
    return k;
  }
  applySky(k) {
    // the same sky again (settings re-applied on entering a park, a forced refresh within the minute):
    // nothing to do, and above all no second lighting bake + shadow refresh before the first frame
    const sig = JSON.stringify(k, (key, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v));
    if (sig === this.skySig) return;
    this.skySig = sig;
    const u = this.sky.material.uniforms;
    u.top.value.set(k.top); u.mid.value.set(k.mid); u.hor.value.set(k.hor);
    u.sunDir.value.set(k.sunDir.x, k.sunDir.y, k.sunDir.z).normalize(); u.cloud.value = k.cloud;
    if (u.cloudLit) u.cloudLit.value.set(k.cloudLit);
    if (u.haze) {
      // the lights of a city on the haze over it: on the sky near the horizon and on the far streets alike
      u.glow.value.setRGB(0.085, 0.052, 0.03).multiplyScalar(k.lamps * (this.urban || 0) * (0.35 + 0.65 * (k.stars || 0)));
      u.haze.value.set(k.fog).add(u.glow.value); u.stars.value = k.stars || 0;
      const m = k.moon; u.moon.value.set(m.x, m.y, m.z); u.moonPh.value.set(m.illum, m.side, m.show);
    }
    if (u.haze) this.scene.fog.color.copy(u.haze.value); else this.scene.fog.color.set(k.fog);
    this.scene.fog.near = k.near; this.scene.fog.far = k.far; if (this.reach) this.lookFar();
    this.hemi.color.set(k.hemi); this.hemi.groundColor.set(k.ground); this.hemi.intensity = k.hemiI;
    this.sun.color.set(k.sun); this.sun.intensity = k.sunI;
    this.sunOffset = new THREE.Vector3(k.lightDir.x, k.lightDir.y, k.lightDir.z).multiplyScalar(95);
    this.rim.intensity = 0.25 + 0.35 * k.lamps;
    this.expose(k.exposure);
    const changed = this.mood !== k.mood;
    this.mood = k.mood; this.hemiBase = this.hemi.intensity;
    if (this.post && changed) this.post.setMood(k.mood);
    if (this.breathe) this.breathe(k.elev, 0.7 + 0.8 * (this.urban || 0));
    if (this.lampGlass) this.lampGlass.emissiveIntensity = 0.05 + 2.2 * k.lamps;
    WINDOW_GLOW.value = 1.4 * k.lamps;
    if (this.setLamps) this.setLamps(this.lampBase = k.lamps);
    if (this.keepSky) this.keepSky();
    // The sun creeps on every minute while you play. Its reflections are baked again only once the sky has
    // changed enough to see, and its shadows follow a slice a frame (shadowcache.js): neither is a hitch.
    if (changed || skyMoved(this.envSky, k)) { this.envSky = k; this.bakeEnvironment(); }
    else if (this.scene.environment) this.hemi.intensity = this.hemiBase * ENV_HEMI;
    if (this.shadowCache) { if (this.skyLive && !changed) this.shadowCache.slide(); else this.shadowCache.invalidate(); }
  }

  // The sky's own colors, as the air makes them with the sun `elev` degrees up (scatter.js), as bright as this light was made to
  // be; what has one color to every side (haze, water, wet streets) takes the mean of them. By night there is none of it.
  breathe(elev, dust, share = airK(elev)) {
    const u = this.sky.material.uniforms; if (!u.air) return; u.airK.value = share; u.sunHue.value.setRGB(1, 0.75, 0.45); if (!share) return;
    const { c } = airAt(elev, dust); for (let i = 0; i < 27; i += 3) { const l = 0.2126 * c[i] + 0.7152 * c[i + 1] + 0.0722 * c[i + 2]; for (let j = i; j < i + 3; j++) c[j] = l + (c[j] - l) * (1 + AIR_COLOR * airK(elev - 1)); }      // (as film sees it)
    const up = Math.sin(Math.max(0, elev) * Math.PI / 180), k = (0.6 * lumOf(u.mid.value) + 0.4 * lumOf(u.hor.value)) * AIR_GAIN * (0.5 + 0.5 * airK(elev - 1.5));      // (after sunset the light left is low down, on one side)
    u.air.value.forEach((v, i) => v.set(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]).multiplyScalar(k));
    const at = (h) => { const q = ring(c, h, up); return tmpC.setRGB(q[0] * k, q[1] * k, q[2] * k); };
    u.hor.value.lerp(at(0.02), share); u.mid.value.lerp(at(0.18), share); u.top.value.lerp(at(0.7), share);
    const low = at(0.02), was = this.scene.fog.color, l = lumOf(was) / Math.max(1e-4, lumOf(low)); was.lerp(low.multiplyScalar(l), 0.5 * share); u.haze.value.copy(was);
    const s = skyColor(c, up, 1), m = Math.max(s[0], s[1], s[2]) || 1; u.sunHue.value.lerp(tmpC.setRGB(s[0] / m, s[1] / m, s[2] / m), share);
  }

  // The sky as it would be without a cloud in it, and the weather over that (rain.js): greyer, dimmer, closer.
  keepSky() {
    const u = this.sky.material.uniforms, f = this.scene.fog, c = (v) => v.value.clone();
    this.clearSky = { top: c(u.top), mid: c(u.mid), hor: c(u.hor), lit: c(u.cloudLit), haze: c(u.haze), cloud: u.cloud.value, air: u.airK ? u.airK.value : 0, stars: u.stars.value, moon: u.moonPh.value.z, fog: f.color.clone(), near: f.near, far: f.far, hemi: this.hemi.color.clone(), hemiI: this.hemiBase, sunI: this.sun.intensity === this.sunLeft ? this.sunFull : this.sun.intensity };
    this.greyed = false; this.lampNow = this.lampBase; this.greyOver();
  }
  greyOver() {
    const g = this.weather.grey, r = this.weather.rain, b = this.clearSky; if (!b || (!g && !this.greyed)) return;
    this.greyed = g > 0; const u = this.sky.material.uniforms, f = this.scene.fog, L = (0.6 * lumOf(b.mid) + 0.4 * lumOf(b.hor)) * (1 - 0.3 * r), grey = (k) => tmpC.setRGB(0.93 * k * L, 0.98 * k * L, 1.08 * k * L), over = (to, from, k, w = 0.94) => to.copy(from).lerp(grey(k), g * w);
    over(u.top.value, b.top, 0.62); over(u.mid.value, b.mid, 0.8); over(u.hor.value, b.hor, 0.95); over(u.haze.value, b.haze, 0.95); over(f.color, b.fog, 0.95); over(u.cloudLit.value, b.lit, 1.15); over(this.hemi.color, b.hemi, 1 / Math.max(L, 0.05), 0.6);
    u.cloud.value = b.cloud + (2 - b.cloud) * g; if (u.airK) u.airK.value = b.air * (1 - g); u.stars.value = b.stars * (1 - g); u.moonPh.value.z = b.moon * (1 - g);
    f.near = b.near * (1 - 0.45 * g); f.far = b.far * (1 - 0.15 * g - 0.3 * Math.max(r, this.weather.snow));
    this.sun.intensity = b.sunI * (1 - 0.8 * g); this.hemiBase = b.hemiI * (1 + 0.1 * g); this.hemi.intensity = this.hemiBase * (this.scene.environment ? ENV_HEMI : 1);
    // under a dark sky the street lamps come on early
    const lamps = Math.max(this.lampBase, 0.5 * g * Math.min(1, r * 3)); if (this.setLamps && lamps !== this.lampNow) { this.lampNow = lamps; this.setLamps(lamps); if (this.lampGlass && lamps > this.lampBase) this.lampGlass.emissiveIntensity = 0.05 + 2.2 * lamps; }
    // (what shiny things reflect: made again when the sky has changed a good deal, not every frame)
    if (Math.abs(g - (this.envGrey || 0)) > 0.45 || ((g === 0 || g === 1) && g !== (this.envGrey || 0))) { this.envGrey = g; this.bakeEnvironment(); }
  }
  /** The weather a moment on: w as rain.js wanted() gives it; now: at once. */
  stepWeather(dt, w, now = false) {
    const W = this.weather, was = W.grey * 1000 + W.rain + W.snow * 7; if (now) W.now(w); else W.step(dt, w);
    WET.k.value.set(Math.max(W.wet, this.damp || 0), W.rain, (performance.now() / 1000) % 600, LAMP_H - 0.4); if (W.grey * 1000 + W.rain + W.snow * 7 !== was) this.greyOver();
    if (W.rain > 0.01 && !this.rainFall) { this.rainFall = rainMesh(tier(this.settings, 'air')); this.scene.add(this.rainFall); }
    if (this.rainFall) this.rainFall.visible = W.rain > 0.01;
    SNOWY.value.set(W.lie, W.snow, (performance.now() / 1000) % 600);
    if (W.snow > 0.01 && !this.snowFall) { this.snowFall = snowMesh(tier(this.settings, 'air')); this.scene.add(this.snowFall); }
    if (this.snowFall) this.snowFall.visible = W.snow > 0.01;
    // the sun out over wet streets (w.bow: there is to be one, whatever the ground is like)
    const u = this.sky.material.uniforms, k = W.wet > 0 || w.bow ? bowOf({ sun: u.sunDir && u.sunDir.value, wet: Math.max(W.wet, w.bow || 0), rain: W.rain, grey: W.grey, dark: this.clearSky ? this.clearSky.stars : 0 }) : 0;
    if (k > 0.01 && !this.rainbow) { this.rainbow = new Rainbow(); this.scene.add(this.rainbow.mesh); }
    if (this.rainbow) this.rainbow.set(k, u.sunDir.value);
  }

  // a light of its own for a while (a story at night), whatever the city is set to; null: back to that
  lightNow(st = this.settings) { return lightFor(st, this.mapId, this.ownLight); }
  holdMood(m) { this.heldMood = m; const want = m || this.lightNow(); if (this.byHand && this.L && this.mood !== want) this.setMood(want); }
  setMood(m) {
    this.skySig = this.envSky = null;                // a fixed mood replaced the real sky
    const u = this.sky.material.uniforms;
    if (u.cloudLit) u.cloudLit.value.setRGB(1, 1, 1);      // (as light: by night they are little brighter than the sky, like those of the real one in sun.js)
    if (m === 'day') {
      u.top.value.set(0x2f6fd6); u.mid.value.set(0x7fb0ec); u.hor.value.set(0xd9e6f2);
      u.sunDir.value.set(0.35, 0.75, -0.45).normalize(); u.cloud.value = 0.9;
      this.scene.fog.color.set(0xc9d8e6); this.scene.fog.near = 160; this.scene.fog.far = 900;
      this.hemi.color.set(0xcfe0ff); this.hemi.groundColor.set(0x6b6152); this.hemi.intensity = 1.5;
      this.sun.color.set(0xfff1dc); this.sun.intensity = 2.6;
      this.sunOffset = new THREE.Vector3(35, 75, -45);
      this.rim.intensity = 0.25;
      this.expose(0.88);
    } else if (m === 'golden') {
      // low warm sun across the park: long shadows, orange rim on every edge, blue sky fill in the shade
      u.top.value.set(0x1d4f9a); u.mid.value.set(0x6d94cf); u.hor.value.set(0xffb27a);
      u.sunDir.value.set(0.72, 0.16, -0.6).normalize(); u.cloud.value = 0.55;
      if (u.cloudLit) u.cloudLit.value.setRGB(1, 0.78, 0.58);
      this.scene.fog.color.set(0xe6b48e); this.scene.fog.near = 140; this.scene.fog.far = 760;
      this.hemi.color.set(0xc9cfdc); this.hemi.groundColor.set(0x94704f); this.hemi.intensity = 1.6;      // (from above, not only the sky: walls and clouds in the low sun light up the shade too, or the streets turn navy blue)
      this.sun.color.set(0xffb878); this.sun.intensity = 3.4;
      this.sunOffset = new THREE.Vector3(72, 24, -60);
      this.rim.intensity = 0.5;
      this.expose(0.95);
    } else if (m === 'dark') {
      // the power is off (blackout.js): a big moon and all the stars, since nothing in the city drowns them
      u.top.value.set(0x02040c); u.mid.value.set(0x060d22); u.hor.value.set(0x101a38);
      u.sunDir.value.set(-0.3, 0.55, 0.4).normalize(); u.cloud.value = 0.16;
      if (u.cloudLit) u.cloudLit.value.setRGB(0.05, 0.062, 0.11);
      this.scene.fog.color.set(0x0c1428); this.scene.fog.near = 80; this.scene.fog.far = 520;
      this.hemi.color.set(0x52699f); this.hemi.groundColor.set(0x14141c); this.hemi.intensity = 0.72;
      this.sun.color.set(0xb4c8ff); this.sun.intensity = 1.0;
      this.sunOffset = new THREE.Vector3(-30, 70, 40);
      this.rim.intensity = 0.7;
      this.expose(1.15);
    } else if (m === 'night') {
      // moonlit city: cool dim key, lamps and windows doing the work
      u.top.value.set(0x03050f); u.mid.value.set(0x0b1430); u.hor.value.set(0x24305a);
      u.sunDir.value.set(-0.3, 0.55, 0.4).normalize(); u.cloud.value = 0.25;
      if (u.cloudLit) u.cloudLit.value.setRGB(0.055, 0.065, 0.115);
      this.scene.fog.color.set(0x141c36); this.scene.fog.near = 70; this.scene.fog.far = 420;
      this.hemi.color.set(0x6b7aa6); this.hemi.groundColor.set(0x2a241f); this.hemi.intensity = 0.9;
      this.sun.color.set(0xb8c8ff); this.sun.intensity = 1.1;
      this.sunOffset = new THREE.Vector3(-30, 70, 40);
      this.rim.intensity = 0.7;
      this.expose(1.15);
      if (this.hush) { this.sun.intensity *= 1 - this.hush; this.hemi.intensity *= 1 - 0.55 * this.hush; this.rim.intensity *= 1 - 0.5 * this.hush; }      // (a town lit by its lanterns: a thin moon, so that their light is what you see by)
    } else {
      u.top.value.set(COLORS.skyTop); u.mid.value.set(0x4a3a7a); u.hor.value.set(COLORS.horizon);
      u.sunDir.value.set(-0.8, 0.12, -0.3).normalize(); u.cloud.value = 0.35;
      if (u.cloudLit) u.cloudLit.value.setRGB(0.5, 0.27, 0.28);
      this.scene.fog.color.set(COLORS.fog); this.scene.fog.near = 90; this.scene.fog.far = 520;
      this.hemi.color.set(0xa7a9d2); this.hemi.groundColor.set(0x4c3a30); this.hemi.intensity = 1.15;
      this.sun.color.set(0xffc08a); this.sun.intensity = 2.6;
      this.sunOffset = new THREE.Vector3(-80, 40, -30);
      this.rim.intensity = 0.6;
      this.expose(1.05);
    }
    if (u.haze) { const a = AIR_MOOD[m] || AIR_MOOD.dusk; if (this.breathe) this.breathe(a[0], a[1], this.byHand ? a[2] : 0); }
    if (this.clearAir > 1) { this.scene.fog.near *= this.clearAir; this.scene.fog.far = Math.min(1950, this.scene.fog.far * this.clearAir); }      // (dry air: you see further)
    if (this.reach) this.lookFar();
    if (u.haze) { u.haze.value.copy(this.scene.fog.color); u.stars.value = !this.byHand ? 0 : m === 'night' ? 0.8 : m === 'dark' ? 1.5 : 0; u.glow.value.setRGB(0, 0, 0); u.moonPh.value.set(0, 1, 0); }
    if (this.setLamps) this.setLamps(this.lampBase = this.byHand && (this.townLit || !this.isCity) ? cityLamps(m) : 0);
    this.mood = m; this.hemiBase = this.hemi.intensity;
    if (this.keepSky) this.keepSky();
    if (this.isCity && this._ao && this.world === this._ao.world) this.cityAO(this.world);
    if (this.lampGlass) this.lampGlass.emissiveIntensity = { day: 0.05, golden: 0.8, dark: 0.02 }[m] ?? 2.2;
    WINDOW_GLOW.value = { day: 0, golden: 0.12, night: 1.8, dark: this.dark ? 1.8 : 0 }[m] ?? 1.4;
    if (this.setPower) this.setPower(m === 'dark' ? (this.dark ? this.dark.shown : []) : null);
    if (this.cityMat) this.cityMat.emissiveIntensity = { day: 0.15, golden: 0.55, night: 1.6, dark: 0.05 }[m] ?? 1.1;
    if (this.post) this.post.setMood(m);
    this.bakeEnvironment();
  }

  // Image-based lighting from our own sky: rails, glass towers and glossy decks reflect the real sky
  // colours, and shadowed sides pick up soft sky light. Baked once per mood (a few ms), not per frame.
  // Asking only marks it due: the bake itself runs in the next render(), so the start-up mood, the
  // settings and the real sky of a park link (all before the first frame) cost one bake, not three,
  // and none at all while the game is still starting (the scene isn't drawn until you skate).
  bakeEnvironment() { this.envDue = true; this.envGood = false; }
  // Compile the level's shaders before its first frame. With KHR_parallel_shader_compile (most phone
  // browsers) the driver compiles them on its own threads while the loading screen stays live, instead
  // of the first frame stalling on ~25 programs one after another. Capped, so a slow driver never holds
  // the start back more than maxMs. The sky lighting is baked first: whether there's an environment map
  // is part of every lit program's key, so compiling before it would compile everything twice.
  prepare(maxMs = 1500) {
    const t0 = performance.now();
    // (the streets, the bridges, the sidewalks, each in a turn of its own: what they are drawn with has to be among it)
    if (this.townMust > 0 && this.townSteps && this.townSteps.length) { const L = this.L; this.raiseTown(); return new Promise((r) => setTimeout(r)).then(() => (this.L === L ? this.prepare(maxMs) : false)); } this.townDue = false;
    this.bakeDue();
    let p;
    // (a shader for the canvas is not the one for High's own picture: ask for the one the frames will use, or
    // all of them are built again on the first frame)
    const R = this.renderer, was = R.getRenderTarget();
    try { if (this.post) R.setRenderTarget(this.post.main); p = R.compileAsync(this.scene, this.camera); } catch { p = Promise.resolve(); } finally { R.setRenderTarget(was); }
    p = p.then(() => { if (this.post) { this.post.warm(); R.setRenderTarget(was); } });       // (a turn of its own: no longer stall)
    const capped = new Promise((r) => setTimeout(() => r(false), maxMs)), paved = this.layPaving();
    return Promise.race([p.then(() => paved).then(() => true, () => false), capped]).then((ok) => {
      this.prepared = { ok, ms: performance.now() - t0, programs: (this.renderer.info.programs || []).length };
      return ok;
    });
  }
  // the color of Low's painted shadows, by the light there is now
  paintShade() {
    if (this.renderer.shadowMap.enabled || !this.hemi || !this.sun || !this.sunOffset) { BAKED_SUN.value.set(1, 1, 1); return; } const h = this.hemi, s = this.sun, high = Math.max(0, this.sunOffset.y / this.sunOffset.length());
    h.color.toArray(UP_LIGHT); s.color.toArray(SUN_LIGHT); for (let k = 0; k < 3; k++) { UP_LIGHT[k] *= h.intensity; SUN_LIGHT[k] *= s.intensity * high; } BAKED_SUN.value.fromArray(paintedShade(UP_LIGHT, SUN_LIGHT, SHADED));
  }
  bakeDue() { if (this.envDue) { this.envDue = false; this.bakeEnvironmentNow(); } }
  // what Low has in place of that picture and of the soft lights: a few numbers a color (skyprobe.js)
  skyLight() {
    const u = this.sky.material.uniforms, rgb = (c, k = 1) => [c.r * k, c.g * k, c.b * k], h = this.hemi, S = { hor: rgb(u.hor.value), mid: rgb(u.mid.value), top: rgb(u.top.value), haze: rgb(u.haze.value), glow: rgb(u.glow.value), air: u.air.value.flatMap((v) => [v.x, v.y, v.z]), airK: u.airK.value };
    this.skyMore = skyProbe(S, u.sunDir.value.toArray(), rgb(h.color, h.intensity), rgb(h.groundColor, h.intensity), u.cloud.value - 1);
  }
  bakeEnvironmentNow() {
    this.envBakes = (this.envBakes || 0) + 1;
    if (this.hemiBase) this.hemi.intensity = this.hemiBase; softHue(this.sky.material.uniforms.mid.value, this.rim.color);
    const bare = !!this.pic && !this.pic.env; if (!bare && this.bareLight) this.probe.sh.zero(); this.bareLight = bare; this.hemi.visible = this.side.visible = !bare; if (bare) { this.scene.environment = null; this.skyLight(); return; }
    try {
      if (!(this.envRT && this.envGood)) this.paintEnvironment();
      this.scene.environment = this.envRT.texture;
      this.nineDue = true;
      this.scene.environmentIntensity = this.mood === 'day' ? 0.2 : 0.26;
      if (this.hemiBase) this.hemi.intensity = this.hemiBase * ENV_HEMI;
    } catch (e) { this.scene.environment = null; }
  }
  // the sky's own program for that picture, started beside the game
  skyProgram() {
    const R = this.renderer, was = R.getRenderTarget(), t = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }), es = new THREE.Scene(); es.add(new THREE.Mesh(this.sky.geometry, this.sky.material)); R.setRenderTarget(t);
    try { R.compile(es, this.camera); return R.properties.get(this.sky.material).currentProgram; } finally { R.setRenderTarget(was); t.dispose(); }
  }
  paintEnvironment() {
    if (!this.pmrem) this.pmrem = new THREE.PMREMGenerator(this.renderer);
    const es = new THREE.Scene();
    const sky = new THREE.Mesh(this.sky.geometry, this.sky.material);
    es.add(sky);
    // a dim ground half, so reflections below the horizon aren't sky-blue
    const ground = new THREE.Mesh(new THREE.CircleGeometry(1400, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: { day: 0x6f6a60, golden: 0x6a5140 }[this.mood] ?? 0x2a2230 }));
    ground.position.y = -40; es.add(ground);
    const su = this.sky.material.uniforms, cloud = su.cloud.value, stars = su.stars.value; su.cloud.value = cloud > 1 ? cloud : 0; su.stars.value = 0;
    const rt = this.pmrem.fromScene(es, 0.03, 1, 2000);
    su.cloud.value = cloud; su.stars.value = stars;
    ground.geometry.dispose(); ground.material.dispose();
    if (this.envRT) this.envRT.dispose();
    this.envRT = rt; this.envGood = true;
  }

  // The sharp photo arrived after the quick one (place.js loadImageryQuick): same extent and uv, so only
  // the texture's picture changes, no geometry is rebuilt. Returns whether a texture used the old one.
  sharpen(oldCanvas, canvas) {
    const t = this.texCache && this.texCache.get(oldCanvas);
    if (!t) return false;
    t.image = canvas; t.needsUpdate = true;
    this.texCache.delete(oldCanvas); this.texCache.set(canvas, t);
    return true;
  }
  // more trees for the current level (the ones read from the sharp photo, after the start)
  addTrees(trees) {
    if (!this.L || !trees || !trees.length) return;
    this.buildTrees({ trees });
    if (!this.isCity || this.townLit) lampAll(this.L);
    if (this.shadowCache) this.shadowCache.invalidate();
  }

  // One GPU texture per imagery canvas. Ground and roofs (and the far ring and its roofs) drape the same
  // aerial photo; each used to get its own CanvasTexture, i.e. a second upload of up to 4096² RGBA with
  // mipmaps (~85 MB of GPU memory, and a hitch while it uploads). Cleared with the level.
  imageryTex(canvas, aniso = 1) {
    if (!this.texCache) this.texCache = new Map();
    let t = this.texCache.get(canvas);
    if (!t) {
      t = new THREE.CanvasTexture(canvas);
      t.colorSpace = THREE.SRGBColorSpace; t.flipY = true;
      t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
      this.texCache.set(canvas, t);
    }
    t.anisotropy = Math.max(t.anisotropy || 1, aniso);
    return t;
  }

  // Paved ground between the sidewalks and the walls (paving.js), as a mask for groundDetail: empty at first, filled in by layPaving. Beside it, in
  // green, the parks and woods of the map (daylit.js)
  pavingTex(geo) {
    const n = 1024, tex = new THREE.DataTexture(new Uint8Array(n * n * 2), n, n, THREE.RGFormat);
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 2; tex.needsUpdate = true;
    return { tex, R: this.world.size, n, geo };
  }
  // A few turns' work, behind the loading screen while the shaders compile (prepare); and again once the footpaths are known
  async layPaving(paths = null) {
    const P = this.pave; if (!P) return;
    const go = (P.go = {}), turn = () => new Promise((r) => setTimeout(r)), off = () => this.pave !== P || P.go !== go, geo = P.geo;
    await turn(); if (off()) return;
    const buildings = geo.buildings.map((b) => { const look = buildingLook(b, geo.climate); return look.style === 'house' ? { ...b, house: true } : look.shopfront ? { ...b, shop: true } : b; });
    const quads = pavingPlan({ roads: geo.roads, buildings, poly: geo.poly, paths: paths || (geo.surround && geo.surround.paths) || [], R: P.R });
    let px; for (let i = 0; i < quads.length; i += 1500) { await turn(); if (off()) return; px = pavingMask(quads.slice(i, i + 1500), P.R, P.n, px); }
    if (geo.squares && geo.squares.length) {      // (squares.js)
      await turn(); if (off()) return; px = squareMask(geo.squares, P.R, P.n, px); await turn(); if (off()) return;
      const walls = buildings.filter((b) => !(b.h0 > 0)), on = onSquare(geo.squares), stop = makeBlocker({ polys: walls.map((b) => b.pts), segs: geo.roads.flatMap((r) => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, pad: r.hw }))) });
      px = pavingMask([...squareEdges([geo.poly], on, stop, P.R, SQUARE.park), ...squareEdges(walls.filter((b) => !b.far && !b.house).map((b) => b.pts), on, stop, P.R)], P.R, P.n, px);
    }
    const greens = geo.greens && geo.greens.length ? P.greens || greensMask(geo.greens, P.R, P.n) : null, to = P.tex.image.data; P.px = px || null; P.greens = greens;
    if (px || greens) { for (let k = 0; k < P.n * P.n; k++) { to[k * 2] = px ? px[k] : 0; to[k * 2 + 1] = greens ? greens[k] : 0; } P.tex.needsUpdate = true; } P.laid = quads.length; this.grassSteps = null; this.grassDue = true;
  }

  // Real ground: satellite imagery draped on terrain + LiDAR; built features blend to concrete.
  buildGeoGround(geo) {
    const w = this.world, T = GROUND_TILE, N = Math.ceil(w.size / T);
    const fine = T / (tier(this.settings, 'ground') === 'high' ? 24 : tier(this.settings, 'ground') === 'medium' ? 20 : 16);
    const lite = tier(this.settings, 'ground') !== 'high';
    // Tiles touched by a ramp, bowl, quarter or wedge need fine triangles; find them from the grid.
    const builtTile = (x0, z0) => {
      for (let a = x0; a < x0 + T; a += w.cell) for (let b = z0; b < z0 + T; b += w.cell) {
        const c = w.cellAt(a + 0.01, b + 0.01);
        for (const f of c.neg) if (f.type !== 'wash' && overlaps(f, x0, z0, T)) return true;
        for (const f of c.pos) if (f.type !== 'box' && f.type !== 'poly' && !f.street && !isRamp(f) && overlaps(f, x0, z0, T)) return true;
      }
      return false;
    };
    let tex = null;
    if (geo.imagery) {
      tex = this.imageryTex(geo.imagery.canvas, 8);
    }
    const mat = new THREE.MeshStandardMaterial({ map: tex || concreteTex(), color: tex ? 0xffffff : 0x9a968c, roughness: 0.95 });
    const painted = this.parkPaint(w); toned(concreteMaterial(mat, PARK_FLOOR, 'conc', false, null, null, true, painted)); if (painted) mat.addEventListener('dispose', () => painted.tex.dispose());
    if (tex) { const P = (this.pave = this.pavingTex(geo)); groundDetail(mat, P, tier(this.settings, 'ground') !== 'low', geo.pave, grain(geo.roads)); mat.addEventListener('dispose', () => P.tex.dispose()); }
    withWater(mat); withAO(mat, this.ao);
    const floor = pouredFloor(geo.poly, geo.beds);
    const hb = (x, z) => w.under(x, z);
    const nat = (x, z) => w.natural(x, z);
    const raw = { pos: [], nor: [], uv: [], wood: [], idx: [] }, { pos, nor, uv, wood: conc, idx } = raw;
    const uvOf = geo.imagery ? geo.imagery.uv : (x, z) => [x / 4, z / 4], laid = roadbed((geo.roads || []).concat((!geo.steps && geo.stairs || []).map((f) => ({ pts: f.pts, hw: f.width / 2, bare: true }))), w.base, N * T);
    // (a concrete river is drawn along its own shape, washmesh.js, and the land cut off along the top of it)
    const pools = w.neg.filter((f) => f.type === 'pool' || f.type === 'bowl'), washes = w.neg.filter((f) => f.type === 'wash'), mix = washes.length ? mixer(raw, { pos: 3, nor: 3, uv: 2, wood: 1 }) : null;
    // how finely each tile is cut, and why (null: none there, the skirt covers beyond the edge)
    const tiles = Array.from({ length: 2 * N * 2 * N }, (_, k) => {
      const x0 = (Math.floor(k / (2 * N)) - N) * T, z0 = (k % (2 * N) - N) * T, dug = washes.filter((f) => f.near(x0, z0, T));
      const dist = Math.hypot(Math.max(0, Math.abs(x0 + T / 2) - T / 2), Math.max(0, Math.abs(z0 + T / 2) - T / 2));
      if (w.round && dist > w.size + 12) return null;
      const built = builtTile(x0, z0);
      const lid = !built && w.surf.some((f) => f.bx0 <= x0 + T && f.bx1 >= x0 && f.bz0 <= z0 + T && f.bz1 >= z0);
      return { x0, z0, dug, built, lid, res: built || lid ? fine : dug.length ? Math.min(2.5, laid.res(x0, z0, T, 2.5)) : laid.res(x0, z0, T, dist < 120 ? 2.5 : lite ? 10 : 5, lite && dist >= 120 ? LAND_BEND.lite : LAND_BEND.near) };
    }), tileAt = (i, j) => (i < -N || j < -N || i >= N || j >= N ? null : tiles[(i + N) * 2 * N + j + N]);
    const sheets = [];
    for (let i = -N; i < N; i++) for (let j = -N; j < N; j++) {
      const tile = tileAt(i, j); if (!tile) continue; const { x0, z0, dug, built, lid, res } = tile, under = !built && !lid && laid.any(x0, z0, T);
      const n = Math.round(T / res) + 1, base = pos.length / 3, floored = floor(x0, z0, T);
      // Heights first, with a row more all round where nothing is built: which way the ground faces is then read off
      // the points on either side (up: what stands on the land there). Asked five times a point, it was half of a level's building time.
      const bare = !built && !lid && !dug.length && w.base && w.bareIn(x0 - res, z0 - res, x0 + T + res, z0 + T + res) ? laid.at : null, m = n + 2, Y = (sheets[m] ||= new Float64Array(m * m)).fill(0), up = built ? new Uint8Array(m * m) : null, rim = built || lid ? 1 : 0;
      for (let a = rim; a < m - rim; a++) for (let b = rim; b < m - rim; b++) {
        if ((a === 0 || a === m - 1) && (b === 0 || b === m - 1)) continue;
        const x = x0 + (a - 1) * res, z = z0 + (b - 1) * res, k = a * m + b; Y[k] = bare ? bare(x, z) : dug.length && dug.some((f) => f.at(x, z).d < f.wide) ? nat(x, z) : hb(x, z); if (built && Math.abs(Y[k] - nat(x, z)) > 0.02) up[k] = 1;
      }
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
        const x = x0 + a * res, z = z0 + b * res, k = (a + 1) * m + b + 1, y = Y[k], close = lid || (built && (!a || !b || a === n - 1 || b === n - 1 || up[k] || up[k - 1] || up[k + 1] || up[k - m] || up[k + m]));
        pos.push(x, under && laid.on(x, z) ? y - UNDER_ROAD : y, z);
        const e = close ? 0.05 : res, nx = close && !dug.length ? hb(x - e, z) - hb(x + e, z) : Y[k - m] - Y[k + m], nz = close && !dug.length ? hb(x, z - e) - hb(x, z + e) : Y[k - 1] - Y[k + 1], l = Math.hypot(nx, 2 * e, nz);
        nor.push(nx / l, (2 * e) / l, nz / l);
        const t = uvOf(x, z); uv.push(t[0], t[1]);
        conc.push(built && up[k] ? 1 : floored(x, z));
      }
      hemTile(pos, base, n, [tileAt(i - 1, j), tileAt(i + 1, j), tileAt(i, j - 1), tileAt(i, j + 1)].map((q) => (q ? Math.round(T / q.res) + 1 : n)));
      // the flat of a finely cut tile, most of it, in big triangles
      const cutFrom = idx.length; tile.from = cutFrom;
      const lip = built && pools.length ? rimPoints(pools, x0, z0, n, res) : null; if (lip) moveRim(raw, base, lip, hb, nat, [[uv, 2, uvOf], [conc, 1, () => [1]]]);
      if (built || lid) flatPatches(raw, base, n, 4, lip);
      else for (let a = 0; a < n - 1; a++) for (let b = 0; b < n - 1; b++) {
        const p = base + a * n + b;
        idx.push(p, p + 1, p + n, p + 1, p + n + 1, p + n);
      }
      for (const f of dug) cut(idx, cutFrom, (p) => washEdge(f, pos[p * 3], pos[p * 3 + 2]), mix);
      tile.to = idx.length;
    }
    this.lying = null; this.landCut = { T, N, res: (i, j) => { const t = tileAt(i, j); return !t || t.built || t.lid || t.dug.length ? 0 : t.res; } };
    if (washes.length) layWashes(raw, washes, { base: nat, uv: uvOf });
    layRamps(raw, w.pos.filter(isRamp), nat, (x, z) => { const t = uvOf(x, z); uv.push(t[0], t[1]); conc.push(1); });
    const g = new THREE.BufferGeometry(), lean = dropUnused(raw);
    g.setAttribute('position', new THREE.Float32BufferAttribute(lean.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(lean.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(lean.uv, 2));
    g.setAttribute('conc', new THREE.Float32BufferAttribute(lean.wood, 1));
    g.setIndex(new THREE.BufferAttribute(lean.idx, 1));
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true;
    this.L.add(m); this.groundMesh = m; m.renderOrder = GROUND_ORDER;
    // (for the banks, once the water is known: which points are a tile's, and what else a point of the ground has)
    this.groundPlan = { tileAt, N, idx: lean.idx, uvOf, conc: (x, z) => floor(x, z)(x, z), under: (x, z) => laid.on(x, z) };
    if (w.water && geo.surround && geo.surround.water) this.settleGround(geo.surround.water);
    // a big skirt so the world doesn't end in a cliff
    const S = geo.surround, inner = S && S.imagery ? S.R * 0.995 : w.size * 0.98;
    const far = new THREE.Mesh(new THREE.RingGeometry(inner, 2500, 96, 1).rotateX(-Math.PI / 2), withWater(new THREE.MeshStandardMaterial({ color: 0x7d8a6a, roughness: 1 })));
    far.position.y = this.rimLevel() - (S && S.imagery ? 0 : 0.1); this.L.add(far);
    this.farRing = far; far.renderOrder = GROUND_ORDER + 1;
  }

  /** What a park is painted, seen from above: { tex, at: (x, z of its corner, one over its size) } or null. */
  parkPaint(w) {
    const list = (w.spots[0] || {}).paint; if (!list) return null; const xs = list.flatMap((q) => q.pts.map((p) => p.x)), zs = list.flatMap((q) => q.pts.map((p) => p.z)), x0 = Math.min(...xs) - 0.5, z0 = Math.min(...zs) - 0.5, W = Math.max(...xs) + 0.5 - x0, D = Math.max(...zs) + 0.5 - z0;
    // (8 cm a dot, and the shader draws the edge between two dots as sharp as the pixel: blown up it was blurred, in steps)
    const k = Math.min(18, 1024 / Math.max(W, D)), c = document.createElement('canvas'); c.width = Math.ceil(W * k); c.height = Math.ceil(D * k); const g = c.getContext('2d');
    for (const q of list) { g.globalCompositeOperation = q.c ? 'source-over' : 'destination-out'; g.fillStyle = q.c || '#000'; g.beginPath(); q.pts.forEach((p, i) => (i ? g.lineTo((p.x - x0) * k, (p.z - z0) * k) : g.moveTo((p.x - x0) * k, (p.z - z0) * k))); g.fill(); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.premultiplyAlpha = true; tex.anisotropy = Math.min(4, this.maxAniso || 4); return { tex, at: new THREE.Vector4(x0, z0, k / c.width, k / c.height) };
  }

  // the neighbourhood loaded after the level: swap out the stand-in skyline and widen the ground ring
  // what is to be seen from a made place (made.js): its bay and the bridge over it
  buildView(level) {
    if (level.geo.view === 'none') return; const W = level.geo.surround.water, sea = W ? W.level(0, W.half * 0.3) ?? 0 : 0;
    this.view = level.geo.drawView(this.L, this.world, level.geo, { low: tier(this.settings, 'hills') === 'low', sea });      // (each town brings its own)
    if (W && this.farRing) this.farRing.position.y = sea - 0.6;
  }

  // the waves go on while you see any water; and once the place stands, the map that its rays are followed over is drawn, a little a frame (watertrace.js; not on Low)
  tendWater(ms = 1.5) {
    const c = this.camera, d = c.getWorldDirection(this.waterV || (this.waterV = new THREE.Vector3())), l = Math.hypot(d.x, d.z), half = Math.atan(Math.tan(c.fov * Math.PI / 360) * Math.max(1, c.aspect)) + 0.1;
    const far = WATER.squares ? wetAhead(WATER.squares, c.position.x, c.position.z, d.x / (l || 1), d.z / (l || 1), l > 0.5 ? Math.cos(Math.min(1.5, half / l)) : -1) : 0; if (far < 1500) WATER.sheet.tick(WATER.box.value.w, far);
    const S = this.geoNow && this.geoNow.surround, B = this.bounced, q = this.sun, k = q.intensity * (1 - Math.min(1, this.weather ? this.weather.grey || 0 : 0)) / Math.PI; WATER.sun.value.setRGB(q.color.r * k, q.color.g * k, q.color.b * k); const h = this.hemi, m = h.intensity * 0.85 / Math.PI, a = 0.17, g = WINDOW_GLOW.value * 0.05, L = WATER.sun.value; WATER.lit.value.setRGB(h.color.r * m + L.r * a + g, h.color.g * m + L.g * a + g * 0.7, h.color.b * m + L.b * a + g * 0.35);      // (in the shade: the sky's, and what the sunny side of the street throws back)
    if (!S || !S.water || !B || !B.done || B.of !== this.L || B.work || !this.picture.reflect) return;
    if (this.traceOf !== S.water) { this.traceOf = S.water; const n = nearestWater(S.water.depth, 0, 0), y = n && S.water.level(n.x, n.z); this.tracing = y == null ? null : tracePlace(this.bouncePlace(), y); }
    if (!this.tracing) return; const end = performance.now() + ms; let r; do r = this.tracing.next(); while (!r.done && performance.now() < end); if (r.done) { this.tracing = null; setTrace(r.value); }
  }
  /** What stands round the water, for the mirror in it (mirror.js), seen from its edge nearest to the camera */
  mirrorShore() {
    const S = this.geoNow && this.geoNow.surround; if (!S || !S.water) return; const M = this.mirror || (this.mirror = new Mirror(WATER)), w = this.world, R = w.size * 0.98, now = performance.now(), c = this.camera.position;
    if (this.shoreOf !== S || this.shoreHill !== this.hillAt || this.shoreN !== S.buildings.length) {
      const near = (x, z) => (w.base && Math.max(Math.abs(x), Math.abs(z)) < R ? w.base(x, z) : this.farGround(x, z)), hill = this.hillAt, b = [...(this.geoNow.buildings || []), ...S.buildings].filter((q) => q.h && !(q.h0 > 0));
      this.shoreWater = { depth: S.water.depth, level: S.water.level, buildings: b, ground: hill ? (x, z) => Math.max(near(x, z), Math.hypot(x, z) > R ? hill(x, z) : -1e9) : near, top: (q) => near(q.pts[0].x, q.pts[0].z) + q.h };
      this.shoreOf = S; this.shoreHill = hill; this.shoreN = S.buildings.length; this.shoreAnew = true;
    }
    M.update(Math.min(0.1, (now - (this.shoreAt || now)) / 1000), c.x, c.z, this.shoreWater, this.shoreAnew); this.shoreAt = now; this.shoreAnew = false;
    // (their light: the sky's from one side, some of the sun's, and after dark the windows)
    const h = this.hemi, q = this.sun, lit = (k, a) => (h.color[k] * h.intensity * 0.8 + q.color[k] * q.intensity * 0.3) * a / Math.PI, g = WINDOW_GLOW.value;
    WATER.land.value.setRGB(lit('r', 0.075), lit('g', 0.1), lit('b', 0.065)); WATER.town.value.setRGB(lit('r', 0.4) + 0.1 * g, lit('g', 0.36) + 0.066 * g, lit('b', 0.32) + 0.03 * g);
  }
  addSurround(S) {
    if (!this.L || !S) return;
    if (S.water && this.world.water) { this.boatsDue = true; this.standFewer(); this.drownUnder(S.water.depth); setWaterField(S.water); this.settleGround(S.water); this.drownTrees(S.water.depth); this.rimYs = null; }
    const drop = (o) => { if (!o) return; this.L.remove(o); o.traverse((p) => p.geometry.dispose()); o.material.dispose(); };
    drop(this.skyline); this.skyline = null;
    if ((S.imagery || this.land) && this.farRing) {
      const y = this.farRing.position.y; drop(this.farRing); const made = !!this.world.far;
      const far = new THREE.Mesh(new THREE.RingGeometry(S.R * 0.995, 2500, 96, 1).rotateX(-Math.PI / 2), withWater(new THREE.MeshStandardMaterial({ color: 0x7d8a6a, roughness: 1 })));
      far.position.y = made ? y : 0; this.L.add(far); this.farRing = far; far.renderOrder = GROUND_ORDER + 1;
    }
    this.lieOfLand(S); if (S.imagery || this.land) this.joinFar(S);
    this.buildSurround(S);
    if (S.paths && S.paths.length) { this.layPaving(S.paths); this.buildPaths(S.paths, this.paveKind); this.parkTrees(S.paths); }
    lampAll(this.L);
    this.applySettings(this.settings, true);
  }

  joinFar(S, under = false) {
    if (!this.farRing || this.world.far) return; const W = S.water;
    joinSkirt(this.farRing.geometry, { sea: (x, z) => (W && W.depth(x, z) > -2 ? W.level(x, z) : null), ground: (x, z) => this.farGround(x, z), flat: this.rimLevel(), under });
  }

  // The real land round a real place (hills.js), as high as the ground at the rim
  lieOfLand(S) {
    this.land = S.land && !this.world.far ? landOf([S.land]) : null; if (!this.land) return;
    const { hs } = this.rimOf(), N = hs.length, off = hs.map((h, i) => { const a = (i / N) * 2 * Math.PI, r = this.world.size * 0.99; return h - this.land.at(Math.cos(a) * r, Math.sin(a) * r); }).sort((a, b) => a - b); this.landOff = off[N >> 1];
  }
  /** Hills and mountains to the horizon, once their heights are here. grids: hills.js HEIGHTS; month: 1..12 */
  async addHills(S, grids, month) {
    const L = this.L, land = !this.world.far && landOf([S.land, ...grids]); if (!land || !this.realPlace) return 0;
    const work = horizon(land, { r0: S.R * 0.985, quality: tier(this.settings, 'hills'), lat: this.realPlace.lat, month, low: this.landHue(S), water: !!S.water });
    let r; for (;;) { const end = performance.now() + 5; do r = work.next(); while (!r.done && performance.now() < end); if (r.done) break; await new Promise((ok) => setTimeout(ok, 12)); if (this.L !== L) return 0; }
    if (!r.value) return 0; const up = (this.landOff || 0) - 0.8; this.hillAt = (x, z) => land.at(x, z) + up; const n = await this.raiseHills(r.value, up); if (n && this.farRing) { if (S.water) this.joinFar(S, true); else this.farRing.visible = false; } return n;
  }
  /** The towers you know the city by, farther off than the map's own houses (landmarks.js). frame: the place's own (geo.js); grids: as for addHills, if they came; tall: the other tall ones, { from, blocks } */
  async addLandmarks(S, frame, grids = [], tall = null) {
    const L = this.L, land = S.land && !this.world.far ? landOf([S.land, ...grids]) : null, up = this.landOff || 0, flat = this.rimLevel();
    // (their shapes come over the net only now: the town is up without them)
    const [{ inSight, skylineOf, tallInSight }, { landmarksMesh }] = await Promise.all([import('./landmarks.js'), import('./landmarkview.js')]); if (this.L !== L) return 0;
    const ground = land ? (x, z) => land.at(x, z) + up : () => flat, Q = inSight(frame.toLocal, S.R, ground), sky = skylineOf(tall ? [...Q, ...tallInSight(tall.blocks, tall.from, frame.toLocal, frame.rot, S.R, ground)] : Q, frame.rot); this.landmarks = Q; if (!sky) return 0;
    const m = landmarksMesh(sky, WINDOW_GLOW); await this.compileLate([m]).catch(() => {}); if (this.L !== L) { m.geometry.dispose(); m.material.dispose(); return 0; }
    L.add(m); return Q.length;
  }
  // The same for a place we made up (madeland.js), whose land the rain has yet to shape: a little each frame, last of all
  // how long a frame may work on what can wait, ms: more where frames take long anyway, or it would never arrive there
  share() { const now = performance.now(), v = Math.min(40, Math.max(3.5, 0.08 * (now - (this.shareAt || now)))); this.shareAt = now; return v; }
  growLand() {
    if (!this.landWork) { const key = this.landDue, M = landSpec(key), low = tier(this.settings, 'hills') === 'low', L = this.L, self = this; this.landWork = (function* () {
      const grids = yield* madeLand(key, low ? 2 : 1), base = self.world.far, flat = landOf(grids); if (!flat) return;
      const land = lieOf(flat, base, M.sea || 0), up = base ? -0.8 : -1, got = yield* horizon(land, { r0: M.r0, haze: M.haze, quality: tier(self.settings, 'hills'), lat: 38, month: 6, low: M.low, rock: M.rock, dry: !!M.strata, water: !!M.sea, band: M.band });
      if (got && self.L === L) { if (M.reach) { self.reach = M.reach; self.lookFar(); } self.hillAt = (x, z) => land.at(x, z) + up; self.raiseHills(got, up, M.strata ? BANDS : null, M.band).then((n) => { const old = n && L.getObjectByName('mesas'); if (old) old.visible = false; }); }
    })(); }
    const end = performance.now() + this.share(); let r; do r = this.landWork.next();
    while (!r.done && performance.now() < end); if (r.done) { this.landWork = null; this.landDue = ''; }
  }
  async raiseHills(land, up, strata = null, band = 0.019) {
    const L = this.L, m = hillsMesh(land, up, strata, band); m.renderOrder = GROUND_ORDER + 2; layHills(m, this.camera); await this.compileLate([m]).catch(() => {}); if (this.L !== L) { m.geometry.dispose(); m.material.dispose(); return 0; }
    this.hills = m; L.add(m); return land.count;
  }
  // what the open country round here looks like from above: the middling color of what is not grey in the wide photo
  landHue(S) {
    if (S.imagery) try { const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(S.imagery.canvas, 0, 0, 48, 48); const p = g.getImageData(0, 0, 48, 48).data, got = [];
      for (let i = 0; i < p.length; i += 4) { const [r, q, b] = [p[i], p[i + 1], p[i + 2]].map((v) => (v / 255) ** 2.2), hi = Math.max(r, q, b), lo = Math.min(r, q, b); if (hi > 0.02 && (hi - lo) / hi > 0.22 && b < q) got.push([r, q, b]); }
      if (got.length > 60) return [0, 1, 2].map((k) => got.map((v) => v[k]).sort((a, b) => a - b)[got.length >> 1] * 1.1); } catch (e) { /* a photo that can't be read */ }
    return [0.12, 0.14, 0.07];
  }

  // (by day; at night the lights end sooner. It used to close in again a minute later, when the sun had moved)
  lookFar() { const f = this.scene.fog, k = Math.max(1, Math.min(1.7, this.reach / 900)); f.near = Math.max(f.near, f.far >= 800 ? 260 : f.near * k); f.far = Math.min(this.reach, f.far >= 800 ? this.reach : f.far * k); }

  // Height of the land past the edge of the real terrain: carries on from the ground at the rim and evens
  // out to one level over RIM_FADE metres, so the neighbourhood meets the level without a cliff.
  rimLevel() { return this.rimOf().y; }
  rimOf() {
    if (this.rimYs) return this.rimYs;
    const w = this.world, N = RIM_POINTS, hs = [];
    for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, x = Math.cos(a) * w.size * 0.99, z = Math.sin(a) * w.size * 0.99; hs.push(w.base ? w.base(x, z) : 0); }
    const land = w.water ? hs.filter((h, i) => { const a = (i / N) * Math.PI * 2; return w.water(Math.cos(a) * w.size, Math.sin(a) * w.size) < 0; }) : hs;
    const s = (land.length ? land : hs).slice().sort((a, b) => a - b);
    return (this.rimYs = { hs, y: s[s.length >> 1] - 0.3 });
  }
  farGround(x, z) {
    if (this.world.far) return this.world.far(x, z) - 0.3;        // (a made place knows its own land, bayview.js)
    const { hs, y: flat } = this.rimOf(), d = Math.hypot(x, z), N = hs.length, R = this.world.size, y = this.land ? this.land.at(x, z) + this.landOff - 0.3 : flat;      // (the real land, once it is known: hills.js)
    const t = Math.max(0, Math.min(1, (d - R) / RIM_FADE)), k = t * t * (3 - 2 * t); if (k >= 1) return y;
    const a = ((Math.atan2(z, x) / (2 * Math.PI) + 1) % 1) * N, i = Math.floor(a), f = a - i;
    const h = hs[i % N] * (1 - f) + hs[(i + 1) % N] * f - 0.3;
    return h + (y - h) * k;
  }

  // water arrived after the ground was built: level the ground under it (world.base already is, water.js)
  settleGround(water) {
    const m = this.groundMesh; if (!m) return 0;
    const p = m.geometry.attributes.position, nr = m.geometry.attributes.normal, w = this.world, e = 0.05, T = GROUND_TILE;
    const P = this.groundPlan, H = (x, z) => w.height(x, z, true), fineStep = T / SQUARES; this.groundPlan = null;
    // the tiles a bank comes through are cut anew (shorebank.js), but for those that are finely cut already
    const tiles = new Map(), tileOf = (i, j) => tiles.get(i + ',' + j);
    if (P) for (let i = -P.N; i < P.N; i++) for (let j = -P.N; j < P.N; j++) { const t = P.tileAt(i, j); if (!t) continue; const kept = t.built || t.lid || t.dug.length > 0; tiles.set(i + ',' + j, { kept, bank: !kept && hasBank(water.depth, LAP, T, i * T, j * T), res: kept ? fineStep : t.res, t }); }
    // ground tiles come in different finenesses: along a tile's edge near water both sides follow the straight lines
    // between the points of the coarser one, or slivers of sky would show through the bank
    const seam = (x, z) => {
      const onX = Math.abs(x / T - Math.round(x / T)) < 1e-4, onZ = Math.abs(z / T - Math.round(z / T)) < 1e-4;
      if (onX === onZ) return null;
      const u = onX ? z : x, l = Math.round((onX ? x : z) / T), k = Math.floor(u / T), A = onX ? tileOf(l - 1, k) : tileOf(k, l - 1), B = onX ? tileOf(l, k) : tileOf(k, l), at = (v) => (onX ? [x, v] : [v, z]);
      const q = (A && A.bank) || (B && B.bank) ? Math.max(fineStep, A && !A.bank ? A.res : 0, B && !B.bank ? B.res : 0) : T, a = Math.floor(u / q + 1e-6) * q, C = at(a), D = at(a + q);
      if (q === T && Math.max(water.depth(...C), water.depth(...D), water.depth(...at(a + T / 2))) < -LAP - 1) return null;
      const ha = H(...C), hb = H(...D);
      if (Math.abs(ha - w.natural(...C)) > 0.02 || Math.abs(hb - w.natural(...D)) > 0.02) return null;
      return ha + (hb - ha) * ((u - a) / q);
    };
    let n = 0;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), d = water.depth(x, z); if (d < -LAP - T) continue;
      const sy = seam(x, z); if (sy === null && d < -LAP - 1) continue;
      p.setY(i, sy ?? w.height(x, z, true)); n++;
      const nx = w.height(x - e, z, true) - w.height(x + e, z, true), nz = w.height(x, z - e, true) - w.height(x, z + e, true), l = Math.hypot(nx, 2 * e, nz);
      nr.setXYZ(i, nx / l, (2 * e) / l, nz / l);
    }
    n += this.layBanks(P, tiles, water, H, seam, p);
    if (n) { p.needsUpdate = nr.needsUpdate = true; if (this.shadowCache) this.shadowCache.invalidate(); }
    return n;
  }

  // the banks, in a mesh of their own; what the ground had there shrinks to nothing (its triangles may be in pieces by now, cells.js; its points are not)
  layBanks(P, tiles, water, H, seam, old) {
    const B = bankMesh({ tiles, T: GROUND_TILE, depth: water.depth, lap: LAP, height: H, edge: (x, z) => seam(x, z) ?? H(x, z) }), n = B.pos.length / 3; if (!n) return 0;
    for (const { bank, t } of tiles.values()) if (bank) { const o = P.idx[t.from], x = old.getX(o), y = old.getY(o), z = old.getZ(o); for (let k = t.from; k < t.to; k++) old.setXYZ(P.idx[k], x, y, z); }
    const nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), conc = new Float32Array(n), e = 0.5;
    for (let i = 0; i < n; i++) {
      const x = B.pos[i * 3], z = B.pos[i * 3 + 2], nx = H(x - e, z) - H(x + e, z), nz = H(x, z - e) - H(x, z + e), l = Math.hypot(nx, 2 * e, nz), t = P.uvOf(x, z);
      nor[i * 3] = nx / l; nor[i * 3 + 1] = 2 * e / l; nor[i * 3 + 2] = nz / l; uv[i * 2] = t[0]; uv[i * 2 + 1] = t[1]; conc[i] = P.conc(x, z); if (P.under(x, z)) B.pos[i * 3 + 1] -= UNDER_ROAD;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('conc', new THREE.BufferAttribute(conc, 1)); g.setIndex(B.idx);
    const m = new THREE.Mesh(g, this.groundMesh.material); m.name = 'banks'; m.receiveShadow = m.castShadow = true; m.renderOrder = GROUND_ORDER; this.L.add(m); this.banks = m; return n;
  }

  buildBuildings(geo, later = false) {
    if (!geo.buildings.length && !(geo.open && geo.open.length) && !(geo.sites && geo.sites.length)) return null;
    WINDOW_BARS.value = builtIn(geo.climate).bars || 0;
    this.fronts = [];
    const w = this.world, W = bigWalls(8192), T = bigTrim(16384), roofs = bigRoofs(), flats = bigRoofs(), hung = { ac: [], escapes: [], balconies: [], runs: [], irons: [], toldos: [], laces: [] }, gear = [], tanks = [], murals = [], late = [], O = newTrim(), signs = { blades: newBlades(), signArms: newBlades() }; this.signs = []; this.solid = this.solid || [];      // (solid: what hides the town behind it, unseen.js)
    const photo = geo.imagery, uvOf = photo ? photo.uv : (x, z) => [x / 4, z / 4];
    const against = neighbours(geo.buildings.filter((b) => !b.far)), street = streetSide(geo.roads), gap = roomRound(geo.buildings);
    const plans = new Map((geo.nameplates ? geo.nameplates.boards : []).filter((q) => q.house).concat(geo.sconces || []).map((q) => [q.house, null]));      // (of the houses with the street's name on them)
    const crowned = new Set((geo.crowns || []).map((q) => q[6])), raw = new Map(chooseCranes(geo.buildings, { max: cranesIn(geo), skip: (b) => crowned.has(b) || b.ridden }).map((q) => [q.b, q])); this.cranes = [];
    for (const b of geo.buildings) {
      const ring = wallRing(b.pts); if (ring.length < 3) continue;
      let y0 = Infinity;
      for (const p of ring) y0 = Math.min(y0, w.base ? w.base(p.x, p.z) : 0);
      const look = buildingLook(b, geo.climate), up = raw.get(b), steep = look.mansard && !b.far && !up && mansardFits(ring), roof = y0 + b.h - (steep ? MANSARD : 0);
      if (!up && (!(b.h0 > 0) || b.on)) this.solid.push({ pts: ring, top: roof });
      if (b.h0 > 0 && !b.far) {
        // begins over the street: its walls from there up, a ceiling under it, and nothing that belongs on the ground
        const low = y0 + b.h0, para = parapetOf(b, { ...look, pitched: false }), plan = planWalls(b, look, { ground: y0, roof, para, blank: against(b), street: () => false }); plan.quads = cutBelow(plan.quads, low);
        pushPlan(W, plan.quads, look, b.id); pushFlat(flats, offsetRing(plan.ring, -0.2), roof, uvOf, ROOF_COLS[Math.floor(pick(b.id, 17) * ROOF_COLS.length)]); crownEdge(T, plan, look, b, roof, para, !b.on);
        if (b.on) {      // (a tower on its base, podium.js: no ceiling under it, and all that hangs on it or stands on its roof)
          const H = hangings(plan, look, b, { ground: y0, climate: geo.climate }), taken = []; for (const k in hung) for (const q of H[k]) if (q.y > low + 0.4) hung[k].push(q);
          for (const q of roofGear(b, plan, roof)) { gear.push(q); taken.push({ x: q.x, z: q.z, r: Math.hypot(q.w, q.d) / 2 }); } late.push([b, look, plan, taken, roof]); continue;
        }
        pushSlab(O, plan.ring, low, [look.col.r, look.col.g, look.col.b].map((v) => 0.3 + v * 0.5), true);
        for (const q of b.posts || []) block(T, q.x, q.z, 1, 0, q.r, q.r, q.y - 0.3, q.top, [0.42, 0.41, 0.39]);
        for (const q of b.lamps || []) pushSlab(O, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, d]) => ({ x: q.x + q.tx * s * 0.6 - q.tz * d * 0.13, z: q.z + q.tz * s * 0.6 + q.tx * d * 0.13 })), low - 0.03, [2.95, 2.88, 2.7], true); continue;
      }
      const alone = b.far ? null : against(b), wall = (p, q) => { const l = Math.hypot(q.x - p.x, q.z - p.z) || 1; return !!alone({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }, { tx: (q.x - p.x) / l, tz: (q.z - p.z) / l, nx: -(q.z - p.z) / l, nz: (q.x - p.x) / l, l }); };
      const stair = up || b.far ? -1 : stepWall(b, look, ring, geo.climate, { street, blank: wall });      // (its gable is on the street, whatever its neighbors)
      let slope = look.pitched && !up ? pitchedRoof(ring, roof, look.style === 'house' ? eaveOf(geo.climate, gap(b), look.hip) : 0.32, stair >= 0 ? ring.map((_, i) => i === stair) : alone && (ring.length === 4 || ring.length === 6) ? ring.map((p, i) => wall(p, ring[(i + 1) % ring.length])) : null, look.hip && stair < 0 ? (look.gablet ? 'gablet' : true) : false) : null; const para = slope || steep || b.ridden ? 0 : parapetOf(b, { ...look, pitched: false });
      const gy = floorOf(b, look, ring, roof - y0, street, w.base), up0 = gy - y0, land = w.base && !b.far ? (x, z) => w.base(x, z) : null;
      const plan = planWalls(b, look, { ground: gy, foot: 1 + up0, roof, para, blank: alone, street: b.far ? null : street, lift: w.base && !b.far ? (m, e) => Math.max(0, w.base(m.x + e.nx * 1.2, m.z + e.nz * 1.2) - y0) : null, level: w.base && !b.far ? (x, z) => w.base(x, z) - gy : null });
      if (plans.has(b)) plans.set(b, plan);
      if (!up) for (const q of plan.quads) if (q.row === ROW.shop || (q.row === ROW.lobby && q.flags & FLAG.ground)) this.fronts.push({ a: q.a, c: q.c, nx: q.nx, nz: q.nz, lobby: q.row === ROW.lobby });      // (what lights the sidewalk at night: nightlight.js)
      const bows = up ? [] : orielsOf(plan, look, b, { climate: geo.climate, roof, eave: slope ? ORIEL.under : 0, steep, ground: land }); b.oriels = bows.length ? bows : null;
      const parts = up || bows.length ? [] : sectionsOf(plan, look, b, { climate: geo.climate, roof, para, flat: !slope && !steep, ground: land }); b.sections = parts.length ? parts : null;
      if (parts.length) { const ink = inkOf(look, b.id, geo.climate); pushPlan(W, sectionWalls(parts), { ...look, ...ink, cut: CUT.fine * (ink.mat === MAT.stone) }, b.id); sectionTrim(T, parts, ink, roof); }
      // (before the wall behind them, which is then not painted where they hide it)
      if (bows.length) { const d = dressOf(look, b.id), own = d ? { ...look, cut: CUT.fine * (d.mat === MAT.stone), mat: d.mat, col: { r: d.col[0], g: d.col[1], b: d.col[2] } } : { ...look, cut: CUT.fine * (look.cut === CUT.fine) }; pushPlan(W, orielWalls(bows), own, b.id); orielTrim(T, bows, own); }
      const low = plan.quads.filter((q) => q.white), foot = look.white || (look.front && look.front.base), bare = b.mural ? plan.quads.filter((q) => q.paint) : [];      // (low: a ground floor of its own; bare: the wall with a painting)
      pushPlan(W, unsunk(low.length || bare.length ? plan.quads.filter((q) => !q.white && !q.paint) : plan.quads, land), look, b.id);
      if (low.length) { pushPlan(W, unsunk(low, land), { ...look, ...foot }, b.id); if (look.white) whiteBand(T, plan, look, gy); }
      if (b.mural) { pushPlan(W, bare, { ...look, cut: 0, col: PRIMER }, b.id); const q = muralQuad(b, plan, { ground: y0, roof, para }); if (q) murals.push({ ...q, art: b.mural.art }); }
      if (look.front && !up && !b.far) { const heads = headsOf(plan, look, b, gy); if (heads.length) (this.ledges || (this.ledges = [])).push(bracketGroup({ col: trimOf(look, b.id), list: heads })); gables(T, look, heads, trimOf(look, b.id)); }      // (before its cornice: they are nearer, and there is a limit)
      const steps = slope && stair >= 0 ? slope.gables.find((g) => Math.hypot(g.a.x - ring[stair].x, g.a.z - ring[stair].z) < 0.01) : null; if (steps) { drawBack(slope.tris, steps); pushPlan(W, stepWalls(steps, b.id).map((q) => ({ ...q, row: look.row })), look, b.id); stepTrim(T, steps, [look.col.r, look.col.g, look.col.b], b.id); }
      let stack = []; if (steep) slope = mansardRoof(T, plan, look, roof); else if (!b.far) { if (slope) houseTrim(T, slope, plan, look, b, { ground: gy, climate: geo.climate, blank: steps ? (p, q) => (p === steps.a && q === steps.c) || (alone && wall(p, q)) : alone ? wall : undefined, street, cover: coverOf(b, geo.climate), round: tier(this.settings, 'street') !== 'low' && Math.hypot(ring[0].x, ring[0].z) < 170 }); stack = chimneys(T, slope, b, geo.climate); (this.stacks || (this.stacks = [])).push(...stack); }
      if (!up && look.style === 'industrial') shedTrim(T, plan, look, b, { ground: gy, roof, lite: tier(this.settings, 'houses') === 'low' });
      const cover = slope ? coverOf(b, steep ? 'paris' : geo.climate) : null, col = steep ? [0.13, 0.115, 0.105] : slope ? cover.col : ROOF_COLS[Math.floor(pick(b.id, 17) * ROOF_COLS.length)];
      if (slope) {
        pushRoofTris(roofs, slope.tris, uvOf, col, covered(layOf(ring), steep ? 'slate' : cover.kind));
        for (const g of slope.gables) if (g !== steps) pushGable(W, g, look, b.id);
        if (slope.cap) pushFlat(roofs, slope.cap, slope.capY, uvOf, col);
      } else if (!b.ridden) {
        // (in under the parapet, not out to the face of the wall: there its rim shaded the wall in a dotted line)
        pushFlat(flats, para > 0 && plan.ring.length <= 40 ? offsetRing(plan.ring, -0.2) : plan.ring, roof, uvOf, col);
        const K = crownEdge(T, plan, look, b, roof, para, !!b.far); if (K && K.list.length) (this.ledges || (this.ledges = [])).push(bracketGroup(K));
      }
      if (b.ridden) pushFlat(flats, plan.ring, b.of.h, uvOf, kindOfRoof(layOf(plan.ring)[2], 0) === 'gravel' ? ROOF_COLS[2] : ROOF_COLS[1]);      // (skated: at the height the wheels are, and never gravel)
      if (b.far) continue;
      if (up) { for (const y of unfinished(T, up, roof)) pushSlab(T, offsetRing(plan.ring, -0.25), y); mastInto(T, up, roof); this.cranes.push({ ...up, at: mastTop(up, roof) }); }
      if (b.works) { drawWorks(T, b.works, roof + para); if (b.works.net) (this.nets || (this.nets = [])).push({ w: b.works, top: roof + para }); }
      if (look.front && !up) { belts(T, plan, look, b, { ground: gy, lowest: land, skip: hasBands(plan, look, b, geo.climate) }); }
      shopLedge(T, plan); entrances(T, plan, b); hoods(T, plan, b); const over = shelves(T, plan, b, street, { climate: geo.climate, roof }); if (!over.length) awnings(T, plan, b);
      const H = hangings(plan, look, b, { ground: gy, climate: geo.climate }), blades = plan.units.length ? bladesOf(plan, look, b, { climate: geo.climate, roof, hung: H, lowest: land }).filter((q) => !over.some((o) => q.y0 < o.y + 0.5)) : [];
      for (const q of blades) { drawBlades(signs[meshOf(q)], [q]); this.signs.push({ kind: q.kind, x: q.x, z: q.z, y0: q.y0, y1: q.y1, tx: q.tx, tz: q.tz, nx: q.nx, nz: q.nz }); }
      bandBalconies(T, plan, look, b, { ground: gy, climate: geo.climate, clear: blades.filter((q) => q.kind === 'tower') });
      veranda(T, plan, look, b, { ground: gy, climate: geo.climate });
      const front = terraceOf(plan, look, b, geo.climate); b.lace = !!front;
      if (front) { const E = plan.edges, i = E.findIndex((e) => e.a.x === front.q.a.x && e.a.z === front.q.a.z), n = E.length; H.laces = terrace(T, front, look, b, { ground: gy, shut: (k) => i >= 0 && !!E[(i + (k ? 1 : n - 1)) % n].blank }); }
      if (look.style === 'house') late.push([b, look, plan]);      // (the roof over its door and the boxes under its windows)
      const air = { ground: gy, roof: !slope ? roof : slope.cap ? slope.capY : null, inset: !slope ? 0 : steep ? 2.2 : 1.6, ridge: slope && !slope.cap ? slope.tops || slope.gables.map((g) => g.apex) : [], stacks: stack, taken: [], hung: [...blades, ...H.escapes, ...H.balconies, ...H.runs, ...H.irons, ...H.toldos, ...H.laces] };
      if (!up && !b.ridden) (this.airDue || (this.airDue = [])).push([b, look, plan, air]);      // (aerials.js, last of all)
      for (const k in hung) for (const q of H[k]) hung[k].push(q);
      const tank = !slope && !up && !b.ridden && geo.tanks ? tankOn(b, plan.ring, roof) : null; if (tank) tanks.push(tank);
      if (!slope && !up && !b.ridden) {
        const taken = air.taken = tank ? [tank] : [], water = b.works || up || b.ridden || b.far ? null : waterTank(b, plan, roof, geo.climate, taken); if (water) { gear.push({ ...water, kind: 'tank' }); taken.push(water); }
        for (const q of water && look.style === 'house' ? [] : roofGear(b, plan, roof)) if ((!water || Math.hypot(q.x - water.x, q.z - water.z) > water.r + Math.hypot(q.w, q.d) / 2) && (!tank || Math.hypot(q.x - tank.x, q.z - tank.z) > tank.r + Math.hypot(q.w, q.d) / 2)) { gear.push(q); taken.push({ x: q.x, z: q.z, r: Math.hypot(q.w, q.d) / 2 }); }
        if (!steep && !b.works && !(b.h0 > 0)) late.push([b, look, plan, taken, roof]);
      }
    }
    // the upper storeys of the tall towers, set back from the ones below
    for (const [x, y, z, sx, h, sz, b] of geo.crowns || []) {
      const look = buildingLook(b, geo.climate), c = { pts: crownRing([x, y, z, sx, h, sz, b]), h, id: b.id, far: true, crown: true }, y0 = y - h / 2;
      const plan = planWalls(c, look, { ground: y0, roof: y0 + h, para: 0.8, foot: 0, street: () => false });
      pushPlan(W, aloft(plan.quads, y0 - (w.base ? w.base(x, z) : 0)), look, b.id); pushFlat(flats, plan.ring, y0 + h, uvOf, ROOF_COLS[2]); crownEdge(T, plan, look, c, y0 + h, 0.8, true);
    }
    for (const q of geo.peaks || []) for (const { p, n } of peakSides(q)) tri(T, p, n, q.col);
    for (const q of geo.slopes || []) for (const { p, n, col } of slopeFaces(q)) for (let i = 2; i < p.length; i++) tri(T, [p[0], p[i - 1], p[i]], n, col);
    // roofs on posts, and the ceilings of archways: a mesh of their own, for the lamps in some of them
    for (const b of geo.sites || []) this.buildSite(T, b);
    for (const o of geo.open || []) drawOpenRoof(O, o, { flat: (r, y, c) => pushFlat(flats, r, y, uvOf, c), sloped: (t, c, r) => pushRoofTris(roofs, t, uvOf, c, layOf(r)), soffit: (r, y, c) => pushSlab(O, r, y, c, true) });
    if (O.pos.length) { const m = new THREE.Mesh(trimGeometry(O), litTrim()); m.name = 'openRoofs'; m.castShadow = m.receiveShadow = true; this.L.add(m); }
    this.buildSkyLights(geo);
    if (late.length) this.roofsDue = { at: 0, list: late, tiles: new Map(), far: new Map(), reach: geo.climate === 'city' ? LIFE.city : LIFE.reach };
    const walls = wallMesh(W, facadeMaterial());
    if (walls) { walls.name = 'walls'; walls.castShadow = walls.receiveShadow = true; this.L.add(walls); }
    // the names of the streets, with the small signs: no draw of their own. (not over a shop's sign that is there already)
    for (const q of geo.sconces || []) { const P = plans.get(q.house), y = P ? plaqueHeight(P, q) : null, g = w.height(q.x + q.ax * 0.8, q.z + q.az * 0.8, true); q.at = Math.max(y == null ? g + q.y : y + SCONCE.over, g + 3.1); }
    const S = geo.nameplates; this.streetSigns = !(S && S.boards.length) ? 0 : drawStreetSigns(signs.signArms, S, OWN + (S.after || 0), (x, z) => w.height(x, z, true), (q) => (plans.get(q.house) ? plaqueHeight(plans.get(q.house), q) : null), (q, y) => q.wall && this.signs.some((v) => v.nx * q.nx + v.nz * q.nz > 0.7 && Math.hypot(v.x - q.x, v.z - q.z) < q.w / 2 + 0.3 && v.y1 > y - 0.3 && v.y0 < y + 0.3));
    if (this.signs.length || this.streetSigns) { const bm = bladeMaterial(); for (const k in signs) if (signs[k].idx.length) { const m = new THREE.Mesh(bladeGeometry(signs[k]), bm); m.name = k; m.castShadow = m.receiveShadow = true; if (this.signs.length) this.L.add(m); else this.signsLate = m; } }      // (a town without shops: one more kind of program, made once you are in: hearths)
    // what is on them and over them, once all is worked out: a turn of its own in a real town
    const dress = () => {
    const tm = trimMaterial();
    if (T.pos.length) { const m = new THREE.Mesh(trimGeometry(T), tm); m.name = 'trim'; m.castShadow = m.receiveShadow = true; this.L.add(m); }
    // flat roofs throw no shadow of their own: the far walls close the building's, and when the sun is low a roof would only stripe itself
    const rm = roofingOn(new THREE.MeshStandardMaterial({ ...(photo && { map: this.imageryTex(photo.canvas, 8) }), vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
    for (const [name, q] of [['roofs', roofs], ['flats', flats]]) if (q.pos.length) { const m = new THREE.Mesh(roofGeometry(q), rm); m.name = name; m.castShadow = q === roofs; m.receiveShadow = true; this.L.add(m); }
    this.buildCranes(); this.buildHung(hung, gear); if (geo.paints) murals.push(...geo.paints); this.muralsDue = murals.length ? murals : null;
    // (whole ones where you can get close to them, an outline further off; the app's city is skated from end to end)
    const close = (t) => geo.climate === 'city' || Math.hypot(t.x, t.z) < TANK.close; this.buildTanks(tanks.filter(close)); this.buildTanks(tanks.filter((t) => !close(t)), true);
    };
    if (later) return dress; dress(); return null;
  }
  // What a skyline shows after dark (skyline.js): red lights for aircraft, floodlit old tops, lines of light round new ones
  buildSkyLights(geo) {
    const w = this.world, tips = new Map((geo.tips || []).map((t) => [t.b, t.y])), quads = [], tops = [];
    for (const b of geo.buildings) { if (b.h < AIR.from || b.ridden) continue; const n = b.pts.length, x = b.pts.reduce((s, p) => s + p.x, 0) / n, z = b.pts.reduce((s, p) => s + p.z, 0) / n, y0 = w.base ? w.base(x, z) : 0; tops.push({ x, z, h: b.h, roof: y0 + b.h, tip: tips.get(b) ?? y0 + b.h + 1.5, ring: b.pts }); }
    for (const q of geo.crowns || []) { const b = q[6], glass = glassTower(b.id, 'tower', b.kind, geo.climate); if (!glass && pick(b.id, 133) < FLOOD.share) quads.push(...floodQuads(q)); else if (glass && q.last && b.h >= LINE.from && pick(b.id, 134) < LINE.share) quads.push(...rimQuads(q, LINE.cols[Math.floor(pick(b.id, 135) * LINE.cols.length)], b.shaped && crownRing(q))); }
    const lamps = airLamps(tops); this.skyLit = lamps.length || quads.length ? skyLights(lamps, quads) : null; if (this.skyLit) this.L.add(...this.skyLit.all);
  }
  // The paintings on bare side walls (murals.js, muralart.js), once everything else stands: one of them a frame onto one
  // sheet, then all of them as one mesh. Paint only colors the wall under it, so it is lit, wet and in shade as the wall is.
  paintMurals() {
    if (!muralArt) { muralAsk ||= import('./muralart.js').then((M) => { muralArt = M; }, () => { muralAsk = null; this.muralsDue = null; }); return false; }
    const Q = this.muralsDue, k = this.settings && tier(this.settings, 'houses') === 'low' ? 0.5 : 1; if (!muralSheet || muralSheet.k !== k) { const c = document.createElement('canvas'); c.width = SHEET_W * k; c.height = SHEET_H * k; muralSheet = { k, x: c.getContext('2d'), c, has: new Set() }; }
    const S = muralSheet, next = Q.find((q) => !S.has.has(q.art)); if (next) { muralArt.paintOne(S.x, next.art, k); S.has.add(next.art); S.tex = null; return; } this.muralsDue = null;
    const t = new THREE.CanvasTexture(S.c), pos = [], uv = [], idx = []; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    for (const q of Q.flatMap((m) => m.quads)) { const o = pos.length / 3, [a, b, c, d] = q.uv; for (const p of q.pts) pos.push(...p); uv.push(a, b, c, b, c, d, a, d); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, onWhat(new THREE.MeshBasicMaterial({ map: t }))); m.name = 'murals'; m.renderOrder = 1; this.L.add(m);
  }
  // A building that is still going up (buildsite.js), and the crane over it
  buildSite(T, b) {
    if (b.form) { const at = (x, z) => (this.world.base ? this.world.base(x, z) : 0), S = drawStructure(T, b, { y0: b.pts.reduce((m, p) => Math.min(m, at(p.x, p.z)), Infinity), ground: at, lite: !!this.settings && tier(this.settings, 'houses') === 'low' }); for (const q of S.slabs) pushSlab(T, q.ring, q.y, q.c); if (b.form.form === 'arena') this.solid.push({ pts: wallRing(b.pts), top: b.pts.reduce((m, p) => Math.min(m, at(p.x, p.z)), Infinity) + b.h * 0.9 }); return; }
    const w = this.world, ground = (x, z) => (w.base ? w.base(x, z) : 0), y0 = b.pts.reduce((m, p) => Math.min(m, ground(p.x, p.z)), Infinity), S = drawSite(T, b, { y0, ground }); this.solid.push({ pts: wallRing(b.pts), top: S.hides });      // (you see between its floors to what stands behind it)
    S.slabs.forEach((y, i) => pushSlab(T, S.ring, y, i < S.slabs.length - 1 ? S.colors.inner : S.colors.top)); for (const y of S.under) pushSlab(T, S.ring, y, S.colors.under, true);
    if (S.seat && S.seat.crane && !this.cranes.some((q) => Math.hypot(q.x - S.seat.x, q.z - S.seat.z) < CRANE.beside)) { mastInto(T, S.seat, S.top, b.h); this.cranes.push({ ...S.seat, at: mastTop(S.seat, S.top) }); }
  }
  // The arms of the tower cranes (crane.js), which turn, with the red lights on them
  buildCranes() {
    for (const q of this.cranes) {
      const { T, lamps } = armShape(q.paint), M = q.mesh = new THREE.Mesh(trimGeometry(T), trimMaterial()), G = newTrim(); M.name = 'crane';
      for (const [x, y, z] of lamps) for (const [u, v] of [[0.28, 0], [0, 0.28]]) { const o = G.pos.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { G.pos.push(x + a * u, y + b * 0.28, z + a * v); G.nor.push(v ? 1 : 0, 0, u ? 1 : 0); G.col.push(1.6, 0.02, 0.01); } G.idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
      M.add(new THREE.Mesh(trimGeometry(G), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
      M.position.set(q.at.x, q.at.y, q.at.z); M.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), CRANE.arm + 6); this.L.add(M);
    }
    this.swingCranes();
  }
  swingCranes() { const t = Date.now() / 1000; for (const q of this.cranes) if (q.mesh) q.mesh.rotation.y = swing(q.phase, t % (CRANE.turn * 4)); }
  // Water tanks on roofs (tanks.js): one shape, a shade and a size for each. far: past the park, no more than an outline
  buildTanks(list, far = false) {
    if (!list.length) return; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), low = this.settings && tier(this.settings, 'houses') === 'low';
    const M = new THREE.InstancedMesh(trimGeometry(tankShape(far || low)), trimMaterial(), list.length); M.name = far ? 'farTanks' : 'tanks';
    list.forEach((o, i) => { M.setMatrixAt(i, m.compose(p.set(o.x, o.y, o.z), q.setFromAxisAngle(up, o.yaw), s.setScalar(o.s))); M.setColorAt(i, c.setScalar(0.75 + 0.6 * o.tone)); });
    M.castShadow = !far; M.receiveShadow = !far; this.L.add(M);
  }

  // Fire escapes, balconies, window air conditioners and rooftop units: one shape each, repeated
  // (a material of their own: one shared by repeated and plain meshes is looked up again at every switch)
  buildHung(hung, gear) {
    const mat = trimMaterial();
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), wide = new THREE.Vector3(), low = this.settings && tier(this.settings, 'houses') === 'low';
    const blinds = nearest(hung.toldos, low ? 240 : 800);
    for (const [name, list, shape, max, shade] of [['escapes', hung.escapes, escapeShape, low ? 60 : 140, true], ['balconies', hung.balconies, balconyShape, low ? 100 : 260, true], ['runs', hung.runs, runShape, low ? 260 : 700, true], ['windowUnits', hung.ac, acShape, low ? 150 : 400, false], ['irons', hung.irons, ironShape, low ? 480 : 1600, true], ...[false, true].map((dark) => ['laces', hung.laces.filter((o) => o.dark === dark), () => laceShape(dark, low), low ? 160 : 320, false]),      // (its floor and roof throw the shadow: the lace is thinner than the shadow map can draw)
      ...[...new Set(blinds.map((q) => q.canvas))].map((c) => ['toldos', blinds.filter((q) => q.canvas === c), () => toldoShape(c), 1e9, true])]) {
      const all = nearest(list, max); if (!all.length) continue;
      const M = new THREE.InstancedMesh(trimGeometry(shape()), mat, all.length); M.name = name;
      all.forEach((o, i) => M.setMatrixAt(i, m.compose(p.set(o.x, o.y, o.z), q.setFromAxisAngle(up, o.yaw), o.w ? wide.set(o.w, 1, 1) : one)));
      M.castShadow = shade; M.receiveShadow = true; this.L.add(M);
    }
    const water = gear.filter((o) => o.kind === 'tank'); gear = gear.filter((o) => o.kind !== 'tank');
    if (water.length) {
      const c = new THREE.Color(), s = new THREE.Vector3(), M = new THREE.InstancedMesh(waterTankShape(), matter('oldwood'), water.length); M.name = 'waterTanks';
      water.forEach((o, i) => { M.setMatrixAt(i, m.compose(p.set(o.x, o.y, o.z), q.setFromAxisAngle(up, o.yaw), s.set(o.r * 2, o.h, o.r * 2))); M.setColorAt(i, c.setRGB(...o.col)); }); M.castShadow = M.receiveShadow = true; this.L.add(M);
    }
    if (gear.length) {
      const c = new THREE.Color(), M = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.7 }), gear.length), s = new THREE.Vector3(); M.name = 'roofGear';
      gear.forEach((o, i) => { M.setMatrixAt(i, m.compose(p.set(o.x, o.y + o.h / 2, o.z), q.setFromAxisAngle(up, o.yaw), s.set(o.w, o.h, o.d))); M.setColorAt(i, c.setHex(o.kind === 'stair' ? 0xa39a8c : i % 3 ? 0x9aa0a4 : 0x7c8186)); });
      M.castShadow = M.receiveShadow = true; this.L.add(M); this.plainGear = true;      // (painted once you are in: hearths)
    }
  }

  // Real buildings out to ~1 km (OpenFreeMap footprints + heights) on low-res aerial ground. Scenery only.
  buildSurround(S) {
    const w = this.world, y0 = this.rimLevel(), gy = (x, z) => this.farGround(x, z);
    // (also where the photo did not come: the houses out there stand on the real land, and a flat sheet would cover the streets down in the valley)
    if (S.imagery || this.land) {
      // finer where there's water to level; the water carries on at the height it has in the level
      const wet = S.water, g = new THREE.RingGeometry(w.size * 0.98, S.R, this.land ? 256 : wet ? 192 : 128, this.land ? 32 : wet ? 24 : 12).rotateX(-Math.PI / 2);
      const p = g.attributes.position, uv = g.attributes.uv;
      if (this.land) spreadRings(p, w.size * 0.98, S.R);
      if (S.imagery) for (let i = 0; i < p.count; i++) { const u = S.imagery.uv(p.getX(i), p.getZ(i)); uv.setXY(i, u[0], u[1]); }
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), l = wet && wet.depth(x, z) > -2 ? wet.level(x, z) : null;
        p.setY(i, l != null ? l - 0.02 : gy(x, z) - 0.05);
      }
      g.computeVertexNormals();
      const look = S.imagery ? { map: this.imageryTex(S.imagery.canvas, 4) } : { color: 0x7d8a6a };
      const m = new THREE.Mesh(g, withWater(new THREE.MeshStandardMaterial({ ...look, roughness: 1 })));
      m.receiveShadow = true; m.renderOrder = GROUND_ORDER + 1; this.L.add(m);
    }

    // eight pie slices, so the camera only draws the part of the city it is looking at
    const SECT = 8, slice = (x, z) => Math.min(SECT - 1, Math.floor(((Math.atan2(z, x) + Math.PI) / (2 * Math.PI)) * SECT));
    const parts = [...Array(SECT)].map(() => ({ walls: bigWalls(), roofs: bigRoofs() }));
    const uvOf = S.imagery ? S.imagery.uv : (x, z) => [x / 20, z / 20], tanks = [];
    for (const b of S.buildings) {
      const ring = wallRing(b.pts); if (ring.length < 3) continue;
      let g0 = Infinity; for (const q of ring) g0 = Math.min(g0, gy(q.x, q.z));
      const st = styleOf(b.h), P = parts[slice(ring[0].x, ring[0].z)], paint = (b.own !== false && mapColor(b.colour)) || new THREE.Color(wallColor(b.id, b.h, this.climate)), tint = tintFor(st, paint, { id: b.id }, this.climate, b.own !== false && !!b.colour), mat = wallMat(b.id, st, 'yes', tint, this.climate);
      const look = { style: st, col: tint, kind: 'yes', shopfront: false, mat, row: rowOf(b.id, st, 'yes', mat, this.climate) }, top = g0 + b.h;
      if (!(b.h0 > 0)) (this.solid || (this.solid = [])).push({ pts: ring, top });
      const plan = planWalls(b, look, { ground: b.h0 > 0 ? g0 + b.h0 : g0, roof: top, foot: b.h0 > 0 ? 0 : 1, street: () => false });
      for (const q of plan.quads) q.door = 255;
      pushPlan(P.walls, plan.quads, look, b.id);
      const col = b.own && st === 'house' ? [0.5, 0.46, 0.43] : [look.col.r * 0.6, look.col.g * 0.6, look.col.b * 0.6];      // (in a made town a house has a roof of shingles, whatever its walls are)
      try {
        const slope = st === 'house' && ring.length === 4 ? pitchedRoof(ring, top, 0, null, look.gablet ? 'gablet' : hippedRoof(b, this.climate)) : null;
        if (slope) { const cover = b.own ? null : coverOf(b, this.climate); pushRoofTris(P.roofs, slope.tris, uvOf, cover ? cover.col : col, cover ? covered(layOf(ring), cover.kind) : layOf(ring)); for (const g of slope.gables) pushGable(P.walls, g, look, b.id); } else {
          pushFlat(P.roofs, ring, top, uvOf, col); const t = this.tankTown && Math.hypot(ring[0].x, ring[0].z) < TANK.reach ? tankOn(b, ring, top) : null; if (t) tanks.push(t);
        }
      } catch (e) { /* bad footprint */ }
    }
    this.buildTanks(tanks.sort((a, b) => a.x * a.x + a.z * a.z - b.x * b.x - b.z * b.z).slice(0, TANK.most), true);
    let rt = null;
    if (S.imagery) rt = this.imageryTex(S.imagery.canvas, 4);
    const roofMat = roofingOn(new THREE.MeshStandardMaterial({ ...(rt && { map: rt }), vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
    const wallMat_ = facadeMaterial();
    for (const P of parts) {
      const m = wallMesh(P.walls, wallMat_); if (m) this.L.add(m);
      if (!P.roofs.pos.length) continue;
      this.L.add(new THREE.Mesh(roofGeometry(P.roofs), roofMat));
    }
    if (S.trees && S.trees.length) {
      const mix = this.treeMix || S.treeMix, street = alongRoads(this.pave && this.pave.geo ? this.pave.geo.roads : [], STREET_TREE), near2 = (tier(this.settings, 'trees') === 'low' ? 0 : 480) ** 2, byKind = { broad: [], round: [], palm: [], pine: [], bare: [] };      // (round: broad ones too far off to see more than a ball)
      for (const p of S.trees) { if (!S.water || S.water.depth(p.x, p.z) < -1) { const h = treeHash(p.x, p.z), by = street(p.x, p.z), kind = treeKind({ r: 2.6 * p.k }, mix, h[1] * 7 % 1, by), habit = kind === 'broad' ? habitAt(p, mix && mix.leafy, by) : 'round'; const now = kind === 'broad' && this.season ? this.season(habit, h[3], h[0]) : null; byKind[kind === 'broad' && p.x * p.x + p.z * p.z > near2 ? 'round' : now && now.at === 'bare' ? 'bare' : kind].push([p, h, habit, now]); } }
      const stemG = new THREE.CylinderGeometry(0.18, 0.26, 3, 3, 1, true), stemM = matter('oldwood', { color: 0x5a4632 });
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
      const trunk = new THREE.InstancedMesh(stemG, stemM, byKind.broad.length + byKind.round.length + byKind.palm.length + byKind.pine.length + byKind.bare.length); let ti = 0;
      if (trunk.count) this.L.add(trunk);
      for (const [group, list] of Object.entries(byKind)) {
        if (!list.length) continue; const kind = group === 'round' || group === 'bare' ? 'broad' : group; if (group === 'bare') this.hasBare = true;
        const crown = new THREE.InstancedMesh(kind === 'palm' ? palmGeometry(true) : group === 'round' ? plain(new THREE.IcosahedronGeometry(1, 0)) : farCrown(group),
          kind === 'palm' ? palmMaterial() : group === 'bare' ? bareMaterial() : foliageMaterial({ kind, side: kind === 'pine' ? THREE.DoubleSide : THREE.FrontSide }), list.length);
        list.forEach(([p, h, habit, now], i) => {
          const H = HABITS[habit], k = p.k, y0 = gy(p.x, p.z);
          if (kind === 'broad') {
            m.compose(new THREE.Vector3(p.x, y0 + 1.5 * k, p.z), q, new THREE.Vector3(k, k, k)); trunk.setMatrixAt(ti++, m);
            m.compose(new THREE.Vector3(p.x, y0 + (2.4 * H.up + 2 * H.h) * k, p.z), q, new THREE.Vector3(2.6 * k * H.w, 2.6 * k * 1.15 * H.h, 2.6 * k * H.w)); crown.setMatrixAt(i, m);
          } else {
            const sh = treeShape(kind, 2.6 * k, h);
            m.compose(new THREE.Vector3(p.x, y0 + sh.stem / 2, p.z), q, new THREE.Vector3(0.7, sh.stem / 3, 0.7)); trunk.setMatrixAt(ti++, m);
            m.compose(new THREE.Vector3(p.x, y0 + sh.stem, p.z), q, new THREE.Vector3(sh.w, sh.hh, sh.w)); crown.setMatrixAt(i, m);
          }
          leafColor(col, kind, h, habit, now);      // (the green of the trees close by)
          crown.setColorAt(i, col);
        });
        this.L.add(crown);
      }
    }
    // see the whole neighbourhood: push the haze back to the edge of the data
    const reach = seenFrom(S); if (this.reach !== reach) { this.reach = reach; this.lookFar(); }
  }

  // Trees: mapped ones plus the ones read from the satellite photo (src/canopy.js), each sized to
  // its real crown. Grouped into 8 pie slices x 2 rings so the camera skips what it can't see; the
  // near ring gets lumpy, shadow-casting crowns, the far ring cheap ones without shadows.
  // what time of the year its trees are in, at a real place (season.js); null: always summer, as Settings can have it
  seasonOf({ lat, lon }, now) { return this.settings.seasons === false ? null : seasonsAt(now, lat, lon); }
  buildTrees(geo) {
    // (out: beyond the edge, outskirts.js. On Low every second tree of the city's rows stays away, so that they cost it no speed)
    const w = this.world, low = tier(this.settings, 'trees') === 'low', T = (geo.trees || []).concat((geo.out && geo.out.trees) || []).filter((t, i) => !(low && t.street && i & 1));
    if (!T.length) return;
    const NEAR = 110, SECT = 8, KINDS = { broad: 0, palm: 1, pine: 2, bare: 3 };
    if (geo.treeMix) this.treeMix = geo.treeMix; const leafy = this.treeMix && this.treeMix.leafy;
    // a trunk: wide at the roots, its thickness from there on up
    const trunk = (n) => plain(new THREE.LatheGeometry([[0.21, 0], [0.135, 0.1], [0.09, 1]].map(([x, y]) => new THREE.Vector2(x, y)), n), -1), trunks = [trunk(7), trunk(5)], forked = (low ? [5, 5] : [7, 5]).map((n) => madeOnce('fork ' + n, () => { const g = weld(forkedTrunk(n, n > 5 ? 4 : 3)), few = n > 5 ? weld(forkedTrunk(5, 3)) : trunks[1]; Object.assign(g.userData, { far: few, points: n > 5 ? 70 : 20 }); return g; }));      // (a leafy tree's parts into boughs: leaves.js)
    const made = new Map(), once = (k, f) => { if (!made.has(k)) made.set(k, f()); return made.get(k); };
    const crownOf = (kind, ring) => (kind === 'palm' ? once('palm', palmCrown) : farCrown(kind));
    const matOf = (kind) => once('m' + kind, () => (kind === 'palm' ? palmMaterial() : kind === 'bare' ? bareMaterial() : foliageMaterial({ kind, side: kind === 'pine' ? THREE.DoubleSide : THREE.FrontSide })));
    const trunkMat = matOf('broad');
    const groups = new Map(), stems = new Map();         // crowns by kind and slice; trunks, forked ones and poles, whole: so few triangles that a draw costs more (cells.js cuts a big one)
    const slice = (t, n) => Math.min(n - 1, Math.floor(((Math.atan2(t.z, t.x) + Math.PI) / (2 * Math.PI)) * n));
    const street = alongRoads(geo.roads || [], STREET_TREE), S0 = geo.surround, aside = (this.aside = S0 && S0.paths && S0.paths.length ? besidePaths(S0.paths) : this.aside);
    for (let t of T) {
      (this.planted ||= []).push(t);
      // nothing grows in the river: dark water in a photo can pass for a tree top
      if (w.water && w.water(t.x, t.z) > -0.5) continue;
      const h = treeHash(t.x, t.z), by = street(t.x, t.z), kind = treeKind(t, this.treeMix, h[1] * 7 % 1, by), habit = kind === 'broad' ? habitAt(t, leafy, by) : 'round', to = aside && !t.fixed && aside(t.x, t.z); if (to) t = { ...t, ...to };
      const ring = Math.hypot(t.x, t.z) < NEAR ? 0 : 1;
      const sl = slice(t, kind === 'broad' ? SECT : ring ? 2 : 4);        // bigger slices for the rarer kinds
      const now = kind === 'broad' && this.season ? this.season(habit, h[3], h[0]) : null, crown = now && now.at === 'bare' ? 'bare' : kind, key = (KINDS[crown] * 2 + ring) * SECT + sl, fork = crown === 'broad', sk = ring + (fork ? 2 : 0); if (crown === 'bare') this.hasBare = true;
      if (!groups.has(key)) groups.set(key, { ring, kind: crown, list: [] });
      if (!stems.has(sk)) stems.set(sk, { ring, fork, list: [] });
      const e = { t, h, kind, habit, now, bare: crown === 'bare', y: w.height(t.x, t.z), S: treeShape(kind, t.r || (kind === 'broad' ? crownRadius(t, h) : 2.4), h, t.h || null, habit, t.girth) };
      groups.get(key).list.push(e); stems.get(sk).list.push(e); if (this.crowned) this.crowned.push({ x: t.x, z: t.z, r: e.S.w, low: e.y + e.S.stem - e.S.hh * (kind === 'broad' ? 0.8 : 0.1), top: e.y + e.S.stem + e.S.hh, thin: kind === 'palm' ? 0.3 : e.bare ? BARE_THIN : 0 });
    }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), qy = new THREE.Quaternion(), col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(), top = new THREE.Vector3();
    const lean = ({ t, h, S }) => { q.identity(); const a = h[1] * Math.PI * 2; if (S.lean) q.setFromAxisAngle(side.set(Math.cos(a), 0, Math.sin(a)), S.lean); return top.set(0, S.stem, 0).applyQuaternion(q); };
    const put = (geom, mat, ring, name, list, f) => {
      const o = new THREE.InstancedMesh(geom, mat, list.length);
      list.forEach((e, i) => { f(e); o.setMatrixAt(i, m); o.setColorAt(i, col); });
      o.computeBoundingSphere(); o.castShadow = ring === 0 && !low; { const k = mat.userData.foliage.kind; if (k === 'bare') o.customDepthMaterial = bareShadow(); else if (name === 'crowns' && (k === 'broad' || k === 'pine') && o.castShadow) { if (this.laced) o.customDepthMaterial = leafShadow(k); else this.laceDue = true; } } o.name = name;
      this.L.add(o); return o;
    };
    for (const { ring, fork, list } of stems.values()) put((fork ? forked : trunks)[ring], trunkMat, ring, 'trunks', list, (e) => {
      const { t, h, kind, habit, y, S } = e; lean(e); if (fork) q.setFromAxisAngle(up, h[1] * Math.PI * 2);
      m.compose(new THREE.Vector3(t.x, y - 0.2, t.z), q, new THREE.Vector3(S.trunk, e.bare ? S.stem - S.hh * 0.72 + 0.2 : S.stem + (kind === 'broad' ? -S.w * 0.12 : 0.2), S.trunk));
      if (kind === 'palm') col.setHex(0x7d756f).multiplyScalar(0.85 + h[0] * 0.35).multiply(PALM_BARK); else col.setHex(kind === 'pine' ? 0x5f4c3d : HABITS[habit].bark);
    });
    for (const { ring, kind, list } of groups.values()) put(crownOf(kind, ring), matOf(kind, ring), ring, 'crowns', list, (e) => {
      const { t, h, y, S } = e; lean(e); qy.setFromAxisAngle(up, h[1] * Math.PI * 2);
      m.compose(new THREE.Vector3(t.x + top.x, y + top.y, t.z + top.z), qy, new THREE.Vector3(S.w, S.hh, S.w));
      leafColor(col, e.kind, h, e.habit, e.now);
    }).receiveShadow = ring === 0;
    // the ones near you wear leaves: at once if those have been painted, else a little a frame once you are in (growLeaves)
    if (!SWAP[tier(this.settings, 'trees')]) return;
    if (this.leaves && this.leaves.level === this.L) return this.leaves.stale();
    if (this.leafSteps) return;
    if ((!this.opening && !this.townSteps) || leavesMade()) return void wearLeaves(this);
    this.leafSteps = [() => warmLeaves(3), () => nearCrown('broad'), () => nearCrown('pine'), () => {
      const v = wearLeaves(this); v.waiting = true; for (const o of v.meshes) lampAll(o);
      this.compileLate(v.meshes).then(() => v.show()); return true;
    }];
  }
  // ---------- grass (grass.js) ----------
  // Which ground is lawn, a step a frame once you are in: the app city's plan says it, and anywhere else the picture from above
  // does, where nothing is built and nothing paved. Again when the footpaths are known.
  sowGrass() {
    const w = this.world, geo = this.geoNow, L = this.L, q = tier(this.settings, 'plants'), lots = this.townLit && !geo && w.lots, none = () => { this.grassSteps = null; };
    if (!lots && !(geo && geo.imagery)) return none();
    const show = (o) => { const was = this.grass, G = new Grass(this.scene, { ...o, quality: q, time: FOLIAGE_TIME, shade: this.ao && { ...aoUniforms(this.ao), uKSun: BAKED_SUN } }); for (const m of G.meshes) { withLamps(m.material); m.visible = false; } this.compileLate(G.meshes).then(() => { if (this.L !== L || this.grass !== G) return; G.ready = true; if (was) was.dispose(); }, () => {}); if (was && !was.ready) was.dispose(); this.grass = G; };
    if (lots) { this.grassSteps = [() => { const { px, n, half } = lots, at = (x, z) => { const i = Math.floor(((x + half) / (2 * half)) * n), j = Math.floor(((z + half) / (2 * half)) * n); return i < 0 || j < 0 || i >= n || j >= n ? 0 : px[(j * n + i) * 4] / 255; }; show({ mask: { tex: this.lotsTex, half }, at, half }); return true; }]; return; }
    const n = GRASS.MASK, half = w.size, H = GRASS.HEIGHT, paper = () => { const c = document.createElement('canvas'); c.width = c.height = n; return c.getContext('2d', { willReadFrequently: true }); };
    let photo, keep, mask, up, row = 0; const rough = new Uint8Array(H * H), high = new Uint16Array(H * H), bare = (x, z) => (w.natural ? w.natural(x, z) : w.base ? w.base(x, z) : 0);
    this.grassSteps = [
      () => { // the picture, laid over the same square
        const g = paper(), c = geo.imagery.canvas, P = (x, z) => { const t = geo.imagery.uv(x, z); return [t[0] * c.width, (1 - t[1]) * c.height]; }, o = P(-half, -half), a = P(half, -half), b = P(-half, half), A = (a[0] - o[0]) / n, B = (a[1] - o[1]) / n, C = (b[0] - o[0]) / n, D = (b[1] - o[1]) / n, k = A * D - B * C; if (!k) return true;
        g.setTransform(D / k, -B / k, -C / k, A / k, (C * o[1] - D * o[0]) / k, (B * o[0] - A * o[1]) / k); g.drawImage(c, 0, 0); photo = g.getImageData(0, 0, n, n).data; return true; },
      () => { const g = paper(), paths = (geo.surround && geo.surround.paths) || []; paintBuilt(g, n, half, { roads: [...geo.roads, ...((geo.carparks && geo.carparks.lanes) || [])], buildings: [...geo.buildings, ...((geo.carparks && geo.carparks.lots) || []), ...((geo.pitches && geo.pitches.courts) || []).filter((c) => c.paint).map((c) => ({ pts: courtFloor(c)[0].q })), ...((geo.pitches && geo.pitches.diamonds) || []).filter((d) => !BALL_KINDS[d.kind].grass).map((d) => ({ pts: infieldOf(d) }))], poly: geo.poly, beds: geo.beds, paths, laid: geo.dressing }); keep = g.getImageData(0, 0, n, n).data; return true; },
      () => { // how high the ground is, and where something was built on it or water stands; a few rows a frame
        for (const end = Math.min(H, row + 24); row < end; row++) for (let i = 0; i < H; i++) { const x = ((i + 0.5) / H) * 2 * half - half, z = ((row + 0.5) / H) * 2 * half - half, y = bare(x, z), k = row * H + i; high[k] = THREE.DataUtils.toHalfFloat(y); rough[k] = Math.abs(w.height(x, z, true) - y) > 0.06 || (w.water && w.water(x, z) > -0.4) || (w.round && Math.hypot(x, z) > half - 2) ? 0 : 1; }
        return row >= H; },
      () => { const pave = this.pave && this.pave.n === n ? this.pave.px : null, ok = new Uint8Array(n * n), s = n / H; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; ok[k] = keep[k * 4] > 200 && !(pave && pave[k] > 60) && rough[Math.floor(j / s) * H + Math.floor(i / s)] ? 1 : 0; } mask = lawnMask(photo, ok, n, this.pave && this.pave.n === n ? this.pave.greens : null); return true; },
      () => { const at = (x, z) => { const i = Math.floor(((x + half) / (2 * half)) * n), j = Math.floor(((z + half) / (2 * half)) * n); return i < 0 || j < 0 || i >= n || j >= n ? 0 : mask[j * n + i] / 255; }; show({ mask: { tex: maskTexture(mask), half, own: true }, at, half, height: heightTexture(high), photo: { tex: this.imageryTex(geo.imagery.canvas), uv: geo.imagery.uv } }); return true; },
    ];
  }
  // The light corners, walls and trees keep off a real place's ground (shelter.js): worked out a little a frame, then faded in
  giveShade() {
    const geo = this.geoNow, w = this.world, q = tier(this.settings, 'ao'), A = this.ao; if (!geo || !A || !A.u) { this.shadeDue = false; return; }
    if (!this.shadeWork) { const sun = this.renderer.shadowMap.enabled ? null : this.sunOffset || null; this.shadeSun = sun && sun.clone(); this.shadeWork = shelter({ built: (x, z) => w.height(x, z), bare: (x, z) => (w.natural ? w.natural(x, z) : w.base ? w.base(x, z) : 0), half: w.size, n: SHELTER[q] || 512, trees: this.crowned || [], sun }); }
    const end = performance.now() + Math.max(q === 'low' ? 3 : 4, this.share()); let r; do r = this.shadeWork.next(); while (!r.done && performance.now() < end); if (!r.done) return;
    this.shadeWork = null; this.shadeDue = false; const o = r.value || this.shade.out;
    if (!this.shade) { const t = new THREE.DataTexture(o.data, o.n, o.n, THREE.RGFormat, THREE.UnsignedByteType); t.magFilter = t.minFilter = THREE.LinearFilter; this.shade = { out: o, tex: t, of: this.L }; A.u.uKAO.value = t; }
    this.shade.tex.needsUpdate = true;
  }
  // How high the shade reaches, for all that stands up (suntops.js): once the ground's shadows are there, and again when the sun has moved
  shadeWalls() {
    const at = TOPS.k, A = this._ao, g = this.renderer.shadowMap.enabled || !this.sunOffset ? null : this.isCity ? A && A.world === this.world && A.tex && A.grid : this.shade && this.shade.of === this.L && this.shade.out.grid;
    if (!g) { at.value = 0; this.topsWork = this.topsOf = null; return; } if (this.topsOf !== g) { at.value = 0; this.topsWork = null; }
    if (!this.topsWork && (this.topsOf !== g || this.topsSun.angleTo(this.sunOffset) > 0.03)) { this.topsOf = g; this.topsSun = this.sunOffset.clone(); this.topsWork = layTops(g, this.topsSun); }
    if (this.topsWork) { const end = performance.now() + Math.max(2, this.share() * 0.5); let r; do r = this.topsWork.next(); while (!r.done && performance.now() < end); if (r.done) this.topsWork = null; } else if (at.value < 1) at.value = Math.min(1, at.value + 0.03);
  }
  // (the sun moves on, or there are shadow maps now: Low's painted shadows follow it)
  tendShade() {
    const S = this.shade; if (!S) return; const k = this.ao.u.uKAOr.value; if (k.z < 1) k.z = Math.min(1, k.z + 0.02);
    if (this.renderer.shadowMap.enabled || !this.sunOffset) return; if (!S.out.grid) { this.shade.tex.dispose(); this.shade = null; this.shadeDue = true; return; }
    if (!this.shadeSun || this.shadeSun.angleTo(this.sunOffset) > 0.03) { this.shadeSun = this.sunOffset.clone(); this.shadeWork = shine(S.out, this.shadeSun); this.shadeDue = true; }
  }
  growGrass() { if (!this.grassSteps) { this.grassDue = false; this.sowGrass(); return; } if (this.grassSteps[0]()) this.grassSteps.shift(); if (this.grassSteps && !this.grassSteps.length) this.grassSteps = null; }
  // The sun's light that bounces off streets and walls (bounce.js): worked out a little a frame once the ground has its shade, then faded in; again when the sun has moved
  tendBounce(ms = 0) {
    const sun = this.sunOffset, w = this.world, B = this.bounced; if (!w || !sun || this.opening || (this.townSteps && this.townSteps.length)) { sunBounce(0, 0, 0); return; }
    if (!B || B.of !== this.L) { setBounce(null); if (B && B.air) B.air.dispose(); this.bounced = { of: this.L, sun: null, work: null, k: 0 }; return; }
    if (!B.work && !this.shadeDue && (!this.isCity || !this._ao || !this._ao.work) && (!B.sun || B.sun.angleTo(sun) > BOUNCE.TURN)) { B.sun = sun.clone(); B.work = bounce(this.bouncePlace()); }
    if (B.work) { const end = performance.now() + (ms || Math.max(2, this.share() * 0.5)); let r; do r = B.work.next(); while (!r.done && performance.now() < end); if (r.done) { B.work = null; B.done = true; setBounce(r.value); B.half = r.value.half; B.air = airTexture(r.value, B.air); } }
    if (B.done) B.k = Math.min(1, B.k + 0.02); const k = B.k * this.sun.intensity * (1 - Math.min(1, this.weather ? this.weather.grey || 0 : 0)), c = this.sun.color; sunBounce(c.r * k, c.g * k, c.b * k);
  }
  // The light in the air (airlight.js): the sun's between the houses, most of it when it stands low, and after dark the lamps'
  lightAir() {
    const A = this.post.air, B = this.bounced, u = this.sky.material.uniforms, wet = this.weather ? this.weather.grey || 0 : 0; A.tex = B && B.of === this.L && B.done ? B.air : null; if (!A.tex) return; A.half = B.half;
    const s = this.sun, high = Math.asin(Math.max(-1, Math.min(1, u.sunDir.value.y))) * 180 / Math.PI, day = LAMPS.k.value > 0 ? 0 : rayLight(high, wet) * B.k; A.k = day * s.intensity; A.color.copy(s.color);
    const L = lampLight(); A.lamps = this.dark ? 0 : LAMPS.k.value * B.k; A.lampTex = L.tex; A.lampBox = L.box;
  }
  // what it needs to know of the place: the heights, the trees, the color of the ground and of the walls
  bouncePlace() {
    const w = this.world, geo = this.geoNow, half = w.size, list = geo ? geo.buildings : this.blocks ? this.blocks.near : [], climate = geo ? geo.climate : 'city';
    const buildings = list.map((b) => { const c = buildingLook(b, climate).col; return { pts: b.pts, rgb: [c.r, c.g, c.b], top: b.h && !(b.h0 > 0) && b.pts.length ? (w.base ? w.base(b.pts[0].x, b.pts[0].z) : 0) + b.h : -1e9 }; }), height = geo || !this.blocks ? (x, z) => w.height(x, z) : withBuildings(w.bare || ((x, z) => w.height(x, z)), this.blocks.near);
    let ground = () => GROUND; const lots = !geo && w.lots, n = 128, at = (v) => Math.max(0, Math.min(n - 1, Math.floor((v + half) / (2 * half) * n)));
    if (geo && geo.imagery) try {
      const c = document.createElement('canvas'), I = geo.imagery; c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }), P = (x, z) => { const t = I.uv(x, z); return [t[0] * I.canvas.width, (1 - t[1]) * I.canvas.height]; }, a = P(-half, -half), b = P(half, half); g.drawImage(I.canvas, a[0], a[1], b[0] - a[0], b[1] - a[1], 0, 0, n, n);
      const px = g.getImageData(0, 0, n, n).data, light = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2), out = [0, 0, 0]; ground = (x, z) => { const k = (at(z) * n + at(x)) * 4; out[0] = light[px[k]]; out[1] = light[px[k + 1]]; out[2] = light[px[k + 2]]; return out; };
    } catch (e) { /* a picture that may not be read: plain ground */ }
    else { const road = new Uint8Array(n * n), s = 2 * half / n; for (const r of (geo ? geo.roads : w.roads) || []) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], L = Math.hypot(b.x - a.x, b.z - a.z), m = Math.ceil(L / s * 1.5) || 1, e = Math.max(0, Math.round(r.hw / s - 0.5)); for (let q = 0; q <= m; q++) { const u = at(a.x + (b.x - a.x) * q / m), v = at(a.z + (b.z - a.z) * q / m); for (let y = -e; y <= e; y++) for (let x = -e; x <= e; x++) if (u + x >= 0 && v + y >= 0 && u + x < n && v + y < n) road[(v + y) * n + u + x] = 1; } }
      ground = (x, z) => { if (road[at(z) * n + at(x)]) return ROAD; if (!lots) return GROUND; const i = Math.floor((x + lots.half) / (2 * lots.half) * lots.n), j = Math.floor((z + lots.half) / (2 * lots.half) * lots.n); return i >= 0 && j >= 0 && i < lots.n && j < lots.n && lots.px[(j * lots.n + i) * 4] > 127 ? LAWN : GROUND; }; }
    return { height, bare: geo ? (x, z) => (w.natural ? w.natural(x, z) : w.base ? w.base(x, z) : 0) : (x, z) => w.height(x, z), half, sun: this.sunOffset.clone(), trees: this.crowned || [], ground, buildings };
  }
  // the shapes of the clouds, painted once you are in, anew in every place: a phone may have lost the picture in between (clouds.js)
  tendClouds() {
    const u = this.sky.material.uniforms, size = CLOUDS[tier(this.settings, 'clouds')] || CLOUDS.low; if (!(u.cloud.value > 0) || this.opening || (this.townSteps && this.townSteps.length)) return;
    if (this.clouds && this.clouds.target.width !== size) { this.clouds.dispose(); this.clouds = null; this.flatClouds(); }
    if (cloudsDue(u.uCloudsAt.value, u.time.value)) (this.clouds || (this.clouds = new Clouds(size))).paint(this.renderer, u); if (!u.uCloudsAt.value.z) return;
    // and then with a body, a few tiles a frame (not under full cloud, which has none to see)
    if (u.cloud.value >= 2) return; const q = tier(this.settings, 'clouds'), now = performance.now(), dt = Math.min(0.1, (now - (this.marchedAt || now)) / 1000); this.marchedAt = now;
    if (this.march && this.march.tier !== q) this.flatClouds(); (this.march || (this.march = new CloudMarch(q))).tend(this.renderer, u, dt);
  }
  // their shadows (cloudshade.js). Every ride begins in the sun, in a new place too, and at another time of day
  cloudStart(u) {
    const o = this.cloudClock || (this.cloudClock = { of: null, t: 0, sun: new THREE.Vector3() }), d = u.sunDir.value, on = u.cloud.value > 0 && d.y > SHADE.LOW[0];
    if (this.L && on && (o.of !== this.L || o.sun.dot(d) < 0.98)) { o.of = this.L; o.t = goodStart(d, u.cloud.value) - performance.now() / 1000; } o.sun.copy(d); return o.t;
  }
  // the sun is as strong as what gets through over you; what knows where it is goes by its own spot. Whoever sets the sun sets all of it: that is seen by its being another number than was left here
  dimSun(u) {
    const s = this.sun, C = this.cloudShade || (this.cloudShade = new CloudShade()), q = this.shadeAt || this.camera.position; if (s.intensity !== this.sunLeft) this.sunFull = s.intensity;
    s.intensity = this.sunLeft = this.sunFull * C.tick(u.time.value, u.sunDir.value, u.cloud.value, cloudShade(u.sunDir.value.y, u.cloud.value, LAMPS.k.value > 0), q.x, q.z);
  }
  flatClouds() { const u = this.sky.material.uniforms; u.uCloudsAt.value.z = 0; u.uVolK.value.set(0, 0); if (this.march) { this.march.dispose(); this.march = null; }
  }
  // the even part of the sky's light as nine numbers, each time its picture has been painted (skynine.js)
  tendSky() {
    if (!this.nineDue || this.opening || (this.townSteps && this.townSteps.length)) return; if (!this.envRT || this.bareLight) { this.nineDue = false; return; }
    const S = this.skyNine || (this.skyNine = new SkyNine(this.renderer)); if (S.built === null) { this.nineDue = false; return; }
    if (S.ready()) { this.nineDue = false; S.ask(this.envRT.texture, (n) => { if (!this.bareLight) this.probe.sh.fromArray(n); }); }
  }
  // real cloth on every rider, once the place stands and the picture is the one you keep (a slow device that builds no programs on the side goes without)
  async weaveLate() {
    const r = this.figure && this.figure.root.userData; if (!r || !r.rider || this.swap) return; this.weaving = true;
    import('./tumble.js').then((M) => { falls = M; }).catch(() => { /* (you fall the plain way) */ });
    if (tier(this.settings, 'ground') === 'low' && !this.renderer.extensions.has('KHR_parallel_shader_compile')) return;
    try { await import('./cloth.js'); } catch { return; } const like = r.rider.meshes[0], m = this.clothTrial = new THREE.Mesh(like.geometry, r.trial()); m.castShadow = like.castShadow; m.receiveShadow = like.receiveShadow; keepsSnow(m, SNOW.on.none); lampAll(m);
    await this.compileLate([m]); WOVEN.on = true; this.scene.traverse((o) => { if (o.userData.weave) o.userData.weave(); });
  }
  growLeaves() { if (this.leafSteps[0]()) this.leafSteps.shift(); if (!this.leafSteps.length) this.leafSteps = null; }
  // shaders for something added while you play, built beside the game where the device can (never a stopped frame)
  compileLate(list) {
    const R = this.renderer, was = R.getRenderTarget(), seen = list.map((o) => o.visible); let p;
    for (const o of list) o.visible = true;
    try { if (this.post) R.setRenderTarget(this.post.main); p = Promise.all(list.map((o) => R.compileAsync(o, this.camera, this.scene))); } catch { p = Promise.resolve(); } finally { R.setRenderTarget(was); list.forEach((o, i) => { o.visible = seen[i]; }); }
    return p.catch(() => {});
  }
  addLate(m) { m.visible = false; this.L.add(m); this.compileLate([m]).then(() => { m.visible = true; }); }
  // the paths arrived after the trees: the ones standing on the paving step to its edge, crown and all
  parkTrees(paths) {
    const aside = (this.aside = besidePaths(paths)), cell = 4, moves = new Map(), K = (x, z) => Math.floor(x / cell) * 65536 + Math.floor(z / cell); let n = 0;
    for (const t of this.planted) { const p = !t.fixed && aside(t.x, t.z); if (!p) continue; n++; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = K(t.x + i * cell, t.z + j * cell); if (!moves.has(k)) moves.set(k, []); moves.get(k).push({ t, dx: p.x - t.x, dz: p.z - t.z }); } }
    if (!n) return 0;
    if (this.leaves) this.leaves.stale();
    const m = new THREE.Matrix4();
    for (const o of treesIn(this.L)) {
      let hit = false; const reach = o.name === 'trunks' ? 0.05 : 1.2;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m); const e = m.elements; if (!e[5]) continue; let best = null, d = reach;
        for (const q of moves.get(K(e[12], e[14])) || []) { const r = Math.hypot(q.t.x - e[12], q.t.z - e[14]); if (r <= d) { d = r; best = q; } }
        if (best) { e[12] += best.dx; e[14] += best.dz; o.setMatrixAt(i, m); hit = true; }
      }
      if (hit) o.instanceMatrix.needsUpdate = true;
    }
    if (this.shadowCache) this.shadowCache.invalidate();
    return n;
  }
  // the water came after the trees: take out the ones standing in it
  drownTrees(depth) {
    if (this.leaves) this.leaves.stale();
    const m = new THREE.Matrix4(), p = new THREE.Vector3(); let n = 0;
    for (const o of treesIn(this.L)) {
      let hit = false;
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); p.setFromMatrixPosition(m); if (m.elements[5] && depth(p.x, p.z) > -0.5) { m.makeScale(0, 0, 0).setPosition(p); o.setMatrixAt(i, m); hit = true; n++; } }
      if (hit) o.instanceMatrix.needsUpdate = true;
    }
    return n;
  }

  // Street lamps (streetscape.js places them): a pole, a plinth and an arm reaching over the road, with
  // the lamp head separate so it can glow at dusk. Four quadrant groups so off-screen ones are culled.
  buildLamps(geo) {
    const L = (geo.lamps || []).concat(geo.floods || [], (geo.out && geo.out.lamps) || [], lampsOn(geo, this.world.size));
    this.lampGlass = null;
    if (!L.length) return;
    const w = this.world, low = this.settings && tier(this.settings, 'street') === 'low';
    const pole = lampGeometry(low), head = lampHead();
    const metal = matter('galvanized', { color: 0x8d9196 });
    const dusk = this.mood && this.mood !== 'day';
    const glass = new THREE.MeshStandardMaterial({ color: 0xd8d6cc, roughness: 0.3, emissive: 0xffd9a0, emissiveIntensity: dusk ? 2.2 : 0.05 });
    this.lampGlass = glass;
    const quads = [[], [], [], []], wood = this.buildPower(geo);
    for (const l of L) quads[(l.x >= 0 ? 1 : 0) + (l.z >= 0 ? 2 : 0)].push(l);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (const list of quads) {
      if (!list.length) continue;
      const steel = list.filter((l) => !wood.has(l)), P = new THREE.InstancedMesh(pole, metal, Math.max(1, steel.length)), H = new THREE.InstancedMesh(head, glass, list.length);
      list.forEach((l, i) => {
        q.setFromAxisAngle(up, Math.atan2(l.ax, l.az));
        m.compose(new THREE.Vector3(l.x, l.y == null ? w.height(l.x, l.z, true) - 0.05 : l.y, l.z), q, new THREE.Vector3(1, l.h / LAMP_H, 1));
        H.setMatrixAt(i, m); const k = steel.indexOf(l); if (k >= 0) P.setMatrixAt(k, m);      // (a wooden pole has its own shape)
      });
      P.count = steel.length; P.computeBoundingSphere(); H.computeBoundingSphere();
      P.castShadow = !low; P.receiveShadow = true; P.userData.close = 'lamp';
      if (steel.length) this.L.add(P); this.L.add(H);
    }
  }

  // Along streets of houses the lamps hang on power poles (powerlines.js, powerview.js). Returns those lamps
  buildPower(geo) {
    const P = powerPoles(geo), w = this.world, wood = new Set(P.map((p) => geo.lamps[p.i])); if (!P.length) return wood;
    const low = !!(this.settings && tier(this.settings, 'street') === 'low'), T = newTrim(), foot = (p) => w.height(p.x, p.z, true) - 0.05; for (const p of P) { const l = geo.lamps[p.i], k = l.h / LAMP_H; poleShape(T, p, foot(p), { h: (LAMP_H - 0.2) * k, out: 1.6 }, low); }
    const M = new THREE.Mesh(trimGeometry(T), trimMaterial()); M.name = 'poles'; M.receiveShadow = true; M.castShadow = !low; this.L.add(M);
    this.wires = () => wiresOf(powerLines(geo, P), foot, (b) => (w.base ? Math.min(...b.pts.map((p) => w.base(p.x, p.z))) : 0), (x, z) => (w.base ? w.base(x, z) : 0)); return wood;
  }
  // The lanterns on the walls of lanes too narrow for a pole (walllamps.js), hung where the wall turned out to have room (buildBuildings: q.at)
  buildSconces(geo) {
    const S = (geo.sconces || []).filter((q) => q.at != null); if (!S.length) return; const glass = this.lampGlass || (this.lampGlass = new THREE.MeshStandardMaterial({ color: 0xd8d6cc, roughness: 0.3, emissive: 0xffd9a0, emissiveIntensity: this.mood && this.mood !== 'day' ? 2.2 : 0.05 }));
    const I = new THREE.InstancedMesh(sconceIron(mergeParts), matter('galvanized', { color: 0x24272a }), S.length), G = new THREE.InstancedMesh(sconceGlass(), glass, S.length), m = new THREE.Matrix4(), t = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    S.forEach((q, i) => { m.compose(new THREE.Vector3(q.x, q.at, q.z), t.setFromAxisAngle(up, Math.atan2(q.ax, q.az)), one); I.setMatrixAt(i, m); G.setMatrixAt(i, m); }); I.computeBoundingSphere(); G.computeBoundingSphere(); I.name = 'sconces'; I.receiveShadow = true; this.L.add(I, G);
  }
  // What the lamps light (nightlight.js): the light field every material reads, and a glow round each head.
  buildLampLight(geo) {
    const w = this.world, L = (geo.lamps || []).concat(geo.floods || []), b0 = w.base || (() => 0), O = (geo.out && geo.out.lamps) || [], all = L.concat(O);      // (out: beyond the edge, outskirts.js)
    // worked out the first time the lamps come on: a park skated by day never pays for it
    setLightField(null);
    const under = lampsUnder(geo.open).concat(lampsOfArches(geo.buildings)); this.lampField = this.allLamps = L.length || under.length || (this.fronts || []).length || (geo.sconces || []).length || (geo.glows || []).length ? () => lightField({ lamps: all.concat(under, geo.sconces || [], geo.glows || []), buildings: (geo.out && geo.out.shops) || [], fronts: this.fronts || [], ...fieldFor(w.size + 12, O), base: b0 }) : null; this.lampList = L; this.dark = null;
    this.halos = lampHalos(all.concat(lampsOn(geo, w.size)).map((l) => ({ x: l.x + l.ax * ARM, z: l.z + l.az * ARM, y: (l.y == null ? w.height(l.x, l.z, true) - 0.05 : l.y) + ((LAMP_H - 0.34) * l.h) / LAMP_H, flood: l.flood })).concat((geo.sconces || []).filter((q) => q.at != null).map(sconceHead)));
    if (this.halos) this.L.add(this.halos);
    this.urban = Math.min(1, (geo.buildings || []).length / 220);
  }
  // The power is off (the light is 'dark'): on = the lamps somebody has woken, in the order they woke; null: it is back
  setPower(on) {
    if (!on) { if (this.dark) { this.dark.dispose(); this.dark = null; this.lampField = this.allLamps || null; this.setLamps(this.lampBase); } return; }
    if (!this.dark) {
      const L = this.lampList, w = this.world; if (!L || !L.length || !this.lampGlass) return; const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4(), one = new THREE.Vector3(), at = new THREE.Vector3();
      this.dark = new Dark(this.L, { lamps: L, half: w.size + 12, base: w.base, head: { geometry: lampHead(), material: this.lampGlass }, top: (l) => w.height(l.x, l.z, true) - 0.05 + ((LAMP_H - 0.34) * l.h) / LAMP_H, matrix: (l) => m.compose(at.set(l.x, w.height(l.x, l.z, true) - 0.05, l.z), q.setFromAxisAngle(up, Math.atan2(l.ax, l.az)), one.set(1.02, l.h / LAMP_H, 1.02)) });
    }
    this.dark.show(on); WINDOW_GLOW.value = 1.8;      // (as at night, for the windows that have power: facade.js)
  }
  // the light dynamo wheels throw ahead of you: k 0 (none) to 1
  setBeam(x, y, z, yaw, k) { LAMPS.beam.value.set(x, y, z, k); LAMPS.dir.value.set(Math.sin(yaw), Math.cos(yaw)); }
  // how lit the lamps are, 0 by day to 1 at night
  setLamps(k) {
    // (opening a park at night doesn't wait for it: the pools of light come up a few frames in, with the sidewalks)
    const light = () => { if (this.lampField) { setLightField(this.lampField()); this.lampField = null; } };
    if (k > 0 && this.lampField) { if (this.opening || (this.townSteps && this.townSteps.length)) (this.townSteps || (this.townSteps = [])).push(light); else light(); }      // (nor does the town, still being put up: the surroundings can come in the middle of it)
    if (this.dark) return; LAMPS.k.value = this.isCity && !this.townLit ? 0 : LAMP_POWER * k;
    if (this.halos) { this.halos.visible = k > 0.02; this.halos.material.opacity = k; }
    if (this.glowDue || this.deckLit) this.lightDecks(k);
  }
  lightDecks(k) { if (k > 0.02 && this.glowDue) { const due = this.glowDue; this.glowDue = null; due(); } if (this.deckLit) { this.deckLit.visible = k > 0.02; this.deckLit.material.opacity = k; } }

  // Moving traffic (drive.js, trafficview.js), added once the park is up. null takes it away.
  setTraffic(max) {
    if (this.traffic) { this.L.remove(this.traffic.root); this.traffic = null; }
    this.bikes = this.scooters = null; this.riding = [];
    if (!max) return;
    this.traffic = new TrafficView({ ...this.carKit().moving, max, bus: this.busKit() }); keepsSnow(this.traffic.root, SNOW.on.car); lampAll(this.traffic.root);
    this.L.add(this.traffic.root); this.carsDue = true;
  }
  // Buses (bus.js): one livery and one number a place, the same for everybody there
  busKit() {
    const P = this.realPlace, k = P ? Math.abs(Math.round(P.lat * 331) + Math.round(P.lon * 577)) : 22, S = busShape({ line: 2 + (k % 97), paint: LIVERY[k % LIVERY.length], left: !!P && drivesLeft(P.lat, P.lon) });
    return { body: trimGeometry(S.body), glass: trimGeometry(S.glass), ...busMaterials() };
  }
  // The proper bodies (carview.js), a little a frame once you are in: for the parked cars near you, and all that move
  growCars() {
    if (!warmCars()) return; this.carsDue = false; if (this.carList && !this.nearCars) this.shadeCars(); const near = this.carKit().near, reach = CAR_NEAR[tier(this.settings, 'street')];
    if (this.traffic && !this.traffic.close) for (const o of this.traffic.wear({ ...near(MOVING.near), reach })) lampAll(o);
    if (this.carList && !this.nearCars) { const v = (this.nearCars = new NearCars(this.L, near(CAR_RANGE.near), this.carList, reach, reach < FEW.reach ? FEW : null, WHEELS.CARS[tier(this.settings, 'street')])); for (const o of [v.body, v.dark, v.wheels]) if (o) lampAll(o); }
  }
  // Dark under the parked cars too, like the moving ones: without it they stood a hand's breadth over the street
  shadeCars() {
    const quads = [[], [], [], []], flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shade = underCar(), m = new THREE.Matrix4(), k = new THREE.Vector3(), at = new THREE.Vector3();
    for (const c of this.carList.concat(this.scootList || [])) quads[(c.x >= 0 ? 1 : 0) + (c.z >= 0 ? 2 : 0)].push(c);
    for (const list of quads) {
      if (!list.length) continue; const U = new THREE.InstancedMesh(flat, shade, list.length);
      list.forEach((c, i) => { at.setFromMatrixPosition(c.m); U.setMatrixAt(i, m.copy(c.m).scale(k.set(UNDER.wid, 1 / c.h, UNDER.len)).setPosition(at.x, at.y + UNDER.up, at.z)); });
      U.computeBoundingSphere(); U.renderOrder = 4; U.name = 'underCars'; this.L.add(U);
    }
  }
  // People on the sidewalks (people.js, peopleview.js)
  setPeople(max) {
    if (this.people) { this.L.remove(this.people.root); this.people = null; }
    if (!max) return;
    this.people = new PeopleView({ max: max + RIDES.most + Math.ceil(MOPED.most * 1.4), low: !!(this.settings && tier(this.settings, 'street') === 'low') }); this.people.lit = (o) => lampAll(keepsSnow(o, SNOW.on.none)); this.people.lit(this.people.root);
    this.L.add(this.people.root);
  }
  // The lacy shadows of trees in leaf (leafShadow): a shader of their own, so they come after the first picture, all at once
  laceTrees() { this.laceDue = false; this.laced = true; for (const o of treesIn(this.L)) { const k = o.material.userData.foliage.kind; if (o.name === 'crowns' && o.castShadow && (k === 'broad' || k === 'pine')) o.customDepthMaterial = leafShadow(k); } if (this.shadowCache) this.shadowCache.slide(); }
  // Pigeons (birds.js, birdview.js). Their program is made once you are in, and they show when it is ready
  async setBirds(max) {
    const n = (this.birdsN = (this.birdsN || 0) + 1), L0 = this.L;
    if (this.birds) { this.L.remove(this.birds.root); this.birds.dispose(); this.birds = null; } if (!max) return; const { BirdView } = await import('./birdview.js'); if (this.birdsN !== n || this.L !== L0) return;      // (fetched once you are in: birds are never the first thing you see)
    const v = this.birds = new BirdView(max), L = this.L; keepsSnow(v.root, SNOW.on.none); lampAll(v.root); L.add(v.root); this.compileLate(v.meshes).then(() => { v.ready = true; });
  }
  // the power lines, and the birds that sit on them
  async hangWires(W) {
    const L = this.L, m = wireMesh(W, tier(this.settings, 'street') === 'low' ? 4 : 6), rows = perchRows(W), v = rows.length ? new (await import('./birdview.js')).Perched(rows) : null, all = v ? [m, v.mesh] : [m]; if (v) lampAll(v.mesh); if (L && this.L === L) this.compileLate(all).then(() => { if (this.L === L) { L.add(...all); this.perched = v; } });
  }
  groundAt() { return this.walkY || (this.walkY = footing(this.dressed, (x, z) => { const h = this.world.height(x, z), S = this.world.skin; return S ? h + S.over(x, z, h) : h; }, (x, z) => (this.world.base ? this.world.base(x, z) : 0))); }
  drawBirds(birds) { if (this.birds) this.birds.update(birds, this.groundAt(), this.camera, this.cells.unseen); }
  /** The judges' table of a contest (deskview.js), or none. o: { desk, name, foot, tone } */
  async setDesk(o = null) {
    const L = this.L, n = (this.deskN = (this.deskN || 0) + 1); if (this.desk) { const m = this.desk; this.desk = null; if (m.parent) m.parent.remove(m); m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); }
    if (!o || !L) return; const { deskMesh } = await import('./deskview.js'); if (this.L !== L || this.deskN !== n) return; const m = deskMesh(o.desk, o.name, o.foot, o.tone); lampAll(m); await this.compileLate([m]).catch(() => {});
    if (this.L !== L || this.deskN !== n) { m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); return; } this.desk = m; L.add(m);
  }
  // The picture on the board where you walk into a real park (parkboard.js), once you are in
  async setBoard(level) {
    const L = this.L, geo = level.geo, q = geo && (geo.dressing || []).find((o) => o.t === 'parkboard'); if (!q || !geo.poly) return 0; const { boardMesh } = await import('./parkboard.js'); if (this.L !== L) return 0; const w = level.world;
    const m = await boardMesh(q, { name: level.spot.name, poly: geo.poly, rot: geo.rot || 0, height: (x, z) => w.height(x, z) - (w.base ? w.base(x, z) : 0), foot: (x, z) => (w.base ? w.base(x, z) : 0), tone: level.spot.name.length, px: tier(this.settings, 'street') === 'low' ? 512 : undefined });
    const gone = () => { if (this.L === L) return false; m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); return true; }; if (gone()) return 0; lampAll(m); await this.compileLate([m]).catch(() => {}); if (gone()) return 0; L.add(m); return 1;
  }
  drawPeople(folk, balls = []) { this.stirFolk = folk; if (this.people) this.people.drawBalls(balls, (m) => this.compileLate(m)); if (this.people) this.people.temp = this.airTemp; if (this.people) this.people.update(this.riding && this.riding.length ? folk.concat(this.riding) : folk, this.groundAt(), this.camera.position, this.weather.rain); this.breathOut(folk); }
  // Breath in the cold (breath.js), fetched the first time it is
  breathOut(folk) {
    const cold = this.airTemp < 6; if (cold && this.breath === undefined) { this.breath = null; import('./breath.js').then((M) => { const b = new M.Breath(); this.compileLate([b.mesh]).then(() => { this.scene.add(b.mesh); this.breath = b; }); }).catch(() => {}); }
    const s = this.stirMe, P = this.people, k = this.figure && this.figure.parts; if (!this.breath) return;
    this.breath.update((performance.now() / 1000) % 3600, cold ? this.airTemp : null, { folk: P ? folk : [], feet: (i) => (P.feet[i] ? P.feet[i].y : 0), eye: this.camera.position, me: s && s.vel && k ? { head: k.head, speed: Math.hypot(s.vel.x, s.vel.z), vx: s.vel.x, vz: s.vel.z } : null, hemi: this.hemi, sun: this.sun });
  }
  // (before the people: whoever rides a bike is one of them, at the height the street has there)
  drawTraffic(cars, dt = 0) {
    this.stirCars = cars;
    const night = LAMPS.k.value / LAMP_POWER; if (!this.traffic) return; this.traffic.update(cars, this.streetY || (this.streetY = (x, z, q) => wheelHeight(this.world, x, z, q, LIFT)), night);
    // (each kind is made when the first of them drives here)
    const P = this.realPlace, left = !!P && drivesLeft(P.lat, P.lon), made = (v) => { for (const m of v.meshes) if (m !== v.lamps) lampAll(keepsSnow(m, SNOW.on.none)); this.traffic.root.add(...v.meshes); this.compileLate(v.meshes).then(() => { v.ready = true; }); return v; }, fine = tier(this.settings, 'street') !== 'low'; this.riding = [];
    if (this.bikes || (cars.length && cars[cars.length - 1].bike)) { if (!this.bikes) this.bikes = made(new BikeView({ fine })); const on = mounted(cars, dt, left); this.bikes.update(on, night, this.camera.position); if (this.bikes.ready) this.riding = on; }
    if (this.scooters || cars.some((c) => c.moped)) { if (!this.scooters) this.scooters = made(new ScooterView({ fine })); const on = astride(cars, dt, left); this.scooters.update(on, night, this.camera.position); if (this.scooters.ready) this.riding = this.riding.concat(withMates(on)); }
  }

  // What every place is made of and none of them changes, made while the first one is still on its way (main.js), a piece at a
  // time: nobody waits for it then. Whatever isn't ready is made when it is asked for.
  warm(next = spare) {
    const low = tier(this.settings, 'street') === 'low', todo = [() => farCrown('broad'), () => farCrown('pine'), () => madeOnce('cars' + low, () => carGeometry(low))];
    const go = () => { const f = todo.shift(); if (f) { f(); next(go); } }; next(go);
  }
  carKit() {
    if (this.carParts) return this.carParts;
    const low = this.settings && tier(this.settings, 'street') === 'low', made = madeOnce('cars' + low, () => carGeometry(low)), g = { body: made.body.clone(), dark: made.dark.clone() };     // (a place lets go of what it drew: each has its own)
    // glossy paint: a clear coat over the colour on High, so even a black car shows the sky in it
    const paint = () => this.settings && tier(this.settings, 'street') === 'high'
      ? new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.35, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.16 })
      : new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.45, roughness: 0.35 });
    const trim = () => new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, metalness: 0.3, roughness: 0.22 }), kit = (g, range) => ({ body: g.body, dark: g.dark, paint: carMaterial(paint(), range), trim: carMaterial(trim(), range, true) });
    return (this.carParts = { far: kit(g, CAR_RANGE.far), moving: kit(g, MOVING.far), near: (range) => kit(carShape(), range) });
  }

  // Parked cars (streetscape.js parkedCars): body in its own colour plus a dark cabin and wheels,
  // instanced in four quadrant groups; the picture draws only those in it (inview.js).
  buildCars(geo) {
    const all = (geo.cars || []).concat((geo.out && geo.out.cars) || [], (geo.out && geo.out.parked) || []), C = all.filter((c) => !c.row), w = this.world, low = this.settings && tier(this.settings, 'street') === 'low';
    // motor scooters in rows (scooters.js)
    const S = all.flatMap((c) => c.row || []), under = []; if (S.length) {
      const M = scooterMaterial(), m = new THREE.Matrix4(), col = new THREE.Color(); for (const box of [false, true]) {
        const list = S.filter((q) => q.box === box); if (!list.length) continue; const o = new THREE.InstancedMesh(scooterGeometry(!low, box), M, list.length);
        list.forEach((q, i) => { const T = carStand({ ...q, len: SCOOTER.len, wid: 0.5 }, (x, z) => w.height(x, z, true)); o.setMatrixAt(i, scooterAt(m, q, T.y + LIFT, T.up)); o.setColorAt(i, col.setStyle(q.colour)); under.push({ x: q.x, z: q.z, h: 1, m: scooterAt(new THREE.Matrix4(), { ...q, lean: 0 }, T.y + LIFT, T.up).scale(new THREE.Vector3(0.44, 1, 1.5)) }); });
        o.computeBoundingSphere(); o.castShadow = !low; o.receiveShadow = true; o.name = 'parkedCars'; o.userData.stiff = true; this.L.add(o);
      }
    }
    if (!C.length) return;
    const kit = Scene3D.prototype.carKit.call(this), g = kit.far, near = [], paint = g.paint, dark = g.trim;
    const quads = [[], [], [], []];
    for (const c of C) quads[(c.x >= 0 ? 1 : 0) + (c.z >= 0 ? 2 : 0)].push(c);
    const m = new THREE.Matrix4(), up = new THREE.Vector3(), ahead = new THREE.Vector3(), side = new THREE.Vector3(), k = new THREE.Vector3(), col = new THREE.Color();
    for (const list of quads) {
      if (!list.length) continue;
      const B = new THREE.InstancedMesh(g.body, paint, list.length), D = new THREE.InstancedMesh(g.dark, dark, list.length);
      list.forEach((c, i) => {
        const S = carStand(c, (x, z) => w.height(x, z, true)); up.fromArray(S.up); ahead.fromArray(S.ahead);
        m.makeBasis(side.crossVectors(up, ahead).normalize(), up, ahead).scale(k.set(c.wid, c.h, c.len)).setPosition(c.x, S.y + LIFT, c.z);      // (on the street's surface, like those that drive)
        B.setMatrixAt(i, m); D.setMatrixAt(i, m);
        B.setColorAt(i, col.setStyle(c.colour)); near.push({ x: c.x, z: c.z, h: c.h, m: m.clone(), colour: c.colour });
      });
      B.computeBoundingSphere(); D.computeBoundingSphere();
      B.castShadow = D.castShadow = !low; B.receiveShadow = true; B.name = D.name = 'parkedCars'; B.userData.stiff = D.userData.stiff = true;
      this.L.add(B, D);
    }
    this.carList = near; this.scootList = under; this.carsDue = true;
  }

  // the trains of a real place (trainview.js) and the barriers of its crossings (gateview.js): once everything stands
  async putOnRails() {
    const { lines, crossings, gates, horns } = this.trainsDue, L = this.L, low = tier(this.settings, 'street') === 'low', onRoad = crossingTest(this.geoNow.roads || []); this.trainsDue = null; if (!L) return;
    let views; try { views = await Promise.all([import('./trainview.js'), crossings.length ? import('./gateview.js') : {}]); } catch { return; } const [{ drawTrains }, { drawGates }] = views; if (this.L !== L) return;      // (fetched where there are any)
    const T = drawTrains(lines, { low, mast: (x, z) => !onRoad(x, z, 1) }), G = crossings.length ? drawGates(gates, (x, z) => (this.world.base ? this.world.base(x, z) : 0), { na: horns }) : null, all = [...T.root.children, ...(G ? G.root.children : [])];
    for (const o of [T.root, G && G.root]) if (o) lampAll(keepsSnow(o, SNOW.on.car)); this.compileLate(all).then(() => { if (this.L !== L) return; L.add(T.root); if (G) L.add(G.root); this.trains = { ...T, gates: G, lines, crossings }; });
  }
  runTrains() {
    const q = this.trains, t = trainClock(), c = this.scene.fog.color, on = this.settings.traffic !== false; q.root.visible = on; if (q.gates) q.gates.tick(t, q.crossings.map((x) => (on ? gateAt(x, q.lines, t) : { flash: false, down: 0 }))); if (on) q.tick(t, Math.max(0, Math.min(1, (0.3 - c.g) / 0.24)));
  }

  // the boats on the water round a real place (boats.js, boatview.js), once everything stands: first the way they take, a little a frame
  putAfloat(ms) {
    const geo = this.geoNow, S = geo && geo.surround, L = this.L; if (!S || !S.water) { this.boatsDue = false; return; }
    if (!this.boatWork) { this.boatWork = true; import('./boats.js').then((M) => { if (this.L === L) this.boatWork = M.boatWork(S.water, { bridges: geo.bridges, moored: (geo.sites || []).filter((b) => b.form && /boat$/.test(b.form.form || b.form)).map((b) => b.pts), id: this.realPlace ? Math.round(Math.abs(this.realPlace.lat + this.realPlace.lon) * 1e4) : 0 }); }, () => {}); return; }      // (fetched where there is water)
    if (this.boatWork === true) return; const now = performance.now(), end = now + Math.max(ms, Math.min(60, (now - (this.boatAt || now)) * 0.1)); this.boatAt = now; let r; do r = this.boatWork.next(); while (!r.done && performance.now() < end); if (!r.done) return; this.boatsDue = false; this.boatWork = null; if (!r.value) return;
    Promise.all([import('./boatview.js'), import('./birdview.js'), import('./soar.js')]).then(([{ drawBoats }, { drawSoarers }, { SOAR }]) => {
      if (this.L !== L) return; const B = drawBoats(r.value), p = B.line.lanes[0].pts.reduce((a, b) => (Math.hypot(b.x, b.z) < Math.hypot(a.x, a.z) ? b : a)), k = Math.min(1, 210 / (Math.hypot(p.x, p.z) || 1)); lampAll(B.root);
      const gulls = drawSoarers({ ...SOAR.gulls, n: 7, x: p.x * k, z: p.z * k, wideX: 90, wideZ: 70, y: [18, 38] }, B.line.y); B.root.add(gulls.mesh); B.gulls = gulls;      // (gulls over it, where you see them from the park)
      return this.compileLate(B.root.children).then(() => { if (this.L === L) { L.add(B.root); this.boats = B; } });
    }).catch(() => {});
  }
  runBoats() { const B = this.boats, c = this.scene.fog.color; B.root.visible = this.settings.traffic !== false; if (B.root.visible) { const t = trainClock(); B.gulls.tick(t % 86400); B.tick(t, Math.max(0, Math.min(1, (0.3 - c.g) / 0.24)), this.camera); } }

  // Railways and tram tracks (rails.js): a ballast bed with sleepers (one texture) and the steel rails:
  // two draw calls for every line near the park.
  buildRailways(geo) {
    const lines = (geo.rails || []).concat(deckRails(geo.bridges && geo.bridges.decks));
    if (!lines.length) return;
    const w = this.world, R = w.size + 60, ground = (x, z) => (w.base ? w.base(x, z) : 0);
    const onRoad = crossingTest(geo.roads || []);
    const bp = [], bu = [], sp = [], sn = [];
    for (const ln of lines) {
      if (ln.pts.every((p) => Math.hypot(p.x, p.z) > R)) continue;
      const g = railGeometry(ln, ground, onRoad);
      bp.push(g.bed.pos); bu.push(g.bed.uv); sp.push(g.steel.pos); sn.push(g.steel.nrm);
    }
    if (bp.length) {
      const { px, W, H } = bedPixels(geo.region);
      const tex = new THREE.DataTexture(px, W, H, THREE.RGBAFormat);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = 8; tex.needsUpdate = true;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', joined(bp, 3)); g.setAttribute('uv', joined(bu, 2));
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 0 }));
      m.receiveShadow = true; m.name = 'railBed';
      this.L.add(m); (this.skins || (this.skins = [])).push(m);
    }
    if (sp.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', joined(sp, 3)); g.setAttribute('normal', joined(sn, 3));
      const m = new THREE.Mesh(g, matter('track', { color: 0x9a958e }));
      m.receiveShadow = true; m.name = 'railSteel';
      this.L.add(m);
    }
  }

  // Fire hydrants and trash cans at the corners (streetscape.js cornerFurniture): one instanced mesh each.
  buildFurniture(geo) {
    const F = geo.furniture;
    if (!F) return;
    const w = this.world, low = this.settings && tier(this.settings, 'street') === 'low';
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    const put = (close, list, geom, mat) => {
      if (!list.length) return;
      const I = new THREE.InstancedMesh(geom, mat, list.length);
      list.forEach((p, i) => { q.setFromAxisAngle(up, ((p.x * 7.3 + p.z * 3.1) % 6.28)); m.compose(new THREE.Vector3(p.x, w.height(p.x, p.z, true), p.z), q, one); I.setMatrixAt(i, m); });
      I.computeBoundingSphere(); I.castShadow = !low; I.receiveShadow = true; I.name = 'furniture'; I.userData.close = close;
      this.L.add(I);
    };
    put('hydrant', F.hydrants, hydrantGeometry(low), matter('oldpaint', { color: 0xb8231c }));
    put('bin', F.bins, new THREE.CylinderGeometry(0.3, 0.27, 0.95, low ? 8 : 12).translate(0, 0.475, 0), matter('paint', { color: 0x2f4a36 }));
  }

  // Kickline City's streets (citystreets.js), drawn by the same builders as a real place's. One kind of thing per
  // frame once the spot is on screen: each brings shaders to compile, and all at once they held up the first picture.
  buildTown(town) {
    this.townSteps = ['buildRoads', 'buildStreetBits', 'buildOuterGround', 'buildTrees', 'buildCars', 'buildLamps', 'buildLampLight', 'buildTraffic', 'buildFurniture', 'buildPockets'].map((f) => () => this[f](town));
    for (let i = 0; i < 5; i++) this.townSteps.push(() => this.buildDressing(town, i, 5));
    this.townSteps.push(() => this.setLamps(cityLamps(this.mood)));        // (the light was set before there were lamps)
  }
  // the ground of the blocks past the edge, by its own plan: the city's paving, with the city's shader
  buildOuterGround(geo) {
    const O = geo.out; if (!O || !O.pads || !this.townLit) return; const ground = O.ground || (O.ground = outerLots(O, O.blocks, geo.roads)); O.parked = O.parked || outerParked(ground, this.world.size);
    const y = 0, pos = [], nor = [], uv = [], idx = [];      // (level with the city's: no step where they meet)
    for (const { x0, x1, z0, z1 } of O.pads) { const b = pos.length / 3; pos.push(x0, y, z0, x1, y, z0, x0, y, z1, x1, y, z1); idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); for (let i = 0; i < 4; i++) { nor.push(0, 1, 0); uv.push(0, 0); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, withAO(lotsMaterial(ground, tier(this.settings, 'ground') !== 'low'), this.ao)); m.name = 'outerground'; m.receiveShadow = true; this.L.add(m);
  }
  // café tables, benches, planters, racks and boxes on the sidewalks (dressing.js)
  buildDressing(geo, part = 0, of = 1) { this.dressed = geo.dressing; this.walkY = null; const w = this.world, mat = ofParts(litTrim()), bushes = this.L.userData.bushes || (this.L.userData.bushes = []); for (const m of dressMeshes(geo.dressing || [], (x, z) => (w.base ? w.base(x, z) : 0), mat, part, of, bushes, w.base && this.landCut ? (this.lying ||= drawnLand({ ...this.landCut, base: w.base })) : undefined)) this.L.add(m); if (this.leaves) this.leaves.stale(); }
  // ... and what people have brought to the beach today (beach.js): made anew when they come or go
  buildBeach(items) {
    for (const m of this.beach || []) { if (m.parent) m.parent.remove(m); m.geometry.dispose(); } const w = this.world; this.dressed = this.geoNow.dressing; this.walkY = null;
    this.beach = items.length ? dressMeshes(items, (x, z) => (w.base ? w.base(x, z) : 0), ofParts(litTrim()), 0, 1, null, w.base && this.landCut ? (this.lying ||= drawnLand({ ...this.landCut, base: w.base })) : undefined) : []; for (const m of this.beach) { m.name = 'beach'; this.L.add(m); }
  }
  // the street spots between the parks (pocketspots.js)
  buildPockets(geo) { const P = [...(this.world.pockets || []), ...((geo && geo.outfits) || [])], mat = P.length && withAO(spotMaterial(), this.ao); for (const p of P) this.L.add(spotMesh(p, mat)); }
  // what people have built here (pieces.js Yard): one mesh, made again when one comes or goes
  setPieces(up) {                                  // (drawn before the ground, so the ground under them costs nothing)
    const was = this.pieces; this.pieces = null; if (was) { if (was.parent) was.parent.remove(was); was.geometry.dispose(); }
    if (up.length) { const w = this.world, m = this.pieces = new THREE.Mesh(piecesGeometry(up, w.base ? (x, z) => w.base(x, z) : undefined), this.pieceMat || (this.pieceMat = spotMaterial())); m.name = 'pieces'; m.renderOrder = -5; m.castShadow = m.receiveShadow = true; this.L.add(m); lampAll(m); }
    if (this.shadowCache) this.shadowCache.invalidate();
  }
  // the one you're about to put down; null: none
  ghostPiece(p, lift = 0, ok = true) {
    if (!p) { if (this.ghostP) { this.scene.remove(this.ghostP.root); this.ghostP.dispose(); this.ghostP = null; } return; }
    if (!this.ghostP) { this.ghostP = new Ghost(); this.scene.add(this.ghostP.root); }
    const w = this.world; this.ghostP.show(p, lift, ok, w.base ? (x, z) => w.base(x, z) : undefined);
  }
  // a street plaza in a real park (plaza.js)
  buildPlaza() { const P = this.world.plaza, mat = P && P.length && withAO(spotMaterial(), this.ao); for (const p of P || []) this.L.add(spotMesh(p, mat)); }      // (with what the trees keep off it: it was the one ground without shadows on Low, and without dark corners anywhere)
  // what lies over the land and is ridden on, as high as it is drawn (surface.js): one mesh a picture, once the place stands
  tendSkin() { const o = this.skins && this.skins.shift(), g = o && o.geometry, w = this.world; if (g && w) (w.skin || (w.skin = new Skin())).add(g.attributes.position.array, g.index && g.index.array, (w.size || 250) + 20); }
  raiseTown() {
    const had = this.L.children.length; if (this.townMust > 0) this.townMust--;      // (so many of them before the first picture)
    this.townSteps.shift()();
    for (const o of this.L.children.slice(had)) lampAll(o);
    if (this.shadowCache && (!this.realPlace || !this.townSteps.length)) this.shadowCache.invalidate();
  }

  // Traffic signals (pole, mast arm over the lanes, signal head with a lit lens) and stop signs.
  buildTraffic(geo) {
    this.signalTick = null;
    const T = geo.traffic;
    const own = geo.nameplates && geo.buildings && geo.buildings.length ? geo.nameplates.posts.filter((q) => q.own) : [];
    if (!T || !(T.signals.length + T.signs.length + own.length)) return;
    const w = this.world;
    const metal = matter('galvanized', { color: 0x8a8f93 });
    const posts = T.signals.map((q) => ({ ...q, h: 6 })).concat(T.signs.concat(own).map((q) => ({ ...q, h: q.top || 2.5 })));
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    const P = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.08, 1, 8, 1, true).translate(0, 0.5, 0), metal, posts.length);
    posts.forEach((p, i) => { m.compose(new THREE.Vector3(p.x, w.height(p.x, p.z, true) - 0.05, p.z), q.identity(), new THREE.Vector3(p.h > 3 ? 1 : 0.55, p.h + 0.05, p.h > 3 ? 1 : 0.55)); P.setMatrixAt(i, m); });
    P.computeBoundingSphere(); P.castShadow = true; this.L.add(P);
    if (T.signals.length) {
      const N = T.signals.length;
      const arm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.09, 1).translate(0, 0, 0.5), metal, N);
      const head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.36, 1.05, 0.28), matter('plastic', { color: 0x24282c }), N);
      const lens = new THREE.InstancedMesh(new THREE.CircleGeometry(0.11, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
      T.signals.forEach((s, i) => {
        const y = w.height(s.x, s.z, true) + 5.8;
        q.setFromAxisAngle(up, Math.atan2(s.ax, s.az));
        m.compose(new THREE.Vector3(s.x, y, s.z), q, new THREE.Vector3(1, 1, s.reach)); arm.setMatrixAt(i, m);
        const hx = s.x + s.ax * s.reach, hz = s.z + s.az * s.reach;
        // the head faces the oncoming drivers (along its road, away from the junction)
        q.setFromAxisAngle(up, Math.atan2(s.fx, s.fz));
        m.compose(new THREE.Vector3(hx, y - 0.6, hz), q, one); head.setMatrixAt(i, m);
        s.lens = { x: hx + s.fx * 0.145, y: y - 0.6, z: hz + s.fz * 0.145, yaw: Math.atan2(s.fx, s.fz) };
      });
      for (const o of [arm, head, lens]) { o.computeBoundingSphere(); this.L.add(o); }
      arm.castShadow = head.castShadow = true;
      // the lit lens moves between red (top), yellow and green (bottom) with the cycle; only changes are written
      const state = new Array(N).fill(null), col = new THREE.Color();
      this.signalTick = (tMs) => {
        let dirty = false;
        T.signals.forEach((s, i) => {
          const ph = signalPhase(tMs, s);
          if (ph === state[i]) return;
          state[i] = ph; dirty = true;
          const L = s.lens;
          q.setFromAxisAngle(up, L.yaw);
          m.compose(new THREE.Vector3(L.x, L.y + LENS_Y[ph], L.z), q, one); lens.setMatrixAt(i, m);
          lens.setColorAt(i, col.set(LENS_COL[ph]));
        });
        if (dirty) { lens.instanceMatrix.needsUpdate = true; if (lens.instanceColor) lens.instanceColor.needsUpdate = true; }
        return dirty;
      };
      this.signalTick(Date.now());
      this.signalLens = lens; lens.userData.live = true;
    }
  }

  // Bridges and overpasses (bridges.js): asphalt (or ballast, or paving) on top, a concrete shell
  // (parapets, fascia, soffit, retaining walls on the approaches) and the piers, instanced. Four draw
  // calls whatever the number of bridges; the decks cast the shade you skate in under them.
  buildBridges(geo) {
    const B = geo.bridges;
    if (!B || !B.decks || !B.decks.length) return;
    const w = this.world, low = this.settings && tier(this.settings, 'street') === 'low'; if (geo.imagery) this.layUnder(geo);
    const ground = (x, z) => (w.height ? w.height(x, z, true) : w.base ? w.base(x, z) : 0);
    const R = w.size + 60, paint = deckPaint(B.decks, geo.region === 'na', R);
    const tp = { road: { pos: [], uv: [] }, other: { pos: [], uv: [] } }, sp = [], sn = [], rp = [], rn = [], rc = [];
    for (const d of B.decks) {
      if (d.line.every((p) => Math.hypot(p.x, p.z) > R)) continue;
      const g = bridgeDeckGeometry(d, ground, !low, paint.walk.get(d)), t = d.kind === 'road' ? tp.road : tp.other;
      t.pos.push(g.top.pos); t.uv.push(g.top.uv); if (g.paved.pos.length) { tp.other.pos.push(g.paved.pos); tp.other.uv.push(g.paved.uv); } sp.push(g.shell.pos); sn.push(g.shell.nrm);
      if (g.rail.pos.length) { rp.push(g.rail.pos); rn.push(g.rail.nrm); const c = RAIL_COLORS[(d.of || 0) % RAIL_COLORS.length], C = new Float32Array(g.rail.pos.length); for (let i = 0; i < C.length; i++) C[i] = c[i % 3]; rc.push(C); }
    }
    const mesh = (pos, uv, nrm, mat) => {
      if (!pos.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', joined(pos, 3));
      if (uv) g.setAttribute('uv', joined(uv, 2));
      if (nrm) g.setAttribute('normal', joined(nrm, 3)); else g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      m.castShadow = !low; m.receiveShadow = true;
      this.L.add(m);
      return m;
    };
    mesh(tp.road.pos, tp.road.uv, null, asphaltMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96 })));
    mesh(tp.other.pos, tp.other.uv, null, concreteMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), [0.52, 0.5, 0.47]));
    mesh(sp, null, sn, concreteMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), [0.66, 0.64, 0.6]));
    if (rp.length) { const m = trimMaterial(); m.roughness = 0.5; m.metalness = 0.35; const R = mesh(rp, null, rn, m); R.geometry.setAttribute('color', joined(rc, 3)); R.name = 'railings'; }
    // its lines (pushed forward by a fixed step only: with the street lines' slope factor the edge line shone through the parapet)
    for (const c of ['white', 'yellow']) { const m = mesh(paint[c].length ? [paint[c]] : [], null, null, new THREE.MeshStandardMaterial({ color: PAINT_COLOR[c], roughness: 0.7, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -8 })); if (m) { m.castShadow = false; m.name = 'deckPaint'; } }
    // and what its lamps light, the first time they come on
    const lamps = lampsOn(geo, w.size); this.glowDue = lamps.length ? () => {
      const { pos, lum } = deckGlow(B.decks, lamps, pool, { reach: REACH, arm: ARM, wall: PARAPET.road - 0.02, walks: paint.walk, most: R }); if (!pos.length) return; const g = new THREE.BufferGeometry(), C = new Float32Array(pos.length); for (let i = 0; i < lum.length; i++) for (let k = 0; k < 3; k++) C[i * 3 + k] = lum[i] * WARM[k] * LAMP_POWER;
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); this.deckLit = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -12 })); this.deckLit.name = 'deckLit'; this.deckLit.renderOrder = 2; this.L.add(this.deckLit);
    } : null; if (this.lampBase > 0) this.lightDecks(this.lampBase);
    // piers: round columns from the ground to the deck, a cap beam across a two-column bent
    this.piersDrawn = []; this.pierSides = low ? 8 : 14; this.pillars = null;
    const P = (B.piers || []).filter((p) => Math.hypot(p.x, p.z) < R);
    const pierMat = concreteMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), [0.62, 0.6, 0.57]);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    if (P.length) {
      const I = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, this.pierSides).translate(0, 0.5, 0), pierMat, P.length);
      P.forEach((p, i) => { const y0 = ground(p.x, p.z) - 0.3; m4.compose(new THREE.Vector3(p.x, y0, p.z), q.identity(), new THREE.Vector3(p.r, Math.max(0.1, p.top - y0), p.r)); I.setMatrixAt(i, m4); });
      I.computeBoundingSphere(); I.castShadow = !low; I.receiveShadow = true;
      this.L.add(I); this.piersDrawn.push({ I, of: P });
    }
    const caps = B.decks.flatMap((d) => (d.caps || []).map((c) => ({ ...c, t: DECK_T[d.kind] }))).filter((c) => Math.hypot(c.x, c.z) < R);
    if (caps.length) {
      const I = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, -0.5, 0), pierMat, caps.length);
      caps.forEach((c, i) => { q.setFromAxisAngle(up, c.yaw); m4.compose(new THREE.Vector3(c.x, c.top, c.z), q, new THREE.Vector3(c.w, 1.1, 1.7)); I.setMatrixAt(i, m4); });
      I.computeBoundingSphere(); I.castShadow = !low; I.receiveShadow = true;
      this.L.add(I); this.piersDrawn.push({ I, of: caps });
    }
  }
  // the piers that went once the water was known (bridges.js thinPiers)
  standFewer() {
    const B = this.geoNow && this.geoNow.bridges; if (!B || !B.thinned || !this.piersDrawn) return; const left = new Set([...B.piers, ...B.decks.flatMap((d) => d.caps || [])].map((p) => `${p.x},${p.z},${p.top}`)), none = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const { I, of } of this.piersDrawn) { let n = 0; of.forEach((p, i) => { if (!left.has(`${p.x},${p.z},${p.top}`)) { I.setMatrixAt(i, none); n++; } }); if (n) I.instanceMatrix.needsUpdate = true; } this.piersDrawn = null; if (this.pillars) this.hangPillars();
  }

  // Real roads drawn as asphalt with their lane markings, over the (blurry up close) photo.
  buildRoads(geo) {
    const roads = geo.roads || [];
    if (!roads.length) return;
    const w = this.world, yb = (x, z) => (w.base ? w.base(x, z) : 0);
    const R = w.size + 20;
    const pos = [], uv = [], gut = [], idx = [], mk = { yellow: [], white: [], red: [], green: [], blue: [], bus: [] };
    const US = geo.region === 'na';
    const js = geo.junctions || junctions(roads);
    const inJunction = junctionClear(js, roads);
    const round = cornersOf(geo, roads, js, w.size), kinds = roads.map((r) => laidAs(r.tags, geo.pave)), stone = kinds.some(Boolean), under = yields(roads, kinds), lines = roads.map((rd, ri) => cutLine(densify(rd.pts, 2.5), under[ri])), covers = coversOf(roads, kinds, lines);
    const others = onOthers(roads);
    for (const [ri, rd] of roads.entries()) {
      const { pts: line, skip } = lines[ri], kind = kinds[ri], cover = covers[ri], lift = ROAD_LIFT - (skip || cover ? YIELD.lower : 0), gutter = round.gutters.get(ri) || rd.gutter;
      if (line.length < 2 || line.every((p) => Math.hypot(p.x, p.z) > R)) continue;
      const nrm = sideways(line), clear = tidyEnds(line, inJunction), curbed = kind || (rd.back && rd.back.lined) || (gutter && (gutter.left.length || gutter.right.length));      // (a curb on one side only: the other half of a wide street lies there)
      // five vertices across (every ~2 m) so the asphalt follows the slope like the ground does
      const base = pos.length / 3, ACROSS = [-1, -0.5, 0, 0.5, 1], C = ACROSS.length;
      let along = 0;
      line.forEach((p, i) => {
        if (i) along += Math.hypot(p.x - line[i - 1].x, p.z - line[i - 1].z);
        const meets = curbed || inJunction(p.x, p.z), bare = (sd) => meets || others(ri, p.x + nrm[i][0] * rd.hw * sd, p.z + nrm[i][1] * rd.hw * sd) ? NONE : BARE, gl = curbed ? curbAt(inCurb(gutter && gutter.left, along)) : bare(-1), gr = curbed ? curbAt(inCurb(gutter && gutter.right, along)) : bare(1);      // (no curb: roadedge.js)
        for (const sd of ACROSS) {
          const half = rd.back ? rd.hw + BACK.strip : rd.hw, o = half * sd, x = p.x + nrm[i][0] * o, z = p.z + nrm[i][1] * o;
          pos.push(x, yb(x, z) + lift, z); uv.push(o, along); gut.push(half + 100 * kind, gl, gr);
        }
      });
      const corner = (k) => [pos[k * 3], pos[k * 3 + 2], pos[k * 3 + 1], uv[k * 2], uv[k * 2 + 1], gut[k * 3], gut[k * 3 + 1], gut[k * 3 + 2]];
      for (let i = 0; i < line.length - 1; i++) if (!skip || !skip[i]) for (let c = 0; c < C - 1; c++) {
        const a = base + i * C + c, b2 = a + C;
        if (cover) {      // (a bigger street, laid with something else, lies over part of it: only what is beside that one)
          const T = [corner(a), corner(a + 1), corner(b2 + 1), corner(b2)], X = T.map((p) => p[0]), Z = T.map((p) => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z), near = cover.filter((e) => e.x0 < x1 && e.x1 > x0 && e.z0 < z1 && e.z1 > z0);
          let left = [[T[0], T[1], T[3]], [T[1], T[2], T[3]]]; for (const e of near) left = left.flatMap((p) => without(p, e.q));
          if (near.length && (left.length !== 2 || left[0][0] !== T[0] || left[1][0] !== T[1])) { for (const P of left) { const at = pos.length / 3; for (const p of P) { pos.push(p[0], p[2], p[1]); uv.push(p[3], p[4]); gut.push(p[5], p[6], p[7]); } for (let k = 2; k < P.length; k++) idx.push(at, at + k - 1, at + k); } continue; }
        }
        idx.push(a, a + 1, b2, a + 1, b2 + 1, b2);       // counter-clockwise seen from above
      }
      // markings: two-way roads get a centre line (yellow in North America, white elsewhere),
      // solid double on wide ones; one-way roads with 2+ lanes get dashed lane lines
      const t = rd.tags || {}, lanes = parseInt(t.lanes, 10) || 0, oneway = t.oneway === 'yes' || t.oneway === '1' || t.junction === 'roundabout';
      const major = /^(trunk|primary|secondary|tertiary)$/.test(t.highway) || lanes >= 2, side = kerbs(t, rd.hw, geo.left), bikes = side.lanes;
      if (painted(kind)) paintBikes(geo, rd, line, nrm, side, { js, clear, yb, mk }); if (painted(kind)) paintBuses(geo, line, nrm, side, { js, clear, yb, mk });
      if (rd.back && rd.back.lined && painted(kind)) for (const s of [-1, 1]) ribbonLine(mk.white, line, nrm, s * (rd.hw - BACK.line[0]), BACK.line[1], 0, yb, clear);
      if (!major || rd.hw < 3 || !painted(kind)) continue;
      if (!oneway) {
        const c = US ? 'yellow' : 'white';
        if (US && rd.hw >= 6) { ribbonLine(mk[c], line, nrm, -0.18, 0.11, 0, yb, clear); ribbonLine(mk[c], line, nrm, 0.18, 0.11, 0, yb, clear); }
        else ribbonLine(mk[c], line, nrm, 0, 0.12, US ? 0 : 3, yb, clear);
      } else if (lanes >= 2) {
        // (the lanes that are left beside a bus lane)
        const own = side.bus.filter((q) => q.edge), n = Math.max(1, lanes - own.length), beside = bikes.left || bikes.right || own.length, x0 = beside ? -rd.hw + side.carsLeft : -rd.hw, x1 = beside ? rd.hw - side.carsRight : rd.hw;
        for (let k = 1; k < n; k++) { const x = x0 + ((x1 - x0) * k) / n; if (!side.bus.some((q) => x > q.a - 1 && x < q.b + 1)) ribbonLine(mk.white, line, nrm, x, 0.12, 3, yb, clear); }
      }
    }
    // asphalt out to the rounded corners, with the gutter going round (streetcorners.js; how far from the curb: hw - |across|)
    for (const { front, point, of } of round.corners) if (point) {
      const k = !stone || !of ? 0 : kinds[of[roads[of[0]].hw < roads[of[1]].hw ? 0 : 1]];        // (the side street opens out)
      const at = (x, z, d, v, up = 0) => { pos.push(x, yb(x, z) + ROAD_LIFT + up, z); uv.push(9 - d, v); gut.push(9 + 100 * k, -99, 1); return pos.length / 3 - 1; }, arc = front.filter((p) => Math.abs(p.nx - front[0].nx) + Math.abs(p.nz - front[0].nz) > 1e-6 && Math.abs(p.nx - front.at(-1).nx) + Math.abs(p.nz - front.at(-1).nz) > 1e-6), i0 = front.indexOf(arc[0]) - 1, list = front.slice(i0, i0 + arc.length + 2), far = Math.min(...list.map((p) => Math.hypot(p.x - point.x, p.z - point.z)));
      const face = (a, b, c) => { const P = (i) => [pos[i * 3], pos[i * 3 + 2]], [A, B, D] = [P(a), P(b), P(c)]; if ((B[1] - A[1]) * (D[0] - A[0]) > (B[0] - A[0]) * (D[1] - A[1])) idx.push(a, b, c); else idx.push(a, c, b); };
      for (let i = 1; i < list.length; i++) {
        const a = list[i - 1], b = list[i], w = 0.62; face(at(point.x, point.z, far, (a.v + b.v) / 2), at(a.x, a.z, 0, a.v), at(b.x, b.z, 0, b.v));
        const q = [at(a.x, a.z, 0, a.v, 0.008), at(b.x, b.z, 0, b.v, 0.008), at(b.x + b.nx * w, b.z + b.nz * w, w, b.v, 0.008), at(a.x + a.nx * w, a.z + a.nz * w, w, a.v, 0.008)]; face(q[0], q[1], q[2]); face(q[0], q[2], q[3]);
      }
    }
    // the tips past the round ends of a green strip, up to where its two streets meet (medians.js)
    for (const quad of geo.gores || []) {
      const n = pos.length / 3, [p, q, r] = quad, up = (q.z - p.z) * (r.x - p.x) > (q.x - p.x) * (r.z - p.z);
      for (const v of quad) { pos.push(v.x, yb(v.x, v.z) + ROAD_LIFT - 0.004, v.z); uv.push(v.x, v.z); gut.push(99, -99, -99); }
      idx.push(...(up ? [n, n + 1, n + 2, n, n + 2, n + 3] : [n, n + 2, n + 1, n, n + 3, n + 2]));
    }
    // parking lots with their bays, alleys and driveways (carparks.js)
    if (geo.carparks) {
      const C = geo.carparks; for (const T of asphalt(C.lots, C.lanes)) { const n = pos.length / 3; for (const v of T) { pos.push(v.x, yb(v.x, v.z) + ROAD_LIFT - 0.006, v.z); uv.push(v.x, v.z); gut.push(99, -99, -99); } idx.push(n, n + 1, n + 2); }
      for (const q of linesOf(C.bays.filter((b) => !b.loose))) { const v = q.map((p) => [p.x, yb(p.x, p.z) + ROAD_LIFT + 0.01, p.z]); mk.white.push(...v[0], ...v[1], ...v[2], ...v[0], ...v[2], ...v[3]); }
    }
    if (geo.pitches && (geo.pitches.courts.length || (geo.pitches.diamonds || []).length)) this.layCourts(geo, mk.white, yb);
    // the line between two halves that touch, where neither has a curb: like any other wide street's
    for (const [a, b] of geo.middles || []) {
      if (inJunction((a.x + b.x) / 2, (a.z + b.z) / 2)) continue; const l = Math.hypot(b.x - a.x, b.z - a.z) || 1, n = [-(b.z - a.z) / l, (b.x - a.x) / l];
      for (const off of US ? [-0.18, 0.18] : [0]) ribbonLine(mk[US ? 'yellow' : 'white'], [a, b], [n, n], off, 0.12, 0, yb);
    }
    // the streets beyond the edge (outskirts.js): only to look at
    for (const { a, b, hw, curb, line } of (geo.out && geo.out.streets) || []) {
      const l = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l, n = pos.length / 3, g = curb ? 99 : -99;
      for (const [p, v] of [[a, 0], [b, l]]) for (const s of [-1, 1]) { pos.push(p.x + nx * hw * s, ROAD_LIFT, p.z + nz * hw * s); uv.push(s * hw, v); gut.push(hw, g, g); }
      idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); if (!line) continue; const y = ROAD_LIFT + 0.014, c = [[a, -1], [a, 1], [b, -1], [b, 1]].map(([p, s]) => [p.x + nx * 0.12 * s, y, p.z + nz * 0.12 * s]); mk.yellow.push(...c[0], ...c[1], ...c[2], ...c[1], ...c[3], ...c[2]);
    }
    // crosswalks and stop lines at junctions with a major road
    const poly = geo.poly && geo.poly.length > 2 ? geo.poly : null;
    const okAt = (x, z) => Math.hypot(x, z) < w.size - 2 && !(poly && pointInPoly(x, z, poly));
    for (const qd of crosswalkQuads(crosswalks(roads, js, geo.region, okAt))) {
      const v = qd.map((p) => [p.x, yb(p.x, p.z) + ROAD_LIFT + 0.014, p.z]);
      mk.white.push(...v[0], ...v[1], ...v[2], ...v[0], ...v[2], ...v[3]);
    }
    paintStops(geo, mk.white, yb);
    if (!pos.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('gutter', new THREE.Float32BufferAttribute(gut, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    withAO(asphaltMaterial(mat, stone, geo.pave), this.ao, true);
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 1; m.name = 'road';
    this.L.add(m); (this.skins || (this.skins = [])).push(m);
    for (const [c, arr] of Object.entries(mk)) {
      if (!arr.length) continue;
      const mg = new THREE.BufferGeometry();
      mg.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
      // (a bike lane's color: the asphalt under it, dyed, with its grain, its shade and its light)
      if (BIKE_DYE[c]) { const d = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ color: BIKE_DYE[c], blending: THREE.MultiplyBlending, premultipliedAlpha: true, transparent: true, depthWrite: false, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); d.renderOrder = 1; d.name = 'bikes-' + c; this.L.add(d); continue; }
      mg.computeVertexNormals();
      const mm = new THREE.Mesh(mg, new THREE.MeshStandardMaterial({ color: PAINT_COLOR[c] || PAINT_COLOR.white, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
      mm.receiveShadow = true; mm.renderOrder = 2;
      this.L.add(mm);
    }
    this.wearDue = { roads, js, ok: okAt, left: geo.left, pits: () => treePits((this.planted || geo.trees || []).map((t) => { const to = !t.fixed && this.aside && this.aside(t.x, t.z); return to ? { ...t, ...to } : t; }), geo.streets || [], { ok: okAt, iron: inTown(geo.buildings || []) }).map((q) => ({ ...q, up: q.up - ROAD_LIFT - 0.012 })), y: (x, z) => yb(x, z) + ROAD_LIFT + 0.02 };
  }

  // Courts and fields (pitches.js): the hard ones in the colors the photo shows, all with their lines
  layCourts(geo, white, yb) {
    const list = geo.pitches.courts, balls = geo.pitches.diamonds || []; const I = geo.imagery, pos = [], col = [], idx = []; let g = null; const S = 64, px = document.createElement('canvas'); px.width = px.height = S;
    const read = (c) => { try { const R = Math.hypot(c.l, c.w) / 2 + 3, W = I.canvas.width, H = I.canvas.height, P = (x, z) => { const t = I.uv(x, z); return [t[0] * W, (1 - t[1]) * H]; }, E = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => P(c.x + i * R, c.z + k * R)), x0 = Math.min(...E.map((e) => e[0])), x1 = Math.max(...E.map((e) => e[0])), y0 = Math.min(...E.map((e) => e[1])), y1 = Math.max(...E.map((e) => e[1]));
      g ||= px.getContext('2d', { willReadFrequently: true }); g.clearRect(0, 0, S, S); g.drawImage(I.canvas, x0, y0, x1 - x0, y1 - y0, 0, 0, S, S); const d = g.getImageData(0, 0, S, S).data; return (x, z) => { const [u, v] = P(x, z), i = Math.floor(((u - x0) / (x1 - x0)) * S), j = Math.floor(((v - y0) / (y1 - y0)) * S), o = (j * S + i) * 4; return i < 0 || j < 0 || i >= S || j >= S || d[o + 3] < 250 ? null : [d[o], d[o + 1], d[o + 2]]; }; } catch { return null; } };
    for (const c of list) {
      for (const q of courtLines(c)) { const v = q.map((p) => [p.x, yb(p.x, p.z) + ROAD_LIFT + 0.014, p.z]); white.push(...v[0], ...v[1], ...v[2], ...v[0], ...v[2], ...v[3]); }
      if (!c.paint) continue; const seen = I && read(c), C = courtColors(c, seen && seenOn(c, seen));
      courtFloor(c).forEach(({ part, q }, n) => { for (const T of asphalt([{ pts: q }], [], 3)) { const k = pos.length / 3; for (const v of T) { pos.push(v.x, yb(v.x, v.z) + ROAD_LIFT - 0.004 + Math.min(n, 2) * 0.005, v.z); col.push(...C[part]); } idx.push(k, k + 1, k + 2); } });
    }
    for (const d of balls) {      // (ball diamonds: the dirt in its own color, spot by spot a little as the photo has it)
      for (const q of chalkOf(d)) { const v = q.map((p) => [p.x, yb(p.x, p.z) + ROAD_LIFT + 0.014, p.z]); white.push(...v[0], ...v[1], ...v[2], ...v[0], ...v[2], ...v[3]); }
      const reach = 2 * d.R + 4, mid = infieldOf(d).reduce((s, p) => ({ x: s.x + p.x / 40, z: s.z + p.z / 40 }), { x: 0, z: 0 }), seen = I && read({ ...mid, l: reach * 0.71, w: reach * 0.71 }), all = dirtOf(d), lin = (v) => (v / 255) ** 2.2;
      const spots = seen ? all.flatMap((r) => r.map((p) => seen(mid.x + (p.x - mid.x) * 0.8, mid.z + (p.z - mid.z) * 0.8))).filter(Boolean).sort((a, b) => a[0] - b[0]) : [], tone = spots.length > 8 ? spots[Math.floor(spots.length * 0.6)].map(lin) : [0.36, 0.2, 0.11];
      for (const r of all) for (const T of asphalt([{ pts: r }], [], 3)) { const k = pos.length / 3; for (const v of T) { pos.push(v.x, yb(v.x, v.z) + ROAD_LIFT - 0.004, v.z); const q = seen && seen(v.x, v.z), f = q && Math.abs(q[0] / 255 - tone[0] ** 0.4545) < 0.22 ? 0.4 : 0; col.push(...tone.map((t, i) => t + (f ? (lin(q[i]) - t) * f : 0))); } idx.push(k, k + 1, k + 2); }
    }
    if (!pos.length) return; const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); G.setIndex(idx); G.computeVertexNormals();
    const m = new THREE.Mesh(G, this.laidMaterial(-3)); m.receiveShadow = true; m.renderOrder = 1; m.name = 'courts'; this.L.add(m);
    this.hangWire([...(geo.pitches.fences || []), ...(geo.pitches.wire || [])], yb);
  }

  // The wire of the fences round tennis courts (pitches.js fencesOf; their posts are items of dressing.js): one see-through mesh, which the distance thins to a haze
  hangWire(fences, yb) {
    if (!fences.length) return; const pos = [], uv = [], nor = [], col = [], idx = [];
    for (const f of fences) {
      const c = Math.cos(f.yaw), s = -Math.sin(f.yaw), y = yb(f.x, f.z), n = pos.length / 3, W = f.w / 2, t = f.k < 0.5 ? [0.03, 0.1, 0.06] : [0.42, 0.43, 0.44];
      const top = (f.tall || 3) - 0.04; for (const [e, h] of [[-1, 0.04], [1, 0.04], [1, top], [-1, top]]) { pos.push(f.x + c * e * W, y + h, f.z + s * e * W); nor.push(-s, 0, c); uv.push((e * W) / WIRE_M, h / WIRE_M); col.push(...t); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); G.setIndex(idx);
    const m = new THREE.Mesh(G, new THREE.MeshStandardMaterial({ map: wireTexture(), vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.6 })); m.name = 'wire'; m.renderOrder = 3; this.L.add(m);
  }

  // What years of skating have left on the park (skated.js), some moments after the first picture
  laySkated(ms = 2.5) {
    if (!this.markMesh.parent && !this.marksSoon) { this.marksSoon = true; this.compileLate([this.markMesh]).then(() => this.scene.add(this.markMesh)); return; }      // (of your own marks too: not one more shader to wait for before the first picture)
    const w = this.world, geo = this.geoNow; if (this.skatedDue === true) { const at = this.camera.position, far = ({ bounds: b }) => (b ? Math.hypot(at.x - (b[0] + b[1]) / 2, at.z - (b[2] + b[3]) / 2) : 0); this.skatedDue = w ? [...w.spots].sort((a, b) => far(b) - far(a)) : []; this.skating = null; if (w) this.hangPillars(); }
    if (this.skating) { const t = performance.now(); let q; do q = this.skating.next(); while (!q.done && performance.now() - t < ms); if (!q.done) return; this.skating = null; if (q.value.n) this.addLate(skatedMesh(q.value, SNOWY)); if (!this.skatedDue.length) this.skatedDue = null; return; }
    const s = this.skatedDue.pop(), b = s && s.bounds, poly = geo && geo.poly; if (!s || (!b && !poly)) { if (!this.skatedDue.length) this.skatedDue = null; return; }      // (one at a time, the nearest first, a few ms of it a picture)
    const R = spotRails(s), h = (x, z, y) => w.height(x, z, false, y), ok = poly ? poured(poly, geo.beds, 0) : (x, z) => x > b[0] && x < b[1] && z > b[2] && z < b[3];
    const sides = WOOD_KINDS.has(s.kind) ? [] : s.features.filter((f) => f.type === 'box' && (!f.mat || f.mat === 'concrete')); import('./parkpaint.js').then((M) => { if (this.world === w) this.hangPaint(M, M.paintPark(R, h, { ok, boxes: sides, walls: poly ? M.wallsOf(s.features) : [], tags: s.tags })); }).catch(() => {}); this.skating = skatedSteps(R, h, { ok, ramps: s.features.filter((f) => f.type === 'wedge'), area: poly ? [...'xz'].flatMap((k) => { const v = poly.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; }) : b });
  }

  // Spray paint on the walls of a park (parkpaint.js): one mesh, lit as the wall is
  hangPaint({ PAINT, paintGeometry, paintSheet }, list) {
    if (!list.length) return; const { pos, uv, idx } = paintGeometry(list), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    this.sprayed('park paint', g, PAINT, paintSheet);
  }
  // ... and round the columns of the bridge over it (pillarpaint.js), on the ground that is drawn
  hangPillars() {
    const geo = this.geoNow, w = this.world, ground = (x, z) => (w.height ? w.height(x, z, true) : w.base ? w.base(x, z) : 0), B = geo && geo.bridges, old = this.pillars; this.pillars = null; if (old) { this.L.remove(old); old.geometry.dispose(); } if (!B || !B.piers || !B.piers.length || !geo.poly) return;
    import('./pillarpaint.js').then((M) => { if (this.geoNow === geo && !this.pillars) this.paintPiers(M, geo, ground); }).catch(() => {});
  }
  paintPiers({ PILLAR, paintPillars, pillarGeometry, wrapSheet }, geo, ground) {
    const w = this.world, B = geo.bridges, list = paintPillars(B.piers, geo.poly, ground, { ok: (x, z) => !(w.water && w.water(x, z) > -0.3) }); if (!list.length) return;
    const { pos, nor, uv, idx } = pillarGeometry(list, this.pierSides), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); this.pillars = this.sprayed('pillar paint', g, PILLAR, wrapSheet);
  }
  sprayed(name, g, S, sheet) {
    const map = madeOnce(name, () => { const c = document.createElement('canvas'); c.width = S.W * S.cols; c.height = S.H * S.rows; sheet(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy()); return t; });
    const m = new THREE.Mesh(g, keepsSnow(new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), SNOW.on.swept)); m.name = name; m.receiveShadow = true; m.renderOrder = 1; this.addLate(m); return m;
  }

  // What the years have left on the streets (wear.js), some moments after the first picture: planned, painted, laid.
  layWear() {
    const D = this.wearDue;
    if (!D.items) { D.items = streetWear(D.roads, D.js, D).concat(D.pits()); if (!D.items.length) this.wearDue = null; return; }
    if (!wearSheet) { wearSheet = document.createElement('canvas'); wearSheet.width = WS; wearSheet.height = WH; paintWear(wearSheet.getContext('2d')); return; }
    this.wearDue = null; const { pos, uv, idx } = wearGeometry(D.items, D.y), t = new THREE.CanvasTexture(wearSheet), g = new THREE.BufferGeometry(); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, onWhat(new THREE.MeshBasicMaterial({ map: t }), -6)); m.name = 'wear'; m.renderOrder = 1; this.L.add(m);
  }

  // the ground under bridges, where the photo has the bridge (underdeck.js)
  layUnder(geo) {
    const w = this.world, T = underDecks(geo.bridges.decks, (x, z) => (geo.poly && pointInPoly(x, z, geo.poly)) || (w.water && w.water(x, z) > -0.3), w.size); if (!T.length) return;
    const drawn = w.base && this.landCut ? (this.lying ||= drawnLand({ ...this.landCut, base: w.base })) : null, pos = [], col = [], y = (x, z) => (w.base ? (drawn ? Math.max(w.base(x, z), drawn(x, z)) : w.base(x, z)) : 0) + 0.045;
    for (const t of T) for (const p of t) { pos.push(p.x, y(p.x, p.z), p.z); col.push(...underColor(p.x, p.z)); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); G.computeVertexNormals(); const m = new THREE.Mesh(G, this.laidMaterial(-1)); m.receiveShadow = true; m.renderOrder = 1; m.name = 'under decks'; this.L.add(m); this.underPaint = m;
  }
  // ... and none of it in a river that came after it
  drownUnder(depth) {
    const m = this.underPaint; this.underPaint = null; if (!m || m.parent !== this.L) return; const p = m.geometry.attributes.position, keep = []; for (let i = 0; i < p.count; i += 3) if (![0, 1, 2].some((k) => depth(p.getX(i + k), p.getZ(i + k)) > -LAP - 1)) keep.push(i, i + 1, i + 2); if (keep.length < p.count) m.geometry.setIndex(keep); m.visible = keep.length > 0;
  }

  // what is laid in one color: a path, a court. lift: how far before what lies under it
  laidMaterial(lift, path = false) {      // (path: it knows how it is laid, paths.js LAID_GLSL)
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: lift, polygonOffsetUnits: lift });
    mat.onBeforeCompile = (sh) => {
      withNoise(sh);
      sh.vertexShader = (path ? 'attribute vec3 laid;\nvarying vec3 vLaid;\n' : '') + 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${path ? 'vLaid = laid; ' : ''}vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
      sh.fragmentShader = (path ? 'varying vec3 vLaid;\n' : '') + 'varying vec3 vWp;\n' + sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE_GLSL + (path ? LAID_GLSL : '') + '\n').replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 p = vWp.xz; diffuseColor.rgb *= 0.86 + 0.18 * (kN(p * 2.9) * 0.5 + kN(p * 0.5) * 0.5) + (kGrit(p, 60.0, kWide(p)) - 0.5) * 0.1;${path ? ' if (vLaid.z != 0.0) diffuseColor.rgb = kLaidPath(diffuseColor.rgb, vLaid, p);' : ''} }`);
    };
    mat.customProgramCacheKey = () => 'laid' + path; return withAO(mat, this.ao, true) || mat;
  }

  // Footpaths and promenades (paths.js): one mesh, paving, tarmac or trodden gravel by colour
  buildPaths(paths, pave = null) {
    if (!paths || !paths.length) return;
    // (on the ground as it is drawn, where that is higher than the land: under it you don't see them)
    const w = this.world, drawn = w.base && this.landCut ? (this.lying ||= drawnLand({ ...this.landCut, base: w.base })) : null;
    const { pos, col, idx, laid } = pathMesh(paths.filter((p) => !p.steps), (x, z) => (drawn ? Math.max(w.base(x, z), drawn(x, z)) : w.base ? w.base(x, z) : 0), pave);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('laid', new THREE.Float32BufferAttribute(laid, 3)); g.setIndex(idx); g.computeVertexNormals();
    const mat = this.laidMaterial(-1, true);
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 1; m.name = 'paths'; this.L.add(m); (this.skins || (this.skins = [])).push(m);
  }

  build() {
    const s = this.scene;
    // sky dome
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(COLORS.skyTop) }, mid: { value: new THREE.Color(0x4a3a7a) }, hor: { value: new THREE.Color(COLORS.horizon) }, sunDir: { value: new THREE.Vector3(-0.8, 0.12, -0.3).normalize() }, cloud: { value: 0.35 }, time: { value: 0 }, cloudLit: { value: new THREE.Color(1, 1, 1) }, haze: { value: new THREE.Color(COLORS.fog) }, stars: { value: 0 }, glow: { value: new THREE.Color(0, 0, 0) }, moon: { value: new THREE.Vector3(0, 1, 0) }, moonPh: { value: new THREE.Vector3(0, 1, 0) }, air: { value: Array.from({ length: 9 }, () => new THREE.Vector3()) }, airK: { value: 0 }, sunHue: { value: new THREE.Color(1, 0.75, 0.45) }, uClouds: { value: null }, uCloudsAt: { value: new THREE.Vector3() }, uVolA: { value: null }, uVolB: { value: null }, uVolAtA: { value: new THREE.Vector2() }, uVolAtB: { value: new THREE.Vector2() }, uVolK: { value: new THREE.Vector2() }, uKNoise: { value: noiseTexture() } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z = gl_Position.w; }',
      fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 hor; uniform vec3 sunDir; uniform float cloud; uniform float time; uniform vec3 cloudLit; uniform vec3 haze; uniform float stars; uniform vec3 glow; uniform vec3 moon; uniform vec3 moonPh; uniform vec3 air[9]; uniform float airK; uniform vec3 sunHue; varying vec3 vP;
        ${SCATTER}
        ${NOISE2}
        ${CLOUD_GLSL}
        ${VOLUME_GLSL}
        ${NIGHT_SKY_GLSL}
        void main(){
          float h = clamp(vP.y, 0., 1.);
          vec3 c = mix(hor, mid, smoothstep(0., .18, h)); c = mix(c, top, smoothstep(.18, .7, h));
          vec3 dir = normalize(vP); float toSun = dot(dir, sunDir);
          if (airK > 0.0) c = mix(c, kScatter(air, h, toSun), airK);                              // sunlight in the air (scatter.js)
          float over = clamp(cloud - 1.0, 0.0, 1.0);                                              // full cloud: no sun in it (rain.js)
          float sd = max(toSun, 0.) * (1.0 - over);
          c += sunHue * (pow(sd, 180.) * 1.4 + pow(sd, 10.) * 0.18 * (1.0 - airK) + smoothstep(0.99992, 0.99997, sd) * 9.0 * airK) * (1.0 - stars);
          if (stars > 0.0) c += kStars(normalize(vP)) * stars * (1.0 - min(0.85, glow.r * 11.0));     // (a city's lights drown all but the brightest)
          if (moonPh.z > 0.0) c = kMoon(c, normalize(vP), moon, moonPh);
          if (vP.y > 0.0 && cloud > 0.0) {
            vec2 uv = vP.xz / (vP.y + 0.12) * 0.9 + time * vec2(${DRIFT.join()});
            vec4 seen = vec4(0.0); float body = uVolK.x * (1.0 - over), low = smoothstep(0.0, 0.12, vP.y);
            if (body < 1.0) {                                                                      // flat ones: until those with a body are there, and under full cloud
              float from = 0.55 - min(cloud, 1.0) * 0.18, d = kClouds(uv), k = mix(smoothstep(from, 0.85, d), 0.35 + 0.65 * d, over);
              vec3 lit = mix(vec3(0.82, 0.84, 0.9), vec3(1.0, 0.95, 0.88), sd * sd * sd) * cloudLit;     // cloudLit: dim, warm or cool with the real sky
              seen = vec4(mix(lit, lit * 0.72, smoothstep(0.65, 1.0, d)), 1.0) * k * 0.85;
            }
            if (body > 0.0) {                                                                      // ray marched (cloudmarch.js): the sun's light in them, most of it onward, and the sky's
              vec4 v = kVolume(uv); float on = 0.9 + 0.5 * pow(sd, 6.0) + 1.3 * pow(sd, 60.0);
              seen = mix(seen, vec4(v.r * on * vec3(1.16, 1.08, 1.0) * cloudLit + v.g * (dot(cloudLit, vec3(0.33)) * vec3(0.3, 0.37, 0.5) + 0.22 * c), v.a), body);
            }
            c = c * (1.0 - seen.a * low) + seen.rgb * low;
          }
          // a lit city glows on the haze above it; and the sky meets the ground in the ground's own haze
          c += glow * exp(-h * 7.0);
          c = mix(haze, c, smoothstep(0.0, 0.11, vP.y));
          gl_FragColor = vec4(c, 1.);
          // straight to the screen (Low) its tones are mapped here, like those of the haze it meets (skyfog.js FILM); on High the pass
          // after the picture does both. Without the conversion night skies came out black on phones.
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    // drawn last of the solid things, at the far end of the depth range: clouds are only worked out where
    // sky shows. The big ground meshes likewise come after what stands on them (GROUND_ORDER).
    sky.renderOrder = SKY_ORDER;
    s.add(sky);
    this.sky = sky; shareSky(sky.material.uniforms);
    this.hemi = new THREE.HemisphereLight(0x8c9cff, 0x3a2a30, 1.15); this.probe = new THREE.LightProbe(); s.add(this.probe);      // (light from the sky's own colors: skyprobe.js on Low, skynine.js above it)
    this.glare = null; this.sight = new Sight();
    s.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffc08a, 2.6);
    this.sun.position.set(-80, 40, -30);
    const sc = this.sun.shadow.camera; sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45; sc.near = 1; sc.far = 260;
    this.sun.shadow.bias = -0.00012; this.sun.shadow.normalBias = 0.03;
    s.add(this.sun, this.sun.target);
    this.rim = { color: new THREE.Color(0x7f8cff), intensity: 0.6 };
    // the soft light from the side: as much of it as a light from there gives flat ground, half as much again toward it (skyprobe.js withPlain gives Low the same). It was a second
    // sun, worked out in full for every pixel, mirror image and all, which was then left out
    this.side = new THREE.HemisphereLight(0xffffff, 0x000000, 1); this.side.position.copy(RIM); s.add(this.side);
    setTimeout(() => spare(() => { this.warmSkater(); spare(() => this.skater); }), 90);      // (the rider is put together once the loading screen is up, at the latest for the first place: a sixth of the work before it)
    // grind sparks: one pooled Points draw, additive, never allocates while skating
    this.sparks = new SparkPool();
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(this.sparks.pos, 3));
    this.sparkPts = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffc46b, size: 0.055, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.sparkPts.frustumCulled = false; this.sparkPts.visible = false;
    s.add(this.sparkPts);
    // tracks in the snow, and what a powerslide leaves (marks.js)
    this.marks = new Marks(); this.markMesh = markMesh(this.marks);
    // riding into the water throws up drops: the same kind of pool, white
    this.drops = new SparkPool(72);
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(this.drops.pos, 3));
    this.dropPts = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xeaf4f8, size: 0.13, transparent: true, opacity: 0.85, depthWrite: false }));
    this.dropPts.frustumCulled = false; this.dropPts.visible = false;
    s.add(this.dropPts);
    // forward arrow on the ground, so you always know which way you'll roll
    const sh = new THREE.Shape();
    sh.moveTo(0, 1.55); sh.lineTo(0.38, 0.95); sh.lineTo(0.14, 0.95); sh.lineTo(0.14, 0.6); sh.lineTo(-0.14, 0.6); sh.lineTo(-0.14, 0.95); sh.lineTo(-0.38, 0.95); sh.closePath();
    this.arrow = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: COLORS.lime, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
    this.arrow.renderOrder = 2;
    s.add(this.arrow);
    this.headingA = 0;
  }

  // Kickline City's baked light (ao.js): R = ambient occlusion, G = sun visibility for the current sun.
  // Made once per world (AO) and re-shadowed when the sun moves (a mood change); kept across spots. Nobody waits for it:
  // it is worked out a little a frame once you are in (lightCity), then fades in, as a real place's does (giveShade).
  cityAO(world) {
    const sun = (this.sunOffset || new THREE.Vector3(-80, 40, -30)).clone(), sig = `${sun.x},${sun.y},${sun.z}`; if (this._ao && this._ao.world === world) { this._ao.want = { sun, sig }; return this._ao; }
    if (this._ao && this._ao.tex) this._ao.tex.dispose();
    // the city's buildings shade the streets and parks too (sun) and darken where they meet the ground (AO). Its trees stand by the time this is worked out (buildTrees fills the list)
    const height = withBuildings(world.bare || ((x, z) => world.height(x, z)), this.blocks.near); return (this._ao = { world, half: world.size, tex: null, sig, want: { sun, sig }, work: lightRows(world, sun, { height, trees: this.crowned }), ...openGround(world.size) });
  }
  // ms: how long it may take now (0: 8 ms, and more where a frame takes long anyway: a very slow phone was at it for a minute). True while there is work left
  lightCity(ms = 0) {
    const A = this._ao; if (!this.isCity || !A || A.world !== this.world) return false; const k = A.u.uKAOr.value, now = performance.now(), dt = now - (A.at || now); A.at = now;
    if (A.tex && k.z < 1) k.z = Math.min(1, k.z + Math.max(16, dt) / 500);      // (half a second to fade in)
    if (!A.work) { if (A.want.sig === A.sig) return false; A.sig = A.want.sig; A.work = shineRows(A.grid, A.want.sun, A.data); }
    const end = now + (ms || Math.min(80, Math.max(8, dt * 0.12))); let r; do r = A.work.next(); while (!r.done && performance.now() < end); if (!r.done) return true; A.work = null;
    if (!A.tex) { const b = r.value, t = new THREE.DataTexture(b.data, b.n, b.n, THREE.RGFormat, THREE.UnsignedByteType); t.magFilter = t.minFilter = THREE.LinearFilter; A.grid = b.grid; A.data = b.data; A.u.uKAO.value = A.tex = t; }
    A.tex.needsUpdate = true; return A.want.sig !== A.sig;
  }

  buildGround() {
    const w = this.world, T = TILE, G = groundTiles(w), N = G.N, res = 0.25;
    const concrete = withAO(new THREE.MeshStandardMaterial({ map: concreteTex(), roughness: 0.86, color: 0xffffff }), this.ao);
    const park = withAO(parkMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62 }), [0.70, 0.68, 0.66]), this.ao);
    // (with streets drawn on it, what's between them is paving, not one endless road)
    const plan = this.townLit && this.world.lots && clearConcrete(this.world.lots, w);
    const paved = plan ? lotsMaterial(plan, tier(this.settings, 'ground') !== 'low') : null; this.lotsTex = plan ? paved.userData.lots : null;
    const asphalt = withAO(plan ? paved : new THREE.MeshStandardMaterial({ map: asphaltTex(), roughness: 0.95 }), this.ao);
    const flatA = [], flatC = [], parts = new Map(), lie = new Float64Array((Math.round(T / res) + 3) ** 2), pools = w.neg.filter((f) => f.type === 'pool' || f.type === 'bowl');
    const hb = (x, z) => w.under(x, z), part = (x, z) => { const k = Math.floor(x / 60) * 1000 + Math.floor(z / 60); if (!parts.has(k)) parts.set(k, { pos: [], nor: [], uv: [], idx: [], wood: [] }); return parts.get(k); };
    for (let i = -N; i < N; i++) for (let j = -N; j < N; j++) {
      const x0 = i * T, z0 = j * T;
      if (G.at(i, j) < 2) { (G.at(i, j) ? flatC : flatA).push([x0, z0]); continue; }
      // in 60 m pieces, so only the ramps in view are drawn (as one mesh it was 1.6 million triangles every frame)
      const detail = part(x0, z0), n = Math.round(T / res) + 1, base = detail.pos.length / 3;
      // (heights with a row more all round: where a corner and its neighbors are level there is no slope to look for)
      const m = n + 2; for (let a = 0; a < m; a++) for (let b = 0; b < m; b++) lie[a * m + b] = hb(x0 + (a - 1) * res, z0 + (b - 1) * res);
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
        const x = x0 + a * res, z = z0 + b * res, o = (a + 1) * m + b + 1, y = lie[o];
        detail.pos.push(x, y, z);
        if (lie[o - 1] === y && lie[o + 1] === y && lie[o - m] === y && lie[o + m] === y) detail.nor.push(0, 1, 0);
        else { const e = 0.05, nx = hb(x - e, z) - hb(x + e, z), nz = hb(x, z - e) - hb(x, z + e), l = Math.hypot(nx, 2 * e, nz); detail.nor.push(nx / l, 2 * e / l, nz / l); }
        detail.uv.push(0, 0);
        detail.wood.push(isWoodAt(w, x, z) ? 1 : 0);
      }
      markSides(detail, base, n, hb, (x, z) => w.height(x, z));
      const rim = rimPoints(pools, x0, z0, n, res); if (rim) moveRim(detail, base, rim, hb, () => 0, [[detail.uv, 2, () => [0, 0]], [detail.wood, 1, (x, z) => [isWoodAt(w, x, z) ? 1 : 0]]]);
      flatPatches(detail, base, n, 10, rim);
    }
    for (const f of w.pos) if (isRamp(f)) { const b = featureBox(f), x = (b[0] + b[1]) / 2, z = (b[2] + b[3]) / 2, d = part(x, z), wood = isWoodAt(w, x, z) ? 1 : 0; layRamps(d, [f], () => 0, (px, pz, wall) => { d.uv.push(wall ? 1 : 0, 0); d.wood.push(wood); }, true); }
    const flatGeo = (tiles, uvScale) => {
      const pos = [], uv = [], idx = [];
      tiles.forEach(([x0, z0], k) => {
        pos.push(x0, 0, z0, x0 + T, 0, z0, x0, 0, z0 + T, x0 + T, 0, z0 + T);
        uv.push(x0 / uvScale, z0 / uvScale, (x0 + T) / uvScale, z0 / uvScale, x0 / uvScale, (z0 + T) / uvScale, (x0 + T) / uvScale, (z0 + T) / uvScale);
        const b = k * 4; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals();
      return g;
    };
    const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; this.L.add(m); return m; };
    add(flatGeo(flatA, 10), asphalt);
    add(flatGeo(flatC, 4), concrete);
    for (const raw of parts.values()) {
      const detail = dropUnused(raw);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(detail.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(detail.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(detail.uv, 2));
      g.setAttribute('wood', new THREE.Float32BufferAttribute(detail.wood, 1));
      g.setIndex(new THREE.BufferAttribute(detail.idx, 1));
      const dm = add(g, park); dm.castShadow = true;
    }
    // far ground beyond the city so the horizon isn't a cliff
    const far = new THREE.Mesh(new THREE.RingGeometry(w.size * 0.98, 1600, 96, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: plan ? 0x5d5f55 : 0x24222c, roughness: 1 }));
    far.position.y = -0.02; this.L.add(far);
  }

  buildBoxes() {
    const mats = {
      concrete: withAO(concreteMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 }), [0.79, 0.76, 0.72]), this.ao),
      step: withAO(concreteMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 }), [0.71, 0.68, 0.64]), this.ao),
      deck: withAO(skateliteMaterial(matter('ply', { color: 0xffffff }, false)), this.ao),
    };
    // (every ledge and step of one material is one mesh: the app's city sent twenty-odd boxes one by one)
    const by = new Map(), walled = new Set(ridden(this.world).map((b) => b.of));
    for (const f of this.world.features) {
      if (f.type !== 'box') continue;
      const y0 = f.y0 || 0;      // (what it stands on: the floor of a concrete river)
      const cx = (f.x0 + f.x1) / 2, cz = (f.z0 + f.z1) / 2, wood = isWoodAt(this.world, cx, cz) && !f.y0;      // (the platforms of a wooden ramp are part of it)
      if (!y0 && f.h >= 2) (this.solid || (this.solid = [])).push({ pts: [[f.x0, f.z0], [f.x0, f.z1], [f.x1, f.z1], [f.x1, f.z0]].map(([x, z]) => ({ x, z })), top: f.h });      // (what stands behind it isn't drawn, unseen.js)
      if (walled.has(f)) continue;      // (a building, with a roof of its own: buildBuildings)
      const plain = !wood && f.h - y0 >= POURED && (!f.mat || f.mat === 'concrete'), mat = wood || plain ? mats.deck : mats[f.mat] || mats.concrete; if (!by.has(mat)) by.set(mat, []);
      const g = new THREE.BoxGeometry(f.x1 - f.x0, f.h - y0, f.z1 - f.z0).translate(cx, (f.h + y0) / 2, cz);
      if (mat === mats.deck) boxSides(f, wood, (x, z) => this.world.height(x, z, true), plain).forEach((v, i) => g.attributes.uv.array.fill(v, i * 8, i * 8 + 8));
      by.get(mat).push(g);
    }
    for (const [mat, list] of by) { const m = new THREE.Mesh(mergeGeoms(list), mat); m.name = 'boxes'; m.castShadow = m.receiveShadow = true; solidShadow(m); this.L.add(m); }
  }

  buildRails() {
    const steel = keepsSnow(matter('steel', { color: 0xdfe3ea }), SNOW.on.swept);
    const glow = matter('paint', { color: 0x1b1f10, emissive: COLORS.lime, emissiveIntensity: 1.3 });
    const steelG = [], glowG = [];
    for (const r of this.world.rails) {
      if (r.hidden) continue;                       // curbs: the curb itself is the visual
      const pts = r.pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])); (r.kind === 'rail' ? glowG : steelG).push(...pipe(r));
      if (r.kind === 'rail') {
        // posts at each end (and along long street handrails)
        const posts = r.street && pts.length > 2 ? pts : [pts[0], pts[pts.length - 1]];
        for (const p of posts) {
          const h = Math.max(0.05, p.y - this.world.height(p.x, p.z));
          const post = new THREE.CylinderGeometry(0.04, 0.04, h, 6);
          post.translate(p.x, p.y - h / 2, p.z);
          steelG.push(post);
        }
      }
    }
    for (const [list, mat] of [[steelG, steel], [glowG, glow]]) {
      if (!list.length) continue;
      const m = new THREE.Mesh(mergeGeoms(list), mat);
      m.castShadow = true;
      this.L.add(m);
    }
  }

  // Street curbs, ledges, walls and benches: one mesh that follows the real ground.
  buildStreetBits(geo) {
    if (!(geo.streets && geo.streets.length) && !(geo.stairs && geo.stairs.length)) return;
    const w = this.world, flat = new Soup(), tall = new Soup(), climb = new Soup(); let to = tall;      // (flat: a hand high at most, so what it would throw is a strip thinner than the shadow map can draw)
    const shade = { floor: [0.56, 0.555, 0.53], sidewalk: [0.74, 0.73, 0.7], ramp: [0.76, 0.75, 0.72], driveway: [0.72, 0.71, 0.68], flare: [0.75, 0.74, 0.71], drop: [0.75, 0.74, 0.71], tactile: PADS[geo.climate] || [0.86, 0.66, 0.16], curb: [0.78, 0.77, 0.74], ledge: [0.72, 0.71, 0.68], wall: [0.62, 0.6, 0.57], bench: [0.55, 0.42, 0.3], step: [0.68, 0.66, 0.62], soil: [0.17, 0.12, 0.08] };
    let cc = 0, lie = null;
    const along = (p, L) => { const x = p[0] - L.x, z = p[2] - L.z; return [x * L.nx + z * L.nz, x * L.dx + z * L.dz + L.s, L.lawn ? 2 : 1]; };
    const tri = (a, b, c, cl) => (lie ? to.tri(a, b, c, cl, cc, along(a, lie), along(b, lie), along(c, lie)) : to.tri(a, b, c, cl, cc));
    for (const sb of w.base ? geo.streets.flatMap((q) => followLand(q, w.base)) : geo.streets) {
      const pts = sb.pts, n = pts.length, plain = sb.floor ? shade.floor : shade[sb.kind] || shade.ledge, cl = sb.own && geo.tone && !sb.floor && sb.kind !== 'soil' ? plain.map((v, i) => v * geo.tone[i]) : plain;
      cc = sb.kind === 'sidewalk' || sb.kind === 'curb' || sb.kind === 'ramp' || sb.kind === 'driveway' || sb.kind === 'flare' || sb.kind === 'drop' || sb.kind === 'slope' || sb.floor ? 1 : 0;      // poured concrete, with joints
      to = cc && !sb.floor || sb.kind === 'tactile' ? flat : tall;
      // curb ramps (and their warning pads) slope: a height per corner
      const land = pts.map((p) => (w.base ? w.base(p.x, p.z) : 0)), top = pts.map((p, i) => [p.x, land[i] + (sb.hs ? sb.hs[i] : sb.h), p.z]);
      // every face looks one way, out: seen from both sides they shaded themselves in stripes when the sun was low
      lie = sb.curb || sb.lie || null;      // (its joints follow the street, not the compass: curb.js)
      for (const T of capOf(pts)) { const [a, b, c] = T.map((i) => top[i]); if ((b[2] - a[2]) * (c[0] - a[0]) > (b[0] - a[0]) * (c[2] - a[2])) tri(a, b, c, cl); else tri(a, c, b, cl); }
      lie = null; const dark = cl.map((c) => c * 0.82);
      if (sb.kind === 'tactile') continue;                              // paint-thin: no sides
      const bot = pts.map((p, i) => [p.x, land[i] - 0.3, p.z]), round = pts.reduce((s, p, i) => { const q = pts[(i + 1) % n]; return s + p.x * q.z - q.x * p.z; }, 0) > 0;
      for (let k = 0; k < n; k++) {
        const [i, j] = round ? [(k + 1) % n, k] : [k, (k + 1) % n];
        tri(bot[i], bot[j], top[j], dark); tri(bot[i], top[j], top[i], dark);
      }
    }
    // stairs the map has out in the open: their treads, down the slope between the handrails (a made town's: bayview.js)
    for (const f of (!geo.steps && geo.stairs) || []) for (const { x, z, y, d, yaw } of stepTreads(f.pts, (x, z) => w.natural(x, z))) {
      const sx = Math.sin(yaw), cx = Math.cos(yaw), P = [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([i, j]) => [x + (cx * i * f.width + sx * j * d) / 2, z + (cx * j * d - sx * i * f.width) / 2]), land = P.map((p) => w.natural(p[0], p[1]));
      // level, as high as the land at its highest corner, or the grass would show through. Where the land hardly falls it is a path, and lies on it
      const level = Math.max(y, ...land) + 0.015, up = P.map((p, i) => [p[0], d > STAIR_PATH ? land[i] + 0.05 : level, p[1]]), low = up.map((p) => [p[0], p[1] - 0.45, p[2]]), cl = shade.step, dark = cl.map((v) => v * 0.8);
      to = climb; cc = 0; lie = null; tri(up[0], up[1], up[2], cl); tri(up[0], up[2], up[3], cl); const back = land[0] + land[3] > land[1] + land[2] ? 3 : 1;      // (the face toward the next step up is buried in it)
      for (let i = 0; i < 4; i++) { if (i === back) continue; const j = (i + 1) % 4; tri(low[i], low[j], up[j], dark); tri(low[i], up[j], up[i], dark); }
    }
    // the blocks beyond the edge: sidewalks along their streets (outskirts.js; what lies inside: buildOuterGround)
    for (const { x0, x1, z0, z1 } of geo.out && geo.out.pads ? outerWalks(geo.out, geo.roads) : []) { to = flat; cc = 1; const y = ROAD_LIFT + 0.07, [a, b, c, d] = [[x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0]]; tri(a, b, c, shade.sidewalk); tri(a, c, d, shade.sidewalk); }
    // round the corners: flush with the street
    if (geo.roads && geo.roads.length) for (const { front, back } of cornersOf(geo, geo.roads, geo.junctions || junctions(geo.roads), w.size).corners) {
      const y = (p) => [p.x, (w.base ? w.base(p.x, p.z) : 0) + ROAD_LIFT + 0.012, p.z]; to = flat; cc = 1; lie = null;
      const put = (...T) => { const [a, b, c] = T.map((t) => t[0]), up = (b[2] - a[2]) * (c[0] - a[0]) > (b[0] - a[0]) * (c[2] - a[2]); const [d, e, f] = up ? T : [T[0], T[2], T[1]], at = (t) => [t[1], t[2], 1]; to.tri(d[0], e[0], f[0], shade.sidewalk, 1, at(d), at(e), at(f)); };
      for (let i = 1; i < front.length; i++) {
        const [a, b, p, q] = [front[i - 1], front[i], back[i - 1], back[i]], far = (f, k) => Math.hypot(f.x - k.x, f.z - k.z), A = [y(a), 0, a.v], B = [y(b), 0, b.v]; if (far(a, b) < 1e-4) continue;
        if (far(p, q) < 1e-4) put(A, B, [y(p), far(a, p), (a.v + b.v) / 2]); else { put(A, B, [y(q), far(b, q), b.v]); put(A, [y(q), far(b, q), b.v], [y(p), far(a, p), a.v]); }
      }
    }
    const mat = withAO(toned(concreteMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), [0.72, 0.71, 0.68], 'conc', true, geo.pave, geo.verge ?? null), 'vWalk.z < 0.5'), this.ao);
    for (const q of [flat, tall, climb]) {
      if (!q.n) continue; const g = new THREE.BufferGeometry(); for (const [k, [a, size]] of Object.entries(q.done())) g.setAttribute(k, new THREE.BufferAttribute(a, size));
      const m = new THREE.Mesh(g, mat); m.name = q === flat ? 'sidewalks' : q === climb ? 'stairs' : 'ledges'; m.castShadow = q === tall; m.receiveShadow = true; if (q === tall) solidShadow(m); this.L.add(m);
    }
  }

  // Houses past the edge until the real ones are there (addSurround), or for good where nobody has them: as tall as those of the place. (Until Jan 2027 up to 95 m
  // whatever stood there, so blank towers looked over the terraces of Hornchurch for a moment)
  buildSkyline(geo) {
    const w = this.world, r = rng(Math.round(w.size * 7 + (geo.buildings.length || 1) * 13));
    const density = Math.min(1, geo.buildings.length / 500), high = farHeights(geo.buildings);
    const N = Math.round((tier(this.settings, 'houses') === 'high' ? 520 : 300) * (0.35 + density * 0.65));
    const geom = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    const mesh = new THREE.InstancedMesh(geom, mat, N);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    const y0 = w.base ? w.base(w.size, 0) : 0;
    for (let i = 0; i < N; i++) {
      const a = r() * Math.PI * 2, d = w.size + 30 + Math.pow(r(), 0.7) * 520;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      const far = (d - w.size) / 550;
      const h = high(r()) * (1 - far * 0.25) + 2, wide = h < 11 ? 9 : 26;      // (2 m of it under the ground)
      const sx = 8 + r() * wide, sz = 8 + r() * wide;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * Math.PI);
      m.compose(new THREE.Vector3(x, y0 - 2, z), q, new THREE.Vector3(sx, h, sz));
      mesh.setMatrixAt(i, m);
      const t = 0.55 + r() * 0.3;
      c.setRGB(t * 0.95, t * 0.97, t * 1.04);
      mesh.setColorAt(i, c);
    }
    this.L.add(mesh);
    this.skyline = mesh;
  }

  // A faint glowing fence where the roamable circle ends.
  buildEdge() {
    const w = this.world; this.fence = null;
    if (!w.round) return;
    const N = 160, bars = Math.round(Math.PI * 2 * w.size / 2.5), pos = [], uv = [], idx = [];       // (a bar of light every 2.5 m: with one every 40 there was a hard green edge across the picture)
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2, x = Math.cos(a) * w.size, z = Math.sin(a) * w.size;
      const y = w.base ? w.base(x, z) : 0;
      pos.push(x, y - 1, z, x, y + 7, z); uv.push(i / N * bars, 0, i / N * bars, 1);
      if (i < N) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      uniforms: { c: { value: new THREE.Color(COLORS.lime) }, dim: { value: 1 } },
      vertexShader: 'varying vec2 vUv; varying float vFar; void main(){ vUv = uv; vec4 q = modelViewMatrix * vec4(position,1.0); vFar = -q.z; gl_Position = projectionMatrix * q; }',
      fragmentShader: 'uniform vec3 c; uniform float dim; varying vec2 vUv; varying float vFar; void main(){ if (vFar > 70.0) discard; float bar = 0.5 + 0.5 * cos(6.2832 * vUv.x), up = 1.0 - vUv.y; float a = up * up * (0.05 + 0.4 * bar * bar * bar * bar) * (1.0 - smoothstep(18.0, 70.0, vFar)) * dim; gl_FragColor = vec4(c, a); }',
    });
    this.L.add(this.fence = new THREE.Mesh(g, mat));
  }

  buildGates() {
    this.gateGroup = new THREE.Group();
    this.gates = {};
    const geo = new THREE.TorusGeometry(2.1, 0.07, 10, 48);
    for (const sp of this.world.spots) {
      this.gates[sp.id] = sp.gates.map((g, i) => {
        const mat = new THREE.MeshBasicMaterial({ color: COLORS.lime, transparent: true, opacity: 0.85, fog: false });
        const m = new THREE.Mesh(geo, mat);
        const y = g[2] !== undefined ? g[2] : this.world.height(g[0], g[1]) + 1.6;
        m.position.set(g[0], y, g[1]);
        const nxt = sp.gates[i + 1] || sp.gates[i - 1];
        const dir = new THREE.Vector3(nxt[0] - g[0], 0, nxt[1] - g[1]).multiplyScalar(i + 1 < sp.gates.length ? 1 : -1);
        m.lookAt(m.position.clone().add(dir));
        this.gateGroup.add(m);
        return m;
      });
    }
    this.L.add(this.gateGroup);
  }

  setGates(spotId, next) {
    for (const [id, list] of Object.entries(this.gates)) list.forEach((m, i) => {
      m.visible = id === spotId ? i >= next : false;
      m.userData.next = id === spotId && i === next;
    });
  }

  /** The marks of the gap you are looking for (gapview.js), or none */
  setGap(marks) {
    if (this.gapMarks) { this.gapMarks.removeFromParent(); this.gapMarks.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); m.dispose && m.dispose(); } }); }
    this.gapMarks = marks; if (marks) this.L.add(marks);
  }

  buildSpotMarks() {
    // glowing outline around each spot so they read on the map
    const mat = new THREE.LineBasicMaterial({ color: COLORS.lime, transparent: true, opacity: 0.5 });
    const ends = [];
    for (const sp of this.world.spots) {
      const [x0, x1, z0, z1] = sp.bounds, c = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new THREE.Vector3(x, 0.05, z));
      c.forEach((p, i) => ends.push(p, c[(i + 1) % 4]));
    }
    if (ends.length) { const m = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(ends), mat); m.name = 'spotMarks'; this.L.add(m); }
  }

  buildCity() {
    const w = this.world;
    const clear = (x, z, pad) => w.spots.every((sp) => { const b = sp.bounds; return x < b[0] - pad || x > b[1] + pad || z < b[2] - pad || z > b[3] + pad; });
    const m = new THREE.Matrix4();
    // Real facades (the same walls, windows, shop fronts and night lights as real places), not boxes
    const blocks = this.blocks || cityBlocks(w);
    this.cityMat = null;
    const all = [...blocks.near, ...blocks.ring], R = rooftops(all); all.push(...ridden(w));
    this.buildBuildings({ buildings: all, crowns: R.crowns, peaks: R.peaks, slopes: R.slopes, tips: R.tips, climate: 'city', imagery: null, roads: this.townWays, open: this.townOpen, nameplates: this.townNames, tanks: true, paints: rampArt(w.spots.filter((q) => !WOOD_KINDS.has(q.kind)).flatMap((q) => q.features)) });
    if (R.masts.length) {
      const M = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.45, 1, 6), matter('galvanized', { color: 0x8b9299 }, false), R.masts.length);
      R.masts.forEach(([x, y, z, h], i) => M.setMatrixAt(i, m.compose(new THREE.Vector3(x, y + h / 2, z), new THREE.Quaternion(), new THREE.Vector3(1, h, 1))));
      this.L.add(M);
    }
    if (this.townLit) return;                        // (its own street lamps: buildTown)
    // street lamps along the main avenues
    const lampGeo = new THREE.CylinderGeometry(0.08, 0.1, 6, 6), headGeo = new THREE.SphereGeometry(0.3, 10, 8);
    const lampMat = matter('iron', { color: 0x1a1a22 }, false), headMat = new THREE.MeshBasicMaterial({ color: 0xffe2b0 });
    const spots = [];
    for (let k = -w.size + 20; k < w.size; k += 30) for (const c of [-78, 0, 78, 156]) { spots.push([k, c + 7]); spots.push([c + 7, k]); }
    const ok = spots.filter(([x, z]) => clear(x, z, 3));
    const poles = new THREE.InstancedMesh(lampGeo, lampMat, ok.length), heads = new THREE.InstancedMesh(headGeo, headMat, ok.length);
    ok.forEach(([x, z], i) => { m.makeTranslation(x, 3, z); poles.setMatrixAt(i, m); m.makeTranslation(x, 6.1, z); heads.setMatrixAt(i, m); });
    this.L.add(poles, heads);
  }

  // ---- per-frame ----
  // A soft contact shadow under the rider while real shadow maps are off (Low): fades and widens
  // with height above the ground, so airs still read.
  updateBlob(s) {
    if (!this.blob) {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
      gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      const t = new THREE.CanvasTexture(c);
      this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false }));
      this.blob.renderOrder = 2; this.scene.add(this.blob);
    }
    const on = !this.renderer.shadowMap.enabled && this.world && s;
    this.blob.visible = !!on;
    if (!on) return;
    const gy = this.world.height(s.pos.x, s.pos.z, false, s.pos.y), up = Math.max(0, s.pos.y - gy), skin = this.world.skin ? this.world.skin.over(s.pos.x, s.pos.z, gy) : 0;
    const k = blobSize(up);
    this.blob.position.set(s.pos.x, gy + skin + 0.02, s.pos.z);
    this.blob.scale.set(k.size, 1, k.size * 1.3);
    const [sx, sz] = lieUnder((x, z) => this.world.height(x, z, false, s.pos.y), s.pos.x, s.pos.z); this.blob.quaternion.setFromUnitVectors(UP, BANK.set(-sx, 1, -sz).normalize()).multiply(TURNED.setFromAxisAngle(UP, s.yaw || 0));      // (flat on a bank, or half of it is under it)
    this.blob.material.opacity = k.opacity;
  }

  splash(p) { this.drops.splash(p); if (this.stir) this.stir.plunge(p.x, p.z); }
  // Puddles and shores near you that move (stir.js): pushed by your wheels, by whoever rides with you, by feet and tires, and by the rain
  tendStir(now) {
    if (!this.picture.reflect && (this.stirSkip = !this.stirSkip)) return;      // (every other picture will do where the water shows no reflections: the time adds up)
    const w = this.world, at = this.wheels, dt = Math.min(0.1, (now - (this.stirNow || now)) / 1000); this.stirNow = now; if (!w || !at || !(dt > 0)) return;
    if (this.stirOf !== w) {
      if (this.stir) this.stir.dispose(); this.stirOf = w; const ground = w.base ? (x, z) => w.base(x, z) : () => 0, wet = () => WET.k.value.x;
      this.stir = new Stir((x, z) => {
        const d = w.water ? w.water(x, z) : 0; if (d > 0) return deepAt(d, 0); const k = puddleAt(x, z, wet()); if (k <= 0.08) return 0;
        const y = ground(x, z); return w.height(x, z) - y > 0.04 || Math.abs(ground(x + 0.5, z) - y) + Math.abs(ground(x, z + 0.5) - y) > 0.08 ? 0 : deepAt(0, k);      // (none on ledges and ramps, nor on a slope)
      }, (x, z) => { if (w.water && w.water(x, z) > -STIR_SIZE * 0.7) return true; if (wet() < 0.3) return false; for (let i = -4; i <= 4; i += 2) for (let j = -4; j <= 4; j += 2) if (puddleAt(x + i, z + j, wet()) > 0.08) return true; return false; });
    }
    const s = this.stir, me = this.stirMe; if (s.near) {
      const go = (id, x, z, yaw, up, how) => s.go(id, x, z, yaw, up, how, dt);
      if (me) go('me', at.x, at.z, me.yaw || 0, at.y - w.height(at.x, at.z), me.walk ? STIR.FOOT : STIR.BOARD);
      for (const g of this.stirFriends || []) { const p = g.s && g.s.pos; if (p) go('g' + g.id, p.x, p.z, g.s.yaw || 0, p.y - w.height(p.x, p.z), g.s.walk ? STIR.FOOT : STIR.BOARD); }
      for (const [i, c] of (this.stirCars || []).entries()) go('c' + (c.id ?? i), c.x, c.z, Math.atan2(c.dx || 0, c.dz || 1), 0, c.bike || c.moped ? STIR.BIKE : STIR.CAR);
      for (const [i, q] of (this.stirFolk || []).entries()) go('f' + (q.id ?? i), q.x, q.z, q.yaw || 0, 0, STIR.FOOT);
    }
    s.update(dt, at.x, at.z, WET.k.value.y);
  }
  updateSkater(s, dt) {
    this.wheels = s.pos; this.stirMe = s;
    if (this.drops.update(dt) || this.dropPts.visible) { this.dropPts.visible = this.drops.life.some((v) => v > 0); this.dropPts.geometry.attributes.position.needsUpdate = true; }
    this.skater.update(s, dt, this.world);
    this.updateBlob(s); if (dt > 0) this.leaveMarks(s);
    const g = s.grind, sp = this.sparks;
    if (g && dt > 0) {
      const v = Math.hypot(s.vel.x, s.vel.y, s.vel.z), hv = Math.hypot(s.vel.x, s.vel.z) || 1;
      sp.emit(s.pos, s.vel.x / hv, s.vel.z / hv, v, g.rail.kind, dt);
    }
    if (sp.update(dt) || g) { this.sparkPts.visible = true; this.sparkPts.geometry.attributes.position.needsUpdate = true; }
    else this.sparkPts.visible = false;
    const a = this.arrow;
    const spin = isNatas(s);                                                     // (which way you'd pop off)
    a.material.opacity += ((spin ? 1 : s.grounded && !s.bail ? this.headingA : 0) * 0.75 - a.material.opacity) * Math.min(1, dt * 6);
    a.visible = a.material.opacity > 0.02;
    if (a.visible) {
      const yaw = s.yaw + (s.switchStance ? Math.PI : 0);
      a.position.set(s.pos.x, this.world.height(s.pos.x, s.pos.z, false, s.pos.y) + (spin ? 0.12 : 0.05), s.pos.z);
      a.rotation.set(0, yaw, 0);
    }
  }

  // Tracks and slide marks (marks.js) of yours and of whoever rides with you
  leaveMarks(me) {
    const w = this.world, M = this.marks; if (!w || !M) return;
    if (this.marksOf !== w) { this.marksOf = w; M.clear(); this.keepAt = null; }
    const now = (performance.now() / 1000) % 36000, snow = SNOWY.value.x, skin = w.skin; this.keepAt ||= this.snowKept();
    const how = { now, snow, keep: snow > 0 ? this.keepAt : undefined, height: (x, z, y) => { const h = w.height(x, z, false, y); return h + (skin ? skin.over(x, z, h) : 0); } };
    M.tick('me', me, how); for (const g of this.stirFriends || []) if (g.s && g.s.pos && Math.hypot(g.s.pos.x - me.pos.x, g.s.pos.z - me.pos.z) < 60) M.tick('g' + g.id, g.s, how); this.markMesh.sync(now);
  }
  // how much of the snow stays on the ground at (x, z): swept at the park, plowed on the streets, half clear on sidewalks, all of it on a lawn
  snowKept() {
    const w = this.world, geo = this.geoNow, roads = ((geo && geo.roads) || this.townWays || []).map((r) => (r.hw ? r : { ...r, hw: (r.width || 7) / 2 })), near = roads.length ? streetNear(roads, 1) : () => null, lots = w.lots, pave = geo && this.pave, park = geo && geo.poly && poured(geo.poly, geo.beds);
    const px = (M, n, half, x, z, step) => { const i = Math.floor(((x + half) / (2 * half)) * n), j = Math.floor(((z + half) / (2 * half)) * n); return i < 0 || j < 0 || i >= n || j >= n ? 0 : M[(j * n + i) * step] / 255; };
    return (x, z) => {
      if (park ? park(x, z) : (w.spots || []).some(({ bounds: b }) => b && x > b[0] && x < b[1] && z > b[2] && z < b[3])) return SNOW.on.swept;
      const r = near(x, z); if (r && r.d < r.r.hw) return r.r.hw - r.d < 0.7 ? 1 : 0.35;
      if (lots && lots.px) return px(lots.px, lots.n, lots.half, x, z, 4) > 0.5 ? 1 : SNOW.on.walk; if (pave && pave.px && pave.n) return px(pave.px, pave.n, pave.R, x, z, 1) > 0.5 ? SNOW.on.walk : 1; return 1;
    };
  }

  setHeading(v) { this.headingA = v; }
  warmSkater() { if (!this.figure && !this.newFigure) this.newFigure = buildSkater(); }      // (in two turns, while there is time: this, and what is left of `skater`)
  /** The rider you are, made at the first call for it */
  get skater() {
    if (this.figure) return this.figure; this.warmSkater(); const K = this.figure = this.newFigure; this.newFigure = null; const { color, look } = this.wearing;
    keepsSnow(K.root, SNOW.on.none); lampAll(K.root); fuse(K.root); if (color !== undefined) K.setColor(color); if (look) K.setGear(look); this.scene.add(K.root); return K;
  }
  setBoardColor(c) { this.wearing.color = c; if (this.figure) this.figure.setColor(c); }
  setGear(look) { this.wearing.look = look; if (this.figure) this.figure.setGear(look); }

  // Other skaters in a session: a rider each (in their board colour) with a floating name tag.
  updateGhosts(list, dt, world) {
    this.stirFriends = list;
    if (!this.ghosts) this.ghosts = new Map();
    const seen = new Set();
    for (const g of list) {
      seen.add(g.id);
      let gh = this.ghosts.get(g.id);
      if (!gh) {
        const sk = buildSkater({ deck: g.color || 0x58c4ff, hoodie: 0x3a4a8a });
        const tag = g.quiet ? null : nameTag(g.name || 'Skater', g.color || '#58c4ff');      // (a local has no name over their head)
        keepsSnow(sk.root, SNOW.on.none); lampAll(sk.root); fuse(sk.root);
        if (tag) { sk.root.add(tag); tag.position.set(0, 2.3, 0); }
        this.scene.add(sk.root);
        gh = { sk, tag, name: g.name, color: g.color || '#58c4ff' };
        this.ghosts.set(g.id, gh);
      }
      // a rider we've heard nothing from for a while (STALE_MS): the tag fades and says so, so a
      // frozen rider reads as "their connection", not as someone standing still
      const lag = !!g.lagging;
      if (gh.tag && ((g.name && g.name !== gh.name) || lag !== !!gh.lag)) {
        gh.sk.root.remove(gh.tag); disposeTag(gh.tag);
        gh.name = g.name || gh.name; gh.lag = lag;
        gh.tag = nameTag(gh.name || 'Skater', g.color || '#58c4ff', lag); gh.sk.root.add(gh.tag); gh.tag.position.set(0, 2.3, 0);
      }
      if (g.look !== gh.look) { gh.look = g.look; gh.sk.setGear(lookFromIds(g.look)); if (g.air) seeThrough(gh.sk.root, g.color); }
      // a reaction or chat line over their head: pops in, fades out over the last 0.6 s
      const bb = g.bubble;
      if (bb && (!gh.bubble || gh.bubbleN !== bb.n)) {
        if (gh.bubble) { gh.sk.root.remove(gh.bubble); disposeTag(gh.bubble); }
        gh.bubble = speechBubble(bb.text, bb.react); gh.bubbleN = bb.n; gh.sk.root.add(gh.bubble);
      }
      if (gh.bubble && !bb) { gh.sk.root.remove(gh.bubble); disposeTag(gh.bubble); gh.bubble = null; gh.bubbleN = null; }
      if (gh.bubble) {
        const pop = Math.min(1, bb.age / 120), left = BUBBLE_LIFE - bb.age;
        gh.bubble.material.opacity = Math.max(0, Math.min(1, left / 600)) * pop;
        const k = 0.75 + 0.25 * pop;
        gh.bubble.scale.set(gh.bubble.userData.w * k, gh.bubble.userData.h * k, 1);
        gh.bubble.position.set(0, 2.75 + 0.15 * pop, 0);
      }
      if (g.quiet) { const far = Math.hypot(g.s.pos.x - this.camera.position.x, g.s.pos.z - this.camera.position.z) > 110; gh.sk.root.visible = !far; if (far) continue; }
      gh.sk.update({ ...g.s, time: performance.now() / 1000 }, dt, world || this.world);
    }
    for (const [id, gh] of this.ghosts) if (!seen.has(id)) { this.scene.remove(gh.sk.root); disposeFused(gh.sk.root); disposeTag(gh.tag); disposeTag(gh.bubble); this.ghosts.delete(id); }
  }
  /** Would somebody standing at (x, y, z) be in the picture? */
  inPicture(x, y, z) { const v = (this.probeAt || (this.probeAt = new THREE.Vector3())).set(x, y, z).project(this.camera); return v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.15; }
  clearGhosts() { if (this.ghosts) { for (const gh of this.ghosts.values()) { this.scene.remove(gh.sk.root); disposeFused(gh.sk.root); } this.ghosts.clear(); } }

  pulse(t) {
    for (const list of Object.values(this.gates)) for (const m of list) {
      if (!m.visible) continue;
      const k = m.userData.next ? 0.75 + 0.25 * Math.sin(t * 6) : 0.25;
      m.material.opacity = k; m.scale.setScalar(m.userData.next ? 1 + 0.05 * Math.sin(t * 6) : 0.9);
    }
  }

  // The shadow box follows the rider in whole-texel steps, so the cached level shadows stay put
  // (see shadowcache.js) and their edges never crawl as you skate.
  // where a world point lands on screen (CSS px), for tapping a rider; on = in front of the camera
  screenOf(p) {
    const v = new THREE.Vector3(p.x, p.y, p.z).project(this.camera);
    const el = this.renderer.domElement, w = el.clientWidth, h = el.clientHeight;
    return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, on: v.z > -1 && v.z < 1, n: { x: v.x, y: v.y, z: v.z } };
  }
  // a line from the eye through a point of the screen: { x, y, z, dx, dy, dz }
  rayAt(x, y) {
    const el = this.renderer.domElement, o = this.camera.position, d = new THREE.Vector3((x / el.clientWidth) * 2 - 1, 1 - (y / el.clientHeight) * 2, 0.5).unproject(this.camera).sub(o).normalize();
    return { x: o.x, y: o.y, z: o.z, dx: d.x, dy: d.y, dz: d.z };
  }
  // the riders drawn right now: id and the middle of their body (for tapping them)
  ghostSpots() {
    if (!this.ghosts) return [];
    return [...this.ghosts.entries()].filter(([id, gh]) => id[0] !== '~' && gh.sk.root.visible !== false).map(([id, gh]) => { const p = gh.sk.root.position; return { id, name: gh.name, color: gh.color, pos: { x: p.x, y: p.y + 1.0, z: p.z }, tag: { x: p.x, y: p.y + 2.3, z: p.z } }; });
  }
  followShadow(p) { this.shadeAt = p;
    const o = this.sunOffset || new THREE.Vector3(-80, 40, -30), sc = this.sun.shadow.camera;
    const step = ((sc.right - sc.left) / (this.sun.shadow.mapSize.x || 2048)) * SNAP_TEXELS;
    const q = snapShadow(p, o, step);
    this.sun.position.set(q.x + o.x, q.y + o.y, q.z + o.z);
    this.sun.target.position.set(q.x, q.y, q.z);
    if (q.key !== this.shadowKey) { this.shadowKey = q.key; this.shadowCache.slide(); }
  }

  render() {
    if (this.swap) this.tendSwap();
    if (this.townSteps && this.townSteps.length) { if (this.townDue || this.townMust > 0) do this.raiseTown(); while (this.townMust > 0 && this.townSteps.length); this.townDue = true; }
    else if (this.leafSteps) this.growLeaves(); else if (this.carsDue) this.growCars(); else if (this.lightCity()) {} else if (this.wearDue) this.layWear(); else if (this.skatedDue) this.laySkated(); else if (this.muralsDue && this.paintMurals() !== false) {/* (not waiting for its file) */} else if (this.laceDue) this.laceTrees(); else if (this.shadeDue && this.ao && this.ao.u && this.geoNow) this.giveShade(); else if (this.grassDue || this.grassSteps) this.growGrass(); else if (growSplat(this.share())) {} else if (this.landDue) this.growLand();
    if (this.shade && !this.shadeDue) this.tendShade(); this.shadeWalls();
    if (this.scene.fog) filmed(this.scene.fog.color, this.renderer.toneMappingExposure, HAZE);
    if (this.signalTick) this.signalTick(Date.now() - (this.ago || 0));      // (ago: in a replay)
    if (this.skyLive) this.updateSky();
    if (this.cranes && this.cranes.length) this.swingCranes();
    if (this.skyLit) this.skyLit.set(this.dark ? 0 : Math.min(1, WINDOW_GLOW.value / 1.4), performance.now() / 1000, this.renderer.domElement.height / 2);
    this.bakeDue();
    SKY_K.value = this.scene.environment ? ENV_SKY : 1;
    this.camera.updateMatrixWorld();      // (what is in the picture is worked out from here on)
    if (this.traffic) this.traffic.lightUp(this.camera.position, this.camera.getWorldDirection(this.lookWay || (this.lookWay = new THREE.Vector3()))); else HEADS.box.value.w = 0;
    if (!this.opening && !(this.townSteps && this.townSteps.length)) this.closeup.watch(this.L, this.camera.position, this.dressGround || (this.dressGround = (x, z) => (this.world.base ? this.world.base(x, z) : 0)), tier(this.settings, 'street'), lampAll);
    if (this.L) { if (this.cells.step(this.L) && this.leaves) this.leaves.stale(); if (this.solid) { this.cells.solid((this.solids = [...this.solids, ...this.solid])); this.solid = null; } if (this.traffic && this.traffic.close) carHandOver(MOVING, this.traffic.near(this.camera.position)); this.cells.cull(this.camera); if (!this.inView || this.inView.L !== this.L) this.inView = new InView(this.L, listed); this.inView.update(this.camera, this.cells.unseen, this.renderer.domElement.height); if (this.leaves) this.leaves.update(this.camera); if (this.grass && this.grass.ready) this.grass.update(this.camera, this.wheels, this.rung && !this.rung.bloom ? 0.6 : 1); if (this.nearCars) this.nearCars.update(this.camera); }
    if (this.snowFall && this.snowFall.visible) this.snowFall.material.uniforms.uCol.value.copy(this.scene.fog.color).multiplyScalar(1.5).addScalar(0.14);
    if (this.rainFall && this.rainFall.visible) { const q = this.rainFall.material.uniforms; q.uCol.value.copy(this.scene.fog.color).multiplyScalar(1.25).addScalar(0.09); q.uPx.value = 2.2 * Math.tan((this.camera.fov * Math.PI) / 360) / Math.max(200, this.renderer.domElement.height); }
    FOLIAGE_TIME.value = performance.now() / 1000; if (this.view) this.view.tick(FOLIAGE_TIME.value, this.scene.fog.color); if (this.trains) this.runTrains(); if (this.boats) this.runBoats(); if (this.fence) this.fence.material.uniforms.dim.value = 0.35 + 0.65 * Math.min(1, this.scene.fog.color.g * 3); WATER.box.value.w = FOLIAGE_TIME.value % 3600;
    if (this.sky) { const u = this.sky.material.uniforms; if (u.hor && u.top) { WET.hor.value.copy(u.hor.value); WET.top.value.copy(u.top.value); } u.time.value = performance.now() / 1000 + this.cloudStart(u); this.sky.position.copy(this.camera.position); this.dimSun(u); }
    this.paintShade();
    if (this.side.visible) sideLight(this.rim, this.side);
    if (this.bareLight && this.skyMore) { const h = this.hemi, r = this.rim, c = h.color, g = h.groundColor, i = h.intensity; this.probe.sh.fromArray(withPlain(this.skyMore, [c.r * i, c.g * i, c.b * i], [g.r * i, g.g * i, g.b * i], [r.color.r * r.intensity, r.color.g * r.intensity, r.color.b * r.intensity], SIDE, this.probeSum || (this.probeSum = new Float32Array(27)))); }
    if (this.people) this.people.cull(this.camera, this.cells.unseen);
    TOWN_EDGE.value = edgeFrom(this.geoNow && this.geoNow.surround ? this.geoNow.surround.R : 1310, this.camera.position.x, this.camera.position.y, this.camera.position.z);
    if (this.hills && this.hills.visible) layHills(this.hills, this.camera, this.cells.unseen);
    if (WATER.box.value.z) { this.mirrorShore(); this.tendWater(); }
    const now = performance.now(); this.glow(Math.min(0.1, (now - (this.glowAt || now)) / 1000)); this.glowAt = now; this.hearths(); this.tendStir(now);
    // everything is placed once, for the shadows and the picture alike (three would walk the tree again for each)
    this.scene.updateMatrixWorld(); this.scene.matrixWorldAutoUpdate = false;
    try {
      this.shadowCache.prepare();
      if (this.post) { try { this.sunbeams(); this.post.render(this.scene, this.camera); return; } catch (e) { this.post.dispose(); this.post = null; this.renderer.setRenderTarget(null); } }
      this.renderer.render(this.scene, this.camera);
    } finally { this.scene.matrixWorldAutoUpdate = true; }
  }
  // the light the god rays are made of (rays.js): the sky's own sun, at this hour and under these clouds
  sunbeams() {
    const u = this.sky.material.uniforms, s = this.post.sun; if (!u.sunHue) return; this.lightAir(); s.dir.copy(u.sunDir.value); s.color.copy(u.sunHue.value);
    s.k = u.airK.value > 0 ? rayLight(Math.asin(Math.max(-1, Math.min(1, s.dir.y))) * 180 / Math.PI, Math.max(0, Math.min(1, u.cloud.value - 1))) : 0;
  }
  // the same light without that pass (Low, Medium, a phone that has given it up): one soft disc with beams (glare.js)
  glow(dt) {
    const u = this.sky.material.uniforms, d = u.sunDir.value, k = this.world && this.picture.beams && u.airK.value > 0 && !(this.post && this.post.rays) ? rayLight(Math.asin(Math.max(-1, Math.min(1, d.y))) * 180 / Math.PI, Math.max(0, Math.min(1, u.cloud.value - 1))) * (1 - 0.7 * this.weather.grey) : 0;
    if (k < 0.01) { if (this.glare) this.glare.mesh.visible = false; return; }
    // (made once the place stands: not one more shader before the first picture)
    if (!this.glare) { if (this.opening || (this.townSteps && this.townSteps.length)) return; const g = this.glare = makeGlare(); g.ready = false; this.compileLate([g.mesh]).catch(() => {}).then(() => { this.scene.add(g.mesh); g.ready = true; }); }
    if (!this.glare.ready) return; const w = this.world; this.sight.look((x, z) => w.height(x, z), this.camera.position, [d.x, d.y, d.z], dt); this.glare.at(this.camera, d, u.sunHue.value, k, this.sight);
  }
  // Smoke from the chimneys (chimsmoke.js) and what holds up the cornices (brackets.js), also made once the place stands
  // the lamps under the skylights and over the decks (rooflife.js); and which roofs are drawn in full
  lightRoofs() {
    const c = this.camera.position, D = (this.L && this.L.userData) || {}; for (const P of D.roofLife || []) { const b = P.g.boundingSphere, near = b.center.distanceTo(c) < b.radius + LIFE.near; P.near = near; }
    const list = D.roofGlow; if (!list || !list.length) return; const v = this.dark ? 0 : WINDOW_GLOW.value; list[0].material.color.setScalar(Math.min(1, v / 1.4));
    for (const m of list) { const b = m.geometry.boundingSphere; m.visible = v >= LIT.least && b.center.distanceTo(c) < b.radius + LIT.far; }
  }
  // what climbs the walls (climbers.js), aerials and satellite dishes (aerials.js), fetched only now, and a few houses a frame
  putUpAerials() {
    const list = this.airDue, L = this.L; this.airDue = null; if (!list.length || !L) return; const G = this.geoNow || {}, P = this.realPlace, lat = P ? P.lat : 40;
    Promise.all([import('./aerials.js'), import('./aerialview.js'), import('./climbers.js'), import('./climberview.js'), import('./housenumbers.js'), import('./numberview.js')]).then(async ([A, V, C, W, N, M]) => {
      const south = skyVector(0, 180, P ? P.rot : 0), sky = A.toSatellites(lat, { x: south.x, z: south.z }), got = { aerials: [], dishes: [] }, green = [], plates = [], tower = (Math.abs(Math.round(lat * 50)) % 63) / 10; let t = performance.now();
      for (const [b, look, plan, air] of list) { const o = { ...air, busy: air.hung.length ? A.hangsOn(air.hung) : false, climate: G.climate || 'city', sky, tower }, c = C.climberOn(b, look, plan, o), q = A.aerialsOn(b, look, plan, c ? { ...o, busy: true } : o); if (c) green.push(c); got.aerials.push(...q.aerials); got.dishes.push(...q.dishes); const no = N.numberOn(b, look, plan, { climate: G.climate || 'city', count: !P }); if (no) plates.push(no); if (performance.now() - t > 2) { await new Promise((ok) => setTimeout(ok, 16)); if (this.L !== L) return; t = performance.now(); } }
      const v = new V.Aerials(got, sky.up, trimMaterial(), trimGeometry, tier(this.settings, 'houses')), leaves = W.climberMeshes(green), numbers = await M.numberMesh(plates, () => new Promise((ok) => setTimeout(ok, 16))), all = [v.group, ...leaves, ...(numbers ? [numbers] : [])]; for (const o of all) lampAll(o); await this.compileLate(all); if (this.L !== L) return;
      L.add(...all); this.tv = { aerials: got.aerials, dishes: got.dishes, green, plates, update: (x, z) => { if (v.update(x, z)) W.lookAt(leaves, x, z); } };
    }).catch((e) => console.warn('aerials', e));
  }
  hearths() {
    this.tendClouds(); this.tendSky(); this.tendBounce();
    if (this.skins && this.skins.length && !(this.opening || (this.townSteps && this.townSteps.length))) this.tendSkin();
    if (typeof this.wires === 'function') { if (!(this.opening || (this.townSteps && this.townSteps.length))) this.wires = this.wires(); }      // (two frames for it)
    else if (this.wires) { const W = this.wires; this.wires = null; this.hangWires(W); }
    if (!this.weaving && !this.opening && !(this.townSteps && this.townSteps.length)) this.weaveLate();
    if (this.signsLate && !(this.opening || (this.townSteps && this.townSteps.length))) { const m = this.signsLate, L = this.L; this.signsLate = null; lampAll(m); this.compileLate([m]).then(() => { if (L && this.L === L) L.add(m); }); }
    if (this.perched) this.perched.update(this.camera.position.x, this.camera.position.z);
    if (this.ledges && !(this.opening || (this.townSteps && this.townSteps.length))) {
      const L = this.L, v = new Brackets(this.ledges, trimMaterial(), tier(this.settings, 'houses')); this.ledges = null; if (!L) return; lampAll(v.mesh); this.compileLate([v.mesh]).then(() => { if (this.L === L) { L.add(v.mesh); this.brackets = v; } });
    }
    if (this.brackets) this.brackets.update(this.camera.position.x, this.camera.position.z);
    if (this.stacks && !(this.opening || (this.townSteps && this.townSteps.length))) {
      const list = fires(this.stacks, tier(this.settings, 'air')), L = this.L; this.stacks = null; if (!list.length || !L) return;
      const v = new ChimneySmoke(list, FOLIAGE_TIME); this.compileLate([v.mesh]).then(() => { if (this.L !== L) return v.dispose(); L.add(v.mesh); this.smoke = v; });
    }
    // what people have put on their roofs (rooflife.js), over their doors and under their windows (trim.js), a few houses a frame, then all of it at once
    if (this.roofsDue && !(this.opening || (this.townSteps && this.townSteps.length))) {
      const Q = this.roofsDue, L = this.L;
      for (let n = 0; Q.at < Q.list.length && n < 12; Q.at++) {
        const [b, look, plan, taken, roof] = Q.list[Q.at]; n++;
        const tile = (x, z) => { const k = `${Math.floor(x / LIFE.tile)}:${Math.floor(z / LIFE.tile)}`; if (!Q.tiles.has(k)) { Q.tiles.set(k, newTrim()); Q.far.set(k, newTrim()); } return k; };
        if (!taken) { const { x, z } = plan.ring[0], k = tile(x, z), T = Q.tiles.get(k); if (doorHood(T, plan, look, b)) doorHood(Q.far.get(k), plan, look, b); flowerBoxes(T, plan, look, b, this.world.base ? (x, z) => this.world.base(x, z) : null); continue; }
        const q = lifeOn(b, look, plan, taken, Q.reach); if (!q) continue; n += 3; taken.push({ x: q.x, z: q.z, r: Math.hypot(q.w, q.d) });
        const k = tile(q.x, q.z); drawLife(Q.tiles.get(k), q, roof); drawFar(Q.far.get(k), q, roof); if (q.lit) { const G = Q.glow || (Q.glow = new Map()); if (!G.has(k)) G.set(k, newTrim()); drawGlow(G.get(k), q, roof); }
      }
      if (Q.at >= Q.list.length) {
        this.roofsDue = null; const mat = trimMaterial(), pairs = [], all = [...Q.tiles].filter(([, T]) => T.idx.length).map(([k, T]) => {
          // (in full, and behind it the few faces it is from far off: one mesh, of which one part or the other is drawn; its shadow is always that of the full one, also in the scene of its own shadowcache.js draws it in, so what is drawn of the shadows can stay)
          const full = T.idx.length, F = Q.far.get(k), at = T.pos.length / 3; for (const n of ['pos', 'nor', 'col']) for (const v of F[n]) T[n].push(v); for (const i of F.idx) T.idx.push(i + at);
          const m = new THREE.Mesh(trimGeometry(T), mat); m.name = 'roofLife'; m.castShadow = m.receiveShadow = true; m.geometry.computeBoundingSphere(); const g = m.geometry, P = { g, near: true, set: () => { if (P.near) g.setDrawRange(0, full); else g.setDrawRange(full, F.idx.length); } }; P.set(); m.onBeforeShadow = () => g.setDrawRange(0, full); m.onBeforeRender = (_, scene) => { if (scene === this.scene) P.set(); else g.setDrawRange(0, full); }; pairs.push(P); lampAll(m); return m;
        });
        // (what shines there after dark: by day, and far off, it isn't drawn)
        const gm = Q.glow && new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }), glow = gm ? [...Q.glow.values()].map((T) => { const m = new THREE.Mesh(trimGeometry(T), gm); m.name = 'roofGlow'; m.geometry.computeBoundingSphere(); m.visible = false; return m; }) : []; all.push(...glow);
        if (L && all.length) this.compileLate(all).then(() => { if (this.L !== L) return; L.add(...all); L.userData.roofGlow = glow; L.userData.roofLife = pairs; this.lightRoofs(); if (this.shadowCache) this.shadowCache.invalidate(); });
      }
    }
    this.lightRoofs();
    if (this.airDue && !this.roofsDue && !(this.opening || (this.townSteps && this.townSteps.length))) this.putUpAerials();
    if (this.tv) this.tv.update(this.camera.position.x, this.camera.position.z);
    // the netting round the scaffolds (netting.js)
    if (this.nets && !(this.opening || (this.townSteps && this.townSteps.length))) { const L = this.L, m = netMesh(this.nets, FOLIAGE_TIME); this.nets = null; if (m && L) { lampAll(m); this.compileLate([m]).then(() => { if (this.L === L) L.add(m); }); } }
    if (this.trainsDue && !(this.opening || (this.townSteps && this.townSteps.length))) this.putOnRails();
    if (this.boatsDue && !(this.opening || this.trainsDue || (this.townSteps && this.townSteps.length))) this.putAfloat(Math.max(2, this.share() * 0.4));
    if (this.smoke) this.smoke.light(this.hemi, this.sun, this.mood);
    // louvers, fans and doors on the roofs (roofgear.js), on every piece the mesh has been cut into by then
    if (this.plainGear && !(this.opening || (this.townSteps && this.townSteps.length))) {
      this.plainGear = false; const L = this.L; if (!L) return; const o = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), gearMaterial(), 1), all = () => { const out = []; L.traverse((q) => { if (q.name === 'roofGear' && q.isMesh) out.push(q); }); return out; }, was = all()[0]; if (!was) return;
      o.setColorAt(0, new THREE.Color()); o.receiveShadow = was.receiveShadow; lampAll(o); this.compileLate([o]).then(() => { if (this.L === L) for (const q of all()) q.material = o.material; o.dispose(); });
    }
  }
  // What a device can hold at 60 (perf.js Fit): how sharp, how smooth the edges, bloom or not. null = all of it.
  setRung(r) { this.rung = r || null; this.fitPost(); if (this.softEdges) this.softEdges(); }
  // (shadows that soften with distance, penumbra.js: on High, until a device needs the time)
  softEdges() { if (this.sun) this.sun.shadow.radius = this.picture && this.picture.soft && !(this.rung && ((this.picture.pass && !this.rung.bloom) || this.rung.pr < 1)) ? -1 : 1; }      // (a device that has begun to give up sharpness gets three's own)
  // the last pass: High's glow and colours, and what brings a scene drawn at fewer pixels up to the canvas crisply
  fitPost() {
    const r = this.rung, P = this.picture || pictureOf(this.settings), want = this.pic ? this.pic.post : this.wantsPost(this.settings, P), cap = this.prCap || 1, draw = r ? Math.min(cap, r.pr) : cap;
    if (want && !this.post) { try { this.post = new Post(this.renderer); } catch (e) { this.post = null; } }
    else if (!want && this.post) { this.post.dispose(); this.post = null; }
    const pr = this.post ? (this.settings.steadyGL ? cap : Math.min(cap, draw * UPSCALE.MOST)) : draw;
    if (Math.abs(this.renderer.getPixelRatio() - pr) > 0.01) this.renderer.setPixelRatio(pr);
    if (this.post) this.tunePost(this.post, draw); if (this.swap && this.swap.post) this.tunePost(this.swap.post, draw);
  }
  tunePost(post, draw = this.renderer.getPixelRatio()) {
    const r = this.rung, P = this.picture || pictureOf(this.settings); if (this.mood && post.mood !== this.mood) post.setMood(this.mood);
    post.setSamples(Math.min(P.samples, r && r.msaa ? r.msaa : 4), !!r && r.msaa === 2);
    post.use({ scale: draw / this.renderer.getPixelRatio(), bloom: P.glow && !(r && !r.bloom), grade: P.color, rays: P.pass && P.beams && !(r && !r.bloom) });
  }

  // ground point under a screen position (for the map)
  pick(ndcX, ndcY) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const o = ray.ray.origin, d = ray.ray.direction;
    if (d.y >= -1e-4) return null;
    const t = -o.y / d.y;
    return { x: o.x + d.x * t, z: o.z + d.z * t };
  }

  project(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: v.x, y: v.y, behind: v.z > 1 };
  }

  snapshot() { this.render(); return this.renderer.domElement.toDataURL('image/jpeg', 0.92); }
}

// ---------- skater model ----------
// The skater of a line you skate behind (lineup.js): there, but not in your way. Its own nearest surface only (the
// depth goes down first), so no arm shows through a chest; and a little of its own light, in its color.
const DEEP = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true });
function seeThrough(root, color) {
  const r = root.userData.rider; if (!r) return; const c = new THREE.Color(color);
  for (const m of r.meshes) {
    if (!m.userData.deep) { m.userData.deep = new THREE.Mesh(m.geometry, DEEP); m.userData.deep.renderOrder = 6; root.add(m.userData.deep); m.renderOrder = 7; m.castShadow = false; }
    m.material.transparent = true; m.material.opacity = 0.62; m.material.depthWrite = false; if (m.material.emissive) { m.material.emissive.copy(c); m.material.emissiveIntensity = 0.3; } m.material.needsUpdate = true;
  }
}
export function nameTag(text, color, lag = false) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = 'rgba(10,12,30,.7)'; g.beginPath(); g.roundRect ? g.roundRect(4, 8, 248, 48, 24) : g.rect(4, 8, 248, 48); g.fill();
  g.fillStyle = color; g.beginPath(); g.arc(30, 32, 9, 0, Math.PI * 2); g.fill();
  if (lag) { g.fillStyle = 'rgba(10,12,30,.85)'; g.beginPath(); g.arc(30, 32, 5, 0, Math.PI * 2); g.fill(); }   // a hollow dot: no signal
  g.fillStyle = lag ? '#b8bccc' : '#fff'; g.font = '700 26px "Chakra Petch", sans-serif'; g.textBaseline = 'middle';
  g.fillText(lag ? `${text.slice(0, 11)} · lag` : text.slice(0, 16), 48, 33);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, opacity: lag ? 0.6 : 1 }));
  sp.scale.set(1.6, 0.4, 1); sp.renderOrder = 5;
  sp.userData.lag = lag;
  return sp;
}
const BUBBLE_LIFE = 4000;            // session.js BUBBLE_MS
// a speech bubble: a big emoji on its own, or a line of chat on a white card with a tail
export function speechBubble(text, react = false) {
  const cv = document.createElement('canvas');
  const g = cv.getContext('2d');
  const font = react ? '64px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif' : '700 30px Manrope, sans-serif';
  g.font = font;
  const tw = react ? 72 : Math.min(560, Math.ceil((g.measureText ? g.measureText(text).width : 0) || text.length * 16));
  const W = Math.max(96, tw + 44), H = react ? 104 : 72;
  cv.width = W; cv.height = H + 18;
  g.font = font;
  if (!react) {
    g.fillStyle = 'rgba(255,255,255,.94)';
    g.beginPath(); g.roundRect ? g.roundRect(2, 2, W - 4, H - 4, 22) : g.rect(2, 2, W - 4, H - 4); g.fill();
    g.beginPath(); g.moveTo(W / 2 - 12, H - 3); g.lineTo(W / 2, H + 14); g.lineTo(W / 2 + 12, H - 3); g.fill();
    g.fillStyle = '#0b0e1c';
  }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, W / 2, react ? H / 2 + 4 : H / 2);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  const h = react ? 0.62 : 0.42;
  sp.userData = { w: h * (cv.width / cv.height), h, text, react };
  sp.scale.set(sp.userData.w, h, 1); sp.renderOrder = 6;
  return sp;
}
function disposeTag(sp) { if (sp && sp.material) { if (sp.material.map) sp.material.map.dispose(); sp.material.dispose(); } }

// How far a rider leans into a carve (radians, + = toward the turn centre on the +yaw side):
// the angle that balances the turn's sideways pull (v·ω) against gravity, softened to half because
// knees and ankles soak up the rest, and capped at 0.32 rad (18°).
export const LEAN_MAX = 0.32;
export function leanFor(speed, yawRate) {
  const a = Math.atan2(speed * Math.max(-6, Math.min(6, yawRate)), 9.8) * 0.5;
  return Math.max(-LEAN_MAX, Math.min(LEAN_MAX, a));
}
// Ollie pop: how far the nose is up (0..1) at a given time since the pop. Snaps up in 0.06 s, then
// levels out over the next 0.26 s, eased.
export const POP_PITCH = 0.5;
export function popCurve(t) {
  if (t < 0 || t >= 0.32) return 0;
  if (t < 0.06) return t / 0.06;
  const u = (t - 0.06) / 0.26;
  return 1 - u * u * (3 - 2 * u);
}
// A flipping board turns about its own middle, FLIP_PIVOT above the wheels' contact point, and rises
// up to FLIP_LIFT toward the tucked feet at half flip.
export const FLIP_PIVOT = 0.07, FLIP_LIFT = 0.28;
// Flip board rotation progress for flip time progress p: whipped out fast, slowing into the catch.
export const FLIP_FINISH = 0.09;   // s for the board to turn the rest of the way when a flip is landed early
export function flipEase(p) { const q = Math.max(0, Math.min(1, p)); return 1 - Math.pow(1 - q, 1.8); }
// How far the feet are back on the board (0 tucked .. 1 caught): from 72% to 95% of the flip.
export function catchWeight(p) { const u = Math.max(0, Math.min(1, (p - 0.72) / 0.23)); return u * u * (3 - 2 * u); }
// The front foot's flick off the board's edge: out and back within the first 30% of the flip.
export function flickOut(p) { return p <= 0 || p >= 0.3 ? 0 : Math.sin((p / 0.3) * Math.PI); }
// Shoulders lead an air spin: 0.07 rad per rad/s of spin, at most 0.45 rad.
export function spinLeadFor(rate) { return Math.max(-0.45, Math.min(0.45, rate * 0.07)); }
function popKick(s) {
  const a = s.air;
  if (!a || !a.popped || s.grounded) return 0;
  return popCurve(a.t - (a.late || 0));
}

// The rider's drawn heading. Turning (carves up to 2.4 rad/s, air spins 6.6) passes straight through;
// a jump bigger than YAW_SNAP_RATE·dt is a snap the physics made, so the drawn rider keeps its heading
// and turns to the new one at up to YAW_SMOOTH_V rad/s, speeding up and slowing at ≤ YAW_SMOOTH_A.
// A teleport (restart, checkpoint) is a cut: no smoothing.
export const LEAN_A = 30, LEAN_V = 3;   // rad/s², rad/s: how fast the carve lean can build and settle
export const YAW_SNAP_RATE = 9, YAW_SMOOTH_K = 22, YAW_SMOOTH_A = 160, YAW_SMOOTH_V = 11;
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const isSnap = (d, dt) => Math.abs(d) > YAW_SNAP_RATE * Math.max(dt, 1 / 240) + 1e-3;
export function yawSmooth(st, s, dt) {
  const p = s.pos, moved = st.lastPos ? Math.hypot(p.x - st.lastPos.x, p.z - st.lastPos.z) : 0;
  if (st.last === null || moved > 4) { st.x = s.yaw; st.v = 0; st.last = s.yaw; st.lastPos = { x: p.x, z: p.z }; return s.yaw; }
  if (!(dt > 0)) return st.x;
  const d = wrapA(s.yaw - st.last);
  // the physics' own turning rate, fed forward (a snap isn't turning: it's caught up below)
  let rate = d / dt;
  if (isSnap(d, dt)) rate = 0;
  st.last = s.yaw; st.lastPos = { x: p.x, z: p.z };
  // gap to where the rider was a frame ago: this frame's own turning is the feed-forward above
  const err = wrapA(s.yaw - rate * dt - st.x), ae = Math.abs(err);
  const want = rate + Math.sign(err) * Math.min(YAW_SMOOTH_V, YAW_SMOOTH_K * ae, Math.sqrt(2 * YAW_SMOOTH_A * ae));
  st.v += Math.max(-YAW_SMOOTH_A * dt, Math.min(YAW_SMOOTH_A * dt, want - st.v));
  st.x = wrapA(st.x + st.v * dt);
  return st.x;
}

// The board's tilt onto the surface (its yaw is drawn by yawSmooth): the up vector follows the
// surface's with a velocity heading for min(TILT_V, TILT_K·gap, √(2·TILT_A·gap)), that velocity
// changing by ≤ TILT_A·dt as a vector, so it never reverses or starts in one frame.
export const TILT_K = 18, TILT_A = 220, TILT_V = 12, TILT_K_AIR = 8, TILT_A_AIR = 90;
export function followTilt(st, n, dt, grounded) {
  if (!st.n) { st.n = { x: n.x, y: n.y, z: n.z }; st.v = { x: 0, y: 0, z: 0 }; return st.n; }
  if (!(dt > 0)) return st.n;
  const dx = n.x - st.n.x, dy = n.y - st.n.y, dz = n.z - st.n.z, d = Math.hypot(dx, dy, dz);
  const k = grounded ? TILT_K : TILT_K_AIR, a = grounded ? TILT_A : TILT_A_AIR;
  const sp = d > 1e-9 ? Math.min(TILT_V, k * d, Math.sqrt(2 * a * d)) / d : 0;
  let ax = dx * sp - st.v.x, ay = dy * sp - st.v.y, az = dz * sp - st.v.z;
  const am = Math.hypot(ax, ay, az), lim = a * dt;
  if (am > lim) { ax *= lim / am; ay *= lim / am; az *= lim / am; }
  st.v.x += ax; st.v.y += ay; st.v.z += az;
  const x = st.n.x + st.v.x * dt, y = st.n.y + st.v.y * dt, z = st.n.z + st.v.z * dt, l = Math.hypot(x, y, z) || 1;
  st.n.x = x / l; st.n.y = y / l; st.n.z = z / l;
  return st.n;
}

// Slam board flight: thrown with you, bouncing off the ground (30% back up), then rolling out.
export const SLAM_PITCH = 1.3, WHEEL_R = 0.032, TRUCK_MAX = 0.22;
export function stepSlam(sl, dt, world, g = 12.5) {
  for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
    const h = Math.min(left, 1 / 120);
    sl.v.y -= g * h;
    sl.p.x += sl.v.x * h; sl.p.y += sl.v.y * h; sl.p.z += sl.v.z * h;
    sl.rx += sl.wx * h; sl.ry += sl.wy * h;
    const ground = world.height(sl.p.x, sl.p.z, false, sl.p.y), gy = ground + (world.skin ? world.skin.over(sl.p.x, sl.p.z, ground) : 0) + 0.03;
    if (sl.v.y > 0 && sl.p.y < gy - 0.05) sl.p.y = gy;             // thrown up a slope: never inside it
    if (sl.p.y < gy && sl.v.y <= 0) {
      sl.p.y = gy;
      if (sl.v.y < -1) { sl.v.y *= -0.3; sl.v.x *= 0.82; sl.v.z *= 0.82; sl.wx *= 0.5; sl.wy *= 0.6; }
      else {
        // rolling / sliding out: friction, and the flip spin settles wheels-down or grip-down
        sl.v.y = 0; const f = Math.exp(-0.9 * h); sl.v.x *= f; sl.v.z *= f;
        sl.wx *= Math.exp(-8 * h); sl.wy *= Math.exp(-3 * h);
        const flat = Math.round(sl.rx / Math.PI) * Math.PI; sl.rx += (flat - sl.rx) * Math.min(1, 10 * h);
      }
    }
  }
  return sl;
}

// Up direction of the board on a wallride: the wall's normal tipped back 20° toward the sky.
export const WALL_TILT = 1.22;
export function wallUp(w) { return { x: w.x * Math.sin(WALL_TILT), y: Math.cos(WALL_TILT), z: w.z * Math.sin(WALL_TILT) }; }

export const HEAD_V = 7, HEAD_A = 60;                           // rad/s, rad/s²: how fast a head turns
const HAT = { cap: 'cloth', helmet: 'hardplastic', crown: 'chrome', halo: 'plastic' };
// skin and clothes in one program: what has no piece of cloth on it takes its color from the picture of four, and lets the sun into the skin
function wearInto(sh, bends, fine) {
  if (fine) WOVEN.kit.clothInto(sh, bends); else plainInto(sh);
  sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n  float kSkinOn = kPiece < 0.5 ? step(vMapUv.x, 0.25) : 0.0; if (kSkinOn > 0.5) roughnessFactor = ${MATTER.skin[0].toFixed(2)};`).replace('#include <lights_fragment_begin>', afterSun(skin('kSkinOn')));
}
export function buildSkater(look = {}) {
  const root = new THREE.Group();
  const tilt = new THREE.Group(); root.add(tilt);
  const board = new THREE.Group(); tilt.add(board);
  const tones = new Tones(COLORS.skin); root.userData.tones = tones;                 // skin, hair, and the plain black and off-white
  const matte = new THREE.MeshStandardMaterial({ map: tones.tex, roughness: 0.84 });
  let fine = look.fine || WOVEN.on; const bends = newBends(), cloths = [], woven = (m, own = false) => { m.map = tones.tex; m.onBeforeCompile = (sh) => wearInto(sh, bends, own || fine); m.customProgramCacheKey = () => (own || fine ? 'cloth' : 'skin'); if (!own) cloths.push(m); return m; }; woven(matte);      // (one program for skin and clothes: cloth.js)
  const deckCol = look.deck || COLORS.lime;
  const deckMat = new THREE.MeshStandardMaterial({ color: deckCol, roughness: 0.5, emissive: deckCol, emissiveIntensity: 0.15 });
  const deck = new THREE.Mesh(boardGeo.deck(), [deckMat, matte, deckMat]);            // (shapes: board.js)
  deck.position.y = WOOD.Y; deck.castShadow = true; board.add(deck);
  const metal = matter('aluminum', { color: 0xb8bcc6 });
  const wheels = [], trucks = [];
  const wheelMat = matter('urethane', { color: 0xf4f1e8 });
  for (const z of [-TRUCK.Z, TRUCK.Z]) {
    const k = -Math.sign(z); for (const [geo, mat] of [[boardGeo.base(k), metal], [boardGeo.rubber(k), wheelMat]]) { const m = new THREE.Mesh(geo, mat); m.position.z = z; board.add(m); }
    // hanger + axle + wheels turn together about the kingpin when you carve
    const truck = new THREE.Group(); truck.position.set(0, 0, z); board.add(truck); trucks.push(truck);
    const hg = new THREE.Mesh(boardGeo.hanger(k), metal); hg.castShadow = true; truck.add(hg);
    for (const s of [-1, 1]) {
      const wh = new THREE.Mesh(boardGeo.wheel(), wheelMat);
      wh.position.set(s * TRUCK.WHEEL, TRUCK.AXLE, 0); truck.add(wh); wheels.push(wh);
    }
  }
  // the deck's own half-turns: a varial or a 180 shove leaves it nose-for-tail, and it stays that way
  // (it used to snap back the moment the flip ended). Feet and poses use `board`; only this spins.
  const spinG = new THREE.Group();
  while (board.children.length) spinG.add(board.children[0]);
  board.add(spinG);
  const body = new THREE.Group(); tilt.add(body);
  const hoodie = woven(matter('cloth', { color: look.hoodie || COLORS.hoodie }));
  const pants = woven(matter('denim', { color: COLORS.pants }));
  const beanie = woven(matter('knit', { color: deckCol }));
  const shoe = woven(matter('leather', { color: 0xf2f2f2 }));
  // legs are hip -> thigh -> knee -> shin, posed every frame by a two-bone solve so the feet stay
  // planted on the deck (or on the ground mid-push); the shoes are separate so they sit flat
  const THIGH = 0.4, SHIN = 0.38, ANKLE = 0.045;
  const add = (to, geo, mat, casts = true, piece = 0) => { const m = new THREE.Mesh(piece ? wornBy(geo, piece) : geo, mat); m.castShadow = casts; to.add(m); return m; };   // (shapes: rider.js)
  const legs = [];
  for (const z of [-0.1, 0.1]) {
    const hip = new THREE.Group(); hip.position.set(0, 0.86, z);
    add(hip, riderGeo.thigh(), pants, true, PIECE.thigh + legs.length);
    const knee = new THREE.Group(); knee.position.y = -THIGH; hip.add(knee);
    add(knee, riderGeo.shin(), pants, true, PIECE.shin + legs.length);
    const foot = new THREE.Group(); tilt.add(foot);
    add(foot, riderGeo.shoe(), shoe, true, PIECE.shoe); add(foot, riderGeo.sole(), matte, false);
    body.add(hip); legs.push({ hip, knee, foot, z });
  }
  const torso = new THREE.Group(); torso.position.y = 0.86; body.add(torso);
  add(body, riderGeo.seat(), pants, true, PIECE.seat).position.y = 0.86;
  add(torso, riderGeo.hoodie(), hoodie, true, PIECE.torso); add(torso, riderGeo.strings(), matte, false); add(torso, riderGeo.neck(), matte);
  // the head turns on the neck (lookYaw)
  const head = new THREE.Group(); head.position.y = 0.722; torso.add(head);
  add(head, riderGeo.skull(), matte);
  add(head, riderGeo.nose(), matte, false); const hair = add(head, riderGeo.hair(), matte); let cut = 'short', hatOn = 'beanie';
  if (look.face !== false) { add(head, riderGeo.whites(), matte, false); add(head, riderGeo.dark(), matte, false); add(head, riderGeo.brows(), matte, false); }
  const hats = {};
  for (const k of ['beanie', 'cap', 'helmet', 'crown', 'halo']) { const h = hats[k] = new THREE.Group(); h.visible = k === 'beanie'; head.add(h); add(h, riderGeo.hat(k), beanie, true, PIECE[k] || PIECE.PLAIN); if (k === 'helmet') add(h, riderGeo.straps(), matte, false); }
  // arms: shoulder -> upper arm -> elbow -> forearm -> hand, posed every frame by a spring toward a
  // target pose (riding, carving, pushing, air, flips, grinds, grabs), so they follow through and settle
  // instead of snapping. arms[0] is on the tail side, arms[1] on the nose side.
  const arms = [];
  for (const z of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(0, 0.5, z * 0.2);
    add(arm, riderGeo.upperArm(), hoodie, true, PIECE.arm + arms.length);
    const elbow = new THREE.Group(); elbow.position.y = -0.3; arm.add(elbow);
    add(elbow, riderGeo.foreArm(), hoodie, true, PIECE.fore + arms.length);
    const hand = add(elbow, riderGeo.hand(z), matte); hand.position.y = -0.31;
    arm.userData = { elbow, hand, side: z };
    torso.add(arm); arms.push(arm);
  }
  // Nothing of a body is stiff: at the knee, the elbow, the shoulder and the hip the cloth goes round the bend (fuse.js), and the back is a spine: the
  // hoodie's hem goes with the hips, which turn and lean a third as far as the chest, and what is between winds from the one to the other
  const PELVIS = 0.35, step = THREE.MathUtils.smoothstep, hips = (q) => q.identity().slerp(torso.quaternion, PELVIS), against = (q, a) => q.copy(a).invert(), qHip = new THREE.Quaternion();
  const past = (at, dir, span, turn) => ({ at, turn, w: (y) => step((y - at) * dir, -span, span) });      // (half at the joint itself)
  for (let i = 0; i < 2; i++) {
    const { hip, knee } = legs[i], A = arms[i], { elbow } = A.userData, soft = (o, list) => { o.children.find((m) => m.isMesh).userData.soft = list; };
    soft(hip, [past(-THIGH, -1, 0.1, (q) => q.copy(knee.quaternion)), past(0, 1, 0.08, (q) => against(q, hip.quaternion).multiply(hips(qHip)))]); soft(knee, [past(0, 1, 0.1, (q) => against(q, knee.quaternion))]);
    soft(A, [past(-0.3, -1, 0.075, (q) => q.copy(elbow.quaternion)), past(0, 1, 0.07, (q) => against(q, A.quaternion))]); soft(elbow, [past(0, 1, 0.075, (q) => against(q, elbow.quaternion))]);
  }
  body.children.find((m) => m.isMesh).userData.soft = [{ at: 0, turn: hips, w: (y) => step(y, -0.1, 0.02) }];
  torso.children.find((m) => m.isMesh).userData.soft = [{ at: 0, turn: (q) => against(q, torso.quaternion).multiply(hips(qHip)), w: (y) => 1 - step(y, 0.03, 0.42) }];
  // How the board sits on the rail for each grind: pitch (+ = nose down), yaw, roll, and where
  // along the deck (dz) and how far below the rail top (dy) the contact point is.
  const POSE = {
    '50-50 Grind': { dy: -0.06 }, 'Nosegrind': { pitch: 0.22, dz: -0.27, dy: -0.06 }, '5-0 Grind': { pitch: -0.22, dz: 0.27, dy: -0.06 },
    'Crooked Grind': { pitch: 0.2, yaw: 0.3, dz: -0.27, dy: -0.07 }, 'Smith Grind': { pitch: -0.18, roll: 0.35, dz: 0.27, dy: -0.12 },
    'Feeble Grind': { pitch: -0.18, roll: -0.3, dz: 0.27, dy: -0.12 }, 'Overcrook': { pitch: 0.2, yaw: 0.45, dz: -0.27, dy: -0.08 },
    'Boardslide': { dy: -0.11 }, 'Lipslide': { dy: -0.11, yaw: 0.08 }, 'Noseslide': { pitch: 0.15, dz: -0.32, dy: -0.1 },
    'Tailslide': { pitch: -0.15, dz: 0.32, dy: -0.1 }, 'Bluntslide': { pitch: -0.6, dz: 0.36, dy: -0.06 },
    'Darkslide': { roll: Math.PI, dy: -0.2 }, 'Primo Slide': { roll: Math.PI / 2, dy: -0.12 },
    'Hurricane': { pitch: -0.18, yaw: 0.5, roll: 0.2, dz: 0.27, dy: -0.08 }, 'Salad Grind': { pitch: -0.18, yaw: 0.3, dz: 0.27, dy: -0.07 },
    'Willy Grind': { pitch: -0.18, yaw: -0.3, dz: 0.27, dy: -0.07 }, 'Natas Spin': { pitch: -0.07, dy: -0.07 },
  };
  const gp = { pitch: 0, yaw: 0, roll: 0, dz: 0, dy: 0 };
  // stalls and blunts on the lip, the same way: where the board rests on the coping
  const LIP_POSE = {
    'Rock to Fakie': { pitch: 0.12, dy: -0.07 }, 'Disaster': { pitch: -0.12, dy: -0.07 }, 'Nose Stall': { pitch: 0.12, dz: -0.34, dy: -0.06 },
    'Tail Stall': { pitch: -0.12, dz: 0.34, dy: -0.06 }, 'Blunt to Fakie': { pitch: -1.05, dz: 0.134, dy: 0.234 },
  };
  // manuals and flatland (flatland.js FLAT_POSE), eased from one to the next: board pitch, roll, height and swing; the rider's
  // shift; how much each foot has left the deck and where it is instead; how far over a handstand is
  const fl = { on: 0, pitch: 0, roll: 0, y: 0, swing: 0, bx: 0, by: 0, up: 0, w: [0, 0], at: [new THREE.Vector3(), new THREE.Vector3()] }, vHold = new THREE.Vector3(), eUp = new THREE.Euler();
  function flatten(s, dt) {
    const p = s.manual && !(s.bail > 0) ? FLAT_POSE[s.manual.name] || FLAT_POSE.Manual : null;
    if (!p && fl.on < 1e-3 && fl.up < 1e-3) { if (fl.on) { for (const k of ['on', 'pitch', 'roll', 'y', 'swing', 'bx', 'by', 'up']) fl[k] = 0; fl.w[0] = fl.w[1] = 0; } return false; }
    const k = 1 - Math.exp(-11 * dt), to = (key, v) => { fl[key] += (v - fl[key]) * k; }, b = (p && p.body) || [0, 0];
    to('on', p ? 1 : 0); to('pitch', p && p.pitch ? p.pitch + (s.manual.bal || 0) * 0.1 : 0); to('roll', (p && p.roll) || 0); to('y', (p && p.y) || 0); to('swing', (p && p.swing) || 0); to('bx', b[0]); to('by', b[1]);
    fl.up += Math.max(-2.3 * dt, Math.min(2.3 * dt, (p && p.upside ? 1 : 0) - fl.up));
    for (let i = 0; i < 2; i++) { const f = p && p.feet && p.feet[i]; fl.w[i] += ((f ? 1 : 0) - fl.w[i]) * k; if (f) fl.at[i].lerp(vHold.set(f[0], f[1], f[2]), fl.w[i] < 0.1 ? 1 : k); }
    return true;
  }
  const PLANT_TUCK = { Invert: 1.5, Andrecht: 1.15, Eggplant: 1.75, 'Ho-Ho': 0.1 };
  let plantW = 0, plantN = ''; const vHand = new THREE.Vector3(), vHand2 = new THREE.Vector3();        // handplants: how far over you are, and which one
  // rider stands sideways on the board, facing +x in board space
  const up = new THREE.Vector3(0, 1, 0), qn = new THREE.Quaternion(), qy = new THREE.Quaternion(), target = new THREE.Quaternion();
  // slams: the board shoots off on its own (thrown on, bouncing, spinning, rolling out) while the
  // rider goes down toward where they were heading; both come back together when you get up
  let slam = null, slamB = 0, wheelA = 0, wheelW = 0, wallW = 0;
  const vWall = new THREE.Vector3(), qWall = new THREE.Quaternion(), Y_AX = new THREE.Vector3(0, 1, 0), wallAt = new THREE.Vector3(0, 0, 1), Y_NEG = new THREE.Vector3(0, -1, 0);
  const vSlam = new THREE.Vector3();
  let grabK = 0, grabG = grabPose('Indy');                      // grabs.js: how far into one, and which
  const bend = new Bend(); let deepW = 1;                                     // bend.js: how far the knees are bent
  let openW = 0; const OPEN = 0.42;                            // rad: how far the chest is open to the way you go
  let thud = 0, bertW = 0, coffW = 0, hipY = 0, bailT = 0, pushW = 0, windW = 0, boneW = 0, wpW = 0, towW = 0, tuckW = 0, fakieW = 0, lastYaw = null, turnR = 0;
  let deckYaw = 0, fin = null;                                // flip catch: see flipCatch below
  let headA = 0, headV = 0, lookDown = 0; const eHead = new THREE.Euler();    // the head's turn on the neck
  let walkW = 0, walkPh = 0, climbW = 0, boneBack = false;                     // on foot (walk.js): blend, gait phase
  const qCarry = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0, -Math.PI / 2)), vCarry = new THREE.Vector3(-0.3, 0.68, 0.04);
  let leanA = 0, leanV = 0, leanYaw = null, spinL = 0;
  // heading smoothing (yawSmooth): physics may set the yaw outright (landing square to the travel line,
  // locking onto a rail, a wallride, a respawn); the drawn rider turns there fast but smooth
  const yawSm = { x: 0, v: 0, last: null, lastPos: null }, yawIn = { yaw: 0, pos: null };
  const tiltSm = { n: null, v: null }, vN = new THREE.Vector3();
  const qz = new THREE.Quaternion(), FWD_Z = new THREE.Vector3(0, 0, 1), vPiv = new THREE.Vector3();
  function carveLean(s, dt, world) {
    if (leanYaw === null) leanYaw = s.yaw;
    let dy = s.yaw - leanYaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
    leanYaw = s.yaw;
    if (isSnap(dy, dt)) dy = 0;                    // a snap (landing square, onto a rail) is not turning
    const riding = s.grounded && !s.walk && !s.grind && !s.manual && !s.powerslide && !(s.bail > 0) && dt > 0;
    // signed speed along the board: rolling fakie the turn's inside is the board's other side
    const fw = Math.sin(s.yaw) * s.vel.x + Math.cos(s.yaw) * s.vel.z;
    const want = riding ? leanFor(Math.hypot(s.vel.x, s.vel.z) * (fw < 0 ? -1 : 1), dy / dt) : 0;
    if (dt > 0) {                                  // eased with capped speed and acceleration: no lean flicks
      const e = want - leanA, ae = Math.abs(e);
      leanV += Math.max(-LEAN_A * dt, Math.min(LEAN_A * dt, Math.sign(e) * Math.min(LEAN_V, 10 * ae, Math.sqrt(2 * LEAN_A * ae)) - leanV));
      leanA += leanV * dt;
    }
    // spins: shoulders wind ahead of the board, like you're leading the rotation with your head
    const spinning = !s.grounded && !s.grind && !s.lip && !(s.bail > 0) && dt > 0;
    spinL += ((spinning ? spinLeadFor(dy / dt) : 0) - spinL) * Math.min(1, dt * 12);
    return leanA;
  }
  // arm springs: [x, y, z, elbow] angle and velocity per arm; slightly under-damped for follow-through
  const armP = [[0.7, 0, 0.2, 0.5], [-0.7, 0, 0.2, 0.5]], armV = [[0, 0, 0, 0], [0, 0, 0, 0]];
  const ARM_K = 140, ARM_D = 2 * Math.sqrt(ARM_K) * 0.72;
  const NEG_Y = new THREE.Vector3(0, -1, 0), bodyInv = new THREE.Matrix4(), qa = new THREE.Quaternion();
  const vT = new THREE.Vector3(), vD = new THREE.Vector3(), vP = new THREE.Vector3(), vK = new THREE.Vector3(), vS = new THREE.Vector3();
  // aim one leg so its ankle reaches `target` (tilt space), knee bending toward `pole` (tilt space)
  function solveLeg(L, target, pole) {
    vT.copy(target).applyMatrix4(bodyInv).sub(L.hip.position);
    vP.copy(pole).transformDirection(bodyInv);
    const D = Math.min(THIGH + SHIN - 1e-3, Math.max(Math.abs(THIGH - SHIN) + 0.05, vT.length()));
    vD.copy(vT).normalize();
    const a = Math.acos(Math.min(1, Math.max(-1, (THIGH * THIGH + D * D - SHIN * SHIN) / (2 * THIGH * D))));
    vP.addScaledVector(vD, -vP.dot(vD)); if (vP.lengthSq() < 1e-6) vP.set(1, 0, 0); vP.normalize();
    vK.copy(vD).multiplyScalar(THIGH * Math.cos(a)).addScaledVector(vP, THIGH * Math.sin(a));       // knee, hip-relative
    vS.copy(vD).multiplyScalar(D).sub(vK).normalize();                                                // shin direction
    L.hip.quaternion.setFromUnitVectors(NEG_Y, vK.normalize());
    qa.copy(L.hip.quaternion).invert(); vS.applyQuaternion(qa);
    L.knee.quaternion.setFromUnitVectors(NEG_Y, vS);
  }
  // an arm put on a point (tilt space), by weight w over whatever pose it is in: the elbow bends as much as the distance
  // asks and hangs down; out of reach, the arm is straight and points at it
  function reachFor(i, at, w) {
    const A = arms[i], a = 0.3, b = 0.34; torso.updateMatrix(); vS.copy(at).applyMatrix4(bodyInv).applyMatrix4(mArm.copy(torso.matrix).invert()).sub(A.position);
    const D = Math.min(a + b - 1e-3, Math.max(0.12, vS.length())), e = Math.acos(Math.max(-1, Math.min(1, (D * D - a * a - b * b) / (2 * a * b))));
    vS.normalize(); vK.set(b * Math.sin(e), -a - b * Math.cos(e), 0).normalize(); qa.setFromUnitVectors(vK, vS);
    // (turned about its own line until the elbow is the lowest it can be)
    vP.set(0, -1, 0).applyQuaternion(qa); vP.addScaledVector(vS, -vP.dot(vS)); vD.set(0, -1, 0).addScaledVector(vS, vS.y); if (vP.lengthSq() > 1e-6 && vD.lengthSq() > 1e-6) qa.premultiply(qArm.setFromUnitVectors(vP.normalize(), vD.normalize()));
    A.quaternion.slerp(qa, w); const el = A.userData.elbow; el.rotation.z += (e - el.rotation.z) * w;
  }
  // where a hand is in the pose it has now (tilt space)
  const vReach = new THREE.Vector3();
  function handAt(i, out) { const A = arms[i], e = A.userData.elbow.rotation.z; torso.updateMatrix(); return out.set(0.34 * Math.sin(e), -0.3 - 0.34 * Math.cos(e), 0).applyQuaternion(A.quaternion).add(A.position).applyMatrix4(torso.matrix).applyMatrix4(body.matrix); }
  const mArm = new THREE.Matrix4(), qArm = new THREE.Quaternion();
  const HAND_UP = 1.36 + 0.62;          // m from the soles to a hand held straight up
  const DECK = 0.115, tips = [0, 0], footT = [new THREE.Vector3(), new THREE.Vector3()], pole = new THREE.Vector3(), tmp = new THREE.Vector3();
  const POLE_SIDE = new THREE.Vector3(1, 0.15, 0), POLE_FWD = new THREE.Vector3(0.35, 0.1, 1), poleF = new THREE.Vector3();
  const roomAt = { x: 0, z: 0 }, roomTo = { x: 0, z: 0 };
  const stand = { up: 0, x: NaN, z: NaN };
  // ---- a fall (tumble.js): the joints of the pose you fell out of go on by themselves, and the rider is posed by them
  let tum = null, tumW = 0; const tAt = { x: 0, y: 0, z: 0, yaw: 0 }, tumF = { hip: [0, 0, 0], up: [0, 0, 0], front: [0, 0, 0], across: [0, 0, 0], chest: [0, 0, 0] }, qTilt = new THREE.Quaternion(), qTum = new THREE.Quaternion(), mTilt = new THREE.Matrix4(), tj = Array.from({ length: 13 }, () => new THREE.Vector3()), tUp = new THREE.Vector3(), tFront = new THREE.Vector3(), tSide = new THREE.Vector3(), tOut = new THREE.Vector3();
  function letGo(s, world) {
    root.updateMatrixWorld(true); const at = (o) => o.getWorldPosition(new THREE.Vector3()), P = [at(legs[0].hip), at(legs[1].hip), at(arms[0]), at(arms[1]), at(head).addScaledVector(tUp.set(0, 1, 0).applyQuaternion(head.getWorldQuaternion(qTum)), 0.11), ...[0, 1].map((i) => at(arms[i].userData.elbow)), ...[0, 1].map((i) => at(arms[i].userData.hand)), ...[0, 1].map((i) => at(legs[i].knee)), ...[0, 1].map((i) => at(legs[i].foot).add(tUp.set(0, ANKLE, 0)))];
    const dx = s.pos.x - root.position.x, dz = s.pos.z - root.position.z, dy = Math.abs(s.pos.y - root.position.y) > 1 ? s.pos.y - root.position.y : 0; tumW = 1; return falls.startTumble(P.map((p) => [p.x + dx, p.y + dy, p.z + dz]), s.vel, Math.sin(s.time * 7.7), world ? s.pos.y - world.height(s.pos.x, s.pos.z, false, s.pos.y) : 0);
  }
  // what of it is under the rider's own frame (tilt), and the body by it, as far as w
  function lieDown(w) {
    falls.frameOf(tum, tumF); tilt.updateWorldMatrix(true, false); mTilt.copy(tilt.matrixWorld).invert(); qTilt.setFromRotationMatrix(mTilt); for (let i = 0; i < 13; i++) tj[i].fromArray(tum.p, i * 3).applyMatrix4(mTilt); tUp.fromArray(tumF.up).applyQuaternion(qTilt); tFront.fromArray(tumF.front).applyQuaternion(qTilt); tSide.fromArray(tumF.across).applyQuaternion(qTilt);
    qTum.setFromRotationMatrix(mArm.makeBasis(tFront, tUp, tSide)); const hipAt = vHold.set(0, 0.86, 0).applyQuaternion(body.quaternion).add(body.position).lerp(vT.addVectors(tj[0], tj[1]).multiplyScalar(0.5), w); body.quaternion.slerp(qTum, w); body.position.copy(hipAt).sub(vS.set(0, 0.86, 0).applyQuaternion(body.quaternion));
    tSide.fromArray(tumF.chest).applyQuaternion(qTilt); torso.quaternion.slerp(qz.setFromAxisAngle(Y_AX, Math.atan2(tSide.dot(tFront), tSide.dot(vD.crossVectors(tFront, tUp)))), w);
    body.updateMatrix(); torso.updateMatrix(); mTilt.multiplyMatrices(body.matrix, torso.matrix).invert(); vD.copy(tj[4]).applyMatrix4(mTilt).sub(head.position).normalize(); if (vD.y < 0.75) { const k = 0.66 / Math.max(1e-3, Math.hypot(vD.x, vD.z)); vD.set(vD.x * k, 0.75, vD.z * k).normalize(); } head.quaternion.slerp(qz.setFromUnitVectors(Y_AX, vD), w);
    for (let i = 0; i < 2; i++) {      // the arms, by their elbows
      const A = arms[i], S = vS.copy(A.position), E = vK.copy(tj[5 + i]).applyMatrix4(mTilt).sub(S).normalize(), H = vD.copy(tj[7 + i]).applyMatrix4(mTilt).sub(vT.copy(tj[5 + i]).applyMatrix4(mTilt)).normalize(), c = Math.max(-1, Math.min(1, E.dot(H))); H.addScaledVector(E, -c); if (H.lengthSq() < 1e-6) H.set(1, 0, 0).addScaledVector(E, -E.x); H.normalize();
      A.quaternion.slerp(qz.setFromRotationMatrix(mArm.makeBasis(H, vT.copy(E).negate(), vP.crossVectors(H, vT))), w); const e = A.userData.elbow.rotation; e.z += (Math.acos(c) - e.z) * w; e.x *= 1 - w; e.y *= 1 - w;
    }
  }
  function update(s, dt, world) {
    if (s.bail > 0 && !tum && !s.walk && falls) tum = letGo(s, world);
    root.position.set(s.pos.x, s.pos.y + standOn(stand, s, dt, world), s.pos.z);
    // on a rail the ground normal means nothing (a ledge edge would tip you sideways): stay upright
    // on a wall the wheels are on the face: the board stands up against it (≈70°), rider leaning in
    const n = s.wallride ? wallUp(s.wallride.w) : s.grounded && !s.grind && !s.walk ? rideNormal(world, s.pos.x, s.pos.z) : { x: 0, y: 1, z: 0 };
    // beside a wall the rider stands off it as far as the arms and the board reach (elbowroom.js)
    if (world.height) { easeRoom(roomAt, elbowRoom(world, s, n.y, roomTo), dt); root.position.x += roomAt.x; root.position.z += roomAt.z; }
    // the board tips onto the surface through a follower with capped speed and acceleration: a ramp
    // is met in one smooth motion, and a one-frame kink in the ground (a ledge edge) barely shows
    const ns = followTilt(tiltSm, n, dt, s.grounded || s.wallride);
    qn.setFromUnitVectors(up, vN.set(ns.x, ns.y, ns.z));
    // powerslide: swing the board across the travel line
    const ps = s.powerslide;
    const slideT = ps ? ps.side * (ps.save ? (ps.off ?? 0.6) * Math.max(0, 1 - ps.time / ps.auto) : 1.2) : 0;
    // heading + powerslide swing drawn through one smoother: together they never snap or outrun YAW_SMOOTH_V
    yawIn.yaw = s.yaw + slideT; yawIn.pos = s.pos;
    qy.setFromAxisAngle(up, yawSmooth(yawSm, yawIn, dt));
    target.copy(qn).multiply(qy);
    // carving: lean into the turn like the trucks make you (toeside or heelside). The lean grows with
    // speed × turn rate (the sideways pull of the turn against gravity), the deck rolls a little on
    // its trucks and the body takes the rest.
    const lw = carveLean(s, dt, world);
    if (lw) { qz.setFromAxisAngle(FWD_Z, -lw * 0.3); target.multiply(qz); }
    // speed wobble (hill.js): the trucks shake the board from side to side, more and more
    const shake = s.hill && s.grounded ? s.hill.wob : 0; if (shake > 0.05) { qz.setFromAxisAngle(up, Math.sin((s.time || 0) * 41) * 0.13 * shake); target.multiply(qz); }
    tilt.quaternion.copy(target);
    // flips
    board.rotation.set(0, 0, 0);
    // the pop: the back foot snaps the tail down and the board pivots up off it, nose high, then
    // the front foot drags it level. Pivoting about the tail keeps the tail on the ground, not through it.
    const pk = popKick(s);
    // A flip ends one of three ways: it finishes in the air (p reaches 1), you land it a bit early
    // (physics counts it from 60%), or you bail. Landed early, the board turns the rest of the way under
    // your feet in FLIP_FINISH s instead of snapping there; finished, its half-turns stay on the deck.
    if (s.flip) {
      const pr = flipEase(Math.min(1, s.flip.t / s.flip.dur)), nm = s.flip.spec.name;
      if (fin && (fin.name !== nm || pr < fin.p - 0.3)) deckYaw = (deckYaw + (fin.anim.yaw || 0) * Math.PI * 2) % (Math.PI * 2);   // a new flip right after
      fin = { anim: s.flip.spec.anim, p: pr, name: nm };
    } else if (fin) {
      if (s.bail > 0) fin = null;
      else {
        if (!fin.rate) fin.rate = Math.max(1e-3, 1 - fin.p) / FLIP_FINISH;    // whatever is left takes FLIP_FINISH
        fin.p = Math.min(1, fin.p + dt * fin.rate);
        if (fin.p >= 1) { deckYaw = (deckYaw + (fin.anim.yaw || 0) * Math.PI * 2) % (Math.PI * 2); fin = null; }
      }
    }
    spinG.rotation.y = deckYaw;
    if (fin && !s.flip) { const fa = flipAngles(fin.anim, fin.p); board.rotation.set(fa.pitch, fa.yaw, fa.roll, 'YXZ'); }
    if (s.flip) {
      // flicked hard, slowing as the feet come back down to catch it
      const p = flipEase(Math.min(1, s.flip.t / s.flip.dur));
      const fa = flipAngles(s.flip.spec.anim, p);
      board.rotation.set(fa.pitch, fa.yaw, fa.roll, 'YXZ');
      // the board turns about its own middle (the deck, 0.07 m up), not the wheels' contact point, and
      // rises to meet the tucked feet; it used to swing 0.2 m below them when upside down
      board.position.set(0, Math.sin(Math.min(1, s.flip.t / s.flip.dur) * Math.PI) * FLIP_LIFT, 0);
      board.position.add(vPiv.set(0, FLIP_PIVOT, 0)).sub(vPiv.applyEuler(board.rotation));
    } else board.position.y = 0;
    // grind pose, eased so switching grinds looks like a shift of weight, not a teleport
    const lipP = s.lip && LIP_POSE[s.lip.name], want = lipP || !s.grind ? lipP || null : POSE[s.grind.name.replace(/^Coping /, '')] || (s.grind.kind === 'slide' ? POSE.Boardslide : POSE['50-50 Grind']);
    let slope = 0;
    if (s.grind && s.grind.kind === 'straight') {
      const hv = Math.hypot(s.vel.x, s.vel.z) || 1, fw = Math.sin(s.yaw) * s.vel.x + Math.cos(s.yaw) * s.vel.z;
      slope = -Math.atan2(s.vel.y, hv) * Math.sign(fw || 1);
    }
    const ke = Math.min(1, dt * 14);
    for (const k of ['pitch', 'yaw', 'roll', 'dz', 'dy']) gp[k] += (((want && want[k]) || 0) - gp[k]) * (want ? ke : 1);
    if (s.grind || lipP) {
      board.rotation.set(gp.pitch + slope, gp.yaw, gp.roll, 'YXZ');
      board.position.set(0, gp.dy, gp.dz);
    } else if (!s.flip) board.position.set(0, 0, 0);
    if (pk && !s.grind) {
      // the end that pops: the tail (forward or fakie: in a fakie ollie the tail leads and still pops), the nose for a nollie
      const lead = s.air && s.air.nollie ? -1 : 1, th = -POP_PITCH * pk * lead, zt = -0.4 * lead;
      board.rotation.x += th;
      board.position.y += zt * Math.sin(th);
      board.position.z += zt - zt * Math.cos(th);
    }
    // hippie jump: the board is still down there, rolling
    const hip = !!(s.air && s.air.hippie && !s.grounded && !(s.bail > 0)); if (hip) { const b = s.air.board; board.rotation.set(0, 0, 0); board.position.copy(vPiv.set(b ? b.x - s.pos.x : 0, (b ? b.y : world.height(s.pos.x, s.pos.z, false, s.pos.y)) - s.pos.y, b ? b.z - s.pos.z : 0).applyQuaternion(qa.copy(tilt.quaternion).invert())); hipY = board.position.y; } else hipY = 0;
    // body: knees tuck for grabs and flips, eased so airs look caught rather than snapped
    const plant = !!(s.lip && isPlant(s.lip.name)); if (plant) plantN = s.lip.name;
    tuckW += (((s.grab ? 0.85 : plant ? PLANT_TUCK[plantN] : s.flip ? 0.5 : hip ? 0.8 : 0)) - tuckW) * Math.min(1, dt * 12);
    // holding on to a car: down low, turned to it, a hand on its bumper (put there exactly further down)
    towW += Math.max(-5 * dt, Math.min(5 * dt, (s.tow && !(s.bail > 0) ? 1 : 0) - towW)); const tw = towW * towW * (3 - 2 * towW);
    // a hand on the ground in a slide, or flat on your back on the board (lowdown.js)
    bertW += Math.max(-6 * dt, Math.min(6 * dt, (ps && ps.hand && !(s.bail > 0) ? 1 : 0) - bertW)); const bw = bertW * bertW * (3 - 2 * bertW);
    coffW += Math.max(-3.2 * dt, Math.min(3.2 * dt, (s.coffin && !(s.bail > 0) ? 1 : 0) - coffW)); const cw = coffW * coffW * (3 - 2 * coffW);
    const bent = bend.step(s, dt); deepW = Math.max(0, Math.min(1, deepW + (plant || plantW > 0.05 ? -8 : 5) * dt)); const deep = bent * deepW * (BEND.drop - BEND.grab), c = tuckW + (Math.max(bent, tuckW, 0.95 * tw, 0.9 * bw) - tuckW) * deepW;      // (upside down on a hand, the legs are where that plant has them)
    body.position.y = (s.grind ? gp.dy : (board.position.y - hipY) * 0.3) - c * BEND.grab - deep * (1 - Math.min(1, tuckW / 0.5));
    body.position.z = s.grind || lipP ? gp.dz * 0.85 : 0;
    torso.rotation.set(0, 0, -0.15 - c * 0.35);
    // push stroke (pushPhase 0..1 per 0.62 s): the body turns to face down the board, weight goes onto
    // the bent front leg, the back foot steps off beside the board, plants ahead, drives back along the
    // ground for the first 45% of the stroke, then lifts and swings forward for the next one
    // Riding fakie / switch (after a 180 the tail leads): the whole push mirrors along the board. The
    // body turns to face the way you're actually rolling, the foot on the trailing end pushes, and it
    // plants ahead and drives back toward the trailing end, not the nose.
    fakieW += ((s.switchStance ? 1 : 0) - fakieW) * Math.min(1, dt * 10);
    const mir = 1 - 2 * fakieW;                                            // +1 regular, -1 fakie
    const pushLeg = s.switchStance ? 1 : 0;
    const pp = s.grounded && !s.manual && !s.grind && !s.powerslide && s.bail <= 0 ? s.pushPhase || 0 : 0;
    pushW += Math.max(-4.5 * dt, Math.min(4.5 * dt, (pp > 0 ? 1 : 0) - pushW));
    const pw = pushW * pushW * (3 - 2 * pushW) * (1 - bailT);
    const contact = pp < 0.45, u = contact ? pp / 0.45 : (pp - 0.45) / 0.55;
    const drive = contact ? Math.sin(u * Math.PI) : 0;                    // how hard the foot is driving
    body.rotation.y = -0.55 * pw * mir;
    body.position.z += (0.17 + 0.03 * drive) * pw * mir;      // (your weight is over the front foot, or the other one could not leave the board)
    body.position.y -= (0.13 + 0.04 * drive) * pw;
    torso.rotation.x = (0.3 + 0.1 * drive) * pw * mir;
    torso.rotation.y = -0.45 * pw * mir + spinL;
    torso.rotation.z = (-0.15 - c * 0.35) * (1 - pw) - 0.08 * pw;
    // rolling, the chest opens toward where you go while the feet and hips stand across; not with a hand on the board or the lip, and not sideways on a rail
    { const sideways = s.grind && /slide|Darkslide|Primo/i.test(s.grind.name || ''), on = s.walk || s.bail > 0 || s.grab || s.lip || s.powerslide || s.wallride || sideways || s.tow || s.coffin ? 0 : (s.flip ? 0.35 : Math.min(1, Math.hypot(s.vel.x, s.vel.z) / 2)) * (1 - Math.min(1, Math.abs(spinL) / 0.3));      // (in a spin they lead it)
      openW += (on - openW) * Math.min(1, dt * 7); torso.rotation.y -= OPEN * openW * mir * (1 - pw); }
    // a grab: you fold down to the board, and it comes up to you
    if (s.grab && !(s.bail > 0)) grabG = grabPose(s.grab.name); grabK = Math.max(0, Math.min(1, grabK + (s.grab && !(s.bail > 0) ? GRAB.IN : -GRAB.OUT) * dt)); const gw = grabK * grabK * (3 - 2 * grabK);
    if (gw > 0) { const R = torso.rotation, [a, b, c] = grabG.torso; R.set(R.x + (a - R.x) * gw, R.y + (b - R.y) * gw, R.z + (c - R.z) * gw); }
    // tucked on a hill: chest down on the front knee, turned to look where you are going
    windW += ((s.tuck && s.grounded ? 1 : 0) - windW) * Math.min(1, dt * 6); if (windW > 0.01) { torso.rotation.z -= 0.62 * windW; torso.rotation.y -= 0.7 * windW * mir; }
    if (cw > 0) { torso.rotation.z += (-0.3 - torso.rotation.z) * cw; torso.rotation.y *= 1 - cw; torso.rotation.x *= 1 - cw; }
    if (bw > 0) { body.position.y -= 0.02 * bw; torso.rotation.x += 0.3 * bw * mir; }
    if (tw > 0) { body.rotation.y -= 0.62 * tw; body.position.y -= 0.14 * tw; body.position.z -= 0.1 * tw; torso.rotation.y -= 0.35 * tw; }
    // on foot: turn to face the way you walk, stand on the ground (not the deck), bob with each step
    walkW += ((s.walk ? 1 : 0) - walkW) * Math.min(1, dt * 9);
    const hvW = Math.hypot(s.vel.x, s.vel.z);
    const fwdW = s.walk ? Math.sign(s.walk.v === undefined ? 1 : s.walk.v || 1) : 1;
    if (s.walk && !s.walk.air) walkPh = (((walkPh + fwdW * hvW * dt / strideOf(Math.min(1, hvW / 4.6))) % 1) + 1) % 1;
    climbW += (((s.walk && s.walk.climb) ? 1 : 0) - climbW) * Math.min(1, dt * 8);
    const th = walkPh * Math.PI * 2, runK = Math.min(1, hvW / 4.6);
    if (walkW > 1e-3) {
      body.rotation.y += (-Math.PI / 2 - body.rotation.y) * walkW;
      // hips (0.86 up the body) ride high over each planted foot (leg almost straight, 0.80 m) and dip at
      // double support (0.75 m), when both feet are down a step apart: walkHip in walk.js
      body.position.y += (walkHip(walkPh, runK, Math.min(1, hvW / 0.3)) - 0.86 - body.position.y) * walkW;
      body.position.z *= 1 - walkW;
      torso.rotation.x *= 1 - walkW; torso.rotation.y = torso.rotation.y * (1 - walkW) + Math.sin(th) * 0.12 * Math.min(1, hvW) * walkW;
      torso.rotation.z += (-0.04 - 0.12 * runK - 0.35 * climbW - torso.rotation.z) * walkW;
    }
    // ---- head: the eyes go where you're going while the body stands across the board, and stay level when you crouch
    {
      const lk = bailT > 0 || (s.lip && plant) ? 0 : walkW > 0.5 ? 1 : Math.min(1, hvW / 1.5);
      const want = lookYaw(body.rotation.y + torso.rotation.y, mir, lk), e = want - headA;
      if (dt > 0) { headV += Math.max(-HEAD_A * dt, Math.min(HEAD_A * dt, Math.sign(e) * Math.min(HEAD_V, 12 * Math.abs(e), Math.sqrt(2 * HEAD_A * Math.abs(e))) - headV)); headA += headV * dt; }
      head.quaternion.setFromEuler(eHead.set(-torso.rotation.x * 0.7, 0, -torso.rotation.z * 0.75)).multiply(qz.setFromAxisAngle(up, headA));
      if (s.grab || s.flip) lookDown += (0.35 - lookDown) * Math.min(1, dt * 8); else lookDown *= Math.exp(-6 * dt);     // an eye on the board
      if (lookDown > 1e-3) head.rotateZ(-lookDown);
    }
    // ---- arms: pick a target pose, then let the springs carry them there ----
    if (lastYaw === null) lastYaw = s.yaw;
    let dy = s.yaw - lastYaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
    lastYaw = s.yaw;
    if (isSnap(dy, dt)) dy = 0;
    turnR += ((s.grounded && !s.grind && dt > 0 ? Math.max(-3, Math.min(3, dy / dt)) : 0) - turnR) * Math.min(1, dt * 6);
    const hv = Math.hypot(s.vel.x, s.vel.z), spd = Math.min(1, hv / 9);
    // [x: swing out along the board (tail arm +, nose arm -), y: twist, z: forward(+) / back(-), elbow bend]
    const wide = 0.46 + 0.34 * spd, T = [[wide, 0, 0.22, 0.55], [-wide, 0, 0.22, 0.55]];      // (the faster, the wider)
    const tm = Math.sin(s.time * 2.1) * 0.06 * (0.3 + spd);                  // a little life while rolling
    T[0][2] += tm; T[1][2] -= tm;
    // carving: arms counter the turn, the outside arm rides higher
    const cv = Math.max(-1, Math.min(1, turnR / 2.2));
    T[0][0] += 0.25 * cv; T[1][0] += 0.25 * cv; T[0][2] -= 0.18 * cv; T[1][2] -= 0.18 * cv;
    if (pw > 0.001) {                                                      // push: arms swing against the leg
      const sw = Math.sin(pp * Math.PI * 2) * 0.5 * pw;
      for (const t of T) { t[2] += sw; t[3] = 0.45; }
      T[0][0] += 0.15 * pw * mir; T[1][0] += 0.15 * pw * mir;
    }
    if (!s.grounded && !s.grind && !s.lip) {                               // air: up and out for balance
      const f = s.flip ? 1.4 : 1.2, fl = Math.sin(s.time * 5.5) * 0.1;
      T[0] = [f + fl, 0, 0.45, 0.4]; T[1] = [-f + fl, 0, 0.45, 0.4];
    }
    if (s.grind) {                                                         // tightrope arms, balancing
      const b = needleOf(s);
      T[0] = [1.05, 0, 0.25 + 0.9 * b, 0.3]; T[1] = [-1.05, 0, 0.25 - 0.9 * b, 0.3];
    }
    if (s.manual) { const b = s.manual.bal || 0; T[0] = [1.15 + 0.4 * b, 0, 0.3, 0.3]; T[1] = [-1.15 + 0.4 * b, 0, 0.3, 0.3]; }
    if (s.tow) T[0] = [0.95, 0, -0.35 + tm * 2, 0.45];                         // (the other arm out behind)
    if (s.tuck) { T[0] = [-0.1, 0, -0.75, 0.55]; T[1] = [0.1, 0, -0.75, 0.55]; }      // hands behind your back, out of the wind
    if (s.powerslide) { T[0] = [0.95, 0, -0.35, 0.5]; T[1] = [-0.75, 0, 0.55, 0.6]; }
    if (bw > 0.3) T[mir > 0 ? 0 : 1] = [mir > 0 ? 1.7 : -1.7, 0, 0.2, 0.25];       // (the other arm up in the air)
    if (s.lip && !plant) T[0] = [0, 0, -1.6, 0.15];
    if (plant || plantW > 0.3) {                                           // one hand on the lip, the other on the board
      const down = [0, 0, 3.05, 0.04], k = plantN === 'Andrecht' || plantN === 'Eggplant' ? 1 : 0;
      T[k] = down; T[1 - k] = plantN === 'Ho-Ho' ? [0, 0, 3.05, 0.04] : [0, 0, 0.1, 0.05];
    }
    if (s.grab) {
      T[1 - grabG.hand] = grabG.free; T[grabG.hand] = grabG.off ? [grabG.hand ? -1.5 : 1.5, 0, 0.05, 0.03] : [grabG.hand ? -0.1 : 0.1, 0, 0.5, 0.2];      // (and the other one on the board: reachFor)
    }
    if (bailT > 0) { const fl = Math.sin(s.time * 9) * 0.5; T[0] = [1.4 + fl, 0, 1.2, 0.3]; T[1] = [-1.4 - fl, 0, 1.0, 0.3]; }
    if (s.walk) {
      // arms swing against the legs; one hand carries the board by its truck; both reach up to climb
      const sw = Math.sin(th) * (0.35 + 0.55 * runK) * Math.min(1, hvW / 1.2);
      T[0] = [0.1, 0, sw, 0.35 + 0.9 * runK]; T[1] = [-0.22, 0, 0, 0.2];
      if (climbW > 0.5 || s.walk.climb) { T[0] = [0.15, 0, 2.5, 0.3]; T[1] = [-0.15, 0, 2.5, 0.3]; }
      else if (s.walk.air) { T[0] = [0.6, 0, 0.6, 0.5]; }
    }
    const h = Math.min(dt, 1 / 30);
    for (let i = 0; i < 2; i++) {
      const P = armP[i], V = armV[i];
      for (let j = 0; j < 4; j++) { V[j] += ((T[i][j] - P[j]) * ARM_K - V[j] * ARM_D) * h; P[j] += V[j] * h; }
      arms[i].rotation.set(P[0], P[1], P[2]);
      arms[i].userData.elbow.rotation.set(0, 0, Math.max(0, Math.min(2.2, P[3])));
    }
    body.rotation.x = s.grind ? needleOf(s) * 0.35 : 0;      // (you lean to the side you steer to, and so does the needle)
    const flatOn = flatten(s, dt), sway = flatOn ? fl.swing * Math.sin(s.time * SWING_RATE) : 0;
    if (flatOn && !s.grind && !s.lip && !s.wallride && !s.walk) {
      board.rotation.x += fl.pitch; board.rotation.y += sway; board.rotation.z += fl.roll; board.position.y += fl.y;
      body.position.x += fl.bx; body.position.y += fl.by; torso.rotation.y -= sway * 0.9;
    }
    // bails: the rider goes down toward where they were heading, the board flies off on its own
    bailT = s.bail > 0 ? Math.min(1, bailT + dt * 4) : Math.max(0, bailT - dt * 3);
    if (tum) { if (s.bail > 0) { tAt.x = root.position.x; tAt.y = s.pos.y; tAt.z = root.position.z; tAt.yaw = s.yaw; thud = Math.max(thud, falls.stepTumble(tum, dt, (x, z, y) => { const g = world.height(x, z, false, y); return world.skin ? g + world.skin.over(x, z, g) : g; }, tAt, falls.riseOf(s.bail))); tumW = 1; } else { tumW = bailT * bailT * (3 - 2 * bailT); if (bailT <= 0) tum = null; } }
    if (s.bail > 0 && !slam) slam = startSlam(s);
    const fd = slam ? slam.dir : 1;
    body.rotation.z = -0.35 * bailT - leanA * 0.7 * (1 - bailT);
    body.rotation.x += fd * SLAM_PITCH * bailT;
    body.position.y -= Math.abs(leanA) * 0.15 + 0.12 * bailT;
    body.position.x = 0.1 * bailT - 0.15 * bent * deepW * (1 - bailT) * (1 - walkW) * (1 - Math.min(1, tuckW / 0.5));      // (you sit back as your chest goes forward)
    body.position.z += fd * 0.45 * bailT;
    if (slam) {
      if (s.bail > 0) stepSlam(slam, dt, world);
      root.updateMatrixWorld(true);
      // the board leaves your feet at once (the rider takes a beat to go down)
      slamB = s.bail > 0 ? Math.min(1, slamB + dt * 20) : bailT * bailT;
      tilt.worldToLocal(vSlam.copy(slam.p)).multiplyScalar(slamB);
      board.position.copy(vSlam);
      board.rotation.set(slam.rx * slamB, slam.ry * slamB, 0, 'YXZ');
      if (bailT <= 0) { slam = null; slamB = 0; }
    }
    // wheels turn with the ground speed and keep spinning (slowing) in the air
    {
      const fwd = Math.sin(s.yaw) * s.vel.x + Math.cos(s.yaw) * s.vel.z;
      if ((s.grounded || s.wallride) && !s.walk && !s.grind && !(s.bail > 0) && !s.powerslide) wheelW = fwd / WHEEL_R;
      else wheelW *= Math.exp(-(s.grind || s.powerslide ? 6 : 0.6) * dt);
      wheelA = (wheelA + wheelW * dt) % (Math.PI * 2);
      for (const wh of wheels) wh.rotation.x = wheelA;
      // trucks steer: leaning the deck turns the front truck into the turn and the back one out
      const ts = Math.max(-TRUCK_MAX, Math.min(TRUCK_MAX, leanA * 0.9));
      trucks[0].rotation.y = -ts; trucks[1].rotation.y = ts;
    }
    // feet last, once the board and body are posed: on the deck over the bolts, following the board
    // (but not into a flip: they kick off and tuck), and the push foot on its stroke beside the board
    // wallride: the board stands on the wall but the rider stays much closer to upright, hips out
    // over the board and knees bent, so the body is turned back 60% of the way toward the sky
    wallW += ((s.wallride ? 1 : 0) - wallW) * Math.min(1, dt * 12);
    if (wallW > 1e-3) {
      vWall.set(0, 1, 0).applyQuaternion(qa.copy(tilt.quaternion).invert());
      qWall.setFromUnitVectors(Y_AX, vWall); qa.identity().slerp(qWall, 0.6 * wallW);
      body.quaternion.premultiply(qa);
      body.position.y -= 0.12 * wallW;
    }
    // wallplant: the back foot reaches out and stands on the wall while the rest of you comes round, leaning off it
    const wp = s.wallplant, wpT = wp ? Math.sin(Math.PI * Math.min(1, 0.25 + 0.6 * wp.t / PLANT.time)) : 0;
    wpW += Math.max(-dt * 8, Math.min(dt * 14, wpT - wpW));
    if (wp) { const c = Math.cos(s.yaw), q = Math.sin(s.yaw); wallAt.set(-wp.w.x * c + wp.w.z * q, 0, -wp.w.x * q - wp.w.z * c); }
    if (wpW > 1e-3) { qa.setFromUnitVectors(Y_AX, vWall.set(-wallAt.x * 0.38, 1, -wallAt.z * 0.38).normalize()); qWall.identity().slerp(qa, wpW); body.quaternion.premultiply(qWall); }
    if (walkW > 1e-3) {
      // the board under your arm: on its side by your hip, grip toward you, wheels out
      board.position.lerp(vCarry, walkW);
      board.quaternion.slerp(qCarry, walkW);
      if (climbW > 0.01) board.position.y += 0.35 * climbW;
    }
    const upK = Math.max(0, (fl.up - 0.3) / 0.7), upW = flatOn ? upK * upK * (3 - 2 * upK) : 0;
    if (flatOn && fl.up > 1e-3) {
      // a handstand: bend down till your hands are on the deck, then kick up over your own toes, about the hips, till your
      // arms are straight between the deck and your shoulders
      const bend = Math.sin(Math.PI * Math.min(1, fl.up / 0.72)); torso.rotation.z -= 1.15 * bend; body.position.y -= 0.2 * bend * (1 - upW);
      const a = -Math.PI * upW + (s.manual ? (s.manual.bal || 0) * 0.16 * upW : 0), hipAt = body.position.y + 0.86 + (0.115 + HAND_UP - 0.86 - body.position.y - 0.86) * upW;
      body.quaternion.slerp(qa.identity(), upW).multiply(qz.setFromEuler(eUp.set(0, 0, a)));
      body.position.set(body.position.x * (1 - upW), hipAt, body.position.z * (1 - upW)).sub(vHold.set(0, 0.86, 0).applyQuaternion(body.quaternion));
    }
    if (bw > 0) body.quaternion.premultiply(qz.setFromEuler(eUp.set(0.74 * bw * mir, 0, 0)));
    if (cw > 0) {
      // feet first, flat on your back: the way up your body goes back along the board, and your front looks at the sky
      qa.setFromRotationMatrix(mArm.makeBasis(vT.set(0, 1, 0), vD.set(0, 0, -mir), vP.set(-mir, 0, 0))); body.quaternion.slerp(qa, cw);
      vHold.set(0, DECK + 0.13 + 0.5 * Math.sin(Math.PI * cw) * 0.5, 0.06 * mir); const hipAt = vK.set(0, 0.86, 0).add(body.position).lerp(vHold, cw); body.position.copy(hipAt).sub(vS.set(0, 0.86, 0).applyQuaternion(body.quaternion));
    }
    if (gw > 0) {
      const G = grabG, [hx, hy, hz] = G.hip, B = body.position; B.x += (hx - B.x) * gw; B.y += (hy - 0.86 - B.y) * gw; B.z += (hz - B.z) * gw; qz.setFromEuler(eUp.set(...G.turn));
      if (G.hold) { board.position.lerp(vHold.set(...G.hold), gw); board.quaternion.slerp(qz, gw); } else { const k = 1 + 0.06 * Math.sin(s.time * 3.1); board.position.addScaledVector(vHold.set(...G.board), gw); board.quaternion.multiply(qa.identity().slerp(qz, gw * k)); }
    }
    if (tum) lieDown(tumW);
    board.updateMatrix(); body.updateMatrix(); bodyInv.copy(body.matrix).invert();
    if (gw > 0) {      // (the hand goes there along a line of its own, out round your hip: turned straight from one pose to the other, an arm that ends behind you went through you in a frame)
      const w = grabG.hold ? Math.max(0, gw * 2.4 - 1.4) : gw, to = vHold.set(...grabG.at).applyMatrix4(board.matrix); if (w < 1) { const h = handAt(grabG.hand, vReach), out = (grabG.hand ? -1 : 1) * 0.22 * Math.sin(Math.PI * w); to.lerp(h, 1 - w); to.z += out; }
      reachFor(grabG.hand, to, w);
    }
    if (bw > 0) reachFor(mir > 0 ? 1 : 0, vT.set(0.2 * (ps ? ps.side : 1), 0.04, 0.84 * mir), bw);
    if (cw > 0) for (let i = 0; i < 2; i++) reachFor(i, vT.set((i ? 0.11 : -0.11) * mir, DECK + 0.36 + i * 0.05, -0.3 * mir), cw);       // arms crossed on your chest, like it says
    if (flatOn && fl.up > 1e-3) for (let i = 0; i < 2; i++) reachFor(i, vHold.set(0.03, DECK + 0.03, i ? 0.24 : -0.24).applyMatrix4(board.matrix), Math.min(1, fl.up * 3.5));
    if (tw > 0) reachFor(1, vT.set(0, TOW.high, TOW.reach), tw);
    // a hand up for somebody going by (highfive.js), by whichever arm is nearer to them
    else if (s.five) { root.updateWorldMatrix(false, false); tilt.updateMatrix(); vT.copy(s.five.at).applyMatrix4(mArm.copy(root.matrixWorld).multiply(tilt.matrix).invert()); reachFor(vT.z >= 0 ? 1 : 0, vT, s.five.w); }
    const pushing = pw > 0.001;
    for (let i = 0; i < 2; i++) {
      const L = legs[i], f = footT[i];
      if (s.flip) {
        // feet leave the board for the flip: the front foot flicks off the toe (kickflips) or heel
        // (heelflips) edge, both tuck up, then they come back down onto the bolts to catch it
        const pr = Math.min(1, s.flip.t / s.flip.dur), an = s.flip.spec.anim;
        f.set(0, DECK + 0.1 + board.position.y, L.z * 2.1 + board.position.z);
        if (i === 1 && an.roll) { const k = flickOut(pr); f.x += Math.sign(an.roll) * 0.2 * k; f.y += 0.06 * k; }
        const w = catchWeight(pr);
        if (w > 0) f.lerp(tmp.set(0, DECK, L.z * 2.1).applyMatrix4(board.matrix), w);
      } else if (hip) { f.set(0.03, DECK + 0.16 * Math.min(1, -hipY / 0.35), L.z * 1.7); f.y = Math.max(f.y, DECK + board.position.y); }
      else { f.set(0, DECK, L.z * 2.1); if (!(tum && s.bail <= 0)) f.applyMatrix4(board.matrix); }      // (getting up, you step to where the board comes to)
      if (flatOn && !s.flip) {
        if (fl.w[i] > 1e-3) f.lerp(fl.at[i], fl.w[i]);
        if (upW > 1e-3) f.lerp(tmp.set(i ? 0.16 : -0.02, 0.1, L.z * 1.7).applyMatrix4(body.matrix), Math.min(1, upW * 3));     // (up there with you, one a little ahead of the other)
      }
      if (gw > 0 && grabG.off) f.lerp(tmp.set(grabG.off[0], grabG.off[1], (i ? 1 : -1) * grabG.off[2]).applyMatrix4(body.matrix), gw);      // (legs straight down, the board is in your hand)
      if (cw > 0) f.lerp(tmp.set(i ? 0.05 : -0.05, DECK + 0.1 + (i ? 0.07 : 0), 0.8 * mir), cw);              // legs out in front, one over the other
      if (tum) f.lerp(tmp.set(tj[11 + i].x, tj[11 + i].y - ANKLE, tj[11 + i].z), tumW); else if (bailT > 0) { tmp.set(0.2, 0.1, L.z * 2).applyMatrix4(body.matrix); f.lerp(tmp, bailT); }
      f.y += ANKLE;
    }
    if (pushing) {
      // plant ahead (in the direction you roll), drive back, swing forward: mirrored when riding fakie
      const fz = contact ? 0.24 - 0.62 * u : -0.38 + 0.62 * (u * u * (3 - 2 * u));
      const fy = contact ? 0.005 : Math.sin(u * Math.PI) * 0.16;
      footT[pushLeg].lerp(tmp.set(0.22, fy + ANKLE, pushLeg ? -fz : fz), pw);
    }
    // foot jumps: boneless and no comply off the front foot, fastplant off the back one: the foot steps off the heel side and plants on the ground while you load, then
    // comes back up onto the board as you jump off it
    const boneT = hip || s.bone === 'l' || s.bone === 'r' ? 0 : s.bone && s.grounded ? 1 : s.air && s.air.boneless && !s.grounded ? Math.max(0, 1 - s.air.t / 0.16) : 0;
    boneW += Math.max(-dt * 9, Math.min(dt * 9, boneT - boneW));
    if (s.bone) boneBack = s.bone === 'd'; const boneLeg = boneBack ? pushLeg : 1 - pushLeg;
    if (boneW > 1e-3) footT[boneLeg].lerp(tmp.set(-0.27, ANKLE + 0.005 - (s.grounded ? 0 : 0.2), legs[boneLeg].z * 2.6), boneW);
    if (wpW > 1e-3) { footT[pushLeg].lerp(tmp.set(wallAt.x * 0.42, DECK + 0.42, wallAt.z * 0.42), wpW); body.position.y -= 0.06 * wpW; }
    if (walkW > 1e-3) {
      // gait (walk.js gaitFoot): planted feet move back at your speed, swinging feet lift with the knee
      // bent and plant ahead; feet a little under the hips. Climbing: knees come up high in turn.
      const k = Math.min(1, hvW / 0.3);
      for (let i = 0; i < 2; i++) {
        const gf = gaitFoot(walkPh, i, runK), ft = footTip(gf);
        tips[i] = ft.tip * k * (1 - climbW);
        const climbLift = climbW * Math.max(0, Math.sin((walkPh + i * 0.5) * Math.PI * 2)) * 0.45;
        tmp.set(-Math.sign(legs[i].z || (i ? 1 : -1)) * 0.1, ANKLE + (gf.lift + ft.heel * (1 - climbW)) * k + climbLift + (s.walk && s.walk.air ? 0.12 : 0), gf.z * k * fwdW + climbW * 0.15);
        footT[i].lerp(tmp, walkW);
      }
    }
    const onBoard = !s.flip && !hip && bailT < 0.01 && walkW < 0.5;
    for (let i = 0; i < 2; i++) {
      const L = legs[i], back = i === pushLeg;
      poleF.copy(POLE_FWD); poleF.z *= mir;
      pole.copy(POLE_SIDE).lerp(poleF, pw * (back ? 1 : 0.6));
      if (gw > 0) pole.lerp(poleF.set(grabG.knees[0], grabG.knees[1], (i ? 1 : -1) * grabG.knees[2]), gw);
      if (walkW > 1e-3) pole.lerp(poleF.set(0, 0.1, 1), walkW);           // on foot the knees bend the way you face, walking backward too
      if (tum) pole.lerp(poleF.copy(tj[9 + i]).addScaledVector(tj[i], -0.5).addScaledVector(tj[11 + i], -0.5).addScaledVector(tFront, 0.03).normalize(), tumW);
      solveLeg(L, footT[i], pole);
      L.foot.position.copy(footT[i]); L.foot.position.y -= ANKLE;
      // shoes sit across the board; while pushing both turn to point down it, the push foot's toe dips as it swings
      const toe = back && pushing && !contact ? -0.3 * Math.sin(u * Math.PI) : 0;
      L.foot.rotation.set(0, Math.PI / 2 * (1 - mir * pw * (back ? 0.9 : 0.7)) * (1 - walkW), 0, 'YXZ');
      qa.setFromEuler(L.foot.rotation);
      if (cw > 0.01) qa.slerp(qz.setFromEuler(eUp.set(-1.35 * mir, mir > 0 ? 0 : Math.PI, 0)), cw);              // toes up
      if (upW > 1e-3) qa.premultiply(qz.identity().slerp(body.quaternion, Math.min(1, upW * 2.5)));
      else if (gw > 0.5 && grabG.off) { /* nothing under them */ }
      else if (flatOn && fl.w[i] > 0.5) { /* off the deck: the sole stays level */ }
      else if (onBoard && !(back && (pushing || wpW > 0.4)) && !(i === boneLeg && boneW > 0.5)) qa.premultiply(board.quaternion);
      if (back && wpW > 0.4) qa.setFromUnitVectors(Y_NEG, wallAt);        // sole flat on the wall
      if (tum) {      // (the sole goes with the shin; lying on your front the toes point back)
        const Y = vS.subVectors(tj[9 + i], tj[11 + i]).normalize(); const level = step(Y.y, 0.2, 0.65); Y.lerp(Y_AX, level).normalize(); const dn = Math.max(0, Math.min(1, -tumF.front[1])) * 0.85, Z = vD.copy(tFront).multiplyScalar(1 - dn).addScaledVector(Y, -dn - 0.15); Z.addScaledVector(Y, -Z.dot(Y) * level).normalize(); Y.addScaledVector(Z, -Y.dot(Z)).normalize();
        vT.copy(L.hip.position).applyMatrix4(body.matrix); const far = footT[i].distanceTo(vT); if (far > THIGH + SHIN) footT[i].lerp(vT, 1 - (THIGH + SHIN) / far);      // (a shoe stays on its leg)
        L.foot.position.copy(footT[i]); L.foot.position.y -= ANKLE; qa.slerp(qz.setFromRotationMatrix(mArm.makeBasis(vP.crossVectors(Y, Z), Y, Z)), tumW); L.foot.position.lerp(vT.set(0, -ANKLE, 0).applyQuaternion(qa).add(footT[i]), tumW);
      }
      L.foot.quaternion.copy(qa);
      if (toe) L.foot.rotateX(toe);
      if (walkW > 1e-3) L.foot.rotateX(tips[i] * walkW);
    }
    // handplants: over you go, about the board's own line, and the hand stays where it was put. The whole rider is
    // moved so that the planted hand (both, for a ho-ho) is on the coping
    if (dt > 0) plantW += Math.max(-2.4 * dt, Math.min(2.4 * dt, (plant ? 1 : 0) - plantW));
    tilt.position.set(0, 0, 0);
    if (plantW > 1e-3) {
      const w = plantW * plantW * (3 - 2 * plantW), back = plantN === 'Eggplant' ? -1 : 1;
      tilt.quaternion.multiply(qz.setFromAxisAngle(FWD_Z, back * (Math.PI + 0.22) * w)); root.updateMatrixWorld(true);
      const k = plantN === 'Andrecht' || plantN === 'Eggplant' ? 1 : 0; arms[k].userData.hand.getWorldPosition(vHand);
      if (plantN === 'Ho-Ho') vHand.add(arms[1].userData.hand.getWorldPosition(vHand2)).multiplyScalar(0.5);
      tilt.position.copy(root.worldToLocal(vHand)).multiplyScalar(-w); tilt.position.y += 0.04 * w + 0.22 * Math.sin(Math.PI * w);
    }
    void forward;
  }
  const bottomMat = matter('lacquer', { color: deckCol });
  deck.material = [deckMat, matte, bottomMat];
  // gear from progress.js: { deck, wheels, hoodie, pants, hat, shoes } each { color, glow?, pattern? }
  const paint = (m, g, glow = true) => { m.color.set(g.color); if (m.emissive) { m.emissive.set(g.color); m.emissiveIntensity = glow ? (g.glow || 0) + (m === deckMat ? 0.15 : 0) : 0; } };
  function setGear(look) {
    if (look.deck) {
      paint(deckMat, look.deck);
      bottomMat.map = deckFace(look.deck); bottomMat.color.set(bottomMat.map ? 0xffffff : look.deck.color);
      bottomMat.emissive.set(look.deck.color); bottomMat.emissiveIntensity = look.deck.glow || 0;
      bottomMat.needsUpdate = true;
    }
    if (look.wheels) paint(wheelMat, look.wheels);
    for (const [m, k] of [[hoodie, 'hoodie'], [pants, 'pants'], [shoe, 'shoes']]) if (look[k]) paint(m, look[k]);
    if (look.skin || look.dye) tones.set({ skin: look.skin && look.skin.color, hair: look.dye && look.dye.color });
    if (look.hair) cut = look.hair.cut;
    if (look.hat) {
      const kind = hatOn = hatKind(look.hat); for (const k in hats) hats[k].visible = k === kind;
      [beanie.roughness, beanie.metalness] = MATTER[HAT[kind] || 'knit'];
      const c = look.hat.color === 'deck' ? (look.deck ? look.deck.color : deckCol) : look.hat.color;
      if (c) { beanie.color.set(c); beanie.emissive.set(c); beanie.emissiveIntensity = look.hat.glow || 0; }
    }
    if (look.hair || look.hat) { hair.visible = cut !== 'none'; if (hair.visible) hair.geometry = riderGeo.hair(cut, hatOn); }     // flat under a hat
  }
  function startSlam(s) {
    root.position.set(s.pos.x, s.pos.y + stand.up, s.pos.z); root.updateMatrixWorld(true);
    const p = board.getWorldPosition(new THREE.Vector3());
    const hv = Math.hypot(s.vel.x, s.vel.z), fw = Math.sin(s.yaw) * s.vel.x + Math.cos(s.yaw) * s.vel.z;
    // the board keeps going (a bit faster than you: your feet kicked it), up off the ground, spinning
    const k = 1.3, side = Math.sin(s.time * 12.9898) > 0 ? 1 : -1;
    return {
      p, v: new THREE.Vector3(s.vel.x * k, Math.max(1.6, Math.abs(s.vel.y) * 0.3 + 1.5 + hv * 0.15), s.vel.z * k),
      rx: 0, ry: 0, wx: side * (2 + hv * 0.7), wy: -side * (3 + hv * 0.5), dir: fw < -0.2 ? -1 : 1,
    };
  }
  root.userData.drape = () => { if (fine) WOVEN.kit.drape(bends, { torso, legs, arms }); };
  Object.assign(root.userData, { weave() { if (!fine) { fine = true; for (const m of cloths) m.needsUpdate = true; } }, trial: () => woven(matter('cloth', { color: 0xffffff }), true) });      // (trial: a material of the kind it will have, to build its program with)
  root.updateMatrixWorld = function (force) { THREE.Object3D.prototype.updateMatrixWorld.call(this, force); if (this.visible) this.userData.drape(); };
  return { root, update, setGear, slamState: () => slam, fallen: () => tum, takeThud: () => { const k = thud; thud = 0; return k; }, yawState: () => yawSm, parts: { tilt, board, body, torso, head, hair, legs, arms, wheels, trucks }, matte, setColor(c) { deckMat.color.set(c); deckMat.emissive.set(c); beanie.color.set(c); } };
}

// a friend's outfit from the gear ids they share (unknown ids are ignored; nothing else is read)
function lookFromIds(str) {
  const out = {};
  for (const id of String(str || '').split(',').slice(0, 12)) { const g = gearById(id.trim()); if (g && !out[g.slot]) out[g.slot] = g; }
  return out;
}

// a little canvas texture for the underside of special decks
// ---- buildings: facade.js (walls, windows, looks) and trim.js (what stands out from them) ----
export { buildingLook, facadeRhythm, facadeMaterial, glassShare, WINDOW_GLOW, FACADE_FAR_PX, FACADE_AVG_BRIGHT, FACADE_AVG_ON };
// what is painted on something: it multiplies what is there, and fades out of the way in the haze
let muralSheet = null, wearSheet = null;
const PRIMER = new THREE.Color(0.92, 0.91, 0.88);
function onWhat(mat, pull = -2) {
  Object.assign(mat, { transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: pull, polygonOffsetUnits: pull });
  mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG
    #ifdef FOG_EXP2
      float kF = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      float kF = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0), kF);
  #endif`); };
  mat.customProgramCacheKey = () => 'onwhat'; return mat;
}
function wallMesh(W, mat) {
  if (!W.pos.length) return null;
  return new THREE.Mesh(wallGeometry(W), mat);
}
function trimGeometry(T) {
  const g = new THREE.BufferGeometry(), N = cells(T.nor), n = T.pos.length / 3, nor = new Int8Array(n * 4);
  for (let i = 0, j = 0; j < nor.length; i += 3, j += 4) for (let c = 0; c < 3; c++) nor[j + c] = Math.round(Math.max(-1, Math.min(1, N[i + c])) * 127);
  g.setAttribute('position', new THREE.BufferAttribute(packed(T.pos, Float32Array), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  g.setAttribute('color', new THREE.BufferAttribute(packed(T.col, Float32Array), 3));
  g.setIndex(new THREE.BufferAttribute(corners(T.idx, n), 1));
  return g;
}
// the same, where a color over 2 is a lamp's: that much less, and after dark it shines (dressview.js LIT)
const litTrim = () => {
  const m = trimMaterial(); m.customProgramCacheKey = () => 'littrim';
  m.onBeforeCompile = (sh) => { sh.uniforms.uGlow = WINDOW_GLOW; sh.fragmentShader = 'uniform float uGlow;\n' + sh.fragmentShader.replace('#include <color_fragment>', 'float kLamp = step(1.5, vColor.r); diffuseColor.rgb *= vColor.rgb - 2.0 * kLamp;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * kLamp * (0.06 + 0.3 * uGlow);'); };
  return m;
};
const trimMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
// a flat roof's own colour where there is no photo of it: tar, gravel, pale membrane, old red
// a bare concrete floor, into the trim (seen from below too)
export function pushSlab(T, ring, y, c = [0.36, 0.35, 0.33], down = false) {       // down: a ceiling
  const o = T.pos.length / 3; for (const p of ring) { T.pos.push(p.x, y, p.z); T.nor.push(0, down ? -1 : 1, 0); T.col.push(...c); }
  // (each triangle the way round that faces up: the other way it is lit as the side that faces down, and the floor is black)
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(ring.map((p) => new THREE.Vector2(p.x, p.z)), [])) { const [a, b, d] = [ring[i], ring[j], ring[k]], up = (b.z - a.z) * (d.x - a.x) - (b.x - a.x) * (d.z - a.z) >= 0 !== down; T.idx.push(o + i, o + (up ? j : k), o + (up ? k : j)); }
}
const ROOF_COLS = [[0.10, 0.10, 0.105], [0.22, 0.21, 0.19], [0.42, 0.41, 0.38], [0.16, 0.155, 0.15], [0.30, 0.27, 0.23], [0.52, 0.52, 0.50], [0.20, 0.10, 0.08]];
function pushRoofTris(roofs, tris, uvOf, col, lay) {
  for (const [a, b, c] of tris) {
    const up = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z) >= 0;       // sloped and flat faces point up
    let o = more(roofs.pos, 9), t = more(roofs.uv, 6); more(roofs.col, 9); more(roofs.lay, 9); const P = cells(roofs.pos), U = cells(roofs.uv), C = cells(roofs.col), L = cells(roofs.lay);
    for (let i = 0; i < 3; i++, o += 3) { const p = i ? ((i === 1) === up ? b : c) : a, u = uvOf(p.x, p.z); P[o] = p.x; P[o + 1] = p.y; P[o + 2] = p.z; U[t++] = u[0]; U[t++] = u[1]; for (let j = 0; j < 3; j++) { C[o + j] = col[j]; L[o + j] = lay[j]; } }
  }
}
function pushFlat(roofs, ring, y, uvOf, col) {
  const tris = THREE.ShapeUtils.triangulateShape(ring.map((p) => new THREE.Vector2(p.x, p.z)), []);
  pushRoofTris(roofs, tris.map((t) => t.map((k) => ({ x: ring[k].x, y, z: ring[k].z }))), uvOf, col, layOf(ring));
}
function roofGeometry(roofs) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(packed(roofs.pos, Float32Array), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(packed(roofs.uv, Float32Array), 2));
  g.setAttribute('color', new THREE.BufferAttribute(packed(roofs.col, Float32Array), 3));
  g.setAttribute('aLay', new THREE.BufferAttribute(packed(roofs.lay, Float32Array), 3));
  g.computeVertexNormals();
  return g;
}

