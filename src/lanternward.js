// Lantern Ward: a made-up Japanese town at night. A shrine on a wooded hill, long steps down from it, a street of small shops
// under paper lanterns, a raised railway with a skate plaza beside it, and a concrete canal through the houses below. Laid out
// like Fogline Heights (hilltown.js) and Dry Fork (drytown.js) as the map of a real place, so what dresses a real
// neighborhood of Tokyo dresses this one, with no network. The same on every device. Pure, but for the pictures of the
// ground. tests/lanternward.accuracy.test.js.
import { makeFrame } from './geo.js';
import { rng } from './daily.js';
import { assembleLevel } from './place.js';
import { SIDEWALK_W } from './streets.js';
import { wash, washWide, box, polyFeature } from './world.js';
import { hash, rect, sheet } from './hilltown.js';
import { giveShops } from './shops.js';
import { railLine } from './trains.js';
import { HALL, TORO } from './matsuri.js';

export const WARD = {
  id: 'lanternward', name: 'Lantern Ward', kind: 'Night town', lat: 35.1042, lon: 138.0931, radius: 300,
  blurb: 'A Japanese town at night: long shrine steps, a street of lanterns and small shops, a raised railway and a concrete canal.',
  lane: -45,                                                            // the street of shops, x; the shrine stands over its far end
  avenues: [{ x: -208, name: 'Heron Street', w: 6.5 }, { x: -126, name: 'Plum Street', w: 7 }, { x: 50, name: 'Station Avenue', w: 14, main: true }, { x: 132, name: 'Cedar Street', w: 7 }, { x: 212, name: 'Sparrow Street', w: 6.5 }],
  streets: [{ z: -228, name: 'Foxglove Street', w: 6, gap: true }, { z: -152, name: 'Shrine Street', w: 7.5 }, { z: -66, name: 'Platform Street', w: 9 }, { z: 62, name: 'Market Street', w: 9 }, { z: 158, name: 'Willow Street', w: 7 }, { z: 230, name: 'Lower Street', w: 6 }],
  alleys: [{ x: -86, z0: -152, z1: -66 }, { x: 8, z0: -152, z1: -66 }, { x: 90, z0: -152, z1: -66 }, { x: 172, z0: -152, z1: -66 }, { x: -167, z0: -66, z1: 62 }, { x: -86, z0: -66, z1: 62 }, { x: 90, z0: 62, z1: 92 }, { x: 172, z0: -66, z1: 62 }],
  tracks: { z: -41, w: 10, out: 1180 },                                          // the railway on its viaduct, over every street it meets
  canal: { z: 112, sway: 7, long: 62, half: 3.6, D: 4.4, x0: -268, x1: 268, step: 6 },
  hill: { x: -45, z: -238, flat: 24, foot: 72, h: 15 },                 // the shrine's hill: level within `flat` m, down to the street at `foot`
  steps: { z0: -214.5, z1: -168.5, w: 7 },
  park: { x: 30, z: 24 }, far: 1300,
};
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The land, m above the streets: flat, but for the hill of the shrine */
export function landAt(x, z) { const H = WARD.hill, d = Math.hypot(x - H.x, (z - H.z) * 1.0); return H.h * (1 - smooth(H.flat, H.foot, d)); }
export const canalZ = (x) => WARD.canal.z + WARD.canal.sway * Math.sin(x / WARD.canal.long);
let cut = null;
export function canal() { if (cut) return cut; const C = WARD.canal, line = []; for (let x = C.x0; x <= C.x1 + 1e-6; x += C.step) line.push({ x, z: canalZ(x), D: C.D }); return (cut = [wash(line, { half: C.half, R: 3, lean: 1.05 })]); }
/** How far (x, z) is from the top of the canal's wall: less than 0, you are in it */
export function toCanal(x, z) { const w = canal()[0], q = w.near(x - 10, z - 10, 20) ? w.at(x, z) : null; return q ? q.d - washWide(w, q.D) : 5; }

