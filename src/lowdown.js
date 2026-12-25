// Tricks with your body right down by the ground. The Bertslide: a powerslide with one hand planted, and the board swings
// round that hand, made for concrete banks. The Coffin: flat on your back on the board, down a hill, out of nearly all the
// wind and too low to wobble. Pure: physics.js runs them, render.js poses them, tests/lowdown.accuracy.test.js rides them.
export const BERT = { name: 'Bertslide', pts: 300, from: 3, decel: 2.4, turn: 2.7, quarter: 150, max: 4 };   // m/s it needs; braking, m/s²; rad/s round the hand; points for every quarter turn, up to so many
export const COFFIN = { name: 'Coffin', pts: 350, air: 0.6, steer: 0.4, shake: 0.12, off: 5, flat: 0.93 };   // the share of a tuck's wind, of your steering and of the shakes; m/s it ends under; the steepest it lies on (up part of the slope)

/** In a powerslide with grab held: the hand is down. -> m/s² of braking and rad to turn this step, or null for a plain slide */
export function bertStep(s, inp, speed, dt) {
  const p = s.powerslide; if (!p || p.auto) return null;
  if (!inp.grab || speed < (p.bert ? 1.2 : BERT.from)) { p.hand = 0; return null; }
  if (!p.bert) { p.bert = true; p.turned = 0; }
  p.hand = 1; const a = p.side * BERT.turn * dt; p.turned += Math.abs(a); return { decel: BERT.decel, a };
}
/** What a slide that had a hand down is worth, and its name: with a half turn or more in it, that is in the name */
export function bertDone(p) {
  const q = Math.min(BERT.max, Math.floor((p.turned || 0) / (Math.PI / 2) + 0.15));
  return { name: q >= 4 ? 'Bertslide 360' : q >= 2 ? 'Bertslide 180' : BERT.name, pts: BERT.pts + q * BERT.quarter };
}

/** Down on your back from a tuck on a hill, for as long as the button is held and the hill lasts. ev gets coffinStart and coffinEnd */
export function coffinStep(s, inp, speed, ny, dt, ev) {
  const c = s.coffin;
  if (!c) { if (s.tuck && s.hill && inp.press === 'special' && !inp.ollie && ny > COFFIN.flat) { s.coffin = { t: 0 }; ev.push({ type: 'coffinStart', name: COFFIN.name }); } return !!s.coffin; }
  c.t += dt; if (s.hill && inp.special && !inp.ollie && !inp.brake && !inp.slide && speed > COFFIN.off && ny > COFFIN.flat - 0.03) return true;
  coffinOff(s, ev, true); return false;
}
export function coffinOff(s, ev, clean) { if (!s.coffin) return; ev.push({ type: 'coffinEnd', name: COFFIN.name, time: s.coffin.t, clean, pts: COFFIN.pts }); s.coffin = null; }
