// The songs of the radio, written by rule: a station has its tempo, its drums, its chords and its way of playing them, and a
// number says which of its songs this is. So the song with number 7 is the same for everybody, there is no end of them, and
// nothing is anybody else's. Pure. radio.js plays them, dsp.js has the instruments. tests/radio.accuracy.test.js.
import { rng } from './dsp.js';

// scales from the key note up; chords as steps over their own root
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], C = { M: [0, 4, 7], m: [0, 3, 7], maj9: [0, 4, 7, 11, 14], m9: [0, 3, 7, 10, 14], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], d13: [0, 4, 10, 14, 21], sus: [0, 5, 10, 14], m6: [0, 3, 7, 9], five: [0, 7, 12] };
export const STATIONS = [
  { id: 'curb', name: 'Curb Service', about: 'slow beats, dusty keys', bpm: [74, 86], keys: [48, 50, 51, 53, 55, 57], scale: MAJOR, swing: 0.17,
    form: [['intro', 4, 0.3], ['A', 8, 0.6], ['B', 8, 0.8], ['A', 8, 0.6], ['break', 4, 0.35], ['B', 8, 0.85], ['A', 8, 0.7], ['outro', 4, 0.3]],
    chords: { A: [[[2, 'm9'], [7, 'd13'], [0, 'maj9'], [9, 'm7']], [[0, 'maj9'], [9, 'm9'], [5, 'maj9'], [7, 'sus']], [[5, 'maj7'], [4, 'm7'], [2, 'm9'], [0, 'maj7']], [[9, 'm9'], [2, 'm9'], [7, 'd13'], [0, 'maj9']]], B: [[[5, 'maj9'], [5, 'm6'], [0, 'maj9'], [9, 'm7']], [[5, 'maj7'], [7, 'd13'], [4, 'm7'], [9, 'm9']], [[2, 'm9'], [5, 'maj9'], [0, 'maj9'], [0, 'maj9']]] } },
  { id: 'garage', name: 'Garage Door', about: 'fast and loud, three chords', bpm: [172, 190], keys: [40, 42, 43, 45, 47], scale: MAJOR, swing: 0,
    form: [['intro', 8, 0.6], ['A', 16, 0.65], ['B', 16, 1], ['A', 16, 0.7], ['B', 16, 1], ['break', 8, 0.45], ['B', 16, 1], ['outro', 4, 0.9]],
    chords: { A: [[0, 0, 5, 5], [0, 7, 9, 5], [0, 4, 5, 5], [9, 5, 0, 7]], B: [[0, 7, 9, 5], [5, 7, 0, 9], [9, 5, 0, 7], [0, 5, 9, 7]] } },
  { id: 'nightbus', name: 'Night Bus', about: 'neon, arpeggios, an empty road', bpm: [98, 112], keys: [45, 47, 48, 50, 52], scale: MINOR, swing: 0,
    form: [['intro', 8, 0.35], ['A', 8, 0.6], ['B', 8, 0.9], ['A', 8, 0.7], ['break', 8, 0.4], ['B', 16, 1], ['outro', 8, 0.5]],
    chords: { A: [[[0, 'm'], [8, 'M'], [3, 'M'], [10, 'M']], [[0, 'm'], [0, 'm'], [8, 'M'], [10, 'M']], [[0, 'm'], [5, 'm'], [8, 'M'], [7, 'm']]], B: [[[8, 'M'], [10, 'M'], [0, 'm'], [3, 'M']], [[8, 'M'], [10, 'M'], [0, 'm'], [0, 'm']], [[5, 'm'], [8, 'M'], [3, 'M'], [10, 'M']]] } },
  { id: 'jungle', name: 'Concrete Jungle', about: 'broken beats at full speed', bpm: [168, 174], keys: [41, 43, 45, 46, 48], scale: MINOR, swing: 0,
    form: [['intro', 16, 0.35], ['A', 32, 0.9], ['break', 16, 0.35], ['B', 32, 1], ['outro', 16, 0.4]],
    chords: { A: [[[0, 'm9'], [0, 'm9'], [8, 'maj7'], [10, 'sus']], [[0, 'm9'], [0, 'm9'], [5, 'm7'], [8, 'maj7']]], B: [[[0, 'm9'], [0, 'm9'], [3, 'maj7'], [10, 'sus']], [[8, 'maj7'], [8, 'maj7'], [0, 'm9'], [7, 'm7']]] } },
];
export const stationOf = (id) => STATIONS.find((s) => s.id === id) || STATIONS[0];
const WORDS = {
  curb: [['Wax', 'Late', 'Warm', 'Slow', 'Cellar', 'Sunday', 'Corner Store', 'Porch', 'Rain', 'Chalk'], ['& Weather', 'Ledge', 'Coffee', 'Concrete', 'Roller Doors', 'Push', 'on the Curb', 'Shoelaces', 'Bus Fare', 'Hours']],
  garage: [['No', 'Every', 'Bad', 'Broken', 'Last', 'Free', 'Dumb', 'Loud', 'Ten', 'Stolen'], ['Trucks', 'Handrails', 'Summer', 'Security Guard', 'Kneecaps', 'Parking Lot', 'Tries', 'Neighbors', 'Grip Tape', 'Weekend']],
  nightbus: [['Neon', 'Midnight', 'Chrome', 'Empty', 'Afterglow', 'Signal', 'Route 9', 'Glass', 'Violet', 'Last Stop'], ['Avenue', 'Overpass', 'Mile', 'Terminal', 'Skyline', 'Underpass', 'Radio', 'Parkway', 'Motel', 'Drive']],
  jungle: [['Ditch', 'Spillway', 'Sub', 'Pressure', 'Full Pipe', 'Gravel', 'Rooftop', 'Static', 'Tunnel', 'Flood'], ['Runner', 'Theory', 'Channel', 'Bass', 'Lines', 'Current', 'System', 'Echo', 'Hour', 'Vision']],
};
const pick = (r, a) => a[Math.floor(r() * a.length)], between = (r, [a, b]) => a + Math.floor(r() * (b - a + 1));
/** What song n of a station is called, how fast and how long it is; quick, for the timetable */
export function songHead(id, n) {
  const S = stationOf(id), r = rng((n + 1) * 7919 + STATIONS.indexOf(S) * 104729), bpm = between(r, S.bpm), key = pick(r, S.keys), W = WORDS[S.id], title = `${pick(r, W[0])} ${pick(r, W[1])}`, bars = S.form.reduce((k, f) => k + f[1], 0), bar = 240 / bpm;
  return { station: S.id, n, title, bpm, key, bars, bar, long: bars * bar + 2.4 };
}
// what each of a chord's voices plays next: the nearest note of the new chord, so that the hand hardly moves
function voicing(root, steps, was, lo, hi) {
  const rest = steps.length > 3 ? steps.slice(1) : steps, near = was ? was.reduce((a, b) => a + b, 0) / was.length : (lo + hi) / 2; let best = null, cost = Infinity;
  for (let turn = 0; turn < rest.length; turn++) { const v = [...rest.slice(turn), ...rest.slice(0, turn)], out = []; let y = -Infinity; for (const s of v) { let m = ((root + s) % 12 + 12) % 12; while (m <= y || m < lo) m += 12; out.push(m); y = m; } for (const up of [0, 12]) { const q = out.map((m) => m + up); if (q.at(-1) > hi) continue; const c = Math.abs(q.reduce((a, b) => a + b, 0) / q.length - near) + (q.at(-1) - q[0] > 16 ? 6 : 0); if (c < cost) { cost = c; best = q; } } }
  return best || rest.map((s) => root + s + 12).sort((a, b) => a - b);
}
// a short tune of two bars out of the scale, on notes of the chord where the beat is strong; rhythm: the steps (of 16 a bar) it has notes on
function motif(r, rhythms) { const R = pick(r, rhythms), moves = R.map(() => pick(r, [-2, -1, -1, 1, 1, 2, 0])); return { R, moves, from: Math.floor(r() * 3) }; }
function sing(m, { bar0, chordAt, key, scale, lo, hi, five = false, long }) {
  const tones = five ? (scale === MAJOR ? [0, 2, 4, 7, 9] : [0, 3, 5, 7, 10]) : scale, grid = []; for (let p = lo; p <= hi; p++) if (tones.includes(((p - key) % 12 + 12) % 12)) grid.push(p); const out = []; let at = Math.floor(grid.length / 2) + m.from - 1;
  m.R.forEach((step, i) => { at = Math.max(0, Math.min(grid.length - 1, at + m.moves[i])); let p = grid[at]; const ch = chordAt(bar0 + Math.floor(step / 16)); if (step % 8 === 0) { const set = ch.tones, near = []; for (let d = 0; d < 7; d++) for (const q of [p - d, p + d]) if (q >= lo && q <= hi && set.includes(((q % 12) + 12) % 12)) near.push(q); if (near.length) { p = near[0]; let k = 0; grid.forEach((g, j) => { if (Math.abs(g - p) < Math.abs(grid[k] - p)) k = j; }); at = k; } } const next = m.R[i + 1] ?? 32; out.push({ step, midi: p, long: Math.min(long, next - step) }); });
  return out;
}
/** The whole song: { ...songHead, parts: [{ name, bar, bars, e }], notes: [{ t (s), i: instrument, m: note or null, v: loudness 0..1, d: s held, c: its notes, for a chord }] }, in order of time */
export function song(id, n) {
  const H = songHead(id, n), S = stationOf(id), r = rng((n + 1) * 15485863 + 77 * STATIONS.indexOf(S)), step = H.bar / 16, notes = [], parts = [], prog = { A: pick(r, S.chords.A), B: pick(r, S.chords.B) };
  const add = (bar, s, i, m, v, d = 1, o = {}) => { const odd = Math.floor(s) % 2, t = bar * H.bar + (s + (odd ? S.swing * 2 : 0)) * step + (o.late || 0); notes.push({ t: Math.max(0, t), i, m, v: Math.max(0.05, Math.min(1, v)), d: d * step, ...(o.c ? { c: o.c } : {}) }); };
  const list = []; for (const [name, bars, e] of S.form) { const P = name === 'B' ? prog.B : prog.A, from = list.length; parts.push({ name, bar: from, bars, e }); const each = S.id === 'jungle' ? 2 : S.id === 'garage' ? 2 : 1; for (let b = 0; b < bars; b++) { const c = P[Math.floor(b / each) % P.length], [root, kind] = Array.isArray(c) ? c : [c, 'five']; list.push({ name, e, b, bars, root: H.key + root, steps: C[kind], tones: C[kind].map((s) => (H.key + root + s) % 12), first: b % each === 0 }); } }
  const chordAt = (b) => list[Math.max(0, Math.min(list.length - 1, b))], W = { add, r, H, S, list, chordAt }; ({ curb, garage, nightbus, jungle })[S.id](W); notes.sort((a, b) => a.t - b.t || (a.i < b.i ? -1 : 1)); return { ...H, parts, notes };
}
const hum = (r, v, k = 0.12) => v * (1 - k + 2 * k * r()), lastOf = (q, k = 1) => q.b >= q.bars - k;

