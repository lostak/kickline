// What stands around Fogline Heights (hilltown.js) past the streets: the steps between the blocks, a hanging bridge over
// the mouth of the bay, a lighthouse on the far shore whose light goes round at night, sails on the water and a bank of fog coming in under the bridge. All
// of it is only looked at, never ridden on, and it is a handful of draw calls. bridgePlan and stepTreads are pure
// (tests/hilltown.accuracy.test.js).
import * as THREE from '../vendor/three.module.min.js';
import { drawSoarers } from './birdview.js';
import { SOAR } from './soar.js';
import { matter } from './matter.js';

export const BRIDGE = { x: -455, z0: 205, z1: 690, deck: 38, wide: 15, thick: 3.4, towers: [0.27, 0.73], tall: 108, sag: 58, hang: 11, colour: 0x4f9a8b };   // m, up from the water
/** Its parts: { boxes: [{ x, y, z, w, h, d, pitch }] }, y up from the water */
export function bridgePlan(B = BRIDGE) {
  const L = B.z1 - B.z0, boxes = [], at = (t) => B.z0 + t * L, [t0, t1] = B.towers, top = B.tall - 2, low = B.deck + 6;
  boxes.push({ x: B.x, y: B.deck - B.thick / 2, z: (B.z0 + B.z1) / 2, w: B.wide, h: B.thick, d: L });
  for (const s of [-1, 1]) boxes.push({ x: B.x + s * (B.wide / 2 - 0.3), y: B.deck + 0.7, z: (B.z0 + B.z1) / 2, w: 0.35, h: 1.4, d: L });
  // towers that lean together as they go up, three ties across each
  for (const t of B.towers) {
    const z = at(t), n = 5, foot = B.wide / 2 + 4.5, head = B.wide / 2 - 0.4;
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; boxes.push({ x: B.x + s * (foot + (head - foot) * k), y: -4 + (B.tall + 4) * k, z, w: 4.6 - 0.45 * i, h: (B.tall + 4) / n + 0.4, d: 6.6 - 0.6 * i }); }
    for (const y of [B.deck - 6, B.deck + 26, B.tall - 5]) boxes.push({ x: B.x, y, z, w: 2 * (foot + (head - foot) * ((y + 4) / (B.tall + 4))), h: 3.6, d: 3.2 });
    boxes.push({ x: B.x, y: -1, z, w: B.wide + 20, h: 6, d: 17 });
  }
  // the two cables, straight down to the shores and hanging between the towers, and what the deck hangs from
  const cable = (t) => { if (t < t0) return low + (top - low) * (t / t0) ** 1.15; if (t > t1) return low + (top - low) * ((1 - t) / (1 - t1)) ** 1.15; const k = (t - t0) / (t1 - t0); return top - (top - low) * 4 * k * (1 - k); };
  const n = 44; for (const s of [-1, 1]) { const x = B.x + s * (B.wide / 2 - 0.4);
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, dy = cable(b) - cable(a), dz = (b - a) * L; boxes.push({ x, y: (cable(a) + cable(b)) / 2, z: at((a + b) / 2), w: 1, h: 1, d: Math.hypot(dy, dz) + 0.3, pitch: -Math.atan2(dy, dz) }); }
    for (let z = B.z0 + B.hang; z < B.z1 - 2; z += B.hang) { const y = cable((z - B.z0) / L); if (y > B.deck + 2 && !B.towers.some((t) => Math.abs(at(t) - z) < 4)) boxes.push({ x, y: (y + B.deck) / 2, z, w: 0.3, h: y - B.deck, d: 0.3 }); }
  }
  return { boxes, cable };
}

export const TREAD = { rise: 0.15, least: 0.42 };
/** The treads of a flight down the line pts ([{ x, z }]), width wide: [{ x, z, y, d }], y the top, d how deep, on ground(x, z) */
export function stepTreads(pts, ground) {
  const out = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / l, uz = (b.z - a.z) / l, at = (u) => ground(a.x + ux * u, a.z + uz * u);
    for (let u = 0; u < l - 0.05;) { let d = TREAD.least; const y0 = at(u); while (d < 2.4 && Math.abs(at(Math.min(l, u + d)) - y0) < TREAD.rise) d += 0.1; d = Math.min(d, l - u); out.push({ x: a.x + ux * (u + d / 2), z: a.z + uz * (u + d / 2), y: at(u + d / 2), d, yaw: Math.atan2(ux, uz) }); u += d; }
  }
  return out;
}

