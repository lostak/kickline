// The jump you are looking for, drawn in the air: a ring where you leave, a ring where you land, and the way between. Loaded when you ask for one.
import * as THREE from '../vendor/three.module.min.js';
import { arcOf } from './gaps.js';
const CYCLE = 1.5;      // s for the glint to cross
export function gapMarks(line) {
  const g = new THREE.Group(), P = arcOf(line), M = new THREE.Matrix4(), mat = new THREE.MeshBasicMaterial({ color: 0xc8ff2e, fog: false, toneMapped: false }); g.name = 'gapMarks';
  const dots = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.17), mat, P.length), set = (now) => { P.forEach((p, i) => { const u = (now / CYCLE) % 1, d = Math.abs(i / (P.length - 1) - u), s = 1 + 1.3 * Math.max(0, 1 - d * 7); M.makeScale(s, s, s).setPosition(p[0], p[1], p[2]); dots.setMatrixAt(i, M); }); dots.instanceMatrix.needsUpdate = true; };
  set(0); dots.frustumCulled = false; dots.onBeforeRender = () => set(performance.now() / 1000); g.add(dots);
  // the rings show through the ground: they have to be seen from the far end of the run-up
  const ring = new THREE.InstancedMesh(new THREE.RingGeometry(1.05, 1.3, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xc8ff2e, fog: false, toneMapped: false, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false, side: THREE.DoubleSide }), 2); [[0, 1, 2], [3, 4, 5]].forEach(([x, y, z], i) => ring.setMatrixAt(i, M.makeTranslation(line[x], line[y] + 0.08, line[z]))); ring.frustumCulled = false; ring.renderOrder = 5; g.add(ring);
  for (const m of [dots, ring]) m.castShadow = m.receiveShadow = false; return g;
}
