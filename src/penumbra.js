// Shadows that soften the farther they fall. The sun is a disc, not a point: a curb's shadow has a sharp edge, a roof's is a hand
// or two wide where it meets the street. Three's own shadow has the same edge everywhere.
// Only the map three already draws is asked, and only the way it can be asked ("is this spot, moved toward the sun by d metres,
// still in shade?"), so nothing more is drawn. Most spots are plainly in the sun or plainly in shade: five looks settle those, as
// many as three takes. For the rest: how far off is the thing that shades it (a search by halves), how wide is the edge from that
// far, and how much of the sun's disc is covered. Near things keep their sharp edge. High only (light.shadow.radius < 0 asks for it).
// The same sums in plain numbers, for tests/penumbra.accuracy.test.js: softShadow().
import * as THREE from '../vendor/three.module.min.js';

export const EDGE = {
  SUN: 0.0105,                    // half the width of the edge for each metre to what shades it (the real sun: 0.0047; through summer haze more)
  NEAR: 3, FAR: 60,               // m: nearer than this an edge is sharp; farther than that it gets no wider
  ACROSS: 90, ALONG: 259,         // m the shadow map covers, and its depth (render.js: the sun's shadow camera)
  RING: 4, HALVES: 3, SOFT: 8, SHARP: 4,     // how many looks each step takes
  KEEP: 0.4,                      // of the distance to what shades it: things nearer than that are the sharp shadow's
};
export const LOOKS = 1 + EDGE.RING, MOST = LOOKS + 1 + EDGE.HALVES + EDGE.SOFT + EDGE.SHARP * 2;
/** Half the width of a shadow's edge (m) from something d metres away */
export const edgeOf = (d) => EDGE.SUN * Math.min(d, EDGE.FAR);

/** lit(x, y, d): 1 if the sun reaches the spot moved (x, y) metres across the light and d metres toward the sun, by what stands farther off than that. turn: 0..1, any number */
export function softShadow(lit, turn = 0.5) {
  const disc = (i, n) => { const r = Math.sqrt((i + 0.5) / n), a = i * 2.399963229728653 + turn * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; }, R = edgeOf(EDGE.FAR) * 0.7;
  const c = lit(0, 0, 0); let ring = 0, x = 0, y = 0, hit = false;
  for (let i = 0; i < EDGE.RING; i++) { const a = (turn + i / EDGE.RING) * Math.PI * 2, u = Math.cos(a) * R, v = Math.sin(a) * R, l = lit(u, v, EDGE.NEAR); ring += l; if (l < 0.5 && !hit) { x = u; y = v; hit = true; } }
  if (c >= 1 && ring >= EDGE.RING) return 1; if (c <= 0 && ring <= 0) return 0;
  if (lit(0, 0, EDGE.NEAR) < 0.5) { x = 0; y = 0; hit = true; }
  let far = 1, keep = 1e9;
  if (hit) {
    let a = Math.log2(EDGE.NEAR), b = Math.log2(EDGE.FAR); for (let i = 0; i < EDGE.HALVES; i++) { const m = (a + b) / 2; if (lit(x, y, 2 ** m) < 0.5) a = m; else b = m; }
    const d = 2 ** (a + (b - a) * turn), w = edgeOf(d); keep = d * EDGE.KEEP; far = 0; for (let i = 0; i < EDGE.SOFT; i++) { const [u, v] = disc(i, EDGE.SOFT); far += lit(u * w, v * w, keep); } far /= EDGE.SOFT;
  }
  if (c >= 1) return far;                                         // (lit in the middle: no sharp edge here)
  let near = 0; const t = EDGE.ACROSS / 2048; for (let i = 0; i < EDGE.SHARP; i++) { const [u, v] = disc(i, EDGE.SHARP); near += lit(u * t, v * t, 0); if (hit) near += 1 - lit(u * t, v * t, keep); }
  return Math.min(far, Math.min(1, near / EDGE.SHARP));
}

