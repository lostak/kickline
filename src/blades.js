// Shop signs that stick out from the wall over the sidewalk, so that a street reads as a shopping street when you look down
// it and not only when you face its windows. In Europe small boards on an iron arm, and a green cross at the pharmacy; in
// North America also tall narrow ones up the wall; in Asia tall boxes that are lit, with a name for each of the shops in the
// building; at a barber's a striped pole. Each has the name of the shop it hangs at, off the same sheet as the boards over
// the windows (facade.js SIGN_SHEET). Plain numbers here, so tests/blades.accuracy.test.js can check that they hang over
// heads, clear of awnings, fire escapes and balconies, and say what the shop says.
import { SHOP_H, HEAD, pick, shopFloor } from './facade.js';
import { BLANK, STOCK, stockOf } from './shops.js';
import { behindWorks, hasBands } from './trim.js';

export const BLADE = { low: 2.5, gap: 0.16, most: 1.15, half: 0.085, thin: 0.045, arm: 3.5, up: SHOP_H + 0.15, storeys: 13 };     // m: no part is lower or farther out; half a box's thickness and half a board's; the arm's height; where the ones up the wall begin
const EURO = { share: 0.5, up: 0, lit: 0.25 }, AMERICA = { share: 0.5, up: 0.6, lit: 0.6 }, ASIA = { share: 0.85, up: 1, lit: 1 }, HOW = { asia: ASIA, japan: ASIA, tropic: { share: 0.6, up: 0.6, lit: 0.8 } };
HOW.isles = HOW.bali = HOW.tropic; HOW.africa = { share: 0.5, up: 0.5, lit: 0.35 };
for (const k of ['med', 'iberia', 'euro', 'oldbrick', 'dutch', 'danish', 'paris', 'luso', 'london', 'nordic']) HOW[k] = EURO;
export const waysOf = (climate) => HOW[climate] || AMERICA;

