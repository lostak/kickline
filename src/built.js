// When a building went up and what it is built of, where the map knows: a tenth of the houses round the real parks have a year, in Venice, Seattle and
// Rotterdam nearly all of them. A block of 2015 has no sash windows and no moldings, a warehouse of 1912 no glass front. facade.js
// (lookOf) asks here. No DOM, no three (tests/built.accuracy.test.js).

/** The year out of a start_date: 1927, 1994-02-24, 1880s, ~1850, 2012..2013, C19, mid C20, 18th century. null: nobody knows */
export function yearOf(v) {
  const s = String(v == null ? '' : v).trim().toLowerCase(); if (!s || /\bbce?\b/.test(s)) return null;
  const part = /early/.test(s) ? 15 : /late/.test(s) ? 85 : 50, c = /^(?:(?:early|mid|late)\s+)?c(\d{1,2})$/.exec(s) || /(\d{1,2})(?:st|nd|rd|th)\s+century/.exec(s);
  if (c) return fit((+c[1] - 1) * 100 + part); const y = /(?:^|\D)(\d{4})(s?)(?!\d)/.exec(s); return y ? fit(+y[1] + (y[2] ? 5 : 0)) : null;
}
const fit = (y) => (y >= 1000 && y <= 2100 ? y : null);
export const AGE = { war: 1946, late: 1975, box: 1992 };      // old before the first, new from the second on; from the third a small house may be a box with a flat roof
export const ageOf = (year) => (!year ? null : year < AGE.war ? 'old' : year < AGE.late ? 'mid' : 'new');
/** What its walls are, as one of the walls we have, or glass; null: the map doesn't say, or something we have no wall for */
export function wallOf(t = {}) {
  const v = String(t['building:facade:material'] || t['building:cladding'] || t['building:material'] || '').toLowerCase(); if (!v) return null;
  for (const [re, m] of [[/glass|mirror/, 'glass'], [/brick/, 'brick'], [/plaster|stucco|render|adobe|loam/, 'stucco'], [/wood|timber|clapboard|shingle/, 'boards'], [/stone|marble|granite|travertine/, 'stone'], [/metal|steel|alumin|copper|zinc/, 'metal'], [/concrete|cement/, 'concrete']]) if (re.test(v)) return m;
  return null;
}
/** Buildings everybody who skates there knows, and the map says too little about. By their number on OpenStreetMap */
export const KNOWN = {
  'way/36930946': { built: 1995, wall: 'glass', colour: '#f4f4f1' },        // MACBA, Richard Meier: white panels and a wall of glass over the ledges
  'way/5987419': { built: 1951, wall: 'stone', colour: '#d8d4c8' },         // Royal Festival Hall, of Portland stone
  'way/25913653': { built: 1968, wall: 'concrete', colour: '#a8a399' },     // the Hayward, board-marked concrete like the Undercroft's own
};
/** { built, wall, colour } of an element of the map, each only if known */
export function builtOf(el) {
  const t = el.tags || {}, k = KNOWN[`${el.type}/${el.id}`] || {}, built = k.built || yearOf(t.start_date || t.construction_date || t.year_of_construction), wall = k.wall || wallOf(t);
  return { ...(built && { built }), ...(wall && { wall }), ...(k.colour && !t['building:colour'] && { colour: k.colour }) };
}
// Which windows go with the years. house, mid and work (offices, schools, museums); french: a country of tall windows, which its new blocks have too
const ROWS = {
  old: { house: ['house-sash', 'dressed', 'house-sash'], mid: ['pair', 'tall', 'pair'], work: ['pair', 'tall'] },
  mid: { house: ['house-wide', 'house-wide', 'pair'], mid: ['ribbon', 'pair', 'house-wide'], work: ['ribbon', 'pair'] },
  new: { house: ['house-wide', 'tall', 'ribbon'], mid: ['tall', 'ribbon', 'pair'], work: ['curtain', 'ribbon', 'bands'] },
};
/** The windows for these years, or null where those it has (`now`) will do. q: its own number, 0..1; local: the windows of its country, which its old houses have */
export function rowFor(age, style, work, q, now, local = null) {
  if (!age || (local && age === 'old')) return null; const L = ROWS[age][style === 'house' ? 'house' : work ? 'work' : 'mid'];
  return L.includes(now) || (local && age === 'mid') ? null : L[Math.floor(q * L.length)];
}
