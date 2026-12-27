// Graphics, one by one. Low, Medium and High are three ready mixes; Custom is a mix of your own: each row of the panel (graphicspanel.js) is
// set by itself, starting from what you had. settings.quality is the ready mix, or the one your own began as; settings.mix is your own, or null.
// Pure: no DOM, no three.js (tests/graphics.accuracy.test.js).
export const TIERS = ['low', 'medium', 'high'];
const LMH = [['low', 'Low'], ['medium', 'Med'], ['high', 'High']], OFF_ON = [['0', 'Off'], ['1', 'On']];
// k: its name in the settings; opts: [value, label]; later: only a place built anew shows it (Apply now); heavy: how much its highest asks of a phone, 1 to 3
export const GROUPS = [
  { name: 'Picture', rows: [
    { k: 'res', name: 'Sharpness', hint: 'How much of your screen’s resolution is drawn. Auto keeps it smooth', opts: [['auto', 'Auto'], ['50', '50%'], ['75', '75%'], ['100', '100%']], heavy: 3 },
    { k: 'smooth', name: 'Edge smoothing', hint: 'No jagged edges on rails, wires and roofs', opts: [['0', 'Off'], ['2', '2x'], ['4', '4x']], heavy: 3 },
    { k: 'bright', name: 'Brightness', hint: 'For skating in the sun, or in a dark room', opts: [['dark', 'Darker'], ['normal', 'Normal'], ['bright', 'Brighter']] },
    { k: 'color', name: 'Film color', hint: 'Richer colors, corners a little darker', opts: OFF_ON },
  ] },
  { name: 'World', rows: [
    { k: 'ground', name: 'Ground', hint: 'Sharper aerial photos, grain in the concrete, finer ramps', opts: LMH, later: true, heavy: 2 },
    { k: 'hills', name: 'Hills', hint: 'How finely the land on the horizon is shaped', opts: LMH, later: true, heavy: 1 },
    { k: 'houses', name: 'Buildings', hint: 'Rooms behind the windows, murals, rooftops', opts: LMH, later: true, heavy: 2 },
    { k: 'street', name: 'Streets', hint: 'Parked cars, lamps, signs, wires and bridges', opts: LMH, later: true, heavy: 2 },
    { k: 'trees', name: 'Trees', hint: 'How many, and how far out they wear real leaves', opts: LMH, later: true, heavy: 3 },
    { k: 'plants', name: 'Grass', hint: 'How thick it is, and how far out it grows', opts: LMH, later: true, heavy: 2 },
    { k: 'life', name: 'Cars, people, birds', hint: 'How many are about', opts: LMH, later: true, heavy: 1 },
    { k: 'clouds', name: 'Clouds', hint: 'How finely they are drawn', opts: LMH, later: true },
  ] },
  { name: 'Light and effects', rows: [
    { k: 'shadows', name: 'Shadows', hint: 'Full: sharp at your feet, softer further off', opts: [['off', 'Off'], ['soft', 'Soft'], ['full', 'Full']], heavy: 3 },
    { k: 'reflect', name: 'Reflections', hint: 'The sky in glass, paint and wet streets', opts: OFF_ON, heavy: 2 },
    { k: 'ao', name: 'Corner shading', hint: 'Darker where things touch', opts: LMH, later: true, heavy: 1 },
    { k: 'glow', name: 'Glow', hint: 'Lamps, the sun and lit windows shine', opts: OFF_ON, heavy: 1 },
    { k: 'beams', name: 'Sunbeams', hint: 'Light between the buildings and trees', opts: OFF_ON, heavy: 1 },
    { k: 'air', name: 'Rain and smoke', hint: 'How much of it is in the air', opts: LMH, later: true, heavy: 1 },
  ] },
];
export const ROWS = GROUPS.flatMap((g) => g.rows);
const has = (row, v) => row.opts.some(([o]) => o === v);
const known = (q) => (TIERS.includes(q) ? q : 'medium');
/** A ready mix as such a list. base: the mix it began as (Auto sharpness goes by it, and what a crash steps down from) */
export function mixOf(tier) {
  const t = known(tier), low = t === 'low', high = t === 'high';
  const m = { base: t, res: 'auto', smooth: '4', bright: 'normal', color: high ? '1' : '0', shadows: low ? 'off' : high ? 'full' : 'soft', reflect: low ? '0' : '1', glow: high ? '1' : '0', beams: '1' };
  for (const r of ROWS) if (!(r.k in m)) m[r.k] = t; return m;
}
/** What was stored, whatever it is, made whole: a value this version doesn't know goes back to the mix's own */
export function cleanMix(g, tier = 'medium') { const own = mixOf(g && TIERS.includes(g.base) ? g.base : tier); if (g && typeof g === 'object') for (const r of ROWS) if (has(r, String(g[r.k]))) own[r.k] = String(g[r.k]); return own; }
/** The mix these settings mean, your own or a ready one */
export const mixNow = (st) => (st && st.mix ? st.mix : mixOf(st && st.quality));
/** Low, Medium or High for one row of the world */
export const tier = (st, row) => (st && st.mix ? st.mix[row] : st && st.quality);
/** Is it still just one of the three? */
export const tierOf = (g) => TIERS.find((t) => { const m = mixOf(t); return ROWS.every((r) => m[r.k] === g[r.k]); }) || null;
/** Are two mixes built from the same world? (what only a place built anew shows) */
export const sameWorld = (a, b) => ROWS.every((r) => !r.later || a[r.k] === b[r.k]);
/** A short mark for notes kept about one mix (how sharp this device can draw it) */
export const markOf = (st) => (st.mix ? tierOf(st.mix) || 'c:' + [st.mix.base, ...ROWS.map((r) => st.mix[r.k])].join('.') : st.quality);

export const CAP = { low: 1, medium: 1.5, high: 2 };                // device pixels a CSS pixel, the most each draws
export const SHARPEST = 3;                                          // and the most a fixed sharpness draws
export const BRIGHT = { dark: 0.78, normal: 1, bright: 1.28 };      // x the light of the hour
/** What the picture itself needs, for a screen of `dpr` device pixels a CSS pixel.
 * cap: how many are drawn at most; fixed: always that many; samples: how often an edge is looked at; pass: the last pass over the picture (post.js) has work to do */
export function pictureOf(st, dpr = 1) {
  const m = mixNow(st), fixed = m.res !== 'auto', cap = fixed ? Math.min(dpr, SHARPEST) * m.res / 100 : Math.min(dpr, CAP[known(m.base)]);
  const glow = m.glow === '1', beams = m.beams === '1', color = m.color === '1', plain = !st.mix && st.quality !== 'high';      // (a ready Medium or Low has beams of its own without the pass: glare.js)
  return { cap, fixed, samples: +m.smooth, glow, color, beams, pass: !plain && (glow || color), shadows: m.shadows !== 'off', soft: m.shadows === 'full', shadowMap: m.shadows === 'full' ? 2048 : 1024, reflect: m.reflect === '1', bright: BRIGHT[m.bright] };
}
