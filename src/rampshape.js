// The shape of a ramp, drawn as what it is: a curve (or a slope) with two sides and a back. In the grid of points that
// the ground is, a quarter pipe lost its last, steepest third of a meter, so its coping sat on a bare wall above the end
// of the curve, and its sides leaned out in jagged folds. The ground itself runs on flat underneath (World.under).

export const RAMP = { turn: 0.11, piece: 2.5, up: 0.004, foot: 0.05 };      // radians of the curve and meters of width a strip may take; m above the ground it starts from; m its walls go down into it

const inner = (f) => (f.type === 'turned' ? f.inner : f);
/** Is this one of them? (The ramps down from a sidewalk belong to the street: streets.js, pocketspots.js.) */
export const isRamp = (f) => { const t = inner(f).type; return !f.street && !(f.type === 'turned' && f.inner.street) && (t === 'quarter' || t === 'wedge' || t === 'rim'); };

// Along the ramp: how far, how high, and which way it faces there (along, up).
function stations(q, flat) {
  if (q.type === 'quarter') {
    const top = Math.asin(Math.min(1, q.L / q.R)), n = Math.max(3, Math.ceil(top / RAMP.turn)), out = [];
    for (let i = 0; i <= n; i++) { const a = (i / n) * top; out.push([q.start + q.s * q.R * Math.sin(a), q.R * (1 - Math.cos(a)), -q.s * Math.sin(a), Math.cos(a)]); }
    return out;
  }
  const [a, b] = q.axis === 'x' ? [q.x0, q.x1] : [q.z0, q.z1], n = flat ? 1 : Math.max(1, Math.ceil((b - a) / RAMP.piece)), k = (q.h1 - q.h0) / (b - a), l = Math.hypot(1, k), out = [];
  for (let i = 0; i <= n; i++) out.push([a + ((b - a) * i) / n, q.h0 + ((q.h1 - q.h0) * i) / n, -k / l, 1 / l]);
  return out;
}

/**
 * The faces of a ramp: [{ wall, pts: [x, h, z]…, nor: [x, y, z]…, idx }], h above the ground at (x, z). `flat`: that
 * ground is level, so it takes no more pieces than its own shape does.
 */
export function rampFaces(f, flat = false) {
  if (f.type === 'rim') return rimFaces(f);
  const q = inner(f), alongX = q.type === 'quarter' ? q.ax === 'x' : q.axis === 'x', [a0, a1] = q.type === 'quarter' ? [q.a0, q.a1] : alongX ? [q.z0, q.z1] : [q.x0, q.x1], S = stations(q, flat), lift = f.lift || 0;
  const dir = (u, v) => { const [x, z] = alongX ? [u, v] : [v, u]; return f.type === 'turned' ? [x * f.c - z * f.s, x * f.s + z * f.c] : [x, z]; }, at = (u, v) => { const [x, z] = dir(u, v); return f.type === 'turned' ? [f.cx + x, f.cz + z] : [x, z]; };
  const m = flat ? 1 : Math.max(1, Math.ceil((a1 - a0) / RAMP.piece)), out = [];
  // rows of points, one after the other: wound so that it is seen from where its normals point
  const face = (wall, rows) => {
    const pts = [], nor = [], idx = [], w = rows[0].length;
    for (const row of rows) for (const [u, v, h, nu, nv, ny] of row) { const [x, z] = at(u, v), [nx, nz] = dir(nu, nv); pts.push([x, h, z]); nor.push([nx, ny, nz]); }
    const tri = (a, b, c) => {
      const [A, B, C] = [pts[a], pts[b], pts[c]], e = B.map((k, i) => k - A[i]), g = C.map((k, i) => k - A[i]), n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]];
      if (Math.hypot(...n) < 1e-7) return; const s = n[0] * nor[a][0] + n[1] * nor[a][1] + n[2] * nor[a][2]; idx.push(...(s >= 0 ? [a, b, c] : [a, c, b]));
    };
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < w; j++) { const p = i * w + j; tri(p, p + 1, p + w); tri(p + 1, p + w + 1, p + w); }
    if (idx.length) out.push({ wall, pts, nor, idx });
  };
  const across = Array.from({ length: m + 1 }, (_, j) => a0 + ((a1 - a0) * j) / m), top = (h) => h + lift + RAMP.up;
  face(false, S.map(([u, h, nu, ny]) => across.map((v) => [u, v, top(h), nu, 0, ny])));
  for (const [v, s] of [[a0, -1], [a1, 1]]) face(true, S.map(([u, h]) => [[u, v, -RAMP.foot, 0, s, 0], [u, v, top(h), 0, s, 0]]));
  const ends = [[S[0], Math.sign(S[0][0] - S[S.length - 1][0])], [S[S.length - 1], Math.sign(S[S.length - 1][0] - S[0][0])]];
  for (const [[u, h], s] of ends) if (h > 0.02) face(true, [across.map((v) => [u, v, -RAMP.foot, s, 0, 0]), across.map((v) => [u, v, top(h), s, 0, 0])]);
  return out;
}

