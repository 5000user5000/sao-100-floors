// MIT · F045 sculpted foliage and stone. Shared geometry, no external textures.
import * as T from '../floor-041/three.module.min.js';
const {sin,cos,PI}=Math;
function random(seed){
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
// A fan of paired, folded leaf blades on secondary twigs. One tree is
// batched as one instance, so its silhouette also follows layout edits.
export function canopy(count=28){
 const rng=random(983),verts=[],tints=[];
 function face(a,b,c,t){
  verts.push(...a,...b,...c);
  for(let k=0;k<3;k++)tints.push(t.r,t.g,t.b);
 }
 const bark=new T.Color(0x66442e);
 for(let j=0;j<count;j++){
  const u=j/count,a=j*2.4,len=(1.16+.45*rng())*(1-u*.67);
  const y=1.98+u*3.73,tx=len*cos(a),tz=len*sin(a);
  for(let k=0;k<6;k++){
   const stem=(s,b)=>[tx*s+(.096-.06*s)*cos(b),y+s*.98,tz*s+(.096-.06*s)*sin(b)];
   const b=k*PI/3,d=b+PI/3;
   face(stem(0,b),stem(1,b),stem(0,d),bark);
   face(stem(1,b),stem(1,d),stem(0,d),bark);
  }
  for(let i=0;i<39;i++){
   const angle=rng()*PI*2,r=rng()**.5*.64,h=rng()*.88;
   const x=tx+cos(angle)*r,z=tz+sin(angle)*r,l=y+.57+h-.5*r;
   const pitch=.62-rng()*1.2,t=angle+.8*rng();
   const leaf=(s,w)=>[x+cos(t)*s-sin(t)*w,l+pitch*s-Math.abs(w)*.53,z+sin(t)*s+cos(t)*w];
   const col=new T.Color([0x254c3c,0x3e6444,0x687838,0x738c51,0x8c9c5a][Math.floor(rng()*2.4+u+h*1.55)]);
   const root=leaf(-.08,0),tip=leaf(.22+rng()*.22,0);
   for(const sign of [-1,1]){
    const side=leaf(.095,sign*.113);
    face(root,side,tip,col);
   }
  }
 }
 const shape=new T.BufferGeometry();
 shape.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 shape.setAttribute('color',new T.Float32BufferAttribute(tints,3));
 shape.computeVertexNormals();return shape;
}
export function cliffRock(seed){
 const rng=random(seed),g=new T.IcosahedronGeometry(.5,3);
 const pos=g.attributes.position,phase=6*rng(),colors=[];
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
  const f=.93+.09*sin(y*13+phase+x*5)+.075*sin(z*12+x*14+phase)+.025*cos(y*37+z*17);
  const h=Math.sign(y)*Math.pow(Math.abs(y)*2,.69)*.5;
  pos.setXYZ(i,x*f+h*.15,h+.037*sin(x*7+z*3+phase),z*f);
  const v=.5+.32*(y+.5)+.14*sin(phase+21*y+x*4+z);
  colors.push(v,v*(y>.32?1.18:1),v*(y>.32?.75:1));
 }
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
}

// World-space, multi-scale mineral stains. Use the true transformed position
// on instanced meshes, including pieces parented under the western gallery.
export function weather(material){
 material.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 masonry;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   masonry=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
  `);
  s.fragmentShader=`
   varying vec3 masonry;
   float grit(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
   }
   float vein(vec2 p){
    vec2 u=fract(p),k=floor(p);
    u=u*u*(3.-2.*u);
    return mix(mix(grit(k),grit(k+vec2(1,0)),u.x),mix(grit(k+vec2(0,1)),grit(k+1.),u.x),u.y);
   }
  `+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 mp=masonry.xz+vec2(.53,.96)*masonry.y;
   float a=vein(mp*.83),b=vein(mp*4.7),c=vein(mp*13.9);
   float damp=smoothstep(.6,.9,.44*a+.36*b+.2*c);
   float nearP=1.-smoothstep(19.,88.,length(vViewPosition));
   float flecks=grit(floor(mp*64.));
   diffuseColor.rgb*=mix(.88,.64+.24*a+.19*b+.09*c+.09*flecks,nearP);
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.42,.54,.46),damp*.82);
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   vec2 dz=vec2(dFdx(c+.19*flecks),dFdy(c+.19*flecks));
   normal=normalize(normal+nearP*vec3(-dz*.24,0.));
  `);
 };
 return material;
}
