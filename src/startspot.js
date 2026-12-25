// Where you start in a real park: flat ground with room to roll, looking at something to skate. The layout's own start
// (the west end, facing east) is kept when it is good. When a wall, the back of a ramp or a building is in the way,
// the park is searched for a better one. Pure: tests/start.accuracy.test.js runs it over every featured park.
const STEP = 0.5, FAR = 24;
export const ROOM = 7;                          // metres you can roll before anything stands in your way

// What lies ahead from (x, z) going the way yaw looks: { clear, meets }: metres until the ground stops being
// rideable flat for a board's width either side, and whether what's there is something to skate ('up' a ramp, 'down' a bowl, 'wall').
export function lookAhead(world, x, z, yaw, far = FAR) {
  const ux = Math.sin(yaw), uz = Math.cos(yaw), last = [-0.6, 0, 0.6].map((k) => world.height(x + uz * k, z - ux * k));
  for (let t = STEP; t <= far; t += STEP) for (let i = 0; i < 3; i++) {
    const k = (i - 1) * 0.6, h = world.height(x + ux * t + uz * k, z + uz * t - ux * k), d = h - last[i]; last[i] = h;
    if (Math.abs(d) > 0.16) return { clear: t - STEP, meets: d > 0.75 ? 'wall' : d > 0 ? 'up' : 'down' };
  }
  return { clear: far, meets: null };
}
// room for you and the camera behind you: flat close by, nothing taller than you within a few metres
export function hasRoom(world, x, z, yaw) {
  const h = world.height(x, z), ux = Math.sin(yaw), uz = Math.cos(yaw);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; if (Math.abs(world.height(x + Math.sin(a), z + Math.cos(a)) - h) > 0.18) return false; if (world.height(x + 2.2 * Math.sin(a), z + 2.2 * Math.cos(a)) - h > 1) return false; }
  for (const t of [2, 3.2, 4.4]) if (world.height(x - ux * t, z - uz * t) - h > 1.2) return false;
  return true;
}
export const goodStart = (world, s) => hasRoom(world, s.x, s.z, s.yaw) && lookAhead(world, s.x, s.z, s.yaw, ROOM).clear >= ROOM;

// start: the layout's own; bounds [x0, x1, z0, z1]; center [x, z]; inside(x, z): on the park's ground
export function findStart(world, start, { bounds, center, inside = () => true } = {}) {
  if (goodStart(world, start)) return start;
  const [x0, x1, z0, z1] = bounds, nx = Math.min(9, Math.max(3, Math.round((x1 - x0) / 5))), nz = Math.min(7, Math.max(3, Math.round((z1 - z0) / 5)));
  let best = null, top = -Infinity;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = x0 + ((i + 0.5) * (x1 - x0)) / nx, z = z0 + ((j + 0.5) * (z1 - z0)) / nz; if (!inside(x, z)) continue;
    const toX = center[0] - x, toZ = center[1] - z, far = Math.hypot(toX, toZ) || 1;
    for (let k = 0; k < 8; k++) {
      const yaw = (k * Math.PI) / 4; if (!hasRoom(world, x, z, yaw)) continue;
      const { clear, meets } = lookAhead(world, x, z, yaw);
      // far enough to push off, something to skate at the end of it, the park in front of you
      const score = Math.min(clear, 12) + (clear >= ROOM && meets && meets !== 'wall' ? 4 : 0) + (3 * (toX * Math.sin(yaw) + toZ * Math.cos(yaw))) / far - 0.04 * Math.hypot(x - start.x, z - start.z) - (meets === 'wall' && clear < ROOM ? 6 : 0);
      if (score > top) { top = score; best = { x, z, yaw, speed: start.speed || 2 }; }
    }
  }
  return best && top > Math.min(lookAhead(world, start.x, start.z, start.yaw).clear, 12) - 3 ? best : start;
}
