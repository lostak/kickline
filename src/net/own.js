// "Own the spot": every rail, ledge and coping in a line you bank is yours, in your colour, until somebody banks a
// bigger line on it. Pure (tests/own.accuracy.test.js). Everyone says only what THEY banked on each edge, their best
// ever this round, so messages can come late, twice or in any order and all phones still agree on who owns what.
export const OWN_MAX = 60;                // edges one rider can hold a claim on (it goes over the wire)
const KEY = /^-?\d{1,6}_-?\d{1,6}_\d{1,4}$/;

// An edge by where it is, not by its number: two phones can number the same street in a different order.
// The two sides of a bench land on one name: it is one spot, whichever side you grind.
export function edgeKey(rail) {
  const p = rail.pts; let L = 0, x = 0, z = 0;
  for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]); L += l; x += l * (p[i][0] + p[i - 1][0]) / 2; z += l * (p[i][2] + p[i - 1][2]) / 2; }
  return `${Math.round(x / (L || 1) * 2) || 0}_${Math.round(z / (L || 1) * 2) || 0}_${Math.round(L)}`;
}
// my claims after a line worth `value` over these edges: the best stays
export function claim(mine, keys, value) {
  const v = Math.round(value); if (!(v > 0)) return false; let moved = false;
  for (const k of keys) {
    if (!KEY.test(k) || (mine[k] || 0) >= v) continue;
    if (!(k in mine) && Object.keys(mine).length >= OWN_MAX) { const low = Object.keys(mine).sort((a, b) => mine[a] - mine[b])[0]; if (mine[low] >= v) continue; delete mine[low]; }
    mine[k] = v; moved = true;
  }
  return moved;
}
// what somebody sent, checked, on top of what they said before (a claim never goes down)
export function mergeClaims(old, sent) {
  const out = { ...(old || {}) };
  if (sent && typeof sent === 'object') for (const [k, v] of Object.entries(sent).slice(0, OWN_MAX)) if (KEY.test(k) && Number.isFinite(v) && v > 0) out[k] = Math.max(out[k] || 0, Math.min(1e8, Math.round(v)));
  return out;
}
// who has what: key -> { id, pts }. A tie stays with the lower id, so every phone says the same.
export function owners(claims) {
  const out = new Map();
  for (const [id, c] of claims) for (const [k, pts] of Object.entries(c || {})) { const o = out.get(k); if (!o || pts > o.pts || (pts === o.pts && id < o.id)) out.set(k, { id, pts }); }
  return out;
}
export function spotsOf(own, id) { let n = 0; for (const o of own.values()) if (o.id === id) n++; return n; }
// A colour each while spots are owned: your own, unless somebody before you (by id) has it, then the first one free.
// -> id -> colour, the same on every phone
export function tints(members, palette) {
  const out = new Map(), used = new Set(), low = (c) => String(c || '').toLowerCase(), all = [...members].sort((a, b) => (a.id < b.id ? -1 : 1));
  for (const m of all) if (m.color && !used.has(low(m.color))) { used.add(low(m.color)); out.set(m.id, m.color); }
  for (const m of all) if (!out.has(m.id)) { const c = palette.find((x) => !used.has(low(x))) || '#ffffff'; used.add(low(c)); out.set(m.id, c); }
  return out;
}
