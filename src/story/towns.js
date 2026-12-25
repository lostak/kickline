// The towns the story is set in: Kickline City, and Fogline Heights across the bay (hilltown.js). The 24 goes between them
// once Bev has driven over the bridge. A mission says which one it is in with `town`; without, it is the city.
// Pure (tests/fogline.story.accuracy.test.js).
import { PROPS, STREETS } from './chapter1.js';
import { BAY } from './storybus.js';
import { BUS } from '../bus.js';
import { TOWN, landAt, townPlan } from '../hilltown.js';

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
const inside = (b, p) => p.x > b[0] && p.x < b[1] && p.z > b[2] && p.z < b[3];

export const TOWNS = {
  city: {
    id: 'city', name: 'Kickline City', place: 'harbor-plaza', half: 250, props: PROPS, bus: BAY, off: { x: -42.2, z: -46, yaw: toE },
    ground: () => 0, spots: (world) => world.spots, spotAt: (world, p) => world.spotAt(p.x, p.z), town: (level) => level.town, street: (r) => STREETS[r.id - 900], unnamed: [905, 915],
  },
  fogline: {
    id: 'fogline', name: 'Fogline Heights', place: 'fogline', half: TOWN.radius, props: [], bus: FRONT, off: OFF,
    ground: hillAt, spots: () => FOG_SPOTS, spotAt: (world, p) => FOG_SPOTS.find((q) => inside(q.bounds, p)) || null, town: () => foglinePlan(), street: (r) => r.name, unnamed: [], water: TOWN.shore,
    // the 24 comes down the main avenue, so that much of it you have seen
    seen: [[M, S[0]], [M, S.at(-1)], [FRONT.x, S.at(-1)]],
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
};
// the mission after which the 24 goes over the bridge whenever you like
export const BRIDGE_OPEN = 'the-wrong-way-round';
export const townOf = (m) => m.town || 'city';

/** The streets and houses of Fogline Heights the way the story's map wants them: { roads: [{ pts, hw, name }], buildings } */
let plan = null;
export function foglinePlan() {
  if (plan) return plan; const P = townPlan();
  const buildings = P.buildings.map((b) => { const [a, , c] = b.pts; return { x: (a.x + c.x) / 2, z: (a.z + c.z) / 2, sx: c.x - a.x, sz: c.z - a.z }; });
  return (plan = { roads: P.roads.map((r, i) => ({ id: i, pts: r.pts, hw: r.width / 2, name: r.name })), buildings });
}
