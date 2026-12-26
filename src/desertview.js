// What you look at from Dry Fork (drytown.js): mesas standing in bands of red and cream on the horizon, saguaros where the
// town lets them grow, a water tower with the town's name on it, and tumbleweeds crossing now and then. All made from a few
// numbers, the same every time. tests/drytown.accuracy.test.js.
import * as THREE from '../vendor/three.module.min.js';
import { drawSoarers } from './birdview.js';
import { SOAR } from './soar.js';
import { MOTEL, drawMotel } from './motel.js';
import { lampOf } from './bayview.js';
import { rng } from './daily.js';

export const MESAS = [[-560, 470, 190, 120, 118, 0.4], [-790, 160, 120, 95, 92, 1.2], [120, 800, 260, 130, 134, 0.1], [560, 640, 130, 105, 106, 0.8], [830, 120, 170, 110, 128, 1.5], [640, -480, 210, 120, 112, 2.3], [-90, -860, 300, 120, 122, 0], [-640, -520, 110, 90, 146, 0.6], [-560, -590, 60, 52, 126, 0.2]];      // x, z, half as long, half as wide, how tall, turned
const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b].map((v) => v.toFixed(4)).join(', '); };
const STRATA = ['#8f4a30', '#b5683f', '#a65434', '#cf9a68', '#9c4c30', '#c27a4c', '#dcb283', '#a95a3a'], TALUS = '#a8704a';
/** One mesa: a skirt of fallen rock, then cliffs in bands, near flat on top. { P, C, I } for a geometry, y up from its foot */
export function mesaShape([, , a, b, h], seed, n = 44) {
  const r = rng(seed), ph = Array.from({ length: 5 }, () => r() * 6.283), P = [], C = [], I = [], col = new THREE.Color(), rings = [[1.62, -8, TALUS], [1.3, h * 0.2, TALUS], [1.07, h * 0.44, TALUS]];
  let y = h * 0.44, k = 1.05; const bands = 7; for (let i = 0; i < bands; i++) { const top = h * (0.44 + 0.56 * (i + 1) / bands), c = STRATA[(i + seed) % STRATA.length]; rings.push([k, y, c], [k - 0.012, top, c]); y = top; k -= i % 3 === 2 ? 0.055 : 0.014; }
  rings.push([k * 0.55, h + 1.5, '#b98a5c'], [0.001, h + 2, '#b98a5c']);
  for (const [s, yy, c] of rings) for (let i = 0; i < n; i++) { const t = (i / n) * 6.28319, cut = 1 + 0.09 * Math.sin(3 * t + ph[0]) + 0.06 * Math.sin(7 * t + ph[1]) + 0.045 * Math.sin(13 * t + ph[2]) + 0.03 * Math.sin(21 * t + ph[3]); P.push(Math.cos(t) * a * s * cut, yy, Math.sin(t) * b * s * cut); col.set(c).multiplyScalar(0.9 + 0.12 * Math.sin(9 * t + ph[4])); C.push(col.r, col.g, col.b); }
  for (let j = 1; j < rings.length; j++) for (let i = 0; i < n; i++) { const q = (i + 1) % n, A = (j - 1) * n + i, B = (j - 1) * n + q, D = j * n + i, E = j * n + q; I.push(A, D, B, B, D, E); }
  return { P, C, I };
}
/** The bands of rock in a cliff, by height (hills.js draws them into land that is steep): GLSL */
export const BANDS = `
  { vec3 at = vFar + cameraPosition; float y = at.y + 2.2 * sin(at.x * 0.011 + at.z * 0.017) + 4.0 * sin(at.y * 0.11), wall = smoothstep(0.32, 0.7, length(vUpN.xz)) * (1.0 - smoothstep(2500.0, 6000.0, length(vFar)));
    const vec3 rock[8] = vec3[8](${['#8f5238', '#a9694a', '#9f5f45', '#c0906a', '#955339', '#b17a55', '#c9a27c', '#a3634a'].map((c) => `vec3(${lin(c)})`).join(', ')});
    float b = y / 7.0, f = fract(b), w = clamp(1.6 * fwidth(b), 0.22, 1.0); int i = int(mod(floor(b), 8.0));
    vec3 band = mix(rock[i], rock[(i + 1) % 8], smoothstep(1.0 - w, 1.0, f));
    float stain = 0.5 + 0.5 * sin(at.x * 0.19 + 2.0 * sin(at.z * 0.07)) * sin(at.z * 0.23 + 2.0 * sin(at.x * 0.05));      // (dark streaks where the water comes down)
    diffuseColor.rgb = mix(diffuseColor.rgb, band * (0.92 - 0.2 * stain), 0.85 * wall); }`;
