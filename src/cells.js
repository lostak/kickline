// Only what you look at gets drawn. The builders merge a whole neighbourhood of one thing (every fire
// escape, every bridge girder, all the ground) into one mesh, which is quick to build but is sent to the
// graphics card whole, behind you and all: about a million triangles a frame downtown. Once a park is on
// screen, Cells cuts those meshes into pieces of a few thousand triangles by where they stand, one mesh a
// frame, so three.js can leave out the ones you don't see and draw the near ones first. A piece shares its
// mesh's vertices and material and only has its own list of triangles, so not a pixel changes.
// Things too small to make out from far away (REACH) are also left out past the distance where they
// are about two pixels wide. Their shadows stay: shadows are drawn on another layer (shadowcache.js).
import * as THREE from '../vendor/three.module.min.js';
import { Unseen } from './unseen.js';
import { aside, back } from './shadowcache.js';

export const PIECE = 5000;            // triangles in a piece, at most (unless they all stand in one spot)
export const WORTH = 5000;             // a mesh smaller than this stays whole: one more draw costs more
export const BIN = 16;                // m: pieces are made of whole squares this big
export const REACH = { windowUnits: 170, escapes: 230, balconies: 260, runs: 300, irons: 260, toldos: 300, roofGear: 300, waterTanks: 260, railSteel: 170, furniture: 140, dressing: 95, signArms: 130, blades: 300, stairs: 170 };   // m
export const SMALL = { signArms: 1200, blades: 1200, stairs: 1200 };      // triangles in a piece of these, which stand all over town: most are too far off to be drawn

// Group items (triangles or instances) by square, then halve the squares until each group is small enough.
// at(i, out) puts item i's place into out[0], out[1]; weight = triangles per item. Returns [[square ids], ...]
export function groupSquares(counts, nx, max, weight = 1) {
  const out = [];
  const halve = (list, n) => {
    if (n * weight <= max || list.length === 1) { out.push(list); return; }
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const b of list) { const x = b % nx, z = (b / nx) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const onX = x1 - x0 >= z1 - z0, key = (b) => (onX ? b % nx : (b / nx) | 0);
    list.sort((a, b) => key(a) - key(b) || a - b);
    let k = 0, s = 0; while (k < list.length - 1 && (s + counts[list[k]] / 2 < n / 2 || !k)) s += counts[list[k++]];
    halve(list.slice(0, k), s); halve(list.slice(k), n - s);
  };
  const all = []; let n = 0;
  for (let b = 0; b < counts.length; b++) if (counts[b]) { all.push(b); n += counts[b]; }
  if (n) halve(all, n);
  return out;
}

const squares = (x0, x1, z0, z1) => { const nx = Math.min(256, Math.max(1, Math.ceil((x1 - x0) / BIN))), nz = Math.min(256, Math.max(1, Math.ceil((z1 - z0) / BIN))); return { nx, nz, sx: nx / Math.max(1e-6, x1 - x0), sz: nz / Math.max(1e-6, z1 - z0) }; };

// Cut a triangle list by where it stands: [{ index, box: [x0, y0, z0, x1, y1, z1] }]
export function cutTriangles(pos, index, max = PIECE) {
  const n = ((index ? index.length : pos.length / 3) / 3) | 0, at = (i) => (index ? index[i] : i) * 3;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < pos.length; i += 3) { const x = pos[i], z = pos[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  const { nx, nz, sx, sz } = squares(x0, x1, z0, z1), sq = new Uint16Array(n), counts = new Uint32Array(nx * nz);
  for (let t = 0; t < n; t++) {
    const a = at(t * 3), b = at(t * 3 + 1), c = at(t * 3 + 2);
    const i = Math.min(nx - 1, ((pos[a] + pos[b] + pos[c]) / 3 - x0) * sx | 0), j = Math.min(nz - 1, ((pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3 - z0) * sz | 0);
    counts[sq[t] = j * nx + i]++;
  }
  const groups = groupSquares(counts, nx, max), of = new Uint16Array(nx * nz);
  const out = groups.map((list, g) => { let k = 0; for (const b of list) { of[b] = g; k += counts[b]; } return { index: new Uint32Array(k * 3), n: 0, box: [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity] }; });
  for (let t = 0; t < n; t++) {
    const P = out[of[sq[t]]], B = P.box;
    for (let k = 0; k < 3; k++) {
      const v = at(t * 3 + k), x = pos[v], y = pos[v + 1], z = pos[v + 2]; P.index[P.n++] = v / 3;
      if (x < B[0]) B[0] = x; if (y < B[1]) B[1] = y; if (z < B[2]) B[2] = z; if (x > B[3]) B[3] = x; if (y > B[4]) B[4] = y; if (z > B[5]) B[5] = z;
    }
  }
  return out;
}

const trisOf = (o) => ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position ? o.geometry.attributes.position.count : 0) / 3) * (o.isInstancedMesh ? o.count : 1);
// a merged thing that stands still, whole, solid and big enough to be worth cutting.
export function cuttable(o) {
  if (!o.isMesh || o.isSkinnedMesh || o.isBatchedMesh || o.children.length || !o.frustumCulled || !o.geometry || o.userData.live || o.name === 'crowns' || o.name === 'trunks' || o.name === 'parkedCars') return false;      // (inview.js)
  const m = o.material, g = o.geometry;
  if (Array.isArray(m) || m.transparent || g.groups.length || g.drawRange.count !== Infinity || !g.attributes.position || g.attributes.position.isInterleavedBufferAttribute) return false;
  return trisOf(o) >= (SMALL[o.name] || WORTH) && (!o.isInstancedMesh || o.count > 1);
}

