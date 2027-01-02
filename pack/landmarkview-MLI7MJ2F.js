import{b as p,d as A,e as b,g as F}from"./chunk-MCEE4CBR.js";import{i as k,k as S}from"./chunk-AHIIHMDP.js";import{$ as E,Ha as L,T as w,U as u,W as y}from"./chunk-TFZ23TOU.js";import"./chunk-WOT6VMZA.js";var g={last:.42,known:.66,air:.24},R=.0011;function G(r,v=.019){let t=new L({vertexColors:!0});return t.customProgramCacheKey=()=>"landmarks",t.onBeforeCompile=o=>{o.uniforms.kTown=b,o.uniforms.uGlow=r,o.uniforms.kBand={value:v};for(let i in k)o.uniforms["uSky"+i[0].toUpperCase()+i.slice(1)]=k[i];let[e,a]=[p.NEAR,p.DEEP].map(i=>i.toFixed(1));o.vertexShader=o.vertexShader.replace("#include <common>",`#include <common>
attribute vec3 aLit; attribute vec3 aOut; varying vec3 vLit; varying vec3 vFar, vSpot; uniform float kTown, uGlow;`).replace("#include <begin_vertex>",`
      vec3 transformed = position + (aLit.x < 0.0 && uGlow > 0.05 ? aOut : vec3(0.0)); vLit = aLit; vSpot = vec3(dot(position.xz, vec2(-normal.z, normal.x)), position.y, abs(normal.y));
      vec3 kO = transformed - cameraPosition; float kD = length(kO), kS = kD > ${e} ? ${e} + ${a} * (kD - ${e}) / (kD - ${e} + ${a}) : kD; vFar = kO; transformed = cameraPosition + kO * (kS / kD);`).replace("#include <project_vertex>",`#include <project_vertex>
      // (to the picture's depth: as the hills, behind the last houses of the town)
      ${F}`),o.fragmentShader=o.fragmentShader.replace("#include <common>",`#include <common>
varying vec3 vLit; varying vec3 vFar, vSpot; uniform float kBand, uGlow; uniform vec3 uSkyHor, uSkyMid, uSkyTop, uSkyHaze, uSkyGlow; uniform vec3 uSkyAir[9]; uniform float uSkyAirK; uniform vec3 uSkySunDir;
${S}
      float kDice(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }`).replace("#include <opaque_fragment>",`
      { float d = length(vFar), e = vFar.y / d; vec3 air = kSkyAt(max(e, 0.0), dot(vFar / d, uSkySunDir));

        vec3 kClear = mix(${g.last.toFixed(2)}, ${g.known.toFixed(2)}, vLit.z) * exp(-d / vec3(${p.CLEAR.map(i=>(i*g.air).toFixed(1)).join(", ")}));

        vec2 g = vSpot.xy / vec2(9.0, 8.0), fw = fwidth(g); float fine = 1.0 - smoothstep(0.35, 0.9, max(fw.x, fw.y)), side = 1.0 - step(0.6, vSpot.z), win = max(vLit.x, 0.0) * side;
        vec2 c = fract(g); float pane = smoothstep(0.0, 0.18, c.y) * (1.0 - smoothstep(0.62, 0.8, c.y)) * smoothstep(0.0, 0.12, c.x) * (1.0 - smoothstep(0.86, 0.98, c.x));
        outgoingLight *= 1.0 - 0.3 * step(0.05, win) * (mix(0.5, pane, fine) - 0.5);
        float lit = step(1.0 - win * 0.8, kDice(floor(g))); vec3 own = uGlow * (vec3(1.0, 0.74, 0.44) * mix(win * 0.11, lit * pane * 0.36, fine) + vLit.y * diffuseColor.rgb * vec3(1.0, 0.82, 0.55) * 0.7);
        if (vLit.x < 0.0) own = uGlow > 0.05 ? vec3(2.4, 0.05, 0.02) * min(1.0, uGlow) : own;
        outgoingLight = mix(air, outgoingLight, kClear) + own * (0.35 + 0.65 * kClear.g);
        outgoingLight = mix(outgoingLight, uSkyHaze, smoothstep(fogNear, fogFar, d) * (1.0 - smoothstep(-0.002, kBand, e)) * 0.94); }
      #include <opaque_fragment>`).replace("#include <fog_fragment>","")},t}function _(r,v){let t=new y,o=new Float32Array(r.pos.length+r.lamps.length*18),e=r.pos.slice(),a=r.nor.slice(),i=r.col.slice(),x=r.lit.slice(),h=r.idx.slice(),c=e.length/3;for(let[n,T,D,H]of r.lamps){let d=H*R;for(let[s,f,m]of[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]])o.set([s*d,f*d,m*d],e.length),e.push(n,T,D),a.push(s,f,m),i.push(.4,.4,.4),x.push(-1,0,1);for(let[s,f,m]of[[0,2,4],[2,1,4],[1,3,4],[3,0,4],[2,0,5],[1,2,5],[3,1,5],[0,3,5]])h.push(c+s,c+f,c+m);c+=6}for(let n=0;n<e.length;n+=3)e[n+1]-=A(Math.hypot(e[n],e[n+2]));t.setAttribute("position",new u(e,3)),t.setAttribute("normal",new u(a,3)),t.setAttribute("color",new u(i,3)),t.setAttribute("aLit",new u(x,3)),t.setAttribute("aOut",new w(o,3)),t.setIndex(h);let l=new E(t,G(v));return l.name="landmarks",l.frustumCulled=!1,l.castShadow=l.receiveShadow=!1,l}export{R as LAMP,g as VIEW,G as landmarkMaterial,_ as landmarksMesh};