// One that follows a curve (world.js rim): rows from the foot of the slope over the lip to the back of the deck.
function rimFaces(f) {
  const S = [], top = f.R ? Math.asin(Math.min(1, f.L / f.R)) : 0, n = f.R ? Math.max(3, Math.ceil(top / RAMP.turn)) : 1, k = f.R ? 0 : f.H / f.L, l = Math.hypot(1, k), out = [], N = f.pts.length;
  for (let i = 0; i <= n; i++) if (f.R) { const a = (i / n) * top; S.push([f.R * Math.sin(a) - f.L, f.R * (1 - Math.cos(a)), -Math.sin(a), Math.cos(a)]); } else S.push([-f.L + (f.L * i) / n, (f.H * i) / n, -k / l, 1 / l]);
  const at = (i, d) => { const p = f.pts[i % N], o = f.out[i % N]; return [p.x + o[0] * d, p.z + o[1] * d]; }, all = Array.from({ length: f.loop ? N + 1 : N }, (_, i) => i), way = (i) => { const o = f.out[i % N], q = Math.hypot(...o); return [o[0] / q, o[1] / q]; };
  const face = (wall, rows) => {
    const pts = [], nor = [], idx = [], w = rows[0].length; for (const row of rows) for (const [p, m] of row) { pts.push(p); nor.push(m); }
    const tri = (a, b, c) => { const [A, B, C] = [pts[a], pts[b], pts[c]], e = B.map((q, i) => q - A[i]), g = C.map((q, i) => q - A[i]), m = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]]; if (Math.hypot(...m) < 1e-7) return; const s = m[0] * nor[a][0] + m[1] * nor[a][1] + m[2] * nor[a][2]; idx.push(...(s >= 0 ? [a, b, c] : [a, c, b])); };
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < w; j++) { const p = i * w + j; tri(p, p + 1, p + w); tri(p + 1, p + w + 1, p + w); }
    if (idx.length) out.push({ wall, pts, nor, idx });
  };
  face(false, S.map(([d, h, no, ny]) => all.map((i) => { const [x, z] = at(i, d), o = way(i); return [[x, h + RAMP.up, z], [o[0] * no, ny, o[1] * no]]; })));
  if (f.deck > 0.01) face(false, [0, f.deck].map((d) => all.map((i) => { const [x, z] = at(i, d); return [[x, f.H + RAMP.up, z], [0, 1, 0]]; })));
  face(true, [-RAMP.foot, f.H + RAMP.up].map((h) => all.map((i) => { const [x, z] = at(i, f.deck), o = way(i); return [[x, h, z], [o[0], 0, o[1]]]; })));
  if (!f.loop) for (const [i, s] of [[0, 1], [N - 1, -1]]) { const o = way(i), m = [o[1] * s, 0, -o[0] * s], prof = [...S.map(([d, h]) => [d, h]), [f.deck, f.H]]; face(true, prof.map(([d, h]) => { const [x, z] = at(i, d); return [[[x, -RAMP.foot, z], m], [[x, h + RAMP.up, z], m]]; })); }
  return out;
}

/** Puts the ramps into a mesh: d = { pos, nor, idx }, land(x, z) = the ground they stand on, more(x, z, wall) adds what else each point has. */
export function layRamps(d, ramps, land, more, flat = false) {
  for (const f of ramps) for (const F of rampFaces(f, flat)) {
    const base = d.pos.length / 3;
    F.pts.forEach(([x, h, z], i) => { d.pos.push(x, land(x, z) + h, z); d.nor.push(...F.nor[i]); more(x, z, F.wall, F.nor[i]); });
    for (const i of F.idx) d.idx.push(base + i);
  }
}
