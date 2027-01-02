// Turns real-world data into a playable level: frame, footprint, terrain, LiDAR, mapped features, buildings.
import { ARCH, cutArchways, goesThrough, raisedCeiling, restRaised } from './archways.js';
import { SITE, isSite } from './buildsite.js';
import { OPEN, buried, columnsUnder, openRoof, raisedBy, roofCeiling, settleRoofs } from './openroofs.js';
import { plainHouses } from './outlines.js';
import { climateOf, guessHeight } from './region.js';
import { diamondsOf, infieldOf } from './diamonds.js';
import { pitchesOf, courtThings, playThings, courtFloor, fencesOf } from './pitches.js';
import { lotsOf, lanesOf, baysOf, carsIn, cornersOf } from './carparks.js';
import { builtOf } from './built.js';
import { onSquare, squaresFromTiles } from './squares.js';
import { fetchSurroundTiles, warmTiles, surroundFrom, roadsFromTiles, greensFromTiles, beachesFromTiles } from './surround.js';
import { makeFrame, minAreaRect, inscribedRect, polyArea, pointInPoly, poured, hashStr, centroid } from './geo.js';
import { World, polyFeature, surfaceFeature, featureHeight, ledgeRails } from './world.js';
import { buildPark, classifyTags, equipmentFromTags } from './parkgen.js';
import { HEIGHTS } from './hills.js';
import { outOfTheHill } from './hillside.js';
import { onPodiums } from './podium.js';
import { ringOf, findPark, parkPlace, loadAround, startAround, loadTerrain, loadLand, loadLidar, loadImagery, loadImageryQuick, imageryTilesNear, quickTilesNear, terrainTilesNear, prefetch, imageryUrl, netPolicy } from './geodata.js';
import { loadPhoto, photoMeta } from './bakedphoto.js';
import { loadBaked, within } from './baked.js';
import { housesMissing, roomFor } from './footprints.js';
import { MORE, isMore, moreHouses } from './morehouses.js';
import { backHere } from './backstreets.js';
import { GRADE, levelStreets } from './streetgrade.js';
import { buildStreets, openStairs, realHalfWidth, roadHalfWidth, SIDEWALK_W, stairWidth } from './streets.js';
import { dryAt, lawnsAt, layLawns } from './treelawn.js';
import { openSpot } from './openspot.js';
import { hullOf, undercroft } from './undercroft.js';
import { LANDMARK, footing, standsIn, shapeOf, structureOf } from './structures.js';
import { outlineOf } from './arena.js';
import { buildBridges, bridgeKind, thinPiers, treeInDeck } from './bridges.js';
import { railKind, railLines, trackCount, TRACK_GAP } from './rails.js';
import { speciesOf, treeHeight, treeCrown, treeGirth, treeHash, crownRadius } from './species.js';
import { habitOf } from './habits.js';
import { footpaths } from './paths.js';
import { waterFromTiles, waterField, floodWorld } from './water.js';
import { KIT, dressStreets, dressSolids, streetNear, treeStops } from './dressing.js';
import { frontYards } from './gardens.js';
import { backYards } from './backyards.js';
import { parkside } from './parkside.js';
import { chooseWorks, worksPosts, worksAt, worksSolids, worksCeiling } from './works.js';
import { chooseMurals } from './murals.js';
import { giveShops, shopsFromTiles } from './shops.js';
import { streetSigns, wallsOf } from './streetsigns.js';
import { LANTERNS, wallLamps } from './walllamps.js';
import { headOf } from './dynamo.js';
import { stopsOf } from './tomare.js';
import { stopsFromTiles, inBay } from './bus.js';
import { searchTrees, pixelReader, makeBlocker } from './canopy.js';
import { drivesLeft } from './drive.js';
import { crossingsOf, gatesOf, keepsLeft, trainsAt, waitsOf } from './trainlines.js';
import { findStart, goodStart } from './startspot.js';
import { groundOf, roomRound, toneOf, tracedAt } from './traced.js';
import { styleAt } from './plaza.js';
import { mixAt } from './carkinds.js';
import { nearWay } from './townways.js';
import { settleTrees, CURB_OFF } from './treeroom.js';
import { besideCuts } from './curbroom.js';
import { junctions, streetLamps, treeBy, parkedCars, standing, carHere, carFootprint, trafficControl, cornerFurniture, parkFloods } from './streetscape.js';

const BEACH_R = 260;      // m: sand as far as this (beach.js)
export const RADIUS = 400;          // metres of the real world around the park that you can roam
export const RADIUS_LITE = 260;     // phones: a smaller neighbourhood keeps memory and build time down
export const PIN_SLACK = 80;        // m between an indexed park's pin (its bounding-box centre) and its outline's centroid

const QUALITY = {
  lidar: { label: 'LiDAR scan', blurb: 'Ground shape measured by airborne LiDAR' },
  mapped: { label: 'Mapped', blurb: 'Features placed from OpenStreetMap data' },
  generated: { label: 'Improvised', blurb: 'Real footprint, layout invented for fun' },
};
export { QUALITY };

export { climateOf };
// Road paint differs by region: North America marks two-way centre lines in yellow.
export function regionOf(lat, lon) { return lat > 14 && lon > -170 && lon < -50 ? 'na' : 'world'; }

// What a building is, from its OSM tags, for how its walls look. House-sized 'yes' buildings stay 'yes'
// and are drawn by height.
export function buildingKind(t) {
  const b = t.building || 'yes', a = t.amenity || '', sh = t.shop;
  if (/^(industrial|warehouse|factory|manufacture|storage_tank|hangar|service|garages|transportation|depot)$/.test(b) || t.industrial) return 'industrial';
  if (/^(retail|commercial|supermarket|kiosk|shop)$/.test(b) || sh || /^(restaurant|cafe|fast_food|bar|pub|bank|pharmacy)$/.test(a)) return 'shop';
  if (/^(office|government)$/.test(b) || t.office) return 'office';
  if (/^(school|university|college|church|cathedral|chapel|mosque|temple|synagogue|civic|public|hospital|train_station|fire_station|library|museum|stadium|sports_hall)$/.test(b)) return 'civic';
  if (/^(house|detached|semidetached_house|terrace|bungalow|cabin|farm|residential|hut|static_caravan)$/.test(b)) return 'house';
  if (/^(apartments|dormitory|hotel)$/.test(b)) return 'apartments';
  if (/^(garage|shed|carport|roof)$/.test(b)) return 'garage';
  return 'yes';
}

// A building the map gives no kind and no height, no bigger than a shed, that stands on its own or among others like it, is one: with the
// height of a house it was a tower three stories high and three meters wide. Part of a bigger one (they share a corner), it goes on as that does.
// (in Japan whole houses are that small)
export const SHED = { most: 30, asia: 18, big: 40 };
export function shedAlone(t, pts, area, climate, corners) {
  return (t.building || 'yes') === 'yes' && !t.height && !t['building:levels'] && !t.shop && !t.amenity && !t.office && area < (climate === 'asia' || climate === 'japan' ? SHED.asia : SHED.most) && !pts.some((p) => corners.has(cornerKey(p)));
}
// The same for what the map does name: public toilets, a kiosk, a transformer house, a guard's cabin. One story, whatever a house there has
export function littleOne(t, pts, area, corners) {
  return !t.height && !t['building:levels'] && !t['building:min_level'] && area < SHED.most && (/^(kiosk|service|toilets|guardhouse|hut|bunker|transformer_tower|retail|public|civic)$/.test(t.building) || /^(toilets|kiosk|fast_food|parking_entrance|recycling|bicycle_rental|bicycle_parking|telephone|fountain)$/.test(t.amenity || '') || t.tourism === 'information' || t.power === 'substation' || !!t.shop) && !pts.some((p) => corners.has(cornerKey(p)));
}
// What is no wider than a pillar and taller than a room is one, or a chimney: no windows in it (under a raised building, facade.js)
export const PIER = { most: 12, high: 4.5 };
export const isPier = (t, area, h) => (t.man_made === 'chimney' && area < 80) || ((t.amenity === 'fountain' || /^(memorial|monument)$/.test(t.building || t.historic)) && area < SHED.most) || (buildingKind(t) === 'yes' && !t.amenity && area < PIER.most && h > PIER.high);
export const cornerKey = (p) => `${Math.round(p.x * 5)},${Math.round(p.z * 5)}`;

// A building the map says nothing about, low, large and deep: a warehouse or a workshop. As a house it was a hundred meters of clapboard
// with flower beds. deep: m through it, from its area and the way round it, so a row of houses drawn as one stays a row of houses
export const HALL = { area: 700, deep: 17, high: 9.6 };
const TOWNS = new Set(['paris', 'med', 'iberia', 'luso']);      // (there a large old block of flats is as low and as deep)
export function hallAlone(t, pts, area, h, climate = 'mixed') {
  if (buildingKind(t) !== 'yes' || (t.amenity && !/^(events_venue|exhibition_centre|parking)$/.test(t.amenity)) || t.tourism || t.historic || h > HALL.high || area < HALL.area || TOWNS.has(climate)) return false;
  let round = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; round += Math.hypot(b.x - a.x, b.z - a.z); }
  const half = round / 2; return (half - Math.sqrt(Math.max(0, half * half - 4 * area))) / 2 >= HALL.deep;
}
function buildingHeight(t, area, id, climate) {
  if (t.height && parseFloat(t.height)) return Math.min(200, parseFloat(t.height));
  if (t['building:levels']) return Math.min(200, parseFloat(t['building:levels']) * 3.2 + 1);
  return guessHeight(t.building || 'yes', area, id, climate);
}

