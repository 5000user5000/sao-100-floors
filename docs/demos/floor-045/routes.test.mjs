import {buildGardens} from './gardens.js';
import assert from 'node:assert/strict';
import {R,cell,ground,canWalk,places,roads,blocks,eye,roofY} from './map.mjs';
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

assert.equal(ground(-1100,-900),plateau?105:85);
assert.equal(places.length,26);
assert.equal(roads.length,164);
assert.equal(streams.length,175);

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
 assert.equal(height(p.x,p.z),215.52);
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
assert.equal(tree.pose.y,215.52);
const part=tree.parts[0];
part.m.getMatrixAt(part.i,matrix);
const startY=matrix.elements[13];
assert.ok(market.apply(tree,{...tree.pose,y:217.52}));
part.m.getMatrixAt(part.i,matrix);
assert.ok(Math.abs(matrix.elements[13]-startY-2)<1e-5);
assert.ok(canWalk(535,-1260));
for(const y of [84,100,NaN,null,'1'])assert.ok(!market.restore([{...legacy,y}]));
assert.equal(tree.pose.y,217.52);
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

// Sample the same camera centre rays as the first frame after a jump.
import {arrivalTilt} from './map.mjs';
scene.updateMatrixWorld(true);
for(const [i,min,max] of [[0,1100,1400],[7,70,108],[23,300,620],[24,4,10],[25,32,38]]){
 const [name,x,z,yaw]=places[i];
 const origin=new T.Vector3(x,height(x,z)+eye,z);
 const axis=new T.Vector3(0,0,-1).applyEuler(new T.Euler(arrivalTilt(i),yaw,0,'YXZ'));
 const first=new T.Raycaster(origin,axis).intersectObjects(scene.children,true)[0];
 assert.ok(first&&first.distance>min&&first.distance<max,name+' sightline '+first?.distance);
}
assert.ok(ground(-980,-2160)>590&&ground(-980,-2160)<650);
assert.ok(ground(140,-225)-ground(180,-225)>75);
assert.ok(height(-230,-1150)-height(-993,-899)>75);
assert.equal(ground(0,-2100),400);
for(const path of [[[-1100,1550],[-1010,1440],[-870,1260],[-810,1260],[-665,1160],[-450,1020],[450,875]],
 [[250,-200],[205,-210],[203,-250]],[[160,-1790],[550,-1790],[220,-1740],[620,-1690],[200,-1640],[550,-1610],[550,-1360]]]){
 for(const route of [path,[...path].reverse()]){
  Object.assign(walker,{x:route[0][0],z:route[0][1]});
  for(const [x,z] of route.slice(1))reach(x,z);
 }
}
console.log('Ridge, curtain, five arrival views and new paths OK');

// Check both flow directions. Only the common southern lake may join
// non-coincident endpoints; a crossing elsewhere must have a shared node.
import {trunks,branches,lakes,waterColors} from './map.mjs';
assert.notEqual(waterColors.main,waterColors.branch);
assert.deepEqual(new Set([...trunks,...branches]),new Set(streams));
assert.equal(trunks.length+branches.length,streams.length);
for(const [x,z,w,d] of lakes){
 for(let i=0;i<360;i++){
  const a=i*Math.PI/180;
  assert.ok(Math.abs(ground(x+w*Math.cos(a),z+d*Math.sin(a))-ground(x,z))<1e-6);
 }
}
const [lx,lz,lw,ld]=lakes[1];
const nodeKey=(x,z)=>((x-lx)/lw)**2+((z-lz)/ld)**2<1?'south':[x,z].join(',');
const edges=streams.map(([x,z,u,v])=>[nodeKey(x,z),nodeKey(u,v)]);
for(const reverse of [false,true]){
 const connected=new Set([reverse?'-120,2796':'0,-2100']);
 let before;
 do{
  before=connected.size;
  for(const [a,b] of edges)if(connected.has(reverse?b:a))connected.add(reverse?a:b);
 }while(connected.size>before);
 for(const k of edges.flat())assert.ok(connected.has(k),'isolated river node '+k);
}
for(const [i,[a,b,x,z]] of streams.entries())for(const [c,d,u,v] of streams.slice(i+1)){
 const f=(p,q)=>(p-a)*(z-b)-(q-b)*(x-a),g=(p,q)=>(p-c)*(v-d)-(q-d)*(u-c);
 assert.ok(f(c,d)*f(u,v)>=0||g(a,b)*g(x,z)>=0,'unjoined crossing '+[a,b,c,d]);
}
console.log(trunks.length,'main reaches,',branches.length,'branches, 5 level lakes and connected drainage OK');

// The summit reach has a real transverse profile. Monotone centreline
// samples alone would also pass for a painted strip across a hillside.
import {outlet,gorgeEdges,bridge} from './map.mjs';
assert.equal(gorgeEdges.size,outlet.length-1);
for(let i=1;i<outlet.length;i++){
 const [x,z,y,w]=outlet[i-1], [u,v,h,r]=outlet[i];
 for(let b=z;b<v;b++){
  const t=(b-z)/(v-z),cx=x+t*(u-x),half=w+t*(r-w),level=y+t*(h-y);
  for(let k=-4;k<=4;k++){
   const a=cx+half*k/4;
   assert.ok(Math.abs(ground(a,b)-level)<1e-6,'slanted water '+[a,b]);
   assert.ok(!bridge(a,b),'road intersects the falls');
  }
  if(b>=-1820&&b<=-1620)for(const s of [-1,1]){
   assert.ok(ground(cx+s*(half+6),b)>level+1,'missing bank '+b);
  }
 }
}
for(const [a,b,c,d,w] of streams){
 if(b!==-1580||d!==b)continue;
 for(let x=Math.min(a,c);x<=Math.max(a,c);x++)
  assert.ok(Math.abs(ground(x,b-w/2)-ground(x,b+w/2))<1e-6,'cross-slope '+x);
}
console.log('240 transverse sections, both banks, foot channels and mountain road OK');

// Southern outlet regression. Sample beyond the band table as well as the
// actual blue triangles: the centreline ended inside R, but its round cap did not.
assert.equal(ground(-120,R+cell),ground(-120,R));
const riverTint=new T.Color(waterColors.main);
let mouthVertices=0,outerRadius=0;
scene.traverse(mesh=>{
 if(!mesh.isMesh||mesh.isInstancedMesh)return;
 const {position,color}=mesh.geometry.attributes;
 if(!color)return;
 for(let i=0;i<position.count;i++){
  const z=position.getZ(i);
  if(z<2700||Math.abs(color.getX(i)-riverTint.r)>1e-6||
    Math.abs(color.getY(i)-riverTint.g)>1e-6||Math.abs(color.getZ(i)-riverTint.b)>1e-6)continue;
  const x=position.getX(i),y=position.getY(i);
  assert.ok(Math.hypot(x,z)<=R+.001,'water outside floor');
  assert.ok(y>=4.26&&y<5.1&&Math.abs(y-ground(x,z)-.27)<.001,'raised outlet '+[x,y,z]);
  outerRadius=Math.max(outerRadius,Math.hypot(x,z));
  mouthVertices++;
 }
});
assert.ok(mouthVertices>0&&outerRadius>R-.1,'missing river mouth');
console.log('South outlet:',mouthVertices,'vertices inside rim, correct surface height');
