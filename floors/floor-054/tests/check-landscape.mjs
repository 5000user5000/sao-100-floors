// MIT · ai_assisted: true · human_reviewed: true
// Build the real streamed environment in Node. Canvas painting is inert.
// This covers loading and route clearance, not shader rendering or FPS.
import {register} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
const demo=new URL('../../../docs/demos/floor-054/',import.meta.url);
const three=new URL('../floor-041/three.module.min.js',demo);
register('data:text/javascript,'+encodeURIComponent(`
 export function resolve(id,ctx,next){
  return id==='three'?{url:${JSON.stringify(three.href)},shortCircuit:true}:next(id,ctx);
 }
`));
const noop=()=>{};
globalThis.Path2D=class {constructor(){return new Proxy({},{get:()=>noop})}};
const image=(w,h)=>({data:new Uint8ClampedArray(w*h*4)});
const gradient=()=>({addColorStop:noop});
globalThis.document={createElement(){
 const canvas={};
 const c=new Proxy({canvas,createImageData:image,getImageData:(x,y,w,h)=>image(w,h),
  createLinearGradient:gradient,createRadialGradient:gradient},{get:(obj,key)=>obj[key]??noop});
 canvas.getContext=()=>c;
 return canvas;
}};
const T=await import('three');
const {landscape}=await import(new URL('landscape.js',demo));
const {links,advance,travel,pose}=await import(new URL('country.js',demo));

// Sample the path and both curbs. Use advance so the probes track the
// actual playable width, including the narrower switchbacks above the gate.
function probes(){
 const rows=[];
 for(const [id,r] of links.entries())for(let i=0;i<=Math.ceil(r.length/.75);i++){
  for(const across of [-10,0,10]){
   const state=travel(id,true);
   rows.push({...advance(state,.75*i,across),id,d:state.d,offset:state.offset});
  }
 }
 return rows.sort((a,b)=>a.x-b.x);
}
function firstAt(rows,x){
 let a=0,b=rows.length;
 while(a<b){
  const m=(a+b)>>1;
  if(rows[m].x<x)a=m+1;else b=m;
 }
 return a;
}

test('054 • load all nine roads, keep approach and exit clear in each direction',()=>{
 const world=new T.Scene();
 const env=landscape(world,{weather:'clear',season:'winter',hour:11},false,false);
 const rows=probes(),seen=new WeakSet(),m=new T.Matrix4(),v=new T.Vector3();
 let pieces=0;
 function check(batch){
  if(!batch.isInstancedMesh||batch.instanceMatrix.usage!==T.StaticDrawUsage||seen.has(batch))return;
  seen.add(batch);
  const type=batch.geometry.type;
  for(let i=0;i<batch.count;i++){
   batch.getMatrixAt(i,m);
   const e=m.elements;
   assert.ok(e.every(Number.isFinite),'finite terrain transform');
   pieces++;
   // Use the projected extent of the local unit box, even on steep slopes.
   const dx=(Math.abs(e[0])+Math.abs(e[4])+Math.abs(e[8]))/2;
   const dy=(Math.abs(e[1])+Math.abs(e[5])+Math.abs(e[9]))/2;
   const dz=(Math.abs(e[2])+Math.abs(e[6])+Math.abs(e[10]))/2;
   const [x,y,z]=[e[12],e[13],e[14]];
   if(y+dy< -12||y-dy>288)continue;
   let inverted=false;
   for(let k=firstAt(rows,x-dx);k<rows.length&&rows[k].x<=x+dx;k++){
    const p=rows[k];
    if(Math.abs(p.z-z)>dz||y+dy<p.y+.3||y-dy>p.y+1.8)continue;
    if(!inverted){m.invert();inverted=true}
    for(const h of [.3,1,1.8]){
     v.set(p.x,p.y+h,p.z).applyMatrix4(m);
     if(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))>=.5)continue;
     if(type==='CylinderGeometry'&&Math.hypot(v.x,v.z)>=.5)continue;
     if(type==='ConeGeometry'&&Math.hypot(v.x,v.z)>=(.5-v.y)*.5)continue;
     if(['IcosahedronGeometry','SphereGeometry'].includes(type)&&v.length()>=.5)continue;
     assert.fail(`${type} blocked route ${p.id} at ${p.d} m, offset ${p.offset} m, height ${h} m`);
    }
   }
  }
 }
 try{
  for(const r of links)for(let d=0;d<=r.length+40;d+=40){
   env.update(6,pose(r,d));
   assert.ok(env.loaded>0,'loaded near player');
   world.traverse(check);
  }
  assert.ok(pieces>0&&rows.length>0);
 }finally{
  env.dispose();
  assert.equal(world.children.length,0);
 }
});
