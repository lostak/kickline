// What story mode adds to the 3D city: the cast, Dess's van and Wen's cart, the light over where to go, the
// rings of a route, things to pick up, stickers, and whoever is riding: a rival, friends behind you, a pigeon. Everything far away is hidden, so
// most frames draw one or two of these.
import * as THREE from '../../vendor/three.module.min.js';
import { fuse } from '../fuse.js';
import { buildSkater, nameTag, speechBubble } from '../render.js';
import { riderGeo, tint, EYE } from '../rider.js';
import { lampAll, lampHalos } from '../nightlight.js';
import { createSkater, wrapAngle } from '../physics.js';
import { CHALK, DOODLES, strip } from './chalk.js';
import { Sheet } from './screen.js';

const SEE = 62, ITEM_SEE = 80, BUBBLE_MS = 3600;
const LIME = 0xc8ff2e;
const piece = (hex, extra) => ({ color: hex, ...extra });
export const lookOf = (look) => ({ deck: piece(look.deck), wheels: piece('#f4f1e8'), hoodie: piece(look.hoodie), pants: piece(look.pants), hat: piece(look.hat), shoes: piece(look.shoes) });

// a column of light, bright at the foot and gone at the top
function beamGeometry(r = 0.6, h = 26) {
  const g = new THREE.CylinderGeometry(r * 0.7, r, h, 20, 1, true); g.translate(0, h / 2, 0);
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = Math.pow(1 - p.getY(i) / h, 1.6); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
function stickerTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
  g.fillStyle = '#f4efe0'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill();
  g.strokeStyle = '#ff5a36'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(24, 82); g.bezierCurveTo(44, 24, 66, 108, 104, 44); g.stroke();
  g.fillStyle = '#17171c'; for (const [x, y] of [[24, 82], [43, 61], [63, 68], [84, 66], [104, 44]]) { g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Everything chalk is drawn with: a dusty line across the top (it repeats), the drawings in a row under it
function chalkTexture() {
  const S = 256, cv = document.createElement('canvas'); cv.width = S * DOODLES.length; cv.height = S + 32; const g = cv.getContext('2d'); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
  g.fillRect(0, 5, cv.width, 22);
  const way = (...p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }, ring = (x, y, r, a = 0, b = 7) => { g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); }, dots = (...p) => { for (const [x, y] of p) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); } };
  const draw = {
    arrow() { way([128, 236], [128, 128]); way([70, 128], [128, 24], [186, 128], [70, 128]); dots([112, 92], [144, 92]); ring(128, 98, 18, 0.4, 2.74); },           // it has a face
    sandwich() { way([36, 96], [70, 44], [186, 44], [220, 96], [36, 96]); way([30, 122], [60, 138], [90, 122], [120, 138], [150, 122], [180, 138], [226, 122]); way([36, 160], [220, 160], [214, 208], [42, 208], [36, 160]); },
    flip() { ring(128, 206, 26); way([128, 180], [128, 96]); way([128, 164], [78, 224]); way([128, 164], [178, 224]); way([128, 96], [92, 48]); way([128, 96], [164, 48]); way([60, 40], [76, 30], [180, 30], [196, 40]); dots([88, 14], [168, 14]); },
    star() { way(...Array.from({ length: 11 }, (_, i) => { const r = i % 2 ? 46 : 108, a = i * Math.PI / 5; return [128 + r * Math.sin(a), 132 - r * Math.cos(a)]; })); },
    pigeon() { ring(176, 78, 34); way([208, 74], [240, 84], [206, 92]); dots([184, 70]); way([150, 100], [70, 118], [18, 100], [54, 166], [128, 196], [186, 160], [196, 108]); way([86, 140], [128, 160], [156, 132]); way([112, 196], [104, 238]); way([140, 194], [146, 238]); },
    rain() { ring(92, 92, 40, 1.6, 5.2); ring(140, 70, 44, 3.4, 6.1); ring(186, 100, 32, 4.6, 7.9); way([90, 132], [186, 132]); for (const x of [84, 128, 172]) way([x, 164], [x - 16, 214]); },
  };
  Object.assign(draw, {
    // the sole of a skate shoe, a crescent, a wave, an arrow that goes round
    round() { ring(128, 128, 88, -0.9, 4.6); way([90, 4], [128, 40], [84, 74]); ring(128, 128, 20); },
    shoe() {
      g.beginPath(); g.moveTo(128, 6); g.bezierCurveTo(196, 6, 204, 78, 184, 122); g.bezierCurveTo(174, 146, 178, 168, 178, 206); g.bezierCurveTo(178, 262, 88, 262, 86, 206); g.bezierCurveTo(86, 168, 84, 146, 74, 116); g.bezierCurveTo(60, 68, 66, 6, 128, 6); g.fill();
      g.save(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 9; for (const y of [40, 62, 84, 106]) way([78, y + 7], [130, y - 7], [184, y + 7]); for (const y of [200, 220]) way([98, y], [166, y]); g.lineWidth = 12; way([84, 152], [178, 146]); g.restore();
    },
    moon() { g.beginPath(); g.arc(120, 128, 100, 0.95, 5.33); g.bezierCurveTo(70, 70, 70, 186, 178, 209); g.fill(); },
    wave() { way(...Array.from({ length: 41 }, (_, i) => [22 + i * 5.3, 100 - 44 * Math.sin(i / 40 * Math.PI * 4)])); way(...Array.from({ length: 41 }, (_, i) => [22 + i * 5.3, 178 - 44 * Math.sin(i / 40 * Math.PI * 4)])); },
  });
  Object.assign(draw, {
    // the front of a bus; ten eleven
    bus() { way([44, 206], [44, 60], [64, 30], [192, 30], [212, 60], [212, 206], [44, 206]); way([62, 74], [194, 74], [194, 138], [62, 138], [62, 74]); way([128, 74], [128, 138]); dots([72, 174], [184, 174]); way([70, 222], [96, 222]); way([160, 222], [186, 222]); },
    clock() { const y0 = 72, y1 = 184; for (const x of [34, 164, 222]) way([x - 14, y0 + 20], [x, y0], [x, y1]); way([72, y0], [116, y0], [116, y1], [72, y1], [72, y0]); dots([140, 104], [140, 152]); way([24, 222], [232, 222]); },
  });
  g.lineWidth = 17; DOODLES.forEach((k, i) => { g.save(); g.translate(i * S, 32); draw[k](); g.restore(); });
  // the grain of the road shows through
  g.globalCompositeOperation = 'destination-out'; let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26000; i++) { g.globalAlpha = 0.25 + rnd() * 0.6; g.fillRect(rnd() * cv.width, rnd() * cv.height, 1 + rnd() * 3, 1 + rnd() * 3); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
const box = (parts, w, h, d, x, y, z, hex) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: hex, roughness: 0.55 })); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parts.add(m); return m; };
function van(p) {
  const g = new THREE.Group();
  box(g, p.hx * 2, 1.45, p.hz * 2 - 1, 0, 1.2, -0.45, 0x2f6f6a);                     // body
  box(g, p.hx * 2 - 0.06, 0.75, 1.05, 0, 0.85, p.hz - 0.5, 0x2f6f6a);                // nose
  box(g, p.hx * 2 - 0.1, 0.5, 0.08, 0, 1.55, p.hz - 0.93, 0x1a2230).rotation.x = -0.25;
  box(g, p.hx * 2 + 0.02, 0.22, p.hz * 2 - 0.9, 0, 0.98, -0.45, 0xf4efe0);           // stripe
  box(g, 0.06, 0.85, 1.7, p.hx + 0.01, 1.32, -0.7, 0x2a211c);                        // the hatch, open on the plaza side
  const awn = box(g, 1.1, 0.05, 1.9, p.hx + 0.5, 1.95, -0.7, 0xff9a4d); awn.rotation.z = -0.22;
  for (const [i, c] of [0xff5a36, 0x58c4ff, 0xffd84d, 0x4dffc3].entries()) box(g, 0.05, 0.62, 0.18, p.hx + 0.06, 1.3, -1.35 + i * 0.42, c);   // decks for sale
  const tyre = new THREE.CylinderGeometry(0.34, 0.34, 0.22, 16), black = new THREE.MeshStandardMaterial({ color: 0x15151a, roughness: 0.9 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const m = new THREE.Mesh(tyre, black); m.rotation.z = Math.PI / 2; m.position.set(x * (p.hx - 0.08), 0.34, z * (p.hz - 0.85)); g.add(m); }
  return g;
}
// Odell's gauge: a board as tall as the river is deep, a mark every ten centimeters, a number every meter. Up to the third it is a little stained
function gauge() {
  const g = new THREE.Group(), cv = document.createElement('canvas'); cv.width = 168; cv.height = 1120; const c = cv.getContext('2d'), Y = (m) => 1120 - m * 200;
  c.fillStyle = '#f0eadb'; c.fillRect(0, 0, 168, 1120); c.fillStyle = 'rgba(122,92,58,.3)'; c.fillRect(0, Y(3), 168, 600); c.fillStyle = 'rgba(122,92,58,.35)'; c.fillRect(0, Y(0.4), 168, 90);
  c.font = '700 150px "Chakra Petch", sans-serif'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillStyle = '#20242c';
  for (let i = 0; i <= 55; i++) c.fillRect(0, Y(i / 10) - 4, i % 10 === 0 ? 62 : i % 5 === 0 ? 44 : 24, 8); for (let m = 1; m <= 5; m++) { c.fillStyle = m === 3 ? '#c8402c' : '#20242c'; c.fillText(m, 160, Y(m)); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  box(g, 0.14, 5.7, 0.8, 0, 2.8, 0, 0x6b6257); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 5.6), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 })); m.rotation.y = -Math.PI / 2; m.position.set(-0.08, 2.8, 0); g.add(m); return g;
}
// The gate at the bottom of the river: a steel frame from bank to bank, a rack of bars that slides up in it (userData.rack), and the wheel
function sluice(p, world) {
  const g = new THREE.Group(), rack = g.userData.rack = new THREE.Group(), rust = 0x8a4a2c, steel = 0x5c6670, y = (x) => world.height(p.x + x, p.z), n = Math.floor((p.hx * 2) / 0.62), top = 0.2;
  for (const s of [-1, 1]) { box(g, 0.5, 5.6, 0.6, s * (p.hx + 0.5), 2.4, 0, steel); box(g, 1.3, 0.3, 1.3, s * (p.hx + 0.5), 0.15, 0, 0x9a948a); } box(g, p.hx * 2 + 1.6, 0.5, 0.5, 0, 5.1, 0, steel);
  const at = Array.from({ length: n }, (_, i) => -p.hx + 0.5 + ((p.hx * 2 - 1) * i) / (n - 1)).map((x) => [x, y(x) + 0.06]).filter(([, f]) => f < top - 0.4), bars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 1, 0.09), new THREE.MeshStandardMaterial({ color: rust, roughness: 0.8, metalness: 0.2 }), at.length), M = new THREE.Matrix4();
  at.forEach(([x, f], i) => bars.setMatrixAt(i, M.makeScale(1, top - f, 1).setPosition(x, (top + f) / 2, 0))); bars.castShadow = true; bars.frustumCulled = false; rack.add(bars);
  const w = at.at(-1)[0] - at[0][0]; box(rack, w + 0.6, 0.2, 0.2, 0, top, 0, rust); for (const h of [-2.4, -4.9]) { const q = at.filter(([, f]) => f < h - 0.3).map(([x]) => x); box(rack, q.at(-1) - q[0] + 0.3, 0.16, 0.16, (q.at(-1) + q[0]) / 2, h, 0, rust); } g.add(rack);
  // the wheel, where two people can get at it from the river's edge
  const wheel = g.userData.wheel = new THREE.Group(), red = new THREE.MeshStandardMaterial({ color: 0xc8402c, roughness: 0.5 }); wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 8, 28), red)); for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.06, 0.05), red); b.rotation.z = (i * Math.PI) / 3; wheel.add(b); }
  wheel.position.set(-(p.hx + 0.5), 1.25, -0.42); g.add(wheel); return g;
}
// The gray box on the sidewalk by the plaza: a cabinet on a plinth, vents, a warning nobody has read, and the lever on its side
function switchBox(p) {
  const g = new THREE.Group(), gray = 0x8b9196, w = p.hx * 2, d = p.hz * 2;
  box(g, w + 0.12, 0.12, d + 0.12, 0, 0.06, 0, 0x9a948a); box(g, w, p.h - 0.2, d, 0, 0.12 + (p.h - 0.2) / 2, 0, gray); box(g, w + 0.08, 0.07, d + 0.1, 0, p.h - 0.04, 0, 0x767c82);
  for (const x of [-1, 1]) box(g, w / 2 - 0.05, p.h - 0.36, 0.025, x * w / 4, 0.12 + (p.h - 0.2) / 2, -p.hz - 0.01, 0x959ba0);
  for (let i = 0; i < 4; i++) box(g, 0.3, 0.018, 0.02, -w / 4, p.h - 0.34 - i * 0.05, -p.hz - 0.03, 0x4b5055);
  box(g, 0.16, 0.14, 0.015, w / 4, p.h - 0.42, -p.hz - 0.03, 0xffd23f); box(g, 0.03, 0.12, 0.05, 0.05, 0.75, -p.hz - 0.04, 0x3a3e42);
  box(g, 0.05, 0.26, 0.16, p.hx + 0.03, 0.95, 0, 0x4b5055); const arm = new THREE.Group(); box(arm, 0.035, 0.3, 0.04, 0, 0.15, 0, 0x3a3e42); box(arm, 0.06, 0.09, 0.07, 0, 0.32, 0, 0xc8402c); arm.position.set(p.hx + 0.08, 0.95, 0); g.add(arm);
  return { root: g, arm };
}
function cart(p) {
  const g = new THREE.Group();
  box(g, p.hx * 2, 0.95, p.hz * 2, 0, 0.6, 0, 0xd8342c);
  box(g, p.hx * 2 + 0.2, 0.07, p.hz * 2 + 0.2, 0, 1.11, 0, 0xf4efe0);
  for (const x of [-1, 1]) box(g, 0.05, 1.2, 0.05, x * (p.hx - 0.1), 1.7, -p.hz + 0.1, 0x8a5a3c);
  const awn = box(g, p.hx * 2 + 0.6, 0.06, p.hz * 2 + 0.7, 0, 2.3, 0.1, 0xffd84d); awn.rotation.x = 0.14;
  const steam = new THREE.CylinderGeometry(0.3, 0.3, 0.18, 18), wood = new THREE.MeshStandardMaterial({ color: 0xd9b27a, roughness: 0.8 });
  for (const [x, n] of [[-0.8, 3], [0, 2], [0.75, 4]]) for (let i = 0; i < n; i++) { const m = new THREE.Mesh(steam, wood); m.position.set(x, 1.24 + i * 0.19, 0); m.castShadow = true; g.add(m); }
  return g;
}

