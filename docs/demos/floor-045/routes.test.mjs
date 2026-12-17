import {buildGardens} from './gardens.js';
import assert from 'node:assert/strict';
import {R,ground,canWalk,places,roads,blocks,eye,roofY} from './map.mjs';
import {build} from './landscape.js';
import * as T from '../floor-041/three.module.min.js';
import {buildMarket} from './market.js';
const scene=new T.Scene();const lid=build(scene);buildGardens(scene);const market=buildMarket(scene);
assert.equal(R*2,5600);
assert.equal(eye,1.62);
assert.ok(!canWalk(0,0)&&!canWalk(R,0));
const blocked=[];
for(const [name,x,z] of places)if(!canWalk(x,z))blocked.push(name);
for(const [x,z,u,v] of roads){
 const n=Math.ceil(Math.hypot(u-x,v-z));
 for(let i=0;i<=n;i++){
  const a=x+i*(u-x)/n,b=z+i*(v-z)/n;
  if(!canWalk(a,b)){blocked.push([x,z,u,v,a,b]);break}
  assert.ok(Number.isFinite(ground(a,b)));
 }
}
console.log(places.length,'destinations',blocks.length,'obstacles',roads.length,'road segments');
assert.deepEqual(blocked,[]);

import {canals,plateau,streams,wet} from './map.mjs';

assert.equal(ground(-1100,-900),plateau?85:65);
assert.equal(places.length,23);
assert.equal(roads.length,150);
assert.equal(streams.length,105);

for(const path of canals){
 for(let k=1;k<path.length;k++){
  const [a,b]=path[k-1],[x,z]=path[k],n=Math.ceil(Math.hypot(x-a,z-b));
  let last=ground(a,b);
  for(let j=1;j<=n;j++){
   const u=a+(x-a)*j/n,v=b+(z-b)*j/n,h=ground(u,v);
   assert.ok(h<=last+1e-6,'逆坡 '+u+','+v);
   assert.ok(wet(u,v));
   last=h;
  }
 }
}
console.log('Both channels downhill or level, village',ground(-1100,-900));

import {walk,height} from './map.mjs';
for(const x of [534,550,566]){
 const p={x,z:-1250};
 walk(p,0,-110);
 assert.equal(p.z,-1360);
 assert.equal(height(p.x,p.z),85.52);
 walk(p,0,110);
 assert.equal(p.z,-1250);
}
for(const x of [538,562])for(const z of [-1280,-1324])assert.ok(!canWalk(x,z));
for(const [x,z,w,d] of blocks){
 for(const sign of [-1,1])assert.ok(!canWalk(x+sign*(w+.30),z+sign*(d+.30)));
}

const matrix=new T.Matrix4();
scene.traverse(mesh=>{
 if(!mesh.isInstancedMesh)return;
 assert.ok(mesh.boundingSphere && Number.isFinite(mesh.boundingSphere.radius));
 for(let i=0;i<mesh.count;i++){
  mesh.getMatrixAt(i,matrix);
  assert.ok(matrix.determinant()>0,'Invalid instance scale');
  const sphere=mesh.geometry.boundingSphere.clone().applyMatrix4(matrix);
  assert.ok(mesh.boundingSphere.center.distanceTo(sphere.center)+sphere.radius<=mesh.boundingSphere.radius+.001);
 }
});

assert.equal(market.objects.size,56);
const tree=market.objects.get('west-tree-2');
const original=tree.pose;
const moved={...original,x:535,yaw:15,scale:1.1};
assert.ok(market.apply(tree,moved));
assert.ok(canWalk(538,-1260)&&!canWalk(535,-1260));
assert.ok(!market.apply(tree,{...moved,x:550}));
assert.ok(!market.apply(tree,{...moved,x:562}));
assert.ok(!market.restore([{id:tree.id,...original},{id:'unknown',...moved}]));
assert.deepEqual(tree.pose,moved);
assert.ok(market.restore([]));
assert.ok(!canWalk(538,-1260)&&canWalk(535,-1260));
assert.ok(market.restore([{id:tree.id,...moved}]));
assert.deepEqual(tree.pose,moved);
assert.ok(market.restore([]));
console.log('56 fixtures, collision relocation and draft validation OK');

const legacy={id:tree.id,x:535,z:-1260,yaw:15,scale:1.1};
assert.ok(market.restore([legacy]));
assert.equal(tree.pose.y,85.52);
const part=tree.parts[0];
part.m.getMatrixAt(part.i,matrix);
const startY=matrix.elements[13];
assert.ok(market.apply(tree,{...tree.pose,y:87.52}));
part.m.getMatrixAt(part.i,matrix);
assert.ok(Math.abs(matrix.elements[13]-startY-2)<1e-5);
assert.ok(canWalk(535,-1260));
for(const y of [84,100,NaN,null,'1'])assert.ok(!market.restore([{...legacy,y}]));
assert.equal(tree.pose.y,87.52);
assert.ok(market.restore([legacy]));
assert.ok(!canWalk(535,-1260));
assert.ok(market.restore([]));
console.log('Y transform, legacy ground, clearance and height validation OK');

