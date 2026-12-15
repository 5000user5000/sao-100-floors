import assert from 'node:assert/strict';
import {R,ground,canWalk,places,roads,blocks,eye} from './map.mjs';
import {build} from './landscape.js';
import * as T from '../floor-041/three.module.min.js';
build(new T.Scene());
assert.equal(R*2,5600);
assert.equal(eye,1.58);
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