// Is a point over any of these solid outlines? Kept by 16 m squares, so a street only asks the few beside it.
export function overAny(polys, cell = 16) {
  const grid = new Map(), none = [];
  for (const f of polys) for (let i = Math.floor(f.bx0 / cell); i <= Math.floor(f.bx1 / cell); i++) for (let j = Math.floor(f.bz0 / cell); j <= Math.floor(f.bz1 / cell); j++) {
    const k = i * 65536 + j, l = grid.get(k); if (l) l.push(f); else grid.set(k, [f]);
  }
  return (x, z) => { for (const f of grid.get(Math.floor(x / cell) * 65536 + Math.floor(z / cell)) || none) if (featureHeight(f, x, z) !== null) return true; return false; };
}

const BLEND = 12;                     // m: over this much ground the flat park runs into the real slope around it

// The streets, stairs and railways that lie on the land itself, not on a bridge or in a tunnel, as streetgrade.js asks for them
function waysOnLand(around, local, region) {
  const out = [];
  for (const el of around) {
    const t = el.type === 'way' && el.tags; if (!t || !(t.highway || t.railway) || (t.bridge || 'no') !== 'no' || (t.tunnel || 'no') !== 'no' || t.area === 'yes' || (t.layer && t.layer !== '0')) continue;
    if (t.highway === 'steps') { const pts = openStairs(t) ? local(el) : []; if (pts.length > 1) out.push({ hw: stairWidth(t) / 2, walk: 1.2, bank: 5, pts }); continue; }
    const rail = railKind(t) === 'rail', hw = rail ? GRADE.track + ((trackCount(t) - 1) * TRACK_GAP) / 2 : realHalfWidth(t, region), pts = hw ? local(el) : []; if (pts.length > 1) out.push(rail ? { hw, pts, ease: GRADE.train, bed: GRADE.bed } : { hw, pts });
  }
  return out;
}

