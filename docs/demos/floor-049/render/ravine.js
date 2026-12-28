import {nearTrail} from './north.js';
import {lakeRadius,lake,cave} from './basin.js';
import {onFooting,freightLine} from '../scenes/hollow-layout.js';
import {inField,sites,pathWear,hitsSite,footprints} from './wilds.js';
// [centre, half span, northward offset]. Leave the bridge landing, bays
// and tower threshold tangent to the original road.
export const roadBends=[
  [122,112,23],[262,103,-14],[398,99,10],[551,117,-16],
  [698,125,27],[868,132,-15],[1020,124,19],[1205,157,-7],
  [1450,176,44],[1655,142,-10],[1850,154,32],[2050,161,-12],
  [2250,185,42],[2500,174,-13],[2660,120,19],[2818,117,-12],[2965,94,-8]
];
export function roadBend(x){
  let offset=0;
  for(const [cx,w,h] of roadBends){
    const t=Math.abs(x-cx)/w;
    if(t<1)offset+=h*(1-t*t*(3-2*t));
  }
  return offset;
}
// River from the ramp to the pass tower. Sampling on the same
// eight-metre columns as the terrain keeps the banks and water in registration.
export const start=20, end=3096;
const samples=Array.from({length:end/8+1},(_,i)=>bend(i*8));
export const fords=[96,192,400,608,800,992,1816,2112,2320,2492,2600];
export const steps=fords.flatMap(x=>Array.from({length:9},(_,k)=>({
  x:x+.27*Math.sin((k-4)*1.3),z:channel(x)+(k-4)*1.03
})));
export function stepHeight(x,z,y){
  if(z<0 || z>85 || !fords.some(f=>Math.abs(f-x)<1.25)) return y;
  for(const p of steps){
    const d=Math.hypot((p.x-x)/.86,(p.z-z)/.68);
    if(d<1.25) y=Math.max(y,.12-.78*Math.max(0,d-.56));
  }
  return y;
}
function bend(x){
  const spring=19+8*Math.sin(x*.036)+4*Math.sin(x*.081);
  if(x<=1024)return spring;
  const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
  // Echo the larger bends downstream of the road, with independent ripples.
  const course=34-17*Math.tanh(roadBend(x-32)/24)+8*Math.sin(x/39)+3*Math.sin(x/16);
  const piers=Math.max(...[1250,1550].map(cx=>1-ease((Math.abs(x-cx)-28)/82)));
  const clear=course+(52+4*Math.cos(x/31)-course)*piers;
  const river=spring+(clear-spring)*ease((x-1024)/117);
  return river+(28-river)*ease((x-2960)/88);
}
// Reuse the sampled bends across terrain, vegetation and collision queries.
function sampleBend(x){
  return samples[x/8]??bend(x);
}
export function channel(x){
  const a=Math.floor(x/8)*8;
  const z=sampleBend(a);
  return z+(sampleBend(a+8)-z)*(x-a)/8;
}
// Make the two banks wander independently. Keep the stone crossings at
// their original width and the outer terrain rows fixed.
function bankWidth(x,side){
  let free=1;
  for(const f of fords) free=Math.min(free,Math.abs(x-f)/13);
  return 4+free*(1.12*Math.sin(x*.14+side*2)+.71*Math.sin(x*.049+side));
}
export function bankOffset(x,d){
  const a=Math.abs(d);
  if(a>=10 || a===0) return d;
  const side=Math.sign(d);
  return d+side*(bankWidth(x,side)-4)*Math.min(a/4,(10-a)/6);
}
export const fade=x=>Math.max(0,Math.min(1,(x-start)/24,(end-x)/24));
export function bed(x,z,y){
  if(x<=start || x>=end || z< -10 || z>89) return y;
  const center=channel(x), d=Math.abs(z-center);
  if(d>=15) return y;
  const bank=Math.min(1,(15-d)/9);
  const side=z<center?-1:1;
  const a=Math.floor(x/8)*8;
  const w=bankWidth(a,side)*(1-(x-a)/8)+bankWidth(a+8,side)*(x-a)/8;
  const cut=Math.min(.26,Math.max(-.32,(d-w)*.18));
  return y+(cut-y)*bank*fade(x);
}

