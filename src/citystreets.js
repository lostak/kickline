// Kickline City's streets. The city is made up, but its streets go through the same builders as real
// places (streets.js, streetscape.js), so it gets the same curbs, sidewalks, crossings, signals, lamps,
// parked cars, traffic and people. It is also the only place in the offline app, which never downloads a map.
// Pure (tested in tests/citystreets.accuracy.test.js).
import { World, buildSpots, polyFeature } from './world.js';
import { cityBlocks } from './citylayout.js';
import { outerLife } from './outskirts.js';
import { STREETS, CITY_SIGNS } from './citynames.js';
import { streetSigns } from './streetsigns.js';
import { buildStreets, SIDEWALK_W } from './streets.js';
import { rng } from './daily.js';
import { CAR, junctions, streetLamps, trafficControl, parkedCars, carFootprint, cornerFurniture } from './streetscape.js';
import { pick } from './carkinds.js';
import { makeBlocker } from './canopy.js';
import { pocketSpots } from './pocketspots.js';
import { cityLots, bays } from './lots.js';
import { avenueTrees } from './avenue.js';
import { KIT, corners, dressStreets, dressSolids } from './dressing.js';
import { HARBOR } from './harbor.js';
import { dressParks } from './outfits.js';
import { courtyards } from './courtyards.js';
import { frontYards } from './gardens.js';
import { chooseWorks, worksPosts, worksAt, worksSolids, worksCeiling } from './works.js';
import { chooseMurals } from './murals.js';
import { localTrees } from './habits.js';
import { layLawns } from './treelawn.js';
import { openRoof, settleRoofs, roofCeiling } from './openroofs.js';
import { madeUpStops, inBay } from './bus.js';

const SIZE = 250, OUT = SIZE + 60;     // the streets run on past the edge, so none stops short of it
// [axis it runs along, where it sits across, from, to, class, a bike lane or a bus lane down each side instead of parked cars, m wide]: threaded between the spots by hand
const LINES = [
  ['z', -160, -OUT, OUT, 'secondary', 'bus', 10.7],
  ['z', -83, -OUT, OUT, 'secondary', 'lane'],
  ['z', -20, -OUT, -40, 'residential'],
  ['z', 42, -OUT, OUT, 'residential'],
  ['z', 128, -OUT, -61, 'secondary'],
  ['z', 128, 4, OUT, 'secondary'],
  ['z', 167, 4, OUT, 'residential'],
  ['x', -140, -160, -83, 'residential'],
  ['x', -140, -20, 128, 'residential'],
  ['x', -40, -160, 42, 'secondary'],
  ['x', -61, 42, OUT, 'residential'],
  ['x', 4, 42, OUT, 'residential'],
  ['x', 40, -83, 42, 'residential'],
  ['x', 118, -OUT, 42, 'secondary', 'lane'],
  ['x', 205, -OUT, 42, 'residential'],
  ['x', 205, 128, OUT, 'residential'],
];

// The gas station on the corner by the bus avenue: its forecourt, the roof over the pumps (openroofs.js), and where its two drives meet the curb
export const STATION = { pad: [-150.4, -129.6, -61.2, -49.4], roof: [-147.6, -132.6, -59, -50.6], drives: [{ pts: [{ x: -145.5, z: -52 }, { x: -145.5, z: -45.8 }], hw: 2.4 }, { pts: [{ x: -148, z: -55 }, { x: -154.4, z: -55 }], hw: 2.4 }] };
const onPad = (x, z, m = 0) => x > STATION.pad[0] - m && x < STATION.pad[1] + m && z > STATION.pad[2] - m && z < STATION.pad[3] + m;

