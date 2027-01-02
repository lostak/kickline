// What there is to know about the twelve wall paintings (muralart.js) before any is painted: which fits where. lose: how much
// of it a wall of another shape may cut off, across and up; run: its two ends can simply go on, so a longer wall gets
// more of the same color (murals.js); old: how worn it is.
export const MW = 512, MH = 340, COLS = 4;
export const ART = [
  { id: 'heron', lose: [0.3, 0.04], run: true },
  { id: 'bands', lose: [0.5, 0.3], run: true },
  { id: 'push', lose: [0.42, 0.13] },
  { id: 'blocks', lose: [0.8, 0.55] },
  { id: 'poppies', lose: [0.45, 0.24] },
  { id: 'cat', lose: [0.1, 0.08], run: true },
  { id: 'rolling', lose: [0.08, 0.08], run: true },
  { id: 'fish', lose: [0.2, 0.12] },
  { id: 'hand', lose: [0.5, 0.03], run: true },
  { id: 'ad-wheels', lose: [0, 0], run: true, old: 0.55 },
  { id: 'ad-ice', lose: [0, 0.02], run: true, old: 0.7 },
  { id: 'ad-soup', lose: [0.05, 0.05], run: true, old: 0.6 },
];
export const ROWS_OF = Math.ceil(ART.length / COLS);
