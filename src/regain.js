// When the browser takes the graphics away (the graphics process crashed, or ran out of memory). After the first crash
// Chrome gives them back within a second or so (webglcontextrestored). After a second one within two minutes it refuses
// 3D to the whole site for up to two minutes and tells nobody when that ends: a page that only waits stays white for
// good. So: say what is going on, ask again every few seconds, and open the same place anew once there is an answer.
export const GRACE = 3000, EVERY = 4000, BLOCK = 130000;      // ms: for the browser's own way back, between asks, and until the browser's refusal must be over

export function hasGL(doc = globalThis.document) {
  try { const gl = doc.createElement('canvas').getContext('webgl2'); if (!gl || gl.isContextLost()) return false; gl.getExtension('WEBGL_lose_context')?.loseContext(); return true; } catch { return false; }
}

// phone: whose graphics stopped; again: they stop again and again; start: there were none when the page opened
export function words({ phone = false, waited = 0, again = false, start = false } = {}) {
  const whose = phone ? 'phone' : 'computer';
  if (again) return { title: 'The graphics keep stopping', text: `Your ${whose}'s graphics stopped three times in a few minutes. Close your other tabs and apps, then try again.`, button: 'Try again' };
  if (waited > BLOCK) return { title: 'Still no picture', text: `Your browser gives Kickline no 3D graphics. Close the browser completely, open it again and come back.`, button: 'Try again' };
  return { title: start ? 'Waiting for the graphics' : 'Getting the picture back', text: `${start ? `Your browser gives Kickline no 3D graphics right now.` : `Your ${whose}'s graphics stopped for a moment. This is not your connection.`} Kickline opens ${start ? '' : 'this place again '}by itself, in two minutes at most.`, button: null };
}

// Waits for the graphics. show(words) draws the note, reload() opens the page again; stop() ends the wait when the
// browser gave them back by itself; again: it stops asking, and only a button goes on. A page nobody looks at doesn't ask: browsers keep the graphics from those.
export function regain({ show, reload, phone = false, again = false, start = false, ask = hasGL, hidden = () => globalThis.document?.hidden, later = setTimeout, stop = clearTimeout }) {
  let waited = 0, t = 0, over = false, shown = '';
  const say = () => { const w = words({ phone, waited, again, start }); if (w.title !== shown) { shown = w.title; show(w); } };
  const turn = (ms) => { t = later(() => { if (over) return; if (hidden()) return turn(EVERY); waited += ms; say(); if (!again && ask()) { over = true; return reload(); } if (!again) turn(EVERY); }, ms); };
  if (start) say();
  turn(start ? EVERY : GRACE);
  return { again, stop() { over = true; stop(t); }, get over() { return over; } };
}
