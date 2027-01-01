// What is to be seen in Lantern Ward (lanternward.js) that no map element draws: the torii and the shrine, stone lanterns,
// paper lanterns on strings over the street of shops, lamps of paper along the canal, and the trains. Shapes: matsuri.js.
// Everything that is lit hangs on two materials, so that by day it is only paper. tests/lanternward.accuracy.test.js.
import * as THREE from '../vendor/three.module.min.js';
import { Shape, bonbori, chochin, hall, stringOf, torii, toro } from './matsuri.js';
import { drawTrains, meshOf } from './trainview.js';
import { railLine } from './trains.js';

/** Draws it into `into`. ward: lanternward.js wardDress(). Returns { tick(t, the air's color) } */
export function drawWard(into, world, ward, { low = false } = {}) {
  const rough = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 }), glow = new THREE.MeshBasicMaterial({ vertexColors: true }), y = (x, z) => world.height(x, z, true), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const put = (S, mat, name, x, z, at = y(x, z)) => { const o = meshOf(S, mat, name); o.position.set(x, at, z); o.castShadow = mat === rough; o.receiveShadow = mat === rough; into.add(o); return o; };
  const many = (S, mat, name, list, tint = null) => { if (!list.length) return null; const o = new THREE.InstancedMesh(meshOf(S, mat, name).geometry, mat, list.length); o.name = name; list.forEach((v, i) => { o.setMatrixAt(i, m.compose(p.set(v.x, v.y ?? y(v.x, v.z), v.z), q.setFromEuler(e.set(0, v.yaw || 0, 0)), one)); if (tint) o.setColorAt(i, new THREE.Color(...tint(v))); }); o.castShadow = mat === rough && !low; o.computeBoundingSphere(); into.add(o); return o; };
  for (const g of ward.gates) put(torii(g.w), rough, 'torii', g.x, g.z); const H = hall(); put(H.solid, rough, 'shrine', ward.hall.x, ward.hall.z); put(H.lit, glow, 'shrineLight', ward.hall.x, ward.hall.z);
  const T = toro(); many(T.solid, rough, 'toro', ward.toro); many(T.lit, glow, 'toroLight', ward.toro); const B = bonbori(); many(B.solid, rough, 'bonbori', ward.bonbori); many(B.lit, glow, 'bonboriLight', ward.bonbori);
  const hang = [], wire = []; ward.strings.forEach((s, i) => { const r = stringOf(s.a, s.b, { n: s.n, first: i }); hang.push(...r.hang); for (let k = 1; k < r.line.length; k++) wire.push(...r.line[k - 1], ...r.line[k]); });
  const C = chochin(low ? 7 : 10); many(C.solid, rough, 'chochinCaps', hang); many(C.lit, glow, 'chochin', hang, (v) => v.c);
  const lines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(wire, 3)), new THREE.LineBasicMaterial({ color: 0x151313 })); lines.name = 'lanternStrings'; into.add(lines);
  const line = railLine(ward.rail); line.mast = (x) => Math.abs(x) < 330; const rail = drawTrains([line], { low }); into.add(rail.root);
  let lit = -1; const tick = (t, air = null) => { const k = air ? Math.max(0, Math.min(1, (0.2 - air.g) / 0.14)) : 0; if (Math.abs(k - lit) > 0.01) { lit = k; glow.color.setScalar(0.55 + 0.75 * k); } rail.tick(t, k); };
  tick(0); return { tick, rail };
}
export { Shape };