// Where a park lies: a frame along its long axis, and its outline in it
// (a column beside a rail leaves room to grind it)
const nearRail = (pts, x, z) => pts.some((b, i) => { if (!i) return false; const a = pts[i - 1], dx = b[0] - a[0], dz = b[2] - a[2], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(a[0] + dx * t - x, a[2] + dz * t - z) < 1.6; });
const PLAZA = { w: 40, d: 28 };
export function layOf({ lat, lon, ring }) {
  const f0 = makeFrame(lat, lon, 0);
  let poly0 = ring.length > 2 ? ring.map((p) => f0.toLocal(p.lat, p.lon)) : null;
  const rect0 = poly0 ? minAreaRect(poly0) : { ang: 0 };
  const c0 = poly0 ? centroid(poly0) : { x: 0, z: 0 };
  const g = f0.toGeo(c0.x, c0.z);
  const frame = makeFrame(g.lat, g.lon, rect0.ang || 0);
  let poly = ring.length > 2 ? ring.map((p) => frame.toLocal(p.lat, p.lon)) : null;
  // tiny or missing footprint: improvise a plaza at the point
  if (!poly || polyArea(poly) < 120) { const w = PLAZA.w / 2, d = PLAZA.d / 2; poly = [{ x: -w, z: -d }, { x: w, z: -d }, { x: w, z: d }, { x: -w, z: d }]; }
  return { frame, poly, real: ring.length > 2 && polyArea(ring.map((p) => frame.toLocal(p.lat, p.lon))) >= 120 };
}
// Pure assembly step (no network), so it can be tested with fixture data.
// carve: concrete rivers (world.js wash) dug into it, which its bridges go over
export function assembleLevel({ id, name, lat, lon, ring, parkTags, around, terrain, lidar, radius = RADIUS, carve = [], ways = [], parked = [] }) {      // ways, parked: a made town's drives and the cars in its lots (townways.js)
  const RAD = radius; around = plainHouses(around, id);
  const lay = layOf({ lat, lon, ring }), { frame, real: footprintReal } = lay; let poly = lay.poly;
  // only a pin: the plaza we make up goes on open ground beside it (openspot.js). A house right on the pin is the park's own hall
  const moved = footprintReal ? null : (() => {
    const houses = [], roads = [], local = (el) => ringOf(el).map((p) => frame.toLocal(p.lat, p.lon));
    for (const el of around) { const t = el.tags || {}; if (t.building && t.building !== 'no') { if (`${el.type}/${el.id}` === id || t.building === 'roof' || buried(t)) continue; const p = local(el); if (p.length > 2 && !pointInPoly(0, 0, p)) houses.push(p); } else if (t.highway && !bridgeKind(t) && t.tunnel !== 'yes') { const hw = roadHalfWidth(t), p = hw ? local(el) : []; if (p.length > 1) roads.push({ pts: p, hw }); } }
    const q = openSpot(PLAZA.w, PLAZA.d, houses, roads); return q.x || q.z || q.w !== PLAZA.w || q.d !== PLAZA.d ? q : null;
  })();
  if (moved) { const w = moved.w / 2, d = moved.d / 2; poly = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => ({ x: x + moved.x, z: z + moved.z })); lidar = null; }
  // under a building: its floor goes on to the walls, with no lawn in the corners
  if (footprintReal && around.some((el) => { const t = el.tags || {}; if (!t.building || t.building === 'no' || t.building === 'roof' || `${el.type}/${el.id}` === id) return false; const p = ringOf(el).map((q) => frame.toLocal(q.lat, q.lon)); return p.length > 2 && pointInPoly(0, 0, p) && !!undercroft({ pts: p, h: 99 }, poly); })) poly = hullOf(poly);
  const traced = tracedAt(frame); if (traced && footprintReal && !moved) poly = roomRound(poly, traced);
  const rect = inscribedRect(poly);
  const seed = hashStr(id || `${lat.toFixed(5)},${lon.toFixed(5)}`);

  // terrain: flatten under the park, blend back to real ground outside
  let level = 0;
  if (terrain) level = moved ? terrain.sample(moved.x, moved.z) : terrain.sample(0, 0);
  // (asked for every point of the ground, road and rail while a park is built, a million times: most lie
  // well clear of the park, and a look at its box settles those)
  const bx = [Infinity, -Infinity, Infinity, -Infinity];
  for (const p of poly) { bx[0] = Math.min(bx[0], p.x); bx[1] = Math.max(bx[1], p.x); bx[2] = Math.min(bx[2], p.z); bx[3] = Math.max(bx[3], p.z); }
  const clear = (x, z, r) => x < bx[0] - r || x > bx[1] + r || z < bx[2] - r || z > bx[3] + r;
  const flat = poly, inPark = (x, z) => !clear(x, z, 0.01) && pointInPoly(x, z, flat);
  const edges = new Float64Array(poly.length * 5);
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[j], b = poly[i], abx = b.x - a.x, abz = b.z - a.z; edges.set([a.x, a.z, abx, abz, abx * abx + abz * abz || 1], i * 5); }
  const edgeDist = (x, z) => {
    let d = Infinity;
    for (let i = 0; i < edges.length; i += 5) {
      const px = x - edges[i], pz = z - edges[i + 1], ex = edges[i + 2], ez = edges[i + 3];
      let t = (px * ex + pz * ez) / edges[i + 4]; t = t > 0 ? (t < 1 ? t : 1) : 0;
      const dx = px - ex * t, dz = pz - ez * t, q = dx * dx + dz * dz; if (q < d) d = q;
    }
    return Math.sqrt(d);
  };
  // (streets and railways on a hillside lie level from side to side: streetgrade.js. A hill we made has its streets cut already: terrain.cut)
  const land = terrain ? (x, z) => terrain.sample(x, z) - level : null, grade = land && !terrain.cut && levelStreets(waysOnLand(around, (el) => ringOf(el).map((p) => frame.toLocal(p.lat, p.lon)), regionOf(lat, lon)), land, RAD + 20);
  const lie = grade ? (x, z) => land(x, z) + grade(x, z) : land;
  const base = terrain ? (x, z) => {
    if (clear(x, z, BLEND)) return lie(x, z);
    if (inPark(x, z)) return 0;
    const t = Math.min(1, edgeDist(x, z) / BLEND);
    const k = t * t * (3 - 2 * t);
    return lie(x, z) * k;
  } : null;

  // LiDAR: does it show real shapes (bowls, banks, quarters) inside the footprint?
  let lidarRelief = false, blocked = null, surf = null;
  if (lidar) {
    const hs = [];
    for (let i = 0; i < 400; i++) {
      const x = rect.cx + ((i % 20) / 19 - 0.5) * rect.w, z = rect.cz + (Math.floor(i / 20) / 19 - 0.5) * rect.d;
      if (inPark(x, z)) hs.push(lidar.sample(x, z));
    }
    hs.sort((a, b) => a - b);
    const med = hs[Math.floor(hs.length / 2)] || 0;
    const lo = hs[Math.floor(hs.length * 0.03)] ?? med, hi = hs[Math.floor(hs.length * 0.97)] ?? med;
    const rel = hs.filter((h) => Math.abs(h - med) > 0.35).length / Math.max(1, hs.length);
    if (hi - lo > 0.7 && rel > 0.04 && hi - lo < 12) {
      lidarRelief = true;
      surf = surfaceFeature(lidar, med, poly);
      blocked = (x, z) => Math.abs(lidar.sample(x, z) - med) > 0.25;
    }
  }

  // mapped features inside (or touching) the footprint
  const mapped = [];
  const parkKey = id;
  for (const el of around) {
    if (`${el.type}/${el.id}` === parkKey || (el.tags && (el.tags.building || el.tags.railway || (el.tags.highway !== 'steps' && bridgeKind(el.tags))))) continue;     // a railway isn't a rail, a bridge isn't park furniture
    const kind = classifyTags(el.tags);
    if (!kind) continue;
    const pts = ringOf(el).map((p) => frame.toLocal(p.lat, p.lon));
    if (!pts.length) continue;
    const c = centroid(pts);
    if (!inPark(c.x, c.z) && !pts.some((p) => inPark(p.x, p.z))) continue;
    mapped.push({ kind, pts, tags: el.tags, area: pts.length > 2 ? polyArea(pts) : 0, incline: el.tags.incline, height: parseFloat(el.tags.height) || undefined });
  }
  const equipment = equipmentFromTags(parkTags);
  if (traced) surf = null;
  // from here on the park is its concrete: the lawns the map has inside its line are ground like any other, level as it is
  const { poly: own, beds, trees: grown } = traced && footprintReal && !moved ? groundOf(traced, poly) : { poly, beds: [], trees: [] }, onFloor = poured(own, beds); poly = own;
  const park = buildPark({ traced, seed, rect, mapped, equipment, blocked, lidarRelief, style: styleAt(lat, lon) });

  // buildings become solid walls, trees are scenery
  const buildings = [], sites = [], open = [], trees = [], extra = [], climate = climateOf(lat, lon);
  if (surf) extra.push(surf);
  extra.push(...carve);
  const dug = (x, z) => { let h = 0; for (const f of carve) h = Math.min(h, featureHeight(f, x, z) ?? 0); return h + (base ? base(x, z) : 0); };
  const corners = new Set(); for (const el of around) if (el.tags && el.tags.building && el.tags.building !== 'no') { const pts = ringOf(el).map((p) => frame.toLocal(p.lat, p.lon)); if (pts.length > 2 && polyArea(pts) >= SHED.big) for (const p of pts) corners.add(cornerKey(p)); }
  for (const el of around) {
    const t = el.tags || {};
    if (t.building && t.building !== 'no') {
      const pts = ringOf(el).map((p) => frame.toLocal(p.lat, p.lon));
      if (pts.length < 3) continue;
      const c = centroid(pts);
      if (Math.abs(c.x) > RAD || Math.abs(c.z) > RAD || buried(t)) { const form = buried(t) ? null : structureOf(t, pts); if (form && form.h >= LANDMARK) sites.push({ pts, h: form.h, id: el.id, form }); continue; }      // (the London Eye is seen from far outside the streets you skate)
      const roof = openRoof(t, pts, el.id); if (roof) { open.push(roof); continue; }       // (you ride under it)
      if (traced && traced.ramps && traced.ramps.includes(el.id)) continue;      // (a ramp somebody mapped as a house)
      if (`${el.type}/${el.id}` === id) continue;                                 // the park itself (some are mapped as a building too)
      if (pts.some((p) => inPark(p.x, p.z)) && polyArea(pts) < 60) continue;     // little kiosks in the park
      const over = pointInPoly(0, 0, pts); if (over && !footprintReal) continue;    // the park sits under it: cut round it (undercroft.js), or left open
      const area = polyArea(pts), shed = shedAlone(t, pts, area, climate, corners), h = buildingHeight(shed || littleOne(t, pts, area, corners) ? { building: 'shed' } : t, area, el.id, climate);
      if (isSite(t) && area >= SITE.least && !over) { sites.push({ pts, h, id: el.id }); extra.push(polyFeature(pts, h)); continue; }      // (still going up: solid, but nobody's house yet)
      const form = over ? null : structureOf(t, pts); if (form) { sites.push({ pts, h: form.h, id: el.id, form }); for (const q of footing(form, pts)) extra.push(polyFeature(q, form.h)); continue; }      // (a chimney, a tank, a boat, the London Eye: none of them has rooms)
      const h0 = raisedBy(t, h), put = over ? (q) => { const cut = !h0 && undercroft(q, poly, base || undefined); if (cut) buildings.push(...cut); } : (q) => buildings.push(q);
      put({ pts, h, ...(h0 && { h0 }), ...(t['addr:housenumber'] && { no: t['addr:housenumber'] }), ...(!shed && isPier(t, area, h) && { pier: true }), id: el.id, kind: shed ? 'garage' : hallAlone(t, pts, area, h, climate) ? 'industrial' : buildingKind(t), colour: t['building:colour'] || null, roof: t['roof:shape'] || null, ...builtOf(el), ...(t['roof:material'] && { cover: t['roof:material'] }), ...(t['roof:colour'] && { roofColor: t['roof:colour'] }) });
    } else if (t.natural === 'tree' && Number.isFinite(el.lat)) {
      const p = frame.toLocal(el.lat, el.lon);
      if (!onFloor(p.x, p.z) && Math.abs(p.x) < RAD && Math.abs(p.z) < RAD) trees.push({ ...p, sp: speciesOf(t), h: treeHeight(t), habit: habitOf(t), ...(treeCrown(t) && { r: treeCrown(t) }), ...(treeGirth(t) && { girth: treeGirth(t) }) });
    }
  }

  // streets and paths that go through a building (archways.js)
  const through = around.filter((el) => el.type === 'way' && el.tags && goesThrough(el.tags)).map((el) => { const hw = realHalfWidth(el.tags, regionOf(lat, lon)); return { pts: ringOf(el).map((p) => frame.toLocal(p.lat, p.lon)), path: !hw, half: hw ? hw + ARCH.beside : ARCH.foot }; }).filter((w) => w.pts.length > 1);
  outOfTheHill(buildings, base);
  // (the map has an arena's roof and stairs as houses inside it)
  { const halls = sites.filter((b) => b.form && b.form.form === 'arena'); if (halls.length) { const left = buildings.filter((b) => { const c = centroid(b.pts); return !halls.some((q) => pointInPoly(c.x, c.z, outlineOf(shapeOf(q.pts)) || q.pts)); }); buildings.splice(0, buildings.length, ...left); } }
  { const left = onPodiums(buildings, base || undefined); if (left !== buildings) buildings.splice(0, buildings.length, ...left); }
  if (through.length) cutArchways(buildings, through, base || (() => 0));
  if (buildings.some((b) => b.h0 && !b.arch && !b.on)) restRaised(buildings, around.filter((el) => el.type === 'way' && el.tags && roadHalfWidth(el.tags) && el.tags.tunnel !== 'yes').map((el) => ({ pts: ringOf(el).map((p) => frame.toLocal(p.lat, p.lon)) })).filter((w) => w.pts.length > 1));
  for (const b of buildings) if (!b.h0 || b.on) extra.push(polyFeature(b.pts, b.h));

  // the neighbourhood: curbs, ledges, benches and stair rails from the real streets
  const indoors = overAny(extra.filter((f) => f.type === 'poly'));
  for (const t of grown) if (!trees.some((q) => Math.hypot(q.x - t.x, q.z - t.z) < 2.5)) trees.push({ ...t, fixed: true });
  if (park.plaza) for (const t of park.plaza.trees) trees.push({ x: t.x, z: t.z, h: 6, fixed: true });      // (in its planters)
  const streets = buildStreets({ around, frame, base: base || (() => 0), inPark, radius: RAD, indoors, ways, region: ways.length ? null : regionOf(lat, lon), back: ways.length ? null : backHere(lat, lon), service: ways.length ? null : (roads, local) => lanesOf(around, local, roads, { R: RAD - 6, stop: (x, z) => inPark(x, z) || indoors(x, z) }) });
  extra.push(...streets.features); const verge = !ways.length && lawnsAt(lat, lon) ? dryAt(lat, lon) : null;

  // bridges and overpasses over it all (bridges.js): decks, piers on clear ground, approach embankments
  const bridges = buildBridges({ around, local: (el) => ringOf(el).map((p) => frame.toLocal(p.lat, p.lon)), base: base || (() => 0), floor: carve.length ? dug : undefined, roads: streets.roads, poly, buildings, radius: RAD });
  for (const q of bridges.solids) if (q.kind === 'pier') extra.push(polyFeature(q.pts, q.h, q.kind));
  // railways and tram tracks (rails.js): drawn only, nothing solid
  const rails = railLines({ around, local: (el) => ringOf(el).map((p) => frame.toLocal(p.lat, p.lon)), radius: RAD });
  // and what runs on them (trainlines.js), with the barriers where streets cross
  const landAtIt = base || (() => 0), lines = trainsAt({ around, local: (el) => ringOf(el).map((p) => frame.toLocal(p.lat, p.lon)), decks: bridges.decks, base: landAtIt, roads: streets.roads, R: RAD, na: regionOf(lat, lon) === 'na', left: (kind) => keepsLeft(kind, lat, lon, drivesLeft(lat, lon)), at: [lat, lon] });
  const met = lines.length ? crossingsOf(lines, streets.roads, { R: RAD - 10, raised: (x, z, y) => Math.abs(y - landAtIt(x, z)) > 1.2 }) : [], tramOnly = (c) => c.tracks.every((q) => lines[q.line].kind === 'tram'), gatesAt = (c) => gatesOf(c, drivesLeft(lat, lon)), crossings = met.filter((c) => !tramOnly(c)), trams = met.filter(tramOnly).map((c) => ({ ...c, gates: gatesAt(c) })), trains = lines.length && !ways.length ? { lines, crossings, trams, gates: crossings.map(gatesAt), horns: regionOf(lat, lon) === 'na' } : null;
  // nothing stands on a track that runs on the ground: no tree, lamp or parked car (pad: half of what goes there and a hand)
  const tracks = trains ? lines.flatMap((l) => l.pts.slice(1).flatMap((b, i) => (Math.abs(b.y - landAtIt(b.x, b.z)) > 1.2 ? [] : [{ a: l.pts[i], b, pad: l.T.wide / 2 + 0.5 }]))) : [], onTrack = tracks.length ? makeBlocker({ segs: tracks }) : () => false, byTrack = tracks.length ? makeBlocker({ segs: tracks.map((q) => ({ ...q, pad: q.pad + 0.75 })) }) : () => false;
  const underBridge = bridges.solids.length ? makeBlocker({ polys: bridges.solids.map((q) => q.pts) }) : () => false;

  // roofs on posts (openroofs.js): nothing of them stands in the road, in a house or on what there is to skate
  if (open.length || buildings.some((b) => b.h0 && (!b.arch || b.croft) && !b.on)) {
    const taken = makeBlocker({ polys: buildings.filter((b) => !b.h0 || b.on).map((b) => b.pts), segs: streets.roads.flatMap((r) => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, pad: r.hw + OPEN.room }))) });
    const edges = [...park.rails, ...streets.rails.filter((r) => !r.hidden), ...park.features.concat(streets.features).filter((f) => f.type === 'box' && f.grind).flatMap(ledgeRails)];
    const free = (x, z) => !taken(x, z) && !park.features.some((f) => featureHeight(f, x, z) !== null) && !edges.some((r) => nearRail(r.pts, x, z)) && Math.hypot(x - park.start.x, z - park.start.z) > 4; extra.push(...settleRoofs(open, { base, free }), ...columnsUnder(buildings, { base, free }));
  }

  // parking lots, and the lanes to them and behind the houses (carparks.js)
  const lanes = streets.lanes, lots = ways.length ? [] : lotsOf(around, (el) => ringOf(el).map((p) => frame.toLocal(p.lat, p.lon)), RAD - 8), onRoad = makeBlocker({ polys: [poly, ...buildings.filter((b) => !(b.h0 > 0)).concat(sites).map((b) => b.pts)], segs: streets.roads.flatMap((r) => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, pad: r.hw + 0.1 }))) });
  const bays = lots.flatMap((l) => baysOf(l, lanes, (x, z) => Math.hypot(x, z) > RAD - 6 || onRoad(x, z) || underBridge(x, z) || trees.some((t) => Math.abs(t.x - x) < 0.8 && Math.abs(t.z - z) < 0.8)).map((b) => (l.loose ? { ...b, loose: true } : b)));
  if (bays.length) parked = [...parked, ...carsIn(bays)];
  const laneHit = makeBlocker({ segs: lanes.flatMap((w) => w.pts.slice(1).map((b, i) => ({ a: w.pts[i], b, pad: w.hw + 0.3 }))) }), lotHit = makeBlocker({ polys: lots.map((l) => l.pts) }), bayHit = makeBlocker({ polys: bays.map(cornersOf) });
  // courts, fields and playgrounds (pitches.js): none under what there is to skate, in a street or on a roof
  const pitches = ways.length ? { courts: [], play: [] } : pitchesOf(around, (el) => ringOf(el).map((p) => frame.toLocal(p.lat, p.lon)), { R: RAD - 10, na: regionOf(lat, lon) === 'na', stop: (x, z) => onRoad(x, z) || underBridge(x, z) || laneHit(x, z) });
  const courtHit = makeBlocker({ polys: pitches.courts.map((c) => courtFloor(c)[0].q) }); pitches.fences = [];

  // street lamps along the sidewalks (the map rarely has them; real streets always do). Each pole is solid.
  const js = junctions(streets.roads);
  const roadHit0 = makeBlocker({ polys: [poly, ...buildings.concat(sites, open).map((b) => b.pts)], segs: streets.roads.flatMap((r) => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, pad: r.hw + 0.3 }))) });
  const roadHit = (x, z) => roadHit0(x, z) || onTrack(x, z) || underBridge(x, z) || laneHit(x, z) || bayHit(x, z) || courtHit(x, z);
  const byTree = treeBy(trees), lamps = streetLamps(streets.roads, js, {
    max: RAD < RADIUS ? 250 : 600,
    ok: (x, z) => Math.hypot(x, z) < RAD - 4 && !inPark(x, z) && !roadHit(x, z) && !ways.some((w) => nearWay(w, x, z, w.hw + 0.5)), tree: byTree,
  });
  const post = (x, z, h) => extra.push(polyFeature([{ x: x - 0.14, z: z - 0.14 }, { x: x + 0.14, z: z - 0.14 }, { x: x + 0.14, z: z + 0.14 }, { x: x - 0.14, z: z + 0.14 }], h, 'pole'));
  const aside = besideCuts(streets.solids), stands = (list) => { for (let i = 0; i < list.length; i++) list[i] = aside(list[i], (x, z) => Math.hypot(x, z) < RAD - 4 && !inPark(x, z) && !roadHit(x, z)); };      // (not in a curb ramp or a drive)
  stands(lamps); for (const l of lamps) post(l.x, l.z, l.h);
  // floodlights round the park, so it can be skated at night
  const floods = parkFloods(poly, { lit: parkTags && parkTags.lit, ok: (x, z) => Math.hypot(x, z) < RAD - 4 && !roadHit(x, z) && !byTree(x, z) && Math.hypot(x - park.start.x, z - park.start.z) > 9 && !lamps.some((l) => Math.hypot(l.x - x, l.z - z) < 4) });
  for (const l of floods) post(l.x, l.z, l.h);
  // traffic signals and stop signs at junctions, cars parked along the curbs (solid: you can hit them)
  const region = regionOf(lat, lon);
  const traffic = trafficControl(streets.roads, js, region, (x, z) => Math.hypot(x, z) < RAD - 4 && !inPark(x, z) && !roadHit(x, z));
  if (climate === 'japan') traffic.marks = stopsOf(streets.roads, js, { left: drivesLeft(lat, lon), signals: traffic.signals, ok: (x, z) => Math.hypot(x, z) < RAD - 6 && !inPark(x, z) });
  stands(traffic.signals); stands(traffic.signs);
  for (const q of traffic.signals) post(q.x, q.z, 6);
  for (const q of traffic.signs) post(q.x, q.z, 2.5);
  const bHit0 = makeBlocker({ polys: [poly, ...buildings.concat(sites, open).map((b) => b.pts)] }), bHit = (x, z) => bHit0(x, z) || underBridge(x, z) || onTrack(x, z);
  const byLamp = new Map(); for (const q of lamps) for (const i of new Set([Math.floor((q.x - 0.7) / 8), Math.floor((q.x + 0.7) / 8)])) for (const j of new Set([Math.floor((q.z - 0.7) / 8), Math.floor((q.z + 0.7) / 8)])) { const k = i * 65536 + j; if (byLamp.has(k)) byLamp.get(k).push(q); else byLamp.set(k, [q]); }
  const atLamp = (x, z) => (byLamp.get(Math.floor(x / 8) * 65536 + Math.floor(z / 8)) || []).some((q) => Math.abs(q.x - x) < 0.7 && Math.abs(q.z - z) < 0.7);
  const onStairs = makeBlocker({ segs: streets.stairs.flatMap((r) => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, pad: r.width / 2 + 0.6 }))) });
  // (a tree the map has in a service way stands beside it; only one in the very middle goes)
  if (lanes.length) trees.splice(0, trees.length, ...settleTrees(trees, lanes.map((w) => ({ pts: w.pts, hw: w.hw + 0.35 - CURB_OFF })), () => false).filter((t) => t.fixed || !laneHit(t.x, t.z)));
  trees.splice(0, trees.length, ...settleTrees(trees, streets.roads, (x, z) => bHit(x, z) || atLamp(x, z) || onStairs(x, z), streets.solids.filter((q) => q.kind === 'ramp' || q.kind === 'driveway')));
  if (tracks.length) trees.splice(0, trees.length, ...trees.filter((t) => !onTrack(t.x, t.z)));
  if (bridges.decks.length) { const deck = treeInDeck(bridges.decks, base || undefined); trees.splice(0, trees.length, ...trees.filter((t) => t.fixed || !deck(t.x, t.z, t.h || undefined))); }      // (none comes up through a bridge)
  const cars = parkedCars(streets.roads, js, {
    left: drivesLeft(lat, lon), mix: mixAt(lat, lon), climate,
    max: RAD < RADIUS ? Math.max(90, 150 - Math.round(parked.length * 0.6)) : 400, cuts: streets.cuts,
    ok: (x, z) => Math.hypot(x, z) < RAD - 6 && !inPark(x, z) && !bHit(x, z) && !byTrack(x, z),
  });
  if (parked.length) { const taken = standing(cars); for (const q of parked) { const c = carHere(q.x, q.z, q.dx, q.dz, q.roll, mixAt(lat, lon)); if (!taken(c) && !carFootprint(c).some((p) => bHit(p.x, p.z))) { cars.push(c); taken.add(c); } } }      // (in the lots)
  const solidCar = new Map(cars.map((c) => [c, polyFeature(carFootprint(c), c.h, c.row ? 'scooters' : 'car')])); extra.push(...solidCar.values());
  const furniture = cornerFurniture(streets.roads, js, { region, cuts: streets.cuts, ok: (x, z) => Math.hypot(x, z) < RAD - 4 && !inPark(x, z) && !bHit(x, z) && !roadHit(x, z) });
  // the names of the streets at their corners
  const { walls, ...nameplates } = streetSigns({ roads: streets.roads, js, traffic, buildings, climate, region, reach: RAD - 10, town: Math.abs(Math.round(lat * 4) * 31 + Math.round(lon * 4) * 17),
    ok: (x, z) => { const p = { x, z }; return Math.hypot(x, z) < RAD - 4 && !inPark(x, z) && !bHit(x, z) && !roadHit(x, z) && aside(p) === p && ![...lamps, ...traffic.signals, ...traffic.signs].some((q) => Math.abs(q.x - x) < 0.7 && Math.abs(q.z - z) < 0.7); } });
  // where no pole found room, a lantern on a house
  const sconces = LANTERNS.has(climate) ? wallLamps({ roads: streets.roads, heads: lamps.map(headOf).concat(floods), walls: walls || wallsOf(buildings, climate), reach: Math.min(230, RAD - 12), ok: (x, z) => !inPark(x, z) && !bHit(x, z) }) : [];
  const nameposts = nameplates.posts.filter((q) => q.own); for (const q of nameposts) post(q.x, q.z, 2.6);
  const box = (x, z, r, h) => extra.push(polyFeature([{ x: x - r, z: z - r }, { x: x + r, z: z - r }, { x: x + r, z: z + r }, { x: x - r, z: z + r }], h, 'furniture'));
  stands(furniture.hydrants); stands(furniture.bins);
  // (nor a bin round a lamp post)
  const posts = [...lamps, ...traffic.signals, ...traffic.signs, ...nameposts, ...furniture.hydrants], atPost = (x, z, r) => posts.some((q) => Math.abs(q.x - x) < r && Math.abs(q.z - z) < r);
  furniture.bins.forEach((q, i) => { if (!atPost(q.x, q.z, 0.6)) return; for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = { ...q, x: q.x + x, z: q.z + z }; if (!roadHit(p.x, p.z) && !inPark(p.x, p.z) && !atPost(p.x, p.z, 0.6) && aside(p) === p) { furniture.bins[i] = p; return; } } });
  for (const q of furniture.hydrants) box(q.x, q.z, 0.16, 0.8);
  for (const q of furniture.bins) box(q.x, q.z, 0.3, 0.95);

  const quality = park.quality;
  const spot = {
    id: id || 'spot', name, kind: QUALITY[quality].label, blurb: park.notes.join('. ') || 'Real footprint, improvised layout.',
    center: park.center, bounds: park.bounds, start: park.start, gates: park.gates, par: 0, target: 8000,
    features: park.features, rails: park.rails.concat(streets.rails), quality, footprintReal, ...(park.paint && park.paint.length && { paint: park.paint }), ...(park.tags && { tags: park.tags }),
  };
  const world = new World([spot], { base, size: RAD, extra, round: true });
  if (park.plaza) world.plaza = [park.plaza];           // (drawn by spotview.js)