// A face for somebody you talk to (the riders seen from behind have none): eyes that blink, brows, a nose, a
// mouth that moves with the words, hair under the hat. The head faces +x.
const dot = (tone, r, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(tint(new THREE.SphereGeometry(r, 8, 6), tone)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); return m; };
function face(sk, look) {
  const g = new THREE.Group();
  sk.setGear({ skin: { color: look.skin }, dye: { color: look.hair }, hair: { cut: look.cut || (look.long ? 'long' : 'short') } });
  const eyes = [-1, 1].map((z) => { const e = new THREE.Group(); e.position.set(EYE.x - 0.0035, EYE.y, z * EYE.z); e.add(dot('pale', 0.02, 0, 0, 0, 0.55, 0.66, 1), dot('ink', 0.0095, 0.0085, -0.0005, 0, 0.45, 1.05, 1)); g.add(e); return e; });
  const brows = [-1, 1].map((z) => { const b = dot('hair', 0.024, 0.106, 0.036, z * 0.044, 0.35, 0.22, 1); b.rotation.x = z * (look.brow || 0); g.add(b); return b; });
  const mouth = dot('ink', 0.026, 0.098, -0.063, 0, 0.4, 0.2, 1); g.add(mouth);
  if (look.beard) g.add(new THREE.Mesh(riderGeo.beard()));
  if (look.glasses) for (const z of [-1, 1]) { const r = new THREE.Mesh(tint(new THREE.TorusGeometry(0.029, 0.0045, 6, 18), 'ink')); r.position.set(0.116, 0.003, z * 0.043); r.rotation.y = Math.PI / 2; g.add(r); }
  g.traverse((o) => { if (o.isMesh) o.material = sk.matte; });      // the whole face in the draw that has the skin
  sk.parts.head.add(g);
  return { eyes, mouth, brows, blink: Math.random() * 3 };
}

