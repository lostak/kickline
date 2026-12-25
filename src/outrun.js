// Outrun the river, outside the story: the numbers of it. Alone in stages, each quicker than the last, and landing tricks holds
// the water back, so the later ones are won with style; as a party race it comes down behind everybody on one clock.
// Pure (tests/outrun.accuracy.test.js); riverrun.js puts it in the game, flood.js and river.js are the water.
import { depthAt, floodOn } from './flood.js';

/** from, to: z of the line and of the finish; head: m the water starts behind the line; wait: s on the line first; near: as in flood.js */
export const OUTRUN = { from: -226, to: 216, head: 36, wait: 3, near: 45, deep: 2.3, over: 14, out: 2, race: 7.4, speeds: [6, 6.8, 7.5, 8, 8.4, 8.7], more: 0.25 };
/** m/s the water comes at in stage n, from 1. A plain push down the middle does 8.3 with the start: from stage 7 on it takes tricks */
export const stageSpeed = (n) => { const { speeds: v, more } = OUTRUN, i = Math.max(1, Math.floor(n) || 1) - 1; return i < v.length ? v[i] : v.at(-1) + more * (i - v.length + 1); };
/** ...and how far a line of tricks holds it back, m */
export const heldBack = (points) => (points > 0 ? Math.max(1, Math.min(12, points / 80)) : 0);

/** Has the water got you? up: m you are above the floor of the river; behind: m the front is past you. Up the bank is dry, for a moment */
export const soaked = (up, behind) => behind > OUTRUN.over || (behind > 0 && up < depthAt(-behind, 0, OUTRUN.deep) - 0.15);

/** One go at a stage. step() -> 'go' as the wait ends, then once 'home', 'caught' or 'out' (you left the river) */
export class Outrun {
  constructor(stage = 1) { this.stage = stage; this.v = stageSpeed(stage); this.phase = 'wait'; this.t = -OUTRUN.wait; this.front = OUTRUN.from - OUTRUN.head; this.away = 0; this.held = 0; this.least = OUTRUN.head; this.z = OUTRUN.from; }
  get live() { return this.phase === 'live'; }
  /** m of water you are ahead of, and m to the finish */
  get gap() { return Math.max(0, this.z - this.front); }
  get left() { return Math.max(0, OUTRUN.to - this.z); }
  get far() { return Math.max(0, Math.min(OUTRUN.to, this.z) - OUTRUN.from); }
  // z: where you are; up: above its floor; inside: in the river
  step(dt, { z, up = 0, inside = true }) {
    if (this.phase !== 'wait' && this.phase !== 'live') return null; this.t += dt;
    if (this.phase === 'wait') { if (this.t < 0) return null; this.phase = 'live'; return 'go'; }
    this.z = z; this.front = floodOn({ v: this.v, near: OUTRUN.near }, this.front, z, dt); this.least = Math.min(this.least, this.gap); this.away = inside ? 0 : this.away + dt;
    return z >= OUTRUN.to && inside ? this.end('home') : this.away > OUTRUN.out ? this.end('out') : soaked(up, this.front - z) ? this.end('caught') : null;
  }
  end(how) { this.phase = how; return how; }
  // a line landed: -> m it was held back
  trick(points) { if (!this.live) return 0; const m = Math.min(heldBack(points), Math.max(0, this.front - (OUTRUN.from - OUTRUN.head))); this.front -= m; this.held += m; return Math.round(m); }
}

/** What one go leaves: { stage: the next to try, best: the highest beaten, far: m got in the stage you are at } */
export function keepRun(rec, run) {
  const r = { stage: 1, best: 0, far: 0, ...(rec || {}) };
  if (run.phase === 'home') { const best = Math.max(r.best, run.stage); return { stage: run.stage + 1, best, far: 0 }; }
  return { ...r, stage: run.stage, far: Math.max(run.stage === r.stage ? r.far : 0, Math.round(run.far)) };
}

/** Does the water come behind this race? A party's place, and its way round: down the river from the top of it (drytown.js riverRace) */
export const wetRace = (place, route) => !!(place && place.spot === 'dryfork' && Array.isArray(route) && route.length > 2 && route[0][1] === OUTRUN.from && route.at(-1)[1] === OUTRUN.to);
/** Where its front is, ms after the start: on everybody's phone the same */
export const raceFront = (ms) => OUTRUN.from - OUTRUN.head + OUTRUN.race * Math.max(0, ms) / 1000;
/** ms until it has been all the way: nobody is still racing then */
export const RACE_DRY = Math.ceil((OUTRUN.to + OUTRUN.over - OUTRUN.from + OUTRUN.head) / OUTRUN.race) * 1000;
