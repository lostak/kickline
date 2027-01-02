import{La as x}from"./chunk-5GX3E2IT.js";import{aa as n,o as r,q as a,r as i,w as o}from"./chunk-TFZ23TOU.js";import{d as t,e as p}from"./chunk-Q3QOXUVX.js";var e=null;function c(){return e||(e=new n(x("skin")||p(),t.px,t.px,o),e.wrapS=e.wrapT=r,e.magFilter=a,e.minFilter=i,e.generateMipmaps=!0,e.needsUpdate=!0,e)}var l=.6,m=1.7,E=`uniform sampler2D uSkin; uniform float uNeedles;
vec2 kSkinAt(vec3 p, vec3 l, float wob) {
  vec3 a = abs(p) + vec3(wob - 0.5, 0.0, 0.0), X = dFdx(l), Y = dFdy(l); vec2 q = a.y > max(a.x, a.z) ? l.xz : a.x > a.z ? l.zy : l.xy;

  vec3 t = textureLod(uSkin, q * ${(2.6/4.6/t.m).toFixed(4)}, 0.5 * log2(max(max(dot(X, X), dot(Y, Y)), 1e-9)) + ${Math.log2(2.6/4.6/t.m*t.px*l).toFixed(3)}).rgb;
  return vec2(clamp(0.5 + (mix(t.r, t.b, uNeedles) - 0.5) * ${m.toFixed(2)}, 0.0, 1.0), t.g);
}
`;export{c as a,E as b};