const lookIn = (inside) => findStart(world, park.start, { bounds: [park.bounds[0] + 4, park.bounds[1] - 4, park.bounds[2] + 4, park.bounds[3] - 4], center: park.center, inside });
  // (a real park's pools leave little deck: up there if there is room at all, else on the floor of one)
  spot.start = lookIn(park.traced ? (x, z) => onFloor(x, z) && world.height(x, z) > -0.1 : onFloor); if (park.traced && !goodStart(world, spot.start)) spot.start = lookIn(onFloor);
  if (bridges.decks.length) { world.ceiling = bridges.ceiling; world.tops = bridges.tops; }
  if (open.length) world.ceiling = roofCeiling(open, world.ceiling);
  world.ceiling = raisedCeiling(buildings, base || (() => 0), world.ceiling);
  // what the shops and houses put out on the sidewalk (dressing.js), once it is known what they are: call it once, at
  // the end. Solid like the rest. Returns the list, for the drawing
  const dress = (stops = [], paths = [], open = [], more = null, side = false) => { stops = [...waitsOf(lines, drivesLeft(lat, lon)), ...stops];        // open: squares nobody fences in, { x, z, r }; more(items): what else to put out
    const stand = (a, r) => a.map((q) => ({ x: q.x, z: q.z, r }));
    if (paths && lanes.length) paths = [...paths, ...lanes]; const ok = (x, z) => Math.hypot(x, z) < RAD - 8 && !inPark(x, z) && !bHit(x, z) && !laneHit(x, z) && !lotHit(x, z) && !courtHit(x, z), keep = [...stand(lamps, 0.5), ...stand(floods, 0.6), ...stand(traffic.signals, 0.6), ...stand(traffic.signs, 0.5), ...stand(nameposts, 0.5), ...stand(furniture.hydrants, 0.6), ...stand(furniture.bins, 0.5), ...stand(trees, 0.8)];
    chooseMurals(buildings, { roads: streets.roads, climate, max: 7, reach: RAD - 6, shy: 0.6 });
    // work on the buildings (works.js): posts on the sidewalk, and decks over it
    const lift = (x, z) => world.height(x, z), works = chooseWorks(buildings, { roads: streets.roads, cuts: streets.cuts, keep: [...keep, ...stops.map((q) => ({ x: q.x, z: q.z, r: 5 }))], climate, ok: (x, z) => Math.hypot(x, z) < RAD - 8 && !inPark(x, z) && !bHit(x, z), ground: lift, reach: RAD - 20, max: RAD < RADIUS ? 3 : 6 });
    for (const w of works) { for (const [s, d] of worksPosts(w)) { const [x, z] = worksAt(w, s, d); keep.push({ x, z, r: 0.35 }); } } for (const f of worksSolids(works)) world.add(f); world.ceiling = worksCeiling(works, world.ceiling);
    pitches.fences = fencesOf(pitches.courts, (x, z) => Math.hypot(x, z) > RAD - 8 || inPark(x, z) || bHit(x, z) || laneHit(x, z) || lotHit(x, z) || courtHit(x, z) || keep.some((q) => Math.abs(q.x - x) < 0.6 && Math.abs(q.z - z) < 0.6) || (paths || []).some((w) => nearWay(w, x, z, w.hw + 0.3)));
    const yards = [...pitches.courts.flatMap(courtThings), ...pitches.fences.map((q) => ({ t: 'chainlink', ...q, court: true }))]; for (const p of pitches.play) yards.push(...playThings(p, { ok, keep: [...keep, ...yards.filter((q) => q.t !== 'chips').map((q) => ({ x: q.x, z: q.z, r: 2.5 }))] })); for (const q of yards) keep.push({ x: q.x, z: q.z, r: q.t === 'chips' ? 6 : 2 });
    const items = dressStreets({
      buildings, roads: streets.roads, js, cuts: streets.cuts, region, climate, reach: RAD - 12, max: RAD < RADIUS ? 160 : 300, stops, left: drivesLeft(lat, lon),
      ok, keep,
    });
    // (paths null: not known in time, and a hedge across one would be worse than none)
    if (paths) items.push(...frontYards({ buildings, roads: streets.roads, cuts: streets.cuts, ok, keep, taken: items, paths, climate, base, reach: RAD - 12, max: RAD < RADIUS ? 90 : 170 }));
    // (only on bare ground: a made town has ramps and ledges about)
    if (paths) items.push(...backYards({ buildings, roads: streets.roads, ok: (x, z) => ok(x, z) && !open.some((q) => Math.max(Math.abs(x - q.x), Math.abs(z - q.z)) < q.r) && Math.abs(world.height(x, z) - (base ? base(x, z) : 0)) < 0.06, keep: [...keep, ...cars.map((c) => ({ x: c.x, z: c.z, r: 2.4 }))], taken: items, paths, climate, base, reach: RAD - 20, max: RAD < RADIUS ? 24 : 40 }));
    items.push(...yards); if (more) items.push(...more(items));
    // round a real park itself: benches, and its board where people walk in (parkside.js)
    if (side && paths) {
      const S = parkside({ poly, paths, roads: streets.roads, start: spot.start, ok: (x, z) => ok(x, z) && !roadHit(x, z), keep: [...keep, ...cars.map((c) => ({ x: c.x, z: c.z, r: 2.4 }))], taken: items, height: (x, z) => world.height(x, z) }); items.push(...S.items);
      for (const q of S.bins) { furniture.bins.push(q); world.add(polyFeature([[-0.3, -0.3], [0.3, -0.3], [0.3, 0.3], [-0.3, 0.3]].map(([a, b]) => ({ x: q.x + a, z: q.z + b })), 0.95, 'furniture')); }
    }
    // nobody parks at a bus stop
    const poles = items.filter((q) => q.t === 'busstop'), off = cars.filter((c) => inBay(c, poles)); if (off.length) { world.drop(off.map((c) => solidCar.get(c))); cars.splice(0, cars.length, ...cars.filter((c) => !off.includes(c))); }
    const S = dressSolids(items, { base, lift: (x, z) => world.height(x, z) - (base ? base(x, z) : 0) });
    for (const f of S.features) world.add(f); world.addRails(S.rails);
    if (verge !== null) layLawns(streets.solids, streets.roads, buildings, items);
    return items;
  };
  // ball diamonds (diamonds.js), once there is a photo to find them on: what stands there goes to the other things (items)
  let onInfield = () => false; const sandlots = (look, items, paths = []) => {
    if (!(pitches.fields || []).length) return []; const no = makeBlocker({ polys: lots.map((l) => l.pts), segs: streets.roads.flatMap((r) => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, pad: r.hw + 0.3 }))) });
    const list = pitches.diamonds = diamondsOf(pitches.fields, look, { R: RAD - 8, stop: (x, z) => Math.hypot(x, z) > RAD - 8 || inPark(x, z) || bHit(x, z) || laneHit(x, z) || no(x, z) || courtHit(x, z), walk: (x, z) => (paths || []).some((w) => nearWay(w, x, z, w.hw + 0.3)) }); if (!list.length) return list;
    onInfield = makeBlocker({ polys: list.map(infieldOf) }); const out = trees.filter((t) => onInfield(t.x, t.z)); if (out.length) trees.splice(0, trees.length, ...trees.filter((t) => !out.includes(t)));
    const near = items.filter((q) => !KIT[q.t].flat), put = list.flatMap((d) => d.stands).filter((q) => !trees.some((t) => Math.hypot(t.x - q.x, t.z - q.z) < 1.2) && !near.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 2)); items.push(...put);
    const S = dressSolids(put, { base, lift: (x, z) => world.height(x, z) - (base ? base(x, z) : 0) }); for (const f of S.features) world.add(f); world.addRails(S.rails); pitches.wire = put.filter((q) => q.t === 'chainlink'); return list;
  };
  return { world, tracks, carparks: { lots, lanes, bays }, pitches, sandlots, onLane: (x, z) => laneHit(x, z) || bayHit(x, z) || courtHit(x, z) || onInfield(x, z), spot, frame, verge, poly, beds, tone: toneOf(traced && traced.stone), buildings, sites, open, trees, roads: streets.roads, bridges: { decks: bridges.decks, piers: bridges.piers, count: bridges.count, ceiling: bridges.ceiling }, rails, trains, junctions: js, lamps, sconces, floods, cars, traffic, nameplates, furniture, dress, stairs: streets.stairs, streets: streets.solids.concat(park.solids || []), streetCount: streets.count, gores: streets.gores, middles: streets.middles, quality, notes: park.notes, lidar: lidarRelief, level, footprintReal };
}