const boxesOf = (list, mat, name) => {
  const M = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  list.forEach((b, i) => { M.setMatrixAt(i, m.compose(p.set(b.x, b.y, b.z), q.setFromEuler(e.set(b.pitch || 0, b.yaw || 0, 0)), s.set(b.w, b.h, b.d))); if (b.colour !== undefined) M.setColorAt(i, c.set(b.colour)); });
  M.name = name; M.computeBoundingSphere(); return M;
};

// The lighthouse: once round every ten seconds, seen from the town as a flash each time it comes past
export const LIGHT = { x: 215, z: 668, turn: 10, reach: 430 };
/** Which way it points at t seconds, and how much of it is in your eyes, looking from the foot of the hill (flash), and how much of the beam shows from the side: 0 to 1 */
export function lightAt(t) { const yaw = ((t / LIGHT.turn) % 1) * Math.PI * 2, home = Math.atan2(45 - LIGHT.x, 215 - LIGHT.z); const c = Math.max(0, Math.cos(yaw - home)); return { yaw, flash: c ** 40, side: 1 - c ** 6 }; }
/** On when the air is dark (its green, 0 to 1): not by day, nor in the last of the sun */
export const lampOf = (g) => Math.max(0, Math.min(1, (0.16 - g) / 0.1));

/** Draws it into `into`. world: the level's; sea: the height of the water; steps: [{ pts, width }]. Returns { tick(t, the air's color), mist } */
export function drawBay(into, world, { sea, steps = [] }) {
  const stone = new THREE.MeshStandardMaterial({ color: 0xb3ada0, roughness: 0.92 }), treads = [];
  for (const f of steps) for (const t of stepTreads(f.pts, (x, z) => world.natural(x, z))) treads.push({ x: t.x, y: t.y - 0.1, z: t.z, w: f.width + 0.2, h: 0.32, d: t.d - 0.02, yaw: t.yaw });
  if (treads.length) { const M = boxesOf(treads, stone, 'steps'); M.receiveShadow = true; into.add(M); }

  const paint = matter('oldpaint', { color: BRIDGE.colour }, false), bridge = boxesOf(bridgePlan().boxes.map((b) => ({ ...b, y: b.y + sea })), paint, 'bridge'); into.add(bridge);

  // the lighthouse, on the point across from the town
  const { x: lx, z: lz } = LIGHT, ly = world.far ? world.far(lx, lz) : sea, tower = [[2.9, 0, 9, '#f2efe6'], [2.55, 9, 7, '#b8452f'], [2.2, 16, 7, '#f2efe6'], [2.9, 23, 0.7, '#33383c'], [1.5, 23.7, 3, '#ffe9b0'], [1.9, 26.7, 1.3, '#33383c']];
  into.add(boxesOf(tower.map(([r, y, h, colour]) => ({ x: lx, y: ly + y + h / 2 - 1, z: lz, w: r * 2, h, d: r * 2, colour })).concat([{ x: lx + 9, y: ly + 2, z: lz + 3, w: 11, h: 5, d: 7, colour: '#e9e2d2' }]), new THREE.MeshStandardMaterial({ roughness: 0.8 }), 'lighthouse'));

  // its light: a beam that goes round, and a glare that swells as it comes past you
  const lamp = new THREE.MeshBasicMaterial({ color: 0xffe9b0, vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), beam = new THREE.Group(), rays = new THREE.BufferGeometry(), R = LIGHT.reach;
  const P = [], C = [], I = [];
  for (const [ux, uy, w] of [[1, 0, 0.06], [0, 1, 0.035]]) { const b = P.length / 3; for (const [s, z, c] of [[-1.3, 1.6, 0], [0, 1.6, 0.55], [1.3, 1.6, 0], [-w * R, R, 0], [0, R, 0], [w * R, R, 0]]) { P.push(ux * s, uy * s, z); C.push(c, c, c); } I.push(b, b + 1, b + 4, b, b + 4, b + 3, b + 1, b + 2, b + 5, b + 1, b + 5, b + 4); }      // (soft along both sides)
  rays.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); rays.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); rays.setIndex(I);
  const disc = new THREE.RingGeometry(0, 1, 28, 7), D = [], O = disc.attributes.position; for (let i = 0; i < O.count; i++) { const c = Math.max(0, 1 - Math.hypot(O.getX(i), O.getY(i))) ** 3; D.push(c, c, c); } disc.setAttribute('color', new THREE.Float32BufferAttribute(D, 3));
  const ray = lamp.clone(), shaft = new THREE.Mesh(rays, ray), glare = new THREE.Mesh(disc, lamp); shaft.frustumCulled = false; beam.name = 'light'; beam.position.set(lx, ly + 24.2, lz); beam.add(shaft, glare); beam.visible = false; into.add(beam); glare.renderOrder = 11; shaft.renderOrder = 11;
  const shine = (t, air) => { const k = lampOf(air.g); beam.visible = k > 0.02; if (!beam.visible) return; const l = lightAt(t); shaft.rotation.y = l.yaw; glare.scale.setScalar(9 + 46 * l.flash); lamp.opacity = k; ray.opacity = k * l.side; };

  // sails: a hull and two sails each, slowly crossing
  const boat = new THREE.BufferGeometry(); boat.setAttribute('position', new THREE.Float32BufferAttribute([0, 11, 0.4, 0, 1.4, 0.3, 0, 1.4, -4.4, 0, 9.4, 0.7, 0, 1.4, 0.8, 0, 1.4, 4.2, -1.2, 1, -4, 1.2, 1, -4, 0, 1, 5, -1.2, 1, -4, 0, 1, 5, 0, -0.4, 3.6, 0, 1, 5, 1.2, 1, -4, 0, -0.4, 3.6, -1.2, 1, -4, 0, -0.4, 3.6, 0, -0.4, -3.4, 1.2, 1, -4, 0, -0.4, -3.4, 0, -0.4, 3.6], 3)); boat.computeVertexNormals();
  const at = [[-210, 330, 0.7], [-60, 470, 2.1], [70, 380, 1.2], [190, 520, 4.2], [260, 330, 5.4], [-330, 520, 3.6], [390, 440, 0.2]], sails = new THREE.InstancedMesh(boat, new THREE.MeshStandardMaterial({ color: 0xf6f3ea, roughness: 0.8, side: THREE.DoubleSide }), at.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1.5, 1.5, 1.5);
  sails.name = 'sails'; into.add(sails);
  const place = (t) => { at.forEach(([x, z, a], i) => { const u = t * (0.9 + 0.2 * i) + 40 * i, along = 46 * Math.sin(u / 90); sails.setMatrixAt(i, m.compose(p.set(x + Math.sin(a) * along, sea + 0.05 * Math.sin(t * 0.9 + i), z + Math.cos(a) * along), q.setFromEuler(e.set(0, a, 0.07 * Math.sin(t * 0.5 + i * 2))), one)); }); sails.instanceMatrix.needsUpdate = true; };
  place(0); sails.computeBoundingSphere(); sails.boundingSphere.radius += 60;

  // the fog: soft rolls lying on the water at the mouth of the bay, one picture for all
  const n = 64, px = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * 2 - 1, v = (j + 0.5) / n, wob = 0.13 * Math.sin(u * 7) + 0.08 * Math.sin(u * 17 + 1), side = Math.max(0, 1 - u * u), up = Math.max(0, 1 - v / Math.max(0.05, 0.72 + wob)), o = (j * n + i) * 4; px[o] = px[o + 1] = px[o + 2] = 255; px[o + 3] = 255 * Math.min(1, side * side * Math.min(1, up * 1.7) * Math.min(1, v * 9)); }
  const tex = new THREE.DataTexture(px, n, n); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const mist = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.8, fog: true, side: THREE.DoubleSide }), roll = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), banks = new THREE.Group(); banks.name = 'fogbank';
  const rolls = [[-520, 640, 560, 60, 0.9], [-600, 500, 520, 48, 1.1], [-440, 560, 380, 30, 0.85], [-150, 700, 460, 34, 0.1], [150, 745, 520, 28, -0.1]].map(([x, z, w, h, yaw], i) => { const o = new THREE.Mesh(roll, mist); o.scale.set(w, h, 1); o.rotation.y = Math.PI + yaw; o.position.set(x, sea - 2, z); o.renderOrder = 12 + i; banks.add(o); return { o, x }; });
  into.add(banks);
  mist.addEventListener('dispose', () => tex.dispose());
  const gulls = drawSoarers(SOAR.gulls, sea); into.add(gulls.mesh);
  let last = -1; const white = new THREE.Color(1, 1, 1);
  return { mist, tick(t, air = null) { gulls.tick(t); if (Math.abs(t - last) < 0.05) return; last = t; if (air) { mist.color.copy(air).lerp(white, 0.35 * air.g); shine(t, air); } place(t); rolls.forEach((r, i) => { r.o.position.x = r.x + 34 * Math.sin(t / 60 + i * 1.7); }); } };
}