// Walk the same stepped surfaces the player uses, including both return paths.
const walker={x:550,z:-1360};
function reach(x,z){
 walk(walker,x-walker.x,z-walker.z);
 assert.ok(Math.hypot(walker.x-x,walker.z-z)<.001,JSON.stringify({walker,x,z}));
}
for(const [x,z] of [[550,-1250],[-500,-1250],[-740,-900],[-800,-900],[-800,-866],[-1000,-866],[-1000,-873]])reach(x,z);
assert.equal(height(-1000,-873)-height(-1000,-900),14);
reach(-1000,-866);
reach(-1036,-866);
reach(-1036,-900);
reach(-964,-900);
reach(-964,-866);
reach(-1000,-866);
walk(walker,0,-14);
assert.ok(walker.z> -874);
assert.ok(!canWalk(-1000,-907)&&!canWalk(-1000,-914));
console.log('Promenade, gallery, twin staircases and dry street connected');

// Verify every channel including junctions and both cliff returns at one metre intervals.
for(const [a,b,c,d] of streams){
 const n=Math.ceil(Math.hypot(c-a,d-b));
 let prev=ground(a,b);
 for(let i=1;i<=n;i++){
  const h=ground(a+(c-a)*i/n,b+(d-b)*i/n);
  assert.ok(h<=prev+.00001,'逆流 '+[a,b,c,d,i,h-prev]);
  prev=h;
 }
}
import {avenues,lots,gardenWalks} from './map.mjs';
for(const path of [...avenues,...gardenWalks]){
 for(const seq of [path,[...path].reverse()]){
  Object.assign(walker,{x:seq[0][0],z:seq[0][1]});
  for(const [x,z] of seq.slice(1))reach(x,z);
 }
}
assert.ok(lots.every(({x,z})=>!wet(x,z)&&!canWalk(x,z)));
console.log(streams.length,'channels downhill or level,',lots.length,'parcels, all city avenues walked in both directions');

import {drops,levels,spillways,stairCount,stairAxes} from './map.mjs';
for(const [i,z] of drops.entries()){
 const n=stairCount(i),rise=(levels[i]-levels[i+1])/n;
 assert.ok(rise<=.17&&20/n>=.28);
 for(const x of spillways){
  assert.ok(Math.abs(ground(x,z)-levels[i])<1e-6);
  assert.ok(Math.abs(ground(x,z+20)-levels[i+1])<1e-6);
  assert.ok(wet(x,z+10)&&!canWalk(x,z+10));
 }
 for(const x of stairAxes){
  for(let j=0;j<n;j++)assert.ok(Math.abs(height(x,z+20*(j+.5)/n)-(levels[i]+.52-j*rise))<1e-6);
 }
}
// Complete journeys, including the seams between the previous and new streets.
const gallery=[[-1000,-873],[-1000,-866],[-800,-866]];
const garden=[-350,-630];
for(const [name,path] of Object.entries({
 hillside:[...gallery,[-740,-820],[-740,-580],garden],
 shortcut:[...gallery,[-800,-840],[-680,-700],[-380,-700],[-380,-630],garden],
 court:[garden,[-240,-630],[-40,-650],[150,-650],[300,-650],[600,-650],[600,-550]],
 market:[[550,-1360],[550,-1250],[-500,-1250],[-740,-900],[-800,-900],...gallery.slice().reverse()]
})){
 for(const seq of [path,path.slice().reverse()]){
  Object.assign(walker,{x:seq[0][0],z:seq[0][1]});
  for(const [x,z] of seq.slice(1))reach(x,z);
 }
 const length=path.slice(1).reduce((l,[x,z],i)=>l+Math.hypot(x-path[i][0],z-path[i][1]),0);
 console.log(name,length.toFixed(1),'m',Math.round(length/1.65),'s on foot');
}

// Regressions in the old upper-to-middle-city ramp were severe (64%).
for(const x of [150,550,850]){
 for(let z=-910;z< -650;z++)assert.ok(Math.abs(ground(x,z+1)-ground(x,z))<.101);
}

// Inspect actual rendered cylinders, not just their input parameters.
assert.equal(roofY,900);
assert.equal(lid.position.y,roofY);
const columns=[],tower=[];
scene.traverse(mesh=>{
 if(!mesh.isInstancedMesh||mesh.geometry.type!=='CylinderGeometry')return;
 for(let i=0;i<mesh.count;i++){
  mesh.getMatrixAt(i,matrix);
  const e=matrix.elements,x=e[12],y=e[13],z=e[14],w=e[0],h=e[5];
  if(w===38&&Math.hypot(x,z)>2700){
   assert.equal(y+h/2,roofY);
   assert.equal(y-h/2,-88);
   assert.ok(y-h/2<ground(x,z));
   columns.push([x,z]);
  }
  if(!x&&!z&&w>=262)tower.push([y-h/2,y+h/2]);
 }
});
assert.equal(new Set(columns.map(String)).size,24);
let reachY=-88;
for(const [low,high] of tower.sort((a,b)=>a[0]-b[0])){
 assert.ok(low<=reachY&&high<=roofY);
 reachY=Math.max(reachY,high);
}
assert.equal(reachY,roofY);
console.log('24 pillars and central tower continuous from -88 to 900 m');
const rays=lid.children.find(m=>m.isInstancedMesh);
assert.equal(rays.count,columns.length);
lid.updateMatrixWorld(true);
for(let i=0;i<rays.count;i++){
 rays.getMatrixAt(i,matrix);
 const tip=new T.Vector3(0,.5,0).applyMatrix4(matrix).applyMatrix4(lid.matrixWorld);
 assert.ok(columns.some(([x,z])=>Math.hypot(x-tip.x,z-tip.z)<.001));
 assert.ok(tip.y<roofY&&tip.y>roofY-8);
}
console.log('All ceiling beams end inside their column capitals');
