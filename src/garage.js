// The Locker: a walk-around 3D shop where your gear actually hangs on the walls (Bradley, Dec 18 2026:
// "be able to customize in an actual like garage ... triple a game on a website").
// Decks on the back wall, wheels and shoes on the right, hoodies, pants and hats on the left, the
// trophy case by the roller door and your skater on a turntable in the middle. On a computer you walk
// it (WASD, drag to look, click anything). On a phone (Bradley, Dec 18 2026: build it for the input and
// screen that work best) it's a showcase: the camera frames one wall at a time, a flick goes to the next
// wall, dragging spins your skater, and a tap tries anything on. Unlocked gear is equipped at once;
// locked gear is previewed on your skater and tells you how to earn it. Same gear, same actions.
// The layout, camera framing and walking rules are pure (tested in node); the Garage class draws.
import { msg, said } from './controls.js';
import * as THREE from '../vendor/three.module.min.js';
import './cloth.js';
import { buildSkater } from './render.js';
import { fuse } from './fuse.js';
import { createSkater } from './physics.js';
import { GEAR, SLOTS, BODY, SELF, ACHIEVEMENTS, gearById, PRESET_N } from './progress.js';
import { POSES, poseById, LIGHTS, lightById, targetFor, fitDist, orbitPos, clampOrbit, orbitFrom, snapSize, shotFov, photoFree, stampLayout, stampLines, photoName } from './photo.js';

// ---------------- room + layout (pure) ----------------
import { ownDeck } from './owndeck.js';
import { ROOM, PLINTH, EYE } from './room.js';
export { ROOM, PLINTH, EYE };
// each wall: the direction its face points into the room, and the "along" axis seen from inside
const WALLS = {
  back: { n: [0, 0, 1], at: (u, y) => [u, y, -ROOM.z + 0.06] },
  right: { n: [-1, 0, 0], at: (u, y) => [ROOM.x - 0.06, y, u] },
  left: { n: [1, 0, 0], at: (u, y) => [-ROOM.x + 0.06, y, -u] },
  front: { n: [0, 0, -1], at: (u, y) => [-u, y, ROOM.z - 0.06] },
};
// stations: which wall, where along it, grid (cols x rows), spacing and the item size used for framing
export const STATIONS = [
  { id: 'skater', name: 'Skater' },
  { id: 'you', name: 'You' },                                  // face to face: skin, haircut, hair colour
  { id: 'deck', name: 'Decks', wall: 'back', u: 0, y: 1.85, cols: 0, rows: 3, du: 0.36, dy: 1.0, size: [0.21, 0.8] },
  { id: 'wheels', name: 'Wheels', wall: 'right', u: -2.4, y: 1.75, cols: 3, rows: 0, du: 0.42, dy: 0.42, size: [0.24, 0.24] },
  { id: 'shoes', name: 'Shoes', wall: 'right', u: 2.3, y: 1.25, cols: 3, rows: 0, du: 0.5, dy: 0.55, size: [0.36, 0.14] },
  { id: 'hoodie', name: 'Hoodies', wall: 'left', u: -2.2, y: 1.65, cols: 6, rows: 0, du: 0.7, dy: 1.05, size: [0.7, 0.8] },
  { id: 'pants', name: 'Pants', wall: 'left', u: 2.5, y: 1.0, cols: 0, rows: 1, du: 0.46, dy: 0.5, size: [0.38, 0.14] },
  { id: 'hat', name: 'Hats', wall: 'left', u: 2.5, y: 2.15, cols: 0, rows: 1, du: 0.42, dy: 0.5, size: [0.3, 0.26] },
  { id: 'trophy', name: 'Trophies', wall: 'front', u: -3.3, y: 1.65, cols: 14, rows: 0, du: 0.316, dy: 0.46, size: [0.22, 0.34] },
];
export const stationById = (id) => STATIONS.find((s) => s.id === id);

// every gear item and every achievement trophy gets a spot on its wall.
// returns [{ kind: 'gear'|'trophy', id, station, pos: [x,y,z], n: [nx,0,nz] }]
export function layout(gear = GEAR, achs = ACHIEVEMENTS) {
  const out = [];
  for (const st of STATIONS) {
    if (!st.wall) continue;
    const items = st.id === 'trophy' ? achs.map((a) => ({ kind: 'trophy', id: a.id })) : gear.filter((g) => g.slot === st.id).map((g) => ({ kind: 'gear', id: g.id }));
    const n = items.length; if (!n) continue;
    const cols = st.cols || Math.ceil(n / (st.rows || 1));
    const rows = Math.ceil(n / cols);
    const W = WALLS[st.wall];
    items.forEach((it, i) => {
      const c = i % cols, r = Math.floor(i / cols);
      // rows fill from the top; a short last row is centred
      const inRow = r === rows - 1 ? n - r * cols : cols;
      const u = st.u + (c - (inRow - 1) / 2) * st.du;
      const y = st.y + ((rows - 1) / 2 - r) * st.dy;
      out.push({ ...it, station: st.id, pos: W.at(u, y), n: W.n });
    });
  }
  return out;
}

// the box a station's items cover (item size included), for framing the camera
export function stationBox(stId, lay) {
  const st = stationById(stId);
  const its = lay.filter((l) => l.station === stId);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  const [w, h] = st.size;
  for (const it of its) {
    const side = it.n[0] !== 0 ? [0, 0, 1] : [1, 0, 0];   // along the wall
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const p = [it.pos[0] + side[0] * sx * w / 2, it.pos[1] + sy * h / 2, it.pos[2] + side[2] * sx * w / 2];
      for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); }
    }
  }
  return { min, max, n: its.length ? its[0].n : [0, 0, 1] };
}

// Where the camera stands to show a whole station in the part of the screen the HUD leaves free.
// view = { aspect: free width / free height, vfov: the camera's vertical fov (deg), frac: free height /
// screen height }. The view is centred on the free area (Garage.resize). Returns { pos, look }.
export function fitView(box, view, margin = 1.12) {
  const c = [0, 1, 2].map((k) => (box.min[k] + box.max[k]) / 2);
  const along = box.n[0] !== 0 ? (box.max[2] - box.min[2]) : (box.max[0] - box.min[0]);
  const halfW = along / 2, halfH = (box.max[1] - box.min[1]) / 2;
  const t = Math.tan((view.vfov * Math.PI / 180) / 2) * (view.frac || 1);
  let d = Math.max(halfH / t, halfW / (t * view.aspect)) * margin + 0.08;
  d = Math.max(1.4, d);
  const pos = [c[0] + box.n[0] * d, c[1], c[2] + box.n[2] * d];
  const cl = clampWalk(pos[0], pos[2], 0.25);
  return { pos: [cl.x, Math.min(3.2, Math.max(0.9, pos[1])), cl.z], look: c, dist: d };
}
export const SKATER_VIEW = (view) => {
  // the skater and the turntable (2.6 m wide, 2.1 m tall) from the front-right three-quarter, a little
  // above: the diagonal leaves room to step back far enough even on a tall phone screen
  const t = Math.tan((view.vfov * Math.PI / 180) / 2) * (view.frac || 1);
  const dir = [0.5, 0.866];
  const room = Math.min((ROOM.z - 0.35 - PLINTH.z) / dir[1], (ROOM.x - 0.35 - PLINTH.x) / dir[0]);
  const d = Math.min(room, Math.max(3.3, 1.2 / t, 1.5 / (t * view.aspect)));
  return { pos: [PLINTH.x + dir[0] * d, 1.55, PLINTH.z + dir[1] * d], look: [PLINTH.x, 0.95, PLINTH.z], dist: d };
};

// face to face with your skater: head and shoulders in the part of the screen the HUD leaves free
export const YOU_VIEW = (view) => {
  const t = Math.tan((view.vfov * Math.PI / 180) / 2) * (view.frac || 1), y = PLINTH.h + 1.6, dir = [0.42, 0.907];
  const d = Math.max(0.8, 0.31 / t, 0.3 / (t * view.aspect));
  return { pos: [PLINTH.x + dir[0] * d, y + 0.04, PLINTH.z + dir[1] * d], look: [PLINTH.x, y - 0.03, PLINTH.z], dist: d };
};

// is the skater in the way between the camera and what it looks at? (then the skater fades out)
export function skaterBlocks(cam, look) {
  const ax = look[0] - cam[0], az = look[2] - cam[2], L2 = ax * ax + az * az;
  if (L2 < 1e-6) return false;
  const u = ((PLINTH.x - cam[0]) * ax + (PLINTH.z - cam[2]) * az) / L2;
  if (u <= 0 || u >= 1) return false;
  const px = cam[0] + ax * u - PLINTH.x, pz = cam[2] + az * u - PLINTH.z;
  return Math.hypot(px, pz) < 0.75;
}

// walking: inside the walls and never through the turntable
export function clampWalk(x, z, pad = 0.4) {
  x = Math.max(-ROOM.x + pad, Math.min(ROOM.x - pad, x));
  z = Math.max(-ROOM.z + pad, Math.min(ROOM.z - pad, z));
  const dx = x - PLINTH.x, dz = z - PLINTH.z, d = Math.hypot(dx, dz), R = PLINTH.r + 0.35;
  if (d < R) { const k = d > 1e-6 ? R / d : 0; if (k) { x = PLINTH.x + dx * k; z = PLINTH.z + dz * k; } else z = PLINTH.z + R; }
  return { x, z };
}

