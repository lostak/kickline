// Houses on a steep hill. The map gives a height, or none, and the lie of the land comes from somewhere else; counted from the house's lowest
// corner that height can end below the street behind it, and all you see from there is a piece of roof in the grass. A house dug into a hill
// still stands a storey out of it at the back, so that is the least any of them gets.
export const RISE = { storey: 3, shop: 4.3, garage: 2.3, share: 0.85, step: 4, out: 1, most: 14 };      // m over the ground on the high side; share: how much of the ground round it has to be lower than that; most: never made taller by more

/** How far the ground round a house comes up over its lowest corner: all round but for the highest 15 %, a cliff at one corner is no street */
export function groundUp(pts, base) {
  let low = Infinity; const at = []; for (const p of pts) low = Math.min(low, base(p.x, p.z));
  let turn = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], c = pts[(i + 1) % pts.length]; turn += a.x * c.z - c.x * a.z; }
  const side = turn > 0 ? 1 : -1;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], c = pts[(i + 1) % pts.length], dx = c.x - a.x, dz = c.z - a.z, l = Math.hypot(dx, dz); if (l < 0.05) continue;
    const n = Math.max(1, Math.ceil(l / RISE.step)), ox = dz / l * side * RISE.out, oz = -dx / l * side * RISE.out;
    for (let j = 0; j < n; j++) { const t = (j + 0.5) / n; at.push([base(a.x + dx * t + ox, a.z + dz * t + oz), l / n]); }
  }
  at.sort((p, q) => p[0] - q[0]); let sum = 0; const all = at.reduce((s, p) => s + p[1], 0);
  for (const [y, l] of at) { sum += l; if (sum >= all * RISE.share) return Math.max(0, y - low); }
  return 0;
}
/** Makes every house that the hill would swallow as tall as it takes to stand out of it. Answers how many there were */
export function outOfTheHill(buildings, base) {
  if (!base) return 0; let n = 0;
  for (const b of buildings) {
    if (b.h0 || b.h > 60) continue; const need = groundUp(b.pts, base) + (b.kind === 'shop' ? RISE.shop : b.kind === 'garage' ? RISE.garage : RISE.storey);
    if (b.h < need) { b.h = Math.min(need, b.h + RISE.most); n++; }
  }
  return n;
}