// A pigeon, facing +z: wings that beat in the air and fold on the ground
function bird(c) {
  const g = new THREE.Group(), mat = (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.7 }), ball = (hex, r, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), mat(hex)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); return m; };
  ball(c.color, 0.13, 0, 0.2, 0, 0.85, 0.85, 1.5); ball('#4f7f78', 0.075, 0, 0.31, 0.15, 0.9, 1.25, 0.9); const head = ball('#6b7088', 0.062, 0, 0.41, 0.19, 1, 1, 1.1);
  ball('#ffb86b', 0.02, 0, 0.4, 0.27, 0.7, 0.6, 1.8); for (const x of [-1, 1]) { ball('#ff7a3c', 0.013, x * 0.05, 0.425, 0.215, 1, 1, 1); ball('#e0634f', 0.012, x * 0.04, 0.05, 0.02, 1, 5, 1); }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.2), mat('#5a5e73')); tail.position.set(0, 0.2, -0.26); tail.rotation.x = 0.2; g.add(tail);
  const wings = [-1, 1].map((x) => { const p = new THREE.Group(), w = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.018, 0.2), mat('#777c93')), tip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.014, 0.15), mat('#3d4152')); w.position.x = x * 0.17; tip.position.set(x * 0.39, 0, -0.02); p.position.set(x * 0.08, 0.26, 0); p.add(w, tip); g.add(p); return p; });
  g.scale.setScalar(1.35); return { root: g, wings, head };
}