// the lines as map ways: every crossing is a point both streets share, the way OpenStreetMap draws them
export function cityWays() {
  const pt = (l, s) => (l[0] === 'x' ? { x: s, z: l[1] } : { x: l[1], z: s });
  return LINES.map((l, i) => {
    const cuts = LINES.filter((o) => o[0] !== l[0] && o[1] >= l[2] && o[1] <= l[3] && l[1] >= o[2] && l[1] <= o[3]).map((o) => o[1]);
    const at = [...new Set([l[2], ...cuts, l[3]])].sort((a, b) => a - b);
    return { type: 'way', id: 900 + i, tags: { highway: l[4], name: STREETS[i], lanes: l[5] === 'bus' ? '4' : '2', ...(l[5] === 'bus' ? { busway: 'lane', width: String(l[6]) } : l[5] ? { cycleway: l[5] } : {}) }, geometry: at.map((s) => { const p = pt(l, s); return { lat: p.z, lon: p.x }; }) };
  });
}

export function createCity() {
  const spots = buildSpots(), extra = [], pockets = pocketSpots();
  for (const p of pockets) extra.push(...p.features);
  const inSpot = (x, z, pad = 0) => spots.some(({ bounds: b }) => x > b[0] - pad && x < b[1] + pad && z > b[2] - pad && z < b[3] + pad);
  const inside = (x, z) => Math.abs(x) < SIZE - 6 && Math.abs(z) < SIZE - 6;
  const streets = buildStreets({ around: cityWays(), frame: { toLocal: (lat, lon) => ({ x: lon, z: lat }) }, inPark: inSpot, radius: SIZE * 1.45, ways: STATION.drives });
  const roads = streets.roads;
  extra.push(...streets.features);

  const blocks = cityBlocks({ spots, size: SIZE }, roads);
  const [px0, px1, pz0, pz1] = STATION.roof, open = [openRoof({ building: 'roof', amenity: 'fuel' }, [{ x: px0, z: pz0 }, { x: px1, z: pz0 }, { x: px1, z: pz1 }, { x: px0, z: pz1 }], 4)]; extra.push(...settleRoofs(open));
  for (const b of blocks.near) extra.push(polyFeature(b.pts, b.h));
  chooseMurals(blocks.near, { roads, climate: 'city', max: 16 });
  const walls = blocks.near.map((b) => b.pts);
  const built = makeBlocker({ polys: walls });
  const taken = makeBlocker({ polys: walls, segs: roads.flatMap((r) => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, pad: r.hw + 0.3 }))) });
  const free = (x, z) => inside(x, z) && !inSpot(x, z, 0.5) && !taken(x, z);
  const curbside = (x, z) => inside(x, z) && !inSpot(x, z, 0.5) && !built(x, z);

  const js = junctions(roads);
  const square = (x, z, r, h, kind) => extra.push(polyFeature([{ x: x - r, z: z - r }, { x: x + r, z: z - r }, { x: x + r, z: z + r }, { x: x - r, z: z + r }], h, kind));
  const lamps = streetLamps(roads, js, { max: 250, ok: free });
  for (const l of lamps) square(l.x, l.z, 0.14, l.h, 'pole');
  const traffic = trafficControl(roads, js, 'na', free);
  for (const q of traffic.signals) square(q.x, q.z, 0.14, 6, 'pole');
  for (const q of traffic.signs) square(q.x, q.z, 0.14, 2.5, 'pole');
  // the names of the streets, on the posts and lights that are there (another post would stand in the way of the story's lines), each where
  // the city's own sheet of signs has it (facade.js)
  const nameplates = streetSigns({ roads, js, traffic, buildings: blocks.near, climate: 'city', region: 'na', reach: SIZE - 6, ok: () => false });
  for (const b of nameplates.boards) b.name = CITY_SIGNS.indexOf(nameplates.names[b.name]); nameplates.names = CITY_SIGNS;
  const furniture = cornerFurniture(roads, js, { region: 'na', cuts: streets.cuts, ok: (x, z) => curbside(x, z) && free(x, z) });
  for (const q of furniture.hydrants) square(q.x, q.z, 0.16, 0.8, 'furniture');
  for (const q of furniture.bins) square(q.x, q.z, 0.3, 0.95, 'furniture');

  // what the shops and houses put out on the sidewalk (dressing.js)
  const paved = new World([], { size: SIZE * 1.5, extra: streets.features }), stand = (a, r) => a.map((q) => ({ x: q.x, z: q.z, r }));
  const offPocket = (x, z) => !pockets.some(({ bounds: b }) => x > b[0] - 1 && x < b[1] + 1 && z > b[2] - 1 && z < b[3] + 1);
  const ok = (x, z) => curbside(x, z) && offPocket(x, z) && !onPad(x, z), keep = [...stand(lamps, 0.5), ...stand(traffic.signals, 0.6), ...stand(traffic.signs, 0.5), ...stand(furniture.hydrants, 0.6), ...stand(furniture.bins, 0.5)];
  // work on the buildings (works.js): posts on the sidewalk, and decks over it
  const stops = madeUpStops(roads), works = chooseWorks(blocks.near, { roads, cuts: streets.cuts, keep: [...keep, ...stand(stops, 5)], climate: 'city', ok, ground: (x, z) => paved.height(x, z), reach: SIZE * 1.4, max: 6 });
  for (const w of works) for (const [s, d] of worksPosts(w)) { const [x, z] = worksAt(w, s, d); keep.push({ x, z, r: 0.35 }); } extra.push(...worksSolids(works));
  // (the story's bags at four bus stops, chapter7.js: nobody puts a table on one)
  for (const [x, z] of [[-76.7, -66.8], [-89.6, -22.4], [-138, -46.5], [-153.4, 19.8]]) keep.push({ x, z, r: 0.9 });
  const dressing = dressStreets({ buildings: blocks.near, roads, js, cuts: streets.cuts, reach: SIZE * 1.4, max: 420, stops, ok, keep });
  dressing.push(...frontYards({ buildings: blocks.near, roads, cuts: streets.cuts, ok, keep, taken: dressing, climate: 'city', reach: SIZE * 1.4, max: 160, beds: 0, slabs: 0 }));
  // cars along the curbs, but nobody parks at a bus stop
  const poles = dressing.filter((q) => q.t === 'busstop'), cars = parkedCars(roads, js, { mix: 'cab', max: 150, cuts: streets.cuts, ok: curbside }).filter((c) => !inBay(c, poles));
  for (const c of cars) extra.push(polyFeature(carFootprint(c), c.h, 'car'));
  // what makes each park a place of its own (harbor.js, outfits.js)
  const ride = new World(spots, { size: SIZE }), outfits = dressParks(spots, (x, z) => ride.height(x, z)), things = outfits.flatMap((o) => o.items), laid = outfits.slice(1).flatMap((o) => o.bare); dressing.push(...things); for (const o of outfits) extra.push(...o.features);
  const put = dressSolids(dressing, { lift: (x, z) => paved.height(x, z) });
  extra.push(...put.features);

  // trees in the yards and squares between the buildings, in loose rows with some missing
  const r = rng(41), trees = [];
  const yard = makeBlocker({ polys: [], segs: roads.flatMap((w) => w.pts.slice(1).map((b, i) => ({ a: w.pts[i], b, pad: corridor(w) + 1 }))) });
  const wall = (x, z, pad) => blocks.near.some((b) => Math.abs(x - b.x) < b.sx / 2 + pad && Math.abs(z - b.z) < b.sz / 2 + pad);
  for (let x = -228; x <= 228; x += 12) for (let z = -228; z <= 228; z += 12) {
    const p = { x: x + (r() - 0.5) * 5, z: z + (r() - 0.5) * 5, r: 1.9 + r() * 1.1 }, skip = r() < 0.4 || Math.hypot(p.x - HARBOR.anchor.x, p.z - HARBOR.anchor.z) < 9 || things.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 5) || laid.some((b) => p.x > b[0] - 1 && p.x < b[1] + 1 && p.z > b[2] - 1 && p.z < b[3] + 1);
    if (!skip && !onPad(p.x, p.z, 2) && !pockets.some(({ bounds: b }) => p.x > b[0] - 2 && p.x < b[1] + 2 && p.z > b[2] - 2 && p.z < b[3] + 2) && !inSpot(p.x, p.z, 5) && !yard(p.x, p.z) && !wall(p.x, p.z, 3.4)) trees.push(p);
  }

  for (const p of [...pockets, ...outfits]) trees.push(...p.trees);

  // what's on the ground between it all, and a few cars in the car parks
  const lots = cityLots({ size: SIZE, roads, buildings: blocks.near, spots, pockets, trees }); lots.bare(...STATION.pad); for (const o of outfits) for (const q of o.bare) lots.bare(...q);
  for (const b of bays(lots)) if (b.r < 0.34) {
    const kind = pick('na', b.r / 0.34, (b.r * 9973) % 1), c = { x: b.x, z: b.z, dx: b.dx, dz: b.dz, len: kind.kind === 'sedan' ? 4.3 : 4.7, wid: CAR.wid, ...kind, lot: true };
    cars.push(c); extra.push(polyFeature(carFootprint(c), c.h, 'car'));
  }

  // somebody is filling up
  { const kind = pick('na', 0.42, 0.3), p = open[0].pumps[1], c = { x: p.x, z: p.z + 1.9, dx: 1, dz: 0, len: 4.5, wid: CAR.wid, ...kind, lot: true, pump: true }; cars.push(c); extra.push(polyFeature(carFootprint(c), c.h, 'car')); }

  // and what people have put on it: tables, a playground, a basketball court (courtyards.js)
  const yards = courtyards({ parcels: lots.parcels, buildings: blocks.near, roads, spots, pockets: [...pockets, { bounds: STATION.pad }, ...laid.map((bounds) => ({ bounds }))], trees, size: SIZE, keep: dressing.map((q) => ({ x: q.x, z: q.z, r: Math.hypot(q.w || KIT[q.t].w, q.d || KIT[q.t].d) / 2 + 0.9 })) }), stood = dressSolids(yards); dressing.push(...yards); extra.push(...stood.features);
  for (const q of yards) if (q.t === 'chips' || q.t === 'grow') { const C = corners(q), X = C.map((p) => p.x), Z = C.map((p) => p.z), m = 0.3; lots.bare(Math.min(...X) + m, Math.max(...X) - m, Math.min(...Z) + m, Math.max(...Z) - m); }      // (no blades through them)

  const world = new World(spots, { size: SIZE, extra, rails: [...pockets.flatMap((p) => p.rails), ...streets.rails, ...outfits.flatMap((o) => o.ledges), ...put.rails, ...stood.rails] });
  const plain = new World(spots, { size: SIZE, extra: pockets.flatMap((p) => p.features) });
  world.bare = (x, z) => plain.height(x, z);       // for the light bake: a curb or a hydrant casts nothing worth a million lookups
  world.pockets = pockets; world.lots = lots; world.ceiling = roofCeiling(open, worksCeiling(works, world.ceiling));
  // rows of trees at the curb (after the lots and the yards, which know only the trees between the buildings)
  trees.push(...avenueTrees({ solids: streets.solids, ok, wall, taken: [...keep, ...stand(stops, 3), ...dressing.map((q) => ({ x: q.x, z: q.z, r: Math.hypot(q.w || KIT[q.t].w, q.d || KIT[q.t].d) / 2 }))] }));
  // (the quiet streets have their strip of grass)
  const verge = layLawns(streets.solids, roads.filter((r) => r.tags.highway === 'residential'), blocks.near, dressing) ? 0 : null;
  const town = { roads, trees, outfits, verge, treeMix: { broad: 1, leafy: localTrees(40.7, -74) }, junctions: js, streets: streets.solids, lamps, traffic, nameplates, cars, furniture, dressing, buildings: blocks.near, open, out: { ...blocks.out, ...outerLife(roads, blocks.out, SIZE), blocks: blocks.ring, shops: blocks.ring.filter((b) => b.kind === 'shop') }, region: 'na', settled: true };
  return { world, blocks, town };
}

// a street's whole strip, sidewalks and all: what has to stay clear of the spots and the buildings
export const corridor = (r) => r.hw + SIDEWALK_W;
