// Where you land when you tap a point on the map: the nearest place to it that you can stand on. Never inside
// a building or a parked car, in the water, on a wall or half over a ledge. Pure (tests/teleport.accuracy.test.js).
export const REACH = 45;             // m from the tap that it looks for room
const TALL = 0.5;                    // m: a mapped solid higher than this is a wall, not something to stand on
export const BACK = 6;                // m behind you the chase camera needs
const RING = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]);
const inPoly = (f, x, z) => {
  if (x < f.bx0 || x > f.bx1 || z < f.bz0 || z > f.bz1) return false;
  let ins = false; const p = f.pts;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i].z > z) !== (p[j].z > z) && x < ((p[j].x - p[i].x) * (z - p[i].z)) / (p[j].z - p[i].z) + p[i].x) ins = !ins;
  return ins;
};
// buildings, cars, poles, bridge piers: solids with an outline
const walled = (world, x, z) => world.cellAt(x, z).pos.some((f) => f.type === 'poly' && f.h > TALL && inPoly(f, x, z));

// on the map at all: `pad` m inside its edge (a circle round a real park, a square for the city)
export function onMap(world, x, z, pad = 0) {
  const r = world.size - pad;
  return world.round ? Math.hypot(x, z) <= r : Math.abs(x) <= r && Math.abs(z) <= r;
}
// room to stand at (x, z)?
export function roomAt(world, x, z) {
  if (!onMap(world, x, z, 6) || walled(world, x, z)) return false;
  if (world.water && world.water(x, z) > -1) return false;
  for (const r of [0.3, 0.6]) for (const [c, s] of RING) if (walled(world, x + c * r, z + s * r)) return false;
  // an even slope is fine; a step, a lip or a steep wall is not
  const h = world.height(x, z);
  for (let i = 0; i < 4; i++) {
    const [c, s] = RING[i], a = world.height(x + c * 0.6, z + s * 0.6), b = world.height(x - c * 0.6, z - s * 0.6);
    if (Math.abs(a - b) > 0.6 || Math.abs(a + b - 2 * h) > 0.12) return false;
  }
  return true;
}
// how far you could roll that way before a wall or a drop, up to `far` m
function clear(world, x, z, yaw, far = 12) {
  const dx = Math.sin(yaw), dz = Math.cos(yaw); let h = world.height(x, z);
  for (let d = 0.75; d <= far; d += 0.75) { const q = world.height(x + dx * d, z + dz * d); if (Math.abs(q - h) > 0.8 || !onMap(world, x + dx * d, z + dz * d, 2)) return d; h = q; }
  return far;
}
// how much room the camera has behind you, up to `far` m: a wall there puts it up on the roof, looking straight down
function behind(world, x, z, yaw, far = BACK) {
  const dx = Math.sin(yaw), dz = Math.cos(yaw), h = world.height(x, z);
  for (let d = 0.75; d <= far; d += 0.75) for (const w of [0, 0.7, -0.7]) if (world.height(x - dx * d + dz * w, z - dz * d - dx * w) > h + 0.5 + d * 0.15) return d;
  return far;
}
// The way to face: as you were if there's room ahead and for the camera behind, else the nearest way round that has it.
export function facing(world, x, z, yaw = 0) {
  let best = yaw, most = -1;
  for (const k of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8]) {
    const y = yaw + k * Math.PI / 8, c = clear(world, x, z, y), b = behind(world, x, z, y);
    if (c >= 12 && b >= BACK) return y;
    if (c + 2 * b > most) { most = c + 2 * b; best = y; }
  }
  return best;
}
// -> { x, z, yaw } nearest to the tapped point, or null when there's no room anywhere near.
// avoid: [{ x, z, r }] things that move (cars); ok(x, z): another rule a place has to meet (story mode)
export function landing(world, x, z, { yaw = 0, avoid = [], ok = null, reach = REACH } = {}) {
  const fine = (a, b) => (!ok || ok(a, b)) && !avoid.some((q) => Math.hypot(q.x - a, q.z - b) < q.r) && roomAt(world, a, b);
  for (let r = 0; r <= reach; r += r < 6 ? 0.5 : 1) {
    const n = r ? Math.max(8, Math.ceil(2 * Math.PI * r)) : 1;
    for (let i = 0; i < n; i++) { const t = (i / n) * 2 * Math.PI, a = x + Math.cos(t) * r, b = z + Math.sin(t) * r; if (fine(a, b)) return { x: a, z: b, yaw: facing(world, a, b, yaw) }; }
  }
  return null;
}
