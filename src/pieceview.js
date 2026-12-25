// Draws what you build (pieces.js): each piece once in its own frame, then turned and stood where it goes, all of them in
// one mesh with the street spots' material; and the see-through one you are about to put down. The little pictures on
// the buttons are the same shapes, seen from the side.
import * as THREE from '../vendor/three.module.min.js';
import { spotGeometry, SURF } from './spotview.js';
import { shapeOf, atPiece, angOf } from './pieces.js';

const POLE = [0.92, 0.55, 0.05], CHROME = [0.62, 0.64, 0.68], PLY = [0.80, 0.57, 0.33], SIDE = [0.46, 0.32, 0.19];
const SIX = [[0.80, 0.10, 0.09], [0.92, 0.36, 0.05], [0.95, 0.70, 0.06], [0.12, 0.56, 0.20], [0.10, 0.34, 0.78], [0.42, 0.18, 0.66]];
const cache = new Map();
/** One piece in its own frame: { pos, nor, col, pat } as plain arrays, three corners to a face. */
export function pieceGeometry(id) {
  if (cache.has(id)) return cache.get(id);
  const S = shapeOf(id), d = spotGeometry([S]), P = { pos: [...d.pos], nor: [...d.nor], col: [...d.col], pat: [...d.pat] };
  // (sheets of ply, smooth to ride: the boards of a bench are another thing)
  for (let i = 0; i < P.pat.length; i++) if (P.pat[i] === SURF.ply[3] && Math.abs(P.col[i * 3 + 1] / P.col[i * 3] - SURF.ply[1] / SURF.ply[0]) < 0.01) { const k = P.col[i * 3] / SURF.ply[0]; for (let j = 0; j < 3; j++) P.col[i * 3 + j] = (P.nor[i * 3 + 1] > 0.3 ? PLY : SIDE)[j] * k; P.pat[i] = 5; }
  const tri = (a, b, c, na, nb, nc, col, pat) => { for (const [p, n] of [[a, na], [b, nb], [c, nc]]) { P.pos.push(...p); P.nor.push(...n); P.col.push(...col); P.pat.push(pat); } };
  const quad = (a, b, c, e, na, nb, nc, ne, col, pat = 0) => { tri(a, b, c, na, nb, nc, col, pat); tri(a, c, e, na, nc, ne, col, pat); };
  // a round bar along points (a post, straight up, has no sideways of its own: any will do)
  const tube = (pts, r, col, n = 7) => {
    const R = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l], h = Math.hypot(t[0], t[2]), s = h > 1e-6 ? [-t[2] / h, 0, t[0] / h] : [1, 0, 0], u = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]];
      return Array.from({ length: n }, (_, k) => { const q = (k / n) * Math.PI * 2, c = Math.cos(q), v = Math.sin(q), m = [s[0] * c + u[0] * v, s[1] * c + u[1] * v, s[2] * c + u[2] * v]; return { p: [p[0] + m[0] * r, p[1] + m[1] * r, p[2] + m[2] * r], n: m }; }); });
    for (let i = 1; i < R.length; i++) for (let k = 0; k < n; k++) { const j = (k + 1) % n, a = R[i - 1][k], b = R[i][k], c = R[i][j], e = R[i - 1][j], w = [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]], v = [e.p[0] - a.p[0], e.p[1] - a.p[1], e.p[2] - a.p[2]], f = [w[1] * v[2] - w[2] * v[1], w[2] * v[0] - w[0] * v[2], w[0] * v[1] - w[1] * v[0]];
      if (f[0] * a.n[0] + f[1] * a.n[1] + f[2] * a.n[2] > 0) quad(a.p, b.p, c.p, e.p, a.n, b.n, c.n, e.n, col); else quad(a.p, e.p, c.p, b.p, a.n, e.n, c.n, b.n, col); }
    for (const [i, s] of [[0, -1], [R.length - 1, 1]]) { const o = pts[i], q = pts[i ? i - 1 : 1], l = Math.hypot(o[0] - q[0], o[1] - q[1], o[2] - q[2]) || 1, m = [(o[0] - q[0]) / l, (o[1] - q[1]) / l, (o[2] - q[2]) / l]; for (let k = 0; k < n; k++) { const a = R[i][k].p, b = R[i][(k + 1) % n].p; if (s > 0) tri(o, a, b, m, m, m, col, 0); else tri(o, b, a, m, m, m, col, 0); tri(o, s > 0 ? b : a, s > 0 ? a : b, m, m, m, col, 0); } }
  };
  // (the rainbow rail is one: six colors, end to end)
  for (const r of S.rails) if (id === 'rainbow') for (let i = 1; i < r.pts.length; i++) tube([r.pts[i - 1], r.pts[i]], 0.04, SIX[Math.min(5, Math.floor(((i - 1) / (r.pts.length - 1)) * 6))]); else if (r.kind !== 'ledge') tube(r.pts, r.kind === 'coping' ? 0.045 : 0.04, r.kind === 'coping' ? CHROME : POLE);
  for (const q of S.look) {
    if (q.t === 'foot') { const y0 = q.y0 || 0; tube([[q.u, y0, 0], [q.u, q.h - 0.02, 0]], 0.03, POLE, 6); tube([[q.u, y0 + 0.02, -0.2], [q.u, y0 + 0.02, 0.2]], 0.03, POLE, 6); }
    if (q.t === 'curve') {
      const c = q.q, n = 14, at = (i) => { const x = (c.L * i) / n; return [c.start + x, c.R - Math.sqrt(Math.max(0, c.R * c.R - x * x)), x]; };
      for (let i = 0; i < n; i++) {
        const [u, y, x] = at(i), [u1, y1, x1] = at(i + 1), N = (k) => [-k / c.R, Math.sqrt(1 - (k / c.R) ** 2), 0], a = N(x), b = N(x1);
        quad([u, y, c.a1], [u1, y1, c.a1], [u1, y1, c.a0], [u, y, c.a0], a, b, b, a, PLY, 5);
        for (const [v, s] of [[c.a0, -1], [c.a1, 1]]) { const m = [0, 0, s], A = [u, 0, v], B = [u1, 0, v], C = [u1, y1, v], D = [u, y, v]; if (s > 0) tri(A, B, C, m, m, m, SIDE, 0); else tri(B, A, C, m, m, m, SIDE, 0); if (i) { if (s > 0) tri(A, C, D, m, m, m, SIDE, 0); else tri(A, D, C, m, m, m, SIDE, 0); } }
      }
    }
  }
  cache.set(id, P); return P;
}