const WIDE = /[\u1100-\u11ff\u2e80-\ud7ff\uf900-\ufaff\uff00-\uffef]/, THIN = /[iljtfrI1.,'’:;!|() -]/;
export const squares = (name) => WIDE.test(name);                   // (a script that isn't turned on its side)
// how much of its place on the sheet a name takes, in the middle of it (a little too much rather than too little)
export function nameShare(name) { let em = 0; for (const c of name) em += WIDE.test(c) ? 1.02 : THIN.test(c) ? 0.42 : c === c.toLowerCase() ? 0.64 : 0.82; return Math.min(1, em * 0.092 + 0.05); }
const ASPECT = 8;                                                   // a place on the sheet is this many times as wide as it is high (400 x 48 is a little more: 8.3)

// board, letters (linear)
const BOARDS = [[[0.78, 0.74, 0.62], [0.03, 0.03, 0.035]], [[0.015, 0.05, 0.035], [0.80, 0.66, 0.34]], [[0.025, 0.03, 0.075], [0.86, 0.84, 0.76]], [[0.20, 0.02, 0.02], [0.86, 0.80, 0.66]], [[0.02, 0.02, 0.022], [0.85, 0.83, 0.78]], [[0.42, 0.24, 0.06], [0.05, 0.03, 0.02]]];
const BOXES = [[[0.86, 0.86, 0.84], [0.52, 0.02, 0.02]], [[0.62, 0.03, 0.03], [0.92, 0.90, 0.86]], [[0.86, 0.86, 0.84], [0.02, 0.05, 0.30]], [[0.80, 0.50, 0.03], [0.10, 0.02, 0.02]], [[0.03, 0.14, 0.42], [0.92, 0.92, 0.90]], [[0.03, 0.28, 0.10], [0.92, 0.92, 0.88]], [[0.86, 0.85, 0.80], [0.03, 0.03, 0.035]], [[0.03, 0.03, 0.035], [0.90, 0.62, 0.10]]];
const IRON = [0.035, 0.035, 0.04], RED = [0.45, 0.02, 0.03], BLUE = [0.02, 0.06, 0.32], WHITE = [0.80, 0.80, 0.78], GREEN = [0.02, 0.55, 0.14];

const BARBER = /barber|coiffeur|friseur|frisör|frisør|peluquer|barbier|kapper|hair|理容|理髪/i;
export const kindOf = (s, climate) => (BARBER.test(s.name) || BARBER.test(s.sub || '') ? 'pole' : HOW[climate] === EURO && stockOf(s.name, s.kind, s.sub) === STOCK.pharmacy ? 'cross' : null);

// One board: its middle d along the wall's way out, its half width and height, the shop's place on the sheet and how its name lies on it
const panel = (s, d0, d1, y0, y1, [col, ink], lit, turned, shape = 'box') => ({ slot: s.slot, name: s.name, share: nameShare(s.name), d0, d1, y0, y1, col, ink, lit, turned, shape });
// the size a name wants: across on a board `wide`, or turned, `wide` across the letters
const across = (s, wide) => (wide - 0.1) / (nameShare(s.name) * ASPECT) + 0.14, along = (s, wide) => (wide - 0.12) * nameShare(s.name) * ASPECT + 0.2;

/** The signs of one building: [{ x, z, tx, tz, nx, nz, kind: 'arm' | 'wall' | 'tower' | 'cross' | 'pole', panels, y0, y1, e, s }], (x, z) on the wall */
export function bladesOf(plan, look, b, { climate = 'mixed', roof = Infinity, hung = null, lowest = null } = {}) {
  const out = [], how = waysOf(climate); if (b.far || b.h0 > 0 || b.ridden) return out;
  const busy = hung ? [...(hung.escapes || []).map((q) => [q, 2.3]), ...(hung.balconies || []).map((q) => [q, 1.4]), ...(hung.runs || []).map((q) => [q, 1.2]), ...(hung.irons || []).map((q) => [q, 1.2]), ...(hung.toldos || []).map((q) => [q, 1.5])] : [], bands = hasBands(plan, look, b, climate), n = plan.edges ? plan.edges.length : 0;
  for (const u of plan.units) {
    const { e, bay } = u; if (behindWorks(b, e)) continue; const from = Math.max(0, Math.ceil(u.at / bay - 1e-6)), room = roof - HEAD - (u.y + BLADE.up); let tower = false;
    for (let i = from; i < u.bays; i++) {
      const shop = u.shops[i], key = (b.id || 0) * 31 + i; if (!shop || shop.slot === BLANK || pick(key, 151) > how.share) continue;
      let s = i * bay - u.at; if (s > e.l - 0.5) break; s = Math.max(s, 0.11); if (e.l < 2.2) break;
      const k = n ? plan.edges.indexOf(e) : -1, p = k < 0 ? null : plan.edges[(k + n - 1) % n]; if (s < 1.4 && p && p !== e && p.tx * e.nx + p.tz * e.nz < -0.1) continue;      // (in a corner, against the other wall)
      const at = { x: e.a.x + e.tx * s, z: e.a.z + e.tz * s, tx: e.tx, tz: e.tz, nx: e.nx, nz: e.nz, e, s }, y = shopFloor(u, i); if (y === null || y === undefined) continue; if (lowest && lowest(at.x + e.nx * 0.7, at.z + e.nz * 0.7) > y + 0.3) continue;
      const special = kindOf(shop, climate), G = BLADE.gap, lit = pick(key, 152) < how.lit ? 1 : 0, paint = (L, m) => L[Math.floor(pick(key, m) * L.length)];
      if (special === 'pole') { out.push({ ...at, kind: 'pole', panels: [], y0: y + BLADE.low, y1: y + BLADE.low + 0.75 }); continue; }
      if (special === 'cross') { out.push({ ...at, kind: 'cross', panels: [], y0: y + 2.75, y1: y + 3.55 }); continue; }
      const free = !busy.some(([q, r]) => Math.hypot(q.x - at.x, q.z - at.z) < r) && !b.oriels && !b.sections, tall = free && pick(key, 153) < how.up;
      if (tall && how === ASIA && !tower && i === from && u.at === 0 && room > 1.2) {
        // up the building's edge: the shop's own name, and over it a name for each of the others the map has in here
        const W = 0.9, top = Math.min(roof - HEAD, y + BLADE.storeys), panels = [], names = [shop, ...(b.shops || u.shops).filter((q) => q && q.slot !== BLANK && q.slot !== shop.slot)]; let y0 = y + BLADE.up;
        names.forEach((q, j) => {
          const c = BOXES[Math.floor(pick(key + j * 7, 154) * BOXES.length)], turned = !squares(q.name) && nameShare(q.name) > 0.3 && y0 + along(q, W * 0.72) <= top, h = turned ? along(q, W * 0.72) : Math.max(0.42, across(q, W)); if (panels.length > 6 || panels.length < Math.min(j, 1) || y0 + h > top) return;      // (no room up there to turn it: across, then. Without the shop's own name there are no others)
          panels.push(panel(q, G, G + W, y0, y0 + h, c, 1, turned)); y0 += h + 0.05;
        });
        if (panels.length) { out.push({ ...at, kind: 'tower', panels, y0: panels[0].y0, y1: panels[panels.length - 1].y1 }); tower = true; continue; }
      }
      if (tall && how !== ASIA && !bands) {
        const W = 0.5 + 0.14 * pick(key, 155), h = along(shop, W); if (squares(shop.name) ? false : h <= room) { const y0 = y + BLADE.up; out.push({ ...at, kind: 'wall', panels: [panel(shop, G, G + W, y0, y0 + h, paint(lit ? BOXES : BOARDS, 154), lit, true)], y0, y1: y0 + h }); continue; }
      }
      // on an arm, under the height of the shop's own board: as wide as it needs to be to be read, round or square
      const W = 0.86, round = nameShare(shop.name) < 0.62 && pick(key, 156) < 0.45, h = round ? 0.62 : Math.min(0.72, Math.max(0.34, across(shop, W))), y1 = y + BLADE.arm - 0.12;
      if (y1 + 0.2 > roof) continue; out.push({ ...at, kind: 'arm', panels: [panel(shop, G + 0.06, G + 0.06 + W, y1 - h, y1, paint(lit ? BOXES : BOARDS, 154), lit, false, round ? 'round' : 'box')], y0: y1 - h, y1: y + BLADE.arm + 0.03 });
    }
  }
  return out;
}

/** Which of the two meshes a sign is drawn with: the small ones are left out sooner from afar (cells.js REACH) */
export const meshOf = (s) => (s.kind === 'wall' || s.kind === 'tower' ? 'blades' : 'signArms');
export const newBlades = () => ({ pos: [], nor: [], col: [], name: [], ink: [], idx: [] });
const face = (B, p, n, col, lit, ink, name) => { const o = B.pos.length / 3; p.forEach((q, i) => { B.pos.push(...q); B.nor.push(...n); B.col.push(...col, lit); B.ink.push(...ink); B.name.push(...(name ? name[i] : [-1, 0, 0])); }); for (let i = 2; i < p.length; i++) B.idx.push(o, o + i - 1, o + i); };
const ROUND = Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * 2 * Math.PI), Math.sin((i / 12) * 2 * Math.PI)]), BOX = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
const CROSS = [[1, 0.34], [0.34, 0.34], [0.34, 1], [-0.34, 1], [-0.34, 0.34], [-1, 0.34], [-1, -0.34], [-0.34, -0.34], [-0.34, -1], [0.34, -1], [0.34, -0.34], [1, -0.34]];

