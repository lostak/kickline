// The towns the story is set in: Kickline City, Fogline Heights across the bay (hilltown.js), and Dry Fork, two hours into the
// desert (drytown.js). The 24 goes to each of them once Bev has driven there (`open`: after which mission). A mission says which one it is in with `town`; without, it is the city.
// Pure (tests/sevencorners.accuracy.test.js, tests/highwater.accuracy.test.js).
import { PROPS, STREETS } from './chapter1.js';
import { BAY } from './storybus.js';
import { BUS } from '../bus.js';
import { TOWN, landAt, townPlan } from '../hilltown.js';
import { DRY, dryPlan, riverD, riverX, rivers } from '../drytown.js';
import { washHeight, washWide } from '../world.js';

const S = TOWN.streets, M = TOWN.main, FLOOR = landAt(0, 0), toE = Math.PI / 2, toW = -Math.PI / 2;
/** How high the ground is in Fogline Heights, as the game has it: 0 on the terrace */
export const hillAt = (x, z) => landAt(x, z) - FLOOR;
/** Where the 24 stands on Front Street, by the water, its front toward the end of the street */
export const FRONT = { x: 11, z: S.at(-1) + 4.15, yaw: toE };
// where it lets you off, and where Bev waits: on the sidewalk in front of it
const OFF = { x: FRONT.x + BUS.len / 2 + 6.5, z: S.at(-1) + 6.6, yaw: Math.PI };
export const BEV_THERE = [FRONT.x + BUS.len / 2 + 2, S.at(-1) + 6.7, toE];

const spot = (id, name, bounds, x, z, yaw = 0) => ({ id, name, bounds, center: [(bounds[0] + bounds[1]) / 2, (bounds[2] + bounds[3]) / 2], start: { x, z, yaw } });
export const FOG_SPOTS = [
  spot('fog-top', 'Top of the Hill', [26, 64, -262, -231], M - 1.8, S[0] + 5.6),
  spot('fog-ribbon', 'The Ribbon', [-88, -64, -172, -108], TOWN.wind.x, S[1] + 5),
  spot('fog-steps', 'The Long Steps', [-13, 13, -168, -112], 0, S[1] + 5),
  spot('fogline', 'The Terrace', [-TOWN.park.x, TOWN.park.x, -TOWN.park.z, TOWN.park.z], 0, S[3] + 5),
  spot('fog-square', 'Foghorn Square', [-TOWN.square.x, TOWN.square.x, TOWN.square.z0, TOWN.square.z1], 0, TOWN.square.z0 + 1),
  spot('fog-water', 'The Waterfront', [-60, 100, 221, 231], 30, 224, toW),
];

/** How high the ground is in Dry Fork: 0, and down in the river as deep as that is there */
export const dryAt = (x, z) => rivers().reduce((h, w) => Math.min(h, washHeight(w, x, z) ?? 0), 0);
/** On top of the river's bank, `back` m from the edge; side: 1 the east one */
export const bankAt = (z, side = -1, back = 2) => [+(riverX(z) + side * (washWide(rivers()[0], riverD(z)) + back) * Math.hypot(1, (riverX(z + 1) - riverX(z - 1)) / 2)).toFixed(1), z];
/** Where the 24 stands in Dry Fork: on Main Street, outside the hotel, its front to the north */
export const COACH = { x: -125, z: -27, yaw: Math.PI };
export const BEV_DRY = [-122.3, COACH.z - BUS.len / 2 - 2, Math.PI];
const along = (z0, z1) => { const xs = []; for (let z = z0; z <= z1; z += 4) xs.push(riverX(z)); const w = washWide(rivers()[0], riverD(z1)); return [Math.min(...xs) - w, Math.max(...xs) + w, z0, z1]; };
export const DRY_SPOTS = [
  spot('dry-main', 'Main Street', [-141, -119, -58, 58], -130, 0, Math.PI),
  spot('dryfork', 'The Slab', [-DRY.park.x, DRY.park.x, -DRY.park.z, DRY.park.z], 34, 0, -toE),
  spot('dry-gauge', 'The Gauge', [bankAt(76)[0] - 8, bankAt(76)[0] + 3, 68, 98], bankAt(90)[0] - 1, 90, Math.PI),
  spot('dry-head', 'The Headwater', along(-256, -208), riverX(-226), -226),
  spot('dry-river', 'The Dry River', along(-60, 54), riverX(20), 20, Math.PI),
  spot('dry-spur', 'The Old Spur', [DRY.spur.x0, DRY.spur.x1, DRY.spur.z - 7, DRY.spur.z + 7], 4, DRY.spur.z, toE),
  spot('dry-grate', 'The Wheel', along(204, 246), riverX(212), 212),
];
const inside = (b, p) => p.x > b[0] && p.x < b[1] && p.z > b[2] && p.z < b[3];

