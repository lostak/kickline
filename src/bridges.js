// Bridges and overpasses from OpenStreetMap (Dec 20 2026). Until now every way tagged bridge=* was
// skipped, so Burnside (a park famous for being UNDER the Burnside Bridge) sat in open sky. Here each
// bridge way becomes a deck at a believable height with parapets, piers standing on clear ground
// (never on a street, sidewalk, building or in the park) and, where a viaduct lands, a solid approach
// embankment that slopes down to the street it becomes. Pure: no three.js (render.js draws it).
//
// Heights. OSM has no deck heights, only layer=*. Bridge ways are joined into networks by their
// shared ends; a network that crosses a street, railway, building or the park is an OVERPASS: its
// underside clears the ground by CLEAR(layer) (5.2 m for layer 1, +2.4 m a layer), rising from its
// free ends at GRADE after an abutment step, as viaducts do. A network over nothing (a creek, a
// gully) is a plain crossing: its deck runs straight between its banks, with a way under it where there is room (PASS). Where an overpass deck is too
// low to ride under (CLEAR_MIN), it is solid ground to the game (an embankment), not a ceiling.
//
// Riding over them. The world has one height at a point, so a deck is a second one: topsOf(decks) answers
// for whoever is up there (eye: how high they are), and the ground answers everybody else. Low ends and
// approaches are the same from anywhere: you roll up them from the street. (world.js height)
import { roadHalfWidth, SIDEWALK_W } from './streets.js';
import { easeNet } from './deckline.js';

export const CLEAR = (layer) => Math.min(14, 5.2 + 2.4 * (Math.max(1, layer) - 1));
export const GRADE = 0.08;           // a viaduct's rise from its free ends (8 %)
export const SAIL = { run: 45, low: 1.5, flat: 3, more: 2.8, ease: 25, clear: 5.6, grade: 0.05 };      // m: over that much low, flat ground that nothing known lies on (a river: its water is not known yet) the deck clears that much more, so that boats fit under it; clear, grade: how far one that goes from bank to bank rises for them
export const ABUT = 3.5;             // the step at an overpass's free end (the embankment it lands on)
export const EMB_GRADE = 0.07;       // the approach embankment's slope beyond the free end
export const TRAIN_ROOM = 4.9;       // m from the top of a railway's deck to the underside of one over it
export const CLEAR_MIN = 4.2;        // lower than this under the deck: solid, not something to ride under
export const PASS = 3;               // ...and under a plain crossing, where nothing but you goes through
const room = (d) => (d.over ? CLEAR_MIN : PASS);
export const DECK_T = { road: 1.3, rail: 1.1, foot: 0.6 };
export const PARAPET = { road: 1.0, rail: 0.6, foot: 1.1 };
export const SPAN = { road: 30, rail: 24, foot: 18 };
export const PIER_R = { road: 0.7, rail: 0.6, foot: 0.3 };
export const PARA_W = 0.35;        // parapet thickness
export const REACH = 0.6;          // m under a deck's top that still counts as being on it, not beneath it
export const FLIGHT = 0.5;            // ... and of the stairs a footbridge ends in where that slope has no room
export const TRACK_HW = 1.7;          // m from the middle of a track that a train needs
export const RISER = 0.16;           // m, one step of them
const STEP = 4;                      // deck vertices every 4 m
const SNAP = 1.5;                    // way ends closer than this are the same node

const RAIL = /^(rail|light_rail|subway|tram|narrow_gauge|monorail|disused|preserved|funicular)$/;
const FOOT = /^(footway|cycleway|path|pedestrian|bridleway|steps|track|service)$/;
const LINK = /_link$/;

// Which ways are bridges, what kind, and how wide (half-width of the deck between the parapets).
export function bridgeKind(t) {
  if (!t || !t.bridge || t.bridge === 'no' || t.tunnel === 'yes' || t.tunnel === 'building_passage') return null;
  if (t.highway && !/^(construction|proposed|abandoned|platform)$/.test(t.highway)) return FOOT.test(t.highway) ? 'foot' : 'road';
  if (t.railway && RAIL.test(t.railway)) return 'rail';
  return null;
}
export function bridgeHalfWidth(t) {
  const kind = bridgeKind(t);
  if (!kind) return 0;
  const w = parseFloat(t.width);
  if (w > 1 && w < 60) return w / 2;
  if (kind === 'rail') { const n = parseInt(t.tracks, 10); return n > 1 && n < 8 ? 2.4 * n : 2.6; }
  if (kind === 'foot') return t.highway === 'service' || t.highway === 'track' ? 2.6 : 1.6;
  const lanes = parseInt(t.lanes, 10);
  if (t.highway === 'motorway') return lanes > 0 && lanes < 10 ? (lanes * 3.6 + 3.5) / 2 : 7.5;
  if (LINK.test(t.highway)) return lanes > 1 && lanes < 6 ? (lanes * 3.5 + 2) / 2 : 3.8;
  const hw = roadHalfWidth(t) || 3.5;
  // a road bridge carries its sidewalks over too (a sidewalk=no bridge doesn't)
  return hw + (t.sidewalk === 'no' || t.sidewalk === 'none' ? 0.6 : SIDEWALK_W * 0.8);
}

function densify(pts, step) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(l / step));
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
  }
  return out;
}
function segHit(a, b, c, d) {
  const d1x = b.x - a.x, d1z = b.z - a.z, d2x = d.x - c.x, d2z = d.z - c.z, den = d1x * d2z - d1z * d2x;
  if (Math.abs(den) < 1e-9) return false;
  const t = ((c.x - a.x) * d2z - (c.z - a.z) * d2x) / den, u = ((c.x - a.x) * d1z - (c.z - a.z) * d1x) / den;
  return t > 0 && t < 1 && u > 0 && u < 1;
}
/** How much higher a deck goes at each point of its line for what looks like a river under it (SAIL) */
function overWater(line, s, ends, { base, hw, below, blds, poly }) {
  const out = line.map(() => 0); if (!ends.length || s[s.length - 1] < SAIL.run) return null; const bank = Math.min(...ends), g = line.map((p) => base(p.x, p.z)), near = below.filter((q) => q.some((p, i) => i && Math.min(p.x, q[i - 1].x) < Math.max(...line.map((v) => v.x)) + 12 && Math.max(p.x, q[i - 1].x) > Math.min(...line.map((v) => v.x)) - 12 && Math.min(p.z, q[i - 1].z) < Math.max(...line.map((v) => v.z)) + 12 && Math.max(p.z, q[i - 1].z) > Math.min(...line.map((v) => v.z)) - 12));
  const free = line.map((p, i) => g[i] < bank - SAIL.low && !(poly && inPoly(p.x, p.z, poly)) && !blds.some((b) => inPoly(p.x, p.z, b)) && !near.some((q) => q.some((c, k) => k && segDist(p, q[k - 1], c) < hw + 3)));
  for (let i = 0; i < line.length; i++) {
    if (!free[i]) continue; let j = i; while (j + 1 < line.length && free[j + 1]) j++; const a = s[i], b = s[j], h = g.slice(i, j + 1).sort((x, y) => x - y);
    if (b - a >= SAIL.run && h[Math.floor(h.length * 0.9)] - h[Math.floor(h.length * 0.1)] < SAIL.flat) for (let k = i; k <= j; k++) { const t = Math.min(1, Math.min(s[k] - a, b - s[k]) / SAIL.ease); out[k] = SAIL.more * t * t * (3 - 2 * t); } i = j;
  }
  return out;
}
const PARK_EDGE = 3;                 // a free end this close to the park's outline counts as in it
function edgeDist(x, z, p) {
  let best = Infinity;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[j], b = p[i], abx = b.x - a.x, abz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / (abx * abx + abz * abz || 1)));
    best = Math.min(best, Math.hypot(x - a.x - abx * t, z - a.z - abz * t));
  }
  return best;
}
function inPoly(x, z, p) {
  let ins = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i], b = p[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) ins = !ins;
  }
  return ins;
}
function segDist(p, a, b) {
  const abx = b.x - a.x, abz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.z - a.z) * abz) / (abx * abx + abz * abz || 1)));
  return Math.hypot(p.x - a.x - abx * t, p.z - a.z - abz * t);
}
const crossesLine = (line, pts) => { for (let i = 1; i < line.length; i++) for (let j = 1; j < pts.length; j++) if (segHit(line[i - 1], line[i], pts[j - 1], pts[j])) return true; return false; };