// Fetch everything for a place and assemble it. Steps report progress text.
//
// Load order (Dec 18 2026, perf): once the park's outline is known, everything that only needs the
// park's frame starts at once and downloads side by side: the neighbourhood query, terrain, LiDAR, the
// satellite imagery and the vector tiles for the surroundings. The big neighbourhood query gets
// AROUND_DEADLINE; past that the level is built without it (tile footprints stand in, as they already
// did when Overpass failed) and the query finishes in the background into the cache for the next visit.
// It used to be one after another: up to ~75 s on a busy Overpass day in New York.
export const AROUND_DEADLINE = 10000;
export const QUICK_GRACE = 250;   // ms the sharp photo gets after the quick one before we start without it
export const SHOP_GRACE = 600;    // ms more the map tiles get, if they aren't here when all else is, for the shops' names
// which photo to start on: the sharp one if it's in (or lands within `grace` ms of the quick one),
// else the quick one; whichever exists if the other failed
export async function pickImagery(sharpP, quickP, grace = QUICK_GRACE) {
  if (!quickP) return sharpP;
  const [which, v] = await Promise.race([sharpP.then((x) => ['sharp', x]), quickP.then((x) => ['quick', x])]);
  if (which === 'sharp') return v || quickP;
  if (!v) return sharpP;
  return (await sleepOr(sharpP, grace)) || v;
}
const sleepOr = (p, ms) => new Promise((r) => { const t = setTimeout(() => r(null), ms); p.then((v) => { clearTimeout(t); r(v); }, () => { clearTimeout(t); r(null); }); });
const distM = (a, b) => Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180)) * 111320;
// Start a park's downloads early: its baked map data, the photo tiles (coarse ones first, for the quick
// photo) and the terrain tiles go into the browser's caches while other work happens, and the real
// loaders then find them there. loadPlace does this first thing; a link straight into a park does it
// at the very top of main.js, so the downloads overlap the game starting up (scene, shaders, menus).
// A featured or indexed park is centred within ~half its size of its pin (PIN_SLACK); a clicked point
// can be up to the search radius away.
export function warmPlace({ id, lat, lon }, { signal, imageryZoom = 19, radius = RADIUS, maxTexture = 4096, bake = null, quick = true, far = false } = {}) {      // far: the view beyond is wanted too
  if (bake) loadBaked(bake).catch(() => {});        // shared with loadPlace's own call while in flight
  // portal builds: the park's baked photo instead of tiles (the image goes into the HTTP cache)
  if (bake && !imageryUrl()) photoMeta(bake).then((m) => { if (m) prefetch([String(new URL('../data/imagery/' + bake + '.jpg', import.meta.url))], signal, 'high'); });
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return 0;
  const slack = id || bake ? PIN_SLACK : 150;
  let n = 0; if (far) warmTiles();
  if (quick) n += prefetch(quickTilesNear(lat, lon, radius + 10, imageryZoom, maxTexture, slack).map((t) => t.url), signal, 'high');
  n += prefetch(terrainTilesNear(lat, lon, radius + 20, slack), signal, 'high', true);
  n += prefetch(imageryTilesNear(lat, lon, radius + 10, imageryZoom, maxTexture, slack).map((t) => t.url), signal, 'low');
  return n;
}
export async function loadPlace({ id, name, lat, lon }, opts = {}) {
  const traced = import('./tracings.js'); traced.catch(() => {});      // (the parks traced from above: wanted by the time the level is put together)
  const { signal, progress = () => {}, imageryZoom = 19, radius = RADIUS, maxTexture = 4096, surroundR = 0, deadline = AROUND_DEADLINE, hedge = 2500, bake = null, treesAfter = null } = opts, pack = opts.pack ? await opts.pack : null, quick = opts.quick !== false && !pack;
  // the park lookup (or the bake download) takes a moment: start on the tiles the park is sure to need
  if (!pack) warmPlace({ id, lat, lon }, { signal, imageryZoom, radius, maxTexture, bake, quick, far: surroundR > radius });
  // featured parks: OpenStreetMap data baked next to the game (src/baked.js), no Overpass at all
  if (bake) progress('Finding the park in OpenStreetMap');
  const baked = bake ? await loadBaked(bake, { signal }) : null;
  const pinned = !baked && Number.isFinite(lat) && Number.isFinite(lon), slack = id ? PIN_SLACK : 150, t0 = Date.now();
  // the neighbourhood query too: ask for it around the pin (a little wider, to cover wherever the park
  // turns out to be) at the same time as the lookup, instead of one after the other
  const earlyCtl = pinned ? new AbortController() : null;
  const stopEarly = () => earlyCtl.abort();
  if (earlyCtl && signal) signal.addEventListener('abort', stopEarly, { once: true });
  const early = pinned && deadline ? { c: { lat, lon }, p: startAround({ lat, lon }, Math.round(radius * 1.15 + slack), earlyCtl.signal, { hedge: 5000 }).catch(() => null) } : null;
  let found;
  try { found = baked ? parkPlace(baked.park, baked.lat, baked.lon) : await findPark(lat, lon, id, signal, progress, { hedge }); }
  catch (e) { if (earlyCtl) earlyCtl.abort(); throw e; }
  const parkId = found.park ? `${found.park.type}/${found.park.id}` : id || null;
  const parkName = (found.park && found.park.tags && found.park.tags.name) || name || 'Street spot';
  const c = found.center;
  const frameGuess = makeFrame(c.lat, c.lon, 0);
  const keep = (e) => { if (signal && signal.aborted) throw e; return null; };
  // the frame and footprint depend only on the park outline, so learn them now (no network)
  let args = { id: parkId, name: parkName, lat: c.lat, lon: c.lon, ring: found.ring, parkTags: found.park ? found.park.tags : {}, around: [], terrain: null, lidar: null, radius };
  const pre = layOf(args);
  const frame = pre.frame;
  const xs = pre.poly.map((p) => p.x), zs = pre.poly.map((p) => p.z);
  // the early query covers the park if it's within the slack of the pin; else ask around the park itself
  const useEarly = early && distM(early.c, c) <= slack;
  if (early && !useEarly) { earlyCtl.abort(); if (signal) signal.removeEventListener('abort', stopEarly); }
  const aroundP = baked ? Promise.resolve(within(baked.around, c, radius * 1.15))
    : loadAround(c, radius * 1.15, signal, progress, { deadline, ...(useEarly ? { big: early.p.then((els) => (els && !els.failed ? within(els, c, radius * 1.15) : els)), since: t0 } : {}) });
  const terrainP = pack ? pack.terrain(frameGuess) : loadTerrain(frameGuess, radius + 20, signal).catch(keep);
  const lidarP = pack ? null : loadLidar(frame, { x0: Math.min(...xs) - 6, x1: Math.max(...xs) + 6, z0: Math.min(...zs) - 6, z1: Math.max(...zs) + 6 }, signal).catch(keep);
  // no tile photo in this build (portal builds: no Esri): the park's baked, commercially clean photo, if it has one
  const photoP = !pack && bake && !imageryUrl() ? loadPhoto(bake, frame, radius + 10, { maxPx: maxTexture, signal }).catch(keep) : null;
  const quickP = quick && !photoP ? loadImageryQuick(frame, radius + 10, imageryZoom, signal, maxTexture).catch(keep) : null;
  const imageryP = pack ? Promise.resolve(null) : photoP || loadImagery(frame, radius + 10, imageryZoom, signal, progress, maxTexture).catch(keep);
  const tilesP = pack ? Promise.resolve(pack.tiles()) : surroundR > radius ? fetchSurroundTiles(frame, surroundR, signal).catch(keep) : null;
  // (the view beyond comes last anyway: it waits for the first photo of the park, or it would share the link with what you are waiting for)
  const after = quickP || imageryP;
  const farP = pack ? Promise.resolve(null) : surroundR > radius ? after.then(() => loadImagery(frame, surroundR, 16, signal, () => {}, surroundR > 1000 ? 2048 : 1536)).catch(keep) : null;
  const landP = pack ? pack.land(0, frame) : surroundR > radius ? after.then(() => loadLand(frame, HEIGHTS[0].R, { ...HEIGHTS[0], signal })).catch(() => null) : null;      // the lie of the land round it (hills.js)
  // houses the map doesn't have (whole towns of them, morehouses.js): asked for where streets of homes have none, and waited for a moment.
  // A featured park has its own baked in; only those for the view beyond are asked for then
  const farR = surroundR > radius ? Math.min(surroundR, MORE.far) : 0;
  const moreP = pack || netPolicy().houses === false ? Promise.resolve(null) : aroundP.then((a) => { const has = !!baked && a.some(isMore); return (baked ? has && farR : !a.partial && housesMissing(a, c, radius).missing) ? moreHouses(c, Math.max(farR, radius * 1.15), { signal, square: radius * 1.15 }) : null; }).catch(() => null);
  const houseP = baked ? aroundP : aroundP.then((a) => sleepOr(moreP, MORE.wait).then((l) => { if (!l || !l.length) return a; const all = a.concat(within(roomFor(l, a, found.ring, c), c, radius * 1.15)); all.partial = a.partial; return all; }));
  const [around, terrain, lidar] = await Promise.all([houseP, terrainP, lidarP]);
  progress('Shaping the ground');
  args = { ...args, around, terrain: terrain && reframe(terrain, frameGuess, frame), lidar };
  await traced; let lvl = assembleLevel(args);
  // the neighbourhood past the roamable area (real buildings, trees, low-res aerial ground; scenery only).
  // When the park has its own buildings it finishes in the background, after you're already skating;
  // when the map server didn't deliver, we wait for it to make solid buildings.
  const near = lvl.buildings.length > 0;
  let surroundP = null;
  if (tilesP) {
    const skip = (x, z) => (near && Math.abs(x) <= radius && Math.abs(z) <= radius) || lvl.sites.some((b) => b.form && standsIn(b, x, z));
    surroundP = Promise.all([tilesP, farP, landP, sleepOr(moreP, MORE.wait * 2), pack && treesAfter]).then(async ([tiles, far, land, more]) => {
      const sb = tiles ? surroundFrom(tiles, frame, { R: surroundR, skip, treeSkip: (x, z) => Math.hypot(x, z) < radius * 1.02, max: surroundR > 1000 ? 7000 : 3000, more: more && farR ? more : [] }) : null;
      const water = tiles ? placeWater(lvl, tiles, { R: surroundR, radius }) : null;
      const paths = tiles ? placePaths(lvl, tiles, { radius, water }) : [];
      if (!far && canPaint && hasMap(tiles)) far = (await import('./landpaint.js')).paintLand({ tiles, frame, buildings: sb ? sb.buildings : [], climate: climateOf(c.lat, c.lon), half: surroundR, n: surroundR > 1000 ? 2048 : 1536, canvas: sheetOf, far: true });
      const beaches = water ? beachesFromTiles(tiles, frame, BEACH_R) : [];
      return sb || far || water || paths.length ? { R: surroundR, buildings: sb ? sb.buildings : [], trees: sb ? sb.trees : [], imagery: far, water, paths, land, beaches } : null;
    }).catch(() => null);
  }
  progress('Satellite imagery');
  // skate on the quick photo if the sharp one is still coming (QUICK_GRACE ms more is worth waiting
  // for); the sharp photo and the trees read from it follow in `later`
  const photo = pickImagery(imageryP, quickP, QUICK_GRACE);
  // the shops by name, from the same tiles (they are nearly always here by now), and what stands outside them
  let signs = [], dressing = null, walkways = null;
  const furnish = (tiles) => {
    let stops = [], walks = tilesP ? null : [];
    if (tiles) { signs = giveShops(lvl.buildings, shopsFromTiles(tiles, lvl.frame, radius + 20)); stops = stopsFromTiles(tiles, lvl.frame, radius); walks = placePaths(lvl, tiles, { radius, water: null }); lvl.greens = greensFromTiles(tiles, lvl.frame, radius); lvl.squares = squaresFromTiles(tiles, lvl.frame, radius); }
    walkways = walks; dressing = lvl.dress(stops, walks, [], null, true);
  };
  // (a tenth of the wait for a park: with the map's own houses and streets there it is done while the photo is on its way, if the tiles are in)
  if (tilesP && near && lvl.roads.length) { const tiles = await Promise.race([tilesP, photo.then(() => null, () => null)]); if (tiles && !(signal && signal.aborted)) furnish(tiles); }
  let imagery = await photo;
  if (signal && signal.aborted) throw new Error('aborted');
  let surround = null, tileBuildings = [];
  if (surroundP && !near) {
    progress('Building the neighbourhood');
    surround = await surroundP; surroundP = null;
    if (signal && signal.aborted) throw new Error('aborted');
    // the map server was too busy to send buildings: use the tile footprints instead, as solid buildings
    if (surround && surround.buildings.length) {
      const inBox = (q) => q.pts.every((p) => Math.abs(p.x) <= radius && Math.abs(p.z) <= radius);
      const els = surround.buildings.filter((q) => inBox(q) && q.h0 <= 0 && !pointInPoly(0, 0, q.pts)).map((q, i) => ({
        type: 'way', id: 9e12 + i, tags: { building: 'yes', height: String(q.h) },
        geometry: [...q.pts, q.pts[0]].map((p) => lvl.frame.toGeo(p.x, p.z)),
      }));
      if (els.length) {
        const re = assembleLevel({ ...args, around: args.around.concat(els) });
        if (Math.abs(re.frame.rot - lvl.frame.rot) < 1e-9 && re.frame.lat0 === lvl.frame.lat0) { lvl = re; tileBuildings = els; }
      }
      surround.buildings = surround.buildings.filter((q) => !inBox(q) || (lvl.buildings.length === 0 && !pointInPoly(0, 0, q.pts)));
    }
  }
  // the map server didn't send the streets in time: take them from the vector tiles (already downloading
  // for the skyline), so sidewalks, lamps, crosswalks and parked cars are there on a first visit too
  if (tilesP && !lvl.roads.length && around.partial) {
    let tt;
    const tiles = await Promise.race([tilesP, new Promise((r) => { tt = setTimeout(() => r(null), 4000); })]);
    clearTimeout(tt);
    if (signal && signal.aborted) throw new Error('aborted');
    const roadEls = tiles ? roadsFromTiles(tiles, lvl.frame, radius * 1.15) : [];
    if (roadEls.length) {
      const re = assembleLevel({ ...args, around: args.around.concat(tileBuildings, roadEls) });
      if (Math.abs(re.frame.rot - lvl.frame.rot) < 1e-9 && re.frame.lat0 === lvl.frame.lat0) lvl = re;
    }
  }
  if (surround && surround.water) { floodWorld(lvl.world, surround.water); thinPiers(lvl, surround.water); }
  if (!dressing) {
    let tt; const tiles = tilesP && await Promise.race([tilesP, new Promise((r) => { tt = setTimeout(() => r(null), SHOP_GRACE); })]); clearTimeout(tt);
    if (signal && signal.aborted) throw new Error('aborted');
    furnish(tiles);
  }
  if (imagery && dressing) try { lvl.sandlots((ring) => photoOver(imagery, ring), dressing, walkways || []); } catch (e) { console.error('diamonds', e.stack || e); }
  // no photo of it (the app's own parks, packs.js; a build without photos; or none came): the ground as the map has it, and trees where they are likely
  if (!imagery && tilesP && canPaint) {
    let tt; const tiles = await Promise.race([tilesP, new Promise((r) => { tt = setTimeout(() => r(null), SHOP_GRACE); })]); clearTimeout(tt); if (signal && signal.aborted) throw new Error('aborted');
    if (hasMap(tiles)) try { const P = await import('./landpaint.js'), climate = climateOf(c.lat, c.lon); imagery = P.paintLand({ tiles, frame: lvl.frame, buildings: lvl.buildings, floor: lvl.poly, beds: lvl.beds, tone: lvl.tone, climate, half: radius + 10, n: Math.min(maxTexture, 4096), canvas: sheetOf }); imagery.trees = P.likelyTrees(tiles, lvl.frame, lvl.roads, radius, climate); } catch (e) { console.error('ground', e.stack || e); }
  }
  const mapped = atCurb(lvl.trees.map((p) => ({ x: p.x, z: p.z, r: crownRadius(p, treeHash(p.x, p.z)), sp: p.sp, h: p.h, habit: p.habit, fixed: p.fixed, ...(p.girth && { girth: p.girth }) })), lvl.roads);
  const sharp = imagery && !imagery.quick;
  // trees read from the photo (a few hundred ms on a phone): with opts.treesAfter (a promise, e.g. the
  // first frame drawn) they're read after it instead of before you can skate, and arrive in `later`
  // with the same photo (nothing to swap). Started on the quick photo: the same wait, or a sharp one landing
  // while the park is being built would have its trees read before you can skate after all
  const deferTrees = sharp && treesAfter;
  const trees = sharp && !deferTrees ? mapped.concat(canopyTrees({ ...lvl, dressing }, imagery, radius)) : imagery ? mapped : lvl.trees;
  // (the sharp photo on its own, as soon as it is here: on a slow phone the trees take seconds to read out of it, and the ground was a blur till then)
  const sharpP = imagery && imagery.quick ? Promise.all([imageryP, treesAfter]).then(([full]) => full || null).catch(() => null) : null;
  const later = deferTrees ? Promise.resolve(treesAfter).then(async () => ({ imagery, trees: await canopyTreesSoon({ ...lvl, dressing }, imagery, radius) })).catch(() => null)
    : sharpP ? sharpP.then(async (full) => (full ? { imagery: full, trees: await canopyTreesSoon({ ...lvl, dressing }, full, radius) } : null)).catch(() => null) : null;
  return { ...lvl, trees, signs, dressing, imagery, later, sharpP, surround, surroundP, osmId: parkId, name: parkName, lat: lvl.frame.lat0, lon: lvl.frame.lon0, source: found.park ? 'osm' : 'point', partial: !!around.partial, baked: baked ? baked.baked : null };
}

