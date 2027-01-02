import{a as r,b as q,c as F,f as E}from"./chunk-W3DDHPAF.js";import{E as d,F as L}from"./chunk-TFZ23TOU.js";var a={ARM:.3,LEG:.4,DEEP:.012,WIDE:.027,SPAN:.085,FULL:1.5,MOST:1.25,DARK:46},s=e=>{let t=String(e);return/[.e]/.test(t)?t:t+".0"},T=`
float kTrain( float q, float m ) {
	float s = 0.58 * sin( q ) + 0.42 * sin( q * 0.618 + m );
	return sqrt( s * s + 0.02 ) - 0.95;
}
float kNear( float d, float far ) { float q = d / far; return exp( - q * q ); }
float kStep( float a, float b, float x ) { float t = clamp( ( x - a ) / ( b - a ), 0.0, 1.0 ); return t * t * ( 3.0 - 2.0 * t ); }
float kBent( float d, float c, float s, float bx, float bz, float seed ) {
	float b = sqrt( bx * bx + bz * bz );
	if ( b < 0.02 ) { return 0.0; }
	float side = ( c * bx + s * bz ) / b;
	float turn = ( c * bz - s * bx ) / b;
	float shut = b * kStep( -0.35, 0.75, side ) * kNear( d, ${s(a.SPAN)} );
	float open = b * kStep( 0.1, 0.9, 0.0 - side ) * kNear( d, ${s(a.SPAN*1.7)} );
	float q = d * ( 3.14159 / ${s(a.WIDE)} ) / ( 1.45 - 0.45 * side ) + 0.6 * sin( turn * 3.0 + seed * 2.1 );
	float pull = turn * 5.0 + d * 24.0 * turn + seed;
	return ${s(a.DEEP)} * shut * kTrain( q + 1.57, turn * 2.6 + seed ) + 0.004 * open * kTrain( pull, d * 30.0 );
}
float kStack( float y, float foot, float tall, float deep, float c, float s, float seed ) {
	float u = ( y - foot ) / tall;
	if ( u < 0.0 || u > 1.6 ) { return 0.0; }
	float on = kStep( 0.0, 0.18, u ) * ( 1.0 - kStep( 0.7, 1.6, u ) );
	float broken = 0.6 + 0.4 * sin( 1.6 * c + 2.0 * s + seed * 1.7 + u * 3.0 );
	return deep * on * broken * kTrain( u * tall * ( 3.14159 / 0.029 ) + 0.9 * sin( c * 1.9 + seed ) + 0.8 * sin( s * 2.1 - seed * 0.7 ), 2.2 * s + 1.7 * c + seed );
}
float kHeight( float i, float x, float y, float z, float tx, float tz, float lx, float lz ) {
	float r = max( 0.02, sqrt( x * x + z * z ) );
	float c = x / r;
	float s = z / r;
	float h = 0.0;
	if ( i < 2.5 ) {
		h = kBent( y + ${s(a.ARM)}, c, s, lx, lz, i ) + 0.9 * kBent( y + 0.015, c, s, tx, tz, i + 3.0 );
		h = h + 0.0046 * kTrain( 1.2 * s + 0.9 * c + y * 17.0 + i * 2.0, 1.4 * c - y * 9.0 + i );
	} else if ( i < 4.5 ) {
		h = kBent( y, c, s, tx, tz, i - 2.0 ) + kStack( y, -0.23, 0.085, 0.0058, c, s, i );
		h = h + 0.003 * kTrain( 1.2 * s + 0.9 * c + y * 17.0 + i * 2.0, 1.4 * c - y * 9.0 + i ) * kStep( -0.235, -0.2, y );
	} else if ( i < 5.5 ) {
		float b = sqrt( lx * lx + lz * lz );
		float low = kStep( 0.062, 0.09, y );
		float front = 0.5 + 0.5 * c;
		float belly = b * kStep( 0.0, 0.8, ( c * lx + s * lz ) / max( b, 0.01 ) ) * kNear( y - 0.19, 0.1 );
		h = low * 0.0085 * belly * kTrain( y * ( 3.14159 / 0.062 ) + 0.7 * sin( z * 13.0 + 0.6 ), z * 15.0 + 0.8 );
		h = h + kStack( y, 0.064, 0.085, 0.0052, c, s, 1.0 );
		float drop = 0.49 - y;
		float a = kNear( sqrt( drop * drop + ( z + 0.2 ) * ( z + 0.2 ) ), 0.19 );
		float e = kNear( sqrt( drop * drop + ( z - 0.2 ) * ( z - 0.2 ) ), 0.19 );
		h = h + low * 0.0068 * a * ( 0.4 + tx ) * kTrain( ( drop - ( z + 0.2 ) * ( 0.9 + 0.5 * front ) ) * 33.0 + 1.1, ( drop + z ) * 24.0 + c );
		h = h + low * 0.0068 * e * ( 0.4 + tz ) * kTrain( ( drop + ( z - 0.2 ) * ( 1.3 - 0.5 * front ) ) * 33.0 + 2.3, ( drop - z ) * 24.0 - c );
		h = h + low * 0.0052 * kNear( y - 0.25, 0.14 ) * kTrain( z * 13.0 + y * 9.0 * sin( 1.3 * c + 0.9 ) + 0.7, y * 17.0 + z * 6.0 + 2.0 * c );
	} else if ( i < 6.5 ) {
		h = 0.6 * kBent( y - 0.01, c, s, lx, lz, 2.0 );
	} else if ( i < 8.5 ) {
		h = kBent( y + ${s(a.LEG)}, c, s, lx, lz, i ) + 1.1 * kBent( y + 0.05, c, s, tx, tz, i + 1.0 );
		h = h + 0.0072 * kTrain( 1.1 * s - 0.9 * c + y * 13.0 + i * 2.6, 1.6 * s + y * 11.0 + i );
	} else if ( i < 10.5 ) {
		h = kBent( y, c, s, tx, tz, i - 2.0 ) + kStack( y, -0.345, 0.14, 0.0082, c, s, i );
		h = h + 0.0058 * kTrain( 1.1 * s - 0.9 * c + y * 13.0 + i * 2.6, 1.6 * s + y * 11.0 + i ) * kStep( -0.35, -0.3, y );
	} else if ( i < 12.5 ) {
		h = 0.0;
	} else if ( i < 13.5 ) {
		float flex = kNear( z - 0.062, 0.026 ) * kStep( 0.03, 0.05, y );
		h = 0.0016 * flex * kTrain( z * ( 3.14159 / 0.014 ) + x * x * 260.0, x * 30.0 );
	}
	return h;
}`,g=`
float kFine( float w, float size ) { return 1.0 - smoothstep( 0.3, 0.75, w / size ); }
float kLine( float d, float half_, float w ) { return 1.0 - smoothstep( half_, half_ + max( w, 0.0004 ), abs( d ) ); }
float kSpeck( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); vec4 n = fract( sin( vec4( 0.0, 1.0, 57.0, 58.0 ) + dot( i, vec2( 1.0, 57.0 ) ) ) * 43758.5453 ); return mix( mix( n.x, n.y, f.x ), mix( n.z, n.w, f.x ), f.y ); }
vec3 kWeave( float i, vec3 p, float w, vec3 col, inout float h ) {
	float r = max( 0.02, length( p.xz ) ), c = p.x / r, s = p.z / r, u = ( abs( c ) > abs( s ) ? asin( clamp( s, -1.0, 1.0 ) ) : acos( clamp( c, -1.0, 1.0 ) ) ) * r, lum = dot( col, vec3( 0.3, 0.6, 0.1 ) );
	if ( i > 5.5 && i < 10.5 ) {
		float out_ = i < 6.5 ? 1.0 : ( mod( i, 2.0 ) > 0.5 ? -1.0 : 1.0 ), y = p.y, pale = 0.0;
		if ( i > 6.5 && i < 8.5 ) pale = smoothstep( 0.1, 0.95, c ) * ( smoothstep( -0.02, -0.16, y ) * 0.75 + 0.25 ) + 0.3 * smoothstep( 0.4, 1.0, - c );
		else if ( i > 8.5 ) pale = smoothstep( 0.2, 0.95, c ) * exp( - y * y * 90.0 ) + 0.3 * smoothstep( 0.4, 1.0, abs( c ) ) * smoothstep( -0.34, -0.1, y );
		else pale = 0.5 * smoothstep( 0.3, 0.9, - c );
		vec2 slub = vec2( u * 420.0, y * 60.0 ); float grain = ( kSpeck( slub ) * 0.6 + kSpeck( vec2( u * 90.0 + y * 90.0, y * 260.0 - u * 260.0 ) ) * 0.4 - 0.5 ) * kFine( w, 0.005 );
		col *= 1.0 + 0.34 * grain; col = mix( col, col * 0.72 + vec3( 0.16, 0.18, 0.2 ) * ( 0.35 + lum ), pale * ( 0.55 + 0.5 * grain ) );
		if ( i > 6.5 ) {
			float e = c * r, on = step( 0.0, s * out_ ), seam = on * kLine( e, 0.0045, w ); h += 0.0011 * seam * ( 1.0 - 0.45 * kLine( e, 0.0008, w ) ); col *= 1.0 - 0.2 * on * ( kLine( abs( e ) - 0.0055, 0.001, w ) );
			float dash = smoothstep( 0.25, 0.35, abs( fract( y * 190.0 ) - 0.5 ) * 2.0 ), row = on * kLine( abs( e ) - 0.0032, 0.0005, w ) * dash, hem = i > 8.5 ? kLine( y + 0.357, 0.0005, w ) * smoothstep( 0.25, 0.35, abs( fract( u * 190.0 ) - 0.5 ) * 2.0 ) : 0.0;
			if ( i < 8.5 && c < 0.0 ) {
				vec2 q = vec2( p.z, y + 0.105 ); float foot = 0.062 - abs( q.x ) * 0.28, box_ = max( abs( q.x ) - 0.046, max( q.y - 0.06, - q.y - foot ) ); h += 0.0014 * ( 1.0 - smoothstep( -0.001, 0.0016, box_ ) ); row = max( row, kLine( box_ + 0.004, 0.0005, w ) ); col *= 1.0 - 0.25 * kLine( box_ - 0.001, 0.0012, w );
			}
			col = mix( col, vec3( 0.5, 0.3, 0.12 ), 0.75 * max( row, hem ) * kFine( w, 0.006 ) );
		}
	} else if ( i < 5.5 ) {
		float y = p.y, rib = i < 2.5 ? 0.0 : i < 4.5 ? 1.0 - smoothstep( -0.236, -0.232, y ) : ( 1.0 - smoothstep( 0.056, 0.061, y ) ), a = u / r;
		float fuzz = ( kSpeck( vec2( u, y ) * 320.0 ) * 0.55 + kSpeck( vec2( u + y, y - u ) * 120.0 ) * 0.45 - 0.5 ); col *= 1.0 + 0.2 * fuzz * kFine( w, 0.006 ); h += 0.0006 * fuzz * kFine( w * 2.0, 0.006 ) * ( 1.0 - rib );
		float n = i < 4.5 ? 30.0 : 92.0, wave = sin( a * n ); h += rib * 0.0009 * wave * kFine( w * 2.0, 6.2832 * r / n ); col *= 1.0 + rib * ( 0.13 * wave * kFine( w, 6.2832 * r / n ) - 0.07 );
		float seam = i < 2.5 ? 0.0 : i < 4.5 ? kLine( y + 0.234, 0.001, w ) : max( kLine( y - 0.0615, 0.001, w ), kLine( c * r + 0.004, 0.0012, w ) * step( y, 0.4 ) ); h -= 0.0012 * seam; col *= 1.0 - 0.28 * seam;
	} else if ( i < 11.5 ) {
		float a = atan( p.z, p.x ), wave = sin( a * 52.0 ), f = kFine( w, 6.2832 * r / 52.0 ); h += 0.0016 * wave * kFine( w * 2.0, 6.2832 * r / 52.0 ); col *= 1.0 + 0.16 * wave * f + 0.14 * ( kSpeck( vec2( a * 52.0, p.y * 420.0 ) ) - 0.5 ) * kFine( w, 0.004 );
	} else if ( i < 12.5 ) {
		float a = abs( fract( atan( p.z, p.x ) * 0.95493 ) - 0.5 ), d = ( 0.5 - a ) * r * 1.0472, on = step( 0.05, p.y ); h -= 0.001 * on * kLine( d, 0.0008, w ); col *= 1.0 - 0.2 * on * kLine( d, 0.0008, w ) - 0.12 * on * kLine( d - 0.004, 0.0005, w ) * kFine( w, 0.006 );
	} else {
		float toe = p.z - 0.083 + p.x * p.x * 9.0, heel = p.z + 0.058 - ( p.y - 0.05 ) * 0.35, side = p.y - 0.056 - p.z * 0.1, seam = max( max( kLine( toe, 0.0012, w ), kLine( heel, 0.0012, w ) ), kLine( side, 0.001, w ) * step( heel * toe, 0.0 ) );
		float row = max( kLine( toe + 0.0035, 0.0005, w ), kLine( heel - 0.0035, 0.0005, w ) ); h -= 0.0011 * seam; col *= 1.0 - 0.3 * seam - 0.16 * row * kFine( w, 0.006 ); col *= 1.0 + 0.1 * ( kSpeck( p.zy * 260.0 + p.x * 90.0 ) - 0.5 ) * kFine( w, 0.005 ); col *= 1.0 - 0.1 * smoothstep( 0.05, 0.028, p.y );
	}
	return col;
}`;function _(e,t){E(e),e.uniforms.uBends=t,e.fragmentShader=`uniform vec4 uBends[ ${q} ];
varying vec4 vCloth;
${T}
${g}
`+e.fragmentShader.replace("#include <map_fragment>",`
	float kPiece = floor( vCloth.x + 0.5 ); vec2 kSlope = vec2( 0.0 );
	if ( kPiece < 0.5 ) {
#include <map_fragment>
	} else if ( kPiece < ${s(r.PLAIN-1)} ) {
		vec3 kP = vCloth.yzw, kPx = dFdx( kP ), kPy = dFdy( kP ); float kW = sqrt( max( dot( kPx, kPx ), dot( kPy, kPy ) ) ), kOn = 1.0 - smoothstep( 0.3, 0.8, kW / ${s(a.WIDE)} );
		if ( kOn > 0.0 ) {
			vec4 kB = uBends[ int( kPiece ) ];
			float kH = kHeight( kPiece, kP.x, kP.y, kP.z, kB.x, kB.y, kB.z, kB.w );
			float kF = 0.0; diffuseColor.rgb = kWeave( kPiece, kP, kW, diffuseColor.rgb, kF ); kSlope = vec2( dFdx( kH + kF ), dFdy( kH + kF ) );
			diffuseColor.rgb *= mix( 1.0, exp( kH * ${s(a.DARK)} ), kOn ); kSlope *= kOn;
		}
	}`).replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
	if ( kPiece > 0.5 ) {
		vec3 kSx = dFdx( - vViewPosition ), kSy = dFdy( - vViewPosition ), kR1 = cross( kSy, normal ), kR2 = cross( normal, kSx ); float kDet = dot( kSx, kR1 );
		vec3 kG = sign( kDet ) * ( kSlope.x * kR1 + kSlope.y * kR2 ); float kL = length( kG ), kMost = 1.5 * abs( kDet ); if ( kL > kMost ) kG *= kMost / kL;
		normal = normalize( abs( kDet ) * normal - kG );
	}`)}var B=new d,M=new d,n=new L;function i(e,t,p=0){n.set(0,t?1:-1,0),t?n.applyQuaternion(M.copy(e).invert()):n.applyQuaternion(e);let x=Math.acos(Math.max(-1,Math.min(1,t?n.y:-n.y))),c=Math.hypot(n.x,n.z),l=c>1e-5?Math.min(a.MOST,Math.max(0,x-p)/a.FULL)/c:0;return[n.x*l,n.z*l]}function H(e,{torso:t,legs:p,arms:x}){let c=e.value,l=(o,f,k)=>c[o].set(f[0],f[1],k[0],k[1]),y=[0,0],h=B,u=[0,0],m=[0,0],w=[0,0];for(let o=0;o<2;o++){let f=x[o],k=f.userData.elbow.quaternion;l(r.arm+o,i(f.quaternion,!0,.4),i(k,!1)),l(r.fore+o,i(k,!0),y);let z=i(f.quaternion,!1,.3);w[o]=Math.hypot(z[0],z[1]);let{hip:b,knee:v}=p[o];h.copy(t.quaternion).invert().multiply(b.quaternion);let S=i(h,!1,.15),P=i(b.quaternion,!1,.15);u[0]+=S[0]/2,u[1]+=S[1]/2,m[0]+=P[0]/2,m[1]+=P[1]/2,l(r.thigh+o,i(h,!0,.15),i(v.quaternion,!1)),l(r.shin+o,i(v.quaternion,!0),y)}l(r.torso,w,u),l(r.seat,y,m)}F.kit={clothInto:_,drape:H};export{a,T as b,_ as c,i as d,H as e};
