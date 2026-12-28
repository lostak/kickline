// What things are made of. Every lit thing says how rough it is and whether it is bare metal; the light does the rest (three's own GGX). Here those two
// numbers are looked up by what the thing is, so that steel is steel wherever it stands: paint, rubber, wood and cloth are never metal (their shine is white,
// not their own color), polished steel, chrome and aluminum are nearly nothing else. Between the two is only what is both: metal
// under its own dull crust (galvanized) and metal flakes in a lacquer (silver: a car's rims, the bright parts of a bicycle).
//
// Two more things, both without a texture:
//   wear   a surface up close isn't equally smooth all over: smears, thumbed paint, scratches (WEAR). Only near you, only on what stands still.
//   parts  a thing of several stuffs drawn in one go (a bicycle: paint, chrome, rubber) has the two numbers on its corners, two bytes each (aMatter).
import * as THREE from '../vendor/three.module.min.js';

// [how rough, 0 a mirror .. 1 chalk; metal: 0 or nearly 1; wear: how much the first varies]
export const MATTER = {
  chrome: [0.14, 1, 0], steel: [0.3, 0.9, 0.12], track: [0.34, 0.9, 0.14], aluminum: [0.34, 0.85, 0], silver: [0.36, 0.45, 0], galvanized: [0.55, 0.4, 0.12], iron: [0.56, 0, 0.12],
  paint: [0.42, 0, 0.12], oldpaint: [0.56, 0, 0.14], carpaint: [0.42, 0, 0], enamel: [0.36, 0, 0],
  plastic: [0.5, 0, 0], hardplastic: [0.38, 0, 0], rubber: [0.9, 0, 0], urethane: [0.36, 0, 0], glass: [0.08, 0, 0], lens: [0.18, 0, 0],
  wood: [0.8, 0, 0.08], oldwood: [0.92, 0, 0], ply: [0.6, 0, 0.1], lacquer: [0.4, 0, 0], stone: [0.88, 0, 0], soil: [0.97, 0, 0], leaf: [0.72, 0, 0],
  cloth: [0.92, 0, 0], denim: [0.9, 0, 0], knit: [0.96, 0, 0], nylon: [0.58, 0, 0], leather: [0.62, 0, 0], skin: [0.56, 0, 0], griptape: [0.97, 0, 0],
};
// NEAR: m from the eye, all of the wear and none. SIZE: how big a smear is, waves a meter. LEAST: nothing worn is smoother. FLAT: on Low there is no sky to
// mirror, and bare metal without one is black: that much of it stays metal
export const WEAR = { NEAR: [7, 15], SIZE: [9, 6, 9], LEAST: 0.1, FLAT: 0.4 };

/** Three's own material for this stuff. o: whatever else it has (its roughness and metalness win); wear: false for what moves (the smears belong to the place, not the thing) */
export function matter(kind, o = {}, wear = true) {
  const k = MATTER[kind]; if (!k) throw new Error('no such matter: ' + kind);
  return worn(new THREE.MeshStandardMaterial({ roughness: k[0], metalness: k[1], ...o }), wear ? k[2] : 0);
}
/** The same material, wearing: by up to `much` rougher here and smoother there. It goes along in the roughness itself (2 for each hundredth), not as a define:
 *  a define would be another program for every amount, and those are what opening the game waits for */
export function worn(mat, much) { const k = Math.round(Math.max(0, much) * 100); mat.roughness = mat.roughness % 2 + 2 * k; return mat; }
/** ... and out again: [how rough, how much of it wears] */
export const wornOf = (r) => [r % 2, Math.floor(r / 2) / 100];
/** The same material, for a shape with stuffs on its corners (clothe). A corner that says nothing (0) is what the material is */
export function ofParts(mat) { mat.defines = { ...mat.defines, KPARTS: '' }; return mat; }
/** Says for each corner of g what it is: kindAt(i) a name in MATTER, or null */
export function clothe(g, kindAt) {
  const n = g.attributes.position.count, a = new Uint8Array(n * 2); for (let i = 0; i < n; i++) put(a, i, kindAt(i));
  g.setAttribute('aMatter', new THREE.BufferAttribute(a, 2, true)); return g;
}
export function put(a, i, kind) { const k = kind && MATTER[kind]; a[i * 2] = k ? Math.round(k[0] * 255) : 0; a[i * 2 + 1] = k ? Math.round(k[1] * 255) : 0; }
/** Finds a stuff by its color, whatever its shade: inks [[r, g, b, kind]...]. A color has to be that one within a hundredth, lighter or darker by half.
 *  (corners of one color come one after another: the last answer is kept) */
export function byInk(inks) {
  let lr = NaN, lg = 0, lb = 0, last = null; const sums = inks.map((q) => q[0] + q[1] + q[2]);
  return (r, g, b) => {
    if (r === lr && g === lg && b === lb) return last; lr = r; lg = g; lb = b; last = null; const sum = r + g + b;
    for (let i = 0; i < inks.length; i++) { const q = inks[i], s = sum / sums[i]; if (s > 0.5 && s < 1.6 && Math.abs(r - q[0] * s) + Math.abs(g - q[1] * s) + Math.abs(b - q[2] * s) < 0.012 * sum) { last = q[3]; break; } }
    return last;
  };
}

// smears, -1 to 1: long soft ones across each other, no two alike for as far as you see them
export const SMEAR = `float kSmear(vec3 p) { vec3 q = p * vec3(${WEAR.SIZE.map((v) => v.toFixed(1)).join(', ')}); return sin(q.x + 2.3 * sin(q.y * 1.7 + q.z)) * sin(q.z * 1.3 + 1.9 * sin(q.x * 0.9 + q.y * 2.1)); }`;
/** three's chunks with the above in them: nothing changes for a material that has neither, but metal on Low */
export function matterful(C) {
  return {
    uv_pars_vertex: C.uv_pars_vertex + '\n#ifdef KPARTS\n\tattribute vec2 aMatter;\n\tvarying vec2 vMatter;\n#endif\n',
    uv_vertex: C.uv_vertex + '\n#ifdef KPARTS\n\tvMatter = aMatter;\n#endif\n',
    uv_pars_fragment: C.uv_pars_fragment + `\n#ifdef KPARTS\n\tvarying vec2 vMatter;\n#endif\n`,
    roughnessmap_pars_fragment: C.roughnessmap_pars_fragment + `\n${SMEAR}\n`,
    roughnessmap_fragment: C.roughnessmap_fragment + `
	float kWorn = floor( roughness * 0.5 ); roughnessFactor -= 2.0 * kWorn;
#ifdef KPARTS
	if ( vMatter.x > 0.002 ) roughnessFactor = vMatter.x;
#endif
	if ( kWorn > 0.0 ) {
		float kOff = length( vViewPosition );
		if ( kOff < ${WEAR.NEAR[1].toFixed(1)} ) roughnessFactor = clamp( roughnessFactor + 0.01 * kWorn * ( 1.0 - smoothstep( ${WEAR.NEAR.map((v) => v.toFixed(1)).join(', ')}, kOff ) ) * kSmear( ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xyz + cameraPosition ), ${WEAR.LEAST.toFixed(2)}, 1.0 );
	}
`,
    metalnessmap_fragment: C.metalnessmap_fragment + `
#ifdef KPARTS
	if ( vMatter.x > 0.002 ) metalnessFactor = vMatter.y;
#endif
#ifndef USE_ENVMAP
	metalnessFactor *= ${WEAR.FLAT.toFixed(2)};
#endif
`,
  };
}
Object.assign(THREE.ShaderChunk, matterful(THREE.ShaderChunk));
