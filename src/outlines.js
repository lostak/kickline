// Houses the map draws as a relation: one with a courtyard, or whose wall is drawn in several pieces, or several houses under one name.
// Everything that builds a street reads plain closed outlines, so each such house is turned into that: its pieces joined end to end, one
// outline for each ring, and a courtyard big enough to matter let into it by a cut from the wall (a keyhole, the two sides of the cut lying
// on each other), so the roof, the walls and what is solid all leave it open. Pure.
export const COURT = { area: 60, most: 4 };           // m2: a smaller one is a light well, roofed over; how many a house gets, the biggest first

const same = (a, b) => a.lat === b.lat && a.lon === b.lon;
const open = (r) => (r.length > 1 && same(r[0], r[r.length - 1]) ? r.slice(0, -1) : r);
// twice the area of a ring, in degrees: its sign says which way round it goes
const turn = (r) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j].lon - r[0].lon) * (r[i].lat - r[0].lat) - (r[i].lon - r[0].lon) * (r[j].lat - r[0].lat); return a; };
const M2 = (r) => Math.abs(turn(r)) / 2 * 111320 * 111320 * Math.cos((r[0].lat * Math.PI) / 180);

/** The pieces of a wall, in any order and drawn either way, joined into rings (first corner not repeated). What doesn't close is strung together as it comes. */
export function joinRings(lines) {
  const left = lines.filter((l) => l && l.length > 1).map((l) => l.map(({ lat, lon }) => ({ lat, lon }))), rings = [], loose = [];
  while (left.length) {
    let r = left.shift();
    while (!same(r[0], r[r.length - 1])) {
      const e = r[r.length - 1], i = left.findIndex((l) => same(l[0], e) || same(l[l.length - 1], e)); if (i < 0) break;
      const [l] = left.splice(i, 1); r = r.concat((same(l[0], e) ? l : l.reverse()).slice(1));
    }
    if (same(r[0], r[r.length - 1])) { if (r.length > 3) rings.push(open(r)); } else loose.push(...r);
  }
  if (loose.length > 2 && !rings.length) rings.push(loose);
  return rings;
}

const inRing = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].lat > p.lat) !== (r[j].lat > p.lat) && p.lon < ((r[j].lon - r[i].lon) * (p.lat - r[i].lat)) / (r[j].lat - r[i].lat) + r[i].lon) c = !c; return c; };
const side = (a, b, p) => (b.lon - a.lon) * (p.lat - a.lat) - (b.lat - a.lat) * (p.lon - a.lon);
const crosses = (a, b, r) => { for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const p = r[j], q = r[i]; if (same(p, a) || same(q, a) || same(p, b) || same(q, b)) continue; if (side(a, b, p) * side(a, b, q) < 0 && side(p, q, a) * side(p, q, b) < 0) return true; } return false; };

/** One outline that goes round the wall and, by a cut, round each courtyard */
export function keyhole(outer, courts) {
  let R = outer; const k = Math.cos((outer[0].lat * Math.PI) / 180) ** 2, left = courts.map((c) => (turn(c) * turn(outer) > 0 ? [...c].reverse() : c));
  while (left.length) {
    // the shortest cut there is to any of them that runs through no wall
    const cuts = []; left.forEach((c, n) => c.forEach((q, j) => R.forEach((p, i) => cuts.push([(p.lat - q.lat) ** 2 + (p.lon - q.lon) ** 2 * k, n, i, j])))); cuts.sort((a, b) => a[0] - b[0]);
    const got = cuts.find(([, n, i, j]) => !crosses(R[i], left[n][j], R) && !left.some((c) => crosses(R[i], left[n][j], c))); if (!got) break;
    const [, n, i, j] = got, [c] = left.splice(n, 1); R = [...R.slice(0, i + 1), ...c.slice(j), ...c.slice(0, j + 1), ...R.slice(i)];
  }
  return R;
}

/** The map's elements with every house that is a relation as plain ways (but not the park we are at: park, its type/id). (their numbers: the relation's own, out of the way of real ones) */
export function plainHouses(around, park = null) {
  if (!around.some((e) => e.type === 'relation' && e.tags && e.tags.building)) return around;
  const out = [], ways = new Set(), key = (r) => { let lat = 0, lon = 0; for (const p of open(r)) { lat += p.lat; lon += p.lon; } const n = open(r).length; return `${n} ${(lat / n).toFixed(6)} ${(lon / n).toFixed(6)}`; };
  for (const e of around) if (e.type === 'way' && e.tags && e.tags.building && e.geometry && e.geometry.length > 2) ways.add(key(e.geometry));
  for (const e of around) {
    if (e.type !== 'relation' || !e.tags || !e.tags.building) { out.push(e); continue; }
    const lines = (role) => (e.members || []).filter((m) => m.role === role && m.geometry).map((m) => m.geometry), rings = joinRings(lines('outer')), holes = joinRings(lines('inner')).filter((h) => M2(h) >= COURT.area).sort((a, b) => M2(b) - M2(a));
    if (`relation/${e.id}` === park && e.tags.building !== 'roof') continue;      // (the skatepark itself, mapped as a building as well: Kona was a warehouse, and you started on its roof)
    rings.forEach((r, n) => {
      if (ways.has(key(r))) return;                                               // (its wall is mapped as a house itself)
      const mine = holes.filter((h) => inRing(h[0], r) || inRing(h[h.length >> 1], r)).slice(0, COURT.most), pts = mine.length ? keyhole(r, mine) : r; out.push({ type: 'way', id: 8e12 + (e.id % 1e9) * 16 + (n & 15), tags: e.tags, geometry: [...pts, pts[0]] });
    });
  }
  for (const k of Object.keys(around)) if (!/^\d+$/.test(k)) out[k] = around[k];      // (partial, failed)
  return out;
}