const PALE = ['#e9e5da', '#d9d3c4', '#c9c2b0', '#dfe2e0', '#b9b2a4', '#8f8a80', '#c7b79c', '#a8a196'], DARK = ['#5b4636', '#6e5845', '#4a4038', '#7a6552'], BLOCK = ['#c9c4b8', '#a9a69d', '#8d8f92', '#d7d2c5', '#77746f', '#b3a592', '#5f6468'];
/** The town as map elements in meters */
export function wardPlan() {
  const T = WARD, r = rng(8812), R = T.radius, inside = (x, z, m = 14) => Math.hypot(x, z) < R - m, half = (v) => Math.sqrt((R - 4) ** 2 - v * v), roads = [], bridges = [], tracks = [], buildings = [], steps = [], walls = [], trees = [], paths = [], rails = [];
  const bank = washWide(canal()[0], T.canal.D) + 1.2, pick = (list) => list[Math.floor(r() * list.length)], hillX = (z) => { const d = T.hill.foot + 2, q = d * d - (z - T.hill.z) ** 2; return q > 0 ? Math.sqrt(q) : 0; };
  const cutAt = (a, b, list) => [a, ...[...new Set(list)].filter((v) => v > a + 1 && v < b - 1).sort((p, q) => p - q), b];
  // streets across; the one behind the hill stops at the trees on either side
  const ups = [...T.avenues.map((v) => v.x), T.lane];
  for (const s of T.streets) { const h = half(s.z), H = s.gap ? hillX(s.z) : 0, tags = { highway: s.w > 8 ? 'tertiary' : 'residential' };
    for (const [a, b] of H ? [[-h, T.hill.x - H], [T.hill.x + H, h]] : [[-h, h]]) roads.push({ pts: cutAt(a, b, [...ups, ...T.alleys.filter((q) => q.z0 === s.z || q.z1 === s.z).map((q) => q.x)]).map((x) => ({ x, z: s.z })), width: s.w, name: s.name, tags }); }
  // avenues, each over the canal on a bridge; the street of shops goes the same way, for feet only
  const down = (x, z0, z1, width, name, tags) => { const c = canalZ(x), zs = T.streets.map((s) => s.z); roads.push({ pts: cutAt(z0, c - bank, zs).map((z) => ({ x, z })), width, name, tags }, { pts: cutAt(c + bank, z1, zs).map((z) => ({ x, z })), width, name, tags }); bridges.push({ pts: [{ x, z: c - bank }, { x, z: c + bank }], width: width + 3, name, tags: { ...tags, bridge: 'yes' } }); };
  for (const v of T.avenues) down(v.x, -half(v.x), half(v.x), v.w, v.name, { highway: v.main ? 'secondary' : 'residential' });
  down(T.lane, -152, half(T.lane), 7, 'Lantern Street', { highway: 'pedestrian' });
  for (const a of T.alleys) roads.push({ pts: [{ x: a.x, z: a.z0 }, { x: a.x, z: a.z1 }], width: 3.6, name: '', tags: { highway: 'service', service: 'alley' } });
  { const h = T.tracks.out; tracks.push({ pts: Array.from({ length: 41 }, (_, i) => ({ x: -h + (2 * h * i) / 40, z: T.tracks.z })), width: T.tracks.w, tags: { railway: 'rail', tracks: '2', bridge: 'viaduct', layer: '1', name: 'Ward Line' } }); }
  // up to the shrine: three flights, a low wall down either side to grind, a lantern by every landing
  const S = T.steps, third = (S.z1 - S.z0) / 3; for (let i = 0; i < 3; i++) steps.push({ pts: [{ x: T.lane, z: S.z0 + i * third + 1.2 }, { x: T.lane, z: S.z0 + (i + 1) * third - 1.2 }], width: S.w });
  paths.push({ hw: S.w / 2, steps: true, pts: [{ x: T.lane, z: S.z0 - 1 }, { x: T.lane, z: S.z1 + 1 }] }, { hw: 3.2, pts: [{ x: T.lane, z: S.z1 }, { x: T.lane, z: -156 }] }, { hw: 3, pts: [{ x: T.lane, z: S.z0 }, { x: T.lane, z: T.hill.z + 2 }] });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) walls.push({ pts: [{ x: T.lane + s * (S.w / 2 + 0.45), z: S.z0 + i * third + 1.6 }, { x: T.lane + s * (S.w / 2 + 0.45), z: S.z0 + (i + 1) * third - 1.6 }], h: 0.5 });
  rails.push(...[0, 1, 2].map((i) => ({ pts: [{ x: T.lane, z: S.z0 + i * third + 2 }, { x: T.lane, z: S.z0 + (i + 1) * third - 2 }] })));

  // Buildings stand clear of the streets, the tracks, the canal, the hill and each other
  const segs = [...roads, ...bridges, ...tracks].flatMap((q) => q.pts.slice(1).map((b, i) => ({ a: q.pts[i], b, w: q.width / 2 + (q.tags.railway ? 1.5 : q.tags.service ? 0.35 : q.tags.highway === 'pedestrian' ? 0.3 : SIDEWALK_W + 0.05) }))), taken = [];
  const clear = (x, z) => segs.every((s) => { const ex = s.b.x - s.a.x, ez = s.b.z - s.a.z, t = Math.max(0, Math.min(1, ((x - s.a.x) * ex + (z - s.a.z) * ez) / (ex * ex + ez * ez))); return Math.hypot(x - s.a.x - ex * t, z - s.a.z - ez * t) >= s.w; });
  const free = (x0, x1, z0, z1, gap) => {
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) if (!inside(x, z) || landAt(x, z) > 0.05) return false;
    if (x1 > T.lane - 7 && x0 < T.lane + 7 && z1 > T.hill.z && z0 < -155) return false;      // (the way up to the shrine)
    if (x1 > -T.park.x - 4 && x0 < T.park.x + 4 && z1 > -T.park.z - 12 && z0 < T.park.z + 4) return false;
    for (let x = x0; ; x = Math.min(x1, x + 4)) { for (let z = z0; ; z = Math.min(z1, z + 4)) { if (toCanal(x, z) < 3.2 || !clear(x, z)) return false; if (z === z1) break; } if (x === x1) break; }
    return !taken.some((q) => x0 < q[1] + gap && x1 > q[0] - gap && z0 < q[3] + gap && z1 > q[2] - gap);
  };
  const put = (x0, x1, z0, z1, h, kind, c, gap = 0, more = {}) => { [x0, x1] = [Math.min(x0, x1), Math.max(x0, x1)]; [z0, z1] = [Math.min(z0, z1), Math.max(z0, z1)]; if (!free(x0, x1, z0, z1, gap)) return false; taken.push([x0, x1, z0, z1]); buildings.push({ pts: rect(x0, x1, z0, z1), h: +h.toFixed(1), tags: { building: kind, 'building:colour': c, 'roof:shape': 'flat', ...more } }); return true; };
  // along a line down the map (or across it): shops wall to wall, towers, or houses with a strip of yard
  const row = (across, at, side, back, a, b, make) => { let u = a; while (u < b - 4) { const q = make(u); const p = at + side * back(q), d = p + side * q.deep, ok = across ? put(u, u + q.w - 0.04, p, d, q.h, q.kind, q.c, q.gap, q.more) : put(p, d, u, u + q.w - 0.04, q.h, q.kind, q.c, q.gap, q.more); u += ok ? q.w + Math.max(0, q.gap) : 1.5; } };
  const shop = () => ({ w: 4.6 + 2.6 * r(), deep: 9 + 4 * r(), h: 6.6 + 3.1 * Math.floor(r() * 2.6), kind: 'retail', c: r() < 0.3 ? pick(DARK) : pick(PALE), gap: -0.05 });
  const tower = () => ({ w: 10 + 8 * r(), deep: 14 + 5 * r(), h: 16 + 3.2 * Math.floor(r() * 7), kind: r() < 0.55 ? 'retail' : 'office', c: pick(BLOCK), gap: 0.3 });
  const flats = () => ({ w: 13 + 8 * r(), deep: 10 + 3 * r(), h: 9.6 + 3 * Math.floor(r() * 4), kind: 'apartments', c: pick(PALE), gap: 1.2 });
  const house = () => ({ w: 7.5 + 2.6 * r(), deep: 7.5 + 2.5 * r(), h: 5.6 + 0.9 * r(), kind: 'house', c: pick(r() < 0.25 ? DARK : PALE), gap: 1, more: { 'roof:shape': r() < 0.7 ? 'gabled' : 'flat' } });
  for (const s of [-1, 1]) row(false, T.lane, s, () => 3.5 + 0.35, -147, 58, shop);
  for (const s of [-1, 1]) row(false, 50, s, () => 7 + SIDEWALK_W + 0.1, -280, 280, (z) => (z > -240 && z < 92 ? tower() : flats()));
  for (const [z, w] of [[-66, 9], [62, 9]]) for (const s of [-1, 1]) row(true, z, s, () => w / 2 + SIDEWALK_W + 0.1, -285, 285, (x) => (x > -130 && x < 140 ? { ...shop(), w: 6 + 4 * r(), h: 9.6 + 3.1 * Math.floor(r() * 3) } : r() < 0.3 ? flats() : house()));
  for (const a of T.alleys) for (const s of [-1, 1]) row(false, a.x, s, () => 1.8 + 0.5, a.z0 + 4, a.z1 - 4, (z) => (r() < 0.45 && a.z1 === -66 ? { ...shop(), w: 4 + 1.6 * r(), deep: 7.5 + 2 * r(), h: 5.8 + 3 * Math.floor(r() * 1.5) } : house()));
  for (const v of T.avenues) if (!v.main) for (const s of [-1, 1]) row(false, v.x, s, (q) => v.w / 2 + SIDEWALK_W + (q.kind === 'house' ? 1.1 : 0.4), -285, 285, () => (r() < 0.18 ? flats() : house()));
  for (const q of T.streets) for (const s of [-1, 1]) row(true, q.z, s, (b) => q.w / 2 + SIDEWALK_W + (b.kind === 'house' ? 1.1 : 0.4), -285, 285, () => (r() < 0.16 ? flats() : house()));
  // the shrine, at the head of the steps
  const H = T.hill;
  // trees: the wood on the hill, cherries along the canal, a few in the lots
  const open = (x, z, m) => inside(x, z, 6) && toCanal(x, z) > 0.9 && clear(x, z) && !taken.some((q) => x > q[0] - m && x < q[1] + m && z > q[2] - m && z < q[3] + m) && !(Math.abs(x) < T.park.x + 2 && Math.abs(z) < T.park.z + 2);
  for (let i = 0; i < 1400 && trees.length < 130; i++) { const a = r() * 6.283, d = H.foot * 1.04 * Math.sqrt(r()), x = H.x + Math.cos(a) * d, z = H.z + Math.sin(a) * d; if (!open(x, z, 2) || (Math.abs(x - H.x) < 7.5 && z > H.z - 4) || (d < 17) || trees.some((t) => Math.hypot(t.x - x, t.z - z) < 4.4)) continue; trees.push({ x, z, sp: r() < 0.6 ? 'pine' : 'broad' }); }
  for (const s of [-1, 1]) for (let x = -258; x < 259; x += 8.5) { const z = canalZ(x) + s * (bank + 0.9); if (open(x, z, 1.4)) trees.push({ x, z, sp: 'cherry' }); }
  for (let i = 0; i < 700 && trees.length < 300; i++) { const x = (r() - 0.5) * 2 * R, z = (r() - 0.5) * 2 * R; if (open(x, z, 1.8) && !trees.some((t) => Math.hypot(t.x - x, t.z - z) < 5)) trees.push({ x, z, sp: r() < 0.25 ? 'pine' : 'broad' }); }
  for (const s of [-1, 1]) { const pts = []; for (let x = -256; x <= 256; x += 8) pts.push({ x, z: canalZ(x) + s * (bank + 1.9) }); let run = []; const flush = () => { if (run.length > 1) paths.push({ hw: 1.1, pts: run }); run = []; }; for (const p of pts) if (ups.some((u) => Math.abs(u - p.x) < 10) || !inside(p.x, p.z, 8)) flush(); else run.push(p); flush(); }
  return { roads, bridges, tracks, buildings, steps, walls, trees, paths, rails };
}

