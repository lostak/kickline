// Dry Fork: a made-up desert town with a concrete river through the middle of it, which has not seen water in years. Laid
// out like Fogline Heights (hilltown.js) as the map of a real place, so what dresses a real neighborhood dresses this one,
// with no network. The river (world.js wash) winds the length of the town, five meters deep at the top and seven at the
// bottom, a drop between; the streets go over it on bridges, a ditch comes into it from the skate park, and the freeway
// nobody finished crosses the lot. The same on every device. Pure, but for the pictures of the ground.
// tests/drytown.accuracy.test.js.
import { makeFrame } from './geo.js';
import { rng } from './daily.js';
import { assembleLevel } from './place.js';
import { SIDEWALK_W } from './streets.js';
import { wash, washWide, box, polyFeature } from './world.js';
import { hash, rect, sheet } from './hilltown.js';
import { ART } from './murallist.js';
import { bankArt } from './washmesh.js';
import { MOTEL } from './motel.js';
import { drawDesert } from './desertview.js';

export const DRY = {
  id: 'dryfork', name: 'Dry Fork', kind: 'Desert town', lat: 33.0142, lon: -112.8931, radius: 300,
  blurb: 'A desert town with a concrete river through the middle: banks to carve under every street bridge, and an old freeway over the top.',
  river: { x: 78, sway: 26, long: 85, z0: -258, z1: 258, half: 7, step: 6, drops: [[-96, -87, 5, 6.2], [108, 114, 6.2, 7]] },        // drops: from z to z, from m deep to m deep
  fork: { x0: 38, x1: 80, z: -45, run: 7, half: 2.3, R: 3, D: 3.2 },
  avenues: [{ x: -215, name: 'Quail Avenue', w: 8 }, { x: -130, name: 'Main Street', w: 13, main: true }, { x: -52, name: 'Ocotillo Avenue', w: 9 }, { x: 165, name: 'Depot Street', w: 10, work: true }, { x: 228, name: 'Mirage Avenue', w: 8, z0: -190, z1: 135 }],
  streets: [{ z: -232, name: 'Saguaro Street' }, { z: -140, name: 'Creosote Street', over: true }, { z: -62, name: 'Mesquite Street' }, { z: 62, name: 'Vermilion Street', over: true }, { z: 135, name: 'Cactus Wren Street' }, { z: 232, name: 'Agave Street', over: true }],
  streetW: 9, levee: 30, leveeW: 7.5,                                  // the roads along its banks: m from the middle of the river, m wide
  spur: { z: 176, x0: 8, x1: 190, w: 12, name: 'The Old Spur' },
  park: { x: 30, z: 24 }, far: 1300,
};
/** The middle of the river, x at z */
export const riverX = (z) => DRY.river.x + DRY.river.sway * Math.sin((z + 40) / DRY.river.long);
/** How deep it is at z */
export function riverD(z) { let D = DRY.river.drops[0][2]; for (const [a, b, , to] of DRY.river.drops) { const from = D; D = z <= a ? from : z >= b ? to : from + ((to - from) * (z - a)) / (b - a); if (z < b) break; } return D; }
let cut = null;
/** The river and the ditch that comes into it, as things dug into the ground */
export function rivers() {
  if (cut) return cut; const { river: r, fork: f } = DRY, line = [], zs = new Set(r.drops.flat().filter((v, i) => i % 4 < 2)); for (let z = r.z0; z <= r.z1 + 1e-6; z += r.step) zs.add(z);
  for (const z of [...zs].sort((a, b) => a - b)) line.push({ x: riverX(z), z, D: riverD(z) });
  return (cut = [wash(line, { half: r.half }), wash(Array.from({ length: 15 }, (_, i) => ({ x: f.x0 + ((f.x1 - f.x0) * i) / 14, z: f.z + f.run * (i / 14) ** 2, D: f.D })), { half: f.half, R: f.R })]);
}
/** How far (x, z) is from the top of the bank: less than 0, you are in it */
export function toBank(x, z) { let d = Infinity; for (const w of rivers()) { const q = w.near(x - 10, z - 10, 20) ? w.at(x, z) : null; d = Math.min(d, q ? q.d - washWide(w, q.D) : 5); } return d; }