// what a locked item needs, with live numbers (prog = Progress from progress.js)
export function lockInfo(g, prog) {
  if (!g) return null;
  if (prog.unlocked(g)) return { locked: false, text: 'Unlocked' };
  if (g.unlock.level) {
    const L = prog.level.level;
    return { locked: true, text: `Reach level ${g.unlock.level}`, sub: `You are level ${L}`, pct: Math.min(1, L / g.unlock.level) };
  }
  const a = ACHIEVEMENTS.find((x) => x.id === g.unlock.ach);
  if (!a) return { locked: true, text: 'Locked' };
  const v = Math.min(a.goal, prog.stat(a.stat));
  return { locked: true, text: `Achievement: ${a.name}`, sub: `${said(a.desc)} ${fmtN(v)} / ${fmtN(a.goal)}`, pct: v / a.goal };
}
const fmtN = (v) => (v >= 1000 ? Math.round(v).toLocaleString('en-US') : String(Math.round(v * 10) / 10));

// ---------------- textures (browser only) ----------------
function tex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
function noiseFill(g, w, h, base, n, a) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) { const v = r() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${a * r()})`; const s = 1 + r() * 3; g.fillRect(r() * w, r() * h, s, s); }
}
const floorTex = () => tex(512, 512, (g, w, h) => {
  noiseFill(g, w, h, '#77767a', 9000, 0.09);
  // trowel swirls + saw-cut joints every 2.5 m (the texture repeats every 2.5 m)
  g.strokeStyle = 'rgba(255,255,255,0.035)'; g.lineWidth = 18;
  for (let i = 0; i < 14; i++) { g.beginPath(); g.arc((i * 97) % w, (i * 173) % h, 60 + (i * 31) % 90, 0, Math.PI * 1.3); g.stroke(); }
  g.fillStyle = 'rgba(20,20,24,0.55)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h);
}, [5.6, 4]);
const brickTex = () => tex(512, 512, (g, w, h) => {
  g.fillStyle = '#3b3436'; g.fillRect(0, 0, w, h);
  const bw = 64, bh = 24;
  let seed = 3; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < h; y += bh) for (let x = -((y / bh) % 2) * bw / 2; x < w; x += bw) {
    const l = 30 + r() * 14, hue = 8 + r() * 14;
    g.fillStyle = `hsl(${hue},${22 + r() * 12}%,${l}%)`; g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
    g.fillStyle = `rgba(0,0,0,${r() * 0.25})`; g.fillRect(x + 2, y + bh - 7, bw - 4, 5);
  }
  // dark paint wash so the decks pop
  g.fillStyle = 'rgba(14,16,30,0.45)'; g.fillRect(0, 0, w, h);
}, [6, 2.2]);
const panelTex = () => tex(256, 256, (g, w, h) => {
  noiseFill(g, w, h, '#23283f', 2500, 0.05);
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, w, 4); g.fillRect(0, 0, 4, h);
}, [6, 2]);
const pegTex = () => tex(256, 256, (g, w, h) => {
  noiseFill(g, w, h, '#b48f62', 2000, 0.06);
  g.fillStyle = 'rgba(40,24,10,0.8)';
  for (let y = 16; y < h; y += 32) for (let x = 16; x < w; x += 32) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
}, [2, 2]);
// neon sign: original lettering, drawn once
function neonTex(text, sub, color, color2) {
  return tex(1024, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.font = '800 132px "Chakra Petch", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = color; g.shadowBlur = 34; g.strokeStyle = color; g.lineWidth = 9; g.strokeText(text, w / 2, h * 0.42);
    g.shadowBlur = 12; g.lineWidth = 3; g.strokeStyle = '#ffffff'; g.strokeText(text, w / 2, h * 0.42);
    g.font = '700 46px Manrope, sans-serif'; g.shadowColor = color2; g.shadowBlur = 20; g.fillStyle = color2; g.fillText(sub, w / 2, h * 0.84);
  });
}
// your own deck (owndeck.js), or the place where it will hang
function ownArt() {
  if (ownDeck().design) { const t = new THREE.CanvasTexture(ownDeck().canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
  return tex(128, 512, (g, w, h) => { g.fillStyle = '#20243f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c8ff2e'; g.lineWidth = 5; g.setLineDash([16, 12]); g.beginPath(); g.roundRect(9, 9, w - 18, h - 18, w / 2 - 9); g.stroke(); g.fillStyle = '#c8ff2e'; g.fillRect(w / 2 - 24, h * 0.36 - 5, 48, 10); g.fillRect(w / 2 - 5, h * 0.36 - 24, 10, 48); g.translate(w / 2, h * 0.64); g.rotate(-Math.PI / 2); g.font = '800 30px "Chakra Petch", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('YOUR OWN', 0, 0); });
}
// deck bottoms: Kickline's own graphics, one canvas per deck
function deckArt(gr, locked) {
  if (gr.id === 'deck-own') return ownArt();
  return tex(128, 512, (g, w, h) => {
    const c = gr.color;
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, c); grd.addColorStop(1, shade(c, -0.35));
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    const p = gr.pattern || (gr.holo ? 'holo' : '');
    if (p === 'checker') { g.fillStyle = '#1b1b20'; for (let y = 0; y < h; y += 32) for (let x = ((y / 32) % 2) * 32; x < w; x += 64) g.fillRect(x, y, 32, 32); }
    if (p === 'stripes') { g.fillStyle = 'rgba(20,20,26,0.75)'; for (let i = -h; i < h; i += 56) { g.save(); g.translate(w / 2, h / 2 + i); g.rotate(-0.5); g.fillRect(-w, -9, w * 2, 18); g.restore(); } }
    if (p === 'flame') {
      for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#ffd84d' : '#ff3d1a'; g.beginPath(); const x = (i * 17) % w; g.moveTo(x - 30, h); g.quadraticCurveTo(x + 10, h * 0.55, x - 6 + (i % 3) * 14, h * (0.28 + (i % 4) * 0.07)); g.quadraticCurveTo(x + 30, h * 0.7, x + 34, h); g.fill(); }
    }
    if (p === 'globe') { g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 3; g.beginPath(); g.arc(w / 2, h / 2, 50, 0, 7); g.stroke(); for (const k of [0.4, 0.75]) { g.beginPath(); g.ellipse(w / 2, h / 2, 50 * k, 50, 0, 0, 7); g.stroke(); } for (const y of [-25, 0, 25]) { g.beginPath(); g.moveTo(w / 2 - 50, h / 2 + y); g.lineTo(w / 2 + 50, h / 2 + y); g.stroke(); } }
    if (p === 'stars') { let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); g.fillStyle = '#fff6c2'; for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, z = r() * 2.4 + 0.6; g.fillRect(x, y, z, z); } star(g, w / 2, h * 0.3, 22, '#ffe14d'); }
    if (p === 'holo') { const hg = g.createLinearGradient(0, 0, w, h); for (let i = 0; i <= 6; i++) hg.addColorStop(i / 6, `hsla(${i * 60},90%,70%,0.55)`); g.fillStyle = hg; g.fillRect(0, 0, w, h); }
    // the Kickline slash mark and wordmark
    g.save(); g.translate(w / 2, h * 0.62); g.rotate(-0.35);
    g.fillStyle = 'rgba(255,255,255,0.88)'; g.fillRect(-48, -7, 96, 14); g.fillStyle = 'rgba(15,15,20,0.85)'; g.fillRect(-30, 9, 60, 7); g.restore();
    g.save(); g.translate(w * 0.5, h * 0.86); g.rotate(-Math.PI / 2); g.font = '800 26px "Chakra Petch", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = luma(c) > 0.6 ? '#111' : '#fff'; g.fillText('KICKLINE', 0, 0); g.restore();
    if (locked) {
      g.fillStyle = 'rgba(8,9,16,0.5)'; g.fillRect(0, 0, w, h);
      padlock(g, w / 2, h * 0.42, 1.3);
    }
  });
}
function star(g, x, y, r, col) { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); }
function padlock(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.strokeStyle = '#d9dbe6'; g.lineWidth = 6; g.beginPath(); g.arc(0, -10, 13, Math.PI, 0); g.stroke();
  g.fillStyle = '#d9dbe6'; g.fillRect(-19, -10, 38, 30); g.fillStyle = '#20222e'; g.fillRect(-3, -2, 6, 12); g.restore();
}
function shade(hex, k) { const c = new THREE.Color(hex); const hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l * (1 + k)))); return '#' + c.getHexString(); }
function luma(hex) { const c = new THREE.Color(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; }

// ---------------- geometry ----------------
function merge(parts) {
  // parts: [geometry] -> one BufferGeometry (positions, normals, uvs)
  const geos = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const n = geos.reduce((s, g) => s + g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}
function deckGeo() {
  const w = 0.21, L = 0.8, r = w / 2, s = new THREE.Shape();
  s.moveTo(-r, -L / 2 + r); s.lineTo(-r, L / 2 - r); s.absarc(0, L / 2 - r, r, Math.PI, 0, true); s.lineTo(r, -L / 2 + r); s.absarc(0, -L / 2 + r, r, 0, Math.PI, true);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.004, bevelSegments: 2, curveSegments: 14 });
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + r) / w, (p.getY(i) + L / 2) / L);
  g.translate(0, 0, -0.006);
  return g;
}
const hoodieGeo = () => {
  const body = new THREE.CapsuleGeometry(0.17, 0.34, 4, 10); body.scale(1.3, 1, 0.42);
  const sl = (side) => { const a = new THREE.CapsuleGeometry(0.055, 0.42, 3, 8); a.rotateZ(side * 0.32); a.translate(side * 0.25, -0.06, 0); return a; };
  const hood = new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2); hood.scale(1, 0.8, 0.8); hood.translate(0, 0.26, -0.02);
  const pocket = new THREE.BoxGeometry(0.22, 0.09, 0.02); pocket.translate(0, -0.14, 0.075);
  return merge([body, sl(-1), sl(1), hood, pocket]);
};
const hangerGeo = () => { const t = new THREE.TorusGeometry(0.018, 0.004, 5, 10, Math.PI * 1.4); t.translate(0, 0.43, 0); const bar = new THREE.CylinderGeometry(0.004, 0.004, 0.42, 5).rotateZ(Math.PI / 2); bar.translate(0, 0.38, 0); return merge([t, bar]); };
const pantsGeo = () => { const a = new THREE.BoxGeometry(0.38, 0.035, 0.3); const b = a.clone(); b.translate(0, 0.036, 0.01); const c2 = new THREE.BoxGeometry(0.36, 0.035, 0.28); c2.translate(0, 0.072, 0); return merge([a, b, c2]); };
const shoeGeo = () => {
  const one = (x) => { const u = new THREE.CapsuleGeometry(0.05, 0.17, 4, 10).rotateX(Math.PI / 2); u.scale(1.05, 0.75, 1); u.translate(x, 0.05, 0); return u; };
  return merge([one(-0.065), one(0.065)]);
};
const soleGeo = () => {
  const one = (x) => { const u = new THREE.CapsuleGeometry(0.054, 0.17, 4, 10).rotateX(Math.PI / 2); u.scale(1.05, 0.22, 1.02); u.translate(x, 0.012, 0); return u; };
  return merge([one(-0.065), one(0.065)]);
};
const wheelGeo = () => {
  const pts = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI; pts.push(new THREE.Vector2(0.018 + 0.03 * Math.sin(a), -0.022 * Math.cos(a))); }
  const one = (x, y) => { const g = new THREE.LatheGeometry(pts, 16).rotateX(Math.PI / 2); g.translate(x, y, 0); return g; };
  return merge([one(-0.06, 0.06), one(0.06, 0.06), one(-0.06, -0.06), one(0.06, -0.06)]);
};
function hatGeo(id) {
  if (id === 'hat-helmet') { const g = new THREE.SphereGeometry(0.15, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55); return g; }
  if (id === 'hat-cap') { const d = new THREE.SphereGeometry(0.12, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2); const b = new THREE.CylinderGeometry(0.1, 0.1, 0.01, 16, 1, false, -Math.PI / 2, Math.PI); b.scale(1, 1, 1.1); b.translate(0, 0, 0.08); return merge([d, b]); }
  if (id === 'hat-crown') { const ring = new THREE.CylinderGeometry(0.11, 0.1, 0.07, 18, 1, true); ring.translate(0, 0.035, 0); const sp = []; for (let i = 0; i < 6; i++) { const c = new THREE.ConeGeometry(0.025, 0.07, 6); const a = i / 6 * Math.PI * 2; c.translate(Math.cos(a) * 0.1, 0.1, Math.sin(a) * 0.1); sp.push(c); } return merge([ring, ...sp]); }
  if (id === 'hat-halo') { const t = new THREE.TorusGeometry(0.12, 0.014, 8, 28).rotateX(Math.PI / 2); t.translate(0, 0.1, 0); return t; }
  if (id === 'hat-none') { const p = new THREE.BoxGeometry(0.22, 0.12, 0.012); p.translate(0, 0.06, 0); return p; }
  const d = new THREE.SphereGeometry(0.12, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2); d.scale(1, 1.15, 1);
  const cuff = new THREE.TorusGeometry(0.118, 0.022, 6, 20).rotateX(Math.PI / 2);
  const pom = new THREE.SphereGeometry(0.035, 8, 6); pom.translate(0, 0.15, 0);
  return merge([d, cuff, pom]);
}
const trophyGeo = () => {
  const base = new THREE.BoxGeometry(0.12, 0.05, 0.12); base.translate(0, 0.025, 0);
  const stem = new THREE.CylinderGeometry(0.012, 0.02, 0.08, 8); stem.translate(0, 0.09, 0);
  const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(0.02 + 0.055 * Math.sin(t * Math.PI * 0.55), t * 0.12)); }
  const cup = new THREE.LatheGeometry(pts, 14); cup.translate(0, 0.13, 0);
  const handle = (s) => { const h = new THREE.TorusGeometry(0.03, 0.006, 5, 10, Math.PI); h.rotateZ(-s * Math.PI / 2); h.translate(s * 0.07, 0.2, 0); return h; };
  return merge([base, stem, cup, handle(1), handle(-1)]);
};

// ---------------- the Garage ----------------
const FLAT = { height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }) };
export class Garage {
  // root: the #locker element (holds #gCanvas + the HUD). h: { prog, onEquip(id), onProfile(), coarse }
  constructor(root, h) {
    this.root = root; this.h = h;
    this.canvas = root.querySelector('#gCanvas');
    this.station = 'skater';
    this.sel = null; this.preview = null;
    this.keys = new Set();
    this.cam = { pos: new THREE.Vector3(0, EYE, 4.2), yaw: 0, pitch: -0.08 };
    this.glide = null;
    this.spin = 0; this.spinUser = 0;     // turntable angle + your own drag spin (must start at 0: NaN hides the skater)
    this.built = false;
    this.running = false;
  }

  // ---- public ----
  open(station = 'skater') {
    if (!this.built) this.build();
    this.lay = this.lay || layout();
    this.refreshItems();
    if (!this.light) this.setLight('shop');
    this.root.classList.remove('hide');
    this.station = station;
    const hint = this.root.querySelector('#gHint');
    if (hint) hint.textContent = msg('locker', { touch: this.h.coarse });
    this.renderStations(); this.renderPanel();   // lay the HUD out first: the camera frames the space it leaves
    this.resize();
    this.go(station, true);
    if (this.warm === undefined) this.warmUp();
    if (!this.running) { this.running = true; this.last = performance.now(); requestAnimationFrame(this.frame); }
  }
  // The first time: the room's programs are built beside the page (KHR_parallel_shader_compile), and it fades in when they are there. The lists and
  // buttons work meanwhile; drawn at once, everything stood still until the last one was done
  warmUp(maxMs = 4000) {
    this.warm = false; this.canvas.style.opacity = 0; const up = () => { if (this.warm) return; this.warm = true; this.canvas.style.transition = 'opacity .25s'; this.canvas.style.opacity = 1; };
    try { this.renderer.compileAsync(this.scene, this.camera).then(up, up); } catch { up(); } setTimeout(up, maxMs);
  }
  isOpen() { return !this.root.classList.contains('hide'); }

  // a 3/4 portrait of a skater in this look, for the profile page (PNG data URL; null if WebGL is off)
  portrait(look, w = 300, h = 380) {
    try {
      if (!this.built) this.build();
      const r = this.renderer, keep = this.isOpen();
      if (keep) return null;
      this.sk.setGear(look);
      const s = this.s; s.flip = null; s.grounded = true; s.pos.y = PLINTH.h; s.yaw = -Math.PI / 2 + 0.55; s.crouch = 0.08;
      for (let i = 0; i < 6; i++) this.sk.update(s, 0.2, FLAT);
      this.items.visible = false;
      r.setPixelRatio(1); r.setSize(w * 2, h * 2, false);
      const cam = new THREE.PerspectiveCamera(30, w / h, 0.1, 40);
      cam.position.set(PLINTH.x + 0.9, 1.35, PLINTH.z + 3.6); cam.lookAt(PLINTH.x, 1.0, PLINTH.z);
      r.render(this.scene, cam);
      const url = this.canvas.toDataURL('image/jpeg', 0.86);
      this.items.visible = true; r.setPixelRatio(this.pr);
      this.sk.setGear(this.h.prog.look());
      return url;
    } catch (e) { return null; }
  }

  // ---- build the room once ----
  build() {
    this.built = true;
    const coarse = this.h.coarse;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.pr = Math.min(window.devicePixelRatio || 1, coarse ? 1.6 : 2);
    r.setPixelRatio(this.pr);
    const S = this.scene = new THREE.Scene();
    S.background = new THREE.Color('#0b0d18');
    S.fog = new THREE.Fog('#0b0d18', 12, 26);
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.05, 60);
    this.camera.rotation.order = 'YXZ';

    // light: cool sky fill, a warm key from the ceiling strips (shadowed), a spot on the turntable
    const L = this.L = { washes: [] };
    S.add(L.hemi = new THREE.HemisphereLight('#a9b8ff', '#2a2016', 0.45));
    // gallery track lights: one wash per wall so every station reads (no shadows, cheap)
    for (const [x, z, tx, tz] of [[0, -2.6, 0, -ROOM.z], [ROOM.x - 2.6, 0, ROOM.x, 0], [-ROOM.x + 2.6, 0, -ROOM.x, 0], [2.6, ROOM.z - 2.6, 3.3, ROOM.z]]) {
      const w = new THREE.SpotLight('#fff3e2', 22, 11, 0.95, 0.75, 1.3); w.position.set(x, ROOM.h - 0.15, z); w.target.position.set(tx, 1.4, tz); S.add(w, w.target); L.washes.push(w);
    }
    const key = this.key = L.key = new THREE.DirectionalLight('#fff1dc', 1.6);
    key.position.set(2.5, 6, 4); key.target.position.set(0, 0, 0); S.add(key, key.target);
    key.castShadow = true; key.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
    Object.assign(key.shadow.camera, { left: -7.5, right: 7.5, top: 6, bottom: -6, near: 1, far: 16 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
    const spot = new THREE.SpotLight('#ffe7c2', 28, 9, 0.42, 0.55, 1.6); spot.position.set(PLINTH.x, ROOM.h - 0.1, PLINTH.z + 0.4); spot.target.position.set(PLINTH.x, 0.8, PLINTH.z); S.add(spot, spot.target);
    const rim = new THREE.PointLight('#c8ff2e', 3.5, 6, 2); rim.position.set(-3.3, 3.4, ROOM.z - 0.6); S.add(rim);
    const rim2 = new THREE.PointLight('#ff4fa8', 2.4, 6, 2); rim2.position.set(4.5, 2.6, -ROOM.z + 0.8); S.add(rim2);
    Object.assign(L, { spot, rim, rim2 });

    // room shell
    const std = (o) => new THREE.MeshStandardMaterial(o);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.x * 2, ROOM.z * 2).rotateX(-Math.PI / 2), std({ map: floorTex(), roughness: 0.42, metalness: 0.05 }));
    floor.receiveShadow = true; S.add(floor);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.x * 2, ROOM.z * 2).rotateX(Math.PI / 2), std({ color: '#14161f', roughness: 0.9 }));
    ceil.position.y = ROOM.h; S.add(ceil);
    const brick = std({ map: brickTex(), roughness: 0.92 }), panel = std({ map: panelTex(), roughness: 0.85 });
    const wall = (w, mat, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, ROOM.h), mat); m.position.set(x, ROOM.h / 2, z); m.rotation.y = ry; m.receiveShadow = true; S.add(m); };
    wall(ROOM.x * 2, brick, 0, -ROOM.z, 0);
    wall(ROOM.x * 2, panel, 0, ROOM.z, Math.PI);
    wall(ROOM.z * 2, panel, -ROOM.x, 0, Math.PI / 2);
    wall(ROOM.z * 2, panel, ROOM.x, 0, -Math.PI / 2);
    // skirting + ceiling light strips (emissive, also what the floor reflects)
    const strip = std({ color: '#fff6e8', emissive: '#fff6e8', emissiveIntensity: 2.2 });
    for (const x of [-4, 0, 4]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 7.4), strip); m.position.set(x, ROOM.h - 0.03, 0); S.add(m); }
    const wood = std({ color: '#7a5a3a', roughness: 0.7 });
    const darkMetal = std({ color: '#2b2e38', roughness: 0.45, metalness: 0.7 });
    const chrome = std({ color: '#dfe5ec', roughness: 0.18, metalness: 1 });
    const box = (w, h, d, mat, x, y, z, cast = false) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; S.add(m); return m; };

    // roller door + neon over it (front wall, left of the trophies)
    const door = std({ map: tex(64, 256, (g, w, h) => { for (let y = 0; y < h; y += 16) { g.fillStyle = y % 32 ? '#555b66' : '#4a505b'; g.fillRect(0, y, w, 16); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y + 13, w, 3); } }), roughness: 0.5, metalness: 0.6 });
    const dm = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.9), door); dm.position.set(-3.2, 1.45, ROOM.z - 0.02); dm.rotation.y = Math.PI; S.add(dm);
    const neon = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({ map: neonTex('KICKLINE', 'THE LOCKER', '#c8ff2e', '#ff4fa8'), transparent: true, toneMapped: false }));
    neon.position.set(-3.2, 3.45, ROOM.z - 0.04); neon.rotation.y = Math.PI; S.add(neon);
    // a mini quarter pipe in the back left corner, because it's a skate shop
    const qp = new THREE.Shape(); qp.moveTo(0, 0); qp.lineTo(1.2, 0); qp.lineTo(1.2, 0.95); qp.lineTo(1.12, 0.95); qp.quadraticCurveTo(1.1, 0.02, 0, 0);
    const ramp = new THREE.Mesh(new THREE.ExtrudeGeometry(qp, { depth: 2.2, bevelEnabled: false, curveSegments: 16 }), std({ color: '#c9a46c', roughness: 0.6 }));
    // back-left corner: the transition faces into the room and rises toward the back wall
    ramp.rotation.y = Math.PI / 2; ramp.position.set(-ROOM.x + 0.3, 0, -ROOM.z + 1.25); ramp.castShadow = ramp.receiveShadow = true; S.add(ramp);
    // turntable
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(PLINTH.r, PLINTH.r + 0.05, PLINTH.h, 48), std({ color: '#2a2e3d', roughness: 0.4, metalness: 0.35 }));
    pl.position.set(PLINTH.x, PLINTH.h / 2, PLINTH.z); pl.receiveShadow = true; S.add(pl);
    const mat = new THREE.Mesh(new THREE.CircleGeometry(PLINTH.r - 0.04, 64).rotateX(-Math.PI / 2), std({ roughness: 0.8, map: tex(512, 512, (g, w, h) => {
      g.fillStyle = '#20232f'; g.fillRect(0, 0, w, h);
      for (let r = 20; r < w / 2; r += 22) { g.strokeStyle = r % 44 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.35)'; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, h / 2, r, 0, 7); g.stroke(); }
      g.font = '800 54px "Chakra Petch", Impact, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(200,255,46,0.18)'; g.fillText('KICKLINE', w / 2, h * 0.86);
    }) }));
    mat.position.set(PLINTH.x, PLINTH.h + 0.002, PLINTH.z); mat.receiveShadow = true; S.add(mat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(PLINTH.r + 0.01, 0.015, 6, 64).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c8ff2e', toneMapped: false }));
    ring.position.set(PLINTH.x, PLINTH.h, PLINTH.z); S.add(ring);
    this.ringMat = ring.material;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.03, 8, 64).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff6e8', toneMapped: false }));
    halo.position.set(PLINTH.x, ROOM.h - 0.25, PLINTH.z); S.add(halo);

    // fixtures behind each station
    box(2.4, 3.05, 0.04, darkMetal, 0, 1.85, -ROOM.z + 0.02);                                 // deck board
    const peg = std({ map: pegTex(), roughness: 0.8 });
    const pb = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.6), peg); pb.position.set(ROOM.x - 0.03, 1.75, -2.4); pb.rotation.y = -Math.PI / 2; S.add(pb);
    box(0.6, 0.9, 1.8, wood, ROOM.x - 0.3, 0.45, -2.4, true);                                   // workbench under the wheels
    for (const y of [0.975, 1.525]) box(0.4, 0.03, 2.0, wood, ROOM.x - 0.2, y - 0.015, 2.3);       // shoe shelves
    for (const y of [2.62, 1.57]) { const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 4.5, 8).rotateX(Math.PI / 2), chrome); rail.position.set(-ROOM.x + 0.25, y, 2.2); S.add(rail); }
    box(0.42, 0.03, 2.9, wood, -ROOM.x + 0.21, 0.98, -2.5); box(0.42, 0.03, 2.9, wood, -ROOM.x + 0.21, 1.98, -2.5);   // pants + hat shelves
    box(3.5, 2.5, 0.04, darkMetal, 3.3, 1.6, ROOM.z - 0.03);                                    // trophy case back
    const glassShelf = std({ color: '#e9ecf5', emissive: '#e9ecf5', emissiveIntensity: 0.35 });
    for (let i = 0; i < 4; i++) box(3.3, 0.02, 0.26, glassShelf, 3.3, 0.61 + i * 0.55, ROOM.z - 0.16);
    // crates + a couch by the door
    box(0.55, 0.55, 0.55, wood, 5.9, 0.275, 4.1, true); box(0.5, 0.5, 0.5, wood, 6.0, 0.8, 4.15, true);
    const couch = std({ color: '#5b2a5e', roughness: 0.95 });
    box(2.0, 0.42, 0.8, couch, 0.3, 0.21, ROOM.z - 0.55, true); box(2.0, 0.5, 0.18, couch, 0.3, 0.62, ROOM.z - 0.15, true);

    // environment reflections, baked once from a copy of the lit room
    try {
      const pm = new THREE.PMREMGenerator(r);
      const env = new THREE.Scene(); env.background = new THREE.Color('#141726');
      const eb = new THREE.MeshBasicMaterial({ color: '#fff4e0' });
      for (const x of [-4, 0, 4]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 7.4), eb); m.position.set(x, ROOM.h - 0.05, 0); env.add(m); }
      const lime = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.6), new THREE.MeshBasicMaterial({ color: '#c8ff2e', side: THREE.DoubleSide })); lime.position.set(-3.2, 3.4, ROOM.z - 0.1); env.add(lime);
      const pink = new THREE.Mesh(new THREE.PlaneGeometry(2, 3), new THREE.MeshBasicMaterial({ color: '#ff4fa8', side: THREE.DoubleSide })); pink.position.set(5, 2, -ROOM.z + 0.1); env.add(pink);
      S.environment = pm.fromScene(env, 0.02, 0.1, 30).texture; S.environmentIntensity = 0.55;
      pm.dispose();
    } catch (e) { /* plain lighting */ }

    // the skater on the turntable
    this.sk = buildSkater({ fine: true });
    this.sk.root.traverse((o) => { if (o.isMesh) o.castShadow = true; }); fuse(this.sk.root);
    this.s = createSkater(FLAT, { x: PLINTH.x, z: PLINTH.z, yaw: -Math.PI / 2 });
    this.s.pos.y = PLINTH.h; this.spin = 0; this.hop = null;
    S.add(this.sk.root);

    // shared geometry for every item; materials per colour (cached)
    this.geo = { deck: deckGeo(), hoodie: hoodieGeo(), hanger: hangerGeo(), pants: pantsGeo(), shoes: shoeGeo(), sole: soleGeo(), wheels: wheelGeo(), trophy: trophyGeo() };
    this.mats = new Map();
    this.items = new THREE.Group(); S.add(this.items);
    this.pick = [];
    this.ray = new THREE.Raycaster();
    this.bind();
  }

  mat(color, glow = 0, opts = {}) {
    const k = `${color}|${glow}|${opts.metal || 0}|${opts.dim ? 1 : 0}`;
    if (!this.mats.has(k)) {
      const c = new THREE.Color(color || '#888');
      if (opts.dim) { const hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, hsl.s * 0.35, hsl.l * 0.55); }
      this.mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: opts.metal ? 0.25 : 0.72, metalness: opts.metal || 0, emissive: glow && !opts.dim ? c : '#000', emissiveIntensity: glow ? glow * 1.4 : 0 }));
    }
    return this.mats.get(k);
  }

  // (re)hang every item so locks and the equipped marker are current
  refreshItems() {
    const p = this.h.prog, look = p.look();
    for (const o of [...this.items.children]) { this.items.remove(o); o.traverse((m) => { if (!m.isMesh) return; if (m.userData.own) { for (const mt of [].concat(m.material)) if (mt !== this.mats.get('#26211c|0|0|0')) { mt.map?.dispose(); mt.dispose(); } } if (m.userData.ownGeo || m.geometry.type === 'PlaneGeometry') m.geometry.dispose(); }); }
    this.pick = []; this.byId = new Map();
    const rotFor = (n) => Math.atan2(n[0], n[2]);
    for (const it of this.lay) {
      const grp = new THREE.Group(); grp.position.set(...it.pos); grp.rotation.y = rotFor(it.n);
      let mesh;
      if (it.kind === 'trophy') {
        const a = ACHIEVEMENTS.find((x) => x.id === it.id), done = p.has(it.id);
        mesh = new THREE.Mesh(this.geo.trophy, done ? this.mat('#ffcf3a', 0.08, { metal: 1 }) : new THREE.MeshStandardMaterial({ color: '#6a7190', roughness: 0.35, metalness: 0.5, transparent: true, opacity: 0.6 }));
        if (!done) mesh.userData.own = true;
        mesh.position.set(0, -0.155, 0.1);
        mesh.userData.info = { kind: 'trophy', id: it.id, a, done };
      } else {
        const gr = gearById(it.id), ok = p.unlocked(gr);
        const col = gr.color === 'deck' ? look.deck.color : gr.color;
        const glow = gr.glow || 0;
        const dim = !ok;
        switch (gr.slot) {
          case 'deck': {
            const art = new THREE.MeshStandardMaterial({ map: deckArt(gr, !ok), roughness: 0.45, metalness: 0, emissive: ok && glow ? col : '#000', emissiveIntensity: ok ? glow * 0.6 : 0 });
            mesh = new THREE.Mesh(this.geo.deck, [art, this.mat('#26211c')]); mesh.userData.own = true;
            mesh.castShadow = true;
            break;
          }
          case 'wheels': mesh = new THREE.Mesh(this.geo.wheels, this.mat(col, glow, { dim })); mesh.position.z = 0.03; break;
          case 'hoodie': {
            mesh = new THREE.Mesh(this.geo.hoodie, this.mat(col, glow * 0.5, { dim })); mesh.position.set(0, 0, 0.19);
            const hg = new THREE.Mesh(this.geo.hanger, this.mat('#cfd5de', 0, { metal: 1 })); hg.position.set(0, -0.02, 0.19); grp.add(hg);
            mesh.castShadow = true; break;
          }
          case 'pants': mesh = new THREE.Mesh(this.geo.pants, this.mat(col, glow, { dim })); mesh.position.set(0, 0, 0.16); mesh.castShadow = true; break;
          case 'shoes': {
            mesh = new THREE.Mesh(this.geo.shoes, this.mat(col, glow, { dim })); mesh.position.set(0, 0, 0.18); mesh.rotation.y = 0.35;
            const so = new THREE.Mesh(this.geo.sole, this.mat('#d9d2c3', 0, { dim })); mesh.add(so); mesh.castShadow = true; break;
          }
          case 'hat': {
            const hc = gr.id === 'hat-none' ? '#2b2e38' : col;
            mesh = new THREE.Mesh(hatGeo(gr.id), this.mat(hc, glow, { dim, metal: gr.id === 'hat-helmet' || gr.id === 'hat-crown' ? 0.6 : 0 })); mesh.userData.ownGeo = true;
            mesh.position.set(0, -0.15, 0.16); mesh.castShadow = true; break;
          }
        }
        mesh.userData.info = { kind: 'gear', id: gr.id, gr, ok, on: look[gr.slot].id === gr.id };
        if (!ok && gr.slot !== 'deck') {
          // a small padlock tag hangs off locked gear
          const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.07), new THREE.MeshBasicMaterial({ map: lockTagTex(), transparent: true }));
          tag.position.set(0.1, 0.05, 0.3); grp.add(tag);
        }
      }
      grp.add(mesh);
      // equipped marker: a lime bar under the item
      if (mesh.userData.info.on) {
        const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.02), new THREE.MeshBasicMaterial({ color: '#c8ff2e', toneMapped: false }));
        const st = stationById(it.station); bar.position.set(0, -st.size[1] / 2 - 0.05, 0.03); bar.userData.own = true; grp.add(bar);
      }
      mesh.userData.station = it.station;
      this.items.add(grp); this.pick.push(mesh); this.byId.set(it.id, mesh);
    }
    this.dress();
  }
  // what the skater on the turntable wears: your fit, or the locked piece you're trying; hat off while you do your hair
  dress() {
    const look = this.h.prog.look(), L = this.preview ? { ...look, [this.preview.slot]: this.preview } : look;
    this.sk.setGear(this.station === 'you' ? { ...L, hat: gearById('hat-none') } : L);
    if (this.L && !this.photo) this.L.hemi.intensity = lightById(this.light || 'shop').hemi[1] * (this.station === 'you' ? 2.2 : 1);     // the shop lights you from above: fill in the face
  }

  // ---- camera ----
  freeRect() {
    // the part of the screen the HUD leaves clear: below the station chips, beside the panel or above the sheet
    const W = this.canvas.clientWidth || innerWidth, H = this.canvas.clientHeight || innerHeight;
    const cb = this.root.querySelector('#gStations')?.getBoundingClientRect();
    const top = cb && cb.height ? Math.min(H * 0.4, cb.bottom + 6) : 0;
    if (this.photo) return photoFree(W, H, this.root.querySelector('#gPhotoBar')?.getBoundingClientRect());
    const pn = this.root.querySelector('#gPanel'), b = pn && pn.getBoundingClientRect();
    if (!b || !b.width) return { x: 0, y: top, w: W, h: H - top, W, H };
    if (b.width > W * 0.8) return { x: 0, y: top, w: W, h: Math.max(120, b.top - 6 - top), W, H };      // bottom sheet
    return { x: 0, y: top, w: Math.max(160, b.left - 6), h: H - top, W, H };                            // side panel
  }
  viewFor(id) {
    const fr = this.freeRect(), v = { aspect: fr.w / fr.h, vfov: this.camera.fov, frac: fr.h / fr.H };
    return id === 'skater' ? SKATER_VIEW(v) : id === 'you' ? YOU_VIEW(v) : fitView(stationBox(id, this.lay), v);
  }
  go(id, snap = false) {
    if (id !== this.station && (id === 'you' || this.station === 'you')) { this.station = id; this.spinUser = 0; this.dress(); }
    this.station = id;
    const v = this.viewFor(id);
    const dir = new THREE.Vector3(v.look[0] - v.pos[0], v.look[1] - v.pos[1], v.look[2] - v.pos[2]).normalize();
    const to = { pos: new THREE.Vector3(...v.pos), yaw: Math.atan2(-dir.x, -dir.z), pitch: Math.asin(dir.y) };
    if (snap) { this.cam.pos.copy(to.pos); this.cam.yaw = to.yaw; this.cam.pitch = to.pitch; this.glide = null; }
    else this.glide = { from: { pos: this.cam.pos.clone(), yaw: this.cam.yaw, pitch: this.cam.pitch }, to, t: 0 };
    this.renderStations();
  }
  resize() {
    const W = this.canvas.clientWidth || innerWidth, H = this.canvas.clientHeight || innerHeight;
    this.renderer.setSize(W, H, false);
    this.camera.fov = H > W ? 62 : 55;
    this.camera.aspect = W / H;
    // centre the view in the free area (beside the panel / above the sheet)
    const fr = this.freeRect();
    const dx = W / 2 - (fr.x + fr.w / 2), dy = H / 2 - (fr.y + fr.h / 2);
    if (dx || dy) this.camera.setViewOffset(W, H, dx, dy, W, H); else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  // ---- input ----
  bind() {
    const c = this.canvas;
    let drag = null;
    const pts = new Map();
    c.addEventListener('wheel', (e) => { if (!this.photo) return; e.preventDefault(); this.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) { const [a, b] = [...pts.values()]; this.pinch = Math.hypot(a.x - b.x, a.y - b.y); drag = null; return; }
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: e.timeStamp, moved: 0, touch: e.pointerType !== 'mouse' };
    });
    c.addEventListener('pointermove', (e) => {
      if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2 && this.pinch) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (d > 0) { this.zoom(this.pinch / d); this.pinch = d; } return; }
      if (drag && e.pointerId === drag.id && this.photo) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
        this.orbit = clampOrbit({ ...this.orbit, yaw: this.orbit.yaw - dx * 0.008, pitch: this.orbit.pitch + dy * 0.006 }, this.target);
        return;
      }
      if (drag && e.pointerId === drag.id) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
        drag.moved += Math.abs(dx) + Math.abs(dy);
        if (drag.moved <= 6) return;
        const own = this.station === 'skater' || this.station === 'you';
        if (drag.touch || own && this.h.coarse) {
          // phones: dragging spins your skater on the turntable (the camera stays framed)
          if (own) this.spinUser += dx * 0.012;
        } else { this.glide = null; this.cam.yaw -= dx * 0.0045; this.cam.pitch = Math.max(-1.1, Math.min(0.9, this.cam.pitch - dy * 0.0045)); }
      } else if (e.pointerType === 'mouse') this.hoverAt(e.clientX, e.clientY);
    });
    const up = (e) => {
      pts.delete(e.pointerId); if (pts.size < 2) this.pinch = 0;
      if (!drag || e.pointerId !== drag.id) return;
      if (this.photo) { drag = null; return; }
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy, quick = e.timeStamp - drag.t < 450;
      if (drag.moved <= 6) this.tapAt(e.clientX, e.clientY);
      else if (drag.touch && this.station !== 'skater' && this.station !== 'you' && quick && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) this.step(dx < 0 ? 1 : -1);
      else if (drag.touch && (this.station === 'skater' || this.station === 'you') && quick && Math.abs(dy) > 70 && Math.abs(dy) > Math.abs(dx) * 1.4) this.step(dy < 0 ? 1 : -1);
      drag = null;
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', (e) => { drag = null; pts.delete(e.pointerId); this.pinch = 0; });
    // Escape in photo mode (or over a shot) steps back to the Locker instead of closing it
    addEventListener('keydown', (e) => { if (this.isOpen() && e.key === 'Escape' && (this.photo || this.shotUrl)) { e.preventDefault(); e.stopImmediatePropagation(); if (this.shotUrl) this.closeShot(); else this.exitPhoto(); } }, true);
    addEventListener('keydown', (e) => { if (this.photo) return; if (this.isOpen() && (e.code === 'PageDown' || e.code === 'PageUp')) { e.preventDefault(); this.step(e.code === 'PageDown' ? 1 : -1); return; } if (this.isOpen() && WALK_KEYS.has(e.code) && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName || '')) { this.keys.add(e.code); this.glide = null; e.preventDefault(); } });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    addEventListener('resize', () => { if (this.isOpen()) { this.resize(); } });
    this.root.querySelector('#gPhoto')?.addEventListener('click', () => this.enterPhoto());
    this.root.querySelector('#gPhotoBar')?.addEventListener('click', (e) => {
      const p = e.target.closest('[data-pose]'); if (p) { this.pose = p.dataset.pose; this.renderPhotoBar(); return; }   // the camera target eases to the new pose
      const l = e.target.closest('[data-light]'); if (l) { this.setLight(l.dataset.light); this.renderPhotoBar(); return; }
      if (e.target.closest('#gpSnap')) this.snap();
      else if (e.target.closest('#gpExit')) this.exitPhoto();
    });
    this.root.querySelector('#gShot')?.addEventListener('click', (e) => {
      if (e.target.closest('#gsShare')) this.shareShot();
      if (e.target.closest('#gsSave')) { e.preventDefault(); this.saveShot(); }
      else if (e.target.closest('#gsClose')) this.closeShot();
    });
    this.root.querySelector('#gStations').addEventListener('click', (e) => { const b = e.target.closest('[data-st]'); if (b) { this.go(b.dataset.st); this.renderPanel(); } });
    this.root.querySelector('#gPanel').addEventListener('click', (e) => {
      if (e.target.closest('[data-design]')) { this.h.design?.((made) => this.designed(made)); return; }
      const b = e.target.closest('[data-pick]'); if (b) { this.select(b.dataset.pick); return; }
      const w = e.target.closest('[data-wear]'); if (w) { this.wearPreset(+w.dataset.wear); return; }
      const sv = e.target.closest('[data-psave]'); if (sv) { this.savePreset(+sv.dataset.psave); return; }
      const cl = e.target.closest('[data-pclear]'); if (cl) { this.h.prog.clearPreset(+cl.dataset.pclear); this.h.onChange?.(); this.renderPanel(); return; }
      const s = e.target.closest('[data-go]'); if (s) { this.go(s.dataset.go); this.renderPanel(); }
    });
  }
  hit(cx, cy) {
    const b = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    const h = this.ray.intersectObjects([...this.pick, this.sk.root], true)[0];
    if (!h) return null;
    let o = h.object; while (o && !o.userData.info && o !== this.sk.root) o = o.parent;
    if (o === this.sk.root) return { kind: 'skater' };
    return o ? o.userData.info : null;
  }
  hoverAt(x, y) {
    const t = performance.now(); if (t - (this.hoverT || 0) < 60) return; this.hoverT = t;
    const info = this.hit(x, y);
    this.canvas.style.cursor = info ? 'pointer' : 'grab';
    this.hover = info && info.id ? this.byId.get(info.id) : null;
  }
  tapAt(x, y) {
    const info = this.hit(x, y);
    if (!info) return;
    if (info.kind === 'skater' && this.station === 'you') return;
    if (info.kind === 'skater') { this.go('skater'); this.renderPanel(); this.kickflip(); return; }
    this.select(info.id);
  }
  // pick a gear item or a trophy: equip if you have it, preview it if you don't
  select(id) {
    const p = this.h.prog;
    const gr = gearById(id);
    if (gr && BODY.includes(gr.slot)) {
      if (this.station !== 'you') this.go('you');
      if (p.look()[gr.slot].id !== gr.id && this.h.onEquip(gr.id) !== false) this.dress();
    } else if (gr) {
      if (this.station !== gr.slot) this.go(gr.slot);
      if (gr.id === 'deck-own' && !ownDeck().design) { this.sel = id; this.renderPanel(); this.h.design?.((made) => this.designed(made)); return; }
      if (p.unlocked(gr)) {
        this.preview = null;
        const changed = p.look()[gr.slot].id !== gr.id;
        if (changed && this.h.onEquip(gr.id) !== false) { this.refreshItems(); this.kickflip(); }
      } else {
        this.preview = gr;
        this.sk.setGear({ ...p.look(), [gr.slot]: gr });
        this.kickflip();
      }
      this.sel = id;
    } else if (ACHIEVEMENTS.some((a) => a.id === id)) {
      if (this.station !== 'trophy') this.go('trophy');
      this.sel = id;
    }
    this.renderPanel();
  }
  /** back from the page of your own deck: it is on your board and on the wall */
  designed(made) { if (made && ownDeck().design) { this.sel = 'deck-own'; this.h.onEquip('deck-own'); this.refreshItems(); this.kickflip(); } this.renderPanel(); }
  kickflip() { if (!this.hop) this.hop = { t: 0 }; }
  // next / previous wall (a flick on a phone, PageDown / PageUp on a computer)
  step(k) {
    const i = STATIONS.findIndex((s) => s.id === this.station), n = STATIONS.length;
    this.sel = null; this.go(STATIONS[(i + k + n) % n].id); this.renderPanel();
  }

  // ---- gear presets: saved fits, one tap to wear ----
  presetsHTML() {
    const p = this.h.prog, on = p.wearingPreset();
    const cells = [];
    for (let i = 0; i < PRESET_N; i++) {
      const pr = p.preset(i);
      if (!pr) { cells.push(`<div class="gpre empty"><button data-psave="${i}" type="button"><b>+ Save fit ${i + 1}</b><small>Keep what you're wearing</small></button></div>`); continue; }
      const L = {}; for (const sl of SLOTS) L[sl] = gearById(pr.ids[sl]) || p.look()[sl];
      const locked = SLOTS.filter((sl) => !p.unlocked(L[sl])).length;
      cells.push(`<div class="gpre${on === i ? ' on' : ''}"><button data-wear="${i}" type="button"><span class="gsw">${SLOTS.map((sl) => `<i style="${swatch(L[sl], L)}"></i>`).join('')}</span><b>Fit ${i + 1}${on === i ? ' · on' : ''}</b><small>${esc(L.deck.name)}${locked ? ` · ${locked} locked` : ''}</small></button><span><button data-psave="${i}" type="button" title="Save what you're wearing as fit ${i + 1}" aria-label="Save over fit ${i + 1}">Save</button><button data-pclear="${i}" type="button" title="Clear fit ${i + 1}" aria-label="Clear fit ${i + 1}">✕</button></span></div>`);
    }
    return `<div class="gsec">Saved fits</div><div class="gpres">${cells.join('')}</div>`;
  }
  savePreset(i) { if (this.h.prog.savePreset(i)) { this.h.onChange?.(); this.renderPanel(); } }
  wearPreset(i) {
    const r = this.h.prog.wearPreset(i);
    if (r.changed.length) { this.preview = null; this.h.onChange?.(); this.refreshItems(); this.kickflip(); }
    this.renderPanel();
    return r;
  }

  // ---- photo mode: pose, light, orbit, snap ----
  enterPhoto() {
    if (this.photo) return;
    this.photo = true; this.preview = null; this.hop = null;
    this.pose = this.pose || 'stand';
    this.root.classList.add('photo');
    this.sk.setGear(this.h.prog.look());
    this.renderPhotoBar(); this.resize();
    this.target = targetFor(poseById(this.pose));
    const fr = this.freeRect();
    this.orbit = clampOrbit({ yaw: 0.6, pitch: 0.16, dist: fitDist(shotFov(this.camera.fov, fr.h, fr.H), fr.w / fr.h) }, this.target);
  }
  exitPhoto() {
    if (!this.photo) return;
    this.photo = false; this.closeShot();
    this.root.classList.remove('photo');
    this.setLight('shop');
    const s = this.s; s.grab = null; s.manual = null; s.powerslide = false; s.flip = null; s.grounded = true; s.pos.y = PLINTH.h;
    this.resize(); this.go('skater', true); this.renderPanel();
  }
  zoom(k) { if (this.photo && this.orbit) this.orbit = clampOrbit({ ...this.orbit, dist: this.orbit.dist * k }, this.target); }
  setLight(id) {
    const P = lightById(id), L = this.L; this.light = P.id;
    this.renderer.toneMappingExposure = P.exp;
    L.hemi.color.set(P.hemi[0]); L.hemi.intensity = P.hemi[1];
    for (const w of L.washes) w.intensity = 22 * P.wash;
    L.key.color.set(P.key[0]); L.key.intensity = P.key[1]; L.key.position.set(...P.key[2]);
    L.spot.color.set(P.spot[0]); L.spot.intensity = P.spot[1];
    L.rim.color.set(P.rim[0]); L.rim.intensity = P.rim[1]; L.rim2.color.set(P.rim2[0]); L.rim2.intensity = P.rim2[1];
    this.scene.background.set(P.bg); this.scene.fog.color.set(P.bg);
  }
  renderPhotoBar() {
    const el = this.root.querySelector('#gPhotoBar'); if (!el) return;
    el.innerHTML = `<div class="gp-row" role="toolbar" aria-label="Pose">${POSES.map((p) => `<button type="button" data-pose="${p.id}" class="${p.id === this.pose ? 'on' : ''}">${esc(p.name)}</button>`).join('')}</div>
      <div class="gp-row" role="toolbar" aria-label="Light">${LIGHTS.map((l) => `<button type="button" data-light="${l.id}" class="${l.id === (this.light || 'shop') ? 'on' : ''}">${esc(l.name)}</button>`).join('')}</div>
      <div class="gp-act"><button class="btn" id="gpExit" type="button">Back</button><span>${msg('photo', { touch: this.h.coarse })}</span><button class="btn go" id="gpSnap" type="button">Take photo</button></div>`;
  }
  applyPose(s) {
    const P = poseById(this.pose);
    s.grind = null; s.lip = null; s.bail = 0; s.wallride = null;
    s.grab = P.grab ? { name: P.grab } : null;
    s.manual = P.manual ? { name: P.manual, bal: 0 } : null;
    s.powerslide = !!P.slide;
    s.flip = P.flip != null ? { t: P.flip * 0.5, dur: 0.5, spec: { anim: P.anim || { roll: 1 } } } : null;
    s.grounded = !P.air; s.pos.y = PLINTH.h + (P.air || 0);
    s.crouch = P.crouch ?? 0.06;
    s.yaw = -Math.PI / 2 + 0.35;
  }
  // render the shot at up to 2560 px on the long edge, stamp it, and offer it to share or save
  snap() {
    const r = this.renderer, cam = this.camera, fr = this.freeRect();
    const sz = snapSize(fr.w, fr.h, 2560);
    const shot = new THREE.PerspectiveCamera(shotFov(cam.fov, fr.h, fr.H), fr.w / fr.h, cam.near, cam.far);
    shot.position.copy(cam.position); shot.quaternion.copy(cam.quaternion);
    let url = null;
    try {
      r.setPixelRatio(1); r.setSize(sz.w, sz.h, false);
      r.render(this.scene, shot);
      const out = document.createElement('canvas'); out.width = sz.w; out.height = sz.h;
      const g = out.getContext('2d'); g.drawImage(this.canvas, 0, 0);
      const L = stampLayout(sz.w, sz.h), t = stampLines(this.h.who ? this.h.who() : null);
      const grd = g.createLinearGradient(0, sz.h - L.big * 3.4, 0, sz.h); grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(0,0,0,.55)');
      g.fillStyle = grd; g.fillRect(0, sz.h - L.big * 3.4, sz.w, L.big * 3.4);
      g.textBaseline = 'alphabetic'; g.fillStyle = '#c8ff2e'; g.font = `italic 800 ${L.big}px "Chakra Petch", sans-serif`;
      g.fillText(t.mark, L.x, L.y - (t.line ? L.small * 1.5 : 0));
      if (t.line) { g.fillStyle = 'rgba(255,255,255,.9)'; g.font = `700 ${L.small}px Manrope, sans-serif`; g.fillText(t.line, L.x, L.y); }
      url = out.toDataURL('image/jpeg', 0.92);
    } catch (e) { console.warn('photo', e); }
    r.setPixelRatio(this.pr); this.resize();
    if (!url) return null;
    this.shotUrl = url;
    const box = this.root.querySelector('#gShot');
    if (box) { box.querySelector('img').src = url; const a = box.querySelector('#gsSave'); a.href = url; a.download = photoName(); box.classList.remove('hide'); }
    this.h.onPhoto?.();
    return url;
  }
  async saveShot() { const url = this.shotUrl; if (!url) return; const { mediaOut } = await import('./clipper.js'); await mediaOut(await (await fetch(url)).blob(), photoName(), 'save'); }
  async shareShot() {
    if (!this.shotUrl) return;
    try {
      if (globalThis.KicklineApp && globalThis.KicklineApp.mediaBegin) { const { mediaOut } = await import('./clipper.js'); if (await mediaOut(await (await fetch(this.shotUrl)).blob(), photoName(), 'share') !== 'failed') return; }
      const blob = await (await fetch(this.shotUrl)).blob();
      const file = new File([blob], photoName(), { type: 'image/jpeg' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Kickline' }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    await this.saveShot();
  }
  closeShot() { this.shotUrl = null; this.root.querySelector('#gShot')?.classList.add('hide'); }

  // ---- HUD ----
  renderStations() {
    const el = this.root.querySelector('#gStations'); if (!el) return;
    el.innerHTML = STATIONS.map((s) => `<button data-st="${s.id}" class="${s.id === this.station ? 'on' : ''}">${s.name}</button>`).join('');
  }
  renderPanel() {
    const p = this.h.prog, look = p.look(), el = this.root.querySelector('#gPanel');
    const L = p.level;
    const lv = this.root.querySelector('#gLv'); if (lv) lv.innerHTML = `<b>Lv ${L.level}</b><i><u style="width:${L.need ? Math.round(100 * L.into / L.need) : 100}%"></u></i>`;
    let head = '', body = '';
    if (this.station === 'skater') {
      head = `<h3>Your skater</h3><p>${GEAR.filter((g) => p.unlocked(g)).length} of ${GEAR.length} gear unlocked · tap a wall to shop it</p>`;
      body = `<div class="gfit"><button data-go="you"><i style="${swatch(look.skin, look)}"></i><span>You</span><b>${esc(look.hair.cut === 'none' ? look.hair.name : `${look.hair.name}, ${look.dye.name.toLowerCase()}`)}</b></button>${SLOTS.map((sl) => { const g = look[sl]; return `<button data-go="${sl}"><i style="${swatch(g, look)}"></i><span>${SLOT_NAME[sl]}</span><b>${esc(g.name)}</b></button>`; }).join('')}</div>` + this.presetsHTML();
    } else if (this.station === 'you') {
      const row = (slot, title) => `<div class="gsec">${title}</div><div class="gself ${slot}" role="radiogroup" aria-label="${title}">${SELF.filter((g) => g.slot === slot).map((g) => `<button type="button" role="radio" aria-checked="${look[slot].id === g.id}" data-pick="${g.id}" class="${look[slot].id === g.id ? 'on' : ''}" title="${esc(g.name)}" aria-label="${esc(g.name)}">${g.color ? `<i style="${swatch(g, look)}"></i>` : esc(g.name)}</button>`).join('')}</div>`;
      head = `<h3>You</h3><p>${look.hat.color ? 'Your hat is off in here. ' : ''}Friends see you like this too.</p>`;
      body = row('skin', 'Skin') + row('hair', 'Hair') + row('dye', 'Hair color');
    } else if (this.station === 'trophy') {
      const a = this.sel && ACHIEVEMENTS.find((x) => x.id === this.sel);
      head = `<h3>Trophies · ${p.d.done.length} of ${ACHIEVEMENTS.length}</h3>` + (a ? infoAch(a, p) : '<p>Every achievement earns a trophy for the case.</p>');
      body = `<div class="gitems">${ACHIEVEMENTS.map((x) => { const done = p.has(x.id), v = Math.min(x.goal, p.stat(x.stat)); return `<button data-pick="${x.id}" class="${done ? 'on' : 'locked'}${this.sel === x.id ? ' sel' : ''}" title="${esc(said(x.desc))}"><i class="tr${done ? ' gold' : ''}"></i><span>${esc(x.name)}</span><small>${done ? 'Earned' : `${Math.round(100 * v / x.goal)}%`}</small></button>`; }).join('')}</div>`;
    } else {
      const list = GEAR.filter((g) => g.slot === this.station);
      const gs = this.sel && gearById(this.sel);
      const show = gs && gs.slot === this.station ? gs : look[this.station];
      head = `<h3>${stationById(this.station).name}</h3>${infoGear(show, p, look)}`;
      body = `<div class="gitems">${list.map((g) => { const ok = p.unlocked(g), on = look[g.slot].id === g.id; return `<button data-pick="${g.id}" data-gear="${g.id}" class="${on ? 'on' : ''}${ok ? '' : ' locked'}${this.sel === g.id ? ' sel' : ''}" title="${esc(g.name)}"><i style="${swatch(g, look)}"></i><span>${esc(g.name)}</span><small>${on ? 'On' : ok ? '' : '🔒'}</small></button>`; }).join('')}</div>`;
    }
    el.innerHTML = head + body;
  }

  // ---- loop ----
  frame = (now) => {
    if (!this.isOpen()) { this.running = false; this.keys.clear(); if (this.preview) { this.preview = null; } if (this.photo) this.exitPhoto(); return; }
    requestAnimationFrame(this.frame);
    if (document.hidden) return;
    const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000)); this.last = now;   // rAF time can trail the open() stamp: never step backwards
    this.update(dt);
    if (this.warm) this.renderer.render(this.scene, this.camera); else this.scene.updateMatrixWorld(), this.camera.updateMatrixWorld();      // (a tap finds things by where they are)
  };
  update(dt) {
    const C = this.cam;
    if (this.photo) {
      const want = targetFor(poseById(this.pose)), T = this.target, k = Math.min(1, dt * 6);
      for (let i = 0; i < 3; i++) T[i] += (want[i] - T[i]) * k;
      this.orbit = clampOrbit(this.orbit, T);
      const p = orbitPos(this.orbit, T);
      this.camera.position.set(...p); this.camera.lookAt(...T);
      C.pos.set(...p);
      const s = this.s; s.time += dt; this.applyPose(s);
      s.vel.x = s.vel.y = s.vel.z = 0;
      this.sk.update(s, dt, FLAT);
      if (this.fade !== 1 && this.skMats) { this.fade = 1; for (const m of this.skMats) { m.transparent = false; m.depthWrite = true; m.opacity = 1; m.needsUpdate = true; } this.sk.root.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
      return;
    }
    // walk
    const k = this.keys;
    let f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    let sx = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
    const turn = (k.has('ArrowRight') ? 1 : 0) - (k.has('ArrowLeft') ? 1 : 0) + (k.has('KeyE') ? 1 : 0) - (k.has('KeyQ') ? 1 : 0);
    if (turn) C.yaw -= turn * dt * 1.8;
    if (f || sx) {
      const m = Math.min(1, Math.hypot(f, sx)), sp = 2.8 * (k.has('KeyF') || k.has('ShiftLeft') ? 1.6 : 1);
      const a = Math.atan2(sx, f), dir = C.yaw + -a;
      C.pos.x += -Math.sin(dir) * m * sp * dt; C.pos.z += -Math.cos(dir) * m * sp * dt;
      C.pos.y += (EYE - C.pos.y) * Math.min(1, dt * 4);
      const cl = clampWalk(C.pos.x, C.pos.z, 0.3); C.pos.x = cl.x; C.pos.z = cl.z;
    }
    if (this.glide) {
      const G = this.glide; G.t = Math.min(1, G.t + dt / 0.75);
      const e = G.t < 0.5 ? 4 * G.t ** 3 : 1 - (-2 * G.t + 2) ** 3 / 2;
      C.pos.lerpVectors(G.from.pos, G.to.pos, e);
      let dy = G.to.yaw - G.from.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      C.yaw = G.from.yaw + dy * e; C.pitch = G.from.pitch + (G.to.pitch - G.from.pitch) * e;
      if (G.t >= 1) this.glide = null;
    }
    this.camera.position.copy(C.pos); this.camera.rotation.set(C.pitch, C.yaw, 0);
    // turntable + idle skater (breathes, shifts weight, kickflips when you change gear)
    const s = this.s; s.time += dt;
    this.spin += dt * 0.35;
    s.yaw = -Math.PI / 2 + (this.station === 'you' ? 0.2 + Math.sin(this.spin) * 0.35 : Math.sin(this.spin) * 0.9) + this.spinUser;
    s.crouch = 0.06 + 0.035 * Math.sin(s.time * 1.7);
    if (this.hop) {
      const H = this.hop; H.t += dt;
      if (H.t < 0.16) { s.crouch = 0.06 + 0.5 * (H.t / 0.16); }
      else if (H.t < 0.16 + 0.55) {
        const u = (H.t - 0.16) / 0.55;
        s.grounded = false; s.pos.y = PLINTH.h + Math.sin(u * Math.PI) * 0.55;
        s.flip = { t: u * 0.5, dur: 0.5, spec: { anim: { roll: 1 } } };
      } else { s.grounded = true; s.flip = null; s.pos.y = PLINTH.h; if (H.t > 0.95) this.hop = null; else s.crouch = 0.35 * (1 - (H.t - 0.71) / 0.24); }
    }
    s.vel.x = s.vel.y = s.vel.z = 0;
    this.sk.update(s, dt, FLAT);
    // x-ray: fade the skater out when it stands between you and the wall you are looking at
    if (!this.skMats) { this.skMats = []; this.sk.root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (!this.skMats.includes(m)) this.skMats.push(m); }); this.fade = 1; }
    const fw = new THREE.Vector3(0, 0, -1).applyEuler(this.camera.rotation);
    const blocks = this.station !== 'skater' && this.station !== 'you' && skaterBlocks([C.pos.x, 0, C.pos.z], [C.pos.x + fw.x * 9, 0, C.pos.z + fw.z * 9]);
    const want = blocks ? 0.14 : 1;
    if (Math.abs(this.fade - want) > 0.001) {
      this.fade += (want - this.fade) * Math.min(1, dt * 8); if (Math.abs(this.fade - want) < 0.01) this.fade = want;
      const tr = this.fade < 0.999;
      for (const m of this.skMats) { if (m.transparent !== tr) { m.transparent = tr; m.depthWrite = !tr; m.needsUpdate = true; } m.opacity = this.fade; }
      this.sk.root.traverse((o) => { if (o.isMesh) o.castShadow = !tr; });
    }
    // hover lift + pulsing ring
    for (const m of this.pick) { const want = m === this.hover || (m.userData.info && m.userData.info.id === this.sel) ? 1.08 : 1; m.scale.setScalar(m.scale.x + (want - m.scale.x) * Math.min(1, dt * 12)); }
    this.ringMat.color.setHSL(0.21, 1, 0.45 + 0.12 * Math.sin(s.time * 2.2));
  }
}
const WALK_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyF', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft']);
export const SLOT_NAME = { deck: 'Deck', wheels: 'Wheels', hoodie: 'Hoodie', pants: 'Pants', hat: 'Hat', shoes: 'Shoes' };
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function swatch(g, look) {
  if (g.id === 'deck-own') return 'background:conic-gradient(#ff5a36,#ffcc33,#c8ff2e,#4dffc3,#58c4ff,#a98bff,#ff2e88,#ff5a36)';
  const col = g.color === 'deck' ? look.deck.color : g.color || 'transparent';
  return `background:${esc(col)}${g.glow ? `;box-shadow:0 0 ${6 + g.glow * 10}px ${esc(col)}` : ''}`;
}
function infoGear(g, p, look) {
  if (g.id === 'deck-own') { const have = !!ownDeck().design; return `<div class="ginfo own"><i style="${swatch(g, look)}"></i><div><b>${esc(g.name)}</b><span>${have ? (look.deck.id === g.id ? 'Equipped' : 'Tap to wear it') : 'Your photos, words and stickers on a board'}</span><small>It stays on this device.</small></div><button class="btn go" type="button" data-design>${have ? 'Change it' : 'Make it'}</button></div>`; }
  const li = lockInfo(g, p), on = look[g.slot].id === g.id;
  return `<div class="ginfo${li.locked ? ' locked' : ''}"><i style="${swatch(g, look)}"></i><div><b>${esc(g.name)}</b><span>${on ? 'Equipped' : li.locked ? esc(li.text) : 'Tap to wear it'}</span>${li.locked ? `<small>${esc(li.sub || '')}</small><em><u style="width:${Math.round(100 * (li.pct || 0))}%"></u></em><small>Previewing on your skater</small>` : ''}</div></div>`;
}
function infoAch(a, p) {
  const done = p.has(a.id), v = Math.min(a.goal, p.stat(a.stat));
  return `<div class="ginfo${done ? '' : ' locked'}"><i class="tr${done ? ' gold' : ''}"></i><div><b>${esc(a.name)}</b><span>${esc(said(a.desc))}</span><small>${done ? 'Earned' : `${fmtN(v)} / ${fmtN(a.goal)}`} · ${a.xp} XP${a.gear ? ` + ${esc((gearById(a.gear) || {}).name || 'gear')}` : ''}</small>${done ? '' : `<em><u style="width:${Math.round(100 * v / a.goal)}%"></u></em>`}</div></div>`;
}
let _lockTag = null;
function lockTagTex() {
  if (_lockTag) return _lockTag;
  _lockTag = tex(64, 64, (g) => { g.fillStyle = 'rgba(10,12,22,0.85)'; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill(); padlock(g, 32, 34, 0.8); });
  return _lockTag;
}
