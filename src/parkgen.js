// Builds a skate spot on a real footprint: measured/mapped features first, improvised ones only to fill the gaps.
// Pure and deterministic: the same inputs and seed always give the same park.
import { plaza, bowlPlan } from './plaza.js';
import { buildTraced } from './traced.js';
import { box, wedge, bowl, quarter, poolShape, poolCoping, POOL_SHAPES, pool, polyPart, polyFeature, turned, turnPt } from './world.js';
import { rng } from './daily.js';
import { minAreaRect } from './geo.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : NaN; };

// Oriented box around points: centre, long side w along angle ang, short side d.
export function orientedBox(pts) {
  const r = minAreaRect(pts);
  const c = Math.cos(r.ang), s = Math.sin(r.ang);
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const p of pts) { const u = p.x * c + p.z * s, v = -p.x * s + p.z * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const um = (u0 + u1) / 2, vm = (v0 + v1) / 2;
  return { cx: um * c - vm * s, cz: um * s + vm * c, w: u1 - u0, d: v1 - v0, ang: r.ang };
}
// Corners of a w × d rectangle centred at (cx, cz), long side along ang.
export function rectPts(cx, cz, w, d, ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([u, v]) => ({ x: cx + u * c - v * s, z: cz + u * s + v * c }));
}
// A mapped way: its points without the repeated closing point, and whether it is a closed area.
export function wayShape(pts) {
  const n = pts.length;
  const closed = n >= 4 && Math.hypot(pts[0].x - pts[n - 1].x, pts[0].z - pts[n - 1].z) < 0.05;
  return { closed, pts: closed ? pts.slice(0, -1) : pts };
}

// Words in OSM tags that tell us what an element is.
const KIND_WORDS = [
  ['bowl', ['bowl', 'pool', 'kidney', 'egg_bowl', 'cradle']],
  ['halfpipe', ['half_pipe', 'halfpipe', 'half-pipe', 'mini_ramp', 'miniramp', 'vert_ramp']],
  ['quarter', ['quarter_pipe', 'quarterpipe', 'quarter', 'vert_wall']],
  ['funbox', ['funbox', 'fun_box', 'pyramid', 'manual_pad', 'wall-box', 'wallbox', 'hip']],
  ['ramp', ['ramp', 'bank', 'kicker', 'launcher', 'roll-in', 'spine', 'step-up', 'extension']],
  ['rail', ['rail', 'flatbar', 'handrail', 'sloped_rail', 'kinked_rail']],
  ['ledge', ['ledge', 'curb', 'kerb', 'wall', 'bench', 'block']],
  ['steps', ['steps', 'stair']],
];

export function classifyTags(tags) {
  if (!tags) return null;
  if (tags.highway === 'steps') return 'steps';
  if (tags.handrail === 'yes' && tags.highway === 'steps') return 'steps';
  const text = Object.entries(tags).filter(([k]) => !/^(name|note|description|source|operator|website|opening_hours)/.test(k))
    .map(([k, v]) => `${k}=${v}`).join(' ').toLowerCase();
  if (/barrier=(wall|retaining_wall)/.test(text)) return 'ledge';
  if (/barrier=(handrail|guard_rail)/.test(text)) return 'rail';
  for (const [kind, words] of KIND_WORDS) for (const w of words) if (text.includes(w)) return kind;
  return null;
}

// Equipment listed on the park itself as skatepark:<type>=yes (an inventory without positions).
export function equipmentFromTags(tags) {
  const out = [];
  for (const [k, v] of Object.entries(tags || {})) {
    if (!k.startsWith('skatepark:') || v === 'no') continue;
    const kind = classifyTags({ [k.slice(10)]: 'yes' }) || classifyTags({ x: k.slice(10) });
    const n = Number(v) > 1 ? Math.min(4, Number(v)) : 1;
    if (kind) for (let i = 0; i < n; i++) out.push(kind);
  }
  return out;
}

const DIRS = ['+x', '-x', '+z', '-z'];