const STUCCO = ['#e8d9bd', '#dcc19a', '#e7c9a9', '#cfa27f', '#f0e6d2', '#d8b08c', '#c98f6e', '#e3d3b4', '#b9c4b4', '#d9a58a'], BRICK = ['#a85f45', '#b8714f', '#c9a27a', '#8f5a48', '#d6b48c', '#9fb0a8', '#cf8f5e'], TIN = ['#b7b2a6', '#8d9a9c', '#c4a98a', '#9b7f68', '#a9a59a'];
/** The town as map elements in meters: { roads, bridges, buildings, walls, trees, paths, cacti } */
export function dryPlan() {
  const T = DRY, r = rng(6620), R = T.radius, inside = (x, z, m = 14) => Math.hypot(x, z) < R - m, half = (z) => Math.sqrt((R - 4) ** 2 - z * z), roads = [], bridges = [], buildings = [], walls = [], trees = [], paths = [], cacti = [];
  const W2 = T.streetW / 2, bank = washWide(rivers()[0], 7) + 1.5, east = (z) => riverX(z) + T.levee, west = (z) => riverX(z) - T.levee;
  // streets across: over the river on a bridge, or to the road along its bank and no further
  for (const s of T.streets) {
    const h = half(s.z), at = (list) => list.map((x) => ({ x, z: s.z })), tags = { highway: s.over ? 'tertiary' : 'residential' }, cross = (a, b) => T.avenues.filter((v) => v.x > a + 1 && v.x < b - 1 && s.z >= (v.z0 ?? -R) && s.z <= (v.z1 ?? R)).map((v) => v.x);
    const w = west(s.z), e = east(s.z), x0 = riverX(s.z) - bank, x1 = riverX(s.z) + bank;
    roads.push({ pts: at([-h, ...cross(-h, w), w, ...(s.over ? [x0] : [])]), width: T.streetW, name: s.name, tags }, { pts: at([...(s.over ? [x1] : []), e, ...cross(e, h), h]), width: T.streetW, name: s.name, tags });
    if (s.over) bridges.push({ pts: at([x0, x1]), width: T.streetW + 4, name: s.name, tags: { ...tags, bridge: 'yes' } });
  }
  for (const v of T.avenues) { const h = half(v.x), a = Math.max(-h, v.z0 ?? -h), b = Math.min(h, v.z1 ?? h), zs = [a, ...T.streets.map((s) => s.z).filter((z) => z > a + 1 && z < b - 1), ...(v.x === -52 ? [T.spur.z] : []), b].sort((p, q) => p - q); roads.push({ pts: zs.map((z) => ({ x: v.x, z })), width: v.w, name: v.name, tags: { highway: v.main ? 'secondary' : v.work ? 'tertiary' : 'residential' } }); }
  // the roads along the banks: all the way down the east side; on the west the skate park has the river to itself
  const along = (f, a, b, name) => { const zs = new Set([a, b, ...T.streets.map((s) => s.z).filter((z) => z >= a && z <= b)]); for (let z = Math.ceil(a / 12) * 12; z < b; z += 12) if (![...zs].some((q) => Math.abs(q - z) < 5)) zs.add(z); roads.push({ pts: [...zs].sort((p, q) => p - q).map((z) => ({ x: f(z), z })), width: T.leveeW, name, tags: { highway: 'residential' } }); };
  along(west, -232, -62, 'West Levee Road'); along(west, 62, 232, 'West Levee Road'); along(east, -232, 232, 'East Levee Road');
  // the freeway: up off Ocotillo Avenue, over both levee roads, the river and Depot Street, and down where the money ran out
  const { spur: P } = T, sp = (list) => list.map((x) => ({ x, z: P.z })); roads.push({ pts: sp([-52, P.x0]), width: P.w, name: P.name, tags: { highway: 'tertiary', 'parking:both': 'no' } }, { pts: sp([P.x1, half(P.z)]), width: P.w, name: P.name, tags: { highway: 'tertiary', 'parking:both': 'no' } });
  bridges.push({ pts: sp([P.x0, P.x1]), width: P.w + 3, name: P.name, tags: { highway: 'tertiary', bridge: 'yes', layer: '1' } });

  // Buildings stand clear of all of that and of each other
  const segs = [...roads, ...bridges].flatMap((q) => q.pts.slice(1).map((b, i) => ({ a: q.pts[i], b, w: q.width / 2 + (q.name === P.name ? 4 : SIDEWALK_W + 0.05) }))), taken = [];
  const free = (x0, x1, z0, z1, gap) => {
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) if (!inside(x, z)) return false;
    if (x1 > -T.park.x - 5 && x0 < T.park.x + 5 && z1 > -T.park.z - 5 && z0 < T.park.z + 5) return false;
    for (let x = x0; ; x = Math.min(x1, x + 5)) { for (let z = z0; ; z = Math.min(z1, z + 5)) { if (toBank(x, z) < 4) return false; for (const s of segs) { const ex = s.b.x - s.a.x, ez = s.b.z - s.a.z, t = Math.max(0, Math.min(1, ((x - s.a.x) * ex + (z - s.a.z) * ez) / (ex * ex + ez * ez))); if (Math.hypot(x - s.a.x - ex * t, z - s.a.z - ez * t) < s.w) return false; } if (z === z1) break; } if (x === x1) break; }
    return !taken.some((q) => x0 < q[1] + gap && x1 > q[0] - gap && z0 < q[3] + gap && z1 > q[2] - gap);
  };
  const put = (x0, x1, z0, z1, h, kind, c, gap = 0, more = {}) => { if (!free(x0, x1, z0, z1, gap)) return false; taken.push([x0, x1, z0, z1]); buildings.push({ pts: rect(x0, x1, z0, z1), h: +h.toFixed(1), tags: { building: kind, 'building:colour': c, 'roof:shape': 'flat', ...more } }); return true; };
  const pick = (list) => list[Math.floor(r() * list.length)];
  // the hotel, the picture house and the bank: what Main Street had when there was water
  put(-122.4, -100, -44, -20, 24, 'hotel', '#c98f6e'); put(-162, -137.6, 78, 104, 11, 'retail', '#b8714f'); put(-122.4, -104, 78, 98, 13.5, 'office', '#d6b48c');
  for (const v of T.avenues) for (const side of [-1, 1]) {
    const edge = v.x + side * (v.w / 2 + SIDEWALK_W), town = v.main; let z = -R + 20;
    while (z < R - 20) {
      const shop = town && Math.abs(z) < 160, w = shop ? 7.5 + 5 * r() : v.work ? 18 + 12 * r() : 11 + 4 * r(), deep = shop ? 15 + 5 * r() : v.work ? 22 + 6 * r() : 9 + 3 * r(), back = shop ? 0.1 : v.work ? 4 : 4.5 + 2 * r(), a = edge + side * back, b = a + side * deep;
      const ok = shop ? put(Math.min(a, b), Math.max(a, b), z, z + w - 0.03, r() < 0.3 ? 8.6 + r() : 4.8 + 1.6 * r(), 'retail', pick(BRICK), -0.05) : v.work ? put(Math.min(a, b), Math.max(a, b), z, z + w, 6.4 + 3 * r(), 'warehouse', pick(TIN), 5) : put(Math.min(a, b), Math.max(a, b), z, z + w, 3.6 + 0.9 * r(), 'house', pick(STUCCO), 4, { 'roof:shape': r() < 0.35 ? 'gabled' : 'flat' });
      z += ok ? (shop ? w : v.work ? w + 7 : w + 5 + 4 * r()) : 2.5;
    }
  }
  // ...and rows along the streets across, where there is room left
  for (const s of T.streets) for (const side of [-1, 1]) for (let x = -R + 20; x < R - 20;) { const w = 11 + 5 * r(), a = s.z + side * (W2 + SIDEWALK_W + 4.5 + 2 * r()), b = a + side * (9 + 3 * r()); x += put(x, x + w, Math.min(a, b), Math.max(a, b), 3.6 + 0.9 * r(), 'house', pick(STUCCO), 4, { 'roof:shape': r() < 0.35 ? 'gabled' : 'flat' }) ? w + 6 + 5 * r() : 3; }
  // a low wall to grind along the edge of the park, on the river side
  for (const s of [-1, 1]) walls.push({ pts: [{ x: T.park.x + 6, z: s * 8 }, { x: T.park.x + 6, z: s * 20 }], h: 0.45 });
  paths.push({ hw: 2.2, pts: [{ x: T.park.x + 1, z: 0 }, { x: riverX(0) - bank - 3, z: 0 }] }, { hw: 1.8, pts: [-52, -40, -28, -16, -4, 8, 20, 32, 44, 52].map((z) => ({ x: riverX(z) - bank - 3, z })).filter((p) => toBank(p.x, p.z) > 2.2) });
  // palms down Main Street, small trees by the houses, and the desert coming in wherever nobody stops it
  const open = (x, z, m) => inside(x, z, 6) && toBank(x, z) > 2.5 && !(Math.abs(x) < T.park.x + 3 && Math.abs(z) < T.park.z + 3) && !taken.some((q) => x > q[0] - m && x < q[1] + m && z > q[2] - m && z < q[3] + m) && !segs.some((s) => { const ex = s.b.x - s.a.x, ez = s.b.z - s.a.z, t = Math.max(0, Math.min(1, ((x - s.a.x) * ex + (z - s.a.z) * ez) / (ex * ex + ez * ez))); return Math.hypot(x - s.a.x - ex * t, z - s.a.z - ez * t) < s.w - 1.2 + (m > 1.5 ? 2.4 : 0); });
  for (const s of [-1, 1]) for (let z = -276; z < 277; z += 14) if (!T.streets.some((q) => Math.abs(q.z - z) < 11)) trees.push({ x: -130 + s * (6.5 + 1.2), z, sp: 'palm' });
  for (let i = 0; i < 1500 && trees.length < 130; i++) { const x = (r() - 0.5) * 2 * R, z = (r() - 0.5) * 2 * R; if (open(x, z, 2.6)) trees.push({ x, z, sp: r() < 0.2 ? 'palm' : 'broad' }); }
  for (let i = 0; i < 4000 && cacti.length < 90; i++) { const x = (r() - 0.5) * 2 * R, z = (r() - 0.5) * 2 * R; if (Math.hypot(x, z) > 60 && Math.hypot(x - MOTEL.x, z - MOTEL.z) > 4 && open(x, z, 2) && !cacti.some((c) => Math.hypot(c.x - x, c.z - z) < 6) && !trees.some((c) => Math.hypot(c.x - x, c.z - z) < 4)) cacti.push({ x, z, k: 0.75 + 0.5 * r(), yaw: r() * 6.28 }); }
  return { roads, bridges, buildings, walls, trees, paths, cacti };
}

