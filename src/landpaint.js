// The ground of a real place painted from the map alone, where there is no photo of it: in the app, which has no signal to get one,
// and on the web when none came. Lawns, woods, sand, yards and paved ground as the map says, in the colors of the climate, with the
// unevenness a photo has; the ground's own shader (render.js) then grows the grass and the grit by those colors. Streets, paths, houses and
// water are drawn over it, as over a photo. Pure but for the canvas it is handed. tests/landpaint.accuracy.test.js.
import { pxToLat, pxToLon } from './geo.js';
import { treesFromTiles } from './surround.js';
import { sheet, hash } from './hilltown.js';

// what grows there and what the bare ground is like: lawn [its color, its patches...], wood [...], bare: the ground between, grit: [its patches]; wild: how
// much of the ground the map says nothing about is grown over; dry: lawns only where the map has them
const MIXED = { lawn: ['#63763f', '#4f6230', '#76804a', '#566c34'], wood: ['#414f2c', '#2c3c1e', '#525f34'], bare: '#8d8570', grit: ['#77705a', '#a69c84'], wild: 0.66 };
const LOOK = {
  mixed: MIXED, nordic: { ...MIXED, lawn: ['#5c6f40', '#4a5d32', '#6f774a', '#50672f'], wild: 0.6 },
  med: { lawn: ['#717a45', '#5d6836', '#8c8452', '#54622f'], wood: ['#545a34', '#3c4224', '#6a643c'], bare: '#a8977a', grit: ['#8f7f62', '#bcac8e'], wild: 0.3 },
  desert: { lawn: ['#73794a', '#656a3c', '#96885c'], wood: ['#77704a', '#565434', '#8c7a54'], bare: '#c0a078', grit: ['#a8845c', '#d0b084'], wild: 0, dry: true },
};
// (region.js climateOf: 'dry' is both the desert and the watered coast of California)
export const lookOf = (climate, lon = 0) => LOOK[climate] || (climate === 'dry' ? (lon < -117.4 && lon > -126 ? LOOK.med : LOOK.desert) : /med|bayarea|africa|aus/.test(climate) ? LOOK.med : climate === 'nordic' ? LOOK.nordic : LOOK.mixed);
const ROOFS = { med: ['#b9a68c', '#a9a298', '#c8c2b6', '#9c8f80', '#a86f52', '#b57a5a', '#d6d1c6'], mixed: ['#8a8782', '#76726d', '#9d978d', '#6d6a68', '#857468', '#b0aba1', '#7c6a5e'] };
// soft clouds of noise, 0..1, a square that fits on to itself: what the patches are cut out of
const CLOUD = 256; let puffs = null;
export function clouds() {
  if (puffs) return puffs; const v = new Float32Array(CLOUD * CLOUD); let sum = 0;
  for (let cell = 64, a = 1, o = 0; cell >= 2; cell /= 2, a *= 0.55, o++) {
    const m = CLOUD / cell, R = Float32Array.from({ length: m * m }, (_, i) => hash(i % m, Math.floor(i / m) + 31 * o)); sum += a;
    for (let y = 0; y < CLOUD; y++) { const j = Math.floor(y / cell), v0 = y / cell - j, fy = v0 * v0 * (3 - 2 * v0), r0 = j * m, r1 = ((j + 1) % m) * m; for (let x = 0; x < CLOUD; x++) { const i = Math.floor(x / cell), u0 = x / cell - i, fx = u0 * u0 * (3 - 2 * u0), i1 = (i + 1) % m; v[y * CLOUD + x] += a * ((R[r0 + i] * (1 - fx) + R[r0 + i1] * fx) * (1 - fy) + (R[r1 + i] * (1 - fx) + R[r1 + i1] * fx) * fy); } }
  }
  // (spread evenly, so that a share of it is that share of the ground)
  const order = Uint32Array.from(v, (_, i) => i).sort((p, q) => v[p] - v[q]); puffs = new Float32Array(v.length); order.forEach((i, n) => { puffs[i] = n / (v.length - 1); }); return puffs;
}
const rgbOf = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const PAVED = { commercial: '#a39d92', retail: '#a8a297', industrial: '#8f8b83', railway: '#83796c', hospital: '#a49e92', library: '#a8a297', garages: '#8c8982', bus_station: '#8c8982', military: '#98907e' };

export const UNDER_PARK = '#a09b91';
/** That ground with the tone of a park's own concrete (traced.js toneOf) */
export const underOf = (tone) => '#' + rgbOf(UNDER_PARK).map((v, i) => Math.min(255, Math.round(v * tone[i] ** (1 / 2.2))).toString(16).padStart(2, '0')).join('');

