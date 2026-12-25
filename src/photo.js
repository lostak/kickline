// Photo mode for the Locker: pose your skater, pick the light, orbit the camera and save a shot.
// Pure parts here (poses, lights, orbit limits, output size, the stamp), tested for accuracy;
// garage.js does the drawing.
import { ROOM, PLINTH } from './room.js';

// Poses drive the same skater state the game uses, so a pose looks exactly like the trick in play.
// air: metres above the plinth; flip: how far through the flip (0..1); grab / manual: trick names.
export const POSES = [
  { id: 'stand', name: 'Stand', crouch: 0.06 },
  { id: 'ollie', name: 'Ollie', air: 0.62, crouch: 0.32 },
  { id: 'kickflip', name: 'Kickflip', air: 0.58, flip: 0.42, anim: { roll: 1 } },
  { id: 'tre', name: 'Tre flip', air: 0.6, flip: 0.55, anim: { roll: 1, yaw: 1 } },
  { id: 'indy', name: 'Indy', air: 0.7, grab: 'Indy' },
  { id: 'method', name: 'Method', air: 0.72, grab: 'Method' },
  { id: 'christ', name: 'Christ air', air: 0.75, grab: 'Christ Air' },
  { id: 'manual', name: 'Manual', manual: 'Manual' },
  { id: 'nose', name: 'Nose manual', manual: 'Nose Manual' },
  { id: 'casper', name: 'Casper', manual: 'Casper' },
  { id: 'hand', name: 'Handstand', manual: 'Handstand' },
  { id: 'slide', name: 'Powerslide', slide: true, crouch: 0.2 },
];
export const poseById = (id) => POSES.find((p) => p.id === id) || POSES[0];

// Light rigs. 'shop' is the Locker's own light (garage.js builds the room with it).
// Each: exposure, hemisphere [sky, intensity], wall washes (x their base), key [colour, intensity, position],
// turntable spot [colour, intensity], two rim lights [colour, intensity], background colour.
export const LIGHTS = [
  { id: 'shop', name: 'Shop', exp: 1.1, hemi: ['#a9b8ff', 0.45], wash: 1, key: ['#fff1dc', 1.6, [2.5, 6, 4]], spot: ['#ffe7c2', 28], rim: ['#c8ff2e', 3.5], rim2: ['#ff4fa8', 2.4], bg: '#0b0d18' },
  { id: 'golden', name: 'Golden hour', exp: 1.18, hemi: ['#ffcf9a', 0.32], wash: 0.3, key: ['#ffb45e', 2.8, [6, 2.4, 3]], spot: ['#ffc98a', 14], rim: ['#ff8a3d', 6], rim2: ['#ffd38a', 3.5], bg: '#1a0f08' },
  { id: 'neon', name: 'Neon', exp: 1.15, hemi: ['#6a5cff', 0.5], wash: 0.18, key: ['#b9a8ff', 1.1, [-3, 6, 3]], spot: ['#ff5fb4', 46], rim: ['#21e6ff', 14], rim2: ['#ff2fd0', 12], bg: '#07051a' },
  { id: 'studio', name: 'Studio', exp: 1.02, hemi: ['#ffffff', 0.85], wash: 1.25, key: ['#ffffff', 2.3, [3, 7, 5]], spot: ['#ffffff', 32], rim: ['#ffffff', 2], rim2: ['#ffffff', 2], bg: '#111114' },
];
export const lightById = (id) => LIGHTS.find((l) => l.id === id) || LIGHTS[0];