// What stands on the floor of the river: ledges and rails along it, out of the way of the bridges
export function floorPlan() {
  const boxes = [], rails = [], y = (z) => -riverD(z), put = (z, l, off, h, w = 0.7) => { const x = riverX(z) + off; boxes.push({ ...box(x - w / 2, x + w / 2, z - l / 2, z + l / 2, y(z) + h, { grind: 'all' }), y0: y(z) }); };
  put(-196, 7, 2.6, 0.42); put(-186, 7, -2.6, 0.55); put(-20, 9, -3, 0.45); put(12, 6, 2.4, 0.6, 1.1); put(150, 8, 3, 0.45); put(205, 7, -2.6, 0.5);
  for (const [z, l, off, h] of [[-168, 7, 0, 0.45], [-6, 6, 3, 0.5], [92, 6, -2, 0.42], [190, 8, 0.5, 0.55]]) { const x = riverX(z) + off; rails.push({ kind: 'rail', pts: [[x, y(z) + h, z - l / 2], [x, y(z) + h, z + l / 2]] }); }
  return { boxes, rails };
}

/** What is painted on its banks: nothing where a bridge puts its foot or the ditch comes in. side: 1 toward x+ */
export const PAINTS = [['rolling', 14, 1], ['fish', -9, -1], ['cat', -92, -1], ['bands', -112, 1], ['blocks', 92, 1], ['heron', 106, -1], ['hand', 205, 1], ['poppies', -196, -1], ['push', -178, 1], ['ad-ice', 148, -1]].map(([id, z, side]) => ({ id, z, side, art: ART.findIndex((a) => a.id === id) }));