function cutMesh(o) {
  const g = o.geometry, parts = cutTriangles(g.attributes.position.array, g.index ? g.index.array : null, SMALL[o.name] || PIECE);
  if (parts.length < 2) return null;
  return parts.map((p) => {
    const s = new THREE.BufferGeometry(), B = p.box;
    for (const k in g.attributes) s.setAttribute(k, g.attributes[k]);
    s.setIndex(new THREE.BufferAttribute(p.index, 1));
    // (a little slack: ground under water is lowered after the cut)
    s.boundingSphere = new THREE.Sphere(new THREE.Vector3((B[0] + B[3]) / 2, (B[1] + B[4]) / 2, (B[2] + B[5]) / 2), Math.hypot(B[3] - B[0], B[4] - B[1], B[5] - B[2]) / 2 + 4);
    s.boundingBox = new THREE.Box3(new THREE.Vector3(B[0], B[1] - 4, B[2]), new THREE.Vector3(B[3], B[4], B[5]));
    return new THREE.Mesh(s, o.material);
  });
}

function cutInstances(o) {
  const M = o.instanceMatrix.array, C = o.instanceColor && o.instanceColor.array, n = o.count, per = trisOf(o) / n;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < n; i++) { const x = M[i * 16 + 12], z = M[i * 16 + 14]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const { nx, nz, sx, sz } = squares(x0, x1, z0, z1), sq = new Uint16Array(n), counts = new Uint32Array(nx * nz);
  for (let i = 0; i < n; i++) counts[sq[i] = Math.min(nz - 1, (M[i * 16 + 14] - z0) * sz | 0) * nx + Math.min(nx - 1, (M[i * 16 + 12] - x0) * sx | 0)]++;
  const groups = groupSquares(counts, nx, PIECE, per); if (groups.length < 2) return null;
  const of = new Uint16Array(nx * nz); groups.forEach((list, g) => { for (const b of list) of[b] = g; });
  const lists = groups.map(() => []); for (let i = 0; i < n; i++) lists[of[sq[i]]].push(i);
  return lists.map((list) => {
    const p = new THREE.InstancedMesh(o.geometry, o.material, list.length);
    if (C) p.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3);
    list.forEach((i, k) => { p.instanceMatrix.array.set(M.subarray(i * 16, i * 16 + 16), k * 16); if (C) p.instanceColor.array.set(C.subarray(i * 3, i * 3 + 3), k * 3); });
    p.computeBoundingSphere(); return p;
  });
}

// Replace what a mesh draws by its pieces. The mesh itself stays where it is, drawing nothing, with the pieces
// inside it, so whoever keeps hold of it (to take it away, or to level its ground) needn't know.
export function cut(o) {
  const parts = o.isInstancedMesh ? cutInstances(o) : cutMesh(o);
  if (!parts) return null;
  for (const p of parts) {
    p.name = o.name; p.castShadow = o.castShadow; p.receiveShadow = o.receiveShadow; p.renderOrder = o.renderOrder; p.userData.piece = true;
    p.matrixAutoUpdate = false; o.add(p);
  }
  o.layers.mask = 0; o.castShadow = false; o.userData.cut = true;
  return parts;
}

// where a thing stands, for cull(): the ball round it and the box
function standing(o, reach) {
  const g = o.geometry, whole = !o.isInstancedMesh; if (whole ? !g.boundingSphere : !o.boundingSphere) (whole ? g : o).computeBoundingSphere(); if (whole && !g.boundingBox) g.computeBoundingBox();
  const s = whole ? g.boundingSphere : o.boundingSphere, c = s.center, r = s.radius, b = whole ? g.boundingBox : { min: { x: c.x - r, z: c.z - r }, max: { x: c.x + r, y: c.y + r, z: c.z + r } };
  return { o, reach, x: c.x, y: c.y, z: c.z, r, x0: b.min.x, z0: b.min.z, x1: b.max.x, y1: b.max.y, z1: b.max.z, on: true };
}
export class Cells {
  constructor() { this.unseen = new Unseen(); this.reset(null); }
  reset(L) { this.L = L; this.seen = new Set(); this.town = []; this.pieces = 0; }
  // one mesh a frame, until nothing new is waiting. Returns the mesh it cut.
  step(L) {
    if (L !== this.L) this.reset(L);
    if (!L) return null;
    for (const o of L.children) {
      if (this.seen.has(o)) continue;
      this.seen.add(o);
      const reach = REACH[o.name], c = cuttable(o) ? cut(o) : null;
      if (c) this.pieces += c.length;
      if (c || reach) for (const p of c || [o]) this.town.push(standing(p, reach || 0));
      if (c) return o;
    }
    if (this.seen.size > L.children.length) {          // something was taken away
      const live = new Set(L.children); for (const o of this.seen) if (!live.has(o)) this.seen.delete(o);
      this.town = this.town.filter(({ o }) => live.has(o) || live.has(o.parent));
    }
    return null;
  }
  /** What hides what is behind it: solid blocks [{ pts, top }] (unseen.js) */
  solid(blocks) { this.unseen.town(blocks); }
  // leave out the small things that are too far away to make out, and all that is behind houses (layer 0 is what the camera draws)
  cull(cam) {
    const p = cam.position, k = Math.tan((cam.fov || 72) * Math.PI / 360) / Math.tan(36 * Math.PI / 180), U = this.unseen; U.look(p.x, p.y, p.z);
    for (const q of this.town) {
      const show = (!q.reach || Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) - q.r < q.reach / k) && !U.hides(q.x0, q.y1, q.z0, q.x1, q.z1);
      if (show !== q.on) { q.on = show; if (show) back(q.o); else aside(q.o); }
    }
  }
}