const GROWS = { pine: { genus: 'Cryptomeria', leaf_type: 'needleleaved' }, cherry: { genus: 'Prunus' }, broad: { leaf_type: 'broadleaved' } };
/** ...and as the elements the map server sends */
export function wardElements(plan = wardPlan(), frame = makeFrame(WARD.lat, WARD.lon, 0)) {
  let id = 7900000; const geo = (p) => frame.toGeo(p.x, p.z), way = (pts, tags) => ({ type: 'way', id: id++, tags, geometry: pts.map(geo) }), node = (q, tags) => ({ type: 'node', id: id++, tags, ...geo(q) });
  return [
    ...plan.roads.map((q) => way(q.pts, { ...q.tags, ...(q.name && { name: q.name }), width: String(q.width), surface: q.tags.highway === 'pedestrian' ? 'paving_stones' : 'asphalt' })), ...plan.bridges.map((q) => way(q.pts, { ...q.tags, name: q.name, width: String(q.width) })), ...plan.tracks.map((q) => way(q.pts, q.tags)),
    ...plan.buildings.map((q) => way([...q.pts, q.pts[0]], { ...q.tags, height: String(q.h) })), ...plan.steps.map((q) => way(q.pts, { highway: 'steps', width: String(q.width) })), ...plan.walls.map((q) => way(q.pts, { barrier: 'retaining_wall', height: String(q.h) })), ...plan.rails.map((q) => way(q.pts, { barrier: 'handrail' })),
    ...plan.trees.map((q) => node(q, { natural: 'tree', ...GROWS[q.sp] })),
  ];
}

