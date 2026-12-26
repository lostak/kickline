// Rails, copings and the steel edges of ledges, as the pipes they are.
import * as THREE from '../vendor/three.module.min.js';

export const PIPE = { rail: 0.045, coping: 0.06, edge: 0.03 };      // m, radius

/** r = a rail of the world: { kind, pts, loop, street }. -> the parts of its pipe */
export function pipe(r) {
  const pts = r.pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), radius = PIPE[r.kind] || PIPE.edge, round = r.street ? 6 : 8, path = new THREE.CurvePath();
  for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
  if (r.loop) path.add(new THREE.LineCurve3(pts[pts.length - 1], pts[0]));
  const segs = pts.length === 2 && !r.loop ? 1 : Math.max(2, Math.min(200, Math.ceil(path.getLength() * (r.loop ? 4 : 2)))), out = [new THREE.TubeGeometry(path, segs, radius, round, false)];
  // (closed at its ends: seen from there it was an empty shell)
  if (!r.loop) for (const [a, b] of [[pts[0], pts[1]], [pts[pts.length - 1], pts[pts.length - 2]]]) out.push(new THREE.CircleGeometry(radius, round).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), a.clone().sub(b).normalize())).translate(a.x, a.y, a.z));
  return out;
}