const longer = (r) => Math.hypot(r.pts.at(-1).x - r.pts[0].x, r.pts.at(-1).z - r.pts[0].z);
// the gauge: a tall board with marks on it at the foot of the far bank, where Odell can read it; and the old gate across the
// river below Agave Street, down until somebody turns its wheel (view.js draws both)
const GAUGE = { kind: 'gauge', x: +(riverX(72) + 7.4).toFixed(1), z: 72, hx: 0.12, hz: 0.42, h: -0.6 };
export const GATE = { kind: 'gate', x: +riverX(241).toFixed(1), z: 241, hx: 19, hz: 0.14, h: -3.4 };
export const TOWNS = {
  city: {
    id: 'city', name: 'Kickline City', place: 'harbor-plaza', half: 250, props: PROPS, bus: BAY, off: { x: -42.2, z: -46, yaw: toE },
    ground: () => 0, spots: (world) => world.spots, spotAt: (world, p) => world.spotAt(p.x, p.z), open: 'the-wrong-way-round', trip: 'Bev drives you home', town: (level) => level.town, street: (r) => STREETS[r.id - 900], unnamed: [905, 915],
  },
  fogline: {
    id: 'fogline', name: 'Fogline Heights', place: 'fogline', open: 'the-wrong-way-round', trip: 'Bev drives you over the bridge', half: TOWN.radius, props: [], bus: FRONT, off: OFF,
    ground: hillAt, spots: () => FOG_SPOTS, spotAt: (world, p) => FOG_SPOTS.find((q) => inside(q.bounds, p)) || null, town: () => foglinePlan(), street: (r) => r.name, unnamed: [], water: TOWN.shore,
    // the 24 comes down the main avenue, so that much of it you have seen
    seen: [[M, S[0]], [M, S.at(-1)], [FRONT.x, S.at(-1)]],
  },
  dryfork: {
    id: 'dryfork', name: 'Dry Fork', place: 'dryfork', open: 'end-of-the-line', trip: 'Two hours, dead straight', half: DRY.radius, props: [GAUGE, GATE], bus: COACH, off: { x: COACH.x, z: BEV_DRY[1] - 4.8, yaw: 0 },
    ground: dryAt, spots: () => DRY_SPOTS, spotAt: (world, p) => DRY_SPOTS.find((q) => inside(q.bounds, p)) || null, town: () => dryMap(), street: (r) => r.name, get unnamed() { return dryMap().roads.filter((r, i, all) => all.some((q, j) => q.name === r.name && (longer(q) > longer(r) || (j < i && longer(q) === longer(r))))).map((r) => r.id); }, river: true,
    // in along Main Street, and as much of the way to the river as you can see from the bus
    seen: [[-130, 232], [-130, COACH.z - 14]],
  },
};
// your first look at the place, over the bridge
const at = (x, up, z) => [x, hillAt(x, Math.min(z, TOWN.shore)) + up, z];
export const OVER = {
  fogline: [
    { a: [-150, hillAt(-150, TOWN.shore) + 30, 214], b: [-172, hillAt(-150, TOWN.shore) + 24, 220], la: [-440, 0, 330], lb: [-440, 2, 350], text: 'Thirty years, and Bev had never seen the far end of the bridge. The 24 did not go over fifteen.', dur: 6.6, title: '<small>Across the bay</small>Fogline Heights' },
    { a: at(-135, 34, 236), b: at(-96, 25, 252), la: at(20, 8, 120), lb: at(30, 10, 80), text: 'Houses all the way up. Somebody had hung their washing out over a drop.', dur: 6 },
    { a: at(M, 3.2, 226), b: at(M, 5.5, 219), la: at(M, 10, 60), lb: at(M, 14, 0), text: 'Seven blocks. Seven corners. All of it pointing at the water, and not one skateboard.', dur: 6.6 },
  ],
  dryfork: [
    { a: [-60, 40, 372], b: [-48, 33, 340], la: [40, 0, 60], lb: [44, 0, 60], text: 'Two hours, dead straight. Bev changed gear once, to see if it still worked.', dur: 6.6, title: '<small>The end of the line</small>Dry Fork' },
    { a: [riverX(-178), -2.2, -178], b: [riverX(-164), -2.5, -164], la: [riverX(-128), -3.2, -124], lb: [riverX(-118), -3.4, -112], text: 'It had a river, and four bridges to get over it with, and a gauge to say how deep it was.', dur: 6.6 },
    { a: [riverX(56) - 2, -3.9, 57], b: [riverX(52) - 1, -4.4, 52], la: [riverX(20), -5.2, 12], lb: [riverX(20), -5.2, 8], text: 'It hadn\'t had any water in twenty-two years. But somebody had swept it.', dur: 6.6 },
  ],
};
// the mission after which the 24 goes over the bridge whenever you like
export const BRIDGE_OPEN = TOWNS.fogline.open;
/** The other towns the 24 goes to from `here`; has(id): a mission is done */
export const stopsFrom = (here, has) => Object.values(TOWNS).filter((t) => t.id !== here && has(t.open));
export const townOf = (m) => m.town || 'city';

/** The streets and houses of Fogline Heights the way the story's map wants them: { roads: [{ pts, hw, name }], buildings } */
let plan = null;
export function foglinePlan() {
  if (plan) return plan; const P = townPlan();
  const buildings = P.buildings.map((b) => { const [a, , c] = b.pts; return { x: (a.x + c.x) / 2, z: (a.z + c.z) / 2, sx: c.x - a.x, sz: c.z - a.z }; });
  return (plan = { roads: P.roads.map((r, i) => ({ id: i, pts: r.pts, hw: r.width / 2, name: r.name })), buildings });
}
/** ...and those of Dry Fork, with the river and the ditch: { ..., rivers: [{ pts, hw }] } */
let dry = null;
export function dryMap() {
  if (dry) return dry; const P = dryPlan(), box = (pts) => { const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs); return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, sx: x1 - x0, sz: z1 - z0 }; };
  return (dry = { roads: [...P.roads, ...P.bridges].map((r, i) => ({ id: i, pts: r.pts, hw: r.width / 2, name: r.name })), buildings: P.buildings.map((b) => box(b.pts)), rivers: rivers().map((w, i) => ({ pts: w.line, hw: washWide(w, riverD(0)) * (i ? 0.6 : 1) })) });
}
