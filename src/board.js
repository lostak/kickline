// The skateboard, as one is made: seven plies pressed with a nose, a tail and a hollow between the rails, showing in stripes round the edge; cast
// trucks on a baseplate, their two rubbers round the kingpin; wheels with a lip, a core and a bearing. Shapes only, in metres, the board along z
// with the ground at 0: render.js hangs and turns them. They are drawn with the rider (fuse.js), so points cost a little and draws nothing.
import * as THREE from '../vendor/three.module.min.js';
import { skin, join, TONE } from './rider.js';

// L, W: half its length and width; TOP, UNDER: of the wood, from the middle its mesh hangs by (Y); ROUND: from where the ends are cut round; KICK: from where nose
// and tail rise, over BEND, at SLOPE; HOLLOW: the rails over the middle; SOFT: how much its edges are sanded round
export const DECK = { L: 0.4, W: 0.11, Y: 0.1, TOP: 0.011, UNDER: -0.0015, ROUND: 0.262, KICK: 0.284, BEND: 0.05, SLOPE: 0.6, HOLLOW: 0.006, SOFT: 0.0014 };
export const TRUCK = { Z: 0.27, AXLE: 0.0305, WHEEL: 0.0945, HANGER: 0.066, R: 0.032 };
// half its width at z, and how high its middle is there
export const halfAt = (z) => { const u = Math.max(0, Math.abs(z) - DECK.ROUND) / (DECK.L - DECK.ROUND); return u >= 1 ? 0 : DECK.W * (1 - u ** 2.5) ** (1 / 2.2); };
export const liftAt = (z) => { const d = Math.abs(z) - DECK.KICK, b = DECK.BEND; return d <= 0 ? 0 : DECK.SLOPE * (d < b ? (d * d) / (2 * b) : d - b / 2); };
const deckY = (x, z) => liftAt(z) + (x / DECK.W) ** 2 * DECK.HOLLOW;
// along it: closer together where it bends and where the ends are cut round
const ZS = (() => { const end = Array.from({ length: 11 }, (_, i) => DECK.ROUND + (DECK.L - DECK.ROUND) * Math.sin((i / 10) * Math.PI / 2)); return [...end.map((z) => -z).reverse(), -0.13, 0, 0.13, ...end]; })();
const ACROSS = 6;
// the plies from the top down: where each one ends, and whether it is dyed like the bottom
const PLIES = [[0.0072, false], [0.0047, true], [0.0014, false]];

function face(y, up) {   // the top or the bottom, sanded in a little
  const rows = ZS.map((z) => { const w = Math.max(0, halfAt(z) - DECK.SOFT), Z = z * (1 - DECK.SOFT / DECK.L); return Array.from({ length: ACROSS + 1 }, (_, i) => { const x = w * (i / ACROSS * 2 - 1); return [x, deckY(x, Z) + y, Z]; }); });
  const g = skin(up ? rows : rows.reverse(), { open: true }), N = g.attributes.normal.array, n = ACROSS + 1, mid = (r) => (r * n + 3) * 3;
  for (const r of [0, rows.length - 1]) { const q = N.slice(mid(r), mid(r) + 3); for (let i = 0; i < n; i++) N.set(q, (r * n + i) * 3); }   // (the very tip is one spot: one way to face)
  return g;
}
function strip(y0, in0, y1, in1) {   // a band round the edge, from y0 (above) to y1
  const at = (y, o) => { const p = (s) => (z) => { const w = Math.max(0, halfAt(z) - o), Z = z * (1 - o / DECK.L); return [s * w, deckY(w, Z) + y, Z]; }; return [...ZS.map(p(1)), ...[...ZS].reverse().slice(1, -1).map(p(-1))]; };
  return skin([at(y1, in1), at(y0, in0)]);
}
/** the wood: material 0 the deck's own color (the dyed ply and the lowest), 1 the rider's plain colors (grip and bare maple), 2 its underside, where the picture goes (u across, v from tail to nose) */
export function deckGeo() {
  const { TOP, UNDER, SOFT } = DECK, paint = [], plain = [[face(TOP, true), 'ink'], [strip(TOP, SOFT, TOP - SOFT, 0), 'ink']]; let y = TOP - SOFT;
  for (const [to, dyed] of PLIES) { const s = strip(y, 0, to, 0); if (dyed) paint.push(s); else plain.push([s, 'pale']); y = to; }
  paint.push(strip(y, 0, UNDER + SOFT, 0), strip(UNDER + SOFT, 0, UNDER, SOFT));
  const all = [...paint.map((g) => [g, 'ink']), ...plain, [face(UNDER, false), 'ink']], g = join(all.map(([q]) => q)), uv = new Float32Array(g.attributes.position.count * 2).fill(0.5); let v = 0; for (const [q, tone] of all) for (let i = 0; i < q.attributes.position.count; i++, v++) uv[v * 2] = (TONE[tone] + 0.5) / 4;
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const n = paint.reduce((s, q) => s + q.index.count, 0); g.addGroup(0, n, 0); const end = g.index.count, m = end - all[all.length - 1][0].index.count;
  g.addGroup(n, m - n, 1); g.addGroup(m, end - m, 2); const P = g.attributes.position; for (let i = g.index.getX(m), e = P.count; i < e; i++) { uv[i * 2] = (P.getX(i) / DECK.W + 1) / 2; uv[i * 2 + 1] = (P.getZ(i) / DECK.L + 1) / 2; } g.attributes.uv.array.set(uv); return g;
}

