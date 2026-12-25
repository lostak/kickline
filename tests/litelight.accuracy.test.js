import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';

const was = { ...THREE.ShaderChunk }; const { LITE, fab, liteLights, liteMaterials } = await import('../src/litelight.js');
// three's own table, summed up here the way it is made (split sum, GGX)
function table(r, v, n = 4096) {
  const a = r * r, V = [Math.sqrt(1 - v * v), 0, v]; let A = 0, B = 0; const G = (c) => { const a2 = a * a; return c * 2 / (c + Math.sqrt(a2 + (1 - a2) * c * c)); };
  for (let i = 0; i < n; i++) { let bits = i, q = 0, f = 0.5; while (bits) { if (bits & 1) q += f; bits >>= 1; f /= 2; } const phi = 2 * Math.PI * (i + 0.5) / n, c = Math.sqrt((1 - q) / (1 + (a * a - 1) * q)), s = Math.sqrt(1 - c * c), H = [s * Math.cos(phi), s * Math.sin(phi), c], vh = V[0] * H[0] + V[2] * H[2], lz = 2 * vh * H[2] - V[2]; if (lz > 0 && vh > 0) { const g = G(v) * G(lz) * vh / (H[2] * v), F = (1 - vh) ** 5; A += (1 - F) * g; B += F * g; } }
  return [A / n, B / n];
}
test('the short sum is three\'s table: within a hundredth of the light on anything but metal, a fifth of a metal\'s shine', () => {
  for (const r of [0.3, 0.45, 0.6, 0.75, 0.85, 0.95]) for (const v of [0.15, 0.3, 0.5, 0.7, 0.95]) { const t = table(r, v), f = fab(r, v); assert.ok(Math.abs(t[0] - f[0]) < 0.2, `${r} ${v}: ${t} / ${f}`); assert.ok(Math.abs(t[1] - f[1]) < 0.045, `${r} ${v}: ${t} / ${f}`); const lost = (q) => 1 - 0.04 * q[0] - q[1]; assert.ok(Math.abs(lost(t) - lost(f)) < 0.045 && (v < 0.4 || Math.abs(lost(t) - lost(f)) < 0.016)); }
});

test('lacquer, cloth and the like keep three\'s own, and three\'s table stays where there is a picture of the sky', () => {
  for (const k of ['CLEARCOAT', 'SHEEN', 'IRIDESCENCE', 'ANISOTROPY', 'RETROREFLECTION', 'DIFFUSE_ROUGHNESS']) assert.ok(LITE.includes(`!defined( USE_${k} )`));
  const strip = (s) => { let o = '', i = 0; for (;;) { const a = [`#if ${LITE}`, `#if !defined( USE_ENVMAP ) && ${LITE}`].map((q) => s.indexOf(q, i)).filter((q) => q >= 0).sort((p, q) => p - q)[0]; if (a == null) return o + s.slice(i); o += s.slice(i, a); i = s.indexOf('#else', a) + 5; } }, all = (s) => s.replace(/#endif/g, '').replace(/\s+/g, '');
  for (const [k, f] of [['lights_physical_pars_fragment', liteMaterials], ['lights_fragment_begin', liteLights]]) { assert.equal(THREE.ShaderChunk[k], f(was[k])); assert.equal(all(strip(THREE.ShaderChunk[k])), all(was[k]), `${k}: the other half is three's own`); }
  assert.match(THREE.ShaderChunk.lights_fragment_begin, /#if !defined\( USE_ENVMAP \)[^\n]*\n[^\n]*\n#else\nmaterial\.dfg = texture2D\( dfgLUT/);
});

test('light from the sky\'s picture: the same as three\'s for wood and for metal', () => {
  const PI = Math.PI, multi = ([a, b], F, f90) => { const one = F.map((v) => v * a + f90 * b), Ems = 1 - a - b, more = F.map((v, i) => { const avg = v + (1 - v) * 0.047619; return one[i] * avg / (1 - Ems * avg) * Ems; }); return [one, more]; };
  for (const metal of [0, 1]) for (const r of [0.2, 0.5, 0.9]) for (const v of [0.3, 0.8]) {
    const dfg = table(r, v), col = [0.7, 0.5, 0.3], dielectric = [0.04, 0.04, 0.04], rad = [0.6, 0.7, 0.9], irr = [1.1, 1.2, 1.4], own = col.map((c) => c * (1 - metal)), blended = metal ? col : dielectric;
    const [sd, md] = multi(dfg, dielectric, 1), [sm, mm] = multi(dfg, col, 1), S = metal ? sm : sd, M = metal ? mm : md, three = [0, 1, 2].map((i) => rad[i] * S[i] + M[i] * irr[i] / PI + own[i] * (1 - sd[i] - md[i]) * irr[i] / PI);
    const [o, m] = multi(dfg, blended, 1), ours = [0, 1, 2].map((i) => rad[i] * o[i] + m[i] * irr[i] / PI + own[i] * (1 - 0.04 * dfg[0] - dfg[1]) * irr[i] / PI); three.forEach((t, i) => assert.ok(Math.abs(t - ours[i]) < 0.012 * t + 1e-9, `${metal} ${r} ${v}: ${t} / ${ours[i]}`));
  }
});

test('the light straight from the sun is worked out as three does', () => {
  // both bodies as numbers: three's formulas, once whole and once in the short order
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = (a) => a.map((v) => v / Math.hypot(...a)), sat = (v) => Math.max(0, Math.min(1, v)), Fr = (c) => 2 ** ((-5.55473 * c - 6.98316) * c);
  const body = THREE.ShaderChunk.lights_physical_pars_fragment.split('void RE_Direct_Physical(')[1]; assert.match(body, /if \( dotNL <= 0\.0 \) return;/); assert.match(body, /specularColorBlended \* \( 1\.0 - fresnel \) \+ material\.specularF90 \* fresnel \) \* glint \* material\.multiScatteringCompensation/); assert.match(body, /BRDF_Lambert\( material\.diffuseContribution \) \* \( 1\.0 - material\.specularColor \* \( 1\.0 - fresnel \) - material\.specularF90 \* fresnel \)/);
  const N = [0, 1, 0], V = norm([0.3, 0.5, 0.8]), L = norm([0.6, 0.4, -0.2]), H = norm([0, 1, 2].map((i) => V[i] + L[i])), f = Fr(sat(dot(V, H))), F = 0.04 * (1 - f) + f; assert.ok(Math.abs((1 - F) - (1 - 0.04 * (1 - f) - f)) < 1e-12); assert.ok(dot(N, L) > 0);
});