// Teo's cart: a tank, a bucket, two brushes and the orange light you see coming. Its light is only ever seen, it lights nothing
function washer() {
  const g = new THREE.Group(), paint = 0x4fae62, black = new THREE.MeshStandardMaterial({ color: 0x15151a, roughness: 0.9 });
  box(g, 0.62, 0.5, 0.95, 0, 0.62, 0, 0xf0efe6); box(g, 0.66, 0.14, 1.0, 0, 0.36, 0, paint); box(g, 0.4, 0.06, 0.4, 0, 0.9, 0.18, paint);
  for (const x of [-1, 1]) box(g, 0.035, 0.5, 0.035, x * 0.27, 0.98, -0.6, 0x8b8f98).rotation.x = -0.5; box(g, 0.58, 0.04, 0.04, 0, 1.2, -0.72, 0x2a2d35);
  const wheel = new THREE.CylinderGeometry(0.2, 0.2, 0.08, 18); for (const x of [-1, 1]) for (const z of [-0.3, 0.32]) { const w = new THREE.Mesh(wheel, black); w.rotation.z = Math.PI / 2; w.position.set(x * 0.35, 0.2, z); g.add(w); }
  const brush = new THREE.CylinderGeometry(0.24, 0.3, 0.12, 20), hair = new THREE.MeshStandardMaterial({ color: 0x2f4a86, roughness: 1 }), spin = [-1, 1].map((x) => { const b = new THREE.Mesh(brush, hair); b.position.set(x * 0.24, 0.07, 0.66); g.add(b); return b; });
  const pole = box(g, 0.03, 1.35, 0.03, 0.4, 0.95, -0.32, 0xc49a62); pole.rotation.z = -0.1; box(g, 0.3, 0.1, 0.08, 0.47, 1.62, -0.32, 0x2f4a86);
  box(g, 0.04, 0.45, 0.04, -0.2, 1.1, 0.1, 0x2a2d35); const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.13, 14), new THREE.MeshStandardMaterial({ color: 0xff9a2e, emissive: 0xff8a1e, emissiveIntensity: 1, roughness: 0.3 })); lamp.position.set(-0.2, 1.38, 0.1); g.add(lamp);
  return { root: g, lamp, spin };
}