/** The parts of a saguaro 4.6 m tall: a trunk and arms that go out and then up. [{ x0, y0, x1, y1, r }] in its own plane */
export const SAGUARO = [{ x0: 0, y0: -0.3, x1: 0, y1: 4.4, r: 0.21 }, { x0: 0, y0: 1.9, x1: 0.78, y1: 2.05, r: 0.115 }, { x0: 0.78, y0: 1.98, x1: 0.82, y1: 3.5, r: 0.135 }, { x0: 0, y0: 1.45, x1: -0.66, y1: 1.56, r: 0.11 }, { x0: -0.66, y0: 1.5, x1: -0.7, y1: 2.7, r: 0.125 }];
const merge = (list) => { const P = [], N = [], C = [], I = []; for (const { g, c } of list) { const b = P.length / 3, p = g.attributes.position, n = g.attributes.normal, q = new THREE.Color(c); for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); const s = g.shade ? g.shade(i) : 1; C.push(q.r * s, q.g * s, q.b * s); } for (const i of g.index.array) I.push(b + i); g.dispose(); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); o.setIndex(I); return o; };
const rod = ({ x0, y0, x1, y1, r }, sides = 14, caps = 3) => { const l = Math.hypot(x1 - x0, y1 - y0), g = new THREE.CapsuleGeometry(r, l, caps, sides); g.rotateZ(Math.atan2(x0 - x1, y1 - y0)).translate((x0 + x1) / 2, (y0 + y1) / 2, 0); g.shade = (i) => (i % (sides + 1)) % 2 ? 0.55 : 1.12; return g; };      // (its ribs)

