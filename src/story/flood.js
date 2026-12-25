// The numbers of the river when it comes (river.js draws it): how its front comes on in a mission that has a `flood`,
// how deep it is behind that, how far up the banks it reaches and how loud it is from where you are. Pure (tests/highwater.accuracy.test.js).
/** Behind the front it takes `rise` m to come up to its full depth, steep at first; `step`: m between its rows, `cols` points across */
export const BORE = { rise: 16, step: 3, cols: 7 };
/** Where the front is dt seconds on, with you at z: it comes at v m/s, and faster (RUSH times) while it is more than `near` m behind you, so you always hear it */
export const RUSH = 1.6;
export const floodOn = (flood, front, z, dt) => front + flood.v * (z - front > flood.near ? RUSH : 1) * dt;
/** How deep it is at z with the front at `front` and `level` m behind it */
export const depthAt = (z, front, level) => (z >= front ? 0 : level * Math.sqrt(Math.min(1, (front - z) / BORE.rise)));
/** How far from the middle of the river (world.js wash) water that deep reaches up its banks */
export function reach(w, deep) { const h = Math.max(0, deep); return w.half + (h < w.rise ? Math.sqrt(w.R * w.R - (w.R - h) ** 2) : w.foot + (h - w.rise) / w.tan); }
/** How loud the front is from d m away, 0 to 1 */
export const roarAt = (d) => Math.max(0, Math.min(1, 1.15 - Math.max(0, d) / 90));