/** A race the length of the river (net/race.js route), bank to bank, one way or the other: rings clear of the ledges, and of the bridges. rnd: 0..1 numbers */
export function riverRace(rnd = Math.random) {
  const F = floorPlan(), things = [...F.boxes.map((b) => [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, (b.z1 - b.z0) / 2]), ...F.rails.map((r) => [r.pts[0][0], (r.pts[0][2] + r.pts[1][2]) / 2, (r.pts[1][2] - r.pts[0][2]) / 2])], clear = (x, z) => things.every(([a, b, l]) => Math.abs(x - a) > 2.2 || Math.abs(z - b) > l + 4), one = (v) => Math.round(v * 10) / 10;
  let side = rnd() < 0.5 ? -1 : 1; const out = [-226, -200, -166, -114, -80, -44, -8, 28, 86, 118, 150, 216].map((z, i, all) => { if (!i || i === all.length - 1) return [one(riverX(z)), z]; side = -side; for (let k = 0; k < 20; k++) { const x = riverX(z) + side * (5.5 + 5 * rnd()); if (clear(x, z)) return [one(x), z]; } return [one(riverX(z)), z]; });
  return rnd() < 0.5 ? out : out.reverse();
}

const GENUS = { palm: 'Washingtonia', broad: 'Parkinsonia' };
/** ...and as the elements the map server sends */
export function dryElements(plan = dryPlan(), frame = makeFrame(DRY.lat, DRY.lon, 0)) {
  let id = 7500000; const geo = (p) => frame.toGeo(p.x, p.z), way = (pts, tags) => ({ type: 'way', id: id++, tags, geometry: pts.map(geo) });
  return [
    ...plan.roads.map((q) => way(q.pts, { ...q.tags, name: q.name, width: String(q.width), surface: 'asphalt' })), ...plan.bridges.map((q) => way(q.pts, { ...q.tags, name: q.name, width: String(q.width) })), ...plan.buildings.map((q) => way([...q.pts, q.pts[0]], { ...q.tags, height: String(q.h) })),
    ...plan.walls.map((q) => way(q.pts, { barrier: 'retaining_wall', height: String(q.h) })), ...plan.trees.map((q) => ({ type: 'node', id: id++, tags: { natural: 'tree', genus: GENUS[q.sp] }, ...geo(q) })),
  ];
}