// Lou's machine: a tank of yellow, a box that guides the paint, an arm out in front to steer by, and the same orange light
function liner() {
  const g = new THREE.Group(), black = new THREE.MeshStandardMaterial({ color: 0x15151a, roughness: 0.9 }), steel = 0x9aa0aa, yellow = 0xffd23f, mat = (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.55 });
  box(g, 0.5, 0.1, 1.05, 0, 0.3, 0, 0x2a2d35); const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.52, 20), mat('#ffd23f')); tank.position.set(0, 0.62, 0.12); g.add(tank);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.07, 20), mat('#e9e4d4')); lid.position.set(0, 0.91, 0.12); g.add(lid); box(g, 0.34, 0.26, 0.3, 0, 0.48, -0.32, 0x3a3f4b); box(g, 0.2, 0.14, 0.24, 0.36, 0.1, 0.05, yellow);
  for (const x of [-1, 1]) box(g, 0.035, 0.62, 0.035, x * 0.2, 0.88, -0.66, steel).rotation.x = -0.45; box(g, 0.5, 0.045, 0.045, 0, 1.15, -0.8, 0x2a2d35);
  box(g, 0.025, 0.025, 1.1, 0.36, 0.3, 0.9, steel); box(g, 0.02, 0.2, 0.02, 0.36, 0.2, 1.42, 0xff5a3c);
  const wheel = new THREE.CylinderGeometry(0.17, 0.17, 0.07, 18), spin = []; for (const [x, z] of [[-0.29, -0.34], [0.29, -0.34], [0, 0.5]]) { const w = new THREE.Mesh(wheel, black); w.rotation.z = Math.PI / 2; w.position.set(x, 0.17, z); g.add(w); }
  box(g, 0.035, 0.32, 0.035, -0.19, 0.76, -0.36, 0x2a2d35); const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.13, 14), new THREE.MeshStandardMaterial({ color: 0xff9a2e, emissive: 0xff8a1e, emissiveIntensity: 1, roughness: 0.3 })); lamp.position.set(-0.19, 0.98, -0.36); g.add(lamp);
  return { root: g, lamp, spin, push: true };
}
const KITS = { washer, liner };