/**
 * around: Overpass elements; local(el): its points in the level frame; base(x,z): ground height;
 * roads: the ground streets (streets.js, local points); poly: the park outline; buildings: [{pts}];
 * floor(x,z): the ground with what is dug into it (a concrete river); radius: how far to build. clearOk(x,z): extra test for pier spots (e.g. not inside the park's
 * features). Returns { decks, piers, solids, ceiling(x,z) } (see the bottom).
 */
export function buildBridges({ around, local, base = () => 0, floor = base, roads = [], poly = null, buildings = [], radius = 400, clearOk = () => true }) {
  // 1. the bridge ways, in local metres, clipped to what can be seen from the play area
  const ways = [];
  for (const el of around) {
    if (el.type !== 'way') continue;
    const kind = bridgeKind(el.tags);
    if (!kind) continue;
    const raw = local(el);
    if (raw.length < 2 || raw.every((p) => Math.hypot(p.x, p.z) > radius + 60)) continue;
    ways.push({ id: el.id, tags: el.tags, kind, hw: bridgeHalfWidth(el.tags), layer: parseInt(el.tags.layer, 10) || 1, stairs: kind === 'foot' && el.tags.highway === 'steps', raw, line: densify(raw, STEP) });
  }
  if (!ways.length) return empty();

  // 2. networks: ways joined where their ends meet (union-find over snapped end nodes)
  const nodes = [], nodeOf = (p) => {
    for (const n of nodes) if (Math.hypot(n.x - p.x, n.z - p.z) < SNAP) return n;
    const n = { x: p.x, z: p.z, ways: [], id: nodes.length };
    nodes.push(n); return n;
  };
  for (const w of ways) {
    w.a = nodeOf(w.raw[0]); w.b = nodeOf(w.raw[w.raw.length - 1]);
    w.a.ways.push(w); w.b.ways.push(w);
    w.len = 0; w.s = w.line.map((p, i) => (i ? (w.len += Math.hypot(p.x - w.line[i - 1].x, p.z - w.line[i - 1].z)) : 0));
  }
  const parent = nodes.map((n, i) => i), find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (const w of ways) parent[find(w.a.id)] = find(w.b.id);
  const nets = new Map();
  for (const w of ways) { const k = find(w.a.id); if (!nets.has(k)) nets.set(k, []); nets.get(k).push(w); }

  const ground = (roads || []).map((r) => r.pts);
  // what a bridge can pass over: every street at ground level (motorways too, which streets.js leaves
  // out) and every railway; paths don't count (a creek's footpath ducks under a plain crossing)
  const below = ground.slice(), tracks = [];      // (tracks: the railways among them, on the ground)
  for (const el of around) {
    const t = el.tags || {};
    if (el.type !== 'way' || bridgeKind(t) || t.tunnel === 'yes' || t.layer && parseInt(t.layer, 10) > 0) continue;
    if ((t.highway && /^(motorway|motorway_link|trunk_link|primary_link|secondary_link)$/.test(t.highway)) || (t.railway && RAIL.test(t.railway))) {
      const pts = local(el);
      if (pts.length > 1) { below.push(pts); if (t.railway) tracks.push(pts); }
    }
  }
  const blds = (buildings || []).map((b) => b.pts).filter((p) => p && p.length > 2);
  // how much of the first L m of a path, hw m to either side, lies in a house, on a street or on a railway (m, by the meter)
  const inTheWay = (path, L, hw) => {
    let n = 0, s = 0;
    const pts = densify(path, 1);
    for (let i = 1; i < pts.length && s < L; i++) {
      const a = pts[i - 1], b = pts[i], d = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / d, nz = (b.x - a.x) / d; s += d;
      if ([-hw, 0, hw].some((o) => { const q = { x: b.x + nx * o, z: b.z + nz * o }; return blds.some((p) => inPoly(q.x, q.z, p)) || (roads || []).some((r) => r.pts.some((e, k) => k && segDist(q, r.pts[k - 1], e) < r.hw)) || tracks.some((g) => g.some((e, k) => k && segDist(q, g[k - 1], e) < TRACK_HW)); })) n += d;
    }
    return n;
  };
  const decks = [], piers = [], solids = [];
  const tracksUp = ways.filter((w) => w.kind === 'rail'), above = (w, r) => w.line.some((p) => Math.hypot(p.x, p.z) < radius && r.line.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < w.hw + 1));
  for (const net of nets.values()) {
    const nn = [...new Set(net.flatMap((w) => [w.a, w.b]))];
    // (stairs that join no bridge, and climb nothing as the land lies here: what they led up to isn't there)
    if (net.every((w) => w.stairs) && nn.every((n) => Math.abs(base(n.x, n.z) - base(nn[0].x, nn[0].z)) < 0.6)) continue;
    // free ends: where a bridge way stops at the ground. One past the edge of the data (the bake
    // keeps whole ways, not the next one along) isn't an end: the bridge just carries on out there
    const free = nn.filter((n) => n.ways.length === 1 && Math.hypot(n.x, n.z) <= radius + 40);
    // 3. overpass or plain crossing: does it pass over anything?
    // (stairs that no bridge joins lie on their slope)
    const over = !net.every((w) => w.stairs) && net.some((w) => below.some((g) => crossesLine(w.raw, g)) || (poly && crossesLine(w.raw, [...poly, poly[0]]))
      || (poly && w.line.some((p) => inPoly(p.x, p.z, poly))) || blds.some((b) => crossesLine(w.raw, [...b, b[0]])));
    // (and where it lies over a railway on a bridge of its own, as the upper deck of Manhattan Bridge does, a train fits in between)
    const C = Math.max(...net.map((w) => CLEAR(w.layer)), ...net.flatMap((w) => tracksUp.filter((r) => r.layer < w.layer && above(w, r)).map((r) => CLEAR(r.layer) + DECK_T.rail + TRAIN_ROOM)));
    const of = Math.min(...net.map((w) => +w.id || 0));      // (one name for the whole bridge: its railings are one color)
    // 4. distance (along the network) from every node to each free end: Dijkstra per free end
    const dist = free.map((f) => {
      const d = new Map([[f, 0]]), q = [f];
      while (q.length) {
        q.sort((x, y) => d.get(x) - d.get(y));
        const n = q.shift();
        for (const w of n.ways) {
          const o = w.a === n ? w.b : w.a, v = d.get(n) + w.len;
          if (!d.has(o) || v < d.get(o)) { d.set(o, v); q.push(o); }
        }
      }
      return d;
    });
    for (const w of net) w.dk = w.line.map((p, i) => free.map((f, k) => {
      const da = dist[k].get(w.a), db = dist[k].get(w.b);
      return Math.min(da === undefined ? Infinity : da + w.s[i], db === undefined ? Infinity : db + w.len - w.s[i]);
    }));
    // The map draws many a footbridge's own stairs: those are its way down, to the ground, as steep as stairs are. How far up from
    // each free end somebody has come by then (m): along the stairs, and along the deck at its gentle slope
    const flights = net.some((w) => w.stairs), slope = (w) => (w.stairs ? FLIGHT : GRADE);
    const climb = !flights ? null : free.map((f) => {
      const d = new Map([[f, 0]]), q = [f];
      while (q.length) { const n = q.shift(); for (const w of n.ways) { const o = w.a === n ? w.b : w.a, v = d.get(n) + w.len * slope(w); if (!(d.get(o) <= v)) { d.set(o, v); q.push(o); } } }
      return d;
    });
    // where an approach embankment L long runs from free end f: along the street that carries on from
    // it when there is one (a street shorter than the slope carries on straight past its end), else straight on
    const embPath = (f, L) => {
      const w = f.ways[0], atA = w.a === f;
      const inner = atA ? w.line[Math.min(1, w.line.length - 1)] : w.line[Math.max(0, w.line.length - 2)];
      let path = null;
      for (const g of ground) {
        const s = Math.hypot(g[0].x - f.x, g[0].z - f.z) < 3 ? g : Math.hypot(g[g.length - 1].x - f.x, g[g.length - 1].z - f.z) < 3 ? [...g].reverse() : null;
        if (s && (s[1].x - f.x) * (f.x - inner.x) + (s[1].z - f.z) * (f.z - inner.z) > 0) { path = s; break; }
      }
      if (!path) {
        const dx = f.x - inner.x, dz = f.z - inner.z, l = Math.hypot(dx, dz) || 1;
        path = [{ x: f.x, z: f.z }, { x: f.x + (dx / l) * L, z: f.z + (dz / l) * L }];
      }
      // a street shorter than the slope carries on straight past its end
      if (path.length > 1) {
        let pl = 0;
        for (let i = 1; i < path.length; i++) pl += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
        if (pl < L) {
          const a = path[path.length - 2], b = path[path.length - 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
          path = path.concat([{ x: b.x + ((b.x - a.x) / l) * (L - pl + 1), z: b.z + ((b.z - a.z) / l) * (L - pl + 1) }]);
        }
      }
      return path;
    };
    const endH = free.map((f) => base(f.x, f.z));
    // the abutment step: an end at the level of what the bridge passes over lands ABUT up (on the
    // embankment it rises from); an end already up on high ground (a bank, a street above a pit, like
    // Burnside's) needs none
    const lowNear = free.map(() => Infinity);
    for (const w of net) w.line.forEach((p, i) => w.dk[i].forEach((d, k) => { if (d < 80) lowNear[k] = Math.min(lowNear[k], base(p.x, p.z)); }));
    // ... and an end in the park (a stair or ramp down from a bridge above it, like Štvanice's off
    // Hlávkův most) is where the walkway reaches the park's floor: at grade, with no embankment wall
    // built across the park
    // (an end whose embankment would run into the park counts too: the wall would cut across the park)
    const inParkPt = (p) => inPoly(p.x, p.z, poly) || edgeDist(p.x, p.z, poly) < PARK_EDGE;
    const inPark = (f) => !!poly && (inParkPt(f) || densify(embPath(f, ABUT / EMB_GRADE), STEP).some((p, i) => i && Math.hypot(p.x - f.x, p.z - f.z) <= ABUT / EMB_GRADE + 1e-6 && inParkPt(p)));
    const abut = free.map((f, k) => f.ways[0].stairs || inPark(f) ? 0 : Math.max(0, Math.min(ABUT, ABUT - (endH[k] - lowNear[k]))));
    // ... and from such a high end the deck runs level for as long as the ground beside it stays up there and nothing passes
    // under (m): what it has to clear begins where the ground falls away. (It used to hop over the bank first.)
    const level = free.map((f, k) => {
      const w = f.ways[0]; if (w.stairs || endH[k] - lowNear[k] < ABUT) return 0;
      const L = w.a === f ? w.line : w.line.slice().reverse(); let s = 0;
      for (let i = 1; i < L.length; i++) { if (base(L[i].x, L[i].z) < endH[k] - 1 || below.some((g) => crossesLine([L[i - 1], L[i]], g)) || (poly && inPoly(L[i].x, L[i].z, poly))) break; s += Math.hypot(L[i].x - L[i - 1].x, L[i].z - L[i - 1].z); }
      return s;
    });
    // 5. deck top at every vertex: the free ends' heights blended by distance (the banks), and for an
    //    overpass at least its clearance over the ground right under it, rising from the nearest end
    const rivers = net.map((w) => (climb ? null : overWater(w.line, w.s, endH, { base, hw: w.hw, below, blds, poly }))), crown = Math.max(-Infinity, ...net.flatMap((w, n) => (rivers[n] ? w.line.filter((p, i) => rivers[n][i] > SAIL.more * 0.99).map((p) => base(p.x, p.z) + SAIL.clear) : [])));      // (how high the underside is to lie over the water)
    for (const [nth, w] of net.entries()) {
      const more = rivers[nth];
      const tops = w.line.map((p, i) => {
        let sw = 0, sh = 0, dmin = Infinity, kmin = -1;
        w.dk[i].forEach((d, k) => {
          if (!Number.isFinite(d)) return;
          const wt = 1 / (d + 1) ** 2; sw += wt; sh += wt * endH[k];
          if (d < dmin) { dmin = d; kmin = k; }
        });
        const g = base(p.x, p.z), ref = sw ? sh / sw : g;
        if (!over || (kmin >= 0 && dmin > 0 && dmin <= level[kmin] && g > endH[kmin] - 1)) return Math.max(ref, g + LEVEL, crown > -Infinity ? ref + Math.max(0, Math.min(crown + DECK_T[w.kind] - ref, SAIL.grade * (kmin < 0 ? 1e3 : dmin))) : -Infinity);      // (a bridge over a river rises to its middle)
        const up = more ? more[i] : 0, rise = climb ? Math.min(C + DECK_T[w.kind], ...climb.map((m, k) => abut[k] + Math.min((m.get(w.a) ?? Infinity) + w.s[i] * slope(w), (m.get(w.b) ?? Infinity) + (w.len - w.s[i]) * slope(w))))
          : kmin < 0 ? C + up + DECK_T[w.kind] : Math.min(C + up + DECK_T[w.kind], abut[kmin] + GRADE * dmin);
        return Math.max(ref, g + rise);
      });
      // smooth the kinks the ground made (a couple of passes; the ends stay put)
      for (let pass = 0; pass < 3; pass++) for (let i = 1; i < tops.length - 1; i++) tops[i] = Math.max(tops[i], (tops[i - 1] + tops[i] * 2 + tops[i + 1]) / 4);
      w.top = tops;
    }
    // ways meeting at a node agree on its height (the average of their ends there)
    for (const n of nn) {
      if (n.ways.length < 2) continue;
      const hs = n.ways.map((w) => (w.a === n ? w.top[0] : w.top[w.top.length - 1]));
      const h = hs.reduce((a, b) => a + b, 0) / hs.length;
      for (const w of n.ways) { if (w.a === n) w.top[0] = h; if (w.b === n) w.top[w.top.length - 1] = h; }
    }
    if (over) easeNet(net);      // (long gentle curves, not every dip of the ground: deckline.js)
    // stairs climb evenly from their one end to the other
    for (const w of net) if (w.stairs) { const a = w.top[0], b = w.top[w.top.length - 1]; w.top = w.line.map((p, i) => Math.max(a + ((b - a) * w.s[i]) / (w.len || 1), i && i < w.line.length - 1 ? base(p.x, p.z) + LEVEL : -Infinity)); }
    // 6. approach embankments: an overpass's free end lands ABUT up, so the street beyond it climbs
    //    to meet it (follow the continuing street when there is one, else straight on)
    if (over) for (const f of free) {
      const w = f.ways[0], atA = w.a === f, top = atA ? w.top[0] : w.top[w.top.length - 1];
      const rise = top - base(f.x, f.z);
      if (rise < 0.06) continue;
      // a long gentle slope is a guess. Where a footbridge's would run into a house or over a street, it ends in stairs, as such a bridge does
      const long = Math.max(1.5, rise / EMB_GRADE), short = Math.max(1.5, rise / FLIGHT), far = embPath(f, long);
      let steps = w.kind === 'foot' && rise > 0.8 && inTheWay(far, long, w.hw) > 0, path = far, from = f;
      if (steps) {
        // straight on, or from a landing to the one side or the other
        const ahead = embPath(f, short), l = Math.hypot(ahead[1].x - f.x, ahead[1].z - f.z) || 1, ux = (ahead[1].x - f.x) / l, uz = (ahead[1].z - f.z) / l, hw = w.hw, mid = { x: f.x + ux * hw, z: f.z + uz * hw }, end = { x: f.x + ux * hw * 2, z: f.z + uz * hw * 2 };
        if (inTheWay(ahead, short, hw) === 0) path = ahead;
        else {
          const side = inTheWay([{ x: f.x, z: f.z }, end], hw * 2, hw) > 0 ? undefined : [1, -1].find((sd) => { const a = { x: mid.x - uz * sd * hw, z: mid.z + ux * sd * hw }; path = [a, { x: a.x - uz * sd * (short + 1), z: a.z + ux * sd * (short + 1) }]; return inTheWay(path, short, hw) === 0; });
          if (side) { from = path[0]; decks.push(deckOf({ of, id: `${w.id}l${f.id}`, kind: w.kind, hw, line: [{ x: f.x, z: f.z }, end], top: [top, top], ramp: true, over, landing: side }, floor)); } else { steps = false; path = far; }
        }
      }
      const L = steps ? short : long;
      const line = [{ x: from.x, z: from.z }], tp = [top];
      let s = 0;
      for (const p of densify(path, STEP).slice(1)) {
        const q = line[line.length - 1], d = Math.hypot(p.x - q.x, p.z - q.z);
        if (s + d >= L) { const k = (L - s) / (d || 1); line.push({ x: q.x + (p.x - q.x) * k, z: q.z + (p.z - q.z) * k }); tp.push(base(line[line.length - 1].x, line[line.length - 1].z)); break; }
        s += d; line.push(p); tp.push(Math.max(base(p.x, p.z), top - rise * (s / L)));
      }
      if (line.length > 1) decks.push(deckOf({ of, id: `${w.id}e${f.id}`, kind: w.kind, hw: w.hw, line, top: tp, ramp: true, over, steps }, floor));
    }
    for (const w of net) decks.push(deckOf({ of, id: w.id, kind: w.kind, hw: w.hw, line: w.line, top: w.top, name: w.tags.name || '', layer: w.layer, over, steps: w.stairs, tags: w.tags, raw: w.raw }, floor));
  }

  // 7. piers: a bent (one column, or two under a wide deck) every SPAN metres where the deck is high
  //    enough to stand on its own, moved up to a third of a span to find clear ground
  const clearSegs = [];
  for (const r of roads || []) for (let i = 1; i < r.pts.length; i++) clearSegs.push({ a: r.pts[i - 1], b: r.pts[i], pad: r.hw + SIDEWALK_W + 0.6 });
  const onStreet = (x, z) => clearSegs.some((q) => segDist({ x, z }, q.a, q.b) < q.pad);
  const inPark = (x, z) => poly && (inPoly(x, z, poly) || poly.some((p, i) => i && segDist({ x, z }, poly[i - 1], p) < 3));
  const inBld = (x, z) => blds.some((b) => inPoly(x, z, b));
  const ok = (x, z) => Math.hypot(x, z) < radius + 40 && !onStreet(x, z) && !inPark(x, z) && !inBld(x, z) && clearOk(x, z);
  for (const d of decks) {
    if (d.ramp) continue;
    const span = SPAN[d.kind], cols = d.hw * 2 >= 12 ? [-(d.hw - 2.2), d.hw - 2.2] : [0];
    let next = span * 0.5;
    while (next < d.len - 2) {
      let placed = false;
      for (const sh of [0, 3, -3, 6, -6, 9, -9]) {
        const s = next + sh;
        if (s < 2 || s > d.len - 2) continue;
        const at = d.at(s);
        if (at.under < CLEAR_MIN || d.at(s - STEP).under < CLEAR_MIN || d.at(s + STEP).under < CLEAR_MIN) continue;     // not in the solid low end
        const spots = cols.map((o) => ({ x: at.x + at.nx * o, z: at.z + at.nz * o }));
        if (!spots.every((q) => ok(q.x, q.z))) continue;
        for (const q of spots) piers.push({ x: q.x, z: q.z, r: PIER_R[d.kind], top: at.top - DECK_T[d.kind], yaw: Math.atan2(at.dx, at.dz), deck: d.id });
        if (cols.length > 1) d.caps.push({ x: at.x, z: at.z, top: at.top - DECK_T[d.kind], yaw: Math.atan2(at.dx, at.dz), w: d.hw * 2 - 1.2 });
        placed = true; next = s + span; break;
      }
      if (!placed) next += span / 3;
    }
  }
  // 8. what stands in the way: piers are solid columns. Low decks, embankments and parapets keep the
  //    street's things (lamps, parked cars) out from under them; what you ride on is topsOf
  for (const p of piers) {
    const r = p.r, h = p.top - base(p.x, p.z);
    if (h > 0) solids.push({ pts: Array.from({ length: 8 }, (_, i) => ({ x: p.x + r * Math.cos((i * Math.PI) / 4 + Math.PI / 8), z: p.z + r * Math.sin((i * Math.PI) / 4 + Math.PI / 8) })), h, kind: 'pier' });
  }
  //    a plain crossing (at grade over a creek) is ridden across like the street it is: only its
  //    parapets stand in the way, where they stand above the ground
  const strip = (a, b, o0, o1) => {
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
    return [{ x: a.x + nx * o0, z: a.z + nz * o0 }, { x: b.x + nx * o0, z: b.z + nz * o0 }, { x: b.x + nx * o1, z: b.z + nz * o1 }, { x: a.x + nx * o1, z: a.z + nz * o1 }];
  };
  for (const d of decks) {
    for (let i = 1; i < d.line.length; i++) {
      const a = d.line[i - 1], b = d.line[i];
      const g = base((a.x + b.x) / 2, (a.z + b.z) / 2), top = Math.max(d.top[i - 1], d.top[i]);
      if (!d.over) {
        const h = top + PARAPET[d.kind] - g;
        if (top - g < 1.6 && h > 0.3) for (const sd of [1, -1]) solids.push({ pts: strip(a, b, sd * (d.hw - PARA_W), sd * d.hw), h, kind: 'parapet' });
        continue;
      }
      if (Math.min(d.under[i - 1], d.under[i]) >= CLEAR_MIN) continue;
      solids.push({ pts: strip(a, b, -d.hw, d.hw), h: top + PARAPET[d.kind] - g, kind: 'embankment' });
    }
  }
  return { decks, piers, solids, ceiling: ceilingOf(decks), tops: topsOf(decks), count: { decks: decks.filter((d) => !d.ramp).length, ramps: decks.filter((d) => d.ramp).length, piers: piers.length } };
}