function curb({ add, r, H, S, list, chordAt }) {
  const kicks = pick(r, [[0, 7, 10], [0, 3, 10], [0, 10, 11], [0, 6, 10]]), keysAt = pick(r, [[[0, 10, 1]], [[0, 6, 1], [6, 8, 0.7]], [[0, 6, 1], [7, 4, 0.55], [12, 3, 0.45]]]), ride = r() < 0.4, M = [0, 1, 2].map(() => motif(r, [[0, 3, 6, 10, 16], [4, 6, 8, 11, 20, 22], [0, 2, 4, 10, 14, 16, 22], [6, 8, 10, 14, 24]])); let was = null;
  list.forEach((q, b) => {
    const calm = q.name === 'intro' || q.name === 'break' || q.name === 'outro', v = (was = voicing(q.root, q.steps, was, 53, 74)); for (const [s, d, k] of keysAt) v.forEach((m, j) => add(b, s, 'keys', m, hum(r, 0.55 * k + 0.1), d, { late: j * 0.011 + r() * 0.006 }));
    if (!(q.name === 'intro' && q.b < 2)) { const low = q.root - (q.root >= 48 ? 12 : 0), next = chordAt(b + 1).root % 12; add(b, 0, 'bass', low, 0.9, 6); if (r() < 0.75) add(b, 7, 'bass', low, 0.6, 2); if (r() < 0.6) add(b, 10, 'bass', low + (r() < 0.5 ? 7 : 12), 0.62, 3); if (r() < 0.5) { let m = low - (low % 12) + next + (r() < 0.5 ? 1 : -1); while (m - low > 7) m -= 12; while (low - m > 7) m += 12; add(b, 14, 'bass', m, 0.55, 2); } }
    if (q.name !== 'intro' && !(q.name === 'outro' && q.b > 1)) { const thin = q.name === 'break'; if (!thin) for (const s of kicks) add(b, s, 'kick', null, hum(r, s ? 0.72 : 0.95, 0.06)); if (!thin) for (const s of [4, 12]) add(b, s, 'snare', null, hum(r, 0.8, 0.06), 1, { late: 0.012 }); else add(b, 12, 'rim', null, 0.6); if (!thin && r() < 0.35) add(b, pick(r, [9, 15]), 'snare', null, 0.18); for (let s = 0; s < 16; s += 2) add(b, s + (r() < 0.12 && !thin ? 1 : 0), ride && q.name === 'B' ? 'ride' : 'hat', null, hum(r, s % 4 ? 0.5 : 0.36, 0.2), 1, { late: (r() - 0.5) * 0.009 }); if (lastOf(q) && !thin) { add(b, 14, 'hatopen', null, 0.5); add(b, 15, 'kick', null, 0.6); } }
    if (!calm && b % 2 === 0) { const k = [0, 1, 0, 2][(q.b >> 1) % 4]; if (q.name === 'B' || (q.b >> 1) % 2 === 1) for (const o of sing(M[k], { bar0: b, chordAt, key: H.key, scale: S.scale, lo: 69, hi: 86, five: true, long: 6 })) add(b + (o.step >> 4), o.step % 16, 'vibes', o.midi, hum(r, 0.5), o.long, { late: 0.008 }); }
  });
}
function garage({ add, r, H, S, list, chordAt }) {
  const lead = [0, 1, 2].map(() => motif(r, [[0, 4, 6, 8, 12, 16, 20, 24], [0, 2, 4, 8, 10, 12, 16, 24], [0, 6, 8, 12, 16, 22, 24, 28]])), push = r() < 0.5;
  list.forEach((q, b) => {
    const root = q.root, c = [root, root + 7, root + 12], loud = q.name === 'B' || q.name === 'outro' || (q.name === 'intro' && q.b >= 4), half = q.name === 'break', end = q.name === 'outro' && q.b === q.bars - 1;
    if (end) { add(b, 0, 'power', root, 1, 16, { c }); add(b, 0, 'pick', root - 12, 1, 15); add(b, 0, 'crash', null, 0.9); add(b, 0, 'kick', null, 1); return; }
    // the guitars: muted eighths under the verse, let ring in the chorus, one long chord where it breathes
    if (half) { if (q.first) add(b, 0, 'power', root, 0.75, 30, { c }); } else if (loud) { for (const [s, d] of push ? [[0, 6], [6, 6], [12, 4]] : [[0, 4], [4, 4], [8, 4], [12, 4]]) add(b, s, 'power', root, hum(r, 0.9, 0.05), d, { c }); } else for (let s = 0; s < 16; s += 2) { if (q.b % 4 === 3 && s >= 12) add(b, s, 'power', root, 0.85, 2, { c }); else add(b, s, 'mute', root, hum(r, s % 8 ? 0.68 : 0.86, 0.06), 2, { c: [root, root + 7] }); }
    if (!half || q.b >= 4) for (let s = 0; s < 16; s += 2) add(b, s, 'pick', root - 12 + (s === 14 && q.b % 2 ? 7 : 0), hum(r, s % 4 ? 0.7 : 0.88, 0.05), 2);
    // the drums: two and four; the whole kit for the chorus, half time in the break, a fill where a part ends
    const fill = lastOf(q) || (q.b % 8 === 7); if (q.name === 'intro' && q.b < 4) { for (let s = 0; s < 16; s += 4) add(b, s, 'hat', null, 0.7); if (q.b === 3) for (let s = 8; s < 16; s += 2) add(b, s, 'snare', null, 0.5 + s / 32); return; }
    if (half) { add(b, 0, 'kick', null, 0.9); add(b, 8, 'snare', null, 0.85); for (let s = 0; s < 16; s += 4) add(b, s, 'ride', null, 0.5); } else { for (const s of loud ? [0, 6, 8] : [0, 8, 10]) add(b, s, 'kick', null, hum(r, 0.95, 0.04)); for (const s of fill ? [4] : [4, 12]) add(b, s, 'snare', null, hum(r, 0.92, 0.04)); for (let s = 0; s < (fill ? 8 : 16); s += loud ? 4 : 2) add(b, s, loud ? 'hatopen' : 'hat', null, hum(r, s % 4 ? 0.5 : 0.7, 0.08)); }
    if (q.b % 8 === 0) add(b, 0, 'crash', null, loud ? 0.85 : 0.6); if (fill && !half) { const how = Math.floor(r() * 3); for (let s = 8; s < 16; s += how === 2 ? 1 : 2) add(b, s, how === 0 ? 'snare' : s < 11 ? 'snare' : s < 14 ? 'tomhi' : 'tomlo', null, 0.62 + (s - 8) * 0.04); }
    if (q.name === 'B' && b % 2 === 0) for (const o of sing(lead[[0, 1, 0, 2][(q.b >> 1) % 4]], { bar0: b, chordAt, key: H.key, scale: S.scale, lo: H.key + 24, hi: H.key + 41, five: true, long: 8 })) add(b + (o.step >> 4), o.step % 16, 'lead', o.midi, hum(r, 0.7, 0.05), o.long);
  });
}
function nightbus({ add, r, H, S, list, chordAt }) {
  const run = pick(r, [[0, 1, 2, 3, 2, 1, 2, 3], [0, 2, 1, 2, 3, 2, 1, 2], [0, 1, 2, 1, 3, 1, 2, 1]]), low = pick(r, [[0, 0, 12, 0, 0, 12, 0, 12], [0, 0, 0, 0, 12, 0, 7, 0], [0, 12, 0, 12, 0, 12, 0, 12]]), four = r() < 0.6, M = [0, 1, 2].map(() => motif(r, [[0, 6, 12, 16, 22], [0, 8, 12, 16, 28], [4, 8, 12, 16, 20, 24]])); let was = null;
  list.forEach((q, b) => {
    const calm = q.name === 'intro' || q.name === 'break' || q.name === 'outro', v = (was = voicing(q.root, q.steps, was, 55, 72)); add(b, 0, 'pad', q.root, 0.6, 16, { c: v });
    if (!(q.name === 'intro' && q.b < 4)) { const tones = [...v, v[0] + 12]; for (let s = 0; s < 16; s++) add(b, s, 'arp', tones[run[s % 8]] + (q.name === 'B' && s % 16 > 7 ? 12 : 0), hum(r, s % 4 ? 0.42 : 0.6, 0.1), 1); }
    if (q.name !== 'intro' && !(q.name === 'break' && q.b < 4)) for (let s = 0; s < 16; s += 2) { const d = q.root - (q.root >= 48 ? 24 : 12) + low[s / 2]; add(b, s, 'sawbass', d < 28 ? d + 12 : d, hum(r, s % 8 ? 0.72 : 0.9, 0.05), 1.7); }
    if (!calm || (q.name === 'outro' && q.b < 4)) { for (const s of four ? [0, 4, 8, 12] : [0, 8, 10]) add(b, s, 'kick', null, 0.95); for (const s of [4, 12]) add(b, s, 'snare', null, 0.85); for (let s = 0; s < 16; s += q.name === 'B' ? 1 : 2) add(b, s, 'hat', null, hum(r, s % 4 === 2 ? 0.6 : 0.32, 0.15)); if (q.b % 8 === 0) add(b, 0, 'crash', null, 0.6); if (lastOf(q)) for (const [s, i] of [[10, 'tomhi'], [12, 'tomhi'], [13, 'tomlo'], [14, 'tomlo']]) add(b, s, i, null, 0.8); } else if (q.name === 'break' && q.b >= 4) { add(b, 0, 'kick', null, 0.8); add(b, 8, 'kick', null, 0.8); if (lastOf(q)) for (let s = 0; s < 16; s += s < 8 ? 2 : 1) add(b, s, 'snare', null, 0.3 + s * 0.035); }
    if (q.name === 'B' && b % 2 === 0) for (const o of sing(M[[0, 1, 0, 2][(q.b >> 1) % 4]], { bar0: b, chordAt, key: H.key, scale: S.scale, lo: 67, hi: 84, long: 10 })) add(b + (o.step >> 4), o.step % 16, 'neon', o.midi, hum(r, 0.62, 0.05), o.long);
  });
}
// two bars of a drummer, cut up: which hits, and how hard
const BREAKS = [{ kick: [0, 2, 10, 11, 16, 18, 26], snare: [4, 12, 20, 28], ghost: [7, 9, 15, 23, 25, 31] }, { kick: [0, 2, 10, 16, 19, 26, 27], snare: [4, 12, 20, 30], ghost: [7, 9, 14, 23, 25] }, { kick: [0, 6, 10, 16, 22, 26], snare: [4, 12, 20, 28], ghost: [3, 7, 15, 19, 31] }];
function jungle({ add, r, H, S, list, chordAt }) {
  const K = [pick(r, BREAKS), pick(r, BREAKS)], deep = pick(r, [[[0, 10], [12, 4], [20, 10]], [[0, 6], [6, 6], [16, 12], [28, 4]], [[0, 14], [16, 6], [22, 8]]]), M = [0, 1].map(() => motif(r, [[0, 6, 12, 22], [6, 12, 18, 24], [0, 3, 6, 16, 19, 22]])); let was = null;
  list.forEach((q, b) => {
    const calm = q.name === 'intro' || q.name === 'break' || q.name === 'outro', two = b % 2 * 16; if (q.first) { const v = (was = voicing(q.root, q.steps, was, 53, 74)); add(b, 0, 'pad', q.root, calm ? 0.75 : 0.5, 32, { c: v }); }
    if (!calm) { const B = K[(q.b >> 1) % 4 === 3 ? 1 : 0], low = q.root - (q.root >= 46 ? 12 : 0); for (const [i, v] of [['kick', 0.95], ['snare', 0.9], ['ghost', 0.24]]) for (const s of B[i]) if (s >= two && s < two + 16) add(b, s - two, i === 'ghost' ? 'snare' : i, null, hum(r, v, 0.06)); for (let s = 0; s < 16; s += 2) add(b, s, q.name === 'B' && s % 4 === 0 ? 'ride' : 'hat', null, hum(r, s % 4 ? 0.4 : 0.55, 0.15)); for (const [s, d] of deep) if (s >= two && s < two + 16) add(b, s - two, 'reese', low - (s === 12 || s === 28 ? 2 : 0) + (S.scale.includes(((low - H.key - 2) % 12 + 12) % 12) || !(s === 12 || s === 28) ? 0 : 2), 0.9, d * 0.95); if (q.b % 16 === 0) add(b, 0, 'crash', null, 0.75); if (lastOf(q)) for (let s = 8; s < 16; s++) add(b, s, 'snare', null, 0.3 + (s - 8) * 0.07); }
    else if (q.name !== 'outro' || q.b < 8) { if (q.b >= q.bars / 2 || q.name === 'outro') { for (let s = 0; s < 16; s += 2) add(b, s, 'hat', null, hum(r, 0.3 + (q.b / q.bars) * 0.25, 0.2)); add(b, 4, 'rim', null, 0.4); add(b, 12, 'rim', null, 0.45); } if (q.name !== 'outro' && lastOf(q, 2)) for (let s = 0; s < 16; s += b % 2 ? 1 : 2) add(b, s, 'snare', null, 0.2 + (two + s) * 0.018); }
    if (b % 2 === 0 && (calm || q.name === 'B' || (q.b >> 2) % 2)) for (const o of sing(M[(q.b >> 1) % 2], { bar0: b, chordAt, key: H.key, scale: S.scale, lo: 67, hi: 86, five: true, long: 4 })) add(b + (o.step >> 4), o.step % 16, 'bell', o.midi, hum(r, 0.5), o.long);
  });
}
// ---- the timetable: what is on the air now, for everybody ----
const DAY = 86400;
/** The song on a station at `now` (s since 1970), how far into it you are, and what comes next */
/** When a station plays its n-th song, `into` seconds in: the time to ask onAir for it */
export function airAt(id, n, into = 0) { const day = Math.floor(n / 1000); let at = day * DAY + into; for (let k = day * 1000; k < n; k++) at += songHead(id, k).long; return at; }
export function onAir(id, now) {
  const day = Math.floor(now / DAY), into = now - day * DAY; let at = 0; for (let k = 0; ; k++) { const n = (day % 5000) * 1000 + k, h = songHead(id, n); if (at + h.long > into) return { ...h, into: into - at, next: n + 1 }; at += h.long; }
}