/** What the map says lies on the ground: [{ kind: 'lawn' | 'wood' | 'sand' | 'farm' | 'rock' | 'paved' | 'homes', c (its color, if it has one), rings (local m, holes too) }], in the order it is painted */
export function coversOf(tiles, frame, R) {
  const out = { homes: [], paved: [], farm: [], lawn: [], rock: [], sand: [], wood: [] };
  const kindOf = (name, c, sub) => (name === 'landcover' ? ({ grass: /heath|scrub|meadow|grassland/.test(sub) ? 'lawn' : 'lawn', wood: 'wood', sand: 'sand', farmland: 'farm', rock: 'rock', ice: 'rock', wetland: 'lawn' })[c] : name === 'park' ? null : c === 'residential' || c === 'neighbourhood' || c === 'school' || c === 'kindergarten' ? 'homes' : c === 'cemetery' ? 'lawn' : PAVED[c] ? 'paved' : null);
  for (const t of tiles || []) for (const name of ['landuse', 'landcover']) {
    const L = t.layers && t.layers[name]; if (!L) continue; const E = L.extent;
    for (const f of L.features) {
      if (f.type !== 3) continue; const kind = kindOf(name, f.props.class || '', f.props.subclass || ''); if (!kind) continue;
      let near = false; const rings = f.rings.filter((r) => r.length > 3).map((r) => r.map(([x, y]) => frame.toLocal(pxToLat((t.y + y / E) * 256, t.z), pxToLon((t.x + x / E) * 256, t.z))));
      for (const r of rings) { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const p of r) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); } if (x0 < R && x1 > -R && z0 < R && z1 > -R) near = true; }
      if (near) out[kind].push({ kind, c: PAVED[f.props.class] || null, rings, garden: f.props.subclass === 'garden' });
    }
  }
  return ['homes', 'paved', 'farm', 'rock', 'lawn', 'sand', 'wood'].flatMap((k) => out[k]);
}

/**
 * The picture: as loadImagery gives one ({ canvas, uv, mpp, zoom, made }). tiles: decoded vector tiles; buildings: [{ pts }]; half: m from the middle
 * to its edge; n: px across; canvas(w, h): makes one; far: the one for the view beyond (coarser).
 */
