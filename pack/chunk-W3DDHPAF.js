import{H as l,T as c,W as u}from"./chunk-TFZ23TOU.js";var h={arm:1,fore:3,torso:5,seat:6,thigh:7,shin:9,beanie:11,cap:12,shoe:13,PLAIN:15},s=16,x={kit:null,on:!1},E=()=>({value:Array.from({length:s},()=>new l(0,0,0,0))});function d(t){v(t),t.fragmentShader=`varying vec4 vCloth;
`+t.fragmentShader.replace("#include <map_fragment>",`	float kPiece = floor( vCloth.x + 0.5 );
	if ( kPiece < 0.5 ) {
#include <map_fragment>
	}`)}function v(t){t.vertexShader=`attribute vec4 aCloth;
varying vec4 vCloth;
`+t.vertexShader.replace("#include <uv_vertex>",`#include <uv_vertex>
	vCloth = aCloth;`)}var f=new Map;function m(t,i){let a=f.get(t);a||f.set(t,a=new Map);let n=a.get(i);if(n)return n;let r=t.attributes.position,o=new Float32Array(r.count*4);for(let e=0;e<r.count;e++)o[e*4]=i,o[e*4+1]=r.getX(e),o[e*4+2]=r.getY(e),o[e*4+3]=r.getZ(e);n=new u;for(let e in t.attributes)n.setAttribute(e,t.attributes[e]);return n.setIndex(t.index),n.setAttribute("aCloth",new c(o,4)),a.set(i,n),n}export{h as a,s as b,x as c,E as d,d as e,v as f,m as g};
