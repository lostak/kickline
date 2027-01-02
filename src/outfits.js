// What makes each of the city's own parks a place of its own: paint that fits it, stands with people on them, flags along the run, tiles round the pools, a helicopter's landing place on a roof.
// As at Harbor Plaza (harbor.js) everything to bump into stands outside the ground that is skated, and what lies inside is flat on what is ridden, so no line or record there is another one.
// Pure: citystreets.js puts it into the city, spotview.js and dressview.js draw it (tests/outfits.accuracy.test.js).
import { harborPlaza } from './harbor.js';
import { polyFeature } from './world.js';

const COLORS = ['red', 'line', 'navy', 'sun', 'line', 'aqua'], TAU = Math.PI * 2;
/** A pen for one park. height(x, z): of the parks as they are ridden */
export function kit(height) {
  const out = { x: 0, z: 0, rails: [], look: [], trees: [], items: [], poles: [], features: [], ledges: [], bare: [] }, Y = (x, z) => height(x, z), { look } = out;
  // flat paint on whatever is there: left out where the ground under it bends, ends or is cut by something
  const mark = (pts, mat, up = 0) => {
    const P = pts.map(([x, z]) => [x, z, Y(x, z)]), n = P.length, c = [0, 1, 2].map((k) => P.reduce((s, p) => s + p[k], 0) / n); if (Math.abs(Y(c[0], c[1]) - c[2]) > 0.012) return false;
    if (P.some((p) => Math.abs(p[2] - c[2]) > 1e-6)) for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; if (Math.abs(Y((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) - (a[2] + b[2]) / 2) > 0.012 || Math.abs(a[2] - b[2]) > 1.2 * Math.hypot(a[0] - b[0], a[1] - b[1])) return false; }
    look.push({ t: 'mark', pts: P, mat, up }); return true;
  };
  const K = {
    out, mark, item: (t, x, z, yaw = 0, k = 1) => { out.items.push({ t, x, z, yaw, k }); },
    // a line w wide from a to b, in pieces; dash: [on, off]
    line([ax, az], [bx, bz], w, mat, dash = null) { const l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l, h = w / 2, step = dash ? dash[0] + dash[1] : 2; for (let s = 0; s < l - 1e-6; s += step) { const e = Math.min(l, s + (dash ? dash[0] : step)), p = (t, k) => [ax + dx * t - dz * k, az + dz * t + dx * k]; mark([p(s, -h), p(e, -h), p(e, h), p(s, h)], mat); } },
    // arrows that say which way: n of them from x, z along the way dx, dz, `gap` apart
    chevrons(x, z, dx, dz, n, { w = 5, t = 0.55, gap = 2, mat = 'line' } = {}) { for (let i = 0; i < n; i++) { const o = i * gap, P = (a, b) => [x + dx * (o + a) - dz * b, z + dz * (o + a) + dx * b]; for (const s of [-1, 1]) mark([P(0, 0), P(-w * 0.28, s * w / 2), P(t - w * 0.28, s * w / 2), P(t, 0)], mat); } },
    ring(x, z, r, w, mat, n = 40, from = 0) { for (let i = 0; i < n; i++) { const p = (k, q) => [x + Math.cos(from + k / n * TAU) * q, z + Math.sin(from + k / n * TAU) * q]; mark([p(i, r), p(i + 1, r), p(i + 1, r - w), p(i, r - w)], mat); } },
    rect: (x0, x1, z0, z1, mat, up) => mark([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], mat, up),
    pad: (x0, x1, z0, z1, mat) => { look.push({ t: 'pad', x0, x1, z0, z1, mat }); out.bare.push([x0, x1, z0, z1]); },
    // signal flags on poles from a to b
    flags([ax, az], [bx, bz], n, tall = 4.4, first = 0) {
      const l = Math.hypot(bx - ax, bz - az), dir = [(bx - ax) / l, (bz - az) / l], gap = l / (n - 1), put = (pts, mat) => look.push({ t: 'flag', at: [ax, az], dir, pts, mat });
      for (let i = 0; i < n; i++) { const x = ax + dir[0] * gap * i, z = az + dir[1] * gap * i; out.poles.push({ x, z, h: tall }); look.push({ t: 'block', x0: x - 0.04, x1: x + 0.04, z0: z - 0.04, z1: z + 0.04, h: tall, mat: 'iron' }); out.features.push(polyFeature([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => ({ x: x + p * 0.08, z: z + q * 0.08 })), tall, 'pole')); }
      for (let i = 1; i < n; i++) { const m = Math.max(4, Math.round(gap / 1.4)), S = (t) => gap * (i - 1 + t), sag = (t) => tall - 0.12 - Math.min(0.6, gap * 0.045) * 4 * t * (1 - t); for (let j = 0; j < m; j++) { const a = (j + 0.5 - 0.17) / m, b = (j + 0.5 + 0.17) / m, c = (a + b) / 2; put([[S(a), sag(a)], [S(b), sag(b)], [S(c), sag(c) - 0.46]], COLORS[(i * 3 + j + first) % COLORS.length]); } for (let j = 0; j < 8; j++) { const a = j / 8, b = (j + 1) / 8; put([[S(a), sag(a)], [S(b), sag(b)], [S(b), sag(b) + 0.016], [S(a), sag(a) + 0.016]], 'edge'); } }
    },
    // two colors of tile round a pool, out of its coping
    tiles(coping, colors = ['aqua', 'line'], near = 0.42, wide = 0.3) {
      const P = coping.pts.map(([x, , z]) => [x, z]), n = P.length, area = P.reduce((s, p, i) => { const q = P[(i + 1) % n]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), o = area > 0 ? 1 : -1;
      const N = P.map((_, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [o * (b[1] - a[1]) / l, -o * (b[0] - a[0]) / l]; }), at = (i, d) => [P[i % n][0] + N[i % n][0] * d, P[i % n][1] + N[i % n][1] * d];
      for (let i = 0; i < n; i++) mark([at(i, near), at(i + 1, near), at(i + 1, near + wide), at(i, near + wide)], colors[i % colors.length]);
    },
  };
  return K;
}

const half = Math.PI / 2;
export const OUTFITS = {
  // tiles round the pools, a moon and its stars on the deck, and a wooden terrace along them
  'moon-bowl': (K, s) => {
    for (const r of s.rails) if (r.kind === 'coping') K.tiles(r);
    const X = -101.2, Z = 17.5, n = 18; for (let i = 0; i < n; i++) { const a = (k) => -2.2 + 4.4 * k / n + half * 2, p = (k) => [X + Math.cos(a(k)) * 3, Z + Math.sin(a(k)) * 3], q = (k) => { const t = Math.abs(k / n - 0.5) * 2, r = 3 - 1.5 * (1 - t * t); return [X + Math.cos(a(k)) * r, Z + Math.sin(a(k)) * r]; }; K.mark([p(i), p(i + 1), q(i + 1), q(i)], 'line'); }
    for (const [x, z, r] of [[-98.6, 15.6, 0.7], [-99.6, 19.4, 0.45], [-97.4, 18.6, 0.35], [-121.5, 16.5, 0.6], [-123.8, 19, 0.4], [-121, 42.5, 0.6], [-102, 42, 0.7], [-99.6, 44.4, 0.4]]) for (let i = 0; i < 4; i++) { const a = i * half, t = [x + Math.cos(a) * r, z + Math.sin(a) * r], e = (k) => [x + Math.cos(a + k * 0.785) * r * 0.24, z + Math.sin(a + k * 0.785) * r * 0.24]; K.mark([[x, z], e(-1), t, e(1)], 'sun'); }
    K.pad(-134.2, -128.7, -3, 63, 'plank'); for (let i = 0; i < 6; i++) { const z = 2 + i * 11.2; if (i !== 1 && i !== 4) K.item('cafe', -130.7, z, half, i % 2 ? 0.8 : 0.9); K.item('bench', -129.8, z + 5.6, half, 0.2); K.item('tub', -133.4, z + 2.8, 0, (i * 0.37) % 1); }
  },
  'mega-ramp': (K) => {
    for (const z of [-45.55, -34.45]) K.line([66, z], [156, z], 0.22, 'line'); K.chevrons(84, -40, 1, 0, 5, { w: 7, gap: 2.4, mat: 'sun' }); K.chevrons(128, -40, 1, 0, 5, { w: 7, gap: 3.2 });
    K.flags([58, -25.2], [168, -25.2], 10, 5); for (const x of [104, 110.5, 117]) K.item('stands', x, -23.6, Math.PI, x / 130);
  },
  'mini-ramp': (K) => {
    for (let i = 0; i < 20; i++) for (const s of [0, 1]) K.rect(59.3 + s * 0.7, 60 + s * 0.7, 83 + i * 0.7, 83.7 + i * 0.7, (i + s) % 2 ? 'aqua' : 'line'); K.flags([72.8, 79], [72.8, 101], 3, 3.6); K.flags([49, 77.2], [71, 77.2], 3, 3.6, 2);
    K.pad(73.6, 84, 80, 101, 'plank'); K.item('stands', 76, 90, -half, 0.4); K.item('picnic', 81.4, 84, 0, 0.3); K.item('picnic', 81.4, 97, 0, 0.6); K.item('tub', 74.6, 81, 0, 0.2); K.item('tub', 74.6, 100, 0, 0.7);
  },
  'skyway-bomb': (K) => {      // it was going to be a road
    for (const x of [-67.5, -52.5]) K.line([x, -207], [x, -80.5], 0.16, 'line'); K.line([-60.16, -199], [-60.16, -81], 0.13, 'sun', [3, 3]); K.chevrons(-60, -75, 0, 1, 4, { w: 6, gap: 2.2, mat: 'red' });
    K.flags([-47.3, -84], [-47.3, -58], 3, 4.4); K.item('stands', -44.6, -76, -half, 0.3); K.item('stands', -44.6, -69.5, -half, 0.8);
  },
  spillway: (K) => {      // where the water runs when it runs, and how high it came
    K.line([150, 31], [150, 109], 0.5, 'edge'); for (const y of [0.8, 1.9]) for (const s of [-1, 1]) for (let z = 34; z < 108; z += 12) { let x = 3; while (x < 9.5 && K.height(150 + s * x, z) < -3 + y) x += 0.05; if (x < 9.4) K.mark([[150 + s * x, z], [150 + s * (x + 0.1), z], [150 + s * (x + 0.1), z + 2.4], [150 + s * x, z + 2.4]], 'line'); }
    K.item('stands', 137.4, 66, half, 0.5); K.item('stands', 137.4, 73, half, 0.9); K.flags([139.2, 40], [139.2, 100], 6, 4.2);
  },
  'vert-yard': (K, s) => {
    for (const r of s.rails) if (r.kind === 'coping' && r.loop) K.tiles(r, ['red', 'line']); for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) K.rect(-11.4 + i * 0.8, -10.6 + i * 0.8, 135 + j * 0.8, 135.8 + j * 0.8, (i + j) % 2 ? 'line' : 'edge');
    K.ring(-5, 145, 1.5, 0.3, 'red', 32); K.ring(-5, 145, 0.9, 0.3, 'line', 24);
    K.item('stands', -8.4, 129.4, 0, 0.3); K.item('stands', -1.6, 129.4, 0, 0.7); K.flags([-26, 131.3], [20, 131.3], 5, 4.6); K.item('stands', 25.4, 175, -half, 0.6); K.flags([22.8, 136], [22.8, 190], 6, 4.6, 3);
  },
  'titan-mega': (K) => {
    for (const x of [190.5, 205.5]) K.line([x, -213], [x, -99.5], 0.28, 'line'); K.chevrons(198, -186, 0, 1, 5, { w: 9, t: 0.9, gap: 3, mat: 'sun' }); K.chevrons(198, -168, 0, 1, 3, { w: 9, t: 0.9, gap: 3, mat: 'red' }); K.chevrons(198, -122, 0, 1, 5, { w: 8, t: 0.8, gap: 4 });
    for (const x of [183.2, 212.8]) K.flags([x, -222], [x, -72], 12, 5.4, x > 200 ? 2 : 0); for (const z of [-148.5, -142, -135.5, -129]) K.item('stands', 215, z, -half, (-z * 0.37) % 1);
  },
  superpipe: (K) => {
    K.line([193, 103], [193, 177], 0.18, 'line', [3, 3]); K.ring(193, 140, 3, 0.45, 'red', 44); K.ring(193, 140, 2, 0.45, 'line', 36); K.ring(193, 140, 1, 0.45, 'red', 24); K.chevrons(193, 112, 0, 1, 4, { w: 6, gap: 2.2, mat: 'aqua' }); K.chevrons(193, 168, 0, -1, 4, { w: 6, gap: 2.2, mat: 'aqua' });
    K.flags([176, 95.2], [210, 95.2], 4, 7); K.flags([176, 184.9], [210, 184.9], 4, 7, 2); K.item('stands', 180, 187.2, Math.PI, 0.5); K.item('stands', 206, 187.2, Math.PI, 0.9);
  },
  rooftops: (K) => {      // somewhere to land, on the roof in the middle, and stripes where a roof ends
    K.ring(-213.2, -161, 4.2, 0.3, 'line', 44); K.ring(-213.2, -161, 3.7, 0.12, 'red', 44); for (const x of [-1.2, 1.2]) K.rect(-213.2 + x - 0.28, -213.2 + x + 0.28, -163, -159, 'line'); K.rect(-214.1, -212.3, -161.28, -160.72, 'line');
    for (const [z0, z1] of [[-183.6, -182.2], [-175.8, -174.4], [-145.6, -144.2], [-138.8, -137.4]]) for (let x = -221.6; x < -203.4; x += 1.4) if (K.height(x + 0.7, (z0 + z1) / 2) > 3) K.mark([[x, z1], [x + 0.7, z1], [x + 1.4, z0], [x + 0.7, z0]], 'sun');
  },
  'kicker-canyon': (K) => {
    for (const x of [92.5, 109.5]) K.line([x, 109], [x, 217], 0.2, 'line'); [126, 152, 178, 202].forEach((z, i) => K.chevrons(101, z - 7, 0, 1, 3, { w: 7, t: 0.7, gap: 2.2, mat: ['aqua', 'line', 'sun', 'red'][i] }));
    K.flags([86.5, 94.8], [115.5, 94.8], 4, 6); K.flags([86.5, 223.2], [115.5, 223.2], 4, 6, 2);      // (start and end: along it are its walls)
  },
};
/** All of them: [{ id, look, trees, items, poles, features, ledges, bare }] */
export function dressParks(spots, height) { return [{ id: 'harbor-plaza', ...harborPlaza(height) }, ...spots.filter((s) => OUTFITS[s.id]).map((s) => { const K = kit(height); K.height = height; OUTFITS[s.id](K, s); for (const q of K.out.items) q.park = s.id; return { id: s.id, ...K.out }; })]; }