export function buildPark(opt) {
  const r = rng(opt.seed || 1);
  const rect = opt.rect;                              // {cx, cz, w, d} in local metres
  const X0 = rect.cx - rect.w / 2, X1 = rect.cx + rect.w / 2, Z0 = rect.cz - rect.d / 2, Z1 = rect.cz + rect.d / 2;
  const features = [], rails = [], occ = [], placed = [], solids = [];
  const notes = [];
  // a famous park traced from above is built as it is, whatever else is known about it (traced.js)
  if (opt.traced) {
    const t = buildTraced(opt.traced); notes.push('Laid out like the real park, traced from above');
    return { tags: opt.traced.tags || '', features: t.features, rails: t.rails, gates: t.gates, start: t.start || { x: (t.bounds[0] + t.bounds[1]) / 2, z: (t.bounds[2] + t.bounds[3]) / 2, yaw: Math.PI / 2, speed: 2 }, quality: 'mapped', notes, placed: t.placed, solids: t.solids, traced: true, paint: t.paint, bounds: t.bounds, center: [(t.bounds[0] + t.bounds[1]) / 2, (t.bounds[2] + t.bounds[3]) / 2] };
  }
  const blocked = opt.blocked || (() => false);       // e.g. measured LiDAR relief
  const free = (x0, x1, z0, z1, pad = 1.6) => {
    if (x0 < X0 || x1 > X1 || z0 < Z0 || z1 > Z1) return false;
    for (const o of occ) if (x0 < o[1] + pad && x1 > o[0] - pad && z0 < o[3] + pad && z1 > o[2] - pad) return false;
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) if (blocked(x0 + ((x1 - x0) * i) / 4, z0 + ((z1 - z0) * j) / 4)) return false;
    return true;
  };
  const claim = (x0, x1, z0, z1, kind, src) => { occ.push([x0, x1, z0, z1]); placed.push({ kind, src, x: (x0 + x1) / 2, z: (z0 + z1) / 2 }); };
  const claimPts = (pts, kind, src, pad = 0.3) => {
    const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z);
    claim(Math.min(...xs) - pad, Math.max(...xs) + pad, Math.min(...zs) - pad, Math.max(...zs) + pad, kind, src);
  };
  // A solid block at any angle (ledges, stairs, decks): physics prism + a mesh, optional grind edges.
  const prism = (pts, h, kind, edges = []) => {
    features.push(polyFeature(pts, h, kind));
    solids.push({ pts, h, kind });
    for (const [a, b] of edges) rails.push({ kind: 'ledge', pts: [[a.x, h, a.z], [b.x, h, b.z]] });
  };
  // Find room for a w×d footprint (tries both orientations).
  const spotFor = (w, d) => {
    for (let t = 0; t < 140; t++) {
      const rot = t % 2 === 1;
      const ww = rot ? d : w, dd = rot ? w : d;
      const x = X0 + ww / 2 + r() * Math.max(0, rect.w - ww), z = Z0 + dd / 2 + r() * Math.max(0, rect.d - dd);
      if (free(x - ww / 2, x + ww / 2, z - dd / 2, z + dd / 2)) return { x, z, rot };
    }
    return null;
  };

  const make = {
    ledge(x, z, rot, len = 6 + r() * 4, h = 0.45, src = 'gen') {
      const hw = rot ? 0.35 : len / 2, hd = rot ? len / 2 : 0.35;
      features.push(box(x - hw, x + hw, z - hd, z + hd, h, { grind: 'long' }));
      claim(x - hw, x + hw, z - hd, z + hd, 'ledge', src);
    },
    rail(x, z, rot, len = 7 + r() * 4, src = 'gen') {
      const a = rot ? [x, 0.55, z - len / 2] : [x - len / 2, 0.55, z], b = rot ? [x, 0.55, z + len / 2] : [x + len / 2, 0.55, z];
      rails.push({ kind: 'rail', pts: [a, b] });
      claim(Math.min(a[0], b[0]) - 0.3, Math.max(a[0], b[0]) + 0.3, Math.min(a[2], b[2]) - 0.3, Math.max(a[2], b[2]) + 0.3, 'rail', src);
    },
    pad(x, z, rot, src = 'gen') {
      const hw = rot ? 1.5 : 3, hd = rot ? 3 : 1.5;
      features.push(box(x - hw, x + hw, z - hd, z + hd, 0.25, { grind: 'all' }));
      claim(x - hw, x + hw, z - hd, z + hd, 'funbox', src);
    },
    kicker(x, z, rot, src = 'gen') {
      const up = r() < 0.5;
      if (rot) features.push(wedge(x - 1.25, x + 1.25, z - 1.5, z + 1.5, 'z', up ? 0 : 0.8, up ? 0.8 : 0));
      else features.push(wedge(x - 1.5, x + 1.5, z - 1.25, z + 1.25, 'x', up ? 0 : 0.8, up ? 0.8 : 0));
      claim(x - 1.6, x + 1.6, z - 1.6, z + 1.6, 'ramp', src);
    },
    funbox(x, z, rot, src = 'gen') {
      // up ramp, grindable top, down ramp
      if (!rot) {
        features.push(wedge(x - 4.5, x - 1.5, z - 2.5, z + 2.5, 'x', 0, 0.7), box(x - 1.5, x + 1.5, z - 2.5, z + 2.5, 0.7, { grind: 'long' }), wedge(x + 1.5, x + 4.5, z - 2.5, z + 2.5, 'x', 0.7, 0));
        claim(x - 4.5, x + 4.5, z - 2.5, z + 2.5, 'funbox', src);
      } else {
        features.push(wedge(x - 2.5, x + 2.5, z - 4.5, z - 1.5, 'z', 0, 0.7), box(x - 2.5, x + 2.5, z - 1.5, z + 1.5, 0.7, { grind: 'long' }), wedge(x - 2.5, x + 2.5, z + 1.5, z + 4.5, 'z', 0.7, 0));
        claim(x - 2.5, x + 2.5, z - 4.5, z + 4.5, 'funbox', src);
      }
    },
    stairs(x, z, rot, src = 'gen', dirSign = 1) {
      // platform, 4 steps going down in +x (or +z), handrail on one side
      const s = dirSign;
      if (!rot) {
        const px0 = s > 0 ? x - 4.4 : x + 0.4, px1 = px0 + 4;
        features.push(box(px0, px1, z - 2.5, z + 2.5, 1.2, { grind: 'long' }));
        for (let i = 0; i < 4; i++) {
          const a = s > 0 ? x - 0.4 + i * 0.6 : x + 0.4 - (i + 1) * 0.6;
          features.push(box(a, a + 0.6, z - 1.8, z + 1.8, 0.9 - i * 0.3 + 0.0001, { mat: 'step' }));
        }
        const top = s > 0 ? x - 0.4 : x + 0.4, bot = s > 0 ? x + 2.2 : x - 2.2;
        rails.push({ kind: 'rail', pts: [[top - s * 2, 2.05, z - 2.15], [top, 2.05, z - 2.15], [bot, 0.85, z - 2.15]] });
        claim(Math.min(px0, bot) - 0.2, Math.max(px1, bot) + 0.2, z - 2.6, z + 2.6, 'steps', src);
      } else {
        const pz0 = s > 0 ? z - 4.4 : z + 0.4, pz1 = pz0 + 4;
        features.push(box(x - 2.5, x + 2.5, pz0, pz1, 1.2, { grind: 'long' }));
        for (let i = 0; i < 4; i++) {
          const a = s > 0 ? z - 0.4 + i * 0.6 : z + 0.4 - (i + 1) * 0.6;
          features.push(box(x - 1.8, x + 1.8, a, a + 0.6, 0.9 - i * 0.3 + 0.0001, { mat: 'step' }));
        }
        const top = s > 0 ? z - 0.4 : z + 0.4, bot = s > 0 ? z + 2.2 : z - 2.2;
        rails.push({ kind: 'rail', pts: [[x - 2.15, 2.05, top - s * 2], [x - 2.15, 2.05, top], [x - 2.15, 0.85, bot]] });
        claim(x - 2.6, x + 2.6, Math.min(pz0, bot) - 0.2, Math.max(pz1, bot) + 0.2, 'steps', src);
      }
    },
    quarter(x, z, dir, width = 8, R = 3, H = 2.2, src = 'gen') {
      const q = quarter(dir[1] === 'x' ? x : z, dir, (dir[1] === 'x' ? z : x) - width / 2, (dir[1] === 'x' ? z : x) + width / 2, R, H, 2);
      features.push(...q.features); rails.push(...q.rails);
      const L = q.features[0].L, s = dir[0] === '+' ? 1 : -1;
      const a = dir[1] === 'x' ? x : z, b = a + s * (L + 2);
      const lo = Math.min(a, b), hi = Math.max(a, b);
      if (dir[1] === 'x') claim(lo, hi, z - width / 2, z + width / 2, 'quarter', src); else claim(x - width / 2, x + width / 2, lo, hi, 'quarter', src);
    },
    halfpipe(x, z, rot, src = 'gen', flat = 5) {
      const R = 3, H = 2.2, L = Math.sqrt(R * R - (R - H) ** 2), width = 9;
      if (!rot) { make.quarter(x - flat / 2, z, '-x', width, R, H, src); make.quarter(x + flat / 2, z, '+x', width, R, H, src); }
      else { make.quarter(x, z - flat / 2, '-z', width, R, H, src); make.quarter(x, z + flat / 2, '+z', width, R, H, src); }
      void L;
    },
    bowl(x, z, rTotal = 5.5, src = 'gen') {
      // a real pool shape: round, kidney, clover, keyhole or deathbox, picked per park
      const kind = POOL_SHAPES[Math.floor(r() * POOL_SHAPES.length)];
      const p = poolShape(kind, x, z, Math.max(4.5, rTotal), Math.floor(r() * 4));
      features.push(p);
      rails.push(poolCoping(p));
      claim(p.bx0, p.bx1, p.bz0, p.bz1, 'bowl', src);
    },
  };
  const sizes = { ledge: [9, 1], rail: [10, 0.8], funbox: [9, 5], ramp: [3.2, 3.2], steps: [7.2, 5.2], quarter: [6, 9], halfpipe: [16, 9], bowl: [12, 12] };

  // Place one feature of a kind somewhere free; returns true if it fit.
  function placeKind(kind, src) {
    if (kind === 'quarter') {
      // quarters live at the ends of the long axis, facing the middle
      for (const [dir, x] of r() < 0.5 ? [['+x', X1 - 4.5], ['-x', X0 + 4.5]] : [['-x', X0 + 4.5], ['+x', X1 - 4.5]]) {
        const s = dir[0] === '+' ? 1 : -1, L = 2.92;
        const a = dir === '+x' ? x - L / 2 - 1 : x + L / 2 + 1;
        const lo = Math.min(a, a + s * (L + 2)), hi = Math.max(a, a + s * (L + 2));
        const width = Math.min(10, rect.d - 1);
        if (width > 4 && free(lo, hi, rect.cz - width / 2, rect.cz + width / 2)) { make.quarter(a, rect.cz, dir, width, 3, 2.2, src); return true; }
      }
      return false;
    }
    const [w, d] = sizes[kind] || [4, 4];
    const p = spotFor(w, d);
    if (!p) return false;
    if (kind === 'ledge') make.ledge(p.x, p.z, p.rot, undefined, undefined, src);
    else if (kind === 'rail') make.rail(p.x, p.z, p.rot, undefined, src);
    else if (kind === 'funbox') (r() < 0.3 ? make.pad : make.funbox)(p.x, p.z, p.rot, src);
    else if (kind === 'ramp') make.kicker(p.x, p.z, p.rot, src);
    else if (kind === 'steps') make.stairs(p.x, p.z, p.rot, src, r() < 0.5 ? 1 : -1);
    else if (kind === 'halfpipe') make.halfpipe(p.x, p.z, p.rot, src);
    else if (kind === 'bowl') make.bowl(p.x, p.z, 5.5, src);
    else return false;
    return true;
  }

  // 1) mapped elements with real positions: real outline, length, angle and (where tagged) height
  const centre = { x: rect.cx, z: rect.cz };
  const mappedKinds = [];
  let mappedCount = 0;
  for (const m of opt.mapped || []) {
    if (!m.pts || !m.pts.length) continue;
    const before = occ.length;
    let ok = true;
    try { ok = placeMapped(m); } catch { ok = false; }
    if (ok && occ.length > before) { mappedCount++; mappedKinds.push(m.kind); }
  }

  function placeMapped(m) {
    const { closed, pts } = wayShape(m.pts);
    const t = m.tags || {};
    const tagH = num(t.height);
    const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const ex = Math.max(...xs) - Math.min(...xs), ez = Math.max(...zs) - Math.min(...zs);
    const rot = ez > ex;
    const ob = pts.length >= 3 ? orientedBox(pts) : null;
    const line = pts.length >= 2 && !closed;
    const a = pts[0], b = pts[pts.length - 1];
    const lineAng = line ? Math.atan2(b.z - a.z, b.x - a.x) : 0;
    const lineLen = line ? Math.hypot(b.x - a.x, b.z - a.z) : 0;
    // which way faces the middle of the park (riders come from there)
    const towardCentre = (x, z, ang) => ((centre.x - x) * Math.cos(ang) + (centre.z - z) * Math.sin(ang) >= 0 ? 1 : -1);

    if (m.kind === 'rail') {
      if (pts.length < 2) { make.rail(cx, cz, rot, 6, 'osm'); return true; }
      const h = Number.isFinite(tagH) ? clamp(tagH, 0.25, 1.2) : 0.55;
      const path = closed && ob ? [rectPts(ob.cx, ob.cz, ob.w, 0, ob.ang)[0], rectPts(ob.cx, ob.cz, ob.w, 0, ob.ang)[1]] : pts;
      rails.push({ kind: 'rail', pts: path.map((p) => [p.x, h, p.z]) });
      claimPts(path, 'rail', 'osm');
      return true;
    }
    if (m.kind === 'ledge') {
      const h = Number.isFinite(tagH) ? clamp(tagH, 0.15, 1.2) : m.height ? clamp(m.height, 0.15, 1.2) : 0.45;
      if (closed && ob && ob.w > 0.5) {
        const r = rectPts(ob.cx, ob.cz, ob.w, Math.max(0.3, ob.d), ob.ang);
        const edges = ob.d < 2.5 ? [[r[0], r[1]], [r[3], r[2]]] : [[r[0], r[1]], [r[1], r[2]], [r[3], r[2]], [r[0], r[3]]];
        prism(r, h, 'ledge', edges.map(([p, q]) => [p, q]));
        claimPts(r, 'ledge', 'osm');
        return true;
      }
      if (!line) { make.ledge(cx, cz, rot, 6, h, 'osm'); return true; }
      const wdt = clamp(num(t.width) || 0.6, 0.3, 3);
      let any = false;
      for (let i = 0; i < pts.length - 1; i++) {
        const p = pts[i], q = pts[i + 1], L = Math.hypot(q.x - p.x, q.z - p.z);
        if (L < 0.5) continue;
        const ang = Math.atan2(q.z - p.z, q.x - p.x);
        const r = rectPts((p.x + q.x) / 2, (p.z + q.z) / 2, L, wdt, ang);
        prism(r, h, 'ledge', [[r[0], r[1]], [r[3], r[2]]]);
        claimPts(r, 'ledge', 'osm');
        any = true;
      }
      return any;
    }
    if (m.kind === 'steps') {
      if (!line || lineLen < 1) {
        const down = rot ? Math.sign(b.z - a.z) || 1 : Math.sign(b.x - a.x) || 1;
        make.stairs(cx, cz, rot, 'osm', m.incline === 'up' ? -down : down);
        return true;
      }
      // OSM draws steps along the way; incline=up means the way climbs, so the top is its far end
      const up = m.incline === 'up' || t.incline === 'up';
      const top = up ? b : a;
      const ang = up ? lineAng + Math.PI : lineAng;          // direction you go down
      const len = clamp(lineLen, 1, 14);
      const count = Math.round(clamp(num(t.step_count) || len / 0.33, 2, 16));
      const rise = Number.isFinite(tagH) ? clamp(tagH / count, 0.1, 0.2) : 0.15;
      const H = count * rise, tread = len / count;
      const width = clamp(num(t.width) || 3, 1.2, 8);
      const c = Math.cos(ang), s = Math.sin(ang);
      const P = (u, v) => ({ x: top.x + u * c - v * s, z: top.z + u * s + v * c });
      const R4 = (u0, u1, v0, v1) => [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)];
      const deck = 3, half = width / 2 + 0.7;
      const plat = R4(-deck, 0, -half, half);
      prism(plat, H, 'ledge', [[plat[0], plat[1]], [plat[3], plat[2]]]);
      for (let i = 0; i < count - 1; i++) prism(R4(i * tread, (i + 1) * tread, -width / 2, width / 2), H - (i + 1) * rise + 0.0001, 'step');
      // handrails: where tagged (handrail:left/right/center), else one down the left side
      const sides = [];
      if (t['handrail:center'] === 'yes') sides.push(0);
      if (t['handrail:left'] === 'yes') sides.push(-1);
      if (t['handrail:right'] === 'yes') sides.push(1);
      if (!sides.length && t.handrail !== 'no') sides.push(-1);
      for (const sd of sides) {
        const v = sd * (width / 2 + 0.15);
        const p0 = P(-deck + 1, v), p1 = P(0, v), p2 = P(len, v);
        rails.push({ kind: 'rail', pts: [[p0.x, H + 0.85, p0.z], [p1.x, H + 0.85, p1.z], [p2.x, 0.85, p2.z]] });
      }
      claimPts([...plat, ...R4(0, len, -half, half)], 'steps', 'osm', 0.2);
      return true;
    }
    if (m.kind === 'bowl') {
      if (closed && pts.length >= 3 && (m.area || 0) >= 12) {
        // the real outline: the coping follows the mapped edge, deep end at the far end of its long axis
        const size = Math.min(ob.w, ob.d);
        const D = Number.isFinite(num(t.depth)) ? clamp(num(t.depth), 0.8, 4) : clamp(size * 0.28, 1.2, 2.8);
        const cA = Math.cos(ob.ang) * ob.w * 0.4, sA = Math.sin(ob.ang) * ob.w * 0.4;
        const Rr = clamp(size * 0.35, 1.4, 2.6);
        const f = pool([polyPart(pts)], { k: 0.01, shallow: [ob.cx + cA, ob.cz + sA], deep: [ob.cx - cA, ob.cz - sA], D0: D * 0.75, D1: D, R0: Rr, R1: Rr, shape: 'mapped' });
        features.push(f);
        rails.push({ kind: 'coping', pts: pts.map((p) => [p.x, 0, p.z]), loop: true });
        claim(f.bx0, f.bx1, f.bz0, f.bz1, 'bowl', 'osm');
        return true;
      }
      make.bowl(cx, cz, Math.max(3.5, Math.min(9, Math.sqrt(m.area / Math.PI) || 5)), 'osm');
      return true;
    }
    if ((m.kind === 'quarter' || m.kind === 'halfpipe' || m.kind === 'ramp' || m.kind === 'funbox') && !(closed && ob && ob.w >= 1.5)) {
      // a point or a line: no outline to follow, keep the old snapped placement
      if (m.kind === 'halfpipe') make.halfpipe(cx, cz, rot, 'osm', Math.max(3, Math.min(8, Math.hypot(ex, ez) - 10)));
      else if (m.kind === 'quarter') make.quarter(cx, cz, Math.abs(cx - X0) < Math.abs(cx - X1) ? '-x' : '+x', Math.max(4, Math.min(12, rot ? ez : ex)), 3, 2.2, 'osm');
      else if (m.kind === 'funbox') make.funbox(cx, cz, rot, 'osm');
      else make.kicker(cx, cz, rot, 'osm');
      return true;
    }
    // ---- areas with a real outline: built in the outline's own frame and turned to its real angle ----
    // a quarter of height H fitted into `room` metres of run: radius 3 m unless the room is short
    const fitQuarter = (room, Hwant) => {
      let R = 3, H = Math.min(Hwant, R);
      const Lof = (R0, H0) => Math.sqrt(R0 * R0 - (R0 - H0) ** 2);
      while (Lof(R, H) > room && H > 0.6) H -= 0.05;
      return { R, H, L: Lof(R, H) };
    };
    const deckOn = (f, u0, u1, v0, v1, H) => {
      const r = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => { const w = turnPt(f, [u, 0, v]); return { x: w[0], z: w[2] }; });
      if (u1 - u0 > 0.1) prism(r, H, 'ledge');
    };
    if (m.kind === 'quarter') {
      // rises across the short side, away from the middle of the park; the long side is its width
      const ang0 = ob.ang + Math.PI / 2;
      const ang = towardCentre(ob.cx, ob.cz, ang0) > 0 ? ang0 + Math.PI : ang0;   // +u points away from the middle
      const q = fitQuarter(Math.max(0.8, ob.d - 0.6), Number.isFinite(tagH) ? clamp(tagH, 0.6, 4) : 2.2);
      const inner = quarter(-ob.d / 2, '+x', -ob.w / 2, ob.w / 2, q.R, q.H, 0);
      const f = turned(inner.features[0], ob.cx, ob.cz, ang);
      features.push(f);
      rails.push({ kind: 'coping', pts: inner.rails[0].pts.map((p) => turnPt(f, p)) });
      deckOn(f, -ob.d / 2 + q.L, ob.d / 2, -ob.w / 2, ob.w / 2, q.H);
      claim(f.bx0, f.bx1, f.bz0, f.bz1, 'quarter', 'osm');
      return true;
    }
    if (m.kind === 'halfpipe') {
      // two quarters facing each other along the long side; flat bottom in the middle
      const want = Number.isFinite(tagH) ? clamp(tagH, 0.6, 4) : ob.w > 14 ? 2.6 : 1.6;
      const deck = ob.w > 10 ? 1.5 : 0.8;
      const q = fitQuarter(Math.max(0.8, (ob.w - 2 * deck - 1.5) / 2), want);
      const flat = Math.max(0.5, ob.w - 2 * (q.L + deck));
      for (const dir of ['+x', '-x']) {
        const sgn = dir === '+x' ? 1 : -1;
        const inner = quarter(sgn * flat / 2, dir, -ob.d / 2, ob.d / 2, q.R, q.H, 0);
        const f = turned(inner.features[0], ob.cx, ob.cz, ob.ang);
        features.push(f);
        rails.push({ kind: 'coping', pts: inner.rails[0].pts.map((p) => turnPt(f, p)) });
        const lip = sgn * (flat / 2 + q.L);
        deckOn(f, Math.min(lip, sgn * ob.w / 2), Math.max(lip, sgn * ob.w / 2), -ob.d / 2, ob.d / 2, q.H);
      }
      claimPts(rectPts(ob.cx, ob.cz, ob.w, ob.d, ob.ang), 'halfpipe', 'osm', 0.2);
      return true;
    }
    if (m.kind === 'ramp') {
      // a bank or kicker: rises along its long side toward the park's edge
      const H = Number.isFinite(tagH) ? clamp(tagH, 0.2, 3) : clamp(ob.w * 0.25, 0.4, 1.2);
      const ang = towardCentre(ob.cx, ob.cz, ob.ang) > 0 ? ob.ang + Math.PI : ob.ang;
      const f = turned(wedge(-ob.w / 2, ob.w / 2, -ob.d / 2, ob.d / 2, 'x', 0, H), ob.cx, ob.cz, ang);
      features.push(f);
      claim(f.bx0, f.bx1, f.bz0, f.bz1, 'ramp', 'osm');
      return true;
    }
    if (m.kind === 'funbox') {
      // up ramp, a grindable top, down ramp, across the real footprint
      const H = Number.isFinite(tagH) ? clamp(tagH, 0.2, 1.5) : clamp(ob.w * 0.09, 0.3, 0.8);
      const ramp = Math.min(ob.w * 0.33, Math.max(0.6, H * 3.5));
      const topHalf = ob.w / 2 - ramp;
      const up = turned(wedge(-ob.w / 2, -topHalf, -ob.d / 2, ob.d / 2, 'x', 0, H), ob.cx, ob.cz, ob.ang);
      const dn = turned(wedge(topHalf, ob.w / 2, -ob.d / 2, ob.d / 2, 'x', H, 0), ob.cx, ob.cz, ob.ang);
      features.push(up, dn);
      if (topHalf > 0.05) {
        const r = rectPts(ob.cx, ob.cz, topHalf * 2, ob.d, ob.ang);
        prism(r, H, 'ledge', [[r[0], r[1]], [r[3], r[2]]]);
      }
      claimPts(rectPts(ob.cx, ob.cz, ob.w, ob.d, ob.ang), 'funbox', 'osm', 0.2);
      return true;
    }
    return false;
  }
  if (mappedCount) notes.push(`${mappedCount} feature${mappedCount > 1 ? 's' : ''} placed where OpenStreetMap maps ${mappedCount > 1 ? 'them' : 'it'}`);

  // 2) inventory listed on the park (real kinds, improvised positions)
  // the list says what the park has; anything already placed from the map is that same item, not another one
  let invCount = 0;
  const left = mappedKinds.slice();
  for (const kind of opt.equipment || []) {
    const i = left.indexOf(kind);
    if (i >= 0) { left.splice(i, 1); continue; }
    if (placeKind(kind, 'inventory')) invCount++;
  }
  if (invCount) notes.push(`${invCount} feature${invCount > 1 ? 's' : ''} from the park's mapped equipment list`);

  // 3) improvise to fill the rest, unless measured terrain already gives the park its shape
  const area = rect.w * rect.d;
  const lidar = !!opt.lidarRelief;
  // a place known for something, and nothing mapped to go by: a street plaza, or the biggest pools that fit (plaza.js)
  const square = opt.style === 'plaza' && !lidar && !mappedCount && !invCount ? plaza(rect, opt.seed) : null;
  if (square) {
    features.push(...square.features); rails.push(...square.rails); placed.push(...square.placed); notes.push('Improvised as a street plaza: terrace, stairs and ledges');
    return { features, rails, gates: square.gates, start: square.start, quality: 'generated', notes, placed, solids, plaza: square, bounds: [X0 - 4, X1 + 4, Z0 - 4, Z1 + 4], center: [rect.cx, rect.cz] };
  }
  let pools = 0;
  if (opt.style === 'bowls' && !lidar && mappedCount < 3) for (const q of bowlPlan(rect, opt.seed)) {
    const f = poolShape(q.kind, q.x, q.z, q.size, q.rot); if (!free(f.bx0, f.bx1, f.bz0, f.bz1, 1.2)) continue;
    features.push(f); rails.push(poolCoping(f)); claim(f.bx0, f.bx1, f.bz0, f.bz1, 'bowl', 'gen'); pools++;
  }
  if (pools) notes.push(`${pools} big pool${pools > 1 ? 's' : ''} improvised, as it is known for its bowls`);
  let genCount = 0;
  const known = mappedCount + invCount;
  if (!lidar || known === 0) {
    const plan = [];
    const long = rect.w / Math.max(1, rect.d) > 1.8;
    if (area > 260 && !lidar && !pools) {
      const first = long ? 'halfpipe' : r() < 0.55 ? 'bowl' : 'halfpipe';
      plan.push(first);
      // big parks almost always have both transition and a pool: add the other one
      if (area > 1400) plan.push(first === 'bowl' ? 'halfpipe' : 'bowl');
    }
    if (!lidar) plan.push('quarter', 'quarter');
    plan.push('ledge', 'rail', 'funbox', 'steps', 'ledge', 'ramp', 'rail', 'ledge', 'funbox', 'ramp');
    // a park mapped in detail is built as it is: nothing invented between its real features
    // (a long bowl park gets more between its pools)
    const more = pools ? Math.min(2, Math.floor(area / 3000)) : 0;
    for (let i = 0; i < more; i++) plan.push('funbox', 'ledge', 'quarter', 'rail');
    const budget = mappedCount >= 3 ? 0 : known > 3 ? 3 : 14 + more * 4;
    for (const k of plan) {
      if (genCount >= budget) break;
      if (placeKind(k, 'gen')) genCount++;
    }
  }
  if (genCount) notes.push(`${genCount} feature${genCount > 1 ? 's' : ''} improvised to fill the space`);

  const quality = lidar ? 'lidar' : known ? 'mapped' : 'generated';
  // gates: a line through features, left to right along the long axis
  const line = placed.filter((p) => p.kind !== 'quarter').sort((a, b) => a.x - b.x).slice(0, 6);
  const gates = line.length >= 3 ? line.map((p) => [p.x, p.z + 2.2 > Z1 ? p.z - 2.2 : p.z + 2.2]) : [];
  // start: free ground near the west end
  let start = { x: X0 + 1.5, z: rect.cz, yaw: Math.PI / 2, speed: 2 };
  for (let t = 0; t < 40; t++) {
    const z = rect.cz + ((t % 2 ? 1 : -1) * Math.ceil(t / 2) * rect.d) / 20;
    if (free(X0 + 0.5, X0 + 2.5, z - 0.8, z + 0.8, 0.2)) { start = { x: X0 + 1.5, z, yaw: Math.PI / 2, speed: 2 }; break; }
  }
  return {
    features, rails, gates, start, quality, notes, placed, solids,
    bounds: [X0 - 4, X1 + 4, Z0 - 4, Z1 + 4], center: [rect.cx, rect.cz],
  };
}
