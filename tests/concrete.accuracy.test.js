// Poured concrete (render.js kConcrete), the edge of a park, its paint on the walls, and how footpaths are laid: the shaders' own lines, run here
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { POURED, EDGE_REACH, pouredFloor } from '../src/geo.js';
import { LAID_GLSL, SLAB, pathMesh } from '../src/paths.js';
import { paintLand, UNDER_PARK } from '../src/landpaint.js';

const render = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
const M = `const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), { min, max, abs, floor, sqrt } = Math, fract = (x) => x - Math.floor(x), smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };`;
const kFine = new Function('d', 'h', 'w', `${M} return clamp((h - d) / w + 0.5, 0.0, min(1.0, 2.0 * h / w));`);
const saw = /float kSaw\(float x, float n, float w\) \{ float (.+?); return ([^}]+) \}/.exec(render); assert.ok(saw, 'kSaw as this test knows it');
const kSaw = new Function('kFine', 'x', 'n', 'w', `${M} let ${saw[1]}; return ${saw[2]}`).bind(null, kFine);

test('a joint is as wide and as dark on the wall of a bowl as on its floor: how much of it there is, measured along the surface', () => {
  const along = (deg) => { const a = deg * Math.PI / 180, n = Math.sin(a); let sum = 0; for (let s = -0.5; s < 0.5; s += 1e-4) sum += kSaw(s * Math.cos(a), n, 0.002 * Math.cos(a)) * 1e-4; return sum; };      // (a surface that leans by deg; s: m along it, across the joint)
  const flat = along(0); assert.ok(flat > 0.008 && flat < 0.04, `${flat}`); for (const deg of [20, 45, 60, 75, 85]) assert.ok(Math.abs(along(deg) / flat - 1) < 0.06, `${deg} degrees: ${(along(deg) / flat).toFixed(2)}`);
  assert.ok(kSaw(0, 0, 0.002) > 0.5, 'dark in the middle'); assert.ok(kSaw(0.3, 0, 0.002) < 1e-9 && kSaw(2, 0, 0.002) < 1e-9, 'nothing between two'); assert.ok(Math.abs(kSaw(4, 0, 0.002) - kSaw(-8, 0, 0.002)) < 1e-9, 'every 4 m');
});

test('nothing in the concrete is switched by the way a surface faces: what it shows on the floor fades into what it shows on a wall', () => {
  const body = render.slice(render.indexOf('vec3 kConcrete('), render.indexOf('// Skatelite / ramp ply')); assert.match(body, /lies = smoothstep\(0\.45, 0\.8, a\.y\)/); assert.match(body, /east = smoothstep\(-0\.2, 0\.2, a\.x - a\.z\)/);
  const shades = body.match(/t \+= [^;]+;/g); assert.equal(shades.length, 3);
  // the shares of the three ways the noise is laid are always one in all, and move by little when the surface turns by little
  const S = new Function(`${M} return smoothstep`)(), shares = (n) => { const [x, y, z] = n.map(Math.abs), l = S(0.45, 0.8, y), e = S(-0.2, 0.2, x - z); return [l, (1 - l) * e, (1 - l) * (1 - e)]; };
  let was = null; for (let d = 0; d <= 90; d += 0.5) { const a = d * Math.PI / 180, q = shares([Math.sin(a) * 0.8, Math.cos(a), Math.sin(a) * 0.6]); assert.ok(Math.abs(q[0] + q[1] + q[2] - 1) < 1e-9); if (was) for (const i of [0, 1, 2]) assert.ok(Math.abs(q[i] - was[i]) < 0.05, `${d}`); was = q; }
  // the bay a wall belongs to does not ask which way it faces either (a hand inside the face, so one that stands right on a joint does not flicker between two)
  assert.match(body, /at = wp\.xz - wn\.xz \* 0\.05, bay = floor\(at \/ 4\.0\)/); assert.ok(!/abs\(wn\.y\) > 0\.6/.test(body));
});