/** What stands there that no map knows (wardview.js draws it, matsuri.js has the shapes), and what light it throws on the ground (nightlight.js) */
export function wardDress() {
  const T = WARD, S = T.steps, third = (S.z1 - S.z0) / 3, gates = [{ x: T.lane, z: S.z1 + 5, w: 7.8 }, { x: T.lane, z: S.z0 - 3.5, w: 6.4 }], hallAt = { x: T.hill.x, z: T.hill.z - 4 }, toro = [], bonbori = [], strings = [], glows = [];
  for (let i = 0; i <= 3; i++) for (const s of [-1, 1]) toro.push({ x: T.lane + s * (S.w / 2 + 1.6), z: S.z0 + i * third, yaw: 0 }); for (const z of [-222, -228.5]) for (const s of [-1, 1]) toro.push({ x: T.lane + s * 5.2, z, yaw: 0 });
  const over = T.avenues.map((v) => v.x).concat(T.lane), bank = washWide(canal()[0], T.canal.D) + 1.05; for (const s of [-1, 1]) for (let x = -240; x <= 240; x += 16) { const at = x + (s > 0 ? 8 : 0); if (!over.some((u) => Math.abs(u - at) < 9)) bonbori.push({ x: at, z: canalZ(at) + s * bank, yaw: 0 }); }
  for (let z = -144; z <= 56; z += 7.5) if (Math.abs(z - T.tracks.z) > 9 && Math.abs(z + 66) > 6) strings.push({ a: [T.lane - 4, 5.5, z], b: [T.lane + 4, 5.5, z], n: 5 });
  for (const q of strings) glows.push({ x: T.lane, z: q.a[2], h: 4.4, k: 0.27, col: [1, 0.46, 0.2] }); for (const q of toro) glows.push({ x: q.x, z: q.z, h: 1.6, k: 0.7, col: [1, 0.66, 0.34] }); for (const q of bonbori) glows.push({ x: q.x, z: q.z, h: 2.2, k: 0.6, col: [1, 0.58, 0.3] }); glows.push({ x: hallAt.x, z: hallAt.z + 7, h: 5, k: 0.9, col: [1, 0.62, 0.3] }); for (const g of gates) for (const s of [-1, 1]) glows.push({ x: g.x + s * g.w * 0.42, z: g.z + 1.5, h: 2.6, k: 0.75, col: [1, 0.6, 0.34] });
  return { gates, hall: hallAt, toro, bonbori, strings, glows };
}
/** The names over the shops: what they sell, in the words of the map */
const TRADES = [['麺屋つき', 'ramen', 'food'], ['らーめん灯', 'ramen', 'food'], ['居酒屋ちょうちん', 'bar', 'food'], ['焼鳥とり松', 'restaurant', 'food'], ['寿司みなと', 'sushi', 'food'], ['そば処山吹', 'noodle', 'food'], ['天ぷら川風', 'restaurant', 'food'], ['うどんこむぎ', 'noodle', 'food'], ['喫茶ポプラ', 'cafe', 'food'], ['珈琲しずく', 'cafe', 'food'], ['餃子一番星', 'restaurant', 'food'], ['お好み焼きまる', 'restaurant', 'food'], ['たこ焼き小町', 'fast_food', 'food'], ['定食やまびこ', 'restaurant', 'food'], ['スナック月見草', 'bar', 'food'], ['大衆酒場三日月', 'bar', 'food'], ['パンのほし', 'bakery', 'food'], ['和菓子つばき', 'bakery', 'food'], ['たい焼き福', 'bakery', 'food'], ['茶舗わかば', 'tea', 'food'], ['カレーの灯台', 'restaurant', 'food'], ['バー夜更け', 'bar', 'food'],
  ['古本いろは', 'books', 'shop'], ['レコード銀河', 'music', 'shop'], ['靴のあゆみ', 'shoes', 'shop'], ['花屋すみれ', 'florist', 'grocer'], ['理容すずめ', 'hairdresser', 'shop'], ['美容室リボン', 'hairdresser', 'shop'], ['みどり薬局', 'pharmacy', 'shop'], ['眼鏡のひかり', 'optician', 'shop'], ['時計の針', 'watches', 'shop'], ['コインランドリー泡', 'laundry', 'shop'], ['文具えんぴつ', 'stationery', 'shop'], ['玩具こま', 'toys', 'shop'], ['自転車ペダル', 'bicycle', 'bike'], ['金物かなづち', 'hardware', 'shop'], ['八百屋あおば', 'greengrocer', 'grocer'], ['鮮魚うしお', 'seafood', 'shop'], ['精肉まるよし', 'butcher', 'shop'], ['酒店みのり', 'alcohol', 'shop'], ['スケート工房 輪', 'skate', 'shop'], ['ゲームセンター流星', 'electronics', 'shop'], ['写真館まばたき', 'photo', 'shop'], ['着物はなぶさ', 'clothes', 'shop'], ['古着屋ボタン', 'clothes', 'shop'], ['駄菓子きらきら', 'grocery', 'grocer'], ['電器ピカリ', 'electronics', 'shop'], ['カラオケうぐいす', 'music', 'shop'], ['ペットひなた', 'pet', 'shop'], ['米屋いなほ', 'grocery', 'grocer'], ['COFFEE & RECORDS', 'cafe', 'food'], ['夜市スケート', 'skate', 'shop'], ['質屋くら', 'jewelry', 'shop'], ['銭湯鶴の湯', 'spa', 'shop']];