export function paintLand({ tiles, frame, buildings = [], floor = null, beds = [], tone = [1, 1, 1], climate = 'mixed', half, n = 2048, canvas, far = false }) {
  const S = sheet(half, n, canvas), { g, at, k } = S, look = lookOf(climate, frame.lon0), roofs = look === LOOK.med || look === LOOK.desert ? ROOFS.med : ROOFS.mixed, covers = coversOf(tiles, frame, half), cloud = clouds();
  const trace = (rings) => { g.beginPath(); for (const r of rings) { r.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](at(p.x), at(p.z))); g.closePath(); } };
  // a color laid over it in soft patches: size (m) of the pattern, and how much of the ground it takes (0..1)
  let turn = 0; const wash = (color, size, share, a = 1) => {
    const c = canvas(CLOUD, CLOUD), q = c.getContext('2d'), I = q.createImageData(CLOUD, CLOUD), [r0, g0, b0] = rgbOf(color), lo = 1 - share; for (let i = 0; i < cloud.length; i++) { const t = Math.max(0, Math.min(1, (cloud[i] - lo) / 0.16 + 0.5)); I.data[i * 4] = r0; I.data[i * 4 + 1] = g0; I.data[i * 4 + 2] = b0; I.data[i * 4 + 3] = 255 * a * t * t * (3 - 2 * t); }
    q.putImageData(I, 0, 0); const s = ((far ? 3 : 1) * size * k) / CLOUD; g.save(); g.translate(n / 2, n / 2); g.rotate((turn = (turn + 0.77) % 6.28)); g.scale(s, s); g.fillStyle = g.createPattern(c, 'repeat'); const w = (n * 0.75) / s; g.fillRect(-w, -w, 2 * w, 2 * w); g.restore();
  };
  // everything of a kind, then its patches inside it
  const cover = (kind, fill, patches) => {
    const L = covers.filter((q) => q.kind === kind); if (!L.length) return; for (const q of L) { g.fillStyle = q.c || fill; trace(q.rings); g.fill('evenodd'); }
    g.save(); g.beginPath(); for (const q of L) for (const r of q.rings) { r.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](at(p.x), at(p.z))); g.closePath(); } g.clip('evenodd'); patches(); g.restore();
  };
  const grow = (share) => { const [a, b, c, d] = look.lawn; wash(a, 130, share); wash(b, 46, 0.45, 0.5 * share); wash(c, 70, 0.4, 0.45 * share); if (d) wash(d, 23, 0.4, 0.35 * share); };
  g.fillStyle = look.bare; g.fillRect(0, 0, n, n); wash(look.grit[0], 60, 0.5, 0.5); wash(look.grit[1], 27, 0.45, 0.45); if (!look.dry) grow(look.wild);
  cover('homes', look.bare, () => { wash(look.grit[0], 37, 0.5, 0.5); if (!look.dry) grow(look.wild + 0.08); });
  cover('paved', '#9c968b', () => { wash('#837f77', 74, 0.5, 0.2); wash('#aea89c', 19, 0.45, 0.16); });
  cover('farm', '#8f8556', () => { wash('#78763f', 120, 0.5, 0.5); wash('#a8945f', 60, 0.4, 0.5); }); cover('rock', '#8b867c', () => { wash('#706c64', 30, 0.5, 0.55); wash('#a6a094', 17, 0.4, 0.5); });
  cover('lawn', look.lawn[0], () => { const [, b, c, d] = look.lawn; wash(b, 46, 0.45, 0.5); wash(c, 70, 0.42, 0.45); if (d) wash(d, 23, 0.4, 0.4); wash(look.grit[0], 90, 0.16, 0.35); });
  cover('sand', '#d3bd94', () => { wash('#e0cea8', 64, 0.5, 0.6); wash('#bfa67c', 88, 0.36, 0.4); wash('#c9b288', 21, 0.45, 0.35); });
  cover('wood', look.wood[0], () => { wash(look.wood[1], 24, 0.5, 0.6); wash(look.wood[2], 41, 0.4, 0.5); });
  // under the park lies what it was poured on, not the lawn round it, which gave its concrete a green cast (the floor's own shade lets four tenths of this through, geo.js POURED)
  if (floor && floor.length > 2) { g.fillStyle = underOf(tone); trace([floor]); g.fill(); }
  if (beds.length) { g.save(); g.beginPath(); for (const r of beds) { r.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](at(p.x), at(p.z))); g.closePath(); } g.clip(); g.fillStyle = look.lawn[0]; g.fillRect(0, 0, n, n); wash(look.lawn[1], 46, 0.45, 0.5); wash(look.lawn[2], 17, 0.4, 0.45); g.restore(); }
  // the strip round a house: paving and worn ground; and its roof, for the places it is only seen from above
  if (!far) { g.lineJoin = 'round'; g.strokeStyle = 'rgba(158,151,139,.8)'; g.lineWidth = 3.2 * k; for (const b of buildings) { if (b.far) continue; trace([b.pts]); g.stroke(); } }
  for (const b of buildings) {
    const p = b.pts[0], h = hash(p.x, p.z); g.fillStyle = roofs[Math.floor(h * roofs.length)]; trace([b.pts]); g.fill(); if (far) continue;
    // its rim, and what stands on a big flat one: boxes and skylights
    g.strokeStyle = 'rgba(40,38,36,.28)'; g.lineWidth = 0.5 * k; g.stroke(); let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const q of b.pts) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); }
    if ((x1 - x0) * (z1 - z0) > 500) for (let i = 0; i < 5; i++) { const x = x0 + (x1 - x0) * (0.25 + 0.5 * hash(p.x + i, p.z)), z = z0 + (z1 - z0) * (0.25 + 0.5 * hash(p.z + i, p.x)), w = 1 + 2 * hash(i, p.x); g.fillStyle = i % 2 ? 'rgba(206,214,216,.8)' : 'rgba(84,82,80,.55)'; g.fillRect(at(x), at(z), w * k, 1.4 * k); }
  }
  return { ...S.imagery, painted: true };
}

// Where trees are likely, for a place whose photo isn't there to read them from: in its woods and parks, and along the streets people live on (that is
// a guess: the map names few street trees). place.js throws out the ones in the way, as it does with those from a photo
const ALONG = { every: 9, kinds: /^(residential|living_street|tertiary|secondary|unclassified)$/, share: { nordic: 0.4, bayarea: 0.34, dry: 0.3, med: 0.36, africa: 0.12 } };
export function likelyTrees(tiles, frame, roads, R, climate = 'mixed') {
  const out = treesFromTiles(tiles, frame, { R, max: 1600 }).map((t) => ({ x: t.x, z: t.z, r: 1.6 + 1.5 * (t.k - 0.7) })), share = ALONG.share[climate] ?? 0.46;
  for (const r of roads || []) {
    const kind = (r.tags || {}).highway; if (kind && !ALONG.kinds.test(kind)) continue; let left = ALONG.every / 2;
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 0.01) continue; const ux = (b.x - a.x) / l, uz = (b.z - a.z) / l; let d = left;
      for (; d < l; d += ALONG.every) for (const s of [-1, 1]) { const x = a.x + ux * d - uz * s * (r.hw + 0.9), z = a.z + uz * d + ux * s * (r.hw + 0.9); if (Math.hypot(x, z) < R && hash(x * 0.37, z * 0.41) < share) out.push({ x, z, r: 1.5 + 1.3 * hash(z, x) }); }
      left = d - l;
    }
  }
  return out.sort((p, q) => Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z));
}
