// Who paints what the game paints for itself (paints.js): a thread of its own, from the moment the game is up, so that a place opens sooner. What is not there
// yet when it is needed is painted where it is needed, as it always was; so is everything where there is no such thread. tests/brush.accuracy.test.js.
export const ORDER = ['wall', 'skin', 'twigs', 'leaves'], LATE = 15000;      // LATE: ms after which nobody waits for it any more
const dry = new Map(); let hand = null, since = 0, left = 0;
const stop = () => { if (hand) hand.terminate(); hand = null; left = 0; };
/** Starts it. False: there is none here */
export function beginPainting(make = () => new Worker(new URL('./painter.js', import.meta.url), { type: 'module' }), now = performance.now()) {
  if (hand) return true; try { hand = make(); } catch { return false; }
  since = now; left = ORDER.length; hand.onmessage = (e) => { dry.set(e.data.name, e.data.made); if (--left <= 0) stop(); }; hand.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); stop(); }; hand.postMessage(ORDER); return true;
}
/** Is it still at it? */
export const painting = (now = performance.now()) => !!hand && now - since < LATE;
/** A picture, once (it is yours then); null: not there */
export function painted(name) { const p = dry.get(name) || null; dry.delete(name); return p; }
