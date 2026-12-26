// three's light on a material for scenes with no picture of the sky to reflect (Low), with the same result for less work: there three
// looks up a table, works the shine and what is left for the plain color out twice, and adds up reflections that come to nothing.
// Here each is done once, and only on the side the light falls on. With the picture on (Medium, High) three's own is as fast, and
// stays; so it does for lacquer, cloth, brushed metal and soap film. tests/litelight.accuracy.test.js.
import * as THREE from '../vendor/three.module.min.js';

export const LITE = '!defined( USE_ENVMAP ) && !defined( USE_CLEARCOAT ) && !defined( USE_SHEEN ) && !defined( USE_IRIDESCENCE ) && !defined( USE_ANISOTROPY ) && !defined( USE_RETROREFLECTION ) && !defined( USE_DIFFUSE_ROUGHNESS )';
/** The table itself, near enough, for roughness r seen with cosine v (Karis' fit): [what f0 is worth, what is added] */
export function fab(r, v) { const x = 1 - r, a = Math.min(x * x, 2 ** (-9.28 * v)) * x + 0.0425 - 0.0275 * r; return [1.04 - 0.572 * r - 1.04 * a, 0.022 * r - 0.04 + 1.04 * a]; }
const TABLE = 'material.dfg = texture2D( dfgLUT, vec2( material.roughness, dotNVms ) ).rg;';
const FIT = `float kX = 1.0 - material.roughness, kA = min( kX * kX, exp2( -9.28 * dotNVms ) ) * kX + 0.0425 - 0.0275 * material.roughness; material.dfg = vec2( 1.04 - 0.572 * material.roughness - 1.04 * kA, 0.022 * material.roughness - 0.04 + 1.04 * kA );`;
const DIRECT = `
	float dotNL = dot( geometryNormal, directLight.direction ); if ( dotNL <= 0.0 ) return;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir ), irradiance = min( dotNL, 1.0 ) * directLight.color; dotNL = min( dotNL, 1.0 );
	float dotNV = saturate( dot( geometryNormal, geometryViewDir ) ), dotNH = saturate( dot( geometryNormal, halfDir ) ), dotVH = saturate( dot( geometryViewDir, halfDir ) );
	float alpha = pow2( max( material.roughness, 0.045 ) ), fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH ), glint = V_GGX_SmithCorrelated( alpha, dotNL, dotNV ) * D_GGX( alpha, dotNH );
	reflectedLight.directSpecular += irradiance * ( material.specularColorBlended * ( 1.0 - fresnel ) + material.specularF90 * fresnel ) * glint * material.multiScatteringCompensation;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - material.specularColor * ( 1.0 - fresnel ) - material.specularF90 * fresnel );`;
const AROUND = `
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - material.specularColor * material.dfg.x - material.specularF90 * material.dfg.y );`;

/** Puts another body into a function of three's: used where LITE holds */
function lighter(chunk, name, body) {
  const i = chunk.indexOf(`void ${name}(`), a = chunk.indexOf('{', i), b = chunk.indexOf('\n}', a); if (i < 0 || a < 0 || b < 0) throw new Error('three\'s materials have changed');
  return `${chunk.slice(0, a + 1)}\n#if ${LITE}${body}\n#else${chunk.slice(a + 1, b)}\n#endif${chunk.slice(b)}`;
}
export function liteMaterials(chunk) { return lighter(lighter(lighter(chunk, 'RE_Direct_Physical', DIRECT), 'RE_IndirectDiffuse_Physical', AROUND), 'RE_IndirectSpecular_Physical', ''); }
export function liteLights(chunk) { if (!chunk.includes(TABLE)) throw new Error('three\'s lights have changed'); return chunk.replace(TABLE, `\n#if ${LITE}\n${FIT}\n#else\n${TABLE}\n#endif\n`); }

THREE.ShaderChunk.lights_physical_pars_fragment = liteMaterials(THREE.ShaderChunk.lights_physical_pars_fragment);
THREE.ShaderChunk.lights_fragment_begin = liteLights(THREE.ShaderChunk.lights_fragment_begin);
// (the light from the sky, skyprobe.js, is in the first four of the nine numbers: the rest are nothing. With the picture on they count: skynine.js)
export function liteProbe(chunk) { const a = chunk.indexOf('result += shCoefficients[ 4 ]'), b = chunk.indexOf('return result;', a); if (a < 0 || b < 0) throw new Error('three\'s lights have changed'); return `${chunk.slice(0, a)}\n#ifdef USE_ENVMAP\n${chunk.slice(a, b)}\n#endif\n${chunk.slice(b)}`; }
THREE.ShaderChunk.lights_pars_begin = liteProbe(THREE.ShaderChunk.lights_pars_begin);