// Sea, rivers, lakes and pools around the level (water.js), kept off the park, buildings and streets.
export function placeWater(lvl, tiles, { R, radius }) {
  try {
    const w = waterFromTiles(tiles, lvl.frame);
    if (!w.polys.length) return null;
    const roads = lvl.roads.length ? lvl.roads : roadsFromTiles(tiles, lvl.frame, radius * 1.15).filter((e) => !e.tags.bridge && !e.tags.tunnel).map((e) => ({ hw: 3.5, pts: e.geometry.map((p) => lvl.frame.toLocal(p.lat, p.lon)) }));
    return waterField(w, {
      half: R, N: R > 1000 ? 1024 : 640, base: lvl.world.base || (() => 0), roam: radius,
      dry: { polys: [lvl.poly, ...lvl.buildings.map((b) => b.pts)], segs: roads.flatMap((r) => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, pad: r.hw + SIDEWALK_W + 0.6 }))) },
    });
  } catch (e) { console.error('water', e.stack || e); return null; }
}

// Footpaths and promenades around the park (paths.js)
export function placePaths(lvl, tiles, { radius, water = null }) {
  try { return footpaths(tiles, lvl.frame, { R: radius - 6, poly: lvl.poly, buildings: lvl.buildings, roads: lvl.roads, depth: water ? water.depth : undefined, stairs: ((lvl.bridges && lvl.bridges.decks) || []).filter((d) => d.steps).map((d) => d.line) }); } catch (e) { console.error('paths', e.stack || e); return []; }
}