// Past the edge: the same flat desert, a few more houses, and mesas (desertview.js) standing on it
const wave = (x, z) => Math.sin(x / 97 + 0.7) * Math.sin(z / 81) + 0.4 * Math.sin(x / 41 - z / 57);
export const dryFar = (x, z) => { const r = Math.hypot(x, z), t = Math.max(0, Math.min(1, (r - DRY.radius) / 220)); return t * t * (3 - 2 * t) * (2.2 * wave(x, z) + 0.006 * (r - DRY.radius)); };
export function farDry(R = DRY.far) {
  const r = rng(771), out = []; let id = 7700000;
  for (let i = 0; i < 500 && out.length < 130; i++) { const a = r() * 6.283, d = DRY.radius + 20 + (R * 0.62 - DRY.radius) * r() * r(), x = Math.cos(a) * d, z = Math.sin(a) * d, w = 9 + 9 * r(), l = 10 + 12 * r(); if (Math.hypot(x, z) + 16 > R || out.some((q) => Math.hypot(q.pts[0].x - x, q.pts[0].z - z) < 26)) continue; if (Math.min(...rect(x, x + w, z, z + l).map((p) => Math.hypot(p.x, p.z))) < DRY.radius + 8) continue; out.push({ pts: rect(x, x + w, z, z + l), h: +(3.6 + 3 * r() * r()).toFixed(1), h0: 0, id: id++, own: true, colour: STUCCO[Math.floor(r() * STUCCO.length)] }); }
  return { buildings: out, trees: [] };
}