const f = (v) => v.toFixed(5), AT = (uv, d) => `textureLod(shadowMap, vec3(shadowCoord.xy + ${uv}, shadowCoord.z - (${d}) * ${f(1 / EDGE.ALONG)}), 0.0)`;
export const PENUMBRA = `
			if ( frustumTest && shadowRadius < 0.0 ) {
				float kTurn = interleavedGradientNoise( gl_FragCoord.xy ), kPhi = kTurn * PI2, kC = ${AT('vec2(0.0)', '0.0')}, kRing = 0.0; vec2 kAt = vec2(0.0); bool kHit = false;
				for ( int i = 0; i < ${EDGE.RING}; i ++ ) { float a = kPhi + float( i ) * ${f(Math.PI * 2 / EDGE.RING)}; vec2 o = vec2( cos( a ), sin( a ) ) * ${f(edgeOf(EDGE.FAR) * 0.7 / EDGE.ACROSS)}; float l = ${AT('o', f(EDGE.NEAR))}; kRing += l; if ( l < 0.5 && ! kHit ) { kAt = o; kHit = true; } }
				if ( kC >= 0.999 && kRing >= ${f(EDGE.RING - 0.001)} ) shadow = 1.0;
				else if ( kC <= 0.001 && kRing <= 0.001 ) shadow = 0.0;
				else {
					if ( ${AT('vec2(0.0)', f(EDGE.NEAR))} < 0.5 ) { kAt = vec2( 0.0 ); kHit = true; }
					float kFar = 1.0, kKeep = 0.0, kNear = 0.0;
					if ( kHit ) {
						float a = ${f(Math.log2(EDGE.NEAR))}, b = ${f(Math.log2(EDGE.FAR))};
						for ( int i = 0; i < ${EDGE.HALVES}; i ++ ) { float m = ( a + b ) * 0.5; if ( ${AT('kAt', 'exp2( m )')} < 0.5 ) a = m; else b = m; }
						float d = exp2( mix( a, b, kTurn ) ), w = d * ${f(EDGE.SUN / EDGE.ACROSS)}; kKeep = d * ${f(EDGE.KEEP)}; kFar = 0.0;
						for ( int i = 0; i < ${EDGE.SOFT}; i ++ ) kFar += ${AT(`vogelDiskSample( i, ${EDGE.SOFT}, kPhi ) * w`, 'kKeep')};
						kFar *= ${f(1 / EDGE.SOFT)};
					}
					if ( kC >= 0.999 ) kNear = ${f(EDGE.SHARP)}; else for ( int i = 0; i < ${EDGE.SHARP}; i ++ ) { vec2 o = vogelDiskSample( i, ${EDGE.SHARP}, kPhi ) / shadowMapSize; kNear += ${AT('o', '0.0')}; if ( kHit ) kNear += 1.0 - ${AT('o', 'kKeep')}; }
					shadow = min( kFar, min( 1.0, kNear * ${f(1 / EDGE.SHARP)} ) );
				}
			} else`;
/** three's own shadow, with the soft one in front of it for a light that asks */
export function withPenumbra(chunk) {
  const i = chunk.indexOf('if ( frustumTest ) {'), g = chunk.lastIndexOf('float getShadow( sampler2DShadow', i); if (i < 0 || g < 0) throw new Error('three\'s shadows have changed');
  return chunk.slice(0, i) + PENUMBRA.trim() + ' ' + chunk.slice(i);
}
THREE.ShaderChunk.shadowmap_pars_fragment = withPenumbra(THREE.ShaderChunk.shadowmap_pars_fragment);
/** Whether the sun is asked for at all: not on the side turned away from it, where it adds nothing whatever the answer (half the walls in town). K_BACK: how far round light still counts (sss.js skin); lacquer has a second surface of its own */
export function facing(chunk) {
  const i = chunk.indexOf('directionalLightShadow = directionalLightShadows[ i ];'), ask = '( directLight.visible && receiveShadow )', j = chunk.indexOf(ask, i); if (i < 0 || j < 0) throw new Error('three\'s lights have changed');
  return `#ifndef K_BACK\n#ifdef USE_CLEARCOAT\n#define K_BACK - 1.1\n#else\n#define K_BACK 0.0\n#endif\n#endif\n` + chunk.slice(0, j) + '( directLight.visible && receiveShadow && dot( geometryNormal, directLight.direction ) > K_BACK )' + chunk.slice(j + ask.length);
}
THREE.ShaderChunk.lights_fragment_begin = facing(THREE.ShaderChunk.lights_fragment_begin);
/** For what is too fine to show a shadow's soft edge (blades of grass, leaves): one look at the map for each pixel, somewhere in the disc three would look at five spots of. Into its fragment shader */
export const oneLook = (chunk) => {
  const i = chunk.indexOf('if ( frustumTest ) {', chunk.indexOf('float getShadow( sampler2DShadow')), a = chunk.indexOf('shadow = (', i), b = chunk.indexOf(') * 0.2;', a); if (i < 0 || a < 0 || b < 0) throw new Error('three\'s shadows have changed');
  return chunk.slice(0, a) + 'shadow = texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) );' + chunk.slice(b + 8);
};
export const plainShadows = (frag) => frag.replace('#include <shadowmap_pars_fragment>', oneLook(THREE.ShaderChunk.shadowmap_pars_fragment.replace('shadowRadius < 0.0', 'false').replace(/shadowRadius \*/g, 'abs( shadowRadius ) *')));
