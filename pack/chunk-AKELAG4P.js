import{I as C,Mb as E}from"./chunk-JOUQZ4IE.js";import{g as dt,sb as Mt}from"./chunk-BTB3ZKSZ.js";import{Fa as mt,T as ht,Ua as st}from"./chunk-TFZ23TOU.js";var D=24,J=1.5,_=1.9,Y=3,P={w:2.7,d:5.2,line:.1},it=["lawn","lot","court"],ot=.8,wt=(o,r)=>{let n=Math.imul(o+911,374761393)^Math.imul(r+577,668265263);return n=Math.imul(n^n>>>13,1274126177),((n^n>>>16)>>>0)/4294967296};function kt({size:o,trees:r=[],buildings:n=[],spots:s=[],roads:f=[]}){let m=Math.ceil((o+6)/D),i=new Map,a=(p,w)=>`${Math.floor(p/D)}:${Math.floor(w/D)}`;for(let p of r)i.set(a(p.x,p.z),(i.get(a(p.x,p.z))||0)+1);let h=[...s.map(({bounds:p})=>p),...ct(f,C)],d=[];for(let p=-m;p<m;p++)for(let w=-m;w<m;w++){let z=p*D,I=w*D,A=z+D,c=I+D,S=i.get(`${p}:${w}`)||0,H=wt(p,w),U=t=>t[0]<A&&t[1]>z&&t[2]<c&&t[3]>I,T=!h.some(U),y=n.some(t=>U([t.x-t.sx/2-12,t.x+t.sx/2+12,t.z-t.sz/2-12,t.z+t.sz/2+12])),W=S?H<.72?"lawn":"court":T&&y&&H<.6?"lot":H<.8?"lawn":"court";d.push({i:p,j:w,x0:z,z0:I,x1:A,z1:c,kind:W,trees:S})}return d}function ct(o,r){let n=[];for(let s of o)for(let f=1;f<s.pts.length;f++){let m=s.pts[f-1],i=s.pts[f],a=s.hw+r;n.push([Math.min(m.x,i.x)-a,Math.max(m.x,i.x)+a,Math.min(m.z,i.z)-a,Math.max(m.z,i.z)+a])}return n}var et=8;function At(o,r){let n=[];for(let[s,f,m,i]of ct(r,C))for(let a of o){let h=a.x-a.sx/2,d=a.x+a.sx/2,p=a.z-a.sz/2,w=a.z+a.sz/2;if(f-s>i-m){if(h<s||d>f)continue;p>=i&&p-i<et&&n.push([h-_,d+_,i,p]),w<=m&&m-w<et&&n.push([h-_,d+_,w,m])}else{if(p<m||w>i)continue;h>=f&&h-f<et&&n.push([f,h,p-_,w+_]),d<=s&&s-d<et&&n.push([d,s,p-_,w+_])}}return n}function Ft({size:o,roads:r=[],buildings:n=[],spots:s=[],pockets:f=[],trees:m=[]},{cell:i=.5}={}){let a=kt({size:o,trees:m,buildings:n,spots:[...s,...f],roads:r}),h=Math.ceil((o+6)*2/i/4)*4,d=h*i/2,p=new Uint8Array(h*h*4),w=new Uint32Array(p.buffer),z=(c,S,H,U,T)=>{let y=(c+d)/i,W=(S+d)/i,t=(H+d)/i,e=(U+d)/i,x=Math.max(0,Math.ceil(y)),g=Math.min(h,Math.floor(W)),k=T<0?0:255<<T*8;for(let $=Math.max(0,Math.floor(t));$<Math.min(h,Math.ceil(e));$++){let V=Math.min($+1,e)-Math.max($,t),O=V===1&&g>x;O&&w.fill(k,$*h+x,$*h+g);for(let R=Math.max(0,Math.floor(y));R<Math.min(h,Math.ceil(W));R++){if(O&&R===x){R=g-1;continue}let L=V*(Math.min(R+1,W)-Math.max(R,y)),q=($*h+R)*4;for(let u=0;u<3;u++)p[q+u]=Math.round(p[q+u]*(1-L)+(u===T?255*L:0))}}},I=new Map(a.map(c=>[`${c.i}:${c.j}`,c]));for(let c of a){let S=(H,U)=>{let T=I.get(`${c.i+H}:${c.j+U}`);return c.kind==="lot"&&T&&T.kind==="lot"?0:J/2};z(c.x0+S(-1,0),c.x1-S(1,0),c.z0+S(0,-1),c.z1-S(0,1),it.indexOf(c.kind))}for(let c of n)z(c.x-c.sx/2-_,c.x+c.sx/2+_,c.z-c.sz/2-_,c.z+c.sz/2+_,-1);for(let c of At(n,r))z(...c,-1);for(let{bounds:c}of s)z(c[0]-Y,c[1]+Y,c[2]-Y,c[3]+Y,-1);for(let{bounds:c}of f)z(c[0]-.6,c[1]+.6,c[2]-.6,c[3]+.6,-1);for(let c of ct(r,C))z(...c,-1);let A={px:p,n:h,half:d,cell:i,parcels:a,bare:(...c)=>z(...c,-1)};for(let c of m)zt(A,c.x,c.z)!=="lawn"&&z(c.x-ot,c.x+ot,c.z-ot,c.z+ot,0);return A}var K=10;function yt(o){if(o.groundTiles)return o.groundTiles;let r=Math.ceil(o.size/K),n=new Uint8Array(4*r*r);for(let s=-r;s<r;s++)for(let f=-r;f<r;f++){let m=s*K,i=f*K,a=o.spotAt(m+K/2,i+K/2)?1:0;if(!o.levelIn||!o.levelIn(m,i,m+K,i+K)){for(let h=0;h<=K&&a<2;h+=.5)for(let d=0;d<=K;d+=.5)if(Math.abs(o.height(m+h,i+d,!0))>1e-4){a=2;break}}n[(f+r)*2*r+s+r]=a}return o.groundTiles={N:r,at:(s,f)=>n[(f+r)*2*r+s+r]}}function Kt(o,r){if(o.cleared)return o;o.cleared=!0;let n=yt(r),s=it.indexOf("lawn");for(let f=0;f<o.n;f++)for(let m=0;m<o.n;m++){let i=(f*o.n+m)*4;if(!o.px[i+s])continue;let a=Math.floor(((m+.5)*o.cell-o.half)/K),h=Math.floor(((f+.5)*o.cell-o.half)/K);a>=-n.N&&a<n.N&&h>=-n.N&&h<n.N&&n.at(a,h)&&(o.px[i+s]=0)}return Rt(o)}var Et=1.5;function Rt(o){let{n:r,px:n,cell:s}=o,f=(Et/s-.05)*255,m=new Uint32Array(n.buffer,n.byteOffset,r*r),i=[-1,-1,-1],a=[0,0,0];for(let[h,d]of[[1,r],[r,1]])for(let p=0;p<r;p++){let w=0;for(let z=0,I=p*d;z<=r;z++,I+=h)if(!(z<r&&!w&&!m[I]))for(let A=0;A<3;A++){let c=z<r?n[I*4+A]:0;if(c)i[A]<0&&(i[A]=z,a[A]=0,w++),a[A]+=c;else if(i[A]>=0){if(a[A]<f)for(let S=i[A];S<z;S++)n[(p*d+S*h)*4+A]=0;i[A]=-1,w--}}}return o}function zt(o,r,n){let s=Math.floor((r+o.half)/o.cell),f=Math.floor((n+o.half)/o.cell);if(s<0||f<0||s>=o.n||f>=o.n)return"slab";let m=(f*o.n+s)*4;for(let i=0;i<3;i++)if(o.px[m+i]>127)return it[i];return"slab"}var ft=Math.floor((D-2)/P.w),vt=(D-ft*P.w)/2;function Dt(o){let r=[];for(let n of o.parcels)if(n.kind==="lot")for(let s of[0,1])for(let f=0;f<ft;f++){let m=n.x0+vt+(f+.5)*P.w,i=s?n.z1-J/2-P.d/2:n.z0+J/2+P.d/2,a=!0;for(let h of[-1,0,1])for(let d of[-1,0,1])zt(o,m+h*(P.w/2-.15),i+d*(P.d/2-.4))!=="lot"&&(a=!1);a&&r.push({x:m,z:i,dx:0,dz:s?1:-1,parcel:`${n.i}:${n.j}`,k:f,r:wt(n.i*31+f,n.j*17+s)})}return r}var F=o=>Number.isInteger(o)?o+".0":String(o),Ht=dt+`
float kLawn = 0.0;
uniform sampler2D uLots; uniform vec2 uLotsR;
vec3 kLots(vec3 wp, float dist) {
  vec2 p = wp.xz, uv = (p + uLotsR.x) * uLotsR.y;
  vec3 k = texture2D(uLots, uv).rgb;
  vec2 px = fwidth(p); float fine = sqrt(px.x * px.y) + 0.0005, w = clamp(px.x + px.y, 0.02, 0.5), near = 1.0 - smoothstep(18.0, 80.0, dist), mid = 1.0 - smoothstep(60.0, 220.0, dist);
  vec3 on = smoothstep(vec3(0.5 - w), vec3(0.5 + w), k); kLawn = on.r;
  float big = kN(p * 0.07 + 3.1), m = kN(p * 0.6), g = on.r < 1.0 ? kGrit(p, 55.0, fine) : 0.5;

  vec3 c = vec3(0.0); float rest = 1.0 - on.r - on.g - on.b;
  if (rest > 0.0) {
    vec2 q = abs(fract(p / 1.5) - 0.5);
    vec3 s = vec3(0.40, 0.387, 0.362) * (0.9 + 0.1 * m + 0.08 * big);
    s *= 1.0 + mid * (0.08 * (kH(floor(p / 1.5)) - 0.5) + near * 0.1 * (g - 0.5));
    s *= 1.0 - mid * 0.3 * smoothstep(0.488 - w * 0.6, 0.5, max(q.x, q.y)) / (1.0 + w * 14.0);
    c += s * rest;
  }
  if (on.r > 0.0) {
    vec3 s = mix(vec3(0.115, 0.215, 0.050), vec3(0.165, 0.265, 0.070), 0.55 * m + 0.45 * big);
    s *= 1.0 + 0.09 * smoothstep(-0.2, 0.2, sin(p.x * 2.618)) * mid;
    s = mix(s, vec3(0.26, 0.25, 0.10), 0.45 * smoothstep(0.5, 0.85, 0.7 * big + 0.3 * m));
    if (near > 0.0) {
      float bare = smoothstep(0.62, 0.84, 0.6 * (1.0 - big) + 0.4 * m); s = mix(s, vec3(0.27, 0.2, 0.125), 0.8 * bare * near);
      s *= kSplat(vec4(1.0 - 0.85 * bare, 0.75 * bare, 0.4 * bare, 0.0), p, near); kRelief *= on.r;
    }
    c += s * on.r;
  }
  if (on.g > 0.0) {
    vec3 s = vec3(0.125, 0.125, 0.132) * (0.85 + 0.35 * kN(p * 0.9 + 4.0) + near * 0.35 * (g - 0.5));
    s *= 1.0 - 0.22 * smoothstep(0.6, 0.75, kN(p * 0.13 + 21.0));
    vec2 pc = mod(p, ${F(D)});
    float zz = min(pc.y, ${F(D)} - pc.y), bx = (pc.x - ${F(vt)}) / ${F(P.w)};
    float ln = abs(bx - floor(bx + 0.5)) * ${F(P.w)}, row = step(${F(J/2)}, zz) * step(zz, ${F(J/2+P.d)}) * step(-0.05, bx) * step(bx, ${F(ft+.05)});
    float pw = max(w, 0.02), pt = row * (1.0 - smoothstep(${F(P.line/2)}, ${F(P.line/2)} + pw, ln)) * min(1.0, ${F(P.line)} / pw);
    c += mix(s, vec3(0.62, 0.61, 0.57), pt * (0.55 + 0.35 * m)) * on.g;
  }
  if (on.b > 0.0) {
    vec3 s = vec3(0.285, 0.165, 0.122) * (0.88 + 0.2 * big + 0.1 * m);
    if (near > 0.0) {
      vec2 bp = p / 0.32, bc = floor(bp), bf = fract(bp); if (mod(bc.x + bc.y, 2.0) > 0.5) bf = bf.yx;
      float mo = max(smoothstep(0.46, 0.5, abs(bf.x - 0.5)), smoothstep(0.42, 0.5, abs(fract(bf.y * 2.0) - 0.5)));
      s *= 1.0 + near * (0.34 * (kH(bc * 2.0 + floor(bf.y * 2.0)) - 0.5) - 0.42 * mo);
    }
    c += s * (1.0 - (1.0 - near) * 0.06) * on.b;
  }
  float t = max(k.r, max(k.g, k.b));

  float curb = smoothstep(0.24, 0.30, t) * (1.0 - smoothstep(0.46, 0.5, t)) * mid;
  return mix(c, vec3(0.60, 0.585, 0.55) * (0.92 + 0.1 * m), curb);
}
`;var Q={w:14,d:10.6,line:.07,key:[4.9,5.8],arc:6.6,ring:1.35},nt={w:10.4,d:7},St=(o,r,n,s,f)=>{let m=r===0||r===3?1:-1,i=m*(Mt(o.id,n)-n/2),a=f+1.35,h=n/2-f-.3;if(Math.abs(s-i)>=a)return s;let d=[i-a,i+a].filter(p=>Math.abs(p)<=h).sort((p,w)=>Math.abs(p-s)-Math.abs(w-s));return d.length?d[0]:null},at={hoop:.6,play:.13,grow:.27,picnic:.55,seats:.74,dumpster:.8},Tt=new Set(["-7:2","-6:0","-6:2","-5:4","-3:2","-2:-1","-2:0","-2:1","0:1","7:-7","7:-5","7:-1"]),$t=1.1,Lt=.3,bt=.8,X=(o,r,n)=>{let s=Math.imul(o+419,374761393)^Math.imul(r+263,668265263)^Math.imul(n+71,2147483629);return s=Math.imul(s^s>>>13,1274126177),((s^s>>>16)>>>0)/4294967296};function Bt({parcels:o=[],buildings:r=[],roads:n=[],spots:s=[],pockets:f=[],trees:m=[],keep:i=[],size:a=250,ok:h=null}={}){let d=[],p=[];for(let t of n)for(let e=1;e<t.pts.length;e++){let x=t.pts[e-1],g=t.pts[e],k=t.hw+C+bt;p.push([Math.min(x.x,g.x)-k,Math.max(x.x,g.x)+k,Math.min(x.z,g.z)-k,Math.max(x.z,g.z)+k])}let w=({bounds:t},e)=>[t[0]-e,t[1]+e,t[2]-e,t[3]+e],z=(t,e)=>[t.x-t.sx/2-e,t.x+t.sx/2+e,t.z-t.sz/2-e,t.z+t.sz/2+e],I=[...p,...s.map(t=>w(t,Y+bt)),...f.map(t=>w(t,2.5))],A=r.map(t=>z(t,_+.3)),c=(t,e)=>t[0]<e[1]&&t[1]>e[0]&&t[2]<e[3]&&t[3]>e[2],S=[...m.map(t=>({x:t.x,z:t.z,r:$t})),...i],H=(t,e)=>Math.hypot(Math.max(t[0]-e.x,0,e.x-t[1]),Math.max(t[2]-e.z,0,e.z-t[3]))>=e.r,U=(t,e)=>e.filter(x=>c(t,x)),T=(t,e,x,g)=>[t-x/2,t+x/2,e-g/2,e+g/2],y=(t,e,x,g,k,$={})=>d.push({t,x:e,z:x,yaw:g*Math.PI/2,k,back:`${W}`,...$}),W="";for(let t of o){if(W=`${t.i}:${t.j}`,!t.wants&&(t.kind==="lot"||Tt.has(W)))continue;let e=[t.x0+1.1,t.x1-1.1,t.z0+1.1,t.z1-1.1];if(e[0]<-a+5||e[1]>a-5||e[2]<-a+5||e[3]>a-5)continue;let x=u=>X(t.i,t.j,u),g=x(1),k=t.wants||[t.kind==="court"?g<at.hoop?"hoop":g<.85?"seats":"":["play","grow","picnic","seats"].find(u=>g<at[u])||""];if(!k[0])continue;let $=[...U(e,I),...U(e,A)],V=S.filter(u=>u.x>t.x0-3&&u.x<t.x1+3&&u.z>t.z0-3&&u.z<t.z1+3),O=[],R=u=>u[0]>=e[0]&&u[1]<=e[1]&&u[2]>=e[2]&&u[3]<=e[3]&&!$.some(l=>c(u,l))&&!O.some(l=>c(u,l))&&V.every(l=>H(u,l))&&(!h||[[u[0],u[2]],[u[1],u[2]],[u[0],u[3]],[u[1],u[3]],[(u[0]+u[1])/2,(u[2]+u[3])/2]].every(l=>h(...l))),L=(u,l,M,v=8,b=2)=>{if(t.tries&&(v=t.tries),t.at&&M===2){let{x:N,z:G,turn:B}=t.at,j=B%2?T(N,G,l,u):T(N,G,u,l);if(R(j))return O.push([j[0]-.9,j[1]+.9,j[2]-.9,j[3]+.9]),t.at}for(let N=0;N<v;N++)for(let G=0;G<b;G++){let B=(Math.floor(x(M+50)*4)+G)%4,[j,rt]=B%2?[l,u]:[u,l],ut=e[1]-e[0]-j,lt=e[3]-e[2]-rt;if(ut<0||lt<0)continue;let pt=e[0]+j/2+ut*x(M+N*2),xt=e[2]+rt/2+lt*x(M+N*2+1),Z=T(pt,xt,j,rt);if(R(Z))return O.push([Z[0]-.9,Z[1]+.9,Z[2]-.9,Z[3]+.9]),{x:pt,z:xt,turn:B}}return null},q=(u,l,M)=>{let v=Math.cos(u.turn*Math.PI/2),b=Math.sin(u.turn*Math.PI/2);return[u.x+l*v+M*b,u.z-l*b+M*v]};for(let u of k)if(u==="hoop"){let l=L(Q.w,Q.d,2,14);if(l){y("court",l.x,l.z,l.turn,x(3),{w:Q.w,d:Q.d}),y("hoop",...q(l,0,.35-Q.d/2),l.turn,x(4));let M=L(E.bench.w,E.bench.d,70);M&&y("bench",M.x,M.z,M.turn,x(5))}}else if(u==="play"){let l=L(nt.w,nt.d,2,14);if(l){y("chips",l.x,l.z,l.turn,x(3),{w:nt.w,d:nt.d}),y("swings",...q(l,-2.75,0),l.turn,x(4)),y("slide",...q(l,3,0),l.turn,x(5));for(let M of[0,1]){let v=L(E.bench.w,E.bench.d,70+M*20);v&&y("bench",v.x,v.z,v.turn,x(6+M))}}}else if(u==="grow"){let l=g<.2?3:2,M=L(2*E.grow.w+1.4,l*(E.grow.d+1.2)+2.4,2,14);if(!M)continue;let v=l*(E.grow.d+1.2)+2.4;for(let b=0;b<l;b++)for(let N of[-1,1])y("grow",...q(M,N*(E.grow.w/2+.7),(b+.5)*(E.grow.d+1.2)+2.4-v/2),M.turn,x(10+b*2+(N>0?1:0)));y("shed",...q(M,x(7)<.5?-1.2:1.2,E.shed.d/2-v/2),M.turn,x(8))}else if(u==="picnic")for(let l=0,M=2+Math.floor(x(6)*2.9);l<M;l++){let v=L(E.picnic.w+1,E.picnic.d+1,100+l*20);v&&y("picnic",v.x,v.z,v.turn,x(20+l))}else for(let l=0;l<3;l++){let M=Math.floor(x(30+l)*4),[v,b]=M%2?[E.bench.d,E.bench.w]:[E.bench.w,E.bench.d],N=.12+.76*x(40+l),G=M===1?e[1]-v/2:M===3?e[0]+v/2:e[0]+N*(e[1]-e[0]),B=M===0?e[3]-b/2:M===2?e[2]+b/2:e[2]+N*(e[3]-e[2]),j=T(G,B,v,b);R(j)&&(O.push(j),y(x(45+l)<.7?"bench":"planter",G,B,M,x(50+l)))}}return r.forEach((t,e)=>{if(W=`b${t.id??e}`,t.kind==="shop"||X(e,5,9)>=at.dumpster)return;let x=E.dumpster;for(let g=0;g<4;g++){let k=(Math.floor(X(e,6,9)*4)+g)%4,$=k%2?t.sz:t.sx,V=St(t,k,$,(X(e,7,g)-.5)*($-x.w-2),x.w/2);if($<x.w+3||V===null)continue;let O=x.d/2+Lt,R=k===1?t.x+t.sx/2+O:k===3?t.x-t.sx/2-O:t.x+V,L=k===0?t.z+t.sz/2+O:k===2?t.z-t.sz/2-O:t.z+V,[q,u]=k%2?[x.d,x.w]:[x.w,x.d],l=T(R,L,q,u);if(Math.abs(R)>a-6||Math.abs(L)>a-6)continue;let M=[[0,1],[1,0],[0,-1],[-1,0]][k],v=T(R+M[0]*4,L+M[1]*4,k%2?9:3,k%2?3:9);if(!(p.some(b=>c(v,b))||I.some(b=>c(l,b))||r.some(b=>c(b===t?l:v,z(b,0)))||!S.every(b=>H(l,b))||d.some(b=>Math.abs(b.x-R)<5&&Math.abs(b.z-L)<5))){y("dumpster",R,L,k,X(e,8,9));break}}}),d}var gt={chrome:[.14,1,0],steel:[.3,.9,.12],track:[.34,.9,.14],aluminum:[.34,.85,0],silver:[.36,.45,0],galvanized:[.55,.4,.12],iron:[.56,0,.12],paint:[.42,0,.12],oldpaint:[.56,0,.14],carpaint:[.42,0,0],enamel:[.36,0,0],plastic:[.5,0,0],hardplastic:[.38,0,0],rubber:[.9,0,0],urethane:[.36,0,0],glass:[.08,0,0],lens:[.18,0,0],wood:[.8,0,.08],oldwood:[.92,0,0],ply:[.6,0,.1],lacquer:[.4,0,0],stone:[.88,0,0],soil:[.97,0,0],leaf:[.72,0,0],cloth:[.92,0,0],denim:[.9,0,0],knit:[.96,0,0],nylon:[.58,0,0],leather:[.62,0,0],skin:[.56,0,0],griptape:[.97,0,0]},tt={NEAR:[7,15],SIZE:[9,6,9],LEAST:.1,FLAT:.4};function Zt(o,r={},n=!0){let s=gt[o];if(!s)throw new Error("no such matter: "+o);return _t(new mt({roughness:s[0],metalness:s[1],...r}),n?s[2]:0)}function _t(o,r){let n=Math.round(Math.max(0,r)*100);return o.roughness=o.roughness%2+2*n,o}function Jt(o){return o.defines={...o.defines,KPARTS:""},o}function Qt(o,r){let n=o.attributes.position.count,s=new Uint8Array(n*2);for(let f=0;f<n;f++)Nt(s,f,r(f));return o.setAttribute("aMatter",new ht(s,2,!0)),o}function Nt(o,r,n){let s=n&&gt[n];o[r*2]=s?Math.round(s[0]*255):0,o[r*2+1]=s?Math.round(s[1]*255):0}function Xt(o){let r=NaN,n=0,s=0,f=null,m=o.map(i=>i[0]+i[1]+i[2]);return(i,a,h)=>{if(i===r&&a===n&&h===s)return f;r=i,n=a,s=h,f=null;let d=i+a+h;for(let p=0;p<o.length;p++){let w=o[p],z=d/m[p];if(z>.5&&z<1.6&&Math.abs(i-w[0]*z)+Math.abs(a-w[1]*z)+Math.abs(h-w[2]*z)<.012*d){f=w[3];break}}return f}}var Pt=`float kSmear(vec3 p) { vec3 q = p * vec3(${tt.SIZE.map(o=>o.toFixed(1)).join(", ")}); return sin(q.x + 2.3 * sin(q.y * 1.7 + q.z)) * sin(q.z * 1.3 + 1.9 * sin(q.x * 0.9 + q.y * 2.1)); }`;function It(o){return{uv_pars_vertex:o.uv_pars_vertex+`
#ifdef KPARTS
	attribute vec2 aMatter;
	varying vec2 vMatter;
#endif
`,uv_vertex:o.uv_vertex+`
#ifdef KPARTS
	vMatter = aMatter;
#endif
`,uv_pars_fragment:o.uv_pars_fragment+`
#ifdef KPARTS
	varying vec2 vMatter;
#endif
`,roughnessmap_pars_fragment:o.roughnessmap_pars_fragment+`
${Pt}
`,roughnessmap_fragment:o.roughnessmap_fragment+`
	float kWorn = floor( roughness * 0.5 ); roughnessFactor -= 2.0 * kWorn;
#ifdef KPARTS
	if ( vMatter.x > 0.002 ) roughnessFactor = vMatter.x;
#endif
	if ( kWorn > 0.0 ) {
		float kOff = length( vViewPosition );
		if ( kOff < ${tt.NEAR[1].toFixed(1)} ) roughnessFactor = clamp( roughnessFactor + 0.01 * kWorn * ( 1.0 - smoothstep( ${tt.NEAR.map(r=>r.toFixed(1)).join(", ")}, kOff ) ) * kSmear( ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xyz + cameraPosition ), ${tt.LEAST.toFixed(2)}, 1.0 );
	}
`,metalnessmap_fragment:o.metalnessmap_fragment+`
#ifdef KPARTS
	if ( vMatter.x > 0.002 ) metalnessFactor = vMatter.y;
#endif
#ifndef USE_ENVMAP
	metalnessFactor *= ${tt.FLAT.toFixed(2)};
#endif
`}}Object.assign(st,It(st));export{Ft as a,K as b,yt as c,Kt as d,Rt as e,Dt as f,Ht as g,Q as h,nt as i,Bt as j,gt as k,tt as l,Zt as m,Jt as n,Qt as o,Nt as p,Xt as q};