/** The bridges cars drive over, as streets for drive.js roadNet: they join the ones they carry on from at their ends */
export function bridgeRoads(decks, roads = []) {
  const known = new Set(roads.map((r) => r.id));
  return (decks || []).filter((d) => d.kind === 'road' && !d.ramp && d.raw && !known.has(d.id)).map((d) => ({ pts: d.raw, hw: roadHalfWidth(d.tags) || Math.max(2.6, d.hw - 1), id: d.id, up: true, tags: { ...d.tags, 'parking:both': 'no' } }));
}
/**
 * How high the street is for a car at (x, z). q: the car (up: it is on a bridge; y: how high it was a moment ago, if that
 * is known). It rolls up an approach and over; one crossing under it, or through an embankment, stays where it is.
 */
export function carHeight(world, x, z, q = null) {
  const g = world.height(x, z, true); if (!world.tops) return g;
  const known = !!q && Number.isFinite(q.y), t = world.tops(x, z, known ? q.y : q && q.up ? Infinity : undefined);
  return t === null || t < g || (known && t - q.y > 0.5) ? g : t;
}
/** The same for wheels that are drawn `lift` over it, as high as a street lies on the land (trafficview.js LIFT): a deck is drawn where it is, with no street on it */
export function wheelHeight(world, x, z, q, lift) { const h = carHeight(world, x, z, q); return world.tops ? h - Math.min(lift, Math.max(0, h - world.height(x, z, true))) : h; }