/** A shop or more for every house with one: [{ x, z, kind, name, sub }], the same name never twice within a few doors */
export function wardShops(buildings) {
  const r = rng(305), out = [], list = buildings.filter((b) => b.kind === 'shop' || (b.tags && b.tags.building === 'retail')); let i = 0; const near = [];
  for (const b of list) { const xs = b.pts.map((p) => p.x), zs = b.pts.map((p) => p.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), n = Math.max(1, Math.min(3, Math.round(Math.max(x1 - x0, z1 - z0) / 6))); for (let k = 0; k < n; k++) { let q; for (let t = 0; t < 12; t++) { q = TRADES[(i += 1 + Math.floor(r() * 9)) % TRADES.length]; if (!near.slice(-14).includes(q)) break; } near.push(q); const u = (k + 0.5) / n, wide = x1 - x0 > z1 - z0; out.push({ x: wide ? x0 + (x1 - x0) * u : (x0 + x1) / 2, z: wide ? (z0 + z1) / 2 : z0 + (z1 - z0) * u, name: q[0], sub: q[1], kind: q[2] }); } }
  return out;
}

// What stands on the floor of the canal
export function floorPlan() {
  const C = WARD.canal, boxes = [], rails = [], y = -C.D; for (const [x, l, off, h] of [[-190, 7, 1.4, 0.45], [-96, 8, -1.2, 0.5], [-10, 9, 1.3, 0.45], [92, 7, -1.3, 0.55], [176, 8, 1.1, 0.45]]) { const z = canalZ(x) + off; boxes.push({ ...box(x - l / 2, x + l / 2, z - 0.35, z + 0.35, y + h, { grind: 'all' }), y0: y }); }
  for (const [x, l, h] of [[-150, 7, 0.5], [20, 7, 0.5], [132 + 20, 6, 0.42]]) { const z = canalZ(x); rails.push({ kind: 'rail', pts: [[x - l / 2, y + h, z], [x + l / 2, y + h, z]] }); }
  return { boxes, rails };
}

