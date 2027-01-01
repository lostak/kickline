// How a viaduct lies, seen from the side (Jan 1 2027). A deck used to keep the same clearance over whatever ground was
// right under it, so a highway beside a river rolled up and down like a wave. A real one is laid in long gentle curves:
// it goes over the dips in the ground instead of into them. Pure: bridges.js asks, no three.js.
//
// Sags and crests. A curve of radius R has the second derivative 1/R. The lowest line over a given one that bends up no
// harder than that is the upper hull of (height - s^2/2R); the highest line under it that bends down no harder is the
// lower hull of (height + s^2/2R). Both keep the two ends where they are, which is where a deck meets what it joins.
export const SAG = { road: 1500, rail: 2500, foot: 300 };      // m, the radius in a dip
export const CREST = { road: 300, rail: 600, foot: 80 };       // m, over a top
export const CUT = 0.4;                                        // m, the most a crest may be taken off (the clearance under it stays)
const STRAIGHT = -0.8;                                         // (cosine) two ways that carry on as one

// the hull over (or, up = -1, under) the points (s, h), read at every s again
function hull(s, h, up) {
  const k = [];
  for (let i = 0; i < s.length; i++) {
    while (k.length > 1) { const a = k[k.length - 2], b = k[k.length - 1]; if (((h[b] - h[a]) * (s[i] - s[a]) - (h[i] - h[a]) * (s[b] - s[a])) * up > 0) break; k.pop(); }
    k.push(i);
  }
  const out = new Array(s.length);
  for (let n = 1; n < k.length; n++) for (let a = k[n - 1], b = k[n], i = a; i <= b; i++) out[i] = s[b] > s[a] ? h[a] + ((h[b] - h[a]) * (s[i] - s[a])) / (s[b] - s[a]) : h[i];
  return out;
}
export function easeDeck(s, h, { sag, crest, cut = CUT }) {
  if (s.length < 3) return h.slice();
  const low = hull(s, h.map((v, i) => v + s[i] ** 2 / (2 * crest)), -1).map((v, i) => Math.max(h[i] - cut, v - s[i] ** 2 / (2 * crest)));
  return hull(s, low.map((v, i) => v - s[i] ** 2 / (2 * sag)), 1).map((v, i) => (i && i < s.length - 1 ? v + s[i] ** 2 / (2 * sag) : h[i]));
}

// The ways of one bridge ({ a, b (nodes), line, s, top, kind, hw, len, stairs }), as the lines somebody drives: the widest first,
// each carried on through the nodes as straight as it goes. A way that leaves another one lies level with it for as long as the two are side by side.
export function easeNet(net) {
  const ways = net.filter((w) => !w.stairs && w.line.length > 1), held = new Map(), done = new Set();
  const out = (w, n) => { const L = w.line, p = w.a === n ? L[0] : L[L.length - 1], q = w.a === n ? L[1] : L[L.length - 2], d = Math.hypot(q.x - p.x, q.z - p.z) || 1; return { x: (q.x - p.x) / d, z: (q.z - p.z) / d }; };
  const next = (w, n) => { if (held.has(n)) return null; const u = out(w, n); let best = null, at = STRAIGHT; for (const o of n.ways) { if (o === w || o.stairs || o.kind !== w.kind || done.has(o) || o.line.length < 2) continue; const v = out(o, n), c = u.x * v.x + u.z * v.z; if (c < at) { at = c; best = o; } } return best; };
  const beside = (p, hw) => {      // the height of what is laid already, where that is beside p
    let best = null, d0 = Infinity;
    for (const o of done) for (let i = 1; i < o.line.length; i++) { const a = o.line[i - 1], b = o.line[i], dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l)), d = Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z); if (d < hw + o.hw && d < d0) { d0 = d; best = o.top[i - 1] + (o.top[i] - o.top[i - 1]) * t; } }
    return best;
  };
  for (const w0 of ways.slice().sort((p, q) => q.hw - p.hw || q.len - p.len)) {
    if (done.has(w0)) continue;
    const run = [{ w: w0, on: true }], of = new Set([w0]);      // (on: from its a to its b)
    for (const end of [1, 0]) for (;;) { const r = end ? run[run.length - 1] : run[0], n = (r.on ? !!end : !end) ? r.w.b : r.w.a, o = next(r.w, n); if (!o || of.has(o)) break; of.add(o); const q = { w: o, on: end ? o.a === n : o.b === n }; if (end) run.push(q); else run.unshift(q); }
    const P = []; let at = 0;
    for (const { w, on } of run) { const n = w.line.length; for (let j = 0; j < n; j++) { const i = on ? j : n - 1 - j; P.push({ w, i, s: at + (on ? w.s[i] : w.len - w.s[i]), h: w.top[i], p: w.line[i] }); } at += w.len; }
    const A = run[0].on ? run[0].w.a : run[0].w.b, Z = run[run.length - 1].on ? run[run.length - 1].w.b : run[run.length - 1].w.a;
    let i0 = 0, i1 = P.length - 1;
    const along = (from, step) => { let i = from; P[i].h = held.get(step > 0 ? A : Z); for (let k = from + step; k > 0 && k < P.length - 1; k += step) { const h = beside(P[k].p, P[k].w.hw); if (h === null) break; P[k].h = h; i = k; } return i; };
    if (held.has(A)) i0 = along(0, 1); if (held.has(Z)) i1 = along(P.length - 1, -1);
    if (i1 > i0) { const Q = P.slice(i0, i1 + 1), h = easeDeck(Q.map((q) => q.s), Q.map((q) => q.h), { sag: SAG[w0.kind], crest: CREST[w0.kind] }); Q.forEach((q, k) => { q.h = h[k]; }); }
    for (const q of P) q.w.top[q.i] = q.h;
    for (const { w } of run) { done.add(w); held.set(w.a, w.top[0]); held.set(w.b, w.top[w.top.length - 1]); }
  }
  // what joins none of them but at its end (stairs) starts where they are
  for (const w of net) if (w.stairs) { if (held.has(w.a)) w.top[0] = held.get(w.a); if (held.has(w.b)) w.top[w.top.length - 1] = held.get(w.b); }
}
