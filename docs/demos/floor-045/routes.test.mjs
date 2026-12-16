import assert from 'node:assert/strict';
import {R,ground,canWalk,places,roads,blocks,eye} from './map.mjs';
import {build} from './landscape.js';
import * as T from '../floor-041/three.module.min.js';
import {buildMarket} from './market.js';
const scene=new T.Scene();build(scene);buildMarket(scene);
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
assert.equal(places.length,15);
assert.equal(roads.length,74);
assert.equal(streams.length,62);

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