// ---- the pictures of the ground ----
const SAND = ['rgba(206,170,122,.5)', 'rgba(176,136,92,.4)', 'rgba(222,190,146,.45)', 'rgba(164,122,84,.3)'], SCRUB = ['rgba(120,118,72,.55)', 'rgba(98,100,62,.5)', 'rgba(142,128,80,.45)'];
export function paintDry(plan, canvas, n = 2048) {
  const T = DRY, half = T.radius + 12, S = sheet(half, n, canvas), { g, k, at, poly, line } = S; g.fillStyle = '#bf9a6c'; g.fillRect(0, 0, n, n);
  S.blobs(2400, 1.5, 9, SAND, 3); S.blobs(2600, 0.3, 0.9, SCRUB, 19); S.blobs(5200, 0.08, 0.24, ['rgba(110,84,58,.55)', 'rgba(232,206,168,.5)', 'rgba(88,70,52,.45)'], 41);
  // yards: raked gravel, each house its own, and the lots behind Main Street
  for (const b of plan.buildings) { const [p, , q] = b.pts, h = hash(p.x, p.z); if (b.tags.building === 'house') { poly(rect(p.x - 4, q.x + 4, p.z - 4, q.z + 4), ['rgba(214,196,164,.8)', 'rgba(186,150,116,.75)', 'rgba(200,182,150,.8)', 'rgba(170,152,112,.7)'][Math.floor(h * 4)]); } else if (b.tags.building === 'warehouse') poly(rect(p.x - 5, q.x + 5, p.z - 3, q.z + 6), 'rgba(150,142,130,.85)'); }
  for (const s of [-1, 1]) poly(rect(-130 + (s < 0 ? -44 : 27), -130 + (s < 0 ? -27 : 44), -58, 58), 'rgba(112,108,104,.8)');
  // the banks: a strip of gravel along the top
  const top = washWide(rivers()[0], 7) + 1.2; for (const f of rivers()) line(f.line, 2 * (f === rivers()[0] ? top : f.wide + 1), '#a59d8f');
  for (const f of rivers()) { line(f.line, 2 * (f.wide - 2.4), '#918a7e'); line(f.line, 2 * (f.half + 1.5), '#7c766c'); }      // (for the map: what is built of concrete is drawn as concrete)
  poly(rect(-T.park.x - 3, T.park.x + 5, -T.park.z - 3, T.park.z + 3), '#b1aa9c');
  for (const q of plan.roads) line(q.pts, q.width + 2 * SIDEWALK_W, '#b0a797'); for (const q of plan.roads) line(q.pts, q.width, '#55534f');
  for (const b of plan.buildings) { const [p, , q] = b.pts, h = hash(p.z, p.x); poly(b.pts, ['#d8cfbd', '#b9b0a2', '#c9bfae', '#9c958b', '#e3dccd'][Math.floor(h * 5)]); g.strokeStyle = 'rgba(70,58,46,.35)'; g.lineWidth = 0.4 * k; g.strokeRect(at(p.x + 0.4), at(p.z + 0.4), (q.x - p.x - 0.8) * k, (q.z - p.z - 0.8) * k); if (h > 0.3) { g.fillStyle = '#8f938f'; g.fillRect(at(p.x + 2 + 3 * h), at(p.z + 2.4), 1.5 * k, 1.5 * k); } }
  return S.imagery;
}
export function paintDryFar(far, canvas, R = DRY.far, n = 1024) {
  const S = sheet(R + 4, n, canvas), { g, poly, line } = S; g.fillStyle = '#ba9466'; g.fillRect(0, 0, n, n);
  S.blobs(1500, 14, 70, SAND, 5); S.blobs(5000, 1.2, 3.4, SCRUB, 23);
  // dry washes winding out of the hills, two tracks and the road out of town
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.3, pts = []; for (let d = 320; d < R; d += 40) { const b = a + 0.16 * Math.sin(d / 130 + i); pts.push({ x: Math.cos(b) * d, z: Math.sin(b) * d }); } line(pts, 7 + 3 * (i % 3), 'rgba(226,200,160,.65)'); }
  for (const v of DRY.avenues.slice(1, 4)) line([{ x: v.x, z: -R }, { x: v.x, z: R }], v.main ? 11 : 5, v.main ? '#5b5751' : 'rgba(168,140,104,.9)'); for (const s of DRY.streets.filter((q) => q.over)) line([{ x: -R, z: s.z }, { x: R, z: s.z }], 7, '#6b655c');
  for (const b of far.buildings) { const c = b.pts[0]; poly(rect(c.x - 6, b.pts[2].x + 6, c.z - 6, b.pts[2].z + 6), 'rgba(198,176,140,.8)'); poly(b.pts, '#c9bfae'); }
  return S.imagery;
}