/** Past the edge: the same small houses in rows, a ring of mid-rises, and a cluster of towers to the east */
export function farWard(R = WARD.far) {
  const r = rng(4410), out = [], trees = []; let id = 7990000;
  const blocks = (s) => { for (let x = -R; x < R; x += s) for (let z = -R; z < R; z += s) { const cx = x + s / 2, cz = z + s / 2, d = Math.hypot(cx, cz); if (d < WARD.radius + s * 0.75 || d > R - s || r() < 0.06) continue; const mid = Math.hypot(cx - 620, cz + 90), high = Math.max(0, 1 - mid / 330), n = high > 0.15 ? 1 : 2, m = d > 560 ? 1 : n; if (Math.abs(cz - WARD.tracks.z) < s / 2 + 6) continue;
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const w = (s - 9) / n, long = (s - 9) / m, x0 = x + 4.5 + i * long, z0 = z + 4.5 + j * w, h = high > 0.15 ? 24 + high * high * (70 + 120 * r()) + 20 * r() : r() < 0.2 ? 15 + 18 * r() : 6 + 5 * r(); out.push({ pts: rect(x0 + 0.6, x0 + long - 0.6 - 3 * r(), z0 + 0.6, z0 + w - 0.6 - 3 * r()), h: +h.toFixed(1), h0: 0, id: id++, own: true, colour: BLOCK[Math.floor(r() * BLOCK.length)] }); } } };
  blocks(47); return { buildings: out, trees };
}

