// The number beside a front door: the house's own, as the map has it (some 6,000 of them round the parks that come with the game), on the plate its
// country puts there: blue enamel in Paris, Lisbon and Amsterdam, a white tile in Spain, bare figures in England and America. The app's own city counts
// its houses along the street, odd on one side and even on the other. Pure; numberview.js draws them, last of all (render.js putUpAerials).
import { ROW, ROWS, FLAG, DOOR, GATE, STOOP_H, opening, pick } from './facade.js';

// plate: its color, or null: figures straight on the wall; ink: theirs
const PLATE = {
  blue: { plate: '#1f3f8f', ink: '#f4f4ef', rim: '#f4f4ef' }, tile: { plate: '#f2f0e8', ink: '#24427e', rim: '#24427e' }, white: { plate: '#f1f0ea', ink: '#1c1d1f', rim: '#8d8d88' }, green: { plate: '#1f5a3c', ink: '#f2f2ec', rim: '#f2f2ec' },
  black: { plate: null, ink: '#191a1c' }, pale: { plate: null, ink: '#f3f1ea' }, brass: { plate: null, ink: '#c9a35a' },
};
const STYLE = { paris: 'blue', luso: 'blue', dutch: 'blue', euro: 'blue', danish: 'blue', nordic: 'white', iberia: 'tile', med: 'tile', japan: 'green', asia: 'blue', tropic: 'white', africa: 'blue', isles: 'white', bali: 'white' };
export const styles = PLATE;
/** How the number is written there. light: how light the wall is (0..1): bare figures stand out against it */
export const styleOf = (climate, light = 0.5, k = 0) => STYLE[climate] || (light > 0.42 ? 'black' : k < 0.3 ? 'brass' : 'pale');
export const NUMBER = { up: 1.66, high: 0.2, bare: 0.17, figure: 0.105, rim: 0.09, off: 0.24, out: 0.03, longest: 5 };      // m: its middle over the doorstep, a plate's height and bare figures', a figure's width, the plate's margin; off: from the door's frame to its middle; out: from the wall

/** What is painted of a number in the map: "12-14" and "12;14" are 12, "221b" is 221B. null: nothing to paint */
export function painted(no) { const m = /^\s*(\d{1,5})(?!\d)\s*(bis|ter|[a-z])?(?![a-z])/i.exec(no ?? ''); return m ? m[1] + (m[2] ? (m[2].length > 1 ? m[2].toLowerCase() : m[2].toUpperCase()) : '') : null; }
/** The app's own city: 5 m of a street a number, the sides odd and even */
export const counted = (q) => String(101 + 2 * Math.floor((Math.abs(q.nx) > Math.abs(q.nz) ? q.a.z + q.c.z : q.a.x + q.c.x) / 10 + 60) + (q.nx + q.nz > 0 ? 1 : 0));

/** The plate of a house: { x, y, z, nx, nz, w, h, text, style } or null */
export function numberOn(b, look, plan, { climate = 'mixed', count = false } = {}) {
  if (b.works || b.far) return null;
  const q = plan.quads.find((p) => p.flags & FLAG.door && p.flags & FLAG.ground && !(p.flags & FLAG.blank) && p.row !== ROW.lobby && p.row !== ROW.industrial); if (!q) return null;
  const text = painted(b.no) || (count ? counted(q) : null); if (!text) return null;
  const l = Math.hypot(q.c.x - q.a.x, q.c.z - q.a.z), tx = (q.c.x - q.a.x) / l, tz = (q.c.z - q.a.z) / l, m = (q.door + 0.5 - q.u0) * q.bay, w = NUMBER.rim + NUMBER.figure * text.length, off = (look.front ? GATE.half + GATE.band : (ROWS[q.row].ledge && ROWS[q.row].trim > 0.9 ? DOOR.half : DOOR.wide) + DOOR.band) + Math.max(NUMBER.off, w / 2 + 0.06);
  // on the one side of the door or the other: where there is wall for it, clear of the next window
  const free = off + w / 2 < q.bay - opening(q.row, q.bay, q.floor).hw, side = [1, -1].map((s) => (pick(b.id, 330) < 0.5 ? s : -s)).find((s) => m + s * off - w / 2 > 0.1 && m + s * off + w / 2 < l - 0.1); if (!free || !side) return null;
  const s = m + side * off, c = look.col, style = styleOf(climate, 0.3 * c.r + 0.59 * c.g + 0.11 * c.b, pick(b.id, 331));
  return { x: q.a.x + tx * s + q.nx * NUMBER.out, y: q.y0 - q.v0 * q.floor + (q.flags & FLAG.stoop ? STOOP_H : 0) + NUMBER.up, z: q.a.z + tz * s + q.nz * NUMBER.out, nx: q.nx, nz: q.nz, w, h: PLATE[style].plate ? NUMBER.high : NUMBER.bare, text, style };
}