// where on its place on the sheet a point of a board lies: (q, r) from -1 to 1 across the board as you read it and up it
export function onSheet(P, q, r) {
  const w = P.d1 - P.d0, h = P.y1 - P.y0, across_ = P.turned ? h - 0.2 : w - 0.1, high = P.turned ? (P.d1 - P.d0 > 0.75 ? w * 0.72 - 0.12 : w - 0.12) : across_ / (P.share * ASPECT), [u, v] = P.turned ? [(-r * h) / 2, (q * w) / 2] : [(q * w) / 2, (r * h) / 2];
  return [0.5 + (u / across_) * P.share, 0.5 + v / high];
}

/** The signs, and the iron that holds them, into B (newBlades) */
export function drawBlades(B, list) {
  for (const s of list) {
    const at = (d, y, k) => [s.x + s.nx * d + s.tx * k, y, s.z + s.nz * d + s.tz * k], H = s.kind === 'arm' || s.kind === 'cross' ? BLADE.thin : BLADE.half, N = [s.nx, 0, s.nz], I = [-s.nx, 0, -s.nz], U = [0, 1, 0], D = [0, -1, 0];
    // a bar out from the wall: its sides, its underside, and what can be seen of the rest
    const bar = (d0, d1, y0, y1, h, all = false) => {
      for (const k of [-1, 1]) face(B, [at(d0, y0, h * k), at(d1, y0, h * k), at(d1, y1, h * k), at(d0, y1, h * k)], [s.tx * k, 0, s.tz * k], IRON, 0, IRON);
      face(B, [at(d0, y0, -h), at(d1, y0, -h), at(d1, y0, h), at(d0, y0, h)], D, IRON, 0, IRON);
      if (all) { face(B, [at(d0, y1, -h), at(d1, y1, -h), at(d1, y1, h), at(d0, y1, h)], U, IRON, 0, IRON); face(B, [at(d1, y0, -h), at(d1, y0, h), at(d1, y1, h), at(d1, y1, -h)], N, IRON, 0, IRON); }
    };
    // walking the way of the wall's (tx, tz) or against it: what is on your right, out from the wall or in to it
    const out = (k) => (s.tz * k * s.nx - s.tx * k * s.nz >= 0 ? 1 : -1);
    if (s.kind === 'pole') {
      const R = 0.07, d = 0.22, M = 8, F = 9, p = (i, r) => at(d + Math.cos((i / M) * 2 * Math.PI) * r, 0, Math.sin((i / M) * 2 * Math.PI) * r), h = s.y1 - s.y0 - 0.16;
      for (let i = 0; i < M; i++) for (let f = 0; f < F; f++) {
        const [a, c] = [p(i, R), p(i + 1, R)], m = p(i + 0.5, 1), c0 = at(d, 0, 0), y0 = s.y0 + 0.08 + (f * h) / F, y1 = y0 + h / F, col = [RED, WHITE, BLUE, WHITE][(i + f) % 4];
        face(B, [[a[0], y0, a[2]], [c[0], y0, c[2]], [c[0], y1, c[2]], [a[0], y1, a[2]]], [m[0] - c0[0], 0, m[2] - c0[2]], col, 0.6, col);
      }
      bar(0, d + 0.09, s.y0, s.y0 + 0.08, 0.08, true); bar(0, d + 0.09, s.y1 - 0.08, s.y1, 0.08, true); continue;
    }
    if (s.kind === 'cross') {
      const r = 0.36, c = BLADE.gap + 0.06 + r, y = (s.y0 + s.y1) / 2, pt = ([a, q], k, m = 1) => at(c + a * r * m, y + q * r * m, H * k);
      for (const k of [-1, 1]) for (const [q, m, col, lit] of [[CROSS, 1, GREEN, 1]]) for (const part of [[q[0], q[5], q[6], q[11]], [q[2], q[3], q[4], q[1]], [q[10], q[7], q[8], q[9]]]) face(B, part.map((v) => pt(v, k, m)), [s.tx * k, 0, s.tz * k], col, lit, col);
      CROSS.forEach((a, i) => { const q = CROSS[(i + 1) % 12], v = [q[1] - a[1], a[0] - q[0]], l = Math.hypot(...v); face(B, [pt(a, -1), pt(q, -1), pt(q, 1), pt(a, 1)], [(s.nx * v[0]) / l, v[1] / l, (s.nz * v[0]) / l], WHITE, 0, WHITE); });
      bar(0, c - r + 0.02, y - 0.04, y + 0.04, 0.04); continue;
    }
    for (const P of s.panels) {
      const shape = P.shape === 'round' ? ROUND : BOX, c = (P.d0 + P.d1) / 2, y = (P.y0 + P.y1) / 2, w = (P.d1 - P.d0) / 2, h = (P.y1 - P.y0) / 2, rim = s.kind === 'arm' && !P.lit && P.shape !== 'round' ? 1 - 0.035 / Math.min(w, h) : 1, edge = s.kind === 'arm' && !P.lit ? P.ink : P.lit ? [0.30, 0.30, 0.31] : P.col.map((v) => v * 0.7);
      for (const k of [-1, 1]) {
        const o = out(k), n = [s.tx * k, 0, s.tz * k], pt = ([a, q], m) => at(c + a * w * m, y + q * h * m, H * k), rd = (m) => ([a, q]) => [P.slot, ...onSheet(P, a * o * m, q * m)];
        face(B, shape.map((v) => pt(v, rim)), n, P.col, P.lit, P.ink, shape.map(rd(rim)));
        if (rim < 1) shape.forEach((a, i) => { const q = shape[(i + 1) % shape.length]; face(B, [pt(a, rim), pt(q, rim), pt(q, 1), pt(a, 1)], n, edge, 0, edge); });
      }
      // (its edges, but for the one on top and the one that looks at the wall: nobody sees those)
      shape.forEach((a, i) => { const q = shape[(i + 1) % shape.length], v = [(q[1] - a[1]) * h, (a[0] - q[0]) * w], l = Math.hypot(...v) || 1; if (v[1] / l > 0.6 || v[0] / l < -0.95) return; face(B, [[a, -1], [q, -1], [q, 1], [a, 1]].map(([m, k]) => at(c + m[0] * w, y + m[1] * h, H * k)), [(s.nx * v[0]) / l, v[1] / l, (s.nz * v[0]) / l], edge, 0, edge); });
      if (s.kind !== 'arm') for (const t of P.y1 - P.y0 > 1 ? [0.18, 0.82] : [0.5]) bar(0, P.d0 + 0.01, P.y0 + (P.y1 - P.y0) * t - 0.03, P.y0 + (P.y1 - P.y0) * t + 0.03, 0.03);
      else {
        // (the arm and what the board hangs from go with the board: from far off you see neither)
        const a = s.y1, strip = (d0, d1, y0, y1) => face(B, [at(d0, y0, 0), at(d1, y0, 0), at(d1, y1, 0), at(d0, y1, 0)], [s.tx, 0, s.tz], IRON, 0, IRON);
        bar(0, P.d1 + 0.03, a - 0.035, a, 0.016);
        for (const t of [0.22, 0.78]) { const d = P.d0 + (P.d1 - P.d0) * t; strip(d - 0.01, d + 0.01, P.shape === 'round' ? P.y1 - h * (1 - Math.sqrt(1 - ((t - 0.5) * 2) ** 2)) - 0.01 : P.y1 - 0.01, a - 0.03); }
      }
    }
  }
}