// One deck: its centreline, half-width, the top at each vertex and the clearance under it; at(s) gives
// any point along it (position, sideways normal, heights).
function deckOf(d, base) {
  const { line } = d;
  d.s = [0]; d.len = 0;
  for (let i = 1; i < line.length; i++) d.s.push((d.len += Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z)));
  d.under = line.map((p, i) => d.top[i] - DECK_T[d.kind] - base(p.x, p.z));
  d.caps = [];
  d.at = (s) => {
    let i = 1;
    while (i < line.length - 1 && d.s[i] < s) i++;
    const a = line[i - 1], b = line[i], seg = d.s[i] - d.s[i - 1] || 1, t = Math.max(0, Math.min(1, (s - d.s[i - 1]) / seg));
    const dx = (b.x - a.x) / seg, dz = (b.z - a.z) / seg;
    const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, top = d.top[i - 1] + (d.top[i] - d.top[i - 1]) * t;
    return { x, z, top, under: top - DECK_T[d.kind] - base(x, z), dx, dz, nx: -dz, nz: dx };
  };
  return d;
}

// The underside above (x,z) (the girders' bottoms where it has them), or Infinity: the camera keeps under it (a chase camera that rose through
// the deck would show you the road on top instead of the rider below). Grid of deck segments.
const CELL = 16;
function ceilingOf(decks) {
  const grid = new Map();
  for (const d of decks) d.girders = girderOffsets(d).length > 0;
  for (const d of decks) for (let i = 1; i < d.line.length; i++) {
    // too low to pass under: a solid wall the rider stands on (step 8), not a roof (a "ceiling" under
    // the rider's feet would pull the camera into the ground)
    if (Math.min(d.under[i - 1], d.under[i]) < room(d)) continue;
    const a = d.line[i - 1], b = d.line[i], pad = d.hw;
    const seg = { a, b, d, i };
    for (let gx = Math.floor((Math.min(a.x, b.x) - pad) / CELL); gx <= Math.floor((Math.max(a.x, b.x) + pad) / CELL); gx++)
      for (let gz = Math.floor((Math.min(a.z, b.z) - pad) / CELL); gz <= Math.floor((Math.max(a.z, b.z) + pad) / CELL); gz++) {
        const k = gx * 65536 + gz;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(seg);
      }
  }
  // a point counts for the segment it lies square to; only off the outside of a bend (square to
  // neither segment) does the nearest end of one count
  // (eye: how high you are. A deck you stand on, or one below you, is no roof)
  return (x, z, eye = -Infinity) => {
    let best = Infinity, corner = Infinity;
    for (const { a, b, d, i } of grid.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL)) || []) {
      const abx = b.x - a.x, abz = b.z - a.z;
      const raw = ((x - a.x) * abx + (z - a.z) * abz) / (abx * abx + abz * abz || 1), t = Math.max(0, Math.min(1, raw));
      if (Math.hypot(x - a.x - abx * t, z - a.z - abz * t) > d.hw) continue;
      const u = d.top[i - 1] + (d.top[i] - d.top[i - 1]) * t - DECK_T[d.kind] - (d.girders ? GIRDER_D : 0);
      if (u + DECK_T[d.kind] + (d.girders ? GIRDER_D : 0) < eye + REACH) continue;
      if (raw >= -1e-6 && raw <= 1 + 1e-6) { if (u < best) best = u; } else if (u < corner) corner = u;
    }
    return best < Infinity ? best : corner;
  };
}