// ---- the pictures of the ground ----
export function paintWard(plan, canvas, n = 2048) {
  const T = WARD, half = T.radius + 12, S = sheet(half, n, canvas), { g, poly, line } = S; g.fillStyle = '#7d7a72'; g.fillRect(0, 0, n, n);
  S.blobs(2200, 1, 7, ['rgba(108,104,96,.5)', 'rgba(138,134,124,.45)', 'rgba(94,98,82,.4)'], 11); S.blobs(900, 1, 4, ['rgba(74,88,52,.55)', 'rgba(92,104,62,.5)'], 29);
  g.fillStyle = '#4c5734'; g.beginPath(); g.arc(S.at(T.hill.x), S.at(T.hill.z), (T.hill.foot + 2) * S.k, 0, 7); g.fill(); S.blobs(2600, 0.6, 3, ['rgba(62,74,40,.6)', 'rgba(92,84,54,.5)', 'rgba(74,92,48,.5)'], 53, (x, z) => landAt(x, z) > 0.3);
  poly(rect(T.hill.x - 15, T.hill.x + 15, T.hill.z - 15, T.steps.z0 + 1), '#a9a290'); poly(rect(T.lane - 5, T.lane + 5, T.steps.z0, -156), '#8f8b80');
  const top = washWide(canal()[0], T.canal.D); line(canal()[0].line, 2 * top + 7, '#98948a'); line(canal()[0].line, 2 * (top - 0.6), '#85827b'); line(canal()[0].line, 2 * T.canal.half, '#6f6d68');
  poly(rect(-T.park.x - 3, T.park.x + 5, -T.park.z - 26, T.park.z + 4), '#a7a49c');
  for (const q of plan.roads) line(q.pts, q.width + 2 * (q.tags.service ? 0.3 : SIDEWALK_W), '#9a978f'); for (const q of plan.roads) line(q.pts, q.width, q.tags.highway === 'pedestrian' ? '#8d8378' : '#4a4b4f');
  for (const b of plan.buildings) { const [p, , q] = b.pts, h = hash(p.z, p.x); poly(b.pts, ['#8f9296', '#6c6e72', '#a8a69f', '#57595e', '#7d7468'][Math.floor(h * 5)]); g.strokeStyle = 'rgba(30,30,34,.4)'; g.lineWidth = 0.4 * S.k; g.strokeRect(S.at(p.x + 0.4), S.at(p.z + 0.4), (q.x - p.x - 0.8) * S.k, (q.z - p.z - 0.8) * S.k); }
  return S.imagery;
}
export function paintWardFar(far, canvas, R = WARD.far, n = 1024) {
  const S = sheet(R + 4, n, canvas), { g, poly } = S; g.fillStyle = '#5d5d5e'; g.fillRect(0, 0, n, n); S.blobs(1500, 6, 26, ['rgba(84,88,74,.5)', 'rgba(106,104,98,.45)', 'rgba(70,80,56,.5)'], 5);
  for (const b of far.buildings) poly(b.pts, hash(b.id, 3) < 0.5 ? '#84837f' : '#6b6c70'); return S.imagery;
}

