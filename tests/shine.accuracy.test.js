// What a rough surface mirrors, by a short sum instead of a table (src/penumbra.js mattShine), against the integral the table was made from; and the glint that is left out where no light arrives
import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { MATT, MATT_FIT, mattShine } from '../src/penumbra.js';
// the split sum for GGX with the height-correlated shadowing three uses
function exact(r, v, n = 3000) {
  const a2 = (r * r) ** 2, V = [Math.sqrt(1 - v * v), v]; let A = 0, B = 0;
  for (let i = 0; i < n; i++) {
    let b = 0, f = 0.5, k = i; while (k) { b += f * (k & 1); k >>= 1; f /= 2; } const ph = 2 * Math.PI * (i + 0.5) / n, c = Math.sqrt((1 - b) / (1 + (a2 - 1) * b)), s = Math.sqrt(Math.max(0, 1 - c * c));
    const vh = Math.max(1e-9, V[0] * s * Math.cos(ph) + V[1] * c), nl = 2 * vh * c - v; if (nl <= 0) continue;
    const vis = 0.5 / (nl * Math.sqrt(a2 + (1 - a2) * v * v) + v * Math.sqrt(a2 + (1 - a2) * nl * nl)), g = vis * 4 * nl * vh / c, fc = (1 - vh) ** 5; A += (1 - fc) * g / n; B += fc * g / n;
  } return [A, B];
}
test('brick, concrete, paint and asphalt shine as much as before: nobody can tell to a five hundredth', () => {
  let worst = 0, sum = 0, n = 0;
  for (let r = MATT; r <= 1.001; r += 0.1) for (let v = 0.04; v <= 1; v += 0.08) { const [a, b] = exact(Math.min(r, 1), v), [x, y] = mattShine(Math.min(r, 1), v), off = Math.abs(0.04 * x + y - 0.04 * a - b); worst = Math.max(worst, off); sum += off; n++; assert.ok(Math.abs(x - a) < 0.08, `${r} ${v}: ${x} is not ${a}`); assert.ok(x + y > 0.25 && x + y < 1.05); }
  assert.ok(worst < 0.008, `worst ${worst}`); assert.ok(sum / n < 0.002, `mean ${sum / n}`);
});
test('the shader has the same sum, and shiny things still read the table', () => {
  const c = THREE.ShaderChunk.lights_fragment_begin; for (const v of MATT_FIT) assert.ok(c.includes(v.toFixed(4)), String(v));
  assert.match(c, /if \( material\.roughness >= 0\.60 \) \{[^}]*\}\s*else material\.dfg = textureLod\( dfgLUT/); assert.ok(!c.includes('texture2D( dfgLUT'));
});
test('no glint is worked out without light: only where every part of the sum would be nothing', () => {
  const c = THREE.ShaderChunk.lights_physical_pars_fragment, i = c.indexOf('void RE_Direct_Physical('), body = c.slice(i, c.indexOf('\n}', i));
  assert.match(body, /vec3 irradiance = dotNL \* directLight\.color;\s*#ifndef USE_CLEARCOAT\s*if \( irradiance\.r \+ irradiance\.g \+ irradiance\.b <= 0\.0 \) return;\s*#endif/);
  for (const m of body.matchAll(/reflectedLight\.\w+ \+= ([^;]+);|sheenSpecularDirect \+= ([^;]+);/g)) assert.ok((m[1] || m[2]).includes('irradiance'), m[0]);      // (all of it is multiplied by that light)
});