/**
 * What you ride on up there: (x, z, eye) => the height of the deck under somebody at height `eye`, or null (no deck, or
 * one over their head). Its edges are the parapets, but not where another deck joins on. Without an eye only what is
 * solid from the ground up answers: a low deck, an approach.
 */
const LEVEL = 0.05, EASE = 1.6;
export function topsOf(decks) {
  // which way the road goes on from p towards q; and, where a deck ends, from its end along the one that joins on there
  const go = (p, q) => (p && q ? { x: q.x - p.x, z: q.z - p.z } : null);
  const grid = new Map(), ends = decks.flatMap((d) => { const L = d.line, n = L.length - 1; return [{ d, p: L[0], e: go(L[0], L[1]) }, { d, p: L[n], e: go(L[n], L[n - 1]) }]; });
  const joined = (d, p) => { const f = ends.find((e) => e.d !== d && Math.hypot(e.p.x - p.x, e.p.z - p.z) < SNAP); return f ? f.e : null; };
  for (const d of decks) {
    const n = d.line.length - 1;
    for (let i = 1; i <= n; i++) {
      const a = d.line[i - 1], b = d.line[i], abx = b.x - a.x, abz = b.z - a.z, pad = d.hw;
      const q = { ax: a.x, az: a.z, abx, abz, ll: abx * abx + abz * abz || 1, hw: d.hw, y0: d.top[i - 1], dy: d.top[i] - d.top[i - 1], para: PARAPET[d.kind], solid: !(Math.min(d.under[i - 1], d.under[i]) >= room(d)), before: i > 1 ? go(a, d.line[i - 2]) : joined(d, a), after: i < n ? go(b, d.line[i + 1]) : joined(d, b) };
      // (a crossing level with the street stands LEVEL off it, for the eye; wheels take that in a stride, not as a kicker)
      if (!d.over && !d.ramp) { q.la = i === 1 && !q.before; q.lb = i === n && !q.after; }
      for (let gx = Math.floor((Math.min(a.x, b.x) - pad) / CELL); gx <= Math.floor((Math.max(a.x, b.x) + pad) / CELL); gx++)
        for (let gz = Math.floor((Math.min(a.z, b.z) - pad) / CELL); gz <= Math.floor((Math.max(a.z, b.z) + pad) / CELL); gz++) { const k = gx * 65536 + gz; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(q); }
    }
  }
  return (x, z, eye) => {
    const list = grid.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL)); if (!list) return null;
    let road = -Infinity, wall = -Infinity, foot = 0, bend = -Infinity, on = false;        // the road, a parapet (and the deck it stands on), the outside of a bend
    for (const q of list) {
      const raw = ((x - q.ax) * q.abx + (z - q.az) * q.abz) / q.ll, t = raw < 0 ? 0 : raw > 1 ? 1 : raw, square = raw >= -1e-6 && raw <= 1 + 1e-6;
      // (past this stretch: only the wedge on the outside of a bend, before the next one begins)
      if (!square) { const e = raw < 0 ? q.before : q.after; if (!e || (x - q.ax - q.abx * t) * e.x + (z - q.az - q.abz * t) * e.z > 0) continue; }
      const o = Math.hypot(x - q.ax - q.abx * t, z - q.az - q.abz * t); if (o > q.hw) continue;
      if (square) on = true;
      let y = q.y0 + q.dy * t; if (q.la || q.lb) { const l = Math.sqrt(q.ll), e = Math.min(q.la ? l * t : 9, q.lb ? l * (1 - t) : 9); if (e < EASE) y -= LEVEL * (1 - e / EASE); } if (!q.solid && !(eye > y - REACH)) continue;
      if (o > q.hw - PARA_W) { if (y + q.para > wall) { wall = y + q.para; foot = y; } } else if (!square) bend = Math.max(bend, y); else if (y > road) road = y;
    }
    const top = road > -Infinity ? road : on ? -Infinity : bend; if (top === -Infinity) return wall === -Infinity ? null : wall;
    return wall > top && foot > top + 1 ? wall : top;
  };
}
// Would a tree h m tall with its trunk at (x, z) stand in a deck, or come up through it? (A low one under a high bridge is fine, and one
// beside it: TRUNK m from its edge.) Read from a photo, h says nothing: what is green up on a deck is no tree under it
export const TRUNK = 1;
export function treeInDeck(decks, base = () => 0) {
  const B = (decks || []).map((d) => { const xs = d.line.map((p) => p.x), zs = d.line.map((p) => p.z), m = d.hw + TRUNK; return { d, m, x0: Math.min(...xs) - m, x1: Math.max(...xs) + m, z0: Math.min(...zs) - m, z1: Math.max(...zs) + m }; });
  return (x, z, h = 8) => B.some(({ d, m, x0, x1, z0, z1 }) => {
    if (x < x0 || x > x1 || z < z0 || z > z1) return false;
    for (let i = 1; i < d.line.length; i++) { const a = d.line[i - 1], b = d.line[i], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(a.x + dx * t - x, a.z + dz * t - z) < m && base(x, z) + h > d.top[i - 1] + (d.top[i] - d.top[i - 1]) * t - DECK_T[d.kind]) return true; }
    return false;
  });
}
function empty() { return { decks: [], piers: [], solids: [], ceiling: () => Infinity, tops: null, count: { decks: 0, ramps: 0, piers: 0 } }; }

