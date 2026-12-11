// Builds a skate spot on a real footprint: measured/mapped features first, improvised ones only to fill the gaps.
// Pure and deterministic: the same inputs and seed always give the same park.
import { box, wedge, bowl, quarter, poolShape, poolCoping, POOL_SHAPES } from './world.js';
import { rng } from './daily.js';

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
  const features = [], rails = [], occ = [], placed = [];
  const notes = [];
  const blocked = opt.blocked || (() => false);       // e.g. measured LiDAR relief
  const free = (x0, x1, z0, z1, pad = 1.6) => {
    if (x0 < X0 || x1 > X1 || z0 < Z0 || z1 > Z1) return false;
    for (const o of occ) if (x0 < o[1] + pad && x1 > o[0] - pad && z0 < o[3] + pad && z1 > o[2] - pad) return false;
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) if (blocked(x0 + ((x1 - x0) * i) / 4, z0 + ((z1 - z0) * j) / 4)) return false;
    return true;
  };
  const claim = (x0, x1, z0, z1, kind, src) => { occ.push([x0, x1, z0, z1]); placed.push({ kind, src, x: (x0 + x1) / 2, z: (z0 + z1) / 2 }); };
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

  // 1) mapped elements with real positions
  let mappedCount = 0;
  for (const m of opt.mapped || []) {
    const pts = m.pts;
    if (!pts || !pts.length) continue;
    const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const ex = Math.max(...xs) - Math.min(...xs), ez = Math.max(...zs) - Math.min(...zs);
    const rot = ez > ex;
    const len = Math.max(2, Math.hypot(ex, ez));
    let ok = true;
    const before = occ.length;
    try {
      if (m.kind === 'ledge') make.ledge(cx, cz, rot, Math.min(len, 20), m.height || 0.45, 'osm');
      else if (m.kind === 'rail') make.rail(cx, cz, rot, Math.min(len, 16), 'osm');
      else if (m.kind === 'steps') {
        const a = pts[0], b = pts[pts.length - 1];
        const down = rot ? Math.sign(b.z - a.z) || 1 : Math.sign(b.x - a.x) || 1;
        make.stairs(cx, cz, rot, 'osm', m.incline === 'up' ? -down : down);
      } else if (m.kind === 'bowl') make.bowl(cx, cz, Math.max(3.5, Math.min(9, Math.sqrt(m.area / Math.PI) || 5)), 'osm');
      else if (m.kind === 'halfpipe') make.halfpipe(cx, cz, rot, 'osm', Math.max(3, Math.min(8, len - 10)));
      else if (m.kind === 'quarter') {
        const toward = Math.abs(cx - X0) < Math.abs(cx - X1) ? '-x' : '+x';
        make.quarter(cx, cz, toward, Math.max(4, Math.min(12, rot ? ez : ex)), 3, 2.2, 'osm');
      } else if (m.kind === 'funbox') make.funbox(cx, cz, rot, 'osm');
      else if (m.kind === 'ramp') make.kicker(cx, cz, rot, 'osm');
      else ok = false;
    } catch { ok = false; }
    if (ok && occ.length > before) mappedCount++;
  }
  if (mappedCount) notes.push(`${mappedCount} feature${mappedCount > 1 ? 's' : ''} placed where OpenStreetMap maps ${mappedCount > 1 ? 'them' : 'it'}`);

  // 2) inventory listed on the park (real kinds, improvised positions)
  let invCount = 0;
  for (const kind of opt.equipment || []) if (placeKind(kind, 'inventory')) invCount++;
  if (invCount) notes.push(`${invCount} feature${invCount > 1 ? 's' : ''} from the park's mapped equipment list`);

  // 3) improvise to fill the rest, unless measured terrain already gives the park its shape
  const area = rect.w * rect.d;
  const lidar = !!opt.lidarRelief;
  let genCount = 0;
  const known = mappedCount + invCount;
  if (!lidar || known === 0) {
    const plan = [];
    const long = rect.w / Math.max(1, rect.d) > 1.8;
    if (area > 260 && !lidar) {
      const first = long ? 'halfpipe' : r() < 0.55 ? 'bowl' : 'halfpipe';
      plan.push(first);
      // big parks almost always have both transition and a pool: add the other one
      if (area > 1400) plan.push(first === 'bowl' ? 'halfpipe' : 'bowl');
    }
    if (!lidar) plan.push('quarter', 'quarter');
    plan.push('ledge', 'rail', 'funbox', 'steps', 'ledge', 'ramp', 'rail', 'ledge', 'funbox', 'ramp');
    const budget = known > 3 ? 3 : 14;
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
    features, rails, gates, start, quality, notes, placed,
    bounds: [X0 - 4, X1 + 4, Z0 - 4, Z1 + 4], center: [rect.cx, rect.cz],
  };
}
