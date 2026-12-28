// What hangs on the fronts of Spain: a little balcony with an iron rail at every window of an old block, and over the windows of the flats a
// sun blind of canvas on two arms, the toldo, let down on most of them on any day: green as a rule, and the same color all over one building,
// since the neighbors agree on it. Where they hang is worked out with the rest (trim.js hangings). Pure, no DOM, no three; tests/toldos.accuracy.test.js.
import { pick } from './facade.js';

export const IRON = { deep: 0.44, side: 0.24, high: 1.0, bars: 9 };      // m; side: how far it goes past the window on either side
export const TOLDO = { deep: 0.92, drop: 0.74, frill: 0.17, side: 0.16, over: 0.1, out: 0.62 };      // m; drop: how much lower its front edge is; over: the window's top; out: the share of them let down
// [color of the canvas, share up to here], as light sees it (linear)
export const CANVAS = [[[0.035, 0.13, 0.065], 0.5], [[0.42, 0.13, 0.035], 0.66], [[0.55, 0.42, 0.24], 0.82], [[0.21, 0.03, 0.035], 0.92], [[0.05, 0.1, 0.25], 1]];

/** Has this block a balcony at every window? B: region.js BUILT */
export const hasIrons = (b, look, B) => !!B.irons && look.style === 'mid' && !b.sections && !b.oriels && pick(b.id, 280) < B.irons;
/** The canvas of a building's blinds, a number into CANVAS, or -1: it has none. Old fronts of stone have none, nor have houses */
export function canvasOf(b, look, B) {
  if (!B.toldos || look.style !== 'mid' || look.front || b.works || !(look.kind === 'apartments' || look.kind === 'yes' || look.kind === 'shop') || pick(b.id, 281) >= B.toldos) return -1;
  const t = pick(b.id, 282); return CANVAS.findIndex((c) => t < c[1]);
}
/** Is the one over this window let down? k: the window along the wall, f: the floor */
export const letDown = (b, k, f) => pick(b.id * 17 + k * 103 + f * 7, 283) < TOLDO.out;
