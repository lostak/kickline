// The streets around a park: curbs along real roads, ledges on real low walls, benches,
// handrails beside real stairs. Everything comes from OpenStreetMap; nothing is invented.
import { polyFeature } from './world.js';
import { ringOf } from './geodata.js';
import { hashStr } from './geo.js';

export const ROAD_WIDTH = { motorway: 0, trunk: 14, primary: 12, secondary: 10, tertiary: 9, residential: 7, unclassified: 6.5, living_street: 5.5 };
export const CURB_H = 0.14;
const LIMITS = { curb: 2500, ledge: 600, bench: 300, rail: 400 };

export function roadHalfWidth(t) {
  const base = ROAD_WIDTH[t.highway];
  if (!base) return 0;
  const w = parseFloat(t.width);
  if (w > 2 && w < 40) return w / 2;
  const lanes = parseInt(t.lanes, 10);
  if (lanes > 0 && lanes < 10) return Math.max(base, lanes * 3.2) / 2;
  return base / 2;
}

// A thin quad strip either side of a segment, offset sideways by `off`.
function strip(a, b, off, w) {
  const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
  const nx = -dz / l, nz = dx / l;
  const o0 = off - w / 2, o1 = off + w / 2;
  return [
    { x: a.x + nx * o0, z: a.z + nz * o0 }, { x: b.x + nx * o0, z: b.z + nz * o0 },
    { x: b.x + nx * o1, z: b.z + nz * o1 }, { x: a.x + nx * o1, z: a.z + nz * o1 },
  ];
}

function segDist(p, a, b) {
  const abx = b.x - a.x, abz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.z - a.z) * abz) / (abx * abx + abz * abz || 1)));
  return Math.hypot(p.x - a.x - abx * t, p.z - a.z - abz * t);
}

/**
 * around: Overpass elements (with geometry); frame: local frame; base(x,z): ground height;
 * inPark(x,z): true inside the park footprint; radius: half-size of the playable area.
 * Returns { features, rails, solids } where solids are { pts, h, kind } for rendering.
 */
