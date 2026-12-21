// MIT · F045 vegetation, seeded so revisiting a tile preserves the planting.
import * as T from '../floor-041/three.module.min.js';
import {R,ground,roads,streams,hits,lakes} from './map.mjs';
const {sin,cos,hypot,abs}=Math;
function sequence(seed){
 return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}
// Alpha-cut branch atlas. No DOM needed by the geometry/collision suite.
export function leaves(pine){
 const mat=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.79,alphaTest:.38});
 if(typeof document==='undefined')return mat;
 const c=document.createElement('canvas');c.width=c.height=256;
 const ctx=c.getContext('2d'),rand=sequence(457);
 function twig(x,y,u,v,w){
  ctx.lineWidth=w;ctx.strokeStyle='#887665';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
 }
 twig(128,258,128,6,6);
 for(let j=0;j<32;j++){
  const y=248-7*j,s=j%2?1:-1,x=128+s*(53+rand()*70)*(1-j/49),v=y-18-rand()*44;
  twig(128,y,x,v,2.4);
  for(let i=0;i<90;i++){
   const f=rand(),u=128+(x-128)*f+rand()*34-17,b=y+(v-y)*f+rand()*43-21;
   const light=48+rand()*48;
   ctx.fillStyle='hsl(68,15%,'+light+'%)';
   ctx.beginPath();ctx.ellipse(u,b,pine?2:5,6+rand()*8,s*(.4+rand()*1.8),0,Math.PI*2);ctx.fill();
  }
 }
 mat.map=new T.CanvasTexture(c);mat.map.colorSpace=T.SRGBColorSpace;
 mat.map.anisotropy=4;
 return mat;
}

export function meadow(scene){
 const v=[],co=[];
 for(let j=0;j<18;j++){
  const t=2.4*j,x=sin(t)*.32,z=cos(t)*.32,h=.19+.18*sin(37*j)**2;
  v.push(x-.035,z*.03,z,x+.035,0,z,x*1.7,h,z*1.7,
         x,0,z-.035,x,0,z+.035,x*1.7,h,z*1.7);
  for(let k=0;k<2;k++)co.push(.32,.41,.29,.45,.52,.36,1.3,1.21,.89);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(v,3));
 g.setAttribute('color',new T.Float32BufferAttribute(co,3));g.computeVertexNormals();
 const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.91});
 const group=new T.Group(),stamp=new T.Object3D();
 scene.add(group);
 const tiles=new Map(),cell=24;
 let last='';
 function grow(i,j,m){
  const x=i*cell,z=j*cell,rand=sequence(i*374761393^j*668265263);
  const nearby=edges=>edges.filter(([a,b,c,d,w])=>Math.min(a,c)-w<x+cell&&Math.max(a,c)+w>x&&Math.min(b,d)-w<z+cell&&Math.max(b,d)+w>z);
  const paths=nearby(roads),channels=nearby(streams);
  let n=0;
  for(let k=0;k<520;k++){
   const X=x+rand()*cell,Z=z+rand()*cell;
   if(hypot(X,Z)>R-2||hypot(X,Z)<156||Z< -515&&Z> -1610&&X> -1230&&X<1060||
      abs(X-170)<65&&abs(Z+234)<60||abs(X)<125&&Z< -1590&&Z> -1850||
      hits(X,Z,paths,.6)||hits(X,Z,channels,.25)||
      lakes.some(([a,b,w,d])=>((X-a)/w)**2+((Z-b)/d)**2<1))continue;
   const patch=sin(X*.38+sin(Z*.21))+cos(Z*.47+X*.32);
   if(patch+rand()*1.7<.45)continue;
   const r=.4+rand()*.91;
   stamp.position.set(X,ground(X,Z)-.048,Z);stamp.rotation.y=rand()*6.28;
   stamp.scale.set(r,Math.max(.36,r+.28*patch),r);stamp.updateMatrix();
   m.setMatrixAt(n,stamp.matrix);
   m.setColorAt(n++,new T.Color(rand()<.06?0xc8b26c:patch>.67?0x637541:0x929654));
  }
  m.count=n;m.visible=n>0;m.instanceMatrix.needsUpdate=true;
  if(m.instanceColor)m.instanceColor.needsUpdate=true;
  m.computeBoundingSphere();
 }
 return p=>{
  group.visible=!!p;
  if(!p)return;
  const i=Math.floor(p.x/cell),j=Math.floor(p.z/cell),key=i+','+j;
  if(last===key)return;
  last=key;
  const available=[];
  for(const [id,m] of tiles){
   const [a,b]=id.split(',').map(Number);
   if(abs(a-i)>2||abs(b-j)>2){available.push(m);tiles.delete(id)}
  }
  for(let a=i-2;a<=i+2;a++)for(let b=j-2;b<=j+2;b++){
   const id=a+','+b;
   if(tiles.has(id))continue;
   const m=available.pop()||new T.InstancedMesh(g,mat,520);
   if(!m.parent)group.add(m);
   grow(a,b,m);tiles.set(id,m);
  }
 };
}