test('the rim of a park: m from its edge read back from what the ground carries', () => {
  const park = [[-20, -20], [20, -20], [20, 20], [-20, 20]].map(([x, z]) => ({ x, z })), at = pouredFloor(park)(-25, -5, 10);
  const km = /float km = \(vConc \/ \$\{FLOORED\.toFixed\(3\)\} - 0\.5\) \* \$\{\(EDGE_REACH \* 2\)\.toFixed\(1\)\}/.test(render) && ((v) => (v / POURED - 0.5) * EDGE_REACH * 2); assert.ok(km);
  for (const d of [-2, -0.3, 0, 0.3, 1, 3]) assert.ok(Math.abs(km(at(-20 + d, 0)) - d) < 1e-6, `${d} m in: ${km(at(-20 + d, 0))}`);
  assert.ok(!/buildFootprint|Line\([^;]*COLORS\.lime, transparent: true, opacity: 0\.8 /.test(render), 'no bright line round it');
});

test('a painted bowl is painted to its coping: a wall takes its color from in front of it', () => {
  const inn = +/const PAINT_IN = '([\d.]+)'/.exec(render)[1]; assert.match(render, /vWp\.xz \+ vWn\.xz \* \$\{PAINT_IN\} - uPaintAt\.xy/);
  // a bowl of 4 m radius, its transition 2 m: the normal leans in toward the middle
  for (let h = 0; h <= 2; h += 0.1) { const a = Math.acos(1 - h / 2), r = 2 + 2 * Math.sin(a), nx = -Math.sin(a), seen = r + nx * inn; assert.ok(seen < 4 - 0.3 * Math.sin(a) || h < 0.3, `${h.toFixed(1)} m up`); assert.ok(seen > 1.5); }
});

test('a path knows how it is laid: m across, m along, paved or trodden; slabs have a joint every 6 ft', () => {
  const P = (o) => pathMesh([{ pts: [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 7 }], hw: 1.1, soft: false, bike: false, ...o }], () => 0), v = (m, i) => m.laid.slice(i * 3, i * 3 + 3);
  const m = P({}); assert.equal(m.laid.length, m.pos.length); assert.deepEqual(v(m, 0), [-1.1, 0, 1.1]); assert.deepEqual(v(m, 4), [0, 10, 1.1]); assert.deepEqual(v(m, 8), [1.1, 17, 1.1]);
  assert.equal(v(P({ soft: true }), 0)[2], -1.1); assert.equal(v(P({ bike: true }), 0)[2], 0); const s = P({ stair: true }); assert.equal(s.laid.length, s.pos.length); assert.ok(s.laid.every((q, i) => i % 3 !== 2 || q === 0), 'steps have treads, no slabs');
  assert.ok(Math.abs(SLAB - 1.83) < 0.01); assert.ok(LAID_GLSL.includes(`q.y / ${SLAB}`) && LAID_GLSL.includes(`* ${SLAB}, pv`));
});

test('under the floor of a park lies concrete, not the lawn round it', () => {
  const calls = []; let path = []; const g = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'createPattern' ? () => 'pattern' : (...a) => { if (k === 'beginPath') path = []; if (k === 'moveTo' || k === 'lineTo') path.push(a); if (k === 'fill') calls.push([o.fillStyle, path.slice()]); }), set: (o, k, v) => { o[k] = v; return true; } });
  const floor = [{ x: -10, z: -10 }, { x: 10, z: -10 }, { x: 0, z: 10 }]; paintLand({ tiles: [], frame: { lon0: 0 }, floor, half: 100, n: 200, canvas: (w, h) => ({ width: w, height: h, getContext: () => g }) });
  const mine = calls.filter(([c]) => c === UNDER_PARK); assert.equal(mine.length, 1); assert.deepEqual(mine[0][1].map(([x, y]) => [x, y]), [[90, 90], [110, 90], [100, 110]]);
  const [r, gr, b] = [1, 3, 5].map((i) => parseInt(UNDER_PARK.slice(i, i + 2), 16)); assert.ok(r >= gr && gr >= b && r - b < 24, 'gray, a little warm');
});