/** The whole place, in the shape loadPlace gives a real one (hilltown.js buildTown) */
export function buildWard({ canvas = null, far = WARD.far, pixels = 2048 } = {}) {
  const T = WARD, plan = wardPlan(), frame = makeFrame(T.lat, T.lon, 0), geo = (p) => frame.toGeo(p.x, p.z), { x, z } = T.park, floor = floorPlan();
  const lvl = assembleLevel({ id: T.id, name: T.name, lat: T.lat, lon: T.lon, ring: rect(-x, x, -z, z).map(geo), parkTags: { leisure: 'pitch', sport: 'skateboard', name: T.name, lit: 'yes' }, around: wardElements(plan, frame), terrain: { sample: landAt, cut: true }, lidar: null, radius: T.radius, carve: canal() }), { world, spot } = lvl;
  for (const f of floor.boxes) world.add(f); world.addRails(floor.rails); world.addRails(floor.boxes.flatMap((f) => [f.z0, f.z1].map((q) => ({ kind: 'ledge', pts: [[f.x0 + 0.08, f.h, q], [f.x1 - 0.08, f.h, q]] }))));
  // the shrine is solid, and so are the legs of the gates and the lanterns of stone: you can hit them, and ride up on its floor
  const D = wardDress(), A = D.hall, top = landAt(A.x, A.z), solid = (x0, x1, z0, z1, h) => world.add(polyFeature(rect(x0, x1, z0, z1), h, 'pole')), W = HALL.w / 2, d = HALL.d / 2;      // ('pole': wardview.js draws it. h: over the land)
  solid(A.x - W, A.x + W, A.z - d, A.z + d, HALL.base); solid(A.x - 5.3, A.x + 5.3, A.z - d + 1, A.z + 0.5, HALL.eave); for (let i = 0; i < 3; i++) solid(A.x - HALL.steps / 2, A.x + HALL.steps / 2, A.z + d + i * 0.36, A.z + d + (i + 1) * 0.36, HALL.base - ((i + 1) * HALL.base) / 4);
  for (const g of D.gates) for (const s of [-1, 1]) solid(g.x + (s * g.w) / 2 - 0.26, g.x + (s * g.w) / 2 + 0.26, g.z - 0.26, g.z + 0.26, 3.4); for (const q of D.toro) solid(q.x - 0.28, q.x + 0.28, q.z - 0.28, q.z + 0.28, TORO.h);
  const yb = top + HALL.base; world.addRails([[[A.x - W, yb, A.z + d], [A.x - HALL.steps / 2, yb, A.z + d]], [[A.x + HALL.steps / 2, yb, A.z + d], [A.x + W, yb, A.z + d]], [[A.x - W, yb, A.z - d], [A.x - W, yb, A.z + d]], [[A.x + W, yb, A.z - d], [A.x + W, yb, A.z + d]]].map((pts) => ({ kind: 'ledge', pts })));
  world.far = () => 0; const names = giveShops(lvl.buildings, wardShops(lvl.buildings)), deck = lvl.bridges.decks.filter((d) => d.kind === 'rail').sort((a, b) => b.len - a.len)[0], rail = []; for (let s = 0; deck && s <= deck.len + 0.1; s += 10) { const q = deck.at(Math.min(s, deck.len)); rail.push({ x: q.x, z: q.z, y: q.top }); } if (rail[0].x > rail.at(-1).x) rail.reverse();
  const dressing = lvl.dress([], plan.paths);
  // you start in front of the shrine, at the top of the steps, and the line goes down them, along the lanterns, under the tracks and into the canal
  spot.start = { x: T.lane, z: T.steps.z0 - 7, yaw: 0, speed: 0 }; spot.gates = [[T.lane, -190], [T.lane, -160], [T.lane, -110], [T.lane, -41], [T.lane, 20], [T.lane, 70]]; spot.kind = T.kind; spot.blurb = T.blurb;
  const trees = lvl.trees.map((p) => ({ x: p.x, z: p.z, r: 2.2, sp: p.sp, h: p.h, habit: p.habit, fixed: p.fixed })), out = farWard(far);
  const line = railLine(rail);
  return {
    ...lvl, trees, signs: names, ward: { ...D, rail, line }, trains: { lines: [line], crossings: [], gates: [] }, glows: D.glows, dressing, name: T.name, notes: [T.blurb], imagery: canvas ? paintWard(plan, canvas, pixels) : null, later: null, surroundP: null, steps: plan.steps, view: 'ward', mood: 'night', hush: 0.7, damp: 0.82,
    surround: { R: far, buildings: out.buildings, trees: out.trees, imagery: canvas ? paintWardFar(out, canvas, far) : null, water: null, paths: plan.paths.map((q) => ({ ...q, soft: false, bike: false })) },
  };
}