// Girders under a deck: one every ~3.2 m across (none under a footbridge), offsets from the centreline.
export const GIRDER_W = 0.28, GIRDER_D = 0.8;
export function girderOffsets(d) {
  if (d.kind === 'foot' || d.hw < 2.5) return [];
  const n = Math.max(2, Math.round((d.hw * 2 - 2) / 3.2));
  return Array.from({ length: n }, (_, k) => -d.hw + 1 + ((d.hw * 2 - 2) * k) / (n - 1));
}

// Triangles for one deck (pure, for render.js): { top: { pos, uv }, shell: { pos, nrm } }, both plain
// triangle lists. top = the road surface between the parapets (uv = metres across, metres along, as
// the street ribbons have); shell = parapets (inner face, cap, outer face), the fascia and, under a
// deck high enough to ride beneath, its soffit. Where the deck is low (an embankment or approach),
// the outer faces run down into the ground as retaining walls. ground(x,z) is the drawn ground height.
// open: a footbridge has a railing on a low curb in place of the walls (rail, the same kind of list, to be drawn from both sides).
export const CURB = 0.18, RAILING = { bars: [0.42, 0.6, 0.78], bar: 0.028, hand: 0.07, post: 0.055, every: 1.9 };      // m: the bars' heights over the deck and how thick they are, the handrail, the posts and how far apart
export const RAIL_COLORS = [[0.36, 0.39, 0.4], [0.16, 0.24, 0.2], [0.62, 0.63, 0.6], [0.11, 0.12, 0.13]];              // galvanized, dark green, cream, black; one for each bridge
// walk: the sidewalks on it (deckpaint.js), a list of their own in `walk`, as wide as the roadway leaves them.
export function bridgeDeckGeometry(d, ground, open = false, walk = null) {
  const fenced = open && d.kind === 'foot', high = PARAPET[d.kind], rail = { pos: [], nrm: [] };
  const L = d.line, n = L.length, P = fenced ? CURB : high, T = DECK_T[d.kind], hi = d.hw - PARA_W;
  const nrm = L.map((p, i) => {
    const a = L[Math.max(0, i - 1)], b = L[Math.min(n - 1, i + 1)];
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    let nx = -dz / l, nz = dx / l, k = 1;
    if (i > 0 && i < n - 1) {
      const d0x = p.x - a.x, d0z = p.z - a.z, l0 = Math.hypot(d0x, d0z) || 1;
      k = Math.min(1.6, 1 / Math.max(0.3, Math.abs((-d0z / l0) * nx + (d0x / l0) * nz)));
    }
    return [nx * k, nz * k];
  });
  const at = (i, o, y) => [L[i].x + nrm[i][0] * o, y, L[i].z + nrm[i][1] * o];
  const gAt = (i, o) => ground(L[i].x + nrm[i][0] * o, L[i].z + nrm[i][1] * o);
  const top = { pos: [], uv: [] }, paved = { pos: [], uv: [] }, shell = { pos: [], nrm: [] };
  const girders = girderOffsets(d);
  // a quad a-b-c-d facing `face` (an outward direction): wound counter-clockwise from that side
  const quad = (out, a, b, c, dd, face) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    const flip = cx * face[0] + cy * face[1] + cz * face[2] < 0;
    const P = out.pos, N = out.nrm, p = flip ? c : b, q = flip ? b : c, r = flip ? dd : c, s = flip ? c : dd;
    P.push(a[0], a[1], a[2], p[0], p[1], p[2], q[0], q[1], q[2]); P.push(a[0], a[1], a[2], r[0], r[1], r[2], s[0], s[1], s[2]);
    if (N) { const l = Math.hypot(face[0], face[1], face[2]) || 1, x = face[0] / l, y = face[1] / l, z = face[2] / l; N.push(x, y, z, x, y, z, x, y, z); N.push(x, y, z, x, y, z, x, y, z); }
  };
  // a length of railing from a to b (points on the deck, each with its own height), facing `f`
  const railing = (a, b, f) => {
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, ux = (b[0] - a[0]) / l, uz = (b[2] - a[2]) / l, on = (t, h, o = 0) => [a[0] + (b[0] - a[0]) * t + f[0] * o, a[1] + (b[1] - a[1]) * t + h, a[2] + (b[2] - a[2]) * t + f[2] * o], R = RAILING, h = R.hand / 2;
    for (const y of R.bars) quad(rail, on(0, y), on(1, y), on(1, y + R.bar), on(0, y + R.bar), f);
    quad(rail, on(0, high, -h), on(1, high, -h), on(1, high, h), on(0, high, h), [0, 1, 0]); for (const sd of [h, -h]) quad(rail, on(0, high - R.hand, sd), on(1, high - R.hand, sd), on(1, high, sd), on(0, high, sd), [f[0] * sd, 0, f[2] * sd]);
    const k = Math.max(1, Math.round(l / R.every)), w = R.post / 2 / l;
    for (let q = 0; q < k; q++) { const t = (q + 0.5) / k; quad(rail, on(t - w, CURB), on(t + w, CURB), on(t + w, high), on(t - w, high), f); quad(rail, on(t, CURB, -R.post / 2), on(t, CURB, R.post / 2), on(t, high, R.post / 2), on(t, high, -R.post / 2), [ux, 0, uz]); }
  };
  let along = 0;
  for (let i = 0; i < n - 1; i++) {
    const j = i + 1, seg = Math.hypot(L[j].x - L[i].x, L[j].z - L[i].z);
    const ti = d.top[i], tj = d.top[j];
    const low = d.ramp || d.under[i] < room(d) || d.under[j] < room(d);
    // a flight of stairs: level treads, half a riser above and below the slope they are ridden as, and the risers between them
    if (d.steps) {
      const n = Math.max(1, Math.round(Math.abs(ti - tj) / RISER)), y = (k) => ti + ((tj - ti) * (k + 0.5)) / n, p = (k, o, h) => { const a = at(i, o, h), b = at(j, o, h), t = k / n; return [a[0] + (b[0] - a[0]) * t, h, a[2] + (b[2] - a[2]) * t]; };
      const lay = (vs) => { for (const k of [0, 1, 2, 0, 2, 3]) { top.pos.push(...vs[k]); top.uv.push(k === 1 || k === 2 ? hi : -hi, along + seg * (k > 1 ? 1 : 0)); } };
      for (let k = 0; k < n; k++) { lay([p(k, -hi, y(k)), p(k, hi, y(k)), p(k + 1, hi, y(k)), p(k + 1, -hi, y(k))]); if (k < n - 1 || i < n - 1) lay([p(k + 1, -hi, y(k)), p(k + 1, hi, y(k)), p(k + 1, hi, y(k + 1)), p(k + 1, -hi, y(k + 1))]); }
    } else
    // road surface: two strips (left half, right half), uv across in metres like the street ribbons
    for (const [o0, o1, side] of !walk ? [[-hi, 0], [0, hi]] : [-1, 1].flatMap((s) => (walk.on(i, s) ? [[0, s * walk.car], [s * walk.car, s * hi, s]] : [[0, s * hi]])).map(([a, b, s]) => (a < b ? [a, b, s] : [b, a, s]))) {
      const a = at(i, o0, ti), b = at(i, o1, ti), c = at(j, o1, tj), e = at(j, o0, tj);
      const ux = [o0, o1, o1, o0], us = [along, along, along + seg, along + seg];
      const fl = (c[0] - a[0]) * (b[2] - a[2]) - (c[2] - a[2]) * (b[0] - a[0]) < 0;   // keep it facing up
      const order = fl ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3], vs = [a, b, c, e];
      const to = side ? paved : top; for (const k of order) { to.pos.push(...vs[k]); to.uv.push(ux[k], us[k]); }
    }
    if (d.landing) {      // (closed at its far end, open to the side its stairs leave by)
      const u = [(L[j].x - L[i].x) / seg, 0, (L[j].z - L[i].z) / seg], e = (o, y, b = 0) => { const p = at(j, o, y); return [p[0] - u[0] * b, y, p[2] - u[2] * b]; }, foot = Math.min(gAt(j, -d.hw), gAt(j, d.hw)) - 0.3;
      quad(shell, e(-hi, tj, PARA_W), e(hi, tj, PARA_W), e(hi, tj + P, PARA_W), e(-hi, tj + P, PARA_W), [-u[0], 0, -u[2]]);
      if (fenced) railing(e(-hi, tj, PARA_W / 2), e(hi, tj, PARA_W / 2), [u[0], 0, u[2]]);
      quad(shell, e(-d.hw, tj + P, PARA_W), e(d.hw, tj + P, PARA_W), e(d.hw, tj + P), e(-d.hw, tj + P), [0, 1, 0]);
      quad(shell, e(-d.hw, foot), e(d.hw, foot), e(d.hw, tj + P), e(-d.hw, tj + P), [u[0], 0, u[2]]);
    }
    for (const sd of [1, -1]) {
      const nx = nrm[i][0] * sd, nz = nrm[i][1] * sd;
      if (d.landing === sd) continue;
      if (fenced) railing(at(i, sd * (hi + PARA_W / 2), ti), at(j, sd * (hi + PARA_W / 2), tj), [nx, 0, nz]);
      // parapet: inner face, cap, outer face (down to the soffit, or into the ground where it's low)
      quad(shell, at(i, sd * hi, ti), at(j, sd * hi, tj), at(j, sd * hi, tj + P), at(i, sd * hi, ti + P), [-nx, 0, -nz]);
      quad(shell, at(i, sd * hi, ti + P), at(j, sd * hi, tj + P), at(j, sd * d.hw, tj + P), at(i, sd * d.hw, ti + P), [0, 1, 0]);
      const bi = low ? Math.min(ti - T, gAt(i, sd * d.hw) - 0.3) : ti - T;
      const bj = low ? Math.min(tj - T, gAt(j, sd * d.hw) - 0.3) : tj - T;
      quad(shell, at(i, sd * d.hw, ti + P), at(j, sd * d.hw, tj + P), at(j, sd * d.hw, bj), at(i, sd * d.hw, bi), [nx, 0, nz]);
    }
    if (!low) {
      quad(shell, at(i, -d.hw, ti - T), at(j, -d.hw, tj - T), at(j, d.hw, tj - T), at(i, d.hw, ti - T), [0, -1, 0]);
      // girders along the soffit (what you see looking up from under a real overpass): two sides and a bottom each
      for (const o of girders) {
        const nx = nrm[i][0], nz = nrm[i][1];
        quad(shell, at(i, o - GIRDER_W, ti - T), at(j, o - GIRDER_W, tj - T), at(j, o - GIRDER_W, tj - T - GIRDER_D), at(i, o - GIRDER_W, ti - T - GIRDER_D), [-nx, 0, -nz]);
        quad(shell, at(i, o + GIRDER_W, ti - T), at(j, o + GIRDER_W, tj - T), at(j, o + GIRDER_W, tj - T - GIRDER_D), at(i, o + GIRDER_W, ti - T - GIRDER_D), [nx, 0, nz]);
        quad(shell, at(i, o - GIRDER_W, ti - T - GIRDER_D), at(j, o - GIRDER_W, tj - T - GIRDER_D), at(j, o + GIRDER_W, tj - T - GIRDER_D), at(i, o + GIRDER_W, ti - T - GIRDER_D), [0, -1, 0]);
      }
    }
    along += seg;
  }
  return { top, shell, rail, paved };
}