const DOWN = 0.35;      // how far the foot of one goes into the ground, for ground that isn't flat
/** Pieces where they stand, as one geometry. up: [{ p, lift }]; base(x, z): the bare ground. */
export function piecesGeometry(up, base = () => 0) {
  const pos = [], nor = [], col = [], pat = [];
  for (const { p, lift } of up) {
    const G = pieceGeometry(p.k), a = angOf(p), c = Math.cos(a), s = Math.sin(a);
    for (let i = 0; i < G.pos.length; i += 3) { const y = G.pos[i + 1], [x, z] = atPiece(p, G.pos[i], G.pos[i + 2]); pos.push(x, base(x, z) + lift + (y < 0.001 ? y - DOWN : y), z); nor.push(G.nor[i] * c - G.nor[i + 2] * s, G.nor[i + 1], G.nor[i] * s + G.nor[i + 2] * c); }
    for (const v of G.col) col.push(v); for (const v of G.pat) pat.push(v);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('pat', new THREE.Float32BufferAttribute(pat, 1)); return g;
}

/** The one in your hand: see-through, green where it may go and red where it may not, over a square on the ground. */
export class Ghost {
  constructor() { this.root = new THREE.Group(); this.root.name = 'ghostPiece'; this.mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.72, depthWrite: false }); this.mesh = null; }
  show(p, lift, ok, base) {
    if (this.mesh) { this.root.remove(this.mesh); this.mesh.geometry.dispose(); }
    // (shaded by hand: a plain material has no light, and one that has is another program to wait for)
    const g = piecesGeometry([{ p, lift: lift + 0.02 }], base), n = g.attributes.normal, c = g.attributes.color, T = ok ? [0.5, 1, 0.22] : [1, 0.2, 0.14];
    for (let i = 0; i < c.count; i++) { const k = 0.62 + 0.3 * n.getY(i) + 0.12 * n.getX(i), w = ok ? 0.45 : 0.8; c.setXYZ(i, (c.getX(i) * (1 - w) + T[0] * w) * k, (c.getY(i) * (1 - w) + T[1] * w) * k, (c.getZ(i) * (1 - w) + T[2] * w) * k); }
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.renderOrder = 5; this.root.add(this.mesh);
  }
  dispose() { if (this.mesh) this.mesh.geometry.dispose(); this.mat.dispose(); }
}

/** A piece from the side, as an SVG: what its button shows. */
export function pieceIcon(id, w = 58, h = 30) {
  const S = shapeOf(id), R = [], box = [Infinity, -Infinity, 0]; const see = (u, y) => { box[0] = Math.min(box[0], u); box[1] = Math.max(box[1], u); box[2] = Math.max(box[2], y); };
  const poly = (pts, f) => { pts.forEach(([u, y]) => see(u, y)); R.push({ pts, f }); }, line = (pts) => { pts.forEach(([u, y]) => see(u, y)); R.push({ pts, line: true }); };
  for (const q of S.look) {
    if (q.t === 'block') poly([[q.x0, q.y0 || 0], [q.x1, q.y0 || 0], [q.x1, q.h], [q.x0, q.h]]); else if (q.t === 'bank') poly([[q.x0, 0], [q.x1, 0], [q.x1, q.h1], [q.x0, q.h0]]);
    else if (q.t === 'curve') { const c = q.q; poly([[c.start + c.L, 0], ...Array.from({ length: 9 }, (_, i) => { const x = c.L * (1 - i / 8); return [c.start + x, c.R - Math.sqrt(c.R * c.R - x * x)]; })]); }
    else if (q.t === 'foot') line([[q.u, q.y0 || 0], [q.u, q.h]]); else if (q.t === 'feet' || q.t === 'legs') for (const k of [0.2, 0.8]) line([[q.x0 + (q.x1 - q.x0) * k, 0], [q.x0 + (q.x1 - q.x0) * k, q.h || 0.66]]);
  }
  for (const r of S.rails) if (r.kind !== 'ledge') line(r.pts.map(([u, y]) => [u, y]));
  const k = Math.min((w - 6) / (box[1] - box[0]), (h - 6) / Math.max(box[2], 0.5)), ox = w / 2 - (k * (box[0] + box[1])) / 2, X = (u) => (ox + u * k).toFixed(1), Y = (y) => (h - 3 - y * k).toFixed(1);
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${R.map((q) => { const pts = q.pts.map(([u, y]) => `${X(u)},${Y(y)}`).join(' '); return q.line ? `<polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` : `<polygon points="${pts}" fill="currentColor"/>`; }).join('')}</svg>`;
}
