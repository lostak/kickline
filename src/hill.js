// Hills. Above the speed you can push at, holding push tucks you down out of the wind instead, and you go faster. Somewhere
// past 50 km/h the board starts to shake: more so standing up or steering hard, less in a tuck. A slide, or an easier bit of
// hill, settles it; leave it and it throws you. The way down counts as one trick, by how far down it was and how fast.
// Pure: physics.js runs it, render.js shows `s.tuck` and `s.hill.wob`, tests/hill.accuracy.test.js rides it.
import { COFFIN } from './lowdown.js';
export const HILL = {
  from: 8.6,        // m/s to be on one (just over what pushing gives you)
  grade: 0.025,     // m down a meter, at least, to begin
  steep: 0.36,      // m down a meter, at most: past that it is a ramp, not a hill
  over: 5.5,        // m/s: slower than this and that was it
  quiet: 1.6,       // s without getting any lower, likewise
  min: 6,           // m of drop before it is worth anything
  air: 0.0021, wind: 0.004,         // the wind's share of the drag in a tuck and standing, 1/m (× speed²)
  shake: 14.5,      // m/s where the board starts to shake
  grow: 0.055, tuck: 0.4, steer: 0.1,       // 1/s of it for each m/s past that; what a tuck leaves; what full lock adds
  calm: 0.45, slide: 2.2,        // 1/s it goes away under that speed, and in a powerslide
  warn: 0.45,       // of the way to being thrown: say something
};
// down out of the wind? Only on a hill (push is the same button that pushes: at this speed your foot can't keep up anyway)
export const tucks = (s, inp, speed, ny) => !!s.hill && !!inp.push && !inp.ollie && !s.manual && !s.powerslide && speed > HILL.from * (s.pace || 1) && ny > 0.94;
export const windOf = (tuck) => (tuck ? HILL.air : HILL.wind);
export const hillPoints = (drop, top) => Math.min(4000, Math.round((200 + 60 * drop) * Math.max(0.8, Math.min(1.8, top / 12)) / 10) * 10);

// Fast over the brow of a hill (or out of a level crossing into the next block) the street drops away quicker than you can
// fall: then you are in the air, as on the real ones. Looked for a quarter of a second ahead, so that a dip in the road or
// the grain of a map's heights is ridden over: the ground has to stay under your flight all that way, clear of it at the end.
export const CREST = { from: 12, at: [0.08, 0.16, 0.25], clear: 0.2 };
export function crests(world, s, g) {
  if (!s.hill || s.manual || s.powerslide || s.vertAir) return false;
  const v = Math.hypot(s.vel.x, s.vel.z); if (v < CREST.from) return false;
  for (const t of CREST.at) { const y = s.pos.y + s.vel.y * t - 0.5 * g * t * t - (t === CREST.at.at(-1) ? CREST.clear : 0); if (world.height(s.pos.x + s.vel.x * t, s.pos.z + s.vel.z * t) > y) return false; }
  return true;
}

// after every physics step. ev: a `hill` once it is over, { name, drop, top, time, pts }. -> true if the shakes just threw you
export function hillStep(s, inp, dt, ev) {
  const v = Math.hypot(s.vel.x, s.vel.z), y = s.pos.y; let h = s.hill;
  if (s.bail > 0 || s.walk || s.lip || s.tow || s.vertAir || s.wallride) { s.hill = null; return false; }
  if (!h) {
    const g = v > HILL.from && s.grounded && !s.grind ? -s.vel.y / v : 0;
    if (g > HILL.grade && g < HILL.steep) s.hill = { y0: y, low: y, t: 0, top: v, still: 0, wob: 0 };
    return false;
  }
  h.t += dt; h.top = Math.max(h.top, v);
  if (y < h.low - 0.01) { h.low = y; h.still = 0; } else h.still += dt;
  h.drop = h.y0 - h.low;
  if (v < HILL.over || h.still > HILL.quiet || y > h.low + 2.6) {
    if (h.drop >= HILL.min) ev.push({ type: 'hill', name: 'Hill Bomb', drop: h.drop, top: h.top, time: h.t, pts: hillPoints(h.drop, h.top) });
    s.hill = null; return false;
  }
  if (!s.grounded || s.grind) return false;                 // (nothing shakes in the air, or on a rail)
  const past = v - HILL.shake;
  h.wob = Math.max(0, h.wob + (s.powerslide ? -HILL.slide : past > 0 && h.still < 0.3 ? past * HILL.grow * (s.coffin ? COFFIN.shake : s.tuck ? HILL.tuck : 1) + Math.abs(inp.steer || 0) * HILL.steer * Math.min(3, past) : -HILL.calm) * dt);
  return h.wob >= 1;
}