// Bridges stand on fewer, farther piers in a river than on land. Once the water is known (its tiles come after the streets),
// those of the decks side by side over it are brought to one line every WET.span metres, straight across all of them, and
// the rest goes: under it boats have room (boats.js). Returns what goes: { piers: Set, caps: Set }.
export const WET = { span: 62, deep: 5, off: 13, by: 45 };
export function wetPiers(bridges, depth, W = WET) {
  const gone = { piers: new Set(), caps: new Set() }, decks = new Map(bridges.decks.map((d) => [d.id, d])), wet = (p) => depth(p.x, p.z) > W.deep, left = bridges.piers.filter(wet), dir = (p) => ({ x: Math.sin(p.yaw), z: Math.cos(p.yaw) });
  while (left.length) {      // (a bundle: whoever stands within reach of one in it and goes about the same way)
    const set = [left.pop()]; for (let i = 0; i < set.length; i++) { const a = dir(set[i]); for (let k = left.length - 1; k >= 0; k--) { const b = dir(left[k]); if (Math.hypot(left[k].x - set[i].x, left[k].z - set[i].z) < W.by && Math.abs(a.x * b.x + a.z * b.z) > 0.93) set.push(...left.splice(k, 1)); } }
    const d = dir(set[0]), u = (p) => p.x * d.x + p.z * d.z, all = set.map(u), lo = Math.min(...all), hi = Math.max(...all), n = Math.max(1, Math.round((hi - lo + W.span * 0.6) / W.span)), from = (lo + hi) / 2 - ((n - 1) / 2) * W.span;
    // of each deck the bent nearest to a line stays, if it stands near it
    const keep = new Set(), by = new Map(); for (const p of set) (by.get(p.deck) || by.set(p.deck, []).get(p.deck)).push(p);
    for (const ps of by.values()) for (let k = 0; k < n; k++) { const s = from + k * W.span, at = ps.reduce((a, b) => (Math.abs(u(b) - s) < Math.abs(u(a) - s) ? b : a)), o = u(at); if (Math.abs(o - s) <= W.off) for (const p of ps) if (Math.abs(u(p) - o) < 2.5) keep.add(p); }
    for (const p of set) if (!keep.has(p)) gone.piers.add(p);
  }
  for (const id of new Set([...gone.piers].map((p) => p.deck))) { const d = decks.get(id); for (const c of (d && d.caps) || []) if ([...gone.piers].some((p) => p.deck === id && Math.hypot(p.x - c.x, p.z - c.z) < d.hw)) gone.caps.add(c); }
  return gone;
}
/** Takes them away: out of the level's list, its world (features of kind 'pier') and what is drawn from it. Returns how many went */
export function thinPiers(level, water) {
  const geo = level.geo || level, B = geo.bridges; if (!B || !B.piers || !B.piers.length || !water || B.thinned) return 0; B.thinned = true; const { piers, caps } = wetPiers(B, water.depth); if (!piers.size) return 0;
  B.piers = B.piers.filter((p) => !piers.has(p)); for (const d of B.decks) if (d.caps) d.caps = d.caps.filter((c) => !caps.has(c));
  const at = [...piers], out = (f) => f.kind === 'pier' && at.some((p) => p.x > f.bx0 && p.x < f.bx1 && p.z > f.bz0 && p.z < f.bz1); if (B.solids) B.solids = B.solids.filter((q) => !(q.kind === 'pier' && at.some((p) => Math.hypot(q.pts[0].x - p.x, q.pts[0].z - p.z) < 2))); level.world.drop(level.world.features.filter(out)); return piers.size;
}
