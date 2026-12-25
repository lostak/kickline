// What story mode adds to the 3D city: the cast, Dess's van and Wen's cart, the light over where to go, the
// rings of a route, things to pick up, stickers, and whoever is riding: a rival, friends behind you, a pigeon. Everything far away is hidden, so
// most frames draw one or two of these.
import * as THREE from '../../vendor/three.module.min.js';
import { fuse } from '../fuse.js';
import { buildSkater, nameTag, speechBubble } from '../render.js';
import { lampAll } from '../nightlight.js';
import { createSkater, wrapAngle } from '../physics.js';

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
const dot = (r, hex, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), new THREE.MeshStandardMaterial({ color: hex, roughness: 0.45 })); m.position.set(x, y, z); m.scale.set(sx, sy, sz); return m; };
function face(sk, look) {
  const torso = sk.parts.torso, head = torso.children.find((c) => c.position.y === 0.7), g = new THREE.Group(); g.position.y = 0.7;
  head.material.color.set(look.skin);                             // (the hands and neck share it)
  const eyes = [-1, 1].map((z) => { const e = new THREE.Group(); e.position.set(0.1, 0.004, z * 0.042); e.add(dot(0.021, 0xf7f4ee, 0, 0, 0, 0.55, 1.1, 1), dot(0.0125, 0x1b1a22, 0.0075, 0, 0, 0.6, 1.15, 1)); g.add(e); return e; });
  const brows = [-1, 1].map((z) => { const b = dot(0.024, look.hair, 0.106, 0.036, z * 0.044, 0.35, 0.22, 1); b.rotation.x = z * (look.brow || 0); g.add(b); return b; });
  g.add(dot(0.017, look.skin, 0.115, -0.022, 0, 0.9, 1.05, 0.85));
  const mouth = dot(0.026, 0x5a2320, 0.098, -0.063, 0, 0.4, 0.2, 1); g.add(mouth);
  const hair = dot(0.124, look.hair, -0.036, 0.008, 0, 0.92, look.long ? 1.45 : 0.98, 1.02); if (look.long) hair.position.y = -0.03; g.add(hair);
  if (look.beard) g.add(dot(0.075, look.hair, 0.045, -0.085, 0, 0.8, 0.75, 1));
  if (look.beard) mouth.position.x = 0.106;
  if (look.glasses) for (const z of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.029, 0.0045, 6, 18), new THREE.MeshStandardMaterial({ color: 0x17171c, roughness: 0.3 })); r.position.set(0.116, 0.003, z * 0.043); r.rotation.y = Math.PI / 2; g.add(r); }
  torso.add(g);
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

export class StoryView {
  // homes: { id: { at, yaw } | null } (StoryLog.home), who lives where by now; null: not in the city
  constructor(scene3d, world, chapter, cast, props, homes) {
    this.homes = homes; this.s3 = scene3d; this.world = world; this.root = new THREE.Group(); this.cast = cast; this.people = new Map(); this.t = 0;
    for (const p of props) { const g = p.kind === 'van' ? van(p) : cart(p); g.position.set(p.x, world.height(p.x + p.hx + 1, p.z), p.z); g.userData.prop = p; this.root.add(g); }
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
      const c = this.cast[id], sk = buildSkater({ deck: c.look.deck }); sk.setGear(lookOf(c.look)); const f = face(sk, c.look);
      lampAll(sk.root); fuse(sk.root); this.root.add(sk.root);
      const tag = nameTag(c.name, c.color); tag.position.set(0, 2.3, 0); sk.root.add(tag);
      const a = this.at(id), s = createSkater(this.world, { x: a.x, z: a.z, yaw: a.yaw }); s.walk = { v: 0, vy: 0, air: false, climb: 0, dist: 0 };
      q = { id, c, sk, s, tag, face: f, mark: null, bubble: null }; this.people.set(id, q);
      sk.root.visible = false;
    }
    return q;
  }
  // where somebody is; `here`: they can be met there
  at(id) { const c = this.cast[id], h = this.homes[id], m = this.moved && this.moved[id], q = m || (h ? h.at : c.at); return { x: q[0], z: q[1], yaw: m && m.length > 2 ? m[2] : h ? h.yaw : c.yaw, posed: !!m && m.length > 2, here: !!(m || h) }; }
  // who stands somewhere else for now (the finale): { id: [x, z, yaw?] }, with a yaw they keep looking that way
  move(map, homes = this.homes) {
    this.moved = map || null; this.homes = homes;
    for (const q of this.people.values()) if (!q.riding) { const p = this.at(q.id); q.s.pos = { x: p.x, y: this.world.height(p.x, p.z), z: p.z }; }
  }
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
    this.items.forEach((m, i) => { const q = list[i]; m.userData.on = !!q; m.visible = !!q; if (q) m.position.set(q.x, this.world.height(q.x, q.z) + 0.75, q.z); });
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
  // p: you; o: { marks(id), found(i), show (somebody hidden to show), face (somebody turned to you), riders: [{ who, pose }] }
  update(dt, p, o) {
    this.t += dt; const now = performance.now(), rides = (id) => { const r = o.riders.find((q) => q.who === id); return r ? r.pose : null; };
    for (const id of Object.keys(this.cast)) {
      const riding = rides(id); if (this.cast[id].bird) { this.fly(id, dt, p, riding); continue; }
      const home = this.at(id), a = riding || home;
      const d = Math.hypot(a.x - p.x, a.z - p.z), show = o.show === id || (d < SEE && home.here) || !!riding || o.face === id;
      let q = this.people.get(id);
      if (!show) { if (q) q.sk.root.visible = false; continue; }
      if (!q) q = this.person(id);
      q.sk.root.visible = true; const s = q.s; s.time += dt;
      if (riding) {
        s.walk = null; s.pos = { x: riding.x, y: riding.y ?? this.world.height(riding.x, riding.z), z: riding.z }; s.yaw = riding.yaw; s.vel = { x: Math.sin(riding.yaw) * riding.v, y: 0, z: Math.cos(riding.yaw) * riding.v };
        s.pushPhase = riding.v > 0.5 ? (s.time / 0.62) % 1 : 0; q.riding = true;
      } else {
        if (q.riding || !s.walk) { q.riding = false; s.walk = { v: 0, vy: 0, air: false, climb: 0, dist: 0 }; s.pushPhase = 0; s.vel = { x: 0, y: 0, z: 0 }; s.pos = { x: a.x, y: this.world.height(a.x, a.z), z: a.z }; }
        // they turn to look at you when you come by
        const want = (d < 14 && home.here && !home.posed) || o.face === id ? Math.atan2(p.x - a.x, p.z - a.z) : home.yaw, e = wrapAngle(want - s.yaw);
        s.yaw = wrapAngle(s.yaw + Math.sign(e) * Math.min(Math.abs(e), dt * Math.min(3.2, 0.4 + Math.abs(e) * 3)));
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
      q.sk.update({ ...s, time: now / 1000 }, dt, this.world);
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
