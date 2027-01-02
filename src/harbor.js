// Harbor Plaza is the first park anybody skates, and it was a bare slab. It is a plaza now: bands of granite across it, a compass painted where it is widest, trees and benches on brick along
// both sides with people on them, signal flags over the benches, flowers in its planters, and an anchor on a stone at the end you start from. Everything to bump into stands outside the
// ground that is skated (its bounds, world.js); what lies inside is flat and only to look at, so no line, record or rival's run there is another one. Pure: citystreets.js puts it into the
// city, spotview.js draws it (tests/harbor.accuracy.test.js).
import { polyFeature } from './world.js';

export const HARBOR = { bounds: [-36, 36, -24, 24], brick: [24.5, 30.4], ends: [-40, 34], band: 0.5, step: 9, compass: { x: 4.5, z: -0.6, r: 4.5 }, anchor: { x: -43.5, z: 0, r: 2.1, h: 0.45 }, bench: 25.9, tree: 28.3, pole: 24.95, tall: 4.4 };
const FLAG = ['red', 'line', 'navy', 'sun', 'line', 'red', 'navy', 'sun'];
const at = (x, z, r, n, turn = 0) => Array.from({ length: n }, (_, i) => { const a = turn + (i / n) * Math.PI * 2; return [x + Math.cos(a) * r, z + Math.sin(a) * r]; });

