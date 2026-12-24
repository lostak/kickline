// The phone HUD: what stays on screen while you skate and what folds away (Bradley, Dec 20 2026: phone
// first). Thirteen tool buttons ran down the right side of the screen and the goals card covered a
// quarter of the view, so you skated through a letterbox. Now four quick tools stay (Restart, Map,
// Mark, Return), everything else is one tap away behind More, and the goals card folds to a small pill once
// you have had time to read it. Desktop keeps its full row.

// tools that stay on the screen of a phone; every other #tools button lives in the More sheet
export const PINNED = ['tRestart', 'tArea', 'tMark', 'tBack'];
// tools you may want to press again straight away: the sheet stays open for them
export const KEEP_OPEN = ['tCam', 'tLink'];
export const READ_MS = 7000;      // how long the goals card stays open by itself

// "★☆☆" for park stars, "2/4 goals" for the daily, '' when the run has no goals
export function goalLine({ kind, done = 0, total = 0 } = {}) {
  if (!total) return '';
  const n = Math.max(0, Math.min(total, done));
  return kind === 'stars' ? '★'.repeat(n) + '☆'.repeat(total - n) : `${n}/${total} goals`;
}

// The combo line on a phone: a long line ran to five rows across the middle of the view and in under the
// tools, so only its newest tricks are written and the rest are counted: "+4 · Ollie + Smith Grind + Ollie".
export const COMBO_SHOWN = 3;
export function comboTail(label, n = COMBO_SHOWN) {
  const t = label ? label.split(' + ') : [];
  return t.length > n ? `+${t.length - n} · ${t.slice(-n).join(' + ')}` : label;
}

// When the goals card is open. It opens for READ_MS when a run starts or a goal is ticked off; a tap
// opens it for good, or folds it at once.
export class GoalCard {
  constructor() { this.until = 0; this.pinned = false; }
  show(now) { this.until = now + READ_MS; }
  start(now) { this.pinned = false; this.show(now); }
  tap(now) { if (this.open(now)) { this.pinned = false; this.until = 0; } else this.pinned = true; }
  open(now) { return this.pinned || now < this.until; }
}
