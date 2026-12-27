// Floor 049. Local coordinates shared by scenery, paths and collision.
// ai_assisted: true · human_reviewed: false
import {tracks} from './lowlands.js';
import {training} from '../scenes/hollow-layout.js';
import {trainingObstacles} from '../scenes/training-yard.js';
import {lake,cave,shore} from './basin.js';
export const sites=[
  lake,cave,training,
  {kind:'camp',x:192,z:100},
  {kind:'arches',x:400,z:117},
  {kind:'mill',x:808,z:139},
  {kind:'mine',x:1936,z:130},
  {kind:'arches',id:'west',x:2440,z:172}
];
export const trails=[
  // South-bank hunting loop and the river ford where the lake used to be.
  [[992,53],[1004,77],[1016,102],[1080,132],[1160,121],[1251,144],[1305,130]],
  [[1016,102],[990,183],[1055,225],[1147,251],[1220,164],[1251,144]],
  [[2112,63],[2153,83],[2160,104],[2160,126],[2169,135],[2187,135],[2189,155],[2187,200]],
  [[192,42],[192,61],[185,83],[192,100],[221,130],[287,146],[350,132],[386,110],[400,109],[415,111],[448,133],[481,173],[553,191],[610,146],[608,65],[608,40]],
  [[400,43],[400,66],[390,93],[400,109],[400,145],[403,154],[370,203],[305,213],[221,130]],
  [[610,146],[683,103],[740,119],[800,139],[804,149],[821,153],[865,155],[913,127],[992,88],[992,42]],
  [[800,40],[800,80],[792,113],[800,139],[772,201],[704,230],[631,199],[610,146]],
  [[1816,-13],[1816,43],[1847,94],[1936,122],[1954,122],[2002,158],[2068,139],[2112,63],[2112,-12]],
  [[1936,122],[1936,139],[1874,181],[1941,215],[2027,199],[2068,139],[2187,200],[2281,155],[2363,127],[2440,164],[2557,138],[2600,74],[2600,-10]],
  [[2320,-11],[2320,51],[2363,127],[2330,194],[2379,222],[2440,202],[2440,164],[2447,124],[2492,85],[2492,-12]]
];
// Rasterize metres once. Retain distance to the trail for vegetation clearance.
const w=3440,h=360; // world origin maps to texel (640,40) in terrain.js
const wear=new Uint8Array(w*h);
function dab(x,z,r,core=0){
  x+=640; z+=40;
  for(let v=Math.max(0,Math.floor(z-r));v<=Math.min(h-1,z+r);v++)
    for(let u=Math.max(0,Math.floor(x-r));u<=Math.min(w-1,x+r);u++){
      const i=v*w+u;
      wear[i]=Math.max(wear[i],255*Math.min(1,Math.max(0,(r-Math.hypot(u-x,v-z))/(r-core))));
    }
}
for(const path of trails){
  for(let i=1;i<path.length;i++){
    const [a,b]=path[i-1], [x,z]=path[i], n=Math.ceil(Math.hypot(x-a,z-b)*1.4);
    for(let j=0;j<n;j++){
      const t=j/n, k=Math.sin(t*Math.PI)*Math.min(4,n*.03,Math.abs(x-a)*.15+Math.abs(z-b)*.02);
      dab(a+t*(x-a)+k*Math.sin(z*.2),b+t*(z-b)+k*Math.cos(x*.13),3.4+.45*Math.sin(j*.09));
    }
  }
}
for(const s of sites) if(s!==lake) dab(s.x,s.z,14);
// Merge worn ground at corners and junctions instead of stacking coplanar quads.
for(const [index,path] of tracks.entries()){
  for(let i=1;i<path.length;i++){
    const [a,b]=path[i-1], [x,z]=path[i], n=Math.ceil(Math.hypot(x-a,z-b)*2);
    for(let j=0;j<=n;j++){
      const u=a+(x-a)*j/n, v=b+(z-b)*j/n;
      const radius=(index===0?4:2.2)+.24*Math.sin(u/8+v/5);
      dab(u,v,radius+.45,radius*.55);
    }
  }
}
export function pathWear(x,z){
  x+=640; z+=40;
  return x<0||z<0||x>w-1||z>h-1 ? 0 : wear[Math.round(z)*w+Math.round(x)];
}
export function trailMap(T){
  const map=new T.DataTexture(wear,w,h,T.RedFormat);
  map.minFilter=map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}
export const footprints=[];
function solid(site,dx,dz,width,depth){
  footprints.push({x:site.x+dx,z:site.z+dz,w:width/2,d:depth/2});
}
for(const s of sites){
  if(s===lake || s===cave)continue;
  if(s.kind==='training'){
    for(const rect of trainingObstacles)solid(s,...rect);
    continue;
  }
  if(s.kind==='arches'){
    for(const dx of [-5,5]){
      solid(s,dx,0,2.7,3);
      for(const dz of [8,16,24]) solid(s,dx,dz,2.1,2.1);
    }
  }else if(s.kind==='mill') solid(s,0,0,8.6,8.6);
  else if(s.kind==='camp'){
    for(const dx of [-8,8]) solid(s,dx,0,6,6);
    solid(s,0,6,2.6,2.6);
  }else{
    for(const dx of [-4,4]) for(const dz of [-3,3]) solid(s,dx,dz,1.2,1.2);
    solid(s,10,4,4,3);
    solid(s,-10,8,4,3);
  }
}
export function hitsSite(x,z){
  if((z<90 || z>205) && Math.abs(z-training.z)>18) return false;
  return footprints.some(q=>Math.abs(x-q.x)<q.w && Math.abs(z-q.z)<q.d);
}

// Curved boundaries in metres from the mill. The access lanes override
// the beds so the trail map, woodland clearances and wheat agree.
export const mill=sites.find(s=>s.kind==='mill');
export const wheatBeds=[
  [-57,44,-14],[-39,68,-5],[-18,77,3],[3,83,2],[25,71,-5],[44,51,4]
];
export function contour(u,row){
  return wheatBeds[row][0]+5.7*Math.sin(u*.061+row*.42)+2.4*Math.cos(u*.106-row*.55)+.0016*u*u;
}
export function inField(x,z,margin=0){
  const u=x-mill.x,d=z-mill.z;
  if(Math.abs(u)>88+margin || Math.abs(d)>72+margin) return false;
  for(let j=0;j<wheatBeds.length-1;j++){
    const [,span,offset]=wheatBeds[j];
    if(Math.abs(u-offset)>span+margin) continue;
    const edge=Math.max(0,Math.abs(u-offset)-span+8);
    const inset=.11*edge*edge-margin;
    if(d>contour(u,j)+1.65+inset && d<contour(u,j+1)-1.25-inset) return true;
  }
  return false;
}