// The orbit camera looks at the skater; it never leaves the room or dips under the floor.
export const TARGET = [PLINTH.x, 1.0, PLINTH.z];
// the point the camera looks at for a pose: the skater's middle, raised with the air
export const targetFor = (pose) => [PLINTH.x, PLINTH.h + 0.85 + ((pose && pose.air) || 0) * 0.9, PLINTH.z];
// distance that fits the skater (about 2 m tall, 1.3 m wide with the board) in the view, with margin
export function fitDist(vfov, aspect, h = 2.0 + 0.4, w = 1.3, margin = 1.2) {
  const t = Math.tan((vfov * Math.PI) / 360);
  return Math.max(h / 2 / t, w / 2 / (t * aspect)) * margin;
}
export const ORBIT = { minDist: 1.1, maxDist: 5.6, minPitch: -0.12, maxPitch: 1.2, wall: 0.25 };
export function orbitPos(o, t = TARGET) {
  const c = Math.cos(o.pitch);
  return [t[0] + Math.sin(o.yaw) * c * o.dist, t[1] + Math.sin(o.pitch) * o.dist, t[2] + Math.cos(o.yaw) * c * o.dist];
}
// largest distance along this direction that keeps the camera inside the room (walls, ceiling, floor)
export function roomReach(yaw, pitch, t = TARGET) {
  const c = Math.cos(pitch), d = [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c], w = ORBIT.wall;
  let best = Infinity;
  const lim = [[-ROOM.x + w, ROOM.x - w], [0.15, ROOM.h - w], [-ROOM.z + w, ROOM.z - w]];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-6) continue;
    const edge = d[i] > 0 ? lim[i][1] : lim[i][0];
    best = Math.min(best, (edge - t[i]) / d[i]);
  }
  return Math.max(0, best);
}
export function clampOrbit(o, t = TARGET) {
  const pitch = Math.max(ORBIT.minPitch, Math.min(ORBIT.maxPitch, o.pitch));
  const yaw = Math.atan2(Math.sin(o.yaw), Math.cos(o.yaw));
  const dist = Math.max(ORBIT.minDist, Math.min(ORBIT.maxDist, roomReach(yaw, pitch, t), o.dist));
  return { yaw, pitch, dist };
}
// orbit that matches a camera position (entering photo mode keeps the view you had)
export function orbitFrom(pos, t = TARGET) {
  const dx = pos[0] - t[0], dy = pos[1] - t[1], dz = pos[2] - t[2], dist = Math.hypot(dx, dy, dz) || 1;
  return clampOrbit({ yaw: Math.atan2(dx, dz), pitch: Math.asin(dy / dist), dist }, t);
}

// The part of the screen the photo frames: above the photo bar (portrait / desktop), or beside it when
// a short landscape screen puts the bar down the right side.
export function photoFree(W, H, bar) {
  if (!bar || !bar.width || !bar.height) return { x: 0, y: 0, w: W, h: H, W, H };
  if (bar.height > H * 0.6) return { x: 0, y: 0, w: Math.max(160, bar.left - 4), h: H, W, H };
  return { x: 0, y: 0, w: W, h: Math.max(120, bar.top - 4), W, H };
}
// Output size: the long edge at `max` px (sharper than the screen), aspect kept, never below the screen.
export function snapSize(w, h, max = 2560) {
  w = Math.max(1, w); h = Math.max(1, h);
  const k = Math.max(1, max / Math.max(w, h));
  return { w: Math.round(w * k), h: Math.round(h * k), k };
}
// The camera for the shot: what you see in the free part of the screen, without the HUD offset.
export function shotFov(fov, freeH, H) { return (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * (freeH / H)) * 180) / Math.PI; }

// The stamp in the corner of every photo: wordmark, name, level · title.
export function stampLayout(w, h) {
  const u = Math.round(Math.min(w, h) * 0.034);
  return { pad: Math.round(u * 1.1), big: Math.round(u * 1.25), small: Math.round(u * 0.72), x: Math.round(u * 1.1), y: h - Math.round(u * 1.1) };
}
export function stampLines(who) {
  const name = who && who.name ? String(who.name).slice(0, 24) : '';
  const lv = who && who.level ? `Lv ${who.level}${who.title ? ` · ${who.title}` : ''}` : '';
  return { mark: 'KICKLINE', line: [name, lv].filter(Boolean).join('  ·  ') };
}
export const photoName = (now = new Date()) => `kickline-${now.toISOString().slice(0, 19).replace(/[-:T]/g, '').replace(/^(\d{8})/, '$1-')}.jpg`;