// a solid along x: rows [x, half height, half depth, y, z]
const bar = (rows, seg = 10, sq = 1) => { const p = (v) => Math.sign(v) * Math.abs(v) ** sq, ring = ([x, h, d, y = 0, z = 0]) => Array.from({ length: seg }, (_, j) => { const a = (j + 0.5) / seg * Math.PI * 2; return [x, y + h * p(Math.cos(a)), z - d * p(Math.sin(a))]; }), a = rows[0], b = rows[rows.length - 1]; return skin(rows.map(ring), { first: [a[0], a[3] || 0, a[4] || 0], last: [b[0], b[3] || 0, b[4] || 0] }); };
const post = (r0, r1, h, x, y, z, tip = 0, seg = 10) => new THREE.CylinderGeometry(r1, r0, h, seg).rotateX(tip).translate(x, y, z);
const bolts = (y, r, h, seg) => [-1, 1].flatMap((a) => [-1, 1].map((b) => post(r, r, h, a * 0.0205, y, b * 0.027, 0, seg)));
const KING = 0.62;   // rad: how far the kingpin leans
/** what is bolted to the wood (its origin on the ground under the axle; in: +1 when the middle of the board is at +z): plate, kingpin, nut, the bolts' heads in the grip */
export function baseGeo(inward) {
  const y = DECK.Y + DECK.UNDER, k = inward, plate = new THREE.BoxGeometry(0.052, 0.006, 0.082).translate(0, y - 0.003, 0), seat = bar([[-0.017, 0.007, 0.017], [-0.014, 0.0095, 0.02], [0.014, 0.0095, 0.02], [0.017, 0.007, 0.017]], 10, 0.7).translate(0, y - 0.0115, 0.014 * k), cup = bar([[-0.01, 0.007, 0.007], [-0.008, 0.01, 0.0095], [0.008, 0.01, 0.0095], [0.01, 0.007, 0.007]]).translate(0, y - 0.0135, -0.028 * k);
  const nut = post(0.0072, 0.0072, 0.007, 0, 0.034, 0.036 * k, -KING * k, 6), pin = post(0.0045, 0.0045, 0.012, 0, 0.03, 0.0395 * k, -KING * k, 8);
  return join([plate, seat, cup, nut, pin, ...bolts(DECK.Y + DECK.TOP + 0.0006, 0.0042, 0.0016, 8)]);
}
/** its two rubbers, round the kingpin above and below the hanger */
export const rubberGeo = (k) => join([post(0.0125, 0.0135, 0.0125, 0, 0.0705, 0.0095 * k, -KING * k, 12), post(0.0095, 0.0125, 0.011, 0, 0.0445, 0.0285 * k, -KING * k, 12)]);
/** what turns when you carve: the cast hanger, thick in the middle, its nose up to the pivot, the axle and its nuts, and the bearings the wheels run on */
export function hangerGeo(k) {
  const y = TRUCK.AXLE, H = TRUCK.HANGER, w = TRUCK.WHEEL;
  const cast = bar([[-H, 0.0085, 0.0085, y], [-0.05, 0.0095, 0.0095, y + 0.0005], [-0.026, 0.0125, 0.0135, y + 0.004, 0.002 * k], [-0.012, 0.0165, 0.021, y + 0.0105, 0.006 * k], [0.012, 0.0165, 0.021, y + 0.0105, 0.006 * k], [0.026, 0.0125, 0.0135, y + 0.004, 0.002 * k], [0.05, 0.0095, 0.0095, y + 0.0005], [H, 0.0085, 0.0085, y]], 12);
  const tip = post(0.0095, 0.0055, 0.046, 0, 0.0655, -0.0165 * k, -0.62 * k, 8), axle = bar([[-0.1165, 0.0038, 0.0038, y], [0.1165, 0.0038, 0.0038, y]], 8);
  const at = [-1, 1].flatMap((s) => [bar([[0, 0.0065, 0.0065], [0.0048, 0.0065, 0.0065]], 6).translate(s * 0.1125 + (s < 0 ? -0.0048 : 0), y, 0), ...[-1, 1].map((e) => bar([[-0.0028, 0.0112, 0.0112], [0.0028, 0.0112, 0.0112]], 14).translate(s * w + e * 0.0104, y, 0))]);
  return join([cast, tip, axle, ...at]);
}
/** a wheel about its own middle: [radius, x] from the core on one side over the tread to the other */
const WHEEL = [[0.0112, 0.0085], [0.0118, 0.0135], [0.0165, 0.0152], [0.0255, 0.0176], [0.0287, 0.017], [0.0307, 0.0147], [0.0318, 0.0113], [0.032, 0.0075]];
export function wheelGeo(seg = 18) {
  const line = [...WHEEL.map(([r, x]) => [r, -x]), ...[...WHEEL].reverse()]; return skin(line.map(([r, x]) => Array.from({ length: seg }, (_, j) => { const a = (j / seg) * Math.PI * 2; return [x, r * Math.cos(a), -r * Math.sin(a)]; })));
}
const made = new Map(), once = (k, f) => { if (!made.has(k)) made.set(k, f()); return made.get(k); };
/** one of each for every rider */
export const boardGeo = { deck: () => once('deck', deckGeo), base: (k) => once(`base${k}`, () => baseGeo(k)), rubber: (k) => once(`rubber${k}`, () => rubberGeo(k)), hanger: (k) => once(`hanger${k}`, () => hangerGeo(k)), wheel: () => once('wheel', wheelGeo) };