export class StoryView {
  // homes: { id: { at, yaw } | null } (StoryLog.home), who lives where by now; null: not in the city
  constructor(scene3d, world, chapter, cast, props, homes) {
    this.homes = homes; this.s3 = scene3d; this.world = world; this.root = new THREE.Group(); this.cast = cast; this.people = new Map(); this.t = 0;
    for (const p of props) { const g = p.kind === 'van' ? van(p) : p.kind === 'gauge' ? gauge() : p.kind === 'gate' ? (this.sluice = sluice(p, world)) : p.kind === 'switch' ? (this.lever = switchBox(p)).root : cart(p); g.position.set(p.x, p.kind === 'gate' ? 0 : world.height(p.x + (p.kind === 'gauge' ? -1 : p.hx + 1), p.z), p.z); g.userData.prop = p; this.root.add(g); }
    const glow = (o = {}) => new THREE.MeshBasicMaterial({ color: LIME, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true, ...o });
    this.beam = new THREE.Mesh(beamGeometry(), glow({ vertexColors: true, opacity: 0.55 })); this.beam.visible = false; this.beam.renderOrder = 12; this.root.add(this.beam);
    const ring = new THREE.TorusGeometry(2.4, 0.07, 8, 44);
    this.rings = [0, 1].map((i) => { const m = new THREE.Mesh(ring, glow({ opacity: i ? 0.3 : 0.95 })); m.visible = false; this.root.add(m); return m; });
    this.itemGeo = new THREE.OctahedronGeometry(0.26); this.itemMat = new THREE.MeshStandardMaterial({ color: 0xffd84d, emissive: 0xffb020, emissiveIntensity: 0.7, roughness: 0.3, metalness: 0.4 });
    this.items = [];
    const sg = new THREE.CircleGeometry(0.34, 24), sm = new THREE.MeshBasicMaterial({ map: stickerTexture(), side: THREE.DoubleSide, forceSinglePass: true, transparent: true });
    this.stickers = chapter.stickers.map(([x, z]) => { const m = new THREE.Mesh(sg, sm); m.position.set(x, world.height(x, z) + 0.95, z); m.visible = false; this.root.add(m); return m; });
    lampAll(this.root);
    scene3d.scene.add(this.root);
  }
  // somebody, made the first time they come into sight
  person(id) {
    let q = this.people.get(id);
    if (!q) {
      const c = this.cast[id], sk = buildSkater({ deck: c.look.deck, face: false }); sk.setGear(lookOf(c.look)); const f = face(sk, c.look);
      lampAll(sk.root); fuse(sk.root); this.root.add(sk.root);
      const tag = nameTag(c.name, c.color); tag.position.set(0, 2.3, 0); sk.root.add(tag); if (c.size) sk.root.scale.setScalar(c.size);
      const a = this.at(id), s = createSkater(this.world, { x: a.x, z: a.z, yaw: a.yaw }); s.walk = { v: 0, vy: 0, air: false, climb: 0, dist: 0 };
      q = { id, c, sk, s, tag, face: f, mark: null, bubble: null }; if (KITS[c.kit]) { q.kit = KITS[c.kit](); lampAll(q.kit.root); this.root.add(q.kit.root); } this.people.set(id, q);
      sk.root.visible = false;
    }
    return q;
  }
  // where somebody is; `here`: they can be met there
  at(id) { const c = this.cast[id], h = this.aboard === id ? null : this.homes[id], m = this.aboard === id ? null : this.moved && this.moved[id], q = m || (h ? h.at : c.at); return { x: q[0], z: q[1], yaw: m && m.length > 2 ? m[2] : h ? h.yaw : c.yaw, posed: !!m && m.length > 2, here: !!(m || h) }; }
  // who stands somewhere else for now (the finale): { id: [x, z, yaw?] }, with a yaw they keep looking that way
  move(map, homes = this.homes) {
    this.moved = map || null; this.homes = homes;
    for (const q of this.people.values()) if (!q.riding) { const p = this.at(q.id); q.s.pos = { x: p.x, y: this.world.height(p.x, p.z), z: p.z }; }
  }
  // how high somebody who rides is looking from: where they were a moment ago, so a bridge over them stays over them
  eyeOf(q, a) { const o = q.s.pos; return q.riding && Math.hypot(o.x - a.x, o.z - a.z) < 6 ? o.y + 1 : undefined; }
  // the gate at the bottom of the river: up, or down as it was for twenty-two years
  gate(up, dt) { const g = this.sluice; if (!g) return; const y = g.userData.rack.position, k = y.y + Math.max(-dt * 1.4, Math.min(dt * 1.4, (up ? 4.2 : 0) - y.y)); y.y = dt ? k : up ? 4.2 : 0; g.userData.wheel.rotation.z = y.y * 3; }
  say(id, text) {
    const q = this.person(id); this.hush(q);
    q.bubble = speechBubble(text); q.said = performance.now(); q.sk.root.add(q.bubble);
  }
  hush(q) { if (q.bubble) { q.sk.root.remove(q.bubble); q.bubble.material.map.dispose(); q.bubble.material.dispose(); q.bubble = null; } }
  // an exclamation over whoever has something for you: lime for the story, blue for a side job
  setMark(q, kind) {
    if ((q.markKind || null) === kind) return; q.markKind = kind;
    if (q.mark) { q.sk.root.remove(q.mark); q.mark.material.map.dispose(); q.mark.material.dispose(); q.mark = null; }
    if (!kind) return;
    const cv = document.createElement('canvas'); cv.width = cv.height = 96; const g = cv.getContext('2d');
    g.fillStyle = kind === 'main' ? '#c8ff2e' : '#58c4ff'; g.beginPath(); g.moveTo(48, 92); g.lineTo(10, 44); g.lineTo(48, 4); g.lineTo(86, 44); g.closePath(); g.fill();
    g.fillStyle = '#14160a'; g.font = '700 52px "Chakra Petch", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(kind === 'main' ? '!' : '?', 48, 48);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    q.mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); q.mark.scale.set(0.55, 0.55, 1); q.mark.renderOrder = 6; q.sk.root.add(q.mark);
  }
  setItems(list, r = 0) {
    while (this.items.length < list.length) { const m = new THREE.Mesh(this.itemGeo, this.itemMat); lampAll(m); this.root.add(m); this.items.push(m); }
    this.items.forEach((m, i) => { const q = list[i]; m.userData.on = !!q; m.visible = !!q; if (q) m.position.set(q.x, (q.y ?? this.world.height(q.x, q.z)) + 0.75, q.z); });
  }
  // the light over the place to be (null: none), and the next two rings of a route
  setTarget(p) { this.beam.visible = !!p; if (p) this.beam.position.set(p.x, this.world.height(p.x, p.z), p.z); }
  setRings(pts) {
    this.rings.forEach((m, i) => {
      const q = pts && pts[i]; m.visible = !!q; if (!q) return;
      m.position.set(q[0], (q[3] !== undefined ? q[3] : this.world.height(q[0], q[1]) + 1) + 0.6, q[1]);
      const to = pts[i + 1] || pts[i - 1]; if (to) m.lookAt(to[0], m.position.y, to[1]);
    });
  }
  // little lights in the dark: the lamps that want waking, and the wheels of whoever rides with you. list: [{ x, y, z, k }]
  setGlows(list) {
    if (!this.glows) { if (!list.length) return; const g = lampHalos(Array.from({ length: 28 }, () => ({ x: 0, y: 0, z: 0 }))); g.material.size = 2; g.material.opacity = 1; g.visible = true; g.frustumCulled = false; g.name = 'glows'; this.root.add(g); this.glows = g; }
    const { position: P, color: C } = this.glows.geometry.attributes, n = Math.min(28, list.length); this.glows.visible = n > 0; this.glows.geometry.setDrawRange(0, n); if (!n) return;
    for (let i = 0; i < n; i++) { const q = list[i]; P.setXYZ(i, q.x, q.y, q.z); C.setXYZ(i, q.k, q.k * 0.86, q.k * 0.55); } P.needsUpdate = C.needsUpdate = true;
  }
  // chalk lines (chalk.js) and the drawings by them, all in one mesh; ink: another colour than Juno's. A drawing with a
  // height is on a wall: its yaw is the way the wall faces
  setChalk(lines, doodles = [], ink = null) {
    const sig = lines.map((l) => l.join()).join('|') + doodles.join('|') + ink; if (sig === this.chalkSig) return; this.chalkSig = sig;
    if (!lines.length && !doodles.length) { if (this.chalk) this.chalk.visible = false; return; }
    const n = DOODLES.length, top = 32 / 288, W = this.world, height = (x, z) => W.height(x, z), out = { pos: [], uv: [], idx: [] };
    for (const l of lines) strip(l, height, out);
    for (let i = 0; i < out.uv.length; i += 2) { out.uv[i] /= 9; out.uv[i + 1] = 1 - out.uv[i + 1] * top; }
    for (const [kind, x, z, yaw, up] of doodles) {
      const c = DOODLES.indexOf(kind), k = out.pos.length / 3, h = CHALK.doodle / 2, s = Math.sin(yaw), co = Math.cos(yaw);
      for (const [a, b] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { if (up) { out.pos.push(x + a * CHALK.foot * co, up + b * CHALK.foot, z - a * CHALK.foot * s); out.uv.push((c + (a + 1) / 2) / n, b > 0 ? 1 - top : 0); continue; } const X = x - a * h * co + b * h * s, Z = z + a * h * s + b * h * co; out.pos.push(X, height(X, Z) + CHALK.lift, Z); out.uv.push((c + (a + 1) / 2) / n, b > 0 ? 1 - top : 0); }
      out.idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
    if (!this.chalk) {
      this.chalk = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ map: chalkTexture(), transparent: true, depthWrite: false, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
      this.chalk.material.emissiveIntensity = this.dark ? 0.5 : 0; this.chalk.receiveShadow = true; this.chalk.renderOrder = 3; lampAll(this.chalk); this.root.add(this.chalk);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2)); g.setIndex(out.idx);
    g.setAttribute('normal', new THREE.Float32BufferAttribute(out.pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    this.chalk.geometry.dispose(); this.chalk.geometry = g; this.chalk.visible = true; this.chalk.material.opacity = 0.92; this.chalk.material.color.set(ink || '#c078ff'); this.chalk.material.emissive.copy(this.chalk.material.color);
  }
  // paint you can still make out by street light
  night(on) { this.dark = on; if (this.chalk) this.chalk.material.emissiveIntensity = on ? 0.5 : 0; }
  // the rain (or Teo's brush) takes the chalk with it over `dur` seconds; false: it is all there again
  washOff(wash, dur = 6) { this.wash = wash ? { t: 0, dur } : null; if (this.chalk && !wash) this.chalk.material.opacity = 0.92; }
  fall(dt) { if (this.wash && this.chalk) { this.wash.t += dt; this.chalk.material.opacity = 0.92 * Math.max(0, 1 - this.wash.t / (this.wash.dur * 0.85)); } }
  // the sheet on the lot (screen.js), from when it hangs there; what: Reel.at(), or null
  film(up, what, p) {
    if (!up) { if (this.sheet) this.sheet.root.visible = false; return; }
    if (!this.sheet) { this.sheet = new Sheet(this.world); this.root.add(this.sheet.root); }
    this.sheet.show(what, !!this.dark, p);
  }
  // the pigeon: on the pavement at home, or a little over head height on the way somewhere
  fly(id, dt, p, ride) {
    const c = this.cast[id], a = ride || { x: c.at[0], z: c.at[1], yaw: c.yaw + 0.5 * Math.sin(this.t * 0.4) }, d = Math.hypot(a.x - p.x, a.z - p.z);
    if (!ride && d > SEE) { if (this.bird) this.bird.root.visible = false; return; }
    if (!this.bird) { this.bird = bird(c); const t = this.bird.tag = nameTag(c.name, c.color); t.position.set(0, 0.95, 0); this.bird.root.add(t); lampAll(this.bird.root); this.root.add(this.bird.root); this.bird.y = null; }
    const b = this.bird, y = ride ? (ride.y ?? this.world.height(a.x, a.z)) + 2.3 + 0.12 * Math.sin(this.t * 5) : this.world.height(a.x, a.z), beat = ride ? Math.sin(this.t * 17) * 0.75 + 0.15 : 0;
    b.y = b.y === null || Math.abs(b.y - y) > 12 ? y : b.y + (y - b.y) * Math.min(1, dt * 5);
    b.root.visible = true; b.tag.visible = !(ride && ride.quiet); b.root.position.set(a.x, b.y, a.z); b.root.rotation.y = a.yaw;
    b.wings.forEach((w, i) => { const s = i ? 1 : -1; w.rotation.z = ride ? s * beat : -s * 1.35; w.rotation.y = ride ? 0 : s * 0.5; });
    b.head.position.z = 0.19 + (ride ? 0 : 0.035 * Math.max(0, Math.sin(this.t * 6) * Math.sin(this.t * 0.9)));
  }
  // the name over the bus (the street draws the bus itself: trafficview.js)
  sign(id, ride, p) {
    // (up close you can read it on the bus)
    if (!ride || Math.hypot(ride.x - p.x, ride.z - p.z) < 9) { if (this.busTag) this.busTag.visible = false; return; }
    if (!this.busTag) { this.busTag = nameTag(this.cast[id].name, this.cast[id].color); this.root.add(this.busTag); }
    this.busTag.visible = true; this.busTag.position.set(ride.x, this.world.height(ride.x, ride.z) + 3.65, ride.z);
  }
  // p: you; o: { marks(id), found(i), show (somebody hidden to show), face (somebody turned to you), riders: [{ who, pose }] }
  update(dt, p, o) {
    this.t += dt; this.fall(dt); const now = performance.now(), rides = (id) => { const r = o.riders.find((q) => q.who === id); return r ? r.pose : null; };
    for (const id of Object.keys(this.cast)) {
      const riding = rides(id); if (this.cast[id].bird) { this.fly(id, dt, p, riding); continue; }
      if (this.cast[id].bus) { this.sign(id, riding, p); continue; }
      const home = this.at(id), a = riding || home;
      const d = Math.hypot(a.x - p.x, a.z - p.z), show = o.show === id || (d < SEE && home.here) || !!riding || o.face === id;
      let q = this.people.get(id);
      if (!show) { if (q) { q.sk.root.visible = false; if (q.kit) q.kit.root.visible = false; } continue; }
      if (!q) q = this.person(id);
      q.sk.root.visible = true; const s = q.s; s.time += dt;
      if (riding) {
        s.walk = null; s.pos = { x: riding.x, y: riding.y ?? this.world.height(riding.x, riding.z, false, this.eyeOf(q, riding)), z: riding.z }; s.yaw = riding.yaw; s.vel = { x: Math.sin(riding.yaw) * riding.v, y: 0, z: Math.cos(riding.yaw) * riding.v };
        s.pushPhase = riding.v > 0.5 ? (s.time / 0.62) % 1 : 0; q.riding = true;
      } else {
        if (q.riding || !s.walk) { q.riding = false; s.walk = { v: 0, vy: 0, air: false, climb: 0, dist: 0 }; s.pushPhase = 0; s.vel = { x: 0, y: 0, z: 0 }; s.pos = { x: a.x, y: this.world.height(a.x, a.z), z: a.z }; }
        // they turn to look at you when you come by
        const want = (d < 14 && home.here && !home.posed) || o.face === id ? Math.atan2(p.x - a.x, p.z - a.z) : home.yaw, e = wrapAngle(want - s.yaw);
        s.yaw = wrapAngle(s.yaw + Math.sign(e) * Math.min(Math.abs(e), dt * Math.min(3.2, 0.4 + Math.abs(e) * 3)));
      }
      // somebody you talk to at night: enough light on them to see who it is
      const lit = !!this.dark && (o.face === id || !!o.lit);
      if (lit !== !!q.lit) { q.lit = lit; q.sk.root.traverse((m) => { const M = m.material; if (!m.isMesh || !M || !M.emissive || M.isMeshBasicMaterial || M.emissiveMap) return; if (!M.userData.own) M.userData.own = { c: M.emissive.clone(), i: M.emissiveIntensity }; if (lit) { if (M === q.sk.matte) M.emissive.set(this.cast[id].look.skin); else M.emissive.copy(M.color); M.emissiveIntensity = 0.2; } else { M.emissive.copy(M.userData.own.c); M.emissiveIntensity = M.userData.own.i; } }); }
      if (q.kit) {
        // it stands at their elbow, the light going round; or it goes in front of them, if it is one to push
        const k = q.kit, on = riding && k.push, X = on ? a.x + Math.sin(a.yaw) * 1.35 : home.x + Math.cos(home.yaw) * 1.05 - Math.sin(home.yaw) * 0.35, Z = on ? a.z + Math.cos(a.yaw) * 1.35 : home.z - Math.sin(home.yaw) * 1.05 - Math.cos(home.yaw) * 0.35;
        k.root.visible = !riding || !!on; k.root.position.set(X, this.world.height(X, Z), Z); k.root.rotation.y = on ? a.yaw : home.yaw + 0.25; k.lamp.material.emissiveIntensity = (this.dark ? 5 : 0.9) * Math.max(0.12, Math.sin(this.t * 4.6)); if (this.dark) for (const b of k.spin) b.rotation.y = this.t * 7;
      }
      const f = q.face, talk = o.speak === id; f.blink -= dt; if (f.blink < -0.13) f.blink = 1.6 + Math.random() * 3.4;
      for (const e of f.eyes) e.scale.y = f.blink < 0 ? 0.12 : 1;
      f.mouth.scale.y = talk ? 0.35 + 0.65 * Math.abs(Math.sin(this.t * 13) * Math.sin(this.t * 7.3 + 1)) : 0.2;
      f.brows.forEach((b) => { b.position.y = 0.036 + (talk ? 0.006 * Math.sin(this.t * 4) : 0); });
      this.setMark(q, riding || o.talking ? null : o.marks(id));
      if (q.mark) q.mark.position.set(0, 2.85 + Math.sin(this.t * 3) * 0.07, 0);
      q.tag.visible = !o.talking && (riding ? !riding.quiet : home.here);   // (no names in your face from the ones beside you)
      if (q.bubble) {
        const age = now - q.said; if (age > BUBBLE_MS || o.talking) this.hush(q);
        else { const k = Math.min(1, age / 140); q.bubble.material.opacity = Math.min(k, (BUBBLE_MS - age) / 500); q.bubble.position.set(0, (q.mark ? 3.35 : 2.8), 0); }
      }
      q.sk.update({ ...s, time: now / 1000, five: o.five ? o.five('@' + id) : null }, dt, this.world);
    }
    const near = (m, r) => (m.position.x - p.x) ** 2 + (m.position.z - p.z) ** 2 < r * r;
    this.items.forEach((m, i) => { if (!m.userData.on) return; m.visible = near(m, ITEM_SEE); m.rotation.y = this.t * 2 + i; });
    this.stickers.forEach((m, i) => { m.visible = !o.found(i) && near(m, 46); if (m.visible) m.rotation.y = this.t * 1.4 + i; });
    if (this.beam.visible) { const d = Math.hypot(this.beam.position.x - p.x, this.beam.position.z - p.z); this.beam.material.opacity = Math.max(0, Math.min(0.55, (d - 6) / 18)) * (0.85 + 0.15 * Math.sin(this.t * 2.6)); }
    if (this.rings[0].visible) this.rings[0].material.opacity = 0.75 + 0.2 * Math.sin(this.t * 6);
  }
  dispose() {
    for (const q of this.people.values()) this.hush(q);
    this.s3.scene.remove(this.root);
    this.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) { if (m.map) m.map.dispose(); m.dispose(); } });
    this.people.clear();
  }
}
