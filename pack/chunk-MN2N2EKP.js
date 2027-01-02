import{$ as m,Ea as w,F as k,O as u,Ra as S,U as f,ba as d}from"./chunk-TFZ23TOU.js";var n={thin:.004,whole:.045,first:.45,settle:150,melt:420,edge:.1,deep:.03,wet:.24,white:[.8,.84,.9],flakes:{low:260,medium:800,high:1700},box:22,fall:1.15,on:{none:0,twig:.6,swept:.08,car:.85,walk:.34,road:.5}},g=e=>({71:.4,73:.7,75:1,77:.35,85:.55,86:1})[e]||0,b=e=>{let a=Math.max(0,Math.min(1,((Number(e)||0)-n.thin)/(n.whole-n.thin)));return Math.sqrt(a)};var p={value:new k(0,0,0)},i=e=>e.toFixed(3),v=`uniform vec3 uSnow; uniform float uSnowOn; float kWhite = 0.0;
float kSnowH(vec2 i) { return fract(sin(dot(mod(i, 289.0), vec2(12.9898, 78.233))) * 43758.5453); }
float kSnowN(vec2 p) { vec2 i = floor(p), q = p - i; q *= q * (3.0 - 2.0 * q); return mix(mix(kSnowH(i), kSnowH(i + vec2(1.0, 0.0)), q.x), mix(kSnowH(i + vec2(0.0, 1.0)), kSnowH(i + vec2(1.0, 1.0)), q.x), q.y); }

float kSnowAt(vec2 p, float px) { float fine = 1.0 - smoothstep(0.008, 0.03, px); return kSnowN(mat2(0.8, 0.6, -0.6, 0.8) * p * 0.55) * 0.55 + kSnowN(mat2(0.28, 0.96, -0.96, 0.28) * p * 2.3 + 9.0) * 0.29 + kSnowN(mat2(0.98, 0.199, -0.199, 0.98) * p * 8.0 + 4.0) * 0.16 + (fine > 0.0 ? (kSnowN(p * 34.0) - 0.5) * 0.07 * fine : 0.0); }
`,h=(e,a,t)=>e==="twigs"?`if (uSnow.x > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${n.white.map(i).join(", ")}), uSnow.x * mix(0.16 + 0.5 * smoothstep(0.3, 0.9, (normal * mat3(viewMatrix)).y), ${i(n.on.twig)} * (0.55 + 0.45 * kSnowN(vFol.xy * 190.0)), step(0.5, max(vFol.z, 1.0 - uNearby))));
`:`if (uSnow.x > 0.0 && uSnowOn > 0.0) {
  vec3 kSw = cameraPosition - vViewPosition * mat3(viewMatrix); float kSu = (normal * mat3(viewMatrix)).y;
  if (kSu > 0.25) {
    float kSp = length(vViewPosition) * 0.0016, kSn = kSnowAt(kSw.xz, kSp), kKeep = uSnowOn;
    ${e==="road"?"{ float hw = mod(vGut.x, 100.0), lat = abs(vRd.x), bank = smoothstep(0.95, 0.35, hw - lat + (kSn - 0.5) * 0.7); kKeep = mix(kKeep * mix(0.75, 0.2, smoothstep(0.75, 0.3, abs(lat - 1.6))), 1.0, hw > 1.0 ? bank : 0.0); }":""}
    ${e==="walk"?"kKeep = mix(kKeep, 1.0, kLawn);":""}
    ${e==="ground"?`kKeep *= mix(mix(1.0, ${i(n.on.walk)}, kPaved), ${i(n.on.swept)}, kPoured);`:""}
    ${a?"kKeep *= smoothstep(0.3, 0.55, texture2D(uKAO, (kSw.xz + uKAOr.x) * uKAOr.y).r);":""}
    #ifdef K_WATER
      kKeep *= 1.0 - kW;
    #endif
    float kSl = uSnow.x * kKeep, kSf = smoothstep(0.42, 0.72, kSu + (kSn - 0.5) * 0.3), kWh = kWhite = smoothstep(kSn * 0.8, kSn * 0.8 + ${i(n.edge)}, kSl) * kSf;
    // what it has melted off is wet, darkest right beside it
    diffuseColor.rgb *= 1.0 - ${i(n.wet)} * smoothstep(kSn * 0.8 - 0.2, kSn * 0.8, kSl) * kSf * step(0.001, kSl) * (1.0 - kWh);
    vec3 kSc = vec3(${n.white.map(i).join(", ")}) * (0.9 + 0.14 * kSn);
    diffuseColor.rgb = mix(diffuseColor.rgb, kSc, kWh);

    float kSk = 1.0 - smoothstep(0.012, 0.05, kSp); if (kSk > 0.0) { vec3 kX = dFdx(-vViewPosition), kY = dFdy(-vViewPosition), kA = cross(kY, normal), kB = cross(normal, kX); float kD = dot(kX, kA), kH = (kWh + (kSn - 0.5) * 0.25 * kWh) * ${i(n.deep)} * kSk; if (abs(kD) > 1e-9) normal = normalize(abs(kD) * normal - clamp(sign(kD) * (dFdx(kH) * kA + dFdy(kH) * kB), -2.0 * abs(kD), 2.0 * abs(kD))); }${t?" roughnessFactor = mix(roughnessFactor, 0.92, kWh); metalnessFactor *= 1.0 - kWh;":""}
  }
}
`;function y(e,a=1){let t=e.fragmentShader,o=t.includes("#include <lights_physical_fragment>"),r=o?"#include <lights_physical_fragment>":"#include <lights_lambert_fragment>";if(!t.includes(r))return;let l=t.includes("varying vec3 vGut;")&&t.includes("varying vec2 vRd;")?"road":t.includes("float kPaved")?"ground":t.includes("float kLawn")?"walk":t.includes("uniform sampler2D uTwigs;")?"twigs":"thing";e.uniforms.uSnow=p,e.uniforms.uSnowOn={value:a},t=t.replace(r,h(l,l==="ground"&&t.includes("uniform sampler2D uKAO;"),o)+r),t=t.replace(" radiance *= kShine;"," radiance *= kShine * (1.0 - 0.9 * kWhite);").replace("clearcoatRadiance *= kShine;","clearcoatRadiance *= kShine * (1.0 - kWhite);").replace("kMuch = 1.0;","kMuch = 1.0 - 0.9 * kWhite;"),e.fragmentShader=t.replace("#include <common>",`#include <common>
`+v)}function A(e,a){let t=o=>{o&&o.userData.snow===void 0&&(o.userData.snow=a)};return e&&e.isMaterial?t(e):e&&e.traverse&&e.traverse(o=>{o.material&&(Array.isArray(o.material)?o.material:[o.material]).forEach(t)}),e}function E(e="high"){let a=n.flakes[e]||n.flakes.medium,t=new S,o=new Float32Array(a*4),r=5,l=()=>(r=r*16807%2147483647)/2147483647;for(let c=0;c<o.length;c++)o[c]=l();t.setAttribute("position",new f([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3)),t.setIndex([0,1,2,0,2,3]),t.setAttribute("aSeed",new d(o,4)),t.instanceCount=a;let s=new m(t,new w({transparent:!0,depthWrite:!1,uniforms:{uSnow:p,uCol:{value:new u}},vertexShader:`attribute vec4 aSeed; uniform vec3 uSnow; varying float vA; varying vec2 vQ;
      void main() {
        float B = ${n.box.toFixed(1)}, t = uSnow.z, v = ${n.fall.toFixed(2)} * (0.7 + 0.6 * aSeed.w);
        vec3 p = aSeed.xyz * B + vec3(0.55 * t, -v * t, 0.3 * t) + 0.35 * vec3(sin(t * 1.1 + aSeed.w * 40.0), 0.0, cos(t * 0.9 + aSeed.x * 40.0)); p = cameraPosition + mod(p - cameraPosition, B) - B * 0.5;
        vec4 e = viewMatrix * vec4(p, 1.0); float d = -e.z, r = max(0.013 + 0.015 * aSeed.w, d * 0.0016); e.xy += position.xy * r; vQ = position.xy;
        vA = (fract(aSeed.w * 7.3) < uSnow.y ? 1.0 : 0.0) * smoothstep(0.35, 1.0, d) * (1.0 - smoothstep(B * 0.34, B * 0.5, distance(p, cameraPosition)));
        gl_Position = vA > 0.0 ? projectionMatrix * e : vec4(2.0, 2.0, 2.0, 1.0);
      }`,fragmentShader:`uniform vec3 uCol; varying float vA; varying vec2 vQ; void main() { gl_FragColor = vec4(uCol, 0.95 * vA * smoothstep(1.0, 0.5, length(vQ)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`}));return s.frustumCulled=!1,s.renderOrder=12,s.name="snow",s.visible=!1,s}export{n as a,g as b,b as c,p as d,v as e,y as f,A as g,E as h};