/** The whole place, in the shape loadPlace gives a real one (hilltown.js buildTown) */
export function buildDry({ canvas = null, far = DRY.far, pixels = 2048 } = {}) {
  const T = DRY, plan = dryPlan(), frame = makeFrame(T.lat, T.lon, 0), geo = (p) => frame.toGeo(p.x, p.z), { x, z } = T.park, floor = floorPlan();
  const lvl = assembleLevel({ id: T.id, name: T.name, lat: T.lat, lon: T.lon, ring: rect(-x, x, -z, z).map(geo), parkTags: { leisure: 'pitch', sport: 'skateboard', name: T.name, lit: 'yes' }, around: dryElements(plan, frame), terrain: null, lidar: null, radius: T.radius, carve: rivers() }), { world, spot } = lvl;
  for (const f of floor.boxes) world.add(f); world.addRails(floor.rails); world.addRails(floor.boxes.flatMap((f) => [f.x0, f.x1].map((q) => ({ kind: 'ledge', pts: [[q, f.h, f.z0 + 0.08], [q, f.h, f.z1 - 0.08]] }))));
  for (const c of plan.cacti) world.add(polyFeature(rect(c.x - 0.28, c.x + 0.28, c.z - 0.28, c.z + 0.28), 4.6 * c.k, 'pole'));
  world.add(polyFeature(rect(MOTEL.x - 0.16, MOTEL.x + 0.16, MOTEL.z - 0.16, MOTEL.z + 0.16), MOTEL.low + MOTEL.h, 'pole'));
  world.far = dryFar;
  const dressing = lvl.dress([], plan.paths);
  // you start on the west bank with the river in front of you, and the line is the length of it
  const side = washWide(rivers()[0], riverD(0)); spot.start = { x: riverX(6) - side - 7, z: 6, yaw: Math.PI / 2, speed: 0 }; spot.gates = [6, 45, 85, 111, 150, 190, 225].map((q) => [riverX(q), q]); spot.kind = T.kind; spot.blurb = T.blurb;
  const trees = lvl.trees.map((p) => ({ x: p.x, z: p.z, r: p.sp === 'broad' ? 1.9 : 2.4, sp: p.sp, h: p.h, habit: p.habit, fixed: p.fixed })), out = farDry(far);
  return {
    ...lvl, trees, signs: [], dressing, name: T.name, notes: [T.blurb], imagery: canvas ? paintDry(plan, canvas, pixels) : null, later: null, surroundP: null, view: 'desert', drawView: (into, world, geo, o) => drawDesert(into, world, geo, o.low), course: { plan: riverRace, words: 'all the way along the river', wet: { x: riverX, deep: riverD, bank: toBank, wide: (z) => washWide(rivers()[0], riverD(z)), river: () => rivers()[0] } }, clear: 1.7, paints: PAINTS.map((p) => bankArt(rivers()[0], p, { middle: riverX, deep: riverD })), cacti: plan.cacti,
    surround: { R: far, buildings: out.buildings, trees: out.trees, imagery: canvas ? paintDryFar(out, canvas, far) : null, water: null, paths: plan.paths.map((q) => ({ ...q, soft: false, bike: false })) },
  };
}