// Generate the trees and outcrops once. The walker and camera query only
// the buckets touching their current position. Leave open glades at fords.
export function randomStream(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
const r=randomStream(49129), cells=new Map();
export const groves=[];
for(let x=26;x<2830;x+=11+r()*16){
  if(x>1110 && x<1710) continue;
  const z=x<1092?channel(x)+(r()<.5?-1:1)*(11+r()*17):6+r()*94;
  for(let i=0;i<9;i++){
    const u=x+(r()-.5)*28,v=z+(r()-.5)*22;
    if(v< -14 || (u<1092 && Math.abs(v-channel(u))<7) || fords.some(f=>Math.abs(u-f)<5)) continue;
    const rock=r()<.24, height=rock?1.4+r()*3:6+r()*14;
    const radius=rock?height*.81:.17+height*.014;
    addGrove(u,v,rock,height,radius);
  }
}
function addGrove(u,v,rock,height,radius,planted=false){
  const reach=rock?radius:height*.48;
  if(u>=1092 && Math.abs(v-channel(u))<6+radius)return;
  if(nearTrail(u,v,reach+3))return;
  if(Math.abs(u-lake.x)<155 && Math.abs(v-lake.z)<180 &&
    (lakeRadius(u,v)<1.07+reach/65 || (Math.abs(u-lake.x+20)<reach+8 && v<lake.z-50)
      || (Math.abs(u-cave.x)<reach+31 && v>cave.z-42)))return;
  if(onFooting(u,v,reach+1) || (Math.abs(u-freightLine.x)<reach+3 && v>=freightLine.foot-8 && v<115))return;
  if(inField(u,v,reach+1)) return;
  if(footprints.some(b=>Math.abs(b.x-u)<b.w+reach && Math.abs(b.z-v)<b.d+reach)) return;
  if(pathWear(u,v)>0 || (!planted && sites.some(s=>Math.hypot(u-s.x,v-s.z)<19 || (s.kind==='arches' && Math.abs(u-s.x)<13 && v>s.z && v<s.z+31)))) return;
  if(groves.some(q=>Math.hypot(q.x-u,q.z-v)<radius+q.radius+1.6)) return;
  const q={x:u,z:v,rock,height,radius};
  groves.push(q);
  for(let k=Math.floor((u-radius)/16);k<=Math.floor((u+radius)/16);k++){
    if(!cells.has(k)) cells.set(k,[]);
    cells.get(k).push(q);
  }
}
// Islands of shade on the two southern meadows. Keep a broad open band
// between copses and leave the approaches to the six crossings clear.
const copse=randomStream(491510);
for(let x=88;x<2680;x+=63+copse()*61){
  if(x>1040 && x<1770) continue;
  const z=140+copse()*85;
  for(let j=0;j<16;j++){
    const u=x+(copse()-.5)*59, v=z+(copse()-.5)*41;
    if(fords.some(f=>Math.abs(f-u)<9)) continue;
    const rock=copse()<.22, h=rock?1.3+copse()*2.4:8+copse()*12;
    addGrove(u,v,rock,h,rock?h*.81:.17+h*.014);
  }
}
const fringe=randomStream(49647);
for(let n=0;n<310;n++){
  const a=n*2.4, d=1.2+fringe()*.24;
  const x=lake.x+Math.cos(a)*100*d,z=lake.z+Math.sin(a)*74*d;
  if(x>lake.x+87 || z>lake.z+84 || (z<lake.z-61 && Math.abs(x-lake.x+20)<37))continue;
  const h=6+fringe()*16;
  addGrove(x,z,false,h,.17+h*.014);
}
for(const site of sites){
  if(site===lake || site===cave || site.kind==='training')continue;
  for(let i=0;i<38;i++){
    const angle=i*2.4, r=13+fringe()*21;
    const u=site.x+Math.cos(angle)*r, v=site.z+Math.sin(angle)*r;
    if(v<site.z-3 && Math.abs(u-site.x)<19) continue;
    if(site.kind==='mill' && Math.abs(v-site.z)<20) continue;
    const h=7+fringe()*12;
    addGrove(u,v,false,h,.17+h*.014,true);
  }
}
export const bluffs=[];
// Keep every outcrop wholly behind the north cliff foot (z about -74), so its collision
// circle never reaches open ground. An outcrop that pokes onto the scree apron is a
// second wall in front of the real one: it leaves a walkable crack behind it, it makes
// the wall foot jump as you walk the apron, and -- worst -- a row of overlapping circles
// gives walk3d's slide() a notch at every overlap, so walking into the wall at an angle
// stops dead instead of sliding. selftest's five [移動]/[fix] assertions catch all three.
for(let x=5;x<2840;x+=14+r()*22){
  const z=-90-r()*8,radius=10+r()*5,h=13+r()*20;
  // Recess the exposed bluffs beyond the high bridge into the north wall.
  const inset=Math.max(0,24+22*Math.sin(x/69)+17*Math.cos(x/31)+11*Math.sin(x/17));
  bluffs.push({x,z:z-inset-Math.max(0,roadBend(x)),radius:radius*(1-inset*.009),h:h*(1-inset*.012)});
}
export function hitsGrove(x,z){
  if(hitsSite(x,z) || onFooting(x,z)) return true;
  if(z< -47 && z> -89) return bluffs.some(q=>(x-q.x)**2+(z-q.z)**2<q.radius**2);
  return ((z>=-18 && z<=250) || Math.abs(z-lake.z)<140) && !!cells.get(Math.floor(x/16))?.some(q=>
    (x-q.x)**2+(z-q.z)**2<q.radius**2);
}

// One monochrome footprint for the entire forest. Radius is in metres,
// independent of the much coarser ground mesh. Leave white gutters for clamping.
export function canopyShade(T){
  const w=4096,h=512,data=new Uint8Array(w*h).fill(255);
  function stamp(x,z,r,amount){
    const cx=x*w/3000,cz=(z+32)*h/320,rx=r*w/3000,rz=r*h/320;
    for(let v=Math.max(1,Math.floor(cz-rz));v<Math.min(h-1,cz+rz);v++){
      for(let u=Math.max(1,Math.floor(cx-rx));u<Math.min(w-1,cx+rx);u++){
        const f=Math.max(0,1-((u+.5-cx)/rx)**2-((v+.5-cz)/rz)**2);
        data[v*w+u]*=1-amount*f*f;
      }
    }
  }
  for(const q of groves){
    stamp(q.x,q.z,1.15+q.radius*1.45,.65);
    if(!q.rock) stamp(q.x-.8,q.z-.9,q.height*.43,.42);
  }
  for(const {x,z,w,d} of footprints){
    const r=Math.max(w,d);
    stamp(x,z,r*1.6,.78);
    stamp(x-1,z+1,r+2.6,.46);
  }
  const tex=new T.DataTexture(data,w,h,T.RedFormat);
  tex.minFilter=tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}