/** height(x, z): of the park as it is ridden. -> { look (spotview.js), trees, items (dressing.js), poles, features, rails, bare: [x0, x1, z0, z1] without grass } */
export function harborPlaza(height = () => 0) {
  const [bx0, bx1, bz0, bz1] = HARBOR.bounds, look = [], trees = [], items = [], poles = [], flat = (x, z) => Math.abs(height(x, z)) < 1e-3;
  // bands across the plaza, left out where something stands on it
  for (let x = bx0 + 4.5; x < bx1; x += HARBOR.step) {
    let from = null; for (let z = bz0; z <= bz1 + 1e-9; z += 0.25) { const free = z < bz1 && [0, 0.125, 0.25].every((d) => flat(x, z + d) && flat(x - HARBOR.band / 2, z + d) && flat(x + HARBOR.band / 2, z + d)); if (free && from === null) from = z; if (!free && from !== null) { if (z - from > 0.9) look.push({ t: 'mark', pts: [[x - HARBOR.band / 2, from], [x + HARBOR.band / 2, from], [x + HARBOR.band / 2, z], [x - HARBOR.band / 2, z]], mat: 'edge' }); from = null; } }
  }
  // the compass: two rings, eight points each half light and half dark, north (-z) in red
  const C = HARBOR.compass, ring = (r, w, mat) => { const a = at(C.x, C.z, r, 48), b = at(C.x, C.z, r - w, 48); for (let i = 0; i < 48; i++) { const j = (i + 1) % 48; look.push({ t: 'mark', pts: [a[i], a[j], b[j], b[i]], mat, up: 0.004 }); } };
  ring(C.r, 0.16, 'line'); ring(C.r - 0.34, 0.06, 'line');
  for (const [k, far, near, mat] of [[1, 2.5, 0.62, 'line'], [0, 4, 0.86, 'navy']]) for (let i = 0; i < 4; i++) {
    const a = -Math.PI / 2 + (i + k / 2) * Math.PI / 2, tip = [C.x + Math.cos(a) * far, C.z + Math.sin(a) * far], up = 0.006 + 0.004 * (1 - k), side = (s) => [C.x + Math.cos(a + s * Math.PI / 4) * near, C.z + Math.sin(a + s * Math.PI / 4) * near], m = !k && !i ? 'red' : mat;
    look.push({ t: 'mark', pts: [[C.x, C.z], side(-1), tip], mat: m, up }, { t: 'mark', pts: [[C.x, C.z], tip, side(1)], mat: k ? 'edge' : 'line', up });
  }
  // brick along both sides: a tree, a bench, a tree. A bench looks over the plaza
  for (const s of [-1, 1]) {
    const [b0, b1] = HARBOR.brick, z = (d) => s * d; look.push({ t: 'pad', x0: HARBOR.ends[0], x1: HARBOR.ends[1], z0: Math.min(z(b0), z(b1)), z1: Math.max(z(b0), z(b1)), mat: 'paver' });
    for (let i = 0; i < 9; i++) {
      const x = -36 + i * 8.5; if (i % 2) items.push({ t: 'bench', x, z: z(HARBOR.bench), yaw: s > 0 ? Math.PI : 0, k: i });
      else { trees.push({ x, z: z(HARBOR.tree), r: 2 + (i * 7 % 5) * 0.12, set: 'pit' }); look.push({ t: 'mark', pts: [[x - 0.75, z(HARBOR.tree) - 0.75], [x + 0.75, z(HARBOR.tree) - 0.75], [x + 0.75, z(HARBOR.tree) + 0.75], [x - 0.75, z(HARBOR.tree) + 0.75]], mat: 'soil', up: 0.006 }); }
    }
    items.push({ t: 'tub', x: HARBOR.ends[0] + 0.8, z: z(25.6), yaw: 0, k: 1 }, { t: 'tub', x: HARBOR.ends[1] - 0.8, z: z(25.6), yaw: 0, k: 2 }, { t: 'rack', x: -23.6, z: z(28.8), yaw: 0, k: 3 }, { t: 'cafe', x: 14, z: z(29.4), yaw: s > 0 ? Math.PI : 0, k: 4 }, { t: 'cafe', x: 17.6, z: z(29.4), yaw: s > 0 ? Math.PI : 0, k: 5 });
    // signal flags from pole to pole
    const P = []; for (let i = 0; i < 6; i++) P.push(-33 + i * 12.6); for (const x of P) poles.push({ x, z: z(HARBOR.pole), h: HARBOR.tall });
    for (let i = 1; i < P.length; i++) { const n = 9, sag = (t) => HARBOR.tall - 0.12 - 0.55 * 4 * t * (1 - t), X = (t) => P[i - 1] + (P[i] - P[i - 1]) * t; for (let j = 0; j < n; j++) { const t0 = (j + 0.5) / (n + 0.5), t1 = t0 + 0.055; look.push({ t: 'flag', at: [0, z(HARBOR.pole)], dir: [1, 0], pts: [[X(t0), sag(t0)], [X(t1), sag(t1)], [X((t0 + t1) / 2), sag((t0 + t1) / 2) - 0.46]], mat: FLAG[(i * 3 + j) % FLAG.length] }); } for (let j = 0; j < 10; j++) { const a = j / 10, b = (j + 1) / 10; look.push({ t: 'flag', at: [0, z(HARBOR.pole)], dir: [1, 0], pts: [[X(a), sag(a)], [X(b), sag(b)], [X(b), sag(b) + 0.016], [X(a), sag(a) + 0.016]], mat: 'edge' }); } }
  }
  for (const p of poles) look.push({ t: 'block', x0: p.x - 0.04, x1: p.x + 0.04, z0: p.z - 0.04, z1: p.z + 0.04, h: p.h, mat: 'iron' });
  // what grows in the two planters of the park
  for (const z of [16, -16]) { look.push({ t: 'green', x0: -29.55, x1: -26.45, z0: z - 1.55, z1: z + 1.55, h: 0.5, tree: true }); trees.push({ x: -28, z, r: 2.1, set: 'planter' }); }
  // the anchor on its stone, which has an edge to grind
  const A = HARBOR.anchor, stone = at(A.x, A.z, A.r, 16).map(([x, z]) => ({ x, z })); look.push({ t: 'pad', x0: A.x - 4, x1: bx0 - 0.6, z0: -6, z1: 6, mat: 'paver' }, { t: 'drum', pts: stone.map((p) => [p.x, p.z]), h: A.h, mat: 'stone' }, ...anchor(A));
  const post = (x, z, r, h, kind) => polyFeature([{ x: x - r, z: z - r }, { x: x + r, z: z - r }, { x: x + r, z: z + r }, { x: x - r, z: z + r }], h, kind);
  const features = [...poles.map((p) => post(p.x, p.z, 0.08, p.h, 'pole')), polyFeature(stone, A.h), post(A.x, A.z, 0.3, A.h + 2.4, 'pole')], rails = [{ kind: 'ledge', street: true, loop: true, pts: stone.map((p) => [p.x, A.h, p.z]) }];
  return { x: 0, z: 0, rails: [], look, trees, items, poles, features, ledges: rails, bare: [[...HARBOR.ends, ...HARBOR.brick], [...HARBOR.ends, -HARBOR.brick[1], -HARBOR.brick[0]], [A.x - 4, bx0, -6, 6]] };
}
// Its outline, flat in the plane across the plaza, as four-cornered pieces [u, y] from the foot up: shank, stock, arms, flukes, ring
function anchor({ x, z, h }) {
  const piece = (pts, half = 0.09) => ({ t: 'plate', x, z, half, pts: pts.map(([u, y]) => [u, h + y]), mat: 'iron' }), out = [piece([[-0.1, 0.16], [0.1, 0.16], [0.075, 2.05], [-0.075, 2.05]]), piece([[-0.72, 1.6], [0.72, 1.6], [0.72, 1.72], [-0.72, 1.72]], 0.07)];
  const arc = (r, k) => [Math.sin(k) * r, 1.3 - Math.cos(k) * r], n = 7, far = 1.12; for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = s * far * i / n, b = s * far * (i + 1) / n, w = (k) => 0.15 - 0.07 * Math.abs(k) / far, q = [arc(1.3, a), arc(1.3, b), arc(1.3 - 2 * w(b), b), arc(1.3 - 2 * w(a), a)]; out.push(piece(s > 0 ? q : q.reverse())); }
  for (const s of [-1, 1]) { const T = arc(1.16, s * far), q = [[T[0] + s * 0.16, T[1] - 0.16], [T[0] + s * 0.12, T[1] + 0.44], [T[0] - s * 0.34, T[1] + 0.02]]; out.push(piece(s > 0 ? q : q.reverse(), 0.13)); }
  const R = at(0, 2.22, 0.2, 10), I = at(0, 2.22, 0.12, 10); for (let i = 0; i < 10; i++) { const j = (i + 1) % 10; out.push(piece([R[i], R[j], I[j], I[i]], 0.045)); }
  return out;
}