export const TOWER = { x: -262, z: -92, tall: 27 };
const word = (text) => { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#e9ddc6'; g.fillRect(0, 0, 1024, 256); g.fillStyle = '#b4532f'; g.fillRect(0, 212, 1024, 44); g.fillStyle = '#2f6f73'; g.fillRect(0, 196, 1024, 16); g.font = '700 84px "Archivo Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#3a3430'; for (const x of [256, 768]) g.fillText(text, x, 106, 330); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

/** Tumbleweed i at t seconds: { x, z, y, roll } or null while there is none about. The wind goes toward x+ */
export function weedAt(i, t) { const every = 46 + 9 * i, u = (t + 17 * i) % every, run = 38; if (u > run) return null; const n = Math.floor((t + 17 * i) / every), lane = -210 + ((n * 137 + i * 83) % 420), x = -150 + u * 7.4 + 1.6 * Math.sin(u * 1.3), hop = Math.abs(Math.sin(u * 2.1 + i)); return { x, z: lane + 9 * Math.sin(u / 7 + i), y: 0.42 + 0.55 * hop * hop, roll: u * 7.4 / 0.42 }; }

/** Draws it into `into`. geo: { cacti, surround: { R } }. Returns { tick(t, the air's color) } */
export function drawDesert(into, world, geo, low = false) {
  const rough = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }), ground = (x, z) => (world.far ? world.far(x, z) : 0), hid = geo.surround.R;
  // the mesas, one mesh; nearer in on a phone, where the land ends sooner
  const P = [], C = [], I = [], pull = Math.min(1, (hid + 420) / 1500); MESAS.forEach((m, i) => { const q = mesaShape(m, 31 + i), b = P.length / 3, c = Math.cos(m[5]), s = Math.sin(m[5]), k = 0.55 + 0.45 * pull, x = m[0] * pull, z = m[1] * pull, y = ground(x, z); for (let j = 0; j < q.P.length; j += 3) P.push(x + (q.P[j] * c + q.P[j + 2] * s) * k, y + q.P[j + 1] * k, z + (-q.P[j] * s + q.P[j + 2] * c) * k); C.push(...q.C); for (const j of q.I) I.push(b + j); });
  const flat = new THREE.BufferGeometry(); flat.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); flat.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); flat.setIndex(I); flat.computeVertexNormals(); const mesas = new THREE.Mesh(flat, rough); mesas.name = 'mesas'; into.add(mesas);

  // saguaros in town (solid, drytown.js) and a scatter of them out past the edge
  const r = rng(515), list = geo.cacti.map((c) => ({ ...c, y: world.natural ? world.natural(c.x, c.z) : 0 })); for (let i = 0; i < 260; i++) { const a = r() * 6.283, d = world.size + 6 + 300 * r() * r(), x = Math.cos(a) * d, z = Math.sin(a) * d; list.push({ x, z, k: 0.7 + 0.6 * r(), yaw: r() * 6.28, y: ground(x, z) }); }
  // (those past the edge plainer, on Low all of them; and by the way they lie: what is behind you is not drawn)
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), near = geo.cacti.length, SIDES = 6, sets = Array.from({ length: 2 * SIDES }, () => []);
  list.forEach((c, i) => { sets[(i < near ? 0 : SIDES) + Math.floor((Math.atan2(c.z, c.x) / 6.2832 + 0.5) * SIDES) % SIDES].push([c, i]); });
  const body = (...how) => merge(SAGUARO.map((q) => ({ g: rod(q, ...how), c: '#7d8f63' }))), full = low ? null : body(14, 3), plain = body(8, 1);
  sets.forEach((set, k) => { if (!set.length) return; const saguaro = new THREE.InstancedMesh(low || k >= SIDES ? plain : full, rough, set.length);
    set.forEach(([c, i], j) => { const flip = i % 3 === 0 ? -1 : 1; saguaro.setMatrixAt(j, m.compose(p.set(c.x, c.y, c.z), q.setFromEuler(e.set(0, c.yaw + (flip < 0 ? Math.PI : 0), 0)), s.set(c.k * (0.92 + 0.2 * ((i * 7) % 5) / 5), c.k, c.k))); }); saguaro.name = 'saguaros'; saguaro.castShadow = true; saguaro.computeBoundingSphere(); into.add(saguaro); });

  // the water tower
  const { x: tx, z: tz, tall } = TOWER, ty = world.natural ? world.natural(tx, tz) : 0, legs = []; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) legs.push({ g: new THREE.CylinderGeometry(0.22, 0.28, tall - 8, 7).translate(a * 3, (tall - 8) / 2, b * 3), c: '#8c8f8c' }); for (const y of [6, 12.5]) for (const [w, d, ox, oz] of [[6, 0.14, 0, 3], [6, 0.14, 0, -3], [0.14, 6, 3, 0], [0.14, 6, -3, 0]]) legs.push({ g: new THREE.BoxGeometry(w, 0.14, d).translate(ox, y, oz), c: '#7c7f7c' });
  legs.push({ g: new THREE.CylinderGeometry(0.5, 0.5, tall - 8, 9).translate(0, (tall - 8) / 2, 0), c: '#9a9d9a' }, { g: new THREE.CylinderGeometry(5.3, 5.3, 0.3, 24).translate(0, tall - 8, 0), c: '#7c7f7c' }, { g: new THREE.ConeGeometry(4.9, 2.4, 24).translate(0, tall - 0.2, 0), c: '#a9573a' });
  const frame = new THREE.Mesh(merge(legs), rough); frame.name = 'watertower'; frame.position.set(tx, ty, tz); frame.castShadow = true; const tex = word('DRY FORK'), tank = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 6.6, 28, 1, true).translate(0, tall - 4.7, 0), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 })); tank.rotation.y = -0.34; tank.castShadow = true; tank.material.addEventListener('dispose', () => tex.dispose()); frame.add(tank); into.add(frame);

  // tumbleweeds: a ball of twigs each, blown across town
  const twigs = [], tr = rng(88); for (let i = 0; i < 46; i++) { const a = tr() * 6.283, b = Math.acos(2 * tr() - 1), g = new THREE.TorusGeometry(0.3 + 0.12 * tr(), 0.012, 3, 9, 2.4 + 2 * tr()); g.rotateX(a).rotateY(b).rotateZ(a * 2); twigs.push({ g, c: i % 3 ? '#a98a5c' : '#8a6d45' }); }
  const weeds = new THREE.InstancedMesh(merge(twigs), rough, 3), gone = new THREE.Matrix4().makeScale(0, 0, 0); weeds.name = 'tumbleweeds'; weeds.frustumCulled = false; into.add(weeds);
  const sign = drawMotel(into, world.natural ? world.natural(MOTEL.x, MOTEL.z) : 0);
  const up = drawSoarers(SOAR.vultures, 0); into.add(up.mesh);
  let last = -1;
  const tick = (t, air = null) => { if (Math.abs(t - last) < 0.015) return; if (air) sign.tick(t, lampOf(air.g)); last = t; up.tick(t); for (let i = 0; i < 3; i++) { const w = weedAt(i, t), g = w && world.height(w.x, w.z); weeds.setMatrixAt(i, !w || g > 1.2 ? gone : m.compose(p.set(w.x, g + w.y, w.z), q.setFromEuler(e.set(0, 0, -w.roll)), s.setScalar(1.15))); } weeds.instanceMatrix.needsUpdate = true; };
  tick(0); return { tick };
}