// what reads the photo over a piece of ground, about a point every `cell` m: (x, z) -> [r, g, b] or null
export function photoOver(I, ring, cell = 0.9) {
  const W = I.canvas.width, H = I.canvas.height, P = (x, z) => { const t = I.uv(x, z); return [t[0] * W, (1 - t[1]) * H]; }, xs = ring.map((p) => p.x), zs = ring.map((p) => p.z), box = [[Math.min(...xs), Math.min(...zs)], [Math.max(...xs), Math.min(...zs)], [Math.max(...xs), Math.max(...zs)], [Math.min(...xs), Math.max(...zs)]].map(([x, z]) => P(x, z));
  const u = box.map((p) => p[0]), v = box.map((p) => p[1]), x0 = Math.min(...u), y0 = Math.min(...v), w = Math.max(...u) - x0, h = Math.max(...v) - y0; if (!(w > 4 && h > 4)) return null; const n = Math.min(192, Math.ceil(Math.hypot(box[0][0] - box[2][0], box[0][1] - box[2][1]) * (I.mpp || 0.5) / cell)), c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'medium'; g.drawImage(I.canvas, x0, y0, w, h, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data;
  return (x, z) => { const [a, b] = P(x, z), i = Math.floor(((a - x0) / w) * n), j = Math.floor(((b - y0) / h) * n), o = (j * n + i) * 4; return i < 0 || j < 0 || i >= n || j >= n || d[o + 3] < 250 ? null : [d[o], d[o + 1], d[o + 2]]; };
}

const canPaint = typeof document !== 'undefined', hasMap = (tiles) => !!tiles && tiles.some((t) => t.layers && (t.layers.landcover || t.layers.landuse));
const sheetOf = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// Trees seen in the satellite photo but missing from OpenStreetMap (most street and park trees).
// Never inside the park, a building, a road or its sidewalks, on a ramp, or on top of a mapped tree.
const BED_TREE = 0.9;      // m: how far from the concrete a tree stands in a bed of the park
const OVERHANG = 2.6, ROW = 4.5;      // m: how far the crown of a street tree hangs out over the street; how near to each other two of them stand at the curb
// The map's trees on a sidewalk, or so near behind it that their branches hang over it (row, species.js); they stay where they are
export function atCurb(trees, roads) { const at = streetNear(roads || [], SIDEWALK_W + 2); return trees.map((t) => { const e = at(t.x, t.z); return e ? { ...t, row: true } : t; }); }
// The trees of a street stand in one line behind its curb, not about the sidewalk; and of those pushed into one line, the ones stay that have room beside the one before
function inRow(list, others, roads) {
  const near = new Map(), key = (x, z) => Math.floor(x / 8) * 65536 + Math.floor(z / 8), put = (t) => { const k = key(t.x, t.z); if (!near.has(k)) near.set(k, []); near.get(k).push(t); }, at = streetNear(roads, SIDEWALK_W + 2), out = []; for (const t of others || []) put(t);
  for (let t of list) {
    const e = at(t.x, t.z), off = e ? e.d - e.r.hw : 99;
    if (off < SIDEWALK_W + 0.4) {
      const by = CURB_OFF - off; t = { ...t, x: t.x - e.dz * e.side * by, z: t.z + e.dx * e.side * by, row: true }; const b = at(t.x, t.z); if (!b || b.d < b.r.hw + CURB_OFF - 0.05) continue;      // (into another street, at a corner)
      if ([-8, 0, 8].some((x) => [-8, 0, 8].some((z) => (near.get(key(t.x + x, t.z + z)) || []).some((q) => Math.hypot(q.x - t.x, q.z - t.z) < ROW)))) continue;
    }
    if (e && !t.row) t = { ...t, row: true }; put(t); out.push(t);
  }
  return out;
}
export function canopyTrees(...o) { const g = treesInPhoto(...o); for (let r; ; ) if ((r = g.next()).done) return r.value; }
export const SLOW = 40;
/** The same without holding up a frame: ms of work at a time, then a turn for everything else */
export async function canopyTreesSoon(lvl, imagery, radius, { pixels = null, ms = 5, rest = () => new Promise((r) => setTimeout(r)), now = () => performance.now() } = {}) {
  const g = treesInPhoto(lvl, imagery, radius, pixels);
  // (where frames take long, a turn takes a fifth of one, SLOW ms at most: at ms a frame the streets of a slow phone stood bare for half a minute)
  for (let t = now(), turn = ms; ; ) { const r = g.next(); if (r.done) return r.value; const n = now(); if (n - t > turn) { await rest(); t = now(); turn = Math.max(ms, Math.min(SLOW, (t - n) / 4)); } }
}
function* treesInPhoto(lvl, imagery, radius, pixels = null) {
  try {
    let data = pixels;
    if (!data && !imagery.trees) {
      const cv = imagery.canvas;
      data = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, cv.width, cv.height).data;
    }
    yield;
    const W = imagery.canvas.width, H = imagery.canvas.height;
    const segs = [];
    // (a street tree's crown hangs out over the street, and only the middle of it is no tree: its trunk is put behind the curb below)
    const beside = [];
    for (const r of lvl.roads || []) for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1]; segs.push({ a, b, pad: Math.max(1.5, r.hw - OVERHANG) }); beside.push({ a, b, pad: r.hw + SIDEWALK_W + 0.4 }); }
    for (const t of lvl.trees) segs.push({ a: t, b: t, pad: 3.5 }); segs.push(...(lvl.tracks || []));
    const other = makeBlocker({ polys: lvl.buildings.map((b) => b.pts), segs }), concrete = poured(lvl.poly, lvl.beds, BED_TREE), hit = (x, z) => other(x, z) || concrete(x, z);
    const deck = treeInDeck(lvl.bridges && lvl.bridges.decks);
    yield; const w = lvl.world, street = makeBlocker({ segs: beside }), built = makeBlocker({ polys: lvl.buildings.map((b) => b.pts), segs: (lvl.lamps || []).map((q) => ({ a: q, b: q, pad: 0.7 })).concat(lvl.tracks || []) }), solid = (x, z) => built(x, z) || concrete(x, z);
    const blocked = (x, z) => Math.hypot(x, z) > radius - 3 || hit(x, z) || (lvl.onLane && lvl.onLane(x, z)) || deck(x, z, 1e3) || (w.water && w.water(x, z) > -0.5) || (Math.abs(w.height(x, z) - w.natural(x, z)) > 0.04 && !street(x, z));
    const max = radius < RADIUS ? 900 : 2500;
    const found = imagery.trees ? imagery.trees.filter((t) => !blocked(t.x, t.z)).slice(0, max) : yield* searchTrees({ pixel: pixelReader(data, W, H, imagery.uv, imagery.mpp > 0.4 ? 1 : 2), R: radius, blocked, max, woods: lvl.greens && lvl.greens.length ? makeBlocker({ polys: lvl.greens, cell: 32 }) : null, paved: onSquare(lvl.squares) });
    yield; const out = inRow(settleTrees(found, lvl.roads || [], solid, (lvl.streets || []).filter((q) => q.kind === 'ramp' || q.kind === 'driveway')), lvl.trees, lvl.roads || []);
    // (none on a garden path, in a bus shelter, before a gate or on somebody's doorstep)
    yield; const F = lvl.frame, inWay = treeStops({ ...lvl, climate: F ? climateOf(F.lat0, F.lon0) : 'mixed' }), free = []; for (let i = 0; i < out.length; i++) { if (i % 100 === 99) yield; if (!inWay(out[i].x, out[i].z) && !deck(out[i].x, out[i].z, 1e3)) free.push(out[i]); }
    return free;
  } catch (e) { return []; }      // a photo we may not read (no CORS) just means no extra trees
}

// The terrain grid was sampled in an unrotated frame; wrap it to answer in another frame.
function reframe(grid, from, to) {
  if (!to) return { sample: (x, z) => grid.sample(x, z) };
  return {
    sample(x, z) { const g = to.toGeo(x, z); const p = from.toLocal(g.lat, g.lon); return grid.sample(p.x, p.z); },
  };
}