export function buildStreets({ around, frame, base = () => 0, inPark = () => false, radius = 400 }) {
  const features = [], rails = [], solids = [];
  const count = { curb: 0, ledge: 0, bench: 0, rail: 0 };
  const inside = (p) => Math.abs(p.x) < radius - 4 && Math.abs(p.z) < radius - 4 && Math.hypot(p.x, p.z) < radius - 4;
  const local = (el) => ringOf(el).map((p) => frame.toLocal(p.lat, p.lon));
  const yAt = (p, h) => base(p.x, p.z) + h;
  const solid = (pts, h, kind, rail) => {
    features.push(polyFeature(pts, h, kind));
    solids.push({ pts, h, kind });
    if (rail) rails.push(rail);
  };

  // Roads: index their centrelines so curbs can stop where another road crosses.
  const roads = [];
  for (const el of around) {
    const t = el.tags || {};
    if (el.type !== 'way' || !t.highway) continue;
    const hw = roadHalfWidth(t);
    if (!hw || t.tunnel === 'yes' || t.bridge === 'yes' || t.area === 'yes' || t.layer && t.layer !== '0') continue;
    const pts = local(el);
    if (pts.length > 1) roads.push({ pts, hw, id: el.id });
  }
  const CELL = 24, grid = new Map();
  roads.forEach((r, ri) => {
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i], b = r.pts[i + 1], pad = r.hw + 2;
      for (let gx = Math.floor((Math.min(a.x, b.x) - pad) / CELL); gx <= Math.floor((Math.max(a.x, b.x) + pad) / CELL); gx++)
        for (let gz = Math.floor((Math.min(a.z, b.z) - pad) / CELL); gz <= Math.floor((Math.max(a.z, b.z) + pad) / CELL); gz++) {
          const k = gx * 65536 + gz;
          if (!grid.has(k)) grid.set(k, []);
          grid.get(k).push([ri, i]);
        }
    }
  });
  const onOtherRoad = (p, ri) => {
    for (const [rj, i] of grid.get(Math.floor(p.x / CELL) * 65536 + Math.floor(p.z / CELL)) || []) {
      if (rj === ri) continue;
      const r = roads[rj];
      if (segDist(p, r.pts[i], r.pts[i + 1]) < r.hw + 1.2) return true;
    }
    return false;
  };

  // Sort nearest-first so the limit keeps the streets closest to the park.
  const near = (r) => Math.min(...r.pts.map((p) => Math.hypot(p.x, p.z)));
  const order = roads.map((r, i) => i).sort((a, b) => near(roads[a]) - near(roads[b]));
  for (const ri of order) {
    const r = roads[ri];
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i], b = r.pts[i + 1];
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      if (L < 3) continue;
      for (const side of [-1, 1]) {
        // walk the segment in 3 m pieces, keep runs that are clear of other roads and the park
        const n = Math.ceil(L / 3);
        let run = null;
        const flush = () => {
          if (run && run[1] - run[0] >= 2.5 && count.curb < LIMITS.curb) {
            const p0 = { x: a.x + (b.x - a.x) * run[0] / L, z: a.z + (b.z - a.z) * run[0] / L };
            const p1 = { x: a.x + (b.x - a.x) * run[1] / L, z: a.z + (b.z - a.z) * run[1] / L };
            const pts = strip(p0, p1, side * (r.hw + 0.15), 0.3);
            const dx = b.x - a.x, dz = b.z - a.z, nx = -dz / L, nz = dx / L, o = side * (r.hw + 0.15);
            const e0 = { x: p0.x + nx * o, z: p0.z + nz * o }, e1 = { x: p1.x + nx * o, z: p1.z + nz * o };
            solid(pts, CURB_H, 'curb', { kind: 'curb', hidden: true, pts: [[e0.x, yAt(e0, CURB_H), e0.z], [e1.x, yAt(e1, CURB_H), e1.z]] });
            count.curb++;
          }
          run = null;
        };
        for (let k = 0; k < n; k++) {
          const s0 = (k / n) * L, s1 = ((k + 1) / n) * L, sm = (s0 + s1) / 2;
          const c = { x: a.x + (b.x - a.x) * sm / L, z: a.z + (b.z - a.z) * sm / L };
          const dx = b.x - a.x, dz = b.z - a.z;
          const p = { x: c.x - dz / L * side * (r.hw + 0.15), z: c.z + dx / L * side * (r.hw + 0.15) };
          const ok = inside(p) && !inPark(p.x, p.z) && !onOtherRoad(p, ri);
          if (ok) { if (run) run[1] = s1; else run = [s0, s1]; } else flush();
        }
        flush();
      }
    }
  }

  for (const el of around) {
    const t = el.tags || {};
    // Stairs: handrails down both sides.
    if (t.highway === 'steps' && el.type === 'way') {
      const pts = local(el);
      if (pts.length < 2 || !pts.every(inside) || pts.some((p) => inPark(p.x, p.z))) continue;
      const hw = Math.min(4, (parseFloat(t.width) || 2.4) / 2) + 0.1;
      for (const side of [-1, 1]) {
        if (count.rail >= LIMITS.rail) break;
        const off = pts.map((p, i) => {
          const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
          const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
          return { x: p.x - dz / l * side * hw, z: p.z + dx / l * side * hw };
        });
        rails.push({ kind: 'rail', street: true, pts: off.map((p) => [p.x, yAt(p, 0.85), p.z]) });
        count.rail++;
      }
    }
    // Low walls are ledges, tall ones stay walls; handrails and guard rails are rails.
    else if (t.barrier && el.type === 'way') {
      const pts = local(el);
      if (pts.length < 2 || pts.some((p) => !inside(p) || inPark(p.x, p.z))) continue;
      if (t.barrier === 'wall' || t.barrier === 'retaining_wall') {
        const h = Math.max(0.3, Math.min(3, parseFloat(t.height) || 0.55));
        for (let i = 0; i < pts.length - 1 && count.ledge < LIMITS.ledge; i++) {
          const a = pts[i], b = pts[i + 1];
          if (Math.hypot(b.x - a.x, b.z - a.z) < 1) continue;
          const grind = h <= 1.2;
          solid(strip(a, b, 0, 0.4), h, grind ? 'ledge' : 'wall', grind ? { kind: 'ledge', street: true, pts: [[a.x, yAt(a, h), a.z], [b.x, yAt(b, h), b.z]] } : null);
          count.ledge++;
        }
      } else if ((t.barrier === 'handrail' || t.barrier === 'guard_rail') && count.rail < LIMITS.rail) {
        const h = t.barrier === 'guard_rail' ? 0.75 : 0.9;
        rails.push({ kind: 'rail', street: true, pts: pts.map((p) => [p.x, yAt(p, h), p.z]) });
        count.rail++;
      }
    }
    // Benches: a short ledge, turned a stable random way.
    else if (t.amenity === 'bench' && Number.isFinite(el.lat) && count.bench < LIMITS.bench) {
      const c = frame.toLocal(el.lat, el.lon);
      if (!inside(c) || inPark(c.x, c.z)) continue;
      const ang = parseFloat(t.direction);
      const a = Number.isFinite(ang) ? (ang * Math.PI) / 180 + Math.PI / 2 : ((hashStr(String(el.id)) % 360) * Math.PI) / 180;
      const ux = Math.cos(a) * 0.9, uz = Math.sin(a) * 0.9;
      const p0 = { x: c.x - ux, z: c.z - uz }, p1 = { x: c.x + ux, z: c.z + uz };
      solid(strip(p0, p1, 0, 0.5), 0.45, 'bench', { kind: 'ledge', street: true, pts: [[p0.x, yAt(p0, 0.45), p0.z], [p1.x, yAt(p1, 0.45), p1.z]] });
      count.bench++;
    }
  }
  return { features, rails, solids, count };
}
