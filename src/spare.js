// Work that is only getting ready for later (the rider, trees seen from afar, wall textures) while a place is still on its way: one
// piece at a time, when the page has nothing else to do, or now and then if that never comes. As timers of their own several
// pieces stood in line at once, and the park's map, long there, waited a third of a second behind them on a slow phone.
export const PATIENCE = 80, PAUSE = 12;              // ms: the longest a piece waits for a quiet moment; the pause where the browser can't tell one
const line = []; let going = false;
const next = () => { if (typeof requestIdleCallback === 'function') requestIdleCallback(step, { timeout: PATIENCE }); else setTimeout(step, PAUSE); };
const step = () => { const f = line.shift(); if (!f) { going = false; return; } next(); f(); };      // (asked for first: a piece that fails holds nobody up)
export const spare = (f) => { line.push(f); if (!going) { going = true; next(); } };
